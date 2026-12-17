export interface CraftRecipe {
  id: string;
  name: string;
  icon: string;
  level: number;
  inputs: { kind: 'inv' | 'ore'; key: string; name: string; qty: number; img: string }[];
  rewardCoins: number;
  rewardXp: number;
  rewardFert?: number;
}

export interface CargoOrder {
  id: string;
  title: string;
  expiresAt: number;
  reqs: { kind: 'inv' | 'ore'; key: string; name: string; qty: number; img: string }[];
  rewardCoins: number;
  rewardFert: number;
  seasonPts: number;
}

export interface CraftBridge {
  art: Record<string, any>;
  crops: { id: number; name: string; img: string }[];
  getState: () => any;
  isSignedIn: () => boolean;
  api: (method: string, path: string, body?: unknown) => Promise<any>;
  addXP: (xp: number) => void;
  addSeasonPts: (pts: number) => void;
  toast: (msg: string, icon?: string) => void;
  sfx: (name: string) => void;
  commit: () => void;
  refreshPanel: () => void;
}

function ownedCount(S: any, kind: 'inv' | 'ore', key: string): number {
  if (kind === 'ore') return S?.x5?.ore?.[Number(key)] || 0;
  return S?.inv?.[key] || 0;
}

function deductItem(S: any, kind: 'inv' | 'ore', key: string, qty: number) {
  if (kind === 'ore') {
    S.x5.ore[Number(key)] = Math.max(0, (S.x5.ore[Number(key)] || 0) - qty);
  } else {
    S.inv[key] = (S.inv[key] || 0) - qty;
    if (S.inv[key] <= 0) delete S.inv[key];
  }
}

export function getCraftRecipes(b: CraftBridge): CraftRecipe[] {
  const art = b.art;
  return [
    {
      id: 'herb_salad',
      name: 'ชุดสลัดสมุนไพรกรอบ',
      icon: art.dish?.[0] || art.veg?.[17] || '',
      level: 1,
      inputs: [
        { kind: 'inv', key: '0', name: b.crops[0]?.name || 'ผักสด', qty: 3, img: b.crops[0]?.img || '' },
        { kind: 'inv', key: '1', name: b.crops[1]?.name || 'มะเขือเทศ', qty: 2, img: b.crops[1]?.img || '' },
      ],
      rewardCoins: 95,
      rewardXp: 18,
    },
    {
      id: 'orchard_tonic',
      name: 'น้ำผลไม้ป่าผสมแร่เงิน',
      icon: art.dish?.[5] || art.fr?.[0] || '',
      level: 4,
      inputs: [
        { kind: 'inv', key: 'f0', name: 'มะนาว', qty: 2, img: art.fr?.[0] || '' },
        { kind: 'inv', key: 'w2', name: 'เห็ดฟาง', qty: 1, img: art.wild?.[2] || '' },
        { kind: 'ore', key: '0', name: 'แร่เหล็ก', qty: 2, img: art.ore?.[0] || '' },
      ],
      rewardCoins: 420,
      rewardXp: 55,
      rewardFert: 1,
    },
    {
      id: 'snow_sushi',
      name: 'ข้าวปั้นปลาแซลมอนพิเศษ',
      icon: art.dish?.[12] || art.fish?.[3] || '',
      level: 7,
      inputs: [
        { kind: 'inv', key: 'x3', name: 'ปลาแซลมอน', qty: 1, img: art.fish?.[3] || '' },
        { kind: 'inv', key: '4', name: b.crops[4]?.name || 'กะหล่ำปลี', qty: 3, img: b.crops[4]?.img || '' },
        { kind: 'ore', key: '1', name: 'แร่เงิน', qty: 1, img: art.ore?.[1] || '' },
      ],
      rewardCoins: 680,
      rewardXp: 90,
      rewardFert: 1,
    },
    {
      id: 'golden_feast',
      name: 'กล่องเสบียงทองคำครบสูตร',
      icon: art.dish?.[17] || art.g?.gem || '',
      level: 10,
      inputs: [
        { kind: 'inv', key: 'd0', name: 'สลัดผักสวนครัว', qty: 1, img: art.dish?.[0] || '' },
        { kind: 'inv', key: 'f6', name: 'มะม่วง', qty: 2, img: art.fr?.[6] || '' },
        { kind: 'ore', key: '2', name: 'แร่ทอง', qty: 1, img: art.ore?.[2] || '' },
      ],
      rewardCoins: 1450,
      rewardXp: 160,
      rewardFert: 2,
    },
  ];
}

