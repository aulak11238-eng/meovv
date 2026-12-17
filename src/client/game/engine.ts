import { playMutationChime, playPestHitSound, playPetSound, speciesOf } from '../features/animations.js';
import { computePetBuffs, getPetBondLevel, petBondTap } from '../features/petPerks.js';
import { getLiveOpsCached, getMyGuildBuffPct } from '../features/socialHub.js';
import { realtime } from '../net/wsClient.js';
import {
  BAIT_MAX,
  MAX_PLOTS,
  ORDER_PAY,
  ORE_NAMES,
  ORE_WEIGHTS,
  PEOPLE,
  START_PLOTS,
  STAT_KEYS,
  TREE_START,
  WEATHER_DEFS,
  type CatalogBundle,
  type CropDef,
} from './catalog.js';

export const SAVE_KEY = 'pixel-veg-garden:v1';
const OWNER_KEY = 'pixel-veg-garden:owner';
const DEFAULT_NAME = 'ชาวสวน';

export interface PlotState {
  c: number;
  p: number;
  t: number;
  w: boolean;
  m?: boolean;
  g: number;
}

export interface AccountInfo {
  token: string;
  id: string;
  user: string;
}

export class GameEngine {
  public cat: CatalogBundle;
  public art: Record<string, any>;
  public S: any;
  public acct: AccountInfo | null = null;
  public fertMode = false;
  public tapMode: 'auto' | 'plant' | 'water' | 'fert' | 'harvest' = 'auto';
  public onToast: (msg: string, icon?: string) => void = () => {};
  public onChange: () => void = () => {};
  public onFarmerAction: (mode: 'water' | 'plant' | 'harvest', plotIdx?: number) => void = () => {};
  public onLevelUp: (lvl: number) => void = () => {};

  private cloudVersion = 0;
  private cloudSeen = 0;
  private cloudTimer = 0;
  private cloudBusy = false;
  private cloudDirty = false;
  private audioCtx: AudioContext | null = null;

  constructor(art: Record<string, any>, cat: CatalogBundle) {
    this.art = art;
    this.cat = cat;
    this.S = this.loadLocal() || this.freshState();
    this.ensureMissions();
    this.fillSlots(Date.now());
  }

  public today(): string {
    const d = new Date();
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }

  public seasonAt(ms: number): { id: string; no: number } {
    const w = Math.floor((ms + 3 * 86400e3) / (7 * 86400e3));
    return { id: 'w' + w, no: Math.max(1, w - 2930) };
  }

  public freshState() {
    const season = this.seasonAt(Date.now());
    return {
      v: 1,
      ext: 2,
      savedAt: 0,
      lastActive: 0,
      coins: 120,
      xp: 0,
      level: 1,
      plots: Array(START_PLOTS).fill(null) as (PlotState | null)[],
      inv: {} as Record<string, number>,
      seen: {} as Record<string, number>,
      sel: 0,
      up: {} as Record<string, boolean>,
      house: 0,
      decor: {} as Record<string, boolean>,
      pets: {} as Record<number, number>,
      fert: 4,
      orders: [] as any[],
      slotAt: [] as number[],
      robotOn: true,
      daily: '',
      weather: { k: 'sunny', until: Date.now() + 75000 },
      sound: true,
      mile: 0,
      stats: Object.fromEntries(STAT_KEYS.map((k) => [k, 0])),
      missions: null as any,
      ach: {} as Record<string, number>,
      trees: Array(TREE_START).fill(null) as any[],
      forest: {
        spots: Array.from({ length: 8 }, () => ({ k: -1, at: 0 })),
        pines: Array.from({ length: 2 }, () => ({ hp: 4, at: 0 })),
      },
      bait: BAIT_MAX,
      baitAt: 0,
      winter: { orders: [null, null], slotAt: [0, 0], done: 0 },
      furn: { bed: 1, table: 1 },
      room: { items: [{ id: 'bed', x: 0, y: 3 }, { id: 'table', x: 5, y: 5 }], wall: 'cream', floor: 'oak' },
      paint: { cream: true, oak: true },
      town: {
        lv: { kitchen: 0, harbor: 0, clock: 0, fountain: 0, museum: 0 },
        monument: false,
        stoves: [null, null, null],
        cooked: 0,
        ship: null,
        shipAt: 0,
        voyages: 0,
        donated: {},
        museumPaid: 0,
      },
      me: { name: DEFAULT_NAME, av: 'p:0', frame: 'wood', plate: 'wood', title: 'novice', got: {}, new: [], fp: {}, gd: {} },
      x5: {
        rev: 7,
        gear: { hose: 0, wheelbarrow: 0, trowel: 0, fork: 0, rake: 0, robot: 0, axe: 0, rod: 0, pick: 0 },
        ore: [0, 0, 0, 0, 0],
        mine: { rocks: Array.from({ length: 6 }, () => ({ k: -1, hp: 4, at: 0 })) },
        intro: {},
        cos: { got: {}, new: [], eq: { g: '', c: '', x: '' } },
        soc: { season: { id: season.id, pts: 0 }, prizes: {}, friends: {}, sent: {} },
        petBond: {},
        cargoRush: [],
      },
    };
  }

