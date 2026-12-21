/**
 * Shared Eastern Time (America/New_York) timezone helpers.
 * Odoo and Stripe store timestamps in UTC; all HCC temple reporting
 * must use America/New_York (DST-aware EST/EDT).
 */

export const TEMPLE_TZ = 'America/New_York';

function formatPartsInTz(date, timeZone = TEMPLE_TZ) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  // Intl can emit '24' for midnight in some environments
  if (map.hour === '24') map.hour = '00';
  return map;
}

/**
 * Convert a wall-clock date/time in America/New_York to a UTC Date.
 */
export function etWallClockToUtcDate(dateStr, timeStr = '00:00:00') {
  const approxUtc = new Date(`${dateStr}T${timeStr}Z`);
  if (Number.isNaN(approxUtc.getTime())) return null;

  const p = formatPartsInTz(approxUtc);
  const nyAsUtc = new Date(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`);
  const offsetMs = nyAsUtc.getTime() - approxUtc.getTime();
  return new Date(approxUtc.getTime() - offsetMs);
}

function toOdooUtcString(date) {
  return date.toISOString().replace('T', ' ').slice(0, 19);
}

/**
 * Convert an Eastern Time YYYY-MM-DD date range [startDate, endDate]
 * into UTC bounds for Odoo, Supabase, and Stripe queries.
 */
export function etDateWindowToUtc(startDate, endDate) {
  const startUtc = etWallClockToUtcDate(startDate, '00:00:00');
  const endUtc = etWallClockToUtcDate(endDate, '23:59:59');
  return {
    startUtc,
    endUtc,
    startOdoo: toOdooUtcString(startUtc),
    endOdoo: toOdooUtcString(endUtc),
    startIso: startUtc.toISOString(),
    endIso: endUtc.toISOString(),
    startTs: Math.floor(startUtc.getTime() / 1000),
    endTs: Math.floor(endUtc.getTime() / 1000),
  };
}

/**
 * Convert an Odoo UTC datetime string ('YYYY-MM-DD HH:MM:SS')
 * into Eastern Time { date: 'YYYY-MM-DD', time: 'HH:MM:SS' }.
 */
export function odooUtcToEtDateTime(utcStr) {
  if (!utcStr) return { date: '', time: '' };
  const iso = utcStr.includes('T')
    ? (utcStr.endsWith('Z') ? utcStr : `${utcStr}Z`)
    : `${utcStr.replace(' ', 'T')}Z`;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    const [datePart = '', timePart = ''] = String(utcStr).split(' ');
    return { date: datePart, time: timePart };
  }
  const p = formatPartsInTz(d);
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    time: `${p.hour}:${p.minute}:${p.second}`,
  };
}

/**
 * Convert a Unix timestamp (seconds) into Eastern Time
 * { date: 'YYYY-MM-DD', time: 'HH:MM AM/PM' }.
 */
export function unixTsToEtDateTime(tsSeconds) {
  if (!tsSeconds) return { date: '', time: '' };
  const d = new Date(tsSeconds * 1000);
  const p = formatPartsInTz(d);
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    time: d.toLocaleTimeString('en-US', {
      timeZone: TEMPLE_TZ,
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
}
