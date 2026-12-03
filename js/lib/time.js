// Time helpers. All records are stored as epoch milliseconds (UTC);
// everything shown to the user is derived in the device's current timezone.

import { L, locale, hour12, dec, cap } from './i18n.js';

export const SEC = 1000;
export const MIN = 60 * SEC;
export const HOUR = 60 * MIN;

export const pad = (n) => String(n).padStart(2, '0');

export function dayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDayKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}

export function startOfDay(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// Calendar-day arithmetic (safe across daylight-saving changes).
export function addDays(ts, n) {
  const d = new Date(ts);
  d.setDate(d.getDate() + n);
  return d.getTime();
}

export function addMonths(ts, n) {
  const d = new Date(ts);
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  return d.getTime();
}

export function startOfWeek(ts, weekStart = 1) {
  const d = new Date(startOfDay(ts));
  const diff = (d.getDay() - weekStart + 7) % 7;
  return addDays(d.getTime(), -diff);
}

export function startOfMonth(ts) {
  const d = new Date(ts);
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
}

// 1:02:03 style, for running timers.
export function fmtHMS(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

// 2:05 style, for breath holds.
export function fmtMS(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
}

// "16 h 05 min" style, for durations.
export function fmtDur(ms) {
  const m = Math.max(0, Math.round(ms / MIN));
  const h = Math.floor(m / 60);
  if (h === 0) return `${m} min`;
  return m % 60 === 0 ? `${h} h` : `${h} h ${pad(m % 60)} min`;
}

export function fmtHours(h) {
  const r = Math.round(h * 10) / 10;
  return dec(Number.isInteger(r) ? String(r) : r.toFixed(1));
}

export function fmtClock(ts) {
  return new Date(ts).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit', hour12: hour12() });
}

export function fmtDay(ts, opts = { weekday: 'short', month: 'short', day: 'numeric' }) {
  return new Date(ts).toLocaleDateString(locale(), opts);
}

// "December 2026" / "Dezembro de 2026"
export const fmtMonthYear = (ts) => cap(fmtDay(ts, { month: 'long', year: 'numeric' }));
// "Wednesday, 2 December" / "Quarta-feira, 2 de dezembro"
export const fmtLongDate = (ts) => cap(fmtDay(ts, { weekday: 'long', day: 'numeric', month: 'long' }));

// "Today, 8:05 PM" / "Yesterday, 8:05 PM" / "Mon 3 Nov, 8:05 PM"
export function fmtWhen(ts, now = Date.now()) {
  const k = dayKey(ts);
  let day;
  if (k === dayKey(now)) day = L('Today', 'Hoje');
  else if (k === dayKey(addDays(now, -1))) day = L('Yesterday', 'Ontem');
  else if (k === dayKey(addDays(now, 1))) day = L('Tomorrow', 'Amanhã');
  else day = fmtDay(ts);
  return `${day}, ${fmtClock(ts)}`;
}

// Same, for use mid-sentence: "today, 8:05 PM".
export function fmtWhenLower(ts, now = Date.now()) {
  return fmtWhen(ts, now).replace(/^(Today|Yesterday|Tomorrow|Hoje|Ontem|Amanhã)/, (m) => m.toLowerCase());
}

// A clock time, with the day added only when it is not today: "5:09" or "tomorrow, 5:09".
export function fmtClockDay(ts, now = Date.now()) {
  return dayKey(ts) === dayKey(now) ? fmtClock(ts) : fmtWhenLower(ts, now);
}

// Value for <input type="datetime-local">, in local time.
export function toLocalInput(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(str || '');
  if (!m) return NaN;
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime();
}

// Weeks of a month as rows of 7 day cells, padded with neighbouring days.
export function monthGrid(year, month, weekStart = 1) {
  const first = new Date(year, month, 1).getTime();
  let cursor = startOfWeek(first, weekStart);
  const weeks = [];
  do {
    const row = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(cursor);
      row.push({ ts: cursor, key: dayKey(cursor), day: d.getDate(), inMonth: d.getMonth() === month });
      cursor = addDays(cursor, 1);
    }
    weeks.push(row);
  } while (new Date(cursor).getMonth() === month);
  return weeks;
}

export function weekdayLabels(weekStart = 1) {
  const base = new Date(2024, 0, 7).getTime(); // a Sunday
  return Array.from({ length: 7 }, (_, i) =>
    new Date(addDays(base, weekStart + i)).toLocaleDateString(locale(), { weekday: 'narrow' }).toUpperCase());
}
