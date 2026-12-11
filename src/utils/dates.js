'use strict';

const MONTHS_MAP = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11
};

function parseFlexibleDate(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;

  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  }

  m = s.match(/^(\d{1,2})[-\s/]([A-Za-z]{3})[-\s/](\d{4})$/);
  if (m && MONTHS_MAP[m[2].toLowerCase()] !== undefined) {
    return new Date(Date.UTC(Number(m[3]), MONTHS_MAP[m[2].toLowerCase()], Number(m[1])));
  }

  m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (m) {
    return new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1])));
  }

  return null;
}

function formatYmd(dt) {
  return dt.toISOString().slice(0, 10);
}

function buildPeriodRange(period, refDateStr, fromStr, toStr, monthStr, yearStr) {
  const p = String(period || 'all').toLowerCase();
  const today = new Date();
  const todayUtc = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));
  const ref = parseFlexibleDate(refDateStr) || todayUtc;

  if (p === 'day') {
    return { period: p, start: ref, end: ref, label: `Day (${formatYmd(ref)})` };
  }
  if (p === 'week') {
    const dayOfWeek = ref.getUTCDay();
    const diffToMon = (dayOfWeek + 6) % 7;
    const start = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), ref.getUTCDate() - diffToMon));
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate() + 6));
    return { period: p, start, end, label: `Week (${formatYmd(start)} to ${formatYmd(end)})` };
  }
  if (p === 'month') {
    const ymMatch = String(monthStr || '').trim().match(/^(\d{4})-(\d{2})$/);
    const yr = ymMatch ? Number(ymMatch[1]) : ref.getUTCFullYear();
    const mo = ymMatch ? Number(ymMatch[2]) - 1 : ref.getUTCMonth();
    const start = new Date(Date.UTC(yr, mo, 1));
    const end = new Date(Date.UTC(yr, mo + 1, 0));
    return { period: p, start, end, label: `Month (${formatYmd(start).slice(0, 7)})` };
  }
  if (p === 'year') {
    const yrNum = /^\d{4}$/.test(String(yearStr || '').trim())
      ? Number(String(yearStr).trim())
      : ref.getUTCFullYear();
    const start = new Date(Date.UTC(yrNum, 0, 1));
    const end = new Date(Date.UTC(yrNum, 11, 31));
    return { period: p, start, end, label: `Year (${yrNum})` };
  }
  if (p === 'custom') {
    const start = parseFlexibleDate(fromStr) || ref;
    const end = parseFlexibleDate(toStr) || ref;
    const lo = start <= end ? start : end;
    const hi = start <= end ? end : start;
    return { period: p, start: lo, end: hi, label: `Custom (${formatYmd(lo)} to ${formatYmd(hi)})` };
  }
  return { period: 'all', start: null, end: null, label: 'All Time' };
}

function rowInRange(primaryDateStr, fallbackDateStr, range) {
  if (!range || range.period === 'all') return true;
  const dt = parseFlexibleDate(primaryDateStr) || parseFlexibleDate(fallbackDateStr);
  if (!dt) return false;
  return dt >= range.start && dt <= range.end;
}

function matchesTextQuery(values, needle) {
  if (!needle) return true;
  const q = needle.toLowerCase();
  return values.some(v => String(v === null || v === undefined ? '' : v).toLowerCase().includes(q));
}

function shortDepotCode(val) {
  const parts = String(val || '').trim().split('/');
  return parts[parts.length - 1].toUpperCase();
}

module.exports = {
  parseFlexibleDate,
  formatYmd,
  buildPeriodRange,
  rowInRange,
  matchesTextQuery,
  shortDepotCode
};
