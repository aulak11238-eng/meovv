export interface CropDef {
  id: number;
  key: string;
  kind: 'veg';
  name: string;
  img: string;
  grow: number;
  cost: number;
  sell: number;
  xp: number;
  lvl: number;
}

export interface AnimalDef {
  id: number;
  name: string;
  img: string;
  price: number;
  lvl: number;
  drop: number;
  period: number;
}

export interface UpgradeDef {
  id: string;
  name: string;
  desc: string;
  price: number;
  lvl?: number;
  img: string;
}

export interface HouseDef {
  name: string;
  price: number;
  img: string;
  roofHex: string;
}

export interface DecorDef {
  id: string;
  name: string;
  price: number;
  img: string;
  x: number;
  y: number;
  h: number;
}

export interface FruitDef {
  i: number;
  key: string;
  kind: 'fruit';
  name: string;
  img: string;
  sell: number;
  regrow: number;
  first: number;
  sapling: number;
  lvl: number;
  xp: number;
}

export interface WildDef {
  i: number;
  key: string;
  kind: 'wild';
  name: string;
  img: string;
  sell: number;
  weight: number;
  xp: number;
}

export interface FishDef {
  i: number;
  key: string;
  kind: 'fish';
  name: string;
  img: string;
  sell: number;
  weight: number;
  xp: number;
}

export interface DishDef {
  i: number;
  key: string;
  kind: 'dish';
  name: string;
  img: string;
  tier: number;
  time: number;
  items: { k: string; q: number }[];
  sell: number;
  xp: number;
}

export interface GoodDef {
  key: string;
  kind: string;
  name: string;
  img: string;
  sell: number;
  xp: number;
}

export const START_PLOTS = 6;
export const MAX_PLOTS = 24;
export const ORDER_PAY = 1.3;
export const WINTER_PAY = 1.7;
export const TREE_START = 3;
export const TREE_MAX = 12;
export const FRUIT_YIELD = 4;
export const BAIT_MAX = 8;
export const BAIT_MS = 40000;
export const MINE_ROCKS = 6;
export const ROCK_HP = 4;
export const PINE_HP = 4;
export const TIER_MAX = 5;

export const VEG_NAMES = [
  'แครอท', 'มะเขือเทศ', 'บรอกโคลี', 'ผักโขม', 'กะหล่ำปลี', 'มะเขือม่วง', 'พริกหวานแดง', 'พริกหวานเหลือง', 'แตงกวา', 'มันฝรั่ง',
  'หอมหัวใหญ่', 'กระเทียม', 'พริกชี้ฟ้า', 'ถั่วลันเตา', 'ข้าวโพด', 'ผักกาดแก้ว', 'หัวไชเท้า', 'แรดิช', 'ต้นหอม', 'กระเทียมต้น',
  'ขึ้นฉ่าย', 'กะหล่ำดอก', 'หน่อไม้ฝรั่ง', 'พริกหยวก', 'ฟักทอง', 'ซูกินี', 'กะหล่ำปม', 'เทอร์นิป', 'ผักกาดหอม', 'กวางตุ้งฮ่องเต้',
  'มันเทศม่วง', 'เผือก', 'มันเทศ', 'รากบัว', 'หน่อไม้', 'ขิง', 'ขมิ้น', 'ข่า', 'ตะไคร้', 'หอมแดง',
  'อาร์ติโชก', 'พาร์สลีย์', 'ผักชีลาว', 'โหระพา', 'สะระแหน่', 'ผักชี', 'โรสแมรี่', 'เสจ', 'คะน้าใบหยิก', 'ผักกาดขาว',
];

export const CROP_ORDER = [
  17, 18, 28, 45, 0, 44, 43, 29, 3, 8, 38, 1, 12, 39, 4, 49, 13, 16, 9, 10, 11, 20, 23, 5, 14,
  15, 48, 41, 42, 2, 21, 27, 26, 25, 6, 7, 19, 35, 37, 36, 32, 30, 31, 33, 34, 46, 47, 22, 40, 24,
];

