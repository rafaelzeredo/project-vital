import * as store from '../store.js';
import { $, act, icon, esc, sheet, reducedMotion } from './kit.js';
import { HOUR, fmtWhenLower } from '../lib/time.js';
import { elapsedMs } from '../lib/fasting.js';
import { STAGES, stageIndexAt, ringMarkers } from '../lib/stages.js';
import { L } from '../lib/i18n.js';

// The stages of a fast: icons that sit on the fasting ring, and the sheet that
// opens when one is tapped. Nothing here is measured; the stage follows the clock.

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

// Icon buttons placed around a ring that spans `targetH` hours. The ring in
// kit.js has radius 44 in a 100-unit box, so positions are percentages.
export function ringMarks(targetH, hours) {
  return ringMarkers(targetH).map((m) => {
    const rad = (m.angle * Math.PI) / 180;
    const x = 50 + 44 * Math.sin(rad), y = 50 - 44 * Math.cos(rad);
    return `<button class="mark ${stageState(m.index, hours)}" data-act="stage-open" data-i="${m.index}" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%;--c:${m.stage.color}" aria-label="${esc(m.stage.name)}. ${esc(m.stage.range)}">${stageIcon(m.stage, 17)}</button>`;
  }).join('');
}

// Every stage in a row. `attr(i)` supplies what a tap should do.
export function stageRow({ hours = null, selected = -1, attr = (i) => `data-act="stage-open" data-i="${i}"` } = {}) {
  return `<div class="stage-row">${STAGES.map((s, i) => `<button class="mark ${stageState(i, hours)} ${i === selected ? 'sel' : ''}" ${attr(i)} style="--c:${s.color}" aria-label="${esc(s.name)}. ${esc(s.range)}" ${i === selected ? 'aria-current="true"' : ''}>${stageIcon(s, 14)}</button>`).join('')}</div>`;
}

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
  } else if (stage.id === 'glucose') {
    // Three raw materials flowing into the liver's workshop, one new sugar coming out.
    const feeds = [[40, 60], [36, 150], [78, 204]].map(([x, y], i) => {
      const p = `M${x} ${y} Q ${(x + 132) / 2} ${y - 18 + i * 14}, 132 120`;
      return `<circle cx="${x}" cy="${y}" r="9" fill="${c}" fill-opacity=".3" stroke="${c}" stroke-width="1.4"/>
        <path d="${p}" fill="none" stroke="${c}" stroke-opacity=".3" stroke-dasharray="2 7" stroke-linecap="round"/>${still ? '' : `<circle r="3.4" fill="#fff"><animateMotion dur="${3 + i * 0.6}s" begin="${-i}s" repeatCount="indefinite" path="${p}"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.15;0.8;1" dur="${3 + i * 0.6}s" begin="${-i}s" repeatCount="indefinite"/></circle>`}`;
    }).join('');
    const hex = (r) => Array.from({ length: 6 }, (_, i) => `${(150 + r * Math.cos(Math.PI / 3 * i + Math.PI / 6)).toFixed(1)},${(120 + r * Math.sin(Math.PI / 3 * i + Math.PI / 6)).toFixed(1)}`).join(' ');
    art = `${feeds}<circle cx="150" cy="120" r="56" fill="url(#sc-core)" opacity=".4"/>
      <polygon points="${hex(40)}" fill="${c}" fill-opacity=".18" stroke="${c}" stroke-width="2.5" stroke-linejoin="round"/>
      <polygon class="fade-cycle" style="--d:4s;--lo:.35" points="${hex(22)}" fill="${c}"/>
      <path d="M150 110v20M140 120h20" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>`;
  } else if (stage.id === 'ketosis') {
    // A steady supply: even waves of fuel around a bright, calm centre.
    const wave = (y, o, w) => `<path class="flow" d="M-40 ${y} C -10 ${y - 12}, 20 ${y + 12}, 50 ${y} S 110 ${y - 12}, 140 ${y} S 200 ${y + 12}, 230 ${y} S 290 ${y - 12}, 320 ${y}" fill="none" stroke="${c}" stroke-width="${w}" stroke-opacity="${o}" stroke-linecap="round"/>`;
    const rings = [44, 62, 80].map((r, i) => `<circle class="fade-cycle" style="--d:5s;--lo:.08;animation-delay:${-i * 1.2}s" cx="120" cy="120" r="${r}" fill="none" stroke="${c}" stroke-width="2"/>`).join('');
    art = `<g clip-path="url(#sc-clip)">${wave(58, 0.35, 2.5)}${wave(182, 0.35, 2.5)}${wave(200, 0.2, 2)}</g>${rings}
      <circle cx="120" cy="120" r="40" fill="url(#sc-core)"/><circle cx="120" cy="120" r="9" fill="#fff"/>`;
  } else if (stage.id === 'sparing') {
    // Something worth keeping, held behind a shield while fuel passes outside.
    const bits = Array.from({ length: 10 }, (_, i) => {
      const a = (Math.PI * 2 * i) / 10 + 0.3, r = 86 + rnd(i) * 10;
      return `<circle class="fade-cycle" style="--d:${4 + rnd(i, 2) * 4}s;--lo:.1;animation-delay:${-(rnd(i, 3) * 5).toFixed(2)}s" cx="${(120 + r * Math.cos(a)).toFixed(1)}" cy="${(120 + r * Math.sin(a)).toFixed(1)}" r="${(3 + rnd(i, 4) * 3).toFixed(1)}" fill="${c}"/>`;
    }).join('');
    art = `${bits}<circle cx="120" cy="122" r="52" fill="url(#sc-core)" opacity=".35"/>
      <path d="M120 58 L168 76 V116 C168 150 147 172 120 186 C93 172 72 150 72 116 V76 Z" fill="${c}" fill-opacity=".14" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>
      <g class="fade-cycle" style="--d:5s;--lo:.6"><rect x="104" y="100" width="32" height="12" rx="6" fill="${c}"/><rect x="98" y="118" width="44" height="12" rx="6" fill="${c}"/><rect x="104" y="136" width="32" height="12" rx="6" fill="${c}"/></g>`;
  } else if (stage.id === 'extended') {
    // Days going by: a sun on the horizon and a row of seven days.
    const rays = Array.from({ length: 9 }, (_, i) => { const a = Math.PI + (Math.PI * i) / 8; return `<line x1="${(120 + 50 * Math.cos(a)).toFixed(1)}" y1="${(138 + 50 * Math.sin(a)).toFixed(1)}" x2="${(120 + 64 * Math.cos(a)).toFixed(1)}" y2="${(138 + 64 * Math.sin(a)).toFixed(1)}" stroke="${c}" stroke-width="3" stroke-linecap="round" class="fade-cycle" style="--d:6s;--lo:.25;animation-delay:${-i * 0.6}s"/>`; }).join('');
    const days = Array.from({ length: 7 }, (_, i) => `<circle cx="${60 + i * 20}" cy="172" r="6" fill="${c}" fill-opacity="${i < 5 ? 0.9 : 0.25}" stroke="${c}" stroke-width="1.2"/>`).join('');
    art = `<g clip-path="url(#sc-clip)"><circle cx="120" cy="138" r="70" fill="url(#sc-core)" opacity=".35"/>${rays}
      <path d="M82 138 A 38 38 0 0 1 158 138 Z" fill="${c}"/>
      <line x1="30" x2="210" y1="138" y2="138" stroke="${c}" stroke-width="3" stroke-linecap="round"/>${days}</g>`;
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
  return `<svg viewBox="0 0 240 240" role="img" aria-label="${esc(stage.name)}">${defs}${art}</svg>`;
}

