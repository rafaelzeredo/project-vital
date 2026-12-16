import { HOUR, MIN, dayKey, startOfDay, addDays, addMonths, startOfWeek, startOfMonth } from './time.js';
import { L, locale } from './i18n.js';

export const MAX_FAST_H = 168; // seven days

const PRESET_DEFS = [
  ['12:12', 12, '12:12', 'A gentle overnight rhythm. A good place to begin.', 'Um ritmo noturno suave. Um bom começo.'],
  ['14:10', 14, '14:10', 'A slightly longer overnight fast with a ten-hour eating window.', 'Um jejum noturno um pouco mais longo, com dez horas para comer.'],
  ['16:8', 16, '16:8', 'The most widely followed schedule: eat within eight hours.', 'O plano mais seguido: comer dentro de oito horas.'],
  ['18:6', 18, '18:6', 'A six-hour eating window. For people already at ease with 16:8.', 'Seis horas para comer. Para quem já está à vontade com o 16:8.'],
  ['20:4', 20, '20:4', 'A four-hour eating window. For experienced fasters.', 'Quatro horas para comer. Para quem já tem experiência.'],
  ['omad', 23, 'OMAD', 'One meal a day. The most demanding plan.', 'Uma refeição por dia. O plano mais exigente.'],
];
export const PRESETS = PRESET_DEFS.map(([id, fastH, name, en, pt]) => ({ id, fastH, name, get note() { return L(en, pt); } }));

// Fasts longer than a day. Offered in the plan sheet only, never in onboarding.
const LONG_DEFS = [
  ['36h', 36, '36 h', 'A day and a half: dinner to breakfast two mornings later.', 'Um dia e meio: do jantar ao café da manhã de dois dias depois.'],
  ['48h', 48, '48 h', 'Two full days.', 'Dois dias inteiros.'],
  ['72h', 72, '72 h', 'Three full days.', 'Três dias inteiros.'],
];
export const LONG_PRESETS = LONG_DEFS.map(([id, fastH, name, en, pt]) => ({ id, fastH, name, get note() { return L(en, pt); } }));
export const findPreset = (id) => PRESETS.find((x) => x.id === id) || LONG_PRESETS.find((x) => x.id === id);

export function planLabel(plan) {
  const p = findPreset(plan.id);
  if (p) return p.name;
  if (plan.fastH > 24) return `${Number.isInteger(plan.fastH) ? plan.fastH : plan.fastH.toFixed(1)} h`;
  const eat = 24 - plan.fastH;
  const f = (n) => (Number.isInteger(n) ? n : n.toFixed(1));
  return `${f(plan.fastH)}:${f(eat)}`;
}

export function clampFastHours(h) {
  if (!Number.isFinite(h)) return 16;
  return Math.min(MAX_FAST_H, Math.max(1, Math.round(h * 2) / 2));
}

// --- Active fast -----------------------------------------------------------
// active = { start, targetH, planId, pausedAt|null, pausedMs }
// Elapsed time is always derived from timestamps, never from a running counter.

export function startFast(now, plan) {
  return { start: now, targetH: plan.fastH, planId: plan.id, pausedAt: null, pausedMs: 0, goalNotified: false };
}

export function elapsedMs(active, now) {
  if (!active) return 0;
  const end = active.pausedAt ?? now;
  return Math.max(0, end - active.start - (active.pausedMs || 0));
}

export function pauseFast(active, now) {
  if (!active || active.pausedAt) return active;
  return { ...active, pausedAt: now };
}

export function resumeFast(active, now) {
  if (!active || !active.pausedAt) return active;
  return { ...active, pausedMs: (active.pausedMs || 0) + Math.max(0, now - active.pausedAt), pausedAt: null };
}

export function goalTime(active, now) {
  // Wall-clock moment the target is reached, given pauses so far.
  const remaining = active.targetH * HOUR - elapsedMs(active, now);
  return (active.pausedAt ?? now) + remaining;
}

