//#STEP onboarding
const q = (s) => document.querySelector(s), w = (ms) => new Promise((r) => setTimeout(r, ms));
const r = {};
r.engine = navigator.userAgent.includes('AppleWebKit') && !window.chrome ? 'WebKit' : 'other';
r.colorMix = CSS.supports('color', 'color-mix(in srgb, red 50%, blue)');
r.dvh = CSS.supports('height', '100dvh');
r.backdrop = CSS.supports('-webkit-backdrop-filter', 'blur(2px)');
r.headingFont = getComputedStyle(q('.onboard h1')).fontFamily.split(',')[0];
r.apis = { audio: !!(window.AudioContext || window.webkitAudioContext), speech: 'speechSynthesis' in window, share: !!navigator.share, storage: !!window.localStorage };
r.title = q('.onboard h1').textContent;
q('.onboard .lang-btn').click(); await w(200);
r.titlePt = q('.onboard h1').textContent; r.htmlLangPt = document.documentElement.lang;
q('.onboard .lang-btn').click(); await w(200);
r.titleBack = q('.onboard h1').textContent;
q('[data-ob=next]').click(); await w(200);
r.blocked = q('[data-ob=next]').disabled;
q('#ob-agree').click(); await w(100);
q('[data-ob=next]').click(); await w(200);
window.__shot = q('.onboard h1').textContent;
return r;

//#STEP today-empty
const q = (s) => document.querySelector(s), w = (ms) => new Promise((r) => setTimeout(r, ms));
q('[data-ob=next]').click(); await w(400);
return { onboardGone: !q('.onboard'), greeting: q('.head h1').textContent, tabs: [...document.querySelectorAll('#tabbar a')].map((a) => a.textContent.trim()), errs: window.__errs };

//#STEP food
const q = (s) => document.querySelector(s), w = (ms) => new Promise((r) => setTimeout(r, ms));
const r = {};
q('#food').scrollIntoView({ block: 'center' }); await w(300);
r.heading = q('#food h2').textContent;
r.plateParts = [...document.querySelectorAll('#food .parts span')].map((e) => e.textContent);
// The plate drawing: the vegetable wedge is half of the circle, the other two a quarter each.
const area = (sel) => { const b = q(sel).getBBox(); return Math.round(b.width) + 'x' + Math.round(b.height); };
r.wedges = { veg: area('#food .p-veg'), protein: area('#food .p-protein'), fat: area('#food .p-fat') };
r.rows = [...document.querySelectorAll('#food .row .t')].map((e) => e.textContent);
q('#food [data-tab=carbs]').click(); await w(500);
r.sheetTitle = q('.sheet h2').textContent;
r.tabOpen = q('.sheet [aria-selected=true]').textContent;
r.carbGroups = [...document.querySelectorAll('.sheet .fgroup')].map((g) => g.querySelector('.t').textContent + ' (' + g.querySelector('.fg-amt').textContent + '): ' + g.querySelector('.fg-items').textContent.split(', ').length);
r.symbolsDrawn = [...document.querySelectorAll('.sheet .fgroup .badge svg')].every((s) => s.children.length > 0 && s.getBoundingClientRect().width >= 20);
q('.sheet [data-food-tab=avoid]').click(); await w(300);
r.avoidGroups = [...document.querySelectorAll('.sheet .fgroup .t')].map((e) => e.textContent);
r.avoidFirst = q('.sheet .fg-items').textContent;
q('.sheet [data-food-tab=plate]').click(); await w(300);
r.plateTab = [...document.querySelectorAll('.sheet .fgroup')].map((g) => g.querySelector('.fg-amt').textContent + ' ' + g.querySelector('.t').textContent);
r.note = q('.sheet .sp-note').textContent.trim().slice(0, 44);
r.namesAuthor = /berg/i.test(document.body.innerText);
window.__shot = 'food';
q('.sheet .sp-note [data-act=health-info]').click(); await w(500);
r.healthGroups = [...document.querySelectorAll('.scrim:last-of-type .group > .h3')].map((e) => e.textContent);
document.querySelectorAll('.scrim [data-close]').forEach((b) => b.click()); await w(500);
r.sheetsClosed = !q('.scrim');
window.scrollTo(0, 0); await w(200);
r.errors = window.__errs;
return r;

