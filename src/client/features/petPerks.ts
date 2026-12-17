import { speciesOf, type PetSpecies } from './animations.js';

export interface PetBuffSummary {
  mutationBonus: number; // fraction e.g. 0.08
  growthSpeedPct: number; // integer %
  orderBonusPct: number; // integer %
  petDropPct: number; // integer %
  xpBonusPct: number; // integer %
  winterBonusPct: number; // integer %
  totalPets: number;
}

const SPECIES_PERK_LABEL: Record<PetSpecies, string> = {
  frog: 'เพิ่มโอกาสผักกลายพันธุ์ขณะรดน้ำ/ฝนตก +4%/ตัว',
  bird: 'ช่วยให้ผักโตเร็วขึ้น +2%/ตัว',
  mammal: 'เพิ่มเหรียญจากออเดอร์ชาวบ้าน +2%/ตัว',
  fowl: 'เพิ่มรายได้ของฝากสัตว์เลี้ยง +5%/ตัว',
  reptile: 'เพิ่มค่าประสบการณ์ (XP) จากการทำฟาร์ม +3%/ตัว',
  arctic: 'เพิ่มรายได้ตกปลาและออเดอร์หน้าหนาว +4%/ตัว',
};

const bondCooldown = new Map<number, number>();

export function getPetBondLevel(S: any, petId: number): { xp: number; level: number; mult: number } {
  const map = S?.x5?.petBond && typeof S.x5.petBond === 'object' ? S.x5.petBond : {};
  const xp = Math.max(0, Number(map[petId]) || 0);
  const level = Math.min(5, 1 + Math.floor(xp / 30));
  return { xp, level, mult: 1 + (level - 1) * 0.15 };
}

export function petBondTap(
  S: any,
  petId: number,
  animalName: string,
  toast: (msg: string, icon?: string) => void,
  imgSrc?: string,
  onAction?: (detail: string) => void,
): boolean {
  const now = Date.now();
  const until = bondCooldown.get(petId) || 0;
  if (now < until) return false;
  bondCooldown.set(petId, now + 45000);

  if (!S.x5) return false;
  if (!S.x5.petBond || typeof S.x5.petBond !== 'object') S.x5.petBond = {};
  const before = getPetBondLevel(S, petId);
  S.x5.petBond[petId] = before.xp + 10;
  const after = getPetBondLevel(S, petId);
  if (after.level > before.level) {
    toast(`${animalName} สนิทสนมขึ้นเป็นระดับ ${after.level}! ของฝากแรงขึ้น +${Math.round((after.mult - 1) * 100)}%`, imgSrc);
  } else {
    toast(`ลูบหัว ${animalName} (+10 ความสนิท)`, imgSrc);
  }
  onAction?.(`bond:${petId}:${after.level}`);
  return true;
}

export function computePetBuffs(S: any, animals: { id: number; name: string }[]): PetBuffSummary {
  const counts: Record<PetSpecies, number> = {
    fowl: 0,
    mammal: 0,
    frog: 0,
    bird: 0,
    reptile: 0,
    arctic: 0,
  };

  const ownedIds = Object.keys(S?.pets || {}).map(Number);
  for (const id of ownedIds) {
    const ani = animals[id];
    if (!ani) continue;
    counts[speciesOf(ani.name)]++;
  }

  return {
    mutationBonus: Math.min(0.24, counts.frog * 0.04),
    growthSpeedPct: Math.min(14, counts.bird * 2),
    orderBonusPct: Math.min(16, counts.mammal * 2),
    petDropPct: Math.min(25, counts.fowl * 5),
    xpBonusPct: Math.min(18, counts.reptile * 3),
    winterBonusPct: Math.min(20, counts.arctic * 4),
    totalPets: ownedIds.length,
  };
}

export function openPetPerksDialog(
  S: any,
  animals: { id: number; name: string; img: string; drop: number }[],
  art: Record<string, any>,
  openDialog: (title: string, nodes: HTMLElement[]) => void,
  closeDialog: () => void,
) {
  const buffs = computePetBuffs(S, animals);
  const wrap = document.createElement('div');

  const summary = document.createElement('div');
  summary.className = 'coop-card';
  const h = document.createElement('div');
  h.className = 'title';
  h.textContent = `โบนัสสัตว์เลี้ยงในสวน (${buffs.totalPets} ตัว)`;
  const listText = document.createElement('div');
  listText.className = 'meta';
  listText.textContent =
    `โตเร็ว +${buffs.growthSpeedPct}% · ออเดอร์ +${buffs.orderBonusPct}% · กลายพันธุ์ +${Math.round(buffs.mutationBonus * 100)}% · ` +
    `ของฝากสัตว์ +${buffs.petDropPct}% · XP +${buffs.xpBonusPct}%`;
  summary.append(h, listText);
  wrap.append(summary);

  const hint = document.createElement('p');
  hint.className = 'sub';
  hint.textContent = 'แตะสัตว์เลี้ยงในสวนหลังบ้านเพื่อเพิ่มความสนิทสนม (สูงสุด Lv.5 เพิ่มเหรียญของฝากสูงสุด +60%)';
  wrap.append(hint);

  const owned = Object.keys(S?.pets || {}).map(Number);
  if (!owned.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = 'ยังไม่มีสัตว์เลี้ยง ลองซื้อน้องไก่หรือน้องแมวจากร้านค้า › สัตว์';
    wrap.append(empty);
  } else {
    const list = document.createElement('div');
    list.className = 'list';
    for (const id of owned) {
      const a = animals[id];
      if (!a) continue;
      const sp = speciesOf(a.name);
      const bond = getPetBondLevel(S, id);
      const card = document.createElement('div');
      card.className = 'card';
      const im = document.createElement('img');
      im.src = a.img || art.g?.coin || '';
      im.className = 'pic';
      const body = document.createElement('div');
      body.className = 'grow';
      const t = document.createElement('div');
      t.className = 'title';
      t.textContent = `${a.name} · ความสนิท Lv.${bond.level}`;
      const m = document.createElement('div');
      m.className = 'meta';
      m.textContent = `${SPECIES_PERK_LABEL[sp]} · ของฝาก x${bond.mult.toFixed(2)}`;
      body.append(t, m);
      card.append(im, body);
      list.append(card);
    }
    wrap.append(list);
  }

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'btn';
  close.textContent = 'ปิด';
  close.style.marginTop = '10px';
  close.addEventListener('click', closeDialog);

  openDialog('สกิลสัตว์เลี้ยงและความสนิทสนม', [wrap, close]);
}
