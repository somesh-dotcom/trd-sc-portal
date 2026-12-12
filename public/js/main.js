'use strict';

async function enterAuthenticatedPortal() {
  document.getElementById('loginRoot').classList.add('hidden');
  document.getElementById('portalLayout').classList.remove('hidden');

  document.getElementById('headerUserName').textContent = state.user.display_name || state.user.email;
  document.getElementById('headerUserRole').textContent = isAdmin()
    ? `Admin · ${state.user.email}`
    : `${state.user.designation || state.user.department} · ${state.user.department}`;
  // Keep user icon SVG in #headerUserAvatar instead of text initials
  const sbName = document.getElementById('sidebarUserName');
  const sbRole = document.getElementById('sidebarUserRole');
  if (sbName) sbName.textContent = state.user.display_name || 'User';
  if (sbRole) sbRole.textContent = state.user.role === 'admin' ? 'Admin' : (state.user.department || 'Department');
  document.getElementById('topbarTitle').textContent = 'TRACTION DISTRIBUTION';
  const topbarSubEl = document.getElementById('topbarSub');
  if (topbarSubEl) {
    topbarSubEl.textContent = isAdmin()
      ? 'SECUNDERABAD DIVISION'
      : `SECUNDERABAD DIVISION · ${state.user.department} (${state.user.display_name})`;
  }

  renderSidebar();
  await loadDashboard();
  await render();
}

function renderSidebar() {
  const nav = document.getElementById('mainNav');
  if (isAdmin()) {
    nav.innerHTML = `
      <button class="side-link active" data-view="dashboard">
        <span class="side-icon">&#9635;</span>
        <span>Dashboard</span>
      </button>
      <button class="side-link" data-view="glance">
        <span class="side-icon">&#9673;</span>
        <span>TRD At A Glance</span>
      </button>
      <button class="side-link" data-view="sections">
        <span class="side-icon">&#9776;</span>
        <span>Office Sections</span>
      </button>
      <button class="side-link" data-view="field">
        <span class="side-icon">&#9881;</span>
        <span>Field Depots Progress</span>
      </button>
      <button class="side-link" data-view="reports">
        <span class="side-icon">&#128202;</span>
        <span>Reports &amp; Export</span>
      </button>
      <button class="side-link" data-view="users">
        <span class="side-icon">&#128101;</span>
        <span>Users</span>
      </button>
      </button>
    `;
  } else {
    const dept = state.user.department;
    nav.innerHTML = `
      <button class="side-link active" data-view="dashboard">
        <span class="side-icon">&#9635;</span>
        <span>Dashboard</span>
      </button>
      <button class="side-link" data-view="sections">
        <span class="side-icon">&#9776;</span>
        <span>My ${esc(dept)} Register</span>
      </button>
      <button class="side-link" data-view="depots">
        <span class="side-icon">&#9881;</span>
        <span>Depots Data (Watch)</span>
      </button>
      <button class="side-link" data-view="glance">
        <span class="side-icon">&#9673;</span>
        <span>TRD At A Glance</span>
      </button>
      <button class="side-link" data-view="reports">
        <span class="side-icon">&#128202;</span>
        <span>My Reports &amp; Export</span>
      </button>
    `;
  }
  syncSidebarActive();
}

function findBranchForFieldTab(tabKey) {
  for (const [branch, tabs] of Object.entries(FIELD_BRANCH_MAP)) {
    if (tabs.some(t => t.key === tabKey)) return branch;
  }
  return 'OHE';
}

function syncSidebarActive() {
  document.querySelectorAll('.side-link').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.view === state.view);
  });
}

function setView(view, opts = {}) {
  if (!isAdmin() && view === 'field') {
    view = 'depots';
  }
  state.view = view;
  state.search = '';
  state.subdivFilter = 'ALL';
  if (opts.branch) {
    state.fieldBranch = opts.branch;
    const branchTabs = FIELD_BRANCH_MAP[opts.branch] || [];
    if (!opts.subtab && branchTabs.length > 0) {
      state.subtab.field = branchTabs[0].key;
    }
  }
  if (opts.subtab) {
    state.subtab[view] = isAdmin()
      ? opts.subtab
      : (view === 'sections' ? state.user.department : opts.subtab);
    if (view === 'field' && !opts.branch) {
      state.fieldBranch = findBranchForFieldTab(opts.subtab);
    }
  }
  syncSidebarActive();
  render();
}

