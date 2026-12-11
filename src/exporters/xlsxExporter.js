'use strict';

const zlib = require('node:zlib');

function escapeXml(val) {
  return String(val ?? '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function colLetter(idx) {
  let n = idx + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function sanitizeSheetName(name, used) {
  const clean = String(name || 'Sheet')
    .replace(/[:\\/?*\[\]]/g, ' ')
    .trim()
    .slice(0, 31) || 'Sheet';
  let candidate = clean;
  let suffix = 2;
  while (used.has(candidate.toLowerCase())) {
    const tag = ` (${suffix++})`;
    candidate = clean.slice(0, 31 - tag.length) + tag;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

function buildWorksheetXml({ title, subtitle, headers, rows }) {
  const numCols = Math.max(1, headers.length);
  const colWidths = Array.from({ length: numCols }, (_, i) => String(headers[i] ?? '').length + 4);

  for (const row of rows) {
    for (let c = 0; c < numCols; c++) {
      const len = String(row[c] ?? '').length + 3;
      if (len > colWidths[c]) colWidths[c] = len;
    }
  }

  const colsXml = colWidths
    .map((w, idx) => {
      const clamped = Math.min(46, Math.max(12, w));
      return `<col min="${idx + 1}" max="${idx + 1}" width="${clamped}" customWidth="1"/>`;
    })
    .join('');

  const xmlRows = [];
  let rIdx = 1;

  const headerRowIdx = rIdx;
  const headerCells = headers
    .map((h, cIdx) => `<c r="${colLetter(cIdx)}${headerRowIdx}" t="inlineStr" s="3"><is><t>${escapeXml(h)}</t></is></c>`)
    .join('');
  xmlRows.push(`<row r="${headerRowIdx}" ht="22" customHeight="1">${headerCells}</row>`);
  rIdx++;

  for (const row of rows) {
    const cells = [];
    for (let cIdx = 0; cIdx < numCols; cIdx++) {
      const raw = row[cIdx];
      const str = raw === null || raw === undefined ? '' : String(raw);
      const ref = `${colLetter(cIdx)}${rIdx}`;
      const isPlainNumber = str !== '' && /^-?\d+(\.\d+)?$/.test(str) && !/^0\d+/.test(str) && str.length <= 14;
      if (isPlainNumber) {
        cells.push(`<c r="${ref}" t="n" s="0"><v>${str}</v></c>`);
      } else {
        cells.push(`<c r="${ref}" t="inlineStr" s="0"><is><t>${escapeXml(str)}</t></is></c>`);
      }
    }
    xmlRows.push(`<row r="${rIdx}">${cells.join('')}</row>`);
    rIdx++;
  }

  const mergeXml = '';
  const freezeXml = `<pane ySplit="${headerRowIdx}" topLeftCell="A${headerRowIdx + 1}" activePane="bottomLeft" state="frozen"/>`;
  const lastRow = Math.max(headerRowIdx, rIdx - 1);
  const autoFilterXml = `<autoFilter ref="A${headerRowIdx}:${colLetter(numCols - 1)}${lastRow}"/>`;

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView workbookViewId="0">${freezeXml}</sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="18"/>
  <cols>${colsXml}</cols>
  <sheetData>${xmlRows.join('')}</sheetData>
  ${autoFilterXml}
  ${mergeXml}
</worksheet>`;
}

function buildStylesXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="4">
    <font><sz val="10"/><color rgb="FF111827"/><name val="Calibri"/></font>
    <font><b/><sz val="12"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF17365D"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="5">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF17365D"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE8EEF5"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF4472C4"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFD1D5DB"/></left>
      <right style="thin"><color rgb="FFD1D5DB"/></right>
      <top style="thin"><color rgb="FFD1D5DB"/></top>
      <bottom style="thin"><color rgb="FFD1D5DB"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="4">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
  </cellXfs>
</styleSheet>`;
}

function createZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const rawBuf = Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data, 'utf8');
    const compBuf = zlib.deflateRawSync(rawBuf);
    const crc = zlib.crc32(rawBuf) >>> 0;

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compBuf.length, 18);
    localHeader.writeUInt32LE(rawBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compBuf.length, 20);
    centralHeader.writeUInt32LE(rawBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compBuf.length;
  }

  const centralSize = centralParts.reduce((sum, b) => sum + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

const STATUS_BUCKETS = ['Completed', 'In Progress', 'Pending', 'On Hold'];

/**
 * Single-pass O(n) helper that separates rows with a Status column into
 * per-status sheets (Completed, In Progress, Pending, On Hold) and a Status Summary sheet with Total.
 */
function appendStatusBreakdownSheets(sheets) {
  const buckets = new Map(STATUS_BUCKETS.map(s => [s, []]));
  let refHeaders = null;

  for (const sheet of sheets) {
    const statusIdx = (sheet.headers || []).findIndex(h => String(h).trim().toLowerCase() === 'status');
    if (statusIdx === -1) continue;
    if (!refHeaders) refHeaders = sheet.headers;

    for (const row of sheet.rows || []) {
      const val = String(row[statusIdx] ?? '').trim();
      if (buckets.has(val)) {
        buckets.get(val).push(row);
      }
    }
  }

  if (!refHeaders) return sheets;

  let total = 0;
  const summaryRows = STATUS_BUCKETS.map(status => {
    const count = buckets.get(status).length;
    total += count;
    return [status, count];
  });
  summaryRows.push(['Total', total]);

  const extraSheets = [
    { name: 'Status Summary', headers: ['Status', 'Total Count'], rows: summaryRows }
  ];

  for (const status of STATUS_BUCKETS) {
    const rows = buckets.get(status);
    if (rows.length > 0) {
      extraSheets.push({ name: status, headers: refHeaders, rows });
    }
  }

  return [...sheets, ...extraSheets];
}

function buildXlsxWorkbook(sheets) {
  const usedNames = new Set();
  const normalizedSheets = sheets.map(s => ({
    ...s,
    safeName: sanitizeSheetName(s.name, usedNames)
  }));

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${normalizedSheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('\n  ')}
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${normalizedSheets.map((s, i) => `<sheet name="${escapeXml(s.safeName)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('\n    ')}
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${normalizedSheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('\n  ')}
  <Relationship Id="rId${normalizedSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const entries = [
    { name: '[Content_Types].xml', data: contentTypesXml },
    { name: '_rels/.rels', data: rootRelsXml },
    { name: 'xl/workbook.xml', data: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', data: workbookRelsXml },
    { name: 'xl/styles.xml', data: buildStylesXml() },
    ...normalizedSheets.map((s, i) => ({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      data: buildWorksheetXml(s)
    }))
  ];

  return createZip(entries);
}

module.exports = { buildXlsxWorkbook, appendStatusBreakdownSheets };
