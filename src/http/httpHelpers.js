'use strict';

const crypto = require('node:crypto');
const { ValidationError, PayloadTooLargeError } = require('../utils/errors');

function createRequestId() {
  return crypto.randomBytes(6).toString('hex');
}

function sendJson(res, status, data, extraHeaders = {}) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(payload);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > 2 * 1024 * 1024) {
        reject(new PayloadTooLargeError('Request body too large', {
          module: 'src/http/httpHelpers',
          details: { maxBytes: 2 * 1024 * 1024 }
        }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(new ValidationError('Invalid JSON body', {
          code: 'INVALID_JSON',
          module: 'src/http/httpHelpers',
          cause: err
        }));
      }
    });
    req.on('error', err => reject(err));
  });
}

module.exports = {
  createRequestId,
  sendJson,
  readJsonBody
};