async function render() {
  const root = document.getElementById('appRoot');
  try {
    if (!state.dashboard) {
      await loadDashboard();
    }

    let html = '';
    if (state.view === 'dashboard') {
      html = renderDashboard();
    } else if (state.view === 'glance') {
      if (!isAdmin()) {
        const rows = await loadTable('glance_metrics');
        html = renderStandardTable(
          'glance_metrics',
          rows,
          getColumnsForTable('glance_metrics'),
          {},
          'TRD AT A GLANCE (Read-Only)',
          'View-only summary metrics for Secunderabad Division'
        );
      } else {
        const activeKey = state.subtab.glance || 'ALL';
        const subDef = GLANCE_SUBCATEGORIES.find(s => s.key === activeKey) || GLANCE_SUBCATEGORIES[0];

        html = `
          <div class="category-panel">
            <div class="category-top">
              <h2 class="category-heading">Category: TRD At A Glance</h2>
              <span class="category-desc">Select a sub-category button below to view and edit its segregated data</span>
            </div>
            <div class="subcat-row">
              <span class="subcat-label">Sub-Category</span>
              ${GLANCE_SUBCATEGORIES.map(sc => `
                <button class="subcat-btn ${activeKey === sc.key ? 'active' : ''}" data-subtab="glance:${sc.key}">
                  ${esc(sc.label)}
                </button>
              `).join('')}
            </div>
          </div>
        `;

        if (subDef.glanceGroup) {
          html += renderGlanceSummaryStrip(subDef.glanceGroup);
        }

        if (subDef.mode === 'table') {
          const rows = await loadTable(subDef.table);
          html += renderStandardTable(subDef.table, rows, getColumnsForTable(subDef.table));
        } else if (subDef.mode === 'km_sp') {
          const rows = (await loadTable('km_locations')).filter(r => String(r.sp_name || '').trim() !== '' || String(r.sp_km || '').trim() !== '');
          html += renderStandardTable(
            'km_locations',
            rows,
            [
              { key: 'depot', label: 'Depot', render: r => `<strong>${esc(r.depot)}</strong>` },
              { key: 'sp_name', label: 'SP', render: r => `<strong>${esc(r.sp_name)}</strong>` },
              { key: 'sp_km', label: 'SP KM Location' }
            ],
            {},
            'SP KM LOCATIONS',
            'Segregated Sectioning & Paralleling Post (SP) KM locations'
          );
        } else if (subDef.mode === 'km_ssp') {
          const rows = (await loadTable('km_locations')).filter(r => String(r.ssp_name || '').trim() !== '' || String(r.ssp_km || '').trim() !== '');
          html += renderStandardTable(
            'km_locations',
            rows,
            [
              { key: 'depot', label: 'Depot', render: r => `<strong>${esc(r.depot)}</strong>` },
              { key: 'ssp_name', label: 'SSP', render: r => `<strong>${esc(r.ssp_name)}</strong>` },
              { key: 'ssp_km', label: 'SSP KM Location' }
            ],
            {},
            'SSP KM LOCATIONS',
            'Segregated Sub-Sectioning & Paralleling Post (SSP) KM locations'
          );
        } else if (subDef.mode === 'glance_group') {
          const rows = await loadTable('glance_metrics', subDef.key);
          html += renderStandardTable(
            'glance_metrics',
            rows,
            getColumnsForTable('glance_metrics'),
            { tile_group: subDef.key, filter: subDef.key },
            `TRD/SC AT A GLANCE — ${subDef.label}`
          );
        } else {
          const rows = await loadTable('glance_metrics');
          html += renderStandardTable('glance_metrics', rows, getColumnsForTable('glance_metrics'));
        }
      }
    } else if (state.view === 'sections') {
      const activeSec = isAdmin() ? (state.subtab.sections || 'TECHNICAL') : state.user.department;
      const rows = await loadTable('office_section_items', activeSec);
      if (isAdmin()) {
        html = `
          <div class="category-panel">
            <div class="category-top">
              <h2 class="category-heading">Category: Office Sections (Departments)</h2>
              <span class="category-desc">Select a Department button below to view and edit its 16-column register</span>
            </div>
            <div class="subcat-row">
              <span class="subcat-label">Department</span>
              ${state.dashboard.office_sections.map(s => `
                <button class="subcat-btn ${activeSec === s.name ? 'active' : ''}" data-subtab="sections:${s.name}">
                  ${esc(s.name)} <span class="badge-count">${s.total}</span>
                </button>
              `).join('')}
            </div>
          </div>
        `;
      }
      const defaults = {
        section_name: activeSec,
        filter: activeSec,
        employee_id: state.user.employee_id || '',
        employee_name: isAdmin() ? '' : (state.user.display_name || ''),
        designation: isAdmin() ? '' : (state.user.designation || ''),
        email: isAdmin() ? '' : (state.user.email || '')
      };
      html += renderStandardTable(
        'office_section_items',
        rows,
        getColumnsForTable('office_section_items', activeSec),
        defaults,
        `${activeSec} DEPARTMENT — WORK REGISTER`
      );
    } else if (state.view === 'depots' && !isAdmin()) {
      const activeTab = state.subtab.depots || 'ohe_side';
      const tabDef = DEPOT_WATCH_TABS.find(t => t.key === activeTab) || DEPOT_WATCH_TABS[0];
      html = `
        <div class="category-panel">
          <div class="category-top">
            <h2 class="category-heading">Depots &amp; Field Data (View Only)</h2>
            <span class="category-desc">Watch segregated Depot, TSS, KM Location, and Field Drive data</span>
          </div>
          <div class="subcat-row">
            <span class="subcat-label">Depot Sheet</span>
            ${DEPOT_WATCH_TABS.map(t => `
              <button class="subcat-btn ${activeTab === t.key ? 'active' : ''}" data-subtab="depots:${t.key}">
                ${esc(t.label)}
              </button>
            `).join('')}
          </div>
        </div>
      `;
      const rows = await loadTable(tabDef.table);
      if (tabDef.table === 'winter_drive') {
        html += renderWinterDriveTable(rows);
      } else {
        html += renderStandardTable(tabDef.table, rows, getColumnsForTable(tabDef.table));
      }
    } else if (state.view === 'field' && isAdmin()) {
      const activeBranch = state.fieldBranch || 'OHE';
      const branchTabs = FIELD_BRANCH_MAP[activeBranch] || FIELD_BRANCH_MAP.OHE;
      const activeTabKey = branchTabs.some(t => t.key === state.subtab.field)
        ? state.subtab.field
        : branchTabs[0].key;
      state.subtab.field = activeTabKey;
      const tabDef = branchTabs.find(t => t.key === activeTabKey) || branchTabs[0];

      html = `
        <div class="category-panel">
          <div class="category-top">
            <h2 class="category-heading">Category: Field Depots Progress</h2>
            <span class="category-desc">Choose a Branch (OHE, PSI, RCC, VEH, TPC) and then pick its Sub-Category sheet below</span>
          </div>
          <div class="subcat-row">
            <span class="subcat-label">Branch</span>
            ${Object.keys(FIELD_BRANCH_MAP).map(b => `
              <button class="subcat-btn ${activeBranch === b ? 'active' : ''}" data-field-branch="${b}">
                ${esc(b)}
              </button>
            `).join('')}
          </div>
          <div class="subcat-row">
            <span class="subcat-label">Sub-Category</span>
            ${branchTabs.map(t => `
              <button class="subcat-btn ${activeTabKey === t.key ? 'active' : ''}" data-subtab="field:${t.key}">
                ${esc(t.label)}
              </button>
            `).join('')}
          </div>
        </div>
      `;

      if (tabDef.key === 'winter_drive') {
        const rows = await loadTable('winter_drive');
        html += renderWinterDriveTable(rows);
      } else if (tabDef.type === 'table') {
        const rows = await loadTable(tabDef.table);
        html += renderStandardTable(tabDef.table, rows, getColumnsForTable(tabDef.table));
      } else {
        const rows = await loadTable('field_depot_progress', tabDef.branch);
        html += renderStandardTable(
          'field_depot_progress',
          rows,
          getColumnsForTable('field_depot_progress'),
          { branch: tabDef.branch, filter: tabDef.branch },
          `${tabDef.branch} DEPOTS PROGRESS LOGS`
        );
      }
    } else if (state.view === 'reports') {
      html = await renderReportsView();
    } else if (state.view === 'users' && isAdmin()) {
      await renderUsersView();
      syncSidebarActive();
      return;
    }

    root.innerHTML = html;
    syncSidebarActive();
    bindDynamicHandlers();
  } catch (err) {
    reportClientError('main.render', err, { view: state.view });
    root.innerHTML = `
      <div class="card" style="border-color:#fca5a5;background:#fef2f2;">
        <h3 class="view-title">Unable to render view (${esc(state.view)})</h3>
        <p class="view-subtitle">${esc(err.message)}${err.requestId ? ` · Request Ref: ${esc(err.requestId)}` : ''}</p>
        <button class="btn btn-sm btn-primary" onclick="render()">Retry</button>
      </div>
    `;
  }
}

