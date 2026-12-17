// Small shared UI toolkit: icons, rings, charts, sheets, toasts, actions.
import { L, dec, getLang } from '../lib/i18n.js';

export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// --- Icons (drawn for this app; 24px grid, 1.6px rounded stroke) -------------
const ICONS = {
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  fast: '<path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 7v5l3 2"/><path d="M16.5 3.6a9 9 0 0 1 3.9 3.9" stroke-dasharray="1.2 3"/>',
  breathe: '<path d="M4 9h9.5a2.500 2.500 0 1 0-2.500-2.500"/><path d="M3 13h14a3 3 0 1 1-3 3"/><path d="M5 17h5"/>',
  gear: '<path d="M4 7.500h9M19 7.500h1M4 16.500h1M11 16.500h9"/><circle cx="16" cy="7.500" r="2.500"/><circle cx="8" cy="16.500" r="2.500"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  left: '<path d="m14.500 6-6 6 6 6"/>',
  right: '<path d="m9.500 6 6 6-6 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  play: '<path d="M8 5.500v13l11-6.500z" fill="currentColor"/>',
  pause: '<path d="M9 5.500v13M15 5.500v13"/>',
  stop: '<rect x="6.500" y="6.500" width="11" height="11" rx="2"/>',
  drop: '<path d="M12 3.500c3 3.800 5.500 6.700 5.500 10a5.500 5.500 0 0 1-11 0c0-3.300 2.500-6.200 5.500-10z"/>',
  scale: '<rect x="3.500" y="4.500" width="17" height="15" rx="4"/><path d="M8.500 9.500a5 5 0 0 1 7 0M12 9.500l1.500-2"/>',
  bell: '<path d="M6 16.500V11a6 6 0 1 1 12 0v5.500l1.500 2h-15z"/><path d="M10 21h4"/>',
  flame: '<path d="M12 3c.500 3.500 5 5.200 5 10.200a5 5 0 0 1-10 0c0-2 1-3.200 2-4.200.300 1.500 1 2.300 1.800 2.500C10.500 8.500 11 5.500 12 3z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.500 6.500 4 4"/>',
  trash: '<path d="M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7"/>',
  calendar: '<rect x="3.500" y="5" width="17" height="15.500" rx="3"/><path d="M3.500 10h17M8 3v4M16 3v4"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  down: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  up: '<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500"/><circle cx="12" cy="7.800" r=".6" fill="currentColor"/>',
  sound: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',
  moon: '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/>',
  star: '<path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z"/>',
  shield: '<path d="M12 3 5 5.500V11c0 4.500 3 8 7 10 4-2 7-5.500 7-10V5.500z"/><path d="m9 12 2.200 2.200L15 10.500"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4.500M9.500 2.500h5"/>',
  // One per fasting stage (ids match lib/stages.js).
  's-fed': '<path d="M4 11.5h16a8 8 0 0 1-16 0z"/><path d="M9 3.500c0 1.700 1.200 1.700 1.200 3.400M14 3.500c0 1.700 1.200 1.700 1.200 3.400"/>',
  's-settling': '<path d="M4 6c5.500 0 5 10.500 10.500 10.500H20"/><path d="M4 20h16" opacity=".5"/>',
  's-stored': '<path d="M12 3l7.800 4.500v9L12 21l-7.800-4.500v-9z"/><path d="M12 8.500l3.200 1.800v3.600L12 15.700l-3.200-1.800v-3.600z" fill="currentColor" stroke="none"/>',
  's-fat': '<path d="M12 3c.500 3.500 5 5.200 5 10.200a5 5 0 0 1-10 0c0-2 1-3.200 2-4.200.300 1.500 1 2.300 1.800 2.500C10.500 8.500 11 5.500 12 3z"/>',
  's-ketones': '<circle cx="12" cy="6" r="2.600"/><circle cx="6" cy="16.500" r="2.600"/><circle cx="18" cy="16.500" r="2.600"/><path d="M10.700 8.300 7.400 14.200M13.300 8.300l3.300 5.900M8.600 16.500h6.800"/>',
  's-cellular': '<path d="M5 12a7 7 0 0 1 12.200-4.700"/><path d="M17.600 3.500v4.100h-4.100"/><path d="M19 12a7 7 0 0 1-12.200 4.700"/><path d="M6.400 20.500v-4.100h4.100"/>',
  's-glucose': '<path d="M12 4l6.900 4v8L12 20l-6.900-4V8z"/><path d="M12 9v6M9 12h6"/>',
  's-ketosis': '<path d="M3 12h3.500l2-5 3.500 10 2.500-7 1.500 2H21"/>',
  's-sparing': '<path d="M12 3 5 5.500V11c0 4.500 3 8 7 10 4-2 7-5.500 7-10V5.500z"/><circle cx="12" cy="11.500" r="2.400" fill="currentColor" stroke="none"/>',
  's-extended': '<path d="M12 3v2.500M5.600 6.600l1.800 1.800M18.400 6.600l-1.800 1.800M3 14h2.500M18.500 14H21"/><path d="M7 14a5 5 0 0 1 10 0"/><path d="M3 18h18"/>',
  share: '<path d="M12 15V3.500M8 7l4-4 4 4"/><path d="M7 11H5.500v9.500h13V11H17"/>',
};
export const icon = (name, size = 22) =>
  `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;

// --- Progress ring -----------------------------------------------------------
// `segments` paint the outer track in slices: [{ share, color }].
let ringSeq = 0;
export function ring({ progress = 0, colors = ['var(--accent-2)', 'var(--accent)'], segments = [], width = 9, dim = false }) {
  const id = `rg${ringSeq++}`;
  const R = 44, C = 2 * Math.PI * R, p = Math.min(1, Math.max(0, progress));
  let acc = 0;
  const segs = segments.map((s) => {
    const len = Math.max(0, s.share * C - 1.4);
    const el = `<circle cx="50" cy="50" r="${R}" fill="none" stroke="${s.color}" stroke-opacity="${dim ? 0.2 : 0.32}" stroke-width="${width}" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-acc * C}"/>`;
    acc += s.share;
    return el;
  }).join('');
  const angle = p * 360;
  return `<svg viewBox="0 0 100 100" role="img" aria-label="${L('Progress', 'Progresso')} ${Math.round(p * 100)}%">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${colors[0]}"/><stop offset="1" stop-color="${colors[1]}"/></linearGradient></defs>
    <g transform="rotate(-90 50 50)">
      ${segs || `<circle cx="50" cy="50" r="${R}" fill="none" stroke="rgba(236,231,220,.09)" stroke-width="${width}"/>`}
      <circle class="ring-arc" cx="50" cy="50" r="${R}" fill="none" stroke="url(#${id})" stroke-width="${width}" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - p)}" data-c="${C}" ${p <= 0 ? 'opacity="0"' : ''}/>
      <g class="ring-head" transform="rotate(${angle} 50 50)" ${p <= 0 || p >= 1 ? 'opacity="0"' : ''}><circle cx="${50 + R}" cy="50" r="${width * 0.34}" fill="var(--moon)"/></g>
    </g></svg>`;
}

