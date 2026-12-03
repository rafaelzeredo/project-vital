import * as store from '../store.js';
import { $, $$, act, icon, ring, setRing, esc, toast, sheet, confirmSheet, seg, barChart, lineChart, stepper, steps } from './kit.js';
import { HOUR, dayKey, addDays, addMonths, startOfDay, monthGrid, weekdayLabels, fmtHMS, fmtDur, fmtClock, fmtClockDay, fmtWhen, fmtWhenLower, fmtDay, fmtHours, toLocalInput, fromLocalInput } from '../lib/time.js';
import * as F from '../lib/fasting.js';
import { STAGES, stageAt } from '../lib/stages.js';

let root = null, sub = '';
let viewMonth = null;       // first day of the month shown in the calendar
let selectedDay = null;     // day key filtered in history, or null
let insightMode = 'daily';
let lastKey = '';

// ---------------------------------------------------------------- shared actions

export function startFastNow() {
  const s = store.get();
  if (s.activeFast) return;
  store.update((st) => { st.activeFast = F.startFast(Date.now(), st.settings.plan); });
  toast(`Fast started. Goal: ${fmtHours(s.settings.plan.fastH)} hours`);
}

export function addWater(glasses) {
  store.update((st) => {
    const k = dayKey(Date.now());
    st.water[k] = Math.max(0, (st.water[k] || 0) + glasses * st.settings.glassMl);
  });
}

function stageSegments(targetH) {
  return STAGES.filter((s) => s.from < targetH).map((s) => ({ share: (Math.min(s.to, targetH) - s.from) / targetH, color: s.color }));
}

// ---------------------------------------------------------------- timer

