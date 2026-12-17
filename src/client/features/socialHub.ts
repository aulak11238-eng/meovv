import { decoratePetElement } from './animations.js';

export interface SocialBridge {
  api: (method: string, path: string, body?: unknown) => Promise<any>;
  art: Record<string, any>;
  crops: { id: number; name: string; img: string }[];
  animals: { name: string; img: string }[];
  getState: () => any;
  commit: () => void;
  toast: (msg: string, icon?: string) => void;
  sfx: (name: string) => void;
  openDialog: (title: string, nodes: HTMLElement[], cleanup?: () => void) => void;
  closeDialog: () => void;
  addSeasonPts: (pts: number) => void;
  refreshPanel: () => void;
  isConnected: () => boolean;
  openChatRoom?: (room: string, look: any) => void;
  wsJoin?: (room: string) => void;
}

/* ---------- LiveOps Event State & Cache ---------- */
export interface LiveOpsState {
  id: string;
  name: string;
  description: string;
  seasonTheme: 'summer' | 'rainy' | 'winter';
  seasonLabel: string;
  coinMult: number;
  xpMult: number;
  mutationBonus: number;
  endsAt: number;
}

let liveOpsCache: { at: number; event: LiveOpsState | null } = { at: 0, event: null };
let myGuildBuffPct = 0;
let myGuildId = 0;

export function getLiveOpsCached(): LiveOpsState | null {
  return liveOpsCache.event;
}

export function getMyGuildBuffPct(): number {
  return myGuildBuffPct;
}

export async function fetchLiveOpsEvent(): Promise<LiveOpsState | null> {
  if (liveOpsCache.event && Date.now() - liveOpsCache.at < 120000) {
    return liveOpsCache.event;
  }
  try {
    const res = await fetch('/api/events/current');
    if (res.ok) {
      const data = await res.json();
      if (data && data.event) {
        liveOpsCache = { at: Date.now(), event: data.event };
        return data.event;
      }
    }
  } catch {
    // Offline fallback
  }
  return liveOpsCache.event;
}

export function renderLiveOpsBanner(container: HTMLElement, art: Record<string, any>) {
  const ev = liveOpsCache.event;
  if (!ev) return;
  const box = document.createElement('div');
  box.className = 'liveops-banner';
  const im = document.createElement('img');
  im.src =
    ev.seasonTheme === 'rainy'
      ? art.w?.rain || art.g?.gem || ''
      : ev.seasonTheme === 'winter'
        ? art.fish?.[3] || art.g?.gem || ''
        : art.w?.sunny || art.g?.gem || '';
  im.alt = ev.seasonLabel;

  const body = document.createElement('div');
  body.className = 'grow';
  const t = document.createElement('div');
  t.className = 'title';
  t.textContent = `${ev.seasonLabel} · ${ev.name}`;
  const m = document.createElement('div');
  m.className = 'meta';
  m.textContent = ev.description + (myGuildBuffPct ? ` · บัฟสมาคม +${myGuildBuffPct}%` : '');
  body.append(t, m);
  box.append(im, body);
  container.append(box);
}

/* ---------- Inventory Key Helpers Matching legacyGame.js ---------- */
function itemSprite(art: Record<string, any>, itemKey: string): string {
  const [group, idxStr] = itemKey.split(':');
  const idx = Number(idxStr) || 0;
  if (group === 'veg') return art.veg?.[idx] || art.veg?.[0] || '';
  if (group === 'fr') return art.fr?.[idx] || art.fr?.[0] || '';
  if (group === 'fish') return art.fish?.[idx] || art.fish?.[0] || '';
  if (group === 'ore') return art.ore?.[idx] || art.ore?.[0] || '';
  if (group === 'dish') return art.dish?.[idx] || art.dish?.[0] || '';
  return art.g?.coin || '';
}

function toInvKey(itemKey: string): string | null {
  const [group, idxStr] = itemKey.split(':');
  const idx = Number(idxStr) || 0;
  if (group === 'veg') return String(idx);
  if (group === 'fr') return 'f' + idx;
  if (group === 'fish') return 'x' + idx;
  if (group === 'dish') return 'd' + idx;
  return null;
}

function creditBoughtItem(S: any, itemKey: string, qty: number) {
  const [group, idxStr] = itemKey.split(':');
  const idx = Number(idxStr) || 0;
  if (group === 'ore' && Array.isArray(S.x5?.ore)) {
    S.x5.ore[idx] = (S.x5.ore[idx] || 0) + qty;
    return;
  }
  const invKey = toInvKey(itemKey);
  if (invKey && S.inv) {
    S.inv[invKey] = (S.inv[invKey] || 0) + qty;
  }
}

function deductOwnedItem(S: any, itemKey: string, qty: number): boolean {
  const [group, idxStr] = itemKey.split(':');
  const idx = Number(idxStr) || 0;
  if (group === 'ore' && Array.isArray(S.x5?.ore)) {
    if ((S.x5.ore[idx] || 0) < qty) return false;
    S.x5.ore[idx] -= qty;
    return true;
  }
  const invKey = toInvKey(itemKey);
  if (invKey && S.inv) {
    if ((S.inv[invKey] || 0) < qty) return false;
    S.inv[invKey] -= qty;
    if (S.inv[invKey] <= 0) delete S.inv[invKey];
    return true;
  }
  return false;
}

function ownedQty(S: any, itemKey: string): number {
  const [group, idxStr] = itemKey.split(':');
  const idx = Number(idxStr) || 0;
  if (group === 'ore') return S.x5?.ore?.[idx] || 0;
  const invKey = toInvKey(itemKey);
  return invKey ? S.inv?.[invKey] || 0 : 0;
}

