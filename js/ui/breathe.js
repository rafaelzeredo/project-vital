import * as store from '../store.js';
import { $, act, icon, esc, toast, sheet, confirmSheet, seg, toggle, stepper, steps, toggles, lineChart } from './kit.js';
import { fmtMS, fmtWhen, fmtDur } from '../lib/time.js';
import { PACES, LIMITS, clamp, cycleSeconds, estimateMs, breathStats, milestones, sessionBest } from '../lib/breath.js';
import * as A from '../audio.js';
import { startSession, safetySheet } from './session.js';

let root = null, sub = '';
const TABS = [['', 'Session'], ['history', 'History'], ['progress', 'Progress']];
const cfg = () => store.get().settings.breath;
const setCfg = (fn) => store.update((s) => fn(s.settings.breath));
const paceName = (b) => (b.pace === 'custom' ? `${cycleSeconds(b).toFixed(1)} s per breath` : `${b.pace} pace`);

// ---------------------------------------------------------------- session home

function homeView(s) {
  const b = s.settings.breath;
  return `
    <div class="breathe-hero">
      <button class="start-orb" data-act="breath-start" aria-label="Start breathing session">
        <span class="halo"></span><span class="halo"></span><span class="orb">Begin</span>
      </button>
      <p class="muted" style="margin-top:14px;max-width:30ch">${b.rounds} ${b.rounds === 1 ? 'round' : 'rounds'} of ${b.breaths} breaths at ${paceName(b)}${b.meditation ? `, then ${b.meditationMin} min of meditation` : ''}. About ${Math.round(estimateMs(b) / 60000)} minutes.</p>
    </div>

    <section class="section">
      <h2 class="h2">Your session</h2>
      <div class="rows">
        <div class="setting"><div><div class="t">Rounds</div><div class="d">Breathing, hold, recovery</div></div>${stepper('b-rounds', String(b.rounds))}</div>
        <div class="setting"><div><div class="t">Breaths per round</div></div>${stepper('b-breaths', String(b.breaths))}</div>
        <div class="setting col"><div class="t">Breathing pace</div>
          ${seg('pace', [['slow', 'Slow'], ['medium', 'Medium'], ['fast', 'Fast'], ['custom', 'Custom']], b.pace, 'small')}
          ${b.pace === 'custom' ? `<div class="spread" style="margin-top:6px"><span class="d">Seconds per breath</span><output class="num" id="cycle-out">${b.customCycle.toFixed(1)} s</output></div><input type="range" id="cycle-range" min="${LIMITS.cycle[0]}" max="${LIMITS.cycle[1]}" step="0.2" value="${b.customCycle}" aria-label="Seconds per breath">` : `<div class="d" style="margin-top:8px">${PACES[b.pace]} seconds for each breath in and out</div>`}
        </div>
        <div class="setting"><div><div class="t">Recovery hold</div><div class="d">Held breath in after each round</div></div>${stepper('b-recovery', `${b.recoveryHold} s`)}</div>
        <div class="setting"><div><div class="t">Meditation afterwards</div><div class="d">Quiet rest with ambient sound</div></div>${toggle('b-meditation', b.meditation, 'Meditation afterwards')}</div>
        ${b.meditation ? `<div class="setting"><div><div class="t">Meditation length</div></div>${stepper('b-medmin', `${b.meditationMin} min`)}</div>` : ''}
        <button class="row" data-act="breath-guidance"><span class="grow"><span class="t">Sound, voice and guidance</span><div class="d">${[b.sound && 'Sound cues', b.voice && 'Voice', b.haptics && 'Vibration'].filter(Boolean).join(', ') || 'Visual guidance only'}</div></span>${icon('right', 16)}</button>
      </div>
    </section>

    <section class="section">
      <div class="notice"><b>Practise safely.</b> Sit or lie down. Never practise in water, in the bath or while driving. Breathe as soon as you want to: holds are never a competition. <button class="link" data-act="breath-safety">Read the safety guidance.</button></div>
    </section>`;
}

// ---------------------------------------------------------------- history

