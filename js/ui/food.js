import { $, act, icon, esc, sheet } from './kit.js';
import { plate, carbGroups, avoidGroups, NET_CARBS } from '../lib/food.js';
import { L } from '../lib/i18n.js';

// The Food part of Today: a plate, the carbohydrates that fit and what is
// left out. Everything about food lives in this file and in lib/food.js.

// Food symbols, drawn for this app on the same 24px grid as the other icons.
const FOOD_ICONS = {
  leaf: '<path d="M5 19C5 11 10 5.5 19 5c.5 9-5 14-13 14z"/><path d="M5 19l8.500-8.500"/>',
  broccoli: '<path d="M7.500 12.500a3.300 3.300 0 0 1 .8-6.500 4 4 0 0 1 7.400 0 3.300 3.300 0 0 1 .8 6.500z"/><path d="M10 12.500l.8 7.500h2.400l.8-7.500"/><path d="M9.800 9.300a2.300 2.300 0 0 1 4.400 0"/>',
  tomato: '<circle cx="12" cy="13.500" r="6.500"/><path d="M12 7.200c-1-1.700-2.500-2.200-4-1.700M12 7.200c1-1.700 2.500-2.200 4-1.700M12 7.200V4.500"/>',
  berry: '<path d="M12 20.500c-3.800-2.200-6-5.500-6-8.700 0-2.300 2.200-3.300 6-3.300s6 1 6 3.300c0 3.200-2.200 6.500-6 8.700z"/><path d="M9 8.500 12 5l3 3.500M12 5V3.500"/><path d="M10 12.500v.01M14 12.500v.01M12 15.500v.01"/>',
  nut: '<path d="M6 10.500a6 6 0 0 1 12 0z"/><path d="M7.500 10.500c0 4.500 2 8 4.500 9.500 2.500-1.500 4.500-5 4.500-9.500"/><path d="M12 4.500V3"/>',
  jar: '<path d="M8.500 4h7v3.500h-7z"/><rect x="6.500" y="7.500" width="11" height="13" rx="2.500"/><path d="M9.500 12.500h5"/>',
  fish: '<path d="M7 12c2-3 4.500-4.500 7-4.500 2.800 0 5 1.700 6.500 4.500-1.500 2.800-3.700 4.500-6.500 4.500-2.500 0-5-1.500-7-4.500z"/><path d="M7 12 3.500 8.500v7z"/><path d="M16.500 11v.01"/>',
  avocado: '<path d="M12 3.500c2.300 0 3.300 2.300 4 4.800.8 2.800 2 4.200 2 6.700a6 6 0 0 1-12 0c0-2.500 1.200-3.900 2-6.700.7-2.500 1.700-4.800 4-4.800z"/><circle cx="12" cy="14.500" r="2.400"/>',
  sugar: '<path d="M12 4l7 3.500v9L12 20l-7-3.500v-9z"/><path d="M5 7.500l7 3.500 7-3.500M12 11v9"/>',
  wheat: '<path d="M12 21V8"/><path d="M12 8c-1.500-1.500-1.500-3.500 0-5 1.500 1.500 1.500 3.500 0 5z"/><path d="M12 12.500c-2.200.2-3.800-1-4.200-3.200 2.200-.2 3.800 1 4.200 3.200zM12 12.500c2.200.2 3.800-1 4.200-3.200-2.200-.2-3.800 1-4.200 3.200z"/><path d="M12 17c-2.200.2-3.800-1-4.200-3.200 2.200-.2 3.800 1 4.200 3.200zM12 17c2.200.2 3.800-1 4.200-3.200-2.200-.2-3.800 1-4.200 3.200z"/>',
  potato: '<path d="M5 13.500c0-4 3.500-7.500 8-7.500 3.500 0 6 2 6 5 0 4-3.500 7-8 7-3.500 0-6-1.800-6-4.500z"/><path d="M10 11v.01M14.500 10v.01M12.500 14.500v.01"/>',
  apple: '<path d="M12 8.500c-1.500-1.200-3.200-1.500-4.500-.7C6 8.700 5.500 10.500 5.500 12.500c0 3.800 2.300 7.500 4.300 7.500.9 0 1.300-.5 2.200-.5s1.300.5 2.200.5c2 0 4.300-3.700 4.300-7.500 0-2-.5-3.800-2-4.700-1.300-.8-3-.5-4.500.7z"/><path d="M12 8.500c0-2 1-3.500 2.700-4.300"/>',
  glass: '<path d="M7 8.500h10l-1.200 12H8.200z"/><path d="M12.500 8.500 14 3.500h3"/>',
  bottle: '<path d="M10 3.500h4V7l2 3v10.500H8V10l2-3z"/><path d="M8 14h8"/>',
};
const ficon = (name, size = 18) =>
  `<svg class="i" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${FOOD_ICONS[name] || ''}</svg>`;

