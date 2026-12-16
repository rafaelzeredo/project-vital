import * as store from '../store.js';
import { act, icon, esc } from './kit.js';
import { HOUR, fmtWhenLower } from '../lib/time.js';
import { elapsedMs } from '../lib/fasting.js';
import { STAGES, TIMELINE_HOURS, stageIndexAt, ringMarkers } from '../lib/stages.js';
import { L } from '../lib/i18n.js';

// The stages of a fast: icons that sit on the fasting ring, the figure in its
// centre, and the panel that opens when an icon is tapped. Nothing here is
// measured; the stage follows the clock.

export const stageIcon = (stage, size = 18) => icon(`s-${stage.id}`, size);

// Hours into the running fast, or null when not fasting.
export function liveHours() {
  const a = store.get().activeFast;
  return a ? elapsedMs(a, Date.now()) / HOUR : null;
}

// 'past' | 'now' | 'next' for stage i at `hours` into a fast ('' when not fasting).
export function stageState(i, hours) {
  if (hours === null || hours === undefined) return '';
  const idx = stageIndexAt(hours);
  return i < idx ? 'past' : i === idx ? 'now' : 'next';
}

let open = -1; // index of the stage shown in the panel, or -1
let panel = null;

// One icon per stage, evenly spaced around the ring. The ring in kit.js has
// radius 44 in a 100-unit box, so positions are percentages.
export function ringMarks(hours) {
  return ringMarkers(TIMELINE_HOURS).map((m) => {
    const rad = (m.angle * Math.PI) / 180;
    const x = 50 + 44 * Math.sin(rad), y = 50 - 44 * Math.cos(rad);
    return `<button class="mark ${stageState(m.index, hours)} ${m.index === open ? 'sel' : ''}" data-act="stage-open" data-i="${m.index}" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%" aria-label="${esc(m.stage.name)}. ${esc(m.stage.range)}">${stageIcon(m.stage, 16)}</button>`;
  }).join('');
}

// A seated figure in lotus position, drawn as one silhouette for this app.
export function lotus() {
  return `<svg class="lotus" viewBox="0 0 200 176" aria-hidden="true">
    <defs><linearGradient id="lotus-fill" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="176"><stop offset="0" stop-color="var(--fig-hi)"/><stop offset="1" stop-color="var(--fig-lo)"/></linearGradient></defs>
    <g fill="url(#lotus-fill)" stroke="url(#lotus-fill)" stroke-linecap="round" stroke-linejoin="round">
      <ellipse cx="100" cy="22" rx="13.5" ry="16.500" stroke="none"/>
      <path stroke="none" d="M94.500 36h11v9c6 4 20 5 27 10 5 4 5 10 1 15l-7 12c-2 10-3 22-2 32 1 8 3 14 6 20H69.500c3-6 5-12 6-20 1-10 0-22-2-32l-7-12c-4-5-4-11 1-15 7-5 21-6 27-10z"/>
      <path fill="none" stroke-width="12" d="M68 62c-8 14-14 28-17 42-3 12-9 22-17 31"/>
      <path fill="none" stroke-width="12" d="M132 62c8 14 14 28 17 42 3 12 9 22 17 31"/>
      <path stroke="none" d="M100 122c-28 0-58 5-78 14-12 5-14 16-2 21 22 9 52 13 80 13s58-4 80-13c12-5 10-16-2-21-20-9-50-14-78-14z"/>
    </g>
    <g fill="none" stroke="var(--night)" stroke-opacity=".5" stroke-width="2.200" stroke-linecap="round">
      <path d="M42 147c22 9 52 11 78 4"/><path d="M158 147c-22 9-52 11-78 4"/>
    </g>
  </svg>`;
}

// ---------------------------------------------------------------- stage panel
// A compact panel over the lower part of the screen. It is not modal: the ring
// stays visible and tapping another icon switches the stage shown.

function draw() {
  const s = STAGES[open], a = store.get().activeFast, hours = liveHours();
  const state = stageState(open, hours);
  let when = '';
  if (a) {
    const at = a.start + (a.pausedMs || 0) + (a.pausedAt ? Date.now() - a.pausedAt : 0) + s.from * HOUR;
    when = state === 'now' ? L('You are here now', 'Você está aqui agora')
      : state === 'past' ? `${L('Reached', 'Alcançada')} ${fmtWhenLower(at)}`
        : `${L('Around', 'Por volta de')} ${fmtWhenLower(at)}`;
  }
  panel.setAttribute('aria-label', s.name);
  panel.innerHTML = `
    <div class="sp-head">
      <span class="mark ${state || 'idle'}">${stageIcon(s, 16)}</span>
      <div class="grow"><h3>${esc(s.name)}</h3><div class="sp-meta">${esc(s.range)}${when ? `<span>${esc(when)}</span>` : ''}</div></div>
      <button class="icon-btn" data-sp="close" aria-label="${L('Close', 'Fechar')}">${icon('close', 18)}</button>
    </div>
    <div class="sp-body">
      <p>${esc(s.lead)}</p>
      <ul>${s.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
      <h4>${L('Hormones', 'Hormônios')}</h4>
      <p>${esc(s.more)}</p>
      <div class="sp-nav">
        <button class="btn ghost small" data-sp="prev" ${open === 0 ? 'disabled' : ''}>${icon('left', 16)} ${L('Previous', 'Anterior')}</button>
        <button class="btn ghost small" data-sp="next" ${open === STAGES.length - 1 ? 'disabled' : ''}>${L('Next', 'Próxima')} ${icon('right', 16)}</button>
      </div>
      ${s.from >= 24 ? `<p class="sp-note">${L('Fasts longer than 24 hours carry more risk. Speak to a doctor first.', 'Jejuns de mais de 24 horas têm mais risco. Fale antes com um médico.')}</p>` : ''}
      <p class="sp-note">${L('This is education, not medical advice. Fasting is not suitable for everyone.', 'Isto é educação, não orientação médica. O jejum não é indicado para todo mundo.')} <button class="link" data-act="health-info">${L('Read who should not fast without medical guidance.', 'Veja quem não deve jejuar sem orientação médica.')}</button></p>
    </div>`;
  panel.querySelector('.sp-body').scrollTop = 0;
  document.querySelectorAll('.dial .mark').forEach((m) => m.classList.toggle('sel', Number(m.dataset.i) === open));
}

export function closeStage() {
  if (!panel) return;
  const p = panel;
  panel = null; open = -1;
  document.body.classList.remove('stage-open');
  p.classList.add('out');
  setTimeout(() => p.remove(), 220);
  document.querySelectorAll('.dial .mark.sel').forEach((m) => m.classList.remove('sel'));
}

export function openStage(i = 0) {
  const next = Math.min(STAGES.length - 1, Math.max(0, i || 0));
  if (panel && next === open) { closeStage(); return; }
  open = next;
  if (!panel) {
    panel = document.createElement('div');
    panel.className = 'stage-panel';
    panel.setAttribute('role', 'dialog');
    panel.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sp]');
      if (!b || b.disabled) return;
      if (b.dataset.sp === 'close') closeStage();
      else { open += b.dataset.sp === 'next' ? 1 : -1; draw(); }
    });
    document.body.appendChild(panel);
    document.body.classList.add('stage-open');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  draw();
}

export const stageOpen = () => open;

act('stage-open', (t) => openStage(Number(t.dataset.i)));
window.addEventListener('hashchange', closeStage);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeStage(); });
