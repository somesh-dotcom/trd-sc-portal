'use strict';

function pdfSafeText(val) {
  return String(val === null || val === undefined ? '' : val)
    .replace(/\u20B9/g, 'Rs.')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u00B7/g, '|')
    .replace(/\r?\n+/g, ' ')
    .replace(/[^\x20-\x7E]/g, ' ')
    .trim();
}

function pdfEscape(str) {
  return pdfSafeText(str)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function truncateToFit(text, maxChars) {
  const s = pdfSafeText(text);
  if (maxChars <= 3) return s.slice(0, Math.max(1, maxChars));
  if (s.length <= maxChars) return s;
  return s.slice(0, maxChars - 2) + '..';
}

function csvCell(val) {
  const s = String(val === null || val === undefined ? '' : val);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function buildCsvReport(payload) {
  const lines = [];
  const analysis = payload.analysis || {};

  lines.push([csvCell('TRACTION DISTRIBUTION - SECUNDERABAD DIVISION')].join(','));
  lines.push([csvCell(payload.title || 'TRD-SC Report'), csvCell(`Period: ${payload.period_label || ''}`), csvCell(`Generated: ${payload.generated_at || ''}`)].join(','));
  lines.push('');

  if (Array.isArray(analysis.how_generated) && analysis.how_generated.length > 0) {
    lines.push(csvCell('FILTER & GENERATION ANALYSIS'));
    lines.push(['Filter Criterion', 'Active Value', 'Effect on Report'].map(csvCell).join(','));
    for (const item of analysis.how_generated) {
      lines.push([item.filter, item.selected, item.effect].map(csvCell).join(','));
    }
    lines.push('');
  }

  if (Array.isArray(analysis.category_breakdown) && analysis.category_breakdown.length > 0) {
    lines.push(csvCell('CATEGORY-WISE ANALYSIS'));
    lines.push(['Category', 'Worksheets', 'Matched Records', 'Completed', 'Active / Pending', 'Share (%)'].map(csvCell).join(','));
    for (const c of analysis.category_breakdown) {
      lines.push([c.category, c.sheets, c.records, c.completed, c.active, `${c.share_pct}%`].map(csvCell).join(','));
    }
    lines.push('');
  }

  for (const sheet of payload.sheets || []) {
    lines.push(csvCell(`=== ${sheet.name} (${sheet.rows.length} rows) ===`));
    if (sheet.title) lines.push(csvCell(sheet.title));
    if (Array.isArray(sheet.headers) && sheet.headers.length > 0) {
      lines.push(sheet.headers.map(csvCell).join(','));
    }
    for (const row of sheet.rows || []) {
      lines.push(row.map(csvCell).join(','));
    }
    lines.push('');
  }

  return Buffer.from('\uFEFF' + lines.join('\r\n'), 'utf8');
}

const { appendStatusBreakdownSheets } = require('./xlsxExporter');

function buildPdfReport(payload) {
  const PAGE_W = 842;
  const PAGE_H = 595;
  const MARGIN_X = 28;
  const CONTENT_W = PAGE_W - MARGIN_X * 2;
  const TOP_Y = PAGE_H - 28;
  const BOTTOM_Y = 34;

  const pages = [];
  let cmds = [];
  let cursorY = TOP_Y;

  function startNewPage(isContinuation = false) {
    if (cmds.length > 0) pages.push(cmds.join('\n'));
    cmds = [];

    cmds.push('0.725 0.110 0.110 rg');
    cmds.push(`${MARGIN_X} ${PAGE_H - 46} ${CONTENT_W} 22 re f`);
    cmds.push('BT /F2 11 Tf 1 1 1 rg');
    cmds.push(`1 0 0 1 ${MARGIN_X + 10} ${PAGE_H - 39} Tm (${pdfEscape('INDIAN RAILWAYS | TRACTION DISTRIBUTION - SECUNDERABAD DIVISION')}) Tj ET`);

    cmds.push('0.118 0.251 0.686 rg');
    cmds.push(`${MARGIN_X} ${PAGE_H - 63} ${CONTENT_W} 16 re f`);
    cmds.push('BT /F1 8.5 Tf 1 1 1 rg');
    const subLeft = `${payload.title || 'Report'} | Period: ${payload.period_label || 'All Time'}`;
    const subRight = isContinuation ? 'Continued...' : `Generated: ${payload.generated_at || ''}`;
    cmds.push(`1 0 0 1 ${MARGIN_X + 10} ${PAGE_H - 58} Tm (${pdfEscape(truncateToFit(subLeft, 95))}) Tj ET`);
    cmds.push(`1 0 0 1 ${PAGE_W - MARGIN_X - 150} ${PAGE_H - 58} Tm (${pdfEscape(subRight)}) Tj ET`);

    cursorY = PAGE_H - 76;
  }

  function ensureSpace(heightNeeded) {
    if (cursorY - heightNeeded < BOTTOM_Y) {
      startNewPage(true);
    }
  }

  function drawSectionHeading(title) {
    ensureSpace(26);
    cmds.push('0.937 0.965 1.000 rg');
    cmds.push(`${MARGIN_X} ${cursorY - 17} ${CONTENT_W} 18 re f`);
    cmds.push('0.749 0.859 0.996 RG 0.8 w');
    cmds.push(`${MARGIN_X} ${cursorY - 17} ${CONTENT_W} 18 re S`);
    cmds.push('BT /F2 9.5 Tf 0.118 0.227 0.541 rg');
    cmds.push(`1 0 0 1 ${MARGIN_X + 8} ${cursorY - 12} Tm (${pdfEscape(truncateToFit(title, 115))}) Tj ET`);
    cursorY -= 22;
  }

  function drawTable(headers, rows, maxCols = 10) {
    const colCount = Math.min(headers.length, maxCols);
    if (colCount === 0) return;

    const visibleHeaders = headers.slice(0, colCount);
    const colW = CONTENT_W / colCount;
    const maxCharsPerCell = Math.max(7, Math.floor((colW - 6) / 4.2));
    const rowH = 15;

    function drawHeaderRow() {
      cmds.push('0.859 0.918 0.996 rg');
      cmds.push(`${MARGIN_X} ${cursorY - rowH} ${CONTENT_W} ${rowH} re f`);
      cmds.push('0.796 0.835 0.882 RG 0.5 w');
      cmds.push(`${MARGIN_X} ${cursorY - rowH} ${CONTENT_W} ${rowH} re S`);
      cmds.push('BT /F2 7.5 Tf 0.118 0.227 0.541 rg');
      for (let i = 0; i < colCount; i++) {
        const x = MARGIN_X + i * colW + 3;
        cmds.push(`1 0 0 1 ${x.toFixed(1)} ${cursorY - 11} Tm (${pdfEscape(truncateToFit(visibleHeaders[i], maxCharsPerCell))}) Tj`);
      }
      cmds.push('ET');
      for (let i = 1; i < colCount; i++) {
        const lineX = (MARGIN_X + i * colW).toFixed(1);
        cmds.push(`${lineX} ${cursorY - rowH} m ${lineX} ${cursorY} l S`);
      }
      cursorY -= rowH;
    }

    ensureSpace(rowH * 2);
    drawHeaderRow();

    if (rows.length === 0) {
      ensureSpace(rowH);
      cmds.push('0.98 0.99 1 rg');
      cmds.push(`${MARGIN_X} ${cursorY - rowH} ${CONTENT_W} ${rowH} re f`);
      cmds.push('0.85 0.88 0.92 RG 0.5 w');
      cmds.push(`${MARGIN_X} ${cursorY - rowH} ${CONTENT_W} ${rowH} re S`);
      cmds.push('BT /F1 7.5 Tf 0.39 0.45 0.55 rg');
      cmds.push(`1 0 0 1 ${MARGIN_X + 6} ${cursorY - 11} Tm (No matching records for active filters.) Tj ET`);
      cursorY -= rowH + 6;
      return;
    }

    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      if (cursorY - rowH < BOTTOM_Y) {
        startNewPage(true);
        drawHeaderRow();
      }
      const row = rows[rIdx];
      if (rIdx % 2 === 1) {
        cmds.push('0.973 0.984 1.000 rg');
        cmds.push(`${MARGIN_X} ${cursorY - rowH} ${CONTENT_W} ${rowH} re f`);
      }
      cmds.push('0.88 0.91 0.95 RG 0.4 w');
      cmds.push(`${MARGIN_X} ${cursorY - rowH} ${CONTENT_W} ${rowH} re S`);
      cmds.push('BT /F1 7.3 Tf 0.118 0.161 0.231 rg');
      for (let i = 0; i < colCount; i++) {
        const x = MARGIN_X + i * colW + 3;
        const val = row[i] === undefined || row[i] === null ? '' : String(row[i]);
        const txt = pdfEscape(truncateToFit(val, maxCharsPerCell));
        cmds.push(`1 0 0 1 ${x.toFixed(1)} ${cursorY - 11} Tm (${txt}) Tj`);
      }
      cmds.push('ET');
      cursorY -= rowH;
    }
    if (headers.length > maxCols) {
      ensureSpace(12);
      cmds.push('BT /F1 7 Tf 0.45 0.50 0.58 rg');
      cmds.push(`1 0 0 1 ${MARGIN_X + 4} ${cursorY - 9} Tm (${pdfEscape(`Note: Showing first ${maxCols} of ${headers.length} columns. Export Excel/CSV for full width.`)}) Tj ET`);
      cursorY -= 12;
    }
    cursorY -= 8;
  }

  startNewPage(false);

  const analysis = payload.analysis || {};
  if (Array.isArray(analysis.how_generated) && analysis.how_generated.length > 0) {
    drawSectionHeading('HOW REPORT WAS GENERATED (ACTIVE FILTERS & EFFECT)');
    drawTable(
      ['Filter Criterion', 'Selected Value', 'How Report Filtered'],
      analysis.how_generated.map(f => [f.filter, f.selected, f.effect]),
      3
    );
  }

  if (Array.isArray(analysis.category_breakdown) && analysis.category_breakdown.length > 0) {
    drawSectionHeading('CATEGORY-WISE REPORT ANALYSIS');
    drawTable(
      ['Category', 'Sheets', 'Matched Records', 'Completed', 'Active / Pending', 'Share (%)'],
      analysis.category_breakdown.map(c => [c.category, c.sheets, c.records, c.completed, c.active, `${c.share_pct}%`]),
      6
    );
  }

  for (const sheet of payload.sheets || []) {
    drawSectionHeading(`${sheet.name} (${sheet.rows.length} rows)`);
    drawTable(sheet.headers || [], sheet.rows || [], 9);
  }

  if (cmds.length > 0) pages.push(cmds.join('\n'));

  const totalPages = pages.length;
  const finalizedPages = pages.map((content, idx) => {
    const footer = `\nBT /F1 8 Tf 0.39 0.45 0.55 rg 1 0 0 1 ${MARGIN_X} 16 Tm (${pdfEscape(`TRD Secunderabad Division | Page ${idx + 1} of ${totalPages}`)}) Tj ET`;
    return content + footer;
  });

  const objects = [];
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj');
  const pageObjIds = [];
  const firstPageId = 5;
  for (let i = 0; i < finalizedPages.length; i++) {
    pageObjIds.push(firstPageId + i * 2);
  }
  objects.push(`2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>\nendobj`);
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj');
  objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj');

  for (let i = 0; i < finalizedPages.length; i++) {
    const pageId = firstPageId + i * 2;
    const contentId = pageId + 1;
    const streamStr = finalizedPages[i];
    const streamLen = Buffer.byteLength(streamStr, 'latin1');
    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj`
    );
    objects.push(
      `${contentId} 0 obj\n<< /Length ${streamLen} >>\nstream\n${streamStr}\nendstream\nendobj`
    );
  }

  let body = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body, 'latin1'));
    body += obj + '\n';
  }
  const xrefPos = Buffer.byteLength(body, 'latin1');
  body += `xref\n0 ${objects.length + 1}\n`;
  body += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    body += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

  return Buffer.from(body, 'latin1');
}

module.exports = {
  buildCsvReport,
  buildPdfReport
};
