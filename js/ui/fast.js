import * as store from '../store.js';
import { $, act, icon, ring, setRing, esc, toast, sheet, confirmSheet, seg, barChart, lineChart, stepper, steps, headTools } from './kit.js';
import { HOUR, dayKey, addDays, addMonths, startOfDay, monthGrid, weekdayLabels, parseDayKey, fmtHMS, fmtDur, fmtClockDay, fmtWhen, fmtWhenLower, fmtDay, fmtMonthYear, fmtHours, toLocalInput, fromLocalInput } from '../lib/time.js';
import * as F from '../lib/fasting.js';
import { STAGES, stageAt, ringSegments, ringFraction } from '../lib/stages.js';
import { L, N, dec, cap, locale } from '../lib/i18n.js';
import { ringMarks, stageRow, stageIcon } from './stageview.js';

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
  const h = fmtHours(s.settings.plan.fastH);
  toast(L(`Fast started. Goal: ${h} hours`, `Jejum iniciado. Meta: ${h} horas`));
}

export function addWater(glasses) {
  store.update((st) => {
    const k = dayKey(Date.now());
    st.water[k] = Math.max(0, (st.water[k] || 0) + glasses * st.settings.glassMl);
  });
}

const stageSegments = (targetH) => ringSegments(targetH);

// "16 h fast, 8 h to eat" for daily plans; "72 h fast, 3 days" for longer ones.
const days = (h) => { const d = dec(String(Math.round((h / 24) * 10) / 10)); return L(`${d} days`, `${d} dias`); };
const planSummary = (h, bold = false) => {
  const f = bold ? `<b>${fmtHours(h)} h</b>` : `${fmtHours(h)} h`;
  return h > 24 ? L(`${f} fast, ${days(h)}`, `${f} de jejum, ${days(h)}`)
    : L(`${f} fast, ${fmtHours(24 - h)} h to eat`, `${f} de jejum, ${fmtHours(24 - h)} h para comer`);
};

const goalText = (el, target) => (el >= target
  ? L(`Goal reached, <b>${fmtDur(el - target)}</b> over`, `Meta atingida, <b>${fmtDur(el - target)}</b> a mais`)
  : L(`<b>${fmtDur(target - el)}</b> to go`, `faltam <b>${fmtDur(target - el)}</b>`));

// ---------------------------------------------------------------- timer

