import * as store from '../store.js';
import { $, act, icon, esc, toast, sheet, confirmSheet, seg, toggle, saveFile } from './kit.js';
import { planLabel, newId } from '../lib/fasting.js';
import { buildICS, validTime } from '../lib/reminders.js';
import { dayKey } from '../lib/time.js';
import { notificationState, askNotifications, notify } from './remind.js';
import { openPlans } from './fast.js';
import { SAFETY_POINTS } from './session.js';

export const APP_VERSION = '1.0.0';

export const FASTING_CAUTIONS = [
  'You are pregnant, trying to conceive, or breastfeeding.',
  'You are under 18.',
  'You have, or have had, an eating disorder or a difficult relationship with food.',
  'You take insulin or other glucose-lowering medication, or have diabetes.',
  'You have a medical condition, take regular medication, or are underweight.',
];

export function openHealthInfo() {
  sheet({
    title: 'Health and safety',
    body: `<div class="group"><div class="h3">Fasting is not right for everyone</div>
        <p>Do not fast without first speaking to a doctor if any of these apply to you:</p>
        <ul class="checks">${FASTING_CAUTIONS.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
        <p class="muted" style="margin-top:14px">Stop a fast and eat if you feel faint, confused, unusually weak or unwell. Drink water freely. Vital offers schedules up to 24 hours and does not encourage longer fasts.</p></div>
      <div class="group"><div class="h3">Breathing practice</div>
        <ul class="checks">${SAFETY_POINTS.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>
      <div class="group"><div class="h3">What Vital is</div>
        <p class="muted">Vital is an educational tracking tool. It is not a medical device, does not measure anything in your body, and does not diagnose, treat or prevent any condition. The body timeline shows typical, approximate patterns that differ between people.</p></div>`,
  });
}
act('health-info', () => openHealthInfo());

const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function editReminder(id) {
  const existing = store.get().settings.reminders.find((r) => r.id === id);
  const r = existing ? { ...existing, days: [...existing.days] } : { id: `custom-${newId()}`, title: '', time: '09:00', days: [0, 1, 2, 3, 4, 5, 6], on: true };
  sheet({
    title: existing ? 'Edit reminder' : 'New reminder',
    body: `<div class="stack">
        <label class="field"><span>What should it say?</span><input class="input" id="rm-title" maxlength="60" value="${esc(r.title)}" placeholder="For example: Last meal of the day"></label>
        <label class="field"><span>Time</span><input class="input" type="time" id="rm-time" value="${r.time}"></label>
        <div class="field"><span>Days</span><div class="days" id="rm-days">${DAY_LETTERS.map((l, i) => `<button type="button" aria-pressed="${r.days.includes(i)}" aria-label="${DAY_NAMES[i]}" data-d="${i}">${l}</button>`).join('')}</div></div>
      </div>
      <div class="error" id="rm-err" role="alert" style="margin-top:8px"></div>
      <div class="stack"><button class="btn wide" id="rm-save">Save reminder</button>${existing ? '<button class="btn danger wide" id="rm-del">Delete reminder</button>' : ''}</div>`,
    onMount: (el, close) => {
      $('#rm-days', el).addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (b) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); });
      $('#rm-save', el).addEventListener('click', () => {
        const title = $('#rm-title', el).value.trim(), time = $('#rm-time', el).value;
        const days = [...el.querySelectorAll('#rm-days [aria-pressed="true"]')].map((b) => Number(b.dataset.d));
        const err = !title ? 'Give the reminder a short message.' : !validTime(time) ? 'Choose a time.' : !days.length ? 'Choose at least one day.' : '';
        if (err) { $('#rm-err', el).textContent = err; return; }
        store.update((s) => {
          const next = { id: r.id, title, time, days, on: true };
          const i = s.settings.reminders.findIndex((x) => x.id === r.id);
          if (i >= 0) s.settings.reminders[i] = next; else s.settings.reminders.push(next);
          delete s.fired[r.id];
        });
        close(); toast('Reminder saved');
      });
      $('#rm-del', el)?.addEventListener('click', () => { store.update((s) => { s.settings.reminders = s.settings.reminders.filter((x) => x.id !== r.id); }); close(); toast('Reminder deleted'); });
    },
  });
}

