import * as store from './store.js';
import { $, act, icon, closeAllSheets } from './ui/kit.js';
import today from './ui/today.js';
import fast from './ui/fast.js';
import body from './ui/body.js';
import breathe from './ui/breathe.js';
import { openSettings } from './ui/settings.js';
import { showOnboarding } from './ui/onboarding.js';
import { runReminders } from './ui/remind.js';

const views = { today, fast, body, breathe };
const TABS = [['today', 'Today'], ['fast', 'Fast'], ['body', 'Body'], ['breathe', 'Breathe']];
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
  document.body.dataset.tab = tab;
  if (tab !== 'body') document.body.style.removeProperty('--stage');
  main.className = 'page';
  current.render(main, sub, { enter: enter || changed });
  if (enter) { void main.offsetWidth; main.classList.add('enter'); window.scrollTo(0, 0); }
  $('#tabbar').innerHTML = TABS.map(([id, label]) =>
    `<a href="#/${id}" ${id === tab ? 'aria-current="page"' : ''}>${icon(id, 22)}<span>${label}</span></a>`).join('');
}

act('settings', () => openSettings());

store.load();
window.addEventListener('hashchange', () => { closeAllSheets(); render(true); });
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
