'use strict';

const ALL_REPORT_SHEET_OPTIONS = [
  { key: 'glance', label: 'TRD At A Glance' },
  ...['TECHNICAL', 'DRAWING', 'WORKS', 'TENDERS', 'BUDGET', 'STORES', 'BILLS', 'ESTABLISHMENT', 'DAR', 'IT'].map(s => ({
    key: `dept_${s}`,
    label: `${s} Dept`
  })),
  { key: 'depots_master', label: 'Depots-26' },
  { key: 'tss_master', label: 'TSS-27' },
  { key: 'km_locations', label: 'KM Locations' },
  { key: 'ohe_side', label: 'OHE Side' },
  { key: 'psi_side', label: 'PSI Side' },
  { key: 'winter_drive', label: 'Winter Drive' },
  { key: 'stiffners', label: 'Stiffners' },
  { key: 'lr_driver', label: 'LR of Driver' },
  { key: 'pcee_drive', label: 'PCEE Drive' },
  { key: 'field_progress', label: 'Field Progress Logs' }
];

const OFFICE_SECTIONS = [
  'TECHNICAL', 'DRAWING', 'WORKS', 'TENDERS', 'BUDGET',
  'STORES', 'BILLS', 'ESTABLISHMENT', 'DAR', 'IT'
];

const SUB_DIVISIONS = ['DEE/TRD/SC', 'ADEE/TRD/KZJ', 'ADEE/TRD/BPA', 'ADEE/TRD/TDU'];

const DEPARTMENT_FIELD_DEFS = {
  TECHNICAL: ['Project / Site', 'Work Category', 'Technical Issue', 'Action Taken', 'Measurement / Output'],
  DRAWING: ['Project / Site', 'Drawing Type', 'Drawing Number', 'Revision', 'Review Status'],
  WORKS: ['Project / Site', 'Work Type', 'Contractor', 'Work Location', 'Completion (%)'],
  TENDERS: ['Tender ID', 'Tender Title', 'Estimated Value (₹)', 'Submission Deadline', 'Tender Stage'],
  BUDGET: ['Budget Head', 'Project / Scheme', 'Allocated Amount (₹)', 'Amount Utilized (₹)', 'Balance Amount (₹)'],
  STORES: ['Item Name', 'Item Code', 'Quantity Received', 'Quantity Issued', 'Stock Balance'],
  BILLS: ['Bill Number', 'Vendor / Contractor', 'Bill Type', 'Bill Amount (₹)', 'Payment Status'],
  ESTABLISHMENT: ['Employee / Staff Name', 'Request Type', 'Reference Number', 'Effective Date', 'Approval Status'],
  DAR: ['DAR Reference', 'Report Date', 'Work / Project', 'Report Type', 'Action Required'],
  IT: ['System / Asset', 'Issue Category', 'Ticket Number', 'Resolution / Action', 'Resolution Date']
};

const DEPOT_WATCH_TABS = [
  { key: 'ohe_side', label: 'OHE Side (29)', table: 'ohe_side' },
  { key: 'psi_side', label: 'PSI Side (27)', table: 'psi_side' },
  { key: 'depots_master', label: 'Depots-26', table: 'depots_master' },
  { key: 'tss_master', label: 'TSS-27', table: 'tss_master' },
  { key: 'km_locations', label: 'KM Locations', table: 'km_locations' },
  { key: 'winter_drive', label: 'Winter Drive', table: 'winter_drive' },
  { key: 'stiffners', label: 'Stiffners', table: 'stiffners' },
  { key: 'pcee_drive', label: 'PCEE Drive', table: 'pcee_drive' },
  { key: 'lr_driver', label: 'LR of Driver', table: 'lr_driver' }
];

const GLANCE_SUBCATEGORIES = [
  { key: 'ALL', label: 'All Glance', mode: 'glance_all' },
  { key: 'RKM', label: 'RKM', mode: 'glance_group' },
  { key: 'TKM', label: 'TKM', mode: 'glance_group' },
  { key: 'SIDINGS', label: 'Sidings', mode: 'glance_group' },
  { key: 'DEPOTS', label: 'Depots (26)', mode: 'table', table: 'depots_master', glanceGroup: 'DEPOTS' },
  { key: 'TSS', label: 'TSS (27)', mode: 'table', table: 'tss_master', glanceGroup: 'TSS' },
  { key: 'SP', label: 'SP', mode: 'km_sp', glanceGroup: 'SP' },
  { key: 'SSP', label: 'SSP', mode: 'km_ssp', glanceGroup: 'SSP' },
  { key: 'LOCATIONS', label: 'All KM Locations', mode: 'table', table: 'km_locations' },
  { key: 'TPC', label: 'TPC', mode: 'glance_group' },
  { key: 'RCC', label: 'RCC', mode: 'glance_group' },
  { key: 'VEH', label: 'VEH', mode: 'glance_group' },
  { key: 'STAFF', label: 'Staff', mode: 'glance_group' }
];