// ---------------------------------------------------------------- stage sheet

export function openStage(start = 0) {
  let i = Math.min(STAGES.length - 1, Math.max(0, start || 0));
  const draw = (el) => {
    const s = STAGES[i], a = store.get().activeFast, hours = liveHours();
    const state = stageState(i, hours);
    let when = '';
    if (a) {
      const at = a.start + (a.pausedMs || 0) + (a.pausedAt ? Date.now() - a.pausedAt : 0) + s.from * HOUR;
      when = state === 'now' ? L('You are here now', 'Você está aqui agora')
        : state === 'past' ? `${L('Reached', 'Alcançada')} ${fmtWhenLower(at)}`
          : `${L('In this fast: around', 'Neste jejum: por volta de')} ${fmtWhenLower(at)}`;
    }
    el.style.setProperty('--stage', s.color);
    el.innerHTML = `
      ${stageRow({ hours, selected: i, attr: (n) => `data-stage="${n}"` })}
      <div class="scene-wrap"><div class="scene">${scene(s)}</div></div>
      <div class="stage-title" aria-live="polite"><h3>${esc(s.name)}</h3>
        <div class="meta"><span>${esc(s.range)}</span>${when ? `<span class="chip ${state}"><i class="dot" style="--c:${s.color}"></i>${esc(when)}</span>` : ''}</div></div>
      <div class="learn"><p>${esc(s.lead)}</p><ul>${s.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul></div>
      <div class="btn-row" style="margin-top:22px">
        <button class="btn ghost" data-stage="${i - 1}" ${i === 0 ? 'disabled' : ''}>${icon('left', 18)} ${L('Previous', 'Anterior')}</button>
        <button class="btn ghost" data-stage="${i + 1}" ${i === STAGES.length - 1 ? 'disabled' : ''}>${L('Next', 'Próxima')} ${icon('right', 18)}</button>
      </div>
      <div class="notice" style="margin-top:18px"><b>${L('This is education, not medical advice.', 'Isto é educação, não orientação médica.')}</b> ${L('Fasting is not suitable for everyone.', 'O jejum não é indicado para todo mundo.')} <button class="link" data-act="health-info">${L('Read who should not fast without medical guidance.', 'Veja quem não deve jejuar sem orientação médica.')}</button></div>`;
  };
  sheet({
    title: L('Stages of a fast', 'Fases do jejum'),
    body: '<div class="stage-sheet" id="stage-sheet"></div>',
    onMount: (el) => {
      const host = $('#stage-sheet', el);
      draw(host);
      host.addEventListener('click', (e) => {
        const b = e.target.closest('[data-stage]');
        if (!b || b.disabled) return;
        i = Math.min(STAGES.length - 1, Math.max(0, Number(b.dataset.stage)));
        draw(host);
        const scroller = host.closest('.sheet');
        if (scroller) scroller.scrollTop = 0;
      });
    },
  });
}

act('stage-open', (t) => openStage(Number(t.dataset.i)));