function ensureCargoOrders(S: any, b: CraftBridge): CargoOrder[] {
  const now = Date.now();
  if (!S.x5) S.x5 = {};
  if (!Array.isArray(S.x5.cargoRush) || S.x5.cargoRush.length === 0) {
    S.x5.cargoRush = generateCargoBatch(S, b, now);
  }
  const list = S.x5.cargoRush as CargoOrder[];
  let changed = false;
  for (let i = 0; i < list.length; i++) {
    if (!list[i] || list[i].expiresAt <= now) {
      list[i] = generateSingleCargo(S, b, now, i);
      changed = true;
    }
  }
  if (changed) S.x5.cargoRush = list;
  return list;
}

function generateSingleCargo(S: any, b: CraftBridge, now: number, slot: number): CargoOrder {
  const unlocked = b.crops.filter((c) => (c as any).lvl <= Math.max(1, S.level || 1));
  const c1 = unlocked[Math.floor(Math.random() * unlocked.length)] || b.crops[0];
  const c2 = unlocked[Math.floor(Math.random() * unlocked.length)] || b.crops[1] || c1;
  const qty1 = 3 + (slot % 3) * 2;
  const qty2 = 2 + Math.floor(Math.random() * 3);

  const reqs: CargoOrder['reqs'] = [
    { kind: 'inv', key: String(c1.id), name: c1.name, qty: qty1, img: c1.img },
    { kind: 'inv', key: String(c2.id), name: c2.name, qty: qty2, img: c2.img },
  ];
  if (S.level >= 7 && slot === 2) {
    reqs.push({ kind: 'ore', key: '0', name: 'แร่เหล็ก', qty: 2, img: b.art.ore?.[0] || '' });
  }

  return {
    id: `cr_${now}_${slot}`,
    title: slot === 0 ? 'เรือด่วนริมน้ำ' : slot === 1 ? 'ขบวนส่งตลาดเช้า' : 'เรือขนส่งพิเศษ',
    expiresAt: now + 10 * 60e3,
    reqs,
    rewardCoins: 140 + S.level * 25 + slot * 75,
    rewardFert: slot === 2 ? 2 : 1,
    seasonPts: 15 + slot * 10,
  };
}

function generateCargoBatch(S: any, b: CraftBridge, now: number): CargoOrder[] {
  return [0, 1, 2].map((i) => generateSingleCargo(S, b, now, i));
}