function timerView(s, now) {
  const a = s.activeFast, plan = s.settings.plan, label = F.planLabel(plan);
  let dial, below;

  if (a) {
    const el = F.elapsedMs(a, now), target = a.targetH * HOUR, st = stageAt(el / HOUR);
    const done = el >= target;
    lastKey = `a|${st.id}|${done}|${!!a.pausedAt}`;
    dial = `<div class="dial" id="dial">${ring({ progress: el / target, segments: stageSegments(a.targetH), width: 7 })}
      <div class="core">
        <div class="state"><i class="dot ${a.pausedAt ? '' : 'pulse-dot'}" style="--c:${st.color}"></i>${a.pausedAt ? 'Paused' : 'Fasting'}</div>
        <div class="clock num" id="clock">${fmtHMS(el)}</div>
        <div class="goal" id="goal">${done ? `Goal reached, <b>${fmtDur(el - target)}</b> over` : `<b>${fmtDur(target - el)}</b> to go`}</div>
      </div></div>`;
    below = `
      <div class="linear" aria-label="Fasting progress">
        <div class="bar"><div class="eat" style="width:${Math.max(0, (24 - a.targetH) / 24) * 100}%"></div><div class="fill" id="lin" style="width:${Math.min(1, el / (24 * HOUR)) * 100}%"></div></div>
        <div class="ends">
          <button data-act="fast-edit-start" aria-label="Change start time">Started<b>${esc(fmtWhen(a.start, now))} ${icon('edit', 14)}</b></button>
          <div>Goal, ${fmtHours(a.targetH)} h<b id="goal-at">${esc(fmtWhen(F.goalTime(a, now), now))}</b></div>
        </div>
      </div>
      <a class="stage-link" href="#/body" style="--c:${st.color};text-decoration:none">
        <i class="dot" style="--c:${st.color};width:10px;height:10px"></i>
        <span class="grow"><span class="t">${esc(st.name)}</span><div class="d">Typical around this point. ${esc(st.range)}</div></span>${icon('right', 18)}
      </a>
      <div class="actions btn-row">
        ${a.pausedAt ? `<button class="btn ghost" data-act="fast-resume">${icon('play', 18)} Resume</button>` : `<button class="btn ghost" data-act="fast-pause">${icon('pause', 18)} Pause</button>`}
        <button class="btn" data-act="fast-end">End fast</button>
      </div>`;
  } else {
    const win = F.eatingWindow(s.lastFastEnd, plan, now);
    const last = F.sortRecords(s.fasts)[0];
    if (win && win.open) {
      lastKey = 'eat';
      dial = `<div class="dial" id="dial">${ring({ progress: win.since / win.length, colors: ['#8EA2FF', '#6FD3C7'], width: 7 })}
        <div class="core"><div class="state"><i class="dot" style="--c:var(--tide)"></i>Eating window</div>
        <div class="clock num" id="clock">${fmtHMS(win.remaining)}</div>
        <div class="goal">closes ${dayKey(win.closesAt) === dayKey(now) ? 'at ' : ''}<b>${fmtClockDay(win.closesAt, now)}</b></div></div></div>`;
    } else {
      lastKey = 'idle';
      dial = `<div class="dial" id="dial">${ring({ progress: 0, segments: stageSegments(plan.fastH), width: 7, dim: true })}
        <div class="core"><div class="state">Not fasting</div>
        <div class="clock serif" style="font-weight:400;letter-spacing:0">${esc(label)}</div>
        <div class="goal"><b>${fmtHours(plan.fastH)} h</b> fast, ${fmtHours(24 - plan.fastH)} h to eat</div></div></div>`;
    }
    below = `
      <div class="actions"><button class="btn wide" data-act="fast-start">Start ${esc(label)} fast</button></div>
      <p class="small muted center" style="margin-top:14px">${last ? `Last fast: ${fmtDur(F.recordDuration(last))}, ended ${esc(fmtWhenLower(last.end, now))}.` : 'Start the timer when you finish your last meal. You can correct the time afterwards.'}</p>`;
  }

  const k = dayKey(now), ml = s.water[k] || 0, goal = s.settings.waterGoalMl;
  const glasses = Math.ceil(goal / s.settings.glassMl), filled = Math.floor(ml / s.settings.glassMl);
  return `${dial}${below}
    <section class="section">
      <div class="panel">
        <div class="water">
          <div style="flex:1"><div class="h3">Water today</div><div class="muted small num">${ml} of ${goal} ml</div></div>
          <button class="icon-btn" data-act="water-minus" aria-label="Remove a glass" ${ml <= 0 ? 'disabled style="opacity:.35"' : ''}>${icon('minus', 18)}</button>
          <button class="btn small" data-act="water-plus" style="--accent:var(--sky);--accent-2:var(--tide);--on-accent:#0e1b22">${icon('plus', 16)} Glass</button>
        </div>
        <div class="water"><div class="glasses" aria-hidden="true">${Array.from({ length: Math.min(24, Math.max(glasses, filled)) }, (_, i) => `<i class="${i < filled ? 'on' : ''}"></i>`).join('')}</div></div>
      </div>
    </section>`;
}

// ---------------------------------------------------------------- history

function recordRow(r, now) {
  const met = F.goalMet(r);
  return `<button class="row" data-act="fast-edit" data-id="${esc(r.id)}">
    <span class="badge ${met ? '' : 'off'}" style="--c:var(--ember)">${icon(met ? 'check' : 'timer', 18)}</span>
    <span class="grow"><span class="t num">${fmtDur(F.recordDuration(r))}</span><div class="d">${esc(fmtWhen(r.start, now))} to ${esc(fmtWhen(r.end, now))}</div></span>
    <span class="end">${met ? 'Goal met' : `of ${fmtHours(r.targetH)} h`} ${icon('right', 16)}</span></button>`;
}

