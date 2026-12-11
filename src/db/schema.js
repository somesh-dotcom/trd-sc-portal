'use strict';

/**
 * Initialize segregated SQLite tables and run idempotent column migrations.
 * Each dataset remains isolated in its own dedicated table.
 */
function initializeSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS glance_metrics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tile_group TEXT NOT NULL,
      label TEXT NOT NULL,
      value TEXT NOT NULL,
      unit TEXT DEFAULT '',
      sort_order INTEGER NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS depots_master (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sl_no INTEGER NOT NULL,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tss_master (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sl_no INTEGER NOT NULL,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS km_locations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      depot TEXT NOT NULL,
      tss_name TEXT DEFAULT '',
      tss_km TEXT DEFAULT '',
      ssp_name TEXT DEFAULT '',
      ssp_km TEXT DEFAULT '',
      sp_name TEXT DEFAULT '',
      sp_km TEXT DEFAULT '',
      sort_order INTEGER NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ohe_side (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sl_no INTEGER NOT NULL,
      sub_division TEXT NOT NULL,
      depot_name TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS psi_side (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sl_no INTEGER NOT NULL,
      sub_division TEXT NOT NULL,
      tss_name TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS org_tree (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      level TEXT NOT NULL,
      sub_division TEXT NOT NULL,
      designation TEXT NOT NULL,
      officer_name TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      sort_order INTEGER NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS org_jurisdictions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      record_type TEXT NOT NULL,
      sub_division TEXT NOT NULL,
      officer_name TEXT DEFAULT '',
      item_value TEXT NOT NULL,
      sort_order INTEGER NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gmail_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sl_no INTEGER NOT NULL,
      office_depot TEXT NOT NULL,
      gmail_id TEXT NOT NULL,
      access_role TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS winter_drive (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sl_no TEXT DEFAULT '',
      item_name TEXT NOT NULL,
      values_json TEXT NOT NULL,
      cum_value TEXT DEFAULT '',
      sort_order INTEGER NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS stiffners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      depot TEXT NOT NULL,
      total_target TEXT DEFAULT '',
      cumulative TEXT DEFAULT '',
      balance TEXT DEFAULT '',
      on_date TEXT DEFAULT '',
      remarks TEXT DEFAULT '',
      sort_order INTEGER NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS lr_driver (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      depot TEXT DEFAULT '',
      tcar_no TEXT DEFAULT '',
      driver_name TEXT DEFAULT '',
      phone_cug TEXT DEFAULT '',
      lr_section TEXT DEFAULT '',
      lr_taken_on TEXT DEFAULT '',
      due_date TEXT DEFAULT '',
      remarks TEXT DEFAULT '',
      sort_order INTEGER NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pcee_drive (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      depot TEXT NOT NULL,
      trees_cut TEXT DEFAULT '',
      trees_pruned TEXT DEFAULT '',
      bonds_checked TEXT DEFAULT '',
      missing_bonds_provided TEXT DEFAULT '',
      loc_checked_insulation TEXT DEFAULT '',
      bonds_provided_insulation TEXT DEFAULT '',
      insulator_cleaned TEXT DEFAULT '',
      remarks TEXT DEFAULT '',
      sort_order INTEGER NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS office_section_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      section_name TEXT NOT NULL,
      employee_id TEXT DEFAULT '',
      employee_name TEXT DEFAULT '',
      designation TEXT DEFAULT '',
      email TEXT DEFAULT '',
      submission_date TEXT DEFAULT '',
      work_title TEXT NOT NULL,
      work_description TEXT DEFAULT '',
      field_1 TEXT DEFAULT '',
      field_2 TEXT DEFAULT '',
      field_3 TEXT DEFAULT '',
      field_4 TEXT DEFAULT '',
      field_5 TEXT DEFAULT '',
      status TEXT DEFAULT 'Pending',
      priority TEXT DEFAULT 'Medium',
      due_date TEXT DEFAULT '',
      remarks TEXT DEFAULT '',
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS field_depot_progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      branch TEXT NOT NULL,
      sub_division TEXT DEFAULT '',
      depot_or_unit TEXT NOT NULL,
      activity TEXT NOT NULL,
      target TEXT DEFAULT '',
      completed TEXT DEFAULT '',
      balance TEXT DEFAULT '',
      status TEXT DEFAULT 'In Progress',
      as_on_date TEXT DEFAULT '',
      remarks TEXT DEFAULT '',
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS portal_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role_type TEXT NOT NULL,
      department TEXT DEFAULT '',
      employee_id TEXT DEFAULT '',
      designation TEXT DEFAULT '',
      email TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(role_type, department, email)
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      account_id INTEGER NOT NULL,
      role_type TEXT NOT NULL,
      department TEXT DEFAULT '',
      employee_id TEXT DEFAULT '',
      designation TEXT DEFAULT '',
      email TEXT NOT NULL,
      display_name TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );
  `);

  const secCols = db.prepare('PRAGMA table_info(office_section_items)').all().map(c => c.name);
  if (!secCols.includes('work_title')) {
    db.exec(`
      DROP TABLE office_section_items;
      CREATE TABLE office_section_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        section_name TEXT NOT NULL,
        employee_id TEXT DEFAULT '',
        employee_name TEXT DEFAULT '',
        designation TEXT DEFAULT '',
        email TEXT DEFAULT '',
        submission_date TEXT DEFAULT '',
        work_title TEXT NOT NULL,
        work_description TEXT DEFAULT '',
        field_1 TEXT DEFAULT '',
        field_2 TEXT DEFAULT '',
        field_3 TEXT DEFAULT '',
        field_4 TEXT DEFAULT '',
        field_5 TEXT DEFAULT '',
        status TEXT DEFAULT 'Pending',
        priority TEXT DEFAULT 'Medium',
        due_date TEXT DEFAULT '',
        remarks TEXT DEFAULT '',
        updated_at TEXT DEFAULT (datetime('now'))
      );
    `);
  }

  const accCols = db.prepare('PRAGMA table_info(portal_accounts)').all().map(c => c.name);
  if (!accCols.includes('employee_id')) {
    db.exec('DROP TABLE portal_accounts; DROP TABLE sessions;');
    db.exec(`
      CREATE TABLE portal_accounts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        role_type TEXT NOT NULL,
        department TEXT DEFAULT '',
        employee_id TEXT DEFAULT '',
        designation TEXT DEFAULT '',
        email TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        display_name TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now')),
        UNIQUE(role_type, department, email)
      );
      CREATE TABLE sessions (
        token TEXT PRIMARY KEY,
        account_id INTEGER NOT NULL,
        role_type TEXT NOT NULL,
        department TEXT DEFAULT '',
        employee_id TEXT DEFAULT '',
        designation TEXT DEFAULT '',
        email TEXT NOT NULL,
        display_name TEXT NOT NULL,
        expires_at INTEGER NOT NULL
      );
    `);
  }
}

module.exports = {
  initializeSchema
};
