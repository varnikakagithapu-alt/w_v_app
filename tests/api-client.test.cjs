const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const source = fs.readFileSync(path.join(__dirname, '..', 'assets/scripts/api-client.js'), 'utf8');
const moduleUrl = `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;
const LOCAL_API = 'http://127.0.0.1:8001';

async function loadClient() {
  return import(moduleUrl);
}

function healthResponse(status = 200, body = {
  application: 'SignBridge Connect API',
  status: 'ok',
  api_version: '0.1.0',
}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

test('health client requests the configurable health URL and accepts a valid response', async () => {
  const { checkBackendHealth } = await loadClient();
  let requestUrl;
  let requestOptions;
  const result = await checkBackendHealth({
    baseUrl: `${LOCAL_API}/`,
    fetchImpl: async (url, options) => {
      requestUrl = url;
      requestOptions = options;
      return healthResponse();
    },
  });

  assert.equal(requestUrl, `${LOCAL_API}/api/v1/health`);
  assert.equal(requestOptions.method, 'GET');
  assert.equal(result.ok, true);
  assert.equal(result.status, 'connected');
  assert.equal(result.data.api_version, '0.1.0');
});

test('health client reports an unavailable backend on network failure', async () => {
  const { checkBackendHealth } = await loadClient();
  const result = await checkBackendHealth({
    baseUrl: LOCAL_API,
    fetchImpl: async () => { throw new TypeError('connection refused'); },
  });

  assert.equal(result.ok, false);
  assert.equal(result.status, 'unavailable');
  assert.equal(result.reason, 'network');
});

test('health client distinguishes HTTP and invalid response failures', async () => {
  const { checkBackendHealth } = await loadClient();
  const unavailable = await checkBackendHealth({
    baseUrl: LOCAL_API,
    fetchImpl: async () => healthResponse(503),
  });
  const invalid = await checkBackendHealth({
    baseUrl: LOCAL_API,
    fetchImpl: async () => healthResponse(200, { status: 'unknown' }),
  });

  assert.equal(unavailable.reason, 'http');
  assert.equal(invalid.reason, 'invalid_response');
});

test('health client reports request timeouts', async () => {
  const { checkBackendHealth } = await loadClient();
  const result = await checkBackendHealth({
    baseUrl: LOCAL_API,
    timeoutMs: 5,
    fetchImpl: (_url, { signal }) => new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => {
        const error = new Error('aborted');
        error.name = 'AbortError';
        reject(error);
      }, { once: true });
    }),
  });

  assert.equal(result.ok, false);
  assert.equal(result.reason, 'timeout');
});

test('no configured API is reported without requesting localhost or disrupting frontend-only use', async () => {
  const { checkBackendHealth, DEFAULT_API_BASE_URL } = await loadClient();
  let requestCount = 0;
  const result = await checkBackendHealth({
    fetchImpl: async () => { requestCount += 1; return healthResponse(); },
  });

  assert.equal(DEFAULT_API_BASE_URL, '');
  assert.equal(requestCount, 0);
  assert.equal(result.ok, false);
  assert.equal(result.status, 'not_configured');
  assert.equal(result.reason, 'not_configured');
});

test('a deployed page rejects a loopback API endpoint before making a request', async () => {
  const { checkBackendHealth } = await loadClient();
  let requestCount = 0;
  const result = await checkBackendHealth({
    baseUrl: LOCAL_API,
    pageOrigin: 'https://varnikakagithapu-alt.github.io',
    fetchImpl: async () => { requestCount += 1; return healthResponse(); },
  });

  assert.equal(requestCount, 0);
  assert.equal(result.reason, 'configuration');
  assert.match(result.error, /local API URL/i);
});

test('a deployed secure page rejects a non-loopback HTTP API endpoint', async () => {
  const { checkBackendHealth } = await loadClient();
  let requestCount = 0;
  const result = await checkBackendHealth({
    baseUrl: 'http://api.example.test',
    pageOrigin: 'https://varnikakagithapu-alt.github.io',
    fetchImpl: async () => { requestCount += 1; return healthResponse(); },
  });

  assert.equal(requestCount, 0);
  assert.equal(result.reason, 'configuration');
  assert.match(result.error, /HTTPS API URL/i);
});

test('health client rejects wildcard or invalid URL configuration gracefully', async () => {
  const { checkBackendHealth } = await loadClient();
  const result = await checkBackendHealth({ baseUrl: '*' });

  assert.equal(result.ok, false);
  assert.equal(result.reason, 'configuration');
});

test('the optional connection check is wired without replacing existing app behavior', () => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'assets/scripts/app.js'), 'utf8');
  const workflow = fs.readFileSync(path.join(root, '.github/workflows/deploy-pages.yml'), 'utf8');
  const productionRequirements = fs.readFileSync(path.join(root, 'backend/requirements.txt'), 'utf8');
  const testRequirements = fs.readFileSync(path.join(root, 'backend/requirements-test.txt'), 'utf8');

  assert.match(html, /Backend connection is optional; existing features work without it/);
  assert.match(html, /name="signbridge-api-base-url" content=""/);
  assert.match(html, /id="backendHealthButton"/);
  assert.match(html, /id="backendHealthStatus" aria-live="polite"/);
  assert.match(app, /import \{ checkBackendHealth \} from '\.\/api-client\.js'/);
  assert.match(app, /backendHealthButton\.addEventListener\('click'/);
  assert.doesNotMatch(app, /registerServiceWorker[\s\S]{0,80}checkBackendHealth\(\)/);
  assert.match(source, /DEFAULT_API_BASE_URL\s*=\s*''/);
  assert.doesNotMatch(source, /DEFAULT_API_BASE_URL\s*=\s*['"]https?:\/\//);
  assert.match(workflow, /SIGNBRIDGE_API_BASE_URL/);
  assert.match(workflow, /python -m pip install -r backend\/requirements-test\.txt/);
  assert.match(testRequirements, /-r requirements\.txt/);
  assert.match(testRequirements, /httpx>=0\.28/);
  assert.doesNotMatch(productionRequirements, /httpx|playwright|pytest/);
  assert.match(workflow, /path: _site/);
  assert.match(workflow, /cp index\.html manifest\.json service-worker\.js _site\//);
  assert.match(workflow, /cp docs\/SIGN_SOURCES\.md _site\/docs\//);
  assert.doesNotMatch(workflow, /\n\s+backend\/\*\*/);
  for (const developerArtifact of [
    '_site/library-verification.html',
    '_site/assets/scripts/library-audit.js',
    '_site/assets/scripts/library-verification.js',
    '_site/assets/styles/manifest.json',
    '_site/assets/styles/library-verification.css',
    '_site/docs/sign-library-audit.csv',
    '_site/docs/sign-library-audit.json',
  ]) {
    assert.ok(workflow.includes(developerArtifact), `Pages artifact must exclude ${developerArtifact}`);
  }
});
