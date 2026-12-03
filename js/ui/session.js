import * as store from '../store.js';
import { $, icon, esc, sheet, toast } from './kit.js';
import { fmtMS } from '../lib/time.js';
import { breathAt, cycleSeconds, breathStats, INHALE_SHARE } from '../lib/breath.js';
import { newId } from '../lib/fasting.js';
import * as A from '../audio.js';

// The guided session. Every phase is timed from wall-clock timestamps, so a
// breath hold keeps counting correctly even if the screen locks.

export const SAFETY_POINTS = [
  'Practise sitting or lying down, somewhere safe. Never in or near water, in the bath, while driving, or standing.',
  'Breath holds here are gentle and optional. Breathe the moment you feel the urge. Never force or compete.',
  'Tingling or light-headedness can happen. If you feel dizzy, faint or unwell, stop and breathe normally.',
  'Skip breath holds and speak to a doctor first if you are pregnant, have epilepsy, a heart or blood-pressure condition, a history of fainting, or a serious lung condition.',
];

let live = null; // the running session, if any

export function safetySheet(onAccept) {
  sheet({
    title: 'Before you breathe',
    body: `<ul class="checks">${SAFETY_POINTS.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
      <p class="small muted" style="margin-top:16px">Vital is a practice timer, not a treatment, and makes no health claims.</p>
      <button class="btn wide" id="safe-ok" style="margin-top:20px;--accent:var(--tide);--accent-2:var(--sky);--on-accent:#0e1b22">${onAccept ? 'I understand, begin' : 'Close'}</button>`,
    onMount: (el, close) => $('#safe-ok', el).addEventListener('click', () => {
      close();
      if (onAccept) { store.update((s) => { s.settings.breath.safetyAck = true; }, { silent: true }); onAccept(); }
    }),
  });
}

