import * as store from '../store.js';
import { $, act, icon, ring, setRing, esc, toast, headTools } from './kit.js';
import { HOUR, dayKey, addDays, startOfWeek, fmtHMS, fmtDur, fmtWhenLower, fmtClockDay, fmtLongDate, fmtMS, fmtHours } from '../lib/time.js';
import * as F from '../lib/fasting.js';
import { STAGES, stageIndexAt, ringSegments, ringFraction } from '../lib/stages.js';
import { breathStats, estimateMs } from '../lib/breath.js';
import { L, N, locale } from '../lib/i18n.js';
import { startSession } from './session.js';
import { startFastNow, addWater } from './fast.js';
import { stageIcon } from './stageview.js';

let root = null;
let lastStage = -1;

const greeting = (now) => {
  const h = new Date(now).getHours();
  return h < 5 ? L('Still up', 'Ainda acordado') : h < 12 ? L('Good morning', 'Bom dia') : h < 18 ? L('Good afternoon', 'Boa tarde') : L('Good evening', 'Boa noite');
};

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;

function stageStrip(hours, targetH) {
  const idx = stageIndexAt(hours);
  return `<div class="stage-strip" aria-hidden="true">${ringSegments(targetH).map((g) =>
    `<i class="${g.index < idx ? 'past' : g.index === idx ? 'now' : ''}" style="--c:${g.color};--w:${g.share.toFixed(4)}"></i>`).join('')}</div>`;
}

