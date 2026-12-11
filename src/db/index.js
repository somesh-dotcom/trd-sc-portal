'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { initializeSchema } = require('./schema');
const { seedIfEmpty } = require('./seed');
const { WINTER_DEPOTS, OFFICE_SECTIONS, FIELD_BRANCHES } = require('../config/constants');
const { AppError } = require('../utils/errors');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, keyHex] = String(storedHash || '').split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

/**
 * Open or initialize the SQLite database with schema migrations and seed data.
 */
function createDatabase(dbPath = path.join(__dirname, '..', '..', 'data', 'trdsc.db')) {
  try {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    const db = new DatabaseSync(dbPath);
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA foreign_keys = ON;');

    initializeSchema(db);
    seedIfEmpty(db, hashPassword);
    return db;
  } catch (err) {
    throw new AppError(`Database initialization failed for "${dbPath}"`, {
      statusCode: 500,
      code: 'DB_INIT_FAILED',
      module: 'src/db/index',
      details: { dbPath },
      cause: err
    });
  }
}

module.exports = {
  createDatabase,
  hashPassword,
  verifyPassword,
  WINTER_DEPOTS,
  OFFICE_SECTIONS,
  FIELD_BRANCHES
};
