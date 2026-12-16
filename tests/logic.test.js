import test from 'node:test';
import assert from 'node:assert/strict';
import { HOUR, MIN, dayKey, addDays, startOfDay, startOfWeek, monthGrid, toLocalInput, fromLocalInput, fmtHMS, fmtMS, fmtDur, fmtClock, fmtClockDay, fmtHours, fmtWhen } from '../js/lib/time.js';
import * as F from '../js/lib/fasting.js';
import { STAGES, stageAt, stageIndexAt, ringMarkers, ringSegments, ringFraction, TIMELINE_HOURS } from '../js/lib/stages.js';
import { breathAt, breathStats, milestones, cycleSeconds, estimateMs, INHALE_SHARE } from '../js/lib/breath.js';
import { dueReminders, buildICS, reminderTitle, DEFAULT_REMINDERS } from '../js/lib/reminders.js';
import { L, N, dec, setLang, getLang, detectLang } from '../js/lib/i18n.js';
import { readdirSync, readFileSync } from 'node:fs';
import { defaults, normalize, parseImport } from '../js/lib/data.js';

const at = (y, m, d, h = 0, mi = 0) => new Date(y, m - 1, d, h, mi).getTime();
const rec = (start, end, targetH = 16, extra = {}) => ({ id: `r${start}`, start, end, pausedMs: 0, targetH, planId: '16:8', ...extra });

test('formatting', () => {
  assert.equal(fmtHMS(16 * HOUR + 5 * MIN + 9000), '16:05:09');
  assert.equal(fmtHMS(-5), '0:00:00');
  assert.equal(fmtMS(125000), '2:05');
  assert.equal(fmtDur(16 * HOUR), '16 h');
  assert.equal(fmtDur(16 * HOUR + 5 * MIN), '16 h 05 min');
  assert.equal(fmtDur(40 * MIN), '40 min');
});

test('datetime-local values round-trip in local time', () => {
  const ts = at(2026, 3, 9, 7, 45);
  assert.equal(toLocalInput(ts), '2026-03-09T07:45');
  assert.equal(fromLocalInput('2026-03-09T07:45'), ts);
  assert.ok(Number.isNaN(fromLocalInput('nonsense')));
});

test('elapsed time is derived from timestamps and survives reloads', () => {
  const start = at(2026, 5, 1, 20);
  const a = F.startFast(start, { id: '16:8', fastH: 16 });
  // "Reload" = serialise and parse; nothing else is kept.
  const reloaded = JSON.parse(JSON.stringify(a));
  assert.equal(F.elapsedMs(reloaded, start + 9 * HOUR + 1234), 9 * HOUR + 1234);
  assert.equal(F.elapsedMs(null, start), 0);
  assert.equal(F.elapsedMs(a, start - 5000), 0);
});

test('pause freezes the clock, resume excludes the paused span', () => {
  const start = at(2026, 5, 1, 20);
  let a = F.startFast(start, { id: '16:8', fastH: 16 });
  a = F.pauseFast(a, start + 2 * HOUR);
  assert.equal(F.elapsedMs(a, start + 5 * HOUR), 2 * HOUR);
  assert.equal(F.pauseFast(a, start + 3 * HOUR).pausedAt, start + 2 * HOUR, 'pausing twice keeps the first pause');
  a = F.resumeFast(a, start + 5 * HOUR);
  assert.equal(a.pausedMs, 3 * HOUR);
  assert.equal(F.elapsedMs(a, start + 6 * HOUR), 3 * HOUR);
  assert.equal(F.goalTime(a, start + 6 * HOUR), start + 19 * HOUR);
  const r = F.finishFast(F.pauseFast(a, start + 7 * HOUR), start + 8 * HOUR);
  assert.equal(F.recordDuration(r), 4 * HOUR, 'finishing while paused does not count the pause');
});

test('finishing produces a record; goal check', () => {
  const start = at(2026, 5, 1, 20);
  const r = F.finishFast(F.startFast(start, { id: '16:8', fastH: 16 }), start + 16 * HOUR);
  assert.equal(F.recordDuration(r), 16 * HOUR);
  assert.ok(F.goalMet(r));
  assert.ok(!F.goalMet({ ...r, end: r.end - 1 }));
});

