'use strict';

function getDashboardQueryString() {
  const params = new URLSearchParams();
  params.set('period', state.dashPeriod);
  if (state.dashPeriod === 'custom') {
    params.set('from', state.dashFrom);
    params.set('to', state.dashTo);
  } else if (state.dashPeriod === 'month') {
    params.set('month', state.dashMonth);
  } else if (state.dashPeriod === 'year') {
    params.set('year', state.dashYear);
  } else if (state.dashPeriod !== 'all') {
    params.set('date', state.dashDate);
  }
  if (state.dashStatus !== 'ALL') params.set('status', state.dashStatus);
  if (isAdmin()) {
    if (state.dashSubdiv !== 'ALL') params.set('subdiv', state.dashSubdiv);
    if (state.dashDepot !== 'ALL') params.set('depot', state.dashDepot);
    if (state.dashDepartment !== 'ALL') params.set('department', state.dashDepartment);
  }
  return params.toString();
}

function getDashboardExportUrl(format) {
  const params = new URLSearchParams(getDashboardQueryString());
  params.set('scope', isAdmin() ? 'all' : 'my');
  params.set('format', format);
  return `/api/reports/export?${params.toString()}`;
}

async function loadDashboard() {
  state.dashboard = await api(`/api/dashboard?${getDashboardQueryString()}`);
  return state.dashboard;
}

async function loadTable(table, filter = '') {
  const qs = filter ? `?filter=${encodeURIComponent(filter)}` : '';
  const data = await api(`/api/tables/${table}${qs}`);
  state.tableCache[`${table}:${filter}`] = data.rows;
  return data.rows;
}

function getGlanceValue(group) {
  const rows = (state.dashboard?.glance || []).filter(r => r.tile_group === group);
  if (rows.length === 0) return { primary: '—', detail: '' };
  if (group === 'TKM') {
    const total = rows.find(r => r.label.includes('Total')) || rows[0];
    return { primary: `${total.value}`, detail: 'Total TKM Electrified' };
  }
  if (group === 'STAFF') {
    const sanc = rows.find(r => r.label.includes('Sanctioned'));
    const act = rows.find(r => r.label.includes('Actual'));
    return {
      primary: `${act ? act.value : '—'} / ${sanc ? sanc.value : '—'}`,
      detail: 'Actual / Sanctioned'
    };
  }
  const first = rows[0];
  return { primary: `${first.value}`, detail: first.label };
}

