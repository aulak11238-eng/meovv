import * as THREE from 'three';

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function seededNoise(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  anisotropy = 8,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface TextureBundle {
  grassColor: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  soilDryColor: THREE.CanvasTexture;
  soilWetColor: THREE.CanvasTexture;
  soilBump: THREE.CanvasTexture;
  woodColor: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  stoneColor: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  roofTileColor: THREE.CanvasTexture;
  pathColor: THREE.CanvasTexture;
  waterBump: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy = 8): TextureBundle {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Lush Meadow Grass + Clover Variation
  const [gColC, gColCtx] = makeCanvas(256);
  const [gBmpC, gBmpCtx] = makeCanvas(256);
  const rndGrass = seededNoise(101);
  gColCtx.fillStyle = '#5c9d36';
  gColCtx.fillRect(0, 0, 256, 256);
  gBmpCtx.fillStyle = '#808080';
  gBmpCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i++) {
    const x = rndGrass() * 256;
    const y = rndGrass() * 256;
    const r = 6 + rndGrass() * 18;
    const shade = rndGrass();
    gColCtx.fillStyle =
      shade > 0.65 ? 'rgba(132, 189, 71, 0.28)' : shade > 0.3 ? 'rgba(72, 134, 42, 0.25)' : 'rgba(104, 165, 58, 0.25)';
    gColCtx.beginPath();
    gColCtx.arc(x, y, r, 0, Math.PI * 2);
    gColCtx.fill();
  }
  for (let i = 0; i < 1200; i++) {
    const x = rndGrass() * 256;
    const y = rndGrass() * 256;
    const h = 3 + rndGrass() * 6;
    gColCtx.strokeStyle = rndGrass() > 0.4 ? '#78bd47' : '#4a8529';
    gColCtx.lineWidth = 1.4;
    gColCtx.beginPath();
    gColCtx.moveTo(x, y);
    gColCtx.lineTo(x + (rndGrass() - 0.5) * 3, y - h);
    gColCtx.stroke();

    const b = Math.floor(110 + rndGrass() * 90);
    gBmpCtx.strokeStyle = `rgb(${b},${b},${b})`;
    gBmpCtx.lineWidth = 1.5;
    gBmpCtx.beginPath();
    gBmpCtx.moveTo(x, y);
    gBmpCtx.lineTo(x, y - h);
    gBmpCtx.stroke();
  }
  // Tiny wildflowers & clovers
  for (let i = 0; i < 48; i++) {
    const x = rndGrass() * 256;
    const y = rndGrass() * 256;
    gColCtx.fillStyle = rndGrass() > 0.6 ? '#f4f0b5' : '#dff5b8';
    gColCtx.fillRect(x, y, 2, 2);
  }

  // 2. Dry & Wet Tilled Soil (Furrow rows + loam crumbs)
  const [sDryC, sDryCtx] = makeCanvas(256);
  const [sWetC, sWetCtx] = makeCanvas(256);
  const [sBmpC, sBmpCtx] = makeCanvas(256);
  const rndSoil = seededNoise(202);
  sDryCtx.fillStyle = '#8b5e36';
  sDryCtx.fillRect(0, 0, 256, 256);
  sWetCtx.fillStyle = '#4c3018';
  sWetCtx.fillRect(0, 0, 256, 256);
  sBmpCtx.fillStyle = '#707070';
  sBmpCtx.fillRect(0, 0, 256, 256);

  // Horizontal plowed furrows
  for (let row = 0; row < 8; row++) {
    const cy = row * 32 + 16;
    const dryGrad = sDryCtx.createLinearGradient(0, cy - 14, 0, cy + 14);
    dryGrad.addColorStop(0, '#6a4423');
    dryGrad.addColorStop(0.5, '#a17145');
    dryGrad.addColorStop(1, '#6a4423');
    sDryCtx.fillStyle = dryGrad;
    sDryCtx.fillRect(0, cy - 14, 256, 28);

    const wetGrad = sWetCtx.createLinearGradient(0, cy - 14, 0, cy + 14);
    wetGrad.addColorStop(0, '#36200d');
    wetGrad.addColorStop(0.5, '#5e3c1e');
    wetGrad.addColorStop(1, '#36200d');
    sWetCtx.fillStyle = wetGrad;
    sWetCtx.fillRect(0, cy - 14, 256, 28);

    const bGrad = sBmpCtx.createLinearGradient(0, cy - 14, 0, cy + 14);
    bGrad.addColorStop(0, '#383838');
    bGrad.addColorStop(0.5, '#dcdcdc');
    bGrad.addColorStop(1, '#383838');
    sBmpCtx.fillStyle = bGrad;
    sBmpCtx.fillRect(0, cy - 14, 256, 28);
  }
  for (let i = 0; i < 900; i++) {
    const x = rndSoil() * 256;
    const y = rndSoil() * 256;
    const sz = 1 + rndSoil() * 3;
    sDryCtx.fillStyle = rndSoil() > 0.5 ? 'rgba(65,40,18,0.35)' : 'rgba(182,136,88,0.28)';
    sDryCtx.fillRect(x, y, sz, sz);
    sWetCtx.fillStyle = rndSoil() > 0.5 ? 'rgba(26,15,6,0.45)' : 'rgba(110,74,40,0.3)';
    sWetCtx.fillRect(x, y, sz, sz);
    const bv = Math.floor(60 + rndSoil() * 170);
    sBmpCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    sBmpCtx.fillRect(x, y, sz, sz);
  }

  // 3. Natural Timber Planks
  const [wColC, wColCtx] = makeCanvas(256);
  const [wBmpC, wBmpCtx] = makeCanvas(256);
  const rndWood = seededNoise(303);
  wColCtx.fillStyle = '#9c6634';
  wColCtx.fillRect(0, 0, 256, 256);
  wBmpCtx.fillStyle = '#969696';
  wBmpCtx.fillRect(0, 0, 256, 256);
  for (let p = 0; p < 6; p++) {
    const py = p * (256 / 6);
    const tone = (rndWood() - 0.5) * 18;
    wColCtx.fillStyle = `rgb(${156 + tone},${102 + tone * 0.7},${52 + tone * 0.4})`;
    wColCtx.fillRect(0, py, 256, 256 / 6 - 2);
    wColCtx.fillStyle = '#4f3015';
    wColCtx.fillRect(0, py + 256 / 6 - 2, 256, 2);
    wBmpCtx.fillStyle = '#242424';
    wBmpCtx.fillRect(0, py + 256 / 6 - 2, 256, 2);
  }
  for (let i = 0; i < 400; i++) {
    const x = rndWood() * 256;
    const y = rndWood() * 256;
    const len = 18 + rndWood() * 60;
    wColCtx.strokeStyle = rndWood() > 0.5 ? 'rgba(72,41,16,0.22)' : 'rgba(195,142,88,0.18)';
    wColCtx.lineWidth = 1.2;
    wColCtx.beginPath();
    wColCtx.moveTo(x, y);
    wColCtx.lineTo(x + len, y + (rndWood() - 0.5) * 2);
    wColCtx.stroke();
  }

  // 4. Cobblestone / Masonry Foundation
  const [stColC, stColCtx] = makeCanvas(256);
  const [stBmpC, stBmpCtx] = makeCanvas(256);
  const rndStone = seededNoise(404);
  stColCtx.fillStyle = '#6f6b64';
  stColCtx.fillRect(0, 0, 256, 256);
  stBmpCtx.fillStyle = '#3a3a3a';
  stBmpCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * 22;
    for (let col = -1; col < 6; col++) {
      const x = col * 44 + offset + 3;
      const y = row * 32 + 3;
      const w = 38;
      const h = 26;
      const v = Math.floor(132 + (rndStone() - 0.5) * 34);
      stColCtx.fillStyle = `rgb(${v + 4},${v},${v - 6})`;
      stColCtx.beginPath();
      stColCtx.roundRect(x, y, w, h, 5);
      stColCtx.fill();

      const bv = Math.floor(165 + (rndStone() - 0.5) * 40);
      stBmpCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      stBmpCtx.beginPath();
      stBmpCtx.roundRect(x, y, w, h, 5);
      stBmpCtx.fill();
    }
  }

  // 5. Roof Shingles
  const [rfC, rfCtx] = makeCanvas(256);
  const rndRoof = seededNoise(505);
  rfCtx.fillStyle = '#dcd4c8';
  rfCtx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 10; row++) {
    const off = (row % 2) * 16;
    for (let col = -1; col < 9; col++) {
      const shade = Math.floor(200 + (rndRoof() - 0.5) * 36);
      rfCtx.fillStyle = `rgb(${shade},${shade - 6},${shade - 12})`;
      rfCtx.fillRect(col * 32 + off + 1, row * 25.6 + 1, 30, 23);
    }
  }

  // 6. Gravel / Warm Sand Path
  const [ptC, ptCtx] = makeCanvas(256);
  const rndPath = seededNoise(606);
  ptCtx.fillStyle = '#cfa773';
  ptCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    const x = rndPath() * 256;
    const y = rndPath() * 256;
    const r = 1 + rndPath() * 2.5;
    ptCtx.fillStyle =
      rndPath() > 0.55 ? 'rgba(232,202,155,0.5)' : rndPath() > 0.2 ? 'rgba(155,112,64,0.35)' : 'rgba(118,86,52,0.35)';
    ptCtx.beginPath();
    ptCtx.arc(x, y, r, 0, Math.PI * 2);
    ptCtx.fill();
  }

  // 7. Water Ripple Bump
  const [wtC, wtCtx] = makeCanvas(256);
  wtCtx.fillStyle = '#808080';
  wtCtx.fillRect(0, 0, 256, 256);
  const rndWat = seededNoise(707);
  for (let i = 0; i < 80; i++) {
    const x = rndWat() * 256;
    const y = rndWat() * 256;
    const rx = 14 + rndWat() * 24;
    const ry = 4 + rndWat() * 8;
    wtCtx.strokeStyle = rndWat() > 0.5 ? 'rgba(215,215,215,0.45)' : 'rgba(65,65,65,0.4)';
    wtCtx.lineWidth = 2;
    wtCtx.beginPath();
    wtCtx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    wtCtx.stroke();
  }

  const grassColor = finalizeTexture(gColC, 22, 22, true, aniso);
  const grassBump = finalizeTexture(gBmpC, 22, 22, false, aniso);
  const soilDryColor = finalizeTexture(sDryC, 1, 1, true, aniso);
  const soilWetColor = finalizeTexture(sWetC, 1, 1, true, aniso);
  const soilBump = finalizeTexture(sBmpC, 1, 1, false, aniso);
  const woodColor = finalizeTexture(wColC, 2, 2, true, aniso);
  const woodBump = finalizeTexture(wBmpC, 2, 2, false, aniso);
  const stoneColor = finalizeTexture(stColC, 3, 2, true, aniso);
  const stoneBump = finalizeTexture(stBmpC, 3, 2, false, aniso);
  const roofTileColor = finalizeTexture(rfC, 3, 3, true, aniso);
  const pathColor = finalizeTexture(ptC, 6, 3, true, aniso);
  const waterBump = finalizeTexture(wtC, 4, 4, false, aniso);

  return {
    grassColor,
    grassBump,
    soilDryColor,
    soilWetColor,
    soilBump,
    woodColor,
    woodBump,
    stoneColor,
    stoneBump,
    roofTileColor,
    pathColor,
    waterBump,
    dispose() {
      [
        grassColor,
        grassBump,
        soilDryColor,
        soilWetColor,
        soilBump,
        woodColor,
        woodBump,
        stoneColor,
        stoneBump,
        roofTileColor,
        pathColor,
        waterBump,
      ].forEach((t) => t.dispose());
    },
  };
}
