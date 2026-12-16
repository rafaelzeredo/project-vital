import * as store from '../store.js';
import { $, act, icon, esc, toast, sheet, confirmSheet, seg, toggle, stepper, steps, toggles, lineChart, headTools } from './kit.js';
import { fmtMS, fmtWhen, fmtDur, fmtDay } from '../lib/time.js';
import { PACES, LIMITS, clamp, cycleSeconds, estimateMs, breathStats, milestones, sessionBest } from '../lib/breath.js';
import { L, N, dec } from '../lib/i18n.js';
import * as A from '../audio.js';
import { startSession, safetySheet, holdStats, roundBars } from './session.js';

let root = null, sub = '';
const tabs = () => [['', L('Session', 'Sessão')], ['history', L('History', 'Histórico')], ['progress', L('Progress', 'Progresso')]];
const cfg = () => store.get().settings.breath;
const setCfg = (fn) => store.update((s) => fn(s.settings.breath));
const secs = (v) => dec(v.toFixed(1));
const rounds = (n) => `${n} ${N(n, 'round', 'rounds', 'rodada', 'rodadas')}`;

// "at medium pace" / "em ritmo médio"
function paceText(b) {
  if (b.pace === 'custom') return L(`at ${secs(cycleSeconds(b))} s per breath`, `a ${secs(cycleSeconds(b))} s por respiração`);
  const en = { slow: 'slow', medium: 'medium', fast: 'fast' }[b.pace], pt = { slow: 'lento', medium: 'médio', fast: 'rápido' }[b.pace];
  return L(`at ${en} pace`, `em ritmo ${pt}`);
}

// ---------------------------------------------------------------- session home

function homeView(s) {
  const b = s.settings.breath;
  const mins = Math.round(estimateMs(b) / 60000);
  return `
    <div class="breathe-hero">
      <button class="start-orb" data-act="breath-start" aria-label="${L('Start breathing session', 'Iniciar sessão de respiração')}">
        <span class="halo"></span><span class="halo"></span><span class="orb">${L('Begin', 'Começar')}</span>
      </button>
      <p class="muted" style="margin-top:14px;max-width:30ch">${L(
    `${rounds(b.rounds)} of ${b.breaths} breaths ${paceText(b)}${b.meditation ? `, then ${b.meditationMin} min of meditation` : ''}. About ${mins} ${mins === 1 ? 'minute' : 'minutes'}.`,
    `${rounds(b.rounds)} de ${b.breaths} respirações ${paceText(b)}${b.meditation ? `, depois ${b.meditationMin} min de meditação` : ''}. Cerca de ${mins} ${mins === 1 ? 'minuto' : 'minutos'}.`)}</p>
    </div>

    <section class="section">
      <h2 class="h2">${L('Your session', 'Sua sessão')}</h2>
      <div class="rows">
        <div class="setting"><div><div class="t">${L('Rounds', 'Rodadas')}</div><div class="d">${L('Breathing, hold, recovery', 'Respiração, retenção, recuperação')}</div></div>${stepper('b-rounds', String(b.rounds))}</div>
        <div class="setting"><div><div class="t">${L('Breaths per round', 'Respirações por rodada')}</div></div>${stepper('b-breaths', String(b.breaths))}</div>
        <div class="setting col"><div class="t">${L('Breathing pace', 'Ritmo da respiração')}</div>
          ${seg('pace', [['slow', L('Slow', 'Lento')], ['medium', L('Medium', 'Médio')], ['fast', L('Fast', 'Rápido')], ['custom', L('Custom', 'Livre')]], b.pace, 'small')}
          ${b.pace === 'custom' ? `<div class="spread" style="margin-top:6px"><span class="d">${L('Seconds per breath', 'Segundos por respiração')}</span><output class="num" id="cycle-out">${secs(b.customCycle)} s</output></div><input type="range" id="cycle-range" min="${LIMITS.cycle[0]}" max="${LIMITS.cycle[1]}" step="0.2" value="${b.customCycle}" aria-label="${L('Seconds per breath', 'Segundos por respiração')}">` : `<div class="d" style="margin-top:8px">${L(`${dec(PACES[b.pace])} seconds for each breath in and out`, `${dec(PACES[b.pace])} segundos para cada inspiração e expiração`)}</div>`}
        </div>
        <div class="setting"><div><div class="t">${L('Recovery hold', 'Retenção de recuperação')}</div><div class="d">${L('Held breath in after each round', 'Ar preso nos pulmões depois de cada rodada')}</div></div>${stepper('b-recovery', `${b.recoveryHold} s`)}</div>
        <div class="setting"><div><div class="t">${L('Meditation afterwards', 'Meditação no final')}</div><div class="d">${L('Quiet rest with ambient sound', 'Descanso tranquilo com som ambiente')}</div></div>${toggle('b-meditation', b.meditation, L('Meditation afterwards', 'Meditação no final'))}</div>
        ${b.meditation ? `<div class="setting"><div><div class="t">${L('Meditation length', 'Duração da meditação')}</div></div>${stepper('b-medmin', `${b.meditationMin} min`)}</div>` : ''}
        <button class="row" data-act="breath-guidance"><span class="grow"><span class="t">${L('Sound, voice and guidance', 'Som, voz e orientação')}</span><div class="d">${[b.sound && L('Sound cues', 'Sons de guia'), b.voice && L('Voice', 'Voz'), b.haptics && L('Vibration', 'Vibração')].filter(Boolean).join(', ') || L('Visual guidance only', 'Só orientação visual')}</div></span>${icon('right', 16)}</button>
      </div>
    </section>

    <section class="section">
      <div class="notice"><b>${L('Practise safely.', 'Pratique com segurança.')}</b> ${L('Sit or lie down. Never practise in water, in the bath or while driving. Breathe as soon as you want to: holds are never a competition.', 'Sente-se ou deite-se. Nunca pratique na água, no banho ou dirigindo. Respire assim que quiser: a retenção nunca é uma competição.')} <button class="link" data-act="breath-safety">${L('Read the safety guidance.', 'Leia as orientações de segurança.')}</button></div>
    </section>`;
}

