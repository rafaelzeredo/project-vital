import * as store from '../store.js';
import { $, act, icon, ring, setRing, esc, toast } from './kit.js';
import { HOUR, dayKey, addDays, startOfWeek, fmtHMS, fmtDur, fmtClock, fmtWhenLower, fmtClockDay, fmtMS, fmtHours } from '../lib/time.js';
import * as F from '../lib/fasting.js';
import { STAGES, stageIndexAt } from '../lib/stages.js';
import { breathStats, estimateMs } from '../lib/breath.js';
import { startSession } from './session.js';
import { startFastNow, addWater } from './fast.js';

let root = null;
let lastStage = -1;

const greeting = (now) => {
  const h = new Date(now).getHours();
  return h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;

function stageStrip(hours, targetH) {
  const idx = stageIndexAt(hours);
  const shown = STAGES.filter((s) => s.from < Math.max(targetH, hours + 0.01));
  return `<div class="stage-strip" aria-hidden="true">${shown.map((s) => {
    const i = STAGES.indexOf(s);
    return `<i class="${i < idx ? 'past' : i === idx ? 'now' : ''}" style="--c:${s.color};--w:${Math.min(s.to, Math.max(targetH, hours)) - s.from}"></i>`;
  }).join('')}</div>`;
}

function fastingHero(s, now) {
  const a = s.activeFast;
  if (a) {
    const el = F.elapsedMs(a, now), target = a.targetH * HOUR, hours = el / HOUR;
    const stage = STAGES[stageIndexAt(hours)];
    lastStage = stageIndexAt(hours);
    return `<div class="today-hero">
      <a href="#/fast" class="top" style="text-decoration:none">
        <div style="flex:1;min-width:0">
          <div class="label"><i class="dot ${a.pausedAt ? '' : 'pulse-dot'}" style="--c:var(--ember)"></i>${a.pausedAt ? 'Fast paused' : 'Fasting'}</div>
          <div class="time num" id="th-time">${fmtHMS(el)}</div>
          <div class="of" id="th-of">${el >= target ? `Goal of ${fmtHours(a.targetH)} h reached` : `of ${fmtHours(a.targetH)} h, goal ${fmtWhenLower(F.goalTime(a, now), now)}`}</div>
        </div>
        <div style="width:86px;flex:none" id="th-ring">${ring({ progress: el / target, width: 10 })}</div>
      </a>
      ${stageStrip(hours, a.targetH)}
      <a href="#/body" class="stage-now" style="text-decoration:none">
        <span><span class="muted">Typical stage now:</span> <b>${esc(stage.name)}</b></span>${icon('right', 18)}
      </a>
    </div>`;
  }
  const win = F.eatingWindow(s.lastFastEnd, s.settings.plan, now);
  const label = F.planLabel(s.settings.plan);
  if (win && win.open) {
    return `<div class="today-hero">
      <a href="#/fast" class="top" style="text-decoration:none"><div style="flex:1">
        <div class="label"><i class="dot" style="--c:var(--tide)"></i>Eating window</div>
        <div class="idle"><span id="th-eat">${fmtDur(win.remaining)}</span> left</div>
        <div class="of">Closes ${dayKey(win.closesAt) === dayKey(now) ? 'at ' : ''}${fmtClockDay(win.closesAt, now)}. Your next ${esc(label)} fast starts then.</div>
      </div></a>
      <div style="margin-top:18px"><button class="btn small" data-act="today-start-fast">Start fasting now</button></div>
    </div>`;
  }
  return `<div class="today-hero">
    <div class="label">Not fasting</div>
    <div class="idle">${s.fasts.length ? 'Ready for your next fast' : 'Ready when you are'}</div>
    <div class="of">${s.fasts.length ? `Your plan is ${esc(label)}: ${fmtHours(s.settings.plan.fastH)} hours of fasting.` : `Your plan is ${esc(label)}. Start the timer after your last meal.`}</div>
    <div style="margin-top:18px"><button class="btn small" data-act="today-start-fast">Start ${esc(label)} fast</button></div>
  </div>`;
}

function render(el) {
  root = el;
  const s = store.get(), now = Date.now();
  const b = s.settings.breath;
  const bs = breathStats(s.sessions, now);
  const fs = F.fastStreaks(s.fasts, now);
  const todayKey = dayKey(now);
  const waterMl = s.water[todayKey] || 0;
  const fastedToday = s.fasts.filter((r) => dayKey(r.end) === todayKey).reduce((t, r) => t + F.recordDuration(r), 0);
  const [from, to] = F.rangeFor('daily', now);
  const week7 = F.summary(F.inRange(s.fasts, from, to));

  const ws = startOfWeek(now, s.settings.weekStart);
  const fastDays = new Set(s.fasts.filter(F.goalMet).map((r) => dayKey(r.end)));
  const breathDays = new Set(s.sessions.map((x) => dayKey(x.end)));
  const week = Array.from({ length: 7 }, (_, i) => {
    const ts = addDays(ws, i), k = dayKey(ts), d = new Date(ts);
    return `<div class="d ${k === todayKey ? 'today' : ''}"><span>${d.toLocaleDateString([], { weekday: 'narrow' })}</span><span class="n">${d.getDate()}</span>
      <span class="marks"><i class="f ${fastDays.has(k) ? 'on' : ''}"></i><i class="b ${breathDays.has(k) ? 'on' : ''}"></i></span></div>`;
  }).join('');

  const showTip = isIOS() && !isStandalone() && !s.installTipDismissed;

  el.innerHTML = `
    <header class="head">
      <div><h1>${greeting(now)}</h1><p class="sub">${new Date(now).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}</p></div>
      <button class="icon-btn" data-act="settings" aria-label="Settings">${icon('gear')}</button>
    </header>

    ${fastingHero(s, now)}

    <div class="breath-card">
      <div class="orb" aria-hidden="true"></div>
      <div style="flex:1;min-width:0">
        <div class="title">Breathe</div>
        <div class="small muted">${b.rounds} ${b.rounds === 1 ? 'round' : 'rounds'}, about ${Math.round(estimateMs(b) / 60000)} min</div>
        <div class="small" style="margin-top:2px">${bs.today ? `${bs.today} ${bs.today === 1 ? 'session' : 'sessions'} today` : 'None yet today'}</div>
      </div>
      <button class="btn small" data-act="today-breathe" style="--accent:var(--tide);--accent-2:var(--sky);--on-accent:#0e1b22">${bs.today ? 'Again' : 'Start'}</button>
    </div>

    ${showTip ? `<div class="tip section" style="margin-top:14px">${icon('share', 22)}<div class="grow"><b>Keep Vital on your Home Screen</b><div class="muted small" style="margin-top:3px">Tap the Share button in Safari, then “Add to Home Screen”. It opens full screen and keeps your data safely stored.</div></div><button class="icon-btn" data-act="tip-dismiss" aria-label="Dismiss" style="width:34px;height:34px">${icon('close', 16)}</button></div>` : ''}

    <section class="section">
      <h2 class="h2">Today</h2>
      <div class="rows">
        <a class="row" href="#/fast/history" style="text-decoration:none"><span class="badge" style="--c:var(--ember)">${icon('fast', 18)}</span>
          <span class="grow"><span class="t">Fasting</span><div class="d">${fastedToday ? `${fmtDur(fastedToday)} completed today` : s.activeFast ? 'In progress' : 'Nothing completed yet'}</div></span>
          <span class="end">${icon('right', 16)}</span></a>
        <div class="row"><span class="badge" style="--c:var(--sky)">${icon('drop', 18)}</span>
          <span class="grow"><span class="t">Water</span><div class="d num">${waterMl} of ${s.settings.waterGoalMl} ml</div></span>
          <button class="btn ghost small" data-act="today-water" aria-label="Add a glass of water">${icon('plus', 16)} ${s.settings.glassMl} ml</button></div>
        <a class="row" href="#/breathe/history" style="text-decoration:none"><span class="badge" style="--c:var(--tide)">${icon('breathe', 18)}</span>
          <span class="grow"><span class="t">Breathing</span><div class="d">${bs.today ? `${bs.today} ${bs.today === 1 ? 'session' : 'sessions'} completed` : 'No sessions yet'}</div></span>
          <span class="end">${icon('right', 16)}</span></a>
      </div>
    </section>

    <section class="section">
      <h2 class="h2">This week</h2>
      <div class="week">${week}</div>
      <div class="legend"><span><i class="dot" style="--c:var(--ember)"></i>Fasting goal met</span><span><i class="dot" style="--c:var(--tide)"></i>Breathing session</span></div>
    </section>

    <section class="section">
      <h2 class="h2">Your progress</h2>
      <div class="stats">
        <div class="stat"><b>${fs.current}<small>${fs.current === 1 ? 'day' : 'days'}</small></b><span>Fasting streak</span></div>
        <div class="stat"><b>${bs.streak.current}<small>${bs.streak.current === 1 ? 'day' : 'days'}</small></b><span>Breathing streak</span></div>
        <div class="stat"><b>${week7.count ? fmtHours(week7.avgH) : '0'}<small>h</small></b><span>Average fast, last 7 days</span></div>
        <div class="stat"><b>${bs.best ? fmtMS(bs.best) : '0:00'}</b><span>Longest breath hold</span></div>
      </div>
    </section>`;
}

function tick() {
  if (!root || !root.isConnected) return;
  const s = store.get(), now = Date.now(), a = s.activeFast;
  if (a) {
    const el = F.elapsedMs(a, now);
    if (stageIndexAt(el / HOUR) !== lastStage || !$('#th-time', root)) return render(root);
    $('#th-time', root).textContent = fmtHMS(el);
    setRing($('#th-ring svg', root), el / (a.targetH * HOUR));
    if (el >= a.targetH * HOUR && !$('#th-of', root).textContent.startsWith('Goal of')) render(root);
  } else {
    const eat = $('#th-eat', root);
    if (eat) {
      const win = F.eatingWindow(s.lastFastEnd, s.settings.plan, now);
      if (!win || !win.open) return render(root);
      eat.textContent = fmtDur(win.remaining);
    }
  }
}

act('today-start-fast', () => { startFastNow(); location.hash = '#/fast'; });
act('today-breathe', () => startSession());
act('today-water', () => { addWater(1); toast('Water added'); });
act('tip-dismiss', () => store.update((s) => { s.installTipDismissed = true; }));

export default { render, tick };
