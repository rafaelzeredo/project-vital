import * as store from '../store.js';
import { $, $$, act, icon, esc, reducedMotion } from './kit.js';
import { HOUR } from '../lib/time.js';
import { elapsedMs } from '../lib/fasting.js';
import { STAGES, EVIDENCE, TRENDS, TIMELINE_HOURS, stageIndexAt } from '../lib/stages.js';

// A scrubbing ruler: the timeline scrolls under a fixed needle. The hour under
// the needle drives the scene, the text and the trend markers.

const PXH = 46;                // pixels per hour on the ruler
const RH = 172, PLOT = 124;    // ruler height and height of the trend plot
const ty = (v) => PLOT - 8 - v * (PLOT - 22);

let root = null, hour = 0, stageIdx = -1, following = false;
let drag = null;
window.addEventListener('mousemove', (e) => { if (drag && drag.ruler.isConnected) drag.ruler.scrollLeft = drag.left - (e.clientX - drag.x); });
window.addEventListener('mouseup', () => { drag = null; });

// ---------------------------------------------------------------- scenes
// Abstract illustrations, one per stage. All drawn here; no external artwork.

function scene(stage) {
  const c = stage.color, still = reducedMotion();
  const rnd = (i, k = 1) => { const x = Math.sin((i + 1) * 127.1 * k) * 43758.5453; return x - Math.floor(x); };
  const defs = `<defs>
    <radialGradient id="sc-bg"><stop offset="0" stop-color="${c}" stop-opacity=".2"/><stop offset=".72" stop-color="${c}" stop-opacity=".06"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>
    <radialGradient id="sc-core"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".35" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>
    <clipPath id="sc-clip"><circle cx="120" cy="120" r="106"/></clipPath></defs>
    <circle cx="120" cy="120" r="112" fill="url(#sc-bg)"/>
    <circle cx="120" cy="120" r="106" fill="none" stroke="${c}" stroke-opacity=".3"/>`;
  let art = '';

  if (stage.id === 'fed') {
    // Nutrients arriving: bright particles drifting down into a moving stream.
    const dots = Array.from({ length: 16 }, (_, i) => {
      const x = 34 + rnd(i) * 172, y = 42 + rnd(i, 2) * 84, r = 3 + rnd(i, 3) * 4.5;
      return `<circle class="float" style="animation-delay:${-rnd(i, 4) * 5}s;animation-duration:${4 + rnd(i, 5) * 3}s" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${c}" opacity="${(0.45 + rnd(i, 6) * 0.55).toFixed(2)}"/>`;
    }).join('');
    const wave = (y, o, w) => `<path class="flow" d="M-40 ${y} C -10 ${y - 16}, 20 ${y + 16}, 50 ${y} S 110 ${y - 16}, 140 ${y} S 200 ${y + 16}, 230 ${y} S 290 ${y - 16}, 320 ${y}" fill="none" stroke="${c}" stroke-width="${w}" stroke-opacity="${o}" stroke-dasharray="26 14" stroke-linecap="round"/>`;
    art = `<g clip-path="url(#sc-clip)">${dots}${wave(150, 0.9, 3)}${wave(170, 0.55, 2.5)}${wave(190, 0.3, 2)}
      <rect x="0" y="150" width="240" height="100" fill="${c}" opacity=".08"/></g>`;
  } else if (stage.id === 'settling') {
    // A level easing back down toward its baseline.
    const path = 'M34 78 C 78 78, 92 164, 150 166 S 196 167, 210 167';
    const bars = Array.from({ length: 9 }, (_, i) => { const h = 86 * Math.pow(0.72, i) + 8; return `<rect x="${42 + i * 19}" y="${172 - h}" width="9" height="${h}" rx="4.5" fill="${c}" opacity="${(0.34 - i * 0.025).toFixed(2)}"/>`; }).join('');
    art = `<g clip-path="url(#sc-clip)">${bars}
      <line x1="24" x2="216" y1="174" y2="174" stroke="${c}" stroke-opacity=".5" stroke-dasharray="2 6" stroke-linecap="round"/>
      <path d="${path}" fill="none" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/>
      <circle r="18" fill="url(#sc-core)" ${still ? 'cx="150" cy="166"' : ''}>${still ? '' : `<animateMotion dur="7s" repeatCount="indefinite" keyPoints="0;1;1" keyTimes="0;0.8;1" calcMode="linear" path="${path}"/>`}</circle></g>`;
  } else if (stage.id === 'stored') {
    // A honeycomb of reserves, drawn down from the outside in.
    const size = 21, hexes = [];
    for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) {
      if (Math.abs(q + r) > 2) continue;
      const x = 120 + size * 1.5 * q, y = 120 + size * Math.sqrt(3) * (r + q / 2);
      const dist = Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
      const pts = Array.from({ length: 6 }, (_, i) => `${(x + (size - 2.5) * Math.cos(Math.PI / 3 * i)).toFixed(1)},${(y + (size - 2.5) * Math.sin(Math.PI / 3 * i)).toFixed(1)}`).join(' ');
      const anim = dist === 0 ? '' : `class="fade-cycle" style="--d:${dist === 2 ? 7 : 11}s;--lo:${dist === 2 ? 0.1 : 0.4};animation-delay:${-(rnd(hexes.length) * 7).toFixed(2)}s"`;
      hexes.push(`<polygon ${anim} points="${pts}" fill="${c}" fill-opacity="${dist === 0 ? 0.95 : dist === 1 ? 0.55 : 0.32}" stroke="${c}" stroke-width="1.2"/>`);
    }
    art = `<circle cx="120" cy="120" r="46" fill="url(#sc-core)" opacity=".5"/>${hexes.join('')}`;
  } else if (stage.id === 'fat') {
    // Stored droplets releasing fuel toward a steady flame.
    const drop = (x, y, s, o) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -15 C 8 -4, 11 2, 11 7 A 11 11 0 1 1 -11 7 C -11 2, -8 -4, 0 -15 Z" fill="${c}" fill-opacity="${o}" stroke="${c}" stroke-width="${1.2 / s}"/>`;
    const drops = [[58, 150, 1.5, 0.5], [84, 176, 1.1, 0.35], [46, 110, 1, 0.3], [92, 138, 0.8, 0.45], [66, 196, 0.8, 0.25]];
    const sparks = drops.map(([x, y], i) => {
      const p = `M${x} ${y} Q ${(x + 168) / 2} ${y - 60 - i * 6}, 166 122`;
      return `<path d="${p}" fill="none" stroke="${c}" stroke-opacity=".16" stroke-dasharray="1 7" stroke-linecap="round"/>${still ? '' : `<circle r="3.2" fill="#fff"><animateMotion dur="${3.4 + i * 0.5}s" begin="${-i * 0.9}s" repeatCount="indefinite" path="${p}"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.15;0.8;1" dur="${3.4 + i * 0.5}s" begin="${-i * 0.9}s" repeatCount="indefinite"/></circle>`}`;
    }).join('');
    art = `${drops.map((d) => drop(...d)).join('')}${sparks}
      <circle cx="166" cy="120" r="46" fill="url(#sc-core)" opacity=".45"/>
      <g transform="translate(166 122)"><path class="flicker" d="M0 -40 C 7 -22, 26 -10, 26 12 A 26 26 0 0 1 -26 12 C -26 0, -16 -8, -11 -18 C -7 -9, -3 -10, 0 -40 Z" fill="${c}"/></g>
      <g transform="translate(166 130)"><path class="flicker" style="animation-delay:-1.1s" d="M0 -20 C 4 -11, 12 -5, 12 6 A 12 12 0 0 1 -12 6 C -12 0, -6 -6, 0 -20 Z" fill="#fff" fill-opacity=".85"/></g>`;
  } else if (stage.id === 'ketones') {
    // Small fuel molecules circulating from a central source.
    const molecule = (r, a) => {
      const x = 120 + r * Math.cos(a), y = 120 + r * Math.sin(a);
      return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><path d="M-8 4 L0 -7 L8 4" fill="none" stroke="${c}" stroke-width="2"/><circle cx="-8" cy="4" r="4.5" fill="${c}"/><circle cx="8" cy="4" r="4.5" fill="${c}"/><circle cx="0" cy="-7" r="5.5" fill="#fff"/></g>`;
    };
    const orbit = (r, n, d, rev) => `<g class="spin ${rev ? 'rev' : ''}" style="--d:${d}s"><circle cx="120" cy="120" r="${r}" fill="none" stroke="${c}" stroke-opacity=".28" stroke-dasharray="2 7" stroke-linecap="round"/>${Array.from({ length: n }, (_, i) => molecule(r, (Math.PI * 2 * i) / n + r)).join('')}</g>`;
    art = `${orbit(92, 4, 46, false)}${orbit(62, 3, 30, true)}${orbit(34, 2, 18, false)}<circle cx="120" cy="120" r="30" fill="url(#sc-core)"/>`;
  } else {
    // A cell tidying itself: a membrane, drifting fragments, a recycling loop.
    const arc = (a0) => {
      const r = 34, a1 = a0 + 1.55, p = (a) => `${(120 + r * Math.cos(a)).toFixed(1)} ${(120 + r * Math.sin(a)).toFixed(1)}`;
      const tip = a1, hx = 120 + r * Math.cos(tip), hy = 120 + r * Math.sin(tip), deg = (tip * 180) / Math.PI + 90;
      return `<path d="M${p(a0)} A ${r} ${r} 0 0 1 ${p(a1)}" fill="none" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/><path transform="translate(${hx.toFixed(1)} ${hy.toFixed(1)}) rotate(${deg.toFixed(1)})" d="M-7 -5 L4 0 L-7 5 Z" fill="${c}"/>`;
    };
    const bits = Array.from({ length: 9 }, (_, i) => {
      const a = rnd(i) * Math.PI * 2, r = 52 + rnd(i, 2) * 26, x = 120 + r * Math.cos(a), y = 120 + r * Math.sin(a);
      return `<rect class="fade-cycle" style="--d:${5 + rnd(i, 3) * 5}s;--lo:.05;animation-delay:${-(rnd(i, 4) * 6).toFixed(2)}s" x="${(x - 5).toFixed(1)}" y="${(y - 3).toFixed(1)}" width="10" height="6" rx="3" transform="rotate(${(rnd(i, 5) * 180).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${c}"/>`;
    }).join('');
    art = `<circle cx="120" cy="120" r="92" fill="${c}" fill-opacity=".07"/>
      <g class="spin" style="--d:80s"><circle cx="120" cy="120" r="92" fill="none" stroke="${c}" stroke-width="3" stroke-dasharray="3 9" stroke-linecap="round"/></g>
      ${bits}
      <circle cx="120" cy="120" r="50" fill="url(#sc-core)" opacity=".28"/>
      <g class="spin" style="--d:14s"><circle cx="120" cy="120" r="34" fill="none" stroke="none"/>${arc(0.3)}${arc(0.3 + (Math.PI * 2) / 3)}${arc(0.3 + (Math.PI * 4) / 3)}</g>
      <circle cx="120" cy="120" r="7" fill="#fff"/>`;
  }
  return `<svg viewBox="0 0 240 240" role="img" aria-label="Illustration: ${esc(stage.name)}">${defs}${art}</svg>`;
}

// ---------------------------------------------------------------- ruler

function rulerSvg() {
  const W = TIMELINE_HOURS * PXH;
  const bands = STAGES.map((s) => {
    const x = s.from * PXH, w = (s.to - s.from) * PXH;
    return `<rect x="${x}" y="0" width="${w}" height="${PLOT}" fill="${s.color}" opacity=".07"/><rect x="${x + 2}" y="0" width="${w - 4}" height="3" rx="1.5" fill="${s.color}"/>`;
  }).join('');
  const curves = TRENDS.map((t) => {
    let d = '';
    for (let h = 0; h <= TIMELINE_HOURS; h += 0.25) d += `${h ? 'L' : 'M'}${(h * PXH).toFixed(1)} ${ty(t.at(h)).toFixed(1)}`;
    return `<path d="${d}" fill="none" stroke="${t.color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
  }).join('');
  let ticks = '';
  for (let h = 0; h <= TIMELINE_HOURS; h++) {
    const major = h % 2 === 0;
    ticks += `<line x1="${h * PXH}" x2="${h * PXH}" y1="${PLOT + 6}" y2="${PLOT + (major ? 18 : 12)}" stroke="rgba(236,231,245,${major ? 0.5 : 0.22})" stroke-linecap="round"/>`;
    if (major) ticks += `<text x="${h * PXH}" y="${RH - 8}" text-anchor="middle">${h === TIMELINE_HOURS ? '' : h + ' h'}</text>`;
  }
  return `<svg width="${W}" height="${RH}" viewBox="0 0 ${W} ${RH}" aria-hidden="true">${bands}${curves}${ticks}<g id="live-mark"></g></svg>`;
}

