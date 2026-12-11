'use strict';

async function showLoginScreen() {
  document.getElementById('portalLayout').classList.add('hidden');
  document.getElementById('loginRoot').classList.remove('hidden');
  try {
    const pub = await api('/api/public/glance');
    state.publicGlance = pub.glance || [];
    state.publicDepartments = pub.departments || OFFICE_SECTIONS;
    state.publicDeptUsers = pub.department_users || [];
  } catch (err) {
    reportClientError('loginView.showLoginScreen', err);
    state.publicGlance = [];
    state.publicDepartments = OFFICE_SECTIONS;
    state.publicDeptUsers = [];
  }
  renderLoginScreen();
}

function renderLoginScreen() {
  const root = document.getElementById('loginRoot');
  const sel = state.selectedLoginRole;

  let rightPanelHtml = '';
  if (!sel) {
    rightPanelHtml = `
      <h2 class="login-panel-title">Sign In to TRD-SC Portal</h2>
      <p class="login-panel-sub">Choose Admin or your Department (Office Section) to continue to login.</p>

      <button class="admin-select-btn" id="selectAdminBtn">
        <div>
          <div class="admin-btn-title">ADMIN LOGIN</div>
          <div class="admin-btn-sub">Full access: Dashboard, Glance, All 10 Office Sections &amp; Field Depots</div>
        </div>
        <span style="font-size:18px;font-weight:800;">&rarr;</span>
      </button>

      <div class="dept-section-label">Department Logins (Office Sections)</div>
      <div class="dept-grid">
        ${state.publicDepartments.map(dept => {
          const icons = {
            TECHNICAL: '&#9881;',
            DRAWING: '&#128208;',
            WORKS: '&#128295;',
            TENDERS: '&#128196;',
            BUDGET: '&#128176;',
            STORES: '&#128230;',
            BILLS: '&#129534;',
            ESTABLISHMENT: '&#128101;',
            DAR: '&#9878;',
            IT: '&#128187;'
          };
          const icon = icons[String(dept).toUpperCase()] || '&#128193;';
          return `
          <button class="dept-select-btn" data-select-dept="${esc(dept)}">
            <span class="dept-btn-label"><span class="dept-btn-icon">${icon}</span> ${esc(dept)}</span>
            <span class="arrow">&rarr;</span>
          </button>`;
        }).join('')}
      </div>
    `;
  } else {
    const isSelAdmin = sel.role_type === 'ADMIN';
    const roleTitle = isSelAdmin ? 'Admin Login' : `${sel.department} Department Login`;
    const roleMeta = isSelAdmin
      ? 'Full access to all modules and editing controls'
      : `View Glance & Depots; view ${sel.department} register & edit/update your own work`;

    const deptUsers = isSelAdmin
      ? []
      : state.publicDeptUsers.filter(u => u.department === sel.department && u.email !== 'hello@gmail.com');

    rightPanelHtml = `
      <div class="login-role-banner">
        <div>
          <div class="login-role-name">${esc(roleTitle)}</div>
          <div class="login-role-meta">${esc(roleMeta)}</div>
        </div>
        <button class="btn btn-sm" type="button" id="backToRolesBtn">&larr; Back</button>
      </div>

      <h2 class="login-panel-title">Enter Credentials</h2>
      <p class="login-panel-sub">Your display name updates automatically based on your login email.</p>

      ${state.loginError ? `<div class="login-error">${esc(state.loginError)}</div>` : ''}

      <form id="loginForm" style="display:flex;flex-direction:column;gap:12px;">
        <div class="form-field">
          <label for="loginEmail">Email Address</label>
          <input id="loginEmail" name="email" type="email" placeholder="${isSelAdmin ? 'hello@gmail.com' : 'aarav.sharma@example.com or hello@gmail.com'}" required autocomplete="email" />
        </div>
        <div class="form-field">
          <label for="loginPassword">Password</label>
          <input id="loginPassword" name="password" type="password" placeholder="Enter password" required autocomplete="current-password" />
        </div>
        <button class="btn btn-primary" type="submit" style="padding:10px 14px;font-size:14px;">
          Sign In as ${esc(isSelAdmin ? 'Admin' : sel.department)}
        </button>
      </form>

      ${!isSelAdmin && deptUsers.length > 0 ? `
        <div class="login-hint">
          <div><strong>${esc(sel.department)} Users</strong> (click to fill email · Password: <strong>Hello@123</strong>):</div>
          <div class="user-pick-list">
            ${deptUsers.map(u => `
              <button type="button" class="user-pick-btn" data-pick-email="${esc(u.email)}">
                ${esc(u.display_name)} (${esc(u.email)})
              </button>
            `).join('')}
            <button type="button" class="user-pick-btn" data-pick-email="hello@gmail.com">
              ${esc(sel.department)} Supervisor (hello@gmail.com)
            </button>
          </div>
        </div>
      ` : `
        <div class="login-hint">
          Admin credentials: <strong>hello@gmail.com</strong> / <strong>Hello@123</strong>
        </div>
      `}
    `;
  }

  root.innerHTML = `
    <div class="login-split">
      <div class="login-left-head login-full-header">
        <div style="display:flex;align-items:center;gap:14px;">
          <img src="/scr-logo.png" alt="South Central Railway Logo" class="login-left-logo" />
          <div>
            <h1 class="login-left-title">TRACTION DISTRIBUTION — SECUNDERABAD DIVISION</h1>
            <div class="login-left-sub">SOUTH CENTRAL RAILWAY &bull; TRD-SC PORTAL</div>
          </div>
        </div>
        <div class="login-header-motto">Safety &bull; Service &bull; Progress</div>
      </div>

      <div class="login-left">
        <div class="login-glance-card">
          <h2 class="login-glance-title">
            <span>TRD AT A GLANCE</span>
            <span class="readonly-pill">View Only</span>
          </h2>
          <div class="login-glance-scroll">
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
                ${state.publicGlance.map(g => `
                  <tr>
                    <td><strong>${esc(g.tile_group)}</strong></td>
                    <td>${esc(g.label)}</td>
                    <td class="glance-val-cell">${esc(g.value)}</td>
                    <td>${esc(g.unit || '—')}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="login-right">
        <div class="login-panel">
          ${rightPanelHtml}
        </div>
      </div>
    </div>
  `;

  bindLoginHandlers();
}

function bindLoginHandlers() {
  const adminBtn = document.getElementById('selectAdminBtn');
  if (adminBtn) {
    adminBtn.addEventListener('click', () => {
      state.selectedLoginRole = { role_type: 'ADMIN', department: '' };
      state.loginError = '';
      renderLoginScreen();
    });
  }

  document.querySelectorAll('[data-select-dept]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.selectedLoginRole = { role_type: 'DEPARTMENT', department: btn.dataset.selectDept };
      state.loginError = '';
      renderLoginScreen();
    });
  });

  const backBtn = document.getElementById('backToRolesBtn');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      state.selectedLoginRole = null;
      state.loginError = '';
      renderLoginScreen();
    });
  }

  document.querySelectorAll('[data-pick-email]').forEach(btn => {
    btn.addEventListener('click', () => {
      const emailInput = document.getElementById('loginEmail');
      const passInput = document.getElementById('loginPassword');
      if (emailInput) emailInput.value = btn.dataset.pickEmail;
      if (passInput && !passInput.value) passInput.value = 'Hello@123';
      if (emailInput) emailInput.focus();
    });
  });

  const form = document.getElementById('loginForm');
  if (form) {
    form.addEventListener('submit', async e => {
      e.preventDefault();
      state.loginError = '';
      const sel = state.selectedLoginRole;
      try {
        const data = await api('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            role_type: sel.role_type,
            department: sel.department || '',
            email: form.email.value.trim(),
            password: form.password.value
          })
        });
        state.user = data.user;
        state.selectedLoginRole = null;
        state.dashboard = null;
        state.tableCache = {};
        state.view = 'dashboard';
        if (state.user.role_type === 'DEPARTMENT') {
          state.subtab.sections = state.user.department;
          state.subtab.glance = 'ALL';
          state.subtab.depots = 'ohe_side';
        }
        await enterAuthenticatedPortal();
      } catch (err) {
        state.loginError = err.message;
        renderLoginScreen();
      }
    });
  }
}
