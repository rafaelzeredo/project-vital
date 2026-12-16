import * as store from '../store.js';
import { $, act, icon, esc, toast, sheet, confirmSheet, seg, toggle, saveFile } from './kit.js';
import { planLabel, newId } from '../lib/fasting.js';
import { buildICS, validTime, reminderTitle } from '../lib/reminders.js';
import { dayKey, fmtClock } from '../lib/time.js';
import { L, N, LANGS, getLang, locale } from '../lib/i18n.js';
import { notificationState, askNotifications, notify } from './remind.js';
import { openPlans } from './fast.js';
import { safetyPoints } from './session.js';

export const APP_VERSION = '1.2.0';

export const fastingCautions = () => [
  L('You are pregnant, trying to conceive, or breastfeeding.', 'Você está grávida, tentando engravidar ou amamentando.'),
  L('You are under 18.', 'Você tem menos de 18 anos.'),
  L('You have, or have had, an eating disorder or a difficult relationship with food.', 'Você tem, ou já teve, um transtorno alimentar ou uma relação difícil com a comida.'),
  L('You take insulin or other glucose-lowering medication, or have diabetes.', 'Você usa insulina ou outro remédio que baixa a glicose, ou tem diabetes.'),
  L('You have a medical condition, take regular medication, or are underweight.', 'Você tem alguma condição médica, toma remédio de uso contínuo ou está abaixo do peso.'),
];

export function openHealthInfo() {
  sheet({
    title: L('Health and safety', 'Saúde e segurança'),
    body: `<div class="group"><div class="h3">${L('Who should not fast without medical guidance', 'Quem não deve jejuar sem orientação médica')}</div>
        <ul class="checks">${fastingCautions().map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
        <p class="muted" style="margin-top:14px">${L('Stop a fast and eat if you feel faint, confused, unusually weak or unwell. Drink water freely.', 'Interrompa o jejum e coma se sentir fraqueza, confusão, tontura ou mal-estar. Beba água à vontade.')}</p>
        <p class="muted" style="margin-top:10px">${L('Fasts longer than 24 hours carry more risk, including mineral loss and problems when eating again. Do them only with medical guidance.', 'Jejuns de mais de 24 horas têm mais risco, incluindo perda de minerais e problemas ao voltar a comer. Faça só com orientação médica.')}</p></div>
      <div class="group"><div class="h3">${L('Breathing practice', 'Prática de respiração')}</div>
        <ul class="checks">${safetyPoints().map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>`,
  });
}
act('health-info', () => openHealthInfo());

// Sunday-first weekday names in the app's language.
const dayName = (i, width) => new Date(2024, 0, 7 + i).toLocaleDateString(locale(), { weekday: width }).replace('.', '');