  public normalize(d: any) {
    if (!d || typeof d !== 'object' || d.v !== 1) return null;
    const s = this.freshState();
    const num = (x: any, def: number) => (Number.isFinite(x) ? Number(x) : def);
    const whole = (x: any, def: number) => Math.max(0, Math.floor(num(x, def)));
    s.savedAt = num(d.savedAt, 0);
    s.lastActive = whole(d.lastActive, 0);
    s.coins = whole(d.coins, 120);
    s.xp = whole(d.xp, 0);
    s.level = Math.max(1, whole(d.level, 1));
    if (Array.isArray(d.plots)) {
      s.plots = d.plots
        .slice(0, MAX_PLOTS)
        .map((p: any) =>
          p && this.cat.crops[p.c] && Number.isFinite(p.g) && p.g > 0
            ? { c: Number(p.c), p: num(p.p, 0), t: num(p.t, Date.now()), w: !!p.w, m: !!p.m, g: p.g }
            : null,
        );
    }
    while (s.plots.length < START_PLOTS) s.plots.push(null);
    for (const k in d.inv || {}) if (this.cat.goods[k] && d.inv[k] > 0) s.inv[k] = whole(d.inv[k], 0);
    for (const k in d.seen || {}) if (this.cat.goods[k] && d.seen[k] > 0) s.seen[k] = whole(d.seen[k], 0);
    s.sel = this.cat.crops[d.sel] && this.cat.crops[d.sel].lvl <= s.level ? Number(d.sel) : 0;
    for (const u of this.cat.upgrades) if (d.up?.[u.id]) s.up[u.id] = true;
    s.house = Math.min(this.cat.houses.length - 1, whole(d.house, 0));
    for (const x of this.cat.decors) if (d.decor?.[x.id]) s.decor[x.id] = true;
    for (const k in d.pets || {}) if (this.cat.animals[Number(k)]) s.pets[Number(k)] = num(d.pets[k], 0);
    s.fert = whole(d.fert, 4);
    if (Array.isArray(d.orders)) s.orders = d.orders.slice(0, 5);
    if (Array.isArray(d.slotAt)) s.slotAt = d.slotAt.slice(0, 5).map((x: any) => num(x, 0));
    s.robotOn = d.robotOn !== false;
    s.daily = typeof d.daily === 'string' ? d.daily : '';
    if (d.weather && WEATHER_DEFS[d.weather.k]) s.weather = { k: d.weather.k, until: num(d.weather.until, 0) };
    s.sound = d.sound !== false;
    s.mile = whole(d.mile, 0);
    if (d.stats) for (const k of STAT_KEYS) s.stats[k] = whole(d.stats[k], 0);
    if (d.missions && Array.isArray(d.missions.list)) s.missions = d.missions;
    if (d.ach) s.ach = { ...d.ach };
    if (Array.isArray(d.trees)) s.trees = d.trees;
    if (typeof d.bait === 'number') s.bait = Math.min(BAIT_MAX, whole(d.bait, BAIT_MAX));
    if (d.me && typeof d.me === 'object') {
      s.me = { ...s.me, ...d.me, name: String(d.me.name || DEFAULT_NAME).slice(0, 20) };
    }
    if (d.town && typeof d.town === 'object') s.town = { ...s.town, ...d.town };
    if (d.x5 && typeof d.x5 === 'object') {
      s.x5 = { ...s.x5, ...d.x5 };
      if (Array.isArray(d.x5.ore)) s.x5.ore = d.x5.ore.slice(0, 5).map((v: any) => whole(v, 0));
      if (d.x5.petBond && typeof d.x5.petBond === 'object') s.x5.petBond = { ...d.x5.petBond };
      if (Array.isArray(d.x5.cargoRush)) s.x5.cargoRush = d.x5.cargoRush.slice(0, 3);
    }
    return s;
  }

