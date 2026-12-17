import * as THREE from 'three';
import type { TextureBundle } from './textures.js';

export interface MaterialLibrary {
  grass: THREE.MeshStandardMaterial;
  hillGrass: THREE.MeshStandardMaterial;
  soilDry: THREE.MeshStandardMaterial;
  soilWet: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  woodLight: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  wallCream: THREE.MeshStandardMaterial;
  barnRed: THREE.MeshStandardMaterial;
  path: THREE.MeshStandardMaterial;
  water: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  metalBrass: THREE.MeshStandardMaterial;
  metalCopper: THREE.MeshStandardMaterial;
  metalDark: THREE.MeshStandardMaterial;
  glassWarm: THREE.MeshStandardMaterial;
  foliageLight: THREE.MeshStandardMaterial;
  foliageMid: THREE.MeshStandardMaterial;
  foliageDark: THREE.MeshStandardMaterial;
  pineBark: THREE.MeshStandardMaterial;
  snowCap: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  denim: THREE.MeshStandardMaterial;
  flannelRed: THREE.MeshStandardMaterial;
  strawHat: THREE.MeshStandardMaterial;
  mutatedGlow: THREE.MeshStandardMaterial;
  houseRoofs: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

export function createMaterialLibrary(tex: TextureBundle, isSoftwareGl: boolean): MaterialLibrary {
  const disposables: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const grass = reg(
    new THREE.MeshStandardMaterial({
      map: tex.grassColor,
      bumpMap: tex.grassBump,
      bumpScale: 0.04,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  const hillGrass = reg(
    new THREE.MeshStandardMaterial({
      color: 0x568d34,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const soilDry = reg(
    new THREE.MeshStandardMaterial({
      map: tex.soilDryColor,
      bumpMap: tex.soilBump,
      bumpScale: 0.08,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );

  const soilWet = reg(
    new THREE.MeshStandardMaterial({
      map: tex.soilWetColor,
      bumpMap: tex.soilBump,
      bumpScale: 0.09,
      roughness: 0.42, // Noticeably glossy damp sheen compared to dry soil!
      metalness: 0.05,
    }),
  );

  const wood = reg(
    new THREE.MeshStandardMaterial({
      map: tex.woodColor,
      bumpMap: tex.woodBump,
      bumpScale: 0.04,
      roughness: 0.78,
      metalness: 0.02,
    }),
  );

  const woodDark = reg(
    new THREE.MeshStandardMaterial({
      color: 0x5a361a,
      map: tex.woodColor,
      bumpMap: tex.woodBump,
      bumpScale: 0.04,
      roughness: 0.82,
      metalness: 0.02,
    }),
  );

  const woodLight = reg(
    new THREE.MeshStandardMaterial({
      color: 0xd9a773,
      roughness: 0.74,
      metalness: 0.0,
    }),
  );

  const stone = reg(
    new THREE.MeshStandardMaterial({
      map: tex.stoneColor,
      bumpMap: tex.stoneBump,
      bumpScale: 0.06,
      roughness: 0.86,
      metalness: 0.04,
    }),
  );

  const wallCream = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf7ebd2,
      roughness: 0.82,
      metalness: 0.0,
    }),
  );

  const barnRed = reg(
    new THREE.MeshStandardMaterial({
      color: 0xb93729,
      map: tex.woodColor,
      bumpMap: tex.woodBump,
      bumpScale: 0.03,
      roughness: 0.68,
      metalness: 0.04,
    }),
  );

  const path = reg(
    new THREE.MeshStandardMaterial({
      map: tex.pathColor,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );

  const water = reg(
    isSoftwareGl
      ? new THREE.MeshStandardMaterial({
          color: 0x2f88b8,
          bumpMap: tex.waterBump,
          bumpScale: 0.035,
          roughness: 0.14,
          metalness: 0.25,
          transparent: true,
          opacity: 0.88,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x2f94c4,
          bumpMap: tex.waterBump,
          bumpScale: 0.04,
          roughness: 0.08,
          metalness: 0.05,
          transmission: 0.45,
          thickness: 0.6,
          ior: 1.33,
          clearcoat: 0.85,
          clearcoatRoughness: 0.08,
          transparent: true,
          opacity: 0.9,
        }),
  );

  const metalBrass = reg(
    new THREE.MeshStandardMaterial({
      color: 0xd9a838,
      roughness: 0.26,
      metalness: 0.85,
    }),
  );

  const metalCopper = reg(
    new THREE.MeshStandardMaterial({
      color: 0xc96c3b,
      roughness: 0.28,
      metalness: 0.82,
    }),
  );

  const metalDark = reg(
    new THREE.MeshStandardMaterial({
      color: 0x3b3d42,
      roughness: 0.38,
      metalness: 0.78,
    }),
  );

  const glassWarm = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffe49e,
      emissive: 0xffb84d,
      emissiveIntensity: 0.18,
      roughness: 0.15,
      metalness: 0.15,
    }),
  );

  const foliageLight = reg(
    new THREE.MeshStandardMaterial({
      color: 0x62b43b,
      roughness: 0.72,
      metalness: 0.0,
    }),
  );

  const foliageMid = reg(
    new THREE.MeshStandardMaterial({
      color: 0x3f8f2d,
      roughness: 0.76,
      metalness: 0.0,
    }),
  );

  const foliageDark = reg(
    new THREE.MeshStandardMaterial({
      color: 0x2a6926,
      roughness: 0.8,
      metalness: 0.0,
    }),
  );

  const pineBark = reg(
    new THREE.MeshStandardMaterial({
      color: 0x5c3c22,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );

  const snowCap = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf4f8fc,
      roughness: 0.65,
      metalness: 0.05,
    }),
  );

  const skin = reg(
    new THREE.MeshStandardMaterial({
      color: 0xf2c29b,
      roughness: 0.68,
      metalness: 0.0,
    }),
  );

  const denim = reg(
    new THREE.MeshStandardMaterial({
      color: 0x2e5b88,
      roughness: 0.84,
      metalness: 0.0,
    }),
  );

  const flannelRed = reg(
    new THREE.MeshStandardMaterial({
      color: 0xc94132,
      roughness: 0.82,
      metalness: 0.0,
    }),
  );

  const strawHat = reg(
    new THREE.MeshStandardMaterial({
      color: 0xe6bf68,
      roughness: 0.86,
      metalness: 0.0,
    }),
  );

  const mutatedGlow = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffdf59,
      emissive: 0xffb300,
      emissiveIntensity: 0.6,
      roughness: 0.22,
      metalness: 0.72,
    }),
  );

  // 5 House Roof Colors matching HOUSES[0..4]
  const roofColors = [0xd6962c, 0x2c7cb8, 0x2d8a4b, 0xb8352c, 0x7944a6];
  const houseRoofs = roofColors.map((hex) =>
    reg(
      new THREE.MeshStandardMaterial({
        color: hex,
        map: tex.roofTileColor,
        roughness: 0.56,
        metalness: 0.08,
      }),
    ),
  );

  return {
    grass,
    hillGrass,
    soilDry,
    soilWet,
    wood,
    woodDark,
    woodLight,
    stone,
    wallCream,
    barnRed,
    path,
    water,
    metalBrass,
    metalCopper,
    metalDark,
    glassWarm,
    foliageLight,
    foliageMid,
    foliageDark,
    pineBark,
    snowCap,
    skin,
    denim,
    flannelRed,
    strawHat,
    mutatedGlow,
    houseRoofs,
    dispose() {
      disposables.forEach((m) => m.dispose());
    },
  };
}
