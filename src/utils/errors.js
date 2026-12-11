'use strict';

/**
 * Base application error carrying HTTP status code, stable machine code,
 * originating module name, and optional structured context for developer diagnostics.
 */
class AppError extends Error {
  constructor(message, { statusCode = 500, code = 'INTERNAL_ERROR', module = 'app', details = null, cause = null } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.module = module;
    this.details = details;
  }
}

class ValidationError extends AppError {
  constructor(message, opts = {}) {
    super(message, { statusCode: 400, code: opts.code || 'VALIDATION_ERROR', ...opts });
  }
}

class AuthError extends AppError {
  constructor(message, opts = {}) {
    super(message, { statusCode: 401, code: opts.code || 'AUTH_REQUIRED', ...opts });
  }
}

class ForbiddenError extends AppError {
  constructor(message, opts = {}) {
    super(message, { statusCode: 403, code: opts.code || 'FORBIDDEN', ...opts });
  }
}

class NotFoundError extends AppError {
  constructor(message, opts = {}) {
    super(message, { statusCode: 404, code: opts.code || 'NOT_FOUND', ...opts });
  }
}

class MethodNotAllowedError extends AppError {
  constructor(message = 'Method not allowed', opts = {}) {
    super(message, { statusCode: 405, code: opts.code || 'METHOD_NOT_ALLOWED', ...opts });
  }
}

class PayloadTooLargeError extends AppError {
  constructor(message = 'Request body too large', opts = {}) {
    super(message, { statusCode: 413, code: opts.code || 'PAYLOAD_TOO_LARGE', ...opts });
  }
}

module.exports = {
  AppError,
  ValidationError,
  AuthError,
  ForbiddenError,
  NotFoundError,
  MethodNotAllowedError,
  PayloadTooLargeError
};