/* ---------- Visit Friend Farm Dialog ---------- */
export async function openVisitFarmDialog(friendId: string, b: SocialBridge) {
  const wait = document.createElement('p');
  wait.className = 'sub soc-wait';
  wait.textContent = 'กำลังเดินทางไปฟาร์มของเพื่อน…';
  b.openDialog('เยี่ยมฟาร์มเพื่อน', [wait]);

  let data: any;
  try {
    data = await b.api('GET', '/farm/visit/' + encodeURIComponent(friendId));
  } catch (e: any) {
    const err = document.createElement('div');
    err.className = 'empty';
    err.textContent = e?.message || 'ไม่สามารถเยี่ยมฟาร์มได้';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'btn alt';
    close.textContent = 'ปิด';
    close.addEventListener('click', b.closeDialog);
    b.openDialog('เยี่ยมฟาร์มเพื่อน', [err, close]);
    return;
  }

  const wrap = document.createElement('div');
  wrap.className = 'visit-farm-box';

  const name = data.profile?.look?.name || 'เพื่อนบ้าน';
  const weatherLabels: Record<string, string> = {
    sunny: 'แดดดี',
    cloudy: 'เมฆครึ้ม',
    rain: 'ฝนตก',
    storm: 'พายุฝน',
  };
  const info = document.createElement('p');
  info.className = 'sub';
  info.textContent = `ฟาร์มของ ${name} (เลเวล ${data.profile?.level || 1}) · สภาพอากาศ: ${
    weatherLabels[data.farm?.weather] || 'แดดดี'
  } · ช่วยรดน้ำได้อีก ${Math.max(0, (data.maxHelpsPerDay || 3) - (data.helpsToday || 0))} ครั้งวันนี้`;
  wrap.append(info);

  const grid = document.createElement('div');
  grid.className = 'visit-grid';
  const now = Date.now();
  const plots: any[] = data.farm?.plots || [];
  for (const pl of plots) {
    const cell = document.createElement('div');
    cell.className = 'visit-plot';
    if (pl) {
      const f = Math.min(1, ((pl.p || 0) + (now - (pl.t || now))) / (pl.g || 10000));
      const ripe = f >= 1;
      if (ripe) cell.classList.add('ripe');
      if (pl.m) cell.classList.add('mutated');
      const im = document.createElement('img');
      const crop = b.crops[pl.c];
      im.src = f < 0.4 ? b.art.v?.grass1 || '' : crop?.img || b.art.v?.grass1 || '';
      im.alt = crop?.name || 'ผัก';
      cell.title = `${crop?.name || 'ผัก'}${ripe ? ' (สุกแล้ว)' : pl.w ? ' (รดน้ำแล้ว)' : ' (ต้องการน้ำ)'}${pl.m ? ' ★กลายพันธุ์' : ''}`;
      cell.append(im);
      if (!pl.w && !ripe) {
        const drop = document.createElement('img');
        drop.src = b.art.w?.drop || '';
        drop.className = 'v-drop';
        drop.alt = 'ยังไม่ได้รดน้ำ';
        cell.append(drop);
      }
    }
    grid.append(cell);
  }
  wrap.append(grid);

  const petIds: number[] = data.farm?.pets || [];
  if (petIds.length) {
    const petsBox = document.createElement('div');
    petsBox.className = 'visit-pets';
    for (const pid of petIds) {
      const ani = b.animals[pid];
      if (!ani) continue;
      const pill = document.createElement('span');
      pill.className = 'visit-pet-pill';
      const im = document.createElement('img');
      im.src = ani.img;
      im.alt = ani.name;
      decoratePetElement(pill, ani.name);
      pill.append(im, document.createTextNode(ani.name));
      petsBox.append(pill);
    }
    wrap.append(petsBox);
  }

  if (data.isFriend && String(friendId) !== String(data.me)) {
    const rem = Math.max(0, (data.maxHelpsPerDay || 3) - (data.helpsToday || 0));
    const helpBtn = document.createElement('button');
    helpBtn.type = 'button';
    helpBtn.className = 'btn';
    helpBtn.disabled = rem <= 0;
    helpBtn.textContent =
      rem > 0 ? `ช่วยรดน้ำแปลงผักเพื่อน (+45 เหรียญ & โอกาสกลายพันธุ์)` : 'วันนี้ช่วยรดน้ำเพื่อนคนนี้ครบ 3 ครั้งแล้ว';
    helpBtn.addEventListener('click', async () => {
      helpBtn.disabled = true;
      try {
        const res = await b.api('POST', '/farm/visit/' + encodeURIComponent(friendId) + '/help', {});
        const S = b.getState();
        S.coins += res.rewardCoins || 45;
        b.addSeasonPts(res.rewardPts || 5);
        b.sfx('water');
        b.toast(`ช่วยรดน้ำฟาร์มของ ${name} แล้ว! ได้รับ ${res.rewardCoins} เหรียญ`, b.art.w?.drop);
        b.commit();
        openVisitFarmDialog(friendId, b);
      } catch (e: any) {
        b.sfx('no');
        b.toast(e?.message || 'ช่วยรดน้ำไม่สำเร็จ');
        helpBtn.disabled = false;
      }
    });
    wrap.append(helpBtn);
  }

  const listings: any[] = data.listings || [];
  if (listings.length) {
    const h = document.createElement('h3');
    h.textContent = 'แผงขายของหน้าฟาร์ม';
    wrap.append(h);
    for (const item of listings) {
      const card = document.createElement('div');
      card.className = 'card';
      const im = document.createElement('img');
      im.src = itemSprite(b.art, item.item_key);
      im.className = 'pic';
      const body = document.createElement('div');
      body.className = 'grow';
      const t = document.createElement('div');
      t.className = 'title';
      t.textContent = `${item.item_name} x${item.qty}`;
      const meta = document.createElement('div');
      meta.className = 'meta';
      meta.textContent = `ราคา ${item.price.toLocaleString()} เหรียญ`;
      body.append(t, meta);
      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = 'btn small';
      buyBtn.textContent = 'ซื้อ';
      buyBtn.addEventListener('click', async () => {
        const S = b.getState();
        if (S.coins < item.price) {
          b.sfx('no');
          b.toast('เหรียญไม่พอ');
          return;
        }
        buyBtn.disabled = true;
        try {
          const res = await b.api('POST', `/market/${item.id}/buy`, {});
          S.coins -= res.item.price;
          creditBoughtItem(S, res.item.itemKey, res.item.qty);
          b.sfx('coin');
          b.toast(`ซื้อ ${res.item.itemName} x${res.item.qty} แล้ว!`, itemSprite(b.art, res.item.itemKey));
          b.commit();
          openVisitFarmDialog(friendId, b);
        } catch (e: any) {
          b.sfx('no');
          b.toast(e?.message || 'ซื้อไม่สำเร็จ');
          buyBtn.disabled = false;
        }
      });
      card.append(im, body, buyBtn);
      wrap.append(card);
    }
  }

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'btn alt';
  close.textContent = 'กลับฟาร์มของฉัน';
  close.addEventListener('click', b.closeDialog);
  wrap.append(close);

  b.openDialog(`ฟาร์มของ ${name}`, [wrap]);
}

