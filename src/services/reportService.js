'use strict';

const { WINTER_DEPOTS, OFFICE_SECTIONS, DEPARTMENT_FIELD_DEFS } = require('../config/constants');
const { buildPeriodRange, rowInRange, matchesTextQuery, shortDepotCode } = require('../utils/dates');
const { countByStatus } = require('./dashboardService');
const { buildReportAnalysis } = require('./reportAnalysis');
const { BASIS_LABELS, buildBasisSheets } = require('./reportBasis');

function buildDeptSheet(sectionName, rows, subtitle) {
  const [f1, f2, f3, f4, f5] = DEPARTMENT_FIELD_DEFS[sectionName] || DEPARTMENT_FIELD_DEFS.TECHNICAL;
  const headers = [
    'Employee ID', 'Employee Name', 'Designation', 'Email', 'Submission Date',
    'Work Title / Task', 'Work Description', f1, f2, f3, f4, f5,
    'Status', 'Priority', 'Due Date', 'Remarks'
  ];
  const mapped = rows.map(r => [
    r.employee_id, r.employee_name, r.designation, r.email, r.submission_date,
    r.work_title, r.work_description, r.field_1, r.field_2, r.field_3, r.field_4, r.field_5,
    r.status, r.priority, r.due_date, r.remarks
  ]);
  return {
    key: `dept_${sectionName}`,
    name: sectionName,
    title: `${sectionName} DEPARTMENT — WORK SUBMISSION REPORT`,
    subtitle,
    headers,
    rows: mapped
  };
}

