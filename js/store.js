import { defaults, normalize, parseImport } from './lib/data.js';

const KEY = 'vital:v1';
let state = defaults();
const subs = new Set();
let saveError = false;

function read() {
  try { return normalize(JSON.parse(localStorage.getItem(KEY) || 'null')); }
  catch { return defaults(); }
}

export function load() {
  state = read();
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) { state = read(); subs.forEach((f) => f(state)); }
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
  save();
  subs.forEach((f) => f(state));
}

export function eraseAll() {
  state = defaults();
  save();
  subs.forEach((f) => f(state));
}
