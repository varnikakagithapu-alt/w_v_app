const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'service-worker.js'), 'utf8');

function loadServiceWorker(overrides = {}) {
  const listeners = new Map();
  const { self: selfOverrides = {}, caches: cacheOverrides = {}, ...globals } = overrides;
  const context = {
    ...globals,
    self: {
      addEventListener: (name, listener) => listeners.set(name, listener),
      clients: { claim: async () => {} },
      skipWaiting: async () => {},
      ...selfOverrides,
    },
    caches: {
      open: async () => ({ addAll: async () => {} }),
      keys: async () => [],
      delete: async () => true,
      ...cacheOverrides,
    },
  };
  vm.runInNewContext(source, context);
  return listeners;
}

test('install caches the v56 app shell and waits for activation', async () => {
  let cachedUrls;
  let waited;
  let skippedWaiting = false;
  const listeners = loadServiceWorker({
    self: {
      skipWaiting: async () => { skippedWaiting = true; },
    },
    caches: {
      open: async name => {
        assert.equal(name, 'signbridge-v56');
        return { addAll: async urls => { cachedUrls = urls; } };
      },
      keys: async () => [],
      delete: async () => true,
    },
  });

  listeners.get('install')({ waitUntil: promise => { waited = promise; } });
  await waited;

  assert.ok(cachedUrls.includes('./index.html?v=56'));
  assert.ok(cachedUrls.includes('./assets/scripts/practice.js?v=56'));
  assert.ok(cachedUrls.includes('./assets/scripts/sign-render.js?v=56'));
  assert.ok(cachedUrls.includes('./assets/scripts/app.js?v=56'));
  assert.ok(cachedUrls.includes('./assets/scripts/api-client.js?v=56'));
  assert.ok(cachedUrls.includes('./assets/scripts/video-source.js?v=56'));
  assert.ok(cachedUrls.includes('./assets/scripts/camera-controller.js?v=56'));
  assert.ok(cachedUrls.includes('./assets/datasets/fingerspelling/a1.jpg?v=56'));
  assert.ok(cachedUrls.includes('./assets/datasets/fingerspelling/z1.jpg?v=56'));
  assert.ok(cachedUrls.includes('./assets/icons/app-icon-192.png?v=56'));
  assert.ok(cachedUrls.includes('./assets/icons/app-icon-512.png?v=56'));
  for (const cachedUrl of cachedUrls) {
    const localPath = cachedUrl.replace(/^\.\//, '').replace(/\?.*$/, '') || 'index.html';
    const resolvedPath = path.join(__dirname, '..', localPath);
    const expectedPath = fs.statSync(resolvedPath).isDirectory()
      ? path.join(resolvedPath, 'index.html')
      : resolvedPath;
    assert.ok(fs.existsSync(expectedPath), `Missing app-shell resource: ${cachedUrl}`);
  }
  for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
    const assetPath = `assets/datasets/fingerspelling/${letter}1.jpg`;
    assert.ok(fs.existsSync(path.join(__dirname, '..', assetPath)), `Missing cached asset: ${assetPath}`);
    assert.ok(cachedUrls.includes(`./${assetPath}?v=56`), `Not cached: ${assetPath}`);
  }
  assert.equal(skippedWaiting, true);
});

test('activation removes old SignBridge caches only', async () => {
  const deleted = [];
  let waited;
  const listeners = loadServiceWorker({
    caches: {
      open: async () => ({ addAll: async () => {} }),
      keys: async () => ['signbridge-v39', 'another-app-cache', 'signbridge-experiment'],
      delete: async name => { deleted.push(name); return true; },
    },
  });

  listeners.get('activate')({ waitUntil: promise => { waited = promise; } });
  await waited;

  assert.deepEqual(deleted, ['signbridge-v39', 'signbridge-experiment']);
});

test('navigation requests use a cached document when the network is offline', async () => {
  const request = { method: 'GET', mode: 'navigate', url: 'https://example.test/app/' };
  const cachedDocument = { source: 'cache' };
  let responsePromise;
  let matchedOptions;
  const listeners = loadServiceWorker({
    fetch: async () => { throw new Error('offline'); },
    caches: {
      open: async name => {
        assert.equal(name, 'signbridge-v56');
        return { match: async (actualRequest, options) => {
          assert.equal(actualRequest, request);
          matchedOptions = options;
          return cachedDocument;
        } };
      },
    },
  });

  listeners.get('fetch')({ request, respondWith: promise => { responsePromise = promise; } });
  assert.equal(await responsePromise, cachedDocument);
  assert.equal(matchedOptions.ignoreSearch, true);
  assert.equal(Object.keys(matchedOptions).length, 1);
});

test('non-navigation GET resources prefer cache and ignore version query strings', async () => {
  const request = { method: 'GET', mode: 'cors', url: 'https://example.test/app/assets/scripts/app.js?v=45' };
  const cachedScript = { source: 'cache' };
  let responsePromise;
  let matchedOptions;
  const listeners = loadServiceWorker({
    fetch: async () => { throw new Error('should not fetch cached resources'); },
    caches: {
      open: async () => ({ match: async (_request, options) => {
        matchedOptions = options;
        return cachedScript;
      } }),
    },
  });

  listeners.get('fetch')({ request, respondWith: promise => { responsePromise = promise; } });
  assert.equal(await responsePromise, cachedScript);
  assert.equal(matchedOptions.ignoreSearch, true);
  assert.equal(Object.keys(matchedOptions).length, 1);
});

test('non-GET requests are not intercepted', () => {
  let responded = false;
  const listeners = loadServiceWorker({
    fetch: async () => { throw new Error('must not fetch'); },
  });

  listeners.get('fetch')({
    request: { method: 'POST', mode: 'cors' },
    respondWith: () => { responded = true; },
  });
  assert.equal(responded, false);
});
