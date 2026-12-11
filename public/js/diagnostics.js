'use strict';

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add('hidden'), 3200);
}

/**
 * Emit structured diagnostics to DevTools Console for developers when an API
 * or runtime failure occurs, including requestId/module context.
 */
function reportClientError(moduleName, err, meta = {}) {
  const diagnostic = {
    timestamp: new Date().toISOString(),
    module: moduleName,
    message: err?.message || String(err),
    code: err?.code || 'CLIENT_ERROR',
    status: err?.status || null,
    requestId: err?.requestId || null,
    details: err?.details || null,
    ...meta,
    stack: err?.stack || null
  };
  console.error('[TRD-SC Portal Error]', diagnostic);
  return diagnostic;
}

window.addEventListener('error', event => {
  reportClientError('window.onerror', event.error || new Error(event.message), {
    filename: event.filename,
    lineno: event.lineno,
    colno: event.colno
  });
});

window.addEventListener('unhandledrejection', event => {
  const err = event.reason instanceof Error ? event.reason : new Error(String(event.reason));
  reportClientError('window.unhandledrejection', err);
});

async function api(url, options = {}) {
  let res;
  try {
    res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
  } catch (networkErr) {
    networkErr.code = 'NETWORK_ERROR';
    reportClientError('api.fetch', networkErr, { url, method: options.method || 'GET' });
    throw networkErr;
  }

  let data;
  try {
    data = await res.json();
  } catch (parseErr) {
    parseErr.status = res.status;
    parseErr.code = 'INVALID_JSON_RESPONSE';
    parseErr.requestId = res.headers.get('X-Request-Id');
    reportClientError('api.parse', parseErr, { url });
    throw new Error(`Invalid server response (${res.status}) [Ref: ${parseErr.requestId || 'n/a'}]`);
  }

  if (!res.ok) {
    if (res.status === 401 && url !== '/api/auth/login' && url !== '/api/auth/me') {
      state.user = null;
      await showLoginScreen();
    }
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data.code || 'API_ERROR';
    err.requestId = data.requestId || res.headers.get('X-Request-Id');
    err.details = data.details || null;
    if (res.status >= 500) {
      reportClientError('api.response', err, { url, method: options.method || 'GET' });
    }
    throw err;
  }

  return data;
}