function buildReportPayload(db, user, query) {
  const period = String(query.get('period') || 'all').toLowerCase();
  const range = buildPeriodRange(
    period,
    query.get('date'),
    query.get('from'),
    query.get('to'),
    query.get('month'),
    query.get('year')
  );
  const basisRaw = String(query.get('basis') || 'category').toLowerCase();
  const basis = BASIS_LABELS[basisRaw] ? basisRaw : 'category';
  const statusFilter = String(query.get('status') || 'ALL').trim();
  const priorityFilter = String(query.get('priority') || 'ALL').trim();
  const taskFilter = String(query.get('task') || '').trim();
  const poleFilter = String(query.get('pole') || '').trim();
  const searchFilter = String(query.get('search') || '').trim();
  const categoryFilter = String(query.get('category') || 'ALL').trim().toUpperCase();
  const generatedOn = new Date().toISOString().slice(0, 19).replace('T', ' ');

  if (user.role_type === 'DEPARTMENT') {
    const dept = user.department;
    const isSupervisor = String(user.email || '').toLowerCase() === 'hello@gmail.com';
    const rawRows = isSupervisor
      ? db.prepare('SELECT * FROM office_section_items WHERE section_name = ? ORDER BY id ASC').all(dept)
      : db.prepare('SELECT * FROM office_section_items WHERE section_name = ? AND lower(email) = lower(?) ORDER BY id ASC').all(dept, user.email);

    const filtered = rawRows.filter(r => {
      if (!rowInRange(r.submission_date, r.updated_at, range)) return false;
      if (statusFilter !== 'ALL' && String(r.status || '').toLowerCase() !== statusFilter.toLowerCase()) return false;
      if (priorityFilter !== 'ALL' && String(r.priority || '').toLowerCase() !== priorityFilter.toLowerCase()) return false;
      if (!matchesTextQuery([r.work_title, r.work_description, r.field_2, r.field_3, r.field_4], taskFilter)) return false;
      if (!matchesTextQuery([r.field_1, r.field_3, r.field_4, r.remarks], poleFilter)) return false;
      if (!matchesTextQuery(Object.values(r), searchFilter)) return false;
      return true;
    });
    const statusCounts = countByStatus(filtered);
    const subtitle = `User: ${user.display_name} (${user.email}) | Dept: ${dept} | Basis: ${BASIS_LABELS[basis]} | Period: ${range.label} | Status: ${statusFilter}${taskFilter ? ` | Task: ${taskFilter}` : ''}${poleFilter ? ` | Location: ${poleFilter}` : ''} | Generated: ${generatedOn}`;

    const deptSheet = buildDeptSheet(dept, filtered, subtitle);
    const basisResult = basis !== 'category'
      ? buildBasisSheets({
          basis,
          isAdminUser: false,
          userDept: dept,
          subtitle,
          deptRows: filtered,
          fieldProgressRows: [],
          oheAll: [],
          psiAll: [],
          kmRows: [],
          stiffRows: [],
          lrRows: [],
          pceeRows: [],
          subdivFilter: 'ALL',
          depotFilter: 'ALL',
          buildDeptSheetFn: buildDeptSheet
        })
      : null;

    const coreSheets = basisResult ? basisResult.sheets : [deptSheet];
    const analysis = buildReportAnalysis({
      isAdminUser: false,
      deptRows: filtered,
      fieldProgressRows: [],
      sheets: [deptSheet],
      category: 'OFFICE_SECTIONS',
      scope: 'my',
      range,
      statusFilter,
      priorityFilter,
      taskFilter,
      poleFilter,
      searchFilter,
      subdivFilter: 'ALL',
      depotFilter: 'ALL',
      targetDept: dept
    });
    analysis.how_generated.unshift({
      filter: 'Report Basis',
      selected: BASIS_LABELS[basis],
      effect: `View and export structured on ${BASIS_LABELS[basis]} (${coreSheets.length} sheet(s)).`
    });

    const summarySheet = {
      key: 'summary',
      name: 'Summary',
      title: `TRD SECUNDERABAD — ${user.display_name.toUpperCase()} (${dept}) REPORT SUMMARY`,
      subtitle,
      headers: ['Metric', 'Value'],
      rows: [
        ['Report Basis', BASIS_LABELS[basis]],
        ['Department', dept],
        ['Employee Name', user.display_name],
        ['Employee ID', user.employee_id || '—'],
        ['Designation', user.designation || '—'],
        ['Email', user.email],
        ['Period', range.label],
        ['Status Filter', statusFilter],
        ['Priority Filter', priorityFilter],
        ['Task Filter', taskFilter || 'All'],
        ['Pole / Location Filter', poleFilter || 'All'],
        ['Total Matching Records', filtered.length],
        ['Completed', statusCounts.completed],
        ['In Progress', statusCounts.in_progress],
        ['Pending', statusCounts.pending],
        ['On Hold', statusCounts.on_hold],
        ['Not Started', statusCounts.not_started]
      ]
    };

    const singleSheetKey = String(query.get('sheet') || '').trim();
    const finalSheets = singleSheetKey
      ? [...coreSheets, summarySheet].filter(s => s.key === singleSheetKey)
      : [...coreSheets, summarySheet];

    return {
      title: `${dept} User Report (${BASIS_LABELS[basis]}) — ${user.display_name}`,
      basis,
      basis_label: BASIS_LABELS[basis],
      default_sheet_key: basisResult ? basisResult.defaultSheetKey : 'summary',
      period_label: range.label,
      generated_at: generatedOn,
      summary: {
        total_records: filtered.length,
        sheets_count: finalSheets.length,
        ...statusCounts
      },
      analysis,
      sheets: finalSheets
    };
  }

  let scope = String(query.get('scope') || 'all').toLowerCase();
  if (categoryFilter !== 'ALL' && scope === 'all') {
    if (categoryFilter === 'GLANCE') scope = 'glance';
    else if (categoryFilter === 'OFFICE_SECTIONS') scope = 'departments';
    else if (categoryFilter === 'FIELD_DEPOTS') scope = 'field';
  }
  const targetDept = String(query.get('department') || 'ALL').toUpperCase();
  const subdivFilter = String(query.get('subdiv') || 'ALL').trim();
  const depotFilter = String(query.get('depot') || 'ALL').trim();
  const selectedKeys = String(query.get('sheets') || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

  const filterNote = [
    `Basis: ${BASIS_LABELS[basis]}`,
    `Category: ${categoryFilter !== 'ALL' ? categoryFilter : scope.toUpperCase()}`,
    `Period: ${range.label}`,
    statusFilter !== 'ALL' ? `Status: ${statusFilter}` : '',
    priorityFilter !== 'ALL' ? `Priority: ${priorityFilter}` : '',
    subdivFilter !== 'ALL' ? `SubDiv: ${subdivFilter}` : '',
    depotFilter !== 'ALL' ? `Depot: ${depotFilter}` : '',
    targetDept !== 'ALL' && scope !== 'department' ? `Dept: ${targetDept}` : '',
    taskFilter ? `Task: ${taskFilter}` : '',
    poleFilter ? `Pole/Loc: ${poleFilter}` : ''
  ].filter(Boolean).join(' | ');
  const subtitle = `SOUTH CENTRAL RAILWAY — TRD SECUNDERABAD DIVISION | ${filterNote} | Generated: ${generatedOn} | By: ${user.display_name}`;

  const allDeptRows = db
    .prepare('SELECT * FROM office_section_items ORDER BY section_name ASC, id ASC')
    .all()
    .filter(r => {
      if (!rowInRange(r.submission_date, r.updated_at, range)) return false;
      if (statusFilter !== 'ALL' && String(r.status || '').toLowerCase() !== statusFilter.toLowerCase()) return false;
      if (priorityFilter !== 'ALL' && String(r.priority || '').toLowerCase() !== priorityFilter.toLowerCase()) return false;
      if (!matchesTextQuery([r.work_title, r.work_description, r.field_2, r.field_3, r.field_4], taskFilter)) return false;
      if (!matchesTextQuery([r.field_1, r.field_3, r.field_4, r.remarks], poleFilter)) return false;
      if (!matchesTextQuery(Object.values(r), searchFilter)) return false;
      return true;
    });

  const oheAll = db.prepare('SELECT * FROM ohe_side ORDER BY sl_no ASC, id ASC').all();
  const psiAll = db.prepare('SELECT * FROM psi_side ORDER BY sl_no ASC, id ASC').all();

  let allowedDepotCodes = null;
  if (depotFilter !== 'ALL') {
    allowedDepotCodes = new Set([shortDepotCode(depotFilter), depotFilter.toUpperCase()]);
  } else if (subdivFilter !== 'ALL') {
    allowedDepotCodes = new Set(
      oheAll.filter(u => u.sub_division === subdivFilter).map(u => shortDepotCode(u.depot_name))
    );
  }
  const matchDepot = code => !allowedDepotCodes || allowedDepotCodes.has(shortDepotCode(code)) || allowedDepotCodes.has(String(code || '').toUpperCase());

  const applyGenericFilter = (row, taskFields, poleFields) => {
    if (taskFilter && !matchesTextQuery(taskFields, taskFilter)) return false;
    if (poleFilter && !matchesTextQuery(poleFields, poleFilter)) return false;
    if (searchFilter && !matchesTextQuery(Object.values(row), searchFilter)) return false;
    return true;
  };

  const fieldProgressRows = db
    .prepare('SELECT * FROM field_depot_progress ORDER BY id DESC')
    .all()
    .filter(r => {
      if (!rowInRange(r.as_on_date, r.updated_at, range)) return false;
      if (subdivFilter !== 'ALL' && r.sub_division !== subdivFilter) return false;
      if (!matchDepot(r.depot_or_unit)) return false;
      if (statusFilter !== 'ALL' && String(r.status || '').toLowerCase() !== statusFilter.toLowerCase()) return false;
      return applyGenericFilter(r, [r.activity, r.branch, r.remarks], [r.depot_or_unit, r.sub_division, r.remarks]);
    });

  const glanceRows = db
    .prepare('SELECT * FROM glance_metrics ORDER BY sort_order ASC, id ASC')
    .all()
    .filter(g => applyGenericFilter(g, [g.tile_group, g.label], [g.tile_group, g.label, g.unit]));
  const depotsRows = db
    .prepare('SELECT * FROM depots_master ORDER BY sl_no ASC, id ASC')
    .all()
    .filter(r => matchDepot(r.code) && applyGenericFilter(r, [r.name, r.code], [r.code, r.name]));
  const tssRows = db
    .prepare('SELECT * FROM tss_master ORDER BY sl_no ASC, id ASC')
    .all()
    .filter(r => matchDepot(r.code) && applyGenericFilter(r, [r.name, r.code], [r.code, r.name]));
  const kmRows = db
    .prepare('SELECT * FROM km_locations ORDER BY sort_order ASC, id ASC')
    .all()
    .filter(r => matchDepot(r.depot) && applyGenericFilter(r, [r.tss_name, r.ssp_name, r.sp_name], [r.depot, r.tss_name, r.tss_km, r.ssp_name, r.ssp_km, r.sp_name, r.sp_km]));
  const oheRows = oheAll.filter(r => (subdivFilter === 'ALL' || r.sub_division === subdivFilter) && matchDepot(r.depot_name) && applyGenericFilter(r, [r.depot_name, r.sub_division], [r.sub_division, r.depot_name]));
  const psiRows = psiAll.filter(r => (subdivFilter === 'ALL' || r.sub_division === subdivFilter) && applyGenericFilter(r, [r.tss_name, r.sub_division], [r.sub_division, r.tss_name]));
  const winterRows = db
    .prepare('SELECT * FROM winter_drive ORDER BY sort_order ASC, id ASC')
    .all()
    .filter(r => applyGenericFilter(r, [r.item_name], [r.item_name]));
  const stiffRows = db
    .prepare('SELECT * FROM stiffners ORDER BY sort_order ASC, id ASC')
    .all()
    .filter(r => matchDepot(r.depot) && applyGenericFilter(r, ['Stiffners', r.remarks], [r.depot, r.remarks]));
  const lrRows = db
    .prepare('SELECT * FROM lr_driver ORDER BY sort_order ASC, id ASC')
    .all()
    .filter(r => matchDepot(r.depot) && applyGenericFilter(r, [r.driver_name, r.tcar_no, r.lr_section], [r.depot, r.lr_section, r.tcar_no]));
  const pceeRows = db
    .prepare('SELECT * FROM pcee_drive ORDER BY sort_order ASC, id ASC')
    .all()
    .filter(r => matchDepot(r.depot) && applyGenericFilter(r, ['PCEE Drive', r.remarks], [r.depot, r.remarks]));

  const wantSheet = key => {
    if (scope === 'selected') return selectedKeys.includes(key);
    if (scope === 'all') return true;
    if (scope === 'glance') return key === 'glance';
    if (scope === 'departments') return key.startsWith('dept_');
    if (scope === 'department') return key === `dept_${targetDept}`;
    if (scope === 'field') return ['depots_master', 'tss_master', 'km_locations', 'ohe_side', 'psi_side', 'winter_drive', 'stiffners', 'lr_driver', 'pcee_drive', 'field_progress'].includes(key);
    return true;
  };

  const sheets = [];

  if (wantSheet('glance')) {
    sheets.push({
      key: 'glance',
      name: 'TRD At A Glance',
      title: 'TRD/SC AT A GLANCE',
      subtitle,
      headers: ['Group', 'Parameter', 'Value', 'Unit'],
      rows: glanceRows.map(g => [g.tile_group, g.label, g.value, g.unit])
    });
  }

  const deptsToLoop = (scope === 'all' && targetDept !== 'ALL' && OFFICE_SECTIONS.includes(targetDept))
    ? [targetDept]
    : OFFICE_SECTIONS;

  for (const sec of deptsToLoop) {
    if (wantSheet(`dept_${sec}`)) {
      const secRows = allDeptRows.filter(r => r.section_name === sec);
      sheets.push(buildDeptSheet(sec, secRows, subtitle));
    }
  }

  const fieldSheetDefs = [
    {
      key: 'depots_master',
      name: 'Depots-26',
      title: 'DEPOTS-26 MASTER LIST',
      headers: ['No.', 'Code', 'Depot Name'],
      rows: depotsRows.map(r => [r.sl_no, r.code, r.name])
    },
    {
      key: 'tss_master',
      name: 'TSS-27',
      title: 'TSS-27 MASTER LIST',
      headers: ['No.', 'Code', 'TSS Name'],
      rows: tssRows.map(r => [r.sl_no, r.code, r.name])
    },
    {
      key: 'km_locations',
      name: 'KM Locations',
      title: 'TSS-SSP-SP KM LOCATIONS',
      headers: ['Depot', 'TSS-26', 'TSS KM Location', 'SSP-81', 'SSP KM Location', 'SP-29', 'SP KM Location'],
      rows: kmRows.map(r => [r.depot, r.tss_name, r.tss_km, r.ssp_name, r.ssp_km, r.sp_name, r.sp_km])
    },
    {
      key: 'ohe_side',
      name: 'OHE Side',
      title: 'OHE SIDE — SUB-DIVISION WISE DEPOTS',
      headers: ['Sl No', 'Sub-Division', 'Depot / Unit'],
      rows: oheRows.map(r => [r.sl_no, r.sub_division, r.depot_name])
    },
    {
      key: 'psi_side',
      name: 'PSI Side',
      title: 'PSI SIDE — SUB-DIVISION WISE TSS',
      headers: ['Sl No', 'Sub-Division', 'TSS'],
      rows: psiRows.map(r => [r.sl_no, r.sub_division, r.tss_name])
    },
    {
      key: 'winter_drive',
      name: 'Winter Drive',
      title: 'WINTER DRIVE PROGRESS',
      headers: ['Sl No', 'Item', ...WINTER_DEPOTS, 'Cum.'],
      rows: winterRows.map(r => {
        let vals = {};
        try { vals = JSON.parse(r.values_json || '{}'); } catch { vals = {}; }
        return [r.sl_no, r.item_name, ...WINTER_DEPOTS.map(d => vals[d] ?? ''), r.cum_value];
      })
    },
    {
      key: 'stiffners',
      name: 'Stiffners',
      title: 'RRA STIFFNERS PROVISION STATUS',
      headers: ['Depot', 'Total Target', 'Cumulative', 'Balance', 'On Date', 'Remarks'],
      rows: stiffRows.map(r => [r.depot, r.total_target, r.cumulative, r.balance, r.on_date, r.remarks])
    },
    {
      key: 'lr_driver',
      name: 'LR of Driver',
      title: 'T/CAR DRIVERS LR POSITION',
      headers: ['Depot', 'T/Car No', 'Name of Driver', 'Phone No CUG', 'LR Section', 'LR Taken On', 'Due Date', 'Remarks'],
      rows: lrRows.map(r => [r.depot, r.tcar_no, r.driver_name, r.phone_cug, r.lr_section, r.lr_taken_on, r.due_date, r.remarks])
    },
    {
      key: 'pcee_drive',
      name: 'PCEE Drive',
      title: 'DEPOT WISE PCEE DRIVE',
      headers: [
        'Depot', 'Trees Cut', 'Trees Pruned', 'Bonds Checked', 'Missing Bonds Provided',
        'Loc Checked Insulation', 'Bonds Provided Insulation', 'Insulators Cleaned', 'Remarks'
      ],
      rows: pceeRows.map(r => [
        r.depot, r.trees_cut, r.trees_pruned, r.bonds_checked, r.missing_bonds_provided,
        r.loc_checked_insulation, r.bonds_provided_insulation, r.insulator_cleaned, r.remarks
      ])
    },
    {
      key: 'field_progress',
      name: 'Field Progress Logs',
      title: 'FIELD DEPOTS PROGRESS LOGS',
      headers: ['Branch', 'Sub-Division', 'Depot / Unit', 'Activity', 'Target', 'Completed', 'Balance', 'Status', 'As On Date', 'Remarks'],
      rows: fieldProgressRows.map(r => [
        r.branch, r.sub_division, r.depot_or_unit, r.activity, r.target,
        r.completed, r.balance, r.status, r.as_on_date, r.remarks
      ])
    }
  ];

  for (const fsDef of fieldSheetDefs) {
    if (wantSheet(fsDef.key)) {
      sheets.push({ ...fsDef, subtitle });
    }
  }

  const scopedDeptRows = (scope === 'department' || (targetDept !== 'ALL' && OFFICE_SECTIONS.includes(targetDept)))
    ? allDeptRows.filter(r => r.section_name === targetDept)
    : allDeptRows;

  const basisResult = basis !== 'category'
    ? buildBasisSheets({
        basis,
        isAdminUser: true,
        userDept: 'ADMIN',
        subtitle,
        deptRows: scopedDeptRows,
        fieldProgressRows,
        oheAll,
        psiAll,
        kmRows,
        stiffRows,
        lrRows,
        pceeRows,
        subdivFilter,
        depotFilter,
        buildDeptSheetFn: buildDeptSheet
      })
    : null;

  const outputSheets = basisResult ? basisResult.sheets : sheets;
  const deptStats = countByStatus(scopedDeptRows);
  const summaryRows = [
    ['Report Basis', BASIS_LABELS[basis]],
    ['Category / Scope', (categoryFilter !== 'ALL' ? categoryFilter : scope.toUpperCase()) + (targetDept !== 'ALL' ? ` (${targetDept})` : '')],
    ['Period', range.label],
    ['Status Filter', statusFilter],
    ['Priority Filter', priorityFilter],
    ['Sub-Division Filter', subdivFilter],
    ['Depot Filter', depotFilter],
    ['Task / Work Filter', taskFilter || 'All'],
    ['Pole / Location Filter', poleFilter || 'All'],
    ['Generated On', generatedOn],
    ['Total Worksheets', outputSheets.length + 1],
    ['Department Records in Period', scopedDeptRows.length],
    ['Completed (Dept)', deptStats.completed],
    ['In Progress (Dept)', deptStats.in_progress],
    ['Pending (Dept)', deptStats.pending],
    ['On Hold (Dept)', deptStats.on_hold],
    ['Not Started (Dept)', deptStats.not_started],
    ...outputSheets.map(s => [`Sheet Rows — ${s.name}`, s.rows.length])
  ];

  const summarySheet = {
    key: 'summary',
    name: 'Summary',
    title: 'TRD SECUNDERABAD — REPORT SUMMARY',
    subtitle,
    headers: ['Report Item', 'Count / Value'],
    rows: summaryRows
  };

  const singleSheetKey = String(query.get('sheet') || '').trim();
  const finalSheets = singleSheetKey
    ? [...outputSheets, summarySheet].filter(s => s.key === singleSheetKey)
    : [...outputSheets, summarySheet];

  const analysis = buildReportAnalysis({
    isAdminUser: true,
    deptRows: scopedDeptRows,
    fieldProgressRows,
    sheets,
    category: categoryFilter,
    scope,
    range,
    statusFilter,
    priorityFilter,
    taskFilter,
    poleFilter,
    searchFilter,
    subdivFilter,
    depotFilter,
    targetDept
  });
  analysis.how_generated.unshift({
    filter: 'Report Basis',
    selected: BASIS_LABELS[basis],
    effect: basis === 'category'
      ? `Standard Category-Wise segregated workbook (${outputSheets.length} worksheet(s)).`
      : `Grouped and formatted specifically on ${BASIS_LABELS[basis]} (${outputSheets.length} focused sheet(s)).`
  });

  return {
    title: `TRD-SC Admin Report (${BASIS_LABELS[basis]})`,
    basis,
    basis_label: BASIS_LABELS[basis],
    default_sheet_key: basisResult ? basisResult.defaultSheetKey : 'summary',
    period_label: range.label,
    generated_at: generatedOn,
    summary: {
      total_records: outputSheets.reduce((acc, s) => acc + s.rows.length, 0),
      sheets_count: finalSheets.length,
      ...deptStats
    },
    analysis,
    sheets: finalSheets
  };
}

module.exports = {
  buildDeptSheet,
  buildReportPayload
};
