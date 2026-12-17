import * as THREE from 'three';
import { speciesOf, type PetSpecies } from '../features/animations.js';
import type { MaterialLibrary } from './materials.js';

function enableShadow(obj: THREE.Object3D, cast = true, receive = true) {
  obj.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) {
      c.castShadow = cast;
      c.receiveShadow = receive;
    }
  });
}

/* ================================================================
   1. ARTICULATED 3D FARMER CHARACTER
   ================================================================ */
export type FarmerActionMode = 'idle' | 'walk' | 'water' | 'plant' | 'harvest';

export interface FarmerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  toolWater: THREE.Group;
  toolTrowel: THREE.Group;
  toolBasket: THREE.Group;
  waterStream: THREE.Mesh;
}

export function createFarmerRig(mats: MaterialLibrary): FarmerRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.72;
  root.add(bodyGroup);

  // Boots + Legs (hinged at hip y = 0.72)
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x4b2c17, roughness: 0.76 });
  const makeLeg = (side: number) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.14, 0, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.36, 4, 10), mats.denim);
    thigh.position.y = -0.26;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.16, 0.25), bootMat);
    boot.position.set(0, -0.62, 0.03);
    leg.add(thigh, boot);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  // Torso (Flannel + Denim Bib + Belt + Pouch)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.34, 6, 12), mats.flannelRed);
  torso.position.y = 0.28;
  torso.scale.set(1.0, 1.0, 0.82);
  bodyGroup.add(torso);

  const bib = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.38), mats.denim);
  bib.position.set(0, 0.18, 0.02);
  bodyGroup.add(bib);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.4), bootMat);
  belt.position.set(0, 0.06, 0);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.04), mats.metalBrass);
  buckle.position.set(0, 0.06, 0.21);
  bodyGroup.add(belt, buckle);

  // Head + Eyes + Nose + Straw Hat
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.64, 0);
  bodyGroup.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.14, 10), mats.skin);
  neck.position.y = 0.04;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), mats.skin);
  skull.position.y = 0.24;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), mats.skin);
  nose.position.set(0, 0.22, 0.22);

  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x201712, roughness: 0.3 });
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xe68478, roughness: 0.75 });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeMat);
    eye.position.set(sx * 0.08, 0.26, 0.195);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), cheekMat);
    cheek.position.set(sx * 0.13, 0.19, 0.165);
    cheek.scale.set(1, 0.7, 0.5);
    headGroup.add(eye, cheek);
  }

  // Straw Hat
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.035, 22), mats.strawHat);
  hatBrim.position.set(0, 0.41, 0);
  hatBrim.rotation.x = -0.06;
  const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.18, 18), mats.strawHat);
  hatCrown.position.set(0, 0.5, -0.01);
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.246, 0.255, 0.045, 18), mats.flannelRed);
  hatBand.position.set(0, 0.435, -0.01);
  headGroup.add(neck, skull, nose, hatBrim, hatCrown, hatBand);

  // Articulated Arms
  const makeArm = (side: number) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.29, 0.48, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.28, 4, 10), mats.flannelRed);
    sleeve.position.y = -0.17;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), mats.skin);
    hand.position.y = -0.37;
    arm.add(sleeve, hand);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyGroup.add(leftArm, rightArm);

  // Tool 1: Copper Watering Can attached to right hand
  const toolWater = new THREE.Group();
  toolWater.position.set(0, -0.38, 0.12);
  const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.22, 12), mats.metalCopper);
  canBody.rotation.x = Math.PI / 2;
  const canSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.045, 0.26, 8), mats.metalCopper);
  canSpout.position.set(0, 0.04, 0.18);
  canSpout.rotation.x = Math.PI / 3;
  const canRose = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.025, 0.04, 10), mats.metalBrass);
  canRose.position.set(0, 0.12, 0.3);
  canRose.rotation.x = Math.PI / 3;
  const waterStream = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.52, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x67c5ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
  );
  waterStream.position.set(0, -0.18, 0.34);
  waterStream.visible = false;
  toolWater.add(canBody, canSpout, canRose, waterStream);
  toolWater.visible = false;
  rightArm.add(toolWater);

  // Tool 2: Steel Garden Trowel
  const toolTrowel = new THREE.Group();
  toolTrowel.position.set(0, -0.39, 0.1);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.16, 8), mats.wood);
  handle.rotation.x = Math.PI / 2;
  const blade = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 4), mats.metalDark);
  blade.rotation.x = Math.PI / 2;
  blade.scale.set(1, 1, 0.35);
  blade.position.z = 0.15;
  toolTrowel.add(handle, blade);
  toolTrowel.visible = false;
  rightArm.add(toolTrowel);

  // Tool 3: Woven Wicker Harvest Basket
  const toolBasket = new THREE.Group();
  toolBasket.position.set(0, -0.34, 0.15);
  const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.13, 0.16, 12), mats.strawHat);
  const bRim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.022, 6, 16), mats.wood);
  bRim.rotation.x = Math.PI / 2;
  bRim.position.y = 0.08;
  toolBasket.add(bBody, bRim);
  toolBasket.visible = false;
  rightArm.add(toolBasket);

  enableShadow(root, true, false);
  return {
    root,
    bodyGroup,
    headGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    toolWater,
    toolTrowel,
    toolBasket,
    waterStream,
  };
}