test('time validation for edited records', () => {
  const now = at(2026, 5, 10, 12);
  const others = [rec(at(2026, 5, 8, 20), at(2026, 5, 9, 12))];
  assert.equal(F.validateTimes(at(2026, 5, 9, 20), at(2026, 5, 10, 11), now, others), null);
  assert.match(F.validateTimes(at(2026, 5, 10, 11), at(2026, 5, 10, 10), now), /after the start/);
  assert.match(F.validateTimes(at(2026, 5, 10, 8), at(2026, 5, 10, 14), now), /future/);
  assert.match(F.validateTimes(at(2026, 5, 9, 10), at(2026, 5, 10, 10), now, others), /overlap/);
  assert.equal(F.validateTimes(at(2026, 5, 8, 21), at(2026, 5, 9, 13), now, others, others[0].id), null, 'a record does not clash with itself');
  assert.match(F.validateTimes(at(2026, 4, 30, 8), at(2026, 5, 10, 8), now), /8 days/);
  assert.equal(F.validateTimes(at(2026, 5, 1, 8), at(2026, 5, 4, 8), at(2026, 5, 4, 9)), null, 'a three-day fast is a valid record');
  assert.match(F.validateStart(at(2026, 5, 9, 11), now, others), /overlap/);
  assert.equal(F.validateStart(at(2026, 5, 9, 13), now, others), null);
  assert.match(F.validateStart(now + HOUR, now), /future/);
});

test('calendar-day arithmetic is safe across daylight saving', () => {
  // Walk a whole year one day at a time: every step must land on the next
  // calendar date at local midnight, whatever the zone's DST rules are.
  let ts = at(2026, 1, 1);
  for (let i = 0; i < 366; i++) {
    const next = addDays(ts, 1);
    const a = new Date(ts), b = new Date(next);
    assert.equal(b.getHours(), 0);
    assert.notEqual(dayKey(ts), dayKey(next));
    assert.ok(next - ts >= 23 * HOUR && next - ts <= 25 * HOUR);
    assert.equal(new Date(a.getFullYear(), a.getMonth(), a.getDate() + 1).getTime(), next);
    ts = next;
  }
});


test('month grid covers the month in full weeks', () => {
  for (const ws of [0, 1]) for (let m = 0; m < 12; m++) {
    const g = monthGrid(2026, m, ws);
    const flat = g.flat();
    assert.equal(flat.length % 7, 0);
    assert.equal(new Date(flat[0].ts).getDay(), ws);
    const inMonth = flat.filter((c) => c.inMonth);
    assert.equal(inMonth.length, new Date(2026, m + 1, 0).getDate());
    assert.equal(inMonth[0].day, 1);
    assert.equal(new Set(flat.map((c) => c.key)).size, flat.length);
  }
  assert.equal(new Date(startOfWeek(at(2026, 12, 2, 15), 1)).getDay(), 1);
  assert.equal(new Date(startOfWeek(at(2026, 12, 2, 15), 0)).getDay(), 0);
});

test('fasting streaks', () => {
  const now = at(2026, 6, 10, 9);
  const day = (n, hours = 16) => rec(at(2026, 6, n - 1, 20), at(2026, 6, n - 1, 20) + hours * HOUR);
  assert.deepEqual(F.fastStreaks([], now), { current: 0, best: 0 });
  // 7, 8, 9 complete; today (10) not yet: streak holds at 3.
  assert.deepEqual(F.fastStreaks([day(7), day(8), day(9)], now), { current: 3, best: 3 });
  // Including today.
  assert.deepEqual(F.fastStreaks([day(8), day(9), rec(at(2026, 6, 9, 16), at(2026, 6, 10, 8))], now), { current: 3, best: 3 });
  // A gap two days ago ends the current streak; best remembers the longer run.
  assert.deepEqual(F.fastStreaks([day(2), day(3), day(4), day(5), day(9)], now), { current: 1, best: 4 });
  // Fasts that missed their goal do not count.
  assert.deepEqual(F.fastStreaks([day(8), day(9, 10)], now), { current: 0, best: 1 });
  // Streaks cross month boundaries.
  const cross = [rec(at(2026, 5, 30, 4), at(2026, 5, 30, 20)), rec(at(2026, 5, 31, 4), at(2026, 5, 31, 20)), rec(at(2026, 6, 1, 4), at(2026, 6, 1, 20))];
  assert.equal(F.fastStreaks(cross, at(2026, 6, 1, 22)).current, 3);
});

