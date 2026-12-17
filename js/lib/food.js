// Food: a low-carbohydrate way of eating built on vegetables. The plate, the
// carbohydrates that fit and what is left out. This is teaching text only:
// nothing is tracked, counted or measured.
import { L } from './i18n.js';

// Text is [English, Portuguese].
const pick = (pair) => L(pair[0], pair[1]);

// The plate, clockwise from the top: protein, fat, then vegetables on the left half.
const PLATE = [
  {
    id: 'veg', share: 0.5, icon: 'leaf',
    fraction: ['½', '½'],
    name: ['Salad and vegetables', 'Salada e vegetais'],
    text: ['Salad leaves and vegetables that are low in starch, raw or cooked. Over a whole day this comes to about 7 to 10 cups.',
      'Folhas e vegetais com pouco amido, crus ou cozidos. Ao longo do dia, isso dá cerca de 7 a 10 xícaras.'],
  },
  {
    id: 'protein', share: 0.25, icon: 'fish',
    fraction: ['¼', '¼'],
    name: ['Protein', 'Proteína'],
    text: ['Eggs, fish, meat, poultry or cheese. About the size of your palm at each meal, roughly 85 to 170 g.',
      'Ovos, peixe, carne, frango ou queijo. Mais ou menos o tamanho da palma da mão em cada refeição, cerca de 85 a 170 g.'],
  },
  {
    id: 'fat', share: 0.25, icon: 'avocado',
    fraction: ['¼', '¼'],
    name: ['Natural fat', 'Gordura natural'],
    text: ['Mostly the fat that comes with the protein, plus olive oil, avocado, butter, olives or nuts. Enough to stay full until the next meal.',
      'Principalmente a gordura que já vem com a proteína, mais azeite de oliva, abacate, manteiga, azeitonas ou castanhas. O bastante para ficar sem fome até a próxima refeição.'],
  },
];

// Carbohydrates that fit, from the freest to the most limited.
const CARBS = [
  {
    id: 'leaves', icon: 'leaf',
    name: ['Leafy greens', 'Folhas verdes'],
    amount: ['Freely', 'À vontade'],
    items: [['Lettuce', 'Alface'], ['Spinach', 'Espinafre'], ['Arugula', 'Rúcula'], ['Kale', 'Couve'], ['Chard', 'Acelga'], ['Watercress', 'Agrião'], ['Cabbage', 'Repolho'], ['Endive', 'Escarola'], ['Parsley', 'Salsinha']],
  },
  {
    id: 'vegetables', icon: 'broccoli',
    name: ['Vegetables', 'Vegetais'],
    amount: ['Freely', 'À vontade'],
    items: [['Broccoli', 'Brócolis'], ['Cauliflower', 'Couve-flor'], ['Zucchini', 'Abobrinha'], ['Cucumber', 'Pepino'], ['Celery', 'Salsão'], ['Asparagus', 'Aspargo'], ['Mushrooms', 'Cogumelos'], ['Eggplant', 'Berinjela'], ['Green beans', 'Vagem'], ['Bell pepper', 'Pimentão'], ['Radish', 'Rabanete'], ['Okra', 'Quiabo'], ['Brussels sprouts', 'Couve-de-bruxelas']],
  },
  {
    id: 'sweeter', icon: 'tomato',
    name: ['Sweeter vegetables', 'Vegetais mais doces'],
    amount: ['Smaller amounts', 'Em menor quantidade'],
    items: [['Tomato', 'Tomate'], ['Onion', 'Cebola'], ['Garlic', 'Alho'], ['Carrot', 'Cenoura'], ['Pumpkin', 'Abóbora'], ['Leek', 'Alho-poró']],
  },
  {
    id: 'berries', icon: 'berry',
    name: ['Berries', 'Frutas vermelhas'],
    amount: ['A small handful', 'Um punhado pequeno'],
    items: [['Strawberries', 'Morangos'], ['Blueberries', 'Mirtilos'], ['Raspberries', 'Framboesas'], ['Blackberries', 'Amoras'], ['Lemon and lime', 'Limão']],
  },
  {
    id: 'nuts', icon: 'nut',
    name: ['Nuts and seeds', 'Castanhas e sementes'],
    amount: ['A small handful', 'Um punhado pequeno'],
    items: [['Almonds', 'Amêndoas'], ['Brazil nuts', 'Castanha-do-pará'], ['Macadamia', 'Macadâmia'], ['Pecans', 'Noz-pecã'], ['Hazelnuts', 'Avelãs'], ['Peanuts', 'Amendoim'], ['Chia', 'Chia'], ['Pumpkin seeds', 'Sementes de abóbora'], ['Sunflower seeds', 'Sementes de girassol'], ['Sesame', 'Gergelim']],
  },
  {
    id: 'extras', icon: 'jar',
    name: ['Fermented and extras', 'Fermentados e extras'],
    amount: ['A few spoons', 'Algumas colheres'],
    items: [['Sauerkraut', 'Chucrute'], ['Kimchi', 'Kimchi'], ['Pickles without sugar', 'Picles sem açúcar'], ['Olives', 'Azeitonas'], ['Hummus', 'Homus'], ['Unsweetened cocoa', 'Cacau sem açúcar']],
  },
];