function timerView(s, now) {
  const a = s.activeFast, plan = s.settings.plan, label = F.planLabel(plan);
  let dial, below;

  if (a) {
    const el = F.elapsedMs(a, now), target = a.targetH * HOUR, hours = el / HOUR, st = stageAt(hours);
    const done = el >= target;
    lastKey = `a|${st.id}|${done}|${!!a.pausedAt}|${hours >= 100}`;
    dial = `<div class="dial" id="dial">${ring({ progress: ringFraction(hours, a.targetH), segments: stageSegments(a.targetH), width: 7 })}
      ${ringMarks(a.targetH, hours)}
      <div class="core">
        <div class="state"><i class="dot ${a.pausedAt ? '' : 'pulse-dot'}" style="--c:${st.color}"></i>${a.pausedAt ? L('Paused', 'Pausado') : L('Fasting', 'Em jejum')}</div>
        <div class="clock num ${hours >= 100 ? 'long' : ''}" id="clock">${fmtHMS(el)}</div>
        <div class="goal" id="goal">${goalText(el, target)}</div>
      </div></div>`;
    below = `
      <button class="stage-link" data-act="stage-open" data-i="${STAGES.indexOf(st)}" style="--c:${st.color}">
        <span class="mark now" style="--c:${st.color}">${stageIcon(st, 17)}</span>
        <span class="grow"><span class="t">${esc(st.name)}</span><div class="d">${esc(st.range)}</div></span>${icon('right', 18)}
      </button>
      <div class="linear" aria-label="${L('Fasting progress', 'Progresso do jejum')}">
        <div class="bar"><div class="eat" style="width:${Math.max(0, (24 - a.targetH) / 24) * 100}%"></div><div class="fill" id="lin" style="width:${Math.min(1, el / (Math.max(24, a.targetH) * HOUR)) * 100}%"></div></div>
        <div class="ends">
          <button data-act="fast-edit-start" aria-label="${L('Change start time', 'Alterar início')}">${L('Started', 'Início')}<b>${esc(fmtWhen(a.start, now))} ${icon('edit', 14)}</b></button>
          <div>${L('Goal', 'Meta')}, ${fmtHours(a.targetH)} h<b id="goal-at">${esc(fmtWhen(F.goalTime(a, now), now))}</b></div>
        </div>
      </div>
      <div class="actions btn-row">
        ${a.pausedAt ? `<button class="btn ghost" data-act="fast-resume">${icon('play', 18)} ${L('Resume', 'Retomar')}</button>` : `<button class="btn ghost" data-act="fast-pause">${icon('pause', 18)} ${L('Pause', 'Pausar')}</button>`}
        <button class="btn" data-act="fast-end">${L('End fast', 'Encerrar jejum')}</button>
      </div>`;
  } else {
    const win = F.eatingWindow(s.lastFastEnd, plan, now);
    const last = F.sortRecords(s.fasts)[0];
    let stages = '';
    if (win && win.open) {
      lastKey = 'eat';
      const sameDay = dayKey(win.closesAt) === dayKey(now);
      dial = `<div class="dial" id="dial">${ring({ progress: win.since / win.length, colors: ['#8EA2FF', '#6FD3C7'], width: 7 })}
        <div class="core"><div class="state"><i class="dot" style="--c:var(--tide)"></i>${L('Eating window', 'Janela de alimentação')}</div>
        <div class="clock num" id="clock">${fmtHMS(win.remaining)}</div>
        <div class="goal">${L('closes', 'fecha')} ${sameDay ? L('at ', 'às ') : ''}<b>${fmtClockDay(win.closesAt, now)}</b></div></div></div>`;
      // The ring is counting the eating window here, so the stages go below it.
      stages = `<section class="section"><h2 class="h2">${L('Stages of a fast', 'Fases do jejum')}</h2>${stageRow()}</section>`;
    } else {
      lastKey = 'idle';
      dial = `<div class="dial" id="dial">${ring({ progress: 0, segments: stageSegments(plan.fastH), width: 7, dim: true })}
        ${ringMarks(plan.fastH, null)}
        <div class="core"><div class="state">${L('Not fasting', 'Fora do jejum')}</div>
        <div class="clock serif" style="font-weight:400;letter-spacing:0">${esc(label)}</div>
        <div class="goal">${planSummary(plan.fastH, true)}</div></div></div>`;
    }
    below = `
      <div class="actions"><button class="btn wide" data-act="fast-start">${L(`Start ${esc(label)} fast`, `Iniciar jejum ${esc(label)}`)}</button></div>
      <p class="small muted center" style="margin-top:14px">${last
        ? L(`Last fast: ${fmtDur(F.recordDuration(last))}, ended ${esc(fmtWhenLower(last.end, now))}.`, `Último jejum: ${fmtDur(F.recordDuration(last))}, terminou ${esc(fmtWhenLower(last.end, now))}.`)
        : L('Tap an icon on the ring to see what happens at each stage. Start the timer when you finish your last meal.', 'Toque em um ícone do círculo para ver o que acontece em cada fase. Inicie o timer quando terminar a última refeição.')}</p>${stages}`;
  }

  const k = dayKey(now), ml = s.water[k] || 0, goal = s.settings.waterGoalMl;
  const glasses = Math.ceil(goal / s.settings.glassMl), filled = Math.floor(ml / s.settings.glassMl);
  return `${dial}${below}
    <section class="section">
      <div class="panel">
        <div class="water">
          <div style="flex:1"><div class="h3">${L('Water today', 'Água hoje')}</div><div class="muted small num">${ml} ${L('of', 'de')} ${goal} ml</div></div>
          <button class="icon-btn" data-act="water-minus" aria-label="${L('Remove a glass', 'Remover um copo')}" ${ml <= 0 ? 'disabled style="opacity:.35"' : ''}>${icon('minus', 18)}</button>
          <button class="btn small" data-act="water-plus" style="--accent:var(--sky);--accent-2:var(--tide);--on-accent:#0e1b22">${icon('plus', 16)} ${L('Glass', 'Copo')}</button>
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
    <span class="grow"><span class="t num">${fmtDur(F.recordDuration(r))}</span><div class="d">${esc(fmtWhen(r.start, now))} ${L('to', 'até')} ${esc(fmtWhenLower(r.end, now))}</div></span>
    <span class="end">${met ? L('Goal met', 'Meta atingida') : `${L('of', 'de')} ${fmtHours(r.targetH)} h`} ${icon('right', 16)}</span></button>`;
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
    const lbl = `${fmtDay(c.ts, { day: 'numeric', month: 'long' })}${rs.length ? `, ${rs.length} ${N(rs.length, 'fast', 'fasts', 'jejum', 'jejuns')}` : ''}`;
    return `<button class="${cls}" data-act="cal-day" data-k="${c.key}" aria-label="${esc(lbl)}">${c.day}</button>`;
  }).join('');

  const monthEnd = addMonths(viewMonth, 1);
  let list = F.sortRecords(s.fasts);
  let heading;
  if (selectedDay) { list = list.filter((r) => dayKey(r.end) === selectedDay); heading = cap(fmtDay(parseDayKey(selectedDay), { weekday: 'long', day: 'numeric', month: 'long' })); }
  else { list = list.filter((r) => r.end >= viewMonth && r.end < monthEnd); heading = L('Fasts this month', 'Jejuns do mês'); }
  const isThisMonth = dayKey(viewMonth) === dayKey(new Date(new Date(now).getFullYear(), new Date(now).getMonth(), 1).getTime());

  return `
    <div class="cal-head">
      <button class="icon-btn" data-act="cal-prev" aria-label="${L('Previous month', 'Mês anterior')}">${icon('left', 20)}</button>
      <div class="h2">${esc(fmtMonthYear(viewMonth))}</div>
      <button class="icon-btn" data-act="cal-next" aria-label="${L('Next month', 'Próximo mês')}" ${isThisMonth ? 'disabled style="opacity:.3"' : ''}>${icon('right', 20)}</button>
    </div>
    <div class="cal">${weekdayLabels(s.settings.weekStart).map((w) => `<div class="wd">${w}</div>`).join('')}${grid}</div>
    <div class="legend"><span><i class="dot" style="--c:var(--ember)"></i>${L('Goal met', 'Meta atingida')}</span><span><i class="dot" style="background:none;box-shadow:inset 0 0 0 1.5px var(--ember)"></i>${L('Fasted, under goal', 'Jejum abaixo da meta')}</span></div>

    <section class="section">
      <div class="spread" style="margin-bottom:14px"><h2 class="h2">${esc(heading)}</h2>${selectedDay ? `<button class="btn quiet small" data-act="cal-clear">${L('Show month', 'Ver o mês')}</button>` : ''}</div>
      ${list.length ? `<div class="rows">${list.map((r) => recordRow(r, now)).join('')}</div>` : `<div class="empty">${icon('calendar', 34)}<div class="h3">${s.fasts.length ? L('No fasts here', 'Nenhum jejum aqui') : L('Your fasts will appear here', 'Seus jejuns vão aparecer aqui')}</div><p>${s.fasts.length ? L('Nothing was recorded for this period.', 'Nada registrado neste período.') : L('Finish a fast with the timer, or add one you already did.', 'Termine um jejum com o timer ou adicione um que você já fez.')}</p></div>`}
      <button class="btn ghost wide" data-act="fast-add" style="margin-top:14px">${icon('plus', 18)} ${L('Add a past fast', 'Adicionar jejum passado')}</button>
    </section>`;
}

