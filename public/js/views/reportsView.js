'use strict';

function getReportQueryString() {
  const r = state.report;
  const params = new URLSearchParams();
  params.set('basis', r.basis || 'category');
  if (isAdmin()) {
    params.set('scope', r.scope);
    if (r.category && r.category !== 'ALL' && r.category !== 'SELECTED') {
      params.set('category', r.category);
    }
    if (r.scope === 'department') {
      params.set('department', r.department === 'ALL' ? 'TECHNICAL' : r.department);
    } else if (r.scope === 'selected') {
      params.set('sheets', r.selectedSheets.join(','));
    } else if (r.department !== 'ALL') {
      params.set('department', r.department);
    }
    if (r.subdiv !== 'ALL') params.set('subdiv', r.subdiv);
    if (r.depot !== 'ALL') params.set('depot', r.depot);
  } else {
    params.set('scope', 'my');
  }
  if (r.status !== 'ALL') params.set('status', r.status);
  if (r.priority && r.priority !== 'ALL') params.set('priority', r.priority);
  if (r.task && r.task.trim()) params.set('task', r.task.trim());
  if (r.pole && r.pole.trim()) params.set('pole', r.pole.trim());
  params.set('period', r.period);
  if (r.period === 'custom') {
    params.set('from', r.from);
    params.set('to', r.to);
  } else if (r.period === 'month') {
    params.set('month', r.month);
  } else if (r.period === 'year') {
    params.set('year', r.year);
  } else if (r.period !== 'all') {
    params.set('date', r.date);
  }
  return params.toString();
}

