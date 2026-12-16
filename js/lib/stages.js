// The stages of a fast, shown on the fasting ring. Hours are approximate
// ranges for teaching; the stage follows the clock, nothing is measured.
import { L } from './i18n.js';

export const TIMELINE_HOURS = 168; // seven days: the longest fast the app will time

// Text is [English, Portuguese].
const DEFS = [
  {
    id: 'fed', from: 0, to: 4, 
    more: ['Insulin, made by the beta cells of the pancreas, is the hormone in charge here. It moves glucose into muscle and liver cells, tops up glycogen and tells fat tissue to store rather than release. Gut hormones such as GLP-1 help it along, and ghrelin, the hunger hormone, drops after the meal.',
      'A insulina, produzida pelas células beta do pâncreas, é o hormônio que comanda esta fase. Ela leva a glicose para as células dos músculos e do fígado, repõe o glicogênio e manda o tecido adiposo guardar em vez de liberar. Hormônios do intestino, como o GLP-1, ajudam nesse trabalho, e a grelina, o hormônio da fome, cai depois da refeição.'],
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
    id: 'settling', from: 4, to: 8, 
    more: ['As insulin falls, glucagon takes over. Glucagon is made by the alpha cells of the pancreas and does the opposite job: it tells the liver to release glucose so blood sugar stays level. The balance between the two hormones, more than either one alone, decides whether the body stores or spends.',
      'Com a insulina caindo, o glucagon assume. Ele é produzido pelas células alfa do pâncreas e faz o trabalho oposto: manda o fígado liberar glicose para o açúcar no sangue ficar estável. É o equilíbrio entre os dois hormônios, mais do que cada um sozinho, que decide se o corpo guarda ou gasta.'],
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
    id: 'stored', from: 8, to: 12, 
    more: ['Glucagon is now the dominant signal and the liver breaks glycogen down into glucose. Ghrelin tends to rise around the times you usually eat and then fall again, which is why hunger passes even without food. If this stretch runs into the morning, the natural rise in cortisol also helps keep blood sugar up.',
      'O glucagon passa a ser o sinal dominante, e o fígado quebra o glicogênio em glicose. A grelina costuma subir nos horários em que você normalmente come e depois cair de novo; por isso a fome passa mesmo sem comida. Se este trecho cai de manhã, a subida natural do cortisol também ajuda a manter o açúcar no sangue.'],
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
    id: 'fat', from: 12, to: 16, 
    more: ['Low insulin takes the brake off fat tissue: an enzyme called hormone-sensitive lipase starts splitting stored fat into fatty acids and glycerol. Noradrenaline, released by the nervous system, pushes the same way. The fatty acids fuel muscles and the heart, and the glycerol goes to the liver to be turned into glucose.',
      'A insulina baixa solta o freio do tecido adiposo: uma enzima chamada lipase hormônio-sensível começa a quebrar a gordura guardada em ácidos graxos e glicerol. A noradrenalina, liberada pelo sistema nervoso, empurra na mesma direção. Os ácidos graxos alimentam os músculos e o coração, e o glicerol vai para o fígado virar glicose.'],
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
    id: 'ketones', from: 16, to: 24, 
    more: ['With insulin low and glucagon high, the liver turns part of the incoming fatty acids into ketones, mainly beta-hydroxybutyrate. Growth hormone starts to rise, which helps protect muscle while fat is used. Noradrenaline stays slightly raised, one reason many people feel alert rather than tired at this point.',
      'Com a insulina baixa e o glucagon alto, o fígado transforma parte dos ácidos graxos que chegam em cetonas, principalmente o beta-hidroxibutirato. O hormônio do crescimento começa a subir, o que ajuda a proteger o músculo enquanto a gordura é usada. A noradrenalina segue um pouco elevada, um dos motivos de muita gente se sentir alerta, e não cansada, nesta altura.'],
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
    id: 'glucose', from: 24, to: 36, 
    more: ['Glucagon and cortisol drive the liver, and to a smaller degree the kidneys, to build glucose from scratch, a process called gluconeogenesis. The raw materials are glycerol from fat, lactate from muscle and some amino acids. Insulin is low but not zero: a small amount is still needed to keep fat release and ketone production in check.',
      'O glucagon e o cortisol fazem o fígado, e em menor grau os rins, fabricar glicose do zero, um processo chamado gliconeogênese. A matéria-prima é o glicerol da gordura, o lactato dos músculos e alguns aminoácidos. A insulina está baixa, mas não zerada: uma pequena quantidade ainda é necessária para manter sob controle a liberação de gordura e a produção de cetonas.'],
    name: ['Making new glucose', 'Fabricando glicose nova'],
    range: ['Roughly 24–36 hours', 'Cerca de 24–36 horas'],
    lead: ['The liver\'s glycogen is largely used up. It keeps blood sugar steady by building new glucose from glycerol, lactate and amino acids.',
      'O glicogênio do fígado está quase no fim. Ele mantém o açúcar no sangue estável fabricando glicose nova a partir de glicerol, lactato e aminoácidos.'],
    points: [
      ['Blood glucose settles at a lower, steady level in healthy people.', 'Em pessoas saudáveis, a glicose no sangue se estabiliza em um nível mais baixo.'],
      ['Fat is now the main fuel for most of the body.', 'A gordura passa a ser o principal combustível da maior parte do corpo.'],
      ['Hunger tends to come and go in waves rather than build steadily.', 'A fome costuma ir e vir em ondas, em vez de só aumentar.'],
    ],
  },
  {
    id: 'cellular', from: 36, to: 48, 
    more: ['Inside cells, two sensors respond to the lack of food: mTOR, which promotes growth when nutrients and insulin are plentiful, quietens down, and AMPK, which detects low energy, becomes more active. In animal and cell studies this combination switches on autophagy. How strongly and how soon it happens in people is not yet known.',
      'Dentro das células, dois sensores reagem à falta de comida: o mTOR, que estimula o crescimento quando há nutrientes e insulina de sobra, se aquieta, e a AMPK, que detecta pouca energia, fica mais ativa. Em estudos com animais e células, essa combinação liga a autofagia. Com que força e em quanto tempo isso acontece em pessoas ainda não se sabe.'],
    name: ['Cellular housekeeping', 'Faxina celular'],
    range: ['Around 36–48 hours, timing uncertain', 'Por volta de 36–48 horas, tempo incerto'],
    lead: ['Autophagy is how cells break down and recycle worn-out parts. It runs all the time and is thought to step up during longer periods without food.',
      'A autofagia é o processo em que as células desmontam e reciclam partes desgastadas. Ela acontece o tempo todo e parece aumentar em períodos mais longos sem comida.'],
    points: [
      ['Old or damaged cell components are broken down and reused.', 'Componentes velhos ou danificados das células são desmontados e reaproveitados.'],
      ['Most research so far is in animals and cells; the timing in people is still being studied.', 'A maior parte das pesquisas é em animais e células; o tempo exato em pessoas ainda está sendo estudado.'],
      ['Ketones keep supplying a growing share of energy.', 'As cetonas continuam fornecendo uma parte crescente da energia.'],
    ],
  },
  {
    id: 'ketosis', from: 48, to: 72, 
    more: ['Insulin is at its lowest and growth hormone is released in larger pulses, several times the usual amount in studies of two- to three-day fasts. Noradrenaline is raised and resting energy use holds steady or rises slightly in these first days. Low insulin also makes the kidneys let go of sodium and water, which explains the quick early drop on the scale.',
      'A insulina está no ponto mais baixo, e o hormônio do crescimento é liberado em pulsos maiores, várias vezes o normal em estudos com jejuns de dois a três dias. A noradrenalina está elevada, e o gasto de energia em repouso se mantém ou sobe um pouco nesses primeiros dias. A insulina baixa também faz os rins soltarem sódio e água, o que explica a queda rápida no peso no começo.'],
    name: ['Ketosis established', 'Cetose estabelecida'],
    range: ['Roughly day 2 to day 3', 'Cerca do 2º ao 3º dia'],
    lead: ['Blood ketones are now many times higher than after an overnight fast, and the brain draws a large share of its energy from them.',
      'As cetonas no sangue estão muitas vezes acima do nível de uma noite de jejum, e o cérebro tira delas uma boa parte da sua energia.'],
    points: [
      ['The brain needs less glucose as it uses more ketones.', 'O cérebro precisa de menos glicose conforme usa mais cetonas.'],
      ['Growth hormone release is higher during multi-day fasts in studies of healthy adults.', 'A liberação de hormônio do crescimento aumenta em jejuns de vários dias, em estudos com adultos saudáveis.'],
      ['With insulin low, the body sheds salt and water; feeling light-headed on standing is common.', 'Com a insulina baixa, o corpo perde sal e água; é comum sentir tontura ao se levantar.'],
    ],
  },
  {
    id: 'sparing', from: 72, to: 120, 
    more: ['The thyroid hormone T3, which sets the pace of metabolism, falls, and leptin, the hormone that reports on fat stores, is low. Growth hormone stays high, but IGF-1, which normally carries out its growth signals, drops. The overall message is to conserve: use fat, protect protein, spend less.',
      'O hormônio tireoidiano T3, que dita o ritmo do metabolismo, cai, e a leptina, o hormônio que informa sobre as reservas de gordura, fica baixa. O hormônio do crescimento continua alto, mas o IGF-1, que normalmente executa os sinais de crescimento dele, diminui. A mensagem geral é poupar: usar gordura, proteger proteína, gastar menos.'],
    name: ['Protein sparing', 'Poupando proteína'],
    range: ['Roughly day 3 to day 5', 'Cerca do 3º ao 5º dia'],
    lead: ['Because ketones cover much of the brain\'s needs, the body has to make less glucose from amino acids, and muscle protein breakdown slows compared with the first days.',
      'Como as cetonas cobrem boa parte da necessidade do cérebro, o corpo precisa fabricar menos glicose a partir de aminoácidos, e a quebra de proteína muscular diminui em relação aos primeiros dias.'],
    points: [
      ['Ketones keep rising, more slowly than before.', 'As cetonas continuam subindo, mais devagar que antes.'],
      ['The thyroid hormone T3 falls and resting energy use starts to drift down.', 'O hormônio tireoidiano T3 cai, e o gasto de energia em repouso começa a diminuir.'],
      ['Sodium, potassium and magnesium losses add up. This is where medical supervision matters most.', 'As perdas de sódio, potássio e magnésio se acumulam. É aqui que o acompanhamento médico mais importa.'],
    ],
  },
  {
    id: 'extended', from: 120, to: TIMELINE_HOURS, 
    more: ['Cortisol tends to run higher, while leptin, T3 and the reproductive hormones stay low. When eating starts again, insulin surges and pulls phosphate, potassium and magnesium into the cells. After a long fast that shift can be large enough to be dangerous, which is why food is brought back slowly and with supervision.',
      'O cortisol tende a ficar mais alto, enquanto a leptina, o T3 e os hormônios reprodutivos seguem baixos. Quando a alimentação recomeça, a insulina dispara e puxa fosfato, potássio e magnésio para dentro das células. Depois de um jejum longo, essa mudança pode ser grande o bastante para ser perigosa; por isso a comida volta devagar e com acompanhamento.'],
    name: ['Prolonged fast', 'Jejum prolongado'],
    range: ['Roughly day 5 to day 7', 'Cerca do 5º ao 7º dia'],
    lead: ['The body now runs mainly on fat and ketones in a fairly steady state. What changes from here is the risk: minerals keep being lost, and eating again needs care.',
      'O corpo agora funciona principalmente com gordura e cetonas, em um estado bastante estável. O que muda daqui em diante é o risco: os minerais continuam se perdendo, e voltar a comer exige cuidado.'],
    points: [
      ['In long fasts, ketones come to supply most of the brain\'s energy.', 'Em jejuns longos, as cetonas passam a fornecer a maior parte da energia do cérebro.'],
      ['Eating too much too fast after several days can cause dangerous shifts in phosphate, potassium and magnesium.', 'Comer muito e rápido depois de vários dias pode causar alterações perigosas de fosfato, potássio e magnésio.'],
      ['Fasts of this length are normally done under medical supervision.', 'Jejuns deste tamanho normalmente são feitos com acompanhamento médico.'],
    ],
  },
];