// ---------------------------------------------------------------- insights

function insightsView(s, now) {
  const ws = s.settings.weekStart;
  const series = insightMode === 'weekly' ? F.weeklySeries(s.fasts, now, 8, ws) : insightMode === 'monthly' ? F.monthlySeries(s.fasts, now, 6) : F.dailySeries(s.fasts, now, 7);
  const [from, to] = F.rangeFor(insightMode, now, ws);
  const sum = F.summary(F.inRange(s.fasts, from, to));
  const streak = F.fastStreaks(s.fasts, now);
  const cons = F.consistency(s.fasts, now, 30);
  const all = F.summary(s.fasts);
  const span = { daily: L('last 7 days', 'últimos 7 dias'), weekly: L('last 8 weeks', 'últimas 8 semanas'), monthly: L('last 6 months', 'últimos 6 meses') }[insightMode];
  if (!s.fasts.length) {
    return `<div class="empty">${icon('chart', 34)}<div class="h3">${L('No insights yet', 'Ainda sem dados')}</div><p>${L('Complete your first fast and your averages, totals and streaks will build up here.', 'Complete o primeiro jejum e suas médias, totais e sequências vão aparecer aqui.')}</p><a class="btn small" href="#/fast">${L('Open the timer', 'Abrir o timer')}</a></div>`;
  }
  const hoursFasted = L('Hours fasted', 'Horas de jejum');
  return `
    ${seg('insight', [['daily', L('Daily', 'Diário')], ['weekly', L('Weekly', 'Semanal')], ['monthly', L('Monthly', 'Mensal')]], insightMode, 'small')}
    <div class="panel">
      <div class="spread" style="margin-bottom:8px"><div class="h3">${hoursFasted}</div><div class="small muted">${span}</div></div>
      ${barChart(series.map((d) => ({ label: d.label, value: d.hours })), { target: insightMode === 'daily' ? s.settings.plan.fastH : 0, label: `${hoursFasted}, ${span}` })}
    </div>
    <div class="stats" style="margin-top:14px">
      <div class="stat"><b>${fmtHours(sum.avgH)}<small>h</small></b><span>${L('Average fast', 'Média por jejum')}</span></div>
      <div class="stat"><b>${fmtHours(sum.totalH)}<small>h</small></b><span>${L('Total fasting hours', 'Total de horas')}</span></div>
      <div class="stat"><b>${sum.count}</b><span>${L('Fasts completed', 'Jejuns concluídos')}</span></div>
      <div class="stat"><b>${fmtHours(sum.longestH)}<small>h</small></b><span>${L('Longest fast', 'Jejum mais longo')}</span></div>
    </div>
    <section class="section">
      <h2 class="h2">${L('Consistency', 'Constância')}</h2>
      <div class="stats three">
        <div class="stat"><b>${streak.current}</b><span>${L('Current streak, days', 'Sequência atual, dias')}</span></div>
        <div class="stat"><b>${streak.best}</b><span>${L('Best streak, days', 'Melhor sequência, dias')}</span></div>
        <div class="stat"><b>${Math.round(cons.rate * 100)}<small>%</small></b><span>${L(`Goal days, last ${cons.span}`, `Dias com meta, últimos ${cons.span}`)}</span></div>
      </div>
      <p class="small muted" style="margin-top:12px">${L(
    `A day counts when a fast that reached its goal ended on it. All time: ${all.count} ${all.count === 1 ? 'fast' : 'fasts'}, ${fmtHours(all.totalH)} hours, ${Math.round(all.goalRate * 100)}% reached their goal.`,
    `Um dia conta quando um jejum que atingiu a meta terminou nele. No total: ${all.count} ${all.count === 1 ? 'jejum' : 'jejuns'}, ${fmtHours(all.totalH)} horas, ${Math.round(all.goalRate * 100)}% atingiram a meta.`)}</p>
    </section>`;
}