function editReminder(id) {
  const existing = store.get().settings.reminders.find((r) => r.id === id);
  const r = existing ? { ...existing, title: reminderTitle(existing), days: [...existing.days] } : { id: `custom-${newId()}`, title: '', time: '09:00', days: [0, 1, 2, 3, 4, 5, 6], on: true };
  sheet({
    title: existing ? L('Edit reminder', 'Editar lembrete') : L('New reminder', 'Novo lembrete'),
    body: `<div class="stack">
        <label class="field"><span>${L('What should it say?', 'O que ele deve dizer?')}</span><input class="input" id="rm-title" maxlength="60" value="${esc(r.title)}" placeholder="${L('For example: Last meal of the day', 'Por exemplo: Última refeição do dia')}"></label>
        <label class="field"><span>${L('Time', 'Horário')}</span><input class="input" type="time" id="rm-time" value="${r.time}"></label>
        <div class="field"><span>${L('Days', 'Dias')}</span><div class="days" id="rm-days">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<button type="button" aria-pressed="${r.days.includes(i)}" aria-label="${esc(dayName(i, 'long'))}" data-d="${i}">${esc(dayName(i, 'narrow').toUpperCase())}</button>`).join('')}</div></div>
      </div>
      <div class="error" id="rm-err" role="alert" style="margin-top:8px"></div>
      <div class="stack"><button class="btn wide" id="rm-save">${L('Save reminder', 'Salvar lembrete')}</button>${existing ? `<button class="btn danger wide" id="rm-del">${L('Delete reminder', 'Apagar lembrete')}</button>` : ''}</div>`,
    onMount: (el, close) => {
      $('#rm-days', el).addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (b) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); });
      $('#rm-save', el).addEventListener('click', () => {
        const typed = $('#rm-title', el).value.trim(), time = $('#rm-time', el).value;
        const days = [...el.querySelectorAll('#rm-days [aria-pressed="true"]')].map((b) => Number(b.dataset.d));
        const err = !typed ? L('Give the reminder a short message.', 'Escreva uma mensagem curta para o lembrete.') : !validTime(time) ? L('Choose a time.', 'Escolha um horário.') : !days.length ? L('Choose at least one day.', 'Escolha pelo menos um dia.') : '';
        if (err) { $('#rm-err', el).textContent = err; return; }
        // An untouched built-in title keeps following the app language.
        const title = existing && typed === reminderTitle(existing) ? existing.title : typed;
        store.update((s) => {
          const next = { id: r.id, title, time, days, on: true };
          const i = s.settings.reminders.findIndex((x) => x.id === r.id);
          if (i >= 0) s.settings.reminders[i] = next; else s.settings.reminders.push(next);
          delete s.fired[r.id];
        });
        close(); toast(L('Reminder saved', 'Lembrete salvo'));
      });
      $('#rm-del', el)?.addEventListener('click', () => { store.update((s) => { s.settings.reminders = s.settings.reminders.filter((x) => x.id !== r.id); }); close(); toast(L('Reminder deleted', 'Lembrete apagado')); });
    },
  });
}

const fmtTime = (t) => { const [h, m] = t.split(':').map(Number); return fmtClock(new Date(2024, 0, 1, h, m).getTime()); };
const daysText = (d) => (d.length === 7 ? L('every day', 'todos os dias')
  : d.length === 5 && [1, 2, 3, 4, 5].every((n) => d.includes(n)) ? L('weekdays', 'dias úteis')
    : [...d].sort().map((n) => dayName(n, 'short')).join(', '));

function draw(el) {
  const s = store.get(), st = s.settings, perm = notificationState();
  const anyOn = st.reminders.some((r) => r.on);
  const head = el.closest('.sheet');
  if (head) { head.setAttribute('aria-label', L('Settings', 'Ajustes')); $('.sheet-head h2', head).textContent = L('Settings', 'Ajustes'); }
  const permText = perm === 'granted' ? L('Notifications allowed', 'Notificações permitidas')
    : perm === 'unsupported' ? L('Notifications not available here', 'Notificações indisponíveis aqui')
      : perm === 'denied' ? L('Notifications blocked in browser settings', 'Notificações bloqueadas nos ajustes do navegador')
        : L('Allow notifications', 'Permitir notificações');
  const counts = L(
    `${s.fasts.length} ${N(s.fasts.length, 'fast', 'fasts')}, ${s.sessions.length} breathing ${N(s.sessions.length, 'session', 'sessions')}, ${s.weights.length} weight ${N(s.weights.length, 'entry', 'entries')}.`,
    `${s.fasts.length} ${N(s.fasts.length, '', '', 'jejum', 'jejuns')}, ${s.sessions.length} ${N(s.sessions.length, '', '', 'sessão', 'sessões')} de respiração, ${s.weights.length} ${N(s.weights.length, '', '', 'registro', 'registros')} de peso.`);
  el.innerHTML = `
    <div class="group"><div class="h3">Language / Idioma</div>
      ${seg('lang', LANGS, getLang())}
    </div>

    <div class="group"><div class="h3">${L('Fasting', 'Jejum')}</div><div class="rows">
      <button class="row" data-s="plan"><span class="grow"><span class="t">${L('Fasting plan', 'Plano de jejum')}</span><div class="d">${esc(planLabel(st.plan))}, ${L(`${st.plan.fastH} hours of fasting`, `${st.plan.fastH} horas de jejum`)}</div></span>${icon('right', 16)}</button>
      <div class="setting col"><div class="t">${L('Weight unit', 'Unidade de peso')}</div>${seg('units', [['kg', L('Kilograms', 'Quilos')], ['lb', L('Pounds', 'Libras')]], st.units, 'small')}</div>
      <div class="setting col"><div class="t">${L('Week starts on', 'A semana começa na')}</div>${seg('weekstart', [['1', L('Monday', 'Segunda')], ['0', L('Sunday', 'Domingo')]], String(st.weekStart), 'small')}</div>
    </div></div>

    <div class="group"><div class="h3">${L('Reminders', 'Lembretes')}</div>
      <div class="rows">
        ${st.reminders.map((r) => `<div class="setting"><button data-s="rem-edit" data-id="${esc(r.id)}" style="text-align:left;flex:1"><div class="t">${esc(reminderTitle(r))}</div><div class="d">${esc(fmtTime(r.time))}, ${esc(daysText(r.days))}</div></button>${toggle(`rem:${r.id}`, r.on, reminderTitle(r))}</div>`).join('')}
        <button class="row" data-s="rem-add">${icon('plus', 18)}<span class="grow t">${L('Add a reminder', 'Adicionar lembrete')}</span></button>
      </div>
      <div class="notice" style="margin-top:12px">
        <b>${L('How reminders reach you.', 'Como os lembretes chegam até você.')}</b> ${L('A web app cannot wake itself up, so there are two ways:', 'Um app web não consegue se abrir sozinho, então há dois caminhos:')}
        <div class="stack" style="margin-top:12px">
          <button class="btn ghost wide small" data-s="ics" ${anyOn ? '' : 'disabled'}>${icon('calendar', 16)} ${L('Add reminders to Calendar', 'Adicionar lembretes ao Calendário')}</button>
          <p class="small">${L('Recommended. Creates repeating Calendar alerts that work even when Vital is closed. Remove them later from the Calendar app.', 'Recomendado. Cria alertas repetidos no Calendário, que funcionam mesmo com o Vital fechado. Para remover, use o app Calendário.')}</p>
          <button class="btn ghost wide small" data-s="notif" ${perm === 'granted' || perm === 'unsupported' ? 'disabled' : ''}>${icon('bell', 16)} ${permText}</button>
          <p class="small">${L('In-app banners and notifications appear while Vital is open or recently used', 'Avisos e notificações aparecem enquanto o Vital está aberto ou foi usado há pouco')}${perm === 'unsupported' ? L('. On iPhone, install Vital to the Home Screen first', '. No iPhone, primeiro adicione o Vital à Tela de Início') : ''}.</p>
        </div>
      </div>
    </div>

    <div class="group"><div class="h3">${L('Your data', 'Seus dados')}</div>
      <p class="small muted" style="margin-bottom:12px">${L('Everything is stored only on this device, in this browser. Nothing is sent anywhere. Export a backup now and then.', 'Tudo fica guardado só neste aparelho, neste navegador. Nada é enviado para lugar nenhum. Exporte um backup de vez em quando.')}</p>
      <div class="btn-row"><button class="btn ghost small" data-s="export">${icon('down', 16)} ${L('Export backup', 'Exportar backup')}</button><button class="btn ghost small" data-s="import">${icon('up', 16)} ${L('Import backup', 'Importar backup')}</button></div>
      <input type="file" id="import-file" accept="application/json,.json" hidden>
      <p class="small muted" style="margin-top:10px">${counts}</p>
      <button class="btn danger wide small" data-s="erase" style="margin-top:14px">${L('Erase everything', 'Apagar tudo')}</button>
    </div>

    <div class="group"><div class="h3">${L('About', 'Sobre')}</div><div class="rows">
      <button class="row" data-s="health">${icon('shield', 18)}<span class="grow t">${L('Health and safety', 'Saúde e segurança')}</span>${icon('right', 16)}</button>
      <button class="row" data-s="install">${icon('share', 18)}<span class="grow t">${L('Add Vital to your Home Screen', 'Adicionar o Vital à Tela de Início')}</span>${icon('right', 16)}</button>
    </div><p class="small faint center" style="margin-top:14px">Vital ${APP_VERSION}</p></div>`;
}

export function openSettings() {
  let host = null;
  const unsub = store.subscribe(() => { if (host?.isConnected) draw(host); });
  sheet({
    title: L('Settings', 'Ajustes'),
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
            if (!(await confirmSheet({ title: L('Replace your data?', 'Substituir seus dados?'), text: L(`Importing “${file.name}” replaces everything currently stored in Vital on this device.`, `Importar “${file.name}” substitui tudo o que está guardado no Vital neste aparelho.`), confirm: L('Import and replace', 'Importar e substituir'), danger: true }))) return;
            try { store.importText(text); toast(L('Backup imported', 'Backup importado')); } catch (err) { toast(err.message, 5000); }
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
        else if (k === 'ics') { const how = await saveFile('vital-reminders.ics', buildICS(store.get().settings.reminders, Date.now()), 'text/calendar'); if (how === 'downloaded') toast(L('Calendar file created. Open it to add the alerts.', 'Arquivo de calendário criado. Abra-o para adicionar os alertas.'), 5000); }
        else if (k === 'notif') { const res = await askNotifications(); draw(host); if (res === 'granted') notify(L('Notifications are on', 'Notificações ativadas'), L('Vital will alert you while it is open', 'O Vital avisa você enquanto estiver aberto')); }
        else if (k === 'export') { const how = await saveFile(`vital-backup-${dayKey(Date.now())}.json`, store.exportText(), 'application/json'); if (how !== 'cancelled') toast(L('Backup exported', 'Backup exportado')); }
        else if (k === 'import') $('#import-file', host).click();
        else if (k === 'erase') {
          if (await confirmSheet({ title: L('Erase everything?', 'Apagar tudo?'), text: L('All fasts, sessions, weight and water entries and settings on this device will be deleted. This cannot be undone.', 'Todos os jejuns, sessões, registros de peso e água e ajustes neste aparelho serão apagados. Não dá para desfazer.'), confirm: L('Erase everything', 'Apagar tudo'), danger: true })) { store.eraseAll(); location.hash = '#/today'; location.reload(); }
        }
      });
    },
  });
}

act('seg:lang', (t) => store.update((s) => { s.settings.lang = t.dataset.v; }));
act('lang-toggle', () => store.update((s) => { s.settings.lang = getLang() === 'pt' ? 'en' : 'pt'; }));
act('seg:units', (t) => store.update((s) => { s.settings.units = t.dataset.v; }));
act('seg:weekstart', (t) => store.update((s) => { s.settings.weekStart = Number(t.dataset.v); }));

export function openInstallHelp() {
  sheet({
    title: L('Add to Home Screen', 'Adicionar à Tela de Início'),
    body: `<p class="muted">${L('Installed, Vital opens full screen like any app, works offline, and its data is kept safely by iOS.', 'Instalado, o Vital abre em tela cheia como qualquer app, funciona offline e seus dados ficam guardados com segurança pelo iOS.')}</p>
      <ol class="checks" style="counter-reset:n">
        <li>${L('Open this page in <b>Safari</b> on your iPhone.', 'Abra esta página no <b>Safari</b> do seu iPhone.')}</li>
        <li>${L('Tap the <b>Share</b> button (the square with an arrow).', 'Toque no botão <b>Compartilhar</b> (o quadrado com uma seta).')}</li>
        <li>${L('Scroll down and tap <b>Add to Home Screen</b>.', 'Role para baixo e toque em <b>Adicionar à Tela de Início</b>.')}</li>
        <li>${L('Tap <b>Add</b>. Open Vital from its new icon.', 'Toque em <b>Adicionar</b>. Abra o Vital pelo novo ícone.')}</li>
      </ol>
      <p class="small muted" style="margin-top:14px">${L('Data saved in Safari and data saved in the installed app are kept separately. Use Export and Import in Settings to move it across.', 'Os dados salvos no Safari e os do app instalado ficam separados. Use Exportar e Importar nos Ajustes para levar de um para o outro.')}</p>`,
  });
}