const FIELD_BRANCH_MAP = {
  OHE: [
    { key: 'ohe_side', label: 'OHE Side (29)', type: 'table', table: 'ohe_side' },
    { key: 'winter_drive', label: 'Winter Drive', type: 'table', table: 'winter_drive' },
    { key: 'stiffners', label: 'Stiffners', type: 'table', table: 'stiffners' },
    { key: 'pcee_drive', label: 'PCEE Drive', type: 'table', table: 'pcee_drive' },
    { key: 'prog_OHE', label: 'OHE Progress', type: 'progress', branch: 'OHE' }
  ],
  PSI: [
    { key: 'psi_side', label: 'PSI Side (27)', type: 'table', table: 'psi_side' },
    { key: 'tss_master', label: 'TSS-27 Master', type: 'table', table: 'tss_master' },
    { key: 'km_locations', label: 'TSS-SSP-SP Locations', type: 'table', table: 'km_locations' },
    { key: 'prog_PSI', label: 'PSI Progress', type: 'progress', branch: 'PSI' }
  ],
  RCC: [
    { key: 'prog_RCC', label: 'RCC Progress', type: 'progress', branch: 'RCC' }
  ],
  VEH: [
    { key: 'lr_driver', label: 'LR of Driver', type: 'table', table: 'lr_driver' },
    { key: 'prog_VEH', label: 'VEH Progress', type: 'progress', branch: 'VEH' }
  ],
  TPC: [
    { key: 'prog_TPC', label: 'TPC Progress', type: 'progress', branch: 'TPC' }
  ]
};