export function setRing(svg, progress) {
  if (!svg) return;
  const p = Math.min(1, Math.max(0, progress));
  const arc = svg.querySelector('.ring-arc');
  const head = svg.querySelector('.ring-head');
  if (!arc) return;
  arc.setAttribute('stroke-dashoffset', arc.dataset.c * (1 - p));
  arc.setAttribute('opacity', p <= 0 ? 0 : 1);
  head.setAttribute('transform', `rotate(${p * 360} 50 50)`);
  head.setAttribute('opacity', p <= 0 || p >= 1 ? 0 : 1);
}

// --- Charts ------------------------------------------------------------------
const fmt1 = (v) => dec((Math.round(v * 10) / 10).toString());

export function barChart(series, { colors = ['var(--accent-2)', 'var(--accent)'], target = 0, unit = 'h', label = 'Chart' } = {}) {
  const W = 320, H = 170, top = 18, bottom = 24, n = series.length;
  const max = Math.max(target, ...series.map((s) => s.value), 1) * 1.08;
  const slot = W / n, bw = Math.min(26, slot * 0.56), plot = H - top - bottom;
  const y = (v) => top + plot - (v / max) * plot;
  const id = `bc${ringSeq++}`;
  const bars = series.map((s, i) => {
    const x = i * slot + (slot - bw) / 2;
    const h = Math.max(s.value > 0 ? 3 : 0, (s.value / max) * plot);
    return `${s.value > 0
      ? `<rect class="bar" style="animation-delay:${i * 40}ms" x="${x}" y="${top + plot - h}" width="${bw}" height="${h}" rx="${Math.min(bw / 2, 7)}" fill="url(#${id})" opacity="${s.dim ? 0.5 : 1}"/><text class="val" x="${x + bw / 2}" y="${top + plot - h - 6}" text-anchor="middle">${fmt1(s.value)}</text>`
      : `<rect x="${x}" y="${top + plot - 3}" width="${bw}" height="3" rx="1.5" fill="rgba(236,231,220,.1)"/>`}
      <text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${esc(s.label)}</text>`;
  }).join('');
  const line = target > 0 ? `<line x1="0" x2="${W}" y1="${y(target)}" y2="${y(target)}" stroke="rgba(236,231,220,.3)" stroke-dasharray="3 5"/><text x="0" y="${y(target) - 5}">${L('goal', 'meta')} ${fmt1(target)} ${unit}</text>` : '';
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
    <defs><linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${colors[1]}"/><stop offset="1" stop-color="${colors[0]}"/></linearGradient></defs>
    ${line}${bars}</svg>`;
}

export function lineChart(points, { color = 'var(--accent)', label = 'Chart', fmt = fmt1 } = {}) {
  const W = 320, H = 160, padX = 10, top = 22, bottom = 26;
  if (!points.length) return '';
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  let minY = Math.min(...ys), maxY = Math.max(...ys);
  if (maxY - minY < 1) { minY -= 0.5; maxY += 0.5; }
  const px = (x) => (maxX === minX ? W / 2 : padX + ((x - minX) / (maxX - minX)) * (W - padX * 2));
  const py = (v) => top + (1 - (v - minY) / (maxY - minY)) * (H - top - bottom);
  const pts = points.map((p) => [px(p.x), py(p.y)]);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  const id = `lc${ringSeq++}`;
  const last = pts[pts.length - 1];
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".3"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
    ${pts.length > 1 ? `<path d="${d} L${last[0]} ${H - bottom} L${pts[0][0]} ${H - bottom} Z" fill="url(#${id})"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` : ''}
    ${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === pts.length - 1 ? 4.5 : 2.5}" fill="${i === pts.length - 1 ? 'var(--moon)' : color}"/>`).join('')}
    <text class="val" x="${Math.min(W - 4, Math.max(18, last[0]))}" y="${last[1] - 10}" text-anchor="${last[0] > W - 40 ? 'end' : 'middle'}">${fmt(points[points.length - 1].y)}</text>
    <text x="0" y="${H - 6}">${esc(points[0].label || '')}</text>
    ${points.length > 1 ? `<text x="${W}" y="${H - 6}" text-anchor="end">${esc(points[points.length - 1].label || '')}</text>` : ''}
  </svg>`;
}

// --- Actions: one delegated click handler for the whole app -----------------
const actions = new Map();
export function act(name, fn) { actions.set(name, fn); }
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (!t || t.disabled) return;
  const fn = actions.get(t.dataset.act);
  if (fn) { e.preventDefault(); fn(t, e); }
});

// Steppers, switches and segmented controls report to handlers by name.
export const steps = {};
export const toggles = {};
act('step', (t) => steps[t.dataset.k]?.(Number(t.dataset.d), t));
document.addEventListener('change', (e) => {
  const t = e.target.closest?.('[data-toggle]');
  if (t) toggles[t.dataset.toggle]?.(t.checked, t);
});

// --- Sheets ------------------------------------------------------------------
const openSheets = [];
export function sheet({ title, body, onMount, onClose }) {
  const scrim = document.createElement('div');
  scrim.className = 'scrim';
  scrim.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="sheet-head"><h2>${esc(title)}</h2><button class="icon-btn" data-close aria-label="${L('Close', 'Fechar')}">${icon('close', 20)}</button></div>
    <div class="sheet-body">${body}</div></div>`;
  let closed = false;
  const close = (result) => {
    if (closed) return;
    closed = true;
    openSheets.splice(openSheets.indexOf(close), 1);
    scrim.classList.add('out');
    setTimeout(() => scrim.remove(), 210);
    onClose?.(result);
  };
  scrim.addEventListener('click', (e) => { if (e.target === scrim || e.target.closest('[data-close]')) close(); });
  document.body.appendChild(scrim);
  openSheets.push(close);
  onMount?.($('.sheet-body', scrim), close);
  return close;
}
export const closeAllSheets = () => [...openSheets].forEach((c) => c());
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && openSheets.length) openSheets[openSheets.length - 1](); });