export function renderCraftAndCargo(root: HTMLElement, b: CraftBridge) {
  const S = b.getState();

  const h1 = document.createElement('h3');
  h1.textContent = 'โรงแปรรูปข้ามโซน (Craft Chains)';
  const p1 = document.createElement('p');
  p1.className = 'sub';
  p1.textContent = 'นำผัก ผลไม้ ปลา ของป่า และแร่จากหลายพื้นที่มาแปรรูปเพิ่มมูลค่า';
  root.append(h1, p1);

  const recipes = getCraftRecipes(b);
  const list1 = document.createElement('div');
  list1.className = 'list';

  for (const r of recipes) {
    const locked = S.level < r.level;
    const canCraft = !locked && r.inputs.every((inp) => ownedCount(S, inp.kind, inp.key) >= inp.qty);

    const card = document.createElement('div');
    card.className = 'card';
    const pic = document.createElement('img');
    pic.src = r.icon;
    pic.className = 'pic';

    const body = document.createElement('div');
    body.className = 'grow';
    const title = document.createElement('div');
    title.className = 'title';
    title.textContent = `${r.name} (Lv.${r.level})`;

    const ingRow = document.createElement('div');
    ingRow.className = 'craft-ing-row';
    for (const inp of r.inputs) {
      const have = ownedCount(S, inp.kind, inp.key);
      const chip = document.createElement('span');
      chip.className = 'craft-ing' + (have >= inp.qty ? ' ok' : '');
      const im = document.createElement('img');
      im.src = inp.img;
      chip.append(im, document.createTextNode(`${inp.name} ${have}/${inp.qty}`));
      ingRow.append(chip);
    }

    const rewardMeta = document.createElement('div');
    rewardMeta.className = 'meta';
    rewardMeta.textContent = `รับ ${r.rewardCoins.toLocaleString()} เหรียญ · +${r.rewardXp} XP${
      r.rewardFert ? ` · ปุ๋ย +${r.rewardFert}` : ''
    }`;
    body.append(title, ingRow, rewardMeta);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn small';
    btn.disabled = !canCraft;
    btn.textContent = locked ? `Lv.${r.level}` : 'แปรรูป';
    btn.addEventListener('click', async () => {
      if (!r.inputs.every((inp) => ownedCount(S, inp.kind, inp.key) >= inp.qty)) return;
      for (const inp of r.inputs) deductItem(S, inp.kind, inp.key, inp.qty);

      let finalCoins = r.rewardCoins;
      let finalXp = r.rewardXp;
      if (b.isSignedIn()) {
        try {
          const res = await b.api('POST', '/farm/action', {
            kind: 'craft',
            detail: r.id,
            coinsDelta: r.rewardCoins,
            xpDelta: r.rewardXp,
          });
          finalCoins = res.grantedCoins ?? r.rewardCoins;
          finalXp = res.grantedXp ?? r.rewardXp;
        } catch {
          // Offline / guest fallback
        }
      }

      S.coins += finalCoins;
      if (r.rewardFert) S.fert += r.rewardFert;
      b.addXP(finalXp);
      b.sfx('coin');
      b.toast(`แปรรูป ${r.name} สำเร็จ! +${finalCoins.toLocaleString()} เหรียญ`, r.icon);
      b.commit();
      b.refreshPanel();
    });

    card.append(pic, body, btn);
    list1.append(card);
  }
  root.append(list1);

  // Cargo Rush Section
  const h2 = document.createElement('h3');
  h2.style.marginTop = '14px';
  h2.textContent = 'เรือด่วนขนส่ง (Cargo Rush)';
  const p2 = document.createElement('p');
  p2.className = 'sub';
  p2.textContent = 'ส่งของให้ทันเวลา 10 นาที เพื่อรับเหรียญก้อน ปุ๋ย และแต้มฤดูกาล!';
  root.append(h2, p2);

  const cargos = ensureCargoOrders(S, b);
  const now = Date.now();
  const list2 = document.createElement('div');
  list2.className = 'list';

  cargos.forEach((cargo, idx) => {
    const canFill = cargo.reqs.every((q) => ownedCount(S, q.kind, q.key) >= q.qty);
    const secLeft = Math.max(0, Math.ceil((cargo.expiresAt - now) / 1000));
    const mm = Math.floor(secLeft / 60);
    const ss = String(secLeft % 60).padStart(2, '0');

    const card = document.createElement('div');
    card.className = 'card';
    const pic = document.createElement('img');
    pic.src = b.art.town?.ship || b.art.car?.[0] || '';
    pic.className = 'pic';

    const body = document.createElement('div');
    body.className = 'grow';
    const t = document.createElement('div');
    t.className = 'title';
    t.textContent = `${cargo.title} · เหลือ ${mm}:${ss}`;

    const reqRow = document.createElement('div');
    reqRow.className = 'craft-ing-row';
    for (const q of cargo.reqs) {
      const have = ownedCount(S, q.kind, q.key);
      const chip = document.createElement('span');
      chip.className = 'craft-ing' + (have >= q.qty ? ' ok' : '');
      const im = document.createElement('img');
      im.src = q.img;
      chip.append(im, document.createTextNode(`${q.name} ${have}/${q.qty}`));
      reqRow.append(chip);
    }

    const reward = document.createElement('div');
    reward.className = 'meta';
    reward.textContent = `รางวัล: ${cargo.rewardCoins.toLocaleString()} เหรียญ · ปุ๋ย +${cargo.rewardFert} · +${cargo.seasonPts} แต้มฤดูกาล`;
    body.append(t, reqRow, reward);

    const goBtn = document.createElement('button');
    goBtn.type = 'button';
    goBtn.className = 'btn small';
    goBtn.disabled = !canFill;
    goBtn.textContent = 'ส่งด่วน';
    goBtn.addEventListener('click', async () => {
      if (!cargo.reqs.every((q) => ownedCount(S, q.kind, q.key) >= q.qty)) return;
      for (const q of cargo.reqs) deductItem(S, q.kind, q.key, q.qty);

      let coins = cargo.rewardCoins;
      if (b.isSignedIn()) {
        try {
          const res = await b.api('POST', '/farm/action', {
            kind: 'cargo_rush',
            detail: cargo.id,
            coinsDelta: cargo.rewardCoins,
            xpDelta: 40,
          });
          coins = res.grantedCoins ?? cargo.rewardCoins;
        } catch {
          // Offline fallback
        }
      }

      S.coins += coins;
      S.fert += cargo.rewardFert;
      b.addSeasonPts(cargo.seasonPts);
      b.addXP(40);
      S.x5.cargoRush[idx] = generateSingleCargo(S, b, Date.now(), idx);
      b.sfx('level');
      b.toast(`ส่งเรือด่วนสำเร็จ! +${coins.toLocaleString()} เหรียญ & ปุ๋ย +${cargo.rewardFert}`, b.art.town?.ship);
      b.commit();
      b.refreshPanel();
    });

    card.append(pic, body, goBtn);
    list2.append(card);
  });

  root.append(list2);
}