function fastingHero(s, now) {
  const a = s.activeFast;
  if (a) {
    const el = F.elapsedMs(a, now), target = a.targetH * HOUR, hours = el / HOUR;
    const idx = stageIndexAt(hours), stage = STAGES[idx];
    const g = fmtHours(a.targetH), goalAt = fmtWhenLower(F.goalTime(a, now), now);
    lastStage = idx;
    return `<div class="today-hero">
      <a href="#/fast" class="top" style="text-decoration:none">
        <div style="flex:1;min-width:0">
          <div class="label"><i class="dot ${a.pausedAt ? '' : 'pulse-dot'}" style="--c:var(--ember)"></i>${a.pausedAt ? L('Fast paused', 'Jejum pausado') : L('Fasting', 'Em jejum')}</div>
          <div class="time num ${hours >= 100 ? 'long' : ''}" id="th-time">${fmtHMS(el)}</div>
          <div class="of" id="th-of" data-done="${el >= target}">${el >= target ? L(`Goal of ${g} h reached`, `Meta de ${g} h atingida`) : L(`of ${g} h, goal ${goalAt}`, `de ${g} h, meta ${goalAt}`)}</div>
        </div>
        <div style="width:86px;flex:none" id="th-ring">${ring({ progress: ringFraction(hours, a.targetH), width: 10 })}</div>
      </a>
      ${stageStrip(hours, a.targetH)}
      <button class="stage-now" data-act="stage-open" data-i="${idx}" style="--c:${stage.color}">
        <span class="mark now" style="--c:${stage.color}">${stageIcon(stage, 15)}</span>
        <span class="grow"><span class="muted">${L('Stage now:', 'Fase agora:')}</span> <b>${esc(stage.name)}</b></span>${icon('right', 18)}
      </button>
    </div>`;
  }
  const win = F.eatingWindow(s.lastFastEnd, s.settings.plan, now);
  const label = esc(F.planLabel(s.settings.plan));
  if (win && win.open) {
    const left = `<span id="th-eat">${fmtDur(win.remaining)}</span>`;
    const sameDay = dayKey(win.closesAt) === dayKey(now), at = fmtClockDay(win.closesAt, now);
    return `<div class="today-hero">
      <a href="#/fast" class="top" style="text-decoration:none"><div style="flex:1">
        <div class="label"><i class="dot" style="--c:var(--tide)"></i>${L('Eating window', 'Janela de alimentação')}</div>
        <div class="idle">${L(`${left} left`, `Faltam ${left}`)}</div>
        <div class="of">${L(`Closes ${sameDay ? 'at ' : ''}${at}. Your next ${label} fast starts then.`, `Fecha ${sameDay ? 'às ' : ''}${at}. Seu próximo jejum ${label} começa aí.`)}</div>
      </div></a>
      <div style="margin-top:18px"><button class="btn small" data-act="today-start-fast">${L('Start fasting now', 'Começar o jejum agora')}</button></div>
    </div>`;
  }
  const fh = fmtHours(s.settings.plan.fastH);
  return `<div class="today-hero">
    <div class="label">${L('Not fasting', 'Fora do jejum')}</div>
    <div class="idle">${s.fasts.length ? L('Ready for your next fast', 'Pronto para o próximo jejum') : L('Ready when you are', 'Quando você quiser')}</div>
    <div class="of">${s.fasts.length
    ? L(`Your plan is ${label}: ${fh} hours of fasting.`, `Seu plano é ${label}: ${fh} horas de jejum.`)
    : L(`Your plan is ${label}. Start the timer after your last meal.`, `Seu plano é ${label}. Inicie o timer depois da última refeição.`)}</div>
    <div style="margin-top:18px"><button class="btn small" data-act="today-start-fast">${L(`Start ${label} fast`, `Iniciar jejum ${label}`)}</button></div>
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
      <button class="btn small" data-act="today-breathe" style="--accent:var(--tide);--accent-2:var(--sky);--on-accent:#0e1b22">${bs.today ? L('Again', 'De novo') : L('Start', 'Iniciar')}</button>
    </div>

    ${showTip ? `<div class="tip section" style="margin-top:14px">${icon('share', 22)}<div class="grow"><b>${L('Keep Vital on your Home Screen', 'Deixe o Vital na Tela de Início')}</b><div class="muted small" style="margin-top:3px">${L('Tap the Share button in Safari, then “Add to Home Screen”. It opens full screen and keeps your data safely stored.', 'Toque em Compartilhar no Safari e depois em “Adicionar à Tela de Início”. Ele abre em tela cheia e guarda seus dados com segurança.')}</div></div><button class="icon-btn" data-act="tip-dismiss" aria-label="${L('Dismiss', 'Dispensar')}" style="width:34px;height:34px">${icon('close', 16)}</button></div>` : ''}

    <section class="section">
      <h2 class="h2">${L('Today', 'Hoje')}</h2>
      <div class="rows">
        <a class="row" href="#/fast/history" style="text-decoration:none"><span class="badge" style="--c:var(--ember)">${icon('fast', 18)}</span>
          <span class="grow"><span class="t">${L('Fasting', 'Jejum')}</span><div class="d">${fastedToday ? L(`${fmtDur(fastedToday)} completed today`, `${fmtDur(fastedToday)} concluídos hoje`) : s.activeFast ? L('In progress', 'Em andamento') : L('Nothing completed yet', 'Nada concluído ainda')}</div></span>
          <span class="end">${icon('right', 16)}</span></a>
        <div class="row"><span class="badge" style="--c:var(--sky)">${icon('drop', 18)}</span>
          <span class="grow"><span class="t">${L('Water', 'Água')}</span><div class="d num">${waterMl} ${L('of', 'de')} ${s.settings.waterGoalMl} ml</div></span>
          <button class="btn ghost small" data-act="today-water" aria-label="${L('Add a glass of water', 'Adicionar um copo de água')}">${icon('plus', 16)} ${s.settings.glassMl} ml</button></div>
        <a class="row" href="#/breathe/history" style="text-decoration:none"><span class="badge" style="--c:var(--tide)">${icon('breathe', 18)}</span>
          <span class="grow"><span class="t">${L('Breathing', 'Respiração')}</span><div class="d">${bs.today ? `${sessionsToday} ${N(bs.today, 'completed', 'completed', 'concluída', 'concluídas')}` : L('No sessions yet', 'Nenhuma sessão ainda')}</div></span>
          <span class="end">${icon('right', 16)}</span></a>
      </div>
    </section>

    <section class="section">
      <h2 class="h2">${L('This week', 'Esta semana')}</h2>
      <div class="week">${week}</div>
      <div class="legend"><span><i class="dot" style="--c:var(--ember)"></i>${L('Fasting goal met', 'Meta de jejum atingida')}</span><span><i class="dot" style="--c:var(--tide)"></i>${L('Breathing session', 'Sessão de respiração')}</span></div>
    </section>

    <section class="section">
      <h2 class="h2">${L('Your progress', 'Seu progresso')}</h2>
      <div class="stats">
        <div class="stat"><b>${fs.current}<small>${N(fs.current, 'day', 'days', 'dia', 'dias')}</small></b><span>${L('Fasting streak', 'Sequência de jejum')}</span></div>
        <div class="stat"><b>${bs.streak.current}<small>${N(bs.streak.current, 'day', 'days', 'dia', 'dias')}</small></b><span>${L('Breathing streak', 'Sequência de respiração')}</span></div>
        <div class="stat"><b>${week7.count ? fmtHours(week7.avgH) : '0'}<small>h</small></b><span>${L('Average fast, last 7 days', 'Média por jejum, 7 dias')}</span></div>
        <div class="stat"><b>${bs.best ? fmtMS(bs.best) : '0:00'}</b><span>${L('Longest breath hold', 'Maior retenção')}</span></div>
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
    $('#th-time', root).classList.toggle('long', el >= 100 * HOUR);
    setRing($('#th-ring svg', root), ringFraction(el / HOUR, a.targetH));
    if (el >= a.targetH * HOUR && $('#th-of', root).dataset.done !== 'true') render(root);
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
act('today-water', () => { addWater(1); toast(L('Water added', 'Água adicionada')); });
act('tip-dismiss', () => store.update((s) => { s.installTipDismissed = true; }));

export default { render, tick };
