import { defaults, normalize, parseImport } from './lib/data.js';
import { setLang, detectLang } from './lib/i18n.js';

const KEY = 'vital:v1';
let state = defaults();
const subs = new Set();
let saveError = false;

// The chosen language, or the device's until one is chosen.
const syncLang = () => setLang(state.settings.lang || detectLang());

function read() {
  try { return normalize(JSON.parse(localStorage.getItem(KEY) || 'null')); }
  catch { return defaults(); }
}

export function load() {
  state = read();
  syncLang();
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) { state = read(); syncLang(); subs.forEach((f) => f(state)); }
  });
  // Ask the browser not to evict our data when storage runs low.
  try { navigator.storage?.persist?.(); } catch { /* optional */ }
  return state;
}

export const get = () => state;
export const hadSaveError = () => saveError;

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); saveError = false; }
  catch { saveError = true; }
}

// Change state through a mutating function; saves and notifies listeners.
export function update(fn, { silent = false } = {}) {
  fn(state);
  syncLang();
  save();
  if (!silent) subs.forEach((f) => f(state));
}

export function subscribe(fn) { subs.add(fn); return () => subs.delete(fn); }

export function exportText() {
  return JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 2);
}

export function importText(text) {
  const next = parseImport(text);
  next.onboarded = true;
  state = next;
  syncLang();
  save();
  subs.forEach((f) => f(state));
}

export function eraseAll() {
  const lang = state.settings.lang;
  state = defaults();
  state.settings.lang = lang; // erasing data does not change the language
  syncLang();
  save();
  subs.forEach((f) => f(state));
}
