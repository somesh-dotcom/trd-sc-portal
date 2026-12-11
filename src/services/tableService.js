'use strict';

const { WINTER_DEPOTS, TABLE_CONFIG, DEPT_WATCH_TABLES } = require('../config/constants');
const { ValidationError, ForbiddenError, NotFoundError } = require('../utils/errors');

function nextSortValue(db, table, column) {
  const row = db.prepare(`SELECT COALESCE(MAX(${column}), 0) + 1 AS next_val FROM ${table}`).get();
  return row.next_val;
}

function computeDerivedFields(table, payload, existing = null) {
  const data = { ...payload };

  if (table === 'stiffners') {
    const targetRaw = data.total_target !== undefined ? data.total_target : existing?.total_target ?? '';
    const cumRaw = data.cumulative !== undefined ? data.cumulative : existing?.cumulative ?? '';
    const explicitBalance = data.balance;
    const tNum = Number(targetRaw);
    const cNum = Number(cumRaw);
    if (
      String(targetRaw).trim() !== '' &&
      String(cumRaw).trim() !== '' &&
      Number.isFinite(tNum) &&
      Number.isFinite(cNum) &&
      (explicitBalance === undefined || String(explicitBalance).trim() === '' || data._autoBalance)
    ) {
      data.balance = String(tNum - cNum);
    }
    delete data._autoBalance;
  }

  if (table === 'field_depot_progress') {
    const targetRaw = data.target !== undefined ? data.target : existing?.target ?? '';
    const compRaw = data.completed !== undefined ? data.completed : existing?.completed ?? '';
    const explicitBalance = data.balance;
    const tNum = Number(targetRaw);
    const cNum = Number(compRaw);
    if (
      String(targetRaw).trim() !== '' &&
      String(compRaw).trim() !== '' &&
      Number.isFinite(tNum) &&
      Number.isFinite(cNum) &&
      (explicitBalance === undefined || String(explicitBalance).trim() === '' || data._autoBalance)
    ) {
      data.balance = String(tNum - cNum);
    }
    delete data._autoBalance;
  }

  if (table === 'winter_drive') {
    if (data.values && typeof data.values === 'object' && !Array.isArray(data.values)) {
      const normalized = {};
      for (const depot of WINTER_DEPOTS) {
        normalized[depot] = data.values[depot] !== undefined ? String(data.values[depot]) : '';
      }
      data.values_json = JSON.stringify(normalized);
      if (data.cum_value === undefined || data._autoCum) {
        let sum = 0;
        let hasNumeric = false;
        for (const depot of WINTER_DEPOTS) {
          const val = normalized[depot].trim();
          if (val !== '' && Number.isFinite(Number(val))) {
            sum += Number(val);
            hasNumeric = true;
          }
        }
        if (hasNumeric) {
          data.cum_value = String(Number(sum.toFixed(3)));
        }
      }
      delete data.values;
      delete data._autoCum;
    } else if (data.values_json === undefined && !existing) {
      const blankMap = Object.fromEntries(WINTER_DEPOTS.map(d => [d, '']));
      data.values_json = JSON.stringify(blankMap);
    }
  }

  if (table === 'office_section_items') {
    const sec = String(data.section_name || existing?.section_name || '').toUpperCase();
    if ((sec === 'BUDGET' || sec === 'STORES') && (data.field_5 === undefined || String(data.field_5).trim() === '' || data._autoBalance)) {
      const aRaw = data.field_3 !== undefined ? data.field_3 : existing?.field_3 ?? '';
      const bRaw = data.field_4 !== undefined ? data.field_4 : existing?.field_4 ?? '';
      const aNum = Number(aRaw);
      const bNum = Number(bRaw);
      if (String(aRaw).trim() !== '' && String(bRaw).trim() !== '' && Number.isFinite(aNum) && Number.isFinite(bNum)) {
        data.field_5 = String(aNum - bNum);
      }
    }
    delete data._autoBalance;
  }

  return data;
}

function getTableConfigOrThrow(table) {
  const config = TABLE_CONFIG[table];
  if (!config) {
    throw new NotFoundError(`Unknown table: ${table}`, {
      code: 'UNKNOWN_TABLE',
      module: 'src/services/tableService',
      details: { table }
    });
  }
  return config;
}

function assertTableAccess(user, method, table) {
  if (user.role_type !== 'DEPARTMENT') return;
  if (method === 'GET') {
    if (!DEPT_WATCH_TABLES.includes(table)) {
      throw new ForbiddenError('Access restricted.', {
        code: 'TABLE_READ_FORBIDDEN',
        module: 'src/services/tableService',
        details: { table, department: user.department }
      });
    }
  } else if (method === 'POST' || method === 'PUT') {
    if (table !== 'office_section_items') {
      throw new ForbiddenError('Department users can only edit/add their own department records.', {
        code: 'TABLE_WRITE_FORBIDDEN',
        module: 'src/services/tableService',
        details: { table, department: user.department }
      });
    }
  } else {
    throw new ForbiddenError('Only Admin can delete records.', {
      code: 'TABLE_DELETE_FORBIDDEN',
      module: 'src/services/tableService',
      details: { table, department: user.department }
    });
  }
}