function historyView(s, now) {
  const list = [...s.sessions].sort((a, b) => b.end - a.end);
  if (!list.length) return `<div class="empty">${icon('breathe', 34)}<div class="h3">No sessions yet</div><p>Each session you finish is kept here with its round-by-round hold times.</p><button class="btn small" data-act="breath-start">Start a session</button></div>`;
  return `<div class="rows">${list.map((x) => `<button class="row" data-act="session-open" data-id="${esc(x.id)}">
      <span class="badge ${x.completed ? '' : 'off'}" style="--c:var(--tide)">${icon(x.completed ? 'check' : 'timer', 18)}</span>
      <span class="grow"><span class="t">${esc(fmtWhen(x.end, now))}</span><div class="d">${x.rounds.length} ${x.rounds.length === 1 ? 'round' : 'rounds'}, ${fmtDur(x.end - x.start)}${x.completed ? '' : ', ended early'}</div></span>
      <span class="end">${fmtMS(sessionBest(x))} ${icon('right', 16)}</span></button>`).join('')}</div>
    <p class="small muted" style="margin-top:12px">The time on the right is the longest hold of each session.</p>`;
}

act('session-open', (t) => {
  const x = store.get().sessions.find((v) => v.id === t.dataset.id);
  if (!x) return;
  const best = Math.max(1, sessionBest(x));
  const avg = x.rounds.reduce((a, r) => a + r.retentionMs, 0) / Math.max(1, x.rounds.length);
  sheet({
    title: fmtWhen(x.end),
    body: `<div class="stats three"><div class="stat"><b>${fmtMS(best)}</b><span>Longest hold</span></div><div class="stat"><b>${fmtMS(avg)}</b><span>Average hold</span></div><div class="stat"><b>${Math.max(1, Math.round((x.end - x.start) / 60000))}<small>min</small></b><span>Total time</span></div></div>
      <div class="round-bars" style="margin-top:20px">${x.rounds.map((r, i) => `<div class="r"><span>Round ${i + 1}</span><span class="track"><i style="width:${Math.max(4, (r.retentionMs / best) * 100)}%"></i></span><span class="v">${fmtMS(r.retentionMs)}</span></div>`).join('')}</div>
      <p class="small muted" style="margin-top:16px">${x.breaths} breaths per round at ${x.cycle.toFixed(1)} s each${x.meditationMs >= 30000 ? `, ${fmtDur(x.meditationMs)} of meditation` : ''}.</p>
      <button class="btn danger wide" id="ses-del" style="margin-top:20px">Delete this session</button>`,
    onMount: (el, close) => $('#ses-del', el).addEventListener('click', async () => {
      close();
      if (!(await confirmSheet({ title: 'Delete this session?', text: 'It will be removed from your history and statistics. This cannot be undone.', confirm: 'Delete', danger: true }))) return;
      store.update((s) => { s.sessions = s.sessions.filter((v) => v.id !== x.id); });
      toast('Session deleted');
    }),
  });
});

// ---------------------------------------------------------------- progress

function progressView(s, now) {
  const st = breathStats(s.sessions, now);
  if (!st.total) return `<div class="empty">${icon('star', 34)}<div class="h3">Your progress starts with one session</div><p>Hold times, streaks and milestones will appear here as you practise.</p><button class="btn small" data-act="breath-start">Start a session</button></div>`;
  const recent = [...s.sessions].sort((a, b) => a.end - b.end).slice(-14);
  const ms = milestones(s.sessions, now);
  return `
    <div class="stats">
      <div class="stat"><b>${fmtMS(st.best)}</b><span>Longest hold</span></div>
      <div class="stat"><b>${fmtMS(st.avg)}</b><span>Average hold</span></div>
      <div class="stat"><b>${st.total}</b><span>Sessions completed</span></div>
      <div class="stat"><b>${st.streak.current}<small>${st.streak.current === 1 ? 'day' : 'days'}</small></b><span>Daily streak, best ${st.streak.best}</span></div>
    </div>
    <section class="section"><div class="panel">
      <div class="spread" style="margin-bottom:8px"><div class="h3">Longest hold per session</div><div class="small muted">last ${recent.length}</div></div>
      ${lineChart(recent.map((x, i) => ({ x: i, y: sessionBest(x) / 1000, label: new Date(x.end).toLocaleDateString([], { day: 'numeric', month: 'short' }) })), { color: '#6FD3C7', label: 'Longest hold per session', fmt: (v) => fmtMS(v * 1000) })}
      <p class="small muted" style="margin-top:10px">${st.rounds} ${st.rounds === 1 ? 'hold' : 'holds'} recorded, ${fmtDur(st.totalMs)} of practice in total.</p>
    </div></section>
    <section class="section"><h2 class="h2">Milestones</h2>
      <div class="miles">${ms.map((m) => `<div class="mile ${m.done ? 'done' : ''}"><div class="t">${m.done ? icon('check', 16) : ''}${esc(m.title)}</div><div class="d">${m.done && m.at ? `Reached ${new Date(m.at).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}` : esc(m.detail)}</div><div class="p"><i style="width:${Math.round(m.progress * 100)}%"></i></div></div>`).join('')}</div>
      <p class="small muted" style="margin-top:12px">Milestones mark your own practice. Never push a hold to reach one.</p>
    </section>`;
}