/* ---------- Caches ---------- */
let marketCache: { at: number; data: any } | null = null;
let coopCache: { at: number; data: any } | null = null;
let contestCache: { at: number; data: any } | null = null;
let guildCache: { at: number; data: any } | null = null;

export function invalidateMarketCoopCache(which?: 'market' | 'coop' | 'contest' | 'guild') {
  if (!which || which === 'market') marketCache = null;
  if (!which || which === 'coop') coopCache = null;
  if (!which || which === 'contest') contestCache = null;
  if (!which || which === 'guild') guildCache = null;
}

/* ---------- Community Market Tab ---------- */
export function renderMarketTab(root: HTMLElement, b: SocialBridge) {
  const wsPill = document.createElement('div');
  wsPill.className = 'ws-pill' + (b.isConnected() ? ' on' : '');
  wsPill.innerHTML = '<i></i>';
  wsPill.append(document.createTextNode(b.isConnected() ? 'อัปเดตตลาดแบบเรียลไทม์' : 'กำลังเชื่อมต่อเรียลไทม์…'));
  root.append(wsPill);

  if (!marketCache || Date.now() - marketCache.at > 15000) {
    const loading = document.createElement('p');
    loading.className = 'sub soc-wait';
    loading.textContent = 'กำลังโหลดแผงตลาดชุมชน…';
    root.append(loading);
    b.api('GET', '/market')
      .then((d) => {
        marketCache = { at: Date.now(), data: d };
        b.refreshPanel();
      })
      .catch(() => {
        loading.textContent = 'โหลดตลาดไม่สำเร็จ';
      });
    if (!marketCache) return;
  }

  const { catalog = [], listings = [] } = marketCache.data;
  const S = b.getState();

  const form = document.createElement('div');
  form.className = 'market-form';
  const select = document.createElement('select');
  for (const item of catalog) {
    const opt = document.createElement('option');
    opt.value = item.key;
    const have = ownedQty(S, item.key);
    opt.textContent = `${item.name} (มี ${have}) · ${item.minPrice}-${item.maxPrice}/ชิ้น`;
    select.append(opt);
  }
  const qtyInput = document.createElement('input');
  qtyInput.type = 'number';
  qtyInput.min = '1';
  qtyInput.max = '20';
  qtyInput.value = '1';
  qtyInput.style.width = '72px';

  const priceInput = document.createElement('input');
  priceInput.type = 'number';
  priceInput.min = '5';
  priceInput.max = '50000';
  priceInput.value = String((catalog[0]?.minPrice || 10) * 2);
  priceInput.placeholder = 'ราคารวม';

  const syncDefaults = () => {
    const spec = catalog.find((c: any) => c.key === select.value);
    if (!spec) return;
    const q = Math.max(1, Math.min(20, Number(qtyInput.value) || 1));
    priceInput.value = String(Math.round(((spec.minPrice + spec.maxPrice) / 2) * q));
  };
  select.addEventListener('change', syncDefaults);
  qtyInput.addEventListener('change', syncDefaults);

  const listBtn = document.createElement('button');
  listBtn.type = 'button';
  listBtn.className = 'btn small';
  listBtn.textContent = 'วางขาย';
  listBtn.addEventListener('click', async () => {
    const key = select.value;
    const qty = Math.max(1, Math.min(20, Math.floor(Number(qtyInput.value) || 1)));
    const price = Math.floor(Number(priceInput.value) || 0);
    if (ownedQty(S, key) < qty) {
      b.sfx('no');
      b.toast('ของในคลังไม่พอวางขาย');
      return;
    }
    listBtn.disabled = true;
    try {
      await b.api('POST', '/market/list', { itemKey: key, qty, price });
      deductOwnedItem(S, key, qty);
      b.sfx('coin');
      b.toast('วางขายในตลาดชุมชนแล้ว!', itemSprite(b.art, key));
      invalidateMarketCoopCache('market');
      b.commit();
      b.refreshPanel();
    } catch (e: any) {
      b.sfx('no');
      b.toast(e?.message || 'วางขายไม่สำเร็จ');
      listBtn.disabled = false;
    }
  });

  form.append(select, qtyInput, priceInput, listBtn);
  root.append(form);

  if (!listings.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'ยังไม่มีผู้เล่นวางขายสินค้า ลองวางขายของชิ้นแรกเลย!';
    root.append(empty);
    return;
  }

  const listEl = document.createElement('div');
  listEl.className = 'list';
  for (const row of listings) {
    const card = document.createElement('div');
    card.className = 'card';
    const im = document.createElement('img');
    im.src = itemSprite(b.art, row.itemKey);
    im.className = 'pic';
    const body = document.createElement('div');
    body.className = 'grow';
    const title = document.createElement('div');
    title.className = 'title';
    title.textContent = `${row.itemName} x${row.qty}`;
    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.textContent = `ผู้ขาย: ${row.seller?.look?.name || 'เพื่อนบ้าน'} · ${row.price.toLocaleString()} เหรียญ`;
    body.append(title, meta);

    const action = document.createElement('button');
    action.type = 'button';
    if (row.mine) {
      action.className = 'btn alt small';
      action.textContent = 'ยกเลิก';
      action.addEventListener('click', async () => {
        action.disabled = true;
        try {
          await b.api('DELETE', '/market/' + row.id);
          creditBoughtItem(S, row.itemKey, row.qty);
          b.toast('นำสินค้ากลับเข้าคลังแล้ว');
          invalidateMarketCoopCache('market');
          b.commit();
          b.refreshPanel();
        } catch (e: any) {
          b.toast(e?.message || 'ยกเลิกไม่สำเร็จ');
          action.disabled = false;
        }
      });
    } else {
      action.className = 'btn small';
      action.textContent = 'ซื้อ';
      action.addEventListener('click', async () => {
        if (S.coins < row.price) {
          b.sfx('no');
          b.toast('เหรียญไม่พอ');
          return;
        }
        action.disabled = true;
        try {
          const res = await b.api('POST', `/market/${row.id}/buy`, {});
          S.coins -= res.item.price;
          creditBoughtItem(S, res.item.itemKey, res.item.qty);
          b.sfx('coin');
          b.toast(`ซื้อ ${res.item.itemName} x${res.item.qty} แล้ว!`, itemSprite(b.art, res.item.itemKey));
          invalidateMarketCoopCache('market');
          b.commit();
          b.refreshPanel();
        } catch (e: any) {
          b.sfx('no');
          b.toast(e?.message || 'ซื้อไม่สำเร็จ');
          invalidateMarketCoopCache('market');
          b.refreshPanel();
        }
      });
    }
    card.append(im, body, action);
    listEl.append(card);
  }
  root.append(listEl);
}