function historyView(s, now) {
  if (viewMonth === null) viewMonth = new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1).getTime();
  const vm = new Date(viewMonth);
  const map = F.byEndDay(s.fasts);
  const today = dayKey(now), todayStart = startOfDay(now);
  const grid = monthGrid(vm.getFullYear(), vm.getMonth(), s.settings.weekStart).flat().map((c) => {
    const rs = map.get(c.key) || [];
    if (!c.inMonth) return '<span class="day out" aria-hidden="true"></span>';
    const cls = ['day', c.ts > todayStart && 'future', rs.some(F.goalMet) ? 'met' : rs.length ? 'part' : '', c.key === today && 'today', c.key === selectedDay && 'sel'].filter(Boolean).join(' ');
    const lbl = `${fmtDay(c.ts, { day: 'numeric', month: 'long' })}${rs.length ? `, ${rs.length} ${rs.length === 1 ? 'fast' : 'fasts'}` : ''}`;
    return `<button class="${cls}" data-act="cal-day" data-k="${c.key}" aria-label="${esc(lbl)}">${c.day}</button>`;
  }).join('');

  const monthEnd = addMonths(viewMonth, 1);
  let list = F.sortRecords(s.fasts);
  let heading;
  if (selectedDay) { list = list.filter((r) => dayKey(r.end) === selectedDay); heading = fmtDay(F_parse(selectedDay), { weekday: 'long', day: 'numeric', month: 'long' }); }
  else { list = list.filter((r) => r.end >= viewMonth && r.end < monthEnd); heading = 'Fasts this month'; }
  const isThisMonth = dayKey(viewMonth) === dayKey(new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1).getTime());

  return `
    <div class="cal-head">
      <button class="icon-btn" data-act="cal-prev" aria-label="Previous month">${icon('left', 20)}</button>
      <div class="h2">${vm.toLocaleDateString([], { month: 'long', year: 'numeric' })}</div>
      <button class="icon-btn" data-act="cal-next" aria-label="Next month" ${isThisMonth ? 'disabled style="opacity:.3"' : ''}>${icon('right', 20)}</button>
    </div>
    <div class="cal">${weekdayLabels(s.settings.weekStart).map((w) => `<div class="wd">${w}</div>`).join('')}${grid}</div>
    <div class="legend"><span><i class="dot" style="--c:var(--ember)"></i>Goal met</span><span><i class="dot" style="background:none;box-shadow:inset 0 0 0 1.5px var(--ember)"></i>Fasted, under goal</span></div>

    <section class="section">
      <div class="spread" style="margin-bottom:14px"><h2 class="h2">${esc(heading)}</h2>${selectedDay ? `<button class="btn quiet small" data-act="cal-clear">Show month</button>` : ''}</div>
      ${list.length ? `<div class="rows">${list.map((r) => recordRow(r, now)).join('')}</div>` : `<div class="empty">${icon('calendar', 34)}<div class="h3">${s.fasts.length ? 'No fasts here' : 'Your fasts will appear here'}</div><p>${s.fasts.length ? 'Nothing was recorded for this period.' : 'Finish a fast with the timer, or add one you already did.'}</p></div>`}
      <button class="btn ghost wide" data-act="fast-add" style="margin-top:14px">${icon('plus', 18)} Add a past fast</button>
    </section>`;
}
const F_parse = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };

// ---------------------------------------------------------------- insights

