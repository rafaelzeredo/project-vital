// Educational fasting timeline. Hours are approximate teaching ranges, not
// thresholds: the app never measures insulin, ketones, autophagy or any other
// physiological value.

export const TIMELINE_HOURS = 28; // the ruler shows 0–28 h; plans stop at 24 h

export const EVIDENCE = {
  established: { label: 'Well established', note: 'The direction of this change is well described in human physiology. The timing still varies.' },
  variable: { label: 'Varies widely', note: 'This happens, but when and how strongly differs a lot between people and days.' },
  emerging: { label: 'Early research', note: 'Most evidence comes from animal and cell studies. Timing in people is not established.' },
};

export const STAGES = [
  {
    id: 'fed', from: 0, to: 4, color: '#F2C879', evidence: 'established',
    name: 'Digesting and absorbing',
    range: 'Roughly 0–4 hours',
    lead: 'Your last meal is still being digested. Glucose from food is the main fuel, and insulin is raised to help store what is not needed right away.',
    points: [
      'Blood glucose rises after eating and insulin rises with it.',
      'Some glucose is stored as glycogen in the liver and muscles.',
      'How long this lasts depends on the size and make-up of the meal.',
    ],
    varies: 'A large or high-fat meal can keep you in this phase well beyond four hours.',
  },
  {
    id: 'settling', from: 4, to: 8, color: '#F2A65A', evidence: 'established',
    name: 'Insulin settling',
    range: 'Roughly 4–8 hours',
    lead: 'Absorption winds down. Blood glucose and insulin drift back toward their baseline, and glucagon begins to rise.',
    points: [
      'Insulin typically declines toward fasting levels.',
      'The liver starts releasing stored glucose to keep blood sugar steady.',
      'Mild hunger is common here and often passes in waves.',
    ],
    varies: 'Insulin sensitivity, sleep, stress and the previous meal all shift this timing.',
  },
  {
    id: 'stored', from: 8, to: 12, color: '#EE7F6B', evidence: 'established',
    name: 'Drawing on stored energy',
    range: 'Roughly 8–12 hours',
    lead: 'With no incoming food, the body leans more on its reserves. Liver glycogen supplies much of the glucose the brain and blood cells use.',
    points: [
      'Liver glycogen is gradually used to maintain blood glucose.',
      'The liver also begins making new glucose (gluconeogenesis).',
      'Fat release from fat tissue starts to increase.',
    ],
    varies: 'Glycogen stores differ with body size, recent carbohydrate intake and activity.',
  },
  {
    id: 'fat', from: 12, to: 16, color: '#E0648F', evidence: 'variable',
    name: 'Fat use increasing',
    range: 'Roughly 12–16 hours',
    lead: 'As glycogen runs lower, a growing share of energy tends to come from fatty acids released from fat tissue.',
    points: [
      'Fatty acids in the blood generally rise as the fast continues.',
      'Muscles and other tissues burn more fat and spare glucose.',
      'This is a gradual shift in the fuel mix, not a switch being flipped.',
    ],
    varies: 'Exercise brings this forward; a carbohydrate-heavy meal before the fast can delay it.',
  },
  {
    id: 'ketones', from: 16, to: 24, color: '#A77BF3', evidence: 'variable',
    name: 'Ketone production rising',
    range: 'Roughly 16–24 hours',
    lead: 'The liver converts some fatty acids into ketones, which the brain and muscles can use as fuel. Blood ketones usually begin to climb.',
    points: [
      'Ketone levels tend to rise slowly from low overnight values.',
      'Sustained nutritional ketosis often takes longer than a day of fasting.',
      'Many people on daily fasting schedules never reach it, and that is fine.',
    ],
    varies: 'People on low-carbohydrate diets may produce ketones sooner; others much later.',
  },
  {
    id: 'cellular', from: 24, to: TIMELINE_HOURS, color: '#6FD3C7', evidence: 'emerging',
    name: 'Cellular housekeeping',
    range: 'Around 24 hours and beyond',
    lead: 'Autophagy is the process cells use to break down and recycle worn components. It runs all the time and is thought to increase during longer periods without food.',
    points: [
      'Most of what is known comes from animal and cell studies.',
      'There is no agreed hour at which autophagy “starts” in people, and no practical way to measure it at home.',
      'Vital’s schedules stop at 24 hours. Longer fasts call for medical supervision.',
    ],
    varies: 'Tissue type, age, exercise and nutrition all appear to matter. Treat any specific hour you see quoted as a guess.',
  },
];

export function stageAt(hours) {
  const h = Math.max(0, hours);
  return STAGES.find((s) => h >= s.from && h < s.to) || STAGES[STAGES.length - 1];
}

export function stageIndexAt(hours) {
  return STAGES.indexOf(stageAt(hours));
}

// Illustrative relative trends (0–1), used only to draw the teaching chart.
// They are smooth sketches of direction, not data and not predictions.
const smooth = (x, a, b) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const TRENDS = [
  { id: 'insulin', name: 'Insulin', color: '#F2C879', at: (h) => 0.16 + 0.78 * (smooth(h, 0, 1.2) * (1 - smooth(h, 1.5, 8))) + 0.04 * (1 - smooth(h, 8, 20)) },
  { id: 'glycogen', name: 'Liver glycogen', color: '#EE7F6B', at: (h) => 0.92 - 0.8 * smooth(h, 3, 24) },
  { id: 'fat', name: 'Fat use', color: '#E0648F', at: (h) => 0.14 + 0.72 * smooth(h, 5, 22) },
  { id: 'ketones', name: 'Ketones', color: '#A77BF3', at: (h) => 0.05 + 0.75 * smooth(h, 11, 28) },
];