/* ---------- Co-op Village + Weekly Farm Contest Tab ---------- */
export function renderCoopTab(root: HTMLElement, b: SocialBridge) {
  if (!coopCache || Date.now() - coopCache.at > 15000) {
    const loading = document.createElement('p');
    loading.className = 'sub soc-wait';
    loading.textContent = 'กำลังโหลดภารกิจหมู่บ้าน…';
    root.append(loading);
    b.api('GET', '/coop')
      .then((d) => {
        coopCache = { at: Date.now(), data: d };
        b.refreshPanel();
      })
      .catch(() => {
        loading.textContent = 'โหลดภารกิจไม่สำเร็จ';
      });
    if (!coopCache) return;
  }

  const d = coopCache.data;
  const S = b.getState();
  const pct = Math.min(100, Math.round((d.total / Math.max(1, d.target)) * 100));

  const card = document.createElement('div');
  card.className = 'coop-card';
  const title = document.createElement('div');
  title.className = 'title';
  title.textContent = `ภารกิจหมู่บ้านฤดูกาลที่ ${d.season?.no || 1}: ส่งผักขึ้นเรือร่วมกัน`;
  const meta = document.createElement('div');
  meta.className = 'meta';
  meta.textContent = `ความคืบหน้า ${d.total.toLocaleString()} / ${d.target.toLocaleString()} ชิ้น (${pct}%) · คุณส่งแล้ว ${d.myContribution} ชิ้น`;

  const bar = document.createElement('div');
  bar.className = 'coop-bar';
  const fill = document.createElement('i');
  fill.style.width = `${pct}%`;
  bar.append(fill);

  const rewardText = document.createElement('p');
  rewardText.className = 'sub';
  rewardText.textContent = `เมื่อครบเป้า ทุกคนที่ร่วมส่งอย่างน้อย 1 ชิ้น รับ ${d.rewardCoins.toLocaleString()} เหรียญ + ปุ๋ย ${d.rewardFert} ขวด`;

  const totalVeg = Object.entries(S.inv || {})
    .filter(([k]) => /^\d+$/.test(k))
    .reduce((acc, [, v]) => acc + (Number(v) || 0), 0);
  const actions = document.createElement('div');
  actions.className = 'row';

  const send5 = document.createElement('button');
  send5.type = 'button';
  send5.className = 'btn small';
  send5.disabled = totalVeg < 5;
  send5.textContent = `ส่งผัก 5 ชิ้น (คลังมี ${totalVeg})`;
  send5.addEventListener('click', async () => {
    let left = 5;
    for (const k of Object.keys(S.inv || {})) {
      if (!/^\d+$/.test(k)) continue;
      if (left <= 0) break;
      const take = Math.min(left, S.inv[k] || 0);
      S.inv[k] -= take;
      if (S.inv[k] <= 0) delete S.inv[k];
      left -= take;
    }
    if (left > 0) return;
    send5.disabled = true;
    try {
      const res = await b.api('POST', '/coop/contribute', { amount: 5 });
      b.addSeasonPts(res.seasonPtsEarned || 20);
      coopCache = { at: Date.now(), data: res.summary };
      b.sfx('coin');
      b.toast(`ส่งผักเข้าคลังหมู่บ้าน 5 ชิ้น (+${res.seasonPtsEarned} แต้มฤดูกาล)`, b.art.ic?.trophy);
      b.commit();
      b.refreshPanel();
    } catch (e: any) {
      b.sfx('no');
      b.toast(e?.message || 'ส่งไม่สำเร็จ');
      send5.disabled = false;
    }
  });
  actions.append(send5);

  if (d.total >= d.target && d.myContribution > 0 && !d.claimed) {
    const claimBtn = document.createElement('button');
    claimBtn.type = 'button';
    claimBtn.className = 'btn';
    claimBtn.textContent = 'รับรางวัลหมู่บ้าน!';
    claimBtn.addEventListener('click', async () => {
      claimBtn.disabled = true;
      try {
        const res = await b.api('POST', '/coop/claim', {});
        S.coins += res.reward.coins;
        S.fert += res.reward.fert;
        b.sfx('level');
        b.toast(`รับรางวัลหมู่บ้าน ${res.reward.coins.toLocaleString()} เหรียญ + ปุ๋ย ${res.reward.fert}!`, b.art.ic?.trophy);
        invalidateMarketCoopCache('coop');
        b.commit();
        b.refreshPanel();
      } catch (e: any) {
        b.sfx('no');
        b.toast(e?.message || 'รับรางวัลไม่สำเร็จ');
        claimBtn.disabled = false;
      }
    });
    actions.append(claimBtn);
  }

  card.append(title, meta, bar, rewardText, actions);
  root.append(card);

  // Weekly Farm Contest Section right below Village Co-op
  renderContestSection(root, b);
}