function insightsView(s, now) {
  const ws = s.settings.weekStart;
  const series = insightMode === 'weekly' ? F.weeklySeries(s.fasts, now, 8, ws) : insightMode === 'monthly' ? F.monthlySeries(s.fasts, now, 6) : F.dailySeries(s.fasts, now, 7);
  const [from, to] = F.rangeFor(insightMode, now, ws);
  const sum = F.summary(F.inRange(s.fasts, from, to));
  const streak = F.fastStreaks(s.fasts, now);
  const cons = F.consistency(s.fasts, now, 30);
  const all = F.summary(s.fasts);
  const span = { daily: 'last 7 days', weekly: 'last 8 weeks', monthly: 'last 6 months' }[insightMode];
  if (!s.fasts.length) {
    return `<div class="empty">${icon('chart', 34)}<div class="h3">No insights yet</div><p>Complete your first fast and your averages, totals and streaks will build up here.</p><a class="btn small" href="#/fast">Open the timer</a></div>`;
  }
  return `
    ${seg('insight', [['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly']], insightMode, 'small')}
    <div class="panel">
      <div class="spread" style="margin-bottom:8px"><div class="h3">Hours fasted</div><div class="small muted">${span}</div></div>
      ${barChart(series.map((d) => ({ label: d.label, value: d.hours })), { target: insightMode === 'daily' ? s.settings.plan.fastH : 0, label: `Hours fasted, ${span}` })}
    </div>
    <div class="stats" style="margin-top:14px">
      <div class="stat"><b>${fmtHours(sum.avgH)}<small>h</small></b><span>Average fast</span></div>
      <div class="stat"><b>${fmtHours(sum.totalH)}<small>h</small></b><span>Total fasting hours</span></div>
      <div class="stat"><b>${sum.count}</b><span>Fasts completed</span></div>
      <div class="stat"><b>${fmtHours(sum.longestH)}<small>h</small></b><span>Longest fast</span></div>
    </div>
    <section class="section">
      <h2 class="h2">Consistency</h2>
      <div class="stats three">
        <div class="stat"><b>${streak.current}</b><span>Current streak, days</span></div>
        <div class="stat"><b>${streak.best}</b><span>Best streak, days</span></div>
        <div class="stat"><b>${Math.round(cons.rate * 100)}<small>%</small></b><span>Goal days, last ${cons.span}</span></div>
      </div>
      <p class="small muted" style="margin-top:12px">A day counts when a fast that reached its goal ended on it. All time: ${all.count} ${all.count === 1 ? 'fast' : 'fasts'}, ${fmtHours(all.totalH)} hours, ${Math.round(all.goalRate * 100)}% reached their goal.</p>
    </section>`;
}

// ---------------------------------------------------------------- log (weight and water)

function logView(s, now) {
  const unit = s.settings.units;
  const sorted = [...s.weights].sort((a, b) => a.ts - b.ts);
  const trend = F.weightTrend(s.weights);
  const disp = (kg) => F.toDisplayWeight(kg, unit).toFixed(1);
  const change = trend ? F.toDisplayWeight(trend.change, unit) : 0;
  const waterSeries = Array.from({ length: 7 }, (_, i) => { const ts = addDays(startOfDay(now), i - 6); return { label: new Date(ts).toLocaleDateString([], { weekday: 'narrow' }), value: (s.water[dayKey(ts)] || 0) / 1000 }; });
  return `
    <h2 class="h2" style="margin-bottom:14px">Weight</h2>
    <div class="panel">
      <form id="weight-form" class="spread" style="align-items:flex-end">
        <label class="field" style="flex:1"><span>Today’s weight, ${unit}</span>
          <input class="input num" id="weight-in" inputmode="decimal" autocomplete="off" placeholder="${trend ? disp(trend.latest.kg) : unit === 'kg' ? '70.0' : '154.0'}" aria-describedby="weight-err"></label>
        <button class="btn" type="submit">Save</button>
      </form>
      <div class="error" id="weight-err" role="alert"></div>
      ${sorted.length ? `
        <div class="stats three" style="margin:6px 0 16px">
          <div class="stat"><b>${disp(trend.latest.kg)}</b><span>Latest, ${unit}</span></div>
          <div class="stat"><b>${disp(trend.first.kg)}</b><span>First, ${unit}</span></div>
          <div class="stat"><b>${change > 0 ? '+' : ''}${change.toFixed(1)}</b><span>Change, ${unit}</span></div>
        </div>
        ${lineChart(sorted.map((w) => ({ x: w.ts, y: F.toDisplayWeight(w.kg, unit), label: fmtDay(w.ts, { day: 'numeric', month: 'short' }) })), { label: 'Weight history', fmt: (v) => v.toFixed(1) })}`
      : `<p class="small muted">Log your weight now and then to see the trend. Daily swings of a kilo or two are normal and mostly water.</p>`}
    </div>
    ${sorted.length ? `<div class="rows" style="margin-top:14px">${[...sorted].reverse().slice(0, 30).map((w) => `<div class="row"><span class="grow"><span class="t num">${disp(w.kg)} ${unit}</span><div class="d">${esc(fmtWhen(w.ts, now))}</div></span><button class="icon-btn" data-act="weight-del" data-id="${esc(w.id)}" aria-label="Delete entry">${icon('trash', 18)}</button></div>`).join('')}</div>` : ''}

    <section class="section">
      <h2 class="h2">Water</h2>
      <div class="panel">
        <div class="spread" style="margin-bottom:8px"><div class="h3">Litres per day</div><div class="small muted">last 7 days</div></div>
        ${barChart(waterSeries, { colors: ['#6FD3C7', '#8EA2FF'], target: s.settings.waterGoalMl / 1000, unit: 'l', label: 'Water, last 7 days' })}
        <hr class="rule">
        <div class="spread"><div><div class="h3">Daily goal</div><div class="small muted">Adjust to what suits you</div></div>${stepper('water-goal', `${s.settings.waterGoalMl} ml`)}</div>
        <div class="spread" style="margin-top:14px"><div><div class="h3">Glass size</div></div>${stepper('glass', `${s.settings.glassMl} ml`)}</div>
      </div>
    </section>`;
}