export function animateFarmerRig(rig: FarmerRig, mode: FarmerActionMode, elapsed: number, moveSpeed: number) {
  rig.toolWater.visible = mode === 'water';
  rig.waterStream.visible = mode === 'water';
  rig.toolTrowel.visible = mode === 'plant';
  rig.toolBasket.visible = mode === 'harvest';

  if (mode === 'walk') {
    const stride = elapsed * 10.5;
    const amp = Math.min(1, moveSpeed / 3.5) * 0.65;
    rig.leftLeg.rotation.x = Math.sin(stride) * amp;
    rig.rightLeg.rotation.x = -Math.sin(stride) * amp;
    rig.leftArm.rotation.x = -Math.sin(stride) * amp * 0.85;
    rig.rightArm.rotation.x = Math.sin(stride) * amp * 0.85;
    rig.bodyGroup.position.y = 0.72 + Math.abs(Math.sin(stride)) * 0.055;
    rig.bodyGroup.rotation.x = 0.08;
    rig.headGroup.rotation.y = Math.sin(stride * 0.5) * 0.08;
    rig.headGroup.rotation.x = 0;
  } else if (mode === 'water') {
    const pour = Math.sin(elapsed * 8) * 0.14;
    rig.leftLeg.rotation.x = 0.12;
    rig.rightLeg.rotation.x = -0.15;
    rig.bodyGroup.position.y = 0.71;
    rig.bodyGroup.rotation.x = 0.16;
    rig.rightArm.rotation.x = -1.15 + pour;
    rig.leftArm.rotation.x = 0.18;
    rig.headGroup.rotation.x = 0.14;
    rig.waterStream.scale.y = 0.85 + Math.sin(elapsed * 18) * 0.18;
  } else if (mode === 'plant') {
    const dig = Math.sin(elapsed * 12) * 0.25;
    rig.bodyGroup.position.y = 0.56;
    rig.bodyGroup.rotation.x = 0.34;
    rig.leftLeg.rotation.x = -0.55;
    rig.rightLeg.rotation.x = -0.55;
    rig.rightArm.rotation.x = -0.9 + dig;
    rig.leftArm.rotation.x = -0.4;
    rig.headGroup.rotation.x = 0.22;
  } else if (mode === 'harvest') {
    const hop = Math.abs(Math.sin(elapsed * 9)) * 0.18;
    rig.bodyGroup.position.y = 0.72 + hop;
    rig.bodyGroup.rotation.x = -0.05;
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    rig.rightArm.rotation.x = -1.4 + Math.sin(elapsed * 12) * 0.2;
    rig.leftArm.rotation.x = -0.9;
    rig.headGroup.rotation.x = -0.1;
  } else {
    // Gentle idle breathing
    const breath = Math.sin(elapsed * 2.1);
    rig.bodyGroup.position.y = 0.72 + breath * 0.014;
    rig.bodyGroup.rotation.x = 0;
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    rig.leftArm.rotation.x = breath * 0.04;
    rig.rightArm.rotation.x = -breath * 0.04;
    rig.headGroup.rotation.y = Math.sin(elapsed * 0.8) * 0.18;
    rig.headGroup.rotation.x = Math.sin(elapsed * 1.4) * 0.04;
  }
}

/* ================================================================
   2. ARTICULATED 3D FARM ANIMALS (47 SPECIES-ACCURATE RIGS)
   ================================================================ */
export interface AnimalRig {
  id: number;
  name: string;
  species: PetSpecies;
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  wings: THREE.Group[];
  legs: THREE.Group[];
  tail: THREE.Object3D | null;
  hitProxy: THREE.Mesh;
}

const ANIMAL_COLORS: Record<string, number> = {
  ไก่: 0xf6eedb, เป็ด: 0xf6d54a, แมว: 0xe68d3a, หมา: 0xc98a4b, กบ: 0x45a846,
  ไก่โต้ง: 0xd9482b, ห่าน: 0xf5f5f5, นกกระจอก: 0x8d633b, นกพิราบ: 0x8fa1b3, เต่า: 0x3b7a40,
  แกะ: 0xf4f0e6, แพะ: 0xd7cbb8, คางคก: 0x6f5b3e, เต่าบก: 0x6f5b32, วัว: 0xf5f2eb,
  อีกา: 0x24262b, ไก่งวง: 0x703b25, ลา: 0x8c8782, ม้า: 0x7a4424, จิ้งจก: 0x6ca844,
  งู: 0x3e9148, หงส์: 0xfcfcfc, นกฮูก: 0x7f5838, อัลปาก้า: 0xf2e6d0, กวาง: 0xb8763e,
  เรนเดียร์: 0x7c4f2b, เพนกวิน: 0x222938, โคอาล่า: 0x8b959e, จิ้งจอก: 0xd95a1e, แพนด้าแดง: 0xb84020,
  ฮัสกี้: 0x586270, จิงโจ้: 0xba763c, อูฐ: 0xd4a66a, กิ้งก่าคาเมเลียน: 0x38b375, นกยูง: 0x1d6ba8,
  นกอินทรี: 0x543824, แพนด้า: 0xf5f5f5, หมีน้ำตาล: 0x6e4326, ม้าลาย: 0xedece8, จระเข้: 0x376933,
  เสือดาว: 0xe6a832, แรด: 0x7c8085, ฮิปโป: 0x7a6b7d, ยีราฟ: 0xe8b246, ช้าง: 0x838a91,
  เสือ: 0xe67a1e, สิงโต: 0xd99b38,
};