function renderContestSection(root: HTMLElement, b: SocialBridge) {
  const head = document.createElement('h3');
  head.style.marginTop = '12px';
  head.textContent = 'ประกวดสวนสวยประจำสัปดาห์';
  root.append(head);

  if (!contestCache || Date.now() - contestCache.at > 15000) {
    const p = document.createElement('p');
    p.className = 'sub';
    p.textContent = 'กำลังโหลดอันดับประกวดฟาร์ม…';
    root.append(p);
    b.api('GET', '/contest')
      .then((d) => {
        contestCache = { at: Date.now(), data: d };
        b.refreshPanel();
      })
      .catch(() => {
        p.textContent = 'โหลดประกวดฟาร์มไม่สำเร็จ';
      });
    if (!contestCache) return;
  }

  const cData = contestCache.data;
  const form = document.createElement('div');
  form.className = 'row';
  form.style.marginBottom = '8px';
  const tagInput = document.createElement('input');
  tagInput.type = 'text';
  tagInput.className = 'name-input';
  tagInput.maxLength = 50;
  tagInput.style.flex = '1';
  tagInput.style.margin = '0';
  tagInput.placeholder = 'คำโปรยฟาร์มของคุณ…';
  tagInput.value = cData.myEntry?.snapshot?.tagline || 'สวนผักพิกเซลแสนอบอุ่น';

  const enterBtn = document.createElement('button');
  enterBtn.type = 'button';
  enterBtn.className = 'btn small';
  enterBtn.textContent = cData.myEntry ? 'อัปเดตฟาร์มประกวด' : 'ส่งฟาร์มเข้าประกวด';
  enterBtn.addEventListener('click', async () => {
    enterBtn.disabled = true;
    try {
      await b.api('POST', '/contest/enter', { tagline: tagInput.value });
      b.sfx('coin');
      b.toast('ส่งฟาร์มเข้าประกวดสัปดาห์นี้แล้ว!', b.art.ic?.trophy);
      invalidateMarketCoopCache('contest');
      b.refreshPanel();
    } catch (e: any) {
      b.sfx('no');
      b.toast(e?.message || 'ส่งเข้าประกวดไม่สำเร็จ');
      enterBtn.disabled = false;
    }
  });
  form.append(tagInput, enterBtn);
  root.append(form);

  if (!cData.entries?.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'ยังไม่มีผู้เข้าประกวดสัปดาห์นี้ ลองส่งฟาร์มของคุณเป็นคนแรก!';
    root.append(empty);
    return;
  }

  const list = document.createElement('div');
  list.className = 'list';
  for (const e of cData.entries.slice(0, 12)) {
    const card = document.createElement('div');
    card.className = 'card';
    const body = document.createElement('div');
    body.className = 'grow';
    const t = document.createElement('div');
    t.className = 'title';
    t.textContent = `#${e.rank} ${e.profile.look.name} (${e.totalPoints} คะแนน)`;
    const m = document.createElement('div');
    m.className = 'meta';
    m.textContent = `${e.snapshot.tagline || ''} · บ้าน Lv.${e.snapshot.house + 1} · สัตว์ ${e.snapshot.petsCount} · โหวต ${e.votes}`;
    body.append(t, m);

    const actions = document.createElement('div');
    actions.className = 'row';
    const visitBtn = document.createElement('button');
    visitBtn.type = 'button';
    visitBtn.className = 'btn alt small';
    visitBtn.textContent = 'ชม';
    visitBtn.addEventListener('click', () => openVisitFarmDialog(e.userId, b));
    actions.append(visitBtn);

    if (!e.mine) {
      const voteBtn = document.createElement('button');
      voteBtn.type = 'button';
      voteBtn.className = 'btn small';
      voteBtn.disabled = !!e.voted;
      voteBtn.textContent = e.voted ? 'โหวตแล้ว' : 'โหวต +30';
      voteBtn.addEventListener('click', async () => {
        voteBtn.disabled = true;
        try {
          const res = await b.api('POST', '/contest/vote', { targetId: Number(e.userId) });
          const S = b.getState();
          S.coins += res.rewardCoins || 30;
          b.addSeasonPts(res.rewardPts || 8);
          b.sfx('coin');
          b.toast(`โหวตให้ ${e.profile.look.name} แล้ว! (+${res.rewardCoins} เหรียญ)`, b.art.ic?.trophy);
          invalidateMarketCoopCache('contest');
          b.commit();
          b.refreshPanel();
        } catch (err: any) {
          b.sfx('no');
          b.toast(err?.message || 'โหวตไม่สำเร็จ');
          voteBtn.disabled = false;
        }
      });
      actions.append(voteBtn);
    }

    card.append(body, actions);
    list.append(card);
  }
  root.append(list);
}

