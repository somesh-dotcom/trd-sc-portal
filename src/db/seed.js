'use strict';

const { WINTER_DEPOTS, OFFICE_SECTIONS } = require('../config/constants');

function countRows(db, table) {
  return db.prepare(`SELECT COUNT(*) AS cnt FROM ${table}`).get().cnt;
}

/**
 * Populate segregated division tables and department accounts when empty.
 */
function seedIfEmpty(db, hashPassword) {
  if (countRows(db, 'glance_metrics') === 0) {
    const stmt = db.prepare(
      'INSERT INTO glance_metrics (tile_group, label, value, unit, sort_order) VALUES (?, ?, ?, ?, ?)'
    );
    const metrics = [
      ['RKM', 'Electrified RKM', '1837.00', 'RKM', 1],
      ['TKM', 'Total TKM Electrified', '4650.30', 'TKM', 2],
      ['TKM', 'Electrified TKM (Main Line)', '3892.85', 'TKM', 3],
      ['TKM', 'Electrified TKM (Yard)', '373.313', 'TKM', 4],
      ['SIDINGS', 'Private Siding in TKM', '384.14', 'TKM', 5],
      ['DEPOTS', 'No. of TRD Depots', '26', 'Nos', 6],
      ['TSS', 'No. of Traction Sub-Stations', '27', 'Nos', 7],
      ['SSP', 'No. of SSPs', '92', 'Nos', 8],
      ['SP', 'No. of SPs', '36', 'Nos', 9],
      ['RCC', 'Remote Control Centre at SC', '1', 'Nos', 10],
      ['TPC', 'Traction Power Control at SC', '1', 'Nos', 11],
      ['VEH', 'Vehicles Depot at KZJ', '1', 'Nos', 12],
      ['VEH', 'Tower Cars 4W', '12', 'Nos', 13],
      ['VEH', 'Tower Cars 8W', '25', 'Nos', 14],
      ['STAFF', 'Sanctioned Staff Strength (Including Ministerial & Drawing)', '796', 'Staff', 15],
      ['STAFF', 'Actual Staff Strength (Including Ministerial & Drawing)', '653', 'Staff', 16]
    ];
    for (const row of metrics) stmt.run(...row);
  }

  if (countRows(db, 'depots_master') === 0) {
    const stmt = db.prepare('INSERT INTO depots_master (sl_no, code, name) VALUES (?, ?, ?)');
    const depots = [
      [1, 'BKL', 'BONAKALU'], [2, 'DKJ', 'DORNAKAL'], [3, 'BDCR', 'BHADRACHALAM ROAD'],
      [4, 'MTMP', 'MATTAMPALLY'], [5, 'NKD', 'NEKONDA'], [6, 'KZJ', 'KAZIPET'],
      [7, 'JMKT', 'JAMIKUNTA'], [8, 'RDM', 'RAMGUNDAM'], [9, 'KRMR', 'KARIMNAGAR'],
      [10, 'MTPI', 'METPALLY'], [11, 'BPA', 'BELLAMPALLI'], [12, 'SKZR', 'SIRPURKHAGAZNAGAR'],
      [13, 'MAGH', 'MANIKGARH'], [14, 'MRGA', 'MIRYALAGUDA'], [15, 'CTYL', 'CHITYALA'],
      [16, 'ALER', 'ALER'], [17, 'MLY', 'MOULA-ALI'], [18, 'SNF', 'SANATNAGAR'],
      [19, 'SEM', 'SERAM'], [20, 'TDU', 'TANDUR'], [21, 'VKB', 'VIKARABAD'],
      [22, 'BIDR', 'BIDAR'], [23, 'UDGR', 'UDGIR'], [24, 'PRLI', 'PARLI'],
      [25, 'YG', 'YADGIR'], [26, 'RC', 'RAICHUR']
    ];
    for (const row of depots) stmt.run(...row);
  }

  if (countRows(db, 'tss_master') === 0) {
    const stmt = db.prepare('INSERT INTO tss_master (sl_no, code, name) VALUES (?, ?, ?)');
    const tssList = [
      [1, 'BKL', 'BONAKALU'], [2, 'BDCR', 'BHADRACHALAM ROAD'], [3, 'CDRG', 'CHANDRUGONDA'],
      [4, 'MTMP', 'MATTAMPALLY'], [5, 'DKJ', 'DORNAKAL'], [6, 'NKD', 'NEKONDA'],
      [7, 'KZJ', 'KAZIPET'], [8, 'JMKT', 'JAMIKUNTA'], [9, 'RDM', 'RAMGUNDAM'],
      [10, 'KPHI', 'KOTHAPALLI'], [11, 'BPA', 'BELLAMPALLI'], [12, 'SKZR', 'SIRPURKHAGAZNAGAR'],
      [13, 'WIRR', 'WIRUR'], [14, 'MRGA', 'MIRYALAGUDA'], [15, 'RMNP', 'RAMANNAPET'],
      [16, 'GNP', 'GHANPUR'], [17, 'ALER', 'ALER'], [18, 'GT', 'GHATKESAR'],
      [19, 'SNF', 'SANATNAGAR'], [20, 'VKB', 'VIKARABAD'], [21, 'TDU', 'TANDUR'],
      [22, 'MQR', 'MALKHAID ROAD'], [23, 'MRTD', 'MORTAD'], [24, 'KHNP', 'KHANAPUR'],
      [25, 'CKX', 'CHAKUR'], [26, 'KSN', 'YADGIR'], [27, 'YG', 'KRISHNA']
    ];
    for (const row of tssList) stmt.run(...row);
  }

  if (countRows(db, 'ohe_side') === 0) {
    const stmt = db.prepare('INSERT INTO ohe_side (sl_no, sub_division, depot_name) VALUES (?, ?, ?)');
    const rows = [
      [1, 'ADEE/TRD/KZJ', 'SSE/TRD/BKL'], [2, 'ADEE/TRD/KZJ', 'SSE/TRD/DKJ'],
      [3, 'ADEE/TRD/KZJ', 'SSE/TRD/BDCR'], [4, 'ADEE/TRD/KZJ', 'JE/TRD/MTMP'],
      [5, 'ADEE/TRD/KZJ', 'JE/TRD/NKD'], [6, 'ADEE/TRD/KZJ', 'SSE/TRD/KZJ'],
      [7, 'ADEE/TRD/KZJ', 'SSE/TRD/JMKT'],
      [8, 'ADEE/TRD/BPA', 'SSE/TRD/RDM'], [9, 'ADEE/TRD/BPA', 'SSE/TRD/KRMR'],
      [10, 'ADEE/TRD/BPA', 'JE/TRD/MTPI'], [11, 'ADEE/TRD/BPA', 'SSE/TRD/BPA'],
      [12, 'ADEE/TRD/BPA', 'SSE/TRD/SKZR'], [13, 'ADEE/TRD/BPA', 'SSE/TRD/MAGH'],
      [14, 'DEE/TRD/SC', 'SSE/TRD/MRGA'], [15, 'DEE/TRD/SC', 'SSE/TRD/CTYL'],
      [16, 'DEE/TRD/SC', 'SSE/TRD/ALER'], [17, 'DEE/TRD/SC', 'SSE/TRD/MLY'],
      [18, 'DEE/TRD/SC', 'SSE/TRD/SNF'], [19, 'DEE/TRD/SC', 'SSE/RCC/SC'],
      [20, 'DEE/TRD/SC', 'SSE/TPC/SC'], [21, 'DEE/TRD/SC', 'JE/VEH/KZJ'],
      [22, 'ADEE/TRD/TDU', 'SSE/TRD/SEM'], [23, 'ADEE/TRD/TDU', 'SSE/TRD/TDU'],
      [24, 'ADEE/TRD/TDU', 'SSE/TRD/VKB'], [25, 'ADEE/TRD/TDU', 'SSE/TRD/BIDR'],
      [26, 'ADEE/TRD/TDU', 'SSE/TRD/UDGR'], [27, 'ADEE/TRD/TDU', 'SSE/TRD/PRLI'],
      [28, 'ADEE/TRD/TDU', 'SSE/TRD/YG'], [29, 'ADEE/TRD/TDU', 'SSE/TRD/RC']
    ];
    for (const row of rows) stmt.run(...row);
  }

  if (countRows(db, 'psi_side') === 0) {
    const stmt = db.prepare('INSERT INTO psi_side (sl_no, sub_division, tss_name) VALUES (?, ?, ?)');
    const rows = [
      [1, 'ADEE/TRD/KZJ', 'BKL'], [2, 'ADEE/TRD/KZJ', 'MTMP'],
      [3, 'ADEE/TRD/KZJ', 'DKJ'], [4, 'ADEE/TRD/KZJ', 'NKD'],
      [5, 'ADEE/TRD/KZJ', 'BDCR'], [6, 'ADEE/TRD/KZJ', 'CDRG'],
      [7, 'ADEE/TRD/KZJ', 'JMKT'],
      [8, 'ADEE/TRD/BPA', 'KPHI'], [9, 'ADEE/TRD/BPA', 'MRTD'],
      [10, 'ADEE/TRD/BPA', 'RDM'], [11, 'ADEE/TRD/BPA', 'BPA'],
      [12, 'ADEE/TRD/BPA', 'SKZR'], [13, 'ADEE/TRD/BPA', 'WIRR'],
      [14, 'DEE/TRD/SC', 'MRGA'], [15, 'DEE/TRD/SC', 'RMNP'],
      [16, 'DEE/TRD/SC', 'KZJ-GNP'], [17, 'DEE/TRD/SC', 'ALER'],
      [18, 'DEE/TRD/SC', 'GT'], [19, 'DEE/TRD/SC', 'SNF'],
      [20, 'DEE/TRD/SC', 'RCC'],
      [21, 'ADEE/TRD/TDU', 'VKB'], [22, 'ADEE/TRD/TDU', 'TDU'],
      [23, 'ADEE/TRD/TDU', 'MQR'], [24, 'ADEE/TRD/TDU', 'KHNP'],
      [25, 'ADEE/TRD/TDU', 'CKX'], [26, 'ADEE/TRD/TDU', 'KSN'],
      [27, 'ADEE/TRD/TDU', 'YG']
    ];
    for (const row of rows) stmt.run(...row);
  }

  if (countRows(db, 'org_tree') === 0) {
    const stmt = db.prepare(
      'INSERT INTO org_tree (level, sub_division, designation, officer_name, phone, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const rows = [
      ['HEAD', 'DIVISION', 'Sr.DEE/TRD/SC', 'M.PRASADARAO', '9701371301', 1],
      ['SUB_DIV', 'DEE/TRD/SC', 'DEE/TRD/SC', 'DEEPENDRA MARWAR', '9701371316', 2],
      ['SUB_DIV', 'ADEE/TRD/KZJ', 'ADEE/TRD/KZJ', 'K.RAMAKRISHNA', '9701371308', 3],
      ['SUB_DIV', 'ADEE/TRD/BPA', 'ADEE/TRD/BPA', 'K.N.SURYANARAYANA', '9701371318', 4],
      ['SUB_DIV', 'ADEE/TRD/TDU', 'ADEE/TRD/TDU', 'G.SREENIVASULU', '9701371344', 5],
      ['DEPOT', 'DEE/TRD/SC', 'JE/VEH/KZJ', '', '9701371362', 6],
      ['DEPOT', 'DEE/TRD/SC', 'SSE/TRD/ALER', '', '9701371360', 7],
      ['DEPOT', 'DEE/TRD/SC', 'SSE/TRD/MLY', '', '9701371354', 8],
      ['DEPOT', 'DEE/TRD/SC', 'SSE/RCC/SC', '', '9676904845', 9],
      ['DEPOT', 'DEE/TRD/SC', 'SSE/TPC/SC', '', '9701371345', 10],
      ['DEPOT', 'DEE/TRD/SC', 'SSE/TRD/SNF', '', '9701371352', 11],
      ['DEPOT', 'DEE/TRD/SC', 'SSE/TRD/CTYL', '', '9701392030', 12],
      ['DEPOT', 'DEE/TRD/SC', 'SSE/TRD/MRGA', '', '9701344867', 13],
      ['DEPOT', 'ADEE/TRD/KZJ', 'SSE/TRD/BKL', '', '9701371385', 14],
      ['DEPOT', 'ADEE/TRD/KZJ', 'SSE/TRD/MTMP', '', '9701371787', 15],
      ['DEPOT', 'ADEE/TRD/KZJ', 'SSE/TRD/BDCR', '', '9701371386', 16],
      ['DEPOT', 'ADEE/TRD/KZJ', 'SSE/TRD/DKJ', '', '9701371382', 17],
      ['DEPOT', 'ADEE/TRD/KZJ', 'SSE/TRD/NKD', '', '9701371380', 18],
      ['DEPOT', 'ADEE/TRD/KZJ', 'SSE/TRD/KZJ', '', '9701371781', 19],
      ['DEPOT', 'ADEE/TRD/BPA', 'SSE/TRD/JMKT', '', '9701371367', 20],
      ['DEPOT', 'ADEE/TRD/BPA', 'SSE/TRD/RDM', '', '9701371783', 21],
      ['DEPOT', 'ADEE/TRD/BPA', 'SSE/TRD/KRMR', '', '9701371370', 22],
      ['DEPOT', 'ADEE/TRD/BPA', 'JE/TRD/MTPI', '', '9701371365', 23],
      ['DEPOT', 'ADEE/TRD/BPA', 'SSE/TRD/BPA', '', '9676904849', 24],
      ['DEPOT', 'ADEE/TRD/BPA', 'SSE/TRD/SKZR', '', '9701371374', 25],
      ['DEPOT', 'ADEE/TRD/BPA', 'SSE/TRD/MAGH', '', '9701344851', 26],
      ['DEPOT', 'ADEE/TRD/TDU', 'SSE/TRD/VKB', '', '9701371353', 27],
      ['DEPOT', 'ADEE/TRD/TDU', 'SSE/TRD/TDU', '', '9676904869', 28],
      ['DEPOT', 'ADEE/TRD/TDU', 'SSE/TRD/SEM', '', '9701371369', 29],
      ['DEPOT', 'ADEE/TRD/TDU', 'SSE/TRD/BIDR', '', '9701371373', 30],
      ['DEPOT', 'ADEE/TRD/TDU', 'SSE/TRD/UDGR', '', '9701371359', 31],
      ['DEPOT', 'ADEE/TRD/TDU', 'JE/TRD/PRLI', '', '7993457307', 32],
      ['DEPOT', 'ADEE/TRD/TDU', 'SSE/TRD/YG', '', '7993457595', 33],
      ['DEPOT', 'ADEE/TRD/TDU', 'SSE/TRD/RC', '', '9959931981', 34]
    ];
    for (const row of rows) stmt.run(...row);
  }

  if (countRows(db, 'org_jurisdictions') === 0) {
    const stmt = db.prepare(
      'INSERT INTO org_jurisdictions (record_type, sub_division, officer_name, item_value, sort_order) VALUES (?, ?, ?, ?, ?)'
    );
    const rows = [
      ['OFFICER', 'DIVISION', 'M.PRASADARAO', 'Sr.DEE/TRD/SC', 1],
      ['OFFICER', 'DEE/TRD/SC', 'DEEPENDRA MARWAR', 'DEE/TRD/SC', 2],
      ['OFFICER', 'ADEE/TRD/KZJ', 'G.SREENIVASULU', 'ADEE/TRD/KZJ', 3],
      ['OFFICER', 'ADEE/TRD/BPA', 'K.N.SURYANARAYANA', 'ADEE/TRD/BPA', 4],
      ['OFFICER', 'ADEE/TRD/TDU', 'L.RAMULU', 'ADEE/TRD/TDU', 5],
      ['DEPOT', 'DEE/TRD/SC', '', 'SSE/TRD/ALER', 6],
      ['DEPOT', 'DEE/TRD/SC', '', 'SSE/TRD/MLY', 7],
      ['DEPOT', 'DEE/TRD/SC', '', 'SSE/TRD/SNF', 8],
      ['DEPOT', 'DEE/TRD/SC', '', 'SSE/TRD/CTYL', 9],
      ['DEPOT', 'DEE/TRD/SC', '', 'SSE/TRD/MRGA', 10],
      ['DEPOT', 'DEE/TRD/SC', '', 'SSE/TPC/SC', 11],
      ['DEPOT', 'DEE/TRD/SC', '', 'SSE/RCC/SC', 12],
      ['DEPOT', 'DEE/TRD/SC', '', 'JE/VEH/KZJ', 13],
      ['DEPOT', 'ADEE/TRD/KZJ', '', 'SSE/TRD/BKL', 14],
      ['DEPOT', 'ADEE/TRD/KZJ', '', 'JE/TRD/MTMP', 15],
      ['DEPOT', 'ADEE/TRD/KZJ', '', 'SSE/TRD/BDCR', 16],
      ['DEPOT', 'ADEE/TRD/KZJ', '', 'SSE/TRD/DKJ', 17],
      ['DEPOT', 'ADEE/TRD/KZJ', '', 'JE/TRD/NKD', 18],
      ['DEPOT', 'ADEE/TRD/KZJ', '', 'SSE/TRD/KZJ', 19],
      ['DEPOT', 'ADEE/TRD/KZJ', '', 'SSE/TRD/JMKT', 20],
      ['DEPOT', 'ADEE/TRD/BPA', '', 'SSE/TRD/RDM', 21],
      ['DEPOT', 'ADEE/TRD/BPA', '', 'SSE/TRD/KRMR', 22],
      ['DEPOT', 'ADEE/TRD/BPA', '', 'JE/TRD/MTPI', 23],
      ['DEPOT', 'ADEE/TRD/BPA', '', 'SSE/TRD/BPA', 24],
      ['DEPOT', 'ADEE/TRD/BPA', '', 'JE/TRD/SKZR', 25],
      ['DEPOT', 'ADEE/TRD/BPA', '', 'SSE/TRD/MAGH', 26],
      ['DEPOT', 'ADEE/TRD/TDU', '', 'SSE/TRD/VKB', 27],
      ['DEPOT', 'ADEE/TRD/TDU', '', 'SSE/TRD/TDU', 28],
      ['DEPOT', 'ADEE/TRD/TDU', '', 'SSE/TRD/SEM', 29],
      ['DEPOT', 'ADEE/TRD/TDU', '', 'SSE/TRD/BIDR', 30],
      ['DEPOT', 'ADEE/TRD/TDU', '', 'SSE/TRD/UDGR', 31],
      ['DEPOT', 'ADEE/TRD/TDU', '', 'JE/TRD/PRLI', 32],
      ['DEPOT', 'ADEE/TRD/TDU', '', 'SSE/TRD/YG', 33],
      ['DEPOT', 'ADEE/TRD/TDU', '', 'SSE/TRD/RC', 34],
      ['JURISDICTION', 'DEE/TRD/SC', '', 'SKP-ALER', 35],
      ['JURISDICTION', 'DEE/TRD/SC', '', 'PGDP-VNUP', 36],
      ['JURISDICTION', 'DEE/TRD/SC', '', 'TPC, RCC & VEH', 37],
      ['JURISDICTION', 'DEE/TRD/SC', '', 'OFFICE ADMIN.', 38],
      ['JURISDICTION', 'ADEE/TRD/KZJ', '', 'PDPL-MTMI', 39],
      ['JURISDICTION', 'ADEE/TRD/KZJ', '', 'DKJ-BDCR-MUGR', 40],
      ['JURISDICTION', 'ADEE/TRD/KZJ', '', 'BDCR-STPL', 41],
      ['JURISDICTION', 'ADEE/TRD/KZJ', '', 'MTMI-JNPD', 42],
      ['JURISDICTION', 'ADEE/TRD/BPA', '', 'PDPL-BPQ', 43],
      ['JURISDICTION', 'ADEE/TRD/BPA', '', 'PDPL-NZB', 44],
      ['JURISDICTION', 'ADEE/TRD/TDU', '', 'SKP-WADI', 45],
      ['JURISDICTION', 'ADEE/TRD/TDU', '', 'VKB-PRLI', 46],
      ['JURISDICTION', 'ADEE/TRD/TDU', '', 'BIDR-KLBG', 47],
      ['JURISDICTION', 'ADEE/TRD/TDU', '', 'WADI-RC', 48]
    ];
    for (const row of rows) stmt.run(...row);
  }

  if (countRows(db, 'gmail_users') === 0) {
    const stmt = db.prepare(
      'INSERT INTO gmail_users (sl_no, office_depot, gmail_id, access_role) VALUES (?, ?, ?, ?)'
    );
    const users = [
      [1, 'Sr.TECH/TRD/SC', 'srtechtrdsc@gmail.com', 'Editor/Complier'],
      [2, 'SSE/TPC/SC', 'ssetpcsc@gmail.com', 'Editor/Complier'],
      [3, 'PTA/TRD/SC', 'ptatrdsc@gmail.com', 'Editor/Complier'],
      [4, 'SSE/TRD/ALER', 'sseohealer@gmail.com', 'Editor'],
      [5, 'SSE/TRD/BDCR', 'sseohebdcr@gmail.com', 'Editor'],
      [6, 'SSE/TRD/BIDR', 'sseohebidr@gmail.com', 'Editor'],
      [7, 'SSE/TRD/BKL', 'sseohebkl@gmail.com', 'Editor'],
      [8, 'SSE/TRD/BPA', 'sseohebpa@gmail.com', 'Editor'],
      [9, 'SSE/TRD/CTYL', 'ssetrdctyl@gmail.com', 'Editor'],
      [10, 'SSE/TRD/DKJ', 'sseohedkj@gmail.com', 'Editor'],
      [11, 'SSE/TRD/JMKT', 'sseohejmkt@gmail.com', 'Editor'],
      [12, 'SSE/TRD/KRMR', 'ssetrdkrmr@gmail.com', 'Editor'],
      [13, 'SSE/TRD/KZJ', 'sseohekzj@gmail.com', 'Editor'],
      [14, 'SSE/TRD/MAGH', 'sseohemagh@gmail.com', 'Editor'],
      [15, 'SSE/TRD/MLY', 'sseohemly@gmail.com', 'Editor'],
      [16, 'SSE/TRD/MRGA', 'ssetrdmrga@gmail.com', 'Editor'],
      [17, 'SSE/TRD/MTPI', 'ssetrdmtpi@gmail.com', 'Editor'],
      [18, 'SSE/TRD/MTMP', 'ssetrdmtmp@gmail.com', 'Editor'],
      [19, 'SSE/TRD/NKD', 'sseohenkd@gmail.com', 'Editor'],
      [20, 'SSE/TRD/PRLI', 'ssetrdprli@gmail.com', 'Editor'],
      [21, 'SSE/TRD/RDM', 'sseoherdm@gmail.com', 'Editor'],
      [22, 'SSE/TRD/RC', 'ssetrdrc@gmail.com', 'Editor'],
      [23, 'SSETRD/SEM', 'sseohesem@gmail.com', 'Editor'],
      [24, 'SSE/TRD/SKZR', 'sseoheskzr@gmail.com', 'Editor'],
      [25, 'SSE/TRD/SNF', 'sseohesnf@gmail.com', 'Editor'],
      [26, 'SSETRD/TDU', 'sseohetdu@gmail.com', 'Editor'],
      [27, 'SSE/TRD/UDGR', 'sseoheudgr@gmail.com', 'Editor'],
      [28, 'SSE/TRD/VKB', 'sseohevkb@gmail.com', 'Editor'],
      [29, 'SSE/TRD/YG', 'ssetrdyg@gmail.com', 'Editor'],
      [30, 'SSE/VEH/KZJ', 'ssevehkzj@gmail.com', 'Editor'],
      [31, 'SSE/RCC/SC', 'ssetrdrcsc@gmail.com', 'Editor'],
      [32, 'Sr.DEE/TRD/SC', 'srdeetrdsc@gmail.com', 'Veiw'],
      [33, 'DEE/TRD/SC', 'deetrdsc@gmail.com', 'Veiw'],
      [34, 'ADEE/TRD/KZJ', 'adeetrdkazipet@gmail.com', 'Veiw'],
      [35, 'ADEE/TRD/TDU', 'adeetrdtdu@gmail.com', 'Veiw'],
      [36, 'ADEE/TRD/BPA', 'adeetrdbpa@gmail.com', 'Veiw']
    ];
    for (const row of users) stmt.run(...row);
  }

  if (countRows(db, 'winter_drive') === 0) {
    const stmt = db.prepare(
      'INSERT INTO winter_drive (sl_no, item_name, values_json, cum_value, sort_order) VALUES (?, ?, ?, ?, ?)'
    );
    const blankMap = Object.fromEntries(WINTER_DEPOTS.map(d => [d, '']));
    const items = [
      ['1', 'ATD Free movement'],
      ['2', 'Thermovision checking (TKM) in section'],
      ['3', 'TVC TSS/SP/SSP (COMP./TOTAL)'],
      ['4', 'Cleaning of insulators'],
      ['5', 'Insulator replacement'],
      ['6', 'Retro reflective tapes for Sigma boards'],
      ['7', 'Night foot patrolling'],
      ['8', 'Bird nest / Kites threads removal'],
      ['9', 'Loco roof joint check'],
      ['10', 'Footplate inspection'],
      ['11', 'sealing of BMs top cover'],
      ['12', 'Tower car checking for lubrication'],
      ['13', 'Drain valves of SF-6 CB compressor'],
      ['14', 'Oil leakage of TR'],
      ['', 'ATs'],
      ['', 'CB'],
      ['', 'CT'],
      ['', 'PT'],
      ['15', 'Breather /Silicagel'],
      ['16', 'Functioning of Heaters']
    ];
    items.forEach(([sl, name], idx) => {
      stmt.run(sl, name, JSON.stringify(blankMap), '', idx + 1);
    });
  }

  if (countRows(db, 'stiffners') === 0) {
    const stmt = db.prepare(
      'INSERT INTO stiffners (depot, total_target, cumulative, balance, on_date, remarks, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    const depots = [
      'MAGH', 'SKZR', 'BPA', 'RDM', 'JMKT', 'KZJ', 'NKD', 'DKJ', 'BKL', 'KI',
      'BDCR', 'MTMP', 'ALER', 'MLY', 'SNF', 'VKB', 'TDU', 'SEM', 'BIDAR', 'KRMR', 'MRTD'
    ];
    depots.forEach((d, idx) => stmt.run(d, '', '', '', '', '', idx + 1));
  }

  if (countRows(db, 'lr_driver') === 0) {
    const stmt = db.prepare(
      'INSERT INTO lr_driver (depot, tcar_no, driver_name, phone_cug, lr_section, lr_taken_on, due_date, remarks, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    const rows = [
      ['MAGH', 'ERU-42301', 'DILIP', '8790991837', 'BPQ YARD -CD', '', '', ''],
      ['SKZR', 'RU-4133', 'SIVA KUMAR', '9346903141', '', '', '', ''],
      ['BPA', 'ERU-4124', 'R.RAMESH', '8790991643', '', '', '', ''],
      ['RDM', 'RU-4203', 'G.TIRUPATHI', '9346903030', '', '', '', ''],
      ['JMKT', 'RU-42203', 'K.SRINIVAS', '9000986776', '', '', '', ''],
      ['KRMR', 'ERU-4125', 'RAMESH', '9346903028', 'NZB-YARD-', '', '', ''],
      ['KZJ', 'RU-4218', 'KUMARA SWAMY', '9346903029', '', '', '', ''],
      ['NKD', 'ERU-4113', 'HUSSAIN', '8790991602', '', '', '', ''],
      ['DKJ', 'RU-42201', 'SAI KIRAN', '8790991933', '', '', '', ''],
      ['BKL', 'US-220014', 'MAHENDER', '8463959306', '', '', '', ''],
      ['BDCR', 'US-272/DHD', 'ANIL NAIK', '7702983784', '', '', '', ''],
      ['MTMP', 'ERU-4134', 'PRABHAKAR', '9502946879', 'JNPD-VISNUPURAM', '', '', ''],
      ['KI', 'ERU-4112', 'G.VENKATESHWAR RAO', '9642372503', 'CVV-BZA', '', '', ''],
      ['ALER', 'RU-4137', 'YADAGIRI', '8790991525', '', '', '', ''],
      ['MLY', 'RU-4201', 'BHASKER', '8790991826', 'PGDP-BMMP', '', '', ''],
      ['MLY', '', '', '', 'SC-KCG-FL', '', '', ''],
      ['SNF', 'ERU-4126', 'RAVI BABU', '7680850383', '', '', '', ''],
      ['VKB', 'BLW-220052', 'K.SHANKARAIAH', '9346903156', '', '', '', ''],
      ['TDU', 'ERU-4121', 'SHOBHA SHANKAR', '9346902961', '', '', '', ''],
      ['SEM', 'RU-4071', 'BHAGAWAT SINGH', '7875393709', 'SUH-WADI YARD', '', '', ''],
      ['SEM', '', '', '', 'SUH-WADI BYPASS-SHB', '', '', ''],
      ['BIDR', 'RU-4216', 'SHANKARAIAH (VKB)', '9346903156', 'PARLI YARD-', '', '', '']
    ];
    rows.forEach((r, idx) => stmt.run(...r, idx + 1));
  }

  if (countRows(db, 'pcee_drive') === 0) {
    const stmt = db.prepare(
      'INSERT INTO pcee_drive (depot, trees_cut, trees_pruned, bonds_checked, missing_bonds_provided, loc_checked_insulation, bonds_provided_insulation, insulator_cleaned, remarks, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    const depots = [
      'MAGH', 'SKZR', 'BPA', 'RDM', 'JMKT', 'KZJ', 'KRMR', 'MTPI', 'NKD', 'DKJ', 'BKL',
      'KI', 'BDCR', 'MTMP', 'ALER', 'MLY', 'SNF', 'VKB', 'TDU', 'SEM', 'BIDR'
    ];
    depots.forEach((d, idx) => stmt.run(d, '', '', '', '', '', '', '', '', idx + 1));
  }

  if (countRows(db, 'km_locations') === 0) {
    const stmt = db.prepare(
      'INSERT INTO km_locations (depot, tss_name, tss_km, ssp_name, ssp_km, sp_name, sp_km, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    );
    const rows = [
      ['BKL', 'BKL', '513/5-9', 'MTMI', '523/12-14', '', ''],
      ['BKL', '', '', 'CKN', '500/19-21', '', ''],
      ['BKL', '', '', 'PNDP', '490/3-5', '', ''],
      ['DKJ', 'DKJ', '463/2-4', 'GUU', '447/31-33', 'KRA', 'DK 16/2-4'],
      ['DKJ', '', '', 'KMT', '489/33 - 490/3', 'KMT', '479/11-13'],
      ['DKJ', '', '', 'MABD', '436/8-12', 'TAA', '428/C-4 -C6'],
      ['BDCR', 'BDCR', '52/11-12', 'CMW', '28/18-19', 'SAVR', "6/4-5'"],
      ['BDCR', 'CDRG', '23/19-23', 'BTPD', '44/7-8', '', ''],
      ['BDCR', '', '', 'GLE', '64/10-11', '', ''],
      ['BDCR', '', '', 'PGP', '81/15-16', '', ''],
      ['BDCR', '', '', 'PSPH', '39/1-3', '', ''],
      ['BDCR', '', '', 'STPL', '53/18-19', '', ''],
      ['MTMP', 'MTMP', '58/18-19', 'JPTN', '26/14A-15A', 'MAPA', '18/9A-10A'],
      ['MTMP', '', '', 'MACU', '48/11-11', 'JNPD', '75/12-13'],
      ['MTMP', '', '', 'SAGAR', 'SCL 1/1- 1-4', '', ''],
      ['MTMP', '', '', 'RRPM', '36/10-11', '', ''],
      ['MTMP', '', '', 'SSLM', '67/7-8', '', ''],
      ['NKD', 'NKD', '405/C15-C16', 'CLE', '390/C1-C2', 'SQZ', '382/C2-C3'],
      ['NKD', '', '', 'KDM', '421/9-11', '', ''],
      ['KZJ', 'KZJ', '362/22-24', 'KZJ', '367/7-9', 'PQL', '320/9-11'],
      ['KZJ', 'GNP', '304/18-22', 'NSKL', '311/13A-15A', '', ''],
      ['KZJ', '', '', 'WL', '374/4-6', '', ''],
      ['JMKT', 'JMKT', '330/5-7', 'HSP', '353/46-354/2', 'OPL', '341/19-21'],
      ['JMKT', '', '', 'PTKP', '317/15-17', 'KYOP', '299/21-23'],
      ['JMKT', '', '', 'KOLR', '306/1-5', '', ''],
      ['KRMR', 'KPHI', '43/15-17', 'STBD', '12/21-22', '', ''],
      ['KRMR', '', '', 'KRMR', '35/15-16', 'KKMP', '89/9-10'],
      ['KRMR', '', '', 'NPML', '71/12-16', '', ''],
      ['KRMR', '', '', 'GDRA', '57/15-16', '', ''],
      ['KRMR', '', '', 'LPJL', '81/15-16', '', ''],
      ['MTPI', 'MRTD', '132/10-13', 'ARMU', '147/12-13', 'NZB', '174/4-8'],
      ['MTPI', '', '', 'KRLA', '102/18-19', '', ''],
      ['MTPI', '', '', 'MTPI', '111/3-4', '', ''],
      ['RDM', 'RDM', '273/31-43', 'PDPL', '291/30-32', 'STBD', '6/12-13'],
      ['RDM', '', '', 'RGPM', '283/36-40', 'MCI', '262/16-22'],
      ['RDM', '', '', 'NTPC', 'GDK 3/7-8', '', ''],
      ['BPA', 'BPA', '242/17-19', 'OCS', 'OCS 16/13-14', 'RLW', '224/35-37'],
      ['BPA', '', '', 'RECH', '229/36-40', '', ''],
      ['BPA', '', '', 'MMZ', '249/36-38', '', ''],
      ['SKZR', 'SKZR', '200/6-8', 'ASAF', '215/25', 'SRUR', '182/16'],
      ['MAGH', 'WIRR', '160/25-27', 'VGHN', '151/19-21', 'BPQ', '135/17-19'],
      ['MAGH', '', '', 'VHGN', '151/19-21', '', ''],
      ['MAGH', '', '', 'MAGH', '143/6-8', '', ''],
      ['MAGH', '', '', 'PRPI', 'MG-16/14-15', '', ''],
      ['MAGH', '', '', 'GDCR', 'MG-26/16-17', '', ''],
      ['ALER', 'ALER', '263/6-8', 'WP', '251/15-17', 'YSPM', '280/30-281/2'],
      ['ALER', '', '', 'PBP', '272/7-9', 'BG', '235/29-236/1'],
      ['ALER', '', '', 'RGP', '287/30-32', '', ''],
      ['MLY', 'GT', '213/24', 'BN', '227/28', 'LGD', '195/9-10'],
      ['MLY', '', '', 'CHZ (ML)', '203/15', '', ''],
      ['MLY', '', '', 'CHZ (MMTS)', '204/12', '', ''],
      ['MLY', '', '', 'MLY', '201/15', '', ''],
      ['MLY', '', '', 'MEDHA', '201/11', '', ''],
      ['MLY', '', '', 'JET', '183/25', '', ''],
      ['SNF', 'SNF', '173/11-15', 'HSJ', '179/56-58', 'LPI', '158/1-5'],
      ['SNF', '', '', 'NPL', '150/23-25', 'AMQ', 'AMQ 10/5-7'],
      ['SNF', '', '', 'SKP', '139/19-21', '', ''],
      ['SNF', '', '', 'HFZ', '165/10-12', '', ''],
      ['VKB', 'VKB', '112/29-31', 'GGD', '128/17-18', 'KOHR', '50/5-6'],
      ['VKB', '', '', 'GDQ', '104/21-25', '', ''],
      ['VKB', '', '', 'SSPD', '12/22/2013', '', ''],
      ['VKB', '', '', 'MRF', '36/11-12', '', ''],
      ['TDU', 'TDU', '71/32-34', 'RMY', '81/44-82/2', 'DRR', '92/3-5'],
      ['TDU', '', '', 'MVH', '62/12-14', 'NAW', '51/23'],
      ['TDU', '', '', 'PCIL', 'CCI 9/2-3', '', ''],
      ['SEM', 'MQR', '25/4', 'SEM', '38/7', 'WADI', '4/26'],
      ['SEM', '', '', 'CT', '15/43', '', ''],
      ['BIDR', 'KHNP', '106/2-6', 'ZHB', '58/20-21', 'Khanaji/SP', '8/14-15'],
      ['BIDR', 'HMBD', '36/9-11', 'MTV', '72/9-10', 'TJSP', '95/8-9'],
      ['BIDR', '', '', 'HBU', '112/9', '', ''],
      ['BIDR', '', '', 'BHLK', '127/11-12', '', ''],
      ['BIDR', '', '', 'HLKH (Hallikhed-B)', "18/7-8'", '', ''],
      ['BIDR', '', '', 'HIKD', '54/1-2', '', ''],
      ['BIDR', '', '', 'KMPU', '69/3-4', '', ''],
      ['BIDR', '', '', 'KUKT', '83/15-16', '', ''],
      ['UDGR', 'CKX', '200/2-3', 'KCP', '142/2-3', 'KMNR', '150/1-2'],
      ['UDGR', '', '', 'UDGR', '172/3-4', 'PNF', '236/1-2'],
      ['UDGR', '', '', 'HER', '188/14-15', '', ''],
      ['UDGR', '', '', 'LTRR', '205/5-6', '', ''],
      ['UDGR', '', '', 'JOA', '216/13-14', '', ''],
      ['UDGR', '', '', 'GTU', '245/11-12', '', ''],
      ['PRLI', '', '', 'PRLI', '266/16-17', '', ''],
      ['MRGA', '', '', '', '', '', ''],
      ['CTYL', '', '', '', '', '', ''],
      ['YG', 'YG', '636/18-24', 'NW', '656/33-35', 'WD', ''],
      ['YG', '', '', 'TGDE', '642/26-28', 'SADP', '610/16-20'],
      ['YG', '', '', 'LGRE', '622/29-31', '', ''],
      ['RC', 'KSN', '589/19-21', 'CGTA', '599/2-4', 'RC', '566/28'],
      ['RC', '', '', 'YDLP', '585/3-5', '', ''],
      ['RC', '', '', 'YS', '574/16-18', '', '']
    ];
    rows.forEach((r, idx) => stmt.run(...r, idx + 1));
  }

  if (countRows(db, 'portal_accounts') === 0) {
    const stmt = db.prepare(
      'INSERT INTO portal_accounts (role_type, department, employee_id, designation, email, password_hash, display_name) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    const sharedHash = hashPassword('Hello@123');
    stmt.run('ADMIN', '', 'ADM-001', 'Division Admin', 'hello@gmail.com', sharedHash, 'TRDADMIN');

    const deptUsers = [
      ['001', 'Aarav Sharma', 'Assistant Engineer', 'aarav.sharma@example.com'],
      ['002', 'Diya Reddy', 'Junior Engineer', 'diya.reddy@example.com'],
      ['003', 'Rohan Kumar', 'Section Officer', 'rohan.kumar@example.com'],
      ['004', 'Meera Nair', 'Technical Assistant', 'meera.nair@example.com'],
      ['005', 'Kiran Patel', 'Office Assistant', 'kiran.patel@example.com']
    ];
    for (const sec of OFFICE_SECTIONS) {
      const prefix = sec === 'DRAWING' ? 'DRA' : sec.slice(0, 3);
      stmt.run('DEPARTMENT', sec, `${prefix}-000`, `${sec} User`, 'hello@gmail.com', sharedHash, `${sec} Department`);
      for (const [num, name, desig, email] of deptUsers) {
        stmt.run('DEPARTMENT', sec, `${prefix}-${num}`, desig, email, sharedHash, name);
      }
    }
  }

  const insertDeptRow = db.prepare(`
    INSERT INTO office_section_items (
      section_name, employee_id, employee_name, designation, email, submission_date,
      work_title, work_description, field_1, field_2, field_3, field_4, field_5,
      status, priority, due_date, remarks
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const baseDeptRows = [
    ['TECHNICAL', 'TEC-001', 'Aarav Sharma', 'Assistant Engineer', 'aarav.sharma@example.com', '01-Dec-2026', 'Technical task 1', 'Sample work update submitted by Aarav Sharma. Replace with actual details.', 'Hyderabad Division', 'Site Inspection', 'Drainage alignment mismatch', 'Reviewed site measurements and marked correction', '12.5 m inspected', 'In Progress', 'High', '08-Dec-2026', 'Sample record - edit or replace'],
    ['TECHNICAL', 'TEC-002', 'Diya Reddy', 'Junior Engineer', 'diya.reddy@example.com', '02-Dec-2026', 'Technical task 2', 'Sample work update submitted by Diya Reddy. Replace with actual details.', 'Medchal Road Project', 'Quality Check', 'Concrete mix documentation pending', 'Requested revised test certificate', '3 samples checked', 'Pending', 'Medium', '09-Dec-2026', 'Sample record - edit or replace'],
    ['TECHNICAL', 'TEC-003', 'Rohan Kumar', 'Section Officer', 'rohan.kumar@example.com', '03-Dec-2026', 'Technical task 3', 'Sample work update submitted by Rohan Kumar. Replace with actual details.', 'Secunderabad Office', 'Technical Review', 'Utility layout conflict', 'Coordinated revised utility layout', '2 drawings reviewed', 'Completed', 'Low', '10-Dec-2026', 'Sample record - edit or replace'],
    ['TECHNICAL', 'TEC-004', 'Meera Nair', 'Technical Assistant', 'meera.nair@example.com', '04-Dec-2026', 'Technical task 4', 'Sample work update submitted by Meera Nair. Replace with actual details.', 'Uppal Project', 'Progress Review', 'Cable route obstruction', 'Suggested alternate routing for approval', '80 m route assessed', 'On Hold', 'Medium', '11-Dec-2026', 'Sample record - edit or replace'],
    ['TECHNICAL', 'TEC-005', 'Kiran Patel', 'Office Assistant', 'kiran.patel@example.com', '05-Dec-2026', 'Technical task 5', 'Sample work update submitted by Kiran Patel. Replace with actual details.', 'Kukatpally Site', 'Field Verification', 'Level difference at entry point', 'Recorded levels and submitted note', '4 locations verified', 'Not Started', 'Low', '12-Dec-2026', 'Sample record - edit or replace'],

    ['DRAWING', 'DRA-001', 'Aarav Sharma', 'Assistant Engineer', 'aarav.sharma@example.com', '01-Dec-2026', 'Drawing task 1', 'Sample work update submitted by Aarav Sharma. Replace with actual details.', 'Road Widening Phase 2', 'General Arrangement', 'DRG-TECH-101', 'A', 'Submitted for review', 'In Progress', 'High', '08-Dec-2026', 'Sample record - edit or replace'],
    ['DRAWING', 'DRA-002', 'Diya Reddy', 'Junior Engineer', 'diya.reddy@example.com', '02-Dec-2026', 'Drawing task 2', 'Sample work update submitted by Diya Reddy. Replace with actual details.', 'Drainage Upgrade', 'Section Drawing', 'DRG-DRN-204', 'B', 'Revision required', 'Pending', 'Medium', '09-Dec-2026', 'Sample record - edit or replace'],
    ['DRAWING', 'DRA-003', 'Rohan Kumar', 'Section Officer', 'rohan.kumar@example.com', '03-Dec-2026', 'Drawing task 3', 'Sample work update submitted by Rohan Kumar. Replace with actual details.', 'Office Renovation', 'Electrical Layout', 'DRG-ELC-033', 'A', 'Approved', 'Completed', 'Low', '10-Dec-2026', 'Sample record - edit or replace'],
    ['DRAWING', 'DRA-004', 'Meera Nair', 'Technical Assistant', 'meera.nair@example.com', '04-Dec-2026', 'Drawing task 4', 'Sample work update submitted by Meera Nair. Replace with actual details.', 'Bridge Approach Works', 'Site Layout', 'DRG-SIT-087', 'C', 'Under review', 'On Hold', 'Medium', '11-Dec-2026', 'Sample record - edit or replace'],
    ['DRAWING', 'DRA-005', 'Kiran Patel', 'Office Assistant', 'kiran.patel@example.com', '05-Dec-2026', 'Drawing task 5', 'Sample work update submitted by Kiran Patel. Replace with actual details.', 'Water Supply Scheme', 'Pipeline Layout', 'DRG-WTR-119', 'A', 'Submitted for review', 'Not Started', 'Low', '12-Dec-2026', 'Sample record - edit or replace'],

    ['WORKS', 'WOR-001', 'Aarav Sharma', 'Assistant Engineer', 'aarav.sharma@example.com', '01-Dec-2026', 'Works task 1', 'Sample work update submitted by Aarav Sharma. Replace with actual details.', 'Road Repair Zone A', 'Road Maintenance', 'Sri Sai Contractors', 'Miyapur', '65%', 'In Progress', 'High', '08-Dec-2026', 'Sample record - edit or replace'],
    ['WORKS', 'WOR-002', 'Diya Reddy', 'Junior Engineer', 'diya.reddy@example.com', '02-Dec-2026', 'Works task 2', 'Sample work update submitted by Diya Reddy. Replace with actual details.', 'Drainage Package 3', 'Drain Construction', 'Metro Civil Works', 'Kompally', '40%', 'Pending', 'Medium', '09-Dec-2026', 'Sample record - edit or replace'],
    ['WORKS', 'WOR-003', 'Rohan Kumar', 'Section Officer', 'rohan.kumar@example.com', '03-Dec-2026', 'Works task 3', 'Sample work update submitted by Rohan Kumar. Replace with actual details.', 'Office Block Repairs', 'Building Maintenance', 'Lakshmi Infra', 'Abids', '90%', 'Completed', 'Low', '10-Dec-2026', 'Sample record - edit or replace'],
    ['WORKS', 'WOR-004', 'Meera Nair', 'Technical Assistant', 'meera.nair@example.com', '04-Dec-2026', 'Works task 4', 'Sample work update submitted by Meera Nair. Replace with actual details.', 'Footpath Development', 'Civil Works', 'R K Projects', 'Ameerpet', '55%', 'On Hold', 'Medium', '11-Dec-2026', 'Sample record - edit or replace'],
    ['WORKS', 'WOR-005', 'Kiran Patel', 'Office Assistant', 'kiran.patel@example.com', '05-Dec-2026', 'Works task 5', 'Sample work update submitted by Kiran Patel. Replace with actual details.', 'Streetlight Upgrade', 'Electrical Works', 'Bright Power Services', 'LB Nagar', '25%', 'Not Started', 'Low', '12-Dec-2026', 'Sample record - edit or replace'],

    ['TENDERS', 'TEN-001', 'Aarav Sharma', 'Assistant Engineer', 'aarav.sharma@example.com', '01-Dec-2026', 'Tenders task 1', 'Sample work update submitted by Aarav Sharma. Replace with actual details.', 'TND-2026-001', 'Road resurfacing works', '2500000', '21-Dec-2026', 'Published', 'In Progress', 'High', '08-Dec-2026', 'Sample record - edit or replace'],
    ['TENDERS', 'TEN-002', 'Diya Reddy', 'Junior Engineer', 'diya.reddy@example.com', '02-Dec-2026', 'Tenders task 2', 'Sample work update submitted by Diya Reddy. Replace with actual details.', 'TND-2026-002', 'Drainage maintenance package', '1800000', '26-Dec-2026', 'Technical evaluation', 'Pending', 'Medium', '09-Dec-2026', 'Sample record - edit or replace'],
    ['TENDERS', 'TEN-003', 'Rohan Kumar', 'Section Officer', 'rohan.kumar@example.com', '03-Dec-2026', 'Tenders task 3', 'Sample work update submitted by Rohan Kumar. Replace with actual details.', 'TND-2026-003', 'Office equipment supply', '450000', '13-Dec-2026', 'Drafting', 'Completed', 'Low', '10-Dec-2026', 'Sample record - edit or replace'],
    ['TENDERS', 'TEN-004', 'Meera Nair', 'Technical Assistant', 'meera.nair@example.com', '04-Dec-2026', 'Tenders task 4', 'Sample work update submitted by Meera Nair. Replace with actual details.', 'TND-2026-004', 'Streetlight repair contract', '950000', '31-Dec-2026', 'Financial evaluation', 'On Hold', 'Medium', '11-Dec-2026', 'Sample record - edit or replace'],
    ['TENDERS', 'TEN-005', 'Kiran Patel', 'Office Assistant', 'kiran.patel@example.com', '05-Dec-2026', 'Tenders task 5', 'Sample work update submitted by Kiran Patel. Replace with actual details.', 'TND-2026-005', 'Footpath improvement works', '1250000', '19-Dec-2026', 'Published', 'Not Started', 'Low', '12-Dec-2026', 'Sample record - edit or replace'],

    ['BUDGET', 'BUD-001', 'Aarav Sharma', 'Assistant Engineer', 'aarav.sharma@example.com', '01-Dec-2026', 'Budget task 1', 'Sample work update submitted by Aarav Sharma. Replace with actual details.', 'Repairs & Maintenance', 'Road Repair Zone A', '1200000', '450000', '750000', 'In Progress', 'High', '08-Dec-2026', 'Sample record - edit or replace'],
    ['BUDGET', 'BUD-002', 'Diya Reddy', 'Junior Engineer', 'diya.reddy@example.com', '02-Dec-2026', 'Budget task 2', 'Sample work update submitted by Diya Reddy. Replace with actual details.', 'Civil Works', 'Drainage Package 3', '2500000', '900000', '1600000', 'Pending', 'Medium', '09-Dec-2026', 'Sample record - edit or replace'],
    ['BUDGET', 'BUD-003', 'Rohan Kumar', 'Section Officer', 'rohan.kumar@example.com', '03-Dec-2026', 'Budget task 3', 'Sample work update submitted by Rohan Kumar. Replace with actual details.', 'Office Expenses', 'Office Renovation', '300000', '125000', '175000', 'Completed', 'Low', '10-Dec-2026', 'Sample record - edit or replace'],
    ['BUDGET', 'BUD-004', 'Meera Nair', 'Technical Assistant', 'meera.nair@example.com', '04-Dec-2026', 'Budget task 4', 'Sample work update submitted by Meera Nair. Replace with actual details.', 'Electrical Works', 'Streetlight Upgrade', '850000', '200000', '650000', 'On Hold', 'Medium', '11-Dec-2026', 'Sample record - edit or replace'],
    ['BUDGET', 'BUD-005', 'Kiran Patel', 'Office Assistant', 'kiran.patel@example.com', '05-Dec-2026', 'Budget task 5', 'Sample work update submitted by Kiran Patel. Replace with actual details.', 'Water Supply', 'Water Supply Scheme', '1750000', '700000', '1050000', 'Not Started', 'Low', '12-Dec-2026', 'Sample record - edit or replace'],

    ['STORES', 'STO-001', 'Aarav Sharma', 'Assistant Engineer', 'aarav.sharma@example.com', '01-Dec-2026', 'Stores task 1', 'Sample work update submitted by Aarav Sharma. Replace with actual details.', 'Cement Bags', 'MAT-001', '500', '320', '180', 'In Progress', 'High', '08-Dec-2026', 'Sample record - edit or replace'],
    ['STORES', 'STO-002', 'Diya Reddy', 'Junior Engineer', 'diya.reddy@example.com', '02-Dec-2026', 'Stores task 2', 'Sample work update submitted by Diya Reddy. Replace with actual details.', 'PVC Pipe (4 inch)', 'MAT-002', '200', '75', '125', 'Pending', 'Medium', '09-Dec-2026', 'Sample record - edit or replace'],
    ['STORES', 'STO-003', 'Rohan Kumar', 'Section Officer', 'rohan.kumar@example.com', '03-Dec-2026', 'Stores task 3', 'Sample work update submitted by Rohan Kumar. Replace with actual details.', 'LED Streetlight', 'ELC-014', '80', '25', '55', 'Completed', 'Low', '10-Dec-2026', 'Sample record - edit or replace'],
    ['STORES', 'STO-004', 'Meera Nair', 'Technical Assistant', 'meera.nair@example.com', '04-Dec-2026', 'Stores task 4', 'Sample work update submitted by Meera Nair. Replace with actual details.', 'Safety Helmets', 'SAF-008', '60', '18', '42', 'On Hold', 'Medium', '11-Dec-2026', 'Sample record - edit or replace'],
    ['STORES', 'STO-005', 'Kiran Patel', 'Office Assistant', 'kiran.patel@example.com', '05-Dec-2026', 'Stores task 5', 'Sample work update submitted by Kiran Patel. Replace with actual details.', 'Copper Cable (m)', 'ELC-021', '1000', '450', '550', 'Not Started', 'Low', '12-Dec-2026', 'Sample record - edit or replace'],

    ['BILLS', 'BIL-001', 'Aarav Sharma', 'Assistant Engineer', 'aarav.sharma@example.com', '01-Dec-2026', 'Bills task 1', 'Sample work update submitted by Aarav Sharma. Replace with actual details.', 'BILL-26001', 'Sri Sai Contractors', 'Work Progress Bill', '185000', 'Pending verification', 'In Progress', 'High', '08-Dec-2026', 'Sample record - edit or replace'],
    ['BILLS', 'BIL-002', 'Diya Reddy', 'Junior Engineer', 'diya.reddy@example.com', '02-Dec-2026', 'Bills task 2', 'Sample work update submitted by Diya Reddy. Replace with actual details.', 'BILL-26002', 'Metro Civil Works', 'Running Account Bill', '325000', 'Under review', 'Pending', 'Medium', '09-Dec-2026', 'Sample record - edit or replace'],
    ['BILLS', 'BIL-003', 'Rohan Kumar', 'Section Officer', 'rohan.kumar@example.com', '03-Dec-2026', 'Bills task 3', 'Sample work update submitted by Rohan Kumar. Replace with actual details.', 'BILL-26003', 'Bright Power Services', 'Supply Bill', '78000', 'Approved', 'Completed', 'Low', '10-Dec-2026', 'Sample record - edit or replace'],
    ['BILLS', 'BIL-004', 'Meera Nair', 'Technical Assistant', 'meera.nair@example.com', '04-Dec-2026', 'Bills task 4', 'Sample work update submitted by Meera Nair. Replace with actual details.', 'BILL-26004', 'Lakshmi Infra', 'Maintenance Bill', '142000', 'Payment initiated', 'On Hold', 'Medium', '11-Dec-2026', 'Sample record - edit or replace'],
    ['BILLS', 'BIL-005', 'Kiran Patel', 'Office Assistant', 'kiran.patel@example.com', '05-Dec-2026', 'Bills task 5', 'Sample work update submitted by Kiran Patel. Replace with actual details.', 'BILL-26005', 'R K Projects', 'Final Bill', '210000', 'Pending verification', 'Not Started', 'Low', '12-Dec-2026', 'Sample record - edit or replace'],

    ['ESTABLISHMENT', 'EST-001', 'Aarav Sharma', 'Assistant Engineer', 'aarav.sharma@example.com', '01-Dec-2026', 'Establishment task 1', 'Sample work update submitted by Aarav Sharma. Replace with actual details.', 'Ananya Rao', 'Leave Request', 'EST-2026-011', '01-Dec-2026', 'Pending', 'In Progress', 'High', '08-Dec-2026', 'Sample record - edit or replace'],
    ['ESTABLISHMENT', 'EST-002', 'Diya Reddy', 'Junior Engineer', 'diya.reddy@example.com', '02-Dec-2026', 'Establishment task 2', 'Sample work update submitted by Diya Reddy. Replace with actual details.', 'Vikram Singh', 'Service Certificate', 'EST-2026-012', '02-Dec-2026', 'Approved', 'Pending', 'Medium', '09-Dec-2026', 'Sample record - edit or replace'],
    ['ESTABLISHMENT', 'EST-003', 'Rohan Kumar', 'Section Officer', 'rohan.kumar@example.com', '03-Dec-2026', 'Establishment task 3', 'Sample work update submitted by Rohan Kumar. Replace with actual details.', 'Sana Khan', 'Transfer Request', 'EST-2026-013', '03-Dec-2026', 'Under review', 'Completed', 'Low', '10-Dec-2026', 'Sample record - edit or replace'],
    ['ESTABLISHMENT', 'EST-004', 'Meera Nair', 'Technical Assistant', 'meera.nair@example.com', '04-Dec-2026', 'Establishment task 4', 'Sample work update submitted by Meera Nair. Replace with actual details.', 'Arjun Das', 'Attendance Correction', 'EST-2026-014', '04-Dec-2026', 'Pending', 'On Hold', 'Medium', '11-Dec-2026', 'Sample record - edit or replace'],
    ['ESTABLISHMENT', 'EST-005', 'Kiran Patel', 'Office Assistant', 'kiran.patel@example.com', '05-Dec-2026', 'Establishment task 5', 'Sample work update submitted by Kiran Patel. Replace with actual details.', 'Neha Iyer', 'ID Card Request', 'EST-2026-015', '05-Dec-2026', 'Completed', 'Not Started', 'Low', '12-Dec-2026', 'Sample record - edit or replace'],

    ['DAR', 'DAR-001', 'Aarav Sharma', 'Assistant Engineer', 'aarav.sharma@example.com', '01-Dec-2026', 'Dar task 1', 'Sample work update submitted by Aarav Sharma. Replace with actual details.', 'DAR-2026-101', '01-Dec-2026', 'Road Repair Zone A', 'Daily Progress', 'Verify material usage', 'In Progress', 'High', '08-Dec-2026', 'Sample record - edit or replace'],
    ['DAR', 'DAR-002', 'Diya Reddy', 'Junior Engineer', 'diya.reddy@example.com', '02-Dec-2026', 'Dar task 2', 'Sample work update submitted by Diya Reddy. Replace with actual details.', 'DAR-2026-102', '02-Dec-2026', 'Drainage Package 3', 'Inspection Report', 'Review site photographs', 'Pending', 'Medium', '09-Dec-2026', 'Sample record - edit or replace'],
    ['DAR', 'DAR-003', 'Rohan Kumar', 'Section Officer', 'rohan.kumar@example.com', '03-Dec-2026', 'Dar task 3', 'Sample work update submitted by Rohan Kumar. Replace with actual details.', 'DAR-2026-103', '03-Dec-2026', 'Office Renovation', 'Daily Progress', 'Update completion status', 'Completed', 'Low', '10-Dec-2026', 'Sample record - edit or replace'],
    ['DAR', 'DAR-004', 'Meera Nair', 'Technical Assistant', 'meera.nair@example.com', '04-Dec-2026', 'Dar task 4', 'Sample work update submitted by Meera Nair. Replace with actual details.', 'DAR-2026-104', '04-Dec-2026', 'Streetlight Upgrade', 'Issue Report', 'Assign electrical team', 'On Hold', 'Medium', '11-Dec-2026', 'Sample record - edit or replace'],
    ['DAR', 'DAR-005', 'Kiran Patel', 'Office Assistant', 'kiran.patel@example.com', '05-Dec-2026', 'Dar task 5', 'Sample work update submitted by Kiran Patel. Replace with actual details.', 'DAR-2026-105', '05-Dec-2026', 'Water Supply Scheme', 'Measurement Report', 'Confirm measurements', 'Not Started', 'Low', '12-Dec-2026', 'Sample record - edit or replace'],

    ['IT', 'IT-001', 'Aarav Sharma', 'Assistant Engineer', 'aarav.sharma@example.com', '01-Dec-2026', 'It task 1', 'Sample work update submitted by Aarav Sharma. Replace with actual details.', 'Desktop PC-014', 'Hardware', 'IT-26001', 'Replaced faulty keyboard', '01-Dec-2026', 'In Progress', 'High', '08-Dec-2026', 'Sample record - edit or replace'],
    ['IT', 'IT-002', 'Diya Reddy', 'Junior Engineer', 'diya.reddy@example.com', '02-Dec-2026', 'It task 2', 'Sample work update submitted by Diya Reddy. Replace with actual details.', 'Office Network', 'Network', 'IT-26002', 'Reset switch and tested connectivity', '02-Dec-2026', 'Pending', 'Medium', '09-Dec-2026', 'Sample record - edit or replace'],
    ['IT', 'IT-003', 'Rohan Kumar', 'Section Officer', 'rohan.kumar@example.com', '03-Dec-2026', 'It task 3', 'Sample work update submitted by Rohan Kumar. Replace with actual details.', 'HR Portal', 'Software Access', 'IT-26003', 'Reset user credentials', '03-Dec-2026', 'Completed', 'Low', '10-Dec-2026', 'Sample record - edit or replace'],
    ['IT', 'IT-004', 'Meera Nair', 'Technical Assistant', 'meera.nair@example.com', '04-Dec-2026', 'It task 4', 'Sample work update submitted by Meera Nair. Replace with actual details.', 'Printer-07', 'Printer', 'IT-26004', 'Cleared paper jam and ran test print', '04-Dec-2026', 'On Hold', 'Medium', '11-Dec-2026', 'Sample record - edit or replace'],
    ['IT', 'IT-005', 'Kiran Patel', 'Office Assistant', 'kiran.patel@example.com', '05-Dec-2026', 'It task 5', 'Sample work update submitted by Kiran Patel. Replace with actual details.', 'Email Server', 'Email', 'IT-26005', 'Updated mailbox configuration', '05-Dec-2026', 'Not Started', 'Low', '12-Dec-2026', 'Sample record - edit or replace']
  ];

  const existingCount = countRows(db, 'office_section_items');
  if (existingCount === 0) {
    for (const r of baseDeptRows) insertDeptRow.run(...r);
  }

  if (existingCount <= 50) {
    const prevTemplates = [
      { idx: 1, subDate: '11-Dec-2026', dueDate: '15-Dec-2026', status: 'In Progress', priority: 'High' },
      { idx: 2, subDate: '09-Dec-2026', dueDate: '14-Dec-2026', status: 'Pending', priority: 'Medium' },
      { idx: 3, subDate: '03-Dec-2026', dueDate: '10-Dec-2026', status: 'Completed', priority: 'Medium' },
      { idx: 4, subDate: '15-Aug-2026', dueDate: '30-Aug-2026', status: 'On Hold', priority: 'Low' }
    ];
    for (const r of baseDeptRows) {
      const [sec, empId, empName, desig, email, , title, , f1, f2, f3, f4, f5] = r;
      for (const t of prevTemplates) {
        insertDeptRow.run(
          sec, empId, empName, desig, email, t.subDate,
          `${title} — Entry ${t.idx}`,
          `Dummy submission #${t.idx} by ${empName} (${sec}).`,
          f1, f2, f3, f4, f5, t.status, t.priority, t.dueDate,
          `Sample period record #${t.idx}`
        );
      }
    }
  } else {
    const hasToday = db
      .prepare("SELECT COUNT(*) AS c FROM office_section_items WHERE submission_date = '11-Dec-2026'")
      .get().c;
    if (hasToday === 0) {
      db.prepare("UPDATE office_section_items SET submission_date = '11-Dec-2026' WHERE remarks = 'Dummy previous record #1'").run();
      db.prepare("UPDATE office_section_items SET submission_date = '09-Dec-2026' WHERE remarks = 'Dummy previous record #2'").run();
      db.prepare("UPDATE office_section_items SET submission_date = '03-Dec-2026' WHERE remarks = 'Dummy previous record #3'").run();
      db.prepare("UPDATE office_section_items SET submission_date = '15-Aug-2026' WHERE remarks = 'Dummy previous record #4'").run();
    }
  }
}

module.exports = {
  seedIfEmpty
};
