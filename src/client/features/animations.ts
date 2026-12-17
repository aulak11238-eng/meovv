export type PetSpecies = 'fowl' | 'mammal' | 'frog' | 'bird' | 'reptile' | 'arctic';

const FOWL_RE = /ไก่|เป็ด|ห่าน|ไก่งวง/;
const FROG_RE = /กบ|คางคก/;
const BIRD_RE = /นก|หงส์|อีกา/;
const REPTILE_RE = /เต่า|จิ้งจก|งู|กิ้งก่า|จระเข้/;
const ARCTIC_RE = /เพนกวิน|เรนเดียร์|โคอาล่า|ฮัสกี้/;

export function speciesOf(name: string): PetSpecies {
  if (FOWL_RE.test(name)) return 'fowl';
  if (FROG_RE.test(name)) return 'frog';
  if (BIRD_RE.test(name)) return 'bird';
  if (REPTILE_RE.test(name)) return 'reptile';
  if (ARCTIC_RE.test(name)) return 'arctic';
  return 'mammal';
}

export function speciesLabel(sp: PetSpecies): string {
  switch (sp) {
    case 'fowl': return 'จิกอาหาร + กระพือปีก';
    case 'frog': return 'กระโดดเด้งดึ๋ง';
    case 'bird': return 'บินลอย + ขยับปีก';
    case 'reptile': return 'คลานเนิบ + เงาเปลือก';
    case 'arctic': return 'เดินเตาะแตะ';
    case 'mammal': return 'กระดิกหาง + กระโดดเล่น';
  }
}

/* ---------- Procedural Web Audio Sounds (Pet Species & Mutation Chime) ---------- */
let fxCtx: AudioContext | null = null;
function playNotes(notes: [number, number, number, OscillatorType?][], soundOn = true) {
  if (!soundOn) return;
  if ((navigator as any).userActivation && !(navigator as any).userActivation.hasBeenActive) return;
  try {
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    fxCtx = fxCtx || new AudioCtor();
    if (fxCtx.state === 'suspended') fxCtx.resume();
    const t0 = fxCtx.currentTime;
    for (const [freq, at, dur, type] of notes) {
      const o = fxCtx.createOscillator();
      const g = fxCtx.createGain();
      o.type = type || 'triangle';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.035, t0 + at);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g).connect(fxCtx.destination);
      o.start(t0 + at);
      o.stop(t0 + at + dur + 0.02);
    }
  } catch {
    // Web Audio not available
  }
}

export function playPetSound(species: PetSpecies, soundOn = true) {
  switch (species) {
    case 'fowl':
      playNotes([[680, 0, 0.06, 'triangle'], [860, 0.07, 0.07, 'triangle']], soundOn);
      break;
    case 'frog':
      playNotes([[190, 0, 0.07, 'sawtooth'], [270, 0.08, 0.09, 'sawtooth']], soundOn);
      break;
    case 'bird':
      playNotes([[1180, 0, 0.06, 'sine'], [1480, 0.07, 0.08, 'sine'], [1320, 0.16, 0.07, 'sine']], soundOn);
      break;
    case 'reptile':
      playNotes([[280, 0, 0.09, 'sine'], [240, 0.1, 0.1, 'sine']], soundOn);
      break;
    case 'arctic':
      playNotes([[520, 0, 0.06, 'square'], [740, 0.08, 0.08, 'triangle']], soundOn);
      break;
    default:
      playNotes([[440, 0, 0.07, 'triangle'], [580, 0.08, 0.09, 'triangle']], soundOn);
  }
}

export function playMutationChime(soundOn = true) {
  playNotes([[659, 0, 0.08, 'sine'], [880, 0.07, 0.09, 'sine'], [1318, 0.15, 0.16, 'triangle']], soundOn);
}

export function playPestHitSound(soundOn = true) {
  playNotes([[320, 0, 0.05, 'square'], [640, 0.05, 0.07, 'triangle'], [960, 0.12, 0.11, 'sine']], soundOn);
}

export function decoratePetElement(el: HTMLElement, animalName: string, isSoundOn?: () => boolean) {
  const sp = speciesOf(animalName);
  el.dataset.species = sp;
  el.addEventListener('click', () => {
    el.classList.remove('pet-joy');
    void el.offsetWidth;
    el.classList.add('pet-joy');
    setTimeout(() => el.classList.remove('pet-joy'), 600);
    playPetSound(sp, isSoundOn ? isSoundOn() : true);
  });
}