// ---------------------------------------------------------------- guidance sheet

function openGuidance() {
  const draw = (el) => {
    const b = cfg();
    const vs = A.voices();
    el.innerHTML = `
      <div class="group"><div class="rows">
        <div class="setting"><div><div class="t">Sound cues</div><div class="d">Breath sounds, bowls and countdown ticks</div></div>${toggle('g-sound', b.sound, 'Sound cues')}</div>
        ${b.sound ? `<div class="setting col"><div class="spread"><span class="t">Cue volume</span><output class="num" data-vol="volGuide">${Math.round(b.volGuide * 100)}%</output></div><input type="range" min="0" max="1" step="0.05" value="${b.volGuide}" data-range="volGuide" aria-label="Cue volume"></div>` : ''}
        <div class="setting"><div><div class="t">Voice guidance</div><div class="d">${A.voiceSupported() ? 'Spoken prompts using your device’s voice' : 'Not available in this browser'}</div></div>${toggle('g-voice', b.voice && A.voiceSupported(), 'Voice guidance')}</div>
        ${b.voice && vs.length ? `<div class="setting col"><label class="field"><span>Voice</span><select class="input" id="g-voice-pick"><option value="">Device default</option>${vs.map((v) => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === b.voiceURI ? 'selected' : ''}>${esc(v.name)} (${esc(v.lang)})</option>`).join('')}</select></label>
          <button class="btn ghost small" id="g-voice-test" style="margin-top:10px">${icon('sound', 16)} Hear a sample</button></div>` : ''}
        <div class="setting"><div><div class="t">Vibration</div><div class="d">${A.hapticsKind() === 'vibrate' ? 'A tap on each breath in and at phase changes' : 'Light taps where the device supports them'}</div></div>${toggle('g-haptics', b.haptics, 'Vibration')}</div>
      </div></div>
      <div class="group"><div class="h3">Ambient sound</div>
        ${seg('ambient', A.AMBIENTS.map((a) => [a.id, a.short]), b.ambient, 'small')}
        <p class="small muted">Plays quietly through the session and the meditation. All sounds are generated on your device.</p>
        ${b.ambient !== 'off' ? `<div class="spread" style="margin-top:12px"><span class="t">Ambient volume</span><output class="num" data-vol="volAmbient">${Math.round(b.volAmbient * 100)}%</output></div><input type="range" min="0" max="1" step="0.05" value="${b.volAmbient}" data-range="volAmbient" aria-label="Ambient volume">
        <button class="btn ghost small" id="g-amb-test" style="margin-top:6px">${icon(A.ambientPlaying() ? 'stop' : 'play', 16)} ${A.ambientPlaying() ? 'Stop preview' : 'Preview'}</button>` : ''}
      </div>
      <div class="group"><div class="h3">Breath hold</div><div class="rows">
        <div class="setting"><div><div class="t">Hold ends</div><div class="d">${b.retentionTarget ? 'Automatically at the set time, or sooner when you tap' : 'When you tap “Breathe in”'}</div></div>${stepper('b-target', b.retentionTarget ? fmtMS(b.retentionTarget * 1000) : 'By tap')}</div>
      </div><p class="small muted" style="margin-top:10px">A set time is a ceiling, not a goal. Breathe earlier whenever you want to.</p></div>`;
    $('#g-voice-pick', el)?.addEventListener('change', (e) => setCfg((x) => { x.voiceURI = e.target.value; }));
    $('#g-voice-test', el)?.addEventListener('click', () => A.speak('Breathe in fully, and let go.', cfg().voiceURI));
    $('#g-amb-test', el)?.addEventListener('click', () => {
      if (A.ambientPlaying()) A.stopAmbient(0.6);
      else if (A.unlock()) { A.setVolumes(cfg().volGuide, cfg().volAmbient); A.startAmbient(cfg().ambient); }
      draw(el);
    });
    el.querySelectorAll('[data-range]').forEach((r) => {
      r.addEventListener('input', () => { const k = r.dataset.range; $(`[data-vol="${k}"]`, el).textContent = `${Math.round(r.value * 100)}%`; store.update((s) => { s.settings.breath[k] = Number(r.value); }, { silent: true }); A.setVolumes(cfg().volGuide, cfg().volAmbient); });
    });
  };
  let host = null;
  const unsub = store.subscribe(() => { if (host?.isConnected) draw(host); });
  sheet({ title: 'Sound and guidance', body: '<div id="guide"></div>', onMount: (el) => { host = $('#guide', el); draw(host); }, onClose: () => { unsub(); A.stopAmbient(0.6); } });
}

// ---------------------------------------------------------------- render and actions

function render(el, subRoute = '') {
  root = el; sub = TABS.some(([v]) => v === subRoute) ? subRoute : '';
  const s = store.get(), now = Date.now();
  el.innerHTML = `
    <header class="head"><div><h1>Breathe</h1></div><button class="icon-btn" data-act="settings" aria-label="Settings">${icon('gear')}</button></header>
    <div class="seg" role="tablist">${TABS.map(([v, l]) => `<button role="tab" aria-selected="${v === sub}" data-act="breathe-tab" data-v="${v}">${l}</button>`).join('')}</div>
    ${sub === 'history' ? historyView(s, now) : sub === 'progress' ? progressView(s, now) : homeView(s)}`;
  const range = $('#cycle-range', el);
  if (range) {
    range.addEventListener('input', () => { $('#cycle-out', el).textContent = `${Number(range.value).toFixed(1)} s`; });
    range.addEventListener('change', () => setCfg((b) => { b.customCycle = clamp(Number(range.value), LIMITS.cycle); }));
  }
}

act('breathe-tab', (t) => { location.hash = `#/breathe${t.dataset.v ? '/' + t.dataset.v : ''}`; });
act('breath-start', () => startSession());
act('breath-safety', () => safetySheet(null));
act('breath-guidance', () => openGuidance());
act('seg:pace', (t) => setCfg((b) => { b.pace = t.dataset.v; }));
act('seg:ambient', (t) => { setCfg((b) => { b.ambient = t.dataset.v; }); if (A.ambientPlaying()) { if (t.dataset.v === 'off') A.stopAmbient(0.6); else A.startAmbient(t.dataset.v); } });

const bump = (key, step) => (d) => setCfg((b) => { b[key] = clamp(b[key] + d * step, LIMITS[key]); });
steps['b-rounds'] = bump('rounds', 1);
steps['b-breaths'] = bump('breaths', 5);
steps['b-recovery'] = bump('recoveryHold', 5);
steps['b-medmin'] = (d) => setCfg((b) => { const step = b.meditationMin + (d > 0 ? 0 : -1) >= 10 ? 5 : 1; b.meditationMin = clamp(b.meditationMin + d * step, LIMITS.meditationMin); });
steps['b-target'] = (d) => setCfg((b) => { const next = b.retentionTarget === 0 && d > 0 ? 30 : b.retentionTarget + d * 15; b.retentionTarget = next < 30 ? 0 : clamp(next, LIMITS.retentionTarget); });
toggles['b-meditation'] = (on) => setCfg((b) => { b.meditation = on; });
toggles['g-sound'] = (on) => setCfg((b) => { b.sound = on; });
toggles['g-voice'] = (on) => setCfg((b) => { b.voice = on && A.voiceSupported(); });
toggles['g-haptics'] = (on) => { setCfg((b) => { b.haptics = on; }); if (on) A.haptic(20); };

export default { render };