// ---------------------------------------------------------------- view

function liveHours() {
  const a = store.get().activeFast;
  return a ? Math.min(TIMELINE_HOURS - 0.05, elapsedMs(a, Date.now()) / HOUR) : null;
}

const hourText = (h) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}<small>h</small> ${String(m % 60).padStart(2, '0')}<small>min</small>`; };

function paintStage(force = false) {
  const idx = stageIndexAt(hour);
  if (idx === stageIdx && !force) return;
  stageIdx = idx;
  const s = STAGES[idx], ev = EVIDENCE[s.evidence];
  document.body.style.setProperty('--stage', s.color);
  $('#scene', root).innerHTML = `<div class="scene">${scene(s)}</div>`;
  $('#stage-title', root).innerHTML = `<h2>${esc(s.name)}</h2><div class="meta"><span>${esc(s.range)}</span><span class="chip"><i class="dot" style="--c:${s.color}"></i>${ev.label}</span></div>`;
  $('#learn', root).innerHTML = `<p>${esc(s.lead)}</p><ul>${s.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
    <div class="varies"><b>What varies.</b> ${esc(s.varies)}</div>
    <p class="small muted" style="margin-top:14px"><b style="color:var(--moon);font-weight:600">${ev.label}.</b> ${esc(ev.note)}</p>`;
  $$('.stage-list .row', root).forEach((r, i) => r.setAttribute('aria-current', i === idx));
}

function paintHour() {
  $('#hour', root).innerHTML = hourText(hour);
  $$('.needle i', root).forEach((dot, i) => { dot.style.top = `${ty(TRENDS[i].at(hour))}px`; });
  const live = liveHours();
  $('#live-note', root).textContent = live === null ? 'Drag the timeline to explore' : Math.abs(live - hour) < 0.05 ? 'Following your current fast' : 'Exploring';
  paintStage();
}

function paintLive() {
  const live = liveHours(), g = $('#live-mark', root);
  if (!g) return;
  g.innerHTML = live === null ? '' : `<line x1="${live * PXH}" x2="${live * PXH}" y1="3" y2="${PLOT}" stroke="#fff" stroke-opacity=".5" stroke-dasharray="2 4"/><circle cx="${live * PXH}" cy="${PLOT + 2}" r="4" fill="#fff"/>`;
}

function scrollToHour(h, smooth = true) {
  const r = $('.ruler', root);
  r.scrollTo({ left: h * PXH, behavior: smooth && !reducedMotion() ? 'smooth' : 'auto' });
}

function render(el, _sub, { enter } = {}) {
  root = el;
  const live = liveHours();
  if (enter || stageIdx < 0) { hour = live ?? 0; following = live !== null; }
  stageIdx = -1;
  el.innerHTML = `
    <header class="head">
      <div><h1>Body timeline</h1><p class="sub">What tends to happen as a fast goes on. A guide, not a measurement.</p></div>
      <button class="icon-btn" data-act="settings" aria-label="Settings">${icon('gear')}</button>
    </header>

    <div class="scene-wrap" id="scene"></div>
    <div class="hour-read"><div class="h num" id="hour"></div><div class="small muted" id="live-note"></div></div>
    <div class="stage-title" id="stage-title" aria-live="polite"></div>

    <div class="ruler-wrap">
      <div class="ruler" id="ruler" tabindex="0" role="slider" aria-label="Hours into a fast" aria-valuemin="0" aria-valuemax="${TIMELINE_HOURS}" aria-valuenow="${Math.round(hour)}">
        <div style="padding:0 50%;width:max-content">${rulerSvg()}</div>
      </div>
      <div class="needle" aria-hidden="true">${TRENDS.map((t) => `<i style="background:${t.color}"></i>`).join('')}</div>
    </div>
    <div class="ruler-foot">
      <div class="legend" style="margin:0">${TRENDS.map((t) => `<span><i class="dot" style="--c:${t.color}"></i>${t.name}</span>`).join('')}</div>
      ${live !== null ? `<button class="btn ghost small" data-act="body-now">${icon('timer', 16)} Now</button>` : ''}
    </div>
    <p class="small faint" style="margin-top:10px">The curves sketch the usual direction of change. They are illustrations, not readings from your body.</p>

    <section class="section learn" id="learn"></section>

    <section class="section">
      <h2 class="h2">All stages</h2>
      <div class="rows stage-list">${STAGES.map((s, i) => `<button class="row" data-act="body-stage" data-i="${i}" style="--c:${s.color}"><span class="n">${i + 1}</span><span class="grow"><span class="t">${esc(s.name)}</span><div class="d">${esc(s.range)}</div></span>${icon('right', 16)}</button>`).join('')}</div>
    </section>

    <section class="section">
      <div class="notice"><b>Everyone’s timing is different.</b> The hours shown are approximate teaching ranges. Your last meal, sleep, activity, body size, sex, age and health all change when and how strongly these processes occur.</div>
      <div class="notice"><b>Vital does not measure anything in your body.</b> It cannot tell whether your insulin has fallen, whether you are in ketosis, or whether autophagy is happening. The stage shown for your fast is simply the typical one for the time elapsed.</div>
      <div class="notice"><b>This is education, not medical advice.</b> Fasting is not suitable for everyone. <button class="link" data-act="health-info">Read who should not fast without medical guidance.</button></div>
    </section>`;

  const ruler = $('#ruler', el);
  ruler.scrollLeft = hour * PXH;
  ruler.addEventListener('scroll', () => {
    if (!root?.isConnected) return;
    hour = Math.min(TIMELINE_HOURS - 0.01, Math.max(0, ruler.scrollLeft / PXH));
    ruler.setAttribute('aria-valuenow', Math.round(hour));
    paintHour();
  }, { passive: true });
  const stopFollowing = () => { following = false; };
  ruler.addEventListener('pointerdown', stopFollowing, { passive: true });
  ruler.addEventListener('wheel', stopFollowing, { passive: true });
  ruler.addEventListener('keydown', (e) => {
    const step = e.key === 'ArrowRight' ? 0.5 : e.key === 'ArrowLeft' ? -0.5 : 0;
    if (!step) return;
    e.preventDefault(); following = false;
    scrollToHour(Math.min(TIMELINE_HOURS, Math.max(0, hour + step)), false);
  });
  // Desktop: drag with the mouse.
  ruler.addEventListener('mousedown', (e) => { drag = { ruler, x: e.clientX, left: ruler.scrollLeft }; });

  paintLive();
  paintHour();
  paintStage(true);
}

function tick() {
  if (!root || !root.isConnected) return;
  paintLive();
  const live = liveHours();
  if (following && live !== null && Math.abs(live - hour) > 0.004) {
    $('#ruler', root).scrollLeft = live * PXH;
  }
}

act('body-now', () => { const live = liveHours(); if (live !== null) { following = true; scrollToHour(live); } });
act('body-stage', (t) => {
  const s = STAGES[Number(t.dataset.i)];
  following = false;
  scrollToHour(s.from + Math.min(1.5, (s.to - s.from) / 2));
  $('#scene', root).scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
});

export default { render, tick, leave() { stageIdx = -1; } };
