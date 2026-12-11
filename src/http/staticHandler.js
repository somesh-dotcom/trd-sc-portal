'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { MIME_TYPES } = require('../config/constants');
const { logError } = require('../utils/logger');

const PUBLIC_DIR = path.resolve(__dirname, '..', '..', 'public');

function serveStatic(reqPath, res, requestId = '') {
  const safePath = reqPath === '/' ? '/index.html' : reqPath;
  const resolved = path.resolve(PUBLIC_DIR, '.' + safePath);
  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { 'X-Request-Id': requestId });
    res.end('Forbidden');
    return;
  }

  fs.readFile(resolved, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404, { 'X-Request-Id': requestId });
        res.end('Not found');
      } else {
        logError('src/http/staticHandler', err, { requestId, reqPath, resolved });
        res.writeHead(500, { 'X-Request-Id': requestId });
        res.end('Internal server error');
      }
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
      Pragma: 'no-cache',
      Expires: '0',
      'X-Request-Id': requestId
    });
    res.end(content);
  });
}

module.exports = {
  serveStatic
};