export function createAnimalRig(id: number, name: string): AnimalRig {
  const species = speciesOf(name);
  const root = new THREE.Group();
  const body = new THREE.Group();
  const head = new THREE.Group();
  const wings: THREE.Group[] = [];
  const legs: THREE.Group[] = [];
  let tail: THREE.Object3D | null = null;

  const mainHex = ANIMAL_COLORS[name] ?? 0xd49a62;
  const mainMat = new THREE.MeshStandardMaterial({ color: mainHex, roughness: 0.72 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: name === 'วัว' || name === 'แพนด้า' || name === 'ม้าลาย' ? 0x1f1f24 : 0xf4a030,
    roughness: 0.65,
  });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x171412, roughness: 0.25 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfaf7ef, roughness: 0.68 });

  if (species === 'fowl' || species === 'bird') {
    body.position.y = 0.26;
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), mainMat);
    torso.scale.set(0.88, 0.92, 1.25);
    body.add(torso);

    // Head + Beak
    head.position.set(0, 0.2, 0.22);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), mainMat);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 6), accentMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, -0.02, 0.16);
    head.add(skull, beak);

    if (name.includes('ไก่')) {
      const comb = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.12), new THREE.MeshStandardMaterial({ color: 0xd93026, roughness: 0.6 }));
      comb.position.set(0, 0.15, 0.02);
      head.add(comb);
    }
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), eyeMat);
      eye.position.set(sx * 0.095, 0.04, 0.09);
      head.add(eye);
      const wing = new THREE.Group();
      wing.position.set(sx * 0.2, 0.05, 0);
      const wMesh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.3), mainMat);
      wMesh.position.set(sx * 0.03, -0.05, -0.02);
      wing.add(wMesh);
      wings.push(wing);
      body.add(wing);

      const leg = new THREE.Group();
      leg.position.set(sx * 0.09, -0.14, 0);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 6), accentMat);
      shin.position.y = -0.07;
      leg.add(shin);
      legs.push(leg);
      body.add(leg);
    }
    const tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 6), mainMat);
    tailMesh.rotation.x = -Math.PI / 3;
    tailMesh.position.set(0, 0.12, -0.3);
    body.add(tailMesh);
    tail = tailMesh;
    body.add(head);
  } else if (species === 'frog') {
    body.position.y = 0.18;
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), mainMat);
    torso.scale.set(1.15, 0.72, 1.15);
    body.add(torso);
    head.position.set(0, 0.1, 0.16);
    for (const sx of [-1, 1]) {
      const eyeBulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), mainMat);
      eyeBulb.position.set(sx * 0.11, 0.08, 0.04);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), eyeMat);
      pupil.position.set(sx * 0.12, 0.09, 0.085);
      head.add(eyeBulb, pupil);

      const hind = new THREE.Group();
      hind.position.set(sx * 0.2, -0.05, -0.1);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.16, 4, 8), mainMat);
      thigh.rotation.x = Math.PI / 3;
      hind.add(thigh);
      legs.push(hind);
      body.add(hind);
    }
    body.add(head);
  } else if (species === 'reptile') {
    body.position.y = 0.18;
    const isTurtle = name.includes('เต่า');
    const torso = new THREE.Mesh(
      isTurtle ? new THREE.SphereGeometry(0.28, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55) : new THREE.CapsuleGeometry(0.14, 0.44, 6, 10),
      mainMat,
    );
    if (!isTurtle) torso.rotation.x = Math.PI / 2;
    else torso.position.y = -0.05;
    body.add(torso);

    head.position.set(0, 0.06, isTurtle ? 0.28 : 0.34);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), new THREE.MeshStandardMaterial({ color: 0x6ba649, roughness: 0.7 }));
    head.add(skull);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), eyeMat);
      eye.position.set(sx * 0.06, 0.03, 0.075);
      head.add(eye);
      for (const sz of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(sx * 0.18, -0.06, sz * 0.15);
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.14, 8), mainMat);
        foot.position.y = -0.07;
        leg.add(foot);
        legs.push(leg);
        body.add(leg);
      }
    }
    body.add(head);
  } else if (species === 'arctic') {
    body.position.y = 0.32;
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.3, 6, 12), mainMat);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), whiteMat);
    belly.position.set(0, -0.02, 0.09);
    belly.scale.set(0.85, 1.25, 0.6);
    body.add(torso, belly);
    head.position.set(0, 0.28, 0.04);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), mainMat);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.11, 6), accentMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, -0.01, 0.15);
    head.add(skull, nose);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), eyeMat);
      eye.position.set(sx * 0.07, 0.04, 0.125);
      head.add(eye);
      const wing = new THREE.Group();
      wing.position.set(sx * 0.21, 0.06, 0);
      const fl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, 0.12), mainMat);
      fl.position.y = -0.1;
      wing.add(fl);
      wings.push(wing);
      body.add(wing);
    }
    body.add(head);
  } else {
    // Mammals (Cat, Dog, Cow, Sheep, Fox, Elephant, Lion, Giraffe, etc.)
    const tall = name === 'ยีราฟ' || name === 'ช้าง' || name === 'ม้า';
    const scaleMult = name === 'ช้าง' ? 1.32 : name === 'สิงโต' || name === 'เสือ' ? 1.15 : 1.0;
    body.position.y = tall ? 0.45 : 0.3;
    body.scale.setScalar(scaleMult);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.36, 6, 12), mainMat);
    torso.rotation.x = Math.PI / 2;
    body.add(torso);

    // Wool puff or spots or lion mane
    if (name === 'แกะ' || name === 'อัลปาก้า') {
      const wool = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 1), whiteMat);
      wool.scale.set(1, 0.9, 1.35);
      body.add(wool);
    } else if (name === 'วัว' || name === 'เสือดาว') {
      const spot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), accentMat);
      spot.position.set(0.1, 0.09, 0.06);
      body.add(spot);
    }

    head.position.set(0, name === 'ยีราฟ' ? 0.42 : 0.18, 0.28);
    if (name === 'ยีราฟ') {
      const longNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.46, 10), mainMat);
      longNeck.position.set(0, -0.18, -0.04);
      head.add(longNeck);
    }
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), mainMat);
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), name === 'แพนด้า' ? whiteMat : mainMat);
    snout.position.set(0, -0.03, 0.14);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6), eyeMat);
    nose.position.set(0, -0.01, 0.21);
    head.add(skull, snout, nose);

    if (name === 'สิงโต') {
      const mane = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.065, 8, 14), new THREE.MeshStandardMaterial({ color: 0x7c3f16, roughness: 0.85 }));
      head.add(mane);
    }
    if (name === 'ช้าง') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.025, 0.3, 8), mainMat);
      trunk.rotation.x = Math.PI / 3;
      trunk.position.set(0, -0.08, 0.2);
      head.add(trunk);
    }

    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), eyeMat);
      eye.position.set(sx * 0.075, 0.05, 0.13);
      const ear = new THREE.Mesh(
        name === 'หมา' || name === 'ช้าง' ? new THREE.BoxGeometry(0.05, 0.14, 0.08) : new THREE.ConeGeometry(0.055, 0.12, 4),
        name === 'แพนด้า' ? eyeMat : mainMat,
      );
      ear.position.set(sx * 0.12, 0.13, 0.01);
      head.add(eye, ear);

      for (const sz of [-1, 1]) {
        const leg = new THREE.Group();
        leg.position.set(sx * 0.12, -0.1, sz * 0.18);
        const legMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.038, tall ? 0.34 : 0.22, 8), mainMat);
        legMesh.position.y = tall ? -0.17 : -0.11;
        leg.add(legMesh);
        legs.push(leg);
        body.add(leg);
      }
    }

    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0.05, -0.26);
    const tailMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.22, 6), mainMat);
    tailMesh.rotation.x = -Math.PI / 3;
    tailMesh.position.set(0, 0.06, -0.08);
    tailGroup.add(tailMesh);
    body.add(tailGroup);
    tail = tailGroup;
    body.add(head);
  }

  root.add(body);

  // Invisible tap target collider
  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.0, 0.95),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitProxy.position.y = 0.5;
  hitProxy.userData = { kind: 'pet', petId: id };
  root.add(hitProxy);

  enableShadow(root, true, false);
  return { id, name, species, root, body, head, wings, legs, tail, hitProxy };
}