const fmtTime = (t) => { const [h, m] = t.split(':').map(Number); return new Date(2024, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
const daysText = (d) => (d.length === 7 ? 'Every day' : d.length === 5 && [1, 2, 3, 4, 5].every((n) => d.includes(n)) ? 'Weekdays' : [...d].sort().map((n) => DAY_NAMES[n].slice(0, 3)).join(', '));

function draw(el) {
  const s = store.get(), st = s.settings, perm = notificationState();
  const anyOn = st.reminders.some((r) => r.on);
  el.innerHTML = `
    <div class="group"><div class="h3">Fasting</div><div class="rows">
      <button class="row" data-s="plan"><span class="grow"><span class="t">Fasting plan</span><div class="d">${esc(planLabel(st.plan))}, ${st.plan.fastH} hours of fasting</div></span>${icon('right', 16)}</button>
      <div class="setting col"><div class="t">Weight unit</div>${seg('units', [['kg', 'Kilograms'], ['lb', 'Pounds']], st.units, 'small')}</div>
      <div class="setting col"><div class="t">Week starts on</div>${seg('weekstart', [['1', 'Monday'], ['0', 'Sunday']], String(st.weekStart), 'small')}</div>
    </div></div>

    <div class="group"><div class="h3">Reminders</div>
      <div class="rows">
        ${st.reminders.map((r) => `<div class="setting"><button data-s="rem-edit" data-id="${esc(r.id)}" style="text-align:left;flex:1"><div class="t">${esc(r.title)}</div><div class="d">${fmtTime(r.time)}, ${daysText(r.days).toLowerCase()}</div></button>${toggle(`rem:${r.id}`, r.on, r.title)}</div>`).join('')}
        <button class="row" data-s="rem-add">${icon('plus', 18)}<span class="grow t">Add a reminder</span></button>
      </div>
      <div class="notice" style="margin-top:12px">
        <b>How reminders reach you.</b> A web app cannot wake itself up, so Vital offers two ways:
        <div class="stack" style="margin-top:12px">
          <button class="btn ghost wide small" data-s="ics" ${anyOn ? '' : 'disabled'}>${icon('calendar', 16)} Add reminders to Calendar</button>
          <p class="small">Recommended. Creates repeating Calendar alerts that work even when Vital is closed. Remove them later from the Calendar app.</p>
          <button class="btn ghost wide small" data-s="notif" ${perm === 'granted' || perm === 'unsupported' ? 'disabled' : ''}>${icon('bell', 16)} ${perm === 'granted' ? 'Notifications allowed' : perm === 'unsupported' ? 'Notifications not available here' : perm === 'denied' ? 'Notifications blocked in browser settings' : 'Allow notifications'}</button>
          <p class="small">In-app banners and notifications appear while Vital is open or recently used${perm === 'unsupported' ? '. On iPhone, install Vital to the Home Screen first' : ''}.</p>
        </div>
      </div>
    </div>

    <div class="group"><div class="h3">Your data</div>
      <p class="small muted" style="margin-bottom:12px">Everything is stored only on this device, in this browser. Nothing is sent anywhere. Export a backup now and then.</p>
      <div class="btn-row"><button class="btn ghost small" data-s="export">${icon('down', 16)} Export backup</button><button class="btn ghost small" data-s="import">${icon('up', 16)} Import backup</button></div>
      <input type="file" id="import-file" accept="application/json,.json" hidden>
      <p class="small muted" style="margin-top:10px">${s.fasts.length} fasts, ${s.sessions.length} breathing sessions, ${s.weights.length} weight entries.</p>
      <button class="btn danger wide small" data-s="erase" style="margin-top:14px">Erase everything</button>
    </div>

    <div class="group"><div class="h3">About</div><div class="rows">
      <button class="row" data-s="health">${icon('shield', 18)}<span class="grow t">Health and safety</span>${icon('right', 16)}</button>
      <button class="row" data-s="install">${icon('share', 18)}<span class="grow t">Add Vital to your Home Screen</span>${icon('right', 16)}</button>
    </div><p class="small faint center" style="margin-top:14px">Vital ${APP_VERSION}. An educational wellness tool, not a medical device.</p></div>`;
}

export function openSettings() {
  let host = null;
  const unsub = store.subscribe(() => { if (host?.isConnected) draw(host); });
  sheet({
    title: 'Settings',
    body: '<div id="settings"></div>',
    onClose: unsub,
    onMount: (el) => {
      host = $('#settings', el);
      draw(host);
      host.addEventListener('change', (e) => {
        const t = e.target;
        if (t.dataset?.toggle?.startsWith('rem:')) {
          const id = t.dataset.toggle.slice(4);
          store.update((s) => { const r = s.settings.reminders.find((x) => x.id === id); if (r) { r.on = t.checked; delete s.fired[id]; } });
        }
        if (t.id === 'import-file' && t.files[0]) {
          const file = t.files[0];
          file.text().then(async (text) => {
            t.value = '';
            if (!(await confirmSheet({ title: 'Replace your data?', text: `Importing “${file.name}” replaces everything currently stored in Vital on this device.`, confirm: 'Import and replace', danger: true }))) return;
            try { store.importText(text); toast('Backup imported'); } catch (err) { toast(err.message, 5000); }
          });
        }
      });
      host.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-s]');
        if (!b) return;
        const k = b.dataset.s;
        if (k === 'plan') openPlans();
        else if (k === 'rem-edit') editReminder(b.dataset.id);
        else if (k === 'rem-add') editReminder(null);
        else if (k === 'health') openHealthInfo();
        else if (k === 'install') openInstallHelp();
        else if (k === 'ics') { const how = await saveFile('vital-reminders.ics', buildICS(store.get().settings.reminders, Date.now()), 'text/calendar'); if (how === 'downloaded') toast('Calendar file created. Open it to add the alerts.', 5000); }
        else if (k === 'notif') { const res = await askNotifications(); draw(host); if (res === 'granted') notify('Notifications are on', 'Vital will alert you while it is open'); }
        else if (k === 'export') { const how = await saveFile(`vital-backup-${dayKey(Date.now())}.json`, store.exportText(), 'application/json'); if (how !== 'cancelled') toast('Backup exported'); }
        else if (k === 'import') $('#import-file', host).click();
        else if (k === 'erase') {
          if (await confirmSheet({ title: 'Erase everything?', text: 'All fasts, sessions, weight and water entries and settings on this device will be deleted. This cannot be undone.', confirm: 'Erase everything', danger: true })) { store.eraseAll(); location.hash = '#/today'; location.reload(); }
        }
      });
    },
  });
}

act('seg:units', (t) => store.update((s) => { s.settings.units = t.dataset.v; }));
act('seg:weekstart', (t) => store.update((s) => { s.settings.weekStart = Number(t.dataset.v); }));

export function openInstallHelp() {
  sheet({
    title: 'Add to Home Screen',
    body: `<p class="muted">Installed, Vital opens full screen like any app, works offline, and its data is kept safely by iOS.</p>
      <ol class="checks" style="counter-reset:n">
        <li>Open this page in <b>Safari</b> on your iPhone.</li>
        <li>Tap the <b>Share</b> button (the square with an arrow).</li>
        <li>Scroll down and tap <b>Add to Home Screen</b>.</li>
        <li>Tap <b>Add</b>. Open Vital from its new icon.</li>
      </ol>
      <p class="small muted" style="margin-top:14px">Data saved in Safari and data saved in the installed app are kept separately. Use Export and Import in Settings to move it across.</p>`,
  });
}