async function renderReportsView() {
  const r = state.report;
  const qs = getReportQueryString();
  const payload = await api(`/api/reports/preview?${qs}`);
  r.preview = payload;

  const sheets = payload.sheets || [];
  const preferredKey = r.activeSheetKey || payload.default_sheet_key || 'summary';
  const activeSheet = sheets.find(s => s.key === preferredKey) || sheets[0];
  if (activeSheet) r.activeSheetKey = activeSheet.key;

  const basisButtons = isAdmin()
    ? [
        { key: 'category', label: 'Standard (Category-Wise)' },
        { key: 'issues', label: 'Issues Basis' },
        { key: 'task', label: 'Task / Activity Basis' },
        { key: 'pole', label: 'Pole / Location & Depot Basis' },
        { key: 'subdiv', label: 'Sub-Division Basis' },
        { key: 'department', label: 'Department Basis' },
        { key: 'status', label: 'Status & Priority Basis' }
      ]
    : [
        { key: 'category', label: 'Standard (My Register)' },
        { key: 'issues', label: 'Issues Basis' },
        { key: 'task', label: 'Task / Activity Basis' },
        { key: 'pole', label: 'Location / Site Basis' },
        { key: 'status', label: 'Status & Priority Basis' }
      ];

  const periodButtons = [
    { key: 'day', label: 'Day' },
    { key: 'week', label: 'Week' },
    { key: 'month', label: 'Month' },
    { key: 'year', label: 'Year' },
    { key: 'custom', label: 'Custom Range' },
    { key: 'all', label: 'All Time' }
  ];

  const categoryButtons = [
    { key: 'ALL', label: 'All Categories' },
    { key: 'GLANCE', label: 'TRD At A Glance' },
    { key: 'OFFICE_SECTIONS', label: 'Office Sections (10)' },
    { key: 'FIELD_DEPOTS', label: 'Field Depots Progress' },
    { key: 'SELECTED', label: 'Selected Worksheets' }
  ];

  const sum = payload.summary || {};
  const analysis = payload.analysis || {};
  const depotUnits = state.dashboard?.segregated_snapshots?.ohe_units || [];

  return `
    <div class="category-panel">
      <div class="category-top">
        <div>
          <h2 class="category-heading">${isAdmin() ? 'Reports &amp; Category-Wise Analysis' : `My ${esc(state.user.department)} Reports &amp; Analysis`}</h2>
          <span class="category-desc">
            ${isAdmin()
              ? 'Filter by Basis, Category, Period, Task/Activity, Pole/KM Location, Sub-Division, Depot, or Status and download in PDF, Excel, or CSV.'
              : `Filter your ${esc(state.user.department)} work by Basis, Period, Status, Priority, Task, or Location and export in PDF, Excel, or CSV.`}
          </span>
        </div>
        <div class="toolbar-right export-group">
          <a class="btn btn-export-pdf" id="downloadPdfBtn" href="/api/reports/export?${esc(qs)}&format=pdf">Download PDF (.pdf)</a>
          <a class="btn btn-export-xlsx" id="downloadExcelBtn" href="/api/reports/export?${esc(qs)}&format=xlsx">Download Excel (.xlsx)</a>
          <a class="btn btn-export-csv" id="downloadCsvBtn" href="/api/reports/export?${esc(qs)}&format=csv">Download CSV (.csv)</a>
        </div>
      </div>

      <div class="subcat-row">
        <span class="subcat-label">Report Basis</span>
        ${basisButtons.map(bb => `
          <button class="subcat-btn ${r.basis === bb.key ? 'active' : ''}" data-report-basis="${bb.key}">
            ${esc(bb.label)}
          </button>
        `).join('')}
      </div>

      ${isAdmin() ? `
        <div class="subcat-row">
          <span class="subcat-label">Category</span>
          ${categoryButtons.map(cb => `
            <button class="subcat-btn ${r.category === cb.key ? 'active' : ''}" data-report-category="${cb.key}">
              ${esc(cb.label)}
            </button>
          `).join('')}
        </div>

        ${r.category === 'SELECTED' || r.scope === 'selected' ? `
          <div class="subcat-row">
            <span class="subcat-label">Select Data</span>
            ${ALL_REPORT_SHEET_OPTIONS.map(opt => {
              const checked = r.selectedSheets.includes(opt.key);
              return `
                <label class="subcat-btn ${checked ? 'active' : ''}" style="cursor:pointer;">
                  <input type="checkbox" data-select-sheet="${esc(opt.key)}" ${checked ? 'checked' : ''} style="margin:0;" />
                  <span>${esc(opt.label)}</span>
                </label>
              `;
            }).join('')}
          </div>
        ` : ''}
      ` : ''}

      <div class="subcat-row">
        <span class="subcat-label">Period</span>
        ${periodButtons.map(pb => `
          <button class="subcat-btn ${r.period === pb.key ? 'active' : ''}" data-report-period="${pb.key}">
            ${esc(pb.label)}
          </button>
        `).join('')}
        ${renderPeriodInputControl(r.period, r.date, r.month, r.year, r.from, r.to, 'report')}
      </div>

      <div class="subcat-row">
        <span class="subcat-label">Pole / Task</span>
        ${isAdmin() ? `
          <select class="select" id="reportDept" aria-label="Department">
            <option value="ALL" ${r.department === 'ALL' ? 'selected' : ''}>All Departments</option>
            ${OFFICE_SECTIONS.map(sec => `<option value="${sec}" ${r.department === sec ? 'selected' : ''}>${sec}</option>`).join('')}
          </select>
          <select class="select" id="reportSubdiv" aria-label="Sub Division">
            <option value="ALL" ${r.subdiv === 'ALL' ? 'selected' : ''}>All Sub-Divisions</option>
            ${SUB_DIVISIONS.map(sd => `<option value="${sd}" ${r.subdiv === sd ? 'selected' : ''}>${sd}</option>`).join('')}
          </select>
          <select class="select" id="reportDepot" aria-label="Depot">
            <option value="ALL" ${r.depot === 'ALL' ? 'selected' : ''}>All Depots</option>
            ${depotUnits.map(u => `<option value="${esc(u.depot_name)}" ${r.depot === u.depot_name ? 'selected' : ''}>${esc(u.depot_name)}</option>`).join('')}
          </select>
        ` : ''}
        <select class="select" id="reportStatus" aria-label="Status">
          <option value="ALL" ${r.status === 'ALL' ? 'selected' : ''}>All Statuses</option>
          ${['In Progress', 'Pending', 'Completed', 'On Hold', 'Not Started'].map(st => `<option value="${st}" ${r.status === st ? 'selected' : ''}>${st}</option>`).join('')}
        </select>
        <select class="select" id="reportPriority" aria-label="Priority">
          <option value="ALL" ${r.priority === 'ALL' ? 'selected' : ''}>All Priorities</option>
          ${['High', 'Medium', 'Low'].map(pr => `<option value="${pr}" ${r.priority === pr ? 'selected' : ''}>${pr} Priority</option>`).join('')}
        </select>
        <input class="input" type="text" id="reportTask" value="${esc(r.task)}" placeholder="Filter by Task / Activity..." style="min-width:170px;" />
        <input class="input" type="text" id="reportPole" value="${esc(r.pole)}" placeholder="Filter by Pole / KM / Location..." style="min-width:180px;" />
        <button class="btn btn-sm btn-primary" type="button" id="applyReportSearchBtn" onclick="applyReportSearch()">OK / Search</button>
        <button class="btn btn-sm" type="button" id="resetReportFiltersBtn">Reset Filters</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card kpi-blue">
        <div class="kpi-head"><span class="kpi-label">Active Period &amp; Scope</span></div>
        <div class="kpi-value" style="font-size:15px;">${esc(payload.period_label)}</div>
        <div class="kpi-sub">${sum.sheets_count || 0} worksheet(s) in export</div>
      </div>
      <div class="kpi-card kpi-purple">
        <div class="kpi-head"><span class="kpi-label">Matched Records</span></div>
        <div class="kpi-value">${sum.total_records ?? 0}</div>
        <div class="kpi-sub">Included across PDF, Excel &amp; CSV</div>
      </div>
      <div class="kpi-card kpi-green">
        <div class="kpi-head"><span class="kpi-label">Completed Tasks</span></div>
        <div class="kpi-value">${sum.completed ?? 0}</div>
        <div class="kpi-sub">Completed items</div>
      </div>
      <div class="kpi-card kpi-amber">
        <div class="kpi-head"><span class="kpi-label">In Progress / Pending</span></div>
        <div class="kpi-value">${(sum.in_progress ?? 0) + (sum.pending ?? 0)}</div>
        <div class="kpi-sub">${sum.in_progress ?? 0} Active · ${sum.pending ?? 0} Pending</div>
      </div>
      <div class="kpi-card kpi-red">
        <div class="kpi-head"><span class="kpi-label">On Hold / Not Started</span></div>
        <div class="kpi-value">${(sum.on_hold ?? 0) + (sum.not_started ?? 0)}</div>
        <div class="kpi-sub">${sum.on_hold ?? 0} On Hold · ${sum.not_started ?? 0} Not Started</div>
      </div>
    </div>

    <div class="overview-grid" style="margin-bottom:14px;">
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">How Report Is Generated (Filter Breakdown)</h3>
          <span class="seg-pill">${(analysis.how_generated || []).length} rules active</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Filter Criterion</th>
                <th>Selection</th>
                <th>How Applied to Data</th>
              </tr>
            </thead>
            <tbody>
              ${(analysis.how_generated || []).map(item => `
                <tr>
                  <td><strong>${esc(item.filter)}</strong></td>
                  <td><span class="seg-pill">${esc(item.selected)}</span></td>
                  <td>${esc(item.effect)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Category-Wise &amp; Status Analysis</h3>
          <span class="seg-pill">${sum.total_records ?? 0} matched rows</span>
        </div>
        <div class="table-wrap" style="margin-bottom:12px;">
          <table>
            <thead>
              <tr>
                <th>Category</th>
                <th style="text-align:right">Sheets</th>
                <th style="text-align:right">Records</th>
                <th style="text-align:right">Completed</th>
                <th style="text-align:right">Share</th>
              </tr>
            </thead>
            <tbody>
              ${(analysis.category_breakdown || []).length === 0 ? `
                <tr><td colspan="5" class="empty-state">No categories selected.</td></tr>
              ` : (analysis.category_breakdown || []).map(c => `
                <tr>
                  <td><strong>${esc(c.category)}</strong></td>
                  <td style="text-align:right">${c.sheets}</td>
                  <td style="text-align:right"><strong>${c.records}</strong></td>
                  <td style="text-align:right">${c.completed}</td>
                  <td style="text-align:right">${c.share_pct}%</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <div class="analysis-bars">
          ${(analysis.status_breakdown || []).map(s => `
            <div class="analysis-bar-row">
              <span class="analysis-bar-label">${esc(s.status)}</span>
              <div class="analysis-bar-track"><span style="width:${s.pct}%;"></span></div>
              <span class="analysis-bar-val">${s.count} (${s.pct}%)</span>
            </div>
          `).join('')}
        </div>
      </div>
    </div>

    ${(analysis.top_tasks?.length || analysis.top_locations_poles?.length) ? `
      <div class="overview-grid" style="margin-bottom:14px;">
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Task / Activity Breakdown (Click to Filter)</h3>
          </div>
          <div class="chip-wrap">
            ${(analysis.top_tasks || []).length === 0 ? '<span class="category-desc">No task records matched.</span>' : (analysis.top_tasks || []).map(t => `
              <button type="button" class="subcat-btn ${r.task.toLowerCase() === t.name.toLowerCase() ? 'active' : ''}" data-quick-task="${esc(t.name)}">
                ${esc(t.name)} <span class="badge-count">${t.count}</span>
              </button>
            `).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title">Pole / KM / Location Breakdown (Click to Filter)</h3>
          </div>
          <div class="chip-wrap">
            ${(analysis.top_locations_poles || []).length === 0 ? '<span class="category-desc">No pole/location records matched.</span>' : (analysis.top_locations_poles || []).map(l => `
              <button type="button" class="subcat-btn ${r.pole.toLowerCase() === l.name.toLowerCase() ? 'active' : ''}" data-quick-pole="${esc(l.name)}">
                ${esc(l.name)} <span class="badge-count">${l.count}</span>
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    ` : ''}

    <div class="category-panel">
      <div class="subcat-row">
        <span class="subcat-label">Worksheet</span>
        ${sheets.map(s => `
          <button class="subcat-btn ${activeSheet && activeSheet.key === s.key ? 'active' : ''}" data-report-sheet="${esc(s.key)}">
            ${esc(s.name)} <span class="badge-count">${s.rows.length}</span>
          </button>
        `).join('')}
      </div>
    </div>

    ${activeSheet ? `
      <div class="card">
        <div class="view-header">
          <div>
            <h3 class="view-title">${esc(activeSheet.title)}</h3>
            <p class="view-subtitle">${esc(activeSheet.subtitle)}</p>
          </div>
          <div class="toolbar-right">
            <span class="seg-pill">${activeSheet.rows.length} row(s)</span>
            <a class="btn btn-sm" href="/api/reports/export?${esc(qs)}&sheet=${esc(activeSheet.key)}&format=pdf">Sheet PDF</a>
            <a class="btn btn-sm" href="/api/reports/export?${esc(qs)}&sheet=${esc(activeSheet.key)}&format=xlsx">Sheet Excel</a>
            <a class="btn btn-sm" href="/api/reports/export?${esc(qs)}&sheet=${esc(activeSheet.key)}&format=csv">Sheet CSV</a>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                ${activeSheet.headers.map(h => `<th>${esc(h)}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              ${activeSheet.rows.length === 0 ? `
                <tr><td colspan="${activeSheet.headers.length}" class="empty-state">No records match the active filters. Try clearing Task/Pole filters or selecting All Time.</td></tr>
              ` : activeSheet.rows.map(row => `
                <tr>
                  ${row.map(cell => `<td>${esc(cell ?? '')}</td>`).join('')}
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    ` : ''}
  `;
}

async function applyReportSearch() {
  const btn = document.getElementById('applyReportSearchBtn');
  if (btn) {
    btn.classList.add('is-searching');
    btn.disabled = true;
    btn.textContent = 'Searching...';
  }
  state.report.task = (document.getElementById('reportTask') || {}).value || '';
  state.report.pole = (document.getElementById('reportPole') || {}).value || '';
  await renderCurrentView();
  const kpi = document.querySelector('#appRoot .kpi-grid');
  if (kpi) {
    kpi.classList.add('report-results-flash');
    kpi.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}