/* ---------- Co-op Guilds Tab ---------- */
export function renderGuildsTab(root: HTMLElement, b: SocialBridge) {
  if (!guildCache || Date.now() - guildCache.at > 15000) {
    const loading = document.createElement('p');
    loading.className = 'sub soc-wait';
    loading.textContent = 'กำลังโหลดข้อมูลสมาคมชาวสวน…';
    root.append(loading);
    b.api('GET', '/guilds')
      .then((d) => {
        guildCache = { at: Date.now(), data: d };
        myGuildBuffPct = d?.myGuild?.buffPct || 0;
        myGuildId = d?.myGuild?.id || 0;
        if (myGuildId && b.wsJoin) b.wsJoin(`guild:${myGuildId}`);
        b.refreshPanel();
      })
      .catch(() => {
        loading.textContent = 'โหลดสมาคมไม่สำเร็จ';
      });
    if (!guildCache) return;
  }

  const d = guildCache.data;
  const S = b.getState();
  myGuildBuffPct = d?.myGuild?.buffPct || 0;
  myGuildId = d?.myGuild?.id || 0;

  if (d.myGuild) {
    const g = d.myGuild;
    const pct = Math.min(100, Math.round((g.xp / Math.max(1, g.nextXp)) * 100));
    const card = document.createElement('div');
    card.className = 'coop-card';
    const title = document.createElement('div');
    title.className = 'title';
    const tag = document.createElement('span');
    tag.className = 'guild-tag';
    tag.textContent = `[${g.tag}]`;
    title.append(tag, document.createTextNode(`${g.name} · เลเวล ${g.level}`));

    const meta = document.createElement('div');
    meta.className = 'meta';
    meta.textContent = `สมาชิก ${g.memberCount}/${g.maxMembers} · บัฟสมาคม: ผักโตเร็ว & ออเดอร์ +${g.buffPct}% (${g.xp}/${g.nextXp} XP)`;

    const bar = document.createElement('div');
    bar.className = 'coop-bar';
    const fill = document.createElement('i');
    fill.style.width = `${pct}%`;
    bar.append(fill);

    const row = document.createElement('div');
    row.className = 'row';
    const donateBtn = document.createElement('button');
    donateBtn.type = 'button';
    donateBtn.className = 'btn small';
    donateBtn.textContent = 'บริจาค 100 เหรียญ (+50 XP สมาคม)';
    donateBtn.disabled = S.coins < 100;
    donateBtn.addEventListener('click', async () => {
      if (S.coins < 100) return;
      donateBtn.disabled = true;
      try {
        S.coins -= 100;
        const res = await b.api('POST', '/guilds/donate', { amount: 10 });
        b.addSeasonPts(res.seasonPtsEarned || 30);
        b.sfx(res.leveledUp ? 'level' : 'coin');
        b.toast(
          res.leveledUp
            ? `สมาคมอัปเลเวลเป็น Lv.${res.guild.level}! บัฟเพิ่มเป็น +${res.guild.buffPct}%`
            : `บริจาคให้สมาคมแล้ว! (+${res.seasonPtsEarned} แต้มฤดูกาล)`,
        );
        invalidateMarketCoopCache('guild');
        b.commit();
        b.refreshPanel();
      } catch (e: any) {
        S.coins += 100;
        b.sfx('no');
        b.toast(e?.message || 'บริจาคไม่สำเร็จ');
        donateBtn.disabled = false;
      }
    });

    const chatBtn = document.createElement('button');
    chatBtn.type = 'button';
    chatBtn.className = 'btn alt small';
    chatBtn.textContent = 'แชทสมาคม';
    chatBtn.addEventListener('click', () => {
      b.wsJoin?.(`guild:${g.id}`);
      b.openChatRoom?.(`g${g.id}`, { name: `สมาคม [${g.tag}] ${g.name}`, av: 'p:28', frame: '', level: g.level });
    });

    const leaveBtn = document.createElement('button');
    leaveBtn.type = 'button';
    leaveBtn.className = 'btn alt small';
    leaveBtn.textContent = 'ออกจากสมาคม';
    leaveBtn.addEventListener('click', async () => {
      leaveBtn.disabled = true;
      try {
        await b.api('POST', '/guilds/leave', {});
        myGuildBuffPct = 0;
        myGuildId = 0;
        b.toast('ออกจากสมาคมแล้ว');
        invalidateMarketCoopCache('guild');
        b.refreshPanel();
      } catch (e: any) {
        b.toast(e?.message || 'ออกไม่สำเร็จ');
        leaveBtn.disabled = false;
      }
    });

    row.append(donateBtn, chatBtn, leaveBtn);
    card.append(title, meta, bar, row);
    root.append(card);

    const hMem = document.createElement('h3');
    hMem.textContent = 'สมาชิกสมาคม';
    root.append(hMem);
    const mList = document.createElement('div');
    mList.className = 'list';
    for (const m of g.members || []) {
      const mc = document.createElement('div');
      mc.className = 'card';
      const bd = document.createElement('div');
      bd.className = 'grow';
      const nm = document.createElement('div');
      nm.className = 'title';
      nm.textContent = `${m.profile.look.name} ${m.role === 'leader' ? '★ หัวหน้า' : ''}`;
      const mt = document.createElement('div');
      mt.className = 'meta';
      mt.textContent = `Lv.${m.profile.level} · ร่วมพัฒนา ${m.contrib} หน่วย`;
      bd.append(nm, mt);
      mc.append(bd);
      mList.append(mc);
    }
    root.append(mList);
  } else {
    // Create Guild form
    const cBox = document.createElement('div');
    cBox.className = 'coop-card';
    const cTitle = document.createElement('div');
    cTitle.className = 'title';
    cTitle.textContent = 'สร้างสมาคมชาวสวนใหม่';
    const cRow = document.createElement('div');
    cRow.className = 'row';
    cRow.style.marginTop = '6px';
    const nameIn = document.createElement('input');
    nameIn.type = 'text';
    nameIn.className = 'name-input';
    nameIn.maxLength = 22;
    nameIn.style.flex = '2';
    nameIn.style.margin = '0';
    nameIn.placeholder = 'ชื่อสมาคม (เช่น สวนสุขใจ)';
    const tagIn = document.createElement('input');
    tagIn.type = 'text';
    tagIn.className = 'name-input';
    tagIn.maxLength = 5;
    tagIn.style.flex = '1';
    tagIn.style.margin = '0';
    tagIn.placeholder = 'แท็ก (SUK)';
    const createBtn = document.createElement('button');
    createBtn.type = 'button';
    createBtn.className = 'btn small';
    createBtn.textContent = 'สร้าง';
    createBtn.addEventListener('click', async () => {
      createBtn.disabled = true;
      try {
        await b.api('POST', '/guilds', { name: nameIn.value.trim(), tag: tagIn.value.trim() });
        b.sfx('level');
        b.toast('สร้างสมาคมสำเร็จ!');
        invalidateMarketCoopCache('guild');
        b.refreshPanel();
      } catch (e: any) {
        b.sfx('no');
        b.toast(e?.message || 'สร้างสมาคมไม่สำเร็จ');
        createBtn.disabled = false;
      }
    });
    cRow.append(nameIn, tagIn, createBtn);
    cBox.append(cTitle, cRow);
    root.append(cBox);
  }

  const hTop = document.createElement('h3');
  hTop.style.marginTop = '12px';
  hTop.textContent = 'จัดอันดับสมาคมทั้งหมด';
  root.append(hTop);

  if (!d.guilds?.length) {
    const emp = document.createElement('div');
    emp.className = 'empty';
    emp.textContent = 'ยังไม่มีสมาคมในเซิร์ฟเวอร์ ลองสร้างสมาคมแรกดูสิ!';
    root.append(emp);
    return;
  }

  const gList = document.createElement('div');
  gList.className = 'list';
  for (const g of d.guilds) {
    const card = document.createElement('div');
    card.className = 'card';
    const body = document.createElement('div');
    body.className = 'grow';
    const t = document.createElement('div');
    t.className = 'title';
    const tg = document.createElement('span');
    tg.className = 'guild-tag';
    tg.textContent = `[${g.tag}]`;
    t.append(tg, document.createTextNode(`${g.name} · Lv.${g.level}`));
    const m = document.createElement('div');
    m.className = 'meta';
    m.textContent = `สมาชิก ${g.memberCount}/${g.maxMembers} · บัฟ +${g.buffPct}%`;
    body.append(t, m);
    card.append(body);

    if (!d.myGuild && g.memberCount < g.maxMembers) {
      const joinBtn = document.createElement('button');
      joinBtn.type = 'button';
      joinBtn.className = 'btn small';
      joinBtn.textContent = 'เข้าร่วม';
      joinBtn.addEventListener('click', async () => {
        joinBtn.disabled = true;
        try {
          await b.api('POST', `/guilds/${g.id}/join`, {});
          b.sfx('coin');
          b.toast(`เข้าร่วมสมาคม ${g.name} แล้ว!`);
          invalidateMarketCoopCache('guild');
          b.refreshPanel();
        } catch (e: any) {
          b.sfx('no');
          b.toast(e?.message || 'เข้าร่วมไม่สำเร็จ');
          joinBtn.disabled = false;
        }
      });
      card.append(joinBtn);
    }
    gList.append(card);
  }
  root.append(gList);
}

