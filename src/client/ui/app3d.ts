import { playMutationChime, speciesLabel, speciesOf } from '../features/animations.js';
import { renderCraftAndCargo, type CraftBridge } from '../features/craftAndCargo.js';
import { openPetPerksDialog } from '../features/petPerks.js';
import { openFarmInsightsDialog, openPhotoPostcardDialog } from '../features/photoAndInsights.js';
import { createPWAInstallNode } from '../features/pwa.js';
import {
  createRecoveryAndBackupUI,
  createStickerPicker,
  fetchLiveOpsEvent,
  getLiveOpsCached,
  invalidateMarketCoopCache,
  openVisitFarmDialog,
  renderChatBubbleContent,
  renderCoopTab,
  renderGuildsTab,
  renderLiveOpsBanner,
  renderMarketTab,
  type SocialBridge,
} from '../features/socialHub.js';
import {
  BAIT_MAX,
  ORE_NAMES,
  PEOPLE,
  WEATHER_DEFS,
} from '../game/catalog.js';
import { GameEngine } from '../game/engine.js';
import { realtime } from '../net/wsClient.js';
import { FarmWorld3D, type CameraPreset } from '../world3d/worldScene.js';

type DrawerId = 'orders' | 'shop' | 'explore' | 'people' | 'album' | null;

const CAM_MODES: { id: CameraPreset; label: string }[] = [
  { id: 'overview', label: 'มุม: ภาพรวม' },
  { id: 'field', label: 'มุม: แปลงผัก' },
  { id: 'yard', label: 'มุม: สัตว์' },
  { id: 'farmer', label: 'มุม: ตามคน' },
];

