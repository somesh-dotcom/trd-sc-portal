'use strict';

const { OFFICE_SECTIONS } = require('../config/constants');
const { countByStatus } = require('./dashboardService');

function buildCountMapList(items, labelFn) {
  const map = new Map();
  for (const item of items) {
    const key = String(labelFn(item) || '').trim();
    if (!key) continue;
    map.set(key, (map.get(key) || 0) + 1);
  }
  return Array.from(map.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 10);
}

function buildReportAnalysis({
  isAdminUser,
  deptRows,
  fieldProgressRows,
  sheets,
  category,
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
}) {
  const totalMatched = sheets.reduce((acc, s) => acc + s.rows.length, 0);

  const glanceSheets = sheets.filter(s => s.key === 'glance');
  const deptSheets = sheets.filter(s => s.key.startsWith('dept_'));
  const fieldSheets = sheets.filter(s => !s.key.startsWith('dept_') && s.key !== 'glance' && s.key !== 'summary');

  const glanceRowsCount = glanceSheets.reduce((a, s) => a + s.rows.length, 0);
  const deptRowsCount = deptSheets.reduce((a, s) => a + s.rows.length, 0);
  const fieldRowsCount = fieldSheets.reduce((a, s) => a + s.rows.length, 0);

  const deptStatus = countByStatus(deptRows);
  const fieldStatus = countByStatus(fieldProgressRows);

  const categoryBreakdown = [
    ...(glanceSheets.length > 0 ? [{
      category: 'TRD At A Glance',
      sheets: glanceSheets.length,
      records: glanceRowsCount,
      completed: glanceRowsCount,
      active: 0,
      share_pct: totalMatched > 0 ? Math.round((glanceRowsCount / totalMatched) * 100) : 0
    }] : []),
    ...(deptSheets.length > 0 ? [{
      category: 'Office Sections',
      sheets: deptSheets.length,
      records: deptRowsCount,
      completed: deptStatus.completed,
      active: deptStatus.in_progress + deptStatus.pending + deptStatus.on_hold + deptStatus.not_started,
      share_pct: totalMatched > 0 ? Math.round((deptRowsCount / totalMatched) * 100) : 0
    }] : []),
    ...(isAdminUser && fieldSheets.length > 0 ? [{
      category: 'Field Depots Progress',
      sheets: fieldSheets.length,
      records: fieldRowsCount,
      completed: fieldStatus.completed,
      active: fieldStatus.in_progress + fieldStatus.pending,
      share_pct: totalMatched > 0 ? Math.round((fieldRowsCount / totalMatched) * 100) : 0
    }] : [])
  ];

  const statusTracked = [...deptRows, ...(isAdminUser ? fieldProgressRows : [])];
  const stCounts = countByStatus(statusTracked);
  const statusTotal = statusTracked.length;
  const statusBreakdown = [
    { status: 'Completed', count: stCounts.completed },
    { status: 'In Progress', count: stCounts.in_progress },
    { status: 'Pending', count: stCounts.pending },
    { status: 'On Hold', count: stCounts.on_hold },
    { status: 'Not Started', count: stCounts.not_started }
  ].map(s => ({
    ...s,
    pct: statusTotal > 0 ? Math.round((s.count / statusTotal) * 100) : 0
  }));

  const priorityBreakdown = ['High', 'Medium', 'Low'].map(p => {
    const cnt = deptRows.filter(r => String(r.priority || '').toLowerCase() === p.toLowerCase()).length;
    return {
      priority: p,
      count: cnt,
      pct: deptRows.length > 0 ? Math.round((cnt / deptRows.length) * 100) : 0
    };
  });

  const activeSections = isAdminUser
    ? OFFICE_SECTIONS.filter(sec => deptSheets.some(s => s.key === `dept_${sec}`))
    : [targetDept];
  const departmentBreakdown = activeSections.map(sec => {
    const rows = deptRows.filter(r => r.section_name === sec);
    const st = countByStatus(rows);
    return {
      department: sec,
      total: rows.length,
      completed: st.completed,
      in_progress: st.in_progress,
      pending: st.pending,
      on_hold: st.on_hold,
      not_started: st.not_started,
      completion_pct: rows.length > 0 ? Math.round((st.completed / rows.length) * 100) : 0
    };
  });

  const topTasks = buildCountMapList(
    [
      ...deptRows.map(r => r.field_2 || r.work_title),
      ...fieldProgressRows.map(r => r.activity)
    ],
    x => x
  );

  const kmMatchedRows = (sheets.find(s => s.key === 'km_locations')?.rows || []);
  const lrMatchedRows = (sheets.find(s => s.key === 'lr_driver')?.rows || []);
  const topLocationsPoles = buildCountMapList(
    [
      ...deptRows.map(r => r.field_1),
      ...fieldProgressRows.map(r => `${r.depot_or_unit}${r.sub_division ? ` (${r.sub_division})` : ''}`),
      ...kmMatchedRows.map(r => `${r[0] || ''} ${r[1] ? `TSS:${r[1]} ${r[2] || ''}` : ''} ${r[3] ? `SSP:${r[3]} ${r[4] || ''}` : ''} ${r[5] ? `SP:${r[5]} ${r[6] || ''}` : ''}`.trim()),
      ...lrMatchedRows.map(r => r[4] || r[0])
    ],
    x => x
  );

  const howGenerated = [
    {
      filter: 'Category / Scope',
      selected: category !== 'ALL' ? category : scope.toUpperCase(),
      effect: `Included ${sheets.length} segregated worksheet(s) covering ${totalMatched} record(s).`
    },
    {
      filter: 'Date Period',
      selected: range.label,
      effect: range.period === 'all'
        ? 'No date cutoff applied; all submission/drive periods included.'
        : 'Filtered submission_date & as_on_date values within selected calendar window.'
    },
    ...(isAdminUser ? [{
      filter: 'Sub-Division & Depot',
      selected: `${subdivFilter} / ${depotFilter}`,
      effect: (subdivFilter === 'ALL' && depotFilter === 'ALL')
        ? 'All 4 Sub-Divisions and 29 Field Units included.'
        : 'Matched only units, KM poles, stiffners, PCEE, LR, and progress logs for the selected jurisdiction.'
    }] : []),
    {
      filter: 'Department',
      selected: isAdminUser ? (scope === 'department' || targetDept !== 'ALL' ? targetDept : 'ALL 10 Sections') : targetDept,
      effect: isAdminUser ? 'Filters Office Section registers while preserving selected Category scope.' : 'Strictly scoped to your own submissions.'
    },
    {
      filter: 'Status & Priority',
      selected: `${statusFilter} / ${priorityFilter}`,
      effect: `Matched ${statusTotal} status-tracked tasks (${stCounts.completed} Completed, ${stCounts.in_progress} In Progress, ${stCounts.pending} Pending).`
    },
    {
      filter: 'Task / Work Type',
      selected: taskFilter || 'Any Task / Activity',
      effect: taskFilter
        ? `Matched work titles, work categories, field activities, and drive items containing "${taskFilter}".`
        : 'All tasks, work types, and maintenance drive items included.'
    },
    {
      filter: 'Pole / KM / Location',
      selected: poleFilter || searchFilter || 'All Locations & Poles',
      effect: (poleFilter || searchFilter)
        ? `Matched poles, KM posts, project sites, depots, and section spans containing "${poleFilter || searchFilter}".`
        : 'All poles, KM posts, yards, substations, and sites included.'
    }
  ];

  return {
    how_generated: howGenerated,
    category_breakdown: categoryBreakdown,
    department_breakdown: departmentBreakdown,
    status_breakdown: statusBreakdown,
    priority_breakdown: priorityBreakdown,
    top_tasks: topTasks,
    top_locations_poles: topLocationsPoles
  };
}

module.exports = {
  buildCountMapList,
  buildReportAnalysis
};