test('series, summaries and consistency', () => {
  const now = at(2026, 6, 10, 21);
  const rs = [
    rec(at(2026, 6, 9, 20), at(2026, 6, 10, 12)),          // 16 h, ends today
    rec(at(2026, 6, 8, 20), at(2026, 6, 9, 10)),           // 14 h, misses goal
    rec(at(2026, 6, 3, 18), at(2026, 6, 4, 12), 18),       // 18 h
    rec(at(2026, 4, 2, 20), at(2026, 4, 3, 12)),           // older
  ];
  const d = F.dailySeries(rs, now);
  assert.equal(d.length, 7);
  assert.equal(d[6].key, dayKey(now));
  assert.equal(d[6].hours, 16);
  assert.equal(d[5].hours, 14);
  assert.equal(d[5].goal, false);
  assert.equal(d[0].hours, 18);
  const w = F.weeklySeries(rs, now, 8, 1);
  assert.equal(w.length, 8);
  assert.equal(w[7].hours, 30);
  assert.equal(w[6].hours, 18);
  const m = F.monthlySeries(rs, now);
  assert.equal(m.length, 6);
  assert.equal(m[5].hours, 48);
  assert.equal(m[3].hours, 16);
  const [from, to] = F.rangeFor('daily', now);
  const s = F.summary(F.inRange(rs, from, to));
  assert.equal(s.count, 3);
  assert.equal(s.totalH, 48);
  assert.equal(s.avgH, 16);
  assert.equal(s.longestH, 18);
  assert.equal(F.summary([]).avgH, 0);
  const c = F.consistency(rs.slice(0, 3), now, 30);
  assert.equal(c.span, 7, 'counts only days since the first record');
  assert.equal(c.hit, 2);
});

test('eating window', () => {
  const end = at(2026, 6, 10, 12);
  const plan = { id: '16:8', fastH: 16 };
  const open = F.eatingWindow(end, plan, end + 3 * HOUR);
  assert.equal(open.open, true);
  assert.equal(open.remaining, 5 * HOUR);
  assert.equal(F.eatingWindow(end, plan, end + 9 * HOUR).open, false);
  assert.equal(F.eatingWindow(end, plan, end + 30 * HOUR), null);
  assert.equal(F.eatingWindow(null, plan, end), null);
});

test('plans and weight conversion', () => {
  assert.equal(F.planLabel({ id: 'omad', fastH: 23 }), 'OMAD');
  assert.equal(F.planLabel({ id: 'custom', fastH: 15.5 }), '15.5:8.5');
  assert.equal(F.clampFastHours(99), 99);
  assert.equal(F.clampFastHours(0), 1);
  assert.equal(F.clampFastHours(13.3), 13.5);
  assert.deepEqual(F.PRESETS.map((p) => p.fastH), [12, 14, 16, 18, 20, 23]);
  assert.ok(Math.abs(F.toDisplayWeight(F.fromDisplayWeight(180, 'lb'), 'lb') - 180) < 1e-9);
  const t = F.weightTrend([{ ts: 2, kg: 79 }, { ts: 1, kg: 80 }]);
  assert.equal(t.change, -1);
});

test('fasting stages cover the whole timeline without gaps', () => {
  assert.equal(STAGES[0].from, 0);
  for (let i = 1; i < STAGES.length; i++) assert.equal(STAGES[i].from, STAGES[i - 1].to);
  assert.equal(STAGES.at(-1).to, TIMELINE_HOURS);
  assert.equal(stageAt(0).id, 'fed');
  assert.equal(stageAt(3.99).id, 'fed');
  assert.equal(stageAt(4).id, 'settling');
  assert.equal(stageAt(13).id, 'fat');
  assert.equal(stageAt(23.9).id, 'ketones');
  assert.equal(stageAt(40).id, 'cellular');
  assert.equal(stageAt(-2).id, 'fed');
  assert.equal(stageIndexAt(13), 3);
  for (const s of STAGES) assert.ok(s.name && s.lead && s.points.length >= 3 && s.range && s.color);
});

