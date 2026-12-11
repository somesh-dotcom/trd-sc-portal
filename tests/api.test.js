const test = require('node:test');
const assert = require('node:assert/strict');
const { createDatabase } = require('../db');
const { createServer } = require('../server');

async function withTestServer(fn) {
  const db = createDatabase(':memory:');
  const server = createServer(db);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn({ baseUrl, db });
  } finally {
    await new Promise(resolve => server.close(resolve));
    db.close();
  }
}

async function reqJson(baseUrl, path, options = {}, cookie = '') {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers
  });
  const setCookie = res.headers.get('set-cookie') || '';
  const data = await res.json();
  return { status: res.status, data, cookie: setCookie ? setCookie.split(';')[0] : '' };
}

async function loginAs(baseUrl, payload) {
  const res = await reqJson(baseUrl, '/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  assert.equal(res.status, 200);
  assert.ok(res.cookie.startsWith('trd_session='));
  return { cookie: res.cookie, user: res.data.user };
}

test('public glance works without auth and seeds 50 department records + 5 users per dept', async () => {
  await withTestServer(async ({ baseUrl }) => {
    const pub = await reqJson(baseUrl, '/api/public/glance');
    assert.equal(pub.status, 200);
    assert.equal(pub.data.glance.length, 16);
    assert.equal(pub.data.departments.length, 10);
    assert.equal(pub.data.department_users.length, 60);

    const dash = await reqJson(baseUrl, '/api/dashboard');
    assert.equal(dash.status, 401);
  });
});

test('admin login unlocks all segregated tables and 250 department rows (5 per user)', async () => {
  await withTestServer(async ({ baseUrl }) => {
    const { cookie, user } = await loginAs(baseUrl, {
      role_type: 'ADMIN',
      email: 'hello@gmail.com',
      password: 'Hello@123'
    });
    assert.equal(user.display_name, 'TRDADMIN');

    const { status, data } = await reqJson(baseUrl, '/api/dashboard', {}, cookie);
    assert.equal(status, 200);
    assert.equal(data.glance.length, 16);
    assert.equal(data.office_sections.length, 10);
    assert.equal(data.dataset_counts.office_section_items, 250);
    assert.equal(data.dataset_counts.depots_master, 26);
    assert.equal(data.dataset_counts.tss_master, 27);
    assert.equal(data.dataset_counts.ohe_side, 29);
    assert.equal(data.dataset_counts.psi_side, 27);
    assert.equal(data.dataset_counts.winter_drive, 20);
    assert.equal(data.dataset_counts.stiffners, 21);
    assert.equal(data.dataset_counts.lr_driver, 22);
    assert.equal(data.dataset_counts.pcee_drive, 21);
    assert.equal(data.dataset_counts.km_locations, 90);
  });
});

test('user display name reflects email and technical user can watch depots & edit only own rows', async () => {
  await withTestServer(async ({ baseUrl }) => {
    const aarav = await loginAs(baseUrl, {
      role_type: 'DEPARTMENT',
      department: 'TECHNICAL',
      email: 'aarav.sharma@example.com',
      password: 'Hello@123'
    });
    assert.equal(aarav.user.display_name, 'Aarav Sharma');
    assert.equal(aarav.user.employee_id, 'TEC-001');

    const diya = await loginAs(baseUrl, {
      role_type: 'DEPARTMENT',
      department: 'TECHNICAL',
      email: 'diya.reddy@example.com',
      password: 'Hello@123'
    });
    assert.equal(diya.user.display_name, 'Diya Reddy');

    // Aarav sees ONLY his own 5 TECHNICAL rows (not the whole department)
    const techList = await reqJson(
      baseUrl,
      '/api/tables/office_section_items?filter=DRAWING',
      {},
      aarav.cookie
    );
    assert.equal(techList.status, 200);
    assert.equal(techList.data.rows.length, 5);
    assert.ok(techList.data.rows.every(r => r.section_name === 'TECHNICAL' && r.email === 'aarav.sharma@example.com'));

    const aaravDash = await reqJson(baseUrl, '/api/dashboard', {}, aarav.cookie);
    assert.equal(aaravDash.status, 200);
    assert.equal(aaravDash.data.department_items.length, 5);
    assert.ok(aaravDash.data.department_items.every(r => r.email === 'aarav.sharma@example.com'));

    // Aarav can watch Glance & Depots data (read-only)
    const oheWatch = await reqJson(baseUrl, '/api/tables/ohe_side', {}, aarav.cookie);
    assert.equal(oheWatch.status, 200);
    assert.equal(oheWatch.data.rows.length, 29);

    const depotEditBlocked = await reqJson(
      baseUrl,
      '/api/tables/stiffners/1',
      { method: 'PUT', body: JSON.stringify({ cumulative: '10' }) },
      aarav.cookie
    );
    assert.equal(depotEditBlocked.status, 403);

    // Aarav CAN edit his own TEC-001 row
    const ownRow = techList.data.rows[0];
    const adminLogin = await loginAs(baseUrl, {
      role_type: 'ADMIN',
      email: 'hello@gmail.com',
      password: 'Hello@123'
    });
    const allTech = await reqJson(baseUrl, '/api/tables/office_section_items?filter=TECHNICAL', {}, adminLogin.cookie);
    assert.equal(allTech.data.rows.length, 25);
    const otherRow = allTech.data.rows.find(r => r.email === 'diya.reddy@example.com');

    const ownUpdate = await reqJson(
      baseUrl,
      `/api/tables/office_section_items/${ownRow.id}`,
      { method: 'PUT', body: JSON.stringify({ status: 'Completed', field_5: '15.0 m inspected' }) },
      aarav.cookie
    );
    assert.equal(ownUpdate.status, 200);
    assert.equal(ownUpdate.data.row.status, 'Completed');
    assert.equal(ownUpdate.data.row.field_5, '15.0 m inspected');

    // Aarav CANNOT edit Diya's row or delete his own row
    const otherBlocked = await reqJson(
      baseUrl,
      `/api/tables/office_section_items/${otherRow.id}`,
      { method: 'PUT', body: JSON.stringify({ status: 'Completed' }) },
      aarav.cookie
    );
    assert.equal(otherBlocked.status, 403);

    const deleteBlocked = await reqJson(
      baseUrl,
      `/api/tables/office_section_items/${ownRow.id}`,
      { method: 'DELETE' },
      aarav.cookie
    );
    assert.equal(deleteBlocked.status, 403);

    // Aarav CAN add a new submission in TECHNICAL, stamped with his email/name
    const ownCreate = await reqJson(
      baseUrl,
      '/api/tables/office_section_items',
      {
        method: 'POST',
        body: JSON.stringify({
          section_name: 'DRAWING', // attempt spoof should be overridden to TECHNICAL
          work_title: 'New site alignment check',
          status: 'In Progress'
        })
      },
      aarav.cookie
    );
    assert.equal(ownCreate.status, 201);
    assert.equal(ownCreate.data.row.section_name, 'TECHNICAL');
    assert.equal(ownCreate.data.row.email, 'aarav.sharma@example.com');
    assert.equal(ownCreate.data.row.employee_name, 'Aarav Sharma');
  });
});

test('admin glance edit, stiffners, budget balance, and winter_drive auto-calculations work', async () => {
  await withTestServer(async ({ baseUrl }) => {
    const { cookie } = await loginAs(baseUrl, {
      role_type: 'ADMIN',
      email: 'hello@gmail.com',
      password: 'Hello@123'
    });

    const { data: tableData } = await reqJson(baseUrl, '/api/tables/glance_metrics?filter=RKM', {}, cookie);
    const rkm = tableData.rows[0];
    await reqJson(
      baseUrl,
      `/api/tables/glance_metrics/${rkm.id}`,
      { method: 'PUT', body: JSON.stringify({ value: '1905.50' }) },
      cookie
    );
    const { data: dash } = await reqJson(baseUrl, '/api/dashboard', {}, cookie);
    assert.equal(dash.glance.find(g => g.id === rkm.id).value, '1905.50');

    const { data: stiffData } = await reqJson(baseUrl, '/api/tables/stiffners', {}, cookie);
    const { data: stiffUpdated } = await reqJson(
      baseUrl,
      `/api/tables/stiffners/${stiffData.rows[0].id}`,
      { method: 'PUT', body: JSON.stringify({ total_target: '120', cumulative: '45', _autoBalance: true }) },
      cookie
    );
    assert.equal(stiffUpdated.row.balance, '75');

    const { data: winterData } = await reqJson(baseUrl, '/api/tables/winter_drive', {}, cookie);
    const { data: winterUpdated } = await reqJson(
      baseUrl,
      `/api/tables/winter_drive/${winterData.rows[0].id}`,
      { method: 'PUT', body: JSON.stringify({ values: { KI: '10', BKL: '15', KZJ: '5' }, _autoCum: true }) },
      cookie
    );
    assert.equal(winterUpdated.row.cum_value, '30');
  });
});

test('admin reports preview and xlsx export filter Day, Week, Month, Year accurately', async () => {
  await withTestServer(async ({ baseUrl }) => {
    const { cookie } = await loginAs(baseUrl, {
      role_type: 'ADMIN',
      email: 'hello@gmail.com',
      password: 'Hello@123'
    });

    const dayRes = await reqJson(
      baseUrl,
      '/api/reports/preview?scope=departments&period=day&date=2026-12-11',
      {},
      cookie
    );
    assert.equal(dayRes.status, 200);
    assert.equal(dayRes.data.sheets.length, 11); // Summary + 10 departments
    assert.equal(dayRes.data.summary.total_records, 50); // 1 per user * 5 users * 10 depts

    const weekRes = await reqJson(
      baseUrl,
      '/api/reports/preview?scope=departments&period=week&date=2026-12-11',
      {},
      cookie
    );
    assert.equal(weekRes.data.summary.total_records, 100); // 11-Dec + 09-Dec

    const monthRes = await reqJson(
      baseUrl,
      '/api/reports/preview?scope=departments&period=month&date=2026-12-11',
      {},
      cookie
    );
    assert.equal(monthRes.data.summary.total_records, 200); // 11-Dec + 09-Dec + 03-Dec + base 01..05-Dec

    const yearRes = await reqJson(
      baseUrl,
      '/api/reports/preview?scope=departments&period=year&date=2026-12-11',
      {},
      cookie
    );
    assert.equal(yearRes.data.summary.total_records, 250); // All 5 entries per user

    const allScopeRes = await reqJson(
      baseUrl,
      '/api/reports/preview?scope=all&period=year&date=2026-12-11',
      {},
      cookie
    );
    assert.equal(allScopeRes.status, 200);
    assert.equal(allScopeRes.data.sheets.length, 22); // Summary + Glance + 10 depts + 10 field/depot sheets

    const exportRes = await fetch(
      `${baseUrl}/api/reports/export?scope=all&period=month&date=2026-12-11`,
      { headers: { Cookie: cookie } }
    );
    assert.equal(exportRes.status, 200);
    assert.equal(
      exportRes.headers.get('content-type'),
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    const buf = Buffer.from(await exportRes.arrayBuffer());
    assert.equal(buf[0], 0x50); // 'P'
    assert.equal(buf[1], 0x4b); // 'K'
    assert.ok(buf.includes('xl/workbook.xml'));
  });
});

test('department user report preview and xlsx export include only own records', async () => {
  await withTestServer(async ({ baseUrl }) => {
    const aarav = await loginAs(baseUrl, {
      role_type: 'DEPARTMENT',
      department: 'TECHNICAL',
      email: 'aarav.sharma@example.com',
      password: 'Hello@123'
    });

    // Even if scope=all or department=DRAWING is passed, user only receives own TECHNICAL rows
    const dayRes = await reqJson(
      baseUrl,
      '/api/reports/preview?scope=all&department=DRAWING&period=day&date=2026-12-11',
      {},
      aarav.cookie
    );
    assert.equal(dayRes.status, 200);
    assert.equal(dayRes.data.sheets.length, 2); // Summary + TECHNICAL
    assert.equal(dayRes.data.sheets[1].name, 'TECHNICAL');
    assert.equal(dayRes.data.sheets[1].rows.length, 1);

    const yearRes = await reqJson(
      baseUrl,
      '/api/reports/preview?period=year&date=2026-12-11',
      {},
      aarav.cookie
    );
    assert.equal(yearRes.data.sheets[1].rows.length, 5);
    assert.ok(yearRes.data.sheets[1].rows.every(r => r[3] === 'aarav.sharma@example.com'));

    const exportRes = await fetch(
      `${baseUrl}/api/reports/export?period=week&date=2026-12-11`,
      { headers: { Cookie: aarav.cookie } }
    );
    assert.equal(exportRes.status, 200);
    const buf = Buffer.from(await exportRes.arrayBuffer());
    assert.equal(buf[0], 0x50);
    assert.equal(buf[1], 0x4b);
  });
});

test('dashboard updates dynamically on period/month/year/department/status selection and selected sheets export works', async () => {
  await withTestServer(async ({ baseUrl }) => {
    const admin = await loginAs(baseUrl, {
      role_type: 'ADMIN',
      email: 'hello@gmail.com',
      password: 'Hello@123'
    });

    // Admin Dashboard filtered by Month=2026-08 and Department=TECHNICAL
    const augTechDash = await reqJson(
      baseUrl,
      '/api/dashboard?period=month&month=2026-08&department=TECHNICAL',
      {},
      admin.cookie
    );
    assert.equal(augTechDash.status, 200);
    const techStat = augTechDash.data.office_sections.find(s => s.name === 'TECHNICAL');
    const drawStat = augTechDash.data.office_sections.find(s => s.name === 'DRAWING');
    assert.equal(techStat.total, 5); // 5 entries on 15-Aug-2026 in TECHNICAL
    assert.equal(drawStat.total, 0);

    // Selected worksheets report preview
    const selRes = await reqJson(
      baseUrl,
      '/api/reports/preview?scope=selected&sheets=glance,dept_TECHNICAL,stiffners&period=day&date=2026-12-11&subdiv=ADEE/TRD/KZJ',
      {},
      admin.cookie
    );
    assert.equal(selRes.status, 200);
    assert.equal(selRes.data.sheets.length, 4); // Summary + glance + dept_TECHNICAL + stiffners
    assert.equal(selRes.data.sheets[2].rows.length, 5);

    // Department user dashboard updates dynamically by period and status
    const aarav = await loginAs(baseUrl, {
      role_type: 'DEPARTMENT',
      department: 'TECHNICAL',
      email: 'aarav.sharma@example.com',
      password: 'Hello@123'
    });
    const aaravCompleted = await reqJson(
      baseUrl,
      '/api/dashboard?period=year&year=2026&status=Completed',
      {},
      aarav.cookie
    );
    assert.equal(aaravCompleted.status, 200);
    assert.equal(aaravCompleted.data.department_items.length, 1);
    assert.equal(aaravCompleted.data.office_sections[0].completed, 1);
  });
});

test('reports support category, task, pole/location, priority filters, analysis breakdown, and pdf/xlsx/csv downloads', async () => {
  await withTestServer(async ({ baseUrl }) => {
    const admin = await loginAs(baseUrl, {
      role_type: 'ADMIN',
      email: 'hello@gmail.com',
      password: 'Hello@123'
    });

    // Category + Task filter with analysis verification
    const taskRes = await reqJson(
      baseUrl,
      '/api/reports/preview?category=OFFICE_SECTIONS&task=Site%20Inspection&priority=High&period=all',
      {},
      admin.cookie
    );
    assert.equal(taskRes.status, 200);
    assert.ok(taskRes.data.analysis);
    assert.ok(Array.isArray(taskRes.data.analysis.how_generated));
    assert.ok(taskRes.data.analysis.category_breakdown.some(c => c.category === 'Office Sections'));
    assert.ok(taskRes.data.summary.total_records >= 1);

    // Pole / KM location filter
    const poleRes = await reqJson(
      baseUrl,
      '/api/reports/preview?category=FIELD_DEPOTS&pole=513/5-9&period=all',
      {},
      admin.cookie
    );
    assert.equal(poleRes.status, 200);
    const kmSheet = poleRes.data.sheets.find(s => s.key === 'km_locations');
    assert.ok(kmSheet);
    assert.equal(kmSheet.rows.length, 1);
    assert.equal(kmSheet.rows[0][2], '513/5-9');

    // PDF Download
    const pdfRes = await fetch(
      `${baseUrl}/api/reports/export?category=OFFICE_SECTIONS&period=day&date=2026-12-11&format=pdf`,
      { headers: { Cookie: admin.cookie } }
    );
    assert.equal(pdfRes.status, 200);
    assert.equal(pdfRes.headers.get('content-type'), 'application/pdf');
    assert.ok((pdfRes.headers.get('content-disposition') || '').endsWith('.pdf"'));
    const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
    assert.ok(pdfBuf.subarray(0, 8).toString('latin1').startsWith('%PDF-1.4'));
    assert.ok(pdfBuf.toString('latin1').includes('%%EOF'));

    // CSV Download
    const csvRes = await fetch(
      `${baseUrl}/api/reports/export?category=OFFICE_SECTIONS&period=day&date=2026-12-11&format=csv`,
      { headers: { Cookie: admin.cookie } }
    );
    assert.equal(csvRes.status, 200);
    assert.equal(csvRes.headers.get('content-type'), 'text/csv; charset=utf-8');
    assert.ok((csvRes.headers.get('content-disposition') || '').endsWith('.csv"'));
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('TRACTION DISTRIBUTION'));
    assert.ok(csvText.includes('CATEGORY-WISE ANALYSIS'));

    // Excel Download
    const xlsxRes = await fetch(
      `${baseUrl}/api/reports/export?category=OFFICE_SECTIONS&period=day&date=2026-12-11&format=xlsx`,
      { headers: { Cookie: admin.cookie } }
    );
    assert.equal(xlsxRes.status, 200);
    assert.equal(
      xlsxRes.headers.get('content-type'),
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    const xlsxBuf = Buffer.from(await xlsxRes.arrayBuffer());
    assert.equal(xlsxBuf[0], 0x50);
    assert.equal(xlsxBuf[1], 0x4b);

    // Report Basis: Issues Basis preview & PDF export
    const issuesPreview = await reqJson(
      baseUrl,
      '/api/reports/preview?basis=issues&period=all',
      {},
      admin.cookie
    );
    assert.equal(issuesPreview.status, 200);
    assert.equal(issuesPreview.data.basis, 'issues');
    assert.equal(issuesPreview.data.default_sheet_key, 'issues_register');
    assert.ok(issuesPreview.data.sheets.some(s => s.key === 'issues_register'));
    assert.ok(issuesPreview.data.sheets.some(s => s.key === 'issues_high_priority'));
    assert.ok(issuesPreview.data.sheets.some(s => s.key === 'issues_field_balance'));

    const issuesPdf = await fetch(
      `${baseUrl}/api/reports/export?basis=issues&period=all&format=pdf`,
      { headers: { Cookie: admin.cookie } }
    );
    assert.equal(issuesPdf.status, 200);
    assert.ok((issuesPdf.headers.get('content-disposition') || '').includes('_ISSUES_'));
    const issuesPdfBuf = Buffer.from(await issuesPdf.arrayBuffer());
    assert.ok(issuesPdfBuf.subarray(0, 8).toString('latin1').startsWith('%PDF-1.4'));

    // Report Basis: Task & Pole & Sub-Division modes
    const taskBasis = await reqJson(baseUrl, '/api/reports/preview?basis=task&period=all', {}, admin.cookie);
    assert.equal(taskBasis.status, 200);
    assert.equal(taskBasis.data.default_sheet_key, 'task_summary');
    assert.ok(taskBasis.data.sheets.some(s => s.key === 'task_summary'));

    const poleBasis = await reqJson(baseUrl, '/api/reports/preview?basis=pole&period=all', {}, admin.cookie);
    assert.equal(poleBasis.status, 200);
    assert.equal(poleBasis.data.default_sheet_key, 'pole_location_summary');
    assert.ok(poleBasis.data.sheets.some(s => s.key === 'pole_location_summary'));

    const subdivBasis = await reqJson(baseUrl, '/api/reports/preview?basis=subdiv&period=all', {}, admin.cookie);
    assert.equal(subdivBasis.status, 200);
    assert.equal(subdivBasis.data.default_sheet_key, 'subdiv_summary');
    assert.ok(subdivBasis.data.sheets.some(s => s.key === 'subdiv_summary'));

    // Developer error diagnostics on API errors (stable code, requestId, details)
    const badTable = await reqJson(baseUrl, '/api/tables/non_existent_table', {}, admin.cookie);
    assert.equal(badTable.status, 404);
    assert.equal(badTable.data.code, 'UNKNOWN_TABLE');
    assert.ok(badTable.data.requestId);
    assert.equal(badTable.data.details.table, 'non_existent_table');

    const badRoute = await reqJson(baseUrl, '/api/does_not_exist', {}, admin.cookie);
    assert.equal(badRoute.status, 404);
    assert.equal(badRoute.data.code, 'NOT_FOUND');
    assert.ok(badRoute.data.requestId);
  });
});