export function animateAnimalRig(rig: AnimalRig, elapsed: number, walking: boolean, joyBoost: number) {
  const sp = rig.species;
  const speed = walking ? 9.5 : 2.6;
  const baseBounce = joyBoost > 0 ? Math.abs(Math.sin(elapsed * 16)) * 0.42 * joyBoost : 0;

  if (sp === 'fowl' || sp === 'bird') {
    const flap = Math.sin(elapsed * (sp === 'bird' ? 12 : 6.5)) * (walking || sp === 'bird' ? 0.65 : 0.12);
    rig.wings.forEach((w, idx) => {
      w.rotation.z = (idx === 0 ? -1 : 1) * (0.25 + flap);
    });
    rig.head.rotation.x = walking ? 0.1 : Math.max(0, Math.sin(elapsed * 3.5)) * 0.42; // pecking
    rig.body.position.y = (sp === 'bird' ? 0.42 + Math.sin(elapsed * 4) * 0.12 : 0.26) + baseBounce;
    rig.legs.forEach((l, i) => {
      l.rotation.x = walking ? Math.sin(elapsed * speed + i * Math.PI) * 0.45 : 0;
    });
  } else if (sp === 'frog') {
    const hopCycle = walking ? Math.max(0, Math.sin(elapsed * 5.2)) : Math.max(0, Math.sin(elapsed * 1.8) - 0.6) * 2.5;
    rig.body.position.y = 0.18 + hopCycle * 0.34 + baseBounce;
    rig.body.rotation.x = -hopCycle * 0.35;
  } else if (sp === 'arctic') {
    rig.body.rotation.z = Math.sin(elapsed * (walking ? 9 : 2.5)) * (walking ? 0.2 : 0.06);
    rig.body.position.y = 0.32 + baseBounce;
    rig.wings.forEach((w, idx) => {
      w.rotation.z = (idx === 0 ? -1 : 1) * (0.2 + Math.sin(elapsed * 6) * 0.18);
    });
  } else if (sp === 'reptile') {
    rig.body.rotation.y = Math.sin(elapsed * (walking ? 5 : 1.4)) * 0.12;
    rig.body.position.y = 0.18 + baseBounce;
    rig.head.rotation.x = Math.sin(elapsed * 2.2) * 0.14;
  } else {
    // Mammal walk + tail wag
    rig.legs.forEach((l, i) => {
      l.rotation.x = walking ? Math.sin(elapsed * speed + (i % 2 === 0 ? 0 : Math.PI)) * 0.52 : 0;
    });
    if (rig.tail) rig.tail.rotation.y = Math.sin(elapsed * (joyBoost > 0 ? 18 : 6.5)) * 0.55;
    rig.head.rotation.z = Math.sin(elapsed * 1.7 + rig.id) * 0.08;
    rig.body.position.y = (rig.name === 'ยีราฟ' || rig.name === 'ช้าง' || rig.name === 'ม้า' ? 0.45 : 0.3) + (walking ? Math.abs(Math.sin(elapsed * speed)) * 0.04 : 0) + baseBounce;
  }
}

