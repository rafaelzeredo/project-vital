// Language: English or Portuguese. Text is written where it is used, as
// L('English', 'Português'), so both versions always sit side by side.

let lang = 'en';

export const LANGS = [['en', 'English'], ['pt', 'Português']];
export const getLang = () => lang;
export const setLang = (l) => { lang = l === 'pt' ? 'pt' : 'en'; return lang; };

export const L = (en, pt) => (lang === 'pt' ? pt : en);

// Singular or plural by count: N(2, 'fast', 'fasts', 'jejum', 'jejuns').
export const N = (n, en1, enN, pt1, ptN) => (lang === 'pt' ? (n === 1 ? pt1 : ptN) : (n === 1 ? en1 : enN));

const device = () => (typeof navigator !== 'undefined' && navigator.language) || 'en-US';

// Language to start with on a device that has not chosen one.
export const detectLang = (nav = device()) => (/^pt/i.test(nav) ? 'pt' : 'en');

// Locale for dates: the device's own when it matches the chosen language
// (so regional habits are kept), otherwise a sensible default.
export function locale() {
  const d = device();
  return d.toLowerCase().startsWith(lang) ? d : lang === 'pt' ? 'pt-BR' : 'en-US';
}

// 12- or 24-hour clock follows the device, whatever language is chosen.
let h12;
export function hour12() {
  if (h12 === undefined) {
    try { h12 = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 === true; } catch { h12 = false; }
  }
  return h12;
}

// Decimal comma in Portuguese: dec('16.5') -> '16,5'.
export const dec = (s) => (lang === 'pt' ? String(s).replace('.', ',') : String(s));
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