test('stage icons sit on the ring at their starting hour', () => {
  // 16-hour fast: 0 h is under the top of the ring, 4 h a quarter turn, 8 h half way, 12 h three quarters.
  assert.deepEqual(ringMarkers(16).map((m) => [m.stage.id, m.angle]), [['fed', 0], ['settling', 90], ['stored', 180], ['fat', 270]]);
  // Stages that begin at or after the goal are not on the ring.
  assert.deepEqual(ringMarkers(12).map((m) => m.stage.id), ['fed', 'settling', 'stored']);
  assert.deepEqual(ringMarkers(24).map((m) => m.stage.id), ['fed', 'settling', 'stored', 'fat', 'ketones']);
  // An icon that would land on top of the first one is left out.
  assert.deepEqual(ringMarkers(16.5).map((m) => m.stage.id), ['fed', 'settling', 'stored', 'fat']);
  for (const h of [1, 4, 8.5, 12, 13, 14, 16, 18, 20, 23, 24]) {
    const marks = ringMarkers(h);
    assert.equal(marks[0].stage.id, 'fed');
    for (const m of marks) assert.ok(m.angle >= 0 && m.angle <= 340, `${h} h: ${m.stage.id} at ${m.angle}`);
    for (let i = 1; i < marks.length; i++) assert.ok(marks[i].angle - marks[i - 1].angle >= 20, `${h} h: icons overlap`);
  }
  assert.deepEqual(ringMarkers(0), []);
});

test('multi-day fasts: stages, ring and plans up to seven days', () => {
  assert.equal(TIMELINE_HOURS, 168);
  assert.equal(F.MAX_FAST_H, 168);
  assert.deepEqual(STAGES.map((s) => s.id), ['fed', 'settling', 'stored', 'fat', 'ketones', 'glucose', 'cellular', 'ketosis', 'sparing', 'extended']);
  assert.equal(stageAt(30).id, 'glucose');
  assert.equal(stageAt(60).id, 'ketosis');
  assert.equal(stageAt(80).id, 'sparing');
  assert.equal(stageAt(150).id, 'extended');
  assert.equal(stageAt(400).id, 'extended');
  // A three-day fast shows every stage that begins before 72 hours, evenly spaced.
  assert.deepEqual(ringMarkers(72).map((m) => [m.stage.id, m.angle]), [['fed', 0], ['settling', 45], ['stored', 90], ['fat', 135], ['ketones', 180], ['glucose', 225], ['cellular', 270], ['ketosis', 315]]);
  assert.equal(ringMarkers(168).length, 10);
  // For every length the app allows: no icon is dropped beyond a day, icons never
  // overlap, the shares fill the ring, and the progress head only moves forward,
  // reaching each icon exactly when its stage begins.
  for (let t = 1; t <= 168; t += 0.5) {
    const segs = ringSegments(t), marks = ringMarkers(t);
    assert.ok(Math.abs(segs.reduce((a, g) => a + g.share, 0) - 1) < 1e-9, `${t} h: shares`);
    if (t > 24) assert.equal(marks.length, segs.length, `${t} h: an icon is missing`);
    for (let i = 1; i < marks.length; i++) assert.ok(marks[i].angle - marks[i - 1].angle >= 20, `${t} h: icons overlap`);
    for (const g of segs) assert.ok(Math.abs(ringFraction(g.stage.from, t) - g.start) < 1e-9, `${t} h: ${g.stage.id} icon and progress disagree`);
    let prev = -1;
    for (let h = 0; h <= t; h += 0.25) { const f = ringFraction(h, t); assert.ok(f >= prev && f <= 1 + 1e-9, `${t} h at ${h}`); prev = f; }
    assert.ok(Math.abs(ringFraction(t, t) - 1) < 1e-9);
  }
  // Up to a day the ring is a plain clock.
  assert.equal(ringFraction(4, 16), 0.25);
  assert.equal(ringFraction(12, 24), 0.5);
  assert.ok(ringFraction(20, 16) > 1);
  // Plans.
  assert.deepEqual(F.LONG_PRESETS.map((p) => p.fastH), [36, 48, 72]);
  assert.equal(F.planLabel({ id: '72h', fastH: 72 }), '72 h');
  assert.equal(F.planLabel({ id: 'custom', fastH: 100 }), '100 h');
  assert.equal(F.clampFastHours(72), 72);
  assert.equal(F.clampFastHours(500), 168);
  assert.equal(normalize({ settings: { plan: { id: '72h', fastH: 72 } } }).settings.plan.fastH, 72);
  const a = F.startFast(0, { id: '72h', fastH: 72 });
  assert.equal(F.goalTime(a, HOUR), 72 * HOUR);
  assert.equal(F.eatingWindow(1000, { id: '72h', fastH: 72 }, 2000).open, false, 'no eating-window countdown after a multi-day plan');
});

