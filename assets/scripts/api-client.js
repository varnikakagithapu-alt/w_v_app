export const DEFAULT_API_BASE_URL = '';
export const DEFAULT_REQUEST_TIMEOUT_MS = 5000;

function isLoopback(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  return host === 'localhost' || host === '::1' || host === '127.0.0.1'
    || /^127\.(?:\d{1,3}\.){2}\d{1,3}$/.test(host);
}

function configuredBaseUrl() {
  const configuredUrl = globalThis.document
    ?.querySelector('meta[name="signbridge-api-base-url"]')
    ?.content
    || globalThis.SIGNBRIDGE_API_BASE_URL;
  return (configuredUrl || DEFAULT_API_BASE_URL).trim();
}

function failure(reason, error, status = 'unavailable') {
  return {
    ok: false,
    status,
    reason,
    error,
  };
}

export async function checkBackendHealth({
  baseUrl = configuredBaseUrl(),
  pageOrigin = globalThis.location?.origin,
  fetchImpl = globalThis.fetch,
  timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS,
} = {}) {
  if (typeof baseUrl !== 'string' || !baseUrl.trim()) {
    return failure(
      'not_configured',
      'No API URL is configured. Sign lookup and practice remain available.',
      'not_configured',
    );
  }

  let healthUrl;
  try {
    const apiBase = new URL(baseUrl);
    if (!['http:', 'https:'].includes(apiBase.protocol)
        || apiBase.username || apiBase.password || apiBase.search || apiBase.hash) {
      throw new TypeError('Invalid API URL.');
    }
    const page = pageOrigin ? new URL(pageOrigin) : null;
    if (page && !isLoopback(page.hostname) && isLoopback(apiBase.hostname)) {
      return failure('configuration', 'A local API URL cannot be used by the deployed site.');
    }
    if (page?.protocol === 'https:' && apiBase.protocol !== 'https:' && !isLoopback(apiBase.hostname)) {
      return failure('configuration', 'A deployed secure page requires an HTTPS API URL.');
    }
    healthUrl = new URL('/api/v1/health', apiBase).toString();
  } catch {
    return failure('configuration', 'The backend URL is invalid.');
  }

  if (typeof fetchImpl !== 'function') {
    return failure('network', 'This browser does not support backend requests.');
  }
  if (typeof AbortController !== 'function') {
    return failure('timeout_support', 'This browser cannot safely time-limit backend requests.');
  }

  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetchImpl(healthUrl, {
      method: 'GET',
      signal: controller.signal,
    });

    if (!response.ok) {
      return failure('http', `The backend returned HTTP ${response.status}.`);
    }

    let data;
    try {
      data = await response.json();
    } catch {
      return failure('invalid_response', 'The backend returned an invalid health response.');
    }

    if (!data || data.status !== 'ok' || typeof data.application !== 'string'
        || typeof data.api_version !== 'string') {
      return failure('invalid_response', 'The backend returned an invalid health response.');
    }

    return { ok: true, status: 'connected', data };
  } catch {
    return timedOut
      ? failure('timeout', 'The backend request timed out.')
      : failure('network', 'The backend could not be reached.');
  } finally {
    clearTimeout(timeout);
  }
}