// ---------------------------------------------------------------- history

function historyView(s, now) {
  const list = [...s.sessions].sort((a, b) => b.end - a.end);
  if (!list.length) return `<div class="empty">${icon('breathe', 34)}<div class="h3">${L('No sessions yet', 'Nenhuma sessão ainda')}</div><p>${L('Each session you finish is kept here with its round-by-round hold times.', 'Cada sessão concluída fica aqui, com os tempos de retenção de cada rodada.')}</p><button class="btn small" data-act="breath-start">${L('Start a session', 'Iniciar uma sessão')}</button></div>`;
  return `<div class="rows">${list.map((x) => `<button class="row" data-act="session-open" data-id="${esc(x.id)}">
      <span class="badge ${x.completed ? '' : 'off'}" style="--c:var(--tide)">${icon(x.completed ? 'check' : 'timer', 18)}</span>
      <span class="grow"><span class="t">${esc(fmtWhen(x.end, now))}</span><div class="d">${rounds(x.rounds.length)}, ${fmtDur(x.end - x.start)}${x.completed ? '' : L(', ended early', ', encerrada antes')}</div></span>
      <span class="end">${fmtMS(sessionBest(x))} ${icon('right', 16)}</span></button>`).join('')}</div>
    <p class="small muted" style="margin-top:12px">${L('The time on the right is the longest hold of each session.', 'O tempo à direita é a maior retenção de cada sessão.')}</p>`;
}

act('session-open', (t) => {
  const x = store.get().sessions.find((v) => v.id === t.dataset.id);
  if (!x) return;
  const best = Math.max(1, sessionBest(x));
  const avg = x.rounds.reduce((a, r) => a + r.retentionMs, 0) / Math.max(1, x.rounds.length);
  const med = x.meditationMs >= 30000 ? fmtDur(x.meditationMs) : '';
  sheet({
    title: fmtWhen(x.end),
    body: `${holdStats(best, avg, x.end - x.start)}
      <div style="margin-top:20px">${roundBars(x.rounds, best)}</div>
      <p class="small muted" style="margin-top:16px">${L(
    `${x.breaths} breaths per round at ${secs(x.cycle)} s each${med ? `, ${med} of meditation` : ''}.`,
    `${x.breaths} respirações por rodada, ${secs(x.cycle)} s cada${med ? `, ${med} de meditação` : ''}.`)}</p>
      <button class="btn danger wide" id="ses-del" style="margin-top:20px">${L('Delete this session', 'Apagar esta sessão')}</button>`,
    onMount: (el, close) => $('#ses-del', el).addEventListener('click', async () => {
      close();
      if (!(await confirmSheet({ title: L('Delete this session?', 'Apagar esta sessão?'), text: L('It will be removed from your history and statistics. This cannot be undone.', 'Ela será removida do histórico e das estatísticas. Não dá para desfazer.'), confirm: L('Delete', 'Apagar'), danger: true }))) return;
      store.update((s) => { s.sessions = s.sessions.filter((v) => v.id !== x.id); });
      toast(L('Session deleted', 'Sessão apagada'));
    }),
  });
});

