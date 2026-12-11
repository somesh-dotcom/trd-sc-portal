'use strict';

const crypto = require('node:crypto');
const { verifyPassword } = require('../db');
const { OFFICE_SECTIONS, SESSION_COOKIE, SESSION_TTL_MS } = require('../config/constants');
const { ValidationError, AuthError } = require('../utils/errors');

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const out = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

function getAuthenticatedUser(db, req) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  const session = db.prepare('SELECT * FROM sessions WHERE token = ?').get(token);
  if (!session) return null;
  if (session.expires_at < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }
  return session;
}

function requireUser(db, req) {
  const user = getAuthenticatedUser(db, req);
  if (!user) {
    throw new AuthError('Authentication required', {
      code: 'AUTH_REQUIRED',
      module: 'src/services/authService'
    });
  }
  return user;
}

function loginUser(db, body) {
  const roleType = String(body.role_type || '').toUpperCase();
  const department = roleType === 'DEPARTMENT' ? String(body.department || '').toUpperCase() : '';
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');

  if (!['ADMIN', 'DEPARTMENT'].includes(roleType)) {
    throw new ValidationError('Please select Admin or a Department role.', {
      code: 'INVALID_ROLE',
      module: 'src/services/authService',
      details: { roleType }
    });
  }
  if (roleType === 'DEPARTMENT' && !OFFICE_SECTIONS.includes(department)) {
    throw new ValidationError('Invalid department selected.', {
      code: 'INVALID_DEPARTMENT',
      module: 'src/services/authService',
      details: { department }
    });
  }
  if (!email || !password) {
    throw new ValidationError('Email and password are required.', {
      code: 'MISSING_CREDENTIALS',
      module: 'src/services/authService'
    });
  }

  const account = db
    .prepare('SELECT * FROM portal_accounts WHERE role_type = ? AND department = ? AND lower(email) = ?')
    .get(roleType, department, email);
  if (!account || !verifyPassword(password, account.password_hash)) {
    throw new AuthError('Invalid email or password.', {
      code: 'INVALID_CREDENTIALS',
      module: 'src/services/authService',
      details: { roleType, department, email }
    });
  }

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + SESSION_TTL_MS;
  db.prepare(
    'INSERT INTO sessions (token, account_id, role_type, department, employee_id, designation, email, display_name, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(
    token,
    account.id,
    account.role_type,
    account.department,
    account.employee_id || '',
    account.designation || '',
    account.email,
    account.display_name,
    expiresAt
  );

  return {
    cookieHeader: `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
    user: {
      role_type: account.role_type,
      department: account.department,
      employee_id: account.employee_id || '',
      designation: account.designation || '',
      email: account.email,
      display_name: account.display_name
    }
  };
}

function logoutUser(db, req) {
  const cookies = parseCookies(req);
  if (cookies[SESSION_COOKIE]) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(cookies[SESSION_COOKIE]);
  }
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

module.exports = {
  parseCookies,
  getAuthenticatedUser,
  requireUser,
  loginUser,
  logoutUser
};
