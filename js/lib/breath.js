import { dayKey } from './time.js';
import { dayStreaks } from './fasting.js';
import { L } from './i18n.js';

// Seconds per full breath (in + out).
export const PACES = { slow: 5.2, medium: 3.6, fast: 2.4 };
export const INHALE_SHARE = 0.52;

export const LIMITS = {
  breaths: [10, 60], rounds: [1, 8], cycle: [2, 8], recoveryHold: [5, 30],
  meditationMin: [1, 30], retentionTarget: [0, 240],
};

export const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));

export function cycleSeconds(cfg) {
  return cfg.pace === 'custom' ? clamp(Number(cfg.customCycle) || PACES.medium, LIMITS.cycle) : (PACES[cfg.pace] || PACES.medium);
}

const ease = (t) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)));

// Where a rhythmic-breathing phase is, `elapsed` ms after it began.
// Returns the 1-based breath number, whether we are inhaling, a 0–1 lung
// "fill" value for the animation, and whether all breaths are done.
export function breathAt(elapsed, cycleMs, totalBreaths) {
  const e = Math.max(0, elapsed);
  const index = Math.floor(e / cycleMs);
  if (index >= totalBreaths) return { breath: totalBreaths, inhale: false, fill: 0, done: true };
  const within = (e - index * cycleMs) / cycleMs;
  const inhale = within < INHALE_SHARE;
  const fill = inhale ? ease(within / INHALE_SHARE) : 1 - ease((within - INHALE_SHARE) / (1 - INHALE_SHARE));
  return { breath: index + 1, inhale, fill, done: false };
}

// Estimated length of a session in ms (retention is the user's own, so we
// assume the target or one minute per round for the estimate).
export function estimateMs(cfg) {
  const round = cfg.breaths * cycleSeconds(cfg) + (cfg.retentionTarget || 60) + cfg.recoveryHold + 6;
  return (round * cfg.rounds + (cfg.meditation ? cfg.meditationMin * 60 : 0)) * 1000;
}

// --- Statistics ------------------------------------------------------------
// session = { id, start, end, rounds: [{ retentionMs }], breaths, cycle,
//             meditationMs, completed }

export const sessionBest = (s) => Math.max(0, ...s.rounds.map((r) => r.retentionMs || 0));

export function breathStats(sessions, now) {
  const holds = sessions.flatMap((s) => s.rounds.map((r) => r.retentionMs || 0)).filter((v) => v > 0);
  const best = holds.length ? Math.max(...holds) : 0;
  const avg = holds.length ? holds.reduce((a, b) => a + b, 0) / holds.length : 0;
  const totalMs = sessions.reduce((t, s) => t + Math.max(0, s.end - s.start), 0);
  return {
    total: sessions.length,
    rounds: holds.length,
    best, avg, totalMs,
    today: sessions.filter((s) => dayKey(s.end) === dayKey(now)).length,
    streak: dayStreaks(sessions.map((s) => dayKey(s.end)), now),
  };
}

const HOLD_MARKS = [60, 90, 120, 180];
const COUNT_MARKS = [1, 10, 25, 50, 100];
const STREAK_MARKS = [3, 7, 30];

export function milestones(sessions, now) {
  const st = breathStats(sessions, now);
  const firstWhere = (test) => {
    const sorted = [...sessions].sort((a, b) => a.end - b.end);
    for (let i = 0; i < sorted.length; i++) if (test(sorted.slice(0, i + 1))) return sorted[i].end;
    return null;
  };
  const out = [];
  for (const n of COUNT_MARKS) {
    out.push({ id: `count-${n}`, title: n === 1 ? L('First session', 'Primeira sessão') : L(`${n} sessions`, `${n} sessões`), detail: n === 1 ? L('Complete one session.', 'Conclua uma sessão.') : L(`Complete ${n} sessions.`, `Conclua ${n} sessões.`),
      done: st.total >= n, at: firstWhere((list) => list.length >= n), progress: Math.min(1, st.total / n) });
  }
  for (const sec of HOLD_MARKS) {
    out.push({ id: `hold-${sec}`, title: sec >= 120 ? L(`${sec / 60} minute hold`, `Retenção de ${sec / 60} minutos`) : L(`${sec} second hold`, `Retenção de ${sec} segundos`), detail: L('Reached at your own pace, never forced.', 'Alcançada no seu ritmo, nunca forçada.'),
      done: st.best >= sec * 1000, at: firstWhere((list) => list.some((s) => sessionBest(s) >= sec * 1000)), progress: Math.min(1, st.best / (sec * 1000)) });
  }
  for (const d of STREAK_MARKS) {
    out.push({ id: `streak-${d}`, title: L(`${d}-day streak`, `Sequência de ${d} dias`), detail: L(`Practise ${d} days in a row.`, `Pratique ${d} dias seguidos.`),
      done: st.streak.best >= d, at: null, progress: Math.min(1, st.streak.best / d) });
  }
  return out;
}