// ---------------------------------------------------------------- progress

function progressView(s, now) {
  const st = breathStats(s.sessions, now);
  if (!st.total) return `<div class="empty">${icon('star', 34)}<div class="h3">${L('Your progress starts with one session', 'Seu progresso começa com uma sessão')}</div><p>${L('Hold times, streaks and milestones will appear here as you practise.', 'Tempos de retenção, sequências e marcos vão aparecer aqui conforme você pratica.')}</p><button class="btn small" data-act="breath-start">${L('Start a session', 'Iniciar uma sessão')}</button></div>`;
  const recent = [...s.sessions].sort((a, b) => a.end - b.end).slice(-14);
  const ms = milestones(s.sessions, now);
  const perSession = L('Longest hold per session', 'Maior retenção por sessão');
  return `
    <div class="stats">
      <div class="stat"><b>${fmtMS(st.best)}</b><span>${L('Longest hold', 'Maior retenção')}</span></div>
      <div class="stat"><b>${fmtMS(st.avg)}</b><span>${L('Average hold', 'Retenção média')}</span></div>
      <div class="stat"><b>${st.total}</b><span>${L('Sessions completed', 'Sessões concluídas')}</span></div>
      <div class="stat"><b>${st.streak.current}<small>${N(st.streak.current, 'day', 'days', 'dia', 'dias')}</small></b><span>${L(`Daily streak, best ${st.streak.best}`, `Sequência diária, melhor ${st.streak.best}`)}</span></div>
    </div>
    <section class="section"><div class="panel">
      <div class="spread" style="margin-bottom:8px"><div class="h3">${perSession}</div><div class="small muted">${L(`last ${recent.length}`, `últimas ${recent.length}`)}</div></div>
      ${lineChart(recent.map((x, i) => ({ x: i, y: sessionBest(x) / 1000, label: fmtDay(x.end, { day: 'numeric', month: 'short' }) })), { color: 'var(--accent)', label: perSession, fmt: (v) => fmtMS(v * 1000) })}
      <p class="small muted" style="margin-top:10px">${L(
    `${st.rounds} ${st.rounds === 1 ? 'hold' : 'holds'} recorded, ${fmtDur(st.totalMs)} of practice in total.`,
    `${st.rounds} ${st.rounds === 1 ? 'retenção registrada' : 'retenções registradas'}, ${fmtDur(st.totalMs)} de prática no total.`)}</p>
    </div></section>
    <section class="section"><h2 class="h2">${L('Milestones', 'Marcos')}</h2>
      <div class="miles">${ms.map((m) => `<div class="mile ${m.done ? 'done' : ''}"><div class="t">${m.done ? icon('check', 16) : ''}${esc(m.title)}</div><div class="d">${m.done && m.at ? `${L('Reached', 'Alcançado em')} ${fmtDay(m.at, { day: 'numeric', month: 'short', year: 'numeric' })}` : esc(m.detail)}</div><div class="p"><i style="width:${Math.round(m.progress * 100)}%"></i></div></div>`).join('')}</div>
      <p class="small muted" style="margin-top:12px">${L('Milestones mark your own practice. Never push a hold to reach one.', 'Os marcos acompanham a sua prática. Nunca force uma retenção para alcançá-los.')}</p>
    </section>`;
}

// ---------------------------------------------------------------- guidance sheet

