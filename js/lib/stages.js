// The stages of a fast, shown on the fasting ring. Hours are approximate
// ranges for teaching; the app does not measure anything in the body.
import { L } from './i18n.js';

export const TIMELINE_HOURS = 28; // the last stage is drawn as 24–28 h; plans stop at 24 h

// Text is [English, Portuguese].
const DEFS = [
  {
    id: 'fed', from: 0, to: 4, color: '#F2C879',
    name: ['Digesting and absorbing', 'Digestão e absorção'],
    range: ['Roughly 0–4 hours', 'Cerca de 0–4 horas'],
    lead: ['Your last meal is still being digested. Glucose from food is the main fuel, and insulin is raised to help store what is not needed right away.',
      'Sua última refeição ainda está sendo digerida. A glicose dos alimentos é o principal combustível, e a insulina sobe para ajudar a guardar o que não é necessário agora.'],
    points: [
      ['Blood glucose rises after eating and insulin rises with it.', 'A glicose no sangue sobe depois de comer, e a insulina sobe junto.'],
      ['Some glucose is stored as glycogen in the liver and muscles.', 'Parte da glicose é guardada como glicogênio no fígado e nos músculos.'],
      ['A larger or fattier meal keeps this stage going for longer.', 'Uma refeição maior ou mais gordurosa prolonga esta fase.'],
    ],
  },
  {
    id: 'settling', from: 4, to: 8, color: '#F2A65A',
    name: ['Insulin settling', 'Insulina baixando'],
    range: ['Roughly 4–8 hours', 'Cerca de 4–8 horas'],
    lead: ['Absorption winds down. Blood glucose and insulin drift back toward their baseline, and glucagon begins to rise.',
      'A absorção vai terminando. A glicose e a insulina voltam aos níveis de base, e o glucagon começa a subir.'],
    points: [
      ['Insulin declines toward fasting levels.', 'A insulina cai para níveis de jejum.'],
      ['The liver starts releasing stored glucose to keep blood sugar steady.', 'O fígado começa a liberar glicose armazenada para manter o açúcar no sangue estável.'],
      ['Mild hunger is common here and often passes in waves.', 'Uma fome leve é comum aqui e costuma vir em ondas.'],
    ],
  },
  {
    id: 'stored', from: 8, to: 12, color: '#EE7F6B',
    name: ['Drawing on stored energy', 'Usando a energia armazenada'],
    range: ['Roughly 8–12 hours', 'Cerca de 8–12 horas'],
    lead: ['With no incoming food, the body leans more on its reserves. Liver glycogen supplies much of the glucose the brain and blood cells use.',
      'Sem comida chegando, o corpo recorre mais às reservas. O glicogênio do fígado fornece boa parte da glicose usada pelo cérebro e pelas células do sangue.'],
    points: [
      ['Liver glycogen is gradually used to maintain blood glucose.', 'O glicogênio do fígado é usado aos poucos para manter a glicose no sangue.'],
      ['The liver also begins making new glucose (gluconeogenesis).', 'O fígado também começa a produzir glicose nova (gliconeogênese).'],
      ['Fat release from fat tissue starts to increase.', 'A liberação de gordura do tecido adiposo começa a aumentar.'],
    ],
  },
  {
    id: 'fat', from: 12, to: 16, color: '#E0648F',
    name: ['Fat use increasing', 'Queima de gordura aumentando'],
    range: ['Roughly 12–16 hours', 'Cerca de 12–16 horas'],
    lead: ['As glycogen runs lower, a growing share of energy comes from fatty acids released from fat tissue.',
      'Com o glicogênio mais baixo, uma parte cada vez maior da energia vem dos ácidos graxos liberados pelo tecido adiposo.'],
    points: [
      ['Fatty acids in the blood rise as the fast continues.', 'Os ácidos graxos no sangue aumentam conforme o jejum continua.'],
      ['Muscles and other tissues burn more fat and spare glucose.', 'Os músculos e outros tecidos queimam mais gordura e poupam glicose.'],
      ['Exercise brings this stage forward.', 'O exercício antecipa esta fase.'],
    ],
  },
  {
    id: 'ketones', from: 16, to: 24, color: '#A77BF3',
    name: ['Ketone production rising', 'Produção de cetonas subindo'],
    range: ['Roughly 16–24 hours', 'Cerca de 16–24 horas'],
    lead: ['The liver converts some fatty acids into ketones, which the brain and muscles can use as fuel. Blood ketones begin to climb.',
      'O fígado transforma parte dos ácidos graxos em cetonas, que o cérebro e os músculos usam como combustível. As cetonas no sangue começam a subir.'],
    points: [
      ['Ketone levels rise slowly from low overnight values.', 'O nível de cetonas sobe devagar a partir dos valores baixos da noite.'],
      ['The brain starts using ketones alongside glucose.', 'O cérebro passa a usar cetonas junto com a glicose.'],
      ['Deeper ketosis usually takes longer than one day.', 'Uma cetose mais profunda costuma levar mais de um dia.'],
    ],
  },
  {
    id: 'cellular', from: 24, to: TIMELINE_HOURS, color: '#6FD3C7',
    name: ['Cellular housekeeping', 'Faxina celular'],
    range: ['Around 24 hours and beyond', 'Por volta de 24 horas em diante'],
    lead: ['Autophagy is how cells break down and recycle worn-out parts. It runs all the time and is thought to step up during longer periods without food.',
      'A autofagia é o processo em que as células desmontam e reciclam partes desgastadas. Ela acontece o tempo todo e parece aumentar em períodos mais longos sem comida.'],
    points: [
      ['Old or damaged cell components are broken down and reused.', 'Componentes velhos ou danificados das células são desmontados e reaproveitados.'],
      ['Most research so far is in animals and cells; the timing in people is still being studied.', 'A maior parte das pesquisas é em animais e células; o tempo exato em pessoas ainda está sendo estudado.'],
      ['Ketones keep supplying a growing share of energy.', 'As cetonas continuam fornecendo uma parte crescente da energia.'],
    ],
  },
];

export const STAGES = DEFS.map((d) => ({
  id: d.id, from: d.from, to: d.to, color: d.color,
  get name() { return L(...d.name); },
  get range() { return L(...d.range); },
  get lead() { return L(...d.lead); },
  get points() { return d.points.map((p) => L(...p)); },
}));

export function stageAt(hours) {
  const h = Math.max(0, hours);
  return STAGES.find((s) => h >= s.from && h < s.to) || STAGES[STAGES.length - 1];
}

export function stageIndexAt(hours) {
  return STAGES.indexOf(stageAt(hours));
}

// Where each stage's icon sits on a ring that represents `targetH` hours:
// at the angle of the hour the stage begins (0° is the top, clockwise).
// Stages that begin at or after the goal, or so close to it that the icon
// would collide with the first one at the top, are left off the ring.
const MIN_GAP_DEG = 26;
export function ringMarkers(targetH) {
  if (!(targetH > 0)) return [];
  return STAGES
    .map((stage, index) => ({ index, stage, angle: (stage.from / targetH) * 360 }))
    .filter((m) => m.angle <= 360 - MIN_GAP_DEG);
}