// ---------------------------------------------------------------- log (weight and water)

function logView(s, now) {
  const unit = s.settings.units;
  const sorted = [...s.weights].sort((a, b) => a.ts - b.ts);
  const trend = F.weightTrend(s.weights);
  const disp = (kg) => dec(F.toDisplayWeight(kg, unit).toFixed(1));
  const change = trend ? F.toDisplayWeight(trend.change, unit) : 0;
  const waterSeries = Array.from({ length: 7 }, (_, i) => { const ts = addDays(startOfDay(now), i - 6); return { label: new Date(ts).toLocaleDateString(locale(), { weekday: 'narrow' }).toUpperCase(), value: (s.water[dayKey(ts)] || 0) / 1000 }; });
  const last7 = L('last 7 days', 'últimos 7 dias');
  return `
    <h2 class="h2" style="margin-bottom:14px">${L('Weight', 'Peso')}</h2>
    <div class="panel">
      <form id="weight-form" class="spread" style="align-items:flex-end">
        <label class="field" style="flex:1"><span>${L('Today’s weight', 'Peso de hoje')}, ${unit}</span>
          <input class="input num" id="weight-in" inputmode="decimal" autocomplete="off" placeholder="${trend ? disp(trend.latest.kg) : dec(unit === 'kg' ? '70.0' : '154.0')}" aria-describedby="weight-err"></label>
        <button class="btn" type="submit">${L('Save', 'Salvar')}</button>
      </form>
      <div class="error" id="weight-err" role="alert"></div>
      ${sorted.length ? `
        <div class="stats three" style="margin:6px 0 16px">
          <div class="stat"><b>${disp(trend.latest.kg)}</b><span>${L('Latest', 'Último')}, ${unit}</span></div>
          <div class="stat"><b>${disp(trend.first.kg)}</b><span>${L('First', 'Primeiro')}, ${unit}</span></div>
          <div class="stat"><b>${change > 0 ? '+' : ''}${dec(change.toFixed(1))}</b><span>${L('Change', 'Variação')}, ${unit}</span></div>
        </div>
        ${lineChart(sorted.map((w) => ({ x: w.ts, y: F.toDisplayWeight(w.kg, unit), label: fmtDay(w.ts, { day: 'numeric', month: 'short' }) })), { label: L('Weight history', 'Histórico de peso'), fmt: (v) => dec(v.toFixed(1)) })}`
      : `<p class="small muted">${L('Log your weight now and then to see the trend. Daily swings of a kilo or two are normal and mostly water.', 'Registre seu peso de vez em quando para ver a tendência. Variações de um ou dois quilos no dia são normais e quase sempre água.')}</p>`}
    </div>
    ${sorted.length ? `<div class="rows" style="margin-top:14px">${[...sorted].reverse().slice(0, 30).map((w) => `<div class="row"><span class="grow"><span class="t num">${disp(w.kg)} ${unit}</span><div class="d">${esc(fmtWhen(w.ts, now))}</div></span><button class="icon-btn" data-act="weight-del" data-id="${esc(w.id)}" aria-label="${L('Delete entry', 'Apagar registro')}">${icon('trash', 18)}</button></div>`).join('')}</div>` : ''}

    <section class="section">
      <h2 class="h2">${L('Water', 'Água')}</h2>
      <div class="panel">
        <div class="spread" style="margin-bottom:8px"><div class="h3">${L('Litres per day', 'Litros por dia')}</div><div class="small muted">${last7}</div></div>
        ${barChart(waterSeries, { colors: ['#6FD3C7', '#8EA2FF'], target: s.settings.waterGoalMl / 1000, unit: 'l', label: `${L('Water', 'Água')}, ${last7}` })}
        <hr class="rule">
        <div class="spread"><div><div class="h3">${L('Daily goal', 'Meta diária')}</div><div class="small muted">${L('Adjust to what suits you', 'Ajuste como preferir')}</div></div>${stepper('water-goal', `${s.settings.waterGoalMl} ml`)}</div>
        <div class="spread" style="margin-top:14px"><div><div class="h3">${L('Glass size', 'Tamanho do copo')}</div></div>${stepper('glass', `${s.settings.glassMl} ml`)}</div>
      </div>
    </section>`;
}