export const PEOPLE = [
  'น้องนักเรียน', 'น้องนักเรียน', 'พี่ออฟฟิศ', 'พี่สาวออฟฟิศ', 'พี่เสื้อขาว', 'พี่สาวชุดชมพู', 'พี่ฮู้ดเขียว', 'น้องฮู้ดเหลือง', 'พี่ช่าง', 'พี่ช่างสาว',
  'เชฟ', 'เชฟสาว', 'คุณหมอ', 'คุณหมอ', 'พี่พยาบาล', 'พี่ผู้ช่วยพยาบาล', 'คุณตำรวจ', 'ตำรวจหญิง', 'พี่ดับเพลิง', 'ดับเพลิงสาว',
  'พี่ทหาร', 'ทหารหญิง', 'วิศวกร', 'วิศวกรสาว', 'คุณตา', 'คุณยาย', 'ลุงชาวนา', 'ป้าชาวสวน', 'คนสวน', 'คนสวนสาว',
  'คุณครู', 'คุณครู', 'พี่หูฟัง', 'สาวหูฟัง', 'หนุ่มแว่นดำ', 'สาวแว่นดำ', 'นักดนตรี', 'นักดนตรีสาว', 'นักบาส', 'เชียร์ลีดเดอร์',
  'หนุ่มชุดจีน', 'สาวกิโมโน', 'นักคาราเต้', 'นักคาราเต้สาว', 'ลูกเสือ', 'เนตรนารี', 'กัปตันเรือ', 'กะลาสีสาว', 'นักบิน', 'แอร์โฮสเตส',
];

export const WEATHER_DEFS: Record<string, { name: string; weight: number; wet?: boolean }> = {
  sunny: { name: 'แดดดี', weight: 45 },
  partly: { name: 'มีเมฆ', weight: 24 },
  cloudy: { name: 'ครึ้ม', weight: 14 },
  rain: { name: 'ฝนตก', weight: 13, wet: true },
  storm: { name: 'พายุฝน', weight: 4, wet: true },
};

export const ORE_NAMES = ['แร่เหล็ก', 'แร่เงิน', 'แร่ทอง', 'ผลึกเพชร', 'คริสตัลมังกร'];
export const ORE_WEIGHTS = [46, 28, 15, 8, 3];
export const TIER_NAMES = ['ไม้', 'เหล็ก', 'เงิน', 'ทอง', 'เพชร', 'ตำนาน'];
export const TIER_LVL = [0, 18, 28, 40, 55, 70];
export const TIER_COIN = [0, 40000, 150000, 500000, 1800000, 6000000];
export const TIER_ORE: (Record<number, number> | null)[] = [
  null,
  { 0: 15 },
  { 0: 25, 1: 12 },
  { 1: 25, 2: 12 },
  { 2: 25, 3: 10 },
  { 3: 25, 4: 8 },
];

export const STAT_KEYS = ['harvest', 'orders', 'plant', 'water', 'earn', 'pet', 'fruit', 'forage', 'fish', 'missions', 'mine'];

const FRUIT_LVL = [4, 5, 6, 7, 9, 10, 12, 14, 16, 18, 21, 24];

export interface CatalogBundle {
  crops: CropDef[];
  animals: AnimalDef[];
  upgrades: UpgradeDef[];
  houses: HouseDef[];
  decors: DecorDef[];
  fruits: FruitDef[];
  wild: WildDef[];
  fish: FishDef[];
  dishes: DishDef[];
  goods: Record<string, GoodDef>;
}