export function confirmSheet({ title, text, confirm = L('Confirm', 'Confirmar'), cancel = L('Cancel', 'Cancelar'), danger = false }) {
  return new Promise((resolve) => {
    let answer = false;
    sheet({
      title,
      body: `<p class="muted">${esc(text)}</p><div class="btn-row" style="margin-top:22px"><button class="btn ghost" data-close>${esc(cancel)}</button><button class="btn ${danger ? 'danger' : ''}" data-yes>${esc(confirm)}</button></div>`,
      onMount: (el, close) => $('[data-yes]', el).addEventListener('click', () => { answer = true; close(); }),
      onClose: () => resolve(answer),
    });
  });
}

// --- Toasts ------------------------------------------------------------------
export function toast(message, ms = 3200) {
  let host = $('.toasts');
  if (!host) { host = document.createElement('div'); host.className = 'toasts'; host.setAttribute('role', 'status'); host.setAttribute('aria-live', 'polite'); document.body.appendChild(host); }
  while (host.children.length >= 2) host.firstChild.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  host.appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, ms);
}

// --- Small builders ----------------------------------------------------------
export const seg = (name, options, selected, cls = '') =>
  `<div class="seg ${cls}" role="tablist" data-seg="${name}">${options.map(([v, l]) => `<button role="tab" aria-selected="${v === selected}" data-act="seg:${name}" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;