let seq = 0;
export const newId = (now = Date.now()) => `${now.toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function finishFast(active, now) {
  const a = resumeFast(active, now);
  return { id: newId(now), start: a.start, end: now, pausedMs: a.pausedMs || 0, targetH: a.targetH, planId: a.planId };
}

// --- Records ---------------------------------------------------------------

export const recordDuration = (r) => Math.max(0, r.end - r.start - (r.pausedMs || 0));
export const goalMet = (r) => recordDuration(r) >= r.targetH * HOUR;

const MAX_RECORD_H = MAX_FAST_H + 24; // a fast may run a day past the longest goal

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

const sumH = (rs) => rs.reduce((t, r) => t + recordDuration(r), 0) / HOUR;

export function summary(records) {
  if (!records.length) return { count: 0, totalH: 0, avgH: 0, longestH: 0, goalRate: 0 };
  const durs = records.map(recordDuration);
  const total = durs.reduce((a, b) => a + b, 0);
  return {
    count: records.length,
    totalH: total / HOUR,
    avgH: total / records.length / HOUR,
    longestH: Math.max(...durs) / HOUR,
    goalRate: records.filter(goalMet).length / records.length,
  };
}

export function inRange(records, from, to) {
  return records.filter((r) => r.end >= from && r.end < to);
}

export function dailySeries(records, now, days = 7) {
  const map = byEndDay(records);
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const ts = addDays(startOfDay(now), -i);
    const rs = map.get(dayKey(ts)) || [];
    out.push({ ts, key: dayKey(ts), label: new Date(ts).toLocaleDateString(locale(), { weekday: 'narrow' }).toUpperCase(), hours: sumH(rs), goal: rs.some(goalMet) });
  }
  return out;
}

export function weeklySeries(records, now, weeks = 8, weekStart = 1) {
  const out = [];
  const thisWeek = startOfWeek(now, weekStart);
  for (let i = weeks - 1; i >= 0; i--) {
    const from = addDays(thisWeek, -7 * i);
    const rs = inRange(records, from, addDays(from, 7));
    const d = new Date(from);
    out.push({ ts: from, label: `${d.getDate()}/${d.getMonth() + 1}`, hours: sumH(rs), goal: rs.length > 0 && rs.every(goalMet) });
  }
  return out;
}

export function monthlySeries(records, now, months = 6) {
  const out = [];
  const thisMonth = startOfMonth(now);
  for (let i = months - 1; i >= 0; i--) {
    const from = addMonths(thisMonth, -i);
    const rs = inRange(records, from, addMonths(from, 1));
    out.push({ ts: from, label: new Date(from).toLocaleDateString(locale(), { month: 'short' }).replace('.', ''), hours: sumH(rs), goal: false });
  }
  return out;
}

export function rangeFor(mode, now, weekStart = 1) {
  if (mode === 'weekly') return [addDays(startOfWeek(now, weekStart), -49), addDays(startOfWeek(now, weekStart), 7)];
  if (mode === 'monthly') return [addMonths(startOfMonth(now), -5), addMonths(startOfMonth(now), 1)];
  return [addDays(startOfDay(now), -6), addDays(startOfDay(now), 1)];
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
  return dayStreaks(records.filter(goalMet).map((r) => dayKey(r.end)), now);
}

// Share of days with a goal-met fast, over the last `days` days or since the
// first record, whichever is shorter.
export function consistency(records, now, days = 30) {
  if (!records.length) return { rate: 0, hit: 0, span: 0 };
  const first = Math.min(...records.map((r) => r.end));
  const keys = new Set(records.filter(goalMet).map((r) => dayKey(r.end)));
  let span = 0, hit = 0;
  for (let i = 0; i < days; i++) {
    const ts = addDays(startOfDay(now), -i);
    if (ts < startOfDay(first)) break;
    span++;
    if (keys.has(dayKey(ts))) hit++;
  }
  return { rate: span ? hit / span : 0, hit, span };
}

// Eating window that follows the most recent fast.
export function eatingWindow(lastEnd, plan, now) {
  if (!lastEnd) return null;
  const length = Math.max(0, 24 - plan.fastH) * HOUR;
  const since = now - lastEnd;
  if (since < 0 || since > 24 * HOUR) return null;
  return { since, length, closesAt: lastEnd + length, remaining: lastEnd + length - now, open: since < length };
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