// ---------------------------------------------------------------- render

const TABS = [['', 'Timer'], ['history', 'History'], ['insights', 'Insights'], ['log', 'Log']];

function render(el, subRoute = '') {
  root = el; sub = TABS.some(([v]) => v === subRoute) ? subRoute : '';
  const s = store.get(), now = Date.now();
  const content = sub === 'history' ? historyView(s, now) : sub === 'insights' ? insightsView(s, now) : sub === 'log' ? logView(s, now) : timerView(s, now);
  el.innerHTML = `
    <header class="head">
      <div><h1>Fasting</h1></div>
      <div style="display:flex;gap:8px"><button class="chip" style="min-height:42px;padding:0 16px" data-act="plan-open" aria-label="Change fasting plan">${esc(F.planLabel(s.settings.plan))} plan</button>
      <button class="icon-btn" data-act="settings" aria-label="Settings">${icon('gear')}</button></div>
    </header>
    <div class="seg" role="tablist">${TABS.map(([v, l]) => `<button role="tab" aria-selected="${v === sub}" data-act="fast-tab" data-v="${v}">${l}</button>`).join('')}</div>
    <div id="fast-body">${content}</div>`;
  const form = $('#weight-form', el);
  if (form) form.addEventListener('submit', saveWeight);
}

function tick() {
  if (!root || !root.isConnected || sub !== '') return;
  const s = store.get(), now = Date.now(), a = s.activeFast;
  if (a) {
    const el = F.elapsedMs(a, now), target = a.targetH * HOUR, st = stageAt(el / HOUR);
    if (lastKey !== `a|${st.id}|${el >= target}|${!!a.pausedAt}`) return render(root, sub);
    $('#clock', root).textContent = fmtHMS(el);
    $('#goal', root).innerHTML = el >= target ? `Goal reached, <b>${fmtDur(el - target)}</b> over` : `<b>${fmtDur(target - el)}</b> to go`;
    setRing($('#dial svg', root), el / target);
    $('#lin', root).style.width = `${Math.min(1, el / (24 * HOUR)) * 100}%`;
    if (a.pausedAt) $('#goal-at', root).textContent = fmtWhen(F.goalTime(a, now), now);
  } else {
    const win = F.eatingWindow(s.lastFastEnd, s.settings.plan, now);
    const key = win && win.open ? 'eat' : 'idle';
    if (key !== lastKey) return render(root, sub);
    if (key === 'eat') { $('#clock', root).textContent = fmtHMS(win.remaining); setRing($('#dial svg', root), win.since / win.length); }
  }
}