export const STAGES = DEFS.map((d) => ({
  id: d.id, from: d.from, to: d.to, color: 'var(--accent)',
  get more() { return L(...d.more); },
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

// How the fasting ring is divided for a goal of `targetH` hours.
// Up to 24 hours the ring is a plain clock: an hour is the same arc everywhere.
// Beyond that the early stages (four hours each) would be squeezed into a
// sliver beside stages that last days, so every stage gets an equal arc and
// time moves along the ring stage by stage. The stage the goal cuts short gets
// a proportionally shorter arc, never less than six tenths.
export function ringSegments(targetH) {
  if (!(targetH > 0)) return [];
  const list = STAGES.map((stage, index) => ({ stage, index })).filter((x) => x.stage.from < targetH);
  const weights = list.map(({ stage }) => {
    const span = Math.min(stage.to, targetH) - stage.from;
    if (targetH <= 24) return span;
    return stage.to <= targetH ? 1 : Math.max(0.6, span / (stage.to - stage.from));
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let start = 0;
  return list.map((x, i) => {
    const share = weights[i] / total;
    const seg = { ...x, share, start, color: x.stage.color, until: Math.min(x.stage.to, targetH) };
    start += share;
    return seg;
  });
}

// Position on that ring, 0 to 1, after `hours` of fasting (above 1 past the goal).
export function ringFraction(hours, targetH) {
  if (!(targetH > 0)) return 0;
  if (hours >= targetH) return hours / targetH;
  const h = Math.max(0, hours);
  const seg = ringSegments(targetH).find((x) => h < x.until);
  return seg.start + seg.share * ((h - seg.stage.from) / (seg.until - seg.stage.from));
}

// Where each stage's icon sits: at the point on the ring where the stage
// begins (0° is the top, clockwise). An icon that would collide with the
// first one at the top is left off.
const MIN_GAP_DEG = 20;
export function ringMarkers(targetH) {
  return ringSegments(targetH)
    .map((x) => ({ index: x.index, stage: x.stage, angle: x.start * 360 }))
    .filter((m) => m.angle <= 360 - MIN_GAP_DEG);
}

// The fasting ring always shows the whole journey: every stage, equally spaced.
export const journeyFraction = (hours) => Math.min(1, ringFraction(hours, TIMELINE_HOURS));

