'use strict';

function showModal(title, bodyHtml, wide = false) {
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalForm').innerHTML = bodyHtml;
  document.getElementById('modalCard').classList.toggle('modal-wide', wide);
  document.getElementById('modalBackdrop').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modalBackdrop').classList.add('hidden');
  document.getElementById('modalForm').onsubmit = null;
}

async function openGlanceGroupModal(group) {
  if (!isAdmin()) return;
  const rows = state.dashboard.glance.filter(r => r.tile_group === group);
  if (rows.length === 0) return;

  const html = `
    <div style="display:flex;flex-direction:column;gap:12px;">
      ${rows.map(r => `
        <div class="form-grid" data-glance-id="${r.id}" style="padding:10px;border:1px solid var(--border);border-radius:4px;">
          <div class="form-field full">
            <label>${esc(r.label)}</label>
          </div>
          <div class="form-field">
            <label>Value</label>
            <input type="text" name="value_${r.id}" value="${esc(r.value)}" required />
          </div>
          <div class="form-field">
            <label>Unit</label>
            <input type="text" name="unit_${r.id}" value="${esc(r.unit)}" />
          </div>
        </div>
      `).join('')}
    </div>
    <div class="modal-footer">
      <button type="button" class="btn" onclick="closeModal()">Cancel</button>
      <button type="submit" class="btn btn-primary">Save &amp; Reflect on Dashboard</button>
    </div>
  `;

  showModal(`Edit Glance — ${group}`, html, false);
  document.getElementById('modalForm').onsubmit = async e => {
    e.preventDefault();
    try {
      const form = e.target;
      for (const r of rows) {
        await api(`/api/tables/glance_metrics/${r.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            value: form[`value_${r.id}`].value,
            unit: form[`unit_${r.id}`].value
          })
        });
      }
      closeModal();
      await loadDashboard();
      await render();
      showToast(`${group} updated and reflected on Dashboard`);
    } catch (err) {
      reportClientError('modals.openGlanceGroupModal', err, { group });
      showToast(`Error: ${err.message}${err.requestId ? ` (Ref: ${err.requestId})` : ''}`);
    }
  };
}

function openDirectViewModal(table, row, sectionName = '') {
  const schema = getSchemaFor(table, { section_name: sectionName || row.section_name });
  const itemsHtml = schema.fields.map(f => `
    <div class="detail-item ${f.full ? 'full' : ''}">
      <div class="detail-label">${esc(f.label)}</div>
      <div class="detail-val">${esc(row[f.key] ?? '—') || '—'}</div>
    </div>
  `).join('');

  showModal(
    `View — ${schema.title}`,
    `
      <div class="detail-grid">${itemsHtml}</div>
      <div class="modal-footer">
        <button type="button" class="btn" onclick="closeModal()">Close</button>
      </div>
    `,
    true
  );
}

async function openViewModal(table, id, defaults = {}) {
  const filter = defaults.filter || '';
  const cached = state.tableCache[`${table}:${filter}`] || await loadTable(table, filter);
  const row = cached.find(r => r.id === id);
  if (!row) return;
  openDirectViewModal(table, row, defaults.section_name || '');
}

async function openWinterViewModal(id) {
  const depots = state.dashboard.meta.winter_depots;
  const rows = state.tableCache['winter_drive:'] || await loadTable('winter_drive');
  const row = rows.find(r => r.id === id);
  if (!row) return;
  let vals = {};
  try { vals = JSON.parse(row.values_json || '{}'); } catch { vals = {}; }

  const html = `
    <div class="detail-grid" style="margin-bottom:12px;">
      <div class="detail-item">
        <div class="detail-label">Sl No</div>
        <div class="detail-val">${esc(row.sl_no || '—')}</div>
      </div>
      <div class="detail-item">
        <div class="detail-label">Cum.</div>
        <div class="detail-val">${esc(row.cum_value || '—')}</div>
      </div>
      <div class="detail-item full">
        <div class="detail-label">Item</div>
        <div class="detail-val">${esc(row.item_name)}</div>
      </div>
    </div>
    <div class="form-grid-4">
      ${depots.map(d => `
        <div class="detail-item">
          <div class="detail-label">${esc(d)}</div>
          <div class="detail-val">${esc(vals[d] || '—')}</div>
        </div>
      `).join('')}
    </div>
    <div class="modal-footer">
      <button type="button" class="btn" onclick="closeModal()">Close</button>
    </div>
  `;

  showModal(`View Winter Drive — ${row.item_name}`, html, true);
}

async function openRowModal(table, id, defaults = {}) {
  const schema = getSchemaFor(table, defaults);
  let existing = null;
  if (id) {
    const filter = defaults.filter || '';
    const cached = state.tableCache[`${table}:${filter}`] || await loadTable(table, filter);
    existing = cached.find(r => r.id === id) || null;
  }

  if (!isAdmin() && !(table === 'office_section_items' && (!existing || canEditTableRow(table, existing)))) {
    return;
  }

  const fieldsHtml = schema.fields.map(f => {
    const val = existing ? (existing[f.key] ?? '') : (defaults[f.key] ?? '');
    const req = f.required ? 'required' : '';
    const ro = f.readonly ? 'disabled' : '';
    const fullCls = f.full ? 'full' : '';
    if (f.type === 'select') {
      return `
        <div class="form-field ${fullCls}">
          <label>${esc(f.label)}</label>
          <select name="${f.key}" ${req} ${ro}>
            ${f.options.map(opt => `<option value="${esc(opt)}" ${String(val) === String(opt) ? 'selected' : ''}>${esc(opt || '—')}</option>`).join('')}
          </select>
        </div>
      `;
    }
    if (f.type === 'textarea') {
      return `
        <div class="form-field ${fullCls}">
          <label>${esc(f.label)}</label>
          <textarea name="${f.key}" rows="2" ${ro}>${esc(val)}</textarea>
        </div>
      `;
    }
    return `
      <div class="form-field ${fullCls}">
        <label>${esc(f.label)}</label>
        <input type="${f.type === 'number' ? 'number' : 'text'}" name="${f.key}" value="${esc(val)}" ${req} ${ro} />
      </div>
    `;
  }).join('');

  showModal(
    `${existing ? 'Edit' : 'Add'} — ${schema.title}`,
    `
      <div class="form-grid">${fieldsHtml}</div>
      <div class="modal-footer">
        <button type="button" class="btn" onclick="closeModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">${existing ? 'Save Changes' : 'Add Record'}</button>
      </div>
    `,
    table === 'office_section_items'
  );

  document.getElementById('modalForm').onsubmit = async e => {
    e.preventDefault();
    try {
      const form = e.target;
      const payload = {};
      for (const f of schema.fields) {
        if (!f.readonly) {
          payload[f.key] = form[f.key].value;
        } else {
          payload[f.key] = existing ? existing[f.key] : (defaults[f.key] ?? '');
        }
      }
      if (table === 'stiffners' || table === 'field_depot_progress') {
        if (!existing || payload.balance === existing.balance) {
          payload._autoBalance = true;
        }
      }
      if (table === 'office_section_items') {
        if (!existing || payload.field_5 === existing.field_5) {
          payload._autoBalance = true;
        }
      }
      if (existing) {
        await api(`/api/tables/${table}/${existing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
      } else {
        await api(`/api/tables/${table}`, {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      }
      closeModal();
      await loadDashboard();
      await render();
      showToast(existing ? 'Changes saved and reflected' : 'Record added and reflected');
    } catch (err) {
      reportClientError('modals.openRowModal', err, { table, id });
      showToast(`Error: ${err.message}${err.requestId ? ` (Ref: ${err.requestId})` : ''}`);
    }
  };
}

async function openWinterModal(id) {
  if (!isAdmin()) return;
  const depots = state.dashboard.meta.winter_depots;
  const rows = state.tableCache['winter_drive:'] || await loadTable('winter_drive');
  const existing = id ? rows.find(r => r.id === id) : null;
  let vals = {};
  if (existing) {
    try { vals = JSON.parse(existing.values_json || '{}'); } catch { vals = {}; }
  }

  const html = `
    <div class="form-grid" style="margin-bottom:12px;">
      <div class="form-field">
        <label>Sl No</label>
        <input type="text" name="sl_no" value="${esc(existing?.sl_no ?? '')}" />
      </div>
      <div class="form-field">
        <label>Cum. (auto-summed if depot cells are numeric)</label>
        <input type="text" name="cum_value" value="${esc(existing?.cum_value ?? '')}" />
      </div>
      <div class="form-field full">
        <label>Item Name</label>
        <input type="text" name="item_name" value="${esc(existing?.item_name ?? '')}" required />
      </div>
    </div>
    <div class="form-grid-4">
      ${depots.map(d => `
        <div class="form-field">
          <label>${esc(d)}</label>
          <input type="text" name="depot_${esc(d)}" value="${esc(vals[d] ?? '')}" />
        </div>
      `).join('')}
    </div>
    <div class="modal-footer">
      <button type="button" class="btn" onclick="closeModal()">Cancel</button>
      <button type="submit" class="btn btn-primary">${existing ? 'Save Winter Drive Row' : 'Add Winter Drive Row'}</button>
    </div>
  `;

  showModal(existing ? `Edit Winter Drive — ${existing.item_name}` : 'Add Winter Drive Item', html, true);
  document.getElementById('modalForm').onsubmit = async e => {
    e.preventDefault();
    try {
      const form = e.target;
      const values = {};
      for (const d of depots) {
        values[d] = form[`depot_${d}`].value;
      }
      const payload = {
        sl_no: form.sl_no.value,
        item_name: form.item_name.value,
        values,
        cum_value: form.cum_value.value,
        _autoCum: !existing || form.cum_value.value === (existing.cum_value ?? '')
      };
      if (existing) {
        await api(`/api/tables/winter_drive/${existing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
      } else {
        await api('/api/tables/winter_drive', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      }
      closeModal();
      await loadDashboard();
      await render();
      showToast('Winter Drive saved and reflected');
    } catch (err) {
      reportClientError('modals.openWinterModal', err, { id });
      showToast(`Error: ${err.message}${err.requestId ? ` (Ref: ${err.requestId})` : ''}`);
    }
  };
}

async function deleteRow(table, id) {
  if (!isAdmin()) return;
  if (!confirm('Delete this segregated record permanently?')) return;
  try {
    await api(`/api/tables/${table}/${id}`, { method: 'DELETE' });
    await loadDashboard();
    await render();
    showToast('Record deleted and reflected');
  } catch (err) {
    reportClientError('modals.deleteRow', err, { table, id });
    showToast(`Error: ${err.message}${err.requestId ? ` (Ref: ${err.requestId})` : ''}`);
  }
}

async function exportCsv(table, filter) {
  const rows = await loadTable(table, filter);
  if (rows.length === 0) {
    showToast('No rows to export');
    return;
  }
  let headers;
  let mappedRows;
  if (table === 'winter_drive') {
    const depots = state.dashboard.meta.winter_depots;
    headers = ['sl_no', 'item_name', ...depots, 'cum_value'];
    mappedRows = rows.map(r => {
      let vals = {};
      try { vals = JSON.parse(r.values_json || '{}'); } catch { vals = {}; }
      return [r.sl_no, r.item_name, ...depots.map(d => vals[d] ?? ''), r.cum_value];
    });
  } else {
    headers = Object.keys(rows[0]).filter(k => k !== 'id' && k !== 'updated_at' && k !== 'sort_order');
    mappedRows = rows.map(r => headers.map(h => r[h] ?? ''));
  }

  const csvCell = v => `"${String(v).replaceAll('"', '""')}"`;
  const csv = [headers.map(csvCell).join(','), ...mappedRows.map(r => r.map(csvCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${table}${filter ? '_' + filter : ''}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
