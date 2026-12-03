import * as store from '../store.js';
import { $, icon, esc, ring } from './kit.js';
import { PRESETS } from '../lib/fasting.js';
import { FASTING_CAUTIONS } from './settings.js';

export function showOnboarding() {
  const el = document.createElement('div');
  el.className = 'onboard';
  let step = 0, planId = '16:8', agreed = false;

  const mark = `<div class="mark" style="position:relative" aria-hidden="true">${ring({ progress: 0.78, colors: ['#F2C879', '#A77BF3'], width: 6 })}<div class="orb" style="position:absolute;inset:27%"></div></div>`;

  const screens = [
    () => `${mark}<h1>Fast with patience. Breathe with attention.</h1>
      <p class="lede">Vital is a quiet companion for intermittent fasting and guided breathwork. No account, no subscription, nothing to buy.</p>`,
    () => `<h1>Before you begin</h1>
      <p class="lede">Fasting does not suit everyone. Speak to a doctor first if any of these apply:</p>
      <ul class="checks">${FASTING_CAUTIONS.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
      <label class="agree"><input type="checkbox" id="ob-agree" ${agreed ? 'checked' : ''}><span>I have read this. I understand Vital is an educational tool, not medical advice, and I will stop if I feel unwell.</span></label>`,
    () => `<h1>Choose a rhythm</h1>
      <p class="lede">New to fasting? Begin with 12:12 and lengthen only if it feels easy. You can change this at any time.</p>
      <div style="margin-top:20px" role="radiogroup" aria-label="Fasting plan">${PRESETS.map((p) => `<button class="plan" role="radio" aria-checked="${p.id === planId}" data-plan="${p.id}"><span class="name">${p.name}</span><span class="note">${esc(p.note)}</span><span class="tick">${icon('check', 14)}</span></button>`).join('')}</div>`,
    () => `<h1>Yours alone</h1>
      <p class="lede">Everything you record stays on this device. Nothing is uploaded, and there is nothing to sign in to.</p>
      <ul class="checks"><li>Add Vital to your Home Screen from Safari’s Share menu to use it like an app, offline.</li><li>Export a backup from Settings whenever you like.</li><li>The body timeline is a teaching guide. Vital never measures what happens inside you.</li></ul>`,
  ];

  function draw() {
    const last = step === screens.length - 1;
    el.innerHTML = `<div class="steps" aria-hidden="true">${screens.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>
      <div class="body">${screens[step]()}</div>
      <div class="btn-row">${step > 0 ? '<button class="btn ghost" data-ob="back" style="flex:0 0 auto">Back</button>' : ''}
      <button class="btn" data-ob="next" ${step === 1 && !agreed ? 'disabled' : ''}>${last ? 'Open Vital' : step === 0 ? 'Get started' : 'Continue'}</button></div>`;
    el.scrollTop = 0;
  }

  el.addEventListener('change', (e) => { if (e.target.id === 'ob-agree') { agreed = e.target.checked; $('[data-ob="next"]', el).disabled = !agreed; } });
  el.addEventListener('click', (e) => {
    const plan = e.target.closest('[data-plan]');
    if (plan) { planId = plan.dataset.plan; draw(); return; }
    const b = e.target.closest('[data-ob]');
    if (!b || b.disabled) return;
    if (b.dataset.ob === 'back') { step--; draw(); return; }
    if (step < screens.length - 1) { step++; draw(); return; }
    const preset = PRESETS.find((p) => p.id === planId);
    store.update((s) => { s.onboarded = true; s.settings.plan = { id: preset.id, fastH: preset.fastH }; });
    el.remove();
  });

  draw();
  document.body.appendChild(el);
}