// Language switch shown beside the settings button on every page.
export const langButton = () =>
  `<button class="lang-btn" data-act="lang-toggle" aria-label="${L('Mudar para português', 'Switch to English')}"><span class="${getLang() === 'en' ? 'on' : ''}">EN</span><span class="${getLang() === 'pt' ? 'on' : ''}">PT</span></button>`;
export const headTools = () =>
  `${langButton()}<button class="icon-btn" data-act="settings" aria-label="${L('Settings', 'Ajustes')}">${icon('gear')}</button>`;

export const toggle = (name, on, label) =>
  `<span class="switch"><input type="checkbox" data-toggle="${name}" ${on ? 'checked' : ''} aria-label="${esc(label)}"><i></i></span>`;

export const stepper = (name, text) =>
  `<span class="stepper"><button data-act="step" data-k="${name}" data-d="-1" aria-label="${L('Less', 'Menos')}">${icon('minus', 18)}</button><output data-out="${name}">${esc(text)}</output><button data-act="step" data-k="${name}" data-d="1" aria-label="${L('More', 'Mais')}">${icon('plus', 18)}</button></span>`;

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// Hand a file to the user. On iPhone the share sheet is the dependable route
// (Save to Files, Calendar and so on), including inside the installed app;
// elsewhere, and as a fallback, it is an ordinary download.
export async function saveFile(filename, text, type) {
  try {
    const file = new File([text], filename, { type });
    if (isIOS() && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: filename });
      return 'shared';
    }
  } catch (err) {
    if (err?.name === 'AbortError') return 'cancelled';
  }
  download(filename, text, type);
  return 'downloaded';
}

export function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