test('language: every text follows the chosen language', () => {
  try {
    assert.equal(getLang(), 'en');
    assert.equal(L('Fast', 'Jejum'), 'Fast');
    assert.equal(N(1, 'fast', 'fasts', 'jejum', 'jejuns'), 'fast');
    assert.equal(N(2, 'fast', 'fasts', 'jejum', 'jejuns'), 'fasts');
    assert.equal(dec('15.5'), '15.5');
    const en = { stage: STAGES[3].name, lead: STAGES[3].lead, point: STAGES[3].points[0], range: STAGES[3].range, note: F.PRESETS[0].note, rem: reminderTitle(DEFAULT_REMINDERS[0]), when: fmtWhen(Date.now()), hours: fmtHours(15.5) };
    setLang('pt');
    assert.equal(getLang(), 'pt');
    assert.equal(L('Fast', 'Jejum'), 'Jejum');
    assert.equal(N(1, 'fast', 'fasts', 'jejum', 'jejuns'), 'jejum');
    assert.equal(N(0, 'fast', 'fasts', 'jejum', 'jejuns'), 'jejuns');
    assert.equal(dec('15.5'), '15,5');
    const pt = { stage: STAGES[3].name, lead: STAGES[3].lead, point: STAGES[3].points[0], range: STAGES[3].range, note: F.PRESETS[0].note, rem: reminderTitle(DEFAULT_REMINDERS[0]), when: fmtWhen(Date.now()), hours: fmtHours(15.5) };
    for (const k of Object.keys(en)) assert.notEqual(pt[k], en[k], `${k} did not change language`);
    assert.equal(pt.rem, 'Comece seu jejum');
    assert.match(pt.when, /^Hoje/);
    assert.match(pt.hours, /15,5/);
    assert.equal(reminderTitle({ id: 'fast-start', title: 'My own words' }), 'My own words', 'a renamed reminder is left alone');
    assert.equal(reminderTitle({ id: 'custom-1', title: 'Start your fast' }), 'Start your fast');
    for (const s of STAGES) assert.ok(s.name && s.lead && s.range && s.points.every(Boolean));
    const ptError = F.validateTimes(5, 3, 10);
    setLang('en');
    assert.ok(ptError && F.validateTimes(5, 3, 10) && ptError !== F.validateTimes(5, 3, 10), 'validation messages are translated');
    setLang('xx');
    assert.equal(getLang(), 'en', 'unknown languages fall back to English');
  } finally { setLang('en'); }
  assert.equal(detectLang('pt-BR'), 'pt');
  assert.equal(detectLang('pt'), 'pt');
  assert.equal(detectLang('en-GB'), 'en');
  assert.equal(detectLang('es-ES'), 'en');
});

test('language: the choice is stored and survives a backup', () => {
  const d = defaults();
  assert.equal(d.settings.lang, null, 'follows the device until chosen');
  assert.equal(normalize({ settings: { lang: 'pt' } }).settings.lang, 'pt');
  assert.equal(normalize({ settings: { lang: 'en' } }).settings.lang, 'en');
  assert.equal(normalize({ settings: { lang: 'klingon' } }).settings.lang, null);
  const back = parseImport(JSON.stringify({ ...d, settings: { ...d.settings, lang: 'pt' } }));
  assert.equal(back.settings.lang, 'pt');
});