export function buildCatalog(art: Record<string, any>): CatalogBundle {
  const crops: CropDef[] = CROP_ORDER.map((s, k) => {
    const grow = Math.round(8 * Math.pow(1.115, k));
    const profit = Math.max(5, Math.round(0.4 * (1 + 0.07 * k) * grow));
    const cost = Math.max(2, Math.round(profit * 0.4));
    return {
      id: k,
      key: String(k),
      kind: 'veg',
      name: VEG_NAMES[s],
      img: art.veg?.[s] || '',
      grow,
      cost,
      sell: cost + profit,
      xp: Math.max(3, Math.round(1.3 * Math.pow(grow, 0.62))),
      lvl: k < 3 ? 1 : 2 + Math.floor(((k - 3) * 28) / 46),
    };
  });

  const animalPairs: [number, string][] = [
    [29, 'ไก่'], [31, 'เป็ด'], [3, 'แมว'], [4, 'หมา'], [39, 'กบ'], [30, 'ไก่โต้ง'], [32, 'ห่าน'], [37, 'นกกระจอก'], [36, 'นกพิราบ'], [41, 'เต่า'],
    [16, 'แกะ'], [17, 'แพะ'], [40, 'คางคก'], [42, 'เต่าบก'], [15, 'วัว'], [38, 'อีกา'], [35, 'ไก่งวง'], [21, 'ลา'], [20, 'ม้า'], [44, 'จิ้งจก'],
    [43, 'งู'], [33, 'หงส์'], [27, 'นกฮูก'], [23, 'อัลปาก้า'], [18, 'กวาง'], [19, 'เรนเดียร์'], [26, 'เพนกวิน'], [25, 'โคอาล่า'], [6, 'จิ้งกอก'], [7, 'แพนด้าแดง'],
    [5, 'ฮัสกี้'], [24, 'จิงโจ้'], [22, 'อูฐ'], [45, 'กิ้งก่าคาเมเลียน'], [34, 'นกยูง'], [28, 'นกอินทรี'], [9, 'แพนด้า'], [8, 'หมีน้ำตาล'], [12, 'ม้าลาย'], [46, 'จระเข้'],
    [2, 'เสือดาว'], [13, 'แรด'], [14, 'ฮิปโป'], [11, 'ยีราฟ'], [10, 'ช้าง'], [1, 'เสือ'], [0, 'สิงโต'],
  ];
  animalPairs[28][1] = 'จิ้งจอก';

  const animals: AnimalDef[] = animalPairs.map(([s, name], i) => {
    const price = Math.round((220 * Math.pow(1.14, i)) / 10) * 10;
    return {
      id: i,
      name,
      img: art.animals?.[s] || '',
      price,
      lvl: 1 + Math.floor(i / 2),
      drop: Math.max(6, Math.round(price * 0.035)),
      period: 75 + (i % 5) * 15,
    };
  });

  const upgrades: UpgradeDef[] = [
    { id: 'hose', name: 'สายยางรดน้ำ', desc: 'ใช้ปุ่มรดน้ำทุกแปลงในครั้งเดียว', price: 300, img: art.t?.hose || '' },
    { id: 'wheelbarrow', name: 'รถเข็นเก็บผัก', desc: 'ใช้ปุ่มเก็บเกี่ยวทุกแปลงในครั้งเดียว', price: 600, img: art.t?.wheelbarrow || '' },
    { id: 'trowel', name: 'พลั่วหว่านเมล็ด', desc: 'ใช้ปุ่มหว่านเมล็ดเต็มทุกแปลงว่าง', price: 1200, img: art.t?.trowel || '' },
    { id: 'fork', name: 'ส้อมพรวนดิน', desc: 'มีโอกาส 20% ได้ผลผลิตสองเท่า', price: 3000, img: art.t?.fork || '' },
    { id: 'rake', name: 'คราดปรับหน้าดิน', desc: 'ผักที่ปลูกหลังจากนี้โตเร็วขึ้น 10%', price: 6000, img: art.t?.rake || '' },
    { id: 'robot', name: 'หุ่นยนต์ผู้ช่วย', desc: 'รดน้ำ เก็บเกี่ยว ปลูกซ้ำ และเก็บของฝากสัตว์ให้เอง', price: 12000, lvl: 6, img: art.robot?.[3] || '' },
  ];

  const houses: HouseDef[] = [
    { name: 'บ้านหลังคาเหลือง', price: 0, img: art.v?.house_yellow || '', roofHex: '#d6962c' },
    { name: 'บ้านหลังคาฟ้า', price: 1200, img: art.v?.house_blue || '', roofHex: '#2c7cb8' },
    { name: 'บ้านหลังคาเขียว', price: 4000, img: art.v?.house_green || '', roofHex: '#2d8a4b' },
    { name: 'บ้านหลังคาแดง', price: 10000, img: art.v?.house_red || '', roofHex: '#b8352c' },
    { name: 'บ้านหลังคาม่วง', price: 24000, img: art.v?.house_purple || '', roofHex: '#7944a6' },
  ];

  const decors: DecorDef[] = [
    { id: 'sign', name: 'ป้ายบอกทาง', price: 120, img: art.v?.sign || '', x: 31, y: 57, h: 23 },
    { id: 'flowerpot', name: 'กระถางดอกไม้', price: 180, img: art.v?.flowerpot || '', x: 39, y: 55, h: 17 },
    { id: 'mailbox', name: 'ตู้จดหมาย', price: 250, img: art.v?.mailbox || '', x: 47, y: 56, h: 21 },
    { id: 'haybale', name: 'กองฟาง', price: 300, img: art.v?.haybale || '', x: 56, y: 56, h: 20 },
    { id: 'lamp', name: 'เสาโคมไฟ', price: 350, img: art.v?.lamp || '', x: 64, y: 58, h: 30 },
    { id: 'bench', name: 'ม้านั่งไม้', price: 450, img: art.v?.bench || '', x: 34, y: 77, h: 16 },
    { id: 'chair', name: 'เก้าอี้ผ้าใบ', price: 550, img: art.v?.beachchair || '', x: 76, y: 80, h: 20 },
    { id: 'umbrella', name: 'ร่มสนาม', price: 700, img: art.v?.umbrella || '', x: 71, y: 75, h: 27 },
    { id: 'picnic', name: 'โต๊ะปิกนิก', price: 850, img: art.v?.picnic || '', x: 45, y: 78, h: 21 },
    { id: 'flowerbox', name: 'กระบะดอกไม้', price: 950, img: art.v?.flowerbox || '', x: 44, y: 99, h: 14 },
    { id: 'apple', name: 'ต้นแอปเปิล', price: 1500, img: art.v?.tree_apple || '', x: 30, y: 99, h: 38 },
    { id: 'well', name: 'บ่อน้ำ', price: 2000, img: art.v?.well || '', x: 76, y: 57, h: 34 },
    { id: 'palm', name: 'ต้นปาล์ม', price: 2500, img: art.v?.palm || '', x: 80, y: 99, h: 44 },
    { id: 'stall', name: 'แผงขายผัก', price: 3500, img: art.v?.stall || '', x: 68, y: 99, h: 30 },
    { id: 'fountain', name: 'น้ำพุ', price: 8000, img: art.fountain || '', x: 57, y: 88, h: 30 },
  ];

  const fruits: FruitDef[] = ['มะนาว', 'กล้วย', 'ฝรั่ง', 'ส้ม', 'ชมพู่', 'มะละกอ', 'มะม่วง', 'ลำไย', 'เงาะ', 'มะพร้าว', 'มังคุด', 'ทุเรียน'].map((name, i) => {
    const regrow = 90 + 25 * i;
    const sell = Math.round((regrow * (0.8 + 0.1 * i)) / 4);
    return {
      i,
      key: 'f' + i,
      kind: 'fruit',
      name,
      img: art.fr?.[i] || '',
      sell,
      regrow,
      first: Math.round(regrow * 1.5 + 60),
      sapling: Math.round((sell * 15) / 10) * 10,
      lvl: FRUIT_LVL[i],
      xp: Math.round(2 * Math.pow(regrow, 0.62)),
    };
  });

  const wildRaw: [string, number, number][] = [
    ['ไม้ท่อน', 12, 20], ['ก้อนหิน', 10, 18], ['เห็ดฟาง', 25, 16], ['ไม้ไผ่', 35, 12],
    ['ผักหวานป่า', 45, 10], ['เห็ดโคน', 70, 7], ['รังผึ้ง', 120, 5], ['กล้วยไม้ป่า', 200, 3], ['อัญมณี', 800, 1],
  ];
  const wild: WildDef[] = wildRaw.map(([name, sell, weight], i) => ({
    i,
    key: 'w' + i,
    kind: 'wild',
    name,
    img: art.wild?.[i] || '',
    sell,
    weight,
    xp: Math.round(Math.sqrt(sell)),
  }));

  const fishRaw: [string, number, number][] = [
    ['ปลาซิว', 20, 30], ['ปลาเทราต์', 40, 25], ['ปลาค็อด', 60, 18], ['ปลาแซลมอน', 90, 14],
    ['ปลาหมึก', 130, 7], ['ปลาทอง', 500, 3], ['รองเท้าเก่า', 1, 3],
  ];
  const fish: FishDef[] = fishRaw.map(([name, sell, weight], i) => ({
    i,
    key: 'x' + i,
    kind: 'fish',
    name,
    img: art.fish?.[i] || '',
    sell,
    weight,
    xp: i === 6 ? 1 : Math.round(Math.sqrt(sell) * 1.5),
  }));

  const goods: Record<string, GoodDef> = {};
  for (const c of crops) goods[c.key] = c;
  for (const g of [...fruits, ...wild, ...fish]) goods[g.key] = g;

  const DISH_PAY = [0, 2, 6, 15];
  const dishRaw: [string, number, number, Record<string, number>][] = [
    ['สลัดผักสวนครัว', 1, 30, { 2: 3, 4: 2, 9: 2 }],
    ['ตำแตง', 1, 30, { 9: 3, 11: 2, f0: 1 }],
    ['ซุปฟักทอง', 1, 45, { 49: 2, 13: 1 }],
    ['ข้าวโพดอบเนย', 1, 40, { 24: 4 }],
    ['ผัดเห็ดฟาง', 1, 45, { w2: 3, 1: 3, 20: 2 }],
    ['น้ำมะนาวสะระแหน่', 1, 30, { f0: 3, 5: 3 }],
    ['ส้มตำ', 2, 90, { f5: 2, 12: 3, 11: 2, f0: 1 }],
    ['ผัดผักรวม', 2, 90, { 29: 2, 30: 2, 4: 3 }],
    ['ต้มยำปลา', 2, 120, { x1: 2, 10: 3, 38: 2, f0: 2 }],
    ['กล้วยบวชชี', 2, 100, { f1: 4, f9: 2 }],
    ['ข้าวเหนียวมะม่วง', 2, 120, { f6: 3, f9: 1 }],
    ['แกงเห็ดผักหวาน', 2, 120, { w4: 3, w5: 2, 13: 3 }],
    ['ปลาแซลมอนย่างสมุนไพร', 3, 180, { x3: 2, 45: 3, 46: 2 }],
    ['หมึกผัดพริกหยวก', 3, 180, { x4: 2, 22: 3, 20: 3 }],
    ['พายฟักทอง', 3, 240, { 49: 5, w6: 1 }],
    ['สลัดอาร์ติโชก', 3, 200, { 48: 3, 47: 3, f3: 2 }],
    ['ฟรุตพันช์', 3, 200, { f7: 2, f8: 2, f10: 2 }],
    ['เค้กทุเรียน', 3, 300, { f11: 3, f9: 2, w6: 1 }],
  ];
  const dishes: DishDef[] = dishRaw.map(([name, tier, time, needs], i) => {
    const items = Object.entries(needs).map(([k, q]) => ({ k, q }));
    const worth = (fn: (g: GoodDef) => number) => items.reduce((a, it) => a + (goods[it.k] ? fn(goods[it.k]) * it.q : 0), 0);
    return {
      i,
      key: 'd' + i,
      kind: 'dish',
      name,
      img: art.dish?.[i] || '',
      tier,
      time,
      items,
      sell: Math.round((worth((g) => g.sell) * 1.8 + time * DISH_PAY[tier]) / 10) * 10,
      xp: Math.round(worth((g) => g.xp) * 0.5 + time / 3),
    };
  });
  for (const d of dishes) goods[d.key] = d;

  return { crops, animals, upgrades, houses, decors, fruits, wild, fish, dishes, goods };
}
