'use strict';

function formatLogRecord(level, moduleName, message, context = {}) {
  return JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    module: moduleName,
    message,
    ...context
  });
}

function logInfo(moduleName, message, context = {}) {
  if (process.env.TRD_SILENT_LOGS === '1') return;
  console.log(formatLogRecord('INFO', moduleName, message, context));
}

function logWarn(moduleName, message, context = {}) {
  if (process.env.TRD_SILENT_LOGS === '1') return;
  console.warn(formatLogRecord('WARN', moduleName, message, context));
}

function logError(moduleName, err, context = {}) {
  const payload = {
    errorName: err?.name || 'Error',
    code: err?.code || 'UNHANDLED_ERROR',
    statusCode: err?.statusCode || 500,
    errorModule: err?.module || moduleName,
    details: err?.details || null,
    ...context,
    stack: err?.stack || String(err)
  };
  console.error(formatLogRecord('ERROR', moduleName, err?.message || 'Unexpected error', payload));
}

module.exports = {
  logInfo,
  logWarn,
  logError
};