export function mount3DFarmApp(engine: GameEngine) {
  const host = document.getElementById('canvasHost')!;
  const hudMeta = document.getElementById('hudMeta')!;
  const lvlEl = document.getElementById('lvl')!;
  const hudNameEl = document.getElementById('hudName')!;
  const xpFillEl = document.getElementById('xpFill')!;
  const xpTextEl = document.getElementById('xpText')!;
  const coinsEl = document.getElementById('coins')!;
  const missionNEl = document.getElementById('missionN')!;
  const seedIconEl = document.getElementById('seedIcon') as HTMLImageElement;
  const seedNameEl = document.getElementById('seedName')!;
  const seedInfoEl = document.getElementById('seedInfo')!;
  const fertNEl = document.getElementById('fertN')!;
  const orderNEl = document.getElementById('orderN')!;
  const dock3d = document.getElementById('dock3d')!;
  const dockToggle = document.getElementById('dockToggle')!;
  const drawerEl = document.getElementById('drawer3d')!;
  const drawerTitle = document.getElementById('drawerTitle')!;
  const drawerTabs = document.getElementById('drawerTabs')!;
  const drawerBody = document.getElementById('drawerBody')!;
  const modalBackdrop = document.getElementById('modalBackdrop')!;
  const sheetTitle = document.getElementById('sheetTitle')!;
  const sheetBody = document.getElementById('sheetBody')!;
  const toastsEl = document.getElementById('toasts')!;
  const themeBtn = document.getElementById('themeBtn')!;
  const camBtn = document.getElementById('camBtn')!;
  const stage3d = document.getElementById('stage3d') || document.documentElement;

  let landscapeBtn = document.getElementById('landscapeBtn') as HTMLButtonElement | null;
  if (!landscapeBtn) {
    const actionsEl = document.querySelector('.hud3d-actions');
    if (actionsEl) {
      landscapeBtn = document.createElement('button');
      landscapeBtn.type = 'button';
      landscapeBtn.className = 'hud-btn mobile-only';
      landscapeBtn.id = 'landscapeBtn';
      landscapeBtn.title = 'เปิดโหมดแนวนอนเต็มจอ';
      landscapeBtn.textContent = 'แนวนอน';
      actionsEl.prepend(landscapeBtn);
    }
  }

  let portraitTip = document.getElementById('portraitTip');
  let portraitGoBtn = document.getElementById('portraitGoBtn') as HTMLButtonElement | null;
  let portraitCloseBtn = document.getElementById('portraitCloseBtn') as HTMLButtonElement | null;
  if (!portraitTip) {
    const hudEl = document.getElementById('hud3d');
    if (hudEl && hudEl.parentElement) {
      portraitTip = document.createElement('div');
      portraitTip.className = 'portrait-tip';
      portraitTip.id = 'portraitTip';
      portraitTip.hidden = true;
      const tipText = document.createElement('span');
      tipText.textContent = 'หมุนมือถือเป็นแนวนอนเพื่อเล่นฟาร์ม 3D เต็มจอ';
      const tipActs = document.createElement('div');
      tipActs.className = 'portrait-tip-acts';
      portraitGoBtn = document.createElement('button');
      portraitGoBtn.type = 'button';
      portraitGoBtn.className = 'btn small';
      portraitGoBtn.id = 'portraitGoBtn';
      portraitGoBtn.textContent = 'เปิดแนวนอน';
      portraitCloseBtn = document.createElement('button');
      portraitCloseBtn.type = 'button';
      portraitCloseBtn.className = 'drawer-close';
      portraitCloseBtn.id = 'portraitCloseBtn';
      portraitCloseBtn.setAttribute('aria-label', 'ปิดคำแนะนำ');
      portraitCloseBtn.textContent = '×';
      tipActs.append(portraitGoBtn, portraitCloseBtn);
      portraitTip.append(tipText, tipActs);
      hudEl.after(portraitTip);
    }
  }

  let activeDrawer: DrawerId = null;
  let shopSubTab = 'veg';
  let peopleSubTab = 'market';
  let chatRoom = 'lobby';
  let camIdx = 0;
  let dockCollapsed = false;
  let modalCleanup: (() => void) | undefined;
  let molePlotIdx = -1;
  let nextMoleAt = Date.now() + 26000;
  let hoveredPlotIdx = -1;

  const vibrateTap = (ms = 10) => {
    try {
      navigator.vibrate?.(ms);
    } catch {
      // Ignore on unsupported browsers
    }
  };

  const isDark = () => {
    const t = document.documentElement.dataset.theme;
    return t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  };

  const toast = (msg: string, icon?: string) => {
    const row = document.createElement('div');
    row.className = 'toast3d';
    if (icon) {
      const im = document.createElement('img');
      im.src = icon;
      im.alt = '';
      row.append(im);
    }
    row.append(document.createTextNode(msg));
    toastsEl.append(row);
    setTimeout(() => row.remove(), 2900);
  };

  const openDialog = (title: string, nodes: HTMLElement[], cleanup?: () => void) => {
    modalCleanup?.();
    modalCleanup = cleanup;
    sheetTitle.textContent = title;
    sheetBody.textContent = '';
    sheetBody.append(...nodes);
    modalBackdrop.hidden = false;
  };

  const closeDialog = () => {
    modalCleanup?.();
    modalCleanup = undefined;
    modalBackdrop.hidden = true;
  };

  document.getElementById('sheetClose')!.addEventListener('click', closeDialog);
  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeDialog();
  });

  // 3D World Instance
  const world = new FarmWorld3D(host, {
    crops: engine.cat.crops,
    animals: engine.cat.animals,
    decors: engine.cat.decors,
    getNow: () => Date.now(),
    getPlotProgress: (pl, now) => engine.prog(pl, now),
    onHoverPlot: (idx) => {
      hoveredPlotIdx = idx;
      syncMetaLine();
    },
    onPlotTap: (idx) => {
      vibrateTap(10);
      engine.handlePlotTap(idx);
    },
    onLockedPlotTap: () => {
      vibrateTap(8);
      const price = engine.plotPrice(engine.S.plots.length);
      const wrap = document.createElement('div');
      const p = document.createElement('p');
      p.textContent = `ต้องการเปิดแปลงเพาะปลูกที่ ${engine.S.plots.length + 1} ในราคา ${price.toLocaleString()} เหรียญหรือไม่?`;
      const row = document.createElement('div');
      row.className = 'row';
      const yes = document.createElement('button');
      yes.type = 'button';
      yes.className = 'btn';
      yes.disabled = engine.S.coins < price;
      yes.textContent = `เปิดแปลง (${price.toLocaleString()} เหรียญ)`;
      yes.addEventListener('click', () => {
        if (engine.buyPlot()) closeDialog();
      });
      const no = document.createElement('button');
      no.type = 'button';
      no.className = 'btn alt';
      no.textContent = 'ยกเลิก';
      no.addEventListener('click', closeDialog);
      row.append(yes, no);
      wrap.append(p, row);
      openDialog('ขยายแปลงผัก', [wrap]);
    },
    onPetTap: (pid) => {
      vibrateTap(12);
      engine.handlePetTap(pid);
    },
    onHouseTap: () => openDrawer('album'),
    onBarnTap: () => openDrawer('orders'),
    onShopTap: () => openDrawer('shop'),
    onChestTap: () => {
      vibrateTap(16);
      engine.openDailyChest();
    },
    onMoleTap: () => {
      vibrateTap(18);
      molePlotIdx = -1;
      nextMoleAt = Date.now() + 36000;
      engine.handleMoleTap();
    },
  });

  engine.onToast = toast;
  engine.onFarmerAction = (mode, idx) => world.triggerFarmerAction(mode, idx);
  engine.onLevelUp = (lvl) => {
    playMutationChime(engine.S.sound);
    toast(`เลื่อนระดับเป็นเลเวล ${lvl}! ปลดล็อกผักและออเดอร์ใหม่`, engine.art.g?.gem);
  };
  engine.onChange = () => {
    syncUI();
    if (!drawerEl.hidden) renderDrawer();
  };

  /* ---- Social & Craft Bridges ---- */
  const socialBridge: SocialBridge = {
    api: (m, p, b) => engine.api(m, p, b),
    art: engine.art,
    crops: engine.cat.crops,
    animals: engine.cat.animals,
    getState: () => engine.S,
    commit: () => engine.commit(),
    toast,
    sfx: (n) => engine.sfx(n),
    openDialog,
    closeDialog,
    addSeasonPts: (pts) => engine.addSeasonPts(pts),
    refreshPanel: () => {
      if (!drawerEl.hidden && activeDrawer === 'people') renderDrawer();
    },
    isConnected: () => realtime.connected,
    wsJoin: (room) => realtime.join(room),
    openChatRoom: (room) => {
      chatRoom = room;
      peopleSubTab = 'chat';
      openDrawer('people');
    },
  };

  const craftBridge: CraftBridge = {
    art: engine.art,
    crops: engine.cat.crops,
    getState: () => engine.S,
    isSignedIn: () => !!engine.acct,
    api: (m, p, b) => engine.api(m, p, b),
    addXP: (xp) => engine.addXP(xp),
    addSeasonPts: (pts) => engine.addSeasonPts(pts),
    toast,
    sfx: (n) => engine.sfx(n),
    commit: () => engine.commit(),
    refreshPanel: () => {
      if (!drawerEl.hidden && activeDrawer === 'shop') renderDrawer();
    },
  };

  /* ---- Realtime WS Event Listeners ---- */
  realtime.on('market:update', () => {
    invalidateMarketCoopCache('market');
    if (activeDrawer === 'people' && peopleSubTab === 'market') renderDrawer();
  });
  realtime.on('coop:update', () => {
    invalidateMarketCoopCache('coop');
    if (activeDrawer === 'people' && peopleSubTab === 'coop') renderDrawer();
  });
  realtime.on('contest:update', () => {
    invalidateMarketCoopCache('contest');
    if (activeDrawer === 'people' && peopleSubTab === 'coop') renderDrawer();
  });
  realtime.on('guild:update', () => {
    invalidateMarketCoopCache('guild');
    if (activeDrawer === 'people' && peopleSubTab === 'guild') renderDrawer();
  });
  realtime.on('chat:msg', () => {
    if (activeDrawer === 'people' && peopleSubTab === 'chat') renderDrawer();
  });

  /* ---- UI Sync ---- */
  const syncMetaLine = () => {
    const S = engine.S;
    const now = Date.now();
    const wName = WEATHER_DEFS[S.weather.k]?.name || 'แดดดี';
    const lo = getLiveOpsCached();
    if (hoveredPlotIdx >= 0 && hoveredPlotIdx < S.plots.length) {
      const pl = S.plots[hoveredPlotIdx];
      if (!pl) {
        hudMeta.textContent = `แปลงที่ ${hoveredPlotIdx + 1} · แปลงว่าง (แตะเพื่อปลูก)`;
        return;
      }
      const c = engine.cat.crops[pl.c];
      const frac = Math.min(1, engine.prog(pl, now) / Math.max(1, pl.g));
      const pct = Math.round(frac * 100);
      const status = frac >= 1 ? 'พร้อมเก็บ!' : pl.w ? `โต ${pct}%` : `รอการรดน้ำ (${pct}%)`;
      hudMeta.textContent = `แปลงที่ ${hoveredPlotIdx + 1} · ${c?.name || 'ผัก'} · ${status}`;
      return;
    }
    const ripeCount = S.plots.filter((p: any) => engine.ripe(p, now)).length;
    hudMeta.textContent = `${wName} · สุก ${ripeCount}/${S.plots.length} · ${lo ? lo.seasonLabel : 'ฤดูกาลเกษตร'}`;
  };

  const syncUI = () => {
    const S = engine.S;
    lvlEl.textContent = String(S.level);
    hudNameEl.textContent = S.me?.name || 'ชาวสวน';
    const need = engine.xpNeed(S.level);
    xpFillEl.style.width = `${Math.min(100, Math.round((S.xp / need) * 100))}%`;
    xpTextEl.textContent = `${S.xp}/${need}`;
    coinsEl.textContent = Math.floor(S.coins).toLocaleString();

    const lo = getLiveOpsCached();
    syncMetaLine();

    const ms = S.missions?.list || [];
    const doneMs = ms.filter((m: any) => m.n >= m.goal).length;
    missionNEl.textContent = `${doneMs}/${ms.length || 3}`;

    const crop = engine.cat.crops[S.sel] || engine.cat.crops[0];
    seedIconEl.src = crop.img;
    seedNameEl.textContent = crop.name;
    seedInfoEl.textContent = `${engine.seedCost(crop)} เหรียญ · ${crop.grow} วิ`;
    fertNEl.textContent = String(S.fert);

    const readyOrders = S.orders.filter((o: any) => engine.canFillOrder(o)).length;
    orderNEl.textContent = readyOrders ? `(${readyOrders})` : '';

    themeBtn.textContent = isDark() ? 'กลางคืน' : 'กลางวัน';

    world.syncState({
      plots: S.plots,
      house: S.house,
      decor: S.decor,
      pets: S.pets,
      weatherKey: S.weather.k,
      isDark: isDark(),
      seasonTheme: lo?.seasonTheme || 'summer',
      chestReady: S.daily !== engine.today(),
      hasRobot: !!S.up.robot,
      robotOn: S.robotOn,
      nextPlotPrice: S.plots.length < 24 ? engine.plotPrice(S.plots.length) : null,
      animOff: document.documentElement.dataset.anim === 'off',
    });
  };

  /* ---- Drawer Management ---- */
  function openDrawer(id: DrawerId) {
    if (!id) {
      activeDrawer = null;
      drawerEl.hidden = true;
      document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('on'));
      return;
    }
    activeDrawer = id;
    drawerEl.hidden = false;
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.toggle('on', (b as HTMLElement).dataset.drawer === id));
    renderDrawer();
  }

  document.getElementById('drawerClose')!.addEventListener('click', () => openDrawer(null));
  document.querySelectorAll<HTMLButtonElement>('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.drawer as DrawerId;
      openDrawer(activeDrawer === target ? null : target);
    });
  });

  function renderDrawer() {
    if (!activeDrawer) return;
    drawerBody.textContent = '';
    drawerTabs.textContent = '';
    drawerTabs.hidden = true;
    const S = engine.S;

    if (activeDrawer === 'orders') {
      drawerTitle.textContent = 'ออเดอร์ชาวบ้านและคลังผลผลิต';
      const list = document.createElement('div');
      list.className = 'list';
      S.orders.forEach((o: any, idx: number) => {
        if (!o) return;
        const can = engine.canFillOrder(o);
        const card = document.createElement('div');
        card.className = 'card';
        const body = document.createElement('div');
        body.className = 'grow';
        const title = document.createElement('div');
        title.className = 'title';
        title.textContent = `${PEOPLE[o.who] || 'เพื่อนบ้าน'} · จ่าย ${engine.orderPay(o).toLocaleString()} เหรียญ`;
        const reqs = document.createElement('div');
        reqs.className = 'craft-ing-row';
        for (const it of o.items) {
          const g = engine.cat.goods[it.k];
          if (!g) continue;
          const have = S.inv[it.k] || 0;
          const chip = document.createElement('span');
          chip.className = 'craft-ing' + (have >= it.q ? ' ok' : '');
          const im = document.createElement('img');
          im.src = g.img;
          chip.append(im, document.createTextNode(`${g.name} ${have}/${it.q}`));
          reqs.append(chip);
        }
        body.append(title, reqs);
        const acts = document.createElement('div');
        acts.className = 'row';
        const send = document.createElement('button');
        send.type = 'button';
        send.className = 'btn small';
        send.disabled = !can;
        send.textContent = 'ส่งของ';
        send.addEventListener('click', () => engine.fillOrder(idx));
        const skip = document.createElement('button');
        skip.type = 'button';
        skip.className = 'btn alt small';
        skip.textContent = 'ข้าม';
        skip.addEventListener('click', () => engine.skipOrder(idx));
        acts.append(send, skip);
        card.append(body, acts);
        list.append(card);
      });
      if (!list.children.length) {
        const emp = document.createElement('div');
        emp.className = 'empty';
        emp.textContent = 'กำลังรอชาวบ้านเดินมาสั่งผักชุดใหม่…';
        drawerBody.append(emp);
      } else {
        drawerBody.append(list);
      }

      const hInv = document.createElement('h3');
      hInv.textContent = 'คลังผลผลิต (กดขายได้ทันที)';
      drawerBody.append(hInv);
      const invEntries = Object.entries(S.inv || {}).filter(([, q]) => Number(q) > 0);
      if (!invEntries.length) {
        const emp = document.createElement('div');
        emp.className = 'empty';
        emp.textContent = 'คลังยังว่าง เก็บเกี่ยวผักจากแปลง 3D ก่อนนะ';
        drawerBody.append(emp);
      } else {
        const iList = document.createElement('div');
        iList.className = 'list';
        for (const [k, q] of invEntries) {
          const g = engine.cat.goods[k];
          if (!g) continue;
          const card = document.createElement('div');
          card.className = 'card';
          const im = document.createElement('img');
          im.src = g.img;
          im.className = 'pic';
          const body = document.createElement('div');
          body.className = 'grow';
          const t = document.createElement('div');
          t.className = 'title';
          t.textContent = `${g.name} x${q}`;
          const m = document.createElement('div');
          m.className = 'meta';
          m.textContent = `ราคา ${g.sell} เหรียญ/ชิ้น`;
          body.append(t, m);
          const sellBtn = document.createElement('button');
          sellBtn.type = 'button';
          sellBtn.className = 'btn alt small';
          sellBtn.textContent = 'ขายหมด';
          sellBtn.addEventListener('click', () => engine.sellGood(k, Number(q)));
          card.append(im, body, sellBtn);
          iList.append(card);
        }
        drawerBody.append(iList);
      }
      return;
    }

    if (activeDrawer === 'shop') {
      drawerTitle.textContent = 'ร้านค้าและโรงแปรรูป';
      drawerTabs.hidden = false;
      const tabs: [string, string][] = [
        ['veg', 'เมล็ดพันธุ์'],
        ['tools', 'อุปกรณ์และปุ๋ย'],
        ['home', 'บ้านและของแต่งสวน'],
        ['pets', 'สัตว์เลี้ยง 3D'],
        ['craft', 'แปรรูป & เรือด่วน'],
      ];
      for (const [id, label] of tabs) {
        const tb = document.createElement('button');
        tb.type = 'button';
        tb.className = 'drawer-tab' + (shopSubTab === id ? ' on' : '');
        tb.textContent = label;
        tb.addEventListener('click', () => {
          shopSubTab = id;
          renderDrawer();
        });
        drawerTabs.append(tb);
      }

      if (shopSubTab === 'craft') {
        renderCraftAndCargo(drawerBody, craftBridge);
        return;
      }

      const list = document.createElement('div');
      list.className = 'list';
      if (shopSubTab === 'veg') {
        for (const c of engine.cat.crops) {
          const locked = S.level < c.lvl;
          const card = document.createElement('div');
          card.className = 'card';
          const im = document.createElement('img');
          im.src = c.img;
          im.className = 'pic';
          const body = document.createElement('div');
          body.className = 'grow';
          const t = document.createElement('div');
          t.className = 'title';
          t.textContent = c.name + (locked ? ` (Lv.${c.lvl})` : '');
          const m = document.createElement('div');
          m.className = 'meta';
          m.textContent = `เมล็ด ${engine.seedCost(c)} · ขาย ${c.sell} เหรียญ · โต ${c.grow} วิ`;
          body.append(t, m);
          const pick = document.createElement('button');
          pick.type = 'button';
          pick.className = S.sel === c.id ? 'btn small' : 'btn alt small';
          pick.disabled = locked;
          pick.textContent = S.sel === c.id ? 'กำลังเลือก' : 'เลือกปลูก';
          pick.addEventListener('click', () => {
            S.sel = c.id;
            engine.sfx('tap');
            engine.commit();
          });
          card.append(im, body, pick);
          list.append(card);
        }
      } else if (shopSubTab === 'tools') {
        // Fertilizer card
        const fCard = document.createElement('div');
        fCard.className = 'card';
        const fIm = document.createElement('img');
        fIm.src = engine.art.g?.potion || '';
        fIm.className = 'pic';
        const fBody = document.createElement('div');
        fBody.className = 'grow';
        fBody.innerHTML = '';
        const fTitle = document.createElement('div');
        fTitle.className = 'title';
        fTitle.textContent = `ปุ๋ยเร่งโต (มี ${S.fert} ขวด)`;
        const fMeta = document.createElement('div');
        fMeta.className = 'meta';
        fMeta.textContent = `เร่งความโต +50% ทันที · ราคา ${engine.fertPrice()} เหรียญ`;
        fBody.append(fTitle, fMeta);
        const fBuy = document.createElement('button');
        fBuy.type = 'button';
        fBuy.className = 'btn small';
        fBuy.disabled = S.coins < engine.fertPrice();
        fBuy.textContent = 'ซื้อ +1';
        fBuy.addEventListener('click', () => {
          const p = engine.fertPrice();
          if (S.coins < p) return;
          S.coins -= p;
          S.fert++;
          engine.sfx('coin');
          engine.commit();
        });
        fCard.append(fIm, fBody, fBuy);
        list.append(fCard);

        for (const u of engine.cat.upgrades) {
          const owned = !!S.up[u.id];
          const locked = S.level < (u.lvl || 1);
          const card = document.createElement('div');
          card.className = 'card';
          const im = document.createElement('img');
          im.src = u.img;
          im.className = 'pic';
          const body = document.createElement('div');
          body.className = 'grow';
          const t = document.createElement('div');
          t.className = 'title';
          t.textContent = u.name;
          const m = document.createElement('div');
          m.className = 'meta';
          m.textContent = u.desc;
          body.append(t, m);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = owned ? 'btn alt small' : 'btn small';
          btn.disabled = owned || locked || S.coins < u.price;
          btn.textContent = owned ? 'มีแล้ว' : locked ? `Lv.${u.lvl}` : `${u.price.toLocaleString()} เหรียญ`;
          btn.addEventListener('click', () => {
            if (S.coins < u.price || S.up[u.id]) return;
            S.coins -= u.price;
            S.up[u.id] = true;
            engine.sfx('level');
            toast(`ซื้อ ${u.name} แล้ว!`, u.img);
            engine.commit();
          });
          card.append(im, body, btn);
          list.append(card);
        }
      } else if (shopSubTab === 'home') {
        engine.cat.houses.forEach((h, idx) => {
          const owned = idx <= S.house;
          const card = document.createElement('div');
          card.className = 'card';
          const im = document.createElement('img');
          im.src = h.img;
          im.className = 'pic';
          const body = document.createElement('div');
          body.className = 'grow';
          const t = document.createElement('div');
          t.className = 'title';
          t.textContent = h.name;
          const m = document.createElement('div');
          m.className = 'meta';
          m.textContent = `อัปเกรดบ้าน 3D เพิ่มราคาออเดอร์ +${idx * 5}%`;
          body.append(t, m);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = owned ? 'btn alt small' : 'btn small';
          btn.disabled = owned || idx !== S.house + 1 || S.coins < h.price;
          btn.textContent = owned ? 'มีแล้ว' : `${h.price.toLocaleString()} เหรียญ`;
          btn.addEventListener('click', () => {
            if (S.coins < h.price) return;
            S.coins -= h.price;
            S.house = idx;
            engine.sfx('level');
            toast(`อัปเกรดเป็น ${h.name} แล้ว!`, h.img);
            engine.commit();
          });
          card.append(im, body, btn);
          list.append(card);
        });
        for (const d of engine.cat.decors) {
          const owned = !!S.decor[d.id];
          const card = document.createElement('div');
          card.className = 'card';
          const im = document.createElement('img');
          im.src = d.img;
          im.className = 'pic';
          const body = document.createElement('div');
          body.className = 'grow';
          const t = document.createElement('div');
          t.className = 'title';
          t.textContent = d.name;
          const m = document.createElement('div');
          m.className = 'meta';
          m.textContent = `ตั้งวางโมเดล 3D ในสวนหลังบ้าน`;
          body.append(t, m);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = owned ? 'btn alt small' : 'btn small';
          btn.disabled = owned || S.coins < d.price;
          btn.textContent = owned ? 'วางในสวนแล้ว' : `${d.price.toLocaleString()} เหรียญ`;
          btn.addEventListener('click', () => {
            if (S.coins < d.price || S.decor[d.id]) return;
            S.coins -= d.price;
            S.decor[d.id] = true;
            engine.sfx('coin');
            toast(`วาง ${d.name} ในสวน 3D แล้ว!`, d.img);
            engine.commit();
          });
          card.append(im, body, btn);
          list.append(card);
        }
      } else if (shopSubTab === 'pets') {
        for (const a of engine.cat.animals) {
          const owned = a.id in S.pets;
          const locked = S.level < a.lvl;
          const card = document.createElement('div');
          card.className = 'card';
          const im = document.createElement('img');
          im.src = a.img;
          im.className = 'pic';
          const body = document.createElement('div');
          body.className = 'grow';
          const t = document.createElement('div');
          t.className = 'title';
          t.textContent = `${a.name} (${speciesLabel(speciesOf(a.name))})`;
          const m = document.createElement('div');
          m.className = 'meta';
          m.textContent = `ของฝาก ${a.drop} เหรียญ / ${a.period} วิ${locked ? ` · ปลดล็อก Lv.${a.lvl}` : ''}`;
          body.append(t, m);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = owned ? 'btn alt small' : 'btn small';
          btn.disabled = owned || locked || S.coins < a.price;
          btn.textContent = owned ? 'เลี้ยงแล้ว' : `${a.price.toLocaleString()} เหรียญ`;
          btn.addEventListener('click', () => {
            if (S.coins < a.price || a.id in S.pets) return;
            S.coins -= a.price;
            S.pets[a.id] = Date.now() + a.period * 1000;
            engine.sfx('level');
            toast(`ต้อนรับ ${a.name} เข้าสู่สวน 3D!`, a.img);
            engine.commit();
          });
          card.append(im, body, btn);
          list.append(card);
        }
      }
      drawerBody.append(list);
      return;
    }

    if (activeDrawer === 'explore') {
      drawerTitle.textContent = 'ออกสำรวจและเก็บวัตถุดิบ';
      const sub = document.createElement('p');
      sub.className = 'sub';
      sub.textContent = 'เก็บผลไม้ ของป่า ขุดแร่ และตกปลา เพื่อนำไปส่งแปรรูปหรือวางขายในตลาดชุมชน';
      drawerBody.append(sub);

      const cards: { title: string; meta: string; img: string; btnLabel: string; onClick: () => void }[] = [
        {
          title: 'สวนผลไม้',
          meta: 'เก็บผลไม้สดตามเลเวลของคุณ เพื่อส่งออเดอร์และแปรรูป',
          img: engine.art.fr?.[0] || '',
          btnLabel: 'เก็บผลไม้',
          onClick: () => engine.quickHarvestOrchard(),
        },
        {
          title: 'ป่าสนและเห็ดป่า',
          meta: 'หาไม้ท่อน ก้อนหิน เห็ดฟาง และสมุนไพรหายาก',
          img: engine.art.wild?.[2] || '',
          btnLabel: 'เดินป่าหาของ',
          onClick: () => engine.quickForage(),
        },
        {
          title: 'เหมืองแร่ลึก',
          meta: `แร่ที่มี: เหล็ก ${S.x5?.ore?.[0] || 0} · เงิน ${S.x5?.ore?.[1] || 0} · ทอง ${S.x5?.ore?.[2] || 0}`,
          img: engine.art.ore?.[0] || '',
          btnLabel: 'ขุดแร่',
          onClick: () => engine.quickMine(),
        },
        {
          title: 'บ่อน้ำแข็งตกปลา',
          meta: `เหยื่อคงเหลือ ${S.bait}/${BAIT_MAX} ชิ้น`,
          img: engine.art.fish?.[3] || '',
          btnLabel: S.bait > 0 ? 'หย่อนเบ็ดตกปลา' : 'ซื้อเหยื่อ +5 (60 เหรียญ)',
          onClick: () => {
            if (S.bait > 0) engine.quickFish();
            else if (S.coins >= 60) {
              S.coins -= 60;
              S.bait = Math.min(BAIT_MAX, S.bait + 5);
              engine.sfx('coin');
              engine.commit();
            } else {
              engine.sfx('no');
              toast('เหรียญไม่พอซื้อเหยื่อ');
            }
          },
        },
      ];

      for (const c of cards) {
        const card = document.createElement('div');
        card.className = 'card';
        const im = document.createElement('img');
        im.src = c.img;
        im.className = 'pic';
        const body = document.createElement('div');
        body.className = 'grow';
        const t = document.createElement('div');
        t.className = 'title';
        t.textContent = c.title;
        const m = document.createElement('div');
        m.className = 'meta';
        m.textContent = c.meta;
        body.append(t, m);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn small';
        btn.textContent = c.btnLabel;
        btn.addEventListener('click', c.onClick);
        card.append(im, body, btn);
        drawerBody.append(card);
      }
      const oreMeta = document.createElement('div');
      oreMeta.className = 'meta';
      oreMeta.textContent = ORE_NAMES.map((nm, i) => `${nm}: ${S.x5?.ore?.[i] || 0}`).join(' · ');
      drawerBody.append(oreMeta);
      return;
    }

    if (activeDrawer === 'people') {
      drawerTitle.textContent = 'ชุมชน ตลาด และสมาคมชาวสวน';
      drawerTabs.hidden = false;
      const pTabs: [string, string][] = [
        ['market', 'ตลาดชุมชน'],
        ['coop', 'หมู่บ้าน & ประกวด'],
        ['guild', 'สมาคม'],
        ['friends', 'เพื่อน & อันดับ'],
        ['chat', 'แชท'],
      ];
      for (const [id, label] of pTabs) {
        const tb = document.createElement('button');
        tb.type = 'button';
        tb.className = 'drawer-tab' + (peopleSubTab === id ? ' on' : '');
        tb.textContent = label;
        tb.addEventListener('click', () => {
          peopleSubTab = id;
          renderDrawer();
        });
        drawerTabs.append(tb);
      }

      renderLiveOpsBanner(drawerBody, engine.art);
      if (!engine.acct) {
        const loginCard = document.createElement('div');
        loginCard.className = 'coop-card';
        const p = document.createElement('p');
        p.className = 'sub';
        p.textContent = 'เข้าสู่ระบบหรือสมัครสมาชิกเพื่อซื้อขายในตลาดชุมชน ร่วมสมาคม เยี่ยมฟาร์มเพื่อน และซิงค์ข้อมูลข้ามอุปกรณ์';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn small';
        btn.textContent = 'เข้าสู่ระบบ / สมัครสมาชิก';
        btn.addEventListener('click', () => openAuthModal());
        loginCard.append(p, btn);
        drawerBody.append(loginCard);
        return;
      }

      if (peopleSubTab === 'market') renderMarketTab(drawerBody, socialBridge);
      else if (peopleSubTab === 'coop') renderCoopTab(drawerBody, socialBridge);
      else if (peopleSubTab === 'guild') renderGuildsTab(drawerBody, socialBridge);
      else if (peopleSubTab === 'friends') renderFriendsAndBoardTab(drawerBody);
      else if (peopleSubTab === 'chat') renderChatTab(drawerBody);
      return;
    }

    if (activeDrawer === 'album') {
      drawerTitle.textContent = 'สัตว์เลี้ยง 3D และสมุดสะสม';
      const perksBtn = document.createElement('button');
      perksBtn.type = 'button';
      perksBtn.className = 'btn';
      perksBtn.textContent = 'ดูโบนัสสัตว์เลี้ยงและความสนิทสนม';
      perksBtn.addEventListener('click', () =>
        openPetPerksDialog(S, engine.cat.animals, engine.art, openDialog, closeDialog),
      );
      const insightBtn = document.createElement('button');
      insightBtn.type = 'button';
      insightBtn.className = 'btn alt';
      insightBtn.textContent = 'วิเคราะห์กำไรฟาร์ม (Farm Insights)';
      insightBtn.addEventListener('click', () =>
        openFarmInsightsDialog(S, engine.cat.crops, engine.cat.animals, openDialog, closeDialog),
      );
      drawerBody.append(perksBtn, insightBtn);

      const seenCount = engine.cat.crops.filter((c) => S.seen[c.key]).length;
      const sum = document.createElement('p');
      sum.className = 'sub';
      sum.textContent = `ปลดล็อกผักแล้ว ${seenCount}/${engine.cat.crops.length} ชนิด · สัตว์เลี้ยง ${Object.keys(S.pets).length}/${engine.cat.animals.length} ตัว`;
      drawerBody.append(sum);

      const list = document.createElement('div');
      list.className = 'list';
      for (const pidStr of Object.keys(S.pets)) {
        const pid = Number(pidStr);
        const ani = engine.cat.animals[pid];
        if (!ani) continue;
        const card = document.createElement('div');
        card.className = 'card';
        const im = document.createElement('img');
        im.src = ani.img;
        im.className = 'pic';
        const body = document.createElement('div');
        body.className = 'grow';
        const t = document.createElement('div');
        t.className = 'title';
        t.textContent = ani.name;
        const m = document.createElement('div');
        m.className = 'meta';
        m.textContent = speciesLabel(speciesOf(ani.name));
        body.append(t, m);
        const tap = document.createElement('button');
        tap.type = 'button';
        tap.className = 'btn small';
        tap.textContent = 'ลูบ / เก็บ';
        tap.addEventListener('click', () => engine.handlePetTap(pid));
        card.append(im, body, tap);
        list.append(card);
      }
      drawerBody.append(list);
    }
  }

  /* ---- Friends, Board & Chat Helpers ---- */
  function renderFriendsAndBoardTab(root: HTMLElement) {
    const loadP = document.createElement('p');
    loadP.className = 'sub';
    loadP.textContent = 'กำลังโหลดรายชื่อเพื่อนและอันดับสัปดาห์…';
    root.append(loadP);

    Promise.all([engine.api('GET', '/friends'), engine.api('GET', '/board?kind=season'), engine.api('GET', '/players')])
      .then(([fr, bd, pl]) => {
        if (activeDrawer !== 'people' || peopleSubTab !== 'friends') return;
        loadP.remove();

        const hF = document.createElement('h3');
        hF.textContent = `เพื่อนของฉัน (${fr.friends?.length || 0})`;
        root.append(hF);

        for (const f of fr.friends || []) {
          const card = document.createElement('div');
          card.className = 'card';
          const body = document.createElement('div');
          body.className = 'grow';
          const t = document.createElement('div');
          t.className = 'title';
          t.textContent = `${f.look?.name || 'เพื่อน'} (Lv.${f.level || 1})`;
          body.append(t);
          const visit = document.createElement('button');
          visit.type = 'button';
          visit.className = 'btn small';
          visit.textContent = 'เยี่ยมฟาร์ม';
          visit.addEventListener('click', () => openVisitFarmDialog(String(f.id), socialBridge));
          card.append(body, visit);
          root.append(card);
        }

        const hP = document.createElement('h3');
        hP.textContent = 'ชวนเพื่อนบ้านใหม่';
        root.append(hP);
        for (const p of (pl.players || []).slice(0, 6)) {
          const card = document.createElement('div');
          card.className = 'card';
          const body = document.createElement('div');
          body.className = 'grow';
          const t = document.createElement('div');
          t.className = 'title';
          t.textContent = `${p.look?.name || 'ผู้เล่น'} (Lv.${p.level || 1})`;
          body.append(t);
          const add = document.createElement('button');
          add.type = 'button';
          add.className = 'btn alt small';
          add.textContent = 'แอดเพื่อน';
          add.addEventListener('click', async () => {
            try {
              await engine.api('POST', '/friends/request', { id: p.id });
              toast('ส่งคำขอเป็นเพื่อนแล้ว');
            } catch (e: any) {
              toast(e?.message || 'ส่งคำขอไม่สำเร็จ');
            }
          });
          card.append(body, add);
          root.append(card);
        }

        const hB = document.createElement('h3');
        hB.textContent = 'กระดานอันดับฤดูกาล';
        root.append(hB);
        for (const r of (bd.rows || []).slice(0, 10)) {
          const card = document.createElement('div');
          card.className = 'card';
          const body = document.createElement('div');
          body.className = 'grow';
          const t = document.createElement('div');
          t.className = 'title';
          t.textContent = `#${r.rank} ${r.look?.name || 'ชาวสวน'} · ${Number(r.score || 0).toLocaleString()} แต้ม`;
          body.append(t);
          card.append(body);
          root.append(card);
        }
      })
      .catch(() => {
        loadP.textContent = 'โหลดข้อมูลชุมชนไม่สำเร็จ';
      });
  }

  function renderChatTab(root: HTMLElement) {
    const info = document.createElement('p');
    info.className = 'sub';
    info.textContent = `ห้องแชท: ${chatRoom === 'lobby' ? 'ลานกลางหมู่บ้าน' : chatRoom}`;
    root.append(info);

    const log = document.createElement('div');
    log.className = 'list';
    log.style.maxHeight = '260px';
    log.style.overflowY = 'auto';
    root.append(log);

    const loadChat = () => {
      engine.api('GET', '/chat/' + encodeURIComponent(chatRoom))
        .then((d) => {
          log.textContent = '';
          for (const m of (d.rows || []).slice(-20)) {
            const card = document.createElement('div');
            card.className = 'card';
            const body = document.createElement('div');
            body.className = 'grow';
            const t = document.createElement('div');
            t.className = 'title';
            t.textContent = m.look?.name || 'ชาวสวน';
            const msg = document.createElement('div');
            renderChatBubbleContent(msg, String(m.x || ''), engine.art);
            body.append(t, msg);
            card.append(body);
            log.append(card);
          }
          log.scrollTop = log.scrollHeight;
        })
        .catch(() => {});
    };
    loadChat();

    const row = document.createElement('div');
    row.className = 'row';
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.className = 'name-input';
    inp.style.flex = '1';
    inp.maxLength = 160;
    inp.placeholder = 'พิมพ์ข้อความถึงเพื่อนบ้าน…';
    const send = document.createElement('button');
    send.type = 'button';
    send.className = 'btn small';
    send.textContent = 'ส่ง';
    const doSend = async (txt: string) => {
      if (!txt.trim()) return;
      try {
        await engine.api('POST', '/chat/' + encodeURIComponent(chatRoom), { text: txt.trim() });
        inp.value = '';
        loadChat();
      } catch (e: any) {
        toast(e?.message || 'ส่งข้อความไม่สำเร็จ');
      }
    };
    send.addEventListener('click', () => doSend(inp.value));
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') doSend(inp.value);
    });
    row.append(inp, send);
    root.append(row, createStickerPicker(engine.art, (code) => doSend(code)));
  }

  /* ---- Auth & Settings Modals ---- */
  function openAuthModal() {
    const box = document.createElement('div');
    const user = document.createElement('input');
    user.className = 'name-input';
    user.placeholder = 'ชื่อผู้ใช้ (a-z 0-9 _ 3-20 ตัว)';
    const pass = document.createElement('input');
    pass.type = 'password';
    pass.className = 'name-input';
    pass.placeholder = 'รหัสผ่าน (6+ ตัว)';
    const pin = document.createElement('input');
    pin.type = 'password';
    pin.className = 'name-input';
    pin.placeholder = 'รหัสกู้คืน (ใช้เมื่อลืมรหัสผ่าน)';
    pin.hidden = true;
    const msg = document.createElement('p');
    msg.className = 'sub';

    let recover = false;
    const recBtn = document.createElement('button');
    recBtn.type = 'button';
    recBtn.className = 'btn alt small';
    recBtn.textContent = 'ลืมรหัสผ่าน?';
    recBtn.addEventListener('click', () => {
      recover = !recover;
      pin.hidden = !recover;
      recBtn.textContent = recover ? 'กลับหน้าล็อกอิน' : 'ลืมรหัสผ่าน?';
    });

    const run = async (mode: 'login' | 'register') => {
      msg.textContent = 'กำลังดำเนินการ…';
      try {
        if (recover) {
          const r = await engine.api('POST', '/auth/recover', { user: user.value.trim(), pin: pin.value.trim(), newPass: pass.value });
          engine.setAccount({ token: r.token, id: String(r.id), user: String(r.user) });
          await engine.pullCloudSave();
          toast('กู้คืนบัญชีสำเร็จ!');
          closeDialog();
          return;
        }
        const d = await engine.api('POST', '/auth/' + mode, { user: user.value.trim(), pass: pass.value, name: engine.S.me.name });
        engine.setAccount({ token: d.token, id: String(d.id), user: String(d.user) });
        await engine.pullCloudSave();
        toast(mode === 'register' ? 'สมัครสมาชิกแล้ว!' : 'เข้าสู่ระบบแล้ว!');
        closeDialog();
      } catch (e: any) {
        msg.textContent = e?.message || 'ไม่สำเร็จ';
      }
    };

    const row = document.createElement('div');
    row.className = 'row';
    const bLogin = document.createElement('button');
    bLogin.type = 'button';
    bLogin.className = 'btn';
    bLogin.textContent = 'เข้าสู่ระบบ';
    bLogin.addEventListener('click', () => run('login'));
    const bReg = document.createElement('button');
    bReg.type = 'button';
    bReg.className = 'btn alt';
    bReg.textContent = 'สมัครสมาชิก';
    bReg.addEventListener('click', () => run('register'));
    row.append(bLogin, bReg, recBtn);
    box.append(user, pass, pin, msg, row);
    openDialog('บัญชีผู้เล่น', [box]);
  }

  /* ---- Top HUD & Bottom Dock Listeners ---- */
  camBtn.addEventListener('click', () => {
    camIdx = (camIdx + 1) % CAM_MODES.length;
    const m = CAM_MODES[camIdx];
    camBtn.textContent = m.label;
    world.setCameraPreset(m.id);
  });

  themeBtn.addEventListener('click', () => {
    const next = isDark() ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('pixel-veg-garden:theme', next);
    syncUI();
  });

  document.getElementById('photoBtn')!.addEventListener('click', () => {
    openPhotoPostcardDialog({
      state: engine.S,
      art: engine.art,
      crops: engine.cat.crops,
      animals: engine.cat.animals,
      houses: engine.cat.houses,
      isDark: isDark(),
      liveEventName: getLiveOpsCached()?.name,
      capture3dSnapshot: () => world.captureSnapshotDataUrl(),
      openDialog,
      closeDialog,
      toast: (m) => toast(m),
    });
  });

  document.getElementById('missionBtn')!.addEventListener('click', () => {
    const ms = engine.S.missions?.list || [];
    const list = document.createElement('div');
    list.className = 'list';
    ms.forEach((m: any, idx: number) => {
      const card = document.createElement('div');
      card.className = 'card';
      const body = document.createElement('div');
      body.className = 'grow';
      const t = document.createElement('div');
      t.className = 'title';
      t.textContent =
        m.type === 'harvest'
          ? `เก็บเกี่ยวผัก ${m.n}/${m.goal} ชิ้น`
          : m.type === 'water'
            ? `รดน้ำแปลงผัก ${m.n}/${m.goal} ครั้ง`
            : `เก็บ${engine.cat.crops[m.key]?.name || 'ผัก'} ${m.n}/${m.goal} ชิ้น`;
      body.append(t);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn small';
      btn.disabled = m.got || m.n < m.goal;
      btn.textContent = m.got ? 'รับแล้ว' : m.n >= m.goal ? 'รับรางวัล' : 'กำลังทำ';
      btn.addEventListener('click', () => {
        engine.claimMission(idx);
        closeDialog();
      });
      card.append(body, btn);
      list.append(card);
    });
    openDialog('ภารกิจประจำวัน', [list]);
  });

  document.getElementById('meBtn')!.addEventListener('click', () => openDrawer('album'));

  document.getElementById('helpBtn')!.addEventListener('click', () => {
    const wrap = document.createElement('div');
    wrap.className = 'list';

    const nameRow = document.createElement('div');
    nameRow.className = 'row';
    const nameIn = document.createElement('input');
    nameIn.className = 'name-input';
    nameIn.maxLength = 20;
    nameIn.value = engine.S.me.name;
    const saveName = document.createElement('button');
    saveName.type = 'button';
    saveName.className = 'btn small';
    saveName.textContent = 'เปลี่ยนชื่อ';
    saveName.addEventListener('click', () => {
      engine.S.me.name = nameIn.value.trim() || 'ชาวสวน';
      engine.commit();
      toast('อัปเดตชื่อฟาร์มแล้ว');
    });
    nameRow.append(nameIn, saveName);
    wrap.append(nameRow);

    const soundBtn = document.createElement('button');
    soundBtn.type = 'button';
    soundBtn.className = 'btn alt';
    soundBtn.textContent = `เสียงเอฟเฟกต์: ${engine.S.sound ? 'เปิด' : 'ปิด'}`;
    soundBtn.addEventListener('click', () => {
      engine.S.sound = !engine.S.sound;
      soundBtn.textContent = `เสียงเอฟเฟกต์: ${engine.S.sound ? 'เปิด' : 'ปิด'}`;
      engine.commit();
    });
    wrap.append(soundBtn);

    if (engine.acct) {
      const outBtn = document.createElement('button');
      outBtn.type = 'button';
      outBtn.className = 'btn alt';
      outBtn.textContent = `ออกจากระบบ (${engine.acct.user})`;
      outBtn.addEventListener('click', async () => {
        await engine.api('POST', '/auth/logout').catch(() => {});
        engine.setAccount(null);
        closeDialog();
      });
      wrap.append(outBtn);
    } else {
      const inBtn = document.createElement('button');
      inBtn.type = 'button';
      inBtn.className = 'btn';
      inBtn.textContent = 'เข้าสู่ระบบ / สมัครสมาชิก';
      inBtn.addEventListener('click', openAuthModal);
      wrap.append(inBtn);
    }

    wrap.append(
      createPWAInstallNode(openDialog, closeDialog, (m) => toast(m)),
      createRecoveryAndBackupUI({
        isSignedIn: () => !!engine.acct,
        api: (m, p, b) => engine.api(m, p, b),
        getLocalState: () => engine.S,
        applyImportedFarm: (f) => {
          const norm = engine.normalize(f);
          if (norm) {
            engine.S = norm;
            engine.commit();
          }
        },
        toast: (m) => toast(m),
        sfx: (n) => engine.sfx(n),
      }),
    );

    openDialog('ตั้งค่าฟาร์ม 3D และบัญชี', [wrap]);
  });

  document.getElementById('seedBtn')!.addEventListener('click', () => {
    shopSubTab = 'veg';
    openDrawer('shop');
  });

  document.querySelectorAll<HTMLButtonElement>('.mode-btn').forEach((b) => {
    b.addEventListener('click', () => {
      engine.tapMode = b.dataset.mode as any;
      engine.fertMode = engine.tapMode === 'fert';
      document.querySelectorAll('.mode-btn').forEach((x) => x.classList.toggle('on', x === b));
    });
  });

  document.getElementById('plantAll')!.addEventListener('click', () => engine.plantAll());
  document.getElementById('waterAll')!.addEventListener('click', () => engine.waterAll());
  document.getElementById('harvestAll')!.addEventListener('click', () => engine.harvestAll());

  const toggleDock = () => {
    dockCollapsed = !dockCollapsed;
    dock3d.hidden = dockCollapsed;
    dockToggle.textContent = dockCollapsed ? '▴ แสดงแถบ (H)' : '▾ ซ่อนแถบ';
  };
  dockToggle.addEventListener('click', toggleDock);

  /* ---- Mobile Landscape & Fullscreen Controls ---- */
  const updateOrientationUI = () => {
    const dismissed = sessionStorage.getItem('pixel-veg-garden:portrait-tip-off') === '1';
    const isPortraitPhone = window.innerHeight > window.innerWidth && window.innerWidth <= 820;
    if (portraitTip) portraitTip.hidden = dismissed || !isPortraitPhone;
    if (landscapeBtn) {
      const isFs = !!document.fullscreenElement;
      landscapeBtn.textContent = isFs ? 'ย่อจอ' : 'แนวนอน';
      landscapeBtn.classList.toggle('on', isFs);
    }
  };

  const enterLandscapeMode = async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen?.();
        const orient = (screen as Screen & { orientation?: { unlock?: () => void } }).orientation;
        orient?.unlock?.();
      } catch {
        // Ignore fullscreen exit errors
      }
      setTimeout(() => {
        world.handleResize();
        updateOrientationUI();
      }, 150);
      return;
    }

    let locked = false;
    try {
      await (stage3d.requestFullscreen?.() ?? document.documentElement.requestFullscreen?.());
    } catch {
      // Fullscreen may be blocked on iOS Safari or restricted contexts
    }
    try {
      const orient = (screen as Screen & { orientation?: { lock?: (o: string) => Promise<void> } }).orientation;
      if (orient?.lock) {
        await orient.lock('landscape');
        locked = true;
      }
    } catch {
      locked = false;
    }
    setTimeout(() => {
      world.handleResize();
      updateOrientationUI();
    }, 160);

    if (locked) {
      if (portraitTip) portraitTip.hidden = true;
      toast('เปิดโหมดแนวนอนเต็มจอแล้ว');
    } else if (window.innerHeight > window.innerWidth) {
      toast('กรุณาหมุนมือถือเป็นแนวนอน (ปลดล็อกการหมุนจอในเครื่อง)');
    } else {
      toast('เปิดโหมดเต็มจอแล้ว');
    }
  };

  landscapeBtn?.addEventListener('click', () => void enterLandscapeMode());
  portraitGoBtn?.addEventListener('click', () => void enterLandscapeMode());
  portraitCloseBtn?.addEventListener('click', () => {
    sessionStorage.setItem('pixel-veg-garden:portrait-tip-off', '1');
    if (portraitTip) portraitTip.hidden = true;
  });

  const handleViewportChange = () => {
    world.handleResize();
    updateOrientationUI();
    setTimeout(() => {
      world.handleResize();
      updateOrientationUI();
    }, 160);
  };
  window.addEventListener('orientationchange', handleViewportChange);
  window.addEventListener('resize', updateOrientationUI);
  document.addEventListener('fullscreenchange', handleViewportChange);
  updateOrientationUI();

  window.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (e.key === 'h' || e.key === 'H') toggleDock();
    if (e.key === 'Escape') {
      closeDialog();
      openDrawer(null);
    }
  });

  /* ---- Main Game Tick (Plots Growth, Robot, Weather, 3D Pest Mole) ---- */
  fetchLiveOpsEvent().then(() => syncUI()).catch(() => {});
  syncUI();
  engine.initSession();

  setInterval(() => {
    engine.tick();
    const now = Date.now();
    if (molePlotIdx < 0 && now >= nextMoleAt && !document.hidden) {
      molePlotIdx = Math.floor(Math.random() * engine.S.plots.length);
      world.setMolePlot(molePlotIdx);
      setTimeout(() => {
        if (molePlotIdx >= 0) {
          molePlotIdx = -1;
          world.setMolePlot(-1);
          nextMoleAt = Date.now() + 34000;
        }
      }, 9000);
    }
    syncUI();
  }, 1000);
}
