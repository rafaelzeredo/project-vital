import * as store from '../store.js';
import { $, act, icon, ring, setRing, esc, toast, headTools } from './kit.js';
import { HOUR, dayKey, addDays, startOfWeek, fmtHMS, fmtDur, fmtWhenLower, fmtLongDate } from '../lib/time.js';
import * as F from '../lib/fasting.js';
import { STAGES, stageAt, stageIndexAt, journeyFraction } from '../lib/stages.js';
import { breathStats, estimateMs } from '../lib/breath.js';
import { L, N, locale } from '../lib/i18n.js';
import { startSession } from './session.js';
import { startFastNow, addWater } from './fast.js';
import { stageIcon } from './stageview.js';
import { foodSection } from './food.js';

let root = null;
let lastStage = -1;

const greeting = (now) => {
  const h = new Date(now).getHours();
  return h < 5 ? L('Still up', 'Ainda acordado') : h < 12 ? L('Good morning', 'Bom dia') : h < 18 ? L('Good afternoon', 'Boa tarde') : L('Good evening', 'Boa noite');
};

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;

function fastingHero(s, now) {
  const a = s.activeFast;
  if (a) {
    const el = F.elapsedMs(a, now), hours = el / HOUR;
    const idx = stageIndexAt(hours), stage = STAGES[idx];
    lastStage = idx;
    return `<div class="today-hero">
      <a href="#/fast" class="top" style="text-decoration:none">
        <div style="flex:1;min-width:0">
          <div class="label"><i class="dot pulse-dot"></i>${L('Fasting', 'Em jejum')}</div>
          <div class="time num ${hours >= 100 ? 'long' : ''}" id="th-time">${fmtHMS(el)}</div>
          <div class="of">${L('since', 'desde')} ${esc(fmtWhenLower(a.start, now))}</div>
        </div>
        <div style="width:78px;flex:none" id="th-ring">${ring({ progress: journeyFraction(hours), width: 8 })}</div>
      </a>
      <button class="stage-link flat" data-act="stage-open" data-i="${idx}">
        <span class="mark now">${stageIcon(stage, 16)}</span>
        <span class="grow"><span class="t">${esc(stage.name)}</span><div class="d">${esc(stage.range)}</div></span>${icon('right', 18)}
      </button>
    </div>`;
  }
  lastStage = -1;
  const last = F.sortRecords(s.fasts)[0];
  return `<div class="today-hero">
    <div class="label">${L('Not fasting', 'Fora do jejum')}</div>
    <div class="idle">${last ? L('Ready for your next fast', 'Pronto para o próximo jejum') : L('Ready when you are', 'Quando você quiser')}</div>
    <div class="of">${last
    ? L(`Last fast: ${fmtDur(F.recordDuration(last))}. Reached: ${stageAt(F.recordDuration(last) / HOUR).name}.`, `Último jejum: ${fmtDur(F.recordDuration(last))}. Chegou em: ${stageAt(F.recordDuration(last) / HOUR).name}.`)
    : L('Start the timer after your last meal.', 'Inicie o timer depois da última refeição.')}</div>
    <div style="margin-top:18px"><button class="btn small" data-act="today-start-fast">${L('Start fast', 'Iniciar jejum')}</button></div>
  </div>`;
}