  public loadLocal() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      return this.normalize(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  public saveLocal() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.S));
    } catch {
      // ignore private storage limit
    }
  }

  public sfx(name: string) {
    if (!this.S.sound) return;
    if ((navigator as any).userActivation && !(navigator as any).userActivation.hasBeenActive) return;
    try {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = this.audioCtx || new AudioCtor();
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
      const map: Record<string, [number, number][]> = {
        plant: [[330, 0.06], [420, 0.07]],
        water: [[520, 0.05], [640, 0.08]],
        harvest: [[587, 0.06], [784, 0.08]],
        coin: [[987, 0.05], [1318, 0.1]],
        level: [[523, 0.08], [659, 0.08], [784, 0.08], [1046, 0.16]],
        no: [[190, 0.1]],
        tap: [[440, 0.04]],
      };
      const notes = map[name] || map.tap;
      let t = this.audioCtx.currentTime;
      for (const [freq, dur] of notes) {
        const o = this.audioCtx.createOscillator();
        const g = this.audioCtx.createGain();
        o.type = name === 'no' ? 'sawtooth' : 'triangle';
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.04, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(this.audioCtx.destination);
        o.start(t);
        o.stop(t + dur + 0.02);
        t += dur * 0.85;
      }
    } catch {
      // ignore audio context failures
    }
  }

  /* ---- Rules & Calculations ---- */
  public xpNeed = (L: number) => Math.round(18 * Math.pow(L, 1.6));
  public plotPrice = (n: number) => Math.round((80 * Math.pow(1.33, n - START_PLOTS)) / 10) * 10;
  public fertPrice = () => 20 + 6 * this.S.level;
  public isWet = () => !!WEATHER_DEFS[this.S.weather.k]?.wet;
  public gearTier = (id: string) => Number(this.S.x5?.gear?.[id]) || 0;
  public wetRate = () => 2 + 0.3 * this.gearTier('hose');
  public petBuffs = () => computePetBuffs(this.S, this.cat.animals);
  public growMs = (c: CropDef) => {
    const rake = this.S.up.rake ? 0.9 - 0.04 * this.gearTier('rake') : 1;
    const speedBoost = 1 - Math.min(0.35, (this.petBuffs().growthSpeedPct + getMyGuildBuffPct()) / 100);
    return Math.max(2000, Math.round(c.grow * 1000 * rake * speedBoost));
  };
  public seedCost = (c: CropDef) => Math.max(1, Math.round(c.cost * (1 - 0.08 * this.gearTier('trowel'))));
  public prog = (pl: { p: number; t: number; w: boolean; g: number }, now: number) =>
    Math.min(pl.g, pl.p + Math.max(0, now - pl.t) * (pl.w ? this.wetRate() : 1));
  public ripe = (pl: PlotState | null, now: number) => !!pl && this.prog(pl, now) >= pl.g;
  public timeLeft = (pl: PlotState, now: number) => (pl.g - this.prog(pl, now)) / (pl.w ? this.wetRate() : 1);

  public addXP(n: number) {
    this.S.xp += n;
    while (this.S.xp >= this.xpNeed(this.S.level)) {
      this.S.xp -= this.xpNeed(this.S.level);
      this.S.level++;
      this.sfx('level');
      this.onLevelUp(this.S.level);
    }
  }

  public addSeasonPts(n: number) {
    const cur = this.seasonAt(Date.now()).id;
    if (!this.S.x5.soc) this.S.x5.soc = { season: { id: cur, pts: 0 }, prizes: {}, friends: {}, sent: {} };
    if (this.S.x5.soc.season.id !== cur) this.S.x5.soc.season = { id: cur, pts: 0 };
    this.S.x5.soc.season.pts += n;
  }

  public bump(type: string, n = 1, key?: number) {
    if (type !== 'harvest' && type in this.S.stats) this.S.stats[type] += n;
    if (type === 'harvest') this.S.stats.harvest += n;
    this.addSeasonPts(n);
    if (!this.S.missions) return;
    for (const m of this.S.missions.list) {
      const match = m.type === type || (m.type === 'crop' && type === 'harvest' && m.key === Number(key));
      if (!match || m.n >= m.goal) continue;
      m.n = Math.min(m.goal, m.n + n);
      if (m.n >= m.goal) this.onToast('ภารกิจประจำวันสำเร็จแล้ว!', this.art.ic?.scroll);
    }
  }

  /* ---- Farm Actions ---- */
  public plant(i: number, cropIdx = this.S.sel, quiet = false): boolean {
    const c = this.cat.crops[cropIdx];
    if (i < 0 || i >= this.S.plots.length || this.S.plots[i] || !c || c.lvl > this.S.level) return false;
    const cost = this.seedCost(c);
    if (this.S.coins < cost) {
      if (!quiet) {
        this.sfx('no');
        this.onToast(`เหรียญไม่พอสำหรับเมล็ด${c.name}`);
      }
      return false;
    }
    this.S.coins -= cost;
    this.S.plots[i] = { c: cropIdx, p: 0, t: Date.now(), w: this.isWet(), g: this.growMs(c) };
    this.bump('plant', 1);
    if (!quiet) {
      this.sfx('plant');
      this.onFarmerAction('plant', i);
    }
    return true;
  }

  public water(i: number, quiet = false): boolean {
    const pl = this.S.plots[i];
    const now = Date.now();
    if (!pl || pl.w || this.ripe(pl, now)) return false;
    pl.p = this.prog(pl, now);
    pl.t = now;
    pl.w = true;
    const pb = this.petBuffs();
    const lo = getLiveOpsCached();
    const mutChance = 0.14 + pb.mutationBonus + (lo ? lo.mutationBonus : 0);
    if (!pl.m && this.isWet() && Math.random() < mutChance) {
      pl.m = true;
      playMutationChime(this.S.sound);
      this.onToast('โอ้โห! ผักเกิดการกลายพันธุ์ ★!', this.art.g?.gem);
    }
    this.bump('water', 1);
    if (!quiet) {
      this.sfx('water');
      this.onFarmerAction('water', i);
    }
    return true;
  }

  public harvest(i: number, quiet = false): number {
    const now = Date.now();
    const pl = this.S.plots[i];
    if (!this.ripe(pl, now) || !pl) return 0;
    const c = this.cat.crops[pl.c];
    const forkChance = this.S.up.fork ? 0.2 + 0.1 * this.gearTier('fork') : 0;
    const n = 1 + (Math.random() < forkChance ? 1 : 0);
    const mutated = !!pl.m;
    this.S.inv[c.key] = (this.S.inv[c.key] || 0) + n;
    this.S.seen[c.key] = (this.S.seen[c.key] || 0) + n;
    if (mutated) {
      const lo = getLiveOpsCached();
      const bonus = Math.round(c.sell * 1.5 * n * (lo ? lo.coinMult : 1));
      this.S.coins += bonus;
      if (!quiet) {
        playMutationChime(this.S.sound);
        this.onToast(`เก็บ${c.name}กลายพันธุ์ ★ โบนัส +${bonus.toLocaleString()} เหรียญ!`, c.img);
      }
    }
    this.bump('harvest', n, c.id);
    this.S.plots[i] = null;
    const pb = this.petBuffs();
    const lo = getLiveOpsCached();
    const xpGain = Math.round(c.xp * (mutated ? 2 : 1) * (1 + pb.xpBonusPct / 100) * (lo ? lo.xpMult : 1));
    this.addXP(xpGain);
    if (!quiet) {
      this.sfx('harvest');
      this.onFarmerAction('harvest', i);
    }
    return n;
  }

  public useFert(i: number, quiet = false): boolean {
    const pl = this.S.plots[i];
    const now = Date.now();
    if (!pl || this.ripe(pl, now)) return false;
    if (this.S.fert <= 0) {
      if (!quiet) {
        this.sfx('no');
        this.onToast('ปุ๋ยหมดแล้ว ซื้อเพิ่มได้ในร้านค้า');
      }
      return false;
    }
    pl.p = Math.min(pl.g, this.prog(pl, now) + pl.g * 0.5);
    pl.t = now;
    this.S.fert--;
    if (!this.S.fert) this.fertMode = false;
    if (!quiet) {
      this.sfx('water');
      this.onFarmerAction('water', i);
      this.onToast('ใส่ปุ๋ยเร่งโต +50% แล้ว!', this.art.g?.potion);
    }
    return true;
  }

  public handlePlotTap(i: number) {
    const pl = this.S.plots[i];
    const now = Date.now();
    if (this.tapMode === 'fert' || this.fertMode) {
      if (this.useFert(i)) this.commit();
      return;
    }
    if (this.tapMode === 'harvest' || (this.tapMode === 'auto' && this.ripe(pl, now))) {
      if (this.harvest(i)) this.commit();
      return;
    }
    if (this.tapMode === 'water' || (this.tapMode === 'auto' && pl && !pl.w)) {
      if (this.water(i)) this.commit();
      return;
    }
    if (!pl && (this.tapMode === 'auto' || this.tapMode === 'plant')) {
      if (this.plant(i)) this.commit();
      return;
    }
    if (pl) {
      const c = this.cat.crops[pl.c];
      const leftSec = Math.max(1, Math.ceil(this.timeLeft(pl, now) / 1000));
      this.onToast(`${c.name} · เหลืออีก ${leftSec} วินาที`, c.img);
    }
  }

  public plantAll() {
    let n = 0;
    for (let i = 0; i < this.S.plots.length; i++) if (!this.S.plots[i] && this.plant(i, this.S.sel, true)) n++;
    if (n) {
      this.sfx('plant');
      this.onFarmerAction('plant', 0);
      this.onToast(`หว่าน${this.cat.crops[this.S.sel].name} ${n} แปลง`, this.cat.crops[this.S.sel].img);
      this.commit();
    } else {
      this.sfx('no');
      this.onToast('ไม่มีแปลงว่างหรือเหรียญไม่พอ');
    }
  }

  public waterAll() {
    let n = 0;
    for (let i = 0; i < this.S.plots.length; i++) if (this.water(i, true)) n++;
    if (n) {
      this.sfx('water');
      this.onFarmerAction('water', 0);
      this.onToast(`รดน้ำทั้งหมด ${n} แปลง`, this.art.w?.drop);
      this.commit();
    } else {
      this.onToast('ทุกแปลงรดน้ำเรียบร้อยแล้ว');
    }
  }

  public harvestAll() {
    let n = 0;
    for (let i = 0; i < this.S.plots.length; i++) n += this.harvest(i, true);
    if (n) {
      this.sfx('harvest');
      this.onFarmerAction('harvest', 0);
      this.onToast(`เก็บเกี่ยวผลผลิตได้ ${n} ชิ้น!`, this.art.t?.wheelbarrow);
      this.commit();
    } else {
      this.onToast('ยังไม่มีผักสุกพร้อมเก็บ');
    }
  }

  public buyPlot(): boolean {
    if (this.S.plots.length >= MAX_PLOTS) return false;
    const price = this.plotPrice(this.S.plots.length);
    if (this.S.coins < price) {
      this.sfx('no');
      this.onToast(`ต้องใช้ ${price.toLocaleString()} เหรียญเพื่อขยายแปลงใหม่`);
      return false;
    }
    this.S.coins -= price;
    this.S.plots.push(null);
    this.sfx('coin');
    this.onToast(`เปิดแปลงผักที่ ${this.S.plots.length} สำเร็จ!`, this.art.v?.plot_full);
    this.commit();
    return true;
  }

  public handlePetTap(petId: number) {
    const ani = this.cat.animals[petId];
    if (!ani) return;
    playPetSound(speciesOf(ani.name), this.S.sound);
    const now = Date.now();
    const readyAt = this.S.pets[petId] || 0;
    if (now >= readyAt) {
      const pb = this.petBuffs();
      const bond = getPetBondLevel(this.S, petId);
      const reward = Math.round(ani.drop * (1 + pb.petDropPct / 100) * bond.mult);
      this.S.coins += reward;
      this.S.pets[petId] = now + ani.period * 1000;
      this.bump('pet', 1);
      this.sfx('coin');
      this.onToast(`${ani.name} ให้ของฝาก +${reward.toLocaleString()} เหรียญ!`, ani.img);
      this.commit();
      return;
    }
    const bonded = petBondTap(
      this.S,
      petId,
      ani.name,
      this.onToast,
      ani.img,
      (detail) => {
        if (this.acct) {
          this.api('POST', '/farm/action', { kind: 'pet_bond', detail, coinsDelta: 0, xpDelta: 5 }).catch(() => {});
        }
      },
    );
    if (bonded) {
      this.addXP(5);
      this.commit();
    } else {
      const sec = Math.max(1, Math.ceil((readyAt - now) / 1000));
      this.onToast(`${ani.name} (Lv.${getPetBondLevel(this.S, petId).level}) · รอของฝากอีก ${sec} วิ`, ani.img);
    }
  }

  public openDailyChest() {
    if (this.S.daily === this.today()) {
      this.onToast('วันนี้รับกล่องของขวัญประจำวันไปแล้ว');
      return;
    }
    this.S.daily = this.today();
    const coins = 80 + this.S.level * 30;
    const fert = 2;
    this.S.coins += coins;
    this.S.fert += fert;
    this.addXP(15 + this.S.level * 3);
    this.sfx('level');
    this.onToast(`เปิดของขวัญประจำวัน: +${coins.toLocaleString()} เหรียญ & ปุ๋ย +${fert}!`, this.art.g?.chest);
    this.commit();
  }

  public handleMoleTap() {
    playPestHitSound(this.S.sound);
    const coins = 25 + this.S.level * 8;
    const fert = Math.random() < 0.45 ? 1 : 0;
    const xp = 10 + Math.floor(this.S.level * 1.5);
    this.S.coins += coins;
    this.S.fert += fert;
    this.addXP(xp);
    if (this.acct) {
      this.api('POST', '/farm/action', { kind: 'pest_hit', detail: 'mole', coinsDelta: coins, xpDelta: xp }).catch(() => {});
    }
    this.onToast(`ไล่ตัวตุ่นสำเร็จ! +${coins} เหรียญ${fert ? ' · ปุ๋ย +1' : ''} · +${xp} XP`, this.art.g?.coin);
    this.commit();
  }

  /* ---- Orders & Missions ---- */
  public slotCount = () => 3 + (this.S.level >= 8 ? 1 : 0) + (this.S.level >= 16 ? 1 : 0);

  public makeOrder() {
    const pool = this.cat.crops.filter((c) => c.lvl <= this.S.level);
    const count = Math.min(pool.length, 1 + Math.floor(Math.random() * (this.S.level < 3 ? 1 : this.S.level < 8 ? 2 : 3)));
    const bag = pool.slice();
    const items: { k: string; q: number }[] = [];
    for (let n = 0; n < count; n++) {
      const idx = Math.floor(Math.random() * bag.length);
      const c = bag.splice(idx, 1)[0];
      items.push({ k: c.key, q: Math.max(1, Math.min(7, Math.round(2 + Math.random() * 4))) });
    }
    const reward = Math.round(items.reduce((a, it) => a + (this.cat.goods[it.k]?.sell || 10) * it.q, 0) * ORDER_PAY);
    const xp = Math.round(items.reduce((a, it) => a + (this.cat.goods[it.k]?.xp || 4) * it.q, 0) * 0.6) + 4;
    const who = Math.floor(Math.random() * PEOPLE.length);
    return { who, items, reward, xp };
  }

  public fillSlots(now: number): boolean {
    let changed = false;
    for (let i = 0; i < this.slotCount(); i++) {
      if (!this.S.orders[i] && now >= (this.S.slotAt[i] || 0)) {
        this.S.orders[i] = this.makeOrder();
        changed = true;
      }
    }
    return changed;
  }

  public orderPay(o: any): number {
    const pb = this.petBuffs();
    const lo = getLiveOpsCached();
    const mult = (1 + (0.05 * this.S.house + pb.orderBonusPct + getMyGuildBuffPct()) / 100) * (lo ? lo.coinMult : 1);
    return Math.round(o.reward * mult);
  }

  public canFillOrder = (o: any) => o && o.items.every((i: any) => (this.S.inv[i.k] || 0) >= i.q);

  public fillOrder(idx: number) {
    const o = this.S.orders[idx];
    if (!o || !this.canFillOrder(o)) return;
    for (const it of o.items) {
      this.S.inv[it.k] -= it.q;
      if (this.S.inv[it.k] <= 0) delete this.S.inv[it.k];
    }
    const pay = this.orderPay(o);
    this.S.coins += pay;
    this.bump('orders', 1);
    this.bump('earn', pay);
    this.addXP(o.xp || 6);
    this.S.orders[idx] = null;
    this.S.slotAt[idx] = Date.now() + 8000;
    this.sfx('coin');
    this.onToast(`ส่งออเดอร์สำเร็จ! +${pay.toLocaleString()} เหรียญ`, this.art.g?.coin);
    this.commit();
  }

  public skipOrder(idx: number) {
    this.S.orders[idx] = null;
    this.S.slotAt[idx] = Date.now() + 12000;
    this.sfx('tap');
    this.commit();
  }

  public sellGood(key: string, qty: number) {
    const have = this.S.inv[key] || 0;
    const g = this.cat.goods[key];
    if (!g || have < qty) return;
    const lo = getLiveOpsCached();
    const rate = 1 + 0.04 * this.gearTier('wheelbarrow');
    const coins = Math.round(g.sell * qty * rate * (lo ? lo.coinMult : 1));
    this.S.inv[key] -= qty;
    if (this.S.inv[key] <= 0) delete this.S.inv[key];
    this.S.coins += coins;
    this.bump('earn', coins);
    this.sfx('coin');
    this.onToast(`ขาย ${g.name} x${qty} รับ ${coins.toLocaleString()} เหรียญ`, g.img);
    this.commit();
  }

  /* ---- Missions ---- */
  public ensureMissions() {
    if (this.S.missions && this.S.missions.day === this.today()) return;
    const quick = this.cat.crops.filter((c) => c.lvl <= this.S.level && c.grow <= 150).slice(-6);
    const pick = quick[Math.floor(Math.random() * quick.length)] || this.cat.crops[0];
    this.S.missions = {
      day: this.today(),
      bonus: false,
      list: [
        { type: 'harvest', key: null, goal: 12, n: 0, got: false },
        { type: 'crop', key: pick.id, goal: 6, n: 0, got: false },
        { type: 'water', key: null, goal: 8, n: 0, got: false },
      ],
    };
  }

  public claimMission(i: number) {
    const m = this.S.missions?.list?.[i];
    if (!m || m.got || m.n < m.goal) return;
    m.got = true;
    const coins = Math.round((50 + 20 * this.S.level) / 10) * 10;
    const xp = 15 + 6 * this.S.level;
    this.S.coins += coins;
    this.S.stats.missions++;
    this.addSeasonPts(20);
    this.addXP(xp);
    this.sfx('coin');
    this.onToast(`รับรางวัลภารกิจ +${coins} เหรียญ · +${xp} XP`, this.art.ic?.scroll);
    this.commit();
  }

  /* ---- Quick Expeditions (Forest / Mine / Fishing / Orchard) ---- */
  public quickForage() {
    const wList = this.cat.wild;
    const totalW = wList.reduce((a, w) => a + w.weight, 0);
    let r = Math.random() * totalW;
    let chosen = wList[0];
    for (const w of wList) {
      r -= w.weight;
      if (r <= 0) {
        chosen = w;
        break;
      }
    }
    this.S.inv[chosen.key] = (this.S.inv[chosen.key] || 0) + 1;
    this.S.seen[chosen.key] = (this.S.seen[chosen.key] || 0) + 1;
    this.bump('forage', 1);
    this.addXP(chosen.xp);
    this.sfx('harvest');
    this.onToast(`เก็บของป่าได้ ${chosen.name}!`, chosen.img);
    this.commit();
  }

  public quickMine() {
    const totalW = ORE_WEIGHTS.reduce((a, b) => a + b, 0);
    let r = Math.random() * totalW;
    let idx = 0;
    for (let i = 0; i < ORE_WEIGHTS.length; i++) {
      r -= ORE_WEIGHTS[i];
      if (r <= 0) {
        idx = i;
        break;
      }
    }
    const qty = 1 + Math.floor(this.gearTier('pick') / 2);
    this.S.x5.ore[idx] = (this.S.x5.ore[idx] || 0) + qty;
    this.bump('mine', qty);
    this.addXP(8 + idx * 5);
    this.sfx('harvest');
    this.onToast(`ขุดได้ ${ORE_NAMES[idx]} x${qty}!`, this.art.ore?.[idx]);
    this.commit();
  }

  public quickFish() {
    if (this.S.bait <= 0) {
      this.sfx('no');
      this.onToast('เหยื่อหมดแล้ว กดซื้อเหยื่อก่อนตกปลา');
      return;
    }
    this.S.bait--;
    const fList = this.cat.fish;
    const totalW = fList.reduce((a, f) => a + f.weight, 0);
    let r = Math.random() * totalW;
    let chosen = fList[0];
    for (const f of fList) {
      r -= f.weight;
      if (r <= 0) {
        chosen = f;
        break;
      }
    }
    this.S.inv[chosen.key] = (this.S.inv[chosen.key] || 0) + 1;
    this.S.seen[chosen.key] = (this.S.seen[chosen.key] || 0) + 1;
    this.bump('fish', 1);
    this.addXP(chosen.xp);
    this.sfx('water');
    this.onToast(`ตกได้ ${chosen.name}!`, chosen.img);
    this.commit();
  }

  public quickHarvestOrchard() {
    const unlocked = this.cat.fruits.filter((f) => f.lvl <= Math.max(4, this.S.level));
    const f = unlocked[Math.floor(Math.random() * unlocked.length)] || this.cat.fruits[0];
    this.S.inv[f.key] = (this.S.inv[f.key] || 0) + 2;
    this.S.seen[f.key] = (this.S.seen[f.key] || 0) + 2;
    this.bump('fruit', 2);
    this.addXP(f.xp);
    this.sfx('harvest');
    this.onToast(`เก็บผลไม้ ${f.name} x2!`, f.img);
    this.commit();
  }

  /* ---- Simulation Tick ---- */
  private lastRobotAt = 0;
  public tick() {
    const now = Date.now();
    if (now >= this.S.weather.until) {
      const entries = Object.entries(WEATHER_DEFS);
      let r = Math.random() * entries.reduce((a, [, w]) => a + w.weight, 0);
      let nextK = 'sunny';
      for (const [k, w] of entries) {
        r -= w.weight;
        if (r <= 0) {
          nextK = k;
          break;
        }
      }
      this.S.weather = { k: nextK, until: now + 60000 + Math.floor(Math.random() * 45000) };
      if (WEATHER_DEFS[nextK]?.wet) {
        for (const pl of this.S.plots) {
          if (pl && !pl.w) {
            pl.p = this.prog(pl, now);
            pl.t = now;
            pl.w = true;
          }
        }
      }
      this.onChange();
    }

    if (this.fillSlots(now)) this.onChange();

    // Helper Robot cycle
    if (this.S.up.robot && this.S.robotOn && now - this.lastRobotAt > 1800) {
      this.lastRobotAt = now;
      let worked = false;
      for (let i = 0; i < this.S.plots.length; i++) {
        const pl = this.S.plots[i];
        if (pl && this.ripe(pl, now)) {
          this.harvest(i, true);
          worked = true;
          break;
        }
        if (pl && !pl.w) {
          this.water(i, true);
          worked = true;
          break;
        }
      }
      if (!worked) {
        for (const pidStr of Object.keys(this.S.pets)) {
          const pid = Number(pidStr);
          if (now >= (this.S.pets[pid] || 0)) {
            const ani = this.cat.animals[pid];
            if (ani) {
              this.S.coins += ani.drop;
              this.S.pets[pid] = now + ani.period * 1000;
              worked = true;
              break;
            }
          }
        }
      }
      if (worked) this.commit();
    }
  }

  /* ---- Server API & Cloud Sync ---- */
  public commit() {
    this.S.savedAt = Date.now();
    this.saveLocal();
    this.onChange();
    this.scheduleCloudSave(3500);
  }

  public async api(method: string, path: string, body?: unknown) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 9000);
    try {
      const res = await fetch('/api' + path, {
        method,
        signal: ctl.signal,
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(this.acct ? { Authorization: 'Bearer ' + this.acct.token } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 401 && this.acct) {
        this.setAccount(null);
      }
      if (!res.ok) {
        throw Object.assign(new Error(data?.error || 'เซิร์ฟเวอร์ตอบกลับผิดปกติ'), {
          code: res.status,
          serverData: data?.data,
          serverVersion: data?.version,
        });
      }
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  public setAccount(a: AccountInfo | null) {
    this.acct = a;
    if (a?.token) {
      realtime.connect(a.token);
      try {
        localStorage.setItem(OWNER_KEY, a.id);
      } catch {
        // ignore
      }
    } else {
      realtime.disconnect();
    }
    this.onChange();
  }

  public async initSession() {
    try {
      const s = await this.api('GET', '/auth/session');
      if (s?.token && s?.id) {
        this.setAccount({ token: s.token, id: String(s.id), user: String(s.user || '') });
        await this.pullCloudSave();
      }
    } catch {
      // Guest / offline mode
    }
  }

  public async pullCloudSave() {
    if (!this.acct) return;
    try {
      const d = await this.api('GET', '/save');
      if (d && typeof d.version === 'number') this.cloudVersion = d.version;
      if (d?.data) {
        const remote = this.normalize(d.data);
        if (remote && (remote.savedAt > this.S.savedAt || !localStorage.getItem(OWNER_KEY))) {
          this.S = remote;
          this.cloudSeen = remote.savedAt;
          this.saveLocal();
          this.onChange();
        }
      }
      if (Array.isArray(d?.bonuses) && d.bonuses.length) {
        const ids: any[] = [];
        for (const b of d.bonuses) {
          if (!b?.id) continue;
          ids.push(b.id);
          if (b.kind === 'friend_water') {
            this.S.coins += Number(b.payload?.coins) || 0;
            this.S.fert += Number(b.payload?.fert) || 0;
            this.onToast(`${b.payload?.fromName || 'เพื่อน'} มาช่วยรดน้ำ!`, this.art.w?.drop);
          } else if (b.kind === 'market_sold') {
            this.S.coins += Number(b.payload?.coins) || 0;
            this.onToast(`${b.payload?.buyerName || 'เพื่อนบ้าน'} ซื้อสินค้า +${b.payload?.coins} เหรียญ!`, this.art.g?.coin);
          }
        }
        if (ids.length) this.api('POST', '/bonuses/ack', { ids }).catch(() => {});
        this.saveLocal();
      }
      await this.syncProfile();
    } catch {
      // ignore offline
    }
  }

  public async syncProfile() {
    if (!this.acct) return;
    try {
      await this.api('PUT', '/profile', {
        look: {
          name: this.S.me.name,
          av: this.S.me.av,
          frame: this.S.me.frame,
          plate: this.S.me.plate,
          title: this.S.me.title,
        },
        stats: {
          harvest: this.S.stats.harvest || 0,
          orders: this.S.stats.orders || 0,
          earn: this.S.stats.earn || 0,
          plots: this.S.plots.length,
          pets: Object.keys(this.S.pets).length,
          veg: Object.keys(this.S.seen).filter((k) => /^\d+$/.test(k)).length,
        },
        level: this.S.level,
        season: this.S.x5.soc.season,
        past: [],
      });
    } catch {
      // ignore
    }
  }

  private scheduleCloudSave(delay: number) {
    if (!this.acct) return;
    this.cloudDirty = true;
    clearTimeout(this.cloudTimer);
    this.cloudTimer = window.setTimeout(() => this.flushCloudSave(), delay);
  }

  public async flushCloudSave() {
    clearTimeout(this.cloudTimer);
    if (!this.acct || !this.cloudDirty || this.cloudBusy) return;
    this.cloudBusy = true;
    this.cloudDirty = false;
    try {
      const res = await this.api('PUT', '/save', { data: this.S, expectedVersion: this.cloudVersion });
      if (typeof res?.version === 'number') this.cloudVersion = res.version;
      this.cloudSeen = this.S.savedAt;
      void this.cloudSeen;
      await this.syncProfile();
    } catch (e: any) {
      if (e?.code === 409 && e?.serverData) {
        this.cloudVersion = e.serverVersion || this.cloudVersion;
        const merged = this.normalize(e.serverData);
        if (merged) {
          this.S = merged;
          this.saveLocal();
          this.onChange();
        }
      }
    } finally {
      this.cloudBusy = false;
    }
  }
}