/* ---------- Pixel Sticker Chat Helpers ---------- */
const STICKER_PRESETS: { code: string; group: 'veg' | 'animals' | 'fr'; idx: number; label: string }[] = [
  { code: '[sticker:veg:17]', group: 'veg', idx: 17, label: 'แครอท' },
  { code: '[sticker:veg:18]', group: 'veg', idx: 18, label: 'มะเขือเทศ' },
  { code: '[sticker:veg:24]', group: 'veg', idx: 24, label: 'ฟักทอง' },
  { code: '[sticker:animals:29]', group: 'animals', idx: 29, label: 'ไก่' },
  { code: '[sticker:animals:3]', group: 'animals', idx: 3, label: 'แมว' },
  { code: '[sticker:animals:4]', group: 'animals', idx: 4, label: 'หมา' },
  { code: '[sticker:animals:39]', group: 'animals', idx: 39, label: 'กบ' },
  { code: '[sticker:animals:26]', group: 'animals', idx: 26, label: 'เพนกวิน' },
];

export function renderChatBubbleContent(bubEl: HTMLElement, text: string, art: Record<string, any>) {
  bubEl.textContent = '';
  const re = /\[sticker:(veg|animals|fr|fish):(\d{1,2})\]/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIdx) {
      bubEl.append(document.createTextNode(text.slice(lastIdx, match.index)));
    }
    const group = match[1];
    const idx = Number(match[2]);
    const src = art?.[group]?.[idx];
    if (src) {
      const im = document.createElement('img');
      im.src = src;
      im.alt = 'สติกเกอร์';
      im.className = 'chat-sticker';
      bubEl.append(im);
    } else {
      bubEl.append(document.createTextNode(match[0]));
    }
    lastIdx = re.lastIndex;
  }
  if (lastIdx < text.length) {
    bubEl.append(document.createTextNode(text.slice(lastIdx)));
  }
}

