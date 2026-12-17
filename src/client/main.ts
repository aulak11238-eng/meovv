import './styles/hud3d.css';
import { initPWA } from './features/pwa.js';
import { fetchLiveOpsEvent } from './features/socialHub.js';
import { buildCatalog } from './game/catalog.js';
import { GameEngine } from './game/engine.js';
import { mount3DFarmApp } from './ui/app3d.js';

async function bootstrap() {
  const savedTheme = localStorage.getItem('pixel-veg-garden:theme');
  if (savedTheme === 'dark' || savedTheme === 'light') {
    document.documentElement.dataset.theme = savedTheme;
  }
  if (localStorage.getItem('pixel-veg-garden:anim') === 'off') {
    document.documentElement.dataset.anim = 'off';
  }

  const offlineBanner = document.getElementById('offlineBanner');
  initPWA((offline) => {
    if (offlineBanner) offlineBanner.hidden = !offline;
  });
  fetchLiveOpsEvent().catch(() => {});

  const res = await fetch('/assets/art.json');
  const art = res.ok ? await res.json() : {};
  const catalog = buildCatalog(art);
  const engine = new GameEngine(art, catalog);

  mount3DFarmApp(engine);
}

bootstrap().catch((err) => {
  console.error('[3D bootstrap error]', err);
});
