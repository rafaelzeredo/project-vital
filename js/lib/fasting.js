import { HOUR, MIN, dayKey, startOfDay, addDays } from './time.js';
import { L } from './i18n.js';

export const MAX_FAST_H = 168; // seven days

export function clampFastHours(h) {
  if (!Number.isFinite(h)) return 16;
  return Math.min(MAX_FAST_H, Math.max(1, Math.round(h * 2) / 2));
}

// --- Active fast -----------------------------------------------------------
// active = { start, targetH, planId, pausedAt|null, pausedMs }
// Elapsed time is always derived from timestamps, never from a running counter.

// A fast has no goal: it runs until the user ends it. `targetH` and `planId`
// remain in the data only so that backups from earlier versions still load.
export function startFast(now) {
  return { start: now, targetH: MAX_FAST_H, planId: 'open', pausedAt: null, pausedMs: 0 };
}

export function elapsedMs(active, now) {
  if (!active) return 0;
  const end = active.pausedAt ?? now;
  return Math.max(0, end - active.start - (active.pausedMs || 0));
}

let seq = 0;
export const newId = (now = Date.now()) => `${now.toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function finishFast(active, now) {
  return { id: newId(now), start: active.start, end: now, pausedMs: active.pausedMs || 0, targetH: active.targetH, planId: active.planId };
}

// --- Records ---------------------------------------------------------------

export const recordDuration = (r) => Math.max(0, r.end - r.start - (r.pausedMs || 0));
const MAX_RECORD_H = MAX_FAST_H + 24; // a day past the last stage on the ring

// Returns an error message, or null when the times are acceptable.
export function validateTimes(start, end, now, others = [], selfId = null) {
  if (!Number.isFinite(start) || !Number.isFinite(end)) return L('Enter both a start and an end time.', 'Informe o início e o fim.');
  if (end <= start) return L('The end time must be after the start time.', 'O fim precisa ser depois do início.');
  if (end > now + MIN) return L('A fast cannot end in the future.', 'Um jejum não pode terminar no futuro.');
  if (end - start > MAX_RECORD_H * HOUR) return L('That is longer than 8 days. Check the dates.', 'Isso passa de 8 dias. Confira as datas.');
  const clash = others.find((r) => r.id !== selfId && start < r.end && end > r.start);
  if (clash) return L('These times overlap another recorded fast.', 'Esses horários se sobrepõem a outro jejum registrado.');
  return null;
}

export function validateStart(start, now, others = []) {
  if (!Number.isFinite(start)) return L('Enter a start time.', 'Informe o início.');
  if (start > now + MIN) return L('The start time cannot be in the future.', 'O início não pode ser no futuro.');
  if (now - start > MAX_RECORD_H * HOUR) return L('That is more than 8 days ago. Check the date.', 'Isso foi há mais de 8 dias. Confira a data.');
  if (others.some((r) => start < r.end)) return L('That start time overlaps a recorded fast.', 'Esse início se sobrepõe a um jejum registrado.');
  return null;
}

export function sortRecords(records) {
  return [...records].sort((a, b) => b.end - a.end);
}

// A fast belongs to the local calendar day on which it ended.
export function byEndDay(records) {
  const map = new Map();
  for (const r of records) {
    const k = dayKey(r.end);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(r);
  }
  return map;
}

export function summary(records) {
  if (!records.length) return { count: 0, totalH: 0, avgH: 0, longestH: 0 };
  const durs = records.map(recordDuration);
  const total = durs.reduce((a, b) => a + b, 0);
  return {
    count: records.length,
    totalH: total / HOUR,
    avgH: total / records.length / HOUR,
    longestH: Math.max(...durs) / HOUR,
  };
}

// Streak of consecutive calendar days with at least one qualifying entry.
// An unfinished today never breaks a streak.
export function dayStreaks(keys, now) {
  const set = new Set(keys);
  if (!set.size) return { current: 0, best: 0 };
  let cursor = startOfDay(now);
  if (!set.has(dayKey(cursor))) cursor = addDays(cursor, -1);
  let current = 0;
  while (set.has(dayKey(cursor))) { current++; cursor = addDays(cursor, -1); }

  const sorted = [...set].sort();
  let best = 0, run = 0, prev = null;
  for (const k of sorted) {
    const [y, m, d] = k.split('-').map(Number);
    const ts = new Date(y, m - 1, d).getTime();
    run = prev !== null && dayKey(addDays(prev, 1)) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = ts;
  }
  return { current, best: Math.max(best, current) };
}

export function fastStreaks(records, now) {
  return dayStreaks(records.map((r) => dayKey(r.end)), now);
}

// --- Weight ----------------------------------------------------------------

export const KG_PER_LB = 0.45359237;
export const toDisplayWeight = (kg, unit) => (unit === 'lb' ? kg / KG_PER_LB : kg);
export const fromDisplayWeight = (v, unit) => (unit === 'lb' ? v * KG_PER_LB : v);

export function weightTrend(weights) {
  const s = [...weights].sort((a, b) => a.ts - b.ts);
  if (!s.length) return null;
  return { first: s[0], latest: s[s.length - 1], change: s[s.length - 1].kg - s[0].kg, count: s.length };
}