//#STEP fast-running
const q = (s) => document.querySelector(s), w = (ms) => new Promise((r) => setTimeout(r, ms));
const pad = (n) => String(n).padStart(2, '0');
const li = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const r = {};
q('[data-act=today-start-fast]').click(); await w(1300);
r.hash = location.hash; r.clock1 = q('#clock').textContent;
q('[data-act=fast-edit-start]').click(); await w(300);
r.inputType = q('#es-in').type; r.editLabel = q('.readout .since b').textContent;
q('#es-in').value = li(Date.now() - 13.5 * 3600000);
q('#es-save').click(); await w(700);
r.clock2 = q('#clock').textContent; r.stage = q('.stage-link .t').textContent;
r.planControls = document.querySelectorAll('[data-act=plan-open], [data-plan], [data-act=fast-pause], #goal').length;
r.lotus = !!q('#dial .lotus path');
// The ring shows the whole journey: ten icons, the progress arc ends inside the current stage.
const arc = q('#dial .ring-arc');
r.ringProgress = (1 - arc.getAttribute('stroke-dashoffset') / arc.dataset.c).toFixed(3);
r.expected = ((3 + (13.5 - 12) / 4) / 10).toFixed(3);
const marks = [...document.querySelectorAll('#dial .mark')];
r.ringIcons = marks.map((m) => m.className.replace('mark', '').trim()).join(',');
const box = q('#dial').getBoundingClientRect();
r.iconsOnRing = marks.every((m) => { const b = m.getBoundingClientRect(); const d = Math.hypot(b.left + b.width / 2 - (box.left + box.width / 2), b.top + b.height / 2 - (box.top + box.height / 2)); return Math.abs(d / (box.width / 2) - 0.88) < 0.03; });
// Tapping an icon opens a compact panel, not a full-screen sheet.
q('#dial .mark.now').click(); await w(700);
const p = q('.stage-panel').getBoundingClientRect();
r.panel = { title: q('.stage-panel h3').textContent, heightShare: (p.height / innerHeight).toFixed(2), hormones: q('.stage-panel h4 + p').textContent.length, fullScreenSheet: !!q('.scrim') };
r.ringStillVisible = marks.every((m) => m.getBoundingClientRect().bottom <= p.top + 1);
q('.stage-panel [data-sp=next]').click(); await w(300);
r.panelNext = q('.stage-panel h3').textContent;
return r;

//#STEP fast-reload-check
const q = (s) => document.querySelector(s), w = (ms) => new Promise((r) => setTimeout(r, ms));
const r = {};
q('.stage-panel [data-sp=close]').click(); await w(400);
r.panelClosed = !q('.stage-panel');
const st = JSON.parse(localStorage.getItem('vital:v1')).activeFast;
const [h, m, s] = q('#clock').textContent.split(':').map(Number);
r.shownVsReal = [h * 3600 + m * 60 + s, Math.floor((Date.now() - st.start - st.pausedMs) / 1000)];
q('[data-act=fast-end]').click(); await w(400);
r.endSheet = q('.sheet .ended').innerText.replace(/\n+/g, ' | ');
q('[data-do=save]').click(); await w(600);
const all = JSON.parse(localStorage.getItem('vital:v1'));
r.saved = all.fasts.length; r.state = q('.readout .state').textContent.trim(); r.lastFast = q('.stage-link.last').innerText.replace(/\n+/g, ' | ');
return r;

//#STEP history
const q = (s) => document.querySelector(s), w = (ms) => new Promise((r) => setTimeout(r, ms));
const pad = (n) => String(n).padStart(2, '0');
const li = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const r = {};
location.hash = '#/fast/history'; await w(400);
for (let d = 1; d <= 4; d++) {
  q('[data-act=fast-add]').click(); await w(200);
  const end = new Date(); end.setDate(end.getDate() - d); end.setHours(11, 30, 0, 0);
  q('#rf-start').value = li(end.getTime() - (15 + d) * 3600000); q('#rf-end').value = li(end.getTime());
  q('#rf-save').click(); await w(300);
}
r.err = q('#rf-err')?.textContent || '';
r.fasts = JSON.parse(localStorage.getItem('vital:v1')).fasts.length;
r.calendarCells = document.querySelectorAll('.cal .day').length;
r.marked = document.querySelectorAll('.cal .day.met').length;
r.rows = [...document.querySelectorAll('[data-act=fast-edit]')].map((e) => e.innerText.replace(/\n+/g, ' | '));
r.stats = [...document.querySelectorAll('.stat')].map((e) => e.innerText.replace(/\n/g, ' '));
r.goalField = !!q('#rf-goal');
document.querySelector('[data-act=fast-edit]').click(); await w(300);
r.editTitle = q('.sheet h2').textContent;
q('.scrim [data-close]').click(); await w(300);
return r;

//#STEP weight-water
const q = (s) => document.querySelector(s), w = (ms) => new Promise((r) => setTimeout(r, ms));
location.hash = '#/fast/insights'; await w(700);
const r = { oldInsightsLinkGoesTo: location.hash, tabs: [...document.querySelectorAll('.seg [role=tab]')].map((t) => t.textContent) };
location.hash = '#/fast/log'; await w(900);
r.headings = [...document.querySelectorAll('#main .h2')].map((h) => h.textContent);
r.pageOpacity = getComputedStyle(q('#main')).opacity;
r.errs = window.__errs;
return r;

