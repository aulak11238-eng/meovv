import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { AnimalDef, CropDef, DecorDef } from '../game/catalog.js';
import { MAX_PLOTS } from '../game/catalog.js';
import { createMaterialLibrary, type MaterialLibrary } from './materials.js';
import {
  animateAnimalRig,
  animateFarmerRig,
  buildBarn3D,
  buildChest3D,
  buildCropVisual,
  buildDecor3D,
  buildHouse3D,
  buildMarketStall3D,
  buildMoleRig,
  buildRobotRig,
  createAnimalRig,
  createFarmerRig,
  type AnimalRig,
  type FarmerActionMode,
  type FarmerRig,
} from './models.js';
import { createProceduralTextures, type TextureBundle } from './textures.js';

export type CameraPreset = 'overview' | 'field' | 'yard' | 'farmer';

export interface WorldSyncState {
  plots: (null | { c: number; p: number; t: number; w: boolean; m?: boolean; g: number })[];
  house: number;
  decor: Record<string, boolean>;
  pets: Record<number, number>;
  weatherKey: string;
  isDark: boolean;
  seasonTheme?: 'summer' | 'rainy' | 'winter';
  chestReady: boolean;
  hasRobot: boolean;
  robotOn: boolean;
  nextPlotPrice: number | null;
  animOff: boolean;
}

export interface WorldCallbacks {
  onPlotTap: (index: number) => void;
  onLockedPlotTap: () => void;
  onPetTap: (petId: number) => void;
  onHouseTap: () => void;
  onBarnTap: () => void;
  onShopTap: () => void;
  onChestTap: () => void;
  onMoleTap: () => void;
  onHoverPlot?: (index: number) => void;
  getNow: () => number;
  getPlotProgress: (pl: { p: number; t: number; w: boolean; g: number }, now: number) => number;
  crops: CropDef[];
  animals: AnimalDef[];
  decors: DecorDef[];
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(18, 28, 12, 0.48)');
  grad.addColorStop(0.55, 'rgba(18, 28, 12, 0.22)');
  grad.addColorStop(1, 'rgba(18, 28, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function groundHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  if (dist <= 16.5) return 0;
  const t = Math.min(1, (dist - 16.5) / 26);
  const hills =
    Math.sin(x * 0.085) * Math.cos(z * 0.075) * 2.2 +
    Math.sin(x * 0.04 + 1.2) * 1.4 +
    Math.cos(z * 0.05 - 0.6) * 1.2;
  return t * t * (2.6 + Math.max(0, hills));
}

function detectSoftwareGl(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (!dbg) return false;
    const str = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(str);
  } catch {
    return false;
  }
}

function afterDraw(gl: WebGLRenderingContext | WebGL2RenderingContext, fn: () => void) {
  const gl2 = gl as WebGL2RenderingContext;
  if (typeof gl2.fenceSync === 'function') {
    const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (sync) {
      const check = () => {
        const res = gl2.clientWaitSync(sync, 0, 0);
        if (res === gl2.TIMEOUT_EXPIRED) {
          setTimeout(check, 8);
          return;
        }
        gl2.deleteSync(sync);
        setTimeout(fn, 80);
      };
      setTimeout(check, 8);
      return;
    }
  }
  setTimeout(fn, 80);
}

// Pre-allocated scratch math (zero per-frame allocations)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _mat = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _ray = new THREE.Raycaster();
const _ptr = new THREE.Vector2();
const _cSky = new THREE.Color();
const _cFog = new THREE.Color();
const _cSun = new THREE.Color();
const _cHemiSky = new THREE.Color();
const _cHemiGnd = new THREE.Color();
const _cInst = new THREE.Color();

interface PlotSlot3D {
  index: number;
  x: number;
  z: number;
  group: THREE.Group;
  soilMesh: THREE.Mesh;
  frameMesh: THREE.Mesh;
  waterRing: THREE.Mesh;
  ripeRing: THREE.Mesh;
  lockGroup: THREE.Group;
  hitProxy: THREE.Mesh;
  cropGroup: THREE.Group | null;
  cropKey: string;
}