function openGuidance() {
  const draw = (el) => {
    const b = cfg();
    const vs = A.voices();
    const soundCues = L('Sound cues', 'Sons de guia'), voiceGuide = L('Voice guidance', 'Orientação por voz'), vibration = L('Vibration', 'Vibração');
    el.innerHTML = `
      <div class="group"><div class="rows">
        <div class="setting"><div><div class="t">${soundCues}</div><div class="d">${L('Breath sounds, bowls and countdown ticks', 'Sons de respiração, taças e contagem')}</div></div>${toggle('g-sound', b.sound, soundCues)}</div>
        ${b.sound ? `<div class="setting col"><div class="spread"><span class="t">${L('Cue volume', 'Volume dos sons')}</span><output class="num" data-vol="volGuide">${Math.round(b.volGuide * 100)}%</output></div><input type="range" min="0" max="1" step="0.05" value="${b.volGuide}" data-range="volGuide" aria-label="${L('Cue volume', 'Volume dos sons')}"></div>` : ''}
        <div class="setting"><div><div class="t">${voiceGuide}</div><div class="d">${A.voiceSupported() ? L('Spoken prompts using your device’s voice', 'Instruções faladas com a voz do aparelho') : L('Not available in this browser', 'Indisponível neste navegador')}</div></div>${toggle('g-voice', b.voice && A.voiceSupported(), voiceGuide)}</div>
        ${b.voice && vs.length ? `<div class="setting col"><label class="field"><span>${L('Voice', 'Voz')}</span><select class="input" id="g-voice-pick"><option value="">${L('Device default', 'Padrão do aparelho')}</option>${vs.map((v) => `<option value="${esc(v.voiceURI)}" ${v.voiceURI === b.voiceURI ? 'selected' : ''}>${esc(v.name)} (${esc(v.lang)})</option>`).join('')}</select></label>
          <button class="btn ghost small" id="g-voice-test" style="margin-top:10px">${icon('sound', 16)} ${L('Hear a sample', 'Ouvir um exemplo')}</button></div>` : ''}
        <div class="setting"><div><div class="t">${vibration}</div><div class="d">${A.hapticsKind() === 'vibrate' ? L('A tap on each breath in and at phase changes', 'Um toque a cada inspiração e nas mudanças de fase') : L('Light taps where the device supports them', 'Toques leves onde o aparelho permite')}</div></div>${toggle('g-haptics', b.haptics, vibration)}</div>
      </div></div>
      <div class="group"><div class="h3">${L('Ambient sound', 'Som ambiente')}</div>
        ${seg('ambient', A.AMBIENTS.map((a) => [a.id, a.short]), b.ambient, 'small')}
        <p class="small muted">${L('Plays quietly through the session and the meditation. All sounds are generated on your device.', 'Toca baixinho durante a sessão e a meditação. Todos os sons são gerados no aparelho.')}</p>
        ${b.ambient !== 'off' ? `<div class="spread" style="margin-top:12px"><span class="t">${L('Ambient volume', 'Volume do ambiente')}</span><output class="num" data-vol="volAmbient">${Math.round(b.volAmbient * 100)}%</output></div><input type="range" min="0" max="1" step="0.05" value="${b.volAmbient}" data-range="volAmbient" aria-label="${L('Ambient volume', 'Volume do ambiente')}">
        <button class="btn ghost small" id="g-amb-test" style="margin-top:6px">${icon(A.ambientPlaying() ? 'stop' : 'play', 16)} ${A.ambientPlaying() ? L('Stop preview', 'Parar prévia') : L('Preview', 'Prévia')}</button>` : ''}
      </div>
      <div class="group"><div class="h3">${L('Breath hold', 'Retenção')}</div><div class="rows">
        <div class="setting"><div><div class="t">${L('Hold ends', 'Fim da retenção')}</div><div class="d">${b.retentionTarget ? L('Automatically at the set time, or sooner when you tap', 'Sozinha no tempo definido, ou antes, quando você tocar') : L('When you tap “Breathe in”', 'Quando você tocar em “Inspirar”')}</div></div>${stepper('b-target', b.retentionTarget ? fmtMS(b.retentionTarget * 1000) : L('By tap', 'No toque'))}</div>
      </div><p class="small muted" style="margin-top:10px">${L('A set time is a ceiling, not a goal. Breathe earlier whenever you want to.', 'O tempo definido é um teto, não uma meta. Respire antes sempre que quiser.')}</p></div>`;
    $('#g-voice-pick', el)?.addEventListener('change', (e) => setCfg((x) => { x.voiceURI = e.target.value; }));
    $('#g-voice-test', el)?.addEventListener('click', () => A.speak(L('Breathe in fully, and let go.', 'Inspire fundo e solte.'), cfg().voiceURI));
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
  sheet({ title: L('Sound and guidance', 'Som e orientação'), body: '<div id="guide"></div>', onMount: (el) => { host = $('#guide', el); draw(host); }, onClose: () => { unsub(); A.stopAmbient(0.6); } });
}

// ---------------------------------------------------------------- render and actions

function render(el, subRoute = '') {
  const TABS = tabs();
  root = el; sub = TABS.some(([v]) => v === subRoute) ? subRoute : '';
  const s = store.get(), now = Date.now();
  el.innerHTML = `
    <header class="head"><div><h1>${L('Breathe', 'Respirar')}</h1></div><div class="head-tools">${headTools()}</div></header>
    <div class="seg" role="tablist">${TABS.map(([v, l]) => `<button role="tab" aria-selected="${v === sub}" data-act="breathe-tab" data-v="${v}">${l}</button>`).join('')}</div>
    ${sub === 'history' ? historyView(s, now) : sub === 'progress' ? progressView(s, now) : homeView(s)}`;
  const range = $('#cycle-range', el);
  if (range) {
    range.addEventListener('input', () => { $('#cycle-out', el).textContent = `${secs(Number(range.value))} s`; });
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
