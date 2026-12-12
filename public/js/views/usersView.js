'use strict';

let editingUserId = null;

async function renderUsersView() {
  const root = document.getElementById('appRoot');
  let users = [];
  try {
    const data = await api('/api/users');
    users = data.users || [];
  } catch (err) {
    root.innerHTML = `<div class="panel"><div class="panel-head"><h3>Error</h3></div><p style="padding:16px;">${esc(err.message)}</p></div>`;
    return;
  }

  window._portalUsersList = users;

  root.innerHTML = `
    <div class="panel" style="flex:0 0 auto;">
      <div class="panel-head">
        <h3 id="userFormHeading">Add User / Create New Admin</h3>
      </div>
      <form id="addUserForm" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;padding:14px;">
        <select class="select" name="role_type" id="userRoleSelect" required onchange="document.getElementById('userDeptSelect').disabled = (this.value === 'ADMIN');">
          <option value="DEPARTMENT">Department User</option>
          <option value="ADMIN">Admin (Full Access)</option>
        </select>
        <select class="select" name="department" id="userDeptSelect">
          ${OFFICE_SECTIONS.map(d => `<option value="${esc(d)}">${esc(d)}</option>`).join('')}
        </select>
        <input class="input" type="text" name="employee_id" id="userEmpIdInput" placeholder="Employee ID (e.g. TECH-006)" />
        <input class="input" type="text" name="designation" id="userDesigInput" placeholder="Designation" />
        <input class="input" type="text" name="display_name" id="userNameInput" placeholder="Full Name *" required />
        <input class="input" type="email" name="email" id="userEmailInput" placeholder="Email Address *" required />
        <input class="input" type="password" name="password" id="userPassInput" placeholder="Password (default Hello@123)" />
        <div style="display:flex;gap:6px;">
          <button class="btn btn-primary" type="submit" id="userSubmitBtn" style="flex:1;">+ Add User</button>
          <button class="btn btn-sm hidden" type="button" id="userCancelEditBtn" onclick="cancelEditUser()">Cancel</button>
        </div>
      </form>
    </div>

    <div class="panel" style="flex:1;min-height:0;">
      <div class="panel-head">
        <h3>Manage Admins &amp; Department Users (${users.length})</h3>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Role</th>
              <th>Department</th>
              <th>Emp ID</th>
              <th>Name</th>
              <th>Designation</th>
              <th>Email</th>
              <th style="text-align:center">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${users.map(u => `
              <tr>
                <td><span class="status-pill" style="background:${u.role_type === 'ADMIN' ? '#fef3c7;color:#92400e;' : '#e0f2fe;color:#075985;'}">${esc(u.role_type)}</span></td>
                <td><strong>${esc(u.department || 'ALL (Admin)')}</strong></td>
                <td>${esc(u.employee_id || '—')}</td>
                <td><strong>${esc(u.display_name)}</strong></td>
                <td>${esc(u.designation || '—')}</td>
                <td>${esc(u.email)}</td>
                <td style="text-align:center;white-space:nowrap;">
                  <button type="button" class="btn btn-sm" onclick="startEditUser(${u.id})">Edit</button>
                  <button type="button" class="btn btn-sm" style="color:#c51c24;border-color:#fca5a5;" onclick="deletePortalUser(${u.id}, '${esc(u.display_name)}')">Delete</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const form = document.getElementById('addUserForm');
  if (form) {
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const payload = {
        role_type: form.role_type.value,
        department: form.role_type.value === 'ADMIN' ? '' : form.department.value,
        employee_id: form.employee_id.value,
        designation: form.designation.value,
        display_name: form.display_name.value,
        email: form.email.value,
        password: form.password.value
      };
      try {
        if (editingUserId) {
          await api(`/api/users/${editingUserId}`, { method: 'PUT', body: JSON.stringify(payload) });
          showToast('User updated successfully');
          editingUserId = null;
        } else {
          if (!payload.password) payload.password = 'Hello@123';
          await api('/api/users', { method: 'POST', body: JSON.stringify(payload) });
          showToast('User added successfully');
        }
        await renderUsersView();
      } catch (err) {
        alert(err.message);
      }
    });
  }
}

function startEditUser(id) {
  const u = (window._portalUsersList || []).find(x => x.id === id);
  if (!u) return;
  editingUserId = id;
  document.getElementById('userFormHeading').textContent = `Edit User: ${u.display_name}`;
  document.getElementById('userRoleSelect').value = u.role_type || 'DEPARTMENT';
  const deptSel = document.getElementById('userDeptSelect');
  deptSel.disabled = (u.role_type === 'ADMIN');
  if (u.department) deptSel.value = u.department;
  document.getElementById('userEmpIdInput').value = u.employee_id || '';
  document.getElementById('userDesigInput').value = u.designation || '';
  document.getElementById('userNameInput').value = u.display_name || '';
  document.getElementById('userEmailInput').value = u.email || '';
  document.getElementById('userPassInput').value = '';
  document.getElementById('userPassInput').placeholder = 'New password (leave blank to keep)';
  document.getElementById('userSubmitBtn').textContent = 'Save Changes';
  document.getElementById('userCancelEditBtn').classList.remove('hidden');
}

function cancelEditUser() {
  editingUserId = null;
  renderUsersView();
}

async function deletePortalUser(id, name) {
  if (!confirm(`Delete user "${name}"?`)) return;
  try {
    await api(`/api/users/${id}`, { method: 'DELETE' });
    showToast('User deleted');
    await renderUsersView();
  } catch (err) {
    alert(err.message);
  }
}