export function spawnDustPuff(container: HTMLElement | null, xPct: number, yPct: number) {
  if (!container || document.documentElement.dataset.anim === 'off') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const puff = document.createElement('i');
  puff.className = 'dust-puff';
  puff.style.left = `${xPct}%`;
  puff.style.top = `${yPct}%`;
  container.append(puff);
  setTimeout(() => puff.remove(), 580);
}

let lastAtmosSplash = 0;
export function syncSceneAtmosphere(sceneEl: HTMLElement | null, weatherKey: string, isDark: boolean) {
  if (!sceneEl) return;
  const off = document.documentElement.dataset.anim === 'off' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const existingFlies = sceneEl.querySelectorAll('.firefly');

  if (isDark && !off) {
    if (existingFlies.length === 0) {
      const spots = [
        [16, 48, 0],
        [34, 62, -1.2],
        [56, 42, -2.4],
        [74, 58, -0.7],
        [86, 45, -3.1],
      ];
      for (const [x, y, delay] of spots) {
        const fly = document.createElement('i');
        fly.className = 'firefly';
        fly.style.left = `${x}%`;
        fly.style.top = `${y}%`;
        fly.style.animationDelay = `${delay}s`;
        sceneEl.append(fly);
      }
    }
  } else if (existingFlies.length) {
    existingFlies.forEach((f) => f.remove());
  }

  const now = Date.now();
  if ((weatherKey === 'rain' || weatherKey === 'storm') && !off && now - lastAtmosSplash > 900) {
    lastAtmosSplash = now;
    const sp = document.createElement('i');
    sp.className = 'rain-splash';
    sp.style.left = `${12 + Math.random() * 76}%`;
    sp.style.top = `${72 + Math.random() * 20}%`;
    sceneEl.append(sp);
    setTimeout(() => sp.remove(), 620);
  }
}

export function triggerToolSwing(btnId: string) {
  const el = document.getElementById(btnId);
  if (!el) return;
  el.classList.remove('anim-swing');
  void el.offsetWidth;
  el.classList.add('anim-swing');
  setTimeout(() => el.classList.remove('anim-swing'), 450);
}

export function triggerWaterSplash(plotEl: HTMLElement | undefined) {
  if (!plotEl) return;
  plotEl.classList.remove('just-watered');
  void plotEl.offsetWidth;
  plotEl.classList.add('just-watered');
  setTimeout(() => plotEl.classList.remove('just-watered'), 600);
}

export interface ShowcaseEntry {
  title: string;
  tag: string;
  img: string;
  animClass: string;
  species?: PetSpecies;
  desc: string;
}