function listTableRows(db, user, table, filterVal) {
  const config = getTableConfigOrThrow(table);
  assertTableAccess(user, 'GET', table);

  if (user.role_type === 'DEPARTMENT' && table === 'office_section_items') {
    const isSupervisor = String(user.email || '').toLowerCase() === 'hello@gmail.com';
    return isSupervisor
      ? db.prepare(`SELECT * FROM office_section_items WHERE section_name = ? ORDER BY ${config.orderBy}`).all(user.department)
      : db.prepare(`SELECT * FROM office_section_items WHERE section_name = ? AND lower(email) = lower(?) ORDER BY ${config.orderBy}`).all(user.department, user.email);
  }
  if (filterVal && config.filterColumn) {
    return db.prepare(`SELECT * FROM ${table} WHERE ${config.filterColumn} = ? ORDER BY ${config.orderBy}`).all(filterVal);
  }
  return db.prepare(`SELECT * FROM ${table} ORDER BY ${config.orderBy}`).all();
}

function createTableRow(db, user, table, rawBody) {
  const config = getTableConfigOrThrow(table);
  assertTableAccess(user, 'POST', table);

  const payload = { ...rawBody };
  if (user.role_type === 'DEPARTMENT') {
    payload.section_name = user.department;
    payload.employee_id = user.employee_id || '';
    payload.employee_name = user.display_name || '';
    payload.designation = user.designation || '';
    payload.email = user.email;
  }

  const body = computeDerivedFields(table, payload);
  for (const reqCol of config.required) {
    if (body[reqCol] === undefined || String(body[reqCol]).trim() === '') {
      throw new ValidationError(`Missing required field: ${reqCol}`, {
        code: 'MISSING_REQUIRED_FIELD',
        module: 'src/services/tableService',
        details: { table, field: reqCol }
      });
    }
  }

  if (config.columns.includes('sort_order') && body.sort_order === undefined) {
    body.sort_order = nextSortValue(db, table, 'sort_order');
  }
  if (config.columns.includes('sl_no') && (body.sl_no === undefined || body.sl_no === '') && table !== 'winter_drive') {
    body.sl_no = nextSortValue(db, table, 'sl_no');
  }

  const insertCols = config.columns.filter(c => body[c] !== undefined);
  const placeholders = insertCols.map(() => '?').join(', ');
  const values = insertCols.map(c => body[c]);

  const info = db
    .prepare(`INSERT INTO ${table} (${insertCols.join(', ')}) VALUES (${placeholders})`)
    .run(...values);

  return db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(info.lastInsertRowid);
}

function updateTableRow(db, user, table, id, rawBody) {
  const config = getTableConfigOrThrow(table);
  assertTableAccess(user, 'PUT', table);

  const existing = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id);
  if (!existing) {
    throw new NotFoundError('Record not found', {
      code: 'RECORD_NOT_FOUND',
      module: 'src/services/tableService',
      details: { table, id }
    });
  }

  const payload = { ...rawBody };
  if (user.role_type === 'DEPARTMENT') {
    if (existing.section_name !== user.department) {
      throw new ForbiddenError('Cannot edit records from another department.', {
        code: 'CROSS_DEPT_EDIT_FORBIDDEN',
        module: 'src/services/tableService',
        details: { table, id, ownerDept: existing.section_name, userDept: user.department }
      });
    }
    const isOwner = String(existing.email || '').toLowerCase() === String(user.email || '').toLowerCase();
    if (!isOwner && user.email !== 'hello@gmail.com') {
      throw new ForbiddenError('You can only edit your own submitted records.', {
        code: 'ROW_OWNERSHIP_FORBIDDEN',
        module: 'src/services/tableService',
        details: { table, id, ownerEmail: existing.email, userEmail: user.email }
      });
    }
    payload.section_name = user.department;
    payload.email = existing.email;
  }

  const body = computeDerivedFields(table, payload, existing);
  const updateCols = config.columns.filter(c => body[c] !== undefined);
  if (updateCols.length === 0) {
    throw new ValidationError('No editable fields provided', {
      code: 'NO_EDITABLE_FIELDS',
      module: 'src/services/tableService',
      details: { table, id }
    });
  }

  for (const reqCol of config.required) {
    if (updateCols.includes(reqCol) && String(body[reqCol]).trim() === '') {
      throw new ValidationError(`Field cannot be empty: ${reqCol}`, {
        code: 'EMPTY_REQUIRED_FIELD',
        module: 'src/services/tableService',
        details: { table, id, field: reqCol }
      });
    }
  }

  const assignments = updateCols.map(c => `${c} = ?`).join(', ');
  const values = updateCols.map(c => body[c]);

  db.prepare(`UPDATE ${table} SET ${assignments}, updated_at = datetime('now') WHERE id = ?`)
    .run(...values, id);

  return db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id);
}

function deleteTableRow(db, user, table, id) {
  getTableConfigOrThrow(table);
  assertTableAccess(user, 'DELETE', table);

  const existing = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(id);
  if (!existing) {
    throw new NotFoundError('Record not found', {
      code: 'RECORD_NOT_FOUND',
      module: 'src/services/tableService',
      details: { table, id }
    });
  }

  db.prepare(`DELETE FROM ${table} WHERE id = ?`).run(id);
  return { deleted: true, id };
}

module.exports = {
  computeDerivedFields,
  listTableRows,
  createTableRow,
  updateTableRow,
  deleteTableRow
};
