import { DEFAULT_REMINDERS, validTime } from './reminders.js';
import { clampFastHours } from './fasting.js';
import { LIMITS, clamp } from './breath.js';
import { L } from './i18n.js';

export const DATA_VERSION = 1;

export function defaults(now = Date.now()) {
  return {
    app: 'vital', version: DATA_VERSION, createdAt: now, onboarded: false,
    settings: {
      plan: { id: '16:8', fastH: 16 },
      lang: null, // 'en' | 'pt'; null follows the device until the user chooses
      units: 'kg', weekStart: 1,
      waterGoalMl: 2000, glassMl: 250,
      breath: {
        breaths: 30, pace: 'medium', customCycle: 3.6, rounds: 3,
        retentionTarget: 0, recoveryHold: 15,
        meditation: true, meditationMin: 5, ambient: 'drone',
        sound: true, voice: false, voiceURI: '', haptics: true,
        volGuide: 0.8, volAmbient: 0.5, safetyAck: false,
      },
      reminders: DEFAULT_REMINDERS.map((r) => ({ ...r, days: [...r.days] })),
    },
    activeFast: null, lastFastEnd: null, installTipDismissed: false,
    fasts: [], weights: [], water: {}, sessions: [], fired: {},
  };
}

const num = (v) => typeof v === 'number' && Number.isFinite(v);
const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);

// Build a clean state from anything (older saves, imported files), dropping
// entries that are malformed instead of failing.
export function normalize(raw, now = Date.now()) {
  const d = defaults(now);
  if (!obj(raw)) return d;
  const s = obj(raw.settings) ? raw.settings : {};
  const b = obj(s.breath) ? s.breath : {};
  const out = d;
  out.createdAt = num(raw.createdAt) ? raw.createdAt : now;
  out.onboarded = raw.onboarded === true;
  out.installTipDismissed = raw.installTipDismissed === true;

  if (obj(s.plan) && num(s.plan.fastH)) out.settings.plan = { id: String(s.plan.id || 'custom'), fastH: clampFastHours(s.plan.fastH) };
  if (s.lang === 'en' || s.lang === 'pt') out.settings.lang = s.lang;
  if (s.units === 'lb') out.settings.units = 'lb';
  if (s.weekStart === 0) out.settings.weekStart = 0;
  if (num(s.waterGoalMl)) out.settings.waterGoalMl = Math.min(6000, Math.max(500, Math.round(s.waterGoalMl)));
  if (num(s.glassMl)) out.settings.glassMl = Math.min(1000, Math.max(50, Math.round(s.glassMl)));

  const ob = out.settings.breath;
  for (const k of ['breaths', 'rounds', 'recoveryHold', 'meditationMin', 'retentionTarget']) if (num(b[k])) ob[k] = clamp(Math.round(b[k]), LIMITS[k]);
  if (num(b.customCycle)) ob.customCycle = clamp(b.customCycle, LIMITS.cycle);
  if (['slow', 'medium', 'fast', 'custom'].includes(b.pace)) ob.pace = b.pace;
  if (['off', 'drone', 'tide', 'bowls'].includes(b.ambient)) ob.ambient = b.ambient;
  for (const k of ['meditation', 'sound', 'voice', 'haptics', 'safetyAck']) if (typeof b[k] === 'boolean') ob[k] = b[k];
  if (typeof b.voiceURI === 'string') ob.voiceURI = b.voiceURI;
  for (const k of ['volGuide', 'volAmbient']) if (num(b[k])) ob[k] = Math.min(1, Math.max(0, b[k]));

  if (Array.isArray(s.reminders)) {
    const list = s.reminders.filter((r) => obj(r) && typeof r.id === 'string' && typeof r.title === 'string' && validTime(r.time))
      .map((r) => ({ id: r.id, title: r.title.slice(0, 60), time: r.time, on: r.on === true,
        days: Array.isArray(r.days) ? [...new Set(r.days.filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))] : [0, 1, 2, 3, 4, 5, 6] }));
    if (list.length) out.settings.reminders = list;
  }

  const a = raw.activeFast;
  if (obj(a) && num(a.start) && num(a.targetH)) {
    out.activeFast = { start: a.start, targetH: clampFastHours(a.targetH), planId: String(a.planId || 'custom'),
      pausedAt: null, pausedMs: num(a.pausedMs) ? Math.max(0, a.pausedMs) : 0 };
    // Pausing was removed in 1.3. A fast that was paused carries on from where it stopped.
    if (num(a.pausedAt)) out.activeFast.pausedMs += Math.max(0, Date.now() - a.pausedAt);
  }
  if (num(raw.lastFastEnd)) out.lastFastEnd = raw.lastFastEnd;

  if (Array.isArray(raw.fasts)) {
    out.fasts = raw.fasts.filter((r) => obj(r) && num(r.start) && num(r.end) && r.end > r.start)
      .map((r, i) => ({ id: String(r.id || `f${i}-${r.start}`), start: r.start, end: r.end, pausedMs: num(r.pausedMs) ? Math.max(0, r.pausedMs) : 0,
        targetH: num(r.targetH) ? clampFastHours(r.targetH) : 16, planId: String(r.planId || 'custom') }));
  }
  if (Array.isArray(raw.weights)) {
    out.weights = raw.weights.filter((w) => obj(w) && num(w.ts) && num(w.kg) && w.kg > 20 && w.kg < 400)
      .map((w, i) => ({ id: String(w.id || `w${i}-${w.ts}`), ts: w.ts, kg: w.kg }));
  }
  if (obj(raw.water)) {
    for (const [k, v] of Object.entries(raw.water)) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && num(v) && v >= 0) out.water[k] = Math.round(v);
  }
  if (Array.isArray(raw.sessions)) {
    out.sessions = raw.sessions.filter((x) => obj(x) && num(x.start) && num(x.end) && Array.isArray(x.rounds))
      .map((x, i) => ({ id: String(x.id || `s${i}-${x.start}`), start: x.start, end: x.end,
        rounds: x.rounds.filter(obj).map((r) => ({ retentionMs: num(r.retentionMs) ? Math.max(0, r.retentionMs) : 0 })),
        breaths: num(x.breaths) ? x.breaths : 30, cycle: num(x.cycle) ? x.cycle : 3.6,
        meditationMs: num(x.meditationMs) ? Math.max(0, x.meditationMs) : 0, completed: x.completed !== false }));
  }
  if (obj(raw.fired)) for (const [k, v] of Object.entries(raw.fired)) if (typeof v === 'string') out.fired[k] = v;
  return out;
}

// Parse an exported file. Throws an Error with a user-facing message.
export function parseImport(text, now = Date.now()) {
  let raw;
  try { raw = JSON.parse(text); } catch { throw new Error(L('This file is not valid JSON.', 'Este arquivo não é um JSON válido.')); }
  if (!obj(raw) || raw.app !== 'vital') throw new Error(L('This file was not exported from Vital.', 'Este arquivo não foi exportado pelo Vital.'));
  if (!num(raw.version) || raw.version > DATA_VERSION) throw new Error(L('This file comes from a newer version of Vital.', 'Este arquivo é de uma versão mais nova do Vital.'));
  return normalize(raw, now);
}