// ---------------------------------------------------------------- render

const tabs = () => [['', 'Timer'], ['history', L('History', 'Histórico')], ['insights', L('Insights', 'Resumo')], ['log', L('Log', 'Registro')]];

function render(el, subRoute = '') {
  const TABS = tabs();
  root = el; sub = TABS.some(([v]) => v === subRoute) ? subRoute : '';
  const s = store.get(), now = Date.now();
  const content = sub === 'history' ? historyView(s, now) : sub === 'insights' ? insightsView(s, now) : sub === 'log' ? logView(s, now) : timerView(s, now);
  const label = esc(F.planLabel(s.settings.plan));
  el.innerHTML = `
    <header class="head">
      <div><h1>${L('Fasting', 'Jejum')}</h1></div>
      <div class="head-tools"><button class="chip" style="min-height:42px;padding:0 14px" data-act="plan-open" aria-label="${L('Change fasting plan', 'Mudar plano de jejum')}">${label}</button>${headTools()}</div>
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
    if (lastKey !== `a|${st.id}|${el >= target}|${!!a.pausedAt}|${el >= 100 * HOUR}`) return render(root, sub);
    $('#clock', root).textContent = fmtHMS(el);
    $('#goal', root).innerHTML = goalText(el, target);
    setRing($('#dial svg', root), ringFraction(el / HOUR, a.targetH));
    $('#lin', root).style.width = `${Math.min(1, el / (Math.max(24, a.targetH) * HOUR)) * 100}%`;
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
act('fast-pause', () => { store.update((s) => { s.activeFast = F.pauseFast(s.activeFast, Date.now()); }); toast(L('Fast paused. The clock is stopped.', 'Jejum pausado. O relógio parou.')); });
act('fast-resume', () => { store.update((s) => { s.activeFast = F.resumeFast(s.activeFast, Date.now()); }); toast(L('Fast resumed', 'Jejum retomado')); });

act('fast-end', () => {
  const a = store.get().activeFast;
  if (!a) return;
  const now = Date.now(), el = F.elapsedMs(a, now), met = el >= a.targetH * HOUR;
  const d = `<b style="color:var(--moon)">${fmtDur(el)}</b>`, g = fmtHours(a.targetH);
  sheet({
    title: L('End this fast?', 'Encerrar este jejum?'),
    body: `<p class="muted">${met
      ? L(`You have fasted for ${d}, past your ${g}-hour goal.`, `Você jejuou por ${d}, além da sua meta de ${g} horas.`)
      : L(`You have fasted for ${d} of your ${g}-hour goal. Stopping early is always fine.`, `Você jejuou por ${d} da sua meta de ${g} horas. Tudo bem parar antes.`)}</p>
      <div class="stack" style="margin-top:22px">
        <button class="btn wide" data-do="save">${L('End and save', 'Encerrar e salvar')}</button>
        <button class="btn ghost wide" data-close>${L('Keep fasting', 'Continuar em jejum')}</button>
        <button class="btn quiet wide" data-do="discard">${L('End without saving', 'Encerrar sem salvar')}</button>
      </div>`,
    onMount: (el2, close) => el2.addEventListener('click', (e) => {
      const what = e.target.closest('[data-do]')?.dataset.do;
      if (!what) return;
      const end = Date.now();
      close();
      store.update((s) => {
        if (!s.activeFast) return;
        if (what === 'save') { const rec = F.finishFast(s.activeFast, end); s.fasts.push(rec); s.lastFastEnd = end; }
        s.activeFast = null;
      });
      toast(what === 'save' ? L(`Fast saved: ${fmtDur(el)}`, `Jejum salvo: ${fmtDur(el)}`) : L('Fast ended, not saved', 'Jejum encerrado, não salvo'));
    }),
  });
});

act('fast-edit-start', () => {
  const a = store.get().activeFast;
  if (!a) return;
  sheet({
    title: L('When did you start?', 'Quando você começou?'),
    body: `<label class="field"><span>${L('Start of this fast', 'Início deste jejum')}</span><input class="input" type="datetime-local" id="es-in" value="${toLocalInput(a.start)}" max="${toLocalInput(Date.now())}"></label>
      <div class="error" id="es-err" role="alert"></div>
      <button class="btn wide" id="es-save">${L('Save start time', 'Salvar início')}</button>`,
    onMount: (el, close) => $('#es-save', el).addEventListener('click', () => {
      const start = fromLocalInput($('#es-in', el).value);
      const err = F.validateStart(start, Date.now(), store.get().fasts);
      if (err) { $('#es-err', el).textContent = err; return; }
      close();
      store.update((s) => { s.activeFast = { ...s.activeFast, start, pausedMs: 0, pausedAt: s.activeFast.pausedAt && s.activeFast.pausedAt > start ? s.activeFast.pausedAt : null, goalNotified: false }; });
      toast(L('Start time updated', 'Início atualizado'));
    }),
  });
});

function recordForm(r, isNew) {
  const now = Date.now();
  sheet({
    title: isNew ? L('Add a past fast', 'Adicionar jejum passado') : L('Edit fast', 'Editar jejum'),
    body: `<div class="stack">
        <label class="field"><span>${L('Started', 'Início')}</span><input class="input" type="datetime-local" id="rf-start" value="${toLocalInput(r.start)}" max="${toLocalInput(now)}"></label>
        <label class="field"><span>${L('Ended', 'Fim')}</span><input class="input" type="datetime-local" id="rf-end" value="${toLocalInput(r.end)}" max="${toLocalInput(now)}"></label>
        <label class="field"><span>${L('Goal for this fast, hours', 'Meta deste jejum, horas')}</span><input class="input num" id="rf-goal" inputmode="decimal" value="${fmtHours(r.targetH)}"></label>
      </div>
      <p class="small muted" id="rf-len" style="margin-top:12px"></p>
      <div class="error" id="rf-err" role="alert"></div>
      <div class="stack"><button class="btn wide" id="rf-save">${isNew ? L('Add fast', 'Adicionar jejum') : L('Save changes', 'Salvar alterações')}</button>
      ${isNew ? '' : `<button class="btn danger wide" id="rf-del">${L('Delete this fast', 'Apagar este jejum')}</button>`}</div>`,
    onMount: (el, close) => {
      const read = () => ({ start: fromLocalInput($('#rf-start', el).value), end: fromLocalInput($('#rf-end', el).value), goal: Number($('#rf-goal', el).value.replace(',', '.')) });
      const showLen = () => { const v = read(); $('#rf-len', el).textContent = v.end > v.start ? `${L('Length', 'Duração')}: ${fmtDur(v.end - v.start - (isNew ? 0 : Math.min(r.pausedMs || 0, v.end - v.start)))}` : ''; };
      showLen();
      el.addEventListener('input', showLen);
      $('#rf-save', el).addEventListener('click', () => {
        const v = read();
        let err = F.validateTimes(v.start, v.end, Date.now(), store.get().fasts, r.id);
        const a = store.get().activeFast;
        if (!err && a && v.end > a.start) err = L('These times overlap the fast in progress.', 'Esses horários se sobrepõem ao jejum em andamento.');
        if (!err && !(v.goal >= 1 && v.goal <= F.MAX_FAST_H)) err = L(`The goal must be between 1 and ${F.MAX_FAST_H} hours.`, `A meta precisa ficar entre 1 e ${F.MAX_FAST_H} horas.`);
        if (err) { $('#rf-err', el).textContent = err; return; }
        close();
        store.update((s) => {
          const next = { id: r.id, start: v.start, end: v.end, pausedMs: isNew ? 0 : Math.min(r.pausedMs || 0, v.end - v.start), targetH: F.clampFastHours(v.goal), planId: r.planId };
          const i = s.fasts.findIndex((x) => x.id === r.id);
          if (i >= 0) s.fasts[i] = next; else s.fasts.push(next);
          const latest = Math.max(...s.fasts.map((x) => x.end));
          s.lastFastEnd = s.fasts.length ? latest : null;
        });
        toast(isNew ? L('Fast added', 'Jejum adicionado') : L('Fast updated', 'Jejum atualizado'));
      });
      $('#rf-del', el)?.addEventListener('click', async () => {
        close();
        if (!(await confirmSheet({ title: L('Delete this fast?', 'Apagar este jejum?'), text: L('It will be removed from your history and statistics. This cannot be undone.', 'Ele será removido do histórico e das estatísticas. Não dá para desfazer.'), confirm: L('Delete', 'Apagar'), danger: true }))) return;
        store.update((s) => { s.fasts = s.fasts.filter((x) => x.id !== r.id); s.lastFastEnd = s.fasts.length ? Math.max(...s.fasts.map((x) => x.end)) : null; });
        toast(L('Fast deleted', 'Jejum apagado'));
      });
    },
  });
}

act('fast-edit', (t) => { const r = store.get().fasts.find((x) => x.id === t.dataset.id); if (r) recordForm(r, false); });
act('fast-add', () => {
  const s = store.get(), now = Date.now();
  let end = selectedDay && selectedDay !== dayKey(now) ? parseDayKey(selectedDay) + 12 * HOUR : now - HOUR;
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
  if (!Number.isFinite(v) || kg < 25 || kg > 350) {
    const ex = dec(unit === 'kg' ? '70.5' : '155.5');
    $('#weight-err', root).textContent = L(`Enter a weight in ${unit}, for example ${ex}.`, `Informe um peso em ${unit}, por exemplo ${ex}.`);
    return;
  }
  const now = Date.now();
  store.update((s) => {
    s.weights = s.weights.filter((w) => dayKey(w.ts) !== dayKey(now)); // one entry per day
    s.weights.push({ id: F.newId(now), ts: now, kg });
  });
  toast(L('Weight saved', 'Peso salvo'));
}
act('weight-del', async (t) => {
  if (!(await confirmSheet({ title: L('Delete this entry?', 'Apagar este registro?'), text: L('The weight entry will be removed from your history.', 'O registro de peso será removido do histórico.'), confirm: L('Delete', 'Apagar'), danger: true }))) return;
  store.update((s) => { s.weights = s.weights.filter((w) => w.id !== t.dataset.id); });
});

// Plan picker --------------------------------------------------------------
export function openPlans() {
  const draw = (el) => {
    const plan = store.get().settings.plan;
    const custom = !F.findPreset(plan.id);
    const row = (p) => `<button class="plan" role="radio" aria-checked="${p.id === plan.id}" data-plan="${p.id}"><span class="name">${p.name}</span><span class="note">${esc(p.note)}</span><span class="tick">${icon('check', 14)}</span></button>`;
    el.innerHTML = `
      <div role="radiogroup" aria-label="${L('Fasting plan', 'Plano de jejum')}">
      ${F.PRESETS.map(row).join('')}
      <div class="h3" style="margin:22px 0 10px">${L('Longer fasts', 'Jejuns longos')}</div>
      ${F.LONG_PRESETS.map(row).join('')}
      <button class="plan" role="radio" aria-checked="${custom}" data-plan="custom"><span class="name">${L('Custom', 'Personalizado')}</span><span class="note">${custom ? `${planSummary(plan.fastH)}.` : L('Any length from 1 hour to 7 days.', 'Qualquer duração, de 1 hora a 7 dias.')}</span><span class="tick">${icon('check', 14)}</span></button>
      </div>
      ${custom ? `<div class="panel tight" style="margin-top:10px"><div class="spread"><div class="h3">${L('Fasting hours', 'Horas de jejum')}</div>
          <span class="stepper"><button data-cp="-1" aria-label="${L('One hour less', 'Uma hora a menos')}">${icon('minus', 18)}</button><output class="num" id="cp-out">${fmtHours(plan.fastH)} h</output><button data-cp="1" aria-label="${L('One hour more', 'Uma hora a mais')}">${icon('plus', 18)}</button></span></div>
        <input type="range" id="cp-range" min="1" max="${F.MAX_FAST_H}" step="1" value="${plan.fastH}" aria-label="${L('Fasting hours', 'Horas de jejum')}"></div>` : ''}
      <p class="small muted" style="margin-top:14px">${L('Fasts longer than 24 hours carry more risk. Speak to a doctor first.', 'Jejuns de mais de 24 horas têm mais risco. Fale antes com um médico.')}</p>`;
    $('#cp-range', el)?.addEventListener('input', (e) => { $('#cp-out', el).textContent = `${fmtHours(Number(e.target.value))} h`; });
    $('#cp-range', el)?.addEventListener('change', (e) => { setPlan({ id: 'custom', fastH: F.clampFastHours(Number(e.target.value)) }); draw(el); });
  };
  const setPlan = (plan) => store.update((s) => {
    s.settings.plan = plan;
    if (s.activeFast) s.activeFast = { ...s.activeFast, targetH: plan.fastH, planId: plan.id, goalNotified: false };
  });
  sheet({
    title: L('Fasting plan', 'Plano de jejum'),
    body: '<div id="plans"></div>',
    onMount: (el) => {
      const host = $('#plans', el);
      draw(host);
      host.addEventListener('click', (e) => {
        const step = e.target.closest('[data-cp]');
        if (step) { setPlan({ id: 'custom', fastH: F.clampFastHours(store.get().settings.plan.fastH + Number(step.dataset.cp)) }); draw(host); return; }
        const id = e.target.closest('[data-plan]')?.dataset.plan;
        if (!id) return;
        const preset = F.findPreset(id);
        const cur = store.get().settings.plan;
        setPlan(preset ? { id: preset.id, fastH: preset.fastH } : { id: 'custom', fastH: cur.fastH });
        draw(host);
        const h = fmtHours(store.get().settings.plan.fastH);
        if (store.get().activeFast) toast(L(`Goal for this fast is now ${h} hours`, `A meta deste jejum agora é de ${h} horas`));
      });
    },
  });
}
act('plan-open', () => openPlans());

export default { render, tick };