// What this way of eating leaves out.
const AVOID = [
  {
    id: 'sugar', icon: 'sugar',
    name: ['Sugar and sweets', 'Açúcar e doces'],
    items: [['Sugar', 'Açúcar'], ['Honey', 'Mel'], ['Syrups', 'Xaropes'], ['Sweets', 'Balas e doces'], ['Cakes', 'Bolos'], ['Ice cream', 'Sorvete'], ['Desserts', 'Sobremesas']],
  },
  {
    id: 'grains', icon: 'wheat',
    name: ['Grains and flour', 'Grãos e farinhas'],
    items: [['Bread', 'Pão'], ['Pasta', 'Macarrão'], ['Rice', 'Arroz'], ['Breakfast cereal', 'Cereais matinais'], ['Biscuits and crackers', 'Biscoitos e bolachas'], ['Pancakes', 'Panquecas']],
  },
  {
    id: 'starch', icon: 'potato',
    name: ['Starchy vegetables', 'Vegetais ricos em amido'],
    items: [['Potato', 'Batata'], ['Sweet potato', 'Batata-doce'], ['Cassava and tapioca', 'Mandioca e tapioca'], ['Corn', 'Milho'], ['Beetroot', 'Beterraba']],
  },
  {
    id: 'fruit', icon: 'apple',
    name: ['Most fruit', 'A maioria das frutas'],
    amount: ['Berries are the exception', 'As frutas vermelhas são a exceção'],
    items: [['Banana', 'Banana'], ['Grapes', 'Uva'], ['Mango', 'Manga'], ['Orange', 'Laranja'], ['Pineapple', 'Abacaxi'], ['Dried fruit', 'Frutas secas']],
  },
  {
    id: 'drinks', icon: 'glass',
    name: ['Sweet drinks and alcohol', 'Bebidas doces e álcool'],
    items: [['Regular and diet soft drinks', 'Refrigerantes comuns e diet'], ['Fruit juice', 'Suco de fruta'], ['Energy and sports drinks', 'Energéticos e isotônicos'], ['Sweetened coffee', 'Café adoçado'], ['Beer', 'Cerveja'], ['Wine', 'Vinho'], ['Cocktails', 'Coquetéis']],
  },
  {
    id: 'processed', icon: 'bottle',
    name: ['Refined oils and packaged food', 'Óleos refinados e industrializados'],
    items: [['Soybean oil', 'Óleo de soja'], ['Corn oil', 'Óleo de milho'], ['Canola oil', 'Óleo de canola'], ['Fast food', 'Fast food'], ['Packaged snacks', 'Salgadinhos de pacote'], ['Products with maltodextrin or dextrose', 'Produtos com maltodextrina ou dextrose']],
  },
];

const group = (g) => ({
  id: g.id, icon: g.icon,
  name: pick(g.name),
  amount: g.amount ? pick(g.amount) : '',
  items: g.items.map(pick),
});

export const plate = () => PLATE.map((p) => ({ id: p.id, share: p.share, icon: p.icon, fraction: pick(p.fraction), name: pick(p.name), text: pick(p.text) }));
export const carbGroups = () => CARBS.map(group);
export const avoidGroups = () => AVOID.map(group);

// Daily net carbohydrate range usually given for a ketogenic way of eating, in grams.
export const NET_CARBS = { min: 20, max: 50 };

// Who should speak to a doctor before eating this way.
export const foodCautions = () => [
  L('If you take medication for diabetes or blood pressure, speak to your doctor before cutting carbohydrate. Doses often need to change.',
    'Se você toma remédio para diabetes ou pressão, fale com seu médico antes de cortar carboidrato. As doses muitas vezes precisam mudar.'),
  L('Speak to a doctor first if you are pregnant or breastfeeding, under 18, or have kidney, liver, pancreas or gallbladder disease.',
    'Fale antes com um médico se você está grávida ou amamentando, tem menos de 18 anos ou tem doença nos rins, no fígado, no pâncreas ou na vesícula.'),
  L('Not suitable if you have or have had an eating disorder.',
    'Não é indicado para quem tem ou já teve transtorno alimentar.'),
];
