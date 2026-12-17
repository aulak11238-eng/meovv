import { playPestHitSound } from './animations.js';

export interface PestContext {
  fieldEl: HTMLElement;
  art: Record<string, any>;
  getPlotCount: () => number;
  getLevel: () => number;
  isSoundOn: () => boolean;
  onReward: (coins: number, fert: number, xp: number) => void;
}

let activeButton: HTMLButtonElement | null = null;
let despawnTimer = 0;
let nextSpawnAt = Date.now() + 28000;

export function tickPestMinigame(now: number, ctx: PestContext) {
  if (document.hidden || activeButton || now < nextSpawnAt) return;
  if (!ctx.fieldEl.offsetParent) {
    nextSpawnAt = now + 10000;
    return;
  }

  const plotBtns = ctx.fieldEl.querySelectorAll<HTMLElement>('.plot:not(.locked)');
  if (!plotBtns.length) {
    nextSpawnAt = now + 15000;
    return;
  }

  const targetPlot = plotBtns[Math.floor(Math.random() * plotBtns.length)];
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'pest-pop';
  btn.setAttribute('aria-label', 'ไล่ตัวตุ่นป่วนสวน เพื่อรับโบนัส');

  const sprite = document.createElement('img');
  // Use cute wild/animal sprite as mole/garden visitor
  sprite.src = ctx.art.animals?.[44] || ctx.art.wild?.[2] || ctx.art.g?.potion || '';
  sprite.alt = 'ตัวตุ่นป่วนสวน';
  btn.append(sprite);

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!activeButton) return;
    clearTimeout(despawnTimer);
    activeButton.remove();
    activeButton = null;
    nextSpawnAt = Date.now() + 35000 + Math.floor(Math.random() * 25000);

    playPestHitSound(ctx.isSoundOn());
    const lvl = ctx.getLevel();
    const coins = 25 + lvl * 8;
    const fert = Math.random() < 0.45 ? 1 : 0;
    const xp = 10 + Math.floor(lvl * 1.5);
    ctx.onReward(coins, fert, xp);
  });

  targetPlot.append(btn);
  activeButton = btn;

  despawnTimer = window.setTimeout(() => {
    if (activeButton) {
      activeButton.remove();
      activeButton = null;
    }
    nextSpawnAt = Date.now() + 30000 + Math.floor(Math.random() * 25000);
  }, 8500);
}
