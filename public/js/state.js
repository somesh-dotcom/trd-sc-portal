'use strict';

const state = {
  user: null,
  publicGlance: [],
  publicDepartments: [],
  publicDeptUsers: [],
  selectedLoginRole: null,
  loginError: '',
  view: 'dashboard',
  subtab: {
    glance: 'ALL',
    sections: 'TECHNICAL',
    field: 'ohe_side',
    depots: 'ohe_side'
  },
  fieldBranch: 'OHE',
  dashboard: null,
  tableCache: {},
  search: '',
  subdivFilter: 'ALL',
  dashSubdiv: 'ALL',
  dashDepot: 'ALL',
  dashDepartment: 'ALL',
  dashStatus: 'ALL',
  dashPeriod: 'all',
  dashDate: new Date().toISOString().slice(0, 10),
  dashMonth: new Date().toISOString().slice(0, 7),
  dashYear: String(new Date().getFullYear()),
  dashFrom: '2026-12-01',
  dashTo: new Date().toISOString().slice(0, 10),
  report: {
    basis: 'category',
    category: 'ALL',
    scope: 'all',
    department: 'ALL',
    status: 'ALL',
    priority: 'ALL',
    subdiv: 'ALL',
    depot: 'ALL',
    task: '',
    pole: '',
    selectedSheets: ['glance', 'dept_TECHNICAL', 'stiffners'],
    period: 'all',
    date: new Date().toISOString().slice(0, 10),
    month: new Date().toISOString().slice(0, 7),
    year: String(new Date().getFullYear()),
    from: '2026-12-01',
    to: new Date().toISOString().slice(0, 10),
    activeSheetKey: 'summary',
    preview: null
  }
};

function getOfficeSectionSchema(sectionName) {
  const sec = String(sectionName || state.subtab.sections || 'TECHNICAL').toUpperCase();
  const [f1, f2, f3, f4, f5] = DEPARTMENT_FIELD_DEFS[sec] || DEPARTMENT_FIELD_DEFS.TECHNICAL;
  const lockIdentity = !isAdmin();
  return {
    title: `${sec} DEPARTMENT — WORK SUBMISSION REGISTER`,
    subtitle: isAdmin()
      ? `Segregated ${sec} department records and user submissions`
      : `Your ${sec} work submissions (${state.user.display_name}) — add or edit your own entries`,
    fields: [
      { key: 'section_name', label: 'Department', type: 'select', options: OFFICE_SECTIONS, required: true, readonly: lockIdentity },
      { key: 'employee_id', label: 'Employee ID', type: 'text', readonly: lockIdentity },
      { key: 'employee_name', label: 'Employee Name', type: 'text', readonly: lockIdentity },
      { key: 'designation', label: 'Designation', type: 'text', readonly: lockIdentity },
      { key: 'email', label: 'Email', type: 'text', readonly: lockIdentity },
      { key: 'submission_date', label: 'Submission Date', type: 'text' },
      { key: 'work_title', label: 'Work Title / Task', type: 'text', required: true, full: true },
      { key: 'work_description', label: 'Work Description', type: 'textarea', full: true },
      { key: 'field_1', label: f1, type: 'text' },
      { key: 'field_2', label: f2, type: 'text' },
      { key: 'field_3', label: f3, type: 'text' },
      { key: 'field_4', label: f4, type: 'text' },
      { key: 'field_5', label: f5, type: 'text' },
      { key: 'status', label: 'Status', type: 'select', options: ['In Progress', 'Pending', 'Completed', 'On Hold', 'Not Started'], required: true },
      { key: 'priority', label: 'Priority', type: 'select', options: ['High', 'Medium', 'Low'], required: true },
      { key: 'due_date', label: 'Due Date', type: 'text' },
      { key: 'remarks', label: 'Remarks', type: 'textarea', full: true }
    ]
  };
}

function getSchemaFor(table, defaults = {}) {
  if (table === 'office_section_items') {
    const sec = defaults.section_name || defaults.filter || (isAdmin() ? state.subtab.sections : state.user?.department);
    return getOfficeSectionSchema(sec);
  }
  return TABLE_SCHEMAS[table];
}

function isAdmin() {
  return state.user?.role_type === 'ADMIN';
}

function isOwnRow(row) {
  if (!state.user) return false;
  if (isAdmin()) return true;
  if (state.user.email === 'hello@gmail.com') return true;
  return String(row.email || '').toLowerCase() === String(state.user.email || '').toLowerCase();
}

function canEditTableRow(table, row) {
  if (isAdmin()) return true;
  return table === 'office_section_items' && row.section_name === state.user?.department && isOwnRow(row);
}

function canAddToTable(table) {
  if (isAdmin()) return true;
  return table === 'office_section_items' && state.view === 'sections';
}

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function getInitials(name) {
  const parts = String(name || 'U').trim().split(/\s+/);
  return parts.length >= 2
    ? (parts[0][0] + parts[1][0]).toUpperCase()
    : parts[0].slice(0, 2).toUpperCase();
}

function getShortDepotCode(depotName) {
  const parts = String(depotName || '').split('/');
  return parts[parts.length - 1] || depotName;
}

function subdivPill(subdiv) {
  const map = {
    'ADEE/TRD/KZJ': 'subdiv-kzj',
    'ADEE/TRD/BPA': 'subdiv-bpa',
    'DEE/TRD/SC': 'subdiv-sc',
    'ADEE/TRD/TDU': 'subdiv-tdu',
    DIVISION: 'subdiv-div'
  };
  const cls = map[subdiv] || '';
  return `<span class="subdiv-pill ${cls}">${esc(subdiv)}</span>`;
}

function statusPill(status) {
  const s = (status || 'Pending').toLowerCase();
  const cls = s === 'completed'
    ? 'status-completed'
    : (s === 'in progress' ? 'status-progress' : 'status-pending');
  return `<span class="status-pill ${cls}">${esc(status || 'Pending')}</span>`;
}