function bindDynamicHandlers() {
  document.querySelectorAll('[data-nav-view]').forEach(el => {
    el.addEventListener('click', e => {
      if (e.target.closest('button')) return;
      setView(el.dataset.navView, {
        branch: el.dataset.navBranch,
        subtab: el.dataset.navTab
      });
    });
  });

  document.querySelectorAll('[data-edit-glance]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      openGlanceGroupModal(btn.dataset.editGlance);
    });
  });

  document.querySelectorAll('[data-field-branch]').forEach(btn => {
    btn.addEventListener('click', () => {
      setView('field', { branch: btn.dataset.fieldBranch });
    });
  });

  document.querySelectorAll('[data-subtab]').forEach(btn => {
    btn.addEventListener('click', () => {
      const [view, tab] = btn.dataset.subtab.split(':');
      state.subtab[view] = tab;
      state.search = '';
      state.subdivFilter = 'ALL';
      render();
    });
  });

  const searchInput = document.getElementById('tableSearchInput');
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      state.search = searchInput.value;
      const caret = searchInput.selectionStart;
      render().then(() => {
        const nextInput = document.getElementById('tableSearchInput');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(caret, caret);
        }
      });
    });
  }

  const subdivSelect = document.getElementById('subdivSelect');
  if (subdivSelect) {
    subdivSelect.addEventListener('change', () => {
      state.subdivFilter = subdivSelect.value;
      render();
    });
  }

  document.querySelectorAll('[data-report-basis]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.report.basis = btn.dataset.reportBasis;
      state.report.activeSheetKey = '';
      render();
    });
  });

  document.querySelectorAll('[data-report-category]').forEach(btn => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.reportCategory;
      state.report.category = cat;
      if (cat === 'ALL') state.report.scope = 'all';
      else if (cat === 'GLANCE') state.report.scope = 'glance';
      else if (cat === 'OFFICE_SECTIONS') state.report.scope = state.report.department !== 'ALL' ? 'department' : 'departments';
      else if (cat === 'FIELD_DEPOTS') state.report.scope = 'field';
      else if (cat === 'SELECTED') state.report.scope = 'selected';
      state.report.activeSheetKey = 'summary';
      render();
    });
  });

  document.querySelectorAll('[data-report-period]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.report.period = btn.dataset.reportPeriod;
      render();
    });
  });

  document.querySelectorAll('[data-report-sheet]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.report.activeSheetKey = btn.dataset.reportSheet;
      render();
    });
  });

  document.querySelectorAll('[data-select-sheet]').forEach(cb => {
    cb.addEventListener('change', () => {
      const key = cb.dataset.selectSheet;
      const set = new Set(state.report.selectedSheets);
      if (cb.checked) set.add(key);
      else set.delete(key);
      state.report.selectedSheets = Array.from(set);
      state.report.activeSheetKey = 'summary';
      render();
    });
  });

  const reportDept = document.getElementById('reportDept');
  if (reportDept) {
    reportDept.addEventListener('change', () => {
      state.report.department = reportDept.value;
      if (state.report.category === 'OFFICE_SECTIONS') {
        state.report.scope = reportDept.value === 'ALL' ? 'departments' : 'department';
      }
      state.report.activeSheetKey = 'summary';
      render();
    });
  }

  const reportStatus = document.getElementById('reportStatus');
  if (reportStatus) {
    reportStatus.addEventListener('change', () => {
      state.report.status = reportStatus.value;
      render();
    });
  }

  const reportPriority = document.getElementById('reportPriority');
  if (reportPriority) {
    reportPriority.addEventListener('change', () => {
      state.report.priority = reportPriority.value;
      render();
    });
  }

  const reportSubdiv = document.getElementById('reportSubdiv');
  if (reportSubdiv) {
    reportSubdiv.addEventListener('change', () => {
      state.report.subdiv = reportSubdiv.value;
      state.report.depot = 'ALL';
      render();
    });
  }

  const reportDepot = document.getElementById('reportDepot');
  if (reportDepot) {
    reportDepot.addEventListener('change', () => {
      state.report.depot = reportDepot.value;
      render();
    });
  }

  const bindTextFilterInput = (inputId, propKey) => {
    const el = document.getElementById(inputId);
    if (!el) return;
    el.addEventListener('change', () => {
      state.report[propKey] = el.value;
      render();
    });
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        state.report[propKey] = el.value;
        render().then(() => {
          const next = document.getElementById(inputId);
          if (next) next.focus();
        });
      }
    });
  };
  bindTextFilterInput('reportTask', 'task');
  bindTextFilterInput('reportPole', 'pole');

  document.querySelectorAll('[data-quick-task]').forEach(btn => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.quickTask;
      state.report.task = state.report.task.toLowerCase() === val.toLowerCase() ? '' : val;
      render();
    });
  });

  document.querySelectorAll('[data-quick-pole]').forEach(btn => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.quickPole;
      state.report.pole = state.report.pole.toLowerCase() === val.toLowerCase() ? '' : val;
      render();
    });
  });

  const resetReportBtn = document.getElementById('resetReportFiltersBtn');
  if (resetReportBtn) {
    resetReportBtn.addEventListener('click', () => {
      state.report.basis = 'category';
      state.report.category = 'ALL';
      state.report.scope = isAdmin() ? 'all' : 'my';
      state.report.department = 'ALL';
      state.report.status = 'ALL';
      state.report.priority = 'ALL';
      state.report.subdiv = 'ALL';
      state.report.depot = 'ALL';
      state.report.task = '';
      state.report.pole = '';
      state.report.period = 'all';
      state.report.activeSheetKey = 'summary';
      render();
    });
  }

  const reportDate = document.getElementById('reportDate');
  if (reportDate) reportDate.addEventListener('change', () => { state.report.date = reportDate.value; render(); });

  const reportMonth = document.getElementById('reportMonth');
  if (reportMonth) reportMonth.addEventListener('change', () => { state.report.month = reportMonth.value; render(); });

  const reportYear = document.getElementById('reportYear');
  if (reportYear) reportYear.addEventListener('change', () => { state.report.year = reportYear.value; render(); });

  const reportFrom = document.getElementById('reportFrom');
  if (reportFrom) reportFrom.addEventListener('change', () => { state.report.from = reportFrom.value; render(); });

  const reportTo = document.getElementById('reportTo');
  if (reportTo) reportTo.addEventListener('change', () => { state.report.to = reportTo.value; render(); });
}

