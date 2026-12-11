'use strict';

const WINTER_DEPOTS = [
  'KI', 'BKL', 'DKJ', 'BDCR', 'MTMP', 'NKD', 'CDRG', 'JMKT',
  'KRMR', 'MTPI', 'RDM', 'BPA', 'SKZR', 'MAGH', 'KZJ', 'ALER',
  'MLY', 'SNF', 'VKB', 'TDU', 'SEM', 'BIDR', 'UDGR'
];

const OFFICE_SECTIONS = [
  'TECHNICAL', 'DRAWING', 'WORKS', 'TENDERS', 'BUDGET',
  'STORES', 'BILLS', 'ESTABLISHMENT', 'DAR', 'IT'
];

const FIELD_BRANCHES = ['OHE', 'PSI', 'RCC', 'VEH', 'TPC'];

const SUB_DIVISIONS = ['DEE/TRD/SC', 'ADEE/TRD/KZJ', 'ADEE/TRD/BPA', 'ADEE/TRD/TDU'];

const DEPARTMENT_FIELD_DEFS = {
  TECHNICAL: ['Project / Site', 'Work Category', 'Technical Issue', 'Action Taken', 'Measurement / Output'],
  DRAWING: ['Project / Site', 'Drawing Type', 'Drawing Number', 'Revision', 'Review Status'],
  WORKS: ['Project / Site', 'Work Type', 'Contractor', 'Work Location', 'Completion (%)'],
  TENDERS: ['Tender ID', 'Tender Title', 'Estimated Value (INR)', 'Submission Deadline', 'Tender Stage'],
  BUDGET: ['Budget Head', 'Project / Scheme', 'Allocated Amount (INR)', 'Amount Utilized (INR)', 'Balance Amount (INR)'],
  STORES: ['Item Name', 'Item Code', 'Quantity Received', 'Quantity Issued', 'Stock Balance'],
  BILLS: ['Bill Number', 'Vendor / Contractor', 'Bill Type', 'Bill Amount (INR)', 'Payment Status'],
  ESTABLISHMENT: ['Employee / Staff Name', 'Request Type', 'Reference Number', 'Effective Date', 'Approval Status'],
  DAR: ['DAR Reference', 'Report Date', 'Work / Project', 'Report Type', 'Action Required'],
  IT: ['System / Asset', 'Issue Category', 'Ticket Number', 'Resolution / Action', 'Resolution Date']
};

// Strictly segregated table registry — each dataset stays in its own table
const TABLE_CONFIG = {
  glance_metrics: {
    columns: ['tile_group', 'label', 'value', 'unit', 'sort_order'],
    required: ['tile_group', 'label', 'value'],
    orderBy: 'sort_order ASC, id ASC',
    filterColumn: 'tile_group'
  },
  depots_master: {
    columns: ['sl_no', 'code', 'name'],
    required: ['code', 'name'],
    orderBy: 'sl_no ASC, id ASC'
  },
  tss_master: {
    columns: ['sl_no', 'code', 'name'],
    required: ['code', 'name'],
    orderBy: 'sl_no ASC, id ASC'
  },
  km_locations: {
    columns: ['depot', 'tss_name', 'tss_km', 'ssp_name', 'ssp_km', 'sp_name', 'sp_km', 'sort_order'],
    required: ['depot'],
    orderBy: 'sort_order ASC, id ASC',
    filterColumn: 'depot'
  },
  ohe_side: {
    columns: ['sl_no', 'sub_division', 'depot_name'],
    required: ['sub_division', 'depot_name'],
    orderBy: 'sl_no ASC, id ASC',
    filterColumn: 'sub_division'
  },
  psi_side: {
    columns: ['sl_no', 'sub_division', 'tss_name'],
    required: ['sub_division', 'tss_name'],
    orderBy: 'sl_no ASC, id ASC',
    filterColumn: 'sub_division'
  },
  org_tree: {
    columns: ['level', 'sub_division', 'designation', 'officer_name', 'phone', 'sort_order'],
    required: ['level', 'sub_division', 'designation'],
    orderBy: 'sort_order ASC, id ASC',
    filterColumn: 'sub_division'
  },
  org_jurisdictions: {
    columns: ['record_type', 'sub_division', 'officer_name', 'item_value', 'sort_order'],
    required: ['record_type', 'sub_division', 'item_value'],
    orderBy: 'sort_order ASC, id ASC',
    filterColumn: 'sub_division'
  },
  gmail_users: {
    columns: ['sl_no', 'office_depot', 'gmail_id', 'access_role'],
    required: ['office_depot', 'gmail_id', 'access_role'],
    orderBy: 'sl_no ASC, id ASC',
    filterColumn: 'access_role'
  },
  winter_drive: {
    columns: ['sl_no', 'item_name', 'values_json', 'cum_value', 'sort_order'],
    required: ['item_name'],
    orderBy: 'sort_order ASC, id ASC'
  },
  stiffners: {
    columns: ['depot', 'total_target', 'cumulative', 'balance', 'on_date', 'remarks', 'sort_order'],
    required: ['depot'],
    orderBy: 'sort_order ASC, id ASC'
  },
  lr_driver: {
    columns: ['depot', 'tcar_no', 'driver_name', 'phone_cug', 'lr_section', 'lr_taken_on', 'due_date', 'remarks', 'sort_order'],
    required: ['depot'],
    orderBy: 'sort_order ASC, id ASC',
    filterColumn: 'depot'
  },
  pcee_drive: {
    columns: [
      'depot', 'trees_cut', 'trees_pruned', 'bonds_checked',
      'missing_bonds_provided', 'loc_checked_insulation',
      'bonds_provided_insulation', 'insulator_cleaned', 'remarks', 'sort_order'
    ],
    required: ['depot'],
    orderBy: 'sort_order ASC, id ASC'
  },
  office_section_items: {
    columns: [
      'section_name', 'employee_id', 'employee_name', 'designation', 'email',
      'submission_date', 'work_title', 'work_description',
      'field_1', 'field_2', 'field_3', 'field_4', 'field_5',
      'status', 'priority', 'due_date', 'remarks'
    ],
    required: ['section_name', 'work_title'],
    orderBy: 'id ASC',
    filterColumn: 'section_name'
  },
  field_depot_progress: {
    columns: ['branch', 'sub_division', 'depot_or_unit', 'activity', 'target', 'completed', 'balance', 'status', 'as_on_date', 'remarks'],
    required: ['branch', 'depot_or_unit', 'activity'],
    orderBy: 'id DESC',
    filterColumn: 'branch'
  }
};

const DEPT_WATCH_TABLES = [
  'glance_metrics',
  'depots_master',
  'tss_master',
  'km_locations',
  'ohe_side',
  'psi_side',
  'winter_drive',
  'stiffners',
  'lr_driver',
  'pcee_drive',
  'field_depot_progress',
  'office_section_items'
];

const SESSION_COOKIE = 'trd_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

module.exports = {
  WINTER_DEPOTS,
  OFFICE_SECTIONS,
  FIELD_BRANCHES,
  SUB_DIVISIONS,
  DEPARTMENT_FIELD_DEFS,
  TABLE_CONFIG,
  DEPT_WATCH_TABLES,
  SESSION_COOKIE,
  SESSION_TTL_MS,
  MIME_TYPES
};