export function startSession() {
  if (live) return;
  const cfg = { ...store.get().settings.breath };
  if (!cfg.safetyAck) return safetySheet(() => startSession());

  // We are inside a tap, which is when browsers allow audio to start.
  const audioOk = (cfg.sound || cfg.ambient !== 'off') && A.unlock();
  if (audioOk) A.setVolumes(cfg.sound ? cfg.volGuide : 0, cfg.volAmbient);

  const el = document.createElement('div');
  el.className = 'player';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Breathing session');
  el.innerHTML = `
    <div class="player-top"><div class="rounds" id="p-rounds"></div><button class="btn ghost small" data-p="end">End session</button></div>
    <div class="player-stage"><div class="lung"><div class="rim"></div><div class="ball" id="p-ball"></div>
      <svg class="target" id="p-target" viewBox="0 0 100 100" hidden><circle cx="50" cy="50" r="48" fill="none" stroke="rgba(236,231,245,.14)" stroke-width="1.2"/><circle id="p-target-arc" cx="50" cy="50" r="48" fill="none" stroke="#8EA2FF" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="301.6" stroke-dashoffset="301.6"/></svg>
      <div class="read"><div class="big num" id="p-big"></div><div class="small" id="p-unit" style="font-weight:600"></div></div></div></div>
    <div class="cue" aria-live="polite"><div class="line" id="p-line"></div><div class="hint" id="p-hint"></div></div>
    <div class="player-controls" id="p-controls"></div>`;
  document.body.appendChild(el);

  const S = live = {
    cfg, el, cycleMs: cycleSeconds(cfg) * 1000,
    startedAt: Date.now(), round: 1, phase: '', t0: 0, pausedAt: 0,
    rounds: [], meditationMs: 0, mark: '', raf: 0, wake: null,
    prevBest: breathStats(store.get().sessions, Date.now()).best, ended: false,
  };
  const ui = { ball: $('#p-ball', el), big: $('#p-big', el), unit: $('#p-unit', el), line: $('#p-line', el), hint: $('#p-hint', el), controls: $('#p-controls', el), rounds: $('#p-rounds', el), target: $('#p-target', el), arc: $('#p-target-arc', el) };
  const cache = {};
  const put = (key, value, html = false) => { if (cache[key] === value) return; cache[key] = value; if (html) ui[key].innerHTML = value; else ui[key].textContent = value; };
  const scale = (fill) => ui.ball.style.setProperty('--s', (0.42 + 0.58 * fill).toFixed(4));

  const say = (text) => { if (cfg.voice) A.speak(text, cfg.voiceURI); };
  const buzz = (p) => { if (cfg.haptics) A.haptic(p); };
  const sfx = (fn, ...args) => { if (cfg.sound) fn(...args); };
  const ordinal = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];

  const requestWake = async () => { try { S.wake = await navigator.wakeLock?.request('screen'); } catch { /* optional */ } };
  requestWake();
  const onVisible = () => { if (!document.hidden && !S.ended) { requestWake(); if (audioOk) A.unlock(); frame(); } };
  document.addEventListener('visibilitychange', onVisible);

  function controls(kind) {
    const html = {
      run: `<button class="btn ghost wide" data-p="pause">${icon('pause', 18)} Pause</button>`,
      paused: `<button class="btn wide" data-p="resume">${icon('play', 18)} Resume</button>`,
      hold: `<button class="btn wide" data-p="breathe" style="min-height:64px;font-size:18px">Breathe in</button><p class="small muted center">Tap as soon as you want air. There is no target to reach.</p>`,
      holdTarget: `<button class="btn wide" data-p="breathe" style="min-height:64px;font-size:18px">Breathe in</button><p class="small muted center">Ends by itself at ${fmtMS(cfg.retentionTarget * 1000)}. Tap sooner whenever you want air.</p>`,
      meditate: `<button class="btn ghost wide" data-p="finish">Finish now</button>`,
      none: '',
    }[kind];
    put('controls', html, true);
  }

  function drawRounds() {
    put('rounds', `${Array.from({ length: cfg.rounds }, (_, i) => `<i class="${i + 1 < S.round || S.phase === 'meditate' ? 'done' : i + 1 === S.round ? 'now' : ''}"></i>`).join('')}<span style="margin-left:6px">${S.phase === 'meditate' ? 'Meditation' : `Round ${S.round} of ${cfg.rounds}`}</span>`, true);
  }

  function enter(phase) {
    S.phase = phase; S.t0 = Date.now(); S.mark = '';
    el.dataset.phase = phase;
    ui.target.hidden = !(phase === 'hold' && cfg.retentionTarget > 0);
    drawRounds();
    if (phase === 'ready') {
      put('line', 'Get comfortable'); put('hint', 'Sit or lie down. Let your shoulders drop and your belly soften.');
      put('unit', ''); controls('run'); scale(0);
    } else if (phase === 'breathe') {
      put('hint', 'Full breath in through the nose or mouth, then simply let it go. No force.');
      put('unit', `of ${cfg.breaths}`); controls('run');
      say(S.round === 1 ? 'Round one. Breathe in fully, and let go.' : `Round ${ordinal[S.round] || S.round}.`);
    } else if (phase === 'hold') {
      put('line', 'Let the air out and hold'); put('hint', 'Rest with empty lungs. Stay relaxed.');
      put('unit', 'hold'); controls(cfg.retentionTarget > 0 ? 'holdTarget' : 'hold');
      sfx(A.bowl, 147, 0.5); buzz([30, 60, 30]); say('Let the air out, and hold.');
    } else if (phase === 'recover-in') {
      put('line', 'Breathe in deeply'); put('hint', 'Fill your lungs all the way.'); put('unit', ''); put('big', ''); controls('none');
      sfx(A.breathSound, true, 2.8); buzz(20); say('Deep breath in, and hold.');
    } else if (phase === 'recover-hold') {
      put('line', 'Hold'); put('hint', 'Keep the breath in, gently.'); put('unit', 'seconds'); controls('none');
    } else if (phase === 'recover-out') {
      put('line', 'And let go'); put('hint', ''); put('unit', ''); put('big', ''); controls('none');
      sfx(A.breathSound, false, 3); buzz(12); say('Let go.');
    } else if (phase === 'meditate') {
      put('line', 'Rest'); put('hint', 'Breathe naturally. Let your attention settle on the body.');
      put('unit', 'remaining'); controls('meditate');
      sfx(A.bowl, 196, 0.55); say('Rest now, and breathe naturally.');
    }
    frame();
  }

  function endHold(fixedMs) {
    if (S.phase !== 'hold') return;
    const ms = fixedMs ?? Date.now() - S.t0;
    S.rounds.push({ retentionMs: ms });
    enter('recover-in');
  }

  function afterRound() {
    if (S.round < cfg.rounds) { S.round++; enter('breathe'); }
    else if (cfg.meditation) enter('meditate');
    else finish(true);
  }

  function frame() {
    cancelAnimationFrame(S.raf);
    if (S.ended || S.pausedAt) return;
    const now = Date.now(), e = now - S.t0;
    if (S.phase === 'ready') {
      const left = 4 - Math.floor(e / 1000);
      if (left <= 0) return enter('breathe');
      put('big', String(Math.min(3, left)));
      if (S.mark !== left) { S.mark = left; if (left <= 3) { sfx(A.tick, left === 1); buzz(8); } }
      scale(0.04 * Math.sin(e / 400) + 0.04);
    } else if (S.phase === 'breathe') {
      const b = breathAt(e, S.cycleMs, cfg.breaths);
      if (b.done) return enter('hold');
      scale(b.fill);
      put('big', String(b.breath));
      put('line', b.inhale ? 'Breathe in' : 'Let go');
      const mark = `${b.breath}${b.inhale ? 'i' : 'o'}`;
      if (S.mark !== mark) {
        S.mark = mark;
        const dur = (S.cycleMs / 1000) * (b.inhale ? INHALE_SHARE : 1 - INHALE_SHARE);
        sfx(A.breathSound, b.inhale, dur);
        if (b.inhale) buzz(14);
        if (b.inhale && b.breath === cfg.breaths) say('Last one.');
      }
    } else if (S.phase === 'hold') {
      put('big', fmtMS(e));
      scale(0.02 * Math.sin(e / 1400) + 0.02);
      const minute = Math.floor(e / 60000);
      if (S.mark !== minute) { if (S.mark !== '' && minute > 0) { sfx(A.bowl, 220, 0.3); buzz(18); } S.mark = minute; }
      if (cfg.retentionTarget > 0) {
        const p = Math.min(1, e / (cfg.retentionTarget * 1000));
        ui.arc.setAttribute('stroke-dashoffset', (301.6 * (1 - p)).toFixed(1));
        if (p >= 1) return endHold(cfg.retentionTarget * 1000);
      }
    } else if (S.phase === 'recover-in') {
      if (e >= 2800) return enter('recover-hold');
      scale(0.5 - 0.5 * Math.cos(Math.PI * (e / 2800)));
    } else if (S.phase === 'recover-hold') {
      const left = Math.ceil(cfg.recoveryHold - e / 1000);
      if (left <= 0) return enter('recover-out');
      put('big', String(left));
      scale(1);
      if (S.mark !== left) { S.mark = left; if (left <= 3) { sfx(A.tick, false); buzz(8); } }
    } else if (S.phase === 'recover-out') {
      if (e >= 3000) return afterRound();
      scale(0.5 + 0.5 * Math.cos(Math.PI * (e / 3000)));
    } else if (S.phase === 'meditate') {
      const total = cfg.meditationMin * 60000;
      S.meditationMs = Math.min(total, e);
      if (e >= total) return finish(true);
      put('big', fmtMS(total - e + 999));
      scale(0.2 + 0.12 * Math.sin(e / 2600));
    }
    S.raf = requestAnimationFrame(frame);
  }

  // Animation frames stop while the page is hidden; this slower timer keeps
  // phases advancing (and timed holds ending) if the screen is off.
  const backup = setInterval(() => { if (document.hidden) frame(); }, 500);

  function cleanup() {
    S.ended = true;
    cancelAnimationFrame(S.raf);
    clearInterval(backup);
    document.removeEventListener('visibilitychange', onVisible);
    A.hush();
    A.stopAmbient(1.5);
    try { S.wake?.release(); } catch { /* optional */ }
  }

  function finish(completed) {
    if (S.ended) return;
    if (S.phase === 'hold') S.rounds.push({ retentionMs: Date.now() - S.t0 });
    cleanup();
    const end = Date.now();
    if (!S.rounds.length) { close(); toast('Session ended. Nothing was saved.'); return; }
    const session = { id: newId(end), start: S.startedAt, end, rounds: S.rounds, breaths: cfg.breaths, cycle: S.cycleMs / 1000, meditationMs: S.meditationMs, completed };
    store.update((s) => { s.sessions.push(session); });
    if (completed) { sfx(A.chord); buzz([40, 80, 40]); say('Session complete.'); }
    summary(session, completed);
  }

  function summary(session, completed) {
    const best = Math.max(...session.rounds.map((r) => r.retentionMs));
    const avg = session.rounds.reduce((t, r) => t + r.retentionMs, 0) / session.rounds.length;
    const record = best > S.prevBest && best >= 5000;
    const stats = breathStats(store.get().sessions, Date.now());
    el.dataset.phase = 'done';
    el.innerHTML = `
      <div class="summary">
        <p class="muted">${completed ? 'Session complete' : 'Session ended early'}</p>
        <h2 style="margin-top:6px">${completed ? 'Well done. Take a moment before you get up.' : 'Stopping when you need to is the right call.'}</h2>
        ${record ? `<p style="margin-top:16px"><span class="record">${icon('star', 16)} New longest hold: ${fmtMS(best)}</span></p>` : ''}
        <div class="stats three" style="margin-top:22px">
          <div class="stat"><b>${fmtMS(best)}</b><span>Longest hold</span></div>
          <div class="stat"><b>${fmtMS(avg)}</b><span>Average hold</span></div>
          <div class="stat"><b>${Math.max(1, Math.round((session.end - session.start) / 60000))}<small>min</small></b><span>Total time</span></div>
        </div>
        <section class="section"><h3 class="h2" style="margin-bottom:14px">Round by round</h3>
          <div class="round-bars">${session.rounds.map((r, i) => `<div class="r"><span>Round ${i + 1}</span><span class="track"><i style="width:${Math.max(4, (r.retentionMs / best) * 100)}%"></i></span><span class="v">${fmtMS(r.retentionMs)}</span></div>`).join('')}</div>
        </section>
        <p class="small muted" style="margin-top:22px">${stats.total} ${stats.total === 1 ? 'session' : 'sessions'} so far, ${stats.streak.current}-day streak. Hold times vary day to day; longer is not the aim.</p>
      </div>
      <div class="player-controls" style="min-height:0;padding-top:14px"><button class="btn wide" data-p="close">Done</button></div>`;
  }

  function close() {
    if (!S.ended) cleanup();
    live = null;
    el.remove();
  }

  el.addEventListener('click', (ev) => {
    const p = ev.target.closest('[data-p]')?.dataset.p;
    if (!p) return;
    if (audioOk) A.unlock();
    if (p === 'breathe') endHold();
    else if (p === 'end') finish(false);
    else if (p === 'finish') finish(true);
    else if (p === 'close') close();
    else if (p === 'pause' && !S.pausedAt) {
      S.pausedAt = Date.now();
      A.hush();
      put('line', 'Paused'); put('hint', 'Breathe normally. Resume when you are ready.'); controls('paused');
    } else if (p === 'resume' && S.pausedAt) {
      S.t0 += Date.now() - S.pausedAt; S.pausedAt = 0; S.mark = '';
      if (S.phase === 'breathe') put('hint', 'Full breath in, then simply let it go. No force.');
      else enterHint();
      controls(S.phase === 'meditate' ? 'meditate' : 'run');
      frame();
    }
  });
  const enterHint = () => { if (S.phase === 'ready') { put('line', 'Get comfortable'); put('hint', 'Sit or lie down. Let your shoulders drop and your belly soften.'); } };

  if (audioOk && cfg.ambient !== 'off') A.startAmbient(cfg.ambient);
  enter('ready');
  return S;
}

export const sessionRunning = () => !!live;