/* ================================================================
   3. MULTI-STAGE 3D CROPS (50 VEGETABLES BY BOTANICAL FAMILY)
   ================================================================ */
type CropArchetype = 'root' | 'tomato' | 'leafy' | 'corn' | 'pumpkin' | 'eggplant';

function cropVisualSpec(name: string): { arch: CropArchetype; color: number } {
  if (/ฟักทอง/.test(name)) return { arch: 'pumpkin', color: 0xec781c };
  if (/ข้าวโพด|หน่อไม้|ตะไคร้|ต้นหอม/.test(name)) return { arch: 'corn', color: 0xf4c838 };
  if (/มะเขือเทศ|พริกหวานแดง|พริกชี้ฟ้า/.test(name)) return { arch: 'tomato', color: 0xd93426 };
  if (/พริกหวานเหลือง/.test(name)) return { arch: 'tomato', color: 0xf2bf24 };
  if (/มะเขือม่วง|มันเทศม่วง/.test(name)) return { arch: 'eggplant', color: 0x742d8e };
  if (/แครอท/.test(name)) return { arch: 'root', color: 0xf0751e };
  if (/แรดิช/.test(name)) return { arch: 'root', color: 0xd93855 };
  if (/หัวไชเท้า|กระเทียม|หอมหัวใหญ่|เผือก|เทอร์นิป/.test(name)) return { arch: 'root', color: 0xf0ede4 };
  if (/มันฝรั่ง|ขิง|ข่า/.test(name)) return { arch: 'root', color: 0xc29354 };
  if (/ขมิ้น/.test(name)) return { arch: 'root', color: 0xde8a18 };
  if (/กะหล่ำ|ผักกาด|บรอกโคลี|ผักโขม|โหระพา|สะระแหน่|พาร์สลีย์|คะน้า|อาร์ติโชก/.test(name)) {
    return { arch: 'leafy', color: /กะหล่ำดอก/.test(name) ? 0xf2efe4 : 0x3b9634 };
  }
  return { arch: 'leafy', color: 0x4ca63c };
}