interface RoamingPet {
  rig: AnimalRig;
  x: number;
  z: number;
  tx: number;
  tz: number;
  yaw: number;
  pauseUntil: number;
  joyUntil: number;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export class FarmWorld3D {
  private container: HTMLElement;
  private cb: WorldCallbacks;
  private renderer: THREE.WebGLRenderer;
  private isSoftwareGl: boolean;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;
  private tex: TextureBundle;
  private mats: MaterialLibrary;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fillLight: THREE.DirectionalLight;
  private houseLamp: THREE.PointLight;
  private celestialMesh: THREE.Mesh;
  private cloudsGroup = new THREE.Group();

  private farmer: FarmerRig;
  private farmerPos = new THREE.Vector3(-0.5, 0, 2.2);
  private farmerYaw = 0;
  private farmerTarget: THREE.Vector3 | null = null;
  private farmerCallback: (() => void) | null = null;
  private farmerMode: FarmerActionMode = 'idle';
  private farmerActionUntil = 0;

  private robotRig: { group: THREE.Group; beacon: THREE.Mesh };
  private robotTarget = new THREE.Vector3(3.5, 0, 1.5);
  private robotPos = new THREE.Vector3(3.5, 0, 1.5);

  private houseCtrl: { group: THREE.Group; setTier: (tier: number) => void; windows: THREE.Mesh[] };
  private chestGroup: THREE.Group;
  private moleGroup: THREE.Group;
  private moleActive = false;

  private plotSlots: PlotSlot3D[] = [];
  private decorGroups = new Map<string, { group: THREE.Group; light?: THREE.PointLight }>();
  private pets = new Map<number, RoamingPet>();
  private rayTargets: THREE.Object3D[] = [];

  private rainInstanced: THREE.InstancedMesh;
  private rainDrops: { x: number; y: number; z: number; speed: number }[] = [];
  private snowInstanced: THREE.InstancedMesh;
  private snowFlakes: { x: number; y: number; z: number; speed: number; phase: number }[] = [];
  private fireflyPoints: THREE.Points;
  private starPoints: THREE.Points;
  private pondMesh: THREE.Mesh;
  private pondRipple: THREE.Mesh;
  private walkMarker: THREE.Mesh;
  private contactShadowTex: THREE.CanvasTexture;
  private contactShadowMat: THREE.MeshBasicMaterial;
  private contactShadowGeo = new THREE.PlaneGeometry(0.95, 0.95);

  private bursts: BurstParticle[] = [];
  private burstGeo = new THREE.SphereGeometry(0.08, 6, 6);

  private presetGoalPos: THREE.Vector3 | null = null;
  private presetGoalTarget: THREE.Vector3 | null = null;
  private followFarmer = false;
  private hoveredPlotIdx = -1;

  private disposed = false;
  private contextLost = false;
  private animOff = false;
  private currentWeather = 'sunny';
  private currentDark = false;
  private currentSeason: 'summer' | 'rainy' | 'winter' = 'summer';
  private lastTime = performance.now();
  private elapsed = 0;
  private rafId = 0;
  private downXY = { x: 0, y: 0 };
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, cb: WorldCallbacks) {
    this.container = container;
    this.cb = cb;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.isSoftwareGl = detectSoftwareGl(this.renderer);
    if (this.isSoftwareGl) {
      // Re-create without MSAA for crisp software WebGL performance
      this.renderer.dispose();
      this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'default' });
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));

    const w = Math.max(320, container.clientWidth || window.innerWidth);
    const h = Math.max(240, container.clientHeight || window.innerHeight);
    const aspect = w / h;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.append(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x88ccf7);
    this.scene.fog = new THREE.FogExp2(0x88ccf7, 0.0115);

    this.camera = new THREE.PerspectiveCamera(aspect > 1.75 && h < 540 ? 52 : 46, aspect, 0.25, 160);
    this.camera.position.set(13.5, 12.2, 17.5);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 6.5;
    this.controls.maxDistance = 36;
    this.controls.minPolarAngle = 0.22;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.08;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    this.controls.rotateSpeed = 0.85;
    this.controls.zoomSpeed = 0.9;
    this.controls.target.set(0.5, 0.8, 1.2);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      // User manual drag cancels scripted camera preset fly-to
      this.presetGoalPos = null;
      this.presetGoalTarget = null;
      this.followFarmer = false;
    });

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = this.pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;

    this.tex = createProceduralTextures(this.isSoftwareGl ? 1 : this.renderer.capabilities.getMaxAnisotropy());
    this.mats = createMaterialLibrary(this.tex, this.isSoftwareGl);

    // Three-point outdoor lighting
    this.hemiLight = new THREE.HemisphereLight(0xbbe6ff, 0x5c7d3b, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1cf, 1.65);
    this.sunLight.position.set(18, 24, 14);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 75;
    const d = 19;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0xaad2ff, 0.38);
    this.fillLight.position.set(-16, 10, -14);
    this.scene.add(this.fillLight);

    this.houseLamp = new THREE.PointLight(0xffbe66, 0, 14, 1.8);
    this.houseLamp.position.set(-4.5, 2.3, -4.6);
    this.scene.add(this.houseLamp);

    // Sun / Moon orb
    this.celestialMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0xffe47a, fog: false }),
    );
    this.celestialMesh.position.set(32, 34, -38);
    this.scene.add(this.celestialMesh);

    this.contactShadowTex = createContactShadowTexture();
    this.contactShadowMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const pondBuilt = this.buildLandscape();
    this.pondMesh = pondBuilt.water;
    this.pondRipple = pondBuilt.ripple;
    this.buildClouds();

    // Main Buildings placed along north ridge of homestead plateau
    this.houseCtrl = buildHouse3D(this.mats);
    this.houseCtrl.group.position.set(-5.2, 0, -6.2);
    this.scene.add(this.houseCtrl.group);

    const barn = buildBarn3D(this.mats);
    barn.position.set(1.2, 0, -6.6);
    this.scene.add(barn);

    const stall = buildMarketStall3D(this.mats);
    stall.position.set(6.8, 0, -5.6);
    this.scene.add(stall);

    this.chestGroup = buildChest3D(this.mats);
    this.chestGroup.position.set(-1.9, 0, -4.4);
    this.chestGroup.visible = false;
    this.scene.add(this.chestGroup);

    this.robotRig = buildRobotRig(this.mats);
    this.robotRig.group.position.copy(this.robotPos);
    this.robotRig.group.visible = false;
    this.scene.add(this.robotRig.group);

    this.moleGroup = buildMoleRig(this.mats);
    this.moleGroup.visible = false;
    this.scene.add(this.moleGroup);

    // 24 Raised Crop Plots (6x4 grid)
    this.buildPlotGrid();

    // Articulated 3D Farmer + Contact Shadow
    this.farmer = createFarmerRig(this.mats);
    const farmerShadow = new THREE.Mesh(this.contactShadowGeo, this.contactShadowMat);
    farmerShadow.rotation.x = -Math.PI / 2;
    farmerShadow.position.y = 0.025;
    this.farmer.root.add(farmerShadow);
    this.farmer.root.position.copy(this.farmerPos);
    this.scene.add(this.farmer.root);

    // Walking Destination Marker
    this.walkMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.4, 24),
      new THREE.MeshBasicMaterial({
        color: 0xffdf59,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.walkMarker.rotation.x = -Math.PI / 2;
    this.walkMarker.position.y = 0.04;
    this.walkMarker.visible = false;
    this.scene.add(this.walkMarker);

    // Weather Particle Pools (Rain, Snow, Night Fireflies, Night Star Dome)
    const rainGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.85, 4);
    const rainMat = new THREE.MeshBasicMaterial({ color: 0xc2e2ff, transparent: true, opacity: 0.55 });
    this.rainInstanced = new THREE.InstancedMesh(rainGeo, rainMat, 220);
    for (let i = 0; i < 220; i++) {
      this.rainDrops.push({
        x: (Math.random() - 0.5) * 32,
        y: Math.random() * 16,
        z: (Math.random() - 0.5) * 28,
        speed: 14 + Math.random() * 6,
      });
    }
    this.rainInstanced.visible = false;
    this.scene.add(this.rainInstanced);

    const snowGeo = new THREE.SphereGeometry(0.075, 5, 5);
    const snowMat = new THREE.MeshBasicMaterial({ color: 0xf7fbff, transparent: true, opacity: 0.85 });
    this.snowInstanced = new THREE.InstancedMesh(snowGeo, snowMat, 140);
    for (let i = 0; i < 140; i++) {
      this.snowFlakes.push({
        x: (Math.random() - 0.5) * 34,
        y: Math.random() * 15,
        z: (Math.random() - 0.5) * 30,
        speed: 1.8 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
      });
    }
    this.snowInstanced.visible = false;
    this.scene.add(this.snowInstanced);

    const ffGeo = new THREE.BufferGeometry();
    const ffPos = new Float32Array(28 * 3);
    for (let i = 0; i < 28; i++) {
      ffPos[i * 3] = (Math.random() - 0.5) * 24;
      ffPos[i * 3 + 1] = 0.7 + Math.random() * 2.5;
      ffPos[i * 3 + 2] = (Math.random() - 0.5) * 20;
    }
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    this.fireflyPoints = new THREE.Points(
      ffGeo,
      new THREE.PointsMaterial({ color: 0xffe46b, size: 0.22, transparent: true, opacity: 0.9 }),
    );
    this.fireflyPoints.visible = false;
    this.scene.add(this.fireflyPoints);

    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(120 * 3);
    for (let i = 0; i < 120; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = 0.25 + Math.random() * 1.1;
      const rad = 64 + Math.random() * 12;
      starPos[i * 3] = Math.cos(th) * Math.cos(ph) * rad;
      starPos[i * 3 + 1] = Math.sin(ph) * rad + 6;
      starPos[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * rad;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starPoints = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xfff7d6, size: 0.42, transparent: true, opacity: 0.85, fog: false }),
    );
    this.starPoints.visible = false;
    this.scene.add(this.starPoints);

    this.collectRayTargets();
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.startLoop();
  }

  private buildLandscape(): { water: THREE.Mesh; ripple: THREE.Mesh } {
    // Displaced Terrain Mesh (160x160)
    const groundGeo = new THREE.PlaneGeometry(160, 160, 64, 64);
    groundGeo.rotateX(-Math.PI / 2);
    const pos = groundGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, groundHeightAt(x, z));
    }
    groundGeo.computeVertexNormals();
    const groundMesh = new THREE.Mesh(groundGeo, this.mats.grass);
    groundMesh.receiveShadow = true;
    groundMesh.userData = { kind: 'ground' };
    this.scene.add(groundMesh);

    // Farm Gravel Courtyard & Connecting Footpath
    const yardPath = new THREE.Mesh(new THREE.BoxGeometry(16.5, 0.04, 2.3), this.mats.path);
    yardPath.position.set(0.8, 0.02, -3.5);
    yardPath.receiveShadow = true;
    const sidePath = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.04, 9.2), this.mats.path);
    sidePath.position.set(3.8, 0.02, 1.5);
    sidePath.receiveShadow = true;
    this.scene.add(yardPath, sidePath);

    // Cozy Pond in East Pasture with Animated Ripple & Reed Cattails
    const pondRim = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.85, 24), this.mats.stone);
    pondRim.rotation.x = -Math.PI / 2;
    pondRim.position.set(10.8, 0.03, 3.8);
    pondRim.receiveShadow = true;
    const pondWater = new THREE.Mesh(new THREE.CircleGeometry(2.45, 24), this.mats.water);
    pondWater.rotation.x = -Math.PI / 2;
    pondWater.position.set(10.8, 0.05, 3.8);
    pondWater.receiveShadow = true;
    const pondRipple = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.54, 24),
      new THREE.MeshBasicMaterial({ color: 0xe6f8ff, transparent: true, opacity: 0.45, depthWrite: false }),
    );
    pondRipple.rotation.x = -Math.PI / 2;
    pondRipple.position.set(10.8, 0.065, 3.8);
    this.scene.add(pondRim, pondWater, pondRipple);

    for (const [rx, rz] of [[8.5, 2.6], [8.8, 5.2], [13.0, 4.9]]) {
      const reed = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.05, 6), this.mats.foliageMid);
      reed.position.set(rx, 0.52, rz);
      const top = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.16, 4, 6), this.mats.woodDark);
      top.position.set(rx, 1.0, rz);
      this.scene.add(reed, top);
    }

    // Perimeter Wooden Fence Posts + Horizontal Rails (InstancedMesh)
    const fencePosts: [number, number][] = [];
    const railTransforms: { x: number; y: number; z: number; len: number; ry: number }[] = [];
    for (let x = -12; x <= 14; x += 2.6) {
      fencePosts.push([x, -10.5]);
      if (x < 14) railTransforms.push({ x: x + 1.3, y: 0, z: -10.5, len: 2.6, ry: 0 });
      if (Math.abs(x - 1.5) > 2.2) fencePosts.push([x, 9.8]);
    }
    for (let x = -12; x < 14; x += 2.6) {
      if (Math.abs(x - 1.5) > 2.2 && Math.abs(x + 2.6 - 1.5) > 2.2) {
        railTransforms.push({ x: x + 1.3, y: 0, z: 9.8, len: 2.6, ry: 0 });
      }
    }
    for (let z = -8; z <= 8; z += 2.6) {
      fencePosts.push([-12, z], [14, z]);
      if (z < 8) {
        railTransforms.push({ x: -12, y: 0, z: z + 1.3, len: 2.6, ry: Math.PI / 2 });
        railTransforms.push({ x: 14, y: 0, z: z + 1.3, len: 2.6, ry: Math.PI / 2 });
      }
    }
    const postMesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.11, 0.13, 1.05, 8),
      this.mats.woodDark,
      fencePosts.length,
    );
    postMesh.castShadow = !this.isSoftwareGl;
    postMesh.receiveShadow = true;
    fencePosts.forEach(([fx, fz], idx) => {
      const y = groundHeightAt(fx, fz);
      _v1.set(fx, y + 0.52, fz);
      _quat.identity();
      _scale.set(1, 1, 1);
      _mat.compose(_v1, _quat, _scale);
      postMesh.setMatrixAt(idx, _mat);
    });
    postMesh.instanceMatrix.needsUpdate = true;
    postMesh.computeBoundingSphere();
    this.scene.add(postMesh);

    const railMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 0.08, 0.07),
      this.mats.wood,
      railTransforms.length * 2,
    );
    railMesh.castShadow = !this.isSoftwareGl;
    railMesh.receiveShadow = true;
    let rIdx = 0;
    for (const r of railTransforms) {
      const gy = groundHeightAt(r.x, r.z);
      _euler.set(0, r.ry, 0);
      _quat.setFromEuler(_euler);
      _scale.set(r.len, 1, 1);
      for (const hOff of [0.38, 0.78]) {
        _v1.set(r.x, gy + hOff, r.z);
        _mat.compose(_v1, _quat, _scale);
        railMesh.setMatrixAt(rIdx++, _mat);
      }
    }
    railMesh.instanceMatrix.needsUpdate = true;
    railMesh.computeBoundingSphere();
    this.scene.add(railMesh);

    // Distant Perimeter Forest Grove with per-instance color/scale variety
    const trees: [number, number, number][] = [];
    for (let i = 0; i < 64; i++) {
      const angle = (i / 64) * Math.PI * 2 + (i % 3) * 0.07;
      const radius = 19 + (i % 5) * 4.8 + Math.sin(i * 1.9) * 2;
      const tx = Math.cos(angle) * radius;
      const tz = Math.sin(angle) * radius;
      const sc = 0.85 + (i % 4) * 0.25;
      trees.push([tx, tz, sc]);
    }
    const trunkInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.24, 0.36, 2.3, 7),
      this.mats.pineBark,
      trees.length,
    );
    const crownInst = new THREE.InstancedMesh(
      new THREE.ConeGeometry(1.55, 4.0, 7),
      this.mats.foliageDark,
      trees.length,
    );
    trunkInst.castShadow = !this.isSoftwareGl;
    crownInst.castShadow = !this.isSoftwareGl;
    trees.forEach(([tx, tz, sc], idx) => {
      const gy = groundHeightAt(tx, tz);
      _euler.set(0, idx * 0.7, 0);
      _quat.setFromEuler(_euler);
      _scale.set(sc, sc, sc);
      _v1.set(tx, gy + 1.15 * sc, tz);
      _mat.compose(_v1, _quat, _scale);
      trunkInst.setMatrixAt(idx, _mat);

      _v1.set(tx, gy + 3.4 * sc, tz);
      _mat.compose(_v1, _quat, _scale);
      crownInst.setMatrixAt(idx, _mat);

      const shade = 0.86 + (idx % 5) * 0.07;
      _cInst.setRGB(shade, 0.92 + (idx % 3) * 0.06, shade);
      crownInst.setColorAt(idx, _cInst);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    crownInst.computeBoundingSphere();
    this.scene.add(trunkInst, crownInst);

    // Meadow Boulders & Wildflowers around Pasture & Foothills
    const rockCount = 28;
    const rockInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.55, 0), this.mats.stone, rockCount);
    rockInst.receiveShadow = true;
    for (let i = 0; i < rockCount; i++) {
      const a = (i / rockCount) * Math.PI * 2 + 0.25;
      const rad = 14.5 + (i % 4) * 3.2;
      const rx = Math.cos(a) * rad;
      const rz = Math.sin(a) * rad;
      const gy = groundHeightAt(rx, rz);
      const sx = 0.55 + (i % 3) * 0.28;
      _euler.set(i * 0.4, i * 1.1, 0);
      _quat.setFromEuler(_euler);
      _scale.set(sx * 1.2, sx * 0.72, sx);
      _v1.set(rx, gy + 0.22 * sx, rz);
      _mat.compose(_v1, _quat, _scale);
      rockInst.setMatrixAt(i, _mat);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.computeBoundingSphere();
    this.scene.add(rockInst);

    const flowerCount = 84;
    const flowerInst = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.14, 0),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }),
      flowerCount,
    );
    const flowerPalette = [0xffe066, 0xff8fab, 0xffffff, 0xffb703, 0xa8e6cf];
    for (let i = 0; i < flowerCount; i++) {
      const a = (i / flowerCount) * Math.PI * 2 + (i % 5) * 0.2;
      const rad = 11.2 + (i % 6) * 1.8;
      const fx = Math.cos(a) * rad + 0.5;
      const fz = Math.sin(a) * rad;
      const gy = groundHeightAt(fx, fz);
      _quat.identity();
      const s = 0.8 + (i % 3) * 0.25;
      _scale.set(s, s * 0.8, s);
      _v1.set(fx, gy + 0.1, fz);
      _mat.compose(_v1, _quat, _scale);
      flowerInst.setMatrixAt(i, _mat);
      _cInst.setHex(flowerPalette[i % flowerPalette.length]);
      flowerInst.setColorAt(i, _cInst);
    }
    flowerInst.instanceMatrix.needsUpdate = true;
    if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
    flowerInst.computeBoundingSphere();
    this.scene.add(flowerInst);

    return { water: pondWater, ripple: pondRipple };
  }

  private buildClouds() {
    const cMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
    for (let i = 0; i < 7; i++) {
      const cl = new THREE.Group();
      for (const [ox, oy, oz, r] of [[-0.9, 0, 0, 0.8], [0, 0.25, 0.1, 1.05], [0.95, 0.05, -0.1, 0.78]]) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cMat);
        puff.position.set(ox, oy, oz);
        puff.scale.set(1.25, 0.72, 0.9);
        cl.add(puff);
      }
      cl.position.set(-28 + i * 9.5, 16 + (i % 3) * 2.2, -22 + (i % 2) * 14);
      cl.scale.setScalar(1.2 + (i % 3) * 0.25);
      cl.userData.speed = 0.35 + (i % 3) * 0.14;
      this.cloudsGroup.add(cl);
    }
    this.scene.add(this.cloudsGroup);
  }

  private buildPlotGrid() {
    const cols = 6;
    const spacingX = 1.9;
    const spacingZ = 1.9;
    const startX = -7.6;
    const startZ = -1.2;

    const frameGeo = new THREE.BoxGeometry(1.66, 0.22, 1.66);
    const soilGeo = new THREE.BoxGeometry(1.48, 0.24, 1.48);
    const ringGeo = new THREE.RingGeometry(0.68, 0.78, 24);
    const hitGeo = new THREE.BoxGeometry(1.75, 1.15, 1.75);

    for (let i = 0; i < MAX_PLOTS; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = startX + col * spacingX;
      const z = startZ + row * spacingZ;

      const group = new THREE.Group();
      group.position.set(x, 0, z);

      const frameMesh = new THREE.Mesh(frameGeo, this.mats.wood);
      frameMesh.position.y = 0.11;
      frameMesh.castShadow = !this.isSoftwareGl;
      frameMesh.receiveShadow = true;

      const soilMesh = new THREE.Mesh(soilGeo, this.mats.soilDry);
      soilMesh.position.y = 0.13;
      soilMesh.receiveShadow = true;

      const waterRing = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color: 0x3ba8f0, transparent: true, opacity: 0.75, side: THREE.DoubleSide }),
      );
      waterRing.rotation.x = -Math.PI / 2;
      waterRing.position.y = 0.265;
      waterRing.visible = false;

      const ripeRing = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({ color: 0xffd740, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
      );
      ripeRing.rotation.x = -Math.PI / 2;
      ripeRing.position.y = 0.268;
      ripeRing.visible = false;

      // Locked next-plot padlock post
      const lockGroup = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.65, 8), this.mats.woodDark);
      post.position.y = 0.45;
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.34, 0.1), this.mats.metalBrass);
      sign.position.y = 0.75;
      lockGroup.add(post, sign);
      lockGroup.visible = false;

      const hitProxy = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ visible: false }));
      hitProxy.position.y = 0.55;
      hitProxy.userData = { kind: 'plot', index: i };

      group.add(frameMesh, soilMesh, waterRing, ripeRing, lockGroup, hitProxy);
      this.scene.add(group);

      this.plotSlots.push({
        index: i,
        x,
        z,
        group,
        soilMesh,
        frameMesh,
        waterRing,
        ripeRing,
        lockGroup,
        hitProxy,
        cropGroup: null,
        cropKey: '',
      });
    }
  }

  private collectRayTargets() {
    const targets: THREE.Object3D[] = [];
    this.scene.traverse((obj) => {
      if (obj.userData && obj.userData.kind && obj.userData.kind !== 'ground') {
        targets.push(obj);
      } else if (obj.userData?.kind === 'ground') {
        targets.push(obj);
      }
    });
    this.rayTargets = targets;
  }

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
    });
    dom.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      this.lastTime = performance.now();
    });

    dom.addEventListener('pointerdown', (e) => {
      this.downXY = { x: e.clientX, y: e.clientY };
    });

    dom.addEventListener('pointermove', (e) => {
      if (e.buttons !== 0) return;
      const rect = dom.getBoundingClientRect();
      _ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _ray.setFromCamera(_ptr, this.camera);
      const hits = _ray.intersectObjects(this.rayTargets, false);
      const top = hits.find((h) => h.object.visible || h.object.userData?.kind);
      let nextHover = -1;
      if (top?.object.userData?.kind === 'plot') {
        nextHover = top.object.userData.index;
        dom.style.cursor = 'pointer';
      } else if (top && top.object.userData?.kind !== 'ground') {
        dom.style.cursor = 'pointer';
      } else {
        dom.style.cursor = 'grab';
      }
      if (nextHover !== this.hoveredPlotIdx) {
        if (this.hoveredPlotIdx >= 0 && this.plotSlots[this.hoveredPlotIdx]) {
          this.plotSlots[this.hoveredPlotIdx].frameMesh.scale.setScalar(1);
        }
        this.hoveredPlotIdx = nextHover;
        if (this.hoveredPlotIdx >= 0 && this.plotSlots[this.hoveredPlotIdx]) {
          this.plotSlots[this.hoveredPlotIdx].frameMesh.scale.set(1.04, 1.08, 1.04);
        }
        this.cb.onHoverPlot?.(this.hoveredPlotIdx);
      }
    });

    dom.addEventListener('pointerup', (e) => {
      const moved = Math.hypot(e.clientX - this.downXY.x, e.clientY - this.downXY.y);
      if (moved > 10) return; // User orbited/dragged camera
      const rect = dom.getBoundingClientRect();
      _ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _ray.setFromCamera(_ptr, this.camera);
      const hits = _ray.intersectObjects(this.rayTargets, false);
      if (!hits.length) return;

      // Prefer interactive props over ground plane
      const interactive = hits.find((h) => {
        const k = h.object.userData?.kind;
        if (!k || k === 'ground') return false;
        let p: THREE.Object3D | null = h.object;
        while (p) {
          if (!p.visible) return false;
          p = p.parent;
        }
        return true;
      });
      const hit = interactive || hits[0];
      const ud = hit.object.userData;
      if (!ud) return;

      if (ud.kind === 'plot') {
        const slot = this.plotSlots[ud.index];
        if (!slot) return;
        this.walkFarmerTo(slot.x, slot.z + 0.9, () => {
          if (slot.lockGroup.visible) this.cb.onLockedPlotTap();
          else this.cb.onPlotTap(slot.index);
        });
      } else if (ud.kind === 'pet') {
        const rp = this.pets.get(ud.petId);
        if (rp) {
          rp.joyUntil = this.elapsed + 1.4;
          this.spawnBurst(rp.x, 0.7, rp.z, 0xff6b8b, 7);
        }
        this.cb.onPetTap(ud.petId);
      } else if (ud.kind === 'mole') {
        this.spawnBurst(this.moleGroup.position.x, 0.6, this.moleGroup.position.z, 0xffd740, 10);
        this.setMolePlot(-1);
        this.cb.onMoleTap();
      } else if (ud.kind === 'house') {
        this.walkFarmerTo(-4.8, -3.5, () => this.cb.onHouseTap());
      } else if (ud.kind === 'barn') {
        this.walkFarmerTo(1.2, -3.8, () => this.cb.onBarnTap());
      } else if (ud.kind === 'shop') {
        this.walkFarmerTo(6.4, -3.4, () => this.cb.onShopTap());
      } else if (ud.kind === 'chest') {
        this.walkFarmerTo(-1.9, -3.3, () => this.cb.onChestTap());
      } else if (ud.kind === 'ground') {
        const tx = THREE.MathUtils.clamp(hit.point.x, -11, 13);
        const tz = THREE.MathUtils.clamp(hit.point.z, -9, 9);
        this.walkFarmerTo(tx, tz);
      }
    });
  }

  public walkFarmerTo(x: number, z: number, onArrive?: () => void) {
    this.farmerTarget = new THREE.Vector3(x, 0, z);
    this.farmerCallback = onArrive || null;
    this.walkMarker.position.set(x, groundHeightAt(x, z) + 0.04, z);
    this.walkMarker.visible = true;
  }

  public triggerFarmerAction(mode: 'water' | 'plant' | 'harvest', plotIndex?: number) {
    this.farmerMode = mode;
    this.farmerActionUntil = this.elapsed + 0.85;
    if (plotIndex !== undefined && this.plotSlots[plotIndex]) {
      const sl = this.plotSlots[plotIndex];
      const color = mode === 'water' ? 0x5bc0ff : mode === 'plant' ? 0x80c94f : 0xffd740;
      this.spawnBurst(sl.x, 0.45, sl.z, color, 8);
    }
  }

  public spawnBurst(x: number, y: number, z: number, hex: number, count = 8) {
    if (this.animOff) return;
    const mat = new THREE.MeshBasicMaterial({ color: hex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.burstGeo, mat);
      m.position.set(x, y, z);
      this.scene.add(m);
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 1.4 + Math.random() * 1.8;
      this.bursts.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 2.2 + Math.random() * 2.0,
        vz: Math.sin(ang) * spd,
        life: 0,
        maxLife: 0.6 + Math.random() * 0.25,
      });
    }
  }

  public setCameraPreset(preset: CameraPreset) {
    this.followFarmer = preset === 'farmer';
    if (preset === 'overview') {
      this.presetGoalPos = new THREE.Vector3(13.5, 12.2, 17.5);
      this.presetGoalTarget = new THREE.Vector3(0.5, 0.8, 1.2);
    } else if (preset === 'field') {
      this.presetGoalPos = new THREE.Vector3(-2.6, 8.2, 10.6);
      this.presetGoalTarget = new THREE.Vector3(-2.8, 0.3, 1.6);
    } else if (preset === 'yard') {
      this.presetGoalPos = new THREE.Vector3(12.2, 7.6, 10.4);
      this.presetGoalTarget = new THREE.Vector3(6.8, 0.5, 2.5);
    }
  }

  public setMolePlot(plotIndex: number) {
    if (plotIndex < 0 || !this.plotSlots[plotIndex]) {
      this.moleActive = false;
      this.moleGroup.visible = false;
      return;
    }
    const sl = this.plotSlots[plotIndex];
    this.moleGroup.position.set(sl.x + 0.35, 0.2, sl.z + 0.35);
    this.moleGroup.visible = true;
    this.moleActive = true;
    this.collectRayTargets();
  }

  public syncState(st: WorldSyncState) {
    this.animOff = st.animOff;
    this.currentWeather = st.weatherKey;
    this.currentDark = st.isDark;
    this.currentSeason = st.seasonTheme || 'summer';

    // House tier
    this.houseCtrl.setTier(st.house);
    this.chestGroup.visible = st.chestReady;
    this.robotRig.group.visible = st.hasRobot && st.robotOn;

    // Night window glow
    for (const win of this.houseCtrl.windows) {
      const mat = win.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = st.isDark ? 1.15 : 0.14;
    }

    // Decor props placed on East Backyard Pasture
    let decorAdded = false;
    for (const d of this.cb.decors) {
      const owned = !!st.decor[d.id];
      const existing = this.decorGroups.get(d.id);
      if (owned && !existing) {
        const built = buildDecor3D(d.id, this.mats);
        // Map legacy x(30..80), y(55..99) to 3D east backyard (x: 4.5..12.5, z: -2.0..7.5)
        const wx = 4.2 + ((d.x - 30) / 52) * 8.4;
        const wz = -2.2 + ((d.y - 54) / 46) * 9.5;
        built.group.position.set(wx, groundHeightAt(wx, wz), wz);
        this.scene.add(built.group);
        this.decorGroups.set(d.id, built);
        decorAdded = true;
      } else if (!owned && existing) {
        this.scene.remove(existing.group);
        this.decorGroups.delete(d.id);
      }
      if (existing?.light) {
        existing.light.intensity = st.isDark ? 1.8 : 0.15;
      }
    }

    // Pets roaming East Backyard Pasture
    const ownedPetIds = new Set(Object.keys(st.pets).map(Number));
    let petAdded = false;
    for (const [pid, rp] of this.pets.entries()) {
      if (!ownedPetIds.has(pid)) {
        this.scene.remove(rp.rig.root);
        this.pets.delete(pid);
      }
    }
    for (const pid of ownedPetIds) {
      if (!this.pets.has(pid) && this.cb.animals[pid]) {
        const rig = createAnimalRig(pid, this.cb.animals[pid].name);
        const petShadow = new THREE.Mesh(this.contactShadowGeo, this.contactShadowMat);
        petShadow.rotation.x = -Math.PI / 2;
        petShadow.scale.setScalar(0.68);
        petShadow.position.y = 0.025;
        rig.root.add(petShadow);
        const sx = 4.8 + (pid % 4) * 1.9;
        const sz = -0.8 + Math.floor((pid % 12) / 4) * 2.4;
        rig.root.position.set(sx, 0, sz);
        this.scene.add(rig.root);
        this.pets.set(pid, {
          rig,
          x: sx,
          z: sz,
          tx: sx + (Math.random() - 0.5) * 3,
          tz: sz + (Math.random() - 0.5) * 3,
          yaw: Math.random() * Math.PI * 2,
          pauseUntil: 0,
          joyUntil: 0,
        });
        petAdded = true;
      }
    }
    if (petAdded || decorAdded) this.collectRayTargets();

    // Update 24 Plot Slots
    const now = this.cb.getNow();
    const unlockedCount = st.plots.length;
    for (let i = 0; i < MAX_PLOTS; i++) {
      const slot = this.plotSlots[i];
      if (!slot) continue;
      const isOwned = i < unlockedCount;
      const isNextUnlock = i === unlockedCount && st.nextPlotPrice !== null;

      slot.group.visible = isOwned || isNextUnlock;
      if (!slot.group.visible) continue;

      slot.lockGroup.visible = isNextUnlock;
      slot.soilMesh.visible = isOwned;
      if (!isOwned) {
        slot.waterRing.visible = false;
        slot.ripeRing.visible = false;
        if (slot.cropGroup) {
          slot.group.remove(slot.cropGroup);
          slot.cropGroup = null;
          slot.cropKey = '';
        }
        continue;
      }

      const pl = st.plots[i];
      slot.soilMesh.material = pl?.w ? this.mats.soilWet : this.mats.soilDry;

      if (!pl || !this.cb.crops[pl.c]) {
        slot.waterRing.visible = false;
        slot.ripeRing.visible = false;
        if (slot.cropGroup) {
          slot.group.remove(slot.cropGroup);
          slot.cropGroup = null;
          slot.cropKey = '';
        }
        continue;
      }

      const prog = this.cb.getPlotProgress(pl, now);
      const frac = Math.min(1, prog / Math.max(1, pl.g));
      const stage: 0 | 1 | 2 = frac >= 1 ? 2 : frac >= 0.42 ? 1 : 0;
      const key = `${pl.c}:${stage}:${pl.m ? 1 : 0}`;
      if (key !== slot.cropKey) {
        if (slot.cropGroup) slot.group.remove(slot.cropGroup);
        const cropDef = this.cb.crops[pl.c];
        const mesh = buildCropVisual(cropDef.name, stage, !!pl.m, this.mats);
        mesh.position.y = 0.25;
        slot.group.add(mesh);
        slot.cropGroup = mesh;
        slot.cropKey = key;
      }

      slot.waterRing.visible = !pl.w && frac < 1;
      slot.ripeRing.visible = frac >= 1;
    }

    this.applyAtmosphere();
  }

  private applyAtmosphere() {
    const wet = this.currentWeather === 'rain' || this.currentWeather === 'storm';
    const winter = this.currentSeason === 'winter';

    if (this.currentDark) {
      _cSky.setHex(wet ? 0x101829 : 0x14213d);
      _cSun.setHex(0xb8ccff);
      _cHemiSky.setHex(0x415b8c);
      _cHemiGnd.setHex(0x1f2d1b);
      this.sunLight.intensity = 0.65;
      this.hemiLight.intensity = 0.45;
      this.houseLamp.intensity = 2.2;
      (this.celestialMesh.material as THREE.MeshBasicMaterial).color.setHex(0xfff1c4);
    } else if (wet) {
      _cSky.setHex(0x71879d);
      _cSun.setHex(0xd4e2f0);
      _cHemiSky.setHex(0x95abc0);
      _cHemiGnd.setHex(0x3e5930);
      this.sunLight.intensity = 0.9;
      this.hemiLight.intensity = 0.68;
      this.houseLamp.intensity = 0.7;
      (this.celestialMesh.material as THREE.MeshBasicMaterial).color.setHex(0xd8e4ef);
    } else if (winter) {
      _cSky.setHex(0xb4dcf7);
      _cSun.setHex(0xfff6e5);
      _cHemiSky.setHex(0xd7efff);
      _cHemiGnd.setHex(0x789974);
      this.sunLight.intensity = 1.45;
      this.hemiLight.intensity = 0.78;
      this.houseLamp.intensity = 0;
      (this.celestialMesh.material as THREE.MeshBasicMaterial).color.setHex(0xfff1a8);
    } else {
      _cSky.setHex(0x88ccf7);
      _cSun.setHex(0xfff0c8);
      _cHemiSky.setHex(0xbbe6ff);
      _cHemiGnd.setHex(0x5c7d3b);
      this.sunLight.intensity = 1.65;
      this.hemiLight.intensity = 0.72;
      this.houseLamp.intensity = 0;
      (this.celestialMesh.material as THREE.MeshBasicMaterial).color.setHex(0xffe47a);
    }

    _cFog.copy(_cSky);
    (this.scene.background as THREE.Color).copy(_cSky);
    (this.scene.fog as THREE.FogExp2).color.copy(_cFog);
    this.sunLight.color.copy(_cSun);
    this.hemiLight.color.copy(_cHemiSky);
    this.hemiLight.groundColor.copy(_cHemiGnd);

    this.rainInstanced.visible = wet && !this.animOff;
    this.snowInstanced.visible = winter && !wet && !this.animOff;
    this.fireflyPoints.visible = this.currentDark && !wet && !this.animOff;
    this.starPoints.visible = this.currentDark && !wet;
  }

  private updateFrame(dt: number) {
    this.elapsed += dt;
    const t = this.elapsed;

    // 1. Update Farmer movement & articulated limbs
    let farmerSpeed = 0;
    if (this.farmerTarget) {
      const dx = this.farmerTarget.x - this.farmerPos.x;
      const dz = this.farmerTarget.z - this.farmerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.14) {
        this.farmerTarget = null;
        this.walkMarker.visible = false;
        const cb = this.farmerCallback;
        this.farmerCallback = null;
        cb?.();
      } else {
        const spd = 5.4;
        farmerSpeed = spd;
        const step = Math.min(dist, spd * dt);
        this.farmerPos.x += (dx / dist) * step;
        this.farmerPos.z += (dz / dist) * step;
        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - this.farmerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.farmerYaw += diff * Math.min(1, dt * 12);
        const pulse = 0.85 + Math.sin(t * 7) * 0.15;
        this.walkMarker.scale.setScalar(pulse);
      }
    } else if (this.walkMarker.visible) {
      this.walkMarker.visible = false;
    }

    this.farmer.root.position.set(this.farmerPos.x, groundHeightAt(this.farmerPos.x, this.farmerPos.z), this.farmerPos.z);
    this.farmer.root.rotation.y = this.farmerYaw;
    const activeMode: FarmerActionMode =
      farmerSpeed > 0.1 ? 'walk' : t < this.farmerActionUntil ? this.farmerMode : 'idle';
    animateFarmerRig(this.farmer, activeMode, t, farmerSpeed);

    // 2. Follow Farmer camera or Preset fly-to
    if (this.followFarmer) {
      _v1.set(this.farmerPos.x + 5.2, 6.2, this.farmerPos.z + 7.2);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _v1.x, 4.5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _v1.y, 4.5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _v1.z, 4.5, dt);
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.farmerPos.x, 5.5, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, 1.1, 5.5, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.farmerPos.z, 5.5, dt);
    } else if (this.presetGoalPos && this.presetGoalTarget) {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.presetGoalPos.x, 5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.presetGoalPos.y, 5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.presetGoalPos.z, 5, dt);
      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, this.presetGoalTarget.x, 5, dt);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, this.presetGoalTarget.y, 5, dt);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, this.presetGoalTarget.z, 5, dt);
      if (this.camera.position.distanceTo(this.presetGoalPos) < 0.08) {
        this.presetGoalPos = null;
        this.presetGoalTarget = null;
      }
    }

    // 3. Roaming Animals
    if (!this.animOff) {
      for (const rp of this.pets.values()) {
        const dx = rp.tx - rp.x;
        const dz = rp.tz - rp.z;
        const dist = Math.hypot(dx, dz);
        let walking = false;
        if (t > rp.pauseUntil && dist > 0.15) {
          walking = true;
          const step = Math.min(dist, 1.35 * dt);
          rp.x += (dx / dist) * step;
          rp.z += (dz / dist) * step;
          const wantYaw = Math.atan2(dx, dz);
          let diff = wantYaw - rp.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          rp.yaw += diff * Math.min(1, dt * 6);
        } else if (t > rp.pauseUntil) {
          rp.pauseUntil = t + 1.2 + Math.random() * 2.5;
          rp.tx = 4.6 + Math.random() * 7.8;
          rp.tz = -2.0 + Math.random() * 9.0;
        }
        rp.rig.root.position.set(rp.x, groundHeightAt(rp.x, rp.z), rp.z);
        rp.rig.root.rotation.y = rp.yaw;
        const joy = rp.joyUntil > t ? (rp.joyUntil - t) / 1.4 : 0;
        animateAnimalRig(rp.rig, t + rp.rig.id * 0.7, walking, joy);
      }

      // 4. Crops wind sway + ripe bounce + mutated star spin
      for (const sl of this.plotSlots) {
        if (!sl.cropGroup) continue;
        sl.cropGroup.rotation.z = Math.sin(t * 2.1 + sl.index * 0.7) * 0.045;
        if (sl.ripeRing.visible) {
          sl.cropGroup.position.y = 0.25 + Math.abs(Math.sin(t * 3.4 + sl.index)) * 0.055;
        } else {
          sl.cropGroup.position.y = 0.25;
        }
        sl.cropGroup.children.forEach((ch) => {
          if (ch.userData.spin) ch.rotation.y += dt * 2.5;
        });
      }

      // 5. Helper Robot hover patrol
      if (this.robotRig.group.visible) {
        if (this.robotPos.distanceTo(this.robotTarget) < 0.2) {
          const rx = -7 + Math.random() * 10;
          const rz = -1 + Math.random() * 7;
          this.robotTarget.set(rx, 0, rz);
        } else {
          _v2.subVectors(this.robotTarget, this.robotPos).normalize();
          this.robotPos.addScaledVector(_v2, dt * 1.9);
          this.robotRig.group.rotation.y = Math.atan2(_v2.x, _v2.z);
        }
        this.robotRig.group.position.set(this.robotPos.x, 0.12 + Math.sin(t * 4) * 0.06, this.robotPos.z);
        (this.robotRig.beacon.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.6 + Math.sin(t * 6) * 0.4;
      }

      // 6. Chest bounce & Mole bob
      if (this.chestGroup.visible) {
        this.chestGroup.position.y = Math.abs(Math.sin(t * 3)) * 0.08;
      }
      if (this.moleActive && this.moleGroup.visible) {
        this.moleGroup.position.y = 0.14 + Math.sin(t * 7) * 0.08;
      }

      // 7. Clouds drift & Pond water texture + ripple ring
      this.cloudsGroup.children.forEach((cl) => {
        cl.position.x += (cl.userData.speed || 0.4) * dt;
        if (cl.position.x > 36) cl.position.x = -36;
      });
      this.tex.waterBump.offset.x += dt * 0.04;
      this.tex.waterBump.offset.y += dt * 0.025;
      const rip = (t * 0.45) % 1;
      this.pondRipple.scale.setScalar(0.6 + rip * 2.8);
      (this.pondRipple.material as THREE.MeshBasicMaterial).opacity = (1 - rip) * 0.42;
      void this.pondMesh;

      // 8. Rain / Snow / Fireflies
      if (this.rainInstanced.visible) {
        _quat.identity();
        _scale.set(1, 1, 1);
        for (let i = 0; i < this.rainDrops.length; i++) {
          const d = this.rainDrops[i];
          d.y -= d.speed * dt;
          if (d.y < 0) d.y = 15 + Math.random() * 3;
          _v1.set(d.x, d.y, d.z);
          _mat.compose(_v1, _quat, _scale);
          this.rainInstanced.setMatrixAt(i, _mat);
        }
        this.rainInstanced.instanceMatrix.needsUpdate = true;
      }

      if (this.snowInstanced.visible) {
        _quat.identity();
        _scale.set(1, 1, 1);
        for (let i = 0; i < this.snowFlakes.length; i++) {
          const s = this.snowFlakes[i];
          s.y -= s.speed * dt;
          if (s.y < 0) s.y = 14 + Math.random() * 3;
          _v1.set(s.x + Math.sin(t * 1.4 + s.phase) * 0.3, s.y, s.z);
          _mat.compose(_v1, _quat, _scale);
          this.snowInstanced.setMatrixAt(i, _mat);
        }
        this.snowInstanced.instanceMatrix.needsUpdate = true;
      }

      if (this.fireflyPoints.visible) {
        const posAttr = this.fireflyPoints.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < posAttr.count; i++) {
          posAttr.setY(i, 0.8 + Math.sin(t * 1.8 + i) * 0.45 + (i % 3) * 0.4);
        }
        posAttr.needsUpdate = true;
      }
    }

    // 9. Update burst particles
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        this.scene.remove(b.mesh);
        this.bursts.splice(i, 1);
        continue;
      }
      b.vy -= 7.5 * dt;
      b.mesh.position.x += b.vx * dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.z += b.vz * dt;
      const s = 1 - b.life / b.maxLife;
      b.mesh.scale.setScalar(Math.max(0.01, s));
    }
  }

  private startLoop() {
    const gl = this.renderer.getContext();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.min(0.1, (now - this.lastTime) / 1000);
      this.lastTime = now;

      if (!this.contextLost) {
        this.controls.update();
        this.updateFrame(dt);
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        afterDraw(gl, tick);
      } else {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    tick();
  }

  public handleResize() {
    if (this.disposed) return;
    const w = Math.max(320, this.container.clientWidth || window.innerWidth);
    const h = Math.max(240, this.container.clientHeight || window.innerHeight);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.fov = aspect > 1.75 && h < 540 ? 52 : 46;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public captureSnapshotDataUrl(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.envRT.dispose();
    this.pmrem.dispose();
    this.tex.dispose();
    this.mats.dispose();
    this.contactShadowTex.dispose();
    this.contactShadowMat.dispose();
    this.contactShadowGeo.dispose();
    this.burstGeo.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
