export const DAY = 86400e3;
export const WEEK = 7 * DAY;
export const TZ = 7 * 3600e3;
export const GRACE = 6 * 3600e3;
export const MIN_PTS = 100;
export const KEEP_SEASONS = 8;
export const ONLINE_MS = 90e3;

export const seasonN = (ts: number): number => Math.floor((ts + TZ - 4 * DAY) / WEEK);
export const SEASON_ZERO = seasonN(Date.UTC(2026, 10, 30));

export interface SeasonInfo {
  n: number;
  id: string;
  no: number;
  start: number;
  end: number;
}

export function seasonAt(ts: number): SeasonInfo {
  const n = seasonN(ts);
  const start = n * WEEK + 4 * DAY - TZ;
  return { n, id: 'S' + n, no: n - SEASON_ZERO + 1, start, end: start + WEEK };
}

export interface PrizeTier {
  id: string;
  from: number;
  to: number;
  label: string;
  coins: number;
  fert: number;
  cos: string[];
}

export const PRIZES: PrizeTier[] = [
  { id: 'c1', from: 1, to: 1, label: 'อันดับ 1', coins: 1500000, fert: 30, cos: ['g:champ1', 't:sc1'] },
  { id: 'c2', from: 2, to: 2, label: 'อันดับ 2', coins: 900000, fert: 25, cos: ['g:champ2', 't:sc2'] },
  { id: 'c3', from: 3, to: 3, label: 'อันดับ 3', coins: 600000, fert: 20, cos: ['g:champ3', 't:sc3'] },
  { id: 't10', from: 4, to: 10, label: 'อันดับ 4-10', coins: 250000, fert: 15, cos: ['g:top', 't:st10'] },
  { id: 't30', from: 11, to: 30, label: 'อันดับ 11-30', coins: 80000, fert: 8, cos: [] },
  { id: 'all', from: 31, to: Infinity, label: 'ทุกคนที่ร่วมแข่ง', coins: 15000, fert: 3, cos: [] },
];

export const prizeForRank = (rank: number): PrizeTier | undefined =>
  PRIZES.find((p) => rank >= p.from && rank <= p.to);

export const calcPrizeCoins = (tier: PrizeTier, level: number): number =>
  Math.round((tier.coins * Math.max(0.25, Math.min(2, level / 45))) / 1000) * 1000;

export interface MarketItemCatalog {
  key: string;
  name: string;
  kind: 'veg' | 'fruit' | 'fish' | 'ore' | 'dish';
  minPrice: number;
  maxPrice: number;
}

export const MARKET_CATALOG: MarketItemCatalog[] = [
  { key: 'veg:0', name: 'หัวไชเท้า (แครอท)', kind: 'veg', minPrice: 5, maxPrice: 80 },
  { key: 'veg:1', name: 'มะเขือเทศ', kind: 'veg', minPrice: 8, maxPrice: 120 },
  { key: 'veg:4', name: 'กะหล่ำปลี', kind: 'veg', minPrice: 12, maxPrice: 180 },
  { key: 'veg:14', name: 'ข้าวโพดหวาน', kind: 'veg', minPrice: 20, maxPrice: 350 },
  { key: 'veg:24', name: 'ฟักทองทองคำ', kind: 'veg', minPrice: 40, maxPrice: 800 },
  { key: 'fr:0', name: 'มะนาวสด', kind: 'fruit', minPrice: 25, maxPrice: 450 },
  { key: 'fr:6', name: 'มะม่วงสุก', kind: 'fruit', minPrice: 40, maxPrice: 650 },
  { key: 'fish:3', name: 'ปลาแซลมอน', kind: 'fish', minPrice: 50, maxPrice: 900 },
  { key: 'ore:0', name: 'แร่เหล็ก', kind: 'ore', minPrice: 35, maxPrice: 700 },
  { key: 'ore:1', name: 'แร่เงิน', kind: 'ore', minPrice: 60, maxPrice: 1400 },
  { key: 'dish:0', name: 'สลัดผักสวนครัว', kind: 'dish', minPrice: 80, maxPrice: 2000 },
];

export const MARKET_ITEM_MAP = new Map(MARKET_CATALOG.map((item) => [item.key, item]));

export const COOP_WEEKLY_TARGET = 500;
export const COOP_REWARD_COINS = 15000;
export const COOP_REWARD_FERT = 6;