function renderDashboardGlanceTable(glanceRows) {
  return `
    <div class="glance-dash-table-wrap">
      <table class="glance-dash-table">
        <thead>
          <tr>
            <th>Group</th>
            <th>Parameter</th>
            <th style="text-align:right">Value</th>
            <th>Unit</th>
          </tr>
        </thead>
        <tbody>
          ${glanceRows.map(g => `
            <tr style="cursor:pointer" data-nav-view="glance" data-nav-tab="${isAdmin() ? esc(g.tile_group) : 'ALL'}">
              <td><strong>${esc(g.tile_group)}</strong></td>
              <td>${esc(g.label)}</td>
              <td class="glance-val-cell">${esc(g.value)}</td>
              <td>${esc(g.unit || '—')}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderPeriodInputControl(period, dateVal, monthVal, yearVal, fromVal, toVal, prefix) {
  if (period === 'custom') {
    return `
      <input class="input" type="date" id="${prefix}From" value="${esc(fromVal)}" aria-label="From date" />
      <span>to</span>
      <input class="input" type="date" id="${prefix}To" value="${esc(toVal)}" aria-label="To date" />
    `;
  }
  if (period === 'month') {
    return `<input class="input" type="month" id="${prefix}Month" value="${esc(monthVal)}" aria-label="Select month" />`;
  }
  if (period === 'year') {
    const years = ['2024', '2025', '2026', '2027'];
    return `
      <select class="select" id="${prefix}Year" aria-label="Select year">
        ${years.map(y => `<option value="${y}" ${yearVal === y ? 'selected' : ''}>${y}</option>`).join('')}
      </select>
    `;
  }
  if (period === 'day' || period === 'week') {
    return `<input class="input" type="date" id="${prefix}Date" value="${esc(dateVal)}" aria-label="Select date" />`;
  }
  return '';
}

function renderDepartmentDashboard() {
  const d = state.dashboard;
  const dept = state.user.department;
  const stats = d.office_sections[0] || { name: dept, total: 0, my_total: 0, pending: 0, in_progress: 0, completed: 0 };
  const items = d.department_items || [];
  const snaps = d.segregated_snapshots || { ohe_units: [], stiffners: [], pcee_drive: [], lr_driver: [] };
  const rkmInfo = getGlanceValue('RKM');
  const tkmInfo = getGlanceValue('TKM');
  const pct = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

  return `
    <div class="dash-hero-banner">
      <img src="/dashboard/dashboard-hero.webp" alt="South Central Railway Electric Locomotive" class="dash-hero-bg" />
      <div class="dash-hero-overlay" aria-hidden="true"></div>
      <div class="dash-hero-text">
        <h2 class="dash-hero-title">Welcome, <span class="dash-hero-name">${esc(state.user.display_name)}</span></h2>
        <p class="dash-hero-sub">Track. Monitor. Maintain. Ensure Reliability. &bull; ${esc(state.user.employee_id || '')} &middot; ${esc(state.user.designation || '')} &middot; ${esc(dept)}</p>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card kpi-blue" data-nav-view="sections" data-nav-tab="${esc(dept)}">
        <div class="kpi-head">
          <div class="kpi-icon-wrap">
            <div class="kpi-circle c-blue">&#9776;</div>
            <span class="kpi-label">My Submissions</span>
          </div>
        </div>
        <div class="kpi-value">${stats.my_total || 0}</div>
        <div class="kpi-sub">Editable by ${esc(state.user.display_name)}</div>
      </div>

      <div class="kpi-card kpi-amber" data-nav-view="sections" data-nav-tab="${esc(dept)}">
        <div class="kpi-head">
          <div class="kpi-icon-wrap">
            <div class="kpi-circle c-amber">!</div>
            <span class="kpi-label">Pending / Active</span>
          </div>
        </div>
        <div class="kpi-value">${stats.pending + stats.in_progress}</div>
        <div class="kpi-sub">${stats.pending} Pending · ${stats.in_progress} In Progress</div>
      </div>

      <div class="kpi-card kpi-green" data-nav-view="sections" data-nav-tab="${esc(dept)}">
        <div class="kpi-head">
          <div class="kpi-icon-wrap">
            <div class="kpi-circle c-green" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/></svg></div>
            <span class="kpi-label">Completed</span>
          </div>
        </div>
        <div class="kpi-value">${stats.completed}</div>
        <div class="kpi-bar"><span style="width:${pct}%;background:#16a34a;"></span></div>
        <div class="kpi-sub">${pct}% completed in ${esc(dept)}</div>
      </div>

      <div class="kpi-card kpi-purple" data-nav-view="depots" data-nav-tab="ohe_side">
        <div class="kpi-head">
          <div class="kpi-icon-wrap">
            <div class="kpi-circle c-purple">&#9881;</div>
            <span class="kpi-label">Depots &amp; TSS (Watch)</span>
          </div>
        </div>
        <div class="kpi-value">${d.dataset_counts.depots_master} / ${d.dataset_counts.tss_master}</div>
        <div class="kpi-sub">${d.dataset_counts.ohe_side} OHE Units · ${d.dataset_counts.km_locations} KM rows</div>
      </div>

      <div class="kpi-card kpi-red" data-nav-view="glance" data-nav-tab="ALL">
        <div class="kpi-head">
          <div class="kpi-icon-wrap">
            <div class="kpi-circle c-red">&#9673;</div>
            <span class="kpi-label">Division RKM / TKM</span>
          </div>
        </div>
        <div class="kpi-value">${esc(rkmInfo.primary)} / ${esc(tkmInfo.primary)}</div>
        <div class="kpi-sub">TRD At A Glance (View Only)</div>
      </div>
    </div>

    <div class="overview-grid">
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">TRD AT A GLANCE (Watch)</h3>
          <button class="btn-link" onclick="setView('glance', {subtab:'ALL'})">View Glance &rarr;</button>
        </div>
        ${renderDashboardGlanceTable(d.glance)}
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">My ${esc(dept)} Work Submissions</h3>
          <button class="btn-link" onclick="setView('sections', {subtab:'${esc(dept)}'})">Open My Full Register &rarr;</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Emp ID</th>
                <th>Employee</th>
                <th>Work Title</th>
                <th>Status</th>
                <th class="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              ${items.length === 0 ? `
                <tr><td colspan="5" class="empty-state">No records in ${esc(dept)} yet.</td></tr>
              ` : items.map(r => {
                const mine = isOwnRow(r);
                return `
                  <tr>
                    <td><strong>${esc(r.employee_id || '—')}</strong></td>
                    <td>${esc(r.employee_name || '—')}${mine ? '<span class="mine-badge">You</span>' : ''}</td>
                    <td>${esc(r.work_title)}</td>
                    <td>${statusPill(r.status)}</td>
                    <td class="actions-col">
                      <div class="actions-cell">
                        <button class="icon-btn icon-btn-view" title="View details" onclick='openDirectViewModal("office_section_items", ${JSON.stringify(r)}, ${JSON.stringify(dept)})'>${ICON_EYE}</button>
                        ${mine ? `<button class="icon-btn icon-btn-edit" title="Edit my record" onclick='openRowModal("office_section_items", ${r.id}, { section_name: ${JSON.stringify(dept)}, filter: ${JSON.stringify(dept)} })'>${ICON_EDIT}</button>` : ''}
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="card" style="margin-top:14px;">
      <div class="card-header">
        <h3 class="card-title">Depots &amp; Field Position (View Only)</h3>
        <button class="btn-link" onclick="setView('depots', {subtab:'ohe_side'})">Watch All Depot Sheets &rarr;</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Unit</th>
              <th>Sub-Division</th>
              <th>Stiffners Rows</th>
              <th>PCEE Drive</th>
              <th>Driver LR</th>
            </tr>
          </thead>
          <tbody>
            ${snaps.ohe_units.slice(0, 6).map(u => {
              const code = getShortDepotCode(u.depot_name);
              const stiff = snaps.stiffners.find(s => s.depot === code);
              const pcee = snaps.pcee_drive.find(p => p.depot === code);
              const lr = snaps.lr_driver.find(l => l.depot === code);
              return `
                <tr style="cursor:pointer" onclick="setView('depots', {subtab:'ohe_side'})">
                  <td><strong>${esc(u.depot_name)}</strong></td>
                  <td>${subdivPill(u.sub_division)}</td>
                  <td>${stiff ? (stiff.cumulative ? `${esc(stiff.cumulative)}/${esc(stiff.total_target || '—')}` : 'Listed') : '—'}</td>
                  <td>${pcee ? (pcee.trees_cut || pcee.bonds_checked || 'Listed') : '—'}</td>
                  <td>${lr ? esc(lr.driver_name || '—') : '—'}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderDashboard() {
  if (!isAdmin()) {
    return renderDepartmentDashboard();
  }

  const d = state.dashboard;
  const snaps = d.segregated_snapshots || { ohe_units: [], stiffners: [], pcee_drive: [], lr_driver: [], field_progress: [] };

  const totalUnits = d.dataset_counts.ohe_side;
  const rkmInfo = getGlanceValue('RKM');
  const tkmInfo = getGlanceValue('TKM');
  const depotsInfo = getGlanceValue('DEPOTS');
  const tssInfo = getGlanceValue('TSS');
  const spInfo = getGlanceValue('SP');
  const sspInfo = getGlanceValue('SSP');
  const staffInfo = getGlanceValue('STAFF');

  const secTotals = d.office_sections.reduce(
    (acc, s) => ({
      total: acc.total + Number(s.total || 0),
      pending: acc.pending + Number(s.pending || 0),
      in_progress: acc.in_progress + Number(s.in_progress || 0),
      completed: acc.completed + Number(s.completed || 0)
    }),
    { total: 0, pending: 0, in_progress: 0, completed: 0 }
  );

  const fieldTotalLogs = Object.values(d.field_branches).reduce((a, b) => a + Number(b.progress_entries || 0), 0);
  const fieldDoneLogs = Object.values(d.field_branches).reduce((a, b) => a + Number(b.progress_completed || 0), 0);
  const stiffnersEntered = snaps.stiffners.filter(r => String(r.cumulative || '').trim() !== '' || String(r.total_target || '').trim() !== '').length;
  const pceeEntered = snaps.pcee_drive.filter(r => String(r.trees_cut || '').trim() !== '' || String(r.bonds_checked || '').trim() !== '').length;

  const secPct = secTotals.total > 0 ? Math.round((secTotals.completed / secTotals.total) * 100) : 0;
  const fieldPct = fieldTotalLogs > 0 ? Math.round((fieldDoneLogs / fieldTotalLogs) * 100) : 0;

  const unitOptions = snaps.ohe_units.filter(u => state.dashSubdiv === 'ALL' || u.sub_division === state.dashSubdiv);
  const filteredUnits = unitOptions.filter(u => state.dashDepot === 'ALL' || u.depot_name === state.dashDepot);
  const displayUnits = filteredUnits.slice(0, 8);
  const filteredUnitCount = state.dashDepot !== 'ALL' ? filteredUnits.length : (state.dashSubdiv !== 'ALL' ? unitOptions.length : totalUnits);

  const stiffByDepot = Object.fromEntries(snaps.stiffners.map(r => [r.depot, r]));
  const pceeByDepot = Object.fromEntries(snaps.pcee_drive.map(r => [r.depot, r]));
  const lrByDepot = Object.fromEntries(snaps.lr_driver.map(r => [r.depot, r]));

  return `
    <div class="dash-hero-banner">
      <img src="/dashboard/dashboard-hero.webp" alt="South Central Railway Electric Locomotive" class="dash-hero-bg" />
      <div class="dash-hero-overlay" aria-hidden="true"></div>
      <div class="dash-hero-text">
        <h2 class="dash-hero-title">Welcome, <span class="dash-hero-name">${esc(state.user.display_name)}</span></h2>
        <p class="dash-hero-sub">Track. Monitor. Maintain. Ensure Reliability.</p>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card kpi-blue" data-nav-view="field" data-nav-branch="OHE" data-nav-tab="ohe_side">
        <div class="kpi-head">
          <div class="kpi-icon-wrap">
            <div class="kpi-circle c-blue">&#9635;</div>
            <span class="kpi-label">Selected Field Units</span>
          </div>
        </div>
        <div class="kpi-value">${filteredUnitCount}</div>
        <div class="kpi-sub">${state.dashSubdiv === 'ALL' ? `${depotsInfo.primary} Field Depots | 1 RCC | 1 TPC | 1 VEH` : `Filtered to ${state.dashSubdiv}`}</div>
      </div>

      <div class="kpi-card kpi-green" data-nav-view="glance" data-nav-tab="RKM">
        <div class="kpi-head">
          <div class="kpi-icon-wrap">
            <div class="kpi-circle c-green" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/></svg></div>
            <span class="kpi-label">Electrified RKM / TKM</span>
          </div>
        </div>
        <div class="kpi-value">${esc(rkmInfo.primary)} / ${esc(tkmInfo.primary)}</div>
        <div class="kpi-bar"><span style="width:100%;background:#16a34a;"></span></div>
        <div class="kpi-sub">Staff Strength: ${esc(staffInfo.primary)}</div>
      </div>

      <div class="kpi-card kpi-amber" data-nav-view="glance" data-nav-tab="TSS">
        <div class="kpi-head">
          <div class="kpi-icon-wrap">
            <div class="kpi-circle c-amber" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg></div>
            <span class="kpi-label">TSS / SP / SSP</span>
          </div>
        </div>
        <div class="kpi-value">${esc(tssInfo.primary)} / ${esc(spInfo.primary)} / ${esc(sspInfo.primary)}</div>
        <div class="kpi-bar"><span style="width:75%;background:#d97706;"></span></div>
        <div class="kpi-sub">${d.dataset_counts.km_locations} KM Location rows</div>
      </div>

      <div class="kpi-card kpi-purple" data-nav-view="sections" data-nav-tab="TECHNICAL">
        <div class="kpi-head">
          <div class="kpi-icon-wrap">
            <div class="kpi-circle c-purple" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg></div>
            <span class="kpi-label">Office Sections Items</span>
          </div>
        </div>
        <div class="kpi-value">${secTotals.pending} / ${secTotals.total}</div>
        <div class="kpi-bar"><span style="width:${secPct}%;background:#dc2626;"></span></div>
        <div class="kpi-sub">${secTotals.completed} Completed across 10 sections</div>
      </div>

      <div class="kpi-card kpi-cyan" data-nav-view="field" data-nav-branch="OHE" data-nav-tab="stiffners">
        <div class="kpi-head">
          <div class="kpi-icon-wrap">
            <div class="kpi-circle c-cyan" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg></div>
            <span class="kpi-label">Field Drives &amp; Logs</span>
          </div>
        </div>
        <div class="kpi-value">${fieldTotalLogs}</div>
        <div class="kpi-bar"><span style="width:${fieldPct}%;background:#7c3aed;"></span></div>
        <div class="kpi-sub">Stiffners: ${stiffnersEntered}/21 · PCEE: ${pceeEntered}/21</div>
      </div>
    </div>

    <div class="overview-grid">
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">TRD AT A GLANCE</h3>
          <button class="btn-link" onclick="setView('glance', {subtab:'ALL'})">View All Glance &rarr;</button>
        </div>
        ${renderDashboardGlanceTable(d.glance)}
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Unit-wise Report Status</h3>
          <button class="btn-link" onclick="setView('field', {branch:'OHE', subtab:'ohe_side'})">View All Units &rarr;</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Unit Name</th>
                <th>Sub-Division</th>
                <th>Stiffners</th>
                <th>PCEE</th>
                <th>Driver LR</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${displayUnits.length === 0 ? `
                <tr><td colspan="6" class="empty-state">No units match selected filter.</td></tr>
              ` : displayUnits.map(u => {
                const code = getShortDepotCode(u.depot_name);
                const stiff = stiffByDepot[code];
                const pcee = pceeByDepot[code];
                const lr = lrByDepot[code];
                const hasUpdate = (stiff && stiff.cumulative) || (pcee && (pcee.trees_cut || pcee.bonds_checked));
                const dotCls = hasUpdate ? 'dot-green' : 'dot-amber';
                const dotText = hasUpdate ? 'Updated' : 'Pending';
                return `
                  <tr style="cursor:pointer" onclick="setView('field', {branch:'OHE', subtab:'ohe_side'})">
                    <td><strong>${esc(u.depot_name)}</strong></td>
                    <td>${subdivPill(u.sub_division)}</td>
                    <td>${stiff ? (stiff.cumulative ? `${esc(stiff.cumulative)}/${esc(stiff.total_target || '—')}` : '0') : '—'}</td>
                    <td>${pcee ? (pcee.trees_cut || pcee.bonds_checked || '0') : '—'}</td>
                    <td>${lr ? esc(lr.driver_name || '—') : '—'}</td>
                    <td><span class="dot-status ${dotCls}">${dotText}</span></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
}

/**
 * Renders Power BI-style SVG Bar Chart (Assets) and Donut Chart (Status Breakdown)
 * in a single O(n) pass over dashboard data.
 */
function renderPowerBiAnalytics(d) {
  const glance = Array.isArray(d?.glance) ? d.glance : [];
  const units = Array.isArray(d?.units) ? d.units : [];

  const assetItems = glance
    .filter(g => ['TSS', 'SSP', 'SP', 'DEPOTS', 'STAFF'].includes(String(g.tile_group).toUpperCase()))
    .slice(0, 5)
    .map(g => ({
      label: String(g.tile_group || g.label).slice(0, 8),
      val: Number(String(g.value || '0').replace(/[^0-9.]/g, '')) || 0
    }));

  const maxAsset = Math.max(1, ...assetItems.map(a => a.val));
  const barsHtml = assetItems
    .map(a => {
      const pct = Math.max(8, Math.round((a.val / maxAsset) * 100));
      return `
        <div class="pbi-bar-col">
          <div class="pbi-bar-val">${a.val}</div>
          <div class="pbi-bar-track"><div class="pbi-bar-fill" style="height:${pct}%"></div></div>
          <div class="pbi-bar-lbl">${esc(a.label)}</div>
        </div>`;
    })
    .join('');

  const statusCounts = { Completed: 0, 'In Progress': 0, Pending: 0, 'On Hold': 0 };
  for (const u of units) {
    const st = String(u.status || 'Pending').trim();
    if (st in statusCounts) statusCounts[st]++;
    else statusCounts.Pending++;
  }
  const totalUnits = Math.max(1, units.length);
  const colors = { Completed: '#10b981', 'In Progress': '#3b82f6', Pending: '#f59e0b', 'On Hold': '#ef4444' };
  let offset = 0;
  const segments = Object.entries(statusCounts).map(([name, count]) => {
    const pct = (count / totalUnits) * 100;
    const seg = `${colors[name]} ${offset}% ${offset + pct}%`;
    offset += pct;
    return seg;
  });

  const legendHtml = Object.entries(statusCounts)
    .map(([name, count]) => `
      <div class="pbi-legend-item">
        <span class="pbi-dot" style="background:${colors[name]}"></span>
        <span>${esc(name)}</span>
        <strong>${count}</strong>
      </div>`)
    .join('');

  return `
    <div class="card pbi-analytics-card">
      <div class="card-header">
        <h3 class="card-title">Power BI Analytics — Assets &amp; Operational Breakdown</h3>
        <span class="readonly-pill">Live Data</span>
      </div>
      <div class="pbi-grid">
        <div class="pbi-panel">
          <div class="pbi-panel-title">Division Assets (TSS / SSP / SP / Depots / Staff)</div>
          <div class="pbi-bar-chart">${barsHtml}</div>
        </div>
        <div class="pbi-panel">
          <div class="pbi-panel-title">Unit Status Breakdown</div>
          <div class="pbi-donut-wrap">
            <div class="pbi-donut" style="background:conic-gradient(${segments.join(', ')})">
              <div class="pbi-donut-hole"><strong>${units.length}</strong><span>Units</span></div>
            </div>
            <div class="pbi-legend">${legendHtml}</div>
          </div>
        </div>
      </div>
    </div>`;
}

/**
 * Computes live division insights (Staff Fill Rate %, Pending Units, Total Depots)
 * in a single O(n) pass over dashboard data.
 */
function renderLiveInsightsStrip(d) {
  const glance = Array.isArray(d?.glance) ? d.glance : [];
  const units = Array.isArray(d?.units) ? d.units : [];

  let sanctioned = 0;
  let actual = 0;
  let depots = 0;
  for (const g of glance) {
    const lbl = String(g.label || '').toLowerCase();
    const num = Number(String(g.value || '0').replace(/[^0-9.]/g, '')) || 0;
    if (lbl.includes('sanctioned staff')) sanctioned = num;
    else if (lbl.includes('actual staff')) actual = num;
    else if (lbl.includes('trd depots')) depots = num;
  }

  const staffPct = sanctioned > 0 ? Math.round((actual / sanctioned) * 100) : 0;
  let pendingUnits = 0;
  for (const u of units) {
    if (String(u.status || '').toLowerCase() === 'pending') pendingUnits++;
  }

  return `
    <div class="insights-strip">
      <div class="insight-pill-card">
        <div class="insight-pill-label">Staff Fill Rate</div>
        <div class="insight-pill-val">${staffPct}% (${actual} / ${sanctioned})</div>
      </div>
      <div class="insight-pill-card">
        <div class="insight-pill-label">Pending Field Units</div>
        <div class="insight-pill-val">${pendingUnits} / ${units.length} Units</div>
      </div>
      <div class="insight-pill-card">
        <div class="insight-pill-label">Active TRD Depots</div>
        <div class="insight-pill-val">${depots} Depots</div>
      </div>
    </div>`;
}