export function buildCropVisual(name: string, stage: 0 | 1 | 2, mutated: boolean, mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const { arch, color } = cropVisualSpec(name);
  const prodMat = new THREE.MeshStandardMaterial({
    color: mutated ? 0xffd740 : color,
    emissive: mutated ? 0xff9f1a : 0x000000,
    emissiveIntensity: mutated ? 0.35 : 0,
    roughness: arch === 'tomato' || arch === 'eggplant' ? 0.28 : 0.62,
    metalness: mutated ? 0.45 : 0.02,
  });

  if (stage === 0) {
    // Stage 0: Fresh tender twin sprout leaves
    for (const sx of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mats.foliageLight);
      leaf.scale.set(1.4, 0.32, 0.8);
      leaf.position.set(sx * 0.1, 0.12, 0);
      leaf.rotation.z = sx * 0.45;
      g.add(leaf);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.14, 6), mats.foliageMid);
    stem.position.y = 0.07;
    g.add(stem);
  } else if (stage === 1) {
    // Stage 1: Growing leafy rosette / bush
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), i % 2 ? mats.foliageLight : mats.foliageMid);
      leaf.scale.set(1.5, 0.35, 0.9);
      leaf.position.set(Math.cos(a) * 0.16, 0.2 + (i % 2) * 0.06, Math.sin(a) * 0.16);
      leaf.rotation.y = -a;
      leaf.rotation.z = 0.35;
      g.add(leaf);
    }
  } else {
    // Stage 2: Full ripe 3D produce
    if (arch === 'pumpkin') {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), prodMat);
      bulb.scale.set(1.18, 0.82, 1.18);
      bulb.position.y = 0.25;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.16, 6), mats.foliageDark);
      stem.position.set(0, 0.52, 0);
      stem.rotation.z = 0.22;
      g.add(bulb, stem);
    } else if (arch === 'corn') {
      for (const off of [-0.14, 0.14]) {
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.78, 8), mats.foliageMid);
        stalk.position.set(off, 0.39, off * 0.5);
        const cob = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.18, 4, 8), prodMat);
        cob.position.set(off + 0.06, 0.45, off * 0.5);
        cob.rotation.z = -0.3;
        g.add(stalk, cob);
      }
    } else if (arch === 'tomato' || arch === 'eggplant') {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 1), mats.foliageDark);
      bush.position.y = 0.32;
      g.add(bush);
      const pts = [[-0.16, 0.28, 0.18], [0.18, 0.36, 0.14], [0.02, 0.44, -0.18]];
      for (const [fx, fy, fz] of pts) {
        const fruit = new THREE.Mesh(
          arch === 'eggplant' ? new THREE.CapsuleGeometry(0.07, 0.14, 4, 8) : new THREE.SphereGeometry(0.09, 10, 8),
          prodMat,
        );
        fruit.position.set(fx, fy, fz);
        g.add(fruit);
      }
    } else if (arch === 'root') {
      for (const [rx, rz] of [[-0.13, -0.05], [0.13, 0.08], [0, -0.12]]) {
        const root = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 8), prodMat);
        root.rotation.x = Math.PI;
        root.position.set(rx, 0.11, rz);
        const top = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 6), mats.foliageLight);
        top.position.set(rx, 0.34, rz);
        g.add(root, top);
      }
    } else {
      // Leafy head
      const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), prodMat);
      head.position.y = 0.24;
      g.add(head);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const outer = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mats.foliageMid);
        outer.scale.set(1.2, 0.65, 0.8);
        outer.position.set(Math.cos(a) * 0.2, 0.18, Math.sin(a) * 0.2);
        outer.rotation.y = -a;
        g.add(outer);
      }
    }

    if (mutated) {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), mats.mutatedGlow);
      star.position.y = 0.82;
      star.userData.spin = true;
      g.add(star);
    }
  }

  enableShadow(g, true, false);
  return g;
}

/* ================================================================
   4. FARM BUILDINGS, PROPS, ROBOT, CHEST, MOLE & DECOR
   ================================================================ */
export function buildHouse3D(mats: MaterialLibrary): { group: THREE.Group; setTier: (tier: number) => void; windows: THREE.Mesh[] } {
  const group = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.45, 3.8), mats.stone);
  base.position.y = 0.225;
  const walls = new THREE.Mesh(new THREE.BoxGeometry(4.1, 2.35, 3.5), mats.wallCream);
  walls.position.y = 1.62;

  // Timber corner beams
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.4, 0.22), mats.woodDark);
      post.position.set(sx * 2.02, 1.62, sz * 1.72);
      group.add(post);
    }
  }

  // Pitched Roof (Extruded triangular prism)
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-2.45, 0);
  roofShape.lineTo(0, 1.65);
  roofShape.lineTo(2.45, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 4.1, bevelEnabled: false });
  roofGeo.translate(0, 0, -2.05);
  const roofMesh = new THREE.Mesh(roofGeo, mats.houseRoofs[0]);
  roofMesh.position.y = 2.75;

  // Chimney
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.4, 0.55), mats.stone);
  chimney.position.set(1.3, 3.7, -0.7);

  // Porch & Door
  const porch = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.25, 0.9), mats.wood);
  porch.position.set(0, 0.125, 2.15);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.65, 0.12), mats.woodDark);
  door.position.set(0, 1.25, 1.78);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), mats.metalBrass);
  knob.position.set(0.32, 1.2, 1.85);

  const windows: THREE.Mesh[] = [];
  for (const sx of [-1.25, 1.25]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.82, 0.1), mats.woodDark);
    frame.position.set(sx, 1.7, 1.77);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.66, 0.12), mats.glassWarm);
    glass.position.set(sx, 1.7, 1.77);
    windows.push(glass);
    group.add(frame, glass);
  }

  const hitProxy = new THREE.Mesh(new THREE.BoxGeometry(4.6, 4.4, 4.2), new THREE.MeshBasicMaterial({ visible: false }));
  hitProxy.position.y = 2.2;
  hitProxy.userData = { kind: 'house' };

  group.add(base, walls, roofMesh, chimney, porch, door, knob, hitProxy);
  enableShadow(group, true, true);
  return {
    group,
    windows,
    setTier(tier: number) {
      roofMesh.material = mats.houseRoofs[Math.max(0, Math.min(mats.houseRoofs.length - 1, tier))];
    },
  };
}

