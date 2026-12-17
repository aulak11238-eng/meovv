export function initLegacyGame(ART, bridgeArg) {
const BRIDGE = bridgeArg || {};

/* ================= data ================= */
const VEG_NAMES = ['แครอท','มะเขือเทศ','บรอกโคลี','ผักโขม','กะหล่ำปลี','มะเขือม่วง','พริกหวานแดง','พริกหวานเหลือง','แตงกวา','มันฝรั่ง',
  'หอมหัวใหญ่','กระเทียม','พริกชี้ฟ้า','ถั่วลันเตา','ข้าวโพด','ผักกาดแก้ว','หัวไชเท้า','แรดิช','ต้นหอม','กระเทียมต้น',
  'ขึ้นฉ่าย','กะหล่ำดอก','หน่อไม้ฝรั่ง','พริกหยวก','ฟักทอง','ซูกินี','กะหล่ำปม','เทอร์นิป','ผักกาดหอม','กวางตุ้งฮ่องเต้',
  'มันเทศม่วง','เผือก','มันเทศ','รากบัว','หน่อไม้','ขิง','ขมิ้น','ข่า','ตะไคร้','หอมแดง',
  'อาร์ติโชก','พาร์สลีย์','ผักชีลาว','โหระพา','สะระแหน่','ผักชี','โรสแมรี่','เสจ','คะน้าใบหยิก','ผักกาดขาว'];

// sprite numbers in unlock order
const CROP_ORDER = [17,18,28,45,0,44,43,29,3,8,38,1,12,39,4,49,13,16,9,10,11,20,23,5,14,15,48,41,42,2,21,27,26,25,6,7,19,35,37,36,32,30,31,33,34,46,47,22,40,24];

const CROPS = CROP_ORDER.map((s, k) => {
  const grow = Math.round(8 * Math.pow(1.115, k));
  const profit = Math.max(5, Math.round(0.4 * (1 + 0.07 * k) * grow));
  const cost = Math.max(2, Math.round(profit * 0.4));
  return { id:k, name:VEG_NAMES[s], img:ART.veg[s], grow, cost, sell:cost + profit,
    xp:Math.max(3, Math.round(1.3 * Math.pow(grow, 0.62))), lvl:k < 3 ? 1 : 2 + Math.floor((k - 3) * 28 / 46) };
});

// [sprite, name] cheapest first
const ANIMALS = [[29,'ไก่'],[31,'เป็ด'],[3,'แมว'],[4,'หมา'],[39,'กบ'],[30,'ไก่โต้ง'],[32,'ห่าน'],[37,'นกกระจอก'],[36,'นกพิราบ'],[41,'เต่า'],
  [16,'แกะ'],[17,'แพะ'],[40,'คางคก'],[42,'เต่าบก'],[15,'วัว'],[38,'อีกา'],[35,'ไก่งวง'],[21,'ลา'],[20,'ม้า'],[44,'จิ้งจก'],
  [43,'งู'],[33,'หงส์'],[27,'นกฮูก'],[23,'อัลปาก้า'],[18,'กวาง'],[19,'เรนเดียร์'],[26,'เพนกวิน'],[25,'โคอาล่า'],[6,'จิ้งจอก'],[7,'แพนด้าแดง'],
  [5,'ฮัสกี้'],[24,'จิงโจ้'],[22,'อูฐ'],[45,'กิ้งก่าคาเมเลียน'],[34,'นกยูง'],[28,'นกอินทรี'],[9,'แพนด้า'],[8,'หมีน้ำตาล'],[12,'ม้าลาย'],[46,'จระเข้'],
  [2,'เสือดาว'],[13,'แรด'],[14,'ฮิปโป'],[11,'ยีราฟ'],[10,'ช้าง'],[1,'เสือ'],[0,'สิงโต']]
  .map(([s, name], i) => {
    const price = Math.round(220 * Math.pow(1.14, i) / 10) * 10;
    return { id:i, name, img:ART.animals[s], price, lvl:1 + Math.floor(i / 2), drop:Math.max(6, Math.round(price * 0.035)), period:75 + (i % 5) * 15 };
  });

const PEOPLE = ['น้องนักเรียน','น้องนักเรียน','พี่ออฟฟิศ','พี่สาวออฟฟิศ','พี่เสื้อขาว','พี่สาวชุดชมพู','พี่ฮู้ดเขียว','น้องฮู้ดเหลือง','พี่ช่าง','พี่ช่างสาว',
  'เชฟ','เชฟสาว','คุณหมอ','คุณหมอ','พี่พยาบาล','พี่ผู้ช่วยพยาบาล','คุณตำรวจ','ตำรวจหญิง','พี่ดับเพลิง','ดับเพลิงสาว',
  'พี่ทหาร','ทหารหญิง','วิศวกร','วิศวกรสาว','คุณตา','คุณยาย','ลุงชาวนา','ป้าชาวสวน','คนสวน','คนสวนสาว',
  'คุณครู','คุณครู','พี่หูฟัง','สาวหูฟัง','หนุ่มแว่นดำ','สาวแว่นดำ','นักดนตรี','นักดนตรีสาว','นักบาส','เชียร์ลีดเดอร์',
  'หนุ่มชุดจีน','สาวกิโมโน','นักคาราเต้','นักคาราเต้สาว','ลูกเสือ','เนตรนารี','กัปตันเรือ','กะลาสีสาว','นักบิน','แอร์โฮสเตส'];
const isFemale = i => i % 2 === 1 || i === 14;

const UPGRADES = [
  { id:'hose', name:'สายยางรดน้ำ', desc:'ใช้ปุ่มรดน้ำทุกแปลงในครั้งเดียว', price:300, img:ART.t.hose },
  { id:'wheelbarrow', name:'รถเข็นเก็บผัก', desc:'ใช้ปุ่มเก็บเกี่ยวทุกแปลงในครั้งเดียว', price:600, img:ART.t.wheelbarrow },
  { id:'trowel', name:'พลั่วหว่านเมล็ด', desc:'ใช้ปุ่มหว่านเมล็ดเต็มทุกแปลงว่าง', price:1200, img:ART.t.trowel },
  { id:'fork', name:'ส้อมพรวนดิน', desc:'มีโอกาส 20% ได้ผลผลิตสองเท่า', price:3000, img:ART.t.fork },
  { id:'rake', name:'คราดปรับหน้าดิน', desc:'ผักที่ปลูกหลังจากนี้โตเร็วขึ้น 10%', price:6000, img:ART.t.rake },
  { id:'robot', name:'หุ่นยนต์ผู้ช่วย', desc:'รดน้ำ เก็บเกี่ยว ปลูกซ้ำ และเก็บของฝากสัตว์ให้เอง', price:12000, lvl:6, img:ART.robot[3] },
];

const HOUSES = [
  { name:'บ้านหลังคาเหลือง', price:0, img:ART.v.house_yellow },
  { name:'บ้านหลังคาฟ้า', price:1200, img:ART.v.house_blue },
  { name:'บ้านหลังคาเขียว', price:4000, img:ART.v.house_green },
  { name:'บ้านหลังคาแดง', price:10000, img:ART.v.house_red },
  { name:'บ้านหลังคาม่วง', price:24000, img:ART.v.house_purple },
];

// x / y = where the item's base sits in the yard (%), h = height (% of yard)
const DECOR = [
  { id:'sign', name:'ป้ายบอกทาง', price:120, img:ART.v.sign, x:31, y:57, h:23 },
  { id:'flowerpot', name:'กระถางดอกไม้', price:180, img:ART.v.flowerpot, x:39, y:55, h:17 },
  { id:'mailbox', name:'ตู้จดหมาย', price:250, img:ART.v.mailbox, x:47, y:56, h:21 },
  { id:'haybale', name:'กองฟาง', price:300, img:ART.v.haybale, x:56, y:56, h:20 },
  { id:'lamp', name:'เสาโคมไฟ', price:350, img:ART.v.lamp, x:64, y:58, h:30 },
  { id:'bench', name:'ม้านั่งไม้', price:450, img:ART.v.bench, x:34, y:77, h:16 },
  { id:'chair', name:'เก้าอี้ผ้าใบ', price:550, img:ART.v.beachchair, x:76, y:80, h:20 },
  { id:'umbrella', name:'ร่มสนาม', price:700, img:ART.v.umbrella, x:71, y:75, h:27 },
  { id:'picnic', name:'โต๊ะปิกนิก', price:850, img:ART.v.picnic, x:45, y:78, h:21 },
  { id:'flowerbox', name:'กระบะดอกไม้', price:950, img:ART.v.flowerbox, x:44, y:99, h:14 },
  { id:'apple', name:'ต้นแอปเปิล', price:1500, img:ART.v.tree_apple, x:30, y:99, h:38 },
  { id:'well', name:'บ่อน้ำ', price:2000, img:ART.v.well, x:76, y:57, h:34 },
  { id:'palm', name:'ต้นปาล์ม', price:2500, img:ART.v.palm, x:80, y:99, h:44 },
  { id:'stall', name:'แผงขายผัก', price:3500, img:ART.v.stall, x:68, y:99, h:30 },
  { id:'fountain', name:'น้ำพุ', price:8000, img:ART.fountain, x:57, y:88, h:30 },
];

const WEATHER = {
  sunny:{ name:'แดดดี', img:ART.w.sunny, weight:45 },
  partly:{ name:'มีเมฆ', img:ART.w.partly, weight:24 },
  cloudy:{ name:'ครึ้ม', img:ART.w.cloudy, weight:14 },
  rain:{ name:'ฝนตก', img:ART.w.rain, weight:13, wet:true },
  storm:{ name:'พายุฝน', img:ART.w.storm, weight:4, wet:true },
};

const SAVE_KEY = 'pixel-veg-garden:v1';
const ORDER_PAY = 1.3, WINTER_PAY = 1.7; // how much more than the market an order pays
const START_PLOTS = 6, MAX_PLOTS = 24;

/* ================= helpers ================= */
const $ = s => document.querySelector(s);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const img = (src, cls, alt = '') => { const n = el('img', cls); n.src = src; n.alt = alt; return n; };
const btn = (label, cls, onClick) => { const b = el('button', cls, label); b.type = 'button'; if (onClick) b.addEventListener('click', onClick); return b; };
const money = n => { const s = el('span', 'money'); s.append(img(ART.g.coin), document.createTextNode(fmt(n))); return s; };
const fmt = n => Math.floor(n).toLocaleString('en-US');
const rand = n => Math.floor(Math.random() * n);
// countdown, shown as m:ss
const fmtTime = ms => {
  const s = Math.max(1, Math.ceil(ms / 1000));
  if (s < 3600) return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  return Math.floor(s / 3600) + ' ชม. ' + Math.floor(s % 3600 / 60) + ' นาที';
};
// how long something takes, in words
const fmtSpan = s => s < 60 ? s + ' วินาที' : Math.floor(s / 60) + ' นาที' + (s % 60 ? ' ' + s % 60 + ' วิ' : '');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = window.matchMedia('(min-width: 960px)');
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : darkQuery.matches; };

/* ================= state ================= */
let S;
let fertMode = false;

function freshState() {
  return { v:1, savedAt:0, coins:60, xp:0, level:1, plots:Array(START_PLOTS).fill(null), inv:{}, seen:{}, sel:0,
    up:{}, house:0, decor:{}, pets:{}, fert:3, orders:[], slotAt:[], robotOn:true, daily:'',
    weather:{ k:'sunny', until:Date.now() + 75000 }, sound:true, mile:0,
    stats:Object.fromEntries(STAT_KEYS.map(k => [k, 0])), ...freshExt() };
}

// Accept only well-formed saved data.
function normalize(d) {
  if (!d || typeof d !== 'object' || d.v !== 1) return null;
  const s = freshState();
  const num = (x, def) => Number.isFinite(x) ? x : def;
  const whole = (x, def) => Math.max(0, Math.floor(num(x, def)));
  s.savedAt = num(d.savedAt, 0);
  s.coins = whole(d.coins, 60);
  s.xp = whole(d.xp, 0);
  s.level = Math.max(1, whole(d.level, 1));
  if (Array.isArray(d.plots)) {
    s.plots = d.plots.slice(0, MAX_PLOTS).map(p => (p && CROPS[p.c] && Number.isFinite(p.g) && p.g > 0)
      ? { c:Number(p.c), p:num(p.p, 0), t:num(p.t, Date.now()), w:!!p.w, m:!!p.m, g:p.g } : null);
  }
  while (s.plots.length < START_PLOTS) s.plots.push(null);
  for (const k in d.inv || {}) if (GOODS[k] && d.inv[k] > 0) s.inv[k] = whole(d.inv[k], 0);
  for (const k in d.seen || {}) if (GOODS[k] && d.seen[k] > 0) s.seen[k] = whole(d.seen[k], 0);
  s.sel = CROPS[d.sel] && CROPS[d.sel].lvl <= s.level ? Number(d.sel) : 0;
  for (const u of UPGRADES) if (d.up && d.up[u.id]) s.up[u.id] = true;
  s.house = Math.min(HOUSES.length - 1, whole(d.house, 0));
  for (const x of DECOR) if (d.decor && d.decor[x.id]) s.decor[x.id] = true;
  for (const k in d.pets || {}) if (ANIMALS[k]) s.pets[k] = num(d.pets[k], 0);
  s.fert = whole(d.fert, 3);
  s.orders = (Array.isArray(d.orders) ? d.orders : []).slice(0, 5).map(validOrder);
  s.slotAt = (Array.isArray(d.slotAt) ? d.slotAt : []).slice(0, 5).map(x => num(x, 0));
  s.robotOn = d.robotOn !== false;
  s.daily = typeof d.daily === 'string' ? d.daily : '';
  if (d.weather && WEATHER[d.weather.k]) s.weather = { k:d.weather.k, until:num(d.weather.until, 0) };
  s.sound = d.sound !== false;
  s.mile = whole(d.mile, 0);
  normalizeExt(d, s);
  return s;
}

function saveLocal() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* private window */ }
  saveTownBackup();
  saveMeBackup();
  saveX5Backup();
}

/* ---- cloud save (private to each signed-in viewer) ---- */
// seen = savedAt of the newest save this page has read from or written to the account
const cloud = { ref:null, ready:false, off:false, loading:false, busy:false, dirty:false, retried:false, seen:0, version:0, timer:0, due:0 };
const transient = e => !!e && (e.code === 'unavailable' || e.code === 'resource_exhausted');
async function readCloud() {
  let snap;
  try { snap = await cloud.ref.get(); }
  catch (e) {
    if (!transient(e)) throw e;
    await new Promise(done => setTimeout(done, 1500 + rand(1500)));
    snap = await cloud.ref.get();
  }
  if (!snap.exists) return null;
  const raw = JSON.parse(JSON.stringify(snap.data()));
  const data = normalize(raw);
  if (typeof snap.version === 'number') cloud.version = snap.version;
  if (Array.isArray(snap.bonuses) && snap.bonuses.length) applyPendingBonuses(snap.bonuses);
  return data ? { data, legacy:raw.ext !== 2, noTown:!raw.town, noMe:!raw.me, noX5:!raw.x5 } : null;
}
function applyPendingBonuses(bonuses) {
  const ackIds = [];
  for (const b of bonuses) {
    if (!b || !b.id) continue;
    ackIds.push(b.id);
    const p = b.payload || {};
    if (b.kind === 'friend_water') {
      if (p.coins) S.coins += Number(p.coins) || 0;
      if (p.fert) S.fert += Number(p.fert) || 0;
      toast((p.fromName || 'เพื่อน') + ' มาช่วยรดน้ำฟาร์ม! +' + (p.coins || 0) + ' เหรียญ, ปุ๋ย +' + (p.fert || 0), ART.w.drop);
    } else if (b.kind === 'market_sold') {
      if (p.coins) S.coins += Number(p.coins) || 0;
      toast((p.buyerName || 'เพื่อนบ้าน') + ' ซื้อ ' + (p.itemName || 'สินค้า') + ' x' + (p.qty || 1) + ' +' + fmt(p.coins || 0) + ' เหรียญ!', ART.g.coin);
    }
  }
  if (ackIds.length && NET_ON && acct) {
    call('POST', '/bonuses/ack', { ids: ackIds }).catch(() => {});
  }
}
function adopt(remote) {
  const next = remote.data;
  if (remote.legacy) carryExt(S, next);
  else {
    if (remote.noTown) carryTown(S, next);
    if (remote.noMe) carryMe(S, next);
    if (remote.noX5) carryX5(S, next);
  }
  const showTown = remote.legacy || (remote.noTown && !townStarted(S)), showMe = remote.legacy || (remote.noMe && !meStarted(S)), showX5 = remote.legacy || (remote.noX5 && !x5Started(S));
  const news = newsWanted || ((showTown || showMe || showX5) && !newsDone);
  if (remote.legacy) newsFromV1 = true;
  if (showTown) newsTown = true;
  if (showMe) newsMe = true;
  if (showX5) newsX5 = true;
  S = next;
  cloud.seen = next.savedAt;
  cloud.dirty = false;
  fertMode = orchardFert = false;
  roomSel = -1;
  townView = null;
  stopFishing();
  dialogQueue.length = 0;
  closeDialog();
  newsWanted = newsDone = false;
  awayLog = null;
  ensureMissions();
  const now = Date.now();
  if (S.lastActive) robotCatchUp(S.lastActive, now);
  S.lastActive = now;
  // write back straight away if the robot added something or the account copy lacks the newer fields
  if (awayLog || remote.legacy || (remote.noTown && townStarted(S)) || (remote.noMe && meStarted(S)) || (remote.noX5 && x5Started(S))) save(); else saveLocal();
  rebuild();
  if (news) queueNews();
  toast('โหลดฟาร์มที่บันทึกไว้แล้ว');
}
// how far a farm has got: used when a farm played without an account meets the one kept in the account
const farmProgress = s => s.level * 1e7 + s.stats.harvest;
// guest = this device's farm was never tied to an account, so the one with more progress is kept
async function initCloud(bootStamp, guest) {
  cloud.loading = true;
  try {
    let ref;
    if (NET_ON) {
      // on a real site the account lives on the server
      if (!acct) return;
      ref = serverFarmRef();
    } else {
      if (!window.claude || !window.claude.use) return;
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) return;
      const uid = await user.id();
      if (!uid) return;
      ref = db.doc('data/users/' + uid + '/farm');
    }
    cloud.ref = ref;
    const remote = await readCloud();
    cloud.ready = true;
    cloud.seen = remote ? remote.data.savedAt : 0;
    const take = !!remote && (guest ? farmProgress(remote.data) >= farmProgress(S) : remote.data.savedAt > bootStamp);
    if (take) adopt(remote);
    else if (guest || S.savedAt > cloud.seen) cloudSave(500);
  } catch (e) { cloud.off = true; }
  finally { cloud.loading = false; }
}
// back from another app or tab: if the farm was played elsewhere meanwhile, take that one
async function resumeCloud() {
  if (!cloud.ready || cloud.off || cloud.busy) return;
  cloud.busy = true; // nothing may be written until we know what is there
  try {
    const remote = await readCloud();
    if (remote && remote.data.savedAt > cloud.seen) adopt(remote);
  } catch (e) { /* keep playing from this device */ }
  cloud.busy = false;
  if (cloud.dirty) cloudSave(500);
}
function cloudSave(delay) {
  if (!cloud.ready || cloud.off) return;
  cloud.dirty = true;
  if (cloud.busy) return;
  const due = Date.now() + delay;
  if (cloud.timer && cloud.due <= due) return;
  clearTimeout(cloud.timer);
  cloud.due = due;
  cloud.timer = setTimeout(flushCloud, delay);
}
// leaving = the page is being hidden right now, so write what the player just did
async function flushCloud(leaving) {
  clearTimeout(cloud.timer);
  cloud.timer = 0;
  if (!cloud.ready || cloud.off || cloud.busy || !cloud.dirty) return;
  // a tab left in the background must not overwrite a farm being played elsewhere
  if (document.hidden && leaving !== true) return;
  cloud.busy = true;
  cloud.dirty = false;
  const data = JSON.parse(JSON.stringify(S));
  try {
    const res = await cloud.ref.set(data, cloud.version);
    if (res && typeof res.version === 'number') cloud.version = res.version;
    cloud.seen = data.savedAt;
    cloud.retried = false;
  } catch (e) {
    if (e && e.code === 409 && e.serverData) {
      cloud.version = e.serverVersion || cloud.version;
      const remoteData = normalize(e.serverData);
      if (remoteData) adopt({ data: remoteData, legacy: e.serverData.ext !== 2, noTown: !e.serverData.town, noMe: !e.serverData.me, noX5: !e.serverData.x5 });
    } else if (!transient(e)) cloud.off = true;
    else if (!cloud.retried) cloud.dirty = cloud.retried = true;
  }
  cloud.busy = false;
  if (cloud.dirty) cloudSave(8000 + rand(4000));
}
// real = progress the player made; only that bumps the timestamp used to pick the newest save
function save(real = true, delay = 4000) {
  const now = Date.now();
  // a long gap is left alone here so the next tick can account for it
  if (!S.lastActive || now - S.lastActive < 30000) S.lastActive = now;
  if (real) S.savedAt = now;
  saveLocal();
  if (real) cloudSave(delay);
}

/* ================= rules ================= */
const xpNeed = L => Math.round(18 * Math.pow(L, 1.6));
const slotCount = () => 3 + (S.level >= 8 ? 1 : 0) + (S.level >= 16 ? 1 : 0);
const plotPrice = n => Math.round(80 * Math.pow(1.33, n - START_PLOTS) / 10) * 10;
const fertPrice = () => 20 + 6 * S.level;
const isWet = () => !!WEATHER[S.weather.k].wet;
const prog = (pl, now) => Math.min(pl.g, pl.p + Math.max(0, now - pl.t) * (pl.w ? wetRate() : 1));
const ripe = (pl, now) => !!pl && prog(pl, now) >= pl.g;
const timeLeft = (pl, now) => (pl.g - prog(pl, now)) / (pl.w ? wetRate() : 1);
const canFill = o => o.items.every(i => (S.inv[i.k] || 0) >= i.q);
// one piece, one more with the fork now and then, one more with the village fountain now and then
const cropYield = () => 1 + (Math.random() < forkChance() ? 1 : 0) + (lucky() ? 1 : 0);
const petBuffs = () => (BRIDGE.getPetBuffs ? BRIDGE.getPetBuffs(S, ANIMALS) : { mutationBonus:0, growthSpeedPct:0, orderBonusPct:0, petDropPct:0, xpBonusPct:0, winterBonusPct:0 });
const liveOps = () => (BRIDGE.getLiveOps ? BRIDGE.getLiveOps() : null);
const guildBuffPct = () => (BRIDGE.getGuildBuffPct ? BRIDGE.getGuildBuffPct() : 0);
const orderPay = o => {
  const pb = petBuffs();
  const lo = liveOps();
  const mult = (1 + (0.05 * S.house + comfortBonus() + pb.orderBonusPct + guildBuffPct()) / 100) * (lo ? lo.coinMult : 1);
  return Math.round(o.reward * mult);
};

function plant(i, k, quiet) {
  const c = CROPS[k];
  if (S.plots[i] || !c || c.lvl > S.level) return false;
  const cost = seedCost(c);
  if (S.coins < cost) {
    if (!quiet) { sfx('no'); toast('เหรียญไม่พอสำหรับเมล็ด' + c.name); }
    return false;
  }
  S.coins -= cost;
  S.plots[i] = { c:k, p:0, t:Date.now(), w:isWet(), g:growMs(c) };
  bump('plant', 1);
  if (!quiet) { sfx('plant'); fxText(plotEls[i].b, '-' + fmt(cost), ART.g.coin); }
  return true;
}
function water(i) {
  const pl = S.plots[i], now = Date.now();
  if (!pl || pl.w || ripe(pl, now)) return false;
  pl.p = prog(pl, now); pl.t = now; pl.w = true;
  const pb = petBuffs();
  const lo = liveOps();
  const mutChance = 0.14 + pb.mutationBonus + (lo ? lo.mutationBonus : 0);
  if (!pl.m && isWet() && Math.random() < mutChance) {
    pl.m = true;
    fxText(plotEls[i] && plotEls[i].b, 'กลายพันธุ์ ★!', ART.g.gem);
    BRIDGE.playMutationChime && BRIDGE.playMutationChime(S.sound);
  }
  BRIDGE.onWater && BRIDGE.onWater(plotEls[i] && plotEls[i].b);
  return true;
}
function harvest(i, quiet) {
  const now = Date.now(), pl = S.plots[i];
  if (!ripe(pl, now)) return 0;
  const c = CROPS[pl.c];
  const n = cropYield();
  const mutated = !!pl.m;
  const first = !S.seen[c.id];
  S.inv[c.id] = (S.inv[c.id] || 0) + n;
  S.seen[c.id] = (S.seen[c.id] || 0) + n;
  S.stats.harvest += n;
  if (mutated) {
    const lo = liveOps();
    const bonus = Math.round(c.sell * 1.5 * n * (lo ? lo.coinMult : 1));
    S.coins += bonus;
    fxText(plotEls[i].b, 'กลายพันธุ์ ★ +' + fmt(bonus), ART.g.gem);
    if (!quiet) {
      toast('เก็บผักกลายพันธุ์ ★ ' + c.name + ' โบนัส +' + fmt(bonus) + ' เหรียญ!', c.img);
      BRIDGE.playMutationChime && BRIDGE.playMutationChime(S.sound);
    }
  }
  bump('harvest', n, c.id);
  S.plots[i] = null;
  fxText(plotEls[i].b, '+' + n, c.img);
  if (!quiet) sfx('harvest');
  if (first) { toast('ผักใหม่ในสมุด: ' + c.name, c.img); checkMilestone(); }
  const pb = petBuffs();
  const lo = liveOps();
  const xpGain = Math.round(c.xp * (mutated ? 2 : 1) * (1 + pb.xpBonusPct / 100) * (lo ? lo.xpMult : 1));
  addXP(xpGain);
  return n;
}
function checkMilestone() {
  const found = CROPS.filter(c => S.seen[c.key]).length;
  while (Math.floor(found / 10) > S.mile) {
    S.mile++;
    const reward = S.mile * 500;
    S.coins += reward;
    toast('สะสมผักครบ ' + S.mile * 10 + ' ชนิด รับ ' + fmt(reward) + ' เหรียญ', ART.g.gem);
  }
}
function addXP(n, quiet) {
  S.xp += n;
  while (S.xp >= xpNeed(S.level)) {
    S.xp -= xpNeed(S.level);
    S.level++;
    const L = S.level;
    if (!quiet) queueDialog(() => levelDialog(L));
  }
}
function useFert(i) {
  const pl = S.plots[i], now = Date.now();
  if (!pl || ripe(pl, now)) return false;
  if (S.fert <= 0) { toast('ปุ๋ยหมดแล้ว ซื้อเพิ่มได้ในร้านค้า', ART.g.potion); sfx('no'); return false; }
  pl.p = Math.min(pl.g, prog(pl, now) + pl.g * 0.5); pl.t = now;
  S.fert--;
  if (!S.fert) fertMode = false;
  sfx('water');
  fxText(plotEls[i].b, 'โตเร็วขึ้น', ART.g.potion);
  return true;
}
function buyPlot() {
  const price = plotPrice(S.plots.length);
  if (S.plots.length >= MAX_PLOTS) return;
  if (S.coins < price) { sfx('no'); toast('ต้องมี ' + fmt(price) + ' เหรียญเพื่อเปิดแปลงใหม่', ART.g.lock); return; }
  S.coins -= price;
  S.plots.push(null);
  sfx('coin');
  buildField();
  commit();
}

function pickWeather() {
  const list = Object.entries(WEATHER);
  let r = Math.random() * list.reduce((a, [, w]) => a + w.weight, 0);
  for (const [k, w] of list) { r -= w.weight; if (r <= 0) return k; }
  return 'sunny';
}

function makeOrder() {
  const pool = CROPS.filter(c => c.lvl <= S.level);
  const max = S.level < 3 ? 1 : S.level < 8 ? 2 : 3;
  const count = Math.min(pool.length, 1 + rand(max));
  const bag = pool.slice(), items = [];
  for (let n = 0; n < count; n++) {
    // newer crops show up a bit more often
    const weights = bag.map((c, i) => 1 + 2 * i / bag.length);
    let r = Math.random() * weights.reduce((a, b) => a + b, 0), j = 0;
    while (j < bag.length - 1 && (r -= weights[j]) > 0) j++;
    const c = bag.splice(j, 1)[0];
    items.push({ k:c.key, q:Math.max(1, Math.min(8, Math.round((2 + Math.random() * 5) * (1 - c.id / 65)))) });
  }
  // and a dish once the restaurant has made it
  const dishes = DISHES.filter(d => S.seen[d.key] && d.tier <= townLv('kitchen'));
  if (dishes.length && Math.random() < 0.25) {
    if (items.length >= 3) items.pop();
    items.push({ k:dishes[rand(dishes.length)].key, q:1 });
  }
  // now and then someone fancies fruit from the orchard
  const fruits = FRUITS.filter(f => S.seen[f.key] && S.trees.some(t => t && t.f === f.i));
  if (fruits.length && Math.random() < 0.35) {
    if (items.length >= 3) items.pop();
    items.push({ k:fruits[rand(fruits.length)].key, q:2 + rand(3) });
  }
  const sum = f => items.reduce((a, i) => a + f(GOODS[i.k]) * i.q, 0);
  const used = S.orders.filter(Boolean).map(o => o.who);
  let who = rand(PEOPLE.length);
  while (used.includes(who)) who = rand(PEOPLE.length);
  return { who, items, reward:Math.round(sum(c => c.sell) * ORDER_PAY), xp:Math.round(sum(c => c.xp) * 0.6) + 4 };
}
function fillSlots(now) {
  let changed = false;
  for (let i = 0; i < slotCount(); i++) {
    if (!S.orders[i] && now >= (S.slotAt[i] || 0)) { S.orders[i] = makeOrder(); changed = true; }
    if (S.orders[i] === undefined) S.orders[i] = null;
  }
  return changed;
}
// hand over what an order asks for and get paid
function fillOrder(o) {
  for (const it of o.items) { S.inv[it.k] -= it.q; if (!S.inv[it.k]) delete S.inv[it.k]; }
  const pay = orderPay(o);
  S.coins += pay;
  S.stats.orders++;
  bump('order', 1);
  bump('earn', pay);
  sfx('coin');
  return pay;
}
function deliver(i) {
  const o = S.orders[i];
  if (!o || !canFill(o)) return;
  const pay = fillOrder(o);
  S.orders[i] = null;
  S.slotAt[i] = Date.now() + 12000;
  truck();
  toast(PEOPLE[o.who] + ': ขอบคุณมาก' + (isFemale(o.who) ? 'ค่ะ' : 'ครับ') + '  +' + fmt(pay) + ' เหรียญ', ART.people[o.who]);
  addXP(o.xp);
  addFriend(o.who, 3);
  commit();
}
function skipOrder(i) {
  S.orders[i] = null;
  S.slotAt[i] = Date.now() + 30000;
  sfx('tap');
  commit();
}

function sell(k, n) {
  n = Math.min(n, S.inv[k] || 0);
  if (n <= 0) return 0;
  S.inv[k] -= n;
  if (!S.inv[k]) delete S.inv[k];
  const gain = Math.round(GOODS[k].sell * sellRate()) * n;
  S.coins += gain;
  bump('earn', gain);
  return gain;
}
// what current orders still need, so "sell the rest" can keep it
function reserved() {
  const need = {};
  for (const o of [...S.orders.slice(0, slotCount()), ...S.winter.orders]) if (o) for (const i of o.items) need[i.k] = (need[i.k] || 0) + i.q;
  const ship = S.town.ship;
  if (ship && !ship.back) for (const c of ship.crates) if (!c.done) need[c.k] = (need[c.k] || 0) + c.q;
  return need;
}
function sellMany(keepOrders, from) {
  const keep = keepOrders ? reserved() : {};
  let total = 0;
  for (const k of Object.keys(S.inv)) total += sell(k, S.inv[k] - (keep[k] || 0));
  if (!total) { toast('ไม่มีของให้ขายตอนนี้'); return; }
  sfx('coin'); coinFly(from);
  toast('ขายได้ ' + fmt(total) + ' เหรียญ', ART.g.coin);
  commit();
}

function collectPet(k, quiet) {
  const a = ANIMALS[k], now = Date.now();
  if (!a || !(k in S.pets) || now < S.pets[k]) return false;
  const pb = petBuffs();
  const bondMult = BRIDGE.getPetBondMult ? BRIDGE.getPetBondMult(S, Number(k)) : 1;
  const earned = Math.round(a.drop * bondMult * (1 + pb.petDropPct / 100));
  S.coins += earned;
  S.pets[k] = now + a.period * 1000;
  bump('pet', 1);
  const node = petEls.get(Number(k));
  if (node) { fxText(node.b, '+' + fmt(earned), ART.g.coin); node.bubble.hidden = true; if (!quiet) coinFly(node.b); }
  if (!quiet) sfx('coin');
  return true;
}

/* ================= field ================= */
const fieldEl = $('#field');
let plotEls = [], lockEl = null;

function buildField() {
  fieldEl.textContent = '';
  plotEls = S.plots.map((_, i) => {
    const b = btn('', 'plot', () => tapPlot(i));
    const soil = img(ART.v.soil, 'soil'), crop = img(ART.v.grass1, 'crop'), drop = img(ART.w.drop, 'drop');
    const spark = el('span', 'spark'), time = el('span', 'time'), bar = el('span', 'bar'), fill = el('i');
    bar.append(fill);
    crop.hidden = drop.hidden = time.hidden = bar.hidden = true;
    b.append(soil, crop, drop, spark, time, bar);
    fieldEl.append(b);
    return { b, soil, crop, drop, time, bar, fill, key:'' };
  });
  lockEl = null;
  if (S.plots.length < MAX_PLOTS) {
    const price = plotPrice(S.plots.length);
    lockEl = btn('', 'plot locked', buyPlot);
    lockEl.setAttribute('aria-label', 'เปิดแปลงใหม่ ราคา ' + price + ' เหรียญ');
    const box = el('span', 'lockbox'), tag = el('span', 'price');
    tag.append(img(ART.g.coin), document.createTextNode(fmt(price)));
    box.append(img(ART.g.lock), tag);
    lockEl.append(img(ART.v.grass_tile, 'soil'), box);
    fieldEl.append(lockEl);
  }
}

function updateField(now) {
  S.plots.forEach((pl, i) => {
    const e = plotEls[i];
    if (!e) return;
    let stage = 'empty', f = 0;
    if (pl) { f = prog(pl, now) / pl.g; stage = f >= 1 ? 'ripe' : f < 0.18 ? 'seed' : f < 0.45 ? 'sprout' : 'young'; }
    const key = stage + (pl ? pl.c + (pl.w ? 'w' : '') + (pl.m ? 'm' : '') : '');
    if (key !== e.key) {
      e.key = key;
      e.b.className = 'plot s-' + stage + (pl && pl.w && stage !== 'ripe' ? ' wet' : '') + (pl && pl.m ? ' mutated' : '');
      e.soil.src = stage === 'seed' ? ART.v.soil_seed : ART.v.soil;
      e.crop.hidden = stage === 'empty' || stage === 'seed';
      if (stage === 'sprout') e.crop.src = ART.v.grass1;
      else if (!e.crop.hidden) e.crop.src = CROPS[pl.c].img;
      e.crop.style.scale = '';
      e.drop.hidden = !pl || pl.w || stage === 'ripe';
      e.time.hidden = e.bar.hidden = !pl || stage === 'ripe';
      const name = pl ? CROPS[pl.c].name : '';
      e.b.setAttribute('aria-label', 'แปลง ' + (i + 1) + ': ' + (!pl ? 'ว่าง' : stage === 'ripe' ? name + ' เก็บเกี่ยวได้' : name + ' กำลังโต' + (pl.w ? '' : ' ยังไม่ได้รดน้ำ')));
    }
    if (pl && stage !== 'ripe') {
      e.time.textContent = fmtTime(timeLeft(pl, now));
      e.fill.style.width = (f * 100).toFixed(1) + '%';
      if (stage === 'young') e.crop.style.scale = String((0.5 + (f - 0.45) * 0.7).toFixed(2));
    }
  });
}

function tapPlot(i) {
  const pl = S.plots[i], now = Date.now();
  if (pl && ripe(pl, now)) { harvest(i); commit(); return; }
  if (fertMode) {
    if (!pl) { toast('เลือกแปลงที่กำลังโตเพื่อใส่ปุ๋ย', ART.g.potion); return; }
    useFert(i); commit(); return;
  }
  if (!pl) { if (plant(i, S.sel)) commit(); return; }
  if (!pl.w) { water(i); bump('water', 1); sfx('water'); fxText(plotEls[i].b, 'โตเร็ว ' + wetRate().toFixed(1).replace('.0', '') + ' เท่า', ART.w.drop); commit(); return; }
  plotDialog(i);
}

/* ================= yard ================= */
const yardEl = $('#yard');
const petEls = new Map();
let yardEmpty = null;

function buildYard() {
  yardEl.textContent = '';
  petEls.clear();
  yardEl.style.backgroundImage = 'url("' + ART.map + '")';
  for (const d of DECOR) {
    if (!S.decor[d.id]) continue;
    const n = img(d.img, 'deco', d.name);
    n.style.cssText = 'left:' + d.x + '%;top:' + d.y + '%;height:' + d.h + '%;z-index:' + d.y;
    yardEl.append(n);
  }
  if (S.town.monument) {
    const n = img(ART.town.monument, 'deco', 'อนุสาวรีย์แครอตทองคำ');
    // on the right bank, clear of where the pets stroll, so it is not buried by them
    n.style.cssText = 'left:90%;top:76%;height:44%;z-index:76';
    yardEl.append(n);
  }
  yardEmpty = el('div', 'yard-empty', 'เลี้ยงสัตว์และแต่งสวนได้จากร้านค้า');
  yardEl.append(yardEmpty);
  syncPets();
}
const spot = () => ({ x:28 + Math.random() * 52, y:48 + Math.random() * 50 });
function syncPets() {
  for (const k of Object.keys(S.pets).map(Number)) {
    if (petEls.has(k)) continue;
    const a = ANIMALS[k];
    const b = btn('', 'pet', () => {
      if (collectPet(k)) { commit(); return; }
      const bonded = BRIDGE.onPetTap && BRIDGE.onPetTap(S, k, a.name, toast, a.img, detail => {
        if (NET_ON && acct) call('POST', '/farm/action', { kind:'pet_bond', detail, coinsDelta:0, xpDelta:5 }).catch(() => {});
      });
      if (bonded) commit();
      else toast(a.name + ': อีก ' + fmtTime((S.pets[k] || 0) - Date.now()) + ' จะมีของฝาก', a.img);
    });
    b.setAttribute('aria-label', a.name);
    const bubble = el('span', 'bubble');
    bubble.append(img(ART.g.coin));
    bubble.hidden = true;
    b.append(img(a.img), bubble);
    const p = spot();
    b.style.cssText = 'left:' + p.x + '%;top:' + p.y + '%;z-index:' + Math.round(p.y);
    yardEl.append(b);
    BRIDGE.decoratePet && BRIDGE.decoratePet(b, a.name, () => S.sound);
    petEls.set(k, { b, bubble, x:p.x, next:Date.now() + rand(4000) });
  }
  const owned = Object.keys(S.pets).length, decos = Object.keys(S.decor).length;
  if (yardEmpty) yardEmpty.hidden = owned + decos > 0;
  $('#yardInfo').textContent = owned || decos ? 'สัตว์ ' + owned + ' ตัว · ของแต่ง ' + decos + ' ชิ้น' : '';
}
function updatePets(now) {
  for (const [k, n] of petEls) {
    n.bubble.hidden = now < S.pets[k];
    if (now >= n.next && !reduced()) {
      const p = spot();
      // keep strolls short so they look like walking
      const x = Math.max(28, Math.min(80, n.x + (p.x - n.x) * 0.5));
      n.b.classList.toggle('flip', x > n.x);
      BRIDGE.spawnDust && BRIDGE.spawnDust(yardEl, n.x, p.y);
      n.x = x;
      n.b.style.left = x + '%';
      n.b.style.top = p.y + '%';
      n.b.style.zIndex = Math.round(p.y);
      n.next = now + 4500 + rand(5000);
    }
  }
}

/* ================= scene, HUD, tool bar ================= */
let robotPoseUntil = 0;
function renderScene() {
  const scene = $('#scene');
  const cls = 'scene w-' + S.weather.k;
  if (scene.className !== cls) scene.className = cls;
  BRIDGE.syncAtmosphere && BRIDGE.syncAtmosphere(scene, S.weather.k, isDark());
  const h = $('#houseImg');
  if (h.getAttribute('src') !== HOUSES[S.house].img) h.src = HOUSES[S.house].img;
  $('#chestBtn').hidden = S.daily === today();
  const bot = $('#robotBtn');
  bot.hidden = !S.up.robot;
  if (S.up.robot) {
    const frame = !S.robotOn ? ART.robot[2] : Date.now() < robotPoseUntil ? ART.robot[5] : ART.robot[3];
    const ri = $('#robotImg');
    if (ri.getAttribute('src') !== frame) ri.src = frame;
    $('#robotTag').textContent = S.robotOn ? 'ทำงานอยู่' : 'พักอยู่';
    bot.classList.toggle('is-active', !!S.robotOn);
    bot.setAttribute('aria-label', 'หุ่นยนต์ผู้ช่วย ' + (S.robotOn ? 'ทำงานอยู่ แตะเพื่อพัก' : 'พักอยู่ แตะเพื่อเริ่มงาน'));
  }
}
// big numbers get shorter in the bar so they still fit on a narrow phone
const fmtCoin = n => n >= 1e9 ? (n / 1e9).toFixed(2) + ' พันล้าน' : n >= 1e7 ? (n / 1e6).toFixed(1) + ' ล้าน' : n >= 1e6 ? (n / 1e6).toFixed(2) + ' ล้าน' : fmt(n);
function renderHUD() {
  const coins = fmtCoin(S.coins);
  if ($('#coins').textContent !== coins) $('#coins').textContent = coins;
  coinDelta();
  $('#coinPill').title = fmt(S.coins) + ' เหรียญ';
  $('#coinPill').setAttribute('aria-label', 'เหรียญ ' + fmt(S.coins));
  $('#lvl').textContent = S.level;
  paintMe();
  const need = xpNeed(S.level);
  $('#xpFill').style.width = 'calc(' + Math.min(100, S.xp / need * 100) + '% - 6px)';
  $('#xpText .full').textContent = fmt(S.xp) + '/' + fmt(need);
  $('#xpText .short').textContent = Math.min(99, Math.floor(S.xp / need * 100)) + '%';
  const k = S.weather.k, w = WEATHER[k];
  // the dark theme draws a night sky, so clear weather shows the moon
  const night = isDark() && (k === 'sunny' || k === 'partly');
  const icon = night ? ART.w.night : w.img, name = night && k === 'sunny' ? 'ฟ้าใส' : w.name;
  if ($('#wIcon').getAttribute('src') !== icon) $('#wIcon').src = icon;
  $('#wIcon').alt = name;
  $('#wName').textContent = name;
}
function renderActions() {
  const c = CROPS[S.sel];
  if ($('#seedIcon').getAttribute('src') !== c.img) $('#seedIcon').src = c.img;
  $('#seedName').textContent = c.name;
  const info = $('#seedInfo'), price = fmt(seedCost(c)) + ' ▾';
  if (info.textContent !== price) { info.textContent = ''; info.append(img(ART.g.coin, null, 'ราคา'), price); }
  $('#plantAll').classList.toggle('locked', !S.up.trowel);
  $('#waterAll').classList.toggle('locked', !S.up.hose);
  $('#harvestAll').classList.toggle('locked', !S.up.wheelbarrow);
  $('#fertN').textContent = S.fert;
  $('#fertBtn').classList.toggle('on', fertMode);
  $('#fertBtn').setAttribute('aria-pressed', String(fertMode));
  document.body.classList.toggle('fert-mode', fertMode);
}
function updateHint(now) {
  const planted = S.plots.filter(Boolean);
  const ready = planted.filter(p => ripe(p, now)).length;
  const dry = planted.filter(p => !p.w && !ripe(p, now)).length;
  let t;
  if (fertMode) t = 'แตะแปลงที่กำลังโตเพื่อใส่ปุ๋ย (โตเพิ่มครึ่งทาง)';
  else if (ready) t = 'ผักสุกแล้ว ' + ready + ' แปลง แตะเพื่อเก็บเกี่ยว';
  else if (dry) t = 'แตะแปลงที่มีหยดน้ำเพื่อรดน้ำ จะโตเร็วขึ้น ' + wetRate().toFixed(1).replace('.0', '') + ' เท่า';
  else if (planted.length < S.plots.length) t = S.coins >= seedCost(CROPS[S.sel]) ? 'แตะแปลงว่างเพื่อหว่าน' + CROPS[S.sel].name : 'เหรียญไม่พอ ลองเลือกเมล็ดที่ถูกกว่า หรือขายผักก่อน';
  else if (S.orders.some(o => o && canFill(o))) t = 'มีออเดอร์พร้อมส่ง ได้เหรียญมากกว่าขายตลาด';
  else t = 'รอผักโตสักครู่ ระหว่างนี้ดูออเดอร์หรือแต่งสวนได้';
  if ($('#hint').textContent !== t) $('#hint').textContent = t;
}
function updateBadges() {
  const n = S.orders.slice(0, slotCount()).filter(o => o && canFill(o)).length;
  const ob = $('#orderBadge');
  ob.hidden = !n; ob.textContent = n;
  const now = Date.now();
  for (const [id, count] of [['#shopBadge', GEAR.filter(gearReady).length], ['#mapBadge', readyCount('orchard', now) + readyCount('snow', now) + readyCount('town', now) + readyCount('mine', now)], ['#peopleBadge', socBadge()], ['#albumBadge', missionsReady() + awardsReady() + (newTotal() ? 1 : 0)]]) {
    const b = $(id);
    b.hidden = !count;
    if (b.textContent !== String(count)) b.textContent = count;
  }
}

/* ================= panels ================= */
let panelSig = '';

function signature(p) {
  const base = p + '|' + S.level + '|';
  if (p === 'orders') return base + JSON.stringify([S.orders, S.inv, S.house, slotCount(), comfortBonus()]);
  if (p === 'people') return base + peopleSignature();
  if (p === 'shop') {
    if (shopView === 'sell') return base + shopView + JSON.stringify([S.inv, reserved(), sellRate()]);
    if (shopView === 'gear') return base + shopView + gearSignature();
    const afford = [].concat(DECOR, ANIMALS, HOUSES.slice(S.house + 1, S.house + 2)).map(x => S.coins >= x.price ? 1 : 0).join('');
    return base + shopView + afford + JSON.stringify([S.decor, Object.keys(S.pets), S.house, S.fert, S.plots.length, S.coins >= plotPrice(S.plots.length), S.coins >= fertPrice(), S.coins >= fertPrice() * 5, GEAR.filter(gearReady).length]);
  }
  return base + albumSignature();
}
const heading = (root, title, sub) => { root.append(el('h2', null, title)); if (sub) root.append(el('p', 'sub', sub)); };

function orderCard(o, onGive, onSkip) {
  const card = el('div', 'card order'), who = el('div', 'who'), body = el('div', 'grow'), wants = el('div', 'wants'), row = el('div', 'row');
  who.append(img(ART.people[o.who], null, PEOPLE[o.who]));
  body.append(el('div', 'title', PEOPLE[o.who]));
  for (const it of o.items) {
    const g = GOODS[it.k], have = S.inv[it.k] || 0, w = el('span', 'want' + (have >= it.q ? ' ok' : ''));
    w.title = g.name;
    w.append(img(g.img, null, g.name), document.createTextNode(g.name + ' ' + Math.min(have, it.q) + '/' + it.q));
    wants.append(w);
  }
  const give = btn('ส่งของ', 'btn', onGive);
  give.disabled = !canFill(o);
  const reward = el('span', 'meta');
  reward.append(money(orderPay(o)), document.createTextNode('  +' + fmt(o.xp) + ' XP'));
  row.append(give, btn('ข้าม', 'btn alt', onSkip), reward);
  body.append(wants, row);
  card.append(who, body);
  return card;
}
function renderOrders(root) {
  BRIDGE.renderLiveOpsBanner && BRIDGE.renderLiveOpsBanner(root, ART);
  const pb = petBuffs();
  const bonus = S.house * 5 + comfortBonus() + pb.orderBonusPct + guildBuffPct();
  heading(root, 'ออเดอร์จากชาวบ้าน', 'ส่งของได้เหรียญมากกว่าขายตลาด ' + ORDER_PAY + ' เท่า' + (bonus ? ' และโบนัสรวมอีก ' + bonus + '%' : ''));
  const list = el('div', 'list');
  for (let i = 0; i < slotCount(); i++) {
    const o = S.orders[i];
    if (!o) {
      const e = el('div', 'empty');
      e.dataset.slot = i;
      e.textContent = slotText(i, Date.now());
      list.append(e);
      continue;
    }
    list.append(orderCard(o, () => deliver(i), () => skipOrder(i)));
  }
  root.append(list);
  if (slotCount() < 5) root.append(el('p', 'sub', 'เลเวล ' + (slotCount() === 3 ? 8 : 16) + ' จะมีลูกค้าเพิ่มอีกคน'));
}
const slotText = (i, now) => 'ลูกค้าคนต่อไปกำลังเดินมา อีก ' + fmtTime((S.slotAt[i] || 0) - now);

function renderSell(root) {
  const keys = Object.keys(S.inv).sort((a, b) => GOOD_RANK[a] - GOOD_RANK[b]);
  const total = keys.reduce((a, k) => a + Math.round(GOODS[k].sell * sellRate()) * S.inv[k], 0);
  heading(root, 'ยุ้งฉาง', keys.length ? 'ขายทั้งหมดได้ ' + fmt(total) + ' เหรียญ' + (sellRate() > 1 ? ' (รถเข็นเพิ่มราคาให้ ' + Math.round((sellRate() - 1) * 100) + '%)' : '') : 'ผลผลิตและของที่เก็บได้จะมาอยู่ที่นี่');
  if (!keys.length) { root.append(el('div', 'empty', 'ยุ้งฉางยังว่าง ไปเก็บเกี่ยวผักก่อนนะ')); return; }
  const top = el('div', 'row');
  const some = btn('ขายส่วนที่เหลือจากออเดอร์', 'btn', () => sellMany(true, some));
  const all = btn('ขายทั้งหมด', 'btn alt', () => sellMany(false, all));
  top.append(some, all);
  const list = el('div', 'list');
  list.style.marginTop = '10px';
  const need = reserved();
  for (const k of keys) {
    const g = GOODS[k], card = el('div', 'card sale'), body = el('div', 'grow'), meta = el('div', 'meta');
    meta.append(document.createTextNode('ชิ้นละ '), money(Math.round(g.sell * sellRate())));
    if (need[k]) meta.append(document.createTextNode(' · ออเดอร์ต้องการ ' + need[k]));
    body.append(el('div', 'title', g.name + ' ×\u00a0' + fmt(S.inv[k])), meta);
    const one = btn('ขาย 1', 'btn alt', () => { sell(k, 1); sfx('coin'); coinFly(one); commit(); });
    const every = btn('ขายหมด', 'btn', () => { sell(k, S.inv[k]); sfx('coin'); coinFly(every); commit(); });
    card.append(img(g.img, 'pic'), body, one, every);
    list.append(card);
  }
  root.append(top, list);
}

function priceButton(price, canBuy, onBuy) {
  const b = btn('', 'btn', onBuy);
  b.append(img(ART.g.coin), document.createTextNode(fmt(price)));
  b.disabled = !canBuy;
  return b;
}
function lockedButton(text) { const b = btn(text, 'btn'); b.disabled = true; return b; }
function spend(price) {
  if (S.coins < price) { sfx('no'); return false; }
  S.coins -= price;
  sfx('coin');
  return true;
}
function shopCard(picture, title, desc, action) {
  const card = el('div', 'card'), body = el('div', 'grow');
  body.append(el('div', 'title', title), el('div', 'meta', desc));
  card.append(img(picture, 'pic'), body, action);
  return card;
}
let shopView = 'sell';
function renderShop(root) {
  const ready = GEAR.filter(gearReady).length;
  root.append(segmented([['sell', 'ขายของ'], ['craft', 'แปรรูป'], ['gear', 'อุปกรณ์', ready], ['land', 'ที่ดิน'], ['decor', 'ตกแต่ง'], ['pets', 'สัตว์']], shopView,
    key => { shopView = key; renderPanel(true); }, 'chips-seg tight'));
  if (shopView === 'craft') {
    BRIDGE.renderCraft && BRIDGE.renderCraft(root, {
      art: ART, crops: CROPS, getState: () => S, isSignedIn: () => !!(NET_ON && acct),
      api: call, addXP: n => addXP(n), addSeasonPts: pts => { if (S.x5 && S.x5.soc) { seasonRoll(); S.x5.soc.season.pts += pts; } },
      toast, sfx, commit, refreshPanel: () => renderPanel(true),
    });
    return;
  }
  ({ sell:renderSell, gear:renderGearView, land:renderLand, decor:renderDecor, pets:renderPets })[shopView](root);
}
function renderGearView(root) {
  heading(root, 'อุปกรณ์ทำฟาร์ม');
  renderGear(root);
}
function renderLand(root) {
  heading(root, 'ที่ดินและบ้าน', 'เปิดแปลงผัก ซื้อปุ๋ย และอัปเกรดบ้าน');
  const land = el('div', 'list');
  const n = S.plots.length;
  land.append(shopCard(ART.v.soil, 'แปลงผักใหม่', 'มีแล้ว ' + n + '/' + MAX_PLOTS + ' แปลง',
    n >= MAX_PLOTS ? lockedButton('ครบแล้ว') : priceButton(plotPrice(n), S.coins >= plotPrice(n), buyPlot)));
  for (const q of [1, 5]) {
    const price = fertPrice() * q;
    land.append(shopCard(ART.g.potion, 'ปุ๋ยเร่งโต × ' + q, 'ผักโตเพิ่มครึ่งทางทันที มีอยู่ ' + S.fert,
      priceButton(price, S.coins >= price, () => { if (spend(price)) { S.fert += q; commit(); } })));
  }
  const next = HOUSES[S.house + 1];
  land.append(next
    ? shopCard(next.img, next.name, 'ออเดอร์จ่ายเพิ่มรวมเป็น ' + (S.house + 1) * 5 + '%',
        priceButton(next.price, S.coins >= next.price, () => { if (spend(next.price)) { S.house++; toast('ย้ายเข้า' + next.name + 'แล้ว', next.img); commit(); } }))
    : shopCard(HOUSES[S.house].img, HOUSES[S.house].name, 'บ้านระดับสูงสุดแล้ว', lockedButton('ครบแล้ว')));
  root.append(land);
}
function renderDecor(root) {
  heading(root, 'ของแต่งสวน ' + Object.keys(S.decor).length + '/' + DECOR.length, 'วางไว้ในสวนหลังบ้านให้ฟาร์มน่ารัก');
  const decos = el('div', 'grid');
  for (const d of DECOR) {
    const t = el('div', 'tile');
    t.append(img(d.img, 'pic'), el('div', 'title', d.name),
      S.decor[d.id] ? lockedButton('มีแล้ว') : priceButton(d.price, S.coins >= d.price, () => {
        if (!spend(d.price)) return;
        S.decor[d.id] = true; buildYard(); toast('วาง' + d.name + 'ในสวนหลังบ้านแล้ว', d.img); commit();
      }));
    decos.append(t);
  }
  root.append(decos);
}
function renderPets(root) {
  heading(root, 'สัตว์เลี้ยง ' + Object.keys(S.pets).length + '/' + ANIMALS.length, 'สัตว์จะเอาเหรียญมาฝากเป็นระยะ แตะที่ตัวในสวนหลังบ้านเพื่อรับ');
  const pets = el('div', 'grid');
  for (const a of ANIMALS) {
    const owned = a.id in S.pets, t = el('div', 'tile');
    let action;
    if (owned) action = lockedButton('เลี้ยงแล้ว');
    else if (S.level < a.lvl) action = lockedButton('เลเวล ' + a.lvl);
    else action = priceButton(a.price, S.coins >= a.price, () => {
      if (!spend(a.price)) return;
      S.pets[a.id] = Date.now() + 20000; syncPets(); toast(a.name + 'ย้ายมาอยู่ในสวนแล้ว', a.img); commit();
    });
    t.append(img(a.img, 'pic'), el('div', 'title', a.name), el('div', 'meta', 'ฝาก ' + fmt(a.drop) + ' เหรียญ'), action);
    pets.append(t);
  }
  root.append(pets);
}

/* ================= dialogs ================= */
const overlay = $('#overlay');
let dialogOpen = false, dialogCleanup = null, lastFocus = null;
const dialogQueue = [];

function openDialog(title, nodes, cleanup) {
  if (dialogCleanup) dialogCleanup();
  dialogCleanup = cleanup || null;
  if (!dialogOpen) lastFocus = document.activeElement;
  dialogOpen = true;
  $('#sheetTitle').textContent = title;
  const body = $('#sheetBody');
  body.textContent = '';
  body.append(...nodes);
  body.scrollTop = 0;
  overlay.hidden = false;
  $('#sheetClose').focus({ preventScroll:true });
}
function closeDialog() {
  if (!dialogOpen) return;
  if (dialogCleanup) dialogCleanup();
  dialogCleanup = null;
  dialogOpen = false;
  overlay.hidden = true;
  if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll:true });
  setTimeout(nextDialog, 120);
}
function queueDialog(fn) { dialogQueue.push(fn); setTimeout(nextDialog, 350); }
function nextDialog() { if (!dialogOpen && dialogQueue.length) dialogQueue.shift()(); }

function animate(frames, ms, cls) {
  const node = img(frames[0], cls);
  if (reduced()) { node.src = frames[frames.length - 1]; return { node, stop() {} }; }
  let i = 0;
  const timer = setInterval(() => {
    if (++i >= frames.length) { clearInterval(timer); return; }
    node.src = frames[i];
  }, ms);
  return { node, stop:() => clearInterval(timer) };
}

function levelDialog(L) {
  sfx('level');
  confetti(56);
  pop($('#lvl'), 1.5);
  const bloom = animate(ART.bloom, 230, 'anim scene-art');
  const wrap = el('div', 'center');
  wrap.append(bloom.node);
  const fresh = CROPS.filter(c => c.lvl === L);
  if (fresh.length) {
    wrap.append(el('div', null, 'ปลดล็อกผักใหม่'));
    const u = el('div', 'unlocks');
    for (const c of fresh) { const d = el('div'); d.append(img(c.img), el('span', null, c.name)); u.append(d); }
    wrap.append(u);
  }
  const trees = FRUITS.filter(f => f.lvl === L);
  if (trees.length) {
    wrap.append(el('div', null, 'ต้นกล้าผลไม้ใหม่ในสวนผลไม้'));
    const u = el('div', 'unlocks');
    for (const f of trees) { const d = el('div'); d.append(img(f.img), el('span', null, f.name)); u.append(d); }
    wrap.append(u);
  }
  const opened = Object.keys(LOCKS).find(p => LOCKS[p] === L);
  if (opened) wrap.append(el('div', null, 'เปิดพื้นที่ใหม่บนแผนที่: ' + PLACE_NAMES[opened]));
  if (L === 8 || L === 16) wrap.append(el('div', null, 'มีลูกค้ามาสั่งของเพิ่มอีก 1 คน'));
  if (L === 6) wrap.append(el('div', null, 'ร้านค้ามีหุ่นยนต์ผู้ช่วยให้ซื้อแล้ว'));
  const row = el('div', 'row');
  if (opened) row.append(btn('ไป' + PLACE_NAMES[opened], 'btn', () => { closeDialog(); setTab(opened); }));
  if (fresh.length) row.append(btn('เลือกปลูก' + fresh[fresh.length - 1].name, opened ? 'btn alt' : 'btn', () => { S.sel = fresh[fresh.length - 1].id; closeDialog(); commit(); }));
  row.append(btn('ไปต่อ', fresh.length || opened ? 'btn alt' : 'btn', closeDialog));
  wrap.append(row);
  openDialog('ขึ้นเลเวล ' + L + ' แล้ว', [wrap], bloom.stop);
}

function robotDialog() {
  sfx('level');
  const a = animate(ART.robot, 520, 'anim');
  const wrap = el('div', 'center');
  wrap.append(a.node, el('div', null, 'หุ่นยนต์จะรดน้ำ เก็บเกี่ยว ปลูกผักชนิดเดิมซ้ำ และเก็บของฝากจากสัตว์ให้เอง'),
    el('div', 'sub', 'แตะตัวหุ่นหน้าบ้านเพื่อสั่งพักหรือเริ่มงาน'), btn('เริ่มงานเลย', 'btn', closeDialog));
  openDialog('ประกอบหุ่นยนต์ผู้ช่วย', [wrap], a.stop);
}

function dailyDialog() {
  if (S.daily === today()) return;
  const coins = 40 + S.level * 24 + rand(30), fert = 2;
  S.daily = today();
  S.coins += coins;
  S.fert += fert;
  sfx('level');
  const a = animate(ART.rose, 330, 'anim');
  const wrap = el('div', 'center');
  const gain = el('div', 'row');
  const pot = el('span', 'money'); pot.append(img(ART.g.potion), document.createTextNode('ปุ๋ย +' + fert));
  gain.append(money(coins), pot);
  wrap.append(a.node, el('div', null, 'กุหลาบจากเพื่อนบ้าน พร้อมของฝากประจำวัน'), gain, btn('รับของ', 'btn', closeDialog));
  openDialog('ของขวัญวันนี้', [wrap], a.stop);
  commit();
}

function seedDialog() {
  const grid = el('div', 'grid');
  const locked = CROPS.filter(c => c.lvl > S.level).slice(0, 3);
  for (const c of CROPS.filter(c => c.lvl <= S.level).concat(locked)) {
    const t = btn('', 'tile', () => { S.sel = c.id; fertMode = false; sfx('tap'); closeDialog(); commit(); });
    t.append(img(c.img, 'pic'), el('div', 'title', c.name));
    if (c.lvl > S.level) {
      t.disabled = true;
      t.append(el('div', 'meta', 'ปลดล็อกเลเวล ' + c.lvl));
    } else {
      t.setAttribute('aria-pressed', String(c.id === S.sel));
      t.append(el('div', 'meta', 'เมล็ด ' + fmt(seedCost(c)) + ' · ขาย ' + fmt(Math.round(c.sell * sellRate()))),
        el('div', 'meta', 'โตใน ' + fmtSpan(c.grow)), el('div', 'meta', '+' + c.xp + ' XP'));
    }
    grid.append(t);
  }
  openDialog('เลือกเมล็ดพันธุ์', [grid]);
  const sel = grid.querySelector('[aria-pressed="true"]');
  if (sel) sel.scrollIntoView({ block:'nearest' });
}

function plotDialog(i) {
  const pl = S.plots[i];
  if (!pl) return;
  const c = CROPS[pl.c];
  const wrap = el('div', 'center'), left = el('div');
  const pic = img(c.img, 'anim');
  pic.style.height = '120px';
  const tick = () => {
    const cur = S.plots[i];
    if (!cur || cur !== pl || ripe(cur, Date.now())) { closeDialog(); return; }
    left.textContent = 'อีก ' + fmtTime(timeLeft(cur, Date.now())) + ' จะเก็บเกี่ยวได้';
  };
  const timer = setInterval(tick, 250);
  const row = el('div', 'row');
  const fert = btn('ใส่ปุ๋ย (มี ' + S.fert + ')', 'btn', () => { if (useFert(i)) { commit(); closeDialog(); } });
  fert.disabled = S.fert <= 0;
  const dig = btn('ถอนทิ้ง', 'btn alt', () => {
    if (dig.dataset.sure) { S.plots[i] = null; sfx('tap'); closeDialog(); commit(); return; }
    dig.dataset.sure = '1';
    dig.className = 'btn danger';
    dig.textContent = 'แตะอีกครั้งเพื่อถอน';
  });
  row.append(fert, dig);
  wrap.append(pic, left, el('div', 'sub', 'ค่าเมล็ดจะไม่คืนเมื่อถอนทิ้ง'), row);
  openDialog(c.name, [wrap], () => clearInterval(timer));
  left.textContent = 'อีก ' + fmtTime(timeLeft(pl, Date.now())) + ' จะเก็บเกี่ยวได้';
}

// an empty farm (the player's own start-over, or a device that held someone else's farm)
function resetFarm() {
  const sound = S.sound;
  S = freshState();
  S.sound = sound;
  fertMode = orchardFert = false;
  roomSel = -1;
  townView = null;
  awayLog = null;
  stopFishing();
  dialogQueue.length = 0;
  closeDialog();
  ensureMissions();
  rebuild();
}
function helpDialog() {
  const sound = el('button', 'setting');
  sound.type = 'button';
  sound.dataset.snd = '1';
  sound.addEventListener('click', () => { S.sound = !S.sound; paintSound(); sfx('coin'); save(); });
  const how = el('details', 'howto');
  how.append(el('summary', null, 'วิธีเล่น'));
  const list = el('ul', 'help');
  for (const t of [
    'เลือกเมล็ดที่ปุ่มมุมซ้ายล่าง แล้วแตะแปลงว่างเพื่อหว่าน',
    'แตะแปลงที่มีหยดน้ำเพื่อรดน้ำ ผักจะโตเร็วขึ้น ถ้าฝนตกจะรดให้ฟรี',
    'ผักสุกจะมีกรอบสีเหลือง แตะเพื่อเก็บเข้ายุ้งฉาง',
    'ส่งผักตามออเดอร์ของชาวบ้าน หรือขายที่ยุ้งฉาง ส่งของให้ใครบ่อย ๆ จะสนิทกันและได้รูปของเขาไปใช้',
    'ร้านค้ามี 5 หมวด: ขายของ อุปกรณ์ ที่ดิน ตกแต่ง และสัตว์ อุปกรณ์อัปเกรดได้ 5 ขั้น ใช้เหรียญ เลเวล และแร่จากเหมือง',
    'ปุ่มม้วนกระดาษข้างคำแนะนำคือภารกิจประจำวัน ทำครบ 3 ข้อมีโบนัส',
    'ปุ่มรูปของคุณมุมซ้ายบน หรือปุ่ม "ฉัน" ด้านล่าง เปิดโปรไฟล์ แต่งกรอบรูป ป้ายชื่อ และฉายา',
    'ปุ่มแผนที่: แตะสถานที่ ตัวละครจะเดินไปให้ มีสวนผลไม้ (เลเวล ' + LOCKS.orchard + ') ป่า (เลเวล ' + LOCKS.forest + ') หมู่บ้านหิมะ (เลเวล ' + LOCKS.snow + ') และเหมืองแร่ (เลเวล ' + LOCKS.mine + ')',
    'ต้นผลไม้ปลูกครั้งเดียว แตะเก็บได้ทุกครั้งที่ผลสุก',
    'ในป่าแตะของที่โผล่ให้ตัวละครเดินไปเก็บ แตะต้นสนเพื่อตัดไม้ ในเหมืองแตะก้อนหินเพื่อทุบเอาแร่',
    'ตกปลา: หย่อนเบ็ด รอจนมีเครื่องหมายตกใจ แล้วรีบดึง',
    'แตะบ้านหน้าฟาร์มเพื่อเข้าไปจัดเฟอร์นิเจอร์ ยิ่งน่าอยู่ ออเดอร์ยิ่งจ่ายเพิ่ม',
    'หมู่บ้านของฉัน (เลเวล ' + LOCKS.town + ' บนแผนที่) ใช้เหรียญและวัสดุจากป่าสร้างร้านอาหาร ท่าเรือ หอนาฬิกา น้ำพุ และพิพิธภัณฑ์',
    'ผักและผลไม้โตต่อแม้ปิดหน้าเว็บ หุ่นยนต์ก็ทำงานต่อ (เก็บได้สูงสุด ' + robotRounds() + ' รอบต่อแปลง)',
    'เกมบันทึกให้อัตโนมัติ',
  ]) list.append(el('li', null, t));
  how.append(list);
  const account = cloud.ready && !cloud.off ? 'เข้าสู่ระบบด้วยบัญชีของคุณแล้ว ฟาร์มถูกบันทึกไว้ในบัญชีและในเครื่องนี้ เปิดจากเครื่องอื่นก็เล่นต่อได้'
    : cloud.loading ? 'กำลังเชื่อมต่อบัญชี…'
    : 'ยังไม่ได้เชื่อมต่อบัญชี ฟาร์มบันทึกไว้ในเบราว์เซอร์ของเครื่องนี้';
  const status = el('p', 'sub', account);
  const row = el('div', 'row');
  const reset = btn('เริ่มฟาร์มใหม่', 'btn alt', () => {
    if (!reset.dataset.sure) {
      reset.dataset.sure = '1';
      reset.className = 'btn danger';
      reset.textContent = 'ลบความคืบหน้าทั้งหมด? แตะอีกครั้ง';
      return;
    }
    resetFarm();
    setTab('farm');
    save();
  });
  row.append(btn('เล่นต่อ', 'btn', closeDialog), reset);
  const prof = btn('โปรไฟล์ของฉัน', 'btn alt', () => { closeDialog(); bookView = 'dress'; setTab('album'); });
  const animBtn = btn('สมุดแอนิเมชั่นตัวละคร & ไอเทม', 'btn alt', () => { sfx('tap'); BRIDGE.openShowcase && BRIDGE.openShowcase(openDialog, closeDialog); });
  const perksBtn = btn('สกิลสัตว์เลี้ยง & ความสนิท', 'btn alt', () => {
    sfx('tap');
    BRIDGE.openPetPerks && BRIDGE.openPetPerks(S, ANIMALS, ART, openDialog, closeDialog);
  });
  const photoBtn = btn('ถ่ายรูปโปสการ์ดฟาร์ม', 'btn alt', () => {
    sfx('tap');
    BRIDGE.openPhotoMode && BRIDGE.openPhotoMode({
      state: S, art: ART, crops: CROPS, animals: ANIMALS, houses: HOUSES, isDark: isDark(),
      liveEventName: (liveOps() && liveOps().name) || '', openDialog, closeDialog, toast,
    });
  });
  const insightsBtn = btn('วิเคราะห์ฟาร์ม (Insights)', 'btn alt', () => {
    sfx('tap');
    BRIDGE.openInsights && BRIDGE.openInsights(S, CROPS, ANIMALS, openDialog, closeDialog);
  });
  const extraTools = el('div', 'row');
  extraTools.append(perksBtn, photoBtn, insightsBtn);

  const pwaNode = BRIDGE.createPWANode ? BRIDGE.createPWANode(openDialog, closeDialog, toast) : el('span');
  const backupNode = BRIDGE.createBackupNode ? BRIDGE.createBackupNode({
    isSignedIn: () => !!(NET_ON && acct),
    api: call,
    getLocalState: () => S,
    applyImportedFarm: farm => {
      const next = normalize(farm);
      if (!next) return;
      S = next;
      ensureMissions();
      rebuild();
      commit();
    },
    toast,
    sfx,
  }) : el('span');

  openDialog('เมนู', [sound, prof, animBtn, extraTools, pwaNode, how, ...accountNodes(), backupNode, el('h3', null, 'การบันทึกฟาร์ม'), status, row]);
  paintSound();
}

/* ================= effects & sound ================= */
const fxLayer = $('#fx');
function fxText(target, text, icon) {
  if (!target || !target.offsetParent) return;
  const r = target.getBoundingClientRect();
  const n = el('div', 'fx');
  if (icon) n.append(img(icon));
  n.append(document.createTextNode(text));
  n.style.left = Math.max(60, Math.min(window.innerWidth - 60, r.left + r.width / 2)) + 'px';
  n.style.top = r.top + r.height * 0.35 + 'px';
  fxLayer.append(n);
  setTimeout(() => n.remove(), 1000);
}
/* the coin pill pops and a +N / -N chip counts what just changed */
let hudCoins = null, deltaSum = 0, deltaChip = null, deltaTimer = 0;
function coinDelta() {
  const now = S.coins;
  if (hudCoins === null) { hudCoins = now; return; }
  const d = now - hudCoins;
  hudCoins = now;
  const pill = $('#coinPill');
  if (!d || reduced() || !pill.offsetParent || !pill.animate) return;
  pill.animate([{ scale:'1' }, { scale:d > 0 ? '1.16' : '0.92' }, { scale:'1' }], { duration:340, easing:'ease-out' });
  deltaSum += d;
  if (!deltaChip) { deltaChip = el('div', 'delta'); fxLayer.append(deltaChip); }
  const r = pill.getBoundingClientRect();
  deltaChip.style.left = Math.max(56, Math.min(window.innerWidth - 56, r.left + r.width / 2)) + 'px';
  deltaChip.style.top = r.bottom + 10 + 'px';
  deltaChip.textContent = (deltaSum > 0 ? '+' : '\u2212') + fmt(Math.abs(deltaSum));
  deltaChip.className = 'delta ' + (deltaSum > 0 ? 'up' : 'down');
  deltaChip.style.animation = 'none';
  void deltaChip.offsetWidth;
  deltaChip.style.animation = '';
  clearTimeout(deltaTimer);
  deltaTimer = setTimeout(() => { if (deltaChip) deltaChip.remove(); deltaChip = null; deltaSum = 0; }, 1250);
}
/* square pixel confetti: level ups, first places, rank prizes */
const CONFETTI = ['#ffcf3f', '#7ed957', '#e5402a', '#4aa3ff', '#e07cff', '#ff8a3d', '#ffffff'];
function confetti(n, ox, oy) {
  if (reduced() || !document.body.animate) return;
  const W = window.innerWidth, H = window.innerHeight;
  const x = (ox === undefined ? 0.5 : ox) * W, y = (oy === undefined ? 0.36 : oy) * H;
  for (let i = 0; i < (n || 44); i++) {
    const p = el('i', 'conf');
    const sz = 5 + rand(5);
    p.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + sz + 'px;height:' + sz + 'px;background:' + CONFETTI[rand(CONFETTI.length)];
    fxLayer.append(p);
    const dx = (Math.random() - 0.5) * W * 0.9, up = 70 + rand(150), fall = H * (0.28 + Math.random() * 0.4);
    const spin = (Math.random() - 0.5) * 900;
    const a = p.animate([
      { transform:'translate(0,0) rotate(0deg)', opacity:1 },
      { transform:'translate(' + dx * 0.55 + 'px,' + -up + 'px) rotate(' + spin * 0.4 + 'deg)', opacity:1, offset:0.32 },
      { transform:'translate(' + dx + 'px,' + fall + 'px) rotate(' + spin + 'deg)', opacity:0.9 },
    ], { duration:1300 + rand(900), easing:'cubic-bezier(.2,.6,.4,1)', delay:rand(160) });
    a.onfinish = () => p.remove();
  }
}
/* a short nudge on an element: the level badge, a buy button */
function pop(node, big) {
  if (!node || reduced() || !node.animate) return;
  node.animate([{ scale:'1' }, { scale:String(big || 1.25) }, { scale:'1' }], { duration:420, easing:'cubic-bezier(.3,1.6,.5,1)' });
}
function coinFly(from) {
  if (reduced() || !from || !from.getBoundingClientRect || !document.body.animate) return;
  const a = from.getBoundingClientRect(), b = $('#coinPill img').getBoundingClientRect();
  if (!a.width) return;
  for (let i = 0; i < 5; i++) {
    const c = img(ART.g.coin, 'fly');
    c.style.left = a.left + a.width / 2 - 9 + 'px';
    c.style.top = a.top + a.height / 2 - 9 + 'px';
    fxLayer.append(c);
    const anim = c.animate([
      { transform:'translate(0,0)' },
      { transform:'translate(' + (rand(60) - 30) + 'px,' + (rand(40) - 40) + 'px)', offset:0.3 },
      { transform:'translate(' + (b.left - a.left - a.width / 2 + 9) + 'px,' + (b.top - a.top - a.height / 2 + 9) + 'px)' },
    ], { duration:550 + i * 70, easing:'ease-in' });
    anim.onfinish = () => c.remove();
  }
}
function truck() {
  if (reduced() || !document.body.animate) return;
  const t = img(ART.car[rand(ART.car.length)], 'truck');
  fxLayer.append(t);
  const anim = t.animate([{ transform:'translateX(' + (window.innerWidth + 20) + 'px)' }, { transform:'translateX(-130px)' }], { duration:2600, easing:'linear' });
  anim.onfinish = () => t.remove();
}
function toast(text, icon) {
  const box = $('#toasts');
  const n = el('div', 'toast');
  if (icon) n.append(img(icon));
  n.append(el('span', null, text));
  box.append(n);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => n.remove(), 2600);
}

let audio = null;
const SOUNDS = {
  plant:[[220,0,.08],[330,.06,.08]], water:[[620,0,.05,'sine'],[930,.05,.08,'sine']], harvest:[[523,0,.07],[659,.07,.07],[784,.14,.1]],
  coin:[[988,0,.06],[1319,.06,.13]], level:[[523,0,.1],[659,.1,.1],[784,.2,.1],[1047,.3,.28]], no:[[150,0,.13,'sawtooth']], tap:[[440,0,.04]],
  chop:[[120,0,.08,'sawtooth'],[90,.05,.1]], bite:[[880,0,.06],[1175,.07,.06],[880,.14,.08]],
};
function sfx(name) {
  if (!S.sound || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const t0 = audio.currentTime;
    for (const [freq, at, dur, type] of SOUNDS[name]) {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = type || 'square';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.035, t0 + at);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g).connect(audio.destination);
      o.start(t0 + at);
      o.stop(t0 + at + dur + 0.02);
    }
  } catch (e) { /* no audio on this device */ }
}
const speaker = on => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9H3z"/>' +
  (on ? '<path d="M15 8.5a4.5 4.5 0 0 1 0 7v-2a2.6 2.6 0 0 0 0-3v-2zm0-4.3a8.2 8.2 0 0 1 0 15.600v-2a6.300 6.300 0 0 0 0-11.600v-2z"/>'
      : '<path d="M15 9l1.400-1.400L19 10.200l2.600-2.600L23 9l-2.600 2.600L23 14.200l-1.400 1.400L19 13l-2.600 2.600-1.400-1.400 2.600-2.600z"/>') + '</svg>';

/* ================= loop ================= */
function commit() {
  fillSlots(Date.now());
  fillWinter(Date.now());
  tickTown(Date.now());
  save();
  refresh();
}
function refresh() {
  const now = Date.now();
  renderHUD();
  renderActions();
  updateField(now);
  renderScene();
  updateHint(now);
  updateBadges();
  updateMissionChip();
  renderPanel();
  renderPlace(now);
}

let lastRobot = 0, lastPassive = 0, passiveDirty = false, lastCos = 0;
function robotStep(now) {
  if (!S.up.robot || !S.robotOn || now - lastRobot < robotGap()) return false;
  lastRobot = now;
  let i = S.plots.findIndex(p => ripe(p, now));
  if (i >= 0) {
    const c = S.plots[i].c;
    harvest(i, true);
    plant(i, c, true);
  } else if ((i = S.plots.findIndex(p => p && !p.w && !ripe(p, now))) >= 0) {
    water(i);
    bump('water', 1);
    fxText(plotEls[i].b, '', ART.w.drop);
  } else {
    const tree = robotPicksFruit() ? S.trees.findIndex(t => treeReady(t, now)) : -1;
    const k = Object.keys(S.pets).find(k => now >= S.pets[k]);
    if (tree >= 0) pickTree(tree, true);
    else if (k !== undefined) collectPet(k, true);
    else return false;
  }
  robotPoseUntil = now + 700;
  fillSlots(now);
  save(true, 30000);
  return true;
}

function tick() {
  const now = Date.now();
  // the phone slept or the tab was frozen: let the robot catch up
  if (S.lastActive && now - S.lastActive > 30000) {
    robotCatchUp(S.lastActive, now);
    S.lastActive = now;
    if (awayLog) save();
  }
  S.lastActive = now;
  if (ensureMissions()) passiveDirty = true;
  if (now - lastCos > 1500) { lastCos = now; if (checkCosmetics()) passiveDirty = true; }
  if (now >= S.weather.until) {
    S.weather = { k:S.weather.until ? pickWeather() : 'sunny', until:now + 60000 + rand(75000) };
    if (isWet()) toast('ฝนตกแล้ว ผักได้น้ำฟรีทุกแปลง', WEATHER[S.weather.k].img);
    passiveDirty = true;
  }
  if (isWet()) S.plots.forEach((_, i) => { if (water(i)) passiveDirty = true; });
  if (fillSlots(now)) passiveDirty = true;
  if (tickWorld(now)) passiveDirty = true;
  if (tickTown(now)) passiveDirty = true;
  socTick(now);

  // nobody should get stuck with nothing to do
  if (S.coins < CROPS[0].cost && S.plots.every(p => !p) && !Object.keys(S.inv).length) {
    S.coins += CROPS[0].cost * 8;
    toast('คุณยายข้างบ้านให้ทุนเมล็ดมานิดหน่อย', ART.people[25]);
    commit();
  }

  // the helper's seed money is not shown as a +/- chip: that is for what the player does
  const coinsBefore = S.coins;
  const robotActed = robotStep(now);
  if (hudCoins !== null) hudCoins += S.coins - coinsBefore;
  updateField(now);
  updatePets(now);
  BRIDGE.tickPest && BRIDGE.tickPest(now, {
    fieldEl,
    art: ART,
    getPlotCount: () => S.plots.length,
    getLevel: () => S.level,
    isSoundOn: () => S.sound,
    onReward: (coins, fert, xp) => {
      S.coins += coins;
      S.fert += fert;
      addXP(xp);
      toast('ไล่ตัวตุ่นป่วนสวน! +' + fmt(coins) + ' เหรียญ' + (fert ? ', ปุ๋ย +' + fert : '') + ', +' + xp + ' XP', ART.g.coin);
      if (NET_ON && acct) call('POST', '/farm/action', { kind:'pest_hit', detail:'mole', coinsDelta:coins, xpDelta:xp }).catch(() => {});
      commit();
    },
  });
  renderHUD();
  renderScene();
  updateHint(now);
  updateBadges();
  if (robotActed) renderActions();

  const p = activePanel();
  if (p === 'orders') {
    for (const e of document.querySelectorAll('#p-orders [data-slot]')) e.textContent = slotText(Number(e.dataset.slot), now);
  }
  if (p) renderPanel();
  renderPlace(now);
  updateMissionChip();
  if (awayLog && !document.hidden && !dialogOpen && !dialogQueue.length && !cloud.busy && !cloud.loading) showAway();

  if (passiveDirty && now - lastPassive > 5000) { lastPassive = now; passiveDirty = false; save(false); }
}

function paintSound() {
  for (const b of document.querySelectorAll('[data-snd]')) {
    b.innerHTML = speaker(S.sound) + '<span>เสียงเกม</span><b>' + (S.sound ? 'เปิด' : 'ปิด') + '</b>';
    b.setAttribute('aria-pressed', String(S.sound));
  }
}

function rebuild() {
  const now = Date.now();
  fillSlots(now);
  fillWinter(now);
  ensureMissions();
  if (S.level < (LOCKS[place] || 1)) place = 'farm';
  paintSound();
  buildField();
  buildYard();
  buildOrchard();
  buildMap();
  buildForest();
  buildMine();
  buildSnow();
  buildTown();
  panelSig = winterSig = houseSig = townSig = '';
  hudCoins = null;
  showPlace();
  refresh();
}
/* ================= goods beyond vegetables ================= */
const LOCKS = { orchard:3, forest:5, snow:8, town:12, mine:20 };

// fruit: a tree is planted once and picked again and again
const FRUIT_LVL = [3,3,5,7,9,11,13,15,18,21,24,28];
const FRUITS = ['มะนาว','กล้วย','ฝรั่ง','ส้ม','ชมพู่','มะละกอ','มะม่วง','ลำไย','เงาะ','มะพร้าว','มังคุด','ทุเรียน'].map((name, i) => {
  const regrow = 90 + 25 * i;
  const sell = Math.round(regrow * (0.8 + 0.1 * i) / 4);
  return { i, key:'f' + i, kind:'fruit', name, img:ART.fr[i], sell, regrow, first:Math.round(regrow * 1.5 + 60),
    sapling:Math.round(sell * 15 / 10) * 10, lvl:FRUIT_LVL[i], xp:Math.round(2 * Math.pow(regrow, 0.62)) };
});

// [name, sell price, how often it turns up]
const WILD = [['ไม้ท่อน',12,20],['ก้อนหิน',10,18],['เห็ดฟาง',25,16],['ไม้ไผ่',35,12],['ผักหวานป่า',45,10],['เห็ดโคน',70,7],['รังผึ้ง',120,5],['กล้วยไม้ป่า',200,3],['อัญมณี',800,1]]
  .map(([name, sell, weight], i) => ({ i, key:'w' + i, kind:'wild', name, img:ART.wild[i], sell, weight, xp:Math.round(Math.sqrt(sell)) }));
const MUSHROOMS = [2, 5];

const FISH = [['ปลาซิว',20,30],['ปลาเทราต์',40,25],['ปลาค็อด',60,18],['ปลาแซลมอน',90,14],['ปลาหมึก',130,7],['ปลาทอง',500,3],['รองเท้าเก่า',1,3]]
  .map(([name, sell, weight], i) => ({ i, key:'x' + i, kind:'fish', name, img:ART.fish[i], sell, weight, xp:i === 6 ? 1 : Math.round(Math.sqrt(sell) * 1.5) }));
const BOOT = 'x6';

// everything that can sit in the barn, vegetables first
const GOODS = Object.create(null);
for (const c of CROPS) { c.key = String(c.id); c.kind = 'veg'; GOODS[c.key] = c; }
for (const g of [...FRUITS, ...WILD, ...FISH]) GOODS[g.key] = g;

// dishes from the village restaurant: [name, kitchen level, seconds on the stove, ingredients]
const DISH_PAY = [0, 2, 6, 15]; // coins per second of cooking, by kitchen level
const DISHES = [
  ['สลัดผักสวนครัว', 1, 30, { 2:3, 4:2, 9:2 }],
  ['ตำแตง', 1, 30, { 9:3, 11:2, f0:1 }],
  ['ซุปฟักทอง', 1, 45, { 49:2, 13:1 }],
  ['ข้าวโพดอบเนย', 1, 40, { 24:4 }],
  ['ผัดเห็ดฟาง', 1, 45, { w2:3, 1:3, 20:2 }],
  ['น้ำมะนาวสะระแหน่', 1, 30, { f0:3, 5:3 }],
  ['ส้มตำ', 2, 90, { f5:2, 12:3, 11:2, f0:1 }],
  ['ผัดผักรวม', 2, 90, { 29:2, 30:2, 4:3 }],
  ['ต้มยำปลา', 2, 120, { x1:2, 10:3, 38:2, f0:2 }],
  ['กล้วยบวชชี', 2, 100, { f1:4, f9:2 }],
  ['ข้าวเหนียวมะม่วง', 2, 120, { f6:3, f9:1 }],
  ['แกงเห็ดผักหวาน', 2, 120, { w4:3, w5:2, 13:3 }],
  ['ปลาแซลมอนย่างสมุนไพร', 3, 180, { x3:2, 45:3, 46:2 }],
  ['หมึกผัดพริกหยวก', 3, 180, { x4:2, 22:3, 20:3 }],
  ['พายฟักทอง', 3, 240, { 49:5, w6:1 }],
  ['สลัดอาร์ติโชก', 3, 200, { 48:3, 47:3, f3:2 }],
  ['ฟรุตพันช์', 3, 200, { f7:2, f8:2, f10:2 }],
  ['เค้กทุเรียน', 3, 300, { f11:3, f9:2, w6:1 }],
].map(([name, tier, time, needs], i) => {
  const items = Object.entries(needs).map(([k, q]) => ({ k, q }));
  const worth = f => items.reduce((a, it) => a + f(GOODS[it.k]) * it.q, 0);
  return { i, key:'d' + i, kind:'dish', name, img:ART.dish[i], tier, time, items,
    sell:Math.round((worth(g => g.sell) * 1.8 + time * DISH_PAY[tier]) / 10) * 10,
    xp:Math.round(worth(g => g.xp) * 0.5 + time / 3) };
});
for (const d of DISHES) GOODS[d.key] = d;
const GOOD_RANK = Object.create(null);
[...CROPS, ...FRUITS, ...WILD, ...FISH, ...DISHES].forEach((g, i) => { GOOD_RANK[g.key] = i; });

/* ================= village buildings ================= */
// cost[n] / mats[n]: what level n + 1 needs
const BUILD_MATS = [{ w0:10, w1:8 }, { w0:25, w1:20, w3:8 }, { w0:50, w1:40, w3:20 }];
const MAT_PRICE = { w0:1500, w1:1500, w3:4000, w8:250000 }; // what a missing piece costs from the builder
const BUILDINGS = [
  { id:'kitchen', name:'ร้านอาหาร', cost:[150000, 600000, 2000000], x:23, y:76,
    perks:['เตา 1 หัว ปรุงได้ 6 เมนู', 'เตา 2 หัว ปรุงได้ 12 เมนู', 'เตา 3 หัว ปรุงได้ครบ 18 เมนู'] },
  { id:'harbor', name:'ท่าเรือ', cost:[200000, 800000, 2500000], x:66, y:91,
    perks:['เรือ 3 ลัง จ่าย 1.8 เท่าของราคาตลาด', 'เรือ 4 ลัง จ่าย 2.2 เท่า', 'เรือ 5 ลัง จ่าย 2.6 เท่า มีลุ้นอัญมณี'] },
  { id:'clock', name:'หอนาฬิกา', cost:[120000, 500000, 1500000], x:75, y:38,
    perks:['หุ่นยนต์ทำงานตอนปิดเว็บได้ 9 รอบ (เดิม 6)', 'ได้ 12 รอบ และหุ่นยนต์เก็บผลไม้ให้ด้วย', 'ได้ 18 รอบ'] },
  { id:'fountain', name:'น้ำพุนำโชค', cost:[100000, 450000, 1800000], x:50, y:58,
    perks:['มีโอกาส 10% ได้ผักเพิ่มอีกชิ้น หรือผลไม้เป็นสองเท่า', 'โอกาสเพิ่มเป็น 20%', 'โอกาสเพิ่มเป็น 30%'] },
  { id:'museum', name:'พิพิธภัณฑ์', cost:[80000, 400000, 1200000], x:25, y:38,
    perks:['เปิดห้องผัก', 'เปิดห้องผลไม้และของป่า', 'เปิดห้องปลาและอาหาร'] },
];
const BUILDING = Object.create(null);
for (const b of BUILDINGS) BUILDING[b.id] = b;
const MONUMENT = { cost:8000000, mats:{ w8:2, w0:60, w1:60 } };
const MAX_BUILD = BUILDINGS.length * 3;
const STOVE_MAX = 3;
const SHIP_CRATES = [0, 3, 4, 5], SHIP_PAY = [0, 1.8, 2.2, 2.6], SHIP_MINUTES = [0, 4, 6, 8], SHIP_FERT = [0, 2, 3, 4];
const ROBOT_ROUNDS = [6, 9, 12, 18], LUCK = [0, 0.1, 0.2, 0.3];
const MUSEUM_WINGS = [
  { id:'veg', name:'ผัก', level:1, list:CROPS },
  { id:'fruit', name:'ผลไม้', level:2, list:FRUITS },
  { id:'wild', name:'ของป่า', level:2, list:WILD },
  { id:'fish', name:'ปลา', level:3, list:FISH },
  { id:'dish', name:'อาหาร', level:3, list:DISHES },
];
const MUSEUM_TOTAL = MUSEUM_WINGS.reduce((a, w) => a + w.list.length, 0);

/* ================= furniture ================= */
// [id, name, layer, width, depth (wall items: height), price, comfort] — sizes match tools/art_furn.py
const FURNITURE = [
  ['mat','เสื่อกก','rug',3,2,200,3], ['chair','เก้าอี้ไม้','floor',1,1,150,3], ['plant','กระถางต้นไม้','floor',1,1,250,4],
  ['table','โต๊ะไม้','floor',2,1,300,5], ['clock','นาฬิกาแขวน','wall',1,1,350,4], ['teddy','ตุ๊กตาหมี','floor',1,1,400,6],
  ['fan','พัดลม','floor',1,1,450,5], ['wallshelf','ชั้นติดผนัง','wall',2,1,450,5], ['window','หน้าต่างผ้าม่าน','wall',2,2,500,6],
  ['daybed','แคร่ไม้ไผ่','floor',3,1,500,7], ['bed','เตียงนอน','floor',2,2,600,12], ['rug','พรมลายทาง','rug',3,2,600,8],
  ['mirror','กระจกเงา','wall',1,2,650,7], ['lamp','โคมไฟตั้งพื้น','floor',1,1,700,7], ['painting','ภาพวิว','wall',2,1,800,8],
  ['pantry','ตู้กับข้าว','floor',2,1,900,9], ['bookshelf','ตู้หนังสือ','floor',2,1,1200,12], ['sofa','โซฟา','floor',3,1,1500,15],
  ['wardrobe','ตู้เสื้อผ้า','floor',2,1,1800,12], ['fridge','ตู้เย็น','floor',1,1,2500,14], ['tv','โทรทัศน์','floor',2,1,3000,18],
  ['aquarium','ตู้ปลา','floor',2,1,3500,20], ['fireplace','เตาผิง','floor',2,1,4500,26], ['piano','เปียโน','floor',2,1,8000,40],
  // only from winter orders
  ['xtree','ต้นสนประดับไฟ','floor',1,1,0,25], ['snowglobe','โต๊ะสโนว์โกลบ','floor',1,1,0,20], ['rocking','เก้าอี้โยก','floor',1,1,0,18], ['fur','พรมขนสัตว์','rug',3,2,0,22],
].map(([id, name, layer, w, d, price, comfort]) => ({ id, name, layer, w, d, price, comfort, img:ART.fu[id] }));
const FURN = Object.create(null);
for (const f of FURNITURE) FURN[f.id] = f;
const WINTER_GIFTS = FURNITURE.filter(f => !f.price).map(f => f.id);
const FURN_MAX = 6; // of any one kind

const WALLPAPERS = [['cream','ครีมลายดอก',0],['sky','ฟ้าลายทาง',300],['rose','ชมพูหัวใจ',300],['mint','มิ้นต์ใบไม้',500],['planks','ผนังไม้',800]];
const FLOORINGS = [['oak','ไม้อ่อน',0],['walnut','ไม้เข้ม',400],['tile','กระเบื้อง',600],['carpet','พรมแดง',900]];
const ROOM_W = 8, WALL_ROWS = 3, ROOM_H = 7;

/* ================= other limits ================= */
const TREE_START = 3, TREE_MAX = 12, FRUIT_YIELD = 4;
const FOREST_SPOTS = 8, PINES = 2, PINE_HP = 4;
const BAIT_MAX = 8, BAIT_MS = 40000;
const WINTER_SLOTS = 2;
/* ================= saved fields added by the later features =================
   The save keeps v:1 so nothing already stored is lost; these fields are simply added. */
const STAT_KEYS = ['harvest','orders','plant','water','earn','pet','fruit','forage','fish','missions','mine'];
const EXT_KEYS = ['lastActive','missions','ach','trees','forest','bait','baitAt','winter','furn','room','paint','town','me','x5'];

function freshExt() {
  return {
    ext:2, lastActive:0, missions:null, ach:{},
    trees:Array(TREE_START).fill(null),
    forest:{ spots:Array.from({ length:FOREST_SPOTS }, () => ({ k:-1, at:0 })), pines:Array.from({ length:PINES }, () => ({ hp:PINE_HP, at:0 })) },
    bait:BAIT_MAX, baitAt:0,
    winter:{ orders:Array(WINTER_SLOTS).fill(null), slotAt:Array(WINTER_SLOTS).fill(0), done:0 },
    furn:{ bed:1, table:1 },
    room:{ items:[{ id:'bed', x:0, y:3 }, { id:'table', x:5, y:5 }], wall:'cream', floor:'oak' },
    paint:{ cream:true, oak:true },
    town:freshTown(),
    me:freshMe(),
    x5:freshX5(),
  };
}
// the village keeps all of its own numbers together, so it can be carried over as one piece
function freshTown() {
  return {
    lv:Object.fromEntries(BUILDINGS.map(b => [b.id, 0])), monument:false,
    stoves:Array(STOVE_MAX).fill(null), cooked:0,
    ship:null, shipAt:0, voyages:0,
    donated:{}, museumPaid:0,
  };
}
function normalizeTown(t, town) {
  const num = (x, def) => Number.isFinite(x) ? x : def;
  const whole = (x, def) => Math.max(0, Math.floor(num(x, def)));
  for (const b of BUILDINGS) town.lv[b.id] = Math.min(3, whole(t.lv && t.lv[b.id], 0));
  town.monument = !!t.monument;
  town.stoves = town.stoves.map((_, i) => {
    const s = t.stoves && t.stoves[i];
    return (s && DISHES[s.r] && Number.isFinite(s.t) && s.d > 0) ? { r:Number(s.r), t:s.t, d:s.d } : null;
  });
  town.cooked = whole(t.cooked, 0);
  const sh = t.ship;
  if (sh && Array.isArray(sh.crates) && sh.crates.length && sh.crates.every(c => c && GOODS[c.k] && c.q > 0) && Number.isFinite(sh.reward)) {
    town.ship = { crates:sh.crates.slice(0, 5).map(c => ({ k:String(c.k), q:whole(c.q, 1), done:!!c.done })),
      reward:whole(sh.reward, 0), xp:whole(sh.xp, 0), back:num(sh.back, 0) };
  }
  town.shipAt = num(t.shipAt, 0);
  town.voyages = whole(t.voyages, 0);
  for (const k in t.donated || {}) if (GOODS[k] && t.donated[k]) town.donated[k] = true;
  town.museumPaid = whole(t.museumPaid, 0);
}

const validOrder = o => (o && Array.isArray(o.items) && o.items.length && o.items.every(i => i && GOODS[i.k] && i.q > 0) && Number.isFinite(o.reward) && PEOPLE[o.who])
  ? { who:Number(o.who), items:o.items.map(i => ({ k:String(i.k), q:Math.max(1, Math.floor(i.q)) })), reward:Math.max(0, Math.floor(o.reward)), xp:Math.max(0, Math.floor(o.xp) || 0) }
  : null;

function normalizeExt(d, s) {
  const num = (x, def) => Number.isFinite(x) ? x : def;
  const whole = (x, def) => Math.max(0, Math.floor(num(x, def)));
  s.lastActive = whole(d.lastActive, 0);
  for (const k of STAT_KEYS) s.stats[k] = whole(d.stats && d.stats[k], 0);

  const m = d.missions;
  if (m && typeof m.day === 'string' && Array.isArray(m.list)) {
    const list = m.list.slice(0, 3)
      .filter(x => x && Object.prototype.hasOwnProperty.call(MISSION_TYPES, x.type) && x.goal > 0 && (x.type !== 'crop' || CROPS[x.key]))
      .map(x => ({ type:x.type, key:x.type === 'crop' ? Number(x.key) : null, goal:whole(x.goal, 1), n:Math.min(whole(x.n, 0), whole(x.goal, 1)), got:!!x.got }));
    if (list.length) s.missions = { day:m.day, list, bonus:!!m.bonus };
  }
  for (const a of ACHIEVEMENTS) if (d.ach && d.ach[a.id] > 0) s.ach[a.id] = Math.min(a.tiers.length, whole(d.ach[a.id], 0));

  if (Array.isArray(d.trees)) {
    s.trees = d.trees.slice(0, TREE_MAX).map(t => (t && FRUITS[t.f] && Number.isFinite(t.t) && t.d > 0)
      ? { f:Number(t.f), t:t.t, d:t.d, r:whole(t.r, 0) } : null);
    while (s.trees.length < TREE_START) s.trees.push(null);
  }

  const f = d.forest;
  if (f && Array.isArray(f.spots)) s.forest.spots = s.forest.spots.map((def, i) => { const x = f.spots[i]; return x ? { k:WILD[x.k] ? Number(x.k) : -1, at:num(x.at, 0) } : def; });
  if (f && Array.isArray(f.pines)) s.forest.pines = s.forest.pines.map((def, i) => { const x = f.pines[i]; return x ? { hp:Math.min(PINE_HP, whole(x.hp, PINE_HP)), at:num(x.at, 0) } : def; });

  s.bait = Math.min(BAIT_MAX, whole(d.bait, BAIT_MAX));
  s.baitAt = num(d.baitAt, 0);
  const w = d.winter;
  if (w) {
    s.winter.orders = s.winter.orders.map((_, i) => validOrder(w.orders && w.orders[i]));
    s.winter.slotAt = s.winter.slotAt.map((_, i) => num(w.slotAt && w.slotAt[i], 0));
    s.winter.done = whole(w.done, 0);
  }

  if (d.town && typeof d.town === 'object') normalizeTown(d.town, s.town);
  if (d.me && typeof d.me === 'object') normalizeMe(d.me, s.me);
  if (d.x5 && typeof d.x5 === 'object') normalizeX5(d.x5, s.x5);

  if (d.furn && typeof d.furn === 'object') {
    s.furn = {};
    for (const id in d.furn) if (FURN[id] && d.furn[id] > 0) s.furn[id] = Math.min(FURN_MAX, whole(d.furn[id], 0));
    const room = d.room || {}, placed = {};
    s.room.items = (Array.isArray(room.items) ? room.items : []).filter(it => {
      if (!it || !FURN[it.id] || !Number.isInteger(it.x) || !Number.isInteger(it.y) || !inBounds(it.id, it.x, it.y)) return false;
      placed[it.id] = (placed[it.id] || 0) + 1;
      return placed[it.id] <= (s.furn[it.id] || 0);
    }).map(it => ({ id:it.id, x:it.x, y:it.y }));
    for (const [k] of [...WALLPAPERS, ...FLOORINGS]) if (d.paint && d.paint[k]) s.paint[k] = true;
    if (WALLPAPERS.some(p => p[0] === room.wall) && s.paint[room.wall]) s.room.wall = room.wall;
    if (FLOORINGS.some(p => p[0] === room.floor) && s.paint[room.floor]) s.room.floor = room.floor;
  }
}

// A save written by the first version has none of these fields: keep what this page already had.
function carryExt(from, to) {
  for (const k of EXT_KEYS) to[k] = JSON.parse(JSON.stringify(from[k]));
  to.lastActive = to.savedAt;
  for (const k of STAT_KEYS) if (k !== 'harvest' && k !== 'orders') to.stats[k] = from.stats[k];
  for (const bag of ['inv', 'seen']) for (const k of Object.keys(from[bag])) if (GOODS[k] && GOODS[k].kind !== 'veg') to[bag][k] = from[bag][k];
}

// A save written before the village existed (an older tab, say) must not wipe what was built.
function carryTown(from, to) {
  to.town = JSON.parse(JSON.stringify(from.town));
  for (const bag of ['inv', 'seen']) for (const k of Object.keys(from[bag])) if (GOODS[k] && GOODS[k].kind === 'dish') to[bag][k] = from[bag][k];
}
const townStarted = s => s.town.monument || Object.values(s.town.lv).some(Boolean) || Object.keys(s.town.donated).length > 0;
// a second copy that older versions of the page never touch
const TOWN_KEY = 'pixel-veg-garden:town';
function saveTownBackup() {
  if (!townStarted(S)) { try { localStorage.removeItem(TOWN_KEY); } catch (e) { /* private window */ } return; }
  const dishes = bag => Object.fromEntries(Object.entries(S[bag]).filter(([k]) => GOODS[k] && GOODS[k].kind === 'dish'));
  try { localStorage.setItem(TOWN_KEY, JSON.stringify({ town:S.town, inv:dishes('inv'), seen:dishes('seen') })); }
  catch (e) { /* private window */ }
}
function loadTownBackup() {
  try {
    const raw = JSON.parse(localStorage.getItem(TOWN_KEY));
    if (!raw || !raw.town) return null;
    const s = { town:freshTown(), inv:{}, seen:{} };
    normalizeTown(raw.town, s.town);
    for (const bag of ['inv', 'seen']) for (const k in raw[bag] || {}) if (GOODS[k] && raw[bag][k] > 0) s[bag][k] = Math.floor(raw[bag][k]);
    return s;
  } catch (e) { return null; }
}

// goods that are not planted in the vegetable field
function addGood(key, n) {
  S.inv[key] = (S.inv[key] || 0) + n;
  S.seen[key] = (S.seen[key] || 0) + n;
}
/* ================= daily missions ================= */
const MISSION_TYPES = {
  harvest:{ icon:() => ART.t.wheelbarrow, text:m => 'เก็บเกี่ยวผัก ' + m.goal + ' ชิ้น', goal:L => 5 * Math.round((12 + Math.min(L, 30)) / 5) },
  crop:{ icon:m => CROPS[m.key].img, text:m => 'เก็บ' + CROPS[m.key].name + ' ' + m.goal + ' ชิ้น', goal:() => 8 },
  plant:{ icon:() => ART.t.trowel, text:m => 'หว่านเมล็ด ' + m.goal + ' แปลง', goal:L => 5 * Math.round((12 + Math.min(L, 30) / 2) / 5) },
  water:{ icon:() => ART.w.drop, text:m => 'รดน้ำ ' + m.goal + ' แปลง', goal:() => 8 },
  order:{ icon:() => ART.car[0], text:m => 'ส่งออเดอร์ ' + m.goal + ' ครั้ง', goal:L => L < 8 ? 2 : 3 },
  earn:{ icon:() => ART.g.coin, text:m => 'ขายของให้ได้ ' + fmt(m.goal) + ' เหรียญ', goal:L => Math.round((200 + 90 * L) / 50) * 50 },
  mine:{ icon:() => ART.ore[0], text:m => 'ขุดแร่ ' + m.goal + ' ก้อน', goal:() => 6, when:() => S.level >= LOCKS.mine },
  pet:{ icon:() => ART.animals[29], text:m => 'รับของฝากจากสัตว์ ' + m.goal + ' ครั้ง', goal:() => 5, when:() => Object.keys(S.pets).length > 0 },
  fruit:{ icon:() => ART.fr[3], text:m => 'เก็บผลไม้ ' + m.goal + ' ลูก', goal:() => 8, when:() => S.trees.some(Boolean) },
  forage:{ icon:() => ART.wild[2], text:m => 'เก็บของป่า ' + m.goal + ' ชิ้น', goal:() => 8, when:() => S.level >= LOCKS.forest },
  fish:{ icon:() => ART.fish[0], text:m => 'ตกปลา ' + m.goal + ' ตัว', goal:() => 3, when:() => S.level >= LOCKS.snow },
  cook:{ icon:() => ART.dish[2], text:m => 'ปรุงอาหาร ' + m.goal + ' จาน', goal:() => 3, when:() => townLv('kitchen') > 0 },
  cargo:{ icon:() => ART.town.crate, text:m => 'ขนของขึ้นเรือ ' + m.goal + ' ลัง', goal:() => 3, when:() => townLv('harbor') > 0 },
};
const missionPay = () => ({ coins:Math.round((50 + 20 * S.level) / 10) * 10, xp:15 + 6 * S.level });
const bonusPay = () => ({ coins:100 + 34 * S.level, fert:3 });

function newMissions() {
  const rest = Object.keys(MISSION_TYPES).filter(t => t !== 'crop' && t !== 'harvest' && (!MISSION_TYPES[t].when || MISSION_TYPES[t].when()));
  const pick = [Math.random() < 0.5 ? 'harvest' : 'crop'];
  while (pick.length < 3 && rest.length) pick.push(rest.splice(rand(rest.length), 1)[0]);
  const list = pick.map(type => {
    let key = null;
    if (type === 'crop') {
      // a vegetable that does not take long, among the newest ones
      const quick = CROPS.filter(c => c.lvl <= S.level && c.grow <= 150).slice(-8);
      key = quick[rand(quick.length)].id;
    }
    return { type, key, goal:MISSION_TYPES[type].goal(S.level), n:0, got:false };
  });
  return { day:today(), list, bonus:false };
}
function ensureMissions() {
  if (S.missions && S.missions.day === today()) return false;
  S.missions = newMissions();
  return true;
}
// something the player did: feeds lifetime numbers and today's missions
function bump(type, n = 1, key) {
  // vegetable and order totals are counted where they happen
  if (type !== 'harvest' && type in S.stats) S.stats[type] += n;
  seasonAdd(type, n);
  if (!S.missions) return;
  for (const m of S.missions.list) {
    const match = m.type === type || (m.type === 'crop' && type === 'harvest' && m.key === Number(key));
    if (!match || m.n >= m.goal) continue;
    m.n = Math.min(m.goal, m.n + n);
    if (m.n >= m.goal) toast('ภารกิจสำเร็จ: ' + MISSION_TYPES[m.type].text(m), ART.ic.scroll);
  }
}
function claimMission(i, from) {
  const m = S.missions && S.missions.list[i];
  if (!m || m.got || m.n < m.goal) return;
  const pay = missionPay();
  m.got = true;
  S.coins += pay.coins;
  S.stats.missions++;
  seasonAdd('missions', 1);
  sfx('coin');
  coinFly(from);
  addXP(pay.xp);
  commit();
}
function claimBonus() {
  const ms = S.missions;
  if (!ms || ms.bonus || !ms.list.every(m => m.got)) return;
  ms.bonus = true;
  const pay = bonusPay();
  S.coins += pay.coins;
  S.fert += pay.fert;
  const gifts = FURNITURE.filter(f => f.price && f.price <= 2000 && !S.furn[f.id]);
  const gift = gifts.length ? gifts[rand(gifts.length)] : null;
  if (gift) addFurniture(gift.id);
  sfx('level');
  toast('โบนัสวันนี้: ' + fmt(pay.coins) + ' เหรียญ ปุ๋ย ' + pay.fert + (gift ? ' และ' + gift.name : ''), gift ? gift.img : ART.g.chest);
  commit();
}

/* ================= achievements ================= */
const ACHIEVEMENTS = [
  { id:'harvest', name:'นักปลูกผัก', text:'เก็บเกี่ยวผักสะสม', icon:() => ART.t.wheelbarrow, tiers:[100,500,2000,8000], get:() => S.stats.harvest },
  { id:'orders', name:'ขวัญใจชาวบ้าน', text:'ส่งออเดอร์สะสม', icon:() => ART.car[2], tiers:[10,40,150,500], get:() => S.stats.orders },
  { id:'earn', name:'พ่อค้าแม่ขาย', text:'ขายของได้สะสม (เหรียญ)', icon:() => ART.g.bag, tiers:[5000,50000,250000,1000000], get:() => S.stats.earn },
  { id:'plots', name:'เจ้าของที่ดิน', text:'จำนวนแปลงผัก', icon:() => ART.v.plot_full, tiers:[12,18,24], get:() => S.plots.length },
  { id:'level', name:'ชาวสวนมือโปร', text:'เลเวล', icon:() => ART.g.gem, tiers:[5,10,20,30], get:() => S.level },
  { id:'veg', name:'นักสะสมผัก', text:'ชนิดผักในสมุด', icon:() => ART.veg[17], tiers:[10,25,50], get:() => CROPS.filter(c => S.seen[c.key]).length },
  { id:'pets', name:'เพื่อนรักสัตว์', text:'สัตว์ที่เลี้ยง', icon:() => ART.animals[3], tiers:[5,15,30,47], get:() => Object.keys(S.pets).length },
  { id:'fruit', name:'เจ้าของสวนผลไม้', text:'เก็บผลไม้สะสม', icon:() => ART.fr[6], tiers:[20,150,600,2000], get:() => S.stats.fruit },
  { id:'kinds', name:'สวนครบรส', text:'ชนิดผลไม้ที่เคยเก็บ', icon:() => ART.fr[11], tiers:[4,8,12], get:() => FRUITS.filter(f => S.seen[f.key]).length },
  { id:'forage', name:'นักเดินป่า', text:'เก็บของป่าสะสม', icon:() => ART.wild[5], tiers:[20,150,600], get:() => S.stats.forage },
  { id:'fish', name:'เซียนตกปลา', text:'ตกปลาสะสม', icon:() => ART.fish[3], tiers:[10,60,250], get:() => S.stats.fish },
  { id:'home', name:'บ้านแสนสุข', text:'คะแนนความน่าอยู่ของบ้าน', icon:() => ART.fu.sofa, tiers:[40,100,200], get:() => comfort() },
  { id:'build', name:'ผู้สร้างเมือง', text:'ขั้นอาคารในหมู่บ้าน', icon:() => ART.town.clock[1], tiers:[1,5,10,15], get:() => totalLevels() },
  { id:'cook', name:'เชฟประจำหมู่บ้าน', text:'ปรุงอาหารสะสม', icon:() => ART.dish[6], tiers:[10,50,200,600], get:() => S.town.cooked },
  { id:'voyage', name:'เจ้าของกองเรือ', text:'ส่งเรือสะสม', icon:() => ART.town.ship, tiers:[3,15,50,150], get:() => S.town.voyages },
  { id:'museum', name:'ภัณฑารักษ์', text:'ของที่จัดแสดง', icon:() => ART.town.museum[1], tiers:[10,30,60,96], get:() => donatedCount() },
  { id:'daily', name:'ขยันทุกวัน', text:'ทำภารกิจประจำวันสำเร็จ', icon:() => ART.ic.scroll, tiers:[5,30,100], get:() => S.stats.missions },
];
const TIER_PAY = [[200,1],[800,2],[3000,4],[10000,6]];
function achInfo(a) {
  const got = S.ach[a.id] || 0, v = a.get(), next = a.tiers[got];
  return { got, v, next, ready:next !== undefined && v >= next };
}
function claimAch(a, from) {
  const info = achInfo(a);
  if (!info.ready) return;
  const [coins, fert] = TIER_PAY[info.got];
  S.coins += coins;
  S.fert += fert;
  S.ach[a.id] = info.got + 1;
  sfx('level');
  coinFly(from);
  toast(a.name + ' ขั้น ' + (info.got + 1) + ': ' + fmt(coins) + ' เหรียญ ปุ๋ย ' + fert, ART.ic.trophy);
  commit();
}

const missionsReady = () => !S.missions ? 0 : S.missions.list.filter(m => !m.got && m.n >= m.goal).length +
  (!S.missions.bonus && S.missions.list.every(m => m.got) ? 1 : 0);
const awardsReady = () => ACHIEVEMENTS.filter(a => achInfo(a).ready).length;

function updateMissionChip() {
  const list = S.missions ? S.missions.list : [];
  const done = list.filter(m => m.n >= m.goal).length;
  const text = done + '/' + list.length;
  const chip = $('#missionBtn');
  if ($('#missionN').textContent !== text) $('#missionN').textContent = text;
  const ready = missionsReady() > 0;
  chip.classList.toggle('ready', ready);
  chip.setAttribute('aria-label', 'ภารกิจวันนี้ สำเร็จ ' + done + ' จาก ' + list.length + (ready ? ' มีรางวัลรอรับ' : ''));
}

/* ================= the book: missions, achievements, collections ================= */
let bookView = 'dress';
let shelf = 'veg';

function meter(value, goal) {
  const m = el('div', 'meter'), i = el('i');
  i.style.width = Math.min(100, goal ? value / goal * 100 : 100) + '%';
  m.append(i);
  return m;
}
function segmented(options, current, onPick, cls) {
  const seg = el('div', cls || 'seg');
  for (const [key, label, count] of options) {
    const b = btn(label, null, () => onPick(key));
    b.setAttribute('aria-pressed', String(current === key));
    if (count) b.append(el('i', 'count', String(count)));
    seg.append(b);
  }
  return seg;
}

function renderMissions(root) {
  const ms = S.missions;
  const list = el('div', 'list');
  const pay = missionPay();
  ms.list.forEach((m, i) => {
    const type = MISSION_TYPES[m.type];
    const card = el('div', 'card'), body = el('div', 'grow'), meta = el('div', 'meta');
    meta.append(document.createTextNode(fmt(m.n) + '/' + fmt(m.goal) + ' · '), money(pay.coins), document.createTextNode(' +' + pay.xp + ' XP'));
    body.append(el('div', 'title', type.text(m)), meter(m.n, m.goal), meta);
    let action;
    if (m.got) action = lockedButton('รับแล้ว');
    else {
      action = btn('รับรางวัล', 'btn', () => claimMission(i, action));
      action.disabled = m.n < m.goal;
    }
    card.append(img(type.icon(m), 'pic'), body, action);
    list.append(card);
  });
  const bonus = bonusPay();
  const card = el('div', 'card bonus'), body = el('div', 'grow'), meta = el('div', 'meta');
  meta.append(money(bonus.coins), document.createTextNode(' · ปุ๋ย ' + bonus.fert + ' · เฟอร์นิเจอร์สุ่ม 1 ชิ้น'));
  body.append(el('div', 'title', 'โบนัสครบทั้ง 3 ภารกิจ'), meta);
  let action;
  if (ms.bonus) action = lockedButton('รับแล้ว');
  else {
    action = btn('รับโบนัส', 'btn', claimBonus);
    action.disabled = !ms.list.every(m => m.got);
  }
  card.append(img(ART.g.chest, 'pic'), body, action);
  list.append(card);
  root.append(list, el('p', 'sub foot', 'ภารกิจชุดใหม่มาทุกวันหลังเที่ยงคืน'));
}

function renderAwards(root) {
  const list = el('div', 'list');
  const rank = a => { const x = achInfo(a); return x.ready ? 0 : x.next === undefined ? 2 : 1; };
  for (const a of ACHIEVEMENTS.slice().sort((x, y) => rank(x) - rank(y))) {
    const info = achInfo(a);
    const card = el('div', 'card'), body = el('div', 'grow'), title = el('div', 'title', a.name);
    const stars = el('span', 'stars', '★'.repeat(info.got) + '☆'.repeat(a.tiers.length - info.got));
    stars.setAttribute('aria-label', 'สำเร็จ ' + info.got + ' จาก ' + a.tiers.length + ' ขั้น');
    title.append(' ', stars);
    const goal = info.next === undefined ? a.tiers[a.tiers.length - 1] : info.next;
    body.append(title, el('div', 'meta', a.text + ' ' + fmt(Math.min(info.v, goal)) + '/' + fmt(goal)), meter(info.v, goal));
    let action;
    if (info.next === undefined) action = lockedButton('ครบแล้ว');
    else {
      const [coins] = TIER_PAY[info.got];
      action = btn('', 'btn', () => claimAch(a, action));
      action.append(img(ART.g.coin), document.createTextNode(fmt(coins)));
      action.disabled = !info.ready;
      action.setAttribute('aria-label', 'รับรางวัล ' + fmt(coins) + ' เหรียญ');
    }
    card.append(img(a.icon(), 'pic'), body, action);
    list.append(card);
  }
  root.append(list);
}

function renderShelf(root) {
  const have = list => list.filter(g => S.seen[g.key]).length;
  const own = Object.keys(S.pets).length;
  root.append(segmented([
    ['veg', 'ผัก ' + have(CROPS) + '/' + CROPS.length],
    ['fruit', 'ผลไม้ ' + have(FRUITS) + '/' + FRUITS.length],
    ['wild', 'ของป่า ' + have(WILD) + '/' + WILD.length],
    ['fish', 'ปลา ' + have(FISH) + '/' + FISH.length],
    ['dish', 'อาหาร ' + have(DISHES) + '/' + DISHES.length],
    ['pet', 'สัตว์ ' + own + '/' + ANIMALS.length],
  ], shelf, key => { shelf = key; renderPanel(true); }, 'chips-seg'));
  const grid = el('div', 'grid');
  const tile = (pic, name, known, note) => {
    const t = el('div', 'tile' + (known ? '' : ' unknown'));
    t.append(img(pic, 'pic'), el('div', 'title', known ? name : '???'), el('div', 'meta', note));
    grid.append(t);
  };
  if (shelf === 'veg') {
    root.append(el('p', 'sub', 'เก็บผักครบทุก 10 ชนิดรับรางวัลเหรียญ'));
    for (const c of CROPS) {
      const n = S.seen[c.key] || 0;
      tile(c.img, c.name, n, n ? 'เก็บแล้ว ' + fmt(n) : c.lvl > S.level ? 'เลเวล ' + c.lvl : 'ยังไม่เคยปลูก');
    }
  } else if (shelf === 'pet') {
    for (const a of ANIMALS) tile(a.img, a.name, a.id in S.pets, a.id in S.pets ? 'อยู่ในสวน' : 'เลเวล ' + a.lvl);
  } else if (shelf === 'dish') {
    for (const d of DISHES) {
      const n = S.seen[d.key] || 0;
      tile(d.img, d.name, n, n ? 'ปรุงแล้ว ' + fmt(n) : 'ร้านอาหารขั้น ' + d.tier);
    }
  } else {
    const [list, where] = shelf === 'fruit' ? [FRUITS, 'จากสวนผลไม้'] : shelf === 'wild' ? [WILD, 'หาได้ในป่า'] : [FISH, 'ตกได้ที่หมู่บ้านหิมะ'];
    for (const g of list) {
      const n = S.seen[g.key] || 0;
      tile(g.img, g.name, n, n ? 'ได้แล้ว ' + fmt(n) : g.lvl && g.lvl > S.level ? 'เลเวล ' + g.lvl : where);
    }
  }
  root.append(grid);
}

function renderAlbum(root) {
  ensureMissions();
  heading(root, 'โปรไฟล์ของฉัน', 'เก็บเกี่ยวผักแล้ว ' + fmt(S.stats.harvest) + ' ชิ้น · ส่งออเดอร์ ' + fmt(S.stats.orders) + ' ครั้ง');
  root.append(profileCard());
  root.append(segmented([['dress', 'แต่งตัว', newTotal()], ['missions', 'ภารกิจ', missionsReady()], ['awards', 'ความสำเร็จ', awardsReady()], ['shelf', 'สะสม']], bookView,
    key => { bookView = key; renderPanel(true); }, 'chips-seg tight'));
  if (bookView === 'dress') renderDress(root);
  else if (bookView === 'missions') renderMissions(root);
  else if (bookView === 'awards') renderAwards(root);
  else renderShelf(root);
}
const albumSignature = () => bookView + shelf + JSON.stringify([S.missions, S.ach, S.stats, S.seen, Object.keys(S.pets), S.plots.length, comfort(), S.town.lv, S.town.cooked, S.town.voyages, donatedCount()]) + (bookView === 'dress' ? dressSignature() : JSON.stringify([S.me.name, S.me.av, S.me.frame, S.me.plate, S.me.title]));
/* ================= the helper robot keeps going while the page is closed ================= */
const AWAY_MIN = 20000;      // shorter gaps are nothing to report
const AWAY_CYCLE = 240000;   // a replanted crop takes at least this long without you
let awayLog = null;          // what happened, until it has been shown

function robotCatchUp(from, to) {
  if (!S.up.robot || !S.robotOn || !from || to - from < AWAY_MIN) return;
  const log = awayLog || { ms:0, got:{}, seeds:0, xp:0, gifts:0, level:S.level };
  const rounds = robotRounds(); // per plot, tree and animal in one absence
  let worked = false, xp = 0;

  S.plots.forEach((pl, i) => {
    if (!pl) return;
    const c = CROPS[pl.c];
    let start = from, base = prog(pl, from), g = pl.g;
    let ripeAt = from + (g - base) / wetRate(); // the robot keeps it watered
    for (let round = 0; ripeAt <= to && round < rounds; round++) {
      const n = cropYield();
      addGood(c.key, n);
      log.got[c.key] = (log.got[c.key] || 0) + n;
      S.stats.harvest += n;
      xp += c.xp;
      worked = true;
      const cost = seedCost(c);
      if (S.coins < cost) { S.plots[i] = null; return; }
      S.coins -= cost;
      log.seeds += cost;
      S.stats.plant++;
      start = ripeAt;
      base = 0;
      g = growMs(c);
      ripeAt = start + Math.max(g / wetRate(), AWAY_CYCLE);
    }
    const done = ripeAt <= to ? g : base + (g - base) * Math.max(0, to - start) / (ripeAt - start);
    S.plots[i] = { c:pl.c, p:Math.round(done), t:to, w:true, g };
  });

  for (const k of Object.keys(S.pets)) {
    const a = ANIMALS[k], every = a.period * 1000;
    const first = Math.max(S.pets[k], from);
    if (first > to) continue;
    const times = Math.min(rounds, 1 + Math.floor((to - first) / every));
    S.coins += a.drop * times;
    log.gifts += a.drop * times;
    S.stats.pet += times;
    S.pets[k] = to + every;
    worked = true;
  }

  // with the clock tower the robot looks after the orchard too
  if (robotPicksFruit()) for (const t of S.trees) {
    if (!t) continue;
    const f = FRUITS[t.f];
    let at = Math.max(t.t, from);
    for (let round = 0; at <= to && round < rounds; round++) {
      const n = FRUIT_YIELD * (lucky() ? 2 : 1);
      addGood(f.key, n);
      log.got[f.key] = (log.got[f.key] || 0) + n;
      S.stats.fruit += n;
      xp += f.xp;
      worked = true;
      t.r++;
      t.d = f.regrow * 1000;
      t.t = at + t.d;
      at += Math.max(t.d, AWAY_CYCLE);
    }
  }

  if (!worked) return;
  log.ms += to - from;
  log.xp += xp;
  awayLog = log;
  checkMilestone();
  addXP(xp, true);
}

const fmtAway = ms => {
  const m = Math.floor(ms / 60000);
  if (m < 1) return 'ครู่หนึ่ง';
  if (m < 60) return m + ' นาที';
  return Math.floor(m / 60) + ' ชั่วโมง' + (m % 60 ? ' ' + m % 60 + ' นาที' : '');
};

function showAway() {
  if (!awayLog) return;
  const log = awayLog;
  awayLog = null;
  const wrap = el('div', 'center');
  wrap.append(img(ART.robot[3], 'anim small'), el('div', null, 'หุ่นยนต์ทำงานให้ตลอด ' + fmtAway(log.ms) + ' ที่คุณไม่อยู่'));
  const keys = Object.keys(log.got).sort((a, b) => GOOD_RANK[a] - GOOD_RANK[b]);
  if (keys.length) {
    const list = el('div', 'unlocks');
    for (const k of keys) {
      const d = el('div');
      d.append(img(GOODS[k].img), el('span', null, GOODS[k].name + ' ×' + fmt(log.got[k])));
      list.append(d);
    }
    wrap.append(el('div', 'sub', 'เก็บเข้ายุ้งฉางแล้ว'), list);
  }
  const facts = [];
  if (log.seeds) facts.push('จ่ายค่าเมล็ดรอบใหม่ ' + fmt(log.seeds) + ' เหรียญ');
  if (log.gifts) facts.push('ของฝากจากสัตว์ ' + fmt(log.gifts) + ' เหรียญ');
  if (log.xp) facts.push('ได้ ' + fmt(log.xp) + ' XP');
  if (S.level > log.level) facts.push('ขึ้นเป็นเลเวล ' + S.level + ' แล้ว');
  for (const text of facts) wrap.append(el('div', null, text));
  wrap.append(btn('เยี่ยมเลย', 'btn', closeDialog));
  openDialog('รายงานจากหุ่นยนต์', [wrap]);
}
/* ================= fruit orchard ================= */
const treeSlotPrice = n => Math.round(400 * Math.pow(1.45, n - TREE_START) / 10) * 10;
const treeReady = (t, now) => !!t && now >= t.t;
// a young tree goes sapling -> small -> grown once; after the first crop it just refills
function treeStage(t, now) {
  if (now >= t.t) return 'fruit';
  if (t.r > 0) return 'grown';
  const f = 1 - (t.t - now) / t.d;
  return f < 0.34 ? 'sapling' : f < 0.68 ? 'young' : 'grown';
}
const treeImg = (t, stage) => stage === 'fruit' ? ART.tree.loaded[t.f] : stage === 'grown' ? ART.tree.grown[t.f] : ART.tree[stage];

let treeEls = [];
let orchardFert = false;

function plantTree(i, f) {
  const fruit = FRUITS[f];
  if (S.trees[i] || !fruit || fruit.lvl > S.level) return false;
  if (!spend(fruit.sapling)) { toast('เหรียญไม่พอสำหรับต้นกล้า' + fruit.name, ART.g.coin); return false; }
  S.trees[i] = { f, t:Date.now() + fruit.first * 1000, d:fruit.first * 1000, r:0 };
  sfx('plant');
  return true;
}
function pickTree(i, quiet) {
  const t = S.trees[i], now = Date.now();
  if (!treeReady(t, now)) return 0;
  const fruit = FRUITS[t.f];
  const first = !S.seen[fruit.key];
  const n = FRUIT_YIELD * (lucky() ? 2 : 1);
  addGood(fruit.key, n);
  bump('fruit', n);
  t.r++;
  t.d = fruit.regrow * 1000;
  t.t = now + t.d;
  if (treeEls[i]) fxText(treeEls[i].b, '+' + n, fruit.img);
  if (!quiet) sfx('harvest');
  if (first) toast('ผลไม้ใหม่ในสมุด: ' + fruit.name, fruit.img);
  addXP(fruit.xp);
  return n;
}
function fertTree(i) {
  const t = S.trees[i], now = Date.now();
  if (!t || treeReady(t, now)) return false;
  if (S.fert <= 0) { toast('ปุ๋ยหมดแล้ว ซื้อเพิ่มได้ในร้านค้า', ART.g.potion); sfx('no'); return false; }
  t.t = now + (t.t - now) / 2;
  S.fert--;
  if (!S.fert) orchardFert = false;
  sfx('water');
  if (treeEls[i]) fxText(treeEls[i].b, 'เร็วขึ้น', ART.g.potion);
  return true;
}
function buyTreeSlot() {
  const n = S.trees.length;
  if (n >= TREE_MAX) return;
  const price = treeSlotPrice(n);
  if (!spend(price)) { toast('ต้องมี ' + fmt(price) + ' เหรียญเพื่อเปิดช่องใหม่', ART.g.lock); return; }
  S.trees.push(null);
  buildOrchard();
  commit();
}

function buildOrchard() {
  const grid = $('#orchardGrid');
  grid.textContent = '';
  treeEls = S.trees.map((_, i) => {
    const b = btn('', 'tree-slot', () => tapTree(i));
    const mound = img(ART.tree.mound, 'mound'), tree = img(ART.tree.sapling, 'tree'), plus = el('span', 'plus', '+ ปลูก');
    const spark = el('span', 'spark'), time = el('span', 'time'), bar = el('span', 'bar'), fill = el('i');
    bar.append(fill);
    tree.hidden = time.hidden = bar.hidden = true;
    b.append(mound, tree, plus, spark, time, bar);
    grid.append(b);
    return { b, tree, plus, time, bar, fill, key:'' };
  });
  if (S.trees.length < TREE_MAX) {
    const price = treeSlotPrice(S.trees.length);
    const lock = btn('', 'tree-slot locked', buyTreeSlot);
    lock.setAttribute('aria-label', 'เปิดช่องปลูกต้นไม้ใหม่ ราคา ' + price + ' เหรียญ');
    const box = el('span', 'lockbox'), tag = el('span', 'price');
    tag.append(img(ART.g.coin), document.createTextNode(fmt(price)));
    box.append(img(ART.g.lock), tag);
    lock.append(img(ART.tree.mound, 'mound'), box);
    grid.append(lock);
  }
}

function updateOrchard(now) {
  S.trees.forEach((t, i) => {
    const e = treeEls[i];
    if (!e) return;
    const stage = t ? treeStage(t, now) : 'empty';
    const key = stage + (t ? t.f : '');
    if (key !== e.key) {
      e.key = key;
      e.b.className = 'tree-slot s-' + stage;
      e.tree.hidden = !t;
      if (t) e.tree.src = treeImg(t, stage);
      e.plus.hidden = !!t;
      e.time.hidden = e.bar.hidden = !t || stage === 'fruit';
      const name = t ? FRUITS[t.f].name : '';
      e.b.setAttribute('aria-label', 'ช่องที่ ' + (i + 1) + ': ' + (!t ? 'ว่าง แตะเพื่อปลูกต้นไม้' : stage === 'fruit' ? name + ' สุกแล้ว แตะเพื่อเก็บ' : name + ' กำลังโต'));
    }
    if (t && stage !== 'fruit') {
      e.time.textContent = fmtTime(t.t - now);
      e.fill.style.width = Math.max(0, Math.min(100, 100 * (1 - (t.t - now) / t.d))).toFixed(1) + '%';
    }
  });
  const planted = S.trees.filter(Boolean);
  const ripeN = planted.filter(t => treeReady(t, now)).length;
  const info = 'ต้นไม้ ' + planted.length + '/' + S.trees.length;
  if ($('#orchardInfo').textContent !== info) $('#orchardInfo').textContent = info;
  const hint = orchardFert ? 'แตะต้นไม้ที่กำลังโตเพื่อใส่ปุ๋ย (เหลือเวลาครึ่งเดียว)'
    : ripeN ? 'ผลไม้สุกแล้ว ' + ripeN + ' ต้น แตะเพื่อเก็บ'
    : !planted.length ? 'แตะช่องว่างเพื่อปลูก ปลูกครั้งเดียวเก็บผลได้เรื่อย ๆ'
    : planted.length < S.trees.length ? 'ยังมีช่องว่าง ลองปลูกผลไม้ชนิดอื่นเพิ่ม'
    : 'รอผลสุกสักครู่ ระหว่างนี้ไปที่อื่นก่อนได้';
  if ($('#orchardHint').textContent !== hint) $('#orchardHint').textContent = hint;
  $('#pickAll').disabled = !ripeN;
  const fb = $('#orchardFertBtn');
  fb.classList.toggle('on', orchardFert);
  fb.setAttribute('aria-pressed', String(orchardFert));
  if ($('#orchardFertN').textContent !== String(S.fert)) $('#orchardFertN').textContent = S.fert;
}

function tapTree(i) {
  const t = S.trees[i], now = Date.now();
  if (treeReady(t, now)) { pickTree(i); commit(); return; }
  if (orchardFert) {
    if (!t) { toast('เลือกต้นที่กำลังโตเพื่อใส่ปุ๋ย', ART.g.potion); return; }
    if (fertTree(i)) commit(); else refresh();
    return;
  }
  if (!t) saplingDialog(i); else treeDialog(i);
}
function pickAllTrees() {
  let n = 0;
  S.trees.forEach((_, i) => { n += pickTree(i, true); });
  if (n) { sfx('harvest'); toast('เก็บผลไม้ได้ ' + n + ' ลูก', ART.t.wheelbarrow); commit(); }
}

function saplingDialog(i) {
  const grid = el('div', 'grid');
  const open = FRUITS.filter(f => f.lvl <= S.level), next = FRUITS.filter(f => f.lvl > S.level).slice(0, 3);
  for (const f of open.concat(next)) {
    const t = btn('', 'tile', () => { if (plantTree(i, f.i)) { closeDialog(); commit(); } });
    t.append(img(f.img, 'pic'), el('div', 'title', f.name));
    if (f.lvl > S.level) {
      t.disabled = true;
      t.append(el('div', 'meta', 'ปลดล็อกเลเวล ' + f.lvl));
    } else {
      const cost = el('div', 'meta');
      cost.append('ต้นกล้า ', money(f.sapling));
      t.append(cost, el('div', 'meta', FRUIT_YIELD + ' ลูก ลูกละ ' + fmt(f.sell)), el('div', 'meta', 'ออกผลทุก ' + fmtTime(f.regrow * 1000) + ' นาที'));
      if (S.coins < f.sapling) t.classList.add('poor');
    }
    grid.append(t);
  }
  openDialog('เลือกต้นกล้า', [el('p', 'sub', 'ปลูกครั้งเดียว เก็บผลได้เรื่อย ๆ รอบแรกใช้เวลานานกว่า'), grid]);
}

function treeDialog(i) {
  const t = S.trees[i];
  if (!t) return;
  const fruit = FRUITS[t.f];
  const wrap = el('div', 'center'), left = el('div');
  const pic = img(treeImg(t, treeStage(t, Date.now())), 'anim');
  pic.style.height = '150px';
  const tick = () => {
    const cur = S.trees[i];
    if (!cur || cur !== t || treeReady(cur, Date.now())) { closeDialog(); return; }
    left.textContent = 'อีก ' + fmtTime(cur.t - Date.now()) + ' ผลจะสุก';
  };
  const timer = setInterval(tick, 250);
  const row = el('div', 'row');
  const fert = btn('ใส่ปุ๋ย (มี ' + S.fert + ')', 'btn', () => { if (fertTree(i)) { commit(); closeDialog(); } });
  fert.disabled = S.fert <= 0;
  const cut = btn('ตัดต้นทิ้ง', 'btn alt', () => {
    if (cut.dataset.sure) { S.trees[i] = null; sfx('chop'); closeDialog(); commit(); return; }
    cut.dataset.sure = '1';
    cut.className = 'btn danger';
    cut.textContent = 'แตะอีกครั้งเพื่อตัด';
  });
  row.append(fert, cut);
  wrap.append(pic, left, el('div', 'sub', 'ตัดต้นแล้วจะไม่ได้ค่าต้นกล้าคืน'), row);
  openDialog('ต้น' + fruit.name, [wrap], () => clearInterval(timer));
  left.textContent = 'อีก ' + fmtTime(t.t - Date.now()) + ' ผลจะสุก';
}
/* ================= world map ================= */
const PLACES = ['farm','map','orchard','forest','snow','town','house','mine'];
const PLACE_NAMES = { farm:'ฟาร์ม', map:'แผนที่', orchard:'สวนผลไม้', forest:'ป่า', snow:'หมู่บ้านหิมะ', town:'หมู่บ้านของฉัน', house:'บ้านของฉัน', mine:'เหมืองแร่' };
const FOREST_XY = [[30,37],[52,31],[72,36],[38,55],[62,59],[27,73],[50,85],[81,93]];
const PINE_XY = [[22,59],[84,63]];

function pickWeighted(list, weight = g => g.weight) {
  let r = Math.random() * list.reduce((a, g) => a + weight(g), 0);
  for (const g of list) { r -= weight(g); if (r <= 0) return g; }
  return list[list.length - 1];
}
function shake(node) {
  if (reduced() || !node.animate) return;
  node.animate([{ rotate:'0deg' }, { rotate:'-5deg' }, { rotate:'4deg' }, { rotate:'0deg' }], { duration:260 });
}

/* ================= forest ================= */
let spotEls = [], pineEls = [];
function buildForest() {
  const board = $('#forestBoard');
  for (const n of board.querySelectorAll('.spot,.pine-spot')) n.remove();
  board.style.backgroundImage = 'url("' + ART.sc.forest + '")';
  pineEls = PINE_XY.map(([x, y], i) => {
    const b = btn('', 'pine-spot', () => chop(i));
    const tree = img(ART.sc.pine, 'tree'), hp = el('span', 'hp'), time = el('span', 'time'), axe = img(ART.t.axe, 'axe');
    time.hidden = true;
    b.append(tree, axe, hp, time);
    b.style.left = x + '%';
    b.style.top = y + '%';
    b.style.zIndex = Math.round(y);
    board.append(b);
    return { b, tree, axe, hp, time, key:'' };
  });
  spotEls = FOREST_XY.map(([x, y], i) => {
    const b = btn('', 'spot', () => forage(i));
    const pic = img(ART.v.grass2), spark = el('span', 'spark');
    pic.style.animationDelay = (i * -0.27) + 's';
    b.append(pic, spark);
    b.style.left = x + '%';
    b.style.top = y + '%';
    b.style.zIndex = 100 + Math.round(y); // never hidden behind a pine
    board.append(b);
    return { b, pic, key:null };
  });
}
function updateForest(now) {
  $('#forestBoard').classList.toggle('raining', isWet());
  S.forest.spots.forEach((s, i) => {
    const e = spotEls[i];
    if (!e || e.key === s.k) return;
    e.key = s.k;
    e.b.classList.toggle('empty', s.k < 0);
    e.b.disabled = s.k < 0;
    e.pic.src = s.k < 0 ? ART.v.grass2 : WILD[s.k].img;
    e.b.setAttribute('aria-label', s.k < 0 ? 'พุ่มหญ้า ยังไม่มีของ' : 'เก็บ' + WILD[s.k].name);
  });
  S.forest.pines.forEach((p, i) => {
    const e = pineEls[i];
    if (!e) return;
    const down = p.hp <= 0, key = down ? 'stump' : 'tree' + p.hp;
    if (key !== e.key) {
      e.key = key;
      e.tree.src = down ? ART.sc.stump : ART.sc.pine;
      e.b.classList.toggle('down', down);
      e.axe.hidden = down;
      e.hp.textContent = '';
      if (!down && p.hp < PINE_HP) for (let n = 0; n < PINE_HP; n++) e.hp.append(el('i', n < p.hp ? '' : 'gone'));
      e.b.setAttribute('aria-label', down ? 'ตอไม้ กำลังงอกใหม่' : 'ต้นสน แตะเพื่อตัดไม้ เหลืออีก ' + p.hp + ' ครั้ง');
    }
    e.time.hidden = !down;
    if (down) e.time.textContent = fmtTime(p.at - now);
  });
  const left = S.forest.spots.filter(s => s.k >= 0).length;
  const info = left ? 'มีของให้เก็บ ' + left + ' จุด' : 'รอของป่าโผล่ใหม่';
  if ($('#forestInfo').textContent !== info) $('#forestInfo').textContent = info;
}
function forage(i) {
  const s = S.forest.spots[i];
  if (!s || s.k < 0) return;
  heroAct('forest', FOREST_XY[i], null, () => doForage(i));
}
function forageAll() {
  const list = S.forest.spots.map((s, i) => [s, i]).filter(([s]) => s.k >= 0).map(([, i]) => i);
  if (!list.length) { toast('ยังไม่มีของป่าให้เก็บ'); return; }
  // nearest first, starting from where the character stands
  const h = heroes.forest || { x:50, y:93 };
  list.sort((a, b) => Math.hypot(FOREST_XY[a][0] - h.x, FOREST_XY[a][1] - h.y) - Math.hypot(FOREST_XY[b][0] - h.x, FOREST_XY[b][1] - h.y));
  for (const i of list) heroAct('forest', FOREST_XY[i], null, () => doForage(i), true);
}
function doForage(i) {
  const s = S.forest.spots[i];
  if (!s || s.k < 0) return;
  const g = WILD[s.k];
  const first = !S.seen[g.key];
  addGood(g.key, 1);
  bump('forage', 1);
  s.k = -1;
  s.at = Date.now() + 60000 + rand(90000);
  fxText(spotEls[i].b, '+1 ' + g.name, g.img);
  sfx(g.sell >= 500 ? 'level' : 'harvest');
  if (first) toast('ของป่าใหม่ในสมุด: ' + g.name, g.img);
  addXP(g.xp);
  commit();
}
function chop(i) {
  const p = S.forest.pines[i];
  if (!p) return;
  if (p.hp <= 0) { toast('ต้นนี้กำลังงอกใหม่ อีก ' + fmtTime(p.at - Date.now()), ART.sc.stump); return; }
  heroAct('forest', PINE_XY[i], 'axe', () => doChop(i));
}
function doChop(i) {
  const p = S.forest.pines[i];
  if (!p || p.hp <= 0) return;
  p.hp -= swing('axe');
  sfx('chop');
  shake(pineEls[i].b);
  if (p.hp > 0) { commit(); return; }
  const n = 2 + rand(3) + gearTier('axe'), g = WILD[0];
  const first = !S.seen[g.key];
  addGood(g.key, n);
  bump('forage', n);
  p.at = Date.now() + pineRegrow();
  fxText(pineEls[i].b, '+' + n + ' ' + g.name, g.img);
  if (first) toast('ของป่าใหม่ในสมุด: ' + g.name, g.img);
  addXP(g.xp * n);
  commit();
}

/* ================= snow village: ice fishing and winter orders ================= */
const BAIT_PACK = 5, BAIT_PRICE = 60;
let fishing = { phase:'idle', timer:0, since:0 };
let winterSig = '';

const HOLE_XY = [52, 83];
function cast() {
  if (fishing.phase !== 'idle') { pull(); return; }
  if (S.bait <= 0) { sfx('no'); toast('เหยื่อหมด รอสักครู่หรือซื้อเพิ่ม', ART.ic.bait); return; }
  if (fishing.walking) return;
  fishing.walking = true;
  heroAct('snow', HOLE_XY, 'rod', doCast);
}
function doCast() {
  fishing.walking = false;
  if (fishing.phase !== 'idle' || S.bait <= 0) return;
  if (S.bait >= BAIT_MAX) S.baitAt = Date.now() + BAIT_MS;
  const saved = Math.random() < 0.08 * gearTier('rod');
  if (!saved) S.bait--; else toast('เหยื่อไม่หมด!', ART.ic.bait);
  fishing = { phase:'wait', since:Date.now(), timer:setTimeout(bite, Math.round((2000 + rand(4000)) * (1 - 0.12 * gearTier('rod')))) };
  heroHold('snow', 'rod');
  sfx('water');
  commit();
}
function bite() {
  fishing.phase = 'bite';
  fishing.timer = setTimeout(() => { stopFishing(); toast('ปลาหลุดไปแล้ว ลองใหม่อีกที'); }, 1300);
  sfx('bite');
  renderFishing();
}
function pull() {
  const { phase, since } = fishing;
  if (phase === 'wait') {
    if (Date.now() - since < 700) return; // an accidental double tap
    stopFishing();
    sfx('tap');
    toast('ดึงเร็วไป ปลายังไม่ฮุบเหยื่อ');
    return;
  }
  if (phase !== 'bite') return;
  stopFishing();
  const t = gearTier('rod');
  const f = pickWeighted(FISH, g => g.weight * (g.sell >= 130 ? 1 + 0.3 * t : 1));
  const first = !S.seen[f.key];
  addGood(f.key, 1);
  if (f.key !== BOOT) bump('fish', 1);
  fxText($('#hole'), '+1 ' + f.name, f.img);
  sfx(f.sell >= 500 ? 'level' : 'harvest');
  toast(first ? 'ปลาใหม่ในสมุด: ' + f.name : 'ได้' + f.name, f.img);
  addXP(f.xp);
  commit();
}
function stopFishing() {
  heroHold('snow', null);
  if (fishing.phase === 'idle') { fishing.walking = false; return; }
  clearTimeout(fishing.timer);
  fishing = { phase:'idle', timer:0, since:0 };
  renderFishing();
}
function renderFishing() {
  const p = fishing.phase;
  $('#bobber').hidden = p === 'idle';
  $('#bobber').classList.toggle('dip', p === 'bite');
  $('#bang').hidden = p !== 'bite';
  const b = $('#castBtn');
  const label = p === 'idle' ? 'หย่อนเบ็ด' : 'ดึงเบ็ด!';
  if (b.textContent !== label) b.textContent = label;
  b.classList.toggle('hot', p === 'bite');
  const hint = p === 'wait' ? 'รอปลาฮุบเหยื่อ... พอมีเครื่องหมายตกใจให้รีบดึง'
    : p === 'bite' ? 'ปลาติดแล้ว ดึงเลย!'
    : S.bait ? 'แตะหลุมน้ำแข็งเพื่อหย่อนเบ็ด' : 'เหยื่อหมด รอสักครู่ ระหว่างนี้ดูออเดอร์ได้';
  if ($('#fishHint').textContent !== hint) $('#fishHint').textContent = hint;
}
function buyBait() {
  if (S.bait >= BAIT_MAX || !spend(BAIT_PRICE)) return;
  S.bait = Math.min(BAIT_MAX, S.bait + BAIT_PACK);
  if (S.bait >= BAIT_MAX) S.baitAt = 0;
  commit();
}

function makeWinterOrder() {
  const veg = CROPS.filter(c => c.lvl <= S.level).slice(-14);
  const extra = [...FRUITS, ...WILD, ...FISH].filter(g => S.seen[g.key] && g.key !== BOOT && g.key !== 'w8');
  const take = list => list.splice(rand(list.length), 1)[0];
  const picks = extra.length ? [take(extra)] : [take(veg)];
  const more = 1 + (Math.random() < 0.4 ? 1 : 0);
  for (let i = 0; i < more && veg.length; i++) picks.push(take(veg));
  const amount = g => g.kind === 'veg' ? 3 + rand(5) : g.kind === 'fruit' ? 3 + rand(4)
    : g.kind === 'wild' ? (g.sell <= 45 ? 2 + rand(3) : 1 + rand(2)) : g.sell <= 90 ? 1 + rand(3) : 1;
  const items = picks.map(g => ({ k:g.key, q:amount(g) }));
  const used = S.winter.orders.filter(Boolean).map(o => o.who);
  let who = rand(PEOPLE.length);
  while (used.includes(who)) who = rand(PEOPLE.length);
  const sum = f => items.reduce((a, i) => a + f(GOODS[i.k]) * i.q, 0);
  return { who, items, reward:Math.round(sum(g => g.sell) * WINTER_PAY), xp:Math.round(sum(g => g.xp) * 0.8) + 10 };
}
function fillWinter(now) {
  if (S.level < LOCKS.snow) return false;
  let changed = false;
  for (let i = 0; i < WINTER_SLOTS; i++) {
    if (!S.winter.orders[i] && now >= (S.winter.slotAt[i] || 0)) { S.winter.orders[i] = makeWinterOrder(); changed = true; }
  }
  return changed;
}
function deliverWinter(i) {
  const o = S.winter.orders[i];
  if (!o || !canFill(o)) return;
  const pay = fillOrder(o);
  S.winter.orders[i] = null;
  S.winter.slotAt[i] = Date.now() + 45000;
  S.winter.done++;
  toast(PEOPLE[o.who] + ': อุ่นใจจัง' + (isFemale(o.who) ? 'ค่ะ' : 'ครับ') + '  +' + fmt(pay) + ' เหรียญ', ART.people[o.who]);
  if (S.winter.done % 3 === 0) {
    const gift = WINTER_GIFTS.find(id => !S.furn[id]);
    if (gift) { addFurniture(gift); toast('ได้ของแต่งบ้านหน้าหนาว: ' + FURN[gift].name, FURN[gift].img); }
    else { S.fert += 2; toast('ได้ปุ๋ย 2 ถุงเป็นของขวัญ', ART.g.potion); }
  }
  addXP(o.xp);
  addFriend(o.who, 3);
  commit();
}
function skipWinter(i) {
  S.winter.orders[i] = null;
  S.winter.slotAt[i] = Date.now() + 60000;
  sfx('tap');
  commit();
}

const winterWait = (i, now) => 'ชาวหมู่บ้านคนต่อไปกำลังมา อีก ' + fmtTime((S.winter.slotAt[i] || 0) - now);
function renderWinter(now) {
  const sig = JSON.stringify([S.winter, S.inv, S.house, comfortBonus(), Object.keys(S.furn)]);
  if (sig === winterSig) {
    for (const e of document.querySelectorAll('#winterOrders [data-slot]')) e.textContent = winterWait(Number(e.dataset.slot), now);
    return;
  }
  winterSig = sig;
  const root = $('#winterOrders');
  root.textContent = '';
  const gift = WINTER_GIFTS.some(id => !S.furn[id]);
  $('#winterNote').textContent = 'จ่าย ' + WINTER_PAY + ' เท่าของราคาตลาด · ส่งอีก ' + (3 - S.winter.done % 3) + ' ครั้งได้' + (gift ? 'ของแต่งบ้านหน้าหนาว' : 'ปุ๋ย 2 ถุง');
  for (let i = 0; i < WINTER_SLOTS; i++) {
    const o = S.winter.orders[i];
    if (o) { root.append(orderCard(o, () => deliverWinter(i), () => skipWinter(i))); continue; }
    const wait = el('div', 'empty', winterWait(i, now));
    wait.dataset.slot = i;
    root.append(wait);
  }
}
function updateSnow(now) {
  const full = S.bait >= BAIT_MAX;
  const info = 'เหยื่อ ' + S.bait + '/' + BAIT_MAX + (full ? '' : ' · +1 ใน ' + fmtTime(S.baitAt - now));
  if ($('#baitInfo').textContent !== info) $('#baitInfo').textContent = info;
  $('#buyBait').disabled = full || S.coins < BAIT_PRICE;
  renderFishing();
  renderWinter(now);
}

function buildSnow() {
  stopFishing();
  $('#snowBoard').style.backgroundImage = 'url("' + ART.sc.snow + '")';
  $('#bobber').src = ART.sc.bobber;
  $('#bang').src = ART.sc.bang;
}

// things that happen by the clock out in the world
function tickWorld(now) {
  let changed = false;
  if (S.level >= LOCKS.forest) {
    for (const s of S.forest.spots) {
      if (s.k < 0 && now >= s.at) { s.k = pickWeighted(WILD, g => g.weight * (isWet() && MUSHROOMS.includes(g.i) ? 2 : 1)).i; changed = true; }
    }
  }
  for (const p of S.forest.pines) if (p.hp <= 0 && now >= p.at) { p.hp = PINE_HP; changed = true; }
  if (S.bait < BAIT_MAX) {
    if (!S.baitAt) S.baitAt = now + BAIT_MS;
    while (S.bait < BAIT_MAX && now >= S.baitAt) { S.bait++; S.baitAt += BAIT_MS; changed = true; }
    if (S.bait >= BAIT_MAX) S.baitAt = 0;
  }
  if (fillWinter(now)) changed = true;
  if (tickMine(now)) changed = true;
  return changed;
}
/* ================= the village: big things to spend a fortune on ================= */
const townLv = id => S.town.lv[id];
const totalLevels = () => BUILDINGS.reduce((a, b) => a + townLv(b.id), 0);
const robotRounds = () => ROBOT_ROUNDS[townLv('clock')] + 2 * gearTier('robot');
const robotPicksFruit = () => townLv('clock') >= 2;
const lucky = () => Math.random() < LUCK[townLv('fountain')];
const townTitle = () => {
  if (S.town.monument) return 'เมืองตำนาน';
  const n = totalLevels();
  return n >= MAX_BUILD ? 'เมืองในฝัน' : n >= 10 ? 'ตำบลคึกคัก' : n >= 5 ? 'หมู่บ้านน่าอยู่' : n ? 'หมู่บ้านเล็ก ๆ' : 'ที่ดินว่างรอก่อสร้าง';
};
function takeGood(k, n) {
  S.inv[k] -= n;
  if (S.inv[k] <= 0) delete S.inv[k];
}

/* ---- building ---- */
// materials in the barn are used first; the builder sells whatever is missing
function buildQuote(cost, mats) {
  const parts = Object.entries(mats).map(([k, q]) => ({ k, q, have:Math.min(q, S.inv[k] || 0) }));
  const extra = parts.reduce((a, p) => a + (p.q - p.have) * MAT_PRICE[p.k], 0);
  return { cost, parts, extra, total:cost + extra };
}
function payQuote(quote) {
  if (S.coins < quote.total) { sfx('no'); toast('เหรียญยังไม่พอ'); return false; }
  S.coins -= quote.total;
  for (const p of quote.parts) if (p.have) takeGood(p.k, p.have);
  return true;
}
const nextQuote = id => townLv(id) >= 3 ? null : buildQuote(BUILDING[id].cost[townLv(id)], BUILD_MATS[townLv(id)]);

function upgrade(id) {
  const b = BUILDING[id], quote = nextQuote(id);
  if (!quote || S.level < LOCKS.town || !payQuote(quote)) return;
  const lv = ++S.town.lv[id];
  // a ship that has not been loaded yet is swapped for a bigger one
  const ship = S.town.ship;
  if (id === 'harbor' && (!ship || (!ship.back && !ship.crates.some(c => c.done)))) { S.town.ship = makeShip(); S.town.shipAt = 0; }
  sfx('level');
  queueDialog(() => builtDialog(id, lv));
  addXP(Math.round(b.cost[lv - 1] / 500));
  commit();
}
function builtDialog(id, lv) {
  const b = BUILDING[id];
  const wrap = el('div', 'center');
  wrap.append(img(ART.town[id][lv - 1], 'built'), el('div', null, b.perks[lv - 1]),
    el('div', 'sub', 'ตอนนี้เป็น "' + townTitle() + '"'), btn('เยี่ยมเลย', 'btn', closeDialog));
  openDialog((lv === 1 ? 'สร้าง' : 'อัปเกรด') + b.name + 'เสร็จแล้ว', [wrap]);
}
function buildMonument() {
  if (S.town.monument || totalLevels() < MAX_BUILD || !payQuote(buildQuote(MONUMENT.cost, MONUMENT.mats))) return;
  S.town.monument = true;
  buildYard();
  sfx('level');
  queueDialog(() => {
    const wrap = el('div', 'center');
    wrap.append(img(ART.town.monument, 'built'), el('div', null, 'อนุสาวรีย์แครอตทองคำตั้งอยู่กลางหมู่บ้านและในสวนหลังบ้านแล้ว'),
      el('div', 'sub', 'หมู่บ้านของคุณได้ชื่อว่า "เมืองตำนาน"'), btn('สุดยอด', 'btn', closeDialog));
    openDialog('คุณคือตำนานชาวสวน', [wrap]);
  });
  addXP(20000);
  commit();
}

/* ---- restaurant ---- */
const canCook = d => d.items.every(i => (S.inv[i.k] || 0) >= i.q);
function freeStove() {
  for (let i = 0; i < townLv('kitchen'); i++) if (!S.town.stoves[i]) return i;
  return -1;
}
function cook(r) {
  const d = DISHES[r], i = freeStove();
  if (!d || d.tier > townLv('kitchen') || i < 0 || !canCook(d)) return;
  for (const it of d.items) takeGood(it.k, it.q);
  S.town.stoves[i] = { r, t:Date.now() + d.time * 1000, d:d.time * 1000 };
  sfx('water');
  toast('เริ่มปรุง' + d.name + ' อีก ' + fmtSpan(d.time), d.img);
  commit();
}
function serve(i) {
  const s = S.town.stoves[i];
  if (!s || Date.now() < s.t) return false;
  const d = DISHES[s.r];
  const first = !S.seen[d.key];
  addGood(d.key, 1);
  S.town.stoves[i] = null;
  S.town.cooked++;
  bump('cook', 1);
  sfx('harvest');
  toast((first ? 'เมนูใหม่ในสมุด: ' : 'ได้') + d.name, d.img);
  addXP(d.xp);
  commit();
  return true;
}

/* ---- harbor ---- */
function makeShip() {
  const lv = townLv('harbor');
  const veg = CROPS.filter(c => c.lvl <= S.level).slice(-14);
  // only things the player is able to get
  const extras = [
    ...FRUITS.filter(f => S.seen[f.key] && S.trees.some(t => t && t.f === f.i)),
    ...WILD.filter(g => S.seen[g.key] && !(g.key in MAT_PRICE)),
    ...FISH.filter(g => S.seen[g.key] && g.key !== BOOT && g.key !== 'x5'),
    ...DISHES.filter(d => S.seen[d.key] && d.tier <= townLv('kitchen')),
  ];
  const take = list => list.splice(rand(list.length), 1)[0];
  const picks = [take(veg), take(veg)];
  while (picks.length < SHIP_CRATES[lv]) picks.push(extras.length && Math.random() < 0.6 ? take(extras) : take(veg));
  const amount = g => g.kind === 'veg' ? 10 + rand(9) + 3 * (lv - 1) : g.kind === 'fruit' ? 8 + rand(9)
    : g.kind === 'wild' ? 3 + rand(3) : g.kind === 'fish' ? 2 + rand(3) : 1 + rand(2);
  const crates = picks.map(g => ({ k:g.key, q:amount(g), done:false }));
  const sum = f => crates.reduce((a, c) => a + f(GOODS[c.k]) * c.q, 0);
  return { crates, reward:Math.round(sum(g => g.sell) * SHIP_PAY[lv] / 10) * 10, xp:Math.round(sum(g => g.xp) * 0.3) + 50, back:0 };
}
function loadCrate(i) {
  const sh = S.town.ship, c = sh && sh.crates[i];
  if (!c || sh.back || c.done || (S.inv[c.k] || 0) < c.q) return;
  takeGood(c.k, c.q);
  c.done = true;
  bump('cargo', 1);
  sfx('coin');
  commit();
}
function sailShip() {
  const sh = S.town.ship;
  if (!sh || sh.back || !sh.crates.every(c => c.done)) return;
  sh.back = Date.now() + SHIP_MINUTES[townLv('harbor')] * 60000;
  sfx('water');
  toast('เรือออกแล้ว จะกลับในอีก ' + SHIP_MINUTES[townLv('harbor')] + ' นาที', ART.town.ship);
  commit();
}
function receiveShip(from) {
  const sh = S.town.ship, lv = townLv('harbor');
  if (!sh || !sh.back || Date.now() < sh.back) return;
  S.coins += sh.reward;
  S.fert += SHIP_FERT[lv];
  S.town.voyages++;
  bump('earn', sh.reward);
  const gem = lv >= 3 && Math.random() < 0.25;
  if (gem) addGood('w8', 1);
  S.town.ship = null;
  S.town.shipAt = Date.now() + 5000;
  sfx('level');
  coinFly(from);
  toast('เรือกลับมาแล้ว +' + fmt(sh.reward) + ' เหรียญ ปุ๋ย ' + SHIP_FERT[lv] + (gem ? ' และอัญมณี' : ''), gem ? WILD[8].img : ART.g.coin);
  addXP(sh.xp);
  commit();
}
function skipShip() {
  const sh = S.town.ship;
  if (!sh || sh.back || sh.crates.some(c => c.done)) return;
  S.town.ship = null;
  S.town.shipAt = Date.now() + 90000;
  sfx('tap');
  commit();
}

/* ---- museum ---- */
const donatedCount = () => Object.keys(S.town.donated).length;
const wingOpen = w => townLv('museum') >= w.level;
const canDonate = g => !S.town.donated[g.key] && S.inv[g.key] > 0;
const donatable = () => MUSEUM_WINGS.filter(wingOpen).flatMap(w => w.list).filter(canDonate);
const museumPrize = n => ({ coins:10000 * n, fert:3 });
// one prize for every ten things, and a grand one for the full set
function museumRewards() {
  while (S.town.museumPaid < Math.floor(donatedCount() / 10)) {
    const n = ++S.town.museumPaid, prize = museumPrize(n);
    S.coins += prize.coins;
    S.fert += prize.fert;
    toast('จัดแสดงครบ ' + n * 10 + ' ชิ้น รับ ' + fmt(prize.coins) + ' เหรียญ ปุ๋ย ' + prize.fert, ART.ic.trophy);
  }
  if (donatedCount() === MUSEUM_TOTAL) {
    S.coins += 1000000;
    toast('พิพิธภัณฑ์ครบทุกชิ้นแล้ว รับ 1,000,000 เหรียญ', ART.ic.trophy);
  }
}
function donate(list) {
  const items = list.filter(canDonate);
  if (!items.length) return;
  for (const g of items) {
    takeGood(g.key, 1);
    S.town.donated[g.key] = true;
    museumRewards();
  }
  sfx('coin');
  toast(items.length > 1 ? 'บริจาค ' + items.length + ' ชิ้นแล้ว' : 'บริจาค' + items[0].name + 'แล้ว', items[0].img);
  addXP(20 * items.length);
  commit();
}

/* ---- things that happen by the clock ---- */
function tickTown(now) {
  if (townLv('harbor') && !S.town.ship && now >= S.town.shipAt) { S.town.ship = makeShip(); return true; }
  return false;
}
const dishesReady = now => S.town.stoves.filter(s => s && now >= s.t).length;
const shipHome = now => !!(S.town.ship && S.town.ship.back && now >= S.town.ship.back);
const townReady = (id, now) => id === 'kitchen' ? dishesReady(now) : id === 'harbor' && shipHome(now) ? 1 : id === 'museum' && townLv('museum') ? donatable().length : 0;

/* ================= village screens ================= */
let townView = null;      // null = the overview; else a building id
let townSig = '';
let townEls = [];
let armed = { id:'', until:0 }; // building costs a lot, so it takes two taps
let wing = 'veg';

function openBuilding(id) {
  townView = id;
  armed = { id:'', until:0 };
  townSig = '';
  sfx('tap');
  renderTown(Date.now());
  window.scrollTo(0, 0);
}
function townBackTap() {
  sfx('tap');
  if (townView) { townView = null; townSig = ''; renderTown(Date.now()); window.scrollTo(0, 0); }
  else setTab('map');
}

function buildTown() {
  const board = $('#townBoard');
  board.textContent = '';
  board.style.backgroundImage = 'url("' + ART.town.bg + '")';
  const ship = img(ART.town.ship, 'town-ship');
  ship.hidden = true;
  board.append(ship);
  townEls = [...BUILDINGS, { id:'monument', name:'อนุสาวรีย์', x:50, y:23 }].map(b => {
    const node = btn('', 'town-node' + (b.id === 'monument' ? ' small' : ''), () => openBuilding(b.id));
    const pic = img(ART.town.site, 'pic'), name = el('span', 'name', b.name), badge = el('i', 'badge');
    badge.hidden = true;
    node.append(pic, name, badge);
    node.style.left = b.x + '%';
    node.style.top = b.y + '%';
    // the monument stands at the back but its sign has to stay readable
    node.style.zIndex = b.id === 'monument' ? 80 : Math.round(b.y);
    board.append(node);
    return { id:b.id, name:b.name, node, pic, badge, key:null };
  });
  townEls.ship = ship;
  townSig = '';
}

function updateTownBoard(now) {
  for (const e of townEls) {
    const mon = e.id === 'monument';
    const lv = mon ? Number(S.town.monument) : townLv(e.id);
    const src = mon ? ART.town.monument : lv ? ART.town[e.id][lv - 1] : ART.town.site;
    const ready = mon ? 0 : townReady(e.id, now);
    const key = lv + ':' + ready + ':' + (mon ? totalLevels() : '');
    if (key === e.key) continue;
    e.key = key;
    e.pic.src = src;
    // the monument only shows up once there is something to celebrate
    if (mon) e.node.hidden = !S.town.monument && totalLevels() < MAX_BUILD;
    e.node.classList.toggle('unbuilt', !lv);
    e.badge.hidden = !ready;
    e.badge.textContent = ready;
    e.node.setAttribute('aria-label', e.name + (mon ? (lv ? '' : ' ยังไม่ได้สร้าง') : lv ? ' ขั้น ' + lv + (ready ? ' มีของรออยู่ ' + ready : '') : ' ยังไม่ได้สร้าง'));
  }
  townEls.ship.hidden = !townLv('harbor') || !S.town.ship || (S.town.ship.back > now);
}

function townHeader(title, info) {
  if ($('#townTitle').textContent !== title) $('#townTitle').textContent = title;
  if ($('#townInfo').textContent !== info) $('#townInfo').textContent = info;
  const back = townView ? '‹ หมู่บ้าน' : '‹ แผนที่';
  if ($('#townBack').textContent !== back) $('#townBack').textContent = back;
}

function townSignature(now) {
  const quote = townView && townView !== 'monument' ? nextQuote(townView) : townView ? buildQuote(MONUMENT.cost, MONUMENT.mats) : null;
  const parts = [townView, S.level, S.town.lv, S.town.monument, quote && [quote.total, S.coins >= quote.total], armed.until > now && armed.id];
  if (townView === 'kitchen') parts.push(S.town.stoves, S.town.stoves.map(s => !!s && now >= s.t), DISHES.map(d => [S.inv[d.key], d.items.map(i => Math.min(i.q, S.inv[i.k] || 0))]));
  else if (townView === 'harbor') parts.push(S.town.ship, shipHome(now), S.town.ship && S.town.ship.crates.map(c => Math.min(c.q, S.inv[c.k] || 0)), S.town.voyages);
  else if (townView === 'museum') parts.push(wing, S.town.donated, donatable().map(g => g.key));
  else if (townView === 'clock') parts.push(!!S.up.robot);
  else parts.push(BUILDINGS.map(b => { const q = nextQuote(b.id); return q && [q.total, S.coins >= q.total]; }));
  return JSON.stringify(parts);
}

function renderTown(now) {
  if (townView) {
    const name = townView === 'monument' ? 'อนุสาวรีย์' : BUILDING[townView].name;
    townHeader(name, townView === 'monument' ? '' : townLv(townView) ? 'ขั้น ' + townLv(townView) + '/3' : 'ยังไม่ได้สร้าง');
  } else townHeader('หมู่บ้านของฉัน', 'สร้างแล้ว ' + totalLevels() + '/' + MAX_BUILD + ' ขั้น');
  $('#townOverview').hidden = !!townView;
  $('#townView').hidden = !townView;
  if (!townView) updateTownBoard(now);
  const sig = townSignature(now);
  if (sig === townSig) { updateTownTimers(now); return; }
  townSig = sig;
  const root = townView ? $('#townView') : $('#townSummary');
  root.textContent = '';
  if (!townView) townSummary(root);
  else if (townView === 'monument') monumentView(root);
  else buildingView(root, townView, now);
  updateTownTimers(now);
}

function updateTownTimers(now) {
  for (const n of document.querySelectorAll('#townView [data-need]')) {
    const text = shortText(Number(n.dataset.need) - S.coins);
    if (n.textContent !== text) n.textContent = text;
  }
  for (const n of document.querySelectorAll('#townView [data-until]')) {
    const left = Number(n.dataset.until) - now;
    const text = (n.dataset.label || '') + fmtTime(left);
    if (n.textContent !== text) n.textContent = text;
  }
  for (const n of document.querySelectorAll('#townView [data-from]')) {
    const from = Number(n.dataset.from), span = Number(n.dataset.span);
    n.style.width = Math.min(100, (now - from) / span * 100).toFixed(1) + '%';
  }
}

function townSummary(root) {
  root.append(el('h2', null, townTitle()), meter(totalLevels(), MAX_BUILD));
  root.append(el('p', 'sub', 'แตะที่ดินหรืออาคารในภาพเพื่อสร้าง อัปเกรด และใช้งาน'));
  const list = el('div', 'list');
  for (const b of BUILDINGS) {
    const lv = townLv(b.id), quote = nextQuote(b.id);
    const card = el('div', 'card'), body = el('div', 'grow'), title = el('div', 'title', b.name);
    const stars = el('span', 'stars', '★'.repeat(lv) + '☆'.repeat(3 - lv));
    stars.setAttribute('aria-label', 'ขั้น ' + lv + ' จาก 3');
    title.append(' ', stars);
    const meta = el('div', 'meta');
    if (quote) meta.append(document.createTextNode(lv ? 'อัปเกรด ' : 'สร้าง '), money(quote.total));
    else meta.textContent = 'ขั้นสูงสุดแล้ว';
    body.append(title, meta);
    const go = btn(lv ? 'เข้าไป' : 'ดู', quote && S.coins >= quote.total ? 'btn' : 'btn alt', () => openBuilding(b.id));
    card.append(img(lv ? ART.town[b.id][lv - 1] : ART.town.site, 'pic'), body, go);
    list.append(card);
  }
  const open = S.town.monument || totalLevels() >= MAX_BUILD;
  const card = el('div', 'card bonus'), body = el('div', 'grow'), meta = el('div', 'meta');
  if (S.town.monument) meta.textContent = 'ตั้งตระหง่านอยู่กลางหมู่บ้าน';
  else if (open) meta.append(document.createTextNode('พร้อมสร้างแล้ว '), money(buildQuote(MONUMENT.cost, MONUMENT.mats).total));
  else meta.append(document.createTextNode('เปิดเมื่ออาคารทั้ง 5 เป็นขั้น 3 · ราคา '), money(MONUMENT.cost));
  body.append(el('div', 'title', 'อนุสาวรีย์แครอตทองคำ'), meta);
  const go = btn('ดู', 'btn alt', () => openBuilding('monument'));
  go.disabled = !open;
  card.append(img(ART.town.monument, 'pic'), body, go);
  list.append(card);
  root.append(list);
}

const shortText = n => 'ขาดอีก ' + fmt(n) + ' เหรียญ';
// materials and the two-tap button to pay for them
function payBox(id, quote, label, onPay) {
  const box = el('div', 'paybox');
  const wants = el('div', 'wants');
  for (const p of quote.parts) {
    const g = GOODS[p.k], w = el('span', 'want' + (p.have >= p.q ? ' ok' : ''));
    w.append(img(g.img, null, g.name), document.createTextNode(g.name + ' ' + p.have + '/' + p.q));
    wants.append(w);
  }
  box.append(wants);
  const cost = el('div', 'meta');
  cost.append(document.createTextNode('ค่าก่อสร้าง '), money(quote.cost));
  if (quote.extra) cost.append(document.createTextNode(' + ซื้อวัสดุที่ขาด '), money(quote.extra));
  box.append(cost);
  const sure = armed.id === id && armed.until > Date.now();
  const short = quote.total - S.coins;
  const b = btn('', sure ? 'btn danger wide-btn' : 'btn wide-btn', () => {
    if (armed.id === id && armed.until > Date.now()) { armed = { id:'', until:0 }; onPay(); return; }
    armed = { id, until:Date.now() + 5000 };
    sfx('tap');
    renderTown(Date.now());
  });
  if (short > 0) { b.textContent = shortText(short); b.disabled = true; b.dataset.need = quote.total; }
  else if (sure) b.textContent = 'แตะอีกครั้งเพื่อยืนยัน จ่าย ' + fmt(quote.total);
  else b.append(document.createTextNode(label + ' '), img(ART.g.coin), document.createTextNode(fmt(quote.total)));
  box.append(b);
  return box;
}

function buildingView(root, id, now) {
  const b = BUILDING[id], lv = townLv(id), quote = nextQuote(id);
  if (lv) {
    if (id === 'kitchen') kitchenPanel(root, now);
    else if (id === 'harbor') harborPanel(root, now);
    else if (id === 'museum') museumPanel(root);
  }
  const panel = el('div', 'panel');
  const head = el('div', 'bhead');
  const text = el('div', 'grow');
  if (lv) text.append(el('div', 'title', 'ตอนนี้'), el('div', 'meta', b.perks[lv - 1]));
  if (quote) text.append(el('div', 'title', lv ? 'ขั้นต่อไป' : 'สร้างแล้วได้อะไร'), el('div', 'meta', b.perks[lv]));
  else text.append(el('div', 'meta', 'อัปเกรดครบทุกขั้นแล้ว'));
  head.append(img(lv ? ART.town[id][lv - 1] : ART.town.site, 'bpic'), text);
  panel.append(head);
  if (id === 'clock') {
    panel.append(el('p', 'sub', S.up.robot ? 'หุ่นยนต์ของคุณเก็บได้สูงสุด ' + robotRounds() + ' รอบต่อแปลง (และต่อสัตว์ 1 ตัว) ในช่วงที่ปิดเว็บ'
      : 'ต้องมีหุ่นยนต์ผู้ช่วยก่อน ซื้อได้ในร้านค้า'));
  }
  if (quote) panel.append(payBox(id, quote, lv ? 'อัปเกรด' : 'สร้าง', () => upgrade(id)));
  root.append(panel);
}

function monumentView(root) {
  const panel = el('div', 'panel center');
  panel.append(img(ART.town.monument, 'built'), el('div', null, S.town.monument
    ? 'อนุสาวรีย์แครอตทองคำ สัญลักษณ์ของเมืองตำนาน'
    : 'สิ่งก่อสร้างชิ้นสุดท้าย ตั้งทั้งในหมู่บ้านและสวนหลังบ้าน'));
  if (!S.town.monument) panel.append(payBox('monument', buildQuote(MONUMENT.cost, MONUMENT.mats), 'สร้าง', buildMonument));
  root.append(panel);
}

// a missing vegetable can be picked as the next seed from here
function needChip(it) {
  const g = GOODS[it.k], have = S.inv[it.k] || 0, ok = have >= it.q;
  const pick = g.kind === 'veg' && !ok && g.lvl <= S.level;
  const w = pick ? btn('', 'want pick', () => { S.sel = g.id; sfx('tap'); toast('เลือกเมล็ด' + g.name + 'แล้ว ไปหว่านที่ฟาร์มได้เลย', g.img); save(false); refresh(); })
    : el('span', 'want' + (ok ? ' ok' : ''));
  w.append(img(g.img, null, ''), document.createTextNode(g.name + ' ' + Math.min(have, it.q) + '/' + it.q));
  return w;
}

function kitchenPanel(root, now) {
  const lv = townLv('kitchen');
  const stoves = el('div', 'panel');
  stoves.append(el('h2', null, 'เตาปรุง'));
  const row = el('div', 'stoves');
  for (let i = 0; i < lv; i++) {
    const s = S.town.stoves[i], done = !!s && now >= s.t;
    const tile = btn('', 'stove' + (done ? ' done' : ''), () => {
      if (serve(i)) return;
      toast(s ? DISHES[s.r].name + ' อีก ' + fmtTime(s.t - Date.now()) : 'เลือกเมนูข้างล่างเพื่อปรุง', s ? DISHES[s.r].img : ART.town.pot);
    });
    tile.append(img(done ? DISHES[s.r].img : ART.town.pot, 'pic'));
    if (!s) tile.append(el('span', null, 'ว่าง'));
    else if (done) tile.append(el('span', null, 'ตักใส่จาน'));
    else {
      const t = el('span'), bar = el('span', 'bar'), fill = el('i');
      t.dataset.until = s.t;
      fill.dataset.from = s.t - s.d;
      fill.dataset.span = s.d;
      bar.append(fill);
      tile.append(img(DISHES[s.r].img, 'mini'), t, bar);
    }
    tile.setAttribute('aria-label', 'เตา ' + (i + 1) + ': ' + (!s ? 'ว่าง' : DISHES[s.r].name + (done ? ' สุกแล้ว' : ' กำลังปรุง')));
    row.append(tile);
  }
  stoves.append(row);
  root.append(stoves);

  const menu = el('div', 'panel');
  menu.append(el('h2', null, 'เมนู'), el('p', 'sub', 'จานที่ปรุงแล้วเก็บเข้ายุ้งฉาง ขายได้ที่ยุ้งฉาง ส่งลงเรือ หรือบริจาคให้พิพิธภัณฑ์'));
  const list = el('div', 'list');
  const busy = freeStove() < 0;
  // ready-to-cook first, then the rest of what this kitchen can make
  const known = DISHES.filter(d => d.tier <= lv).sort((a, b) => canCook(b) - canCook(a) || a.i - b.i);
  for (const d of known) {
    const card = el('div', 'card recipe'), body = el('div', 'grow'), meta = el('div', 'meta'), wants = el('div', 'wants');
    meta.append(document.createTextNode(fmtSpan(d.time) + ' · ขาย '), money(d.sell));
    if (S.inv[d.key]) meta.append(document.createTextNode(' · มี ' + fmt(S.inv[d.key])));
    for (const it of d.items) wants.append(needChip(it));
    body.append(el('div', 'title', d.name), meta);
    const go = btn(busy ? 'เตาเต็ม' : 'ปรุง', 'btn', () => cook(d.i));
    go.disabled = busy || !canCook(d);
    // the ingredients get a row of their own under the picture and button
    card.append(img(d.img, 'pic'), body, go, wants);
    list.append(card);
  }
  menu.append(list);
  if (lv < 3) menu.append(el('p', 'sub foot', 'อัปเกรดร้านเพื่อเปิดอีก ' + (DISHES.length - known.length) + ' เมนู'));
  root.append(menu);
}

function harborPanel(root, now) {
  const sh = S.town.ship, lv = townLv('harbor');
  const panel = el('div', 'panel');
  const sea = el('div', 'sea');
  panel.append(el('h2', null, 'เรือสินค้า'), sea);
  const away = sh && sh.back > now, home = shipHome(now);
  if (!sh) {
    const wait = el('div', 'empty');
    wait.dataset.until = S.town.shipAt;
    wait.dataset.label = 'เรือลำต่อไปกำลังแล่นมา อีก ';
    panel.append(wait);
  } else {
    sea.append(img(ART.town.ship, 'boat' + (away ? ' far' : '')));
    const pay = el('div', 'meta ship-pay');
    pay.append(document.createTextNode('ค่าขนส่ง '), money(sh.reward), document.createTextNode(' · ปุ๋ย ' + SHIP_FERT[lv] + ' · +' + fmt(sh.xp) + ' XP'));
    panel.append(pay);
    if (away) {
      const wait = el('div', 'empty');
      wait.dataset.until = sh.back;
      wait.dataset.label = 'เรืออยู่กลางทะเล จะกลับในอีก ';
      panel.append(wait);
    } else if (home) {
      const get = btn('รับค่าขนส่ง', 'btn wide-btn', () => receiveShip(get));
      panel.append(get);
    } else {
      const list = el('div', 'list');
      sh.crates.forEach((c, i) => {
        const g = GOODS[c.k], card = el('div', 'card' + (c.done ? ' loaded' : '')), body = el('div', 'grow'), wants = el('div', 'wants');
        if (c.done) body.append(el('div', 'title', g.name + ' ×' + c.q), el('div', 'meta', 'ขนขึ้นเรือแล้ว'));
        else { wants.append(needChip(c)); body.append(el('div', 'title', 'ลังที่ ' + (i + 1)), wants); }
        let action;
        if (c.done) action = el('span', 'check', '✓');
        else {
          action = btn('ขนขึ้นเรือ', 'btn', () => loadCrate(i));
          action.disabled = (S.inv[c.k] || 0) < c.q;
        }
        card.append(img(c.done ? ART.town.crate : g.img, 'pic'), body, action);
        list.append(card);
      });
      const row = el('div', 'row center-row');
      const go = btn('ออกเรือ (' + SHIP_MINUTES[lv] + ' นาที)', 'btn', sailShip);
      go.disabled = !sh.crates.every(c => c.done);
      const other = btn('เปลี่ยนรายการ', 'btn alt', skipShip);
      other.disabled = sh.crates.some(c => c.done);
      row.append(go, other);
      panel.append(list, row);
    }
  }
  panel.append(el('p', 'sub foot', 'ส่งเรือสำเร็จแล้ว ' + fmt(S.town.voyages) + ' เที่ยว'));
  root.append(panel);
}

function museumPanel(root) {
  const panel = el('div', 'panel');
  const n = donatedCount();
  panel.append(el('h2', null, 'ของจัดแสดง ' + n + '/' + MUSEUM_TOTAL), meter(n, MUSEUM_TOTAL));
  const next = el('p', 'sub');
  if (n >= MUSEUM_TOTAL) next.textContent = 'ครบทุกชิ้นแล้ว';
  else {
    const prize = museumPrize(S.town.museumPaid + 1);
    const at = (S.town.museumPaid + 1) * 10;
    if (at <= MUSEUM_TOTAL) next.append(document.createTextNode('ครบ ' + at + ' ชิ้นรับ '), money(prize.coins), document.createTextNode(' + ปุ๋ย ' + prize.fert + ' · '));
    next.append(document.createTextNode('ครบทั้งหมดรับ '), money(1000000));
  }
  panel.append(next);
  const ready = donatable();
  const all = btn(ready.length ? 'บริจาคทุกอย่างที่มี (' + ready.length + ' ชนิด อย่างละ 1)' : 'ยังไม่มีของใหม่ให้บริจาค', 'btn wide-btn', () => donate(donatable()));
  all.disabled = !ready.length;
  panel.append(all);
  const open = MUSEUM_WINGS.filter(wingOpen);
  if (!open.some(w => w.id === wing)) wing = open[0].id;
  panel.append(segmented(MUSEUM_WINGS.map(w => [w.id, w.name + (wingOpen(w) ? '' : ' (ขั้น ' + w.level + ')'), wingOpen(w) ? w.list.filter(canDonate).length : 0]), wing,
    key => {
      if (!wingOpen(MUSEUM_WINGS.find(w => w.id === key))) { sfx('no'); toast('อัปเกรดพิพิธภัณฑ์เพื่อเปิดห้องนี้', ART.g.lock); return; }
      wing = key;
      renderTown(Date.now());
    }, 'chips-seg wings'));
  const current = MUSEUM_WINGS.find(w => w.id === wing);
  const grid = el('div', 'grid');
  for (const g of current.list) {
    const given = !!S.town.donated[g.key], have = canDonate(g);
    const tile = el('div', 'tile' + (given ? ' given' : have ? '' : ' unknown'));
    tile.append(img(g.img, 'pic'), el('div', 'title', given || have || S.seen[g.key] ? g.name : '???'));
    if (given) tile.append(el('div', 'meta', '✓ จัดแสดงแล้ว'));
    else if (have) tile.append(btn('บริจาค', 'btn', () => donate([g])));
    else tile.append(el('div', 'meta', 'ยังไม่มีในยุ้ง'));
    grid.append(tile);
  }
  panel.append(grid);
  root.append(panel);
}
/* ================= inside the house ================= */
const layerRows = layer => layer === 'wall' ? [0, WALL_ROWS] : [WALL_ROWS, ROOM_H];
function inBounds(id, x, y) {
  const f = FURN[id], [top, bottom] = layerRows(f.layer);
  return x >= 0 && x + f.w <= ROOM_W && y >= top && y + f.d <= bottom;
}
// wall things, rugs and standing furniture only collide within their own layer
function fits(id, x, y, skip = -1) {
  if (!inBounds(id, x, y)) return false;
  const f = FURN[id];
  return !S.room.items.some((it, j) => {
    const o = FURN[it.id];
    return j !== skip && o.layer === f.layer && x < it.x + o.w && it.x < x + f.w && y < it.y + o.d && it.y < y + f.d;
  });
}
function freeSpot(id) {
  const f = FURN[id], [top, bottom] = layerRows(f.layer);
  const rows = [];
  for (let y = top; y + f.d <= bottom; y++) rows.push(y);
  if (f.layer === 'rug') rows.reverse();
  for (const y of rows) for (let x = 0; x + f.w <= ROOM_W; x++) if (fits(id, x, y)) return { x, y };
  return null;
}
const placedCount = id => S.room.items.filter(it => it.id === id).length;
const storedCount = id => (S.furn[id] || 0) - placedCount(id);
function addFurniture(id) { S.furn[id] = Math.min(FURN_MAX, (S.furn[id] || 0) + 1); }
// a second copy of the same thing counts half
function comfort() {
  const seen = {};
  let total = 0;
  for (const it of S.room.items) {
    total += seen[it.id] ? FURN[it.id].comfort / 2 : FURN[it.id].comfort;
    seen[it.id] = true;
  }
  if (S.room.wall !== 'cream') total += 5;
  if (S.room.floor !== 'oak') total += 5;
  return Math.round(total);
}
const comfortBonus = () => Math.min(15, Math.floor(comfort() / 20));

let roomSel = -1;
let houseSig = '';
let dragging = false; // do not redraw the room under the player's finger

function placeNode(node, id, x, y) {
  const f = FURN[id];
  node.style.left = x / ROOM_W * 100 + '%';
  node.style.width = f.w / ROOM_W * 100 + '%';
  node.style.bottom = (ROOM_H - y - f.d) / ROOM_H * 100 + '%';
  node.style.zIndex = f.layer === 'wall' ? 1 : f.layer === 'rug' ? 2 : 10 + y + f.d;
}
function footprint(node, id, x, y) {
  const f = FURN[id];
  node.style.left = x / ROOM_W * 100 + '%';
  node.style.width = f.w / ROOM_W * 100 + '%';
  node.style.top = y / ROOM_H * 100 + '%';
  node.style.height = f.d / ROOM_H * 100 + '%';
}

function selectFurniture(i) {
  roomSel = i;
  renderHouse();
  const node = $('#room [data-i="' + i + '"]');
  if (node) node.focus({ preventScroll:true });
}
function moveFurniture(i, x, y) {
  const it = S.room.items[i];
  if (!it || !fits(it.id, x, y, i)) { sfx('no'); return false; }
  it.x = x;
  it.y = y;
  sfx('plant');
  commit();
  return true;
}
function storeFurniture(i) {
  if (!S.room.items[i]) return;
  S.room.items.splice(i, 1);
  roomSel = -1;
  sfx('tap');
  commit();
}
function placeFurniture(id) {
  if (storedCount(id) <= 0) return false;
  const spot = freeSpot(id);
  if (!spot) { sfx('no'); toast('ไม่มีที่ว่างพอ ลองเก็บของบางชิ้นก่อน', FURN[id].img); return false; }
  S.room.items.push({ id, ...spot });
  roomSel = S.room.items.length - 1;
  sfx('plant');
  commit();
  return true;
}
function buyFurniture(id) {
  const f = FURN[id];
  if ((S.furn[id] || 0) >= FURN_MAX || !spend(f.price)) return;
  addFurniture(id);
  const spot = freeSpot(id);
  if (spot) { S.room.items.push({ id, ...spot }); roomSel = S.room.items.length - 1; toast('วาง' + f.name + 'ในห้องแล้ว ลากย้ายได้', f.img); }
  else toast(f.name + 'เก็บไว้ในคลัง ยังไม่มีที่ว่าง', f.img);
  commit();
}
function usePaint(kind, key, price) {
  if (!S.paint[key]) {
    if (!spend(price)) { toast('เหรียญไม่พอ', ART.g.coin); return; }
    S.paint[key] = true;
  } else sfx('tap');
  S.room[kind] = key;
  commit();
}

function dragFurniture(e, i, node) {
  if (e.button > 0) return;
  e.preventDefault();
  const it = S.room.items[i], f = FURN[it.id], room = $('#room');
  const box = room.getBoundingClientRect();
  const cw = (box.width - 2 * room.clientLeft) / ROOM_W, ch = (box.height - 2 * room.clientTop) / ROOM_H;
  const at = ev => [(ev.clientX - box.left - room.clientLeft) / cw, (ev.clientY - box.top - room.clientTop) / ch];
  const [sx, sy] = at(e);
  const [top, bottom] = layerRows(f.layer);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  let nx = it.x, ny = it.y, moved = false;
  const foot = el('div', 'room-foot');
  foot.hidden = true;
  room.append(foot);
  dragging = true;
  try { node.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
  const move = ev => {
    const [x, y] = at(ev);
    nx = clamp(Math.round(it.x + x - sx), 0, ROOM_W - f.w);
    ny = clamp(Math.round(it.y + y - sy), top, bottom - f.d);
    if (nx !== it.x || ny !== it.y) moved = true;
    if (!moved) return;
    placeNode(node, it.id, nx, ny);
    node.style.zIndex = 99;
    footprint(foot, it.id, nx, ny);
    foot.hidden = false;
    foot.classList.toggle('bad', !fits(it.id, nx, ny, i));
  };
  const end = ev => {
    node.removeEventListener('pointermove', move);
    node.removeEventListener('pointerup', end);
    node.removeEventListener('pointercancel', end);
    foot.remove();
    dragging = false;
    roomSel = i;
    if (ev.type === 'pointerup' && moved && (nx !== it.x || ny !== it.y) && moveFurniture(i, nx, ny)) return;
    houseSig = '';
    selectFurniture(i);
  };
  node.addEventListener('pointermove', move);
  node.addEventListener('pointerup', end);
  node.addEventListener('pointercancel', end);
}

function furnitureKey(e, i) {
  const step = { ArrowLeft:[-1, 0], ArrowRight:[1, 0], ArrowUp:[0, -1], ArrowDown:[0, 1] }[e.key];
  const it = S.room.items[i];
  if (step && it) {
    e.preventDefault();
    roomSel = i;
    if (moveFurniture(i, it.x + step[0], it.y + step[1])) selectFurniture(i);
  } else if (e.key === 'Delete' || e.key === 'Backspace') {
    e.preventDefault();
    storeFurniture(i);
  }
}

function renderRoom() {
  const room = $('#room');
  room.textContent = '';
  const wall = el('div', 'room-wall'), floor = el('div', 'room-floor');
  wall.style.backgroundImage = 'url("' + ART.wall[S.room.wall] + '")';
  floor.style.backgroundImage = 'url("' + ART.floor[S.room.floor] + '")';
  room.append(wall, floor);
  S.room.items.forEach((it, i) => {
    const f = FURN[it.id];
    const b = btn('', 'furn' + (i === roomSel ? ' sel' : ''));
    b.dataset.i = i;
    b.dataset.id = it.id;
    b.setAttribute('aria-label', f.name + ' ลากหรือใช้ปุ่มลูกศรเพื่อย้าย');
    b.append(img(f.img));
    placeNode(b, it.id, it.x, it.y);
    b.addEventListener('pointerdown', e => dragFurniture(e, i, b));
    b.addEventListener('click', e => { if (e.detail === 0) selectFurniture(i); });
    b.addEventListener('keydown', e => furnitureKey(e, i));
    room.append(b);
  });
  // the cat and the dog come indoors
  [[2, 54, 5], [3, 70, 2]].forEach(([k, x, y]) => {
    if (!(k in S.pets)) return;
    const pet = img(ANIMALS[k].img, 'room-pet', ANIMALS[k].name);
    pet.style.left = x + '%';
    pet.style.bottom = y + '%';
    room.append(pet);
  });
}

function renderHouse() {
  if (dragging) return;
  const afford = FURNITURE.map(f => S.coins >= f.price ? 1 : 0).join('') + [...WALLPAPERS, ...FLOORINGS].map(p => S.coins >= p[2] ? 1 : 0).join('');
  const sig = JSON.stringify([S.room, S.furn, S.paint, S.house, roomSel, Object.keys(S.pets), afford]);
  if (sig === houseSig) return;
  houseSig = sig;

  const house = HOUSES[S.house];
  $('#houseName').textContent = house.name;
  $('#houseInfo').textContent = 'น่าอยู่ ' + comfort() + ' · ออเดอร์ +' + (S.house * 5 + comfortBonus()) + '%';
  $('#houseHint').textContent = 'ลากเฟอร์นิเจอร์เพื่อจัดวาง ทุก 20 คะแนนความน่าอยู่ ออเดอร์จ่ายเพิ่ม 1% (สูงสุด 15%)';
  renderRoom();

  const bar = $('#roomBar');
  bar.textContent = '';
  const sel = S.room.items[roomSel];
  if (sel) bar.append(el('b', null, FURN[sel.id].name), btn('เก็บเข้าคลัง', 'btn alt', () => storeFurniture(roomSel)));
  else bar.append(el('span', 'sub', 'แตะของในห้องเพื่อเลือก'));

  const root = $('#houseShop');
  root.textContent = '';

  const stored = FURNITURE.filter(f => storedCount(f.id) > 0);
  root.append(el('h3', null, 'คลังของฉัน'));
  if (stored.length) {
    const chips = el('div', 'chips');
    for (const f of stored) {
      const c = btn('', 'chip', () => placeFurniture(f.id));
      c.append(img(f.img), document.createTextNode(f.name + ' ×' + storedCount(f.id)));
      c.setAttribute('aria-label', 'วาง' + f.name + 'ลงในห้อง');
      chips.append(c);
    }
    root.append(chips);
  } else root.append(el('p', 'sub', 'ของทุกชิ้นวางอยู่ในห้องแล้ว'));

  root.append(el('h3', null, 'ร้านเฟอร์นิเจอร์'));
  const grid = el('div', 'grid');
  for (const f of FURNITURE) {
    const owned = S.furn[f.id] || 0;
    const t = el('div', 'tile');
    let action;
    if (!f.price) action = lockedButton(owned ? 'มีแล้ว' : 'ออเดอร์หิมะ');
    else if (owned >= FURN_MAX) action = lockedButton('ครบแล้ว');
    else { action = priceButton(f.price, S.coins >= f.price, () => buyFurniture(f.id)); action.setAttribute('aria-label', 'ซื้อ' + f.name + ' ' + f.price + ' เหรียญ'); }
    t.append(img(f.img, 'pic'), el('div', 'title', f.name), el('div', 'meta', 'น่าอยู่ +' + f.comfort + (owned ? ' · มี ' + owned : '')), action);
    grid.append(t);
  }
  root.append(grid);

  for (const [kind, list, title, tiles] of [['wall', WALLPAPERS, 'วอลเปเปอร์', ART.wall], ['floor', FLOORINGS, 'พื้นห้อง', ART.floor]]) {
    root.append(el('h3', null, title));
    const row = el('div', 'swatches');
    for (const [key, name, price] of list) {
      const b = btn('', 'swatch', () => usePaint(kind, key, price));
      const chip = el('i');
      chip.style.backgroundImage = 'url("' + tiles[key] + '")';
      b.append(chip, el('span', null, name));
      if (!S.paint[key]) { b.append(money(price)); b.classList.toggle('poor', S.coins < price); }
      b.setAttribute('aria-pressed', String(S.room[kind] === key));
      row.append(b);
    }
    root.append(row);
  }

  root.append(el('h3', null, 'ตัวบ้าน'));
  const next = HOUSES[S.house + 1];
  const card = el('div', 'card'), body = el('div', 'grow');
  body.append(el('div', 'title', house.name), el('div', 'meta', 'ออเดอร์จ่ายเพิ่มจากตัวบ้าน ' + S.house * 5 + '%'));
  card.append(img(house.img, 'pic'), body);
  if (next) card.append(btn('อัปเกรดบ้าน', 'btn', () => setTab('shop')));
  root.append(card);
}
/* ================= round 5: tool tiers, the mine ================= */
const TIER_NAMES = ['ไม้', 'เหล็ก', 'เงิน', 'ทอง', 'เพชร', 'ตำนาน'];
const TIER_MAX = 5;
const TIER_LVL = [0, 18, 28, 40, 55, 70];
const TIER_COIN = [0, 40000, 150000, 500000, 1800000, 6000000];
const TIER_ORE = [null, { 0:15 }, { 0:25, 1:12 }, { 1:25, 2:12 }, { 2:25, 3:10 }, { 3:25, 4:8 }];
const ORE_NAMES = ['แร่เหล็ก', 'แร่เงิน', 'แร่ทอง', 'ผลึกเพชร', 'คริสตัลมังกร'];
const ORE_W = [46, 28, 15, 8, 3];
const MINE_ROCKS = 6, ROCK_HP = 4, ROCK_REGROW = 90000;
const MINE_XY = [[17, 36], [83, 34], [15, 58], [85, 60], [19, 81], [82, 82]];
const SWING = [1, 1, 2, 2, 3, 4]; // damage per hit by tier (axe, pickaxe)

// m = how much a tool of that kind costs compared with the usual price list
const GEAR = [
  { id:'hose', name:'สายยางรดน้ำ', img:ART.t.hose, mult:1, fx:t => 'น้ำเร่งผักโต ×' + (2 + 0.3 * t).toFixed(1) },
  { id:'wheelbarrow', name:'รถเข็นเก็บผัก', img:ART.t.wheelbarrow, mult:1, fx:t => t ? 'ขายของได้ราคาเพิ่ม ' + 4 * t + '%' : 'ขายของได้ราคาปกติ' },
  { id:'trowel', name:'พลั่วหว่านเมล็ด', img:ART.t.trowel, mult:1, fx:t => t ? 'ค่าเมล็ดถูกลง ' + 8 * t + '%' : 'ค่าเมล็ดราคาปกติ' },
  { id:'fork', name:'ส้อมพรวนดิน', img:ART.t.fork, mult:1.5, fx:t => 'โอกาสได้ผักสองเท่า ' + (20 + 10 * t) + '%' },
  { id:'rake', name:'คราดปรับหน้าดิน', img:ART.t.rake, mult:1.5, fx:t => 'ผักโตเร็วขึ้น ' + (10 + 4 * t) + '%' },
  { id:'robot', name:'หุ่นยนต์ผู้ช่วย', img:ART.robot[3], mult:2, fx:t => 'ทำงานทุก ' + (robotGapFor(t) / 1000).toFixed(1) + ' วินาที · ตอนปิดเว็บทำได้อีก +' + 2 * t + ' รอบ' },
  { id:'axe', name:'ขวานตัดไม้', img:ART.t.axe, mult:0.7, free:true, fx:t => 'ตัดสนใน ' + Math.ceil(PINE_HP / SWING[t]) + ' ครั้ง · ได้ไม้เพิ่ม +' + t + ' · สนงอกไวขึ้น ' + 10 * t + '%' },
  { id:'rod', name:'คันเบ็ด', img:ART.ic.bait, mult:0.7, free:true, fx:t => 'ปลาฮุบเร็วขึ้น ' + 12 * t + '% · เหยื่อไม่หมด ' + 8 * t + '% · ปลาหายากมาบ่อยขึ้น' },
  { id:'pick', name:'จอบขุดแร่', img:ART.pick, mult:0.7, free:true, fx:t => 'ทุบหินใน ' + Math.ceil(ROCK_HP / SWING[t]) + ' ครั้ง · ได้แร่เพิ่ม +' + Math.floor(t / 2) + ' · แร่หายากมาบ่อยขึ้น' },
];
const GEAR_BY = Object.create(null);
for (const g of GEAR) GEAR_BY[g.id] = g;
const gearTier = id => (S.x5 && S.x5.gear[id]) || 0;

const INTRO_PLACES = ['map', 'orchard', 'forest', 'snow', 'town', 'house', 'mine'];

/* ---------- saved fields ---------- */
// bumped when a round of changes is worth telling players about; a save older than this gets the news once
const X5_REV = 7;
function freshX5() {
  return {
    rev:X5_REV,
    gear:Object.fromEntries(GEAR.map(g => [g.id, 0])),
    ore:[0, 0, 0, 0, 0],
    mine:{ rocks:Array.from({ length:MINE_ROCKS }, () => ({ k:-1, hp:ROCK_HP, at:0 })) },
    intro:{},
    cos:freshCos(),
    soc:freshSoc(),
  };
}
function normalizeX5(d, x) {
  const num = (v, def) => Number.isFinite(v) ? v : def;
  const whole = (v, def) => Math.max(0, Math.floor(num(v, def)));
  for (const g of GEAR) x.gear[g.id] = Math.min(TIER_MAX, whole(d.gear && d.gear[g.id], 0));
  x.ore = x.ore.map((_, i) => whole(d.ore && d.ore[i], 0));
  const rocks = d.mine && d.mine.rocks;
  if (Array.isArray(rocks)) {
    x.mine.rocks = x.mine.rocks.map((def, i) => {
      const r = rocks[i];
      return r ? { k:Number.isInteger(r.k) && r.k >= 0 && r.k < ORE_NAMES.length ? r.k : -1, hp:Math.min(ROCK_HP, Math.max(1, whole(r.hp, ROCK_HP))), at:num(r.at, 0) } : def;
    });
  }
  for (const p of INTRO_PLACES) if (d.intro && d.intro[p] === true) x.intro[p] = true;
  normalizeCos(d.cos, x.cos);
  normalizeSoc(d.soc, x.soc);
  if (d.petBond && typeof d.petBond === 'object') x.petBond = { ...d.petBond };
  if (Array.isArray(d.cargoRush)) x.cargoRush = d.cargoRush.slice(0, 3);
  x.rev = Math.min(X5_REV, whole(d.rev, 5));
}
const x5Started = s => !!s.x5 && (Object.values(s.x5.gear).some(Boolean) || s.x5.ore.some(Boolean) || Object.keys(s.x5.intro).length > 0 || cosStarted(s.x5.cos) || socStarted(s.x5.soc));
const carryX5 = (from, to) => { to.x5 = JSON.parse(JSON.stringify(from.x5)); };
const X5_KEY = 'pixel-veg-garden:x5';
function saveX5Backup() {
  if (!x5Started(S)) { try { localStorage.removeItem(X5_KEY); } catch (e) { /* private window */ } return; }
  try { localStorage.setItem(X5_KEY, JSON.stringify(S.x5)); } catch (e) { /* private window */ }
}
function loadX5Backup() {
  try {
    const raw = JSON.parse(localStorage.getItem(X5_KEY));
    if (!raw || typeof raw !== 'object') return null;
    const s = { x5:freshX5() };
    normalizeX5(raw, s.x5);
    return s;
  } catch (e) { return null; }
}

/* ---------- what each tier does (used by the game rules) ---------- */
const wetRate = () => 2 + 0.3 * gearTier('hose');
const robotGapFor = t => 1500 - 200 * t;
const robotGap = () => robotGapFor(gearTier('robot'));
const growMs = c => {
  const rake = S.up.rake ? 0.9 - 0.04 * gearTier('rake') : 1;
  const speedBoost = 1 - Math.min(0.35, (petBuffs().growthSpeedPct + guildBuffPct()) / 100);
  return Math.max(2000, Math.round(c.grow * 1000 * rake * speedBoost));
};
const seedCost = c => Math.max(1, Math.round(c.cost * (1 - 0.08 * gearTier('trowel'))));
const forkChance = () => S.up.fork ? 0.2 + 0.1 * gearTier('fork') : 0;
const sellRate = () => 1 + 0.04 * gearTier('wheelbarrow');
const swing = id => SWING[gearTier(id)];
const pineRegrow = () => Math.round(180000 * (1 - 0.1 * gearTier('axe')));

/* ---------- upgrading ---------- */
function gearNeed(g, t) {
  return { coins:Math.round(TIER_COIN[t] * g.mult / 1000) * 1000, lvl:TIER_LVL[t], ore:TIER_ORE[t] };
}
function gearReady(g) {
  const t = gearTier(g.id) + 1;
  if (t > TIER_MAX || (!g.free && !S.up[g.id])) return false;
  const need = gearNeed(g, t);
  return S.level >= need.lvl && S.coins >= need.coins && Object.entries(need.ore).every(([k, n]) => S.x5.ore[k] >= n);
}
function upgradeGear(id, from) {
  const g = GEAR_BY[id], t = gearTier(id) + 1;
  if (!g || !gearReady(g)) { sfx('no'); return; }
  const need = gearNeed(g, t);
  S.coins -= need.coins;
  for (const [k, n] of Object.entries(need.ore)) S.x5.ore[k] -= n;
  S.x5.gear[id] = t;
  sfx('level');
  toast(g.name + ' เป็นระดับ' + TIER_NAMES[t] + 'แล้ว', g.img);
  if (from && from.closest) {
    const card = from.closest('.gear-card');
    if (card) card.classList.add('flash');
  }
  commit();
}

function oreChip(k, n, need) {
  const chip = el('span', 'ore-chip' + (need !== undefined && n < need ? ' short' : ''));
  chip.title = ORE_NAMES[k];
  chip.append(img(ART.ore[k], null, ORE_NAMES[k]), document.createTextNode(need === undefined ? fmt(n) : fmt(Math.min(n, need)) + '/' + fmt(need)));
  return chip;
}
function gearCard(g) {
  const t = gearTier(g.id), owned = g.free || S.up[g.id];
  const card = el('div', 'gear-card t' + t + (owned ? '' : ' off'));
  const top = el('div', 'gear-top'), pic = img(g.img, 'pic tool-t' + t), body = el('div', 'grow');
  const title = el('div', 'title', g.name);
  if (owned) title.append(' ', el('span', 'tier-tag t' + t, TIER_NAMES[t]));
  body.append(title);
  const pips = el('div', 'pips');
  for (let n = 1; n <= TIER_MAX; n++) pips.append(el('i', n <= t ? 'on t' + n : ''));
  if (owned) body.append(pips);
  top.append(pic, body);
  card.append(top);

  if (!owned) {
    const u = UPGRADES.find(x => x.id === g.id);
    card.append(el('div', 'meta', u.desc));
    if (u.lvl && S.level < u.lvl) card.append(lockedButton('เลเวล ' + u.lvl));
    else card.append(priceButton(u.price, S.coins >= u.price, () => {
      if (!spend(u.price)) return;
      S.up[u.id] = true;
      if (u.id === 'robot') queueDialog(robotDialog); else toast('ได้ ' + u.name + ' แล้ว', u.img);
      commit();
    }));
    return card;
  }
  card.append(el('div', 'fx-now', g.fx(t)));
  if (t >= TIER_MAX) { card.append(el('div', 'meta', 'ระดับสูงสุดแล้ว')); return card; }
  const need = gearNeed(g, t + 1);
  card.append(el('div', 'fx-next', 'ขั้นถัดไป (' + TIER_NAMES[t + 1] + '): ' + g.fx(t + 1)));
  const reqs = el('div', 'reqs');
  const lv = el('span', 'req' + (S.level < need.lvl ? ' short' : ''), 'เลเวล ' + need.lvl);
  reqs.append(lv);
  for (const [k, n] of Object.entries(need.ore)) reqs.append(oreChip(Number(k), S.x5.ore[k], n));
  card.append(reqs);
  const b = btn('', 'btn upgrade', () => upgradeGear(g.id, b));
  b.append(img(ART.g.coin), document.createTextNode(fmt(need.coins) + ' · อัปเกรด'));
  b.disabled = !gearReady(g);
  card.append(b);
  return card;
}
function renderGear(root) {
  const bar = el('div', 'ore-bar');
  bar.append(el('span', 'lbl', 'แร่ในกระเป๋า'));
  ORE_NAMES.forEach((_, k) => bar.append(oreChip(k, S.x5.ore[k])));
  root.append(bar);
  if (S.level < LOCKS.mine) root.append(el('p', 'sub', 'แร่ได้จากเหมือง เปิดเมื่อเลเวล ' + LOCKS.mine + ' (แผนที่ › เหมืองแร่)'));
  else root.append(el('p', 'sub', 'อัปเกรดต้องใช้เหรียญ เลเวล และแร่จากเหมือง ยิ่งขั้นสูงยิ่งหายาก'));
  const list = el('div', 'gear-list');
  for (const g of GEAR) list.append(gearCard(g));
  root.append(list);
}
const gearSignature = () => JSON.stringify([S.x5.gear, S.x5.ore, S.up, S.level, GEAR.map(g => gearReady(g) ? 1 : 0), Object.keys(S.up).length]) + (S.coins >= 1e9 ? 'b' : '') +
  GEAR.map(g => { const t = gearTier(g.id) + 1; return t > TIER_MAX ? 0 : (S.coins >= gearNeed(g, t).coins ? 1 : 0); }).join('');

/* ================= the mine ================= */
let rockEls = [];
function buildMine() {
  const board = $('#mineBoard');
  for (const n of board.querySelectorAll('.rock-spot')) n.remove();
  board.style.backgroundImage = 'url("' + ART.minebg + '")';
  rockEls = MINE_XY.map(([x, y], i) => {
    const b = btn('', 'rock-spot', () => tapRock(i));
    const pic = img(ART.rubble, 'rock'), hp = el('span', 'hp'), time = el('span', 'time');
    time.hidden = true;
    b.append(pic, hp, time);
    b.style.left = x + '%';
    b.style.top = y + '%';
    b.style.zIndex = Math.round(y);
    board.append(b);
    return { b, pic, hp, time, key:'' };
  });
}
function updateMine(now) {
  S.x5.mine.rocks.forEach((r, i) => {
    const e = rockEls[i];
    if (!e) return;
    const gone = r.k < 0, key = gone ? 'gone' : r.k + ':' + r.hp;
    if (key !== e.key) {
      e.key = key;
      e.pic.src = gone ? ART.rubble : ART.rock[r.k];
      e.b.classList.toggle('gone', gone);
      e.hp.textContent = '';
      if (!gone && r.hp < ROCK_HP) for (let n = 0; n < ROCK_HP; n++) e.hp.append(el('i', n < r.hp ? '' : 'gone'));
      e.b.setAttribute('aria-label', gone ? 'กองหิน กำลังงอกใหม่' : 'ก้อนหินมี' + ORE_NAMES[r.k] + ' แตะเพื่อทุบ');
    }
    e.time.hidden = !gone;
    if (gone) e.time.textContent = fmtTime(r.at - now);
  });
  const left = S.x5.mine.rocks.filter(r => r.k >= 0).length;
  const info = left ? 'มีก้อนหินให้ทุบ ' + left + ' ก้อน' : 'รอหินก้อนใหม่';
  if ($('#mineInfo').textContent !== info) $('#mineInfo').textContent = info;
  const bag = $('#mineBag');
  const sig = S.x5.ore.join(',');
  if (bag.dataset.sig !== sig) {
    bag.dataset.sig = sig;
    bag.textContent = '';
    ORE_NAMES.forEach((_, k) => bag.append(oreChip(k, S.x5.ore[k])));
  }
}
function pickOreKind() {
  const t = gearTier('pick');
  return pickWeighted(ORE_W.map((w, k) => ({ k, w:w * (1 + 0.25 * t * k) })), o => o.w).k;
}
function tapRock(i) {
  const r = S.x5.mine.rocks[i];
  if (!r) return;
  if (r.k < 0) { toast('ก้อนนี้กำลังงอกใหม่ อีก ' + fmtTime(r.at - Date.now()), ART.rubble); return; }
  heroAct('mine', MINE_XY[i], 'pick', () => hitRock(i));
}
function hitRock(i) {
  const r = S.x5.mine.rocks[i];
  if (!r || r.k < 0) return;
  r.hp -= swing('pick');
  sfx('chop');
  shake(rockEls[i].b);
  if (r.hp > 0) { commit(); return; }
  const t = gearTier('pick');
  const n = 1 + rand(2) + Math.floor(t / 2), k = r.k;
  S.x5.ore[k] += n;
  bump('mine', n);
  r.k = -1;
  r.hp = ROCK_HP;
  r.at = Date.now() + Math.round(ROCK_REGROW * (1 - 0.08 * t));
  fxText(rockEls[i].b, '+' + n + ' ' + ORE_NAMES[k], ART.ore[k]);
  sfx(k >= 3 ? 'level' : 'harvest');
  addXP(6 + 5 * k);
  commit();
}
function mineAll() {
  const h = heroes.mine || { x:50, y:90 };
  const list = S.x5.mine.rocks.map((r, i) => [r, i]).filter(([r]) => r.k >= 0).map(([, i]) => i);
  if (!list.length) { toast('ยังไม่มีก้อนหินให้ทุบ'); return; }
  list.sort((a, b) => Math.hypot(MINE_XY[a][0] - h.x, MINE_XY[a][1] - h.y) - Math.hypot(MINE_XY[b][0] - h.x, MINE_XY[b][1] - h.y));
  for (const i of list) for (let n = 0; n < Math.ceil(ROCK_HP / swing('pick')); n++) heroAct('mine', MINE_XY[i], 'pick', () => hitRock(i), true);
}
function tickMine(now) {
  let changed = false;
  if (S.level < LOCKS.mine) return false;
  for (const r of S.x5.mine.rocks) {
    if (r.k < 0 && now >= r.at) { r.k = pickOreKind(); r.hp = ROCK_HP; changed = true; }
  }
  return changed;
}
/* ================= the player's character: walks, carries tools, place intros ================= */
const HERO_TOOLS = { axe:() => ART.t.axe, pick:() => ART.pick, rod:() => ART.rod };
const HERO_BOARD = { forest:'#forestBoard', snow:'#snowBoard', mine:'#mineBoard' };
const HERO_HOME = { forest:[50, 93], snow:[30, 78], mine:[50, 90] };
const BOARD_PX = [180, 220]; // shape of the pictures, so a step sideways and a step down cost the same
const heroes = {};
const sleep = ms => new Promise(done => setTimeout(done, ms));

const heroSprite = () => ART.people[Number((/^p:/.test(S.me.av) ? S.me.av : DEFAULT_AV).slice(2))];

function heroOf(id) {
  if (heroes[id] && heroes[id].el.isConnected) return heroes[id];
  const board = $(HERO_BOARD[id]);
  if (!board) return null;
  const node = el('div', 'hero'), body = img(heroSprite(), 'hero-body'), tool = img(ART.t.axe, 'hero-tool');
  tool.hidden = true;
  node.append(body, tool);
  board.append(node);
  const h = { id, el:node, body, tool, x:HERO_HOME[id][0], y:HERO_HOME[id][1], busy:false, queue:[], hold:null, idle:0 };
  place_(h, h.x, h.y);
  heroes[id] = h;
  return h;
}
function place_(h, x, y) {
  h.x = x; h.y = y;
  h.el.style.left = x + '%';
  h.el.style.top = y + '%';
  h.el.style.zIndex = Math.round(y) + 1;
}
function face(h, toX) {
  if (Math.abs(toX - h.x) > 0.5) h.el.dataset.dir = toX < h.x ? 'l' : 'r';
}
function setTool(h, id) {
  h.tool.hidden = !id;
  if (id && HERO_TOOLS[id]) h.tool.src = HERO_TOOLS[id]();
  h.el.dataset.tool = id || '';
}
async function heroWalk(h, x, y) {
  const dx = (x - h.x) * BOARD_PX[0] / 100, dy = (y - h.y) * BOARD_PX[1] / 100;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) { face(h, x); return; }
  const ms = Math.round(Math.min(1000, Math.max(220, dist * 6.5)));
  face(h, x);
  h.el.classList.add('walking');
  const move = h.el.animate([{ left:h.x + '%', top:h.y + '%' }, { left:x + '%', top:y + '%' }], { duration:ms, easing:'ease-in-out', fill:'forwards' });
  await sleep(ms);
  place_(h, x, y);
  move.cancel();
  h.el.classList.remove('walking');
}
function heroSwing(h, tool, done) {
  setTool(h, tool || h.hold);
  h.el.classList.add(tool ? 'act-swing' : 'act-grab');
  return new Promise(resolve => {
    setTimeout(done, 240);
    setTimeout(() => { h.el.classList.remove('act-swing', 'act-grab'); resolve(); }, 440);
  });
}
// walk to the spot, do the job, then the next one waiting; xy = where the thing is (% of the board)
function heroAct(board, xy, tool, done, force) {
  const h = reduced() ? null : heroOf(board);
  if (!h) { done(); return; }
  if (h.queue.length >= 5 && !force) return;
  h.queue.push({ xy, tool, done });
  if (!h.busy) heroPump(h);
}
async function heroPump(h) {
  h.busy = true;
  clearTimeout(h.idle);
  while (h.queue.length && place === h.id) {
    const job = h.queue.shift();
    const [tx, ty] = job.xy;
    // stand a little below and to the side of the thing
    const side = tx < 50 ? 1 : -1;
    const sx = job.tool === 'axe' || job.tool === 'pick' ? tx + side * 11 : job.tool === 'rod' ? tx - 22 : tx;
    const sy = job.tool === 'axe' || job.tool === 'pick' ? ty + 2 : job.tool === 'rod' ? ty + 1 : ty + 6;
    await heroWalk(h, Math.min(94, Math.max(6, sx)), Math.min(97, sy));
    if (place !== h.id) break;
    face(h, tx);
    await heroSwing(h, job.tool, job.done);
  }
  if (place !== h.id) h.queue.length = 0;
  h.busy = false;
  // put the tool away after a moment, unless it is still in use (fishing)
  h.idle = setTimeout(() => { if (!h.busy) setTool(h, h.hold); }, 1200);
}
// keep a tool in hand (the fishing rod while a line is out)
function heroHold(board, tool) {
  const h = heroes[board];
  if (!h) return;
  h.hold = tool;
  if (!h.busy) setTool(h, tool);
}
// walks in from the bottom edge when the player arrives
function heroEnter(board) {
  const h = reduced() ? null : heroOf(board);
  if (!h) return;
  h.queue.length = 0;
  h.busy = true;
  setTool(h, null);
  h.hold = null;
  const [hx, hy] = HERO_HOME[board];
  h.el.getAnimations().forEach(a => a.cancel());
  place_(h, hx, 112);
  h.body.src = heroSprite();
  h.el.dataset.dir = 'r';
  heroWalk(h, hx, hy).then(() => { h.busy = false; if (h.queue.length) heroPump(h); });
}
function heroLeave(board) {
  const h = heroes[board];
  if (!h) return;
  h.queue.length = 0;
}

/* ================= world map travel ================= */
const MAP_ICONS = {
  farm:() => ART.v.plot_full, house:() => HOUSES[S.house].img, orchard:() => ART.fr[6], forest:() => ART.sc.pine,
  snow:() => ART.sc.snowhouse, town:() => ART.town.clock[1], mine:() => ART.ore[2],
};
const MAP_PLACES = ['snow', 'forest', 'mine', 'town', 'house', 'farm', 'orchard'];
let mapAt = 'farm', mapBusy = false, mapHero = null, mapNodes = [];
const mapPct = ([x, y]) => [x / 180 * 100, y / 224 * 100];

function mapRoute(from, to) {
  const { edges } = ART.graph;
  const next = {};
  for (const [a, b, pts] of edges) {
    (next[a] = next[a] || []).push([b, pts]);
    (next[b] = next[b] || []).push([a, pts.slice().reverse()]);
  }
  const seen = { [from]:[ART.graph.nodes[from]] }, queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    if (cur === to) return seen[cur];
    for (const [n, pts] of next[cur] || []) {
      if (seen[n]) continue;
      seen[n] = seen[cur].concat(pts.slice(1));
      queue.push(n);
    }
  }
  return [ART.graph.nodes[from], ART.graph.nodes[to]];
}
function buildMap() {
  const board = $('#mapBoard');
  board.textContent = '';
  board.style.backgroundImage = 'url("' + ART.sc.world + '")';
  mapNodes = MAP_PLACES.map(id => {
    const [x, y] = mapPct(ART.graph.nodes[id]);
    const b = btn('', 'map-node' + (id === 'mine' ? ' top' : ''), () => tapMapNode(id));
    b.dataset.place = id;
    b.style.left = x + '%';
    b.style.top = y + '%';
    b.style.zIndex = Math.round(y);
    const pic = img(MAP_ICONS[id](), 'icon'), lock = el('span', 'lockline'), badge = el('i', 'badge');
    lock.append(img(ART.g.lock), document.createTextNode('เลเวล ' + (LOCKS[id] || 1)));
    lock.hidden = badge.hidden = true;
    b.append(pic, el('span', 'name', PLACE_NAMES[id]), lock, badge);
    board.append(b);
    return { id, b, pic, lock, badge };
  });
  mapHero = el('div', 'hero map-hero');
  mapHero.append(img(heroSprite(), 'hero-body'));
  board.append(mapHero);
  const [hx, hy] = mapPct(ART.graph.nodes[mapAt]);
  mapHero.style.left = hx + '%';
  mapHero.style.top = hy + '%';
  mapHero.style.zIndex = 90;
}
function readyCount(place, now) {
  if (S.level < (LOCKS[place] || 1)) return 0;
  if (place === 'farm') return S.plots.filter(p => ripe(p, now)).length;
  if (place === 'orchard') return S.trees.filter(t => treeReady(t, now)).length;
  if (place === 'forest') return S.forest.spots.filter(s => s.k >= 0).length;
  if (place === 'snow') return S.winter.orders.filter(o => o && canFill(o)).length;
  if (place === 'town') return dishesReady(now) + (shipHome(now) ? 1 : 0);
  if (place === 'mine') return S.x5.mine.rocks.filter(r => r.k >= 0).length;
  return 0;
}
function updateMap(now) {
  for (const m of mapNodes) {
    const locked = S.level < (LOCKS[m.id] || 1);
    const n = readyCount(m.id, now);
    m.b.classList.toggle('locked', locked);
    m.b.classList.toggle('here', m.id === mapAt && !mapBusy);
    m.lock.hidden = !locked;
    m.badge.hidden = !n;
    if (m.badge.textContent !== String(n)) m.badge.textContent = n;
    m.b.setAttribute('aria-label', PLACE_NAMES[m.id] + (locked ? ' ยังล็อก เปิดเมื่อเลเวล ' + LOCKS[m.id] : n ? ' มีของรออยู่ ' + n : ''));
  }
  const body = mapHero && mapHero.querySelector('img');
  if (body && body.getAttribute('src') !== heroSprite()) body.src = heroSprite();
  if (mapHero && !mapBusy) {
    const [hx, hy] = mapPct(ART.graph.nodes[mapAt]);
    mapHero.style.left = hx + '%';
    mapHero.style.top = hy + '%';
  }
}
async function tapMapNode(id) {
  if (mapBusy) return;
  if (S.level < (LOCKS[id] || 1)) { sfx('no'); toast(PLACE_NAMES[id] + 'จะเปิดเมื่อถึงเลเวล ' + LOCKS[id], ART.g.lock); return; }
  sfx('tap');
  if (id === mapAt || reduced() || !mapHero) { mapAt = id; setTab(id); return; }
  const route = mapRoute(mapAt, id).map(mapPct);
  let total = 0;
  const seg = [];
  for (let i = 1; i < route.length; i++) {
    const d = Math.hypot((route[i][0] - route[i - 1][0]) * 1.8, (route[i][1] - route[i - 1][1]) * 2.24);
    seg.push(d);
    total += d;
  }
  const ms = Math.round(Math.min(2600, Math.max(700, total * 17)));
  mapBusy = true;
  const frames = [];
  let run = 0;
  route.forEach((p, i) => {
    if (i) run += seg[i - 1];
    frames.push({ left:p[0] + '%', top:p[1] + '%', offset:total ? run / total : 1 });
  });
  const body = mapHero.querySelector('img');
  mapHero.classList.add('walking');
  let at = 0;
  route.forEach((p, i) => {
    if (!i) return;
    const dx = p[0] - route[i - 1][0];
    setTimeout(() => { if (Math.abs(dx) > 0.3) body.style.scale = dx < 0 ? '-1 1' : '1 1'; }, at);
    at += seg[i - 1] / total * ms;
  });
  const walk = mapHero.animate(frames, { duration:ms, easing:'ease-in-out', fill:'forwards' });
  updateMap(Date.now());
  await sleep(ms);
  const end = route[route.length - 1];
  mapHero.style.left = end[0] + '%';
  mapHero.style.top = end[1] + '%';
  walk.cancel();
  mapHero.classList.remove('walking');
  mapAt = id;
  mapBusy = false;
  if (place === 'map') setTab(id);
}

/* ================= intros ================= */
const INTROS = {
  map:{ icon:() => ART.g.map, title:'แผนที่โลก', text:'แตะสถานที่เพื่อให้ตัวละครเดินไป มีเลขแดงบอกว่ามีของรออยู่' },
  orchard:{ icon:() => ART.fr[6], title:'สวนผลไม้', text:'ปลูกต้นไม้ครั้งเดียว เก็บผลได้เรื่อยๆ ใส่ปุ๋ยให้ออกผลไวขึ้น' },
  forest:{ icon:() => ART.sc.pine, title:'ป่าไม้', text:'เดินเก็บของป่าที่โผล่ขึ้นมา แตะต้นสนเพื่อตัดไม้ วันฝนตกเห็ดขึ้นเยอะ' },
  snow:{ icon:() => ART.sc.snowhouse, title:'หมู่บ้านหิมะ', text:'หย่อนเบ็ดที่หลุมน้ำแข็ง แล้วเอาปลากับผักไปส่งชาวบ้านได้ราคาดี' },
  town:{ icon:() => ART.town.clock[1], title:'หมู่บ้านของฉัน', text:'สร้างร้านอาหาร ท่าเรือ หอนาฬิกา น้ำพุ และพิพิธภัณฑ์' },
  house:{ icon:() => HOUSES[S.house].img, title:'บ้านของฉัน', text:'จัดเฟอร์นิเจอร์ ยิ่งน่าอยู่ ออเดอร์ยิ่งจ่ายเพิ่ม' },
  mine:{ icon:() => ART.ore[2], title:'เหมืองแร่', text:'ทุบหินเก็บแร่ แล้วเอาไปอัปเกรดอุปกรณ์ที่ร้านค้า แร่ยิ่งลึกยิ่งหายาก' },
};
let bannerTimer = 0;
function playIntro(id) {
  const info = INTROS[id], node = $('#placeBanner');
  if (!info || !node) return;
  const first = !S.x5.intro[id];
  if (first) { S.x5.intro[id] = true; save(false); }
  node.textContent = '';
  const text = el('div', 'bn-text');
  text.append(el('b', null, info.title));
  if (first) text.append(el('span', null, info.text));
  node.append(img(info.icon(), 'bn-icon'), text);
  node.classList.toggle('long', first);
  node.hidden = false;
  node.style.animation = 'none';
  void node.offsetWidth;
  node.style.animation = '';
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { node.hidden = true; }, first ? 4800 : 1900);
}
/* ================= profile: picture, frame, name plate, title, neighbours ================= */
const DEFAULT_NAME = 'ชาวสวน', NAME_MAX = 14;
const DEFAULT_AV = 'p:28';             // a gardener
const STARTER_AV = [26, 27, 28, 29];   // the four gardeners are free from the start; the others are met by serving them
const HEART_AT = [3, 12, 30, 55, 90];  // friendship points for 1..5 hearts
const AV_BG = ['#bfe3a8', '#ffd9a8', '#b8def5', '#f6c6dc', '#e2d0f5', '#fff0a8', '#c8ecd8', '#f9c8b8'];

const petCount = () => Object.keys(S.pets).length;
const needLv = n => ({ text:'เลเวล ' + n, get:() => S.level, goal:n });
const needStat = (text, key, goal) => ({ text, get:() => S.stats[key], goal });
const needOf = (text, get, goal) => ({ text, get, goal });

// free = always there, need = earned by playing, price (+ lvl) = bought with coins
const mkCos = (kind, list) => list.map((d, i) => ({ ...d, kind, i, key:kind + ':' + d.id }));
// the order matches the drawings in ART.frame / ART.plate
const FRAME_DEFS = mkCos('f', [
  { id:'wood', name:'ไม้เรียบ', free:true },
  { id:'leaves', name:'ใบไม้', need:needLv(3) },
  { id:'blossom', name:'ดอกไม้', price:4000, lvl:5 },
  { id:'bunny', name:'กระต่ายน้อย', price:12000, lvl:10 },
  { id:'pumpkin', name:'ฟักทอง', need:needStat('เก็บผัก 100 ชิ้น', 'harvest', 100) },
  { id:'wheat', name:'ข้าวสาลี', need:needLv(6) },
  { id:'sunflower', name:'ทานตะวัน', price:8000, lvl:8 },
  { id:'fruit', name:'ผลไม้', need:needStat('เก็บผลไม้ 20 ลูก', 'fruit', 20) },
  { id:'mushroom', name:'เห็ดป่า', need:needStat('เก็บของป่า 20 ชิ้น', 'forage', 20) },
  { id:'snow', name:'หมู่บ้านหิมะ', need:needStat('ตกปลา 10 ตัว', 'fish', 10) },
  { id:'waves', name:'คลื่นทะเล', price:60000, lvl:20 },
  { id:'crystal', name:'คริสตัล', price:150000, lvl:28 },
  { id:'cat', name:'แมวเหมียว', need:needOf('เลี้ยงสัตว์ 5 ตัว', petCount, 5) },
  { id:'bear', name:'หมีน้อย', need:needOf('เลี้ยงสัตว์ 15 ตัว', petCount, 15) },
  { id:'farm', name:'สัตว์ในฟาร์ม', need:needOf('เลี้ยงสัตว์ 30 ตัว', petCount, 30) },
  { id:'chef', name:'เชฟ', need:needOf('ปรุงอาหาร 10 จาน', () => S.town.cooked, 10) },
  { id:'captain', name:'กัปตัน', need:needOf('ส่งเรือ 3 ลำ', () => S.town.voyages, 3) },
  { id:'gears', name:'เฟืองหอนาฬิกา', need:needOf('สร้างหอนาฬิกา', () => townLv('clock'), 1) },
  { id:'fountain', name:'น้ำพุนำโชค', need:needOf('สร้างน้ำพุ', () => townLv('fountain'), 1) },
  { id:'museum', name:'พิพิธภัณฑ์', need:needOf('จัดแสดงของ 10 ชิ้น', () => donatedCount(), 10) },
  { id:'gold', name:'แครอททอง', need:needOf('สร้างอนุสาวรีย์', () => S.town.monument ? 1 : 0, 1) },
  { id:'night', name:'ราตรี', price:450000, lvl:40 },
  { id:'rainbow', name:'สายรุ้ง', need:needStat('ทำภารกิจประจำวัน 10 ข้อ', 'missions', 10) },
  { id:'angel', name:'นางฟ้า', need:needOf('สนิทกับชาวบ้านสูงสุด 3 คน', () => bestFriends(), 3) },
  { id:'royal', name:'ราชวงศ์', price:2500000, lvl:55 },
  { id:'phoenix', name:'ฟีนิกซ์', need:needLv(30) },
]);
const PLATE_DEFS = mkCos('p', [
  { id:'wood', name:'ป้ายไม้', free:true },
  { id:'pink', name:'ริบบิ้นชมพู', price:3000, lvl:4 },
  { id:'blue', name:'ริบบิ้นฟ้า', price:3000, lvl:4 },
  { id:'leaf', name:'ริบบิ้นใบไม้', need:needLv(4) },
  { id:'scroll', name:'ม้วนกระดาษ', need:needStat('ทำภารกิจประจำวัน 5 ข้อ', 'missions', 5) },
  { id:'barn', name:'ป้ายโรงนา', need:needStat('ส่งออเดอร์ 10 ครั้ง', 'orders', 10) },
  { id:'gold', name:'ป้ายทอง', price:90000, lvl:22 },
  { id:'night', name:'ท้องฟ้ายามค่ำ', price:25000, lvl:15 },
  { id:'sky', name:'ท้องฟ้าสดใส', need:needLv(8) },
  { id:'fire', name:'เปลวไฟ', price:200000, lvl:30 },
  { id:'blossom', name:'ซากุระ', price:12000, lvl:10 },
  { id:'rainbow', name:'สายรุ้ง', need:needLv(20) },
  { id:'gears', name:'เฟืองทองเหลือง', need:needOf('ขั้นอาคารในหมู่บ้านรวม 5', () => totalLevels(), 5) },
]);
const TITLE_DEFS = mkCos('t', [
  { id:'novice', name:'ชาวสวนมือใหม่', free:true },
  { id:'l5', name:'ชาวสวนฝีมือดี', need:needLv(5) },
  { id:'l10', name:'ชาวสวนมืออาชีพ', need:needLv(10) },
  { id:'l20', name:'เจ้าสวนใหญ่', need:needLv(20) },
  { id:'l30', name:'ตำนานแห่งสวนผัก', need:needLv(30) },
  { id:'h100', name:'นักปลูกผัก', need:needStat('เก็บผัก 100 ชิ้น', 'harvest', 100) },
  { id:'h2000', name:'ราชาผัก', need:needStat('เก็บผัก 2,000 ชิ้น', 'harvest', 2000) },
  { id:'o10', name:'ขวัญใจชาวบ้าน', need:needStat('ส่งออเดอร์ 10 ครั้ง', 'orders', 10) },
  { id:'o150', name:'พ่อค้าส่งของ', need:needStat('ส่งออเดอร์ 150 ครั้ง', 'orders', 150) },
  { id:'e5k', name:'พ่อค้าแม่ขาย', need:needStat('ขายของได้ 5,000 เหรียญ', 'earn', 5000) },
  { id:'e1m', name:'เศรษฐีผัก', need:needStat('ขายของได้ 1,000,000 เหรียญ', 'earn', 1000000) },
  { id:'p5', name:'เพื่อนรักสัตว์', need:needOf('เลี้ยงสัตว์ 5 ตัว', petCount, 5) },
  { id:'p30', name:'เจ้าของฟาร์มสัตว์', need:needOf('เลี้ยงสัตว์ 30 ตัว', petCount, 30) },
  { id:'pall', name:'จ้าวแห่งสัตว์', need:needOf('เลี้ยงสัตว์ครบทุกชนิด', petCount, ANIMALS.length) },
  { id:'f20', name:'คนรักผลไม้', need:needStat('เก็บผลไม้ 20 ลูก', 'fruit', 20) },
  { id:'w20', name:'นักเดินป่า', need:needStat('เก็บของป่า 20 ชิ้น', 'forage', 20) },
  { id:'s10', name:'นักตกปลา', need:needStat('ตกปลา 10 ตัว', 'fish', 10) },
  { id:'s250', name:'เซียนตกปลา', need:needStat('ตกปลา 250 ตัว', 'fish', 250) },
  { id:'c10', name:'เชฟประจำหมู่บ้าน', need:needOf('ปรุงอาหาร 10 จาน', () => S.town.cooked, 10) },
  { id:'c200', name:'เชฟระดับตำนาน', need:needOf('ปรุงอาหาร 200 จาน', () => S.town.cooked, 200) },
  { id:'v3', name:'กัปตันเรือ', need:needOf('ส่งเรือ 3 ลำ', () => S.town.voyages, 3) },
  { id:'b5', name:'ผู้สร้างเมือง', need:needOf('ขั้นอาคารรวม 5', () => totalLevels(), 5) },
  { id:'b15', name:'นายกเทศมนตรี', need:needOf('สร้างอาคารครบทุกขั้น', () => totalLevels(), MAX_BUILD) },
  { id:'m30', name:'ภัณฑารักษ์', need:needOf('จัดแสดงของ 30 ชิ้น', () => donatedCount(), 30) },
  { id:'d5', name:'ขยันทุกวัน', need:needStat('ทำภารกิจประจำวัน 5 ข้อ', 'missions', 5) },
  { id:'d30', name:'ไม่มีวันหยุด', need:needStat('ทำภารกิจประจำวัน 30 ข้อ', 'missions', 30) },
  { id:'h100c', name:'เจ้าของบ้านแสนสุข', need:needOf('คะแนนความน่าอยู่ 100', () => comfort(), 100) },
  { id:'veg25', name:'นักสะสมผัก', need:needOf('ผักในสมุด 25 ชนิด', () => CROPS.filter(c => S.seen[c.key]).length, 25) },
  { id:'plots', name:'เจ้าของที่ดิน', need:needOf('มีแปลงผัก 24 แปลง', () => S.plots.length, MAX_PLOTS) },
  { id:'mon', name:'ผู้สร้างตำนาน', need:needOf('สร้างอนุสาวรีย์', () => S.town.monument ? 1 : 0, 1) },
  { id:'fr10', name:'เพื่อนบ้านแสนดี', need:needOf('รู้จักชาวบ้าน 10 คน', () => metCount(), 10) },
  { id:'fr30', name:'คนดังของหมู่บ้าน', need:needOf('รู้จักชาวบ้าน 30 คน', () => metCount(), 30) },
  { id:'st10', name:'ท็อป 10 แห่งสวน', season:'อันดับ 4-10 ของฤดูกาล' },
  { id:'sc3', name:'แชมป์อันดับ 3', season:'อันดับ 3 ของฤดูกาล' },
  { id:'sc2', name:'แชมป์อันดับ 2', season:'อันดับ 2 ของฤดูกาล' },
  { id:'sc1', name:'แชมป์ประจำสัปดาห์', season:'อันดับ 1 ของฤดูกาล' },
]);
const PLATE_MOVE = { gold:'shine', fire:'flick', rainbow:'shine', gears:'shine', night:'shine' };
// titles that are hard to earn shine too
const TITLE_RARE = ['l30', 'e1m', 'b15', 'mon', 'c200', 'd30', 'h2000', 's250', 'fr30', 'pall', 'sc1', 'sc2', 'sc3'];
const COSMETIC = Object.create(null);
for (const d of [...FRAME_DEFS, ...PLATE_DEFS, ...TITLE_DEFS]) COSMETIC[d.key] = d;
const COS_LISTS = { f:FRAME_DEFS, p:PLATE_DEFS, t:TITLE_DEFS };
const frameDef = id => COSMETIC['f:' + id];
const titleText = () => { const d = COSMETIC['t:' + S.me.title]; return d ? d.name : ''; };

const isOwned = d => !!d.free || !!(d.store === 'x5' ? S.x5.cos.got[d.key] : S.me.got[d.key]);
const isEarned = d => !!d.need && d.need.get() >= d.need.goal;
const equippedId = kind => kind === 'f' ? (S.x5.cos.eq.g ? '\u0000' : S.me.frame) : kind === 'g' ? S.x5.cos.eq.g : kind === 'c' ? S.x5.cos.eq.c : kind === 'x' ? S.x5.cos.eq.x : kind === 'p' ? S.me.plate : S.me.title;

/* ---- what is saved ---- */
function freshMe() {
  return { name:DEFAULT_NAME, av:DEFAULT_AV, frame:'wood', plate:'wood', title:'novice', got:{}, new:[], fp:{}, gd:{} };
}
function cleanName(s) {
  return Array.from(String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim()).slice(0, NAME_MAX).join('').trim();
}
const isIdx = (k, n) => /^\d{1,3}$/.test(String(k)) && Number(k) < n;
function normalizeMe(m, me) {
  const whole = x => Number.isFinite(x) ? Math.max(0, Math.floor(x)) : 0;
  const name = cleanName(m.name);
  if (name) me.name = name;
  for (const k in m.got || {}) if (COSMETIC[k] && m.got[k]) me.got[k] = 1;
  const ok = (kind, id) => { const d = COSMETIC[kind + ':' + id]; return !!d && (!!d.free || !!me.got[d.key]); };
  if (m.frame === '' || ok('f', m.frame)) me.frame = m.frame;
  if (m.plate === '' || ok('p', m.plate)) me.plate = m.plate;
  if (m.title === '' || ok('t', m.title)) me.title = m.title;
  if (typeof m.av === 'string' && /^[pa]:\d{1,2}$/.test(m.av)) {
    const i = Number(m.av.slice(2));
    if (m.av[0] === 'p' ? PEOPLE[i] : ANIMALS[i]) me.av = m.av;
  }
  me.new = [...new Set(Array.isArray(m.new) ? m.new : [])].filter(k => COSMETIC[k] && me.got[k]).slice(0, 90);
  for (const k in m.fp || {}) if (isIdx(k, PEOPLE.length) && whole(m.fp[k]) > 0) me.fp[k] = Math.min(999, whole(m.fp[k]));
  for (const k in m.gd || {}) if (isIdx(k, PEOPLE.length) && typeof m.gd[k] === 'string') me.gd[k] = m.gd[k].slice(0, 12);
}
const meStarted = s => {
  const m = s.me;
  return m.name !== DEFAULT_NAME || m.av !== DEFAULT_AV || m.frame !== 'wood' || m.plate !== 'wood' || m.title !== 'novice' ||
    Object.keys(m.got).length > 0 || Object.keys(m.fp).length > 0;
};
// a save written before the profile existed (an older tab, say) must not wipe it
const carryMe = (from, to) => { to.me = JSON.parse(JSON.stringify(from.me)); };
// a second copy that older versions of the page never touch
const ME_KEY = 'pixel-veg-garden:me';
function saveMeBackup() {
  if (!meStarted(S)) { try { localStorage.removeItem(ME_KEY); } catch (e) { /* private window */ } return; }
  try { localStorage.setItem(ME_KEY, JSON.stringify(S.me)); } catch (e) { /* private window */ }
}
function loadMeBackup() {
  try {
    const raw = JSON.parse(localStorage.getItem(ME_KEY));
    if (!raw || typeof raw !== 'object') return null;
    const s = { me:freshMe() };
    normalizeMe(raw, s.me);
    return s;
  } catch (e) { return null; }
}

/* ---- picture ---- */
function avatarOk(av) {
  const i = Number(String(av).slice(2));
  if (av[0] === 'p') return !!PEOPLE[i] && (STARTER_AV.includes(i) || hearts(i) >= 1);
  if (av[0] === 'a') return !!ANIMALS[i] && i in S.pets;
  return false;
}
const curAv = () => avatarOk(S.me.av) ? S.me.av : DEFAULT_AV;
const avBg = av => AV_BG[(av.charCodeAt(0) + Number(av.slice(2)) * 7) % AV_BG.length];
function fillAvatar(n, av, frame, fx) {
  const k = av + '|' + frame + '|' + (fx || '');
  if (n.dataset.k === k) return;
  n.dataset.k = k;
  n.textContent = '';
  const back = fx === 'aura' ? fxLayerEl('aura') : null;
  if (back) n.append(back);
  const inner = el('span', 'av-in'), i = Number(av.slice(2)), person = av[0] === 'p';
  inner.style.background = avBg(av);
  inner.append(img(person ? ART.people[i] : ANIMALS[i].img, person ? 'av-p' : 'av-a'));
  n.append(inner);
  const moving = frame && frame[0] === '~' && ART.gf[frame.slice(1)];
  const f = !moving && frame && frameDef(frame);
  if (moving) n.append(movingFrameEl(frame.slice(1)));
  else if (f) n.append(img(ART.frame[f.i], 'av-frame'));
  if (fx && fx !== 'aura') { const layer = fxLayerEl(fx); if (layer) n.append(layer); }
  n.classList.toggle('bare', !f && !moving);
}
function avatarEl(av, frame, size, cls, fx) {
  const n = el('span', 'avatar' + (cls ? ' ' + cls : ''));
  if (size) n.style.setProperty('--s', size + 'px');
  fillAvatar(n, av, frame, fx);
  return n;
}
function plateEl(plate, name) {
  const p = plate && PLATE_DEFS.find(d => d.id === plate);
  const n = el('div', 'plate' + (p ? '' : ' plain') + (p && PLATE_MOVE[p.id] ? ' mv-' + PLATE_MOVE[p.id] : ''));
  if (p) n.append(img(ART.plate[p.i], 'plate-img'));
  n.append(el('span', 'plate-text', name));
  return n;
}
// the HUD and the dock show the current picture
function paintMe() {
  const av = curAv();
  fillAvatar($('#meAv'), av, curFrame());
  fillAvatar($('#dockAv'), av, '');
  if ($('#hudName').textContent !== S.me.name) $('#hudName').textContent = S.me.name;
}

/* ---- unlocking ---- */
let newShown = false;
const COS_KINDS = ['f', 'g', 'c', 'x', 'p', 't'];
const newIn = kinds => [...S.me.new, ...S.x5.cos.new].filter(k => kinds.includes(k[0])).length;
const newTotal = () => S.me.new.length + S.x5.cos.new.length;
// a prize or a purchase: put it in the right drawer and tag it NEW
function grantCos(d) {
  if (d.store === 'x5') { S.x5.cos.got[d.key] = 1; S.x5.cos.new.push(d.key); } else { S.me.got[d.key] = 1; S.me.new.push(d.key); }
}
const cosIcon = d => d.kind === 'f' ? ART.frame[d.i] : d.kind === 'p' ? ART.plate[d.i] : d.kind === 'c' ? ART.cover[d.id] : d.kind === 'x' && ART.pfx[d.id] ? ART.pfx[d.id] : ART.ic.trophy;
function checkCosmetics(quiet) {
  let n = 0, last = null;
  for (const kind of COS_KINDS) {
    for (const d of COS_LISTS[kind]) {
      if (isOwned(d) || !isEarned(d)) continue;
      grantCos(d);
      last = d;
      if (!quiet && ++n <= 2) toast('ปลดล็อก' + cosKindName(d) + 'ใหม่: ' + d.name, cosIcon(d));
      else n++;
    }
  }
  if (!n) return false;
  if (!quiet && n > 2) toast('ปลดล็อกของแต่งตัวใหม่อีก ' + (n - 2) + ' อย่าง ดูได้ที่ แต่งตัว', cosIcon(last));
  if (!quiet) sfx('level');
  return true;
}
const cosKindName = d => ({ f:'กรอบ', g:'กรอบเคลื่อนไหว', c:'ปก', x:'เอฟเฟกต์', p:'ป้ายชื่อ', t:'ฉายา' })[d.kind];
// the NEW tags stay while the profile is open and go when the player leaves it
function settleNew() {
  if (!newShown) return;
  newShown = false;
  if (newTotal()) { S.me.new = []; S.x5.cos.new = []; save(false); updateBadges(); }
}
function wear(d) {
  const eq = S.x5.cos.eq;
  if (d.kind === 'f') { S.me.frame = d.id; eq.g = ''; }
  else if (d.kind === 'g') eq.g = d.id;
  else if (d.kind === 'c') eq.c = d.id;
  else if (d.kind === 'x') eq.x = d.id;
  else if (d.kind === 'p') S.me.plate = d.id;
  else S.me.title = d.id;
}
function equipCos(d) {
  wear(d);
  sfx('tap');
  commit();
}
function buyCos(d) {
  if (isOwned(d) || !d.price || S.level < (d.lvl || 0)) return;
  if (!spend(d.price)) { toast('เหรียญไม่พอ'); return; }
  grantCos(d);
  wear(d);
  S.x5.cos.new = S.x5.cos.new.filter(k => k !== d.key);
  S.me.new = S.me.new.filter(k => k !== d.key);
  toast('ได้' + cosKindName(d) + d.name + 'แล้ว', cosIcon(d));
  confetti(d.t >= 2 ? 48 : 24);
  commit();
}

/* ---- neighbours ---- */
const fpOf = i => S.me.fp[i] || 0;
const hearts = i => HEART_AT.filter(t => fpOf(i) >= t).length;
const metCount = () => PEOPLE.reduce((n, _, i) => n + (hearts(i) >= 1 ? 1 : 0), 0);
const bestFriends = () => PEOPLE.reduce((n, _, i) => n + (hearts(i) >= 5 ? 1 : 0), 0);
const heartReward = (h, L) => [null, null, { fert:2 }, { coins:100 + 20 * L }, { fert:4 }, { coins:400 + 60 * L }][h];
function addFriend(i, n) {
  if (!PEOPLE[i]) return;
  const before = hearts(i);
  S.me.fp[i] = Math.min(999, fpOf(i) + n);
  const after = hearts(i);
  for (let h = before + 1; h <= after; h++) {
    const r = heartReward(h, S.level);
    let text = PEOPLE[i] + ' สนิทกับคุณมากขึ้น ' + '♥'.repeat(h);
    if (h === 1) text = 'รู้จัก' + PEOPLE[i] + 'แล้ว ใช้เป็นรูปโปรไฟล์ได้';
    if (r && r.fert) { S.fert += r.fert; text += '  ปุ๋ย +' + r.fert; }
    if (r && r.coins) { S.coins += r.coins; text += '  +' + fmt(r.coins) + ' เหรียญ'; }
    toast(text, ART.people[i]);
    sfx('coin');
  }
}
const GREET = ['วันนี้แดดดีนะ', 'ผักที่บ้านคุณดูน่ากินมาก', 'ขอบคุณที่ดูแลหมู่บ้านนะ', 'เมื่อวานฝันถึงสวนผักของคุณเลย', 'มีอะไรให้ช่วยบอกได้เสมอ', 'อยากกินสลัดจังเลย', 'บ้านคุณน่าอยู่ขึ้นทุกวัน', 'เดินผ่านมาเห็นสวนสวยจนต้องแวะ'];
const greeted = i => S.me.gd[i] === today();
function greet(i) {
  if (greeted(i) || hearts(i) < 1) return;
  S.me.gd[i] = today();
  const coins = 20 + 3 * S.level;
  S.coins += coins;
  toast(PEOPLE[i] + ': ' + GREET[(i + new Date().getDate()) % GREET.length] + (isFemale(i) ? 'ค่ะ' : 'ครับ') + '  +' + fmt(coins) + ' เหรียญ', ART.people[i]);
  sfx('coin');
  addFriend(i, 2);
  commit();
}
function friendCard(i) {
  const h = hearts(i), p = fpOf(i), next = HEART_AT[h];
  const card = el('div', 'card friend'), body = el('div', 'grow'), row = el('div', 'hearts');
  for (let k = 1; k <= 5; k++) row.append(el('i', k <= h ? 'on' : null, '♥'));
  row.setAttribute('role', 'img');
  row.setAttribute('aria-label', 'ความสนิท ' + h + ' จาก 5');
  body.append(el('div', 'title', PEOPLE[i]), row);
  body.append(meter(next ? p - (HEART_AT[h - 1] || 0) : 1, next ? next - (HEART_AT[h - 1] || 0) : 1), el('div', 'meta', next ? 'อีก ' + (next - p) + ' แต้มได้ ♥ ใหม่' : 'สนิทที่สุดแล้ว'));
  const done = greeted(i);
  const go = btn(done ? 'ทักแล้ว' : 'ทักทาย', done ? 'btn alt' : 'btn', () => greet(i));
  go.disabled = done;
  go.setAttribute('aria-label', (done ? 'วันนี้ทักทาย ' : 'ทักทาย ') + PEOPLE[i] + (done ? ' แล้ว' : ''));
  card.append(avatarEl('p:' + i, '', 52), body, go);
  return card;
}
function renderFriends(root) {
  const met = metCount();
  heading(root, 'เพื่อนบ้าน', 'รู้จักแล้ว ' + met + '/' + PEOPLE.length + ' คน · ส่งของให้ชาวบ้านและทักทายวันละครั้งเพื่อสนิทกัน');
  const ids = PEOPLE.map((_, i) => i);
  const known = ids.filter(i => hearts(i) >= 1).sort((a, b) => hearts(b) - hearts(a) || fpOf(b) - fpOf(a) || a - b);
  const todo = known.filter(i => !greeted(i)).length;
  if (known.length) {
    root.append(el('p', 'sub', todo ? 'วันนี้ยังไม่ได้ทักทายอีก ' + todo + ' คน (ทักทายได้เหรียญด้วย)' : 'วันนี้ทักทายครบแล้ว พรุ่งนี้มาใหม่นะ'));
    const list = el('div', 'list');
    for (const i of known) list.append(friendCard(i));
    root.append(list);
  } else root.append(el('div', 'empty', 'ยังไม่มีเพื่อนบ้าน ลองส่งของตามออเดอร์ให้ชาวบ้านสักคนดู'));
  const unknown = ids.filter(i => hearts(i) < 1);
  if (unknown.length) {
    root.append(el('h3', null, 'ยังไม่รู้จัก ' + unknown.length + ' คน'));
    const grid = el('div', 'mini-grid');
    const SHOW = 17;
    for (const i of unknown.slice(0, SHOW)) { const t = el('div', 'mini unknown'); t.append(img(ART.people[i], 'pic')); grid.append(t); }
    if (unknown.length > SHOW) grid.append(el('div', 'mini more', '+' + (unknown.length - SHOW)));
    root.append(grid);
    root.append(el('p', 'sub foot', 'ส่งออเดอร์ให้ใครสักครั้ง จะรู้จักกันและได้รูปของเขาไว้ใช้เป็นโปรไฟล์'));
  }
}
const friendsSignature = () => JSON.stringify([S.me.fp, S.me.gd, today()]);

/* ---- the profile card and the dress-up view ---- */
let dressCat = 'av', dressShow = 'all';
function nameDialog() {
  const input = el('input', 'name-input');
  input.type = 'text';
  input.maxLength = NAME_MAX;
  input.value = S.me.name;
  input.autocomplete = 'off';
  input.setAttribute('aria-label', 'ชื่อของคุณ');
  const done = () => {
    const n = cleanName(input.value);
    if (!n) { sfx('no'); toast('ใส่ชื่ออย่างน้อย 1 ตัวอักษรนะ'); return; }
    S.me.name = n;
    closeDialog();
    sfx('coin');
    toast('เปลี่ยนชื่อเป็น ' + n);
    commit();
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); done(); } });
  const hint = el('p', 'sub', 'ใส่ได้ไม่เกิน ' + NAME_MAX + ' ตัวอักษร ชื่อนี้จะแสดงบนป้ายชื่อ');
  const row = el('div', 'row');
  row.append(btn('บันทึกชื่อ', 'btn', done), btn('ยกเลิก', 'btn alt', closeDialog));
  openDialog('แก้ชื่อ', [input, hint, row]);
  input.focus();
  input.select();
}
// one player's card: cover, picture, name plate, title (and level). The same card shows other players later.
function profileBlock(look, opts) {
  opts = opts || {};
  const card = el('div', 'me-card'), row = el('div', 'me-row'), side = el('div', 'me-side');
  card.append(coverEl(look.cover, 'me-cover'));
  row.append(avatarEl(look.av, look.frame, 104, 'big', look.fx));
  side.append(plateEl(look.plate, look.name));
  if (look.title) {
    const rare = TITLE_RARE.includes(look.titleId);
    side.append(el('div', 'me-title' + (rare ? ' rare' : ''), look.title));
  }
  const lv = el('div', 'me-lv');
  lv.append(el('b', null, 'เลเวล ' + look.level));
  if (opts.xp) lv.append(meter(S.xp, xpNeed(S.level)));
  side.append(lv);
  if (opts.edit) side.append(btn('แก้ชื่อ', 'btn alt small', nameDialog));
  row.append(side);
  card.append(row);
  return card;
}
function profileCard() {
  const look = myLook();
  look.titleId = S.me.title;
  return profileBlock(look, { xp:true, edit:true });
}
const TIER_TAG = d => { const t = tierOf(d); return t > 0 ? el('i', 'tier-tag t' + t, TIER6[t].name) : null; };
function cosTile(preview, name, meta, action, on, fresh, wide, d) {
  const t = el('div', 'tile cos' + (on ? ' on' : '') + (wide ? ' wide' : '') + (d ? ' tier' + tierOf(d) : ''));
  if (d) t.style.setProperty('--tc', TIER6[tierOf(d)].c);
  if (fresh) t.append(el('i', 'new', 'ใหม่'));
  const tag = d && TIER_TAG(d);
  if (tag) t.append(tag);
  if (preview) t.append(preview);
  t.append(el('div', 'title', name));
  if (meta) t.append(el('div', 'meta', meta));
  if (action) t.append(action);
  return t;
}
function cosAction(d) {
  const on = equippedId(d.kind) === d.id;
  if (isOwned(d)) return on ? lockedButton('ใช้อยู่') : btn('ใช้', 'btn', () => equipCos(d));
  if (d.price) {
    if (S.level < (d.lvl || 0)) return lockedButton('เลเวล ' + d.lvl);
    return priceButton(d.price, S.coins >= d.price, () => buyCos(d));
  }
  if (d.season) return lockedButton('รางวัลอันดับ');
  return lockedButton('ยังไม่ปลดล็อก');
}
function cosMeta(d) {
  if (isOwned(d)) return d.price ? 'ซื้อแล้ว' : d.free ? 'ใช้ได้เลย' : d.season ? 'ได้จากอันดับ' : 'ปลดล็อกแล้ว';
  if (d.need) { const v = Math.min(d.need.get(), d.need.goal); return d.need.text + ' (' + fmt(v) + '/' + fmt(d.need.goal) + ')'; }
  if (d.season) return d.season;
  if (d.price && S.level < (d.lvl || 0)) return 'ราคา ' + fmtCoin(d.price);
  return null;
}
const DRESS_TABS = [['av', 'รูป', []], ['frame', 'กรอบ', ['g', 'f']], ['cover', 'ปก', ['c']], ['fx', 'เอฟเฟกต์', ['x']], ['plate', 'ป้ายชื่อ', ['p']], ['title', 'ฉายา', ['t']]];
const DRESS_NOTE = { frame:'กรอบรอบรูป', cover:'ภาพปกด้านหลังโปรไฟล์', fx:'เอฟเฟกต์ลอยรอบรูป', plate:'ป้ายชื่อ', title:'ฉายาใต้ชื่อ' };
// owned first, then what is closest to being earned, then what can be bought (cheapest first), then the prizes
const cosRank = d => isOwned(d) ? 0 : d.need ? 1 : d.price ? 2 : 3;
function cosPreview(d) {
  if (d.kind === 'f') return avatarEl(curAv(), d.id, 76);
  if (d.kind === 'g') return avatarEl(curAv(), '~' + d.id, 76);
  if (d.kind === 'x') return avatarEl(curAv(), curFrame(), 76, '', d.id);
  if (d.kind === 'c') return coverEl(d.id, 'tile-cover');
  if (d.kind === 'p') return plateEl(d.id, S.me.name);
  return null;
}
function renderDress(root) {
  root.append(segmented(DRESS_TABS.map(([k, label, kinds]) => [k, label, newIn(kinds)]), dressCat, key => { dressCat = key; renderPanel(true); }, 'chips-seg sub'));
  const fresh = new Set([...S.me.new, ...S.x5.cos.new]);
  const tab = DRESS_TABS.find(t => t[0] === dressCat) || DRESS_TABS[0];
  if (tab[2].length && newIn(tab[2])) newShown = true;
  if (dressCat === 'av') return renderAvatarPick(root);
  const kinds = tab[2];
  const all = kinds.flatMap(k => COS_LISTS[k]);
  root.append(el('p', 'sub', DRESS_NOTE[dressCat] + ' มีแล้ว ' + all.filter(isOwned).length + '/' + all.length + ' · ปลดล็อกจากการเล่น ซื้อด้วยเหรียญเมื่อเลเวลถึง หรือเป็นรางวัลอันดับ'));
  root.append(segmented([['all', 'ทั้งหมด'], ['own', 'ที่มีแล้ว'], ['lock', 'ยังไม่มี']], dressShow, key => { dressShow = key; renderPanel(true); }, 'chips-seg tight'));
  const shown = d => dressShow === 'all' || (dressShow === 'own') === isOwned(d);
  const none = (kind, label, clear) => cosTile(el('div', 'nopic', '—'), label, null, clear.isNone() ? lockedButton('ใช้อยู่') : btn('ใช้', 'btn', () => { clear.set(); sfx('tap'); commit(); }), clear.isNone());
  const sections = { frame:[['g', 'กรอบเคลื่อนไหว'], ['f', 'กรอบธรรมดา']], cover:[['c', null]], fx:[['x', null]], plate:[['p', null]], title:[['t', null]] }[dressCat];
  for (const [kind, label] of sections) {
    if (label) root.append(el('h3', null, label + ' ' + COS_LISTS[kind].filter(isOwned).length + '/' + COS_LISTS[kind].length));
    const grid = el('div', 'grid' + (kind === 'c' ? ' cover' : kind === 'p' || kind === 't' ? ' wide' : ''));
    const clear = {
      f:{ label:'ไม่ใส่กรอบ', isNone:() => S.me.frame === '' && !S.x5.cos.eq.g, set:() => { S.me.frame = ''; S.x5.cos.eq.g = ''; } },
      c:{ label:'ไม่ใช้ปก', isNone:() => S.x5.cos.eq.c === '', set:() => { S.x5.cos.eq.c = ''; } },
      x:{ label:'ปิดเอฟเฟกต์', isNone:() => S.x5.cos.eq.x === '', set:() => { S.x5.cos.eq.x = ''; } },
      p:{ label:'ไม่ใช้ป้าย', isNone:() => S.me.plate === '', set:() => { S.me.plate = ''; } },
      t:{ label:'ไม่ใช้ฉายา', isNone:() => S.me.title === '', set:() => { S.me.title = ''; } },
    }[kind];
    if (clear && dressShow !== 'lock') grid.append(none(kind, clear.label, clear));
    const sorted = COS_LISTS[kind].map((d, n) => [d, n]).sort((a, b) => cosRank(a[0]) - cosRank(b[0]) || (a[0].price || 0) - (b[0].price || 0) || a[1] - b[1]).map(x => x[0]);
    for (const d of sorted) {
      if (!shown(d)) continue;
      const on = equippedId(kind) === d.id;
      grid.append(cosTile(cosPreview(d), d.name, cosMeta(d), cosAction(d), on, fresh.has(d.key), kind === 'c' || kind === 'p' || kind === 't', d));
    }
    root.append(grid);
  }
}
function renderAvatarPick(root) {
  const pick = (av, label, note, sub) => {
    const on = curAv() === av;
    sub.append(cosTile(avatarEl(av, '', 56), label, note, on ? lockedButton('ใช้อยู่') : btn('ใช้', 'btn', () => { S.me.av = av; sfx('tap'); commit(); }), on));
  };
  root.append(el('h3', null, 'ชาวสวน'));
  const g1 = el('div', 'grid');
  for (const i of STARTER_AV) pick('p:' + i, PEOPLE[i], null, g1);
  root.append(g1);
  const met = PEOPLE.map((_, i) => i).filter(i => !STARTER_AV.includes(i) && hearts(i) >= 1);
  root.append(el('h3', null, 'เพื่อนบ้านที่รู้จัก ' + met.length + '/' + (PEOPLE.length - STARTER_AV.length)));
  if (met.length) {
    const g2 = el('div', 'grid');
    for (const i of met) pick('p:' + i, PEOPLE[i], '♥'.repeat(hearts(i)), g2);
    root.append(g2);
  } else root.append(el('p', 'sub', 'ส่งออเดอร์ให้ชาวบ้านคนไหน จะได้รูปของเขามาใช้ที่นี่'));
  const pets = Object.keys(S.pets).map(Number).sort((a, b) => a - b);
  root.append(el('h3', null, 'สัตว์เลี้ยง ' + pets.length + '/' + ANIMALS.length));
  if (pets.length) {
    const g3 = el('div', 'grid');
    for (const k of pets) pick('a:' + k, ANIMALS[k].name, null, g3);
    root.append(g3);
  } else root.append(el('p', 'sub', 'ซื้อสัตว์เลี้ยงในร้านค้า แล้วใช้เป็นรูปโปรไฟล์ได้'));
}
const dressSignature = () => dressCat + dressShow + JSON.stringify([S.me, S.x5.cos, S.level]) + [].concat(FRAME_DEFS, PLATE_DEFS, TITLE_DEFS, MOVE_DEFS, COVER_DEFS, FX_DEFS).map(d => (d.price && S.coins >= d.price ? 1 : 0) + (d.need ? Math.min(d.need.get(), d.need.goal) : '')).join(',') + metCount() + Object.keys(S.pets).join('.');
/* ================= round 6: moving frames, profile covers, effects ================= */
// price + lvl = bought with coins once the player is high enough; need = earned by playing; season = only from the ranking prizes
const TIER6 = [
  { name:'ธรรมดา', c:'#7d868f' },
  { name:'หายาก', c:'#2f8fd8' },
  { name:'เอพิค', c:'#9a4ee0' },
  { name:'ตำนาน', c:'#f0a010' },
];
const mk6 = (kind, list) => list.map((d, i) => ({ ...d, kind, i, key:kind + ':' + d.id, store:'x5' }));
// frames that move: the pictures are strips in ART.gf
const MOVE_DEFS = mk6('g', [
  { id:'frost', name:'น้ำแข็งระยิบ', price:80000, lvl:20, t:1 },
  { id:'sakura', name:'ซากุระร่วง', price:120000, lvl:24, t:1 },
  { id:'flame', name:'เปลวไฟลุก', price:420000, lvl:36, t:2 },
  { id:'thunder', name:'สายฟ้าฟาด', price:680000, lvl:42, t:2 },
  { id:'rune', name:'วงเวทมนตร์', price:950000, lvl:48, t:2 },
  { id:'gold', name:'ทองคำเรืองรอง', price:3200000, lvl:60, t:3 },
  { id:'prism', name:'ปริซึมสายรุ้ง', price:8500000, lvl:72, t:3 },
  { id:'top', name:'ดาวท็อป 10', season:'อันดับ 4-10 ของฤดูกาล', t:2 },
  { id:'champ3', name:'แชมป์ที่ 3', season:'อันดับ 3 ของฤดูกาล', t:3 },
  { id:'champ2', name:'แชมป์ที่ 2', season:'อันดับ 2 ของฤดูกาล', t:3 },
  { id:'champ1', name:'แชมป์ที่ 1', season:'อันดับ 1 ของฤดูกาล', t:3 },
]);
// covers: the picture behind the profile; mv = how it moves
const COVER_DEFS = mk6('c', [
  { id:'meadow', name:'ทุ่งผัก', free:true, mv:'clouds' },
  { id:'sunset', name:'ยามเย็น', price:6000, lvl:6, t:0, mv:'clouds' },
  { id:'lake', name:'ทะเลสาบ', price:15000, lvl:12, t:0, mv:'shimmer' },
  { id:'snow', name:'ภูเขาหิมะ', need:needStat('ตกปลา 30 ตัว', 'fish', 30), t:1, mv:'snow' },
  { id:'forest', name:'ป่าลึก', need:needStat('เก็บของป่า 60 ชิ้น', 'forage', 60), t:1, mv:'flies' },
  { id:'harbor', name:'ท่าเรือ', need:needOf('ส่งเรือ 3 ลำ', () => S.town.voyages, 3), t:1, mv:'shimmer' },
  { id:'night', name:'ราตรีดาวพราว', price:60000, lvl:18, t:1, mv:'stars' },
  { id:'sakura', name:'สวนซากุระ', price:100000, lvl:25, t:1, mv:'petals' },
  { id:'mine', name:'เหมืองคริสตัล', need:needStat('ทุบหิน 150 ครั้ง', 'mine', 150), t:1, mv:'glint' },
  { id:'castle', name:'ปราสาทเหนือเมฆ', price:500000, lvl:40, t:2, mv:'clouds' },
  { id:'aurora', name:'แสงเหนือ', price:1000000, lvl:50, t:2, mv:'aurora' },
  { id:'galaxy', name:'จักรวาล', price:3500000, lvl:62, t:3, mv:'drift' },
  { id:'gold', name:'ทุ่งทองคำ', price:9000000, lvl:75, t:3, mv:'glint' },
]);
// effects: little things that float round the picture
const FX_DEFS = mk6('x', [
  { id:'spark', name:'ประกายระยิบ', price:10000, lvl:8, t:0 },
  { id:'bubble', name:'ฟองสบู่', price:20000, lvl:14, t:0 },
  { id:'leaf', name:'ใบไม้ร่วง', need:needStat('เก็บผัก 500 ชิ้น', 'harvest', 500), t:1 },
  { id:'heart', name:'หัวใจลอย', need:needOf('สนิทกับชาวบ้านสูงสุด 1 คน', () => bestFriends(), 1), t:1 },
  { id:'snow', name:'หิมะโปรย', price:50000, lvl:20, t:1 },
  { id:'petal', name:'กลีบซากุระ', price:90000, lvl:24, t:1 },
  { id:'ember', name:'ประกายไฟ', price:350000, lvl:38, t:2 },
  { id:'star', name:'ดาวโคจร', price:800000, lvl:46, t:2 },
  { id:'coin', name:'ฝนเหรียญ', price:4000000, lvl:66, t:3 },
  { id:'aura', name:'ออร่าสายรุ้ง', price:10000000, lvl:78, t:3 },
]);
for (const d of [...MOVE_DEFS, ...COVER_DEFS, ...FX_DEFS]) COSMETIC[d.key] = d;
COS_LISTS.g = MOVE_DEFS;
COS_LISTS.c = COVER_DEFS;
COS_LISTS.x = FX_DEFS;
const tierOf = d => d.t !== undefined ? d.t : d.price ? (d.price < 15000 ? 0 : d.price < 200000 ? 1 : d.price < 1500000 ? 2 : 3) : 0;

/* ---- what is saved (inside x5, so older pages never see or wipe it) ---- */
const freshCos = () => ({ got:{}, new:[], eq:{ g:'', c:'meadow', x:'' } });
function normalizeCos(d, x) {
  if (!d || typeof d !== 'object') return;
  for (const k in d.got || {}) if (COSMETIC[k] && COSMETIC[k].store === 'x5' && d.got[k]) x.got[k] = 1;
  const ok = (kind, id) => { const f = COSMETIC[kind + ':' + id]; return !!f && (!!f.free || !!x.got[f.key]); };
  const eq = d.eq || {};
  for (const kind of ['g', 'c', 'x']) if (eq[kind] === '' || ok(kind, eq[kind])) x.eq[kind] = eq[kind];
  x.new = [...new Set(Array.isArray(d.new) ? d.new : [])].filter(k => COSMETIC[k] && x.got[k]).slice(0, 60);
}
const cosStarted = c => !!c && (Object.keys(c.got).length > 0 || c.eq.g !== '' || c.eq.c !== 'meadow' || c.eq.x !== '');

/* ---- what the player is wearing ---- */
const curFrame = () => S.x5.cos.eq.g && ART.gf[S.x5.cos.eq.g] ? '~' + S.x5.cos.eq.g : S.me.frame;
const curCover = () => S.x5.cos.eq.c;
const curFx = () => S.x5.cos.eq.x;
// everything another screen needs to draw a player: used by the profile card and, later, other players' profiles
function myLook() {
  return { name:S.me.name, av:curAv(), frame:curFrame(), cover:curCover(), fx:curFx(), plate:S.me.plate, title:titleText(), level:S.level };
}

/* ---- little particles ---- */
const FXP = {
  spark:{ s:'spark', n:7, m:'twinkle' }, leaf:{ s:'leaf', n:6, m:'fall' }, snow:{ s:'snow', n:9, m:'fall' }, petal:{ s:'petal', n:8, m:'fall' },
  heart:{ s:'heart', n:5, m:'rise' }, bubble:{ s:'bubble', n:6, m:'rise' }, ember:{ s:'ember', n:8, m:'rise' }, star:{ s:'star', n:4, m:'orbit' },
  coin:{ s:'coin', n:7, m:'fall' },
};
const COVER_FX = {
  clouds:{ s:'cloud', n:2, m:'drift', sz:[26, 34], dur:[44, 66], y:[4, 46] },
  snow:{ s:'snow', n:16, m:'fall', sz:[4, 6], dur:[4, 8] },
  petals:{ s:'petal', n:11, m:'fall', sz:[5, 7], dur:[5, 9] },
  flies:{ s:'fly', n:9, m:'twinkle', sz:[5, 6], dur:[2, 4], y:[20, 90] },
  glint:{ s:'spark', n:6, m:'twinkle', sz:[7, 11], dur:[1.6, 3], y:[8, 90] },
  stars:{ s:'spark', n:10, m:'twinkle', sz:[5, 8], dur:[1.4, 3.2], y:[4, 60] },
  drift:{ s:'spark', n:14, m:'drift', sz:[4, 7], dur:[16, 30], y:[4, 96] },
};
function emit(box, cfg, seed) {
  let z = seed * 9301 + 49297;
  const r = (a, b) => { z = (z * 16807 + 11) % 2147483647; return a + (b - a) * (z / 2147483647); };
  const m = cfg.m, src = ART.pfx[cfg.s];
  for (let k = 0; k < cfg.n; k++) {
    const sz = cfg.sz ? r(cfg.sz[0], cfg.sz[1]) : 8 + (k % 3) * 2;
    const dur = cfg.dur ? r(cfg.dur[0], cfg.dur[1]) : m === 'orbit' ? 5 + k : m === 'twinkle' ? 1.6 + r(0, 1.6) : 3 + r(0, 3);
    let p;
    if (m === 'orbit') {
      p = el('span', 'orb');
      p.style.cssText = '--dur:' + dur.toFixed(2) + 's;animation-delay:-' + (k * dur / cfg.n).toFixed(2) + 's;inset:' + (-4 - (k % 2) * 6) + '%';
      const im = img(src, 'pt');
      im.style.setProperty('--sz', sz.toFixed(1) + 'px');
      p.append(im);
    } else {
      p = img(src, 'pt ' + m);
      p.style.cssText = '--sz:' + sz.toFixed(1) + 'px;--x:' + (m === 'twinkle' ? r(2, 92) : r(0, 96)).toFixed(1) + '%;--y:' + (cfg.y ? r(cfg.y[0], cfg.y[1]) : r(8, 88)).toFixed(1) +
        '%;--dur:' + dur.toFixed(2) + 's;--sw:' + r(-14, 14).toFixed(1) + 'px;animation-delay:-' + r(0, dur).toFixed(2) + 's';
    }
    box.append(p);
  }
}
function fxLayerEl(id) {
  if (id === 'aura') return el('span', 'pl back aura');
  const cfg = FXP[id];
  if (!cfg || !ART.pfx) return null;
  const box = el('span', 'pl fx-' + id);
  emit(box, cfg, id.charCodeAt(0) + id.length);
  return box;
}
function movingFrameEl(id) {
  const g = ART.gf[id], box = el('span', 'av-gf');
  box.style.setProperty('--n', g.n);
  box.style.setProperty('--dur', g.s + 's');
  box.append(img(g.src));
  return box;
}

/* ---- the cover behind a profile ---- */
function coverEl(id, cls) {
  const d = COSMETIC['c:' + id], n = el('div', 'cover' + (cls ? ' ' + cls : ''));
  if (!d || !ART.cover[d.id]) { n.classList.add('none'); return n; }
  n.append(img(ART.cover[d.id], 'cv-img'));
  const fx = COVER_FX[d.mv];
  if (fx) { const box = el('span', 'pl'); emit(box, fx, d.i * 31 + 7); n.append(box); }
  else if (d.mv) n.classList.add('mv-' + d.mv);
  return n;
}
/* ================= community: seasons, players, friends, chat ================= */
// Two back ends sit behind one small interface (Net):
//   demo   - made-up players that live inside the page, so friends, chat and rankings can be tried with no server
//   server - the real thing: accounts, friends, chat and rankings kept by the server in /server
// window.FARM_API is set by the page that is served together with the server ("" = the same address)
const NET_ON = true;
const NET_URL = '';
const SEASON_MS = 7 * 86400e3;
const seasonN = ts => Math.floor((ts + 7 * 3600e3 - 4 * 86400e3) / SEASON_MS);   // weeks start Monday 00:00, Bangkok time
const SEASON_ZERO = seasonN(Date.UTC(2026, 10, 30));
function seasonAt(ts) {
  const n = seasonN(ts), start = n * SEASON_MS + 4 * 86400e3 - 7 * 3600e3;
  return { n, id:'S' + n, no:n - SEASON_ZERO + 1, start, end:start + SEASON_MS };
}
// what the week's ranking pays; coins scale with the player's level so a low-level player cannot break the economy
const PRIZES = [
  { id:'c1', from:1, to:1, label:'อันดับ 1', coins:1500000, fert:30, cos:['g:champ1', 't:sc1'], color:'#f0b830' },
  { id:'c2', from:2, to:2, label:'อันดับ 2', coins:900000, fert:25, cos:['g:champ2', 't:sc2'], color:'#b8c4d2' },
  { id:'c3', from:3, to:3, label:'อันดับ 3', coins:600000, fert:20, cos:['g:champ3', 't:sc3'], color:'#d08a50' },
  { id:'t10', from:4, to:10, label:'อันดับ 4-10', coins:250000, fert:15, cos:['g:top', 't:st10'], color:'#4a78c8' },
  { id:'t30', from:11, to:30, label:'อันดับ 11-30', coins:80000, fert:8, cos:[], color:'#4aa860' },
  { id:'all', from:31, to:Infinity, label:'ทุกคนที่ร่วมแข่ง', coins:15000, fert:3, cos:[], color:'#8a8f96' },
];
const SEASON_MIN_PTS = 100;
const prizeFor = rank => PRIZES.find(p => rank >= p.from && rank <= p.to);
const prizeCoins = (p, level) => Math.round(p.coins * Math.max(0.25, Math.min(2, level / 45)) / 1000) * 1000;
const SEASON_PTS = { harvest:1, order:8, fruit:2, forage:1, fish:3, mine:1, cook:4, cargo:15, missions:10 };
const BOARDS = [['season', 'ฤดูกาลนี้'], ['level', 'เลเวล'], ['harvest', 'นักเก็บเกี่ยว']];

/* ---- what is saved about the community (inside x5) ---- */
const freshSoc = () => ({ friends:{}, chats:{}, read:{}, blocked:{}, pending:{}, inc:[], season:{ id:'', pts:0 }, prizes:{} });
function normalizeSoc(d, x) {
  if (!d || typeof d !== 'object') return;
  const pid = k => /^n\d{1,3}$/.test(k) && Number(k.slice(1)) < NPC_COUNT;
  const time = v => Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
  for (const k in d.friends || {}) if (pid(k)) x.friends[k] = time(d.friends[k]) || 1;
  for (const k in d.chats || {}) {
    if (!pid(k) || !Array.isArray(d.chats[k])) continue;
    x.chats[k] = d.chats[k].slice(-60).filter(m => m && typeof m.x === 'string').map(m => ({ t:time(m.t), f:m.f ? 1 : 0, x:m.x.slice(0, 200) }));
  }
  for (const k in d.read || {}) if (pid(k)) x.read[k] = time(d.read[k]);
  for (const k in d.blocked || {}) if (pid(k) && d.blocked[k]) x.blocked[k] = 1;
  for (const k in d.pending || {}) if (pid(k)) x.pending[k] = time(d.pending[k]);
  x.inc = (Array.isArray(d.inc) ? d.inc : []).filter(k => typeof k === 'string' && pid(k) && !x.friends[k]).slice(0, 8);
  if (d.season && typeof d.season.id === 'string' && /^S\d{1,6}$/.test(d.season.id)) x.season = { id:d.season.id, pts:time(d.season.pts) };
  for (const k of Object.keys(d.prizes || {}).slice(-12)) {
    const p = d.prizes[k];
    if (/^S\d{1,6}$/.test(k) && p) x.prizes[k] = { rank:Math.max(0, Math.floor(Number(p.rank) || 0)), pts:time(p.pts), got:!!p.got };
  }
}
const socStarted = c => !!c && (Object.keys(c.friends).length > 0 || Object.keys(c.chats).length > 0 || c.season.id !== '' || Object.keys(c.prizes).length > 0 || c.inc.length > 0 || Object.keys(c.pending).length > 0);

/* ---- season points: what the player does this week ---- */
function seasonRoll() {
  const cur = seasonAt(Date.now()), s = S.x5.soc.season;
  if (s.id === cur.id) return;
  if (s.id && s.pts >= SEASON_MIN_PTS) S.x5.soc.prizes[s.id] = { rank:0, pts:s.pts, got:false };
  S.x5.soc.season = { id:cur.id, pts:0 };
  for (const k of Object.keys(S.x5.soc.prizes).slice(0, -12)) delete S.x5.soc.prizes[k];
}
function seasonAdd(type, n) {
  const w = SEASON_PTS[type];
  if (!w || !S.x5) return;
  seasonRoll();
  S.x5.soc.season.pts += w * n;
}

/* ---- what the screen is allowed to show about another player ---- */
const LOOK_AV = /^[pa]:\d{1,3}$/;
// any picture that exists: another player may use one this player has not unlocked
const avValid = av => LOOK_AV.test(String(av)) && (av[0] === 'p' ? !!PEOPLE[Number(av.slice(2))] : !!ANIMALS[Number(av.slice(2))]);
function cleanLook(l) {
  if (!l || typeof l !== 'object') return null;
  const frame = String(l.frame || '');
  const title = COSMETIC['t:' + l.titleId];
  return {
    name:cleanName(String(l.name || '')) || 'ผู้เล่น',
    av:avValid(l.av) ? l.av : DEFAULT_AV,
    frame:frame[0] === '~' ? (ART.gf[frame.slice(1)] ? frame : '') : (frameDef(frame) ? frame : ''),
    cover:COSMETIC['c:' + l.cover] ? l.cover : '',
    fx:(FXP[l.fx] || l.fx === 'aura') ? l.fx : '',
    plate:PLATE_DEFS.some(d => d.id === l.plate) ? l.plate : '',
    titleId:title ? l.titleId : '',
    title:title ? title.name : '',
    level:Math.max(1, Math.min(999, Math.floor(Number(l.level) || 1))),
  };
}
function cleanStats(s) {
  const o = {};
  for (const k of ['harvest', 'orders', 'fruit', 'fish', 'mine', 'forage', 'missions']) o[k] = Math.max(0, Math.min(1e9, Math.floor(Number(s && s[k]) || 0)));
  return o;
}
const myStats = () => cleanStats(S.stats);
const myLookOut = () => { const l = myLook(); l.titleId = S.me.title; return l; };
const BAD_WORDS = ['ควย', 'หี', 'เหี้ย', 'ไอ้สัตว์', 'สัส', 'เย็ด', 'fuck', 'shit'];
function cleanChat(s) {
  let t = String(s || '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
  for (const w of BAD_WORDS) t = t.split(w).join('*'.repeat(w.length));
  return t;
}

/* ---- the made-up players ---- */
const NPC_NAMES = ['มะลิ', 'ข้าวฟ่าง', 'ต้นกล้า', 'ลุงพร', 'น้องมินท์', 'พี่โอ๊ต', 'ส้มโอ', 'แตงกวา', 'หนูนา', 'เฮียเก่ง', 'ป้าจินต์', 'ฟ้าใส', 'บัวลอย', 'ก้อนเมฆ', 'ผักบุ้ง', 'ปลาทอง', 'ไผ่', 'กานต์', 'น้ำฝน', 'มะนาว',
  'ขิง', 'พริกไทย', 'ตะวัน', 'ดาวเหนือ', 'เจ้าเหมียว', 'ลูกพีช', 'เก๋', 'ต้อม', 'ปุ้ย', 'เอ', 'บิ๊ก', 'มดแดง', 'ชมพู่', 'ฝ้าย', 'เบลล์', 'ภูมิ', 'ปอ', 'ณัฐ', 'อ้อม', 'หมีพู'];
const NPC_COUNT = NPC_NAMES.length;
const NPC_LV = [88, 81, 76, 72, 69, 64, 60, 58, 55, 52, 49, 47, 44, 42, 40, 38, 36, 34, 32, 30, 28, 26, 25, 23, 22, 20, 19, 18, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5];
const seeded = seed => { let z = (seed * 2654435761) % 2147483647 || 1; return () => (z = (z * 48271) % 2147483647) / 2147483647; };
const npcKey = i => 'n' + i;
const npcIdx = id => /^n\d{1,3}$/.test(id) ? Number(id.slice(1)) : -1;
const NPC = (() => {
  const perm = [...NPC_LV.keys()], r0 = seeded(4242);
  for (let i = perm.length - 1; i > 0; i--) { const j = Math.floor(r0() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  return NPC_NAMES.map((name, i) => {
    const r = seeded(i * 131 + 7), lv = NPC_LV[perm[i]];
    const pick = list => list.length ? list[Math.floor(r() * list.length)] : null;
    const can = d => d.free || (d.price ? (d.lvl || 0) <= lv : !d.season && lv >= 8 + (d.t || 0) * 6);
    const moving = lv >= 20 && r() < Math.min(0.75, lv / 80) ? pick(MOVE_DEFS.filter(d => !d.season && d.lvl <= lv)) : null;
    const statics = FRAME_DEFS.filter(d => d.free || (d.price ? (d.lvl || 0) <= lv : lv >= 14));
    const av = r() < 0.55 ? 'p:' + Math.floor(r() * PEOPLE.length) : r() < 0.5 ? 'a:' + Math.floor(r() * ANIMALS.length) : 'p:' + STARTER_AV[Math.floor(r() * 4)];
    const fx = lv >= 8 && r() < 0.5 ? pick(FX_DEFS.filter(can)) : null;
    const titleIds = [lv >= 30 ? 'l30' : lv >= 20 ? 'l20' : lv >= 10 ? 'l10' : lv >= 5 ? 'l5' : 'novice'];
    if (lv >= 8) titleIds.push('h100', 'o10', 's10', 'w20', 'f20', 'p5');
    if (lv >= 40) titleIds.push('h2000', 'o150', 'e5k', 'c10', 'v3', 'b5');
    if (lv >= 60) titleIds.push('e1m', 's250', 'c200', 'b15', 'm30', 'd30');
    const titleId = r() < 0.6 ? titleIds[0] : pick(titleIds);
    const cover = pick(COVER_DEFS.filter(can));
    const plate = pick(PLATE_DEFS.filter(d => d.free || (d.price ? (d.lvl || 0) <= lv : lv >= 10)));
    const look = cleanLook({ name, av, frame:moving ? '~' + moving.id : (pick(statics) || { id:'' }).id, cover:cover ? cover.id : '', fx:fx ? fx.id : '', plate:plate ? plate.id : '', titleId, level:lv });
    const k = Math.pow(lv, 1.85);
    const stats = cleanStats({ harvest:k * (5 + r() * 4), orders:lv * (3 + r() * 4), fruit:k * (1 + r() * 2), fish:lv * (2 + r() * 6), mine:lv * (3 + r() * 9), forage:lv * (2 + r() * 6), missions:lv * (1 + r() * 2) });
    return { id:npcKey(i), i, look, stats, act:0.3 + r() * 0.7, tone:i % 4, join:Math.floor(r() * 400) + 20 };
  });
})();
const npcById = id => NPC[npcIdx(id)] || null;
// weekly points of every made-up player: a fixed ladder, shuffled each season, that fills up as the week goes on
const npcFinalCache = {};
function npcFinals(n) {
  if (npcFinalCache[n]) return npcFinalCache[n];
  const r = seeded(n * 7919 + 31);
  const order = NPC.map(p => [p.i, p.act * (0.55 + r() * 0.9)]).sort((a, b) => b[1] - a[1]);
  const finals = new Array(NPC.length);
  order.forEach(([i], rank) => { finals[i] = Math.round(6000 * Math.pow(0.93, rank) * (0.9 + r() * 0.2)); });
  return (npcFinalCache[n] = finals);
}
function npcPts(i, ts) {
  const s = seasonAt(ts), done = Math.max(0, Math.min(1, (ts - s.start) / SEASON_MS));
  const r = seeded(i * 31 + s.n)();
  return Math.round(npcFinals(s.n)[i] * Math.pow(done, 0.75 + r * 0.5));
}
function npcScore(i, kind, ts) {
  const p = NPC[i];
  if (kind === 'season') return npcPts(i, ts);
  if (kind === 'level') return p.look.level * 1e6 + Math.floor(seeded(i + 5)() * 1e5);
  return p.stats.harvest + Math.floor(Math.max(0, ts - 1.7e12) / 6e5 * p.act);
}
const myScore = kind => kind === 'season' ? (seasonRoll(), S.x5.soc.season.pts) : kind === 'level' ? S.level * 1e6 + Math.min(99999, S.xp) : S.stats.harvest;
const scoreText = (kind, v) => kind === 'level' ? 'เลเวล ' + Math.floor(v / 1e6) : fmt(v) + (kind === 'season' ? ' แต้ม' : ' ชิ้น');
const npcOnline = (p, ts) => seeded(p.i * 17 + Math.floor(ts / 1.2e6))() < 0.5;

/* ---- what they say ---- */
const TALK = {
  hi:['สวัสดีจ้า วันนี้ปลูกอะไรอยู่', 'หวัดดี! ยินดีที่ได้คุยกันนะ', 'ว่าไง วันนี้ผักโตดีไหม', 'ฮัลโหล~ เพิ่งรดน้ำเสร็จเลย'],
  thanks:['ไม่เป็นไรเลย ยินดีจ้า', 'สบายมาก ไว้ช่วยกันอีกนะ', 'ขอบคุณเหมือนกันนะ'],
  farm:['ฉันกำลังรอฟักทองสุกอยู่เลย', 'ปลูกผักเยอะๆ แล้วส่งออเดอร์ได้เหรียญดีมาก', 'วันนี้ฝนตก ไม่ต้องรดน้ำเลย สบาย', 'ลองใส่ปุ๋ยดูสิ โตไวขึ้นเยอะ', 'ต้นผลไม้ปลูกครั้งเดียวเก็บได้เรื่อยๆ คุ้มมาก'],
  fish:['เมื่อวานตกได้ปลาหายากด้วยนะ', 'ไปตกปลาที่หมู่บ้านหิมะสิ ได้ปลาเยอะ', 'รอจนมีเครื่องหมายตกใจแล้วรีบดึงนะ'],
  mine:['ไปทุบหินที่เหมืองมา ได้แร่เพียบ', 'อยากอัปเกรดอุปกรณ์ แต่แร่ยังไม่พอเลย', 'ใช้อะไรขุดอยู่ล่ะ ฉันใช้ระดับเงินแล้ว'],
  money:['ช่วงนี้เหรียญหายากขึ้นเนอะ', 'เก็บเหรียญซื้อกรอบสวยๆ อยู่ ราคาโหดมาก', 'ขายของตอนราคาดีๆ ดีกว่านะ'],
  rank:['สัปดาห์นี้แข่งกันดุเดือดเลย', 'ฉันอยากได้กรอบแชมป์สักครั้ง', 'ลุยเก็บแต้มกันเถอะ ใกล้สิ้นสุดฤดูกาลแล้ว'],
  other:['จริงด้วย', 'อืม น่าสนใจ', 'ฮ่าๆ เห็นด้วยเลย', 'แล้วเจอกันในสวนนะ', 'เดี๋ยวฉันไปรดน้ำก่อนนะ เดี๋ยวมาคุยต่อ', 'ว้าว เก่งจัง'],
};
const TALK_END = ['', ' นะ', ' เลย', ' ~'];
function npcReply(p, text) {
  const t = text.toLowerCase();
  const k = /สวัสดี|หวัดดี|hello|\bhi\b|ดีจ้า|ดีครับ|ดีค่ะ/.test(t) ? 'hi' : /ขอบคุณ|thx|thank/.test(t) ? 'thanks' : /ปลา|ตกปลา/.test(t) ? 'fish' : /เหมือง|แร่|หิน|ขุด/.test(t) ? 'mine'
    : /เหรียญ|ราคา|ขาย|เงิน/.test(t) ? 'money' : /อันดับ|แข่ง|แชมป์|แต้ม/.test(t) ? 'rank' : /ผัก|ปลูก|เก็บ|ฟาร์ม|สวน|ปุ๋ย|น้ำ/.test(t) ? 'farm' : 'other';
  const list = TALK[k];
  const line = list[Math.floor(Math.random() * list.length)];
  return line + (k === 'other' || /(นะ|เลย|จ้า|~|ค่ะ|ครับ|จัง)$/.test(line) ? '' : TALK_END[p.tone]);
}
const LOBBY_LINES = [...TALK.farm, ...TALK.fish, ...TALK.mine, ...TALK.money, ...TALK.rank, 'ใครมีมะเขือเทศเหลือบ้างไหม', 'เพิ่งได้เลเวลใหม่แล้ว ดีใจจัง', 'สวัสดีทุกคน', 'เช้านี้ผีเสื้อเยอะมาก', 'มีคนอยากเป็นเพื่อนกันไหม'];

/* ================= demo back end ================= */
const lobby = { msgs:[], at:0, seq:0 };
function lobbyFill(now) {
  if (!lobby.msgs.length) {
    for (let k = 6; k > 0; k--) lobbyPush(NPC[(k * 7 + 3) % NPC.length], LOBBY_LINES[(k * 5) % LOBBY_LINES.length], now - k * 47000);
    lobby.at = now;
  }
  while (now - lobby.at > 11000 + (lobby.seq % 5) * 3000) {
    lobby.at += 11000 + (lobby.seq % 5) * 3000;
    const online = NPC.filter(p => npcOnline(p, lobby.at) && !S.x5.soc.blocked[p.id]);
    if (online.length) lobbyPush(online[Math.floor(Math.random() * online.length)], LOBBY_LINES[Math.floor(Math.random() * LOBBY_LINES.length)], lobby.at);
  }
}
function lobbyPush(p, x, t) { lobby.msgs.push({ id:++lobby.seq, from:p ? p.id : 'me', t, x }); if (lobby.msgs.length > 60) lobby.msgs.shift(); }
const pub = p => ({ id:p.id, look:p.look, level:p.look.level });
const DemoNet = {
  mode:'demo',
  async friends() {
    const soc = S.x5.soc, now = Date.now();
    const list = Object.keys(soc.friends).map(npcById).filter(Boolean);
    return {
      friends:list.map(p => ({ ...pub(p), online:npcOnline(p, now), since:soc.friends[p.id] })),
      incoming:soc.inc.map(npcById).filter(Boolean).map(pub),
      outgoing:Object.keys(soc.pending).map(npcById).filter(Boolean).map(pub),
    };
  },
  async suggest(q) {
    const soc = S.x5.soc, text = (q || '').trim().toLowerCase();
    const list = NPC.filter(p => !soc.friends[p.id] && !soc.blocked[p.id] && (!text || p.look.name.toLowerCase().includes(text)));
    if (!text) list.sort((a, b) => Math.abs(a.look.level - S.level) - Math.abs(b.look.level - S.level));
    return list.slice(0, text ? 12 : 6).map(pub);
  },
  async request(id) {
    const soc = S.x5.soc;
    if (!npcById(id) || soc.friends[id] || soc.pending[id]) return;
    if (soc.inc.includes(id)) return this.accept(id);
    soc.pending[id] = Date.now() + 2500 + Math.random() * 5000;
  },
  async accept(id) {
    const soc = S.x5.soc;
    soc.inc = soc.inc.filter(k => k !== id);
    soc.friends[id] = Date.now();
    delete soc.pending[id];
  },
  async decline(id) { S.x5.soc.inc = S.x5.soc.inc.filter(k => k !== id); },
  async remove(id) { const soc = S.x5.soc; delete soc.friends[id]; delete soc.pending[id]; },
  async block(id) { const soc = S.x5.soc; soc.blocked[id] = 1; delete soc.friends[id]; delete soc.pending[id]; soc.inc = soc.inc.filter(k => k !== id); delete soc.chats[id]; },
  async chats() {
    const soc = S.x5.soc, now = Date.now();
    lobbyFill(now);
    const rows = Object.keys(soc.chats).map(npcById).filter(p => p && !soc.blocked[p.id]).map(p => {
      const msgs = soc.chats[p.id], last = msgs[msgs.length - 1];
      return { ...pub(p), last:last ? last.x : '', at:last ? last.t : 0, unread:msgs.filter(m => m.f && m.t > (soc.read[p.id] || 0)).length };
    }).sort((a, b) => b.at - a.at);
    const l = lobby.msgs[lobby.msgs.length - 1];
    return { lobby:{ last:l ? l.x : '', online:NPC.filter(p => npcOnline(p, now)).length }, rows };
  },
  async thread(room, after) {
    const soc = S.x5.soc, now = Date.now();
    if (room === 'lobby') {
      lobbyFill(now);
      const rows = lobby.msgs.filter(m => m.id > (after || 0)).map(m => ({ id:m.id, from:m.from, t:m.t, x:m.x, look:m.from === 'me' ? null : npcById(m.from).look }));
      return { rows, last:lobby.seq };
    }
    const msgs = soc.chats[room] || [];
    const unread = msgs.some(m => m.f && m.t > (soc.read[room] || 0));
    soc.read[room] = now;
    const rows = msgs.map((m, k) => ({ id:k + 1, from:m.f ? room : 'me', t:m.t, x:m.x })).filter(m => m.id > (after || 0));
    return { rows, last:msgs.length, changed:unread };
  },
  async send(room, text) {
    const x = cleanChat(text), now = Date.now(), soc = S.x5.soc;
    if (!x) return;
    if (room === 'lobby') {
      lobbyPush(null, x, now);
      const online = NPC.filter(p => npcOnline(p, now) && !soc.blocked[p.id]);
      const p = online[Math.floor(Math.random() * online.length)];
      if (p) setTimeout(() => lobbyPush(p, npcReply(p, x), Date.now()), 1500 + Math.random() * 2500);
      return;
    }
    const p = npcById(room);
    if (!p || !soc.friends[room]) return;
    (soc.chats[room] = soc.chats[room] || []).push({ t:now, f:0, x });
    soc.chats[room] = soc.chats[room].slice(-60);
    setTimeout(() => {
      if (!S.x5.soc.friends[room]) return;
      const c = S.x5.soc.chats[room] = S.x5.soc.chats[room] || [];
      c.push({ t:Date.now(), f:1, x:npcReply(p, x) });
      S.x5.soc.chats[room] = c.slice(-60);
      netTouch();
    }, 1200 + Math.random() * 2600);
  },
  async board(kind) {
    const now = Date.now(), cur = seasonAt(now);
    seasonRoll();
    const rows = NPC.map(p => ({ id:p.id, look:p.look, score:npcScore(p.i, kind, now), before:npcScore(p.i, kind, now - 86400e3) }));
    rows.push({ id:'me', look:myLookOut(), score:myScore(kind), before:kind === 'season' ? Math.max(0, myScore(kind) - 20) : myScore(kind), me:true });
    const rank = (list, key) => list.slice().sort((a, b) => b[key] - a[key] || (a.me ? -1 : 1)).map((r, k) => [r, k + 1]);
    const prev = new Map(rank(rows, 'before').map(([r, k]) => [r.id, k]));
    const sorted = rank(rows, 'score').map(([r, k]) => ({ ...r, rank:k, move:(prev.get(r.id) || k) - k }));
    return { kind, season:cur, rows:sorted.slice(0, 50), me:sorted.find(r => r.me) };
  },
  async profile(id) {
    const soc = S.x5.soc;
    if (id === 'me') return { id, look:myLookOut(), stats:myStats(), state:'me' };
    const p = npcById(id);
    if (!p) return null;
    return { id, look:p.look, stats:p.stats, state:soc.friends[id] ? 'friend' : soc.pending[id] ? 'sent' : soc.inc.includes(id) ? 'incoming' : 'none', online:npcOnline(p, Date.now()), since:soc.friends[id] || 0 };
  },
  async prizes() {
    seasonRoll();
    const out = [];
    for (const [sid, p] of Object.entries(S.x5.soc.prizes)) {
      if (p.got) continue;
      if (!p.rank) {
        const n = Number(sid.slice(1)), finals = npcFinals(n);
        p.rank = 1 + finals.filter(v => v > p.pts).length;
      }
      out.push({ season:sid, no:Number(sid.slice(1)) - SEASON_ZERO + 1, rank:p.rank, pts:p.pts });
    }
    return out;
  },
  async claim(sid) { const p = S.x5.soc.prizes[sid]; if (p) p.got = true; },
  async sync() {},
};
// the made-up players sometimes ask to be friends, and answer the player's own requests
function demoTick(now) {
  const soc = S.x5.soc;
  for (const id of Object.keys(soc.pending)) {
    if (now < soc.pending[id]) continue;
    const p = npcById(id);
    delete soc.pending[id];
    if (!p) continue;
    soc.friends[id] = now;
    (soc.chats[id] = soc.chats[id] || []).push({ t:now, f:1, x:TALK.hi[p.i % TALK.hi.length] });
    toast(p.look.name + ' รับเป็นเพื่อนแล้ว', ART.ic.scroll);
    netTouch();
    commit();
  }
  if (S.me.name && soc.inc.length < 2 && Math.random() < 0.0008) {
    const pool = NPC.filter(p => !soc.friends[p.id] && !soc.pending[p.id] && !soc.inc.includes(p.id) && !soc.blocked[p.id]);
    if (pool.length) { const p = pool[Math.floor(Math.random() * pool.length)]; soc.inc.push(p.id); toast(p.look.name + ' ขอเป็นเพื่อน', ART.ic.scroll); netTouch(); updateBadges(); }
  }
}

/* ================= real back end (the server in /server) ================= */
let acct = null;
function setAcct(a) {
  acct = a;
  if (a && a.token) BRIDGE.wsConnect && BRIDGE.wsConnect(a.token);
  else BRIDGE.wsDisconnect && BRIDGE.wsDisconnect();
}
async function call(method, path, body) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 9000);
  try {
    const res = await fetch(NET_URL + '/api' + path, {
      method, signal:ctl.signal, credentials:'include',
      headers:Object.assign({ 'Content-Type':'application/json' }, acct ? { Authorization:'Bearer ' + acct.token } : {}),
      body:body === undefined ? undefined : JSON.stringify(body),
    });
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (res.status === 401 && acct) { setAcct(null); netTouch(); }
    if (!res.ok) throw Object.assign(new Error((data && data.error) || 'เซิร์ฟเวอร์ตอบกลับผิดปกติ'), {
      code:res.status >= 500 ? 'unavailable' : res.status === 429 ? 'resource_exhausted' : res.status,
      serverVersion: data && data.version,
      serverData: data && data.data,
    });
    return data;
  } catch (e) {
    if (e.name === 'AbortError') throw Object.assign(new Error('เซิร์ฟเวอร์ไม่ตอบสนอง'), { code:'unavailable' });
    if (e instanceof TypeError) throw Object.assign(new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้'), { code:'unavailable' });
    throw e;
  } finally { clearTimeout(t); }
}
const serverFarmRef = () => ({
  async get() {
    const d = await call('GET', '/save');
    return d && d.data
      ? { exists:true, version:d.version || 0, bonuses:d.bonuses || [], data:() => d.data }
      : { exists:false, version:d ? d.version || 0 : 0, bonuses:(d && d.bonuses) || [], data:() => null };
  },
  set:(data, expectedVersion) => call('PUT', '/save', { data, expectedVersion }),
});
const lookIn = p => p && ({ ...p, look:cleanLook(p.look), stats:p.stats ? cleanStats(p.stats) : undefined });
const ServerNet = {
  mode:'server',
  async friends() {
    const d = await call('GET', '/friends');
    return { friends:(d.friends || []).map(lookIn), incoming:(d.incoming || []).map(lookIn), outgoing:(d.outgoing || []).map(lookIn) };
  },
  async suggest(q) { return ((await call('GET', '/players?q=' + encodeURIComponent(q || ''))).players || []).map(lookIn); },
  request:id => call('POST', '/friends/request', { id }),
  accept:id => call('POST', '/friends/accept', { id }),
  decline:id => call('POST', '/friends/remove', { id }),
  remove:id => call('POST', '/friends/remove', { id }),
  block:id => call('POST', '/block', { id }),
  async chats() {
    const d = await call('GET', '/chats');
    return { lobby:d.lobby || { last:'', online:0 }, rows:(d.rows || []).map(lookIn) };
  },
  async thread(room, after) {
    const d = await call('GET', '/chat/' + encodeURIComponent(room) + '?after=' + (after || 0));
    return { rows:(d.rows || []).map(m => ({ ...m, look:m.look ? cleanLook(m.look) : null, x:cleanChat(m.x) })), last:d.last || after || 0 };
  },
  send:(room, text) => call('POST', '/chat/' + encodeURIComponent(room), { text:cleanChat(text) }),
  async board(kind) {
    const d = await call('GET', '/board?kind=' + kind);
    const fix = r => ({ ...r, look:cleanLook(r.look), score:Number(r.score) || 0, rank:Number(r.rank) || 0, move:Number(r.move) || 0 });
    return { kind, season:d.season ? { ...seasonAt(Date.now()), ...d.season } : seasonAt(Date.now()), rows:(d.rows || []).map(fix), me:d.me ? { ...fix(d.me), me:true } : null };
  },
  async profile(id) {
    const d = await call('GET', '/player/' + encodeURIComponent(id === 'me' && acct ? acct.id : id));
    return d ? { ...d, look:cleanLook(d.look), stats:cleanStats(d.stats) } : null;
  },
  async prizes() { return ((await call('GET', '/prizes')).prizes || []).map(p => ({ season:String(p.season), no:Number(p.season.slice(1)) - SEASON_ZERO + 1, rank:Number(p.rank) || 0, pts:Number(p.pts) || 0 })); },
  claim:season => call('POST', '/prizes/claim', { season }),
  async sync() {
    seasonRoll();
    const soc = S.x5.soc;
    // points of a week that just ended, in case this device was offline at the end
    const past = Object.entries(soc.prizes).filter(([, p]) => !p.got).map(([id, p]) => ({ id, pts:p.pts }));
    await call('PUT', '/profile', { look:myLookOut(), stats:myStats(), level:S.level, season:{ id:soc.season.id, pts:soc.season.pts }, past });
  },
};
const Net = () => (NET_ON && acct ? ServerNet : DemoNet);
const netNeedsLogin = () => NET_ON && !acct;
// the screen asks again when this changes
let netVer = 0;
const netTouch = () => { netVer++; };
/* ================= community: rankings, friends, chat, profiles, account ================= */
let peopleTab = 'board', boardKind = 'season';
const PEOPLE_TABS = [['board', 'อันดับ'], ['friends', 'เพื่อน'], ['chat', 'แชท'], ['market', 'ตลาด'], ['coop', 'หมู่บ้าน'], ['guild', 'สมาคม'], ['folk', 'ชาวบ้าน']];
const soc = { cache:{}, busy:{}, ver:0, tickAt:0, refreshAt:0, panelAt:0, syncAt:0 };

/* ---- what has been fetched; the screen draws what it has and asks again when it is old ---- */
const LOADERS = {
  prizes:() => Net().prizes(),
  friends:() => Net().friends(),
  chats:() => Net().chats(),
  suggest:() => Net().suggest(''),
  board:kind => Net().board(kind),
};
function socGet(key, ttl) {
  const c = soc.cache[key], now = Date.now();
  if ((!c || now - c.at > ttl) && !soc.busy[key]) {
    const [name, arg] = key.split(':');
    soc.busy[key] = true;
    const mode = Net().mode;
    Promise.resolve().then(() => LOADERS[name](arg)).then(v => {
      if (mode !== Net().mode) return;
      const old = soc.cache[key];
      soc.cache[key] = { at:Date.now(), v };
      if (!old || old.err || JSON.stringify(old.v) !== JSON.stringify(v)) soc.ver++;
    }, e => {
      const old = soc.cache[key];
      soc.cache[key] = { at:Date.now(), err:(e && e.message) || 'โหลดไม่สำเร็จ', v:old && old.v };
      soc.ver++;
    }).finally(() => { soc.busy[key] = false; });
  }
  return c || null;
}
function socDirty(...names) {
  for (const k of Object.keys(soc.cache)) if (names.some(n => k === n || k.startsWith(n + ':'))) soc.cache[k].at = 0;
  soc.ver++;
}
function socReset() { soc.cache = {}; soc.busy = {}; soc.ver++; netTouch(); }
const tabKeys = () => peopleTab === 'board' ? ['prizes', 'board:season', 'board:' + boardKind] : peopleTab === 'friends' ? ['friends', 'suggest'] : peopleTab === 'chat' ? ['chats'] : [];

function socCounts() {
  if (Net().mode === 'demo') {
    const s = S.x5.soc;
    let unread = 0;
    for (const k in s.chats) if (!s.blocked[k]) unread += s.chats[k].filter(m => m.f && m.t > (s.read[k] || 0)).length;
    return { inc:s.inc.length, unread, prizes:Object.values(s.prizes).filter(p => !p.got).length };
  }
  const f = soc.cache.friends, c = soc.cache.chats, p = soc.cache.prizes;
  return { inc:f && f.v ? f.v.incoming.length : 0, unread:c && c.v ? c.v.rows.reduce((a, r) => a + (r.unread || 0), 0) : 0, prizes:p && p.v ? p.v.length : 0 };
}
const socBadge = () => { if (!S.x5 || netNeedsLogin()) return 0; const c = socCounts(); return c.inc + c.unread + c.prizes; };

const fmtLeft = ms => {
  const m = Math.max(0, Math.floor(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60);
  return d ? d + ' วัน ' + h + ' ชม.' : h ? h + ' ชม. ' + (m % 60) + ' นาที' : m + ' นาที';
};
const seasonLeft = cur => 'จบใน ' + fmtLeft(cur.end - Date.now()) + ' (วันจันทร์ 00:00 น.)';

// called a few times a second from the game loop
function socTick(now) {
  if (!S.x5) return;
  const server = Net().mode === 'server';
  if (now - soc.tickAt > 3000) {
    soc.tickAt = now;
    seasonRoll();
    if (!server) demoTick(now);
  }
  if (server && acct && !document.hidden) {
    if (now - soc.refreshAt > 15000) { soc.refreshAt = now; for (const k of ['friends', 'chats', 'prizes']) socGet(k, 14000); }
    if (now - soc.syncAt > 30000) { soc.syncAt = now; Net().sync().catch(() => { /* try again next time */ }); }
  }
  if (activePanel() === 'people' && !netNeedsLogin() && now - soc.panelAt > (server ? 8000 : 4000)) {
    soc.panelAt = now;
    for (const k of tabKeys()) socGet(k, 0);
  }
  const left = document.getElementById('seasonLeft');
  if (left) { const t = seasonLeft(seasonAt(now)); if (left.textContent !== t) left.textContent = t; }
}

/* ---- small pieces ---- */
const loadingBox = () => el('p', 'sub soc-wait', 'กำลังโหลด…');
function errorBox(msg, key) {
  const box = el('div', 'empty');
  box.append(el('div', null, msg || 'โหลดไม่สำเร็จ'), btn('ลองใหม่', 'btn alt small', () => { sfx('tap'); socDirty(key.split(':')[0]); }));
  return box;
}
async function act(fn, ok) {
  try { await fn(); } catch (e) { sfx('no'); toast((e && e.message) || 'ทำไม่สำเร็จ'); return false; }
  if (ok) toast(ok);
  socDirty('friends', 'chats', 'suggest');
  commit();
  return true;
}
const clock = t => { try { return new Date(t).toLocaleTimeString('th-TH', { hour:'2-digit', minute:'2-digit' }); } catch (e) { return ''; } };
const lookLine = look => 'เลเวล ' + look.level + (look.title ? ' · ' + look.title : '');
// a row: [picture + name] opens the profile, buttons on the right
function personRow(p, buttons, extra, back, open) {
  const card = el('div', 'card person');
  const main = el('button', 'person-main');
  main.type = 'button';
  const look = p.me ? myLookOut() : p.look;
  const body = el('div', 'grow'), name = el('div', 'title');
  if (p.online !== undefined) name.append(el('i', 'dot' + (p.online ? ' on' : '')));
  name.append(document.createTextNode(look.name));
  body.append(name, el('div', 'meta', extra || lookLine(look)));
  main.append(avatarEl(look.av, look.frame, 48), body);
  main.setAttribute('aria-label', 'ดูโปรไฟล์ ' + look.name);
  main.addEventListener('click', () => { sfx('tap'); if (open) open(); else profileDialog(p.id, back); });
  card.append(main, ...buttons);
  return card;
}

/* ================= the panel ================= */
function renderPeople(root) {
  heading(root, 'ชุมชน', Net().mode === 'demo' ? 'โหมดตัวอย่าง: ผู้เล่นในรายชื่อเป็นผู้เล่นจำลองที่อยู่ในเกม' : 'ผู้เล่นจริงจากทั่วประเทศ');
  if (netNeedsLogin()) {
    root.append(el('p', 'sub', 'ล็อกอินเพื่อมีเพื่อน แชท และขึ้นอันดับรายสัปดาห์ ฟาร์มของคุณจะถูกบันทึกกับบัญชีด้วย'));
    root.append(authForm(() => { renderPanel(true); }));
    return;
  }
  const c = socCounts();
  root.append(segmented(PEOPLE_TABS.map(([k, label]) => [k, label, k === 'friends' ? c.inc : k === 'chat' ? c.unread : k === 'board' ? c.prizes : 0]), peopleTab, key => { peopleTab = key; renderPanel(true); }, 'chips-seg tight'));
  if (peopleTab === 'board') renderBoard(root);
  else if (peopleTab === 'friends') renderBuddies(root);
  else if (peopleTab === 'chat') renderChats(root);
  else if (peopleTab === 'market') BRIDGE.renderMarket && BRIDGE.renderMarket(root, socialBridge());
  else if (peopleTab === 'coop') BRIDGE.renderCoop && BRIDGE.renderCoop(root, socialBridge());
  else if (peopleTab === 'guild') BRIDGE.renderGuilds && BRIDGE.renderGuilds(root, socialBridge());
  else renderFriends(root);
}
function socialBridge() {
  return {
    api: call,
    art: ART,
    crops: CROPS,
    animals: ANIMALS,
    getState: () => S,
    commit,
    toast,
    sfx,
    openDialog,
    closeDialog,
    addSeasonPts: (pts) => {
      if (!S.x5 || !S.x5.soc) return;
      seasonRoll();
      S.x5.soc.season.pts += pts;
    },
    refreshPanel: () => renderPanel(true),
    isConnected: () => !!(BRIDGE.wsConnected && BRIDGE.wsConnected()),
    openChatRoom: (room, look) => chatDialog(room, look),
    wsJoin: (room) => BRIDGE.wsJoin && BRIDGE.wsJoin(room),
  };
}
function peopleSignature() {
  const s = S.x5.soc;
  return peopleTab + boardKind + '|' + soc.ver + '|' + netVer + '|' + Net().mode + (acct ? 1 : 0) + '|' + s.season.pts + '|' + JSON.stringify(myLookOut()) + (peopleTab === 'folk' ? friendsSignature() : '');
}

/* ---- the ranking ---- */
function seasonCard() {
  const cur = seasonAt(Date.now()), c = socGet('board:season', 60000), mine = c && c.v && c.v.me;
  const card = el('div', 'season-card'), top = el('div', 'season-top'), txt = el('div', 'grow');
  txt.append(el('div', 'title', 'ฤดูกาลที่ ' + cur.no + ' · แข่งรายสัปดาห์'));
  const left = el('div', 'meta');
  left.id = 'seasonLeft';
  left.textContent = seasonLeft(cur);
  txt.append(left);
  top.append(img(ART.ic.trophy, 'season-ic'), txt, btn('รางวัล', 'btn alt small', () => { sfx('tap'); prizeInfoDialog(); }));
  const stats = el('div', 'season-stats');
  const stat = (label, value, cls) => { const d = el('div', 'stat' + (cls ? ' ' + cls : '')); d.append(el('b', null, value), el('span', null, label)); stats.append(d); };
  const pts = myScore('season');
  stat('แต้มของฉัน', fmt(pts));
  stat('อันดับ', mine ? '#' + mine.rank : '–');
  const tier = mine && pts >= SEASON_MIN_PTS ? prizeFor(mine.rank) : null;
  stat('รางวัลตอนนี้', tier ? tier.label : pts >= SEASON_MIN_PTS ? '–' : 'ต้อง ' + SEASON_MIN_PTS + ' แต้ม', tier ? 'win' : '');
  card.append(top, stats, el('p', 'sub', 'ได้แต้มจากเก็บผัก ส่งออเดอร์ ตกปลา ขุดแร่ ปรุงอาหาร และทำภารกิจ เริ่มนับใหม่ทุกวันจันทร์'));
  return card;
}
function prizeText(tier, level) {
  const out = el('span', 'prize-text');
  out.append(money(prizeCoins(tier, level)), document.createTextNode(' · ปุ๋ย ' + tier.fert));
  for (const k of tier.cos) { const d = COSMETIC[k]; if (d) out.append(document.createTextNode(' · ' + cosKindName(d) + d.name)); }
  return out;
}
function prizeBanner(p) {
  const tier = prizeFor(p.rank);
  if (!tier || !p.rank) return document.createComment('');
  const card = el('div', 'card bonus prize-banner'), body = el('div', 'grow');
  body.append(el('div', 'title', 'ฤดูกาลที่ ' + p.no + ' จบแล้ว คุณได้อันดับ ' + p.rank), prizeText(tier, S.level));
  const get = btn('รับรางวัล', 'btn', () => claimPrize(p, tier, get));
  card.append(img(ART.ic.trophy, 'pic'), body, get);
  return card;
}
async function claimPrize(p, tier, button) {
  button.disabled = true;
  let res;
  try { res = await Net().claim(p.season); } catch (e) { sfx('no'); toast((e && e.message) || 'รับรางวัลไม่สำเร็จ'); button.disabled = false; return; }
  const rw = res && res.reward;
  const coins = rw && typeof rw.coins === 'number' ? rw.coins : prizeCoins(tier, S.level);
  const fert = rw && typeof rw.fert === 'number' ? rw.fert : tier.fert;
  const cosKeys = rw && Array.isArray(rw.cos) ? rw.cos : tier.cos;
  S.coins += coins;
  S.fert += fert;
  const got = [];
  for (const k of cosKeys) { const d = COSMETIC[k]; if (d && !isOwned(d)) { grantCos(d); got.push(d); } }
  sfx('level');
  confetti(70);
  const wrap = el('div', 'center'), list = el('div', 'unlocks prize-got');
  wrap.append(img(ART.ic.trophy, 'prize-trophy'), el('div', null, 'ฤดูกาลที่ ' + p.no + ' · อันดับ ' + p.rank + ' (' + tier.label + ')'));
  const row = el('div'), t1 = el('span');
  t1.append(money(coins));
  row.append(t1);
  list.append(row);
  const fertRow = el('div');
  fertRow.append(img(ART.g.potion), el('span', null, 'ปุ๋ย ' + tier.fert));
  list.append(fertRow);
  for (const d of got) {
    const r = el('div');
    const pv = d.kind === 'g' ? avatarEl(curAv(), '~' + d.id, 52) : null;
    if (pv) r.append(pv);
    r.append(el('span', null, cosKindName(d) + ' ' + d.name));
    list.append(r);
  }
  wrap.append(list);
  if (got.length) wrap.append(el('div', 'sub', 'ดูได้ที่ ฉัน › แต่งตัว'));
  openDialog('รับรางวัลแล้ว', [wrap, btn('เยี่ยมเลย', 'btn', closeDialog)]);
  socDirty('prizes');
  commit();
}
function prizeInfoDialog() {
  const list = el('div', 'list prize-list');
  for (const tier of PRIZES) {
    const card = el('div', 'card prize');
    card.style.setProperty('--pc', tier.color);
    const body = el('div', 'grow');
    body.append(el('div', 'title', tier.label), prizeText(tier, S.level));
    const pics = el('div', 'prize-pics');
    for (const k of tier.cos) { const d = COSMETIC[k]; if (d && d.kind === 'g') pics.append(avatarEl(curAv(), '~' + d.id, 40)); else if (d) pics.append(el('i', 'tier-tag t3', d.name)); }
    card.append(el('i', 'band'), body, pics);
    list.append(card);
  }
  openDialog('รางวัลประจำสัปดาห์', [
    el('p', 'sub', 'ทุกวันจันทร์ 00:00 น. (เวลาไทย) ฤดูกาลใหม่เริ่มต้น แต้มทุกคนเริ่มที่ 0 ต้องมีอย่างน้อย ' + SEASON_MIN_PTS + ' แต้มจึงรับรางวัล เหรียญที่ได้ปรับตามเลเวลของคุณ'),
    list,
    el('p', 'sub', 'กรอบและฉายาของผู้ชนะเป็นของพิเศษ ซื้อไม่ได้ และเก็บไว้ถาวร'),
    btn('เข้าใจแล้ว', 'btn', closeDialog),
  ]);
}
const moveMark = n => n > 0 ? el('i', 'mv up', '▲' + n) : n < 0 ? el('i', 'mv down', '▼' + -n) : el('i', 'mv same', '–');
function podium(rows, kind) {
  const box = el('div', 'podium');
  for (const rank of [2, 1, 3]) {
    const r = rows[rank - 1];
    if (!r) continue;
    const look = r.me ? myLookOut() : r.look;
    const pod = el('button', 'pod p' + rank);
    pod.type = 'button';
    pod.setAttribute('aria-label', 'อันดับ ' + rank + ' ' + look.name);
    if (rank === 1) pod.append(img(ART.ic.trophy, 'crown'));
    pod.append(avatarEl(look.av, look.frame, rank === 1 ? 78 : 62, 'pod-av', look.fx));
    pod.append(el('div', 'pod-name', look.name), el('div', 'pod-score', scoreText(kind, r.me ? myScore(kind) : r.score)));
    const step = el('div', 'step');
    step.append(el('b', null, String(rank)));
    pod.append(step);
    pod.addEventListener('click', () => { sfx('tap'); profileDialog(r.id); });
    box.append(pod);
  }
  return box;
}
function boardRow(r, kind) {
  const look = r.me ? myLookOut() : r.look;
  const card = el('button', 'rank-row' + (r.me ? ' me' : ''));
  card.type = 'button';
  card.setAttribute('aria-label', 'อันดับ ' + r.rank + ' ' + look.name);
  const body = el('div', 'grow');
  body.append(el('div', 'title', look.name), el('div', 'meta', lookLine(look)));
  const score = el('div', 'score');
  score.append(el('b', null, scoreText(kind, r.me ? myScore(kind) : r.score)));
  card.append(el('b', 'rk', String(r.rank)), moveMark(r.move || 0), avatarEl(look.av, look.frame, 42), body, score);
  card.addEventListener('click', () => { sfx('tap'); profileDialog(r.id); });
  return card;
}
function renderBoard(root) {
  const claim = socGet('prizes', 60000);
  if (claim && claim.v) for (const p of claim.v) root.append(prizeBanner(p));
  root.append(seasonCard());
  root.append(segmented(BOARDS.map(([k, l]) => [k, l]), boardKind, key => { boardKind = key; renderPanel(true); }, 'chips-seg'));
  const key = 'board:' + boardKind, c = socGet(key, 60000);
  if (!c) { root.append(loadingBox()); return; }
  if (!c.v) { root.append(errorBox(c.err, key)); return; }
  const rows = c.v.rows;
  if (!rows.length) { root.append(el('div', 'empty', 'ยังไม่มีใครในอันดับ')); return; }
  if (rows.length >= 3) root.append(podium(rows, boardKind));
  const list = el('div', 'rank-list');
  let band = '';
  for (const r of rows) {
    if (r.rank <= 3 && rows.length >= 3) continue;
    if (boardKind === 'season') {
      const tier = prizeFor(r.rank), b = tier ? tier.id : '';
      if (b !== band) {
        band = b;
        const head = el('div', 'rank-band');
        head.style.setProperty('--pc', tier.color);
        head.append(el('b', null, tier.label), prizeText(tier, S.level));
        list.append(head);
      }
    }
    list.append(boardRow(r, boardKind));
  }
  const mine = c.v.me;
  if (mine && !rows.some(r => r.me)) { list.append(el('div', 'rank-gap', '···')); list.append(boardRow(mine, boardKind)); }
  root.append(list);
  if (boardKind !== 'season') root.append(el('p', 'sub', 'อันดับถาวร ไม่มีรางวัล · รางวัลอยู่ที่อันดับรายสัปดาห์'));
}

/* ---- friends ---- */
function renderBuddies(root) {
  root.append(btn('เพิ่มเพื่อน', 'btn wide-btn', () => { sfx('tap'); addFriendDialog(); }));
  const key = 'friends', c = socGet(key, 60000);
  if (!c) { root.append(loadingBox()); return; }
  if (!c.v) { root.append(errorBox(c.err, key)); return; }
  const d = c.v;
  if (d.incoming.length) {
    root.append(el('h3', null, 'คำขอเป็นเพื่อน ' + d.incoming.length));
    const list = el('div', 'list');
    for (const p of d.incoming) {
      const yes = btn('รับ', 'btn small', () => act(() => Net().accept(p.id), 'เป็นเพื่อนกับ ' + p.look.name + ' แล้ว'));
      const no = btn('ไม่รับ', 'btn alt small', () => act(() => Net().decline(p.id)));
      list.append(personRow(p, [yes, no]));
    }
    root.append(list);
  }
  root.append(el('h3', null, 'เพื่อนของฉัน ' + d.friends.length));
  if (d.friends.length) {
    const list = el('div', 'list');
    for (const p of d.friends.slice().sort((a, b) => (b.online ? 1 : 0) - (a.online ? 1 : 0) || b.level - a.level)) {
      const visitB = btn('เยี่ยมฟาร์ม', 'btn alt small', () => { sfx('tap'); BRIDGE.openVisitFarm && BRIDGE.openVisitFarm(p.id, socialBridge()); });
      const chatB = btn('แชท', 'btn small', () => { sfx('tap'); chatDialog(p.id, p.look); });
      list.append(personRow(p, [visitB, chatB], (p.online ? 'ออนไลน์ · ' : '') + lookLine(p.look)));
    }
    root.append(list);
  } else {
    root.append(el('div', 'empty', 'ยังไม่มีเพื่อน กด "เพิ่มเพื่อน" หรือแตะชื่อในอันดับเพื่อดูโปรไฟล์และขอเป็นเพื่อน'));
    const s = socGet('suggest', 60000);
    if (s && s.v && s.v.length) {
      root.append(el('h3', null, 'คนที่น่าจะรู้จัก'));
      const list = el('div', 'list');
      for (const p of s.v) list.append(personRow(p, [btn('เพิ่ม', 'btn small', () => act(() => Net().request(p.id), 'ส่งคำขอเป็นเพื่อนแล้ว'))]));
      root.append(list);
    }
  }
  if (d.outgoing.length) {
    root.append(el('h3', null, 'รอการตอบรับ ' + d.outgoing.length));
    const list = el('div', 'list');
    for (const p of d.outgoing) list.append(personRow(p, [btn('ยกเลิก', 'btn alt small', () => act(() => Net().remove(p.id)))], 'ส่งคำขอแล้ว'));
    root.append(list);
  }
}
function addFriendDialog() {
  const input = el('input', 'name-input');
  input.type = 'search';
  input.maxLength = 20;
  input.placeholder = 'ค้นหาชื่อผู้เล่น';
  input.autocomplete = 'off';
  input.setAttribute('aria-label', 'ค้นหาชื่อผู้เล่น');
  const out = el('div', 'list');
  let seq = 0, timer = 0;
  const draw = async () => {
    const my = ++seq;
    let rows;
    try { rows = await Net().suggest(input.value); } catch (e) { if (my === seq) { out.textContent = ''; out.append(el('div', 'empty', (e && e.message) || 'ค้นหาไม่สำเร็จ')); } return; }
    if (my !== seq || !out.isConnected) return;
    out.textContent = '';
    if (!rows.length) { out.append(el('div', 'empty', input.value.trim() ? 'ไม่พบผู้เล่นชื่อนี้' : 'ยังไม่มีใครให้แนะนำ')); return; }
    for (const p of rows) {
      const add = btn('เพิ่ม', 'btn small', async () => { add.disabled = true; if (await act(() => Net().request(p.id), 'ส่งคำขอเป็นเพื่อนแล้ว')) { add.textContent = 'ส่งแล้ว'; } else add.disabled = false; });
      out.append(personRow(p, [add], null, addFriendDialog));
    }
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(draw, 260); });
  openDialog('เพิ่มเพื่อน', [input, el('p', 'sub', 'พิมพ์ชื่อ หรือเลือกจากรายชื่อด้านล่าง'), out, btn('ปิด', 'btn alt', closeDialog)], () => clearTimeout(timer));
  draw();
}

/* ---- chat ---- */
function renderChats(root) {
  const key = 'chats', c = socGet(key, 60000);
  if (!c) { root.append(loadingBox()); return; }
  if (!c.v) { root.append(errorBox(c.err, key)); return; }
  const d = c.v, list = el('div', 'list');
  const lobbyCard = el('div', 'card person lobby');
  const main = el('button', 'person-main');
  main.type = 'button';
  const body = el('div', 'grow'), name = el('div', 'title');
  name.append(el('i', 'dot on'), document.createTextNode('ห้องรวมชาวสวน'));
  body.append(name, el('div', 'meta', 'ออนไลน์ ' + d.lobby.online + ' คน' + (d.lobby.last ? ' · ' + d.lobby.last : '')));
  main.append(img(ART.ic.scroll, 'pic'), body);
  main.addEventListener('click', () => { sfx('tap'); chatDialog('lobby'); });
  lobbyCard.append(main);
  list.append(lobbyCard);
  root.append(list);
  root.append(el('h3', null, 'แชทส่วนตัว'));
  if (!d.rows.length) { root.append(el('div', 'empty', 'ยังไม่มีแชทส่วนตัว เปิดโปรไฟล์ของเพื่อนแล้วกด "แชท"')); return; }
  const dm = el('div', 'list');
  for (const p of d.rows) {
    dm.append(personRow(p, p.unread ? [el('i', 'count', String(p.unread))] : [], p.last || lookLine(p.look), null, () => chatDialog(p.id, p.look)));
  }
  root.append(dm);
}
function chatDialog(room, look) {
  const lobby = room === 'lobby';
  const list = el('div', 'chat-list');
  list.setAttribute('role', 'log');
  list.setAttribute('aria-label', lobby ? 'ห้องรวมชาวสวน' : 'แชทกับ ' + look.name);
  const input = el('input', 'name-input chat-input');
  input.type = 'text';
  input.maxLength = 120;
  input.placeholder = 'พิมพ์ข้อความ…';
  input.autocomplete = 'off';
  input.setAttribute('aria-label', 'ข้อความ');
  const form = el('div', 'chat-form');
  let last = 0, dead = false, sentAt = 0, first = true;
  const seen = new Set();
  const reopen = () => chatDialog(room, look);
  const add = rows => {
    const near = first || list.scrollHeight - list.scrollTop - list.clientHeight < 70;
    first = false;
    for (const m of rows) {
      if (seen.has(m.id)) continue;
      seen.add(m.id);
      const mine = m.from === 'me', box = el('div', 'msg' + (mine ? ' me' : ''));
      if (lobby && !mine && m.look) {
        const who = el('button', 'who');
        who.type = 'button';
        who.append(avatarEl(m.look.av, m.look.frame, 22), document.createTextNode(m.look.name));
        who.addEventListener('click', () => { sfx('tap'); profileDialog(m.from, reopen); });
        box.append(who);
      }
      const bub = el('div', 'bub');
      if (BRIDGE.renderChatBubble) BRIDGE.renderChatBubble(bub, m.x, ART);
      else bub.textContent = m.x;
      box.append(bub, el('span', 'when', clock(m.t)));
      list.append(box);
    }
    while (list.children.length > 80) list.firstChild.remove();
    if (near) list.scrollTop = list.scrollHeight;
  };
  const poll = async () => {
    if (dead) return;
    try {
      const d = await Net().thread(room, last);
      if (dead) return;
      if (d.rows.length) add(d.rows);
      last = d.last;
    } catch (e) { /* shown next time it works */ }
  };
  const sendText = async rawText => {
    const text = cleanChat(rawText);
    if (!text) return;
    if (Date.now() - sentAt < 600) return;
    sentAt = Date.now();
    sfx('tap');
    try { await Net().send(room, text); } catch (e) { sfx('no'); toast((e && e.message) || 'ส่งไม่สำเร็จ'); return; }
    await poll();
    if (!lobby && !String(room).startsWith('g')) commit();
  };
  const go = async () => {
    const text = input.value;
    if (!cleanChat(text)) return;
    input.value = '';
    await sendText(text);
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  form.append(input, btn('ส่ง', 'btn', go));
  const nodes = [];
  if (lobby) nodes.push(el('p', 'sub', 'ห้องคุยรวม ทุกคนเห็นข้อความ · แตะชื่อเพื่อดูโปรไฟล์'));
  else if (String(room).startsWith('g')) nodes.push(el('p', 'sub', 'ห้องแชทส่วนตัวของสมาคม'));
  else if (look) {
    const head = el('button', 'person-main chat-head');
    head.type = 'button';
    head.append(avatarEl(look.av, look.frame, 40), el('div', 'title', look.name + ' · เลเวล ' + look.level));
    head.addEventListener('click', () => { sfx('tap'); profileDialog(room, reopen); });
    nodes.push(head);
  }
  nodes.push(list);
  if (BRIDGE.createStickerPicker) nodes.push(BRIDGE.createStickerPicker(ART, code => sendText(code)));
  nodes.push(form);
  const unsubWs = BRIDGE.onWs ? BRIDGE.onWs('chat:message', (ev) => {
    if (dead || !ev || !ev.msg) return;
    if (String(ev.room) !== String(room)) return;
    add([ev.msg]);
    if (ev.msg.id > last) last = ev.msg.id;
  }) : null;
  const timer = setInterval(poll, Net().mode === 'server' ? 12000 : 1400);
  openDialog(lobby ? 'ห้องรวมชาวสวน' : look ? look.name : 'แชท', nodes, () => { dead = true; clearInterval(timer); if (unsubWs) unsubWs(); socDirty('chats'); });
  poll();
}

/* ---- someone's profile ---- */
let profileSeq = 0;
async function profileDialog(id, back) {
  const my = ++profileSeq;
  const wait = [loadingBox()];
  openDialog('โปรไฟล์', wait);
  let d;
  try { d = await Net().profile(id); } catch (e) { if (my === profileSeq && dialogOpen) openDialog('โปรไฟล์', [el('div', 'empty', (e && e.message) || 'โหลดโปรไฟล์ไม่สำเร็จ'), btn('ปิด', 'btn alt', closeDialog)]); return; }
  if (my !== profileSeq || !dialogOpen) return;
  if (!d) { openDialog('โปรไฟล์', [el('div', 'empty', 'ไม่พบผู้เล่นคนนี้'), btn('ปิด', 'btn alt', closeDialog)]); return; }
  const look = d.state === 'me' ? myLookOut() : d.look;
  const nodes = [];
  if (back) nodes.push(btn('‹ กลับ', 'btn alt small back-btn', () => { sfx('tap'); back(); }));
  nodes.push(profileBlock(look));
  const info = [];
  if (d.state === 'friend') info.push('เป็นเพื่อนกัน' + (d.since > 1 ? ' ตั้งแต่ ' + new Date(d.since).toLocaleDateString('th-TH', { day:'numeric', month:'short' }) : ''));
  if (d.online) info.push('ออนไลน์');
  if (info.length) nodes.push(el('p', 'sub center-text', info.join(' · ')));
  const grid = el('div', 'stat-grid'), stats = d.state === 'me' ? myStats() : d.stats;
  for (const [k, label] of [['harvest', 'เก็บผัก'], ['orders', 'ส่งออเดอร์'], ['fish', 'ตกปลา'], ['fruit', 'เก็บผลไม้'], ['mine', 'ทุบหิน'], ['forage', 'ของป่า']]) {
    const t = el('div', 'stat');
    t.append(el('b', null, fmt(stats[k] || 0)), el('span', null, label));
    grid.append(t);
  }
  nodes.push(grid);
  const again = () => profileDialog(id, back);
  const run = (fn, ok) => async () => { if (await act(fn, ok)) again(); };
  if (d.state === 'me') {
    nodes.push(btn('แต่งตัวโปรไฟล์', 'btn', () => { closeDialog(); bookView = 'dress'; setTab('album'); }));
  } else {
    if (d.state === 'none') nodes.push(btn('เพิ่มเพื่อน', 'btn', run(() => Net().request(id), 'ส่งคำขอเป็นเพื่อนแล้ว')));
    if (d.state === 'sent') nodes.push(lockedButton('ส่งคำขอแล้ว รอการตอบรับ'));
    if (d.state === 'incoming') nodes.push(btn('รับเป็นเพื่อน', 'btn', run(() => Net().accept(id), 'เป็นเพื่อนกับ ' + look.name + ' แล้ว')), btn('ไม่รับ', 'btn alt', run(() => Net().decline(id))));
    if (d.state === 'friend') {
      nodes.push(btn('เยี่ยมฟาร์ม & ช่วยรดน้ำ', 'btn', () => { sfx('tap'); BRIDGE.openVisitFarm && BRIDGE.openVisitFarm(id, socialBridge()); }));
      nodes.push(btn('แชท', 'btn alt', () => { sfx('tap'); chatDialog(id, look); }));
    }
    const sure = (label, text, fn, ok) => {
      const b = btn(label, 'btn alt small', () => {
        if (!b.dataset.sure) { b.dataset.sure = '1'; b.className = 'btn danger small'; b.textContent = text; return; }
        run(fn, ok)();
      });
      return b;
    };
    const more = el('div', 'row');
    if (d.state === 'friend') more.append(sure('ลบเพื่อน', 'ลบเพื่อน? แตะอีกครั้ง', () => Net().remove(id), 'ลบเพื่อนแล้ว'));
    more.append(sure('บล็อก', 'บล็อกคนนี้? แตะอีกครั้ง', async () => { await Net().block(id); closeDialog(); }, 'บล็อกแล้ว'));
    nodes.push(more);
  }
  openDialog(look.name, nodes);
}

/* ---- account (only when the page has a server to talk to) ---- */
async function authCall(mode, user, pass) {
  const d = await call('POST', '/auth/' + mode, { user, pass, name:S.me.name });
  if (!d || typeof d.token !== 'string') throw new Error('เข้าสู่ระบบไม่สำเร็จ');
  setAcct({ token:d.token, id:String(d.id || ''), user:String(d.user || user) });
  // a player who never picked a name is known by the account name, so friends can tell them apart
  if (S.me.name === DEFAULT_NAME) S.me.name = cleanName(acct.user) || DEFAULT_NAME;
  socReset();
  try { await ServerNet.sync(); } catch (e) { /* the next sync tries again */ }
  serverFarmAttach();
}
// which account the farm on this device belongs to, so a second person logging in on a shared device never gets the first one's farm
const OWNER_KEY = 'pixel-veg-garden:owner';
const farmOwner = () => { try { return localStorage.getItem(OWNER_KEY) || ''; } catch (e) { return ''; } };
function setFarmOwner(id) { try { if (id) localStorage.setItem(OWNER_KEY, id); else localStorage.removeItem(OWNER_KEY); } catch (e) { /* private window */ } }
function serverFarmAttach() {
  clearTimeout(cloud.timer);
  Object.assign(cloud, { ref:null, ready:false, off:false, busy:false, dirty:false, retried:false, seen:0, timer:0, due:0 });
  const owner = farmOwner();
  const foreign = !!owner && owner !== acct.id;
  if (foreign) resetFarm();
  setFarmOwner(acct.id);
  initCloud(foreign ? 0 : S.savedAt, !owner);
}
async function logout() {
  try { await flushCloud(true); } catch (e) { /* what was not saved stays on this device */ }
  try { await call('POST', '/auth/logout'); } catch (e) { /* the token is dropped here either way */ }
  setAcct(null);
  Object.assign(cloud, { ref:null, ready:false, off:false, dirty:false });
  socReset();
}
function authForm(done) {
  const box = el('div', 'auth');
  const user = el('input', 'name-input'), pass = el('input', 'name-input');
  user.type = 'text'; user.maxLength = 20; user.placeholder = 'ชื่อผู้ใช้ (a-z 0-9 _ 3-20 ตัว)'; user.autocomplete = 'username';
  user.autocapitalize = 'none'; user.spellcheck = false; user.setAttribute('aria-label', 'ชื่อผู้ใช้');
  pass.type = 'password'; pass.maxLength = 72; pass.placeholder = 'รหัสผ่าน (อย่างน้อย 6 ตัว)'; pass.autocomplete = 'current-password'; pass.setAttribute('aria-label', 'รหัสผ่าน');
  const msg = el('p', 'sub auth-msg');
  msg.setAttribute('role', 'alert');
  let busy = false;
  const go = async mode => {
    if (busy) return;
    const u = user.value.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(u)) { msg.textContent = 'ชื่อผู้ใช้ใช้ได้เฉพาะ a-z 0-9 และ _ ยาว 3-20 ตัว'; return; }
    if (pass.value.length < 6) { msg.textContent = 'รหัสผ่านต้องยาวอย่างน้อย 6 ตัว'; return; }
    busy = true;
    msg.textContent = 'กำลังดำเนินการ…';
    try { await authCall(mode, u, pass.value); } catch (e) { msg.textContent = (e && e.message) || 'ไม่สำเร็จ ลองใหม่อีกครั้ง'; busy = false; return; }
    busy = false;
    sfx('coin');
    toast(mode === 'register' ? 'สมัครสมาชิกแล้ว' : 'เข้าสู่ระบบแล้ว');
    done();
  };
  pass.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go('login'); } });
  const row = el('div', 'row');
  const pinInput = el('input', 'name-input');
  pinInput.type = 'password'; pinInput.maxLength = 24; pinInput.placeholder = 'รหัสกู้คืน (Recovery PIN)'; pinInput.hidden = true;
  let recoverMode = false;
  const recToggle = btn('ลืมรหัสผ่าน?', 'btn alt small', () => {
    recoverMode = !recoverMode;
    pinInput.hidden = !recoverMode;
    pass.placeholder = recoverMode ? 'รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)' : 'รหัสผ่าน (อย่างน้อย 6 ตัว)';
    recToggle.textContent = recoverMode ? 'กลับหน้าล็อกอิน' : 'ลืมรหัสผ่าน?';
  });
  const doRecover = async () => {
    if (busy) return;
    const u = user.value.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(u)) { msg.textContent = 'กรุณากรอกชื่อผู้ใช้ให้ถูกต้อง'; return; }
    if (pinInput.value.trim().length < 4) { msg.textContent = 'กรุณากรอกรหัสกู้คืนอย่างน้อย 4 ตัว'; return; }
    if (pass.value.length < 6) { msg.textContent = 'รหัสผ่านใหม่ต้องยาวอย่างน้อย 6 ตัว'; return; }
    busy = true; msg.textContent = 'กำลังกู้คืนบัญชี…';
    try {
      const res = await call('POST', '/auth/recover', { user: u, pin: pinInput.value.trim(), newPass: pass.value });
      setAcct({ token: res.token, id: res.id, user: res.user });
      socReset();
      serverFarmAttach();
      sfx('level');
      toast('กู้คืนบัญชีและตั้งรหัสผ่านใหม่แล้ว!');
      done();
    } catch (e) {
      msg.textContent = (e && e.message) || 'กู้คืนบัญชีไม่สำเร็จ';
    } finally { busy = false; }
  };
  row.append(
    btn('เข้าสู่ระบบ', 'btn', () => recoverMode ? doRecover() : go('login')),
    btn('สมัครสมาชิก', 'btn alt', () => recoverMode ? doRecover() : go('register')),
    recToggle,
  );
  box.append(user, pass, pinInput, msg, row);
  return box;
}
// the part of the settings menu about the account and the community
function accountNodes() {
  const out = [el('h3', null, 'บัญชีผู้เล่นและชุมชน')];
  if (!NET_ON) {
    out.push(el('p', 'sub', 'ตอนนี้ชุมชนอยู่ในโหมดตัวอย่าง: เพื่อน แชท และอันดับเป็นผู้เล่นจำลองในเกม เมื่อนำขึ้นเว็บจริงพร้อมเซิร์ฟเวอร์ จะเป็นผู้เล่นจริงและมีสมัคร/ล็อกอิน'));
    return out;
  }
  if (acct) {
    out.push(el('p', 'sub', 'เข้าสู่ระบบเป็น ' + acct.user + ' · ฟาร์มและชุมชนผูกกับบัญชีนี้'));
    out.push(btn('ออกจากระบบ', 'btn alt', async () => { await logout(); closeDialog(); renderPanel(true); toast('ออกจากระบบแล้ว'); }));
  } else {
    out.push(el('p', 'sub', 'ล็อกอินเพื่อเล่นกับเพื่อน แชท และขึ้นอันดับ'));
    out.push(authForm(() => { closeDialog(); renderPanel(true); }));
  }
  return out;
}
/* ================= places, panels, start ================= */
const PANELS = ['orders','shop','people','album'];
let place = 'farm';
let panel = null;          // the panel picked in the dock; null = looking at the place (phones)
let lastPanel = 'orders';  // what the side column shows on wide screens
const activePanel = () => wide.matches ? (panel || lastPanel) : panel;

function showPlace() {
  document.body.dataset.view = panel ? 'panel' : 'place';
  document.body.dataset.place = place;
  for (const p of PLACES) $('#pl-' + p).hidden = p !== place;
}
function setTab(t) {
  const isPanel = PANELS.includes(t);
  if (isPanel) panel = lastPanel = t;
  else {
    if (!PLACES.includes(t)) return;
    if (S.level < (LOCKS[t] || 1)) { sfx('no'); toast(PLACE_NAMES[t] + 'จะเปิดเมื่อถึงเลเวล ' + LOCKS[t], ART.g.lock); return; }
    const was = place;
    place = t;
    panel = null;
    if (place !== was) enterPlace(place, was);
  }
  // put down whatever was half done
  if (t !== 'farm') fertMode = false;
  if (t !== 'orchard') orchardFert = false;
  if (t !== 'house') roomSel = -1;
  // coming from elsewhere, the village starts at its overview
  if (!isPanel) townView = null;
  if (t !== 'snow' && (!isPanel || !wide.matches)) stopFishing();
  dragging = false;
  showPlace();
  riseNext = isPanel;
  renderPanel(true);
  riseNext = false;
  refresh();
  if (!wide.matches) window.scrollTo(0, 0);
}

function renderPanel(force) {
  const p = activePanel();
  for (const name of PANELS) $('#p-' + name).hidden = name !== p;
  if (p !== 'album') settleNew();
  for (const b of document.querySelectorAll('.dock button')) {
    const t = b.dataset.tab;
    // two groups: where you are (farm / elsewhere) and which list is open
    const on = PANELS.includes(t) ? t === p : (wide.matches || !panel) && (t === 'farm') === (place === 'farm');
    b.classList.toggle('on', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  if (!p) return;
  const sig = signature(p);
  if (!force && sig === panelSig) return;
  panelSig = sig;
  const root = $('#p-' + p);
  root.textContent = '';
  ({ orders:renderOrders, shop:renderShop, people:renderPeople, album:renderAlbum })[p](root);
  if (riseNext) { riseNext = false; rise(root); }
}
// the first screenful of a list slides up one card after another
let riseNext = false;
function rise(root) {
  if (reduced() || !root || !root.animate) return;
  const items = [...root.querySelectorAll(':scope > *, :scope .list > *, :scope .gear-grid > *, :scope .grid > *')].slice(0, 14);
  items.forEach((n, i) => {
    n.animate([{ opacity:0, translate:'0 14px' }, { opacity:1, translate:'0 0' }], { duration:340, delay:i * 38, easing:'ease-out', fill:'backwards' });
  });
}

function renderPlace(now) {
  if (panel && !wide.matches) return;
  if (place === 'map') updateMap(now);
  else if (place === 'orchard') updateOrchard(now);
  else if (place === 'forest') updateForest(now);
  else if (place === 'snow') updateSnow(now);
  else if (place === 'town') renderTown(now);
  else if (place === 'house') renderHouse();
  else if (place === 'mine') updateMine(now);
}
// arriving somewhere: the character shows up, a banner plays, the page fades in
function enterPlace(to, from) {
  if (HERO_BOARD[from]) heroLeave(from);
  if (ART.graph.nodes[to] && MAP_PLACES.includes(to)) mapAt = to;
  const sec = $('#pl-' + to);
  if (sec && !reduced()) { sec.classList.remove('enter'); void sec.offsetWidth; sec.classList.add('enter'); }
  if (INTROS[to]) playIntro(to);
  else $('#placeBanner').hidden = true;
  if (HERO_BOARD[to]) heroEnter(to);
}

/* ---- shown once to someone who already had a farm ---- */
let newsWanted = false, newsDone = false;
let newsFromV1 = false; // someone who has not seen the earlier additions either
let newsTown = false, newsMe = false, newsX5 = false; // what this player has not been told about yet
function queueNews() {
  if (newsWanted || newsDone) return;
  newsWanted = true;
  queueDialog(newsDialog);
}
function newsDialog() {
  const list = el('div', 'list');
  const profile = [
    [ART.frame[22], 'โปรไฟล์และแต่งตัว', 'ตั้งชื่อ เลือกรูป กรอบ ป้ายชื่อ และฉายา ปลดล็อกจากการเล่นหรือซื้อด้วยเหรียญ (ปุ่มรูปของคุณมุมซ้ายบน)'],
    [ART.people[24], 'เพื่อนบ้าน', 'ส่งของให้ชาวบ้านบ่อย ๆ จะสนิทกัน ทักทายวันละครั้ง และได้รูปของเขาไว้ใช้เป็นโปรไฟล์ (ในแท็บออเดอร์)'],
    [ART.ic.scroll, 'เมนูใหม่', 'ปุ่มเสียงและวิธีเล่นย้ายไปอยู่ในปุ่มเฟืองมุมขวาบน ส่วนสภาพอากาศอยู่บนรูปบ้าน'],
  ];
  const round5 = [
    [ART.ore[2], 'เหมืองแร่ (เลเวล ' + LOCKS.mine + ')', 'ตัวละครเดินไปทุบหินเก็บแร่ 5 ชนิด เอาไปอัปเกรดอุปกรณ์'],
    [ART.t.axe, 'อุปกรณ์ 6 ระดับ', 'ไม้ เหล็ก เงิน ทอง เพชร ตำนาน ใช้เหรียญ เลเวล และแร่ (ร้านค้า › อุปกรณ์)'],
    [ART.g.map, 'แผนที่ใหม่', 'ตัวละครเดินไปตามถนนทุกแห่ง และมีฉากเปิดของแต่ละที่'],
    [ART.g.coin, 'ปรับสมดุลรายได้', 'ราคาขาย ออเดอร์ และของฝากจากสัตว์ลดลง เพื่อให้มีเป้าหมายระยะยาว'],
  ];
  const round6 = [
    [ART.frame[22], 'กรอบโปรไฟล์ขยับได้', 'ไฟลุก สายฟ้า รุ้งหมุน ทองประกาย และอื่น ๆ พร้อมภาพปก 13 แบบที่มีเมฆ หิมะ ดาวเคลื่อนไหว'],
    [ART.pfx.spark, 'เอฟเฟกต์ลอยรอบรูป', 'ประกาย หัวใจ ใบไม้ หิมะ ประกายไฟ ฝนเหรียญ และออร่าสายรุ้ง'],
    [ART.g.coin, 'ของแต่งตัวราคาโหดขึ้น', 'ต้องถึงเลเวลก่อนจึงซื้อได้ ของเดิมที่เคยซื้อแล้วยังเป็นของคุณ'],
    [ART.ic.scroll, 'แอนิเมชันใหม่', 'หน้าเปิดเกม ตัวเลขเหรียญเด้ง กระดาษสีตอนเลเวลอัป และผีเสื้อในสวน'],
  ];
  const round7 = [
    [ART.ic.trophy, 'อันดับพิเศษรายสัปดาห์', 'แข่งแต้มทุกสัปดาห์ ท็อป 1-3 ได้กรอบแชมป์ขยับได้ ฉายา และเหรียญก้อนใหญ่ ท็อป 4-10 ได้กรอบท็อป 10 และมีรางวัลให้ทุกคนที่ร่วมแข่ง'],
    [ART.people[24], 'เพื่อนและแชท', 'ขอเป็นเพื่อน คุยส่วนตัว หรือเข้าห้องรวมชาวสวน แตะชื่อใครก็ได้เพื่อดูโปรไฟล์'],
    [ART.frame[22], 'แท็บชุมชนใหม่', 'อันดับ เพื่อน แชท และชาวบ้านอยู่ในที่เดียว ส่วนเพื่อนบ้านย้ายออกจากแท็บออเดอร์แล้ว'],
    [ART.ic.scroll, 'บัญชีผู้เล่น', 'เมนูเฟืองมุมขวาบนมีส่วนบัญชี ใช้ล็อกอินเมื่อเกมขึ้นเว็บจริง'],
  ];
  const village = [
    [ART.town.clock[1], 'หมู่บ้านของฉัน', 'ที่ใหม่บนแผนที่ ใช้เหรียญกับวัสดุจากป่าสร้างอาคาร 5 หลัง (เลเวล ' + LOCKS.town + ')'],
    [ART.dish[2], 'ร้านอาหาร', '18 เมนูจากผัก ผลไม้ ปลา และเห็ด'],
    [ART.town.ship, 'ท่าเรือ', 'ขนของลงเรือ รับค่าขนส่งก้อนใหญ่'],
    [ART.town.fountain[2], 'หอนาฬิกา น้ำพุ พิพิธภัณฑ์', 'หุ่นยนต์ทำงานนานขึ้น ผลผลิตเพิ่ม และมีของให้สะสม'],
  ];
  const earlier = [
    [ART.ic.scroll, 'ภารกิจและความสำเร็จ', 'มีภารกิจใหม่ทุกวัน และหุ่นยนต์ทำงานต่อแม้ปิดเว็บ'],
    [ART.fr[6], 'สวนผลไม้', 'ปลูกต้นไม้ครั้งเดียว เก็บผลได้เรื่อย ๆ (เลเวล ' + LOCKS.orchard + ')'],
    [ART.g.map, 'แผนที่ ป่า และหมู่บ้านหิมะ', 'เก็บเห็ด ตัดไม้ ตกปลา (เลเวล ' + LOCKS.forest + ' และ ' + LOCKS.snow + ')'],
    [ART.fu.sofa, 'แต่งในบ้าน', 'แตะบ้านหน้าฟาร์มเพื่อเข้าไปจัดเฟอร์นิเจอร์'],
  ];
  const items = [];
  if (newsFromV1) items.push(...earlier);
  if (newsTown || newsFromV1) items.push(...(newsFromV1 ? [village[0]] : village));
  if (newsMe) items.push(...profile);
  if (newsX5) items.push(...round5);
  if (S.x5.rev < 6) items.push(...round6);
  if (S.x5.rev < X5_REV) items.push(...round7);
  for (const [pic, title, text] of items) {
    const card = el('div', 'card'), body = el('div', 'grow');
    body.append(el('div', 'title', title), el('div', 'meta', text));
    card.append(img(pic, 'pic'), body);
    list.append(card);
  }
  const row = el('div', 'row center-row');
  const town = S.level >= LOCKS.town;
  if (newsMe || S.x5.rev < 6) row.append(btn('ไปแต่งโปรไฟล์', 'btn', () => { closeDialog(); bookView = 'dress'; setTab('album'); }));
  else if (S.x5.rev < X5_REV) row.append(btn('ไปดูชุมชน', 'btn', () => { closeDialog(); peopleTab = 'board'; setTab('people'); }));
  else row.append(btn(town ? 'ไปดูหมู่บ้าน' : 'เปิดแผนที่', 'btn', () => { closeDialog(); setTab(town ? 'town' : 'map'); }));
  row.append(btn('ไว้ทีหลัง', 'btn alt', closeDialog));
  openDialog('มีอะไรใหม่ในสวน', [list, row], () => { newsWanted = false; newsDone = true; newsFromV1 = newsTown = newsMe = newsX5 = false; if (S.x5.rev < X5_REV) { S.x5.rev = X5_REV; save(false); } });
}

/* ================= opening splash ================= */
// a short title card on a cold start: sprouts pop up, the name lands, then it lifts away
function splash(returning) {
  if (reduced() || !document.body.animate || window.__nosplash) return;
  const box = el('div', 'splash');
  box.setAttribute('aria-hidden', 'true');
  const sky = el('div', 'splash-sky'), ground = el('div', 'splash-ground');
  const row = el('div', 'splash-row');
  [0, 2, 4, 6, 8].forEach((k, i) => {
    const c = CROPS[Math.min(k, CROPS.length - 1)];
    const im = img(c.img);
    im.style.animationDelay = 0.25 + i * 0.12 + 's';
    row.append(im);
  });
  const title = el('h1', 'splash-title', 'สวนผักพิกเซล');
  const sub = el('p', 'splash-sub', returning ? 'ยินดีต้อนรับกลับ ' + (S.me && S.me.name ? S.me.name : '') : 'ปลูก เก็บ ขาย ตกแต่งสวนของตัวเอง');
  const bar = el('div', 'splash-bar'), fill = el('i');
  bar.append(fill);
  box.append(sky, ground, row, title, sub, bar);
  document.body.append(box);
  const ms = returning ? 1500 : 2300;
  fill.style.animationDuration = ms - 150 + 'ms';
  const done = () => {
    if (!box.isConnected) return;
    const a = box.animate([{ opacity:1, translate:'0 0' }, { opacity:0, translate:'0 -24px' }], { duration:420, easing:'ease-in', fill:'forwards' });
    a.onfinish = () => box.remove();
  };
  box.addEventListener('click', done);
  setTimeout(done, ms);
}

/* ================= start ================= */
function start(hot) {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { /* nothing readable saved here */ }
  const local = normalize(raw);
  const kept = hot && hot.S ? normalize(hot.S) : null;
  // written by the first version (also when this page was just updated in place)
  const legacy = kept ? hot.S.ext !== 2 : !!local && raw.ext !== 2;
  // saved before the village existed
  const noTown = kept ? !hot.S.town : !!local && !raw.town;
  // saved before the profile existed
  const noMe = kept ? !hot.S.me : !!local && !raw.me;
  // saved before tool tiers and the mine existed
  const noX5 = kept ? !hot.S.x5 : !!local && !raw.x5;
  S = kept || local || freshState();
  // an older tab may have saved over a farm that already had a village or a profile
  const backup = noTown && loadTownBackup();
  if (backup) carryTown(backup, S);
  const meBackup = noMe && loadMeBackup();
  if (meBackup) carryMe(meBackup, S);
  const x5Backup = noX5 && loadX5Backup();
  if (x5Backup) carryX5(x5Backup, S);
  const bootStamp = S.savedAt;
  const away = S.savedAt ? Date.now() - S.savedAt : 0;
  if (legacy) S.lastActive = S.savedAt;

  document.documentElement.style.setProperty('--lock', 'url("' + ART.g.lock + '")');
  for (const n of document.querySelectorAll('img[data-art]')) n.src = n.dataset.art.split('.').reduce((o, k) => o[k], ART);

  $('#seedBtn').addEventListener('click', seedDialog);
  $('#plantAll').addEventListener('click', () => {
    if (!S.up.trowel) { needTool('พลั่วหว่านเมล็ด'); return; }
    let n = 0;
    S.plots.forEach((pl, i) => { if (!pl && plant(i, S.sel, true)) n++; });
    if (n) { BRIDGE.triggerToolSwing && BRIDGE.triggerToolSwing('plantAll'); sfx('plant'); toast('หว่าน' + CROPS[S.sel].name + ' ' + n + ' แปลง', CROPS[S.sel].img); commit(); }
    else toast(S.plots.some(p => !p) ? 'เหรียญไม่พอซื้อเมล็ด' : 'ไม่มีแปลงว่าง');
  });
  $('#waterAll').addEventListener('click', () => {
    if (!S.up.hose) { needTool('สายยางรดน้ำ'); return; }
    let n = 0;
    S.plots.forEach((_, i) => { if (water(i)) n++; });
    if (n) { BRIDGE.triggerToolSwing && BRIDGE.triggerToolSwing('waterAll'); sfx('water'); bump('water', n); toast('รดน้ำแล้ว ' + n + ' แปลง', ART.w.drop); commit(); }
    else toast('ไม่มีแปลงที่ต้องรดน้ำ');
  });
  $('#harvestAll').addEventListener('click', () => {
    if (!S.up.wheelbarrow) { needTool('รถเข็นเก็บผัก'); return; }
    let n = 0;
    S.plots.forEach((_, i) => { n += harvest(i, true); });
    if (n) { BRIDGE.triggerToolSwing && BRIDGE.triggerToolSwing('harvestAll'); sfx('harvest'); toast('เก็บเกี่ยวได้ ' + n + ' ชิ้น', ART.t.wheelbarrow); commit(); }
    else toast('ยังไม่มีผักสุก');
  });
  $('#fertBtn').addEventListener('click', () => {
    if (!S.fert) { toast('ปุ๋ยหมดแล้ว ซื้อเพิ่มได้ในร้านค้า', ART.g.potion); shopView = 'land'; setTab('shop'); return; }
    fertMode = !fertMode;
    sfx('tap');
    refresh();
  });
  for (const b of document.querySelectorAll('.dock button')) b.addEventListener('click', () => { sfx('tap'); setTab(b.dataset.tab); });
  for (const b of document.querySelectorAll('.back[data-go]')) b.addEventListener('click', () => { sfx('tap'); setTab(b.dataset.go); });
  $('#houseBtn').addEventListener('click', () => { sfx('tap'); setTab('house'); });
  $('#barnBtn').addEventListener('click', () => { shopView = 'sell'; setTab('shop'); });
  $('#shopBtn').addEventListener('click', () => { shopView = 'gear'; setTab('shop'); });
  $('#chestBtn').addEventListener('click', dailyDialog);
  $('#robotBtn').addEventListener('click', () => {
    S.robotOn = !S.robotOn;
    toast(S.robotOn ? 'หุ่นยนต์เริ่มทำงาน' : 'หุ่นยนต์พักก่อน', ART.robot[3]);
    commit();
  });
  $('#missionBtn').addEventListener('click', () => { sfx('tap'); bookView = 'missions'; setTab('album'); });
  $('#pickAll').addEventListener('click', pickAllTrees);
  $('#forageAll').addEventListener('click', forageAll);
  $('#mineAll').addEventListener('click', mineAll);
  $('#mineGear').addEventListener('click', () => { shopView = 'gear'; setTab('shop'); });
  $('#orchardFertBtn').addEventListener('click', () => {
    if (!S.fert) { toast('ปุ๋ยหมดแล้ว ซื้อเพิ่มได้ในร้านค้า', ART.g.potion); shopView = 'land'; setTab('shop'); return; }
    orchardFert = !orchardFert;
    sfx('tap');
    refresh();
  });
  $('#townBack').addEventListener('click', townBackTap);
  $('#castBtn').addEventListener('click', cast);
  $('#hole').addEventListener('click', cast);
  $('#buyBait').addEventListener('click', buyBait);
  $('#helpBtn').addEventListener('click', () => { sfx('tap'); helpDialog(); });
  $('#meBtn').addEventListener('click', () => { sfx('tap'); bookView = 'dress'; setTab('album'); });
  $('#sheetClose').addEventListener('click', closeDialog);
  overlay.addEventListener('click', e => { if (e.target === overlay) closeDialog(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDialog(); });
  wide.addEventListener('change', () => { showPlace(); renderPanel(true); refresh(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      const now = Date.now();
      if (now - S.lastActive < 30000) S.lastActive = now;
      stopFishing();
      saveLocal();
      flushCloud(true);
    } else resumeCloud();
  });

  if (hot && PLACES.includes(hot.place) && S.level >= (LOCKS[hot.place] || 1)) place = hot.place;
  if (hot && PANELS.includes(hot.panel)) panel = lastPanel = hot.panel;
  if (hot && BUILDING[hot.townView]) townView = hot.townView;

  // what the helper robot got done since the page was last open
  ensureMissions();
  const now = Date.now();
  if (S.lastActive) robotCatchUp(S.lastActive, now);
  S.lastActive = now;
  if (awayLog) save(); else saveLocal();

  rebuild();
  const showTown = (legacy || noTown) && !backup, showMe = noMe && !meBackup, showX5 = noX5 && !x5Backup;
  if ((showTown || showMe || showX5) && bootStamp > 0) { newsFromV1 = legacy; newsTown = showTown; newsMe = showMe; newsX5 = showX5; queueNews(); }
  else if (S.x5.rev < X5_REV && bootStamp > 0) queueNews();
  if (checkCosmetics(true)) saveLocal();
  const waiting = S.plots.filter(p => ripe(p, Date.now())).length;
  if (!kept && !legacy && away > 60000 && waiting && !awayLog) toast('ยินดีต้อนรับกลับ มีผักสุกรออยู่ ' + waiting + ' แปลง', ART.v.sack);
  setInterval(tick, 250);
  if (!kept) splash(bootStamp > 0);
  if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => ({ S, place, panel, townView }));
  if (NET_ON && acct && !farmOwner()) setFarmOwner(acct.id);
  initCloud(bootStamp);
  if (BRIDGE.onWs) {
    BRIDGE.onWs('presence:update', () => socDirty('friends', 'chats'));
    BRIDGE.onWs('friend:request', (ev) => {
      socDirty('friends');
      toast((ev && ev.from && ev.from.look ? ev.from.look.name : 'ผู้เล่น') + ' ส่งคำขอเป็นเพื่อน!', ART.ic.scroll);
    });
    BRIDGE.onWs('friend:accepted', (ev) => {
      socDirty('friends');
      toast((ev && ev.by && ev.by.look ? ev.by.look.name : 'เพื่อน') + ' ตอบรับคำขอเป็นเพื่อนแล้ว!', ART.ic.trophy);
    });
    BRIDGE.onWs('friend:watered', (ev) => {
      if (!ev) return;
      S.coins += Number(ev.coins) || 0;
      S.fert += Number(ev.fert) || 0;
      toast((ev.fromName || 'เพื่อน') + ' มาช่วยรดน้ำฟาร์ม! +' + (ev.coins || 0) + ' เหรียญ, ปุ๋ย +' + (ev.fert || 0), ART.w.drop);
      commit();
    });
    BRIDGE.onWs('market:sold', (ev) => {
      if (!ev) return;
      S.coins += Number(ev.coins) || 0;
      toast('ขาย ' + (ev.itemName || 'สินค้า') + ' x' + (ev.qty || 1) + ' ได้ ' + fmt(ev.coins || 0) + ' เหรียญ!', ART.g.coin);
      BRIDGE.invalidateSocial && BRIDGE.invalidateSocial('market');
      commit();
    });
    BRIDGE.onWs('market:update', () => {
      BRIDGE.invalidateSocial && BRIDGE.invalidateSocial('market');
      if (activePanel() === 'people' && peopleTab === 'market') renderPanel(true);
    });
    BRIDGE.onWs('coop:progress', () => {
      BRIDGE.invalidateSocial && BRIDGE.invalidateSocial('coop');
      if (activePanel() === 'people' && peopleTab === 'coop') renderPanel(true);
    });
    BRIDGE.onWs('contest:update', () => {
      BRIDGE.invalidateSocial && BRIDGE.invalidateSocial('contest');
      if (activePanel() === 'people' && peopleTab === 'coop') renderPanel(true);
    });
    BRIDGE.onWs('guild:update', () => {
      BRIDGE.invalidateSocial && BRIDGE.invalidateSocial('guild');
      if (activePanel() === 'people' && peopleTab === 'guild') renderPanel(true);
    });
  }
  call('GET', '/auth/session').then(s => {
    if (s && s.authenticated && !acct) {
      setAcct({ token: s.token, id: s.id, user: s.user });
      socReset();
      serverFarmAttach();
    }
  }).catch(() => {});
}
function needTool(name) {
  sfx('no');
  toast('ซื้อ' + name + 'ในร้านค้าก่อนนะ', ART.g.lock);
}

start({});
}
