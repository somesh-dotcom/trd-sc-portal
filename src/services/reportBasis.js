'use strict';

const { OFFICE_SECTIONS } = require('../config/constants');
const { matchesTextQuery, shortDepotCode } = require('../utils/dates');
const { countByStatus } = require('./dashboardService');

const BASIS_LABELS = {
  category: 'Category-Wise (Standard Segregated)',
  issues: 'Issues & Pending Action Basis',
  task: 'Task & Activity Basis',
  pole: 'Pole / KM Location & Depot Basis',
  subdiv: 'Sub-Division Wise Basis',
  department: 'Department-Wise Basis',
  status: 'Status & Priority Basis'
};

function priorityRank(p) {
  const v = String(p || '').toLowerCase();
  if (v === 'high') return 0;
  if (v === 'medium') return 1;
  return 2;
}

function statusRank(s) {
  const v = String(s || '').toLowerCase();
  if (v === 'on hold') return 0;
  if (v === 'pending') return 1;
  if (v === 'in progress') return 2;
  if (v === 'not started') return 3;
  return 4;
}

function buildBasisSheets({
  basis,
  isAdminUser,
  userDept,
  subtitle,
  deptRows,
  fieldProgressRows,
  oheAll,
  psiAll,
  kmRows,
  stiffRows,
  lrRows,
  pceeRows,
  subdivFilter,
  depotFilter,
  buildDeptSheetFn
}) {
  if (basis === 'issues') {
    const issueDeptRows = deptRows
      .filter(r => {
        const st = String(r.status || '').toLowerCase();
        const pr = String(r.priority || '').toLowerCase();
        const hasIssueText = matchesTextQuery([r.field_3, r.work_description, r.remarks], 'issue') ||
          matchesTextQuery([r.field_3, r.work_description, r.remarks], 'mismatch') ||
          matchesTextQuery([r.field_3, r.work_description, r.remarks], 'conflict') ||
          matchesTextQuery([r.field_3, r.work_description, r.remarks], 'pending') ||
          matchesTextQuery([r.field_3, r.work_description, r.remarks], 'obstruction') ||
          matchesTextQuery([r.field_3, r.work_description, r.remarks], 'fault');
        return st !== 'completed' || pr === 'high' || hasIssueText;
      })
      .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority) || statusRank(a.status) - statusRank(b.status) || a.id - b.id);

    const issuesRegister = {
      key: 'issues_register',
      name: 'Issues Register',
      title: 'TRD SECUNDERABAD — ISSUES & PENDING ACTION REPORT',
      subtitle,
      headers: [
        'Department', 'Emp ID', 'Employee', 'Task / Title',
        'Project / Site (Pole/Loc)', 'Technical Issue / Cause',
        'Action / Remarks', 'Priority', 'Status', 'Due Date'
      ],
      rows: issueDeptRows.map(r => [
        r.section_name, r.employee_id, r.employee_name, r.work_title,
        r.field_1, r.field_3 || r.work_description,
        r.field_4 || r.remarks, r.priority, r.status, r.due_date
      ])
    };

    const highPriorityRows = issueDeptRows.filter(
      r => String(r.priority || '').toLowerCase() === 'high' || ['on hold', 'not started'].includes(String(r.status || '').toLowerCase())
    );
    const highPrioritySheet = {
      key: 'issues_high_priority',
      name: 'High Priority Issues',
      title: 'HIGH PRIORITY, ON HOLD & ESCALATED ISSUES',
      subtitle,
      headers: issuesRegister.headers,
      rows: highPriorityRows.map(r => [
        r.section_name, r.employee_id, r.employee_name, r.work_title,
        r.field_1, r.field_3 || r.work_description,
        r.field_4 || r.remarks, r.priority, r.status, r.due_date
      ])
    };

    const outSheets = [issuesRegister, highPrioritySheet];

    if (isAdminUser) {
      const fieldIssues = [];
      for (const fp of fieldProgressRows) {
        if (String(fp.status || '').toLowerCase() !== 'completed') {
          fieldIssues.push([
            `Field Progress (${fp.branch})`, fp.sub_division, fp.depot_or_unit,
            fp.activity, fp.target, fp.completed, fp.balance,
            `${fp.status}${fp.remarks ? ` — ${fp.remarks}` : ''}`
          ]);
        }
      }
      for (const st of stiffRows) {
        const balNum = Number(st.balance);
        const needsWork = String(st.cumulative || '').trim() === '' || (Number.isFinite(balNum) && balNum > 0);
        if (needsWork) {
          fieldIssues.push([
            'RRA Stiffners', '', st.depot,
            'Stiffner target pending / balance', st.total_target || 'Not Set',
            st.cumulative || '0', st.balance || 'Pending',
            st.remarks || 'Pending entry / completion'
          ]);
        }
      }
      for (const lr of lrRows) {
        if (!String(lr.lr_taken_on || '').trim() || !String(lr.due_date || '').trim()) {
          fieldIssues.push([
            'LR of Driver', '', lr.depot,
            `Driver LR pending update (${lr.driver_name || lr.tcar_no || 'Unit'})`,
            lr.lr_section || '—', lr.lr_taken_on || 'Missing', lr.due_date || 'Due Missing',
            lr.remarks || 'LR dates to be updated'
          ]);
        }
      }
      outSheets.push({
        key: 'issues_field_balance',
        name: 'Field Pending Issues',
        title: 'FIELD DEPOTS PENDING WORK & BALANCE ISSUES',
        subtitle,
        headers: ['Source', 'Sub-Division', 'Depot / Unit', 'Issue / Pending Item', 'Target / Ref', 'Done', 'Balance / Due', 'Status / Remarks'],
        rows: fieldIssues
      });
    }

    return { sheets: outSheets, defaultSheetKey: 'issues_register' };
  }

  if (basis === 'task') {
    const taskGroups = new Map();
    const addToTaskGroup = (deptOrBranch, taskName, status) => {
      const cleanTask = String(taskName || 'General Task').trim();
      const k = `${deptOrBranch}::${cleanTask}`;
      if (!taskGroups.has(k)) {
        taskGroups.set(k, { source: deptOrBranch, task: cleanTask, total: 0, completed: 0, in_progress: 0, pending: 0, hold_ns: 0 });
      }
      const g = taskGroups.get(k);
      g.total++;
      const s = String(status || '').toLowerCase();
      if (s === 'completed') g.completed++;
      else if (s === 'in progress') g.in_progress++;
      else if (s === 'pending') g.pending++;
      else g.hold_ns++;
    };

    for (const r of deptRows) addToTaskGroup(r.section_name, r.field_2 || r.work_title, r.status);
    if (isAdminUser) {
      for (const fp of fieldProgressRows) addToTaskGroup(`${fp.branch} Field`, fp.activity, fp.status);
    }

    const taskSummaryRows = Array.from(taskGroups.values())
      .sort((a, b) => b.total - a.total || a.source.localeCompare(b.source))
      .map(g => [
        g.source, g.task, g.total, g.completed, g.in_progress, g.pending, g.hold_ns,
        `${g.total > 0 ? Math.round((g.completed / g.total) * 100) : 0}%`
      ]);

    const taskDetailRows = [
      ...deptRows.map(r => [
        r.field_2 || r.work_title, r.section_name, r.employee_name,
        r.field_1 || '—', r.priority, r.status, r.submission_date, r.due_date
      ]),
      ...(isAdminUser ? fieldProgressRows.map(fp => [
        fp.activity, `${fp.branch} Field`, fp.depot_or_unit,
        fp.sub_division || fp.depot_or_unit, 'Normal', fp.status, fp.as_on_date, '—'
      ]) : [])
    ].sort((a, b) => String(a[0]).localeCompare(String(b[0])));

    return {
      sheets: [
        {
          key: 'task_summary',
          name: 'Task Summary',
          title: 'TASK & ACTIVITY WISE SUMMARY REPORT',
          subtitle,
          headers: ['Department / Branch', 'Task / Activity Category', 'Total', 'Completed', 'In Progress', 'Pending', 'On Hold / Not Started', 'Completion %'],
          rows: taskSummaryRows
        },
        {
          key: 'task_details',
          name: 'Task Details',
          title: 'DETAILED TASK-WISE WORK LOG',
          subtitle,
          headers: ['Task / Activity', 'Dept / Branch', 'Employee / Unit', 'Location / Site', 'Priority', 'Status', 'Date', 'Due Date'],
          rows: taskDetailRows
        }
      ],
      defaultSheetKey: 'task_summary'
    };
  }

  if (basis === 'pole') {
    if (!isAdminUser) {
      const locMap = new Map();
      for (const r of deptRows) {
        const loc = String(r.field_1 || 'Unspecified Site').trim();
        if (!locMap.has(loc)) {
          locMap.set(loc, { location: loc, total: 0, completed: 0, active: 0, tasks: new Set() });
        }
        const entry = locMap.get(loc);
        entry.total++;
        if (String(r.status || '').toLowerCase() === 'completed') entry.completed++;
        else entry.active++;
        if (r.work_title) entry.tasks.add(r.work_title);
      }
      const locSummaryRows = Array.from(locMap.values()).map(v => [
        v.location, userDept, v.total, v.completed, v.active, Array.from(v.tasks).slice(0, 3).join('; ')
      ]);
      const poleWorksSheet = {
        key: 'pole_works',
        name: 'Location Works',
        title: `${userDept} — LOCATION / POLE / SITE WISE REPORT`,
        subtitle,
        headers: ['Site / Location / Pole', 'Emp ID', 'Employee', 'Work Title', 'Work Category', 'Status', 'Priority', 'Date'],
        rows: deptRows.map(r => [r.field_1, r.employee_id, r.employee_name, r.work_title, r.field_2, r.status, r.priority, r.submission_date])
      };
      return {
        sheets: [
          {
            key: 'pole_location_summary',
            name: 'Location Summary',
            title: `${userDept} — LOCATION & SITE SUMMARY`,
            subtitle,
            headers: ['Site / Location / Pole', 'Department', 'Total Entries', 'Completed', 'Pending / Active', 'Tasks Covered'],
            rows: locSummaryRows
          },
          poleWorksSheet
        ],
        defaultSheetKey: 'pole_location_summary'
      };
    }

    const filteredOhe = oheAll.filter(u => (subdivFilter === 'ALL' || u.sub_division === subdivFilter) && (depotFilter === 'ALL' || u.depot_name === depotFilter));
    const poleSummaryRows = filteredOhe.map(u => {
      const code = shortDepotCode(u.depot_name);
      const kmMatches = kmRows.filter(k => shortDepotCode(k.depot) === code);
      const kmSample = kmMatches
        .slice(0, 3)
        .map(k => [k.tss_name ? `TSS ${k.tss_name}(${k.tss_km})` : '', k.ssp_name ? `SSP ${k.ssp_name}(${k.ssp_km})` : '', k.sp_name ? `SP ${k.sp_name}(${k.sp_km})` : ''].filter(Boolean).join(' '))
        .filter(Boolean)
        .join(' | ');
      const stiff = stiffRows.find(s => shortDepotCode(s.depot) === code);
      const pcee = pceeRows.find(p => shortDepotCode(p.depot) === code);
      const siteCount = deptRows.filter(r => matchesTextQuery([r.field_1, r.work_description], code) || matchesTextQuery([r.field_1], u.depot_name)).length;
      return [
        u.sub_division, u.depot_name, kmMatches.length, kmSample || '—',
        stiff ? (stiff.balance || stiff.cumulative || 'Listed') : '—',
        pcee ? (pcee.trees_cut || pcee.bonds_checked || 'Listed') : '—',
        siteCount
      ];
    });

    return {
      sheets: [
        {
          key: 'pole_location_summary',
          name: 'Pole & Depot Summary',
          title: 'POLE / KM LOCATION & DEPOT WISE REPORT',
          subtitle,
          headers: ['Sub-Division', 'Depot / Unit', 'KM Pole Spans', 'TSS/SSP/SP Pole KM Locations', 'Stiffners', 'PCEE Drive', 'Site Dept Works'],
          rows: poleSummaryRows
        },
        {
          key: 'km_locations',
          name: 'KM Pole Spans',
          title: 'TSS-SSP-SP KM POLE LOCATIONS',
          subtitle,
          headers: ['Depot', 'TSS-26', 'TSS KM Location', 'SSP-81', 'SSP KM Location', 'SP-29', 'SP KM Location'],
          rows: kmRows.map(r => [r.depot, r.tss_name, r.tss_km, r.ssp_name, r.ssp_km, r.sp_name, r.sp_km])
        },
        {
          key: 'pole_works',
          name: 'Site & Location Works',
          title: 'SITE, LOCATION & FIELD DEPOT WORK ENTRIES',
          subtitle,
          headers: ['Project / Pole / Location', 'Department', 'Employee', 'Work Title', 'Status', 'Priority', 'Date'],
          rows: deptRows.map(r => [r.field_1, r.section_name, r.employee_name, r.work_title, r.status, r.priority, r.submission_date])
        }
      ],
      defaultSheetKey: 'pole_location_summary'
    };
  }

  if (basis === 'subdiv' && isAdminUser) {
    const subdivs = ['DEE/TRD/SC', 'ADEE/TRD/KZJ', 'ADEE/TRD/BPA', 'ADEE/TRD/TDU'];
    const subdivRows = subdivs
      .filter(sd => subdivFilter === 'ALL' || sd === subdivFilter)
      .map(sd => {
        const oheCnt = oheAll.filter(u => u.sub_division === sd).length;
        const psiCnt = psiAll.filter(u => u.sub_division === sd).length;
        const fp = fieldProgressRows.filter(r => r.sub_division === sd);
        const fpDone = fp.filter(r => String(r.status || '').toLowerCase() === 'completed').length;
        const unitNames = oheAll.filter(u => u.sub_division === sd).map(u => shortDepotCode(u.depot_name)).join(', ');
        return [sd, oheCnt, psiCnt, fp.length, fpDone, fp.length - fpDone, unitNames];
      });
    return {
      sheets: [
        {
          key: 'subdiv_summary',
          name: 'Sub-Division Summary',
          title: 'SUB-DIVISION WISE TRD POSITION REPORT',
          subtitle,
          headers: ['Sub-Division', 'OHE Depots', 'PSI TSS Count', 'Field Progress Logs', 'Completed', 'Pending / Active', 'Depot Codes'],
          rows: subdivRows
        },
        {
          key: 'ohe_side',
          name: 'OHE Units by Sub-Div',
          title: 'OHE SIDE — SUB-DIVISION WISE UNITS',
          subtitle,
          headers: ['Sl No', 'Sub-Division', 'Depot / Unit'],
          rows: oheAll.filter(r => subdivFilter === 'ALL' || r.sub_division === subdivFilter).map(r => [r.sl_no, r.sub_division, r.depot_name])
        },
        {
          key: 'psi_side',
          name: 'PSI TSS by Sub-Div',
          title: 'PSI SIDE — SUB-DIVISION WISE TSS',
          subtitle,
          headers: ['Sl No', 'Sub-Division', 'TSS'],
          rows: psiAll.filter(r => subdivFilter === 'ALL' || r.sub_division === subdivFilter).map(r => [r.sl_no, r.sub_division, r.tss_name])
        }
      ],
      defaultSheetKey: 'subdiv_summary'
    };
  }

  if (basis === 'department') {
    const depts = isAdminUser ? OFFICE_SECTIONS : [userDept];
    const deptSummaryRows = depts.map(sec => {
      const rows = deptRows.filter(r => r.section_name === sec);
      const st = countByStatus(rows);
      const pct = rows.length > 0 ? Math.round((st.completed / rows.length) * 100) : 0;
      return [sec, rows.length, st.completed, st.in_progress, st.pending, st.on_hold, st.not_started, `${pct}%`];
    });
    const detailSheets = depts.map(sec => buildDeptSheetFn(sec, deptRows.filter(r => r.section_name === sec), subtitle));
    return {
      sheets: [
        {
          key: 'dept_summary',
          name: 'Department Summary',
          title: 'DEPARTMENT-WISE PERFORMANCE & WORK REPORT',
          subtitle,
          headers: ['Department', 'Total Entries', 'Completed', 'In Progress', 'Pending', 'On Hold', 'Not Started', 'Completion %'],
          rows: deptSummaryRows
        },
        ...detailSheets
      ],
      defaultSheetKey: 'dept_summary'
    };
  }

  if (basis === 'status') {
    const statuses = ['Completed', 'In Progress', 'Pending', 'On Hold', 'Not Started'];
    const totalCount = deptRows.length;
    const statusSummaryRows = statuses.map(st => {
      const matching = deptRows.filter(r => String(r.status || '').toLowerCase() === st.toLowerCase());
      const hi = matching.filter(r => String(r.priority || '').toLowerCase() === 'high').length;
      const med = matching.filter(r => String(r.priority || '').toLowerCase() === 'medium').length;
      const lo = matching.filter(r => String(r.priority || '').toLowerCase() === 'low').length;
      const pct = totalCount > 0 ? Math.round((matching.length / totalCount) * 100) : 0;
      return [st, matching.length, hi, med, lo, `${pct}%`];
    });
    const sortedRecords = [...deptRows].sort((a, b) => statusRank(a.status) - statusRank(b.status) || priorityRank(a.priority) - priorityRank(b.priority));
    return {
      sheets: [
        {
          key: 'status_summary',
          name: 'Status Summary',
          title: 'STATUS & PRIORITY BASIS SUMMARY REPORT',
          subtitle,
          headers: ['Status', 'Total', 'High Priority', 'Medium Priority', 'Low Priority', 'Share %'],
          rows: statusSummaryRows
        },
        {
          key: 'status_records',
          name: 'Records by Status',
          title: 'RECORDS GROUPED BY STATUS & PRIORITY',
          subtitle,
          headers: ['Status', 'Priority', 'Department', 'Employee', 'Task / Title', 'Site / Location', 'Submission Date', 'Due Date'],
          rows: sortedRecords.map(r => [r.status, r.priority, r.section_name, r.employee_name, r.work_title, r.field_1, r.submission_date, r.due_date])
        }
      ],
      defaultSheetKey: 'status_summary'
    };
  }

  return null;
}

module.exports = {
  BASIS_LABELS,
  buildBasisSheets
};
