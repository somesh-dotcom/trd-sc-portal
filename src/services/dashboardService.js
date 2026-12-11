'use strict';

const { WINTER_DEPOTS, OFFICE_SECTIONS, FIELD_BRANCHES } = require('../config/constants');
const { buildPeriodRange, rowInRange, shortDepotCode } = require('../utils/dates');

function countByStatus(rows) {
  const out = { completed: 0, in_progress: 0, pending: 0, on_hold: 0, not_started: 0 };
  for (const r of rows) {
    const s = String(r.status || '').toLowerCase();
    if (s === 'completed') out.completed++;
    else if (s === 'in progress') out.in_progress++;
    else if (s === 'pending') out.pending++;
    else if (s === 'on hold') out.on_hold++;
    else if (s === 'not started') out.not_started++;
  }
  return out;
}

function getDashboardSummary(db, user, query = new URLSearchParams()) {
  const glance = db.prepare('SELECT * FROM glance_metrics ORDER BY sort_order ASC, id ASC').all();
  const count = table => db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get().c;

  const period = String(query.get('period') || 'all').toLowerCase();
  const range = buildPeriodRange(
    period,
    query.get('date'),
    query.get('from'),
    query.get('to'),
    query.get('month'),
    query.get('year')
  );
  const statusFilter = String(query.get('status') || 'ALL').trim();
  const subdivFilter = String(query.get('subdiv') || 'ALL').trim();
  const depotFilter = String(query.get('depot') || 'ALL').trim();
  const deptFilter = String(query.get('department') || 'ALL').toUpperCase();

  if (user.role_type === 'DEPARTMENT') {
    const dept = user.department;
    const isSupervisor = String(user.email || '').toLowerCase() === 'hello@gmail.com';
    const rawItems = isSupervisor
      ? db.prepare('SELECT * FROM office_section_items WHERE section_name = ? ORDER BY id ASC').all(dept)
      : db.prepare('SELECT * FROM office_section_items WHERE section_name = ? AND lower(email) = lower(?) ORDER BY id ASC').all(dept, user.email);

    const deptItems = rawItems.filter(r => {
      if (!rowInRange(r.submission_date, r.updated_at, range)) return false;
      if (statusFilter !== 'ALL' && String(r.status || '').toLowerCase() !== statusFilter.toLowerCase()) return false;
      return true;
    });
    const st = countByStatus(deptItems);

    return {
      user: {
        role_type: user.role_type,
        department: user.department,
        employee_id: user.employee_id,
        designation: user.designation,
        email: user.email,
        display_name: user.display_name
      },
      active_filters: {
        period,
        period_label: range.label,
        status: statusFilter
      },
      glance,
      office_sections: [
        {
          name: dept,
          total: deptItems.length,
          my_total: deptItems.length,
          pending: st.pending,
          in_progress: st.in_progress,
          completed: st.completed,
          on_hold: st.on_hold,
          not_started: st.not_started
        }
      ],
      department_items: deptItems,
      dataset_counts: {
        depots_master: count('depots_master'),
        tss_master: count('tss_master'),
        km_locations: count('km_locations'),
        ohe_side: count('ohe_side'),
        psi_side: count('psi_side'),
        winter_drive: count('winter_drive'),
        stiffners: count('stiffners'),
        lr_driver: count('lr_driver'),
        pcee_drive: count('pcee_drive')
      },
      segregated_snapshots: {
        ohe_units: db.prepare('SELECT id, sl_no, sub_division, depot_name FROM ohe_side ORDER BY sl_no ASC, id ASC').all(),
        stiffners: db.prepare('SELECT id, depot, total_target, cumulative, balance, on_date FROM stiffners ORDER BY sort_order ASC, id ASC').all(),
        pcee_drive: db.prepare('SELECT id, depot, trees_cut, trees_pruned, bonds_checked, insulator_cleaned FROM pcee_drive ORDER BY sort_order ASC, id ASC').all(),
        lr_driver: db.prepare('SELECT id, depot, tcar_no, driver_name, lr_section FROM lr_driver ORDER BY sort_order ASC, id ASC').all()
      },
      meta: {
        winter_depots: WINTER_DEPOTS,
        office_sections: [dept],
        field_branches: FIELD_BRANCHES
      }
    };
  }

  const allDeptItems = db.prepare('SELECT * FROM office_section_items ORDER BY id ASC').all();
  const filteredDeptItems = allDeptItems.filter(r => {
    if (!rowInRange(r.submission_date, r.updated_at, range)) return false;
    if (deptFilter !== 'ALL' && r.section_name !== deptFilter) return false;
    if (statusFilter !== 'ALL' && String(r.status || '').toLowerCase() !== statusFilter.toLowerCase()) return false;
    return true;
  });

  const officeSections = OFFICE_SECTIONS.map(name => {
    const rows = filteredDeptItems.filter(r => r.section_name === name);
    const st = countByStatus(rows);
    return {
      name,
      total: rows.length,
      pending: st.pending,
      in_progress: st.in_progress,
      completed: st.completed,
      on_hold: st.on_hold,
      not_started: st.not_started
    };
  });

  const allProgress = db.prepare('SELECT id, branch, sub_division, depot_or_unit, status, as_on_date, updated_at FROM field_depot_progress ORDER BY id DESC').all();
  const filteredProgress = allProgress.filter(r => {
    if (!rowInRange(r.as_on_date, r.updated_at, range)) return false;
    if (subdivFilter !== 'ALL' && r.sub_division !== subdivFilter) return false;
    if (depotFilter !== 'ALL' && shortDepotCode(r.depot_or_unit) !== shortDepotCode(depotFilter) && r.depot_or_unit !== depotFilter) return false;
    if (statusFilter !== 'ALL' && String(r.status || '').toLowerCase() !== statusFilter.toLowerCase()) return false;
    return true;
  });

  const branchMap = {};
  for (const r of filteredProgress) {
    if (!branchMap[r.branch]) branchMap[r.branch] = { total: 0, completed: 0 };
    branchMap[r.branch].total++;
    if (String(r.status || '').toLowerCase() === 'completed') branchMap[r.branch].completed++;
  }

  const oheUnits = db.prepare('SELECT id, sl_no, sub_division, depot_name FROM ohe_side ORDER BY sl_no ASC, id ASC').all();
  const stiffnersRows = db.prepare('SELECT id, depot, total_target, cumulative, balance, on_date FROM stiffners ORDER BY sort_order ASC, id ASC').all();
  const pceeRows = db.prepare('SELECT id, depot, trees_cut, trees_pruned, bonds_checked, insulator_cleaned FROM pcee_drive ORDER BY sort_order ASC, id ASC').all();
  const lrRows = db.prepare('SELECT id, depot, tcar_no, driver_name, lr_section FROM lr_driver ORDER BY sort_order ASC, id ASC').all();

  const fieldBranches = {
    OHE: {
      ohe_side_rows: count('ohe_side'),
      winter_drive_rows: count('winter_drive'),
      stiffners_rows: count('stiffners'),
      pcee_drive_rows: count('pcee_drive'),
      progress_entries: branchMap.OHE?.total || 0,
      progress_completed: branchMap.OHE?.completed || 0
    },
    PSI: {
      psi_side_rows: count('psi_side'),
      tss_rows: count('tss_master'),
      progress_entries: branchMap.PSI?.total || 0,
      progress_completed: branchMap.PSI?.completed || 0
    },
    RCC: {
      progress_entries: branchMap.RCC?.total || 0,
      progress_completed: branchMap.RCC?.completed || 0
    },
    VEH: {
      lr_driver_rows: count('lr_driver'),
      progress_entries: branchMap.VEH?.total || 0,
      progress_completed: branchMap.VEH?.completed || 0
    },
    TPC: {
      progress_entries: branchMap.TPC?.total || 0,
      progress_completed: branchMap.TPC?.completed || 0
    }
  };

  return {
    active_filters: {
      period,
      period_label: range.label,
      department: deptFilter,
      subdiv: subdivFilter,
      depot: depotFilter,
      status: statusFilter
    },
    glance,
    office_sections: officeSections,
    filtered_department_items: filteredDeptItems,
    field_branches: fieldBranches,
    dataset_counts: {
      depots_master: count('depots_master'),
      tss_master: count('tss_master'),
      km_locations: count('km_locations'),
      ohe_side: count('ohe_side'),
      psi_side: count('psi_side'),
      org_tree: count('org_tree'),
      org_jurisdictions: count('org_jurisdictions'),
      gmail_users: count('gmail_users'),
      winter_drive: count('winter_drive'),
      stiffners: count('stiffners'),
      lr_driver: count('lr_driver'),
      pcee_drive: count('pcee_drive'),
      office_section_items: count('office_section_items'),
      field_depot_progress: count('field_depot_progress')
    },
    segregated_snapshots: {
      ohe_units: oheUnits,
      stiffners: stiffnersRows,
      pcee_drive: pceeRows,
      lr_driver: lrRows,
      field_progress: filteredProgress
    },
    meta: {
      winter_depots: WINTER_DEPOTS,
      office_sections: OFFICE_SECTIONS,
      field_branches: FIELD_BRANCHES
    }
  };
}

module.exports = {
  countByStatus,
  getDashboardSummary
};