function render(el) {
  root = el;
  const s = store.get(), now = Date.now();
  const b = s.settings.breath;
  const bs = breathStats(s.sessions, now);
  const todayKey = dayKey(now);
  const waterMl = s.water[todayKey] || 0;

  const ws = startOfWeek(now, s.settings.weekStart);
  const fastDays = new Set(s.fasts.map((r) => dayKey(r.end)));
  const breathDays = new Set(s.sessions.map((x) => dayKey(x.end)));
  const week = Array.from({ length: 7 }, (_, i) => {
    const ts = addDays(ws, i), k = dayKey(ts), d = new Date(ts);
    return `<div class="d ${k === todayKey ? 'today' : ''}"><span>${d.toLocaleDateString(locale(), { weekday: 'narrow' }).toUpperCase()}</span><span class="n">${d.getDate()}</span>
      <span class="marks"><i class="f ${fastDays.has(k) ? 'on' : ''}"></i><i class="b ${breathDays.has(k) ? 'on' : ''}"></i></span></div>`;
  }).join('');

  const showTip = isIOS() && !isStandalone() && !s.installTipDismissed;
  const mins = Math.round(estimateMs(b) / 60000);
  const sessionsToday = `${bs.today} ${N(bs.today, 'session', 'sessions', 'sessão', 'sessões')}`;

  el.innerHTML = `
    <header class="head">
      <div><h1>${greeting(now)}</h1><p class="sub">${esc(fmtLongDate(now))}</p></div>
      <div class="head-tools">${headTools()}</div>
    </header>

    ${fastingHero(s, now)}

    <div class="breath-card">
      <div class="orb" aria-hidden="true"></div>
      <div style="flex:1;min-width:0">
        <div class="title">${L('Breathe', 'Respirar')}</div>
        <div class="small muted">${b.rounds} ${N(b.rounds, 'round', 'rounds', 'rodada', 'rodadas')}, ${L('about', 'cerca de')} ${mins} min</div>
        <div class="small" style="margin-top:2px">${bs.today ? `${sessionsToday} ${L('today', 'hoje')}` : L('None yet today', 'Nenhuma hoje ainda')}</div>
      </div>
      <button class="btn small" data-act="today-breathe">${bs.today ? L('Again', 'De novo') : L('Start', 'Iniciar')}</button>
    </div>

    ${showTip ? `<div class="tip section" style="margin-top:14px">${icon('share', 22)}<div class="grow"><b>${L('Keep Vital on your Home Screen', 'Deixe o Vital na Tela de Início')}</b><div class="muted small" style="margin-top:3px">${L('Tap the Share button in Safari, then “Add to Home Screen”. It opens full screen and keeps your data safely stored.', 'Toque em Compartilhar no Safari e depois em “Adicionar à Tela de Início”. Ele abre em tela cheia e guarda seus dados com segurança.')}</div></div><button class="icon-btn" data-act="tip-dismiss" aria-label="${L('Dismiss', 'Dispensar')}" style="width:34px;height:34px">${icon('close', 16)}</button></div>` : ''}

    <div class="rows" style="margin-top:14px">
      <div class="row"><span class="badge">${icon('drop', 18)}</span>
        <span class="grow"><span class="t">${L('Water', 'Água')}</span><div class="d num">${waterMl} ${L('of', 'de')} ${s.settings.waterGoalMl} ml</div></span>
        <button class="btn ghost small" data-act="today-water" aria-label="${L('Add a glass of water', 'Adicionar um copo de água')}">${icon('plus', 16)} ${s.settings.glassMl} ml</button></div>
    </div>

    ${foodSection()}

    <section class="section">
      <h2 class="h2">${L('This week', 'Esta semana')}</h2>
      <div class="week">${week}</div>
      <div class="legend"><span><i class="dot f"></i>${L('Fast', 'Jejum')}</span><span><i class="dot b"></i>${L('Breathing', 'Respiração')}</span></div>
    </section>
`;
}

function tick() {
  if (!root || !root.isConnected) return;
  const a = store.get().activeFast;
  if (!a) { if (lastStage !== -1) render(root); return; }
  const el = F.elapsedMs(a, Date.now());
  if (stageIndexAt(el / HOUR) !== lastStage || !$('#th-time', root)) return render(root);
  $('#th-time', root).textContent = fmtHMS(el);
  $('#th-time', root).classList.toggle('long', el >= 100 * HOUR);
  setRing($('#th-ring svg', root), journeyFraction(el / HOUR));
}

act('today-start-fast', () => { startFastNow(); location.hash = '#/fast'; });
act('today-breathe', () => startSession());
act('today-water', () => { addWater(1); toast(L('Water added', 'Água adicionada')); });
act('tip-dismiss', () => store.update((s) => { s.installTipDismissed = true; }));

export default { render, tick };
