// Every sound here is synthesised in the browser with the Web Audio API.
// No recordings or third-party audio files are used.

import { L, getLang } from './lib/i18n.js';

let ctx = null, guideBus = null, ambientBus = null, noiseBuf = null;
let ambient = null;

export function unlock() {
  // Must be called from a tap: browsers only start audio on a user gesture.
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    guideBus = ctx.createGain();
    ambientBus = ctx.createGain();
    guideBus.connect(ctx.destination);
    ambientBus.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) { // gently filtered noise, softer than white
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 6 + white * 0.15;
    }
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  // Lets sound play with the iPhone ring switch on silent, where supported.
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* optional */ }
  return true;
}

export const ready = () => !!ctx && ctx.state === 'running';
export const audioState = () => (ctx ? ctx.state : 'none');

export function setVolumes(guide, amb) {
  if (!ctx) return;
  guideBus.gain.setTargetAtTime(guide, ctx.currentTime, 0.05);
  ambientBus.gain.setTargetAtTime(amb, ctx.currentTime, 0.2);
}

function noise() {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  return src;
}

// Airy rising (inhale) or falling (exhale) breath sound lasting `dur` seconds.
export function breathSound(inhale, dur) {
  if (!ready()) return;
  const t = ctx.currentTime;
  const src = noise();
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 0.8;
  const g = ctx.createGain();
  bp.frequency.setValueAtTime(inhale ? 380 : 1000, t);
  bp.frequency.exponentialRampToValueAtTime(inhale ? 1250 : 300, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(inhale ? 0.55 : 0.42, t + dur * (inhale ? 0.55 : 0.25));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(bp); bp.connect(g); g.connect(guideBus);
  src.start(t); src.stop(t + dur + 0.05);
}

// Struck-bowl tone: a few inharmonic partials with slow, uneven decay.
export function bowl(freq = 196, level = 0.5, bus = guideBus) {
  if (!ready()) return;
  const t = ctx.currentTime;
  const partials = [[1, 1, 7], [1.004, 0.6, 7], [2.71, 0.42, 4.5], [5.18, 0.2, 2.8], [8.2, 0.08, 1.6]];
  for (const [ratio, amp, decay] of partials) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq * ratio;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level * amp * 0.5, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(g); g.connect(bus);
    osc.start(t); osc.stop(t + decay + 0.1);
  }
}

export function tick(high = false) {
  if (!ready()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = high ? 880 : 587;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.25, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  osc.connect(g); g.connect(guideBus);
  osc.start(t); osc.stop(t + 0.25);
}

export function chord() {
  [196, 293.66, 392].forEach((f, i) => setTimeout(() => bowl(f, 0.4), i * 420));
}

export const AMBIENTS = [
  ['off', 'Silence', 'Silêncio', 'Silence', 'Silêncio'],
  ['drone', 'Low drone', 'Drone grave', 'Drone', 'Drone'],
  ['tide', 'Slow tide', 'Maré lenta', 'Tide', 'Maré'],
  ['bowls', 'Distant bowls', 'Taças distantes', 'Bowls', 'Taças'],
].map(([id, en, pt, shortEn, shortPt]) => ({ id, get name() { return L(en, pt); }, get short() { return L(shortEn, shortPt); } }));

export function startAmbient(kind) {
  stopAmbient(0.3);
  if (!ready() || kind === 'off') return;
  const t = ctx.currentTime;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(1, t + 4);
  out.connect(ambientBus);
  const nodes = [];
  const timers = [];

  const lfo = (target, rate, depth) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = rate;
    g.gain.value = depth;
    o.connect(g); g.connect(target);
    o.start();
    nodes.push(o);
  };
  const pad = (freqs, level) => {
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.value = level / (1 + i * 0.6);
      lfo(g.gain, 0.03 + i * 0.017, (level / (1 + i * 0.6)) * 0.6);
      o.connect(g); g.connect(out);
      o.start();
      nodes.push(o);
    });
  };
  const wash = (cutoff, level, rate) => {
    const src = noise();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = cutoff;
    const g = ctx.createGain();
    g.gain.value = level;
    lfo(g.gain, rate, level * 0.75);
    lfo(lp.frequency, rate * 0.7, cutoff * 0.4);
    src.connect(lp); lp.connect(g); g.connect(out);
    src.start();
    nodes.push(src);
  };

  if (kind === 'drone') {
    pad([98, 146.83, 196, 293.66, 392.4], 0.11);
    wash(300, 0.05, 0.05);
  } else if (kind === 'tide') {
    wash(520, 0.34, 0.085);
    wash(1400, 0.07, 0.061);
    pad([73.4, 110], 0.05);
  } else if (kind === 'bowls') {
    pad([98, 147.2], 0.06);
    const notes = [196, 220, 261.63, 293.66, 329.63, 392];
    const strike = () => {
      bowl(notes[Math.floor(Math.random() * notes.length)], 0.3, out);
      timers.push(setTimeout(strike, 7000 + Math.random() * 7000));
    };
    timers.push(setTimeout(strike, 1500));
  }
  ambient = { out, nodes, timers };
}

export function stopAmbient(fade = 2.5) {
  if (!ambient || !ctx) return;
  const a = ambient;
  ambient = null;
  a.timers.forEach(clearTimeout);
  const t = ctx.currentTime;
  a.out.gain.cancelScheduledValues(t);
  a.out.gain.setTargetAtTime(0.0001, t, fade / 4);
  setTimeout(() => { a.nodes.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } }); a.out.disconnect(); }, fade * 1000 + 200);
}

export const ambientPlaying = () => !!ambient;

// --- Voice (the device's built-in speech synthesis) --------------------------

export const voiceSupported = () => 'speechSynthesis' in window;

// Voices are offered, and prompts spoken, in the app's language.
const langRe = () => (getLang() === 'pt' ? /^pt/i : /^en/i);

export function voices() {
  if (!voiceSupported()) return [];
  return speechSynthesis.getVoices().filter((v) => langRe().test(v.lang));
}

export function speak(text, voiceURI = '') {
  if (!voiceSupported()) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    const all = speechSynthesis.getVoices();
    const home = getLang() === 'pt' ? /^pt[-_]BR/i : /^en[-_]US/i;
    const v = all.find((x) => x.voiceURI === voiceURI && langRe().test(x.lang))
      || all.find((x) => home.test(x.lang)) || all.find((x) => langRe().test(x.lang));
    if (v) u.voice = v;
    u.lang = v ? v.lang : getLang() === 'pt' ? 'pt-BR' : 'en-US';
    u.rate = 0.9;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch { /* speech is optional */ }
}

export function hush() {
  try { if (voiceSupported()) speechSynthesis.cancel(); } catch { /* optional */ }
}

// --- Haptics -----------------------------------------------------------------
// Android and others: the Vibration API. iPhone has no vibration API for web
// pages; toggling a native switch control produces a light tap on recent iOS.

let switchLabel = null;
export const hapticsKind = () => (navigator.vibrate ? 'vibrate' : 'switch');

export function haptic(pattern = 12) {
  try {
    if (navigator.vibrate) { navigator.vibrate(pattern); return; }
    if (!switchLabel) {
      switchLabel = document.createElement('label');
      switchLabel.setAttribute('aria-hidden', 'true');
      switchLabel.style.display = 'none';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.setAttribute('switch', '');
      input.tabIndex = -1;
      switchLabel.appendChild(input);
      document.body.appendChild(switchLabel);
    }
    switchLabel.click();
  } catch { /* haptics are optional */ }
}
