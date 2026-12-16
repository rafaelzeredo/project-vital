import * as store from '../store.js';
import { $, esc, ring, langButton } from './kit.js';
import { lotus } from './stageview.js';
import { L } from '../lib/i18n.js';
import { fastingCautions } from './settings.js';

export function showOnboarding() {
  const el = document.createElement('div');
  el.className = 'onboard';
  let step = 0, agreed = false;

  const brand = `<div class="brand" aria-hidden="true">${ring({ progress: 0.78, width: 5 })}<div class="core">${lotus()}</div></div>`;

  const screens = [
    () => `${brand}<h1>${L('Fast with patience. Breathe with attention.', 'Jejue com paciência. Respire com atenção.')}</h1>
      <p class="lede">${L('Vital is a quiet companion for intermittent fasting and guided breathwork. No account, no subscription, nothing to buy.', 'O Vital é um companheiro tranquilo para jejum intermitente e respiração guiada. Sem conta, sem assinatura, nada para comprar.')}</p>`,
    () => `<h1>${L('Before you begin', 'Antes de começar')}</h1>
      <p class="lede">${L('Fasting does not suit everyone. Speak to a doctor first if any of these apply:', 'O jejum não serve para todo mundo. Fale antes com um médico se algum destes for o seu caso:')}</p>
      <ul class="checks">${fastingCautions().map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
      <label class="agree"><input type="checkbox" id="ob-agree" ${agreed ? 'checked' : ''}><span>${L('I have read this, and I will stop if I feel unwell.', 'Li isto e vou parar se me sentir mal.')}</span></label>`,
    () => `<h1>${L('Yours alone', 'Só seu')}</h1>
      <p class="lede">${L('Everything you record stays on this device. Nothing is uploaded, and there is nothing to sign in to.', 'Tudo o que você registra fica neste aparelho. Nada é enviado, e não há login.')}</p>
      <ul class="checks"><li>${L('Add Vital to your Home Screen from Safari’s Share menu to use it like an app, offline.', 'Adicione o Vital à Tela de Início pelo menu Compartilhar do Safari para usar como um app, offline.')}</li><li>${L('Export a backup from Settings whenever you like.', 'Exporte um backup nos Ajustes quando quiser.')}</li><li>${L('Switch between English and Portuguese at any time with the EN | PT button.', 'Troque entre português e inglês quando quiser, no botão EN | PT.')}</li></ul>`,
  ];

  function draw() {
    const last = step === screens.length - 1;
    el.innerHTML = `<div class="ob-top"><div class="steps" aria-hidden="true">${screens.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>${langButton()}</div>
      <div class="body">${screens[step]()}</div>
      <div class="btn-row">${step > 0 ? `<button class="btn ghost" data-ob="back" style="flex:0 0 auto">${L('Back', 'Voltar')}</button>` : ''}
      <button class="btn" data-ob="next" ${step === 1 && !agreed ? 'disabled' : ''}>${last ? L('Open Vital', 'Abrir o Vital') : step === 0 ? L('Get started', 'Começar') : L('Continue', 'Continuar')}</button></div>`;
  }

  // Redraws in the new language when the EN | PT button is used.
  const unsub = store.subscribe(draw);

  el.addEventListener('change', (e) => { if (e.target.id === 'ob-agree') { agreed = e.target.checked; $('[data-ob="next"]', el).disabled = !agreed; } });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ob]');
    if (!b || b.disabled) return;
    if (b.dataset.ob === 'back') { step--; draw(); el.scrollTop = 0; return; }
    if (step < screens.length - 1) { step++; draw(); el.scrollTop = 0; return; }
    unsub();
    store.update((s) => { s.onboarded = true; });
    el.remove();
  });

  draw();
  document.body.appendChild(el);
}