export function buildBarn3D(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.35, 3.4), mats.stone);
  base.position.y = 0.175;
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.2, 3.1), mats.barnRed);
  body.position.y = 1.45;

  const rShape = new THREE.Shape();
  rShape.moveTo(-2.0, 0);
  rShape.lineTo(-1.3, 1.15);
  rShape.lineTo(0, 1.75);
  rShape.lineTo(1.3, 1.15);
  rShape.lineTo(2.0, 0);
  rShape.closePath();
  const rGeo = new THREE.ExtrudeGeometry(rShape, { depth: 3.4, bevelEnabled: false });
  rGeo.translate(0, 0, -1.7);
  const roof = new THREE.Mesh(rGeo, mats.woodDark);
  roof.position.y = 2.52;

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.65, 0.12), mats.wallCream);
  door.position.set(0, 1.18, 1.56);
  const cross = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.15), mats.barnRed);
  cross.position.set(0, 1.2, 1.57);

  // Silo
  const silo = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.78, 3.6, 14), mats.wallCream);
  silo.position.set(-2.35, 1.8, -0.4);
  const siloCap = new THREE.Mesh(new THREE.SphereGeometry(0.76, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), mats.metalCopper);
  siloCap.position.set(-2.35, 3.6, -0.4);

  const hit = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.2, 3.6), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(-0.3, 2.0, 0);
  hit.userData = { kind: 'barn' };

  g.add(base, body, roof, door, cross, silo, siloCap, hit);
  enableShadow(g, true, true);
  return g;
}

export function buildMarketStall3D(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.95, 1.3), mats.wood);
  counter.position.y = 0.475;
  for (const sx of [-1.25, 1.25]) {
    for (const sz of [-0.55, 0.55]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8), mats.woodDark);
      post.position.set(sx, 1.2, sz);
      g.add(post);
    }
  }
  const awning = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.14, 1.8), mats.flannelRed);
  awning.position.set(0, 2.38, 0.08);
  awning.rotation.x = 0.18;

  // Produce display crates
  const crateColors = [0xef6c1f, 0xd93026, 0xf2bf24];
  crateColors.forEach((hex, idx) => {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 0.6), mats.woodLight);
    crate.position.set(-0.8 + idx * 0.8, 1.05, 0.15);
    const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshStandardMaterial({ color: hex, roughness: 0.5 }));
    fruit.position.set(-0.8 + idx * 0.8, 1.22, 0.15);
    g.add(crate, fruit);
  });

  const hit = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.8, 1.9), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 1.3;
  hit.userData = { kind: 'shop' };
  g.add(counter, awning, hit);
  enableShadow(g, true, true);
  return g;
}

export function buildChest3D(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.45, 0.62), mats.woodDark);
  base.position.y = 0.225;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.85, 10, 1, false, 0, Math.PI), mats.wood);
  lid.rotation.z = Math.PI / 2;
  lid.position.y = 0.45;
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.12), mats.metalBrass);
  clasp.position.set(0, 0.42, 0.32);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 1.0), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 0.45;
  hit.userData = { kind: 'chest' };
  g.add(base, lid, clasp, hit);
  enableShadow(g, true, false);
  return g;
}

export function buildRobotRig(mats: MaterialLibrary): { group: THREE.Group; beacon: THREE.Mesh } {
  const group = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.46, 12), mats.woodLight);
  hull.position.y = 0.45;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2), mats.metalCopper);
  dome.position.y = 0.68;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.12), mats.metalDark);
  visor.position.set(0, 0.56, 0.28);
  const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.14, 10), mats.metalBrass);
  thruster.position.y = 0.18;
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6), mats.metalDark);
  ant.position.y = 1.02;
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x5df28f, emissive: 0x35d46b, emissiveIntensity: 0.9, roughness: 0.2 }),
  );
  beacon.position.y = 1.15;
  group.add(hull, dome, visor, thruster, ant, beacon);
  enableShadow(group, true, false);
  return { group, beacon };
}