//#STEP stages
const q = (s) => document.querySelector(s), w = (ms) => new Promise((r) => setTimeout(r, ms));
const r = { stages: [] };
location.hash = '#/body'; await w(600);
r.oldBodyLinkGoesTo = location.hash; r.tabs = document.querySelectorAll('#tabbar a').length;
location.hash = '#/fast'; await w(500);
r.ringIcons = document.querySelectorAll('#dial .mark').length;
q('#dial .mark').click(); await w(500);
for (let i = 0; i < 12; i++) {
  r.stages.push(`${q('.stage-panel h3').textContent} (${q('.stage-panel .sp-meta').textContent}) hormones:${q('.stage-panel h4 + p').textContent.length}`);
  const n = q('.stage-panel [data-sp=next]'); if (n.disabled) break; n.click(); await w(200);
}
r.note = q('.stage-panel .sp-note').textContent.trim();
// Tapping the icon of the open stage again closes the panel.
document.querySelectorAll('#dial .mark')[9].click(); await w(500);
r.closedByTappingAgain = !q('.stage-panel');
document.querySelectorAll('#dial .mark')[3].click(); await w(600);
return r;

//#STEP breathe-home
const q = (s) => document.querySelector(s), w = (ms) => new Promise((r) => setTimeout(r, ms));
location.hash = '#/breathe'; await w(500);
const click = async (sel, n = 1) => { for (let i = 0; i < n; i++) { q(sel).click(); await w(70); } };
await click('[data-k=b-rounds][data-d="-1"]', 2);
await click('[data-k=b-breaths][data-d="-1"]', 4);
await click('[data-k=b-recovery][data-d="-1"]', 2);
await click('[data-act="seg:pace"][data-v=fast]');
q('[data-toggle=b-meditation]').click(); await w(150);
const b = JSON.parse(localStorage.getItem('vital:v1')).settings.breath;
return { rounds: b.rounds, breaths: b.breaths, pace: b.pace, recovery: b.recoveryHold, meditation: b.meditation, summary: q('.breathe-hero p').textContent };

//#STEP session-breathing
const q = (s) => document.querySelector(s), w = (ms) => new Promise((r) => setTimeout(r, ms));
const r = {};
q('[data-act=breath-start]').click(); await w(300);
r.safety = q('.sheet h2')?.textContent;
q('#safe-ok').click(); await w(500);
r.phase0 = q('.player').dataset.phase;
const t = Date.now(); while (q('.player').dataset.phase !== 'breathe' && Date.now() - t < 8000) await w(100);
await w(2600);
r.phase = q('.player').dataset.phase; r.breath = q('#p-big').textContent; r.line = q('#p-line').textContent; r.scale = q('#p-ball').style.getPropertyValue('--s');
r.scales = []; for (let i = 0; i < 6; i++) { await w(300); r.scales.push(Number(q('#p-ball').style.getPropertyValue('--s')).toFixed(2)); }
r.playerOpacity = getComputedStyle(q('.player')).opacity;
const A = await import('./js/audio.js');
r.audioState = A.audioState();
r.appHiddenBehind = getComputedStyle(q('#app')).visibility === 'hidden' && getComputedStyle(q('#tabbar')).visibility === 'hidden';
r.bottomIsPlayer = !!document.elementFromPoint(innerWidth / 2, innerHeight - 2)?.closest('.player');
return r;

//#STEP session-hold
const q = (s) => document.querySelector(s), w = (ms) => new Promise((r) => setTimeout(r, ms));
const r = {};
let t = Date.now(); while (q('.player').dataset.phase !== 'hold' && Date.now() - t < 40000) await w(100);
r.reachedHold = q('.player').dataset.phase === 'hold';
const h0 = Date.now(); await w(4200);
r.holdShown = q('#p-big').textContent; r.holdRealSec = ((Date.now() - h0) / 1000).toFixed(1);
return r;

//#STEP session-summary
const q = (s) => document.querySelector(s), w = (ms) => new Promise((r) => setTimeout(r, ms));
const r = {};
q('[data-p=breathe]').click(); await w(200);
r.afterTap = q('.player').dataset.phase;
let t = Date.now(); while (q('.player').dataset.phase !== 'done' && Date.now() - t < 30000) await w(100);
r.final = q('.player').dataset.phase;
const s = JSON.parse(localStorage.getItem('vital:v1')).sessions;
r.sessions = s.length; r.holdSec = (s[0].rounds[0].retentionMs / 1000).toFixed(1); r.completed = s[0].completed;
r.summary = q('.summary h2').textContent;
return r;