// ---------------------------------------------------------------- actions

act('fast-tab', (t) => { location.hash = `#/fast${t.dataset.v ? '/' + t.dataset.v : ''}`; });
act('fast-start', () => startFastNow());
act('fast-pause', () => { store.update((s) => { s.activeFast = F.pauseFast(s.activeFast, Date.now()); }); toast('Fast paused. The clock is stopped.'); });
act('fast-resume', () => { store.update((s) => { s.activeFast = F.resumeFast(s.activeFast, Date.now()); }); toast('Fast resumed'); });

act('fast-end', () => {
  const a = store.get().activeFast;
  if (!a) return;
  const now = Date.now(), el = F.elapsedMs(a, now), met = el >= a.targetH * HOUR;
  sheet({
    title: 'End this fast?',
    body: `<p class="muted">You have fasted for <b style="color:var(--moon)">${fmtDur(el)}</b>${met ? `, past your ${fmtHours(a.targetH)}-hour goal.` : ` of your ${fmtHours(a.targetH)}-hour goal. Stopping early is always fine.`}</p>
      <div class="stack" style="margin-top:22px">
        <button class="btn wide" data-do="save">End and save</button>
        <button class="btn ghost wide" data-close>Keep fasting</button>
        <button class="btn quiet wide" data-do="discard">End without saving</button>
      </div>`,
    onMount: (el2, close) => el2.addEventListener('click', (e) => {
      const d = e.target.closest('[data-do]')?.dataset.do;
      if (!d) return;
      const end = Date.now();
      close();
      store.update((s) => {
        if (!s.activeFast) return;
        if (d === 'save') { const rec = F.finishFast(s.activeFast, end); s.fasts.push(rec); s.lastFastEnd = end; }
        s.activeFast = null;
      });
      toast(d === 'save' ? `Fast saved: ${fmtDur(el)}` : 'Fast ended, not saved');
    }),
  });
});

act('fast-edit-start', () => {
  const a = store.get().activeFast;
  if (!a) return;
  sheet({
    title: 'When did you start?',
    body: `<label class="field"><span>Start of this fast</span><input class="input" type="datetime-local" id="es-in" value="${toLocalInput(a.start)}" max="${toLocalInput(Date.now())}"></label>
      <div class="error" id="es-err" role="alert"></div>
      <button class="btn wide" id="es-save">Save start time</button>`,
    onMount: (el, close) => $('#es-save', el).addEventListener('click', () => {
      const start = fromLocalInput($('#es-in', el).value);
      const err = F.validateStart(start, Date.now(), store.get().fasts);
      if (err) { $('#es-err', el).textContent = err; return; }
      close();
      store.update((s) => { s.activeFast = { ...s.activeFast, start, pausedMs: 0, pausedAt: s.activeFast.pausedAt && s.activeFast.pausedAt > start ? s.activeFast.pausedAt : null, goalNotified: false }; });
      toast('Start time updated');
    }),
  });
});