export function createStickerPicker(art: Record<string, any>, onPick: (code: string) => void): HTMLElement {
  const bar = document.createElement('div');
  bar.className = 'sticker-bar';
  for (const s of STICKER_PRESETS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sticker-btn';
    b.title = s.label;
    b.setAttribute('aria-label', 'ส่งสติกเกอร์ ' + s.label);
    const im = document.createElement('img');
    im.src = art?.[s.group]?.[s.idx] || '';
    im.alt = s.label;
    b.append(im);
    b.addEventListener('click', () => onPick(s.code));
    bar.append(b);
  }
  return bar;
}

/* ---------- Account Recovery & Farm JSON Backup Controls ---------- */
export function createRecoveryAndBackupUI(opts: {
  isSignedIn: () => boolean;
  api: (method: string, path: string, body?: unknown) => Promise<any>;
  getLocalState: () => any;
  applyImportedFarm: (farmObj: any) => void;
  toast: (msg: string) => void;
  sfx: (name: string) => void;
}): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'coop-card';

  const h = document.createElement('h3');
  h.textContent = 'ความปลอดภัยและสำรองข้อมูลฟาร์ม';
  wrap.append(h);

  // Recovery PIN setup (when signed in)
  if (opts.isSignedIn()) {
    const p = document.createElement('p');
    p.className = 'sub';
    p.textContent = 'ตั้งรหัสกู้คืนบัญชี (Recovery PIN) เผื่อลืมรหัสผ่านในอนาคต';
    const row = document.createElement('div');
    row.className = 'row';
    const pinInput = document.createElement('input');
    pinInput.type = 'password';
    pinInput.className = 'name-input';
    pinInput.maxLength = 24;
    pinInput.style.flex = '1';
    pinInput.style.margin = '0';
    pinInput.placeholder = 'รหัสกู้คืน 4-24 ตัว';
    const savePinBtn = document.createElement('button');
    savePinBtn.type = 'button';
    savePinBtn.className = 'btn small';
    savePinBtn.textContent = 'ตั้งรหัสกู้คืน';
    savePinBtn.addEventListener('click', async () => {
      savePinBtn.disabled = true;
      try {
        await opts.api('POST', '/auth/recovery-pin', { pin: pinInput.value });
        pinInput.value = '';
        opts.sfx('coin');
        opts.toast('บันทึกรหัสกู้คืนบัญชีแล้ว!');
      } catch (e: any) {
        opts.sfx('no');
        opts.toast(e?.message || 'ตั้งรหัสกู้คืนไม่สำเร็จ');
      } finally {
        savePinBtn.disabled = false;
      }
    });
    row.append(pinInput, savePinBtn);
    wrap.append(p, row);
  }

  // Export & Import JSON Backup
  const bRow = document.createElement('div');
  bRow.className = 'row';
  bRow.style.marginTop = '8px';

  const expBtn = document.createElement('button');
  expBtn.type = 'button';
  expBtn.className = 'btn alt small';
  expBtn.textContent = 'ส่งออกไฟล์สำรอง (.json)';
  expBtn.addEventListener('click', () => {
    const data = opts.getLocalState();
    const blob = new Blob([JSON.stringify({ exportedAt: Date.now(), farm: data }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pixel-veg-garden-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    opts.toast('ดาวน์โหลดไฟล์สำรองฟาร์มแล้ว');
  });

  const fileIn = document.createElement('input');
  fileIn.type = 'file';
  fileIn.accept = 'application/json,.json';
  fileIn.hidden = true;
  fileIn.addEventListener('change', async () => {
    const file = fileIn.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const farm = parsed?.farm || parsed;
      if (!farm || farm.v !== 1 || !Array.isArray(farm.plots)) {
        opts.sfx('no');
        opts.toast('ไฟล์สำรองไม่ถูกต้อง');
        return;
      }
      if (opts.isSignedIn()) {
        await opts.api('POST', '/backup/import', { farm });
      }
      opts.applyImportedFarm(farm);
      opts.sfx('level');
      opts.toast('นำเข้าข้อมูลฟาร์มเรียบร้อยแล้ว!');
    } catch {
      opts.sfx('no');
      opts.toast('ไม่สามารถอ่านไฟล์สำรองได้');
    } finally {
      fileIn.value = '';
    }
  });

  const impBtn = document.createElement('button');
  impBtn.type = 'button';
  impBtn.className = 'btn alt small';
  impBtn.textContent = 'นำเข้าไฟล์สำรอง';
  impBtn.addEventListener('click', () => fileIn.click());

  bRow.append(expBtn, impBtn, fileIn);
  wrap.append(bRow);

  return wrap;
}