//#STEP progress
const q = (s) => document.querySelector(s), w = (ms) => new Promise((r) => setTimeout(r, ms));
q('[data-p=close]').click(); await w(300);
location.hash = '#/breathe/progress'; await w(600);
return { appBack: !q('.player') && getComputedStyle(q('#app')).visibility === 'visible', stats: [...document.querySelectorAll('.stat')].map((e) => e.innerText.replace(/\n/g, ' ')), milestones: document.querySelectorAll('.mile').length, done: document.querySelectorAll('.mile.done').length };

//#STEP settings
const q = (s) => document.querySelector(s), w = (ms) => new Promise((r) => setTimeout(r, ms));
document.querySelector('.scrim [data-close]')?.click(); await w(300);
location.hash = '#/today'; await w(500);
q('[data-act=settings]').click(); await w(500);
return { groups: [...document.querySelectorAll('.sheet .group > .h3')].map((e) => e.textContent), notif: q('[data-s=notif]').textContent.trim(), timeInput: (() => { const i = document.createElement('input'); i.type = 'time'; return i.type; })() };

//#STEP today-final
const q = (s) => document.querySelector(s), w = (ms) => new Promise((r) => setTimeout(r, ms));
q('.scrim [data-close]').click(); await w(500);
window.scrollTo(0, 0);
return { hero: q('.today-hero').innerText.replace(/\n/g, ' | '), progress: [...document.querySelectorAll('.stat')].map((e) => e.innerText.replace(/\n/g, ' ')), errors: window.__errs };

//#STEP portuguese
const q = (s) => document.querySelector(s), w = (ms) => new Promise((r) => setTimeout(r, ms));
const r = {};
q('.head .lang-btn').click(); await w(400);
r.htmlLang = document.documentElement.lang; r.stored = JSON.parse(localStorage.getItem('vital:v1')).settings.lang;
r.tabs = [...document.querySelectorAll('#tabbar a')].map((a) => a.textContent.trim());
r.greeting = q('.head h1').textContent; r.date = q('.head .sub').textContent;
q('[data-act=settings]').click(); await w(400);
r.settings = [...document.querySelectorAll('.sheet .group > .h3')].map((e) => e.textContent);
r.reminders = [...document.querySelectorAll('.sheet [data-s=rem-edit] .t')].map((e) => e.textContent);
q('.scrim [data-close]').click(); await w(300);
location.hash = '#/fast'; await w(500);
q('[data-act=fast-start]').click(); await w(1200);
r.fasting = q('.readout .state').textContent.trim(); r.stage = q('.stage-link .t').textContent;
q('#dial .mark.next').click(); await w(600);
r.panelStage = q('.stage-panel h3').textContent; r.hormones = q('.stage-panel h4').textContent; r.note = q('.stage-panel .sp-note').textContent.trim();
r.errors = window.__errs;
return r;

//#STEP three-day-fast
const q = (s) => document.querySelector(s), w = (ms) => new Promise((r) => setTimeout(r, ms));
const r = {};
q('.stage-panel [data-sp=close]').click(); await w(400);
// Move the start back 60 hours. Earlier steps recorded fasts in that span, so this
// writes the state directly and tells the app to re-read it, as another tab would.
const st = JSON.parse(localStorage.getItem('vital:v1'));
st.fasts = []; st.activeFast.start = Date.now() - 60 * 3600000;
localStorage.setItem('vital:v1', JSON.stringify(st));
window.dispatchEvent(new StorageEvent('storage', { key: 'vital:v1' })); await w(800);
r.clock = q('#clock').textContent; r.stage = q('.stage-link .t').textContent;
const marks = [...document.querySelectorAll('#dial .mark')];
r.ringIcons = marks.map((m) => m.className.replace('mark', '').trim()).join(',');
const centres = marks.map((m) => { const b = m.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
r.minIconDistance = Math.round(Math.min(...centres.slice(1).map((c, i) => Math.hypot(c[0] - centres[i][0], c[1] - centres[i][1]))));
r.iconSize = Math.round(marks[0].getBoundingClientRect().width);
// The white progress head should sit between the "now" icon and the end of the ring.
const arc = q('#dial .ring-arc');
r.ringProgress = (1 - arc.getAttribute('stroke-dashoffset') / arc.dataset.c).toFixed(3);
r.expectedProgress = ((7 + 12 / 24) / 10).toFixed(3);
// Ending shows the stage the fast reached.
q('[data-act=fast-end]').click(); await w(500);
r.endSheet = q('.sheet .ended').innerText.replace(/\n+/g, ' | ');
q('.sheet [data-close]').click(); await w(400);
r.errors = window.__errs;
return r;