// The plate seen from above: vegetables on the left half, protein and fat as
// the two quarters on the right.
function plateSvg() {
  const [veg, protein, fat] = plate();
  const label = `${veg.fraction} ${veg.name}, ${protein.fraction} ${protein.name}, ${fat.fraction} ${fat.name}`;
  return `<svg class="plate" viewBox="0 0 120 120" role="img" aria-label="${esc(label)}">
    <circle class="p-rim" cx="60" cy="60" r="58.500"/>
    <path class="w p-veg" d="M60 13A47 47 0 0 0 60 107z"/>
    <path class="w p-protein" d="M60 60V13a47 47 0 0 1 47 47z"/>
    <path class="w p-fat" d="M60 60h47a47 47 0 0 1-47 47z"/>
    <g class="p-ico" transform="translate(21 46) scale(1.170)">${FOOD_ICONS.leaf}</g>
    <g class="p-ico" transform="translate(66.300 27.300) scale(1.100)">${FOOD_ICONS.fish}</g>
    <g class="p-ico" transform="translate(66.300 66.300) scale(1.100)">${FOOD_ICONS.avocado}</g>
  </svg>`;
}

// ---------------------------------------------------------------- Today

export function foodSection() {
  return `<section class="section" id="food">
    <h2 class="h2">${L('Food', 'Alimentação')}</h2>
    <div class="rows">
      <button class="food-top" data-act="food-open" data-tab="plate">
        ${plateSvg()}
        <span class="parts">${plate().map((p) => `<span><b>${p.fraction}</b>${esc(p.name)}</span>`).join('')}</span>
      </button>
      <button class="row" data-act="food-open" data-tab="carbs"><span class="badge">${ficon('leaf')}</span>
        <span class="grow"><span class="t">${L('Allowed carbohydrates', 'Carboidratos permitidos')}</span><div class="d">${L('Vegetables, berries, nuts', 'Vegetais, frutas vermelhas, castanhas')}</div></span>${icon('right', 16)}</button>
      <button class="row" data-act="food-open" data-tab="avoid"><span class="badge off">${ficon('sugar')}</span>
        <span class="grow"><span class="t">${L('What to avoid', 'O que evitar')}</span><div class="d">${L('Sugar, grains, starch', 'Açúcar, grãos, amido')}</div></span>${icon('right', 16)}</button>
    </div>
  </section>`;
}

// ---------------------------------------------------------------- the food sheet

const TABS = () => [['plate', L('Plate', 'Prato')], ['carbs', L('Carbohydrates', 'Carboidratos')], ['avoid', L('Avoid', 'Evitar')]];

const groupHtml = (g, off = false) => `<div class="fgroup" data-group="${g.id}">
    <div class="fg-head"><span class="badge big ${off ? 'off' : ''}">${ficon(g.icon, 23)}</span><span class="t">${esc(g.name)}</span>${g.amount ? `<span class="fg-amt">${esc(g.amount)}</span>` : ''}</div>
    <p class="fg-items">${g.items.map(esc).join(', ')}</p>
  </div>`;

function tabHtml(tab) {
  if (tab === 'carbs') {
    return `<p class="food-intro">${L(`Carbohydrate comes mostly from vegetables. A usual range is ${NET_CARBS.min} to ${NET_CARBS.max} g of net carbohydrate a day, which is total carbohydrate minus fibre.`, `O carboidrato vem principalmente dos vegetais. Uma faixa usual é de ${NET_CARBS.min} a ${NET_CARBS.max} g de carboidrato líquido por dia, ou seja, o carboidrato total menos a fibra.`)}</p>
      ${carbGroups().map((g) => groupHtml(g)).join('')}`;
  }
  if (tab === 'avoid') {
    return `<p class="food-intro">${L('These are left out because they are high in sugar or starch, or heavily processed.', 'Ficam de fora por terem muito açúcar ou amido, ou por serem muito processados.')}</p>
      ${avoidGroups().map((g) => groupHtml(g, true)).join('')}`;
  }
  return `<div class="food-big">${plateSvg()}</div>
    ${plate().map((p) => `<div class="fgroup" data-group="${p.id}">
      <div class="fg-head"><span class="badge big">${ficon(p.icon, 23)}</span><span class="t">${esc(p.name)}</span><span class="fg-amt frac">${p.fraction}</span></div>
      <p class="fg-items">${esc(p.text)}</p>
    </div>`).join('')}`;
}

function content(tab) {
  return `<div class="seg" role="tablist">${TABS().map(([v, l]) => `<button role="tab" aria-selected="${v === tab}" data-food-tab="${v}">${esc(l)}</button>`).join('')}</div>
    <div class="food-tab" data-tab="${tab}">${tabHtml(tab)}</div>
    <p class="sp-note">${L('This is education, not medical advice. Eating very little carbohydrate is not suitable for everyone.', 'Isto é educação, não orientação médica. Comer muito pouco carboidrato não é indicado para todo mundo.')} <button class="link" data-act="health-info">${L('Read who should speak to a doctor first.', 'Veja quem deve falar antes com um médico.')}</button></p>`;
}

export function openFood(start = 'plate') {
  const first = TABS().some(([v]) => v === start) ? start : 'plate';
  sheet({
    title: L('Food', 'Alimentação'),
    body: `<div id="food-body">${content(first)}</div>`,
    onMount: (el) => {
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-food-tab]');
        if (!b) return;
        $('#food-body', el).innerHTML = content(b.dataset.foodTab);
        el.closest('.sheet').scrollTop = 0;
      });
    },
  });
}

act('food-open', (t) => openFood(t.dataset.tab));
