import * as store from './store.js';
import { $, act, icon, closeAllSheets } from './ui/kit.js';
import today from './ui/today.js';
import fast from './ui/fast.js';
import breathe from './ui/breathe.js';
import { openSettings } from './ui/settings.js';
import { showOnboarding } from './ui/onboarding.js';
import { runReminders } from './ui/remind.js';
import { L, getLang } from './lib/i18n.js';

const views = { today, fast, breathe };
const tabs = () => [['today', L('Today', 'Hoje')], ['fast', L('Fast', 'Jejum')], ['breathe', L('Breathe', 'Respirar')]];
let current = null;

function route() {
  const [tab = 'today', sub = ''] = location.hash.replace(/^#\/?/, '').split('/');
  return { tab: views[tab] ? tab : 'today', sub };
}

function render(enter = false) {
  const { tab, sub } = route();
  const main = $('#main');
  if (current && current !== views[tab]) current.leave?.();
  const changed = current !== views[tab];
  current = views[tab];
  document.documentElement.lang = getLang() === 'pt' ? 'pt-BR' : 'en';
  document.body.dataset.tab = tab;
  main.className = 'page';
  current.render(main, sub, { enter: enter || changed });
  if (enter) { void main.offsetWidth; main.classList.add('enter'); window.scrollTo(0, 0); }
  $('#tabbar').innerHTML = tabs().map(([id, label]) =>
    `<a href="#/${id}" ${id === tab ? 'aria-current="page"' : ''}>${icon(id, 22)}<span>${label}</span></a>`).join('');
}

act('settings', () => openSettings());

store.load();
// The stages of a fast used to have their own tab; they now live on the fasting ring.
if (/^#\/?body/.test(location.hash)) history.replaceState(null, '', '#/fast');
window.addEventListener('hashchange', () => {
  if (/^#\/?body/.test(location.hash)) { location.replace('#/fast'); return; }
  closeAllSheets(); render(true);
});
store.subscribe(() => render(false));
render(true);
if (!store.get().onboarded) showOnboarding();

// This tick only refreshes what is on screen. Every value is computed
// from stored timestamps, so nothing is lost if this stops while backgrounded.
setInterval(() => { if (!document.hidden) current?.tick?.(); }, 250);
setInterval(runReminders, 20000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { current?.tick?.(); runReminders(); }
});
window.addEventListener('pageshow', () => current?.tick?.());
runReminders();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