const TABLE_SCHEMAS = {
  glance_metrics: {
    title: 'TRD/SC AT A GLANCE',
    subtitle: 'Segregated summary metrics (editing here reflects immediately on Dashboard KPIs)',
    fields: [
      { key: 'tile_group', label: 'Tile Group', type: 'select', options: ['RKM', 'TKM', 'SIDINGS', 'DEPOTS', 'TSS', 'SP', 'SSP', 'TPC', 'RCC', 'VEH', 'STAFF'], required: true },
      { key: 'label', label: 'Description / Parameter', type: 'text', required: true },
      { key: 'value', label: 'Value', type: 'text', required: true },
      { key: 'unit', label: 'Unit', type: 'text' },
      { key: 'sort_order', label: 'Order', type: 'number' }
    ]
  },
  depots_master: {
    title: 'DEPOTS-26 (Master List)',
    subtitle: 'Segregated list of TRD Depots from DEPOTS & TSS sheet',
    fields: [
      { key: 'sl_no', label: 'No.', type: 'number', required: true },
      { key: 'code', label: 'Code', type: 'text', required: true },
      { key: 'name', label: 'Depot Name', type: 'text', required: true }
    ]
  },
  tss_master: {
    title: 'TSS-27 (Master List)',
    subtitle: 'Segregated list of Traction Sub-Stations from DEPOTS & TSS sheet',
    fields: [
      { key: 'sl_no', label: 'No.', type: 'number', required: true },
      { key: 'code', label: 'Code', type: 'text', required: true },
      { key: 'name', label: 'TSS Name', type: 'text', required: true }
    ]
  },
  km_locations: {
    title: 'TSS-SSP-SP KM LOCATIONS',
    subtitle: 'Segregated KM locations by Depot',
    fields: [
      { key: 'depot', label: 'Depot', type: 'text', required: true },
      { key: 'tss_name', label: 'TSS', type: 'text' },
      { key: 'tss_km', label: 'TSS KM Location', type: 'text' },
      { key: 'ssp_name', label: 'SSP', type: 'text' },
      { key: 'ssp_km', label: 'SSP KM Location', type: 'text' },
      { key: 'sp_name', label: 'SP', type: 'text' },
      { key: 'sp_km', label: 'SP KM Location', type: 'text' }
    ]
  },
  ohe_side: {
    title: 'OHE SIDE — Sub-Division Wise Depots',
    subtitle: 'Segregated OHE Side dataset (29 units grouped by Sub-Division)',
    hasSubdivFilter: true,
    fields: [
      { key: 'sl_no', label: 'Sl No', type: 'number', required: true },
      { key: 'sub_division', label: 'Sub-Division', type: 'select', options: SUB_DIVISIONS, required: true },
      { key: 'depot_name', label: 'Depot / Unit', type: 'text', required: true }
    ]
  },
  psi_side: {
    title: 'PSI SIDE — Sub-Division Wise TSS',
    subtitle: 'Segregated PSI Side dataset (27 TSS grouped by Sub-Division)',
    hasSubdivFilter: true,
    fields: [
      { key: 'sl_no', label: 'Sl No', type: 'number', required: true },
      { key: 'sub_division', label: 'Sub-Division', type: 'select', options: SUB_DIVISIONS, required: true },
      { key: 'tss_name', label: 'TSS', type: 'text', required: true }
    ]
  },
  stiffners: {
    title: 'RRA STIFFNERS PROVISION ACROSS RRA CLAMP',
    subtitle: 'Segregated depot-wise Stiffners status (Balance auto-calculates when Target & Cumulative are numeric)',
    fields: [
      { key: 'depot', label: 'Depot', type: 'text', required: true },
      { key: 'total_target', label: 'Total Target', type: 'text' },
      { key: 'cumulative', label: 'Cumulative', type: 'text' },
      { key: 'balance', label: 'Balance (auto if blank)', type: 'text' },
      { key: 'on_date', label: 'On Date', type: 'text' },
      { key: 'remarks', label: 'Remarks', type: 'textarea', full: true }
    ]
  },
  lr_driver: {
    title: 'T/CAR DRIVERS LR POSITION TO OTHER DIVISIONS AND ZONES',
    subtitle: 'Segregated LR of Driver table',
    fields: [
      { key: 'depot', label: 'Depot', type: 'text', required: true },
      { key: 'tcar_no', label: 'T/Car No', type: 'text' },
      { key: 'driver_name', label: 'Name of Driver', type: 'text' },
      { key: 'phone_cug', label: 'Phone No CUG', type: 'text' },
      { key: 'lr_section', label: 'LR Section', type: 'text' },
      { key: 'lr_taken_on', label: 'LR Taken On', type: 'text' },
      { key: 'due_date', label: 'Due Date', type: 'text' },
      { key: 'remarks', label: 'Remarks', type: 'textarea', full: true }
    ]
  },
  pcee_drive: {
    title: 'DEPOT WISE PCEE DRIVE',
    subtitle: 'Segregated PCEE Drive metrics across 21 depots',
    fields: [
      { key: 'depot', label: 'Depot', type: 'text', required: true },
      { key: 'trees_cut', label: 'No. of Trees Cut', type: 'text' },
      { key: 'trees_pruned', label: 'No. of Trees Pruned', type: 'text' },
      { key: 'bonds_checked', label: 'Bonds Checked for Availability', type: 'text' },
      { key: 'missing_bonds_provided', label: 'Missing Bonds Provided', type: 'text' },
      { key: 'loc_checked_insulation', label: 'Loc. Checked for Insulation (T.Circuit)', type: 'text' },
      { key: 'bonds_provided_insulation', label: 'Bonds Provided with Insulation (T.Circuit)', type: 'text' },
      { key: 'insulator_cleaned', label: 'Insulators Cleaned in Vulnerable Area', type: 'text' },
      { key: 'remarks', label: 'Remarks', type: 'textarea', full: true }
    ]
  },
  office_section_items: {
    title: 'Department Work Submission Register',
    subtitle: 'Each department stores its own users, submissions, and department-specific fields',
    fields: []
  },
  field_depot_progress: {
    title: 'Field Depot Progress Register',
    subtitle: 'Segregated progress entries per field branch (OHE, PSI, RCC, VEH, TPC)',
    fields: [
      { key: 'branch', label: 'Branch', type: 'select', options: ['OHE', 'PSI', 'RCC', 'VEH', 'TPC'], required: true },
      { key: 'sub_division', label: 'Sub-Division', type: 'select', options: ['', ...SUB_DIVISIONS] },
      { key: 'depot_or_unit', label: 'Depot / Unit / TSS', type: 'text', required: true },
      { key: 'activity', label: 'Activity / Drive Item', type: 'text', required: true, full: true },
      { key: 'target', label: 'Target', type: 'text' },
      { key: 'completed', label: 'Completed', type: 'text' },
      { key: 'balance', label: 'Balance (auto if blank)', type: 'text' },
      { key: 'status', label: 'Status', type: 'select', options: ['Pending', 'In Progress', 'Completed'], required: true },
      { key: 'as_on_date', label: 'As On Date', type: 'text' },
      { key: 'remarks', label: 'Remarks', type: 'textarea', full: true }
    ]
  }
};

const ICON_EYE = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>`;
const ICON_EDIT = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>`;
const ICON_DELETE = `<svg viewBox="0 0 24 24" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`;