export function openAnimationShowcase(
  art: Record<string, any>,
  openDialog: (title: string, nodes: HTMLElement[], cleanup?: () => void) => void,
  closeDialog: () => void,
) {
  const wrap = document.createElement('div');

  const intro = document.createElement('p');
  intro.className = 'sub';
  intro.textContent = 'ทุกตัวละคร สัตว์แต่ละสายพันธุ์ ผักแต่ละระยะ และไอเทมในสวนมีแอนิเมชั่นและเสียงเฉพาะตัว แตะที่การ์ดเพื่อดูท่าตอบสนอง';
  wrap.append(intro);

  const toggleRow = document.createElement('div');
  toggleRow.className = 'row';
  const current = document.documentElement.dataset.anim !== 'off';
  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'btn small ' + (current ? '' : 'alt');
  toggleBtn.textContent = current ? 'แอนิเมชั่นทั้งหมด: เปิดอยู่' : 'แอนิเมชั่นทั้งหมด: ปิดอยู่';
  toggleBtn.addEventListener('click', () => {
    const isOff = document.documentElement.dataset.anim === 'off';
    if (isOff) {
      delete document.documentElement.dataset.anim;
      localStorage.setItem('pixel-veg-garden:anim', 'on');
      toggleBtn.textContent = 'แอนิเมชั่นทั้งหมด: เปิดอยู่';
      toggleBtn.className = 'btn small';
    } else {
      document.documentElement.dataset.anim = 'off';
      localStorage.setItem('pixel-veg-garden:anim', 'off');
      toggleBtn.textContent = 'แอนิเมชั่นทั้งหมด: ปิดอยู่';
      toggleBtn.className = 'btn small alt';
    }
  });
  toggleRow.append(toggleBtn);
  wrap.append(toggleRow);

  const entries: ShowcaseEntry[] = [
    { title: 'ต้นอ่อน (Sprout)', tag: 'เด้งขึ้น + โยกตามลม', img: art.v?.grass1 || art.veg?.[17], animClass: 'plot s-sprout', desc: 'งอกพุ่งขึ้นแล้วพริ้วตามสายลม' },
    { title: 'ผักสุกพร้อมเก็บ', tag: 'กระเด้ง + ออร่าทอง', img: art.veg?.[17], animClass: 'plot s-ripe', desc: 'เด้งเรียกร้องความสนใจพร้อมเก็บเกี่ยว' },
    { title: 'ผักกลายพันธุ์ ★', tag: 'ออร่าสีรุ้ง 2.5x', img: art.veg?.[24] || art.veg?.[18], animClass: 'plot s-ripe mutated', desc: 'เกิดจากฝนหรือเพื่อนช่วยรดน้ำ มูลค่า 2.5 เท่า' },
    { title: 'ไก่ / เป็ด (สัตว์ปีก)', tag: 'จิกอาหาร + เสียงร้อง', img: art.animals?.[29], animClass: 'pet', species: 'fowl', desc: 'ก้มจิกเป็นจังหวะและกระพือปีก' },
    { title: 'แมว / หมา (สัตว์เลี้ยง)', tag: 'กระดิก + ย่อตัวเล่น', img: art.animals?.[3], animClass: 'pet', species: 'mammal', desc: 'กระโดดเล่นและยืดตัวน่ารัก' },
    { title: 'กบ (สะเทินน้ำ)', tag: 'กระโดด + เสียงอ๊บ', img: art.animals?.[39], animClass: 'pet', species: 'frog', desc: 'ย่อตัวก่อนดีดกระโดดขึ้นสูง' },
    { title: 'นก / นกฮูก (สัตว์บิน)', tag: 'บินลอย + เสียงจิ๊บ', img: art.animals?.[37], animClass: 'pet', species: 'bird', desc: 'ลอยโฉบขึ้นลงเบาๆ' },
    { title: 'เต่า (สัตว์เลื้อยคลาน)', tag: 'คลานเนิบซ้ายขวา', img: art.animals?.[41], animClass: 'pet', species: 'reptile', desc: 'โยกซ้ายขวาช้าๆ อย่างมั่นคง' },
    { title: 'เพนกวิน (เขตหนาว)', tag: 'เดินเตาะแตะสลับข้าง', img: art.animals?.[26], animClass: 'pet', species: 'arctic', desc: 'โยกตัวซ้ายขวาดุ๊กดิ๊ก' },
    { title: 'หุ่นยนต์ผู้ช่วย', tag: 'ลอยตัว + ไฟเสาอากาศ', img: art.robot?.[3], animClass: 's-robot is-active', desc: 'ลอยตัวเหนือพื้นขณะช่วยรดน้ำและเก็บผัก' },
    { title: 'กล่องของขวัญประจำวัน', tag: 'กระเด้ง + แสงวิบวับ', img: art.g?.chest, animClass: 's-chest', desc: 'ส่องประกายเตือนให้มารับของฟรี' },
    { title: 'เครื่องมือฟาร์ม', tag: 'เหวี่ยง + แรงกระแทก', img: art.t?.hose || art.t?.trowel, animClass: 'tool anim-swing', desc: 'แกว่งใช้งานพร้อมเอฟเฟกต์ละอองน้ำ' },
  ];

  const grid = document.createElement('div');
  grid.className = 'anim-showcase-grid';

  for (const item of entries) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'anim-card';
    card.title = item.desc;

    const stage = document.createElement('div');
    stage.className = 'anim-stage ' + item.animClass;
    if (item.species) stage.dataset.species = item.species;

    const im = document.createElement('img');
    im.src = item.img || '';
    im.alt = item.title;
    if (item.animClass.includes('plot')) im.className = 'crop';

    stage.append(im);
    const titleEl = document.createElement('div');
    titleEl.className = 'anim-label';
    titleEl.textContent = item.title;
    const tagEl = document.createElement('div');
    tagEl.className = 'anim-tag';
    tagEl.textContent = item.tag;

    card.append(stage, titleEl, tagEl);
    card.addEventListener('click', () => {
      if (item.species) {
        stage.classList.remove('pet-joy');
        void stage.offsetWidth;
        stage.classList.add('pet-joy');
        playPetSound(item.species, true);
      } else {
        im.style.animation = 'none';
        void im.offsetWidth;
        im.style.animation = '';
        playMutationChime(true);
      }
    });
    grid.append(card);
  }

  wrap.append(grid);
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'btn';
  close.textContent = 'ปิด';
  close.style.marginTop = '12px';
  close.addEventListener('click', closeDialog);

  openDialog('สมุดแอนิเมชั่นตัวละครและไอเทม', [wrap, close]);
}