export function buildMoleRig(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const mound = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.24, 10), mats.soilDry);
  mound.position.y = 0.12;
  const mole = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.22, 6, 10), new THREE.MeshStandardMaterial({ color: 0x594233, roughness: 0.85 }));
  mole.position.y = 0.34;
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xf4c42e, roughness: 0.35 }));
  helmet.position.y = 0.45;
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), new THREE.MeshStandardMaterial({ color: 0xe6848c, roughness: 0.6 }));
  nose.position.set(0, 0.36, 0.18);
  const hit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 1.1), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = 0.45;
  hit.userData = { kind: 'mole' };
  g.add(mound, mole, helmet, nose, hit);
  enableShadow(g, true, false);
  return g;
}

export function buildDecor3D(id: string, mats: MaterialLibrary): { group: THREE.Group; light?: THREE.PointLight } {
  const g = new THREE.Group();
  let light: THREE.PointLight | undefined;

  switch (id) {
    case 'lamp': {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.1, 8), mats.metalDark);
      post.position.y = 1.05;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.2, 6), mats.metalDark);
      cap.position.y = 2.28;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), mats.glassWarm);
      bulb.position.y = 2.1;
      light = new THREE.PointLight(0xffcb78, 0.4, 9, 2);
      light.position.set(0, 2.05, 0);
      g.add(post, cap, bulb, light);
      break;
    }
    case 'well': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.7, 12), mats.stone);
      base.position.y = 0.35;
      const water = new THREE.Mesh(new THREE.CircleGeometry(0.55, 12), mats.water);
      water.rotation.x = -Math.PI / 2;
      water.position.y = 0.65;
      for (const sx of [-0.55, 0.55]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 8), mats.woodDark);
        p.position.set(sx, 1.25, 0);
        g.add(p);
      }
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.92, 0.65, 4), mats.houseRoofs[0]);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 2.15;
      g.add(base, water, roof);
      break;
    }
    case 'fountain': {
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.45, 16), mats.stone);
      basin.position.y = 0.225;
      const pool = new THREE.Mesh(new THREE.CircleGeometry(0.95, 16), mats.water);
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.46;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.9, 12), mats.stone);
      spire.position.y = 0.75;
      const topBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.2, 0.22, 12), mats.stone);
      topBowl.position.y = 1.2;
      const jet = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 8), mats.water);
      jet.position.y = 1.55;
      g.add(basin, pool, spire, topBowl, jet);
      break;
    }
    case 'apple': {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.5, 8), mats.pineBark);
      trunk.position.y = 0.75;
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), mats.foliageMid);
      crown.position.y = 2.05;
      g.add(trunk, crown);
      const appleMat = new THREE.MeshStandardMaterial({ color: 0xd93026, roughness: 0.35 });
      for (const [ax, ay, az] of [[-0.5, 1.85, 0.65], [0.45, 2.1, 0.55], [0.1, 1.75, -0.65]]) {
        const ap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), appleMat);
        ap.position.set(ax, ay, az);
        g.add(ap);
      }
      break;
    }
    case 'palm': {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 2.4, 8), mats.pineBark);
      trunk.position.y = 1.2;
      trunk.rotation.z = 0.08;
      g.add(trunk);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 1.15), mats.foliageLight);
        frond.position.set(Math.cos(a) * 0.55 - 0.1, 2.35, Math.sin(a) * 0.55);
        frond.rotation.y = -a + Math.PI / 2;
        frond.rotation.x = 0.35;
        g.add(frond);
      }
      break;
    }
    case 'haybale': {
      for (const [hx, hy, hz] of [[0, 0.32, 0], [0.62, 0.32, 0.1], [0.3, 0.85, 0.04]]) {
        const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.68, 12), mats.strawHat);
        bale.rotation.z = Math.PI / 2;
        bale.position.set(hx - 0.3, hy, hz);
        g.add(bale);
      }
      break;
    }
    case 'bench':
    case 'picnic': {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.55), mats.wood);
      seat.position.y = 0.45;
      for (const sx of [-0.5, 0.5]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, 0.48), mats.woodDark);
        leg.position.set(sx, 0.225, 0);
        g.add(leg);
      }
      if (id === 'picnic') {
        const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.85), mats.woodLight);
        top.position.y = 0.78;
        g.add(top);
      }
      g.add(seat);
      break;
    }
    case 'umbrella': {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.0, 8), mats.woodLight);
      pole.position.y = 1.0;
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.45, 8), mats.flannelRed);
      canopy.position.y = 2.05;
      g.add(pole, canopy);
      break;
    }
    default: {
      // Mailbox / Sign / Flowerpot / Flowerbox / Chair / Stall
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.7, 8), mats.wood);
      post.position.y = 0.35;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.38), id === 'flowerpot' || id === 'flowerbox' ? mats.foliageLight : mats.woodLight);
      head.position.y = 0.8;
      if (id === 'flowerpot' || id === 'flowerbox') {
        const blossom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), new THREE.MeshStandardMaterial({ color: 0xf46c92, roughness: 0.6 }));
        blossom.position.y = 1.05;
        g.add(blossom);
      }
      g.add(post, head);
      break;
    }
  }

  enableShadow(g, true, true);
  return { group: g, light };
}