document.getElementById('mainNav').addEventListener('click', e => {
  const btn = e.target.closest('.side-link');
  if (!btn) return;
  setView(btn.dataset.view);
});

document.getElementById('menuToggle').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('collapsed');
});

document.getElementById('brandHome').addEventListener('click', () => setView('dashboard'));
document.getElementById('modalCloseBtn').addEventListener('click', closeModal);
document.getElementById('modalBackdrop').addEventListener('click', e => {
  if (e.target.id === 'modalBackdrop') closeModal();
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
  try {
    await api('/api/auth/logout', { method: 'POST' });
  } catch (err) {
    reportClientError('main.logout', err);
  }
  state.user = null;
  state.dashboard = null;
  state.tableCache = {};
  state.selectedLoginRole = null;
  state.loginError = '';
  await showLoginScreen();
});

async function initApp() {
  try {
    const res = await fetch('/api/auth/me');
    if (res.ok) {
      const data = await res.json();
      state.user = data.user;
      await enterAuthenticatedPortal();
      return;
    }
  } catch (err) {
    reportClientError('main.initApp', err);
  }
  await showLoginScreen();
}

initApp();


/**
 * Initializes O(1)-tracked scroll-reveal animations for static and dynamically added elements.
 * Only inspects newly added DOM subtrees on mutation to avoid full-document re-queries.
 */
(function initScrollReveal() {
  const REVEAL_SELECTOR =
    '.card, .kpi-card, .panel, .table-card, .login-left-head, .login-electric-banner, .login-glance-card, .login-card, tbody tr';
  const tracked = new WeakSet();

  const observer = new IntersectionObserver(
    entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.08, rootMargin: '0px 0px -20px 0px' }
  );

  function observeElement(el) {
    if (tracked.has(el)) return;
    tracked.add(el);
    el.classList.add('scroll-reveal');
    observer.observe(el);
  }

  function scanRoot(root) {
    if (!(root instanceof Element)) return;
    if (root.matches(REVEAL_SELECTOR)) observeElement(root);
    const matches = root.querySelectorAll(REVEAL_SELECTOR);
    for (const el of matches) observeElement(el);
  }

  scanRoot(document.body);

  new MutationObserver(mutations => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        scanRoot(node);
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
})();