function recordForm(r, isNew) {
  const now = Date.now();
  sheet({
    title: isNew ? 'Add a past fast' : 'Edit fast',
    body: `<div class="stack">
        <label class="field"><span>Started</span><input class="input" type="datetime-local" id="rf-start" value="${toLocalInput(r.start)}" max="${toLocalInput(now)}"></label>
        <label class="field"><span>Ended</span><input class="input" type="datetime-local" id="rf-end" value="${toLocalInput(r.end)}" max="${toLocalInput(now)}"></label>
        <label class="field"><span>Goal for this fast, hours</span><input class="input num" id="rf-goal" inputmode="decimal" value="${fmtHours(r.targetH)}"></label>
      </div>
      <p class="small muted" id="rf-len" style="margin-top:12px"></p>
      <div class="error" id="rf-err" role="alert"></div>
      <div class="stack"><button class="btn wide" id="rf-save">${isNew ? 'Add fast' : 'Save changes'}</button>
      ${isNew ? '' : '<button class="btn danger wide" id="rf-del">Delete this fast</button>'}</div>`,
    onMount: (el, close) => {
      const read = () => ({ start: fromLocalInput($('#rf-start', el).value), end: fromLocalInput($('#rf-end', el).value), goal: Number($('#rf-goal', el).value.replace(',', '.')) });
      const showLen = () => { const v = read(); $('#rf-len', el).textContent = v.end > v.start ? `Length: ${fmtDur(v.end - v.start - (isNew ? 0 : Math.min(r.pausedMs || 0, v.end - v.start)))}` : ''; };
      showLen();
      el.addEventListener('input', showLen);
      $('#rf-save', el).addEventListener('click', () => {
        const v = read();
        let err = F.validateTimes(v.start, v.end, Date.now(), store.get().fasts, r.id);
        const a = store.get().activeFast;
        if (!err && a && v.end > a.start) err = 'These times overlap the fast in progress.';
        if (!err && !(v.goal >= 1 && v.goal <= F.MAX_FAST_H)) err = `The goal must be between 1 and ${F.MAX_FAST_H} hours.`;
        if (err) { $('#rf-err', el).textContent = err; return; }
        close();
        store.update((s) => {
          const next = { id: r.id, start: v.start, end: v.end, pausedMs: isNew ? 0 : Math.min(r.pausedMs || 0, v.end - v.start), targetH: F.clampFastHours(v.goal), planId: r.planId };
          const i = s.fasts.findIndex((x) => x.id === r.id);
          if (i >= 0) s.fasts[i] = next; else s.fasts.push(next);
          const latest = Math.max(...s.fasts.map((x) => x.end));
          s.lastFastEnd = s.fasts.length ? latest : null;
        });
        toast(isNew ? 'Fast added' : 'Fast updated');
      });
      $('#rf-del', el)?.addEventListener('click', async () => {
        close();
        if (!(await confirmSheet({ title: 'Delete this fast?', text: 'It will be removed from your history and statistics. This cannot be undone.', confirm: 'Delete', danger: true }))) return;
        store.update((s) => { s.fasts = s.fasts.filter((x) => x.id !== r.id); s.lastFastEnd = s.fasts.length ? Math.max(...s.fasts.map((x) => x.end)) : null; });
        toast('Fast deleted');
      });
    },
  });
}

act('fast-edit', (t) => { const r = store.get().fasts.find((x) => x.id === t.dataset.id); if (r) recordForm(r, false); });
act('fast-add', () => {
  const s = store.get(), now = Date.now();
  let end = selectedDay && selectedDay !== dayKey(now) ? F_parse(selectedDay) + 12 * HOUR : now - HOUR;
  end = Math.floor(end / 60000) * 60000;
  recordForm({ id: F.newId(now), start: end - s.settings.plan.fastH * HOUR, end, pausedMs: 0, targetH: s.settings.plan.fastH, planId: s.settings.plan.id }, true);
});

act('cal-prev', () => { viewMonth = addMonths(viewMonth, -1); selectedDay = null; render(root, sub); });
act('cal-next', () => { viewMonth = addMonths(viewMonth, 1); selectedDay = null; render(root, sub); });
act('cal-day', (t) => { selectedDay = selectedDay === t.dataset.k ? null : t.dataset.k; render(root, sub); });
act('cal-clear', () => { selectedDay = null; render(root, sub); });
act('seg:insight', (t) => { insightMode = t.dataset.v; render(root, sub); });

act('water-plus', () => addWater(1));
act('water-minus', () => addWater(-1));
steps['water-goal'] = (d) => store.update((s) => { s.settings.waterGoalMl = Math.min(6000, Math.max(500, s.settings.waterGoalMl + d * 250)); });
steps.glass = (d) => store.update((s) => { s.settings.glassMl = Math.min(1000, Math.max(100, s.settings.glassMl + d * 50)); });

