'use strict';

function filterRows(rows) {
  let out = rows;
  if (state.subdivFilter && state.subdivFilter !== 'ALL') {
    out = out.filter(r => r.sub_division === state.subdivFilter);
  }
  const q = state.search.trim().toLowerCase();
  if (q) {
    out = out.filter(r => Object.values(r).some(v => String(v ?? '').toLowerCase().includes(q)));
  }
  return out;
}

function renderStandardTable(table, rows, columns, defaults = {}, titleOverride = '', subtitleOverride = '') {
  const schema = getSchemaFor(table, defaults);
  const filtered = filterRows(rows);
  const filterKey = JSON.stringify(defaults);
  const allowAdd = canAddToTable(table);
  const adminMode = isAdmin();

  return `
    <div class="card">
      <div class="view-header">
        <div>
          <h3 class="view-title">${esc(titleOverride || schema.title)}</h3>
          <p class="view-subtitle">${esc(subtitleOverride || schema.subtitle)}</p>
        </div>
        <div class="toolbar-right">
          <button class="btn" onclick='exportCsv(${JSON.stringify(table)}, ${JSON.stringify(defaults.filter || "")})'>Export CSV</button>
          ${allowAdd ? `<button class="btn btn-primary" onclick='openRowModal(${JSON.stringify(table)}, null, ${filterKey})'>+ Add Row</button>` : `<span class="readonly-pill">View Only</span>`}
        </div>
      </div>

      <div class="toolbar">
        <div class="toolbar-left">
          <input class="input" type="search" id="tableSearchInput" placeholder="Search in this table..." value="${esc(state.search)}" />
          ${schema.hasSubdivFilter ? `
            <select class="select" id="subdivSelect">
              <option value="ALL" ${state.subdivFilter === 'ALL' ? 'selected' : ''}>All Sub-Divisions</option>
              ${['DIVISION', ...SUB_DIVISIONS].map(sd => `<option value="${sd}" ${state.subdivFilter === sd ? 'selected' : ''}>${sd}</option>`).join('')}
            </select>
          ` : ''}
        </div>
        <div class="toolbar-right">
          <span class="seg-pill">Showing ${filtered.length} of ${rows.length} segregated rows</span>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              ${columns.map(c => `<th>${esc(c.label)}</th>`).join('')}
              <th class="actions-col">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.length === 0 ? `
              <tr><td colspan="${columns.length + 1}" class="empty-state">No records available.</td></tr>
            ` : filtered.map(row => {
              const rowEditable = canEditTableRow(table, row);
              return `
                <tr>
                  ${columns.map(c => `<td>${c.render ? c.render(row) : esc(row[c.key] ?? '')}</td>`).join('')}
                  <td class="actions-col">
                    <div class="actions-cell">
                      <button class="icon-btn icon-btn-view" title="View details" aria-label="View details" onclick='openViewModal(${JSON.stringify(table)}, ${row.id}, ${filterKey})'>${ICON_EYE}</button>
                      ${rowEditable ? `<button class="icon-btn icon-btn-edit" title="Edit record" aria-label="Edit record" onclick='openRowModal(${JSON.stringify(table)}, ${row.id}, ${filterKey})'>${ICON_EDIT}</button>` : ''}
                      ${adminMode ? `<button class="icon-btn icon-btn-del" title="Delete record" aria-label="Delete record" onclick='deleteRow(${JSON.stringify(table)}, ${row.id})'>${ICON_DELETE}</button>` : ''}
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderWinterDriveTable(rows) {
  const depots = state.dashboard.meta.winter_depots;
  const filtered = filterRows(rows);
  const canEdit = isAdmin();
  return `
    <div class="card">
      <div class="view-header">
        <div>
          <h3 class="view-title">WINTER DRIVE PROGRESS (16-10-2024 to 15-02-2025)</h3>
          <p class="view-subtitle">Segregated 23-depot Winter Drive sheet.</p>
        </div>
        <div class="toolbar-right">
          <button class="btn" onclick='exportCsv("winter_drive", "")'>Export CSV</button>
          ${canEdit ? `<button class="btn btn-primary" onclick='openWinterModal(null)'>+ Add Item</button>` : `<span class="readonly-pill">View Only</span>`}
        </div>
      </div>

      <div class="toolbar">
        <div class="toolbar-left">
          <input class="input" type="search" id="tableSearchInput" placeholder="Search winter drive item..." value="${esc(state.search)}" />
        </div>
        <div class="toolbar-right">
          <span class="seg-pill">${filtered.length} items × ${depots.length} depots</span>
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Sl No</th>
              <th>Item</th>
              ${depots.map(d => `<th>${esc(d)}</th>`).join('')}
              <th>Cum.</th>
              <th class="actions-col">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${filtered.map(row => {
              let vals = {};
              try { vals = JSON.parse(row.values_json || '{}'); } catch { vals = {}; }
              return `
                <tr>
                  <td>${esc(row.sl_no)}</td>
                  <td style="min-width:220px;font-weight:600">${esc(row.item_name)}</td>
                  ${depots.map(d => `<td>${esc(vals[d] ?? '')}</td>`).join('')}
                  <td><strong>${esc(row.cum_value)}</strong></td>
                  <td class="actions-col">
                    <div class="actions-cell">
                      <button class="icon-btn icon-btn-view" title="View details" aria-label="View details" onclick="openWinterViewModal(${row.id})">${ICON_EYE}</button>
                      ${canEdit ? `
                        <button class="icon-btn icon-btn-edit" title="Edit record" aria-label="Edit record" onclick="openWinterModal(${row.id})">${ICON_EDIT}</button>
                        <button class="icon-btn icon-btn-del" title="Delete record" aria-label="Delete record" onclick='deleteRow("winter_drive", ${row.id})'>${ICON_DELETE}</button>
                      ` : ''}
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function getColumnsForTable(table, sectionName = '') {
  if (table === 'office_section_items') {
    const [f1, f2, f3, f4, f5] = DEPARTMENT_FIELD_DEFS[sectionName] || DEPARTMENT_FIELD_DEFS.TECHNICAL;
    return [
      { key: 'employee_id', label: 'Employee ID', render: r => `<strong>${esc(r.employee_id || '—')}</strong>` },
      {
        key: 'employee_name',
        label: 'Employee Name',
        render: r => `${esc(r.employee_name || '—')}${!isAdmin() && isOwnRow(r) ? '<span class="mine-badge">You</span>' : ''}`
      },
      { key: 'designation', label: 'Designation' },
      { key: 'email', label: 'Email' },
      { key: 'submission_date', label: 'Date' },
      { key: 'work_title', label: 'Work Title / Task', render: r => `<strong>${esc(r.work_title)}</strong>` },
      { key: 'field_1', label: f1 },
      { key: 'field_2', label: f2 },
      { key: 'field_3', label: f3 },
      { key: 'field_4', label: f4 },
      { key: 'field_5', label: f5 },
      { key: 'status', label: 'Status', render: r => statusPill(r.status) },
      { key: 'priority', label: 'Priority' },
      { key: 'due_date', label: 'Due Date' }
    ];
  }

  switch (table) {
    case 'glance_metrics':
      return [
        { key: 'tile_group', label: 'Tile Group', render: r => `<strong>${esc(r.tile_group)}</strong>` },
        { key: 'label', label: 'Description' },
        { key: 'value', label: 'Value', render: r => `<strong style="color:var(--crimson)">${esc(r.value)}</strong>` },
        { key: 'unit', label: 'Unit' }
      ];
    case 'depots_master':
      return [
        { key: 'sl_no', label: 'NO.' },
        { key: 'code', label: 'CODE', render: r => `<strong>${esc(r.code)}</strong>` },
        { key: 'name', label: 'DEPOTS-26' }
      ];
    case 'tss_master':
      return [
        { key: 'sl_no', label: 'NO.' },
        { key: 'code', label: 'CODE', render: r => `<strong>${esc(r.code)}</strong>` },
        { key: 'name', label: 'TSS-27' }
      ];
    case 'km_locations':
      return [
        { key: 'depot', label: 'Depot', render: r => `<strong>${esc(r.depot)}</strong>` },
        { key: 'tss_name', label: 'TSS-26' },
        { key: 'tss_km', label: 'TSS KM Location' },
        { key: 'ssp_name', label: 'SSP-81' },
        { key: 'ssp_km', label: 'SSP KM Location' },
        { key: 'sp_name', label: 'SP-29' },
        { key: 'sp_km', label: 'SP KM Location' }
      ];
    case 'ohe_side':
      return [
        { key: 'sl_no', label: 'Sl No' },
        { key: 'sub_division', label: 'SUB-DIVISION', render: r => subdivPill(r.sub_division) },
        { key: 'depot_name', label: 'DEPOTS', render: r => `<strong>${esc(r.depot_name)}</strong>` }
      ];
    case 'psi_side':
      return [
        { key: 'sl_no', label: 'Sl No' },
        { key: 'sub_division', label: 'SUB-DIVISION', render: r => subdivPill(r.sub_division) },
        { key: 'tss_name', label: 'TSS', render: r => `<strong>${esc(r.tss_name)}</strong>` }
      ];
    case 'stiffners':
      return [
        { key: 'depot', label: 'DEPOTS', render: r => `<strong>${esc(r.depot)}</strong>` },
        { key: 'total_target', label: 'TOTAL TARGET' },
        { key: 'cumulative', label: 'CUMULATIVE' },
        { key: 'balance', label: 'BALANCE', render: r => `<strong>${esc(r.balance)}</strong>` },
        { key: 'on_date', label: 'ON DATE' },
        { key: 'remarks', label: 'REMARKS' }
      ];
    case 'lr_driver':
      return [
        { key: 'depot', label: 'DEPOT', render: r => `<strong>${esc(r.depot)}</strong>` },
        { key: 'tcar_no', label: 'T/CAR NO' },
        { key: 'driver_name', label: 'NAME OF DRIVER' },
        { key: 'phone_cug', label: 'PHONE NO CUG' },
        { key: 'lr_section', label: 'LR SECTION' },
        { key: 'lr_taken_on', label: 'LR TAKEN ON' },
        { key: 'due_date', label: 'DUE DATE' },
        { key: 'remarks', label: 'REMARKS' }
      ];
    case 'pcee_drive':
      return [
        { key: 'depot', label: 'DEPOTS', render: r => `<strong>${esc(r.depot)}</strong>` },
        { key: 'trees_cut', label: 'Tree Cut' },
        { key: 'trees_pruned', label: 'Trees Pruned' },
        { key: 'bonds_checked', label: 'Bonds Checked' },
        { key: 'missing_bonds_provided', label: 'Missing Bonds Provided' },
        { key: 'loc_checked_insulation', label: 'Loc Checked (T.Circuit)' },
        { key: 'bonds_provided_insulation', label: 'Bonds w/ Insulation' },
        { key: 'insulator_cleaned', label: 'Insulators Cleaned' },
        { key: 'remarks', label: 'Remarks' }
      ];
    case 'field_depot_progress':
      return [
        { key: 'sub_division', label: 'Sub-Division', render: r => r.sub_division ? subdivPill(r.sub_division) : '—' },
        { key: 'depot_or_unit', label: 'Depot / Unit / TSS', render: r => `<strong>${esc(r.depot_or_unit)}</strong>` },
        { key: 'activity', label: 'Activity' },
        { key: 'target', label: 'Target' },
        { key: 'completed', label: 'Completed' },
        { key: 'balance', label: 'Balance', render: r => `<strong>${esc(r.balance)}</strong>` },
        { key: 'status', label: 'Status', render: r => statusPill(r.status) },
        { key: 'as_on_date', label: 'As On Date' },
        { key: 'remarks', label: 'Remarks' }
      ];
    default:
      return [];
  }
}

function renderGlanceSummaryStrip(group) {
  if (!group || !isAdmin()) return '';
  const rows = state.dashboard.glance.filter(r => r.tile_group === group);
  if (rows.length === 0) return '';
  return `
    <div class="category-panel" style="flex-direction:row;align-items:center;justify-content:space-between;flex-wrap:wrap;">
      <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:center;">
        ${rows.map(r => `<span><strong>${esc(r.label)}:</strong> <span style="color:var(--crimson);font-weight:800;">${esc(r.value)}</span> ${esc(r.unit)}</span>`).join('')}
      </div>
      <button class="btn btn-sm btn-primary" data-edit-glance="${group}">Edit ${esc(group)} Glance</button>
    </div>
  `;
}