test('language: no screen text is left in one language only', () => {
  // Every call to L() must carry both languages, and no file may format dates
  // with the browser default locale instead of the app language.
  const files = ['js', 'js/lib', 'js/ui'].flatMap((dir) => readdirSync(new URL(`../${dir}/`, import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => `${dir}/${f}`));
  assert.ok(files.length >= 18);
  for (const f of files) {
    const src = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    assert.ok(!/toLocale(Date|Time)?String\(\[\]|toLocale(Date|Time)?String\(\)|toLocale(Date|Time)?String\(undefined/.test(src), `${f} formats with the default locale`);
    if (f === 'js/lib/i18n.js') continue;
    for (const m of src.matchAll(/\bL\(\s*(['`])((?:\\.|(?!\1)[^\\])*)\1\s*\)/g)) assert.fail(`${f}: L(${m[2].slice(0, 40)}) has no Portuguese`);
  }
});

test('rhythmic breathing position', () => {
  const cycle = 3600;
  assert.equal(breathAt(0, cycle, 30).breath, 1);
  assert.equal(breathAt(0, cycle, 30).inhale, true);
  assert.ok(breathAt(cycle * INHALE_SHARE * 0.999, cycle, 30).fill > 0.99);
  assert.equal(breathAt(cycle * 0.8, cycle, 30).inhale, false);
  assert.equal(breathAt(cycle * 29.5, cycle, 30).breath, 30);
  assert.equal(breathAt(cycle * 30, cycle, 30).done, true);
  // A long gap (app in background) lands on the right breath, not a drifted one.
  assert.equal(breathAt(cycle * 12 + 10, cycle, 30).breath, 13);
  assert.equal(cycleSeconds({ pace: 'slow' }), 5.2);
  assert.equal(cycleSeconds({ pace: 'custom', customCycle: 99 }), 8);
  assert.ok(estimateMs({ breaths: 30, pace: 'medium', rounds: 3, retentionTarget: 0, recoveryHold: 15, meditation: false }) > 0);
});

test('breath statistics and milestones', () => {
  const now = at(2026, 6, 10, 21);
  const ses = (d, holds) => ({ id: `s${d}`, start: at(2026, 6, d, 7), end: at(2026, 6, d, 7, 12), rounds: holds.map((s) => ({ retentionMs: s * 1000 })), breaths: 30, cycle: 3.6, meditationMs: 0, completed: true });
  const empty = breathStats([], now);
  assert.deepEqual([empty.total, empty.best, empty.avg, empty.streak.current], [0, 0, 0, 0]);
  const list = [ses(8, [40, 60, 80]), ses(9, [50, 70]), ses(10, [95])];
  const st = breathStats(list, now);
  assert.equal(st.total, 3);
  assert.equal(st.best, 95000);
  assert.equal(Math.round(st.avg), Math.round((40 + 60 + 80 + 50 + 70 + 95) / 6 * 1000));
  assert.equal(st.today, 1);
  assert.equal(st.streak.current, 3);
  const ms = milestones(list, now);
  const get = (id) => ms.find((m) => m.id === id);
  assert.ok(get('count-1').done);
  assert.equal(get('count-1').at, list[0].end);
  assert.ok(get('hold-60').done && get('hold-90').done && !get('hold-120').done);
  assert.equal(get('hold-90').at, list[2].end);
  assert.ok(get('streak-3').done && !get('streak-7').done);
  assert.ok(!get('count-10').done && get('count-10').progress === 0.3);
});

test('reminders: due detection', () => {
  const now = at(2026, 6, 10, 20, 5); // a Wednesday
  const r = { id: 'a', title: 'Start your fast', time: '20:00', days: [0, 1, 2, 3, 4, 5, 6], on: true };
  assert.equal(dueReminders([r], {}, now).length, 1);
  assert.equal(dueReminders([r], { a: dayKey(now) }, now).length, 0, 'fires once per day');
  assert.equal(dueReminders([r], { a: dayKey(addDays(now, -1)) }, now).length, 1);
  assert.equal(dueReminders([{ ...r, on: false }], {}, now).length, 0);
  assert.equal(dueReminders([{ ...r, time: '20:30' }], {}, now).length, 0, 'not yet due');
  assert.equal(dueReminders([{ ...r, time: '09:00' }], {}, now).length, 0, 'too stale');
  assert.equal(dueReminders([{ ...r, days: [new Date(now).getDay() === 0 ? 1 : 0] }], {}, now).length, 0, 'wrong weekday');
});

test('reminders: calendar export', () => {
  const now = at(2026, 6, 10, 20, 5);
  const ics = buildICS([
    { id: 'a', title: 'Start your fast', time: '20:00', days: [0, 1, 2, 3, 4, 5, 6], on: true },
    { id: 'b', title: 'Breathe, slowly; gently', time: '07:30', days: [1, 3, 5], on: true },
    { id: 'c', title: 'Off', time: '10:00', days: [1], on: false },
  ], now);
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n'));
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 2);
  assert.ok(ics.includes('DTSTART:20260610T200000'));
  assert.ok(ics.includes('RRULE:FREQ=DAILY'));
  assert.ok(ics.includes('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR'));
  assert.ok(ics.includes(String.raw`SUMMARY:Breathe\, slowly\; gently`));
  assert.equal(ics.match(/BEGIN:VALARM/g).length, 2);
});

test('data: defaults, normalisation and import', () => {
  const now = at(2026, 6, 10);
  const d = defaults(now);
  assert.deepEqual(normalize(JSON.parse(JSON.stringify(d)), now), d, 'a clean state survives a round trip');
  const messy = normalize({
    onboarded: true,
    settings: { plan: { id: 'custom', fastH: 99 }, units: 'lb', breath: { breaths: 500, pace: 'warp', voice: true }, reminders: [{ id: 'x', title: 'Bad', time: '25:99' }] },
    fasts: [{ start: 5, end: 3 }, { start: 1000, end: 1000 + 16 * HOUR, targetH: 16 }, 'junk'],
    weights: [{ ts: 1, kg: 80 }, { ts: 2, kg: 'heavy' }],
    water: { '2026-06-10': 750, nope: 5 },
    sessions: [{ start: 1, end: 2, rounds: [{ retentionMs: 61000 }, null] }],
    activeFast: { start: now - HOUR, targetH: 16 },
  }, now);
  assert.equal(messy.settings.plan.fastH, 99);
  assert.equal(messy.settings.units, 'lb');
  assert.equal(messy.settings.breath.breaths, 60);
  assert.equal(messy.settings.breath.pace, 'medium');
  assert.equal(messy.settings.breath.voice, true);
  assert.equal(messy.settings.reminders.length, 4, 'invalid reminders fall back to the defaults');
  assert.equal(messy.fasts.length, 1);
  assert.equal(messy.weights.length, 1);
  assert.deepEqual(messy.water, { '2026-06-10': 750 });
  assert.equal(messy.sessions[0].rounds.length, 1);
  assert.equal(messy.activeFast.pausedMs, 0);
  assert.throws(() => parseImport('{oops', now), /not valid JSON/);
  assert.throws(() => parseImport('{"app":"other"}', now), /not exported from Vital/);
  assert.throws(() => parseImport(JSON.stringify({ app: 'vital', version: 99 }), now), /newer version/);
  const back = parseImport(JSON.stringify({ ...d, fasts: [rec(1000, 1000 + 16 * HOUR)] }), now);
  assert.equal(back.fasts.length, 1);
});

test('clock times name the day only when it is not today', () => {
  const now = new Date(2026, 11, 2, 21, 0).getTime();
  const later = new Date(2026, 11, 2, 23, 30).getTime();
  const next = new Date(2026, 11, 3, 5, 9).getTime();
  assert.equal(fmtClockDay(later, now), fmtClock(later));
  assert.equal(fmtClockDay(next, now), `tomorrow, ${fmtClock(next)}`);
});