function saveWeight(e) {
  e.preventDefault();
  const unit = store.get().settings.units;
  const v = Number($('#weight-in', root).value.replace(',', '.'));
  const kg = F.fromDisplayWeight(v, unit);
  if (!Number.isFinite(v) || kg < 25 || kg > 350) { $('#weight-err', root).textContent = `Enter a weight in ${unit}, for example ${unit === 'kg' ? '70.5' : '155.5'}.`; return; }
  const now = Date.now();
  store.update((s) => {
    s.weights = s.weights.filter((w) => dayKey(w.ts) !== dayKey(now)); // one entry per day
    s.weights.push({ id: F.newId(now), ts: now, kg });
  });
  toast('Weight saved');
}
act('weight-del', async (t) => {
  if (!(await confirmSheet({ title: 'Delete this entry?', text: 'The weight entry will be removed from your history.', confirm: 'Delete', danger: true }))) return;
  store.update((s) => { s.weights = s.weights.filter((w) => w.id !== t.dataset.id); });
});

// Plan picker --------------------------------------------------------------
export function openPlans() {
  const draw = (el) => {
    const plan = store.get().settings.plan;
    const custom = !F.PRESETS.some((p) => p.id === plan.id);
    el.innerHTML = `
      <div role="radiogroup" aria-label="Fasting plan">
      ${F.PRESETS.map((p) => `<button class="plan" role="radio" aria-checked="${p.id === plan.id}" data-plan="${p.id}"><span class="name">${p.name}</span><span class="note">${esc(p.note)}</span><span class="tick">${icon('check', 14)}</span></button>`).join('')}
      <button class="plan" role="radio" aria-checked="${custom}" data-plan="custom"><span class="name">Custom</span><span class="note">${custom ? `${fmtHours(plan.fastH)} hours fasting, ${fmtHours(24 - plan.fastH)} hours to eat.` : 'Choose your own number of fasting hours.'}</span><span class="tick">${icon('check', 14)}</span></button>
      </div>
      ${custom ? `<div class="panel tight" style="margin-top:10px"><div class="spread"><div class="h3">Fasting hours</div><output class="num" id="cp-out">${fmtHours(plan.fastH)} h</output></div>
        <input type="range" id="cp-range" min="1" max="${F.MAX_FAST_H}" step="0.5" value="${plan.fastH}" aria-label="Fasting hours"></div>` : ''}
      <div class="notice" style="margin-top:16px">Longer is not better. Pick the gentlest schedule you can keep comfortably, and stop any fast if you feel unwell. Vital does not offer fasts beyond 24 hours.</div>`;
    $('#cp-range', el)?.addEventListener('input', (e) => { $('#cp-out', el).textContent = `${fmtHours(Number(e.target.value))} h`; });
    $('#cp-range', el)?.addEventListener('change', (e) => { setPlan({ id: 'custom', fastH: F.clampFastHours(Number(e.target.value)) }); draw(el); });
  };
  const setPlan = (plan) => store.update((s) => {
    s.settings.plan = plan;
    if (s.activeFast) s.activeFast = { ...s.activeFast, targetH: plan.fastH, planId: plan.id, goalNotified: false };
  });
  sheet({
    title: 'Fasting plan',
    body: '<div id="plans"></div>',
    onMount: (el) => {
      const host = $('#plans', el);
      draw(host);
      host.addEventListener('click', (e) => {
        const id = e.target.closest('[data-plan]')?.dataset.plan;
        if (!id) return;
        const preset = F.PRESETS.find((p) => p.id === id);
        const cur = store.get().settings.plan;
        setPlan(preset ? { id: preset.id, fastH: preset.fastH } : { id: 'custom', fastH: cur.fastH });
        draw(host);
        if (store.get().activeFast) toast(`Goal for this fast is now ${fmtHours(store.get().settings.plan.fastH)} hours`);
      });
    },
  });
}
act('plan-open', () => openPlans());

export default { render, tick };
