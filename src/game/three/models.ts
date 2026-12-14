// 精雕高面數程序化 3D 模型雕塑庫（v1.3.0 Grand Interconnected Museum & Tactile 3D Edition）：
// 1. 第 1 章 1920s 精密機械打字機（斜角底座、三階立體圓鍵與連桿、弧形回車桿、雙輻條色帶軸、滾花黃銅旋鈕、紙張壓桿與關節放大鏡）
// 2. 第 2 章羅馬青銅阿爾貝蒂密碼盤與星盤（三足凹槽黃銅爪腳、雙層步進齒輪刻環、游標瞄準指針、雙大理石方尖碑尖頂）
// 3. 第 3 章修道院橡木活字密碼櫃與火漆壓印機（哥德尖拱雕花框、斜角浮雕黃銅活字塊、內嵌黃銅鉸鏈、金屬搭扣泥金手抄本講架）
// 4. 第 4 章恩尼格瑪機電轉輪密碼箱（多齒黃銅轉輪與棘輪環、寶石玻璃燈盤、插線板插座與編織跳線、雙內嵌玻璃表圈電壓表、滾花撥動開關）
// 5. 第 5 章地下黃金總庫五環真空管密碼機（八角斜角黑曜石金座、五組精密溝槽齒環、三具內網籠輝光真空管、雙鍍鉻液壓活塞與壓力環）
// 6. 第 6 章穹頂星象觀測廳黃銅渾天儀密碼機（齒輪方位底座、巢狀旋轉子午黃道銅環、刻面藍寶石核心、黃銅望遠鏡光學筒）
// 7. 博物館凹槽柱落地桃花心木擺鐘（里拉琴擺桿與圓透鏡擺錘）、刻度鑑賞轉台、藝術裝飾吊燈、保險庫大門、星盤塔與大展廳典藏

import * as THREE from 'three';
import type { MachineKind } from '../types';
import { createRosettaTexture } from './textures';

export interface AnimatedMachineRig {
  group: THREE.Group;
  triggerKeystroke: (charIndex: number) => void;
  update: (dt: number, elapsed: number) => void;
}

export type HeroMachineRig = AnimatedMachineRig;

export interface VaultDoorRig {
  group: THREE.Group;
  pivot: THREE.Group;
  wheel: THREE.Group;
  beaconMat: THREE.MeshStandardMaterial;
  beaconLight: THREE.PointLight;
  update: (dt: number, isOpen: boolean) => void;
}

export interface AstrolabeTowerRig {
  group: THREE.Group;
  rings: THREE.Mesh[];
  coreMat: THREE.MeshStandardMaterial;
  update: (dt: number, elapsed: number, hintActive: boolean) => void;
}

export interface GrandfatherClockRig {
  group: THREE.Group;
  triggerChime: () => void;
  update: (dt: number, elapsed: number) => void;
}

// ============================================================================
// 共用材質與高精度雕塑幾何建構輔助器
// ============================================================================

function brassMat(color = 0xcfa049, roughness = 0.28, metalness = 0.84): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function darkMetalMat(color = 0x22262e, roughness = 0.44, metalness = 0.68): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function woodMat(color = 0x3b2416, roughness = 0.6, metalness = 0.09): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function chromeMat(color = 0xdde3ec, roughness = 0.18, metalness = 0.94): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function glassLensMat(color = 0xd8f0ff, opacity = 0.34): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    transparent: true,
    opacity,
    roughness: 0.05,
    metalness: 0.18,
    depthWrite: false,
  });
}

/** 建立帶有清晰導角邊緣的立體方塊，讓高光沿稜線自然流動。 */
function createBeveledBoxGeometry(
  w: number,
  h: number,
  d: number,
  bevel = 0.018,
  bevelSegments = 3,
): THREE.ExtrudeGeometry {
  const b = Math.min(bevel, w * 0.22, h * 0.22, d * 0.22);
  const hw = Math.max(0.002, w / 2 - b);
  const hh = Math.max(0.002, h / 2 - b);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.002, d - b * 2),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments,
    curveSegments: 8,
  });
  geo.center();
  return geo;
}

/** 建立精密漸開線輪廓的實體齒輪（含中央軸孔與倒角）。 */
function createToothedGearGeometry(
  outerR: number,
  rootR: number,
  teeth: number,
  depth: number,
  holeR = 0,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i += 1) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.66;
    const a4 = a0 + step * 0.78;
    const p0x = Math.cos(a0) * rootR;
    const p0y = Math.sin(a0) * rootR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);
    shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  shape.closePath();

  if (holeR > 0.004 && holeR < rootR * 0.88) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  const bevel = Math.min(0.004, depth * 0.14);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.002, depth - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.center();
  return geo;
}

/** 螺旋彈簧曲線（用於機械復位彈簧與液壓避震圈）。 */
class HelixCurve extends THREE.Curve<THREE.Vector3> {
  private readonly radius: number;
  private readonly height: number;
  private readonly turns: number;

  constructor(radius: number, height: number, turns: number) {
    super();
    this.radius = radius;
    this.height = height;
    this.turns = turns;
  }

  override getPoint(t: number, optionalTarget = new THREE.Vector3()): THREE.Vector3 {
    const angle = t * Math.PI * 2 * this.turns;
    return optionalTarget.set(
      Math.cos(angle) * this.radius,
      (t - 0.5) * this.height,
      Math.sin(angle) * this.radius,
    );
  }
}

function createSpringCoil(
  radius: number,
  height: number,
  turns: number,
  wireRadius: number,
  mat: THREE.Material,
): THREE.Mesh {
  const curve = new HelixCurve(radius, height, turns);
  const geo = new THREE.TubeGeometry(curve, Math.max(48, turns * 18), wireRadius, 12, false);
  return new THREE.Mesh(geo, mat);
}

/** 車床旋製的古典黃銅寶瓶尖頂飾件（LatheGeometry 36 段）。 */
function createLatheFinial(scale: number, mat: THREE.Material, segments = 36): THREE.Mesh {
  const pts = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.048, 0.0),
    new THREE.Vector2(0.042, 0.02),
    new THREE.Vector2(0.022, 0.036),
    new THREE.Vector2(0.038, 0.068),
    new THREE.Vector2(0.046, 0.1),
    new THREE.Vector2(0.036, 0.132),
    new THREE.Vector2(0.016, 0.156),
    new THREE.Vector2(0.024, 0.176),
    new THREE.Vector2(0.014, 0.198),
    new THREE.Vector2(0.001, 0.235),
  ].map((p) => p.multiplyScalar(scale));
  const geo = new THREE.LatheGeometry(pts, segments);
  return new THREE.Mesh(geo, mat);
}

/** 車床旋製的古典圓足／底座腳墊。 */
function createTurnedFoot(radius: number, height: number, mat: THREE.Material): THREE.Mesh {
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(radius * 0.72, 0),
    new THREE.Vector2(radius, height * 0.35),
    new THREE.Vector2(radius * 0.92, height * 0.65),
    new THREE.Vector2(radius * 0.58, height * 0.85),
    new THREE.Vector2(radius * 0.78, height),
    new THREE.Vector2(0.001, height),
  ];
  return new THREE.Mesh(new THREE.LatheGeometry(pts, 32), mat);
}

/** 凹槽古典圓柱（含柱礎環、主柱身、均勻垂直柱棱與柱頭飾環）。 */
function createFlutedColumn(
  radiusTop: number,
  radiusBot: number,
  height: number,
  shaftMat: THREE.Material,
  trimMat: THREE.Material,
  flutes = 12,
): THREE.Group {
  const col = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBot, height, 36), shaftMat);
  col.add(shaft);

  const ribR = Math.max(0.004, ((radiusTop + radiusBot) * 0.5) * 0.13);
  const ribGeo = new THREE.CylinderGeometry(ribR * 0.9, ribR, height * 0.86, 12);
  for (let i = 0; i < flutes; i += 1) {
    const a = (i / flutes) * Math.PI * 2;
    const r = (radiusTop + radiusBot) * 0.49;
    const rib = new THREE.Mesh(ribGeo, shaftMat);
    rib.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    col.add(rib);
  }

  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(radiusBot * 1.06, radiusBot * 0.18, 16, 36), trimMat);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = -height * 0.48;

  const capRing = new THREE.Mesh(new THREE.TorusGeometry(radiusTop * 1.08, radiusTop * 0.18, 16, 36), trimMat);
  capRing.rotation.x = Math.PI / 2;
  capRing.position.y = height * 0.48;

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(radiusBot * 1.24, radiusBot * 1.32, height * 0.06, 32), trimMat);
  plinth.position.y = -height * 0.5;

  const abacus = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop * 1.3, radiusTop * 1.2, height * 0.06, 32), trimMat);
  abacus.position.y = height * 0.5;

  col.add(baseRing, capRing, plinth, abacus);
  return col;
}

/** 在四角添加圓頭黃銅鉚釘與六角墊片。 */
function addCornerRivets(
  parent: THREE.Object3D,
  halfW: number,
  halfD: number,
  y: number,
  mat: THREE.Material,
  radius = 0.015,
): void {
  const headGeo = new THREE.SphereGeometry(radius, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65);
  const washerGeo = new THREE.CylinderGeometry(radius * 1.45, radius * 1.55, radius * 0.45, 6);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const washer = new THREE.Mesh(washerGeo, mat);
      washer.position.set(sx * halfW, y, sz * halfD);
      const head = new THREE.Mesh(headGeo, mat);
      head.position.set(sx * halfW, y + radius * 0.15, sz * halfD);
      parent.add(washer, head);
    }
  }
}

/** 依章節類型建構對應精雕 3D 密碼機。 */
export function buildHeroMachine(kind: MachineKind, accent: number): AnimatedMachineRig {
  switch (kind) {
    case 'typewriter':
      return buildTypewriterModel(accent);
    case 'dial':
      return buildCipherDialModel(accent);
    case 'bricks':
      return buildCipherBricksModel(accent);
    case 'rotor':
      return buildRotorEnigmaModel(accent);
    case 'vault':
      return buildVaultCryptographModel(accent);
    case 'observatory':
      return buildObservatoryArmillaryModel(accent);
    case 'teletype':
      return buildTeletypeMachineModel(accent);
    case 'quantum':
      return buildQuantumLatticeModel(accent);
    case 'hologram':
      return buildHologramProjectorModel(accent);
  }
}

// ============================================================================
// 1. 1920s 精密機械打字機（Chapter 1 · v1.3 高面數雕塑版）
// ============================================================================
function buildTypewriterModel(accent: number): AnimatedMachineRig {
  const group = new THREE.Group();
  const castIron = darkMetalMat(0x1b1e24, 0.46, 0.64);
  const enamelIron = darkMetalMat(0x13161b, 0.28, 0.72);
  const chrome = chromeMat();
  const brass = brassMat(accent, 0.28, 0.84);
  const darkBrass = brassMat(0x8a692b, 0.4, 0.76);
  const rubber = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.86, metalness: 0.06 });
  const oak = woodMat(0x3a2417, 0.58, 0.1);

  // 斜角橡木基座＋四顆車床黃銅腳墊＋四角黃銅鉚釘
  const plinth = new THREE.Mesh(createBeveledBoxGeometry(2.46, 0.14, 1.22, 0.024, 3), oak);
  plinth.position.set(0, 0.09, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const foot = createTurnedFoot(0.055, 0.04, darkBrass);
      foot.position.set(sx * 1.08, 0, sz * 0.48);
      group.add(foot);
    }
  }
  addCornerRivets(group, 1.14, 0.52, 0.162, brass, 0.016);

  // 階梯式斜角鑄鐵機身（後高前低）＋兩側弧形鑄鐵護板
  const rearBody = new THREE.Mesh(createBeveledBoxGeometry(1.9, 0.43, 0.54, 0.028, 4), castIron);
  rearBody.position.set(0, 0.37, -0.18);
  rearBody.castShadow = true;
  const midSlope = new THREE.Mesh(createBeveledBoxGeometry(1.86, 0.24, 0.3, 0.022, 3), enamelIron);
  midSlope.position.set(0, 0.28, 0.12);
  const frontDeck = new THREE.Mesh(createBeveledBoxGeometry(1.84, 0.16, 0.48, 0.02, 3), castIron);
  frontDeck.position.set(0, 0.24, 0.32);
  group.add(rearBody, midSlope, frontDeck);

  // 黃銅側飾邊條、鉚釘與斜角正面銘牌
  for (const sx of [-1, 1]) {
    const trim = new THREE.Mesh(createBeveledBoxGeometry(0.055, 0.45, 0.96, 0.01, 2), brass);
    trim.position.set(sx * 0.96, 0.36, 0.03);
    group.add(trim);
    for (const rz of [-0.36, 0.02, 0.4]) {
      const sideRivet = new THREE.Mesh(new THREE.SphereGeometry(0.013, 14, 10), chrome);
      sideRivet.position.set(sx * 0.99, 0.48, rz);
      group.add(sideRivet);
    }
  }

  const plaque = new THREE.Mesh(createBeveledBoxGeometry(0.6, 0.11, 0.032, 0.008, 2), brass);
  plaque.position.set(0, 0.54, 0.095);
  const plaqueInset = new THREE.Mesh(createBeveledBoxGeometry(0.52, 0.068, 0.012, 0.004, 2), enamelIron);
  plaqueInset.position.set(0, 0.54, 0.108);
  group.add(plaque, plaqueInset);
  for (const sx of [-0.26, 0.26]) {
    for (const sy of [-0.032, 0.032]) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.014, 12), chrome);
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(sx, 0.54 + sy, 0.112);
      group.add(bolt);
    }
  }

  // 雙輻條黃銅色帶軸（纏繞多層墨帶＋色帶導叉）
  const spools: THREE.Group[] = [];
  const redRibbonMat = new THREE.MeshStandardMaterial({ color: 0x6b181d, roughness: 0.8 });
  for (const sx of [-0.62, 0.62]) {
    const spool = new THREE.Group();
    const flangeTop = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.014, 16, 36), brass);
    flangeTop.rotation.x = Math.PI / 2;
    flangeTop.position.y = 0.044;
    const flangeBot = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.014, 36), brass);
    flangeBot.position.y = -0.044;
    // 上蓋四輻條
    for (let sp = 0; sp < 4; sp += 1) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.012, 0.022), brass);
      spoke.rotation.y = (sp / 4) * Math.PI;
      spoke.position.y = 0.044;
      spool.add(spoke);
    }
    const ribbonUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.136, 0.136, 0.042, 32), rubber);
    ribbonUpper.position.y = 0.018;
    const ribbonLower = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.036, 32), redRibbonMat);
    ribbonLower.position.y = -0.02;
    const centerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.11, 24), darkBrass);
    const knurlNut = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.035, 24), chrome);
    knurlNut.position.y = 0.068;
    spool.add(flangeTop, flangeBot, ribbonUpper, ribbonLower, centerHub, knurlNut);
    spool.position.set(sx, 0.63, -0.05);
    group.add(spool);
    spools.push(spool);
  }

  // 色帶導引軌跡（雙軸連向中央字錘導叉）
  const ribbonPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.56, 0.63, 0.06),
    new THREE.Vector3(-0.18, 0.64, -0.09),
    new THREE.Vector3(0.0, 0.65, -0.14),
    new THREE.Vector3(0.18, 0.64, -0.09),
    new THREE.Vector3(0.56, 0.63, 0.06),
  ]);
  const ribbonStrip = new THREE.Mesh(new THREE.TubeGeometry(ribbonPath, 36, 0.009, 10, false), rubber);
  group.add(ribbonStrip);

  // 中央鍍鉻字錘導叉
  for (const sx of [-0.042, 0.042]) {
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.14, 0.02), chrome);
    fork.position.set(sx, 0.63, -0.13);
    group.add(fork);
  }

  // 滑動滑車、高精度滾軸、雙滾花黃銅旋鈕、弧形鍍鉻回車桿與紙張壓桿
  const carriage = new THREE.Group();
  carriage.position.set(0, 0.69, -0.27);

  // 滑車鑄鐵底軌與鍍鉻導軸
  const carriageRail = new THREE.Mesh(createBeveledBoxGeometry(1.94, 0.075, 0.2, 0.012, 2), castIron);
  carriageRail.position.set(0, -0.12, 0);
  const guideRod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 2.02, 24), chrome);
  guideRod.rotation.z = Math.PI / 2;
  guideRod.position.set(0, -0.14, 0.09);
  carriage.add(carriageRail, guideRod);

  // 40 段橡膠主滾軸＋兩端黃銅金屬端蓋＋鍍鉻釋紙撥桿（1-2）
  const platen = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 1.84, 40), rubber);
  platen.rotation.z = Math.PI / 2;
  carriage.add(platen);
  for (const sx of [-1, 1]) {
    const endCap = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.118, 0.032, 36), brass);
    endCap.rotation.z = Math.PI / 2;
    endCap.position.x = sx * 0.92;
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.14, 24), chrome);
    axle.rotation.z = Math.PI / 2;
    axle.position.x = sx * 0.98;
    // 釋紙撥桿（Paper Release Lever）
    const relLever = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.085, 0.026), chrome);
    relLever.position.set(sx * 0.89, 0.095, -0.06);
    relLever.rotation.x = -0.35;
    const relKnob = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), brass);
    relKnob.position.set(sx * 0.89, 0.135, -0.075);
    // 滾花黃銅旋鈕（主輪＋16 道防滑滾花棱＋鍍鉻端蓋）
    const knobGroup = new THREE.Group();
    knobGroup.position.x = sx * 1.06;
    const knobCore = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.078, 0.11, 36), brass);
    knobCore.rotation.z = Math.PI / 2;
    knobGroup.add(knobCore);
    for (let k = 0; k < 16; k += 1) {
      const a = (k / 16) * Math.PI * 2;
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.01, 0.012), darkBrass);
      ridge.position.set(0, Math.cos(a) * 0.082, Math.sin(a) * 0.082);
      ridge.rotation.x = a;
      knobGroup.add(ridge);
    }
    const knobCap = new THREE.Mesh(new THREE.SphereGeometry(0.042, 20, 14), chrome);
    knobCap.scale.set(0.45, 1, 1);
    knobCap.position.x = sx * 0.055;
    knobGroup.add(knobCap);
    carriage.add(endCap, axle, relLever, relKnob, knobGroup);
  }

  // 右側滑車退格黃銅響鐘與連桿擊錘（1-1）
  const bellDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.082, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
    brass,
  );
  bellDome.position.set(0.95, -0.04, -0.09);
  bellDome.rotation.z = -0.45;
  const bellNut = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.025, 12), chrome);
  bellNut.position.set(0.985, -0.01, -0.09);
  bellNut.rotation.z = -0.45;
  const bellHammerPivot = new THREE.Group();
  bellHammerPivot.position.set(0.84, -0.09, -0.09);
  const hammerArm = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.095, 10), chrome);
  hammerArm.position.y = 0.048;
  const hammerHead = new THREE.Mesh(new THREE.SphereGeometry(0.018, 14, 10), brass);
  hammerHead.position.y = 0.095;
  bellHammerPivot.add(hammerArm, hammerHead);
  carriage.add(bellDome, bellNut, bellHammerPivot);

  // 精密鍍鉻紙張壓桿、雙側壓臂、螺旋復位彈簧與雙槽紋橡膠壓紙輪
  const paperBail = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.72, 24), chrome);
  paperBail.rotation.z = Math.PI / 2;
  paperBail.position.set(0, 0.13, 0.068);
  carriage.add(paperBail);
  for (const sx of [-0.86, 0.86]) {
    const bailArm = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.15, 0.024), chrome);
    bailArm.position.set(sx, 0.06, 0.068);
    const bailSpring = createSpringCoil(0.022, 0.055, 5, 0.004, brass);
    bailSpring.rotation.z = Math.PI / 2;
    bailSpring.position.set(sx * 0.94, 0.0, 0.068);
    carriage.add(bailArm, bailSpring);
  }
  for (const rx of [-0.46, 0.46]) {
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.09, 28), rubber);
    roller.rotation.z = Math.PI / 2;
    roller.position.set(rx, 0.13, 0.068);
    const rTrim = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.005, 12, 24), brass);
    rTrim.rotation.y = Math.PI / 2;
    rTrim.position.set(rx, 0.13, 0.068);
    carriage.add(roller, rTrim);
  }
  // 黃銅精密刻痕尺規條（1-2）
  const scaleBar = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.024, 0.01), brass);
  scaleBar.position.set(0, 0.08, 0.118);
  carriage.add(scaleBar);
  const notchMat = darkMetalMat(0x16181c, 0.5, 0.5);
  for (let i = -12; i <= 12; i += 1) {
    const notch = new THREE.Mesh(new THREE.BoxGeometry(0.006, i % 4 === 0 ? 0.018 : 0.01, 0.014), notchMat);
    notch.position.set(i * 0.06, 0.083, 0.12);
    carriage.add(notch);
  }

  // S 形弧形鍍鉻回車桿＋人體工學撥片握把
  const returnCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.9, 0.02, 0.02),
    new THREE.Vector3(-0.96, 0.16, 0.08),
    new THREE.Vector3(-0.92, 0.22, 0.24),
    new THREE.Vector3(-0.84, 0.18, 0.42),
  ]);
  const returnLever = new THREE.Mesh(new THREE.TubeGeometry(returnCurve, 32, 0.017, 16, false), chrome);
  const returnPaddle = new THREE.Mesh(createBeveledBoxGeometry(0.024, 0.085, 0.11, 0.006, 2), chrome);
  returnPaddle.position.set(-0.83, 0.18, 0.45);
  returnPaddle.rotation.y = 0.28;
  carriage.add(returnLever, returnPaddle);

  // 順著滾軸弧度自然捲曲的打字紙張（多段彎曲 PlaneGeometry）
  const paperGeo = new THREE.PlaneGeometry(1.08, 0.42, 16, 12);
  const pPos = paperGeo.attributes.position;
  for (let i = 0; i < pPos.count; i += 1) {
    const py = pPos.getY(i);
    const bend = Math.pow((py + 0.21) / 0.42, 1.8) * 0.09;
    pPos.setZ(i, -bend);
  }
  paperGeo.computeVertexNormals();
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xede3cc, roughness: 0.88, side: THREE.DoubleSide });
  const paper = new THREE.Mesh(paperGeo, paperMat);
  paper.position.set(0, 0.23, -0.05);
  paper.rotation.x = -0.14;
  carriage.add(paper);
  group.add(carriage);

  // 黃銅字錘梳弧座＋15 根金屬字錘連桿
  const combArc = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.022, 16, 36, Math.PI * 0.85), brass);
  combArc.rotation.x = Math.PI / 2;
  combArc.rotation.z = Math.PI * 0.075;
  combArc.position.set(0, 0.52, -0.06);
  group.add(combArc);

  const typebars: THREE.Mesh[] = [];
  for (let i = 0; i < 15; i += 1) {
    const angle = ((i - 7) / 7) * 0.78;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.27, 0.014), chrome);
    bar.position.set(Math.sin(angle) * 0.3, 0.58, -0.03 + Math.cos(angle) * 0.085);
    bar.rotation.z = -angle;
    bar.rotation.x = 0.55;
    group.add(bar);
    typebars.push(bar);
  }

  // 三排階梯式 30 鍵圓形黃銅邊框玻璃鏡面鍵帽（1-1）＋機械連桿＋底部空白鍵與復位彈簧
  const keyMeshes: { mesh: THREE.Group; baseY: number; press: number }[] = [];
  const keyCapMat = new THREE.MeshStandardMaterial({ color: 0xf4ebd6, roughness: 0.36 });
  const keyGlassMat = glassLensMat(0xfff6e5, 0.28);
  const stemGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.1, 14);
  const rimGeo = new THREE.CylinderGeometry(0.054, 0.056, 0.026, 28);
  const bezelGeo = new THREE.TorusGeometry(0.049, 0.007, 12, 28);
  const capGeo = new THREE.CylinderGeometry(0.044, 0.045, 0.026, 28);
  const glassCapGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.008, 24);

  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 10; col += 1) {
      const kGroup = new THREE.Group();
      const stem = new THREE.Mesh(stemGeo, chrome);
      stem.position.y = -0.05;
      const rim = new THREE.Mesh(rimGeo, brass);
      const bezel = new THREE.Mesh(bezelGeo, darkBrass);
      bezel.rotation.x = Math.PI / 2;
      bezel.position.y = 0.013;
      const cap = new THREE.Mesh(capGeo, keyCapMat);
      cap.position.y = 0.004;
      const glassTop = new THREE.Mesh(glassCapGeo, keyGlassMat);
      glassTop.position.y = 0.018;
      kGroup.add(stem, rim, bezel, cap, glassTop);

      const x = -0.69 + col * 0.152 + (row % 2) * 0.028;
      const y = 0.45 - row * 0.054;
      const z = 0.15 + row * 0.135;
      kGroup.position.set(x, y, z);
      group.add(kGroup);
      keyMeshes.push({ mesh: kGroup, baseY: y, press: 0 });
    }
  }

  // 烏木斜角空白鍵＋雙鍍鉻連桿與黃銅螺旋彈簧
  const spaceBar = new THREE.Mesh(createBeveledBoxGeometry(0.86, 0.042, 0.088, 0.008, 2), enamelIron);
  spaceBar.position.set(0, 0.285, 0.56);
  group.add(spaceBar);
  for (const sx of [-0.32, 0.32]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.14), chrome);
    arm.position.set(sx, 0.26, 0.48);
    const sp = createSpringCoil(0.016, 0.06, 5, 0.0035, brass);
    sp.position.set(sx, 0.24, 0.55);
    group.add(arm, sp);
  }

  // 右側關節支架黃銅放大鏡（底座夾具＋滾花鎖緊旋鈕＋雙凸透鏡＋車床木柄）
  const magGroup = new THREE.Group();
  magGroup.position.set(1.07, 0.16, 0.34);
  magGroup.rotation.y = -0.42;

  const magMount = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.05, 28), darkBrass);
  magMount.position.set(0.24, 0.025, 0);
  const magPost = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 20), brass);
  magPost.position.set(0.24, 0.1, 0);
  const thumbScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.022, 24), brass);
  thumbScrew.rotation.x = Math.PI / 2;
  thumbScrew.position.set(0.24, 0.15, 0.025);

  const lensHolder = new THREE.Group();
  lensHolder.position.set(0.0, 0.16, 0);
  const lensRim = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.017, 18, 36), brass);
  lensRim.rotation.x = Math.PI / 2;
  const lensGlass = new THREE.Mesh(new THREE.SphereGeometry(0.106, 32, 20), glassLensMat(0xd9f2ff, 0.38));
  lensGlass.scale.set(1, 0.18, 1);
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.045, 20), brass);
  ferrule.rotation.z = Math.PI / 2;
  ferrule.position.set(0.135, 0, 0);
  const magHandle = createTurnedFoot(0.024, 0.16, woodMat(0x28150c));
  magHandle.rotation.z = -Math.PI / 2;
  magHandle.position.set(0.155, 0, 0);
  lensHolder.add(lensRim, lensGlass, ferrule, magHandle);

  magGroup.add(magMount, magPost, thumbScrew, lensHolder);
  group.add(magGroup);

  let carriageOffset = 0;
  let strikeBar = -1;
  let strikeTimer = 0;
  let bellTimer = 0;

  return {
    group,
    triggerKeystroke(charIndex: number) {
      const k = keyMeshes[Math.abs(charIndex) % keyMeshes.length];
      if (k) k.press = 1;
      carriageOffset = ((charIndex % 10) - 4.5) * 0.035;
      strikeBar = Math.abs(charIndex) % typebars.length;
      strikeTimer = 1;
      bellTimer = 1;
    },
    update(dt: number) {
      for (const k of keyMeshes) {
        if (k.press > 0) {
          k.press = Math.max(0, k.press - dt * 7);
          k.mesh.position.y = k.baseY - Math.sin(k.press * Math.PI) * 0.038;
        }
      }
      carriage.position.x += (carriageOffset - carriage.position.x) * Math.min(1, dt * 10);
      if (strikeTimer > 0) {
        strikeTimer = Math.max(0, strikeTimer - dt * 9);
        spools.forEach((s) => {
          s.rotation.y += dt * 4.5;
        });
        if (strikeBar >= 0 && typebars[strikeBar]) {
          typebars[strikeBar].rotation.x = 0.55 - Math.sin(strikeTimer * Math.PI) * 0.95;
        }
      }
      if (bellTimer > 0) {
        bellTimer = Math.max(0, bellTimer - dt * 6);
        bellHammerPivot.rotation.z = -0.35 + Math.sin(bellTimer * Math.PI * 2) * 0.35;
      } else {
        bellHammerPivot.rotation.z = -0.35;
      }
    },
  };
}

// ============================================================================
// 2. 羅馬青銅阿爾貝蒂密碼盤與星盤（Chapter 2 · v1.3 高面數雕塑版）
// ============================================================================
function buildCipherDialModel(accent: number): AnimatedMachineRig {
  const group = new THREE.Group();
  const marble = new THREE.MeshStandardMaterial({ color: 0x61594f, roughness: 0.66, metalness: 0.08 });
  const darkMarble = new THREE.MeshStandardMaterial({ color: 0x3f3932, roughness: 0.72, metalness: 0.1 });
  const bronze = brassMat(accent, 0.28, 0.85);
  const darkBronze = brassMat(0x5a4626, 0.42, 0.76);
  const crystal = new THREE.MeshStandardMaterial({
    color: 0xffd785,
    emissive: accent,
    emissiveIntensity: 0.85,
    roughness: 0.14,
    metalness: 0.15,
  });

  // 三足雕花凹槽黃銅爪腳（支撐大理石八角基座）
  for (let leg = 0; leg < 3; leg += 1) {
    const a = (leg / 3) * Math.PI * 2 + Math.PI / 6;
    const legCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.76, 0.24, Math.sin(a) * 0.76),
      new THREE.Vector3(Math.cos(a) * 1.06, 0.16, Math.sin(a) * 1.06),
      new THREE.Vector3(Math.cos(a) * 1.12, 0.04, Math.sin(a) * 1.12),
    ]);
    const legScroll = new THREE.Mesh(new THREE.TubeGeometry(legCurve, 24, 0.045, 16, false), darkBronze);
    const footPad = createTurnedFoot(0.085, 0.055, bronze);
    footPad.position.set(Math.cos(a) * 1.12, 0, Math.sin(a) * 1.12);
    group.add(legScroll, footPad);
  }

  // 階梯式八角大理石基座＋黃銅環飾＋12 星宿黃銅浮雕釘（1-4）
  const baseLower = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.04, 0.16, 8), darkMarble);
  baseLower.position.y = 0.12;
  const baseUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.92, 0.1, 8), marble);
  baseUpper.position.y = 0.25;
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.022, 16, 48), bronze);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.21;
  group.add(baseLower, baseUpper, baseRing);
  for (let s = 0; s < 12; s += 1) {
    const a = (s / 12) * Math.PI * 2;
    const stud = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), bronze);
    stud.position.set(Math.cos(a) * 0.96, 0.205, Math.sin(a) * 0.96);
    stud.rotation.y = a;
    group.add(stud);
  }

  // 斜角青銅承台與鉚釘
  const stand = new THREE.Mesh(createBeveledBoxGeometry(2.02, 0.2, 0.98, 0.022, 3), darkBronze);
  stand.position.set(0, 0.36, -0.05);
  group.add(stand);
  addCornerRivets(group, 0.93, 0.4, 0.462, bronze, 0.015);

  // 雙側微縮羅馬大理石方尖碑（含凹槽基座、黃銅領圈、尖頂金字塔與車床寶瓶尖頂）
  for (const sx of [-0.88, 0.88]) {
    const obelisk = new THREE.Group();
    const ped = new THREE.Mesh(createBeveledBoxGeometry(0.18, 0.1, 0.18, 0.012, 2), darkMarble);
    ped.position.y = 0.05;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.014, 14, 28), bronze);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.11;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.082, 0.52, 4), marble);
    shaft.position.y = 0.37;
    shaft.rotation.y = Math.PI / 4;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.12, 4), bronze);
    tip.position.y = 0.69;
    tip.rotation.y = Math.PI / 4;
    const finial = createLatheFinial(0.42, bronze, 28);
    finial.position.y = 0.74;
    obelisk.add(ped, collar, shaft, tip, finial);
    obelisk.position.set(sx, 0.46, -0.34);
    group.add(obelisk);
  }

  // 傾斜星盤承座與雙側耳軸支柱
  for (const sx of [-0.68, 0.68]) {
    const pillar = createFlutedColumn(0.042, 0.052, 0.38, darkBronze, bronze, 10);
    pillar.position.set(sx, 0.64, -0.08);
    group.add(pillar);
  }

  const dialRig = new THREE.Group();
  dialRig.position.set(0, 0.84, -0.08);
  dialRig.rotation.x = -0.34;
  group.add(dialRig);

  // 跨越星盤的青銅子午刻度弧＋天頂寶瓶尖飾
  const meridianArc = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.024, 18, 48, Math.PI), bronze);
  meridianArc.position.set(0, 0, -0.02);
  const zenithFinial = createLatheFinial(0.55, bronze, 32);
  zenithFinial.position.set(0, 0.73, -0.02);
  dialRig.add(meridianArc, zenithFinial);

  // 外圈精密齒輪大環（40 齒 ExtrudeGeometry）＋階梯式青銅固定刻環
  const outerGearWheel = new THREE.Mesh(
    createToothedGearGeometry(0.67, 0.625, 40, 0.048, 0.53),
    darkBronze,
  );
  outerGearWheel.position.z = -0.015;
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.056, 20, 48), darkBronze);
  const stepBezel = new THREE.Mesh(new THREE.TorusGeometry(0.515, 0.022, 18, 48), bronze);
  stepBezel.position.z = 0.032;
  dialRig.add(outerGearWheel, outerRing, stepBezel);

  // 底部水平蝸桿傳動軸＋雙軸承座＋手搖曲柄（1-3）
  const wormGroup = new THREE.Group();
  wormGroup.position.set(0, -0.71, -0.015);
  const wormAxis = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.78, 16), chromeMat());
  wormAxis.rotation.z = Math.PI / 2;
  const wormHelix = createSpringCoil(0.036, 0.36, 7, 0.011, bronze);
  wormHelix.rotation.z = Math.PI / 2;
  wormGroup.add(wormAxis, wormHelix);
  // 右側小手搖曲柄把手
  const crankArm = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.085, 0.018), bronze);
  crankArm.position.set(0.39, 0.042, 0);
  const crankHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.065, 12), darkBronze);
  crankHandle.rotation.z = Math.PI / 2;
  crankHandle.position.set(0.425, 0.08, 0);
  wormGroup.add(crankArm, crankHandle);
  for (const bx of [-0.26, 0.26]) {
    const bearing = new THREE.Mesh(createBeveledBoxGeometry(0.048, 0.095, 0.075, 0.006, 2), darkBronze);
    bearing.position.set(bx, -0.015, 0);
    dialRig.add(bearing);
  }
  dialRig.add(wormGroup);

  // 26 顆外環斜角刻度凸粒與細分度點
  const tickGeo = createBeveledBoxGeometry(0.024, 0.072, 0.036, 0.004, 2);
  for (let i = 0; i < 26; i += 1) {
    const a = (i / 26) * Math.PI * 2;
    const tick = new THREE.Mesh(tickGeo, bronze);
    tick.position.set(Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0.052);
    tick.rotation.z = a;
    dialRig.add(tick);
  }

  // 內可旋轉密碼圓盤（48 段圓盤＋同心三刻環＋精密游標瞄準指針與雙端卡尺環）（1-4）
  const innerDisc = new THREE.Group();
  const discBody = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.058, 48), bronze);
  discBody.rotation.x = Math.PI / 2;
  innerDisc.add(discBody);

  const innerRingOuter = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.02, 16, 48), darkBronze);
  innerRingOuter.position.z = 0.032;
  const innerRingMid = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.016, 16, 40), darkBronze);
  innerRingMid.position.z = 0.034;
  const innerRingFine = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.008, 12, 36), bronze);
  innerRingFine.position.z = 0.036;
  innerDisc.add(innerRingOuter, innerRingMid, innerRingFine);

  // 精密游標瞄準尺（Alidade Pointer Vernier）與雙端瞄準缺口
  const vernierMain = new THREE.Mesh(createBeveledBoxGeometry(0.88, 0.042, 0.032, 0.005, 2), darkBronze);
  vernierMain.position.z = 0.052;
  const vernierCross = new THREE.Mesh(createBeveledBoxGeometry(0.032, 0.82, 0.026, 0.004, 2), darkBronze);
  vernierCross.position.z = 0.048;
  for (const sx of [-0.42, 0.42]) {
    const vernierArc = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.008, 12, 24, Math.PI), bronze);
    vernierArc.position.set(sx, 0, 0.068);
    vernierArc.rotation.z = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    const sightTip = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.065, 16), bronze);
    sightTip.rotation.z = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
    sightTip.position.set(sx * 1.07, 0, 0.052);
    innerDisc.add(vernierArc, sightTip);
  }

  // 中央六爪黃銅底座＋刻面水晶核心
  const gemCollar = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 16, 32), darkBronze);
  gemCollar.position.z = 0.064;
  const centerGem = new THREE.Mesh(new THREE.IcosahedronGeometry(0.088, 0), crystal);
  centerGem.position.z = 0.095;
  innerDisc.add(vernierMain, vernierCross, gemCollar, centerGem);
  dialRig.add(innerDisc);

  // 兩側精密咬合齒輪組（ExtrudeGeometry 16 齒＋黃銅軸蓋）
  const gears: THREE.Group[] = [];
  const sideGearGeo = createToothedGearGeometry(0.22, 0.175, 16, 0.048, 0.045);
  for (const sx of [-0.84, 0.84]) {
    const gear = new THREE.Group();
    const wheel = new THREE.Mesh(sideGearGeo, bronze);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.072, 24), darkBronze);
    cap.rotation.x = Math.PI / 2;
    gear.add(wheel, cap);
    gear.position.set(sx, -0.06, 0.0);
    dialRig.add(gear);
    gears.push(gear);
  }

  let targetAngle = 0;

  return {
    group,
    triggerKeystroke(charIndex: number) {
      targetAngle += ((charIndex % 5) + 1) * ((Math.PI * 2) / 26);
    },
    update(dt: number, elapsed: number) {
      innerDisc.rotation.z += (targetAngle - innerDisc.rotation.z) * Math.min(1, dt * 6);
      wormGroup.rotation.x = innerDisc.rotation.z * 5.2;
      gears[0].rotation.z = -innerDisc.rotation.z * 1.8 + elapsed * 0.18;
      gears[1].rotation.z = innerDisc.rotation.z * 1.8 - elapsed * 0.18;
      centerGem.rotation.y = elapsed * 1.2;
      centerGem.rotation.x = Math.sin(elapsed * 0.7) * 0.25;
    },
  };
}

// ============================================================================
// 3. 修道院橡木活字密碼櫃與火漆壓印機（Chapter 3 · v2.1 哥德玫瑰花窗雕塑版）
// ============================================================================
function buildCipherBricksModel(accent: number): AnimatedMachineRig {
  const group = new THREE.Group();
  const oak = woodMat(0x3b2617, 0.62, 0.08);
  const darkOak = woodMat(0x25170e, 0.68, 0.06);
  const brass = brassMat(accent, 0.3, 0.82);
  const darkBrass = brassMat(0x7c5c26, 0.42, 0.74);
  const ivory = new THREE.MeshStandardMaterial({ color: 0xebe0c9, roughness: 0.42 });
  const waxRed = new THREE.MeshStandardMaterial({ color: 0x8f1d24, roughness: 0.34, metalness: 0.06 });

  // 斜角雕花橡木櫃體＋頂緣線腳＋四角黃銅護片與內嵌鉸鏈
  const cabinet = new THREE.Mesh(createBeveledBoxGeometry(2.24, 0.42, 0.98, 0.022, 3), oak);
  cabinet.position.set(0, 0.21, 0);
  const topTrim = new THREE.Mesh(createBeveledBoxGeometry(2.34, 0.065, 1.06, 0.015, 3), darkOak);
  topTrim.position.set(0, 0.44, 0);
  const baseMolding = new THREE.Mesh(createBeveledBoxGeometry(2.32, 0.06, 1.04, 0.014, 2), darkOak);
  baseMolding.position.set(0, 0.03, 0);
  group.add(cabinet, topTrim, baseMolding);

  // 內嵌式黃銅帶狀鉸鏈（正面與側面裝飾）
  for (const sx of [-0.72, 0.72]) {
    const hingePlate = new THREE.Mesh(createBeveledBoxGeometry(0.16, 0.08, 0.022, 0.004, 2), brass);
    hingePlate.position.set(sx, 0.37, 0.495);
    const hingeBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.17, 20), darkBrass);
    hingeBarrel.rotation.z = Math.PI / 2;
    hingeBarrel.position.set(sx, 0.41, 0.505);
    group.add(hingePlate, hingeBarrel);
  }
  addCornerRivets(group, 1.08, 0.46, 0.475, brass, 0.014);

  // 修道院哥德尖拱雕花框＋中央鏤空黃銅玫瑰花窗輪輻（1-5）
  const archGroup = new THREE.Group();
  archGroup.position.set(0, 0.47, -0.42);
  for (const sx of [-0.88, 0.88]) {
    const col = createFlutedColumn(0.044, 0.052, 0.62, darkOak, brass, 10);
    col.position.set(sx, 0.31, 0);
    archGroup.add(col);
  }
  for (const sx of [-1, 1]) {
    const ogiveCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.88, 0.62, 0),
      new THREE.Vector3(sx * 0.62, 0.94, 0),
      new THREE.Vector3(sx * 0.24, 1.12, 0),
      new THREE.Vector3(0, 1.2, 0),
    ]);
    const archRib = new THREE.Mesh(new THREE.TubeGeometry(ogiveCurve, 28, 0.032, 16, false), darkOak);
    const brassTrim = new THREE.Mesh(new THREE.TubeGeometry(ogiveCurve, 28, 0.014, 12, false), brass);
    brassTrim.position.z = 0.024;
    archGroup.add(archRib, brassTrim);
  }
  // 鏤空玫瑰花窗輪輻（Rose Tracery Wheel）
  const roseGroup = new THREE.Group();
  roseGroup.position.set(0, 0.82, -0.01);
  const roseOuter = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.016, 12, 36), brass);
  const roseInner = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.01, 10, 28), darkBrass);
  const roseHub = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.028, 16), brass);
  roseHub.rotation.x = Math.PI / 2;
  roseGroup.add(roseOuter, roseInner, roseHub);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.46, 0.014), darkBrass);
    spoke.rotation.z = a;
    roseGroup.add(spoke);
    const petalRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.007, 8, 18), brass);
    petalRing.position.set(Math.cos(a) * 0.18, Math.sin(a) * 0.18, 0.006);
    roseGroup.add(petalRing);
  }
  const keystone = createLatheFinial(0.65, brass, 32);
  keystone.position.set(0, 1.18, 0.01);
  archGroup.add(roseGroup, keystone);
  group.add(archGroup);

  // 華麗展開泥金手抄本講架（自然拱起的雙頁羊皮紙＋金色頁緣飾條＋四枚黃銅書角搭扣＋紅絲帶）（1-6）
  const lectern = new THREE.Group();
  lectern.position.set(0, 0.72, -0.28);
  lectern.rotation.x = -0.34;
  const bookCover = new THREE.Mesh(createBeveledBoxGeometry(0.92, 0.5, 0.036, 0.008, 2), darkOak);
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.5, 20), brass);
  spine.position.set(0, 0, -0.008);
  lectern.add(bookCover, spine);

  for (const sx of [-1, 1]) {
    const pageGeo = new THREE.PlaneGeometry(0.41, 0.43, 14, 6);
    const pos = pageGeo.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const px = pos.getX(i);
      const normX = (px * sx + 0.205) / 0.41; // 0 at spine -> 1 at outer edge
      const arch = Math.sin(normX * Math.PI) * 0.038;
      pos.setZ(i, arch);
    }
    pageGeo.computeVertexNormals();
    const page = new THREE.Mesh(pageGeo, ivory);
    page.position.set(sx * 0.215, 0, 0.026);
    // 泥金手抄本頁緣細金邊
    const gildTrim = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.43, 0.014), brass);
    gildTrim.position.set(sx * 0.422, 0, 0.022);
    lectern.add(page, gildTrim);
  }
  const goldRibbon = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.48, 0.012), waxRed);
  goldRibbon.position.set(0, -0.05, 0.044);
  lectern.add(goldRibbon);

  // 四角黃銅搭扣與合頁鎖扣
  for (const sx of [-0.43, 0.43]) {
    for (const sy of [-0.22, 0.22]) {
      const cornerClasp = new THREE.Mesh(createBeveledBoxGeometry(0.068, 0.068, 0.046, 0.006, 2), brass);
      cornerClasp.position.set(sx, sy, 0.004);
      lectern.add(cornerClasp);
    }
    const sideLatch = new THREE.Mesh(createBeveledBoxGeometry(0.032, 0.085, 0.052, 0.004, 2), darkBrass);
    sideLatch.position.set(sx * 1.04, 0, 0.012);
    lectern.add(sideLatch);
  }
  group.add(lectern);

  // 雙條 32 段黃銅活字滑軌＋兩端車床端飾
  for (const z of [-0.08, 0.18]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.88, 32), brass);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, 0.56, z);
    group.add(rail);
    for (const sx of [-0.96, 0.96]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.032, 20, 14), darkBrass);
      cap.position.set(sx, 0.56, z);
      group.add(cap);
    }
  }

  // 9 枚斜角浮雕黃銅框象牙活字塊
  const bricks: { mesh: THREE.Group; baseY: number; bounce: number }[] = [];
  const blockGeo = createBeveledBoxGeometry(0.155, 0.22, 0.135, 0.012, 2);
  const trimCapGeo = createBeveledBoxGeometry(0.17, 0.036, 0.15, 0.006, 2);
  const reliefGeo = createBeveledBoxGeometry(0.11, 0.12, 0.018, 0.004, 2);

  for (let i = 0; i < 9; i += 1) {
    const bGroup = new THREE.Group();
    const block = new THREE.Mesh(blockGeo, ivory);
    const topCap = new THREE.Mesh(trimCapGeo, brass);
    topCap.position.y = 0.11;
    const botCap = new THREE.Mesh(trimCapGeo, darkBrass);
    botCap.position.y = -0.105;
    const frontRelief = new THREE.Mesh(reliefGeo, brass);
    frontRelief.position.set(0, 0.0, 0.068);
    bGroup.add(block, topCap, botCap, frontRelief);
    const x = -0.76 + i * 0.19;
    bGroup.position.set(x, 0.59, 0.05);
    group.add(bGroup);
    bricks.push({ mesh: bGroup, baseY: 0.59, bounce: 0 });
  }

  // 右側火漆蠟印（波浪邊緣）與可下壓車床黃銅印章柄（1-6）
  const waxSeal = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.128, 0.026, 36), waxRed);
  waxSeal.position.set(0.84, 0.485, 0.35);
  const waxRim = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.014, 14, 32), waxRed);
  waxRim.rotation.x = Math.PI / 2;
  waxRim.position.set(0.84, 0.498, 0.35);
  const stampGroup = new THREE.Group();
  stampGroup.position.set(0.84, 0.52, 0.35);
  const stampBaseDisk = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 0.022, 28), brass);
  const stampHandle = createLatheFinial(0.95, brass, 32);
  stampHandle.position.y = 0.01;
  stampGroup.add(stampBaseDisk, stampHandle);
  group.add(waxSeal, waxRim, stampGroup);

  // 左側八角墨水瓶（含深靛藍高光澤墨水液面）與弧形羽毛筆（1-6）
  const inkwell = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.078, 0.12, 8), darkMetalMat(0x1b222a));
  inkwell.position.set(-0.84, 0.53, 0.34);
  const inkCollar = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.012, 14, 28), brass);
  inkCollar.rotation.x = Math.PI / 2;
  inkCollar.position.set(-0.84, 0.59, 0.34);
  const inkSurfaceMat = new THREE.MeshStandardMaterial({ color: 0x0b1630, roughness: 0.08, metalness: 0.35 });
  const inkSurface = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.008, 20), inkSurfaceMat);
  inkSurface.position.set(-0.84, 0.591, 0.34);
  const quillCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.84, 0.56, 0.34),
    new THREE.Vector3(-0.79, 0.72, 0.31),
    new THREE.Vector3(-0.72, 0.9, 0.25),
  ]);
  const quillShaft = new THREE.Mesh(new THREE.TubeGeometry(quillCurve, 24, 0.008, 12, false), ivory);
  const quillVane = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.24, 12), ivory);
  quillVane.scale.set(0.32, 1, 1);
  quillVane.position.set(-0.74, 0.83, 0.27);
  quillVane.rotation.z = -0.36;
  group.add(inkwell, inkCollar, inkSurface, quillShaft, quillVane);

  // 雙側車床黃銅燭台、接蠟盤與雙層動態火光
  const flames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffd570,
    emissive: 0xff9d2e,
    emissiveIntensity: 1.9,
    roughness: 0.25,
  });
  for (const sx of [-1.04, 1.04]) {
    const holder = createLatheFinial(0.95, brass, 32);
    holder.position.set(sx, 0.47, -0.28);
    const dripPan = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 14, 32), brass);
    dripPan.rotation.x = Math.PI / 2;
    dripPan.position.set(sx, 0.69, -0.28);
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.28, 28), ivory);
    candle.position.set(sx, 0.83, -0.28);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 14), flameMat);
    flame.scale.set(0.75, 1.85, 0.75);
    flame.position.set(sx, 1.01, -0.28);
    group.add(holder, dripPan, candle, flame);
    flames.push(flame);
  }

  let stampPress = 0;

  return {
    group,
    triggerKeystroke(charIndex: number) {
      const b = bricks[Math.abs(charIndex) % bricks.length];
      if (b) b.bounce = 1;
      stampPress = 1;
    },
    update(dt: number, elapsed: number) {
      for (const b of bricks) {
        if (b.bounce > 0) {
          b.bounce = Math.max(0, b.bounce - dt * 5.5);
          b.mesh.position.y = b.baseY + Math.sin(b.bounce * Math.PI) * 0.12;
        }
      }
      if (stampPress > 0) {
        stampPress = Math.max(0, stampPress - dt * 5.5);
        stampGroup.position.y = 0.52 - Math.sin(stampPress * Math.PI) * 0.028;
      } else {
        stampGroup.position.y = 0.52;
      }
      flames.forEach((f, i) => {
        const s = 1.65 + Math.sin(elapsed * 9.5 + i * 2.1) * 0.24;
        f.scale.set(0.75, s, 0.75);
      });
    },
  };
}

// ============================================================================
// 4. 恩尼格瑪機電轉輪密碼箱（Chapter 4 · v1.3 高面數雕塑版）
// ============================================================================
function buildRotorEnigmaModel(accent: number): AnimatedMachineRig {
  const group = new THREE.Group();
  const mahogany = woodMat(0x3a1c16, 0.52, 0.12);
  const panelMat = darkMetalMat(0x161b24, 0.42, 0.68);
  const steelMat = darkMetalMat(0x2d3340, 0.36, 0.82);
  const brass = brassMat(accent, 0.26, 0.86);
  const darkBrass = brassMat(0x7c5c26, 0.4, 0.76);
  const chrome = chromeMat();

  // 斜角紅木箱體＋拉絲金屬面板＋黃銅護角鉚釘
  const box = new THREE.Mesh(createBeveledBoxGeometry(2.18, 0.48, 1.12, 0.022, 3), mahogany);
  box.position.set(0, 0.24, 0);
  const topPanel = new THREE.Mesh(createBeveledBoxGeometry(2.0, 0.05, 0.96, 0.01, 2), panelMat);
  topPanel.position.set(0, 0.49, 0);
  group.add(box, topPanel);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const corner = new THREE.Mesh(createBeveledBoxGeometry(0.095, 0.51, 0.095, 0.01, 2), brass);
      corner.position.set(sx * 1.07, 0.25, sz * 0.54);
      group.add(corner);
    }
  }
  addCornerRivets(group, 0.94, 0.43, 0.518, brass, 0.013);

  // 掀起的斜角紅木上蓋＋雙黃銅鉸鏈與支撐連桿
  const lid = new THREE.Mesh(createBeveledBoxGeometry(2.18, 0.065, 0.46, 0.014, 2), mahogany);
  lid.position.set(0, 0.67, -0.59);
  lid.rotation.x = 1.24;
  group.add(lid);
  for (const sx of [-0.78, 0.78]) {
    const stayArm = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.36, 0.024), brass);
    stayArm.position.set(sx, 0.61, -0.49);
    stayArm.rotation.x = -0.35;
    group.add(stayArm);
  }

  // 三具多齒黃銅轉輪 ＋ 左端反射器鼓輪 (UKW) ＋ 上方三視窗金屬觀察護罩（1-7）
  const rotors: THREE.Group[] = [];
  const thumbWheelGeo = createToothedGearGeometry(0.225, 0.195, 26, 0.042, 0.045);
  const ratchetGeo = createToothedGearGeometry(0.185, 0.162, 26, 0.024, 0.045);

  const rotorAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.24, 28), chrome);
  rotorAxle.rotation.z = Math.PI / 2;
  rotorAxle.position.set(-0.28, 0.57, -0.24);
  group.add(rotorAxle);

  // 固定反射器鼓輪 (Reflektor UKW) 與鎖定撥叉（1-7）
  const ukwDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.13, 36), steelMat);
  ukwDrum.rotation.z = Math.PI / 2;
  ukwDrum.position.set(-0.84, 0.57, -0.24);
  const ukwRing = new THREE.Mesh(new THREE.TorusGeometry(0.212, 0.014, 14, 36), brass);
  ukwRing.rotation.y = Math.PI / 2;
  ukwRing.position.set(-0.84, 0.57, -0.24);
  const ukwLatch = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.16, 12), chrome);
  ukwLatch.position.set(-0.84, 0.73, -0.24);
  ukwLatch.rotation.z = 0.25;
  group.add(ukwDrum, ukwRing, ukwLatch);

  for (let i = 0; i < 3; i += 1) {
    const rGroup = new THREE.Group();
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.188, 0.188, 0.12, 36), brass);
    drum.rotation.z = Math.PI / 2;

    const thumbWheel = new THREE.Mesh(thumbWheelGeo, darkBrass);
    thumbWheel.rotation.y = Math.PI / 2;
    thumbWheel.position.x = 0.058;

    const ratchet = new THREE.Mesh(ratchetGeo, steelMat);
    ratchet.rotation.y = Math.PI / 2;
    ratchet.position.x = -0.056;

    const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.01, 14, 36), chrome);
    collarRing.rotation.y = Math.PI / 2;
    collarRing.position.x = 0.0;

    rGroup.add(drum, thumbWheel, ratchet, collarRing);
    rGroup.position.set(-0.46 + i * 0.34, 0.57, -0.24);
    group.add(rGroup);
    rotors.push(rGroup);

    // 步進棘爪彈簧連桿
    const pawlSpring = createSpringCoil(0.014, 0.06, 5, 0.003, chrome);
    pawlSpring.position.set(-0.46 + i * 0.34 - 0.06, 0.54, -0.04);
    pawlSpring.rotation.x = Math.PI / 2;
    group.add(pawlSpring);
  }

  // 三視窗轉輪觀察護罩橋架（鏤空不遮轉輪）
  for (const rz of [-0.36, -0.12]) {
    const shieldRail = new THREE.Mesh(createBeveledBoxGeometry(1.16, 0.028, 0.028, 0.005, 2), panelMat);
    shieldRail.position.set(-0.14, 0.77, rz);
    group.add(shieldRail);
  }
  for (let i = 0; i < 4; i += 1) {
    const divRib = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.03, 0.25), brass);
    divRib.position.set(-0.63 + i * 0.34, 0.77, -0.24);
    group.add(divRib);
  }

  // 右側雙內嵌類比電壓表（含外框、表盤刻度、指針樞軸與弧形玻璃表鏡）
  const needles: THREE.Group[] = [];
  const dialFaceMat = new THREE.MeshStandardMaterial({ color: 0xeee6d4, roughness: 0.58 });
  const needleMat = new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.35 });
  const meterGlass = glassLensMat(0xdcf2ff, 0.32);

  for (let m = 0; m < 2; m += 1) {
    const gauge = new THREE.Group();
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.132, 0.042, 36), steelMat);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 18, 36), brass);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.y = 0.022;
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.018, 36), dialFaceMat);
    face.position.y = 0.014;

    // 9 道扇形表盤刻度線
    for (let t = -4; t <= 4; t += 1) {
      const a = (t / 4) * 1.1;
      const mark = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.004, 0.022), steelMat);
      mark.position.set(Math.sin(a) * 0.082, 0.025, -Math.cos(a) * 0.082);
      mark.rotation.y = -a;
      gauge.add(mark);
    }

    const needlePivot = new THREE.Group();
    needlePivot.position.set(0, 0.028, 0.035);
    const needleBlade = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.095, 10), needleMat);
    needleBlade.rotation.x = -Math.PI / 2;
    needleBlade.position.z = -0.048;
    const pivotCap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 16), brass);
    needlePivot.add(needleBlade, pivotCap);

    const glassDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.112, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.35),
      meterGlass,
    );
    glassDome.scale.set(1, 0.28, 1);
    glassDome.position.y = 0.016;

    gauge.add(housing, bezel, face, needlePivot, glassDome);
    gauge.position.set(0.55 + m * 0.28, 0.525, -0.24);
    group.add(gauge);
    needles.push(needlePivot);
  }

  // 左側三枚滾花金屬撥動開關（六角鎖緊螺母＋滾花套筒＋鍍鉻球頭撥桿）
  for (let s = 0; s < 3; s += 1) {
    const swGroup = new THREE.Group();
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.018, 6), brass);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.028, 24), darkBrass);
    collar.position.y = 0.018;
    const leverPivot = new THREE.Group();
    leverPivot.position.y = 0.026;
    leverPivot.rotation.x = s % 2 === 0 ? 0.38 : -0.38;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.011, 0.075, 16), chrome);
    rod.position.y = 0.036;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.013, 16, 12), chrome);
    tip.position.y = 0.075;
    leverPivot.add(rod, tip);
    swGroup.add(nut, collar, leverPivot);
    swGroup.position.set(-0.85, 0.522, 0.06 + s * 0.13);
    group.add(swGroup);
  }

  // 26 顆琥珀寶石玻璃燈泡顯示盤（黃銅表圈＋圓頂琥珀玻璃寶石）
  const lamps: THREE.MeshStandardMaterial[] = [];
  const lampBezelGeo = new THREE.TorusGeometry(0.036, 0.006, 12, 24);
  const lampJewelGeo = new THREE.SphereGeometry(0.032, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
  for (let row = 0; row < 3; row += 1) {
    const cols = row === 2 ? 8 : 9;
    for (let c = 0; c < cols; c += 1) {
      const lx = -0.56 + c * 0.155 + (row === 2 ? 0.075 : 0);
      const lz = 0.02 + row * 0.12;
      const bezel = new THREE.Mesh(lampBezelGeo, brass);
      bezel.rotation.x = Math.PI / 2;
      bezel.position.set(lx, 0.518, lz);

      const lMat = new THREE.MeshStandardMaterial({
        color: 0x423724,
        emissive: 0xffb84d,
        emissiveIntensity: 0.1,
        roughness: 0.16,
        metalness: 0.12,
      });
      const jewel = new THREE.Mesh(lampJewelGeo, lMat);
      jewel.position.set(lx, 0.516, lz);
      group.add(bezel, jewel);
      lamps.push(lMat);
    }
  }

  // 前甲板 26 顆聯動微型機械圓鍵（兩列各 13 鍵，與轉輪燈盤四重同步）（1-8）
  const miniKeys: { mesh: THREE.Group; baseY: number; press: number }[] = [];
  const miniRimGeo = new THREE.CylinderGeometry(0.031, 0.033, 0.018, 20);
  const miniCapGeo = new THREE.CylinderGeometry(0.026, 0.027, 0.014, 20);
  const miniCapMat = new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.38, metalness: 0.3 });
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 13; col += 1) {
      const kGrp = new THREE.Group();
      const rim = new THREE.Mesh(miniRimGeo, chrome);
      const cap = new THREE.Mesh(miniCapGeo, miniCapMat);
      cap.position.y = 0.008;
      kGrp.add(rim, cap);
      const kx = -0.69 + col * 0.115 + (row === 1 ? 0.035 : 0);
      const kz = 0.365 + row * 0.078;
      const ky = 0.532;
      kGrp.position.set(kx, ky, kz);
      group.add(kGrp);
      miniKeys.push({ mesh: kGrp, baseY: ky, press: 0 });
    }
  }

  // 前方插線板面板（12 組黃銅雙孔插座＋3 條高精度編織跳線與插頭套筒）
  const plugPanel = new THREE.Mesh(createBeveledBoxGeometry(1.78, 0.24, 0.035, 0.006, 2), panelMat);
  plugPanel.position.set(0, 0.23, 0.56);
  group.add(plugPanel);

  const socketGeo = new THREE.TorusGeometry(0.022, 0.006, 12, 24);
  for (let s = 0; s < 12; s += 1) {
    const sx = -0.77 + s * 0.14;
    for (const sy of [0.27, 0.19]) {
      const sock = new THREE.Mesh(socketGeo, brass);
      sock.position.set(sx, sy, 0.58);
      group.add(sock);
    }
  }

  const cableColors = [0x8b2c2c, 0x2a4563, 0x7d5a29];
  for (let i = 0; i < 3; i += 1) {
    const x1 = -0.63 + i * 0.42;
    const x2 = x1 + 0.28;
    const cableMat = new THREE.MeshStandardMaterial({ color: cableColors[i], roughness: 0.65 });
    for (const px of [x1, x2]) {
      const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.065, 20), brass);
      plug.rotation.x = Math.PI / 2;
      plug.position.set(px, 0.23, 0.6);
      group.add(plug);
    }
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x1, 0.23, 0.63),
      new THREE.Vector3(x1 + 0.04, 0.09, 0.76),
      new THREE.Vector3((x1 + x2) / 2, 0.06, 0.8),
      new THREE.Vector3(x2 - 0.04, 0.09, 0.76),
      new THREE.Vector3(x2, 0.23, 0.63),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.015, 14, false), cableMat);
    group.add(tube);
  }

  const targetRot = [0, 0, 0];
  let activeLamp = -1;
  let lampTimer = 0;
  let stepCounter = 0;
  let needleKick = 0;

  return {
    group,
    triggerKeystroke(charIndex: number) {
      stepCounter += 1;
      targetRot[0] += (Math.PI * 2) / 26;
      if (stepCounter % 2 === 0) targetRot[1] += (Math.PI * 2) / 26;
      if (stepCounter % 5 === 0) targetRot[2] += (Math.PI * 2) / 26;
      activeLamp = Math.abs(charIndex) % lamps.length;
      lampTimer = 1;
      needleKick = 1;
      const mk = miniKeys[Math.abs(charIndex) % miniKeys.length];
      if (mk) mk.press = 1;
    },
    update(dt: number, elapsed: number) {
      rotors.forEach((r, idx) => {
        r.rotation.x += (targetRot[idx] - r.rotation.x) * Math.min(1, dt * 8);
      });
      for (const mk of miniKeys) {
        if (mk.press > 0) {
          mk.press = Math.max(0, mk.press - dt * 7);
          mk.mesh.position.y = mk.baseY - Math.sin(mk.press * Math.PI) * 0.016;
        }
      }
      if (lampTimer > 0) {
        lampTimer = Math.max(0, lampTimer - dt * 3.5);
        lamps.forEach((m, idx) => {
          m.emissiveIntensity = idx === activeLamp ? 0.12 + lampTimer * 2.3 : 0.1;
        });
      }
      if (needleKick > 0) needleKick = Math.max(0, needleKick - dt * 4.5);
      needles.forEach((n, idx) => {
        n.rotation.y = Math.sin(elapsed * 2.2 + idx * 1.4) * 0.24 + needleKick * (idx === 0 ? 0.65 : -0.55);
      });
    },
  };
}

// ============================================================================
// 5. 地下黃金總庫五環真空管密碼機（Chapter 5 · v2.1 壓力錶盤與紫銅散熱環版）
// ============================================================================
function buildVaultCryptographModel(accent: number): AnimatedMachineRig {
  const group = new THREE.Group();
  const obsidian = darkMetalMat(0x131316, 0.3, 0.76);
  const gold = brassMat(accent, 0.22, 0.9);
  const darkGold = brassMat(0x7c5c22, 0.38, 0.8);
  const copperMat = brassMat(0xb8683a, 0.3, 0.86);
  const chrome = chromeMat();
  const glassMat = glassLensMat(0xfff0d4, 0.26);

  // 八角斜角黑曜石與拉絲黃金雙層底座＋底座紫銅散熱波紋環（1-9）
  const baseLower = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.18, 0.16, 8), obsidian);
  baseLower.position.y = 0.08;
  const baseTrim = new THREE.Mesh(new THREE.CylinderGeometry(1.03, 1.06, 0.055, 8), gold);
  baseTrim.position.y = 0.185;
  for (let i = 0; i < 8; i += 1) {
    const a1 = (i / 8) * Math.PI * 2;
    const a2 = ((i + 1) / 8) * Math.PI * 2;
    const mx = (Math.cos(a1) + Math.cos(a2)) * 0.5 * 1.12;
    const mz = (Math.sin(a1) + Math.sin(a2)) * 0.5 * 1.12;
    const fin = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.011, 10, 20), copperMat);
    fin.position.set(mx, 0.12, mz);
    fin.rotation.y = -(a1 + a2) * 0.5 + Math.PI / 2;
    group.add(fin);
  }
  const housing = new THREE.Mesh(createBeveledBoxGeometry(2.08, 0.36, 0.98, 0.026, 3), obsidian);
  housing.position.set(0, 0.39, -0.02);
  const frontBar = new THREE.Mesh(createBeveledBoxGeometry(1.86, 0.055, 0.04, 0.008, 2), gold);
  frontBar.position.set(0, 0.38, 0.48);
  group.add(baseLower, baseTrim, housing, frontBar);
  addCornerRivets(group, 0.96, 0.42, 0.575, gold, 0.016);

  // 前方中央傾斜黃銅壓力錶盤＋動態紅針（1-9）
  const pGaugeGroup = new THREE.Group();
  pGaugeGroup.position.set(0, 0.44, 0.49);
  pGaugeGroup.rotation.x = 0.38;
  const pBezel = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.016, 14, 36), gold);
  const pFace = new THREE.Mesh(
    new THREE.CylinderGeometry(0.105, 0.105, 0.02, 32),
    new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.45 }),
  );
  pFace.rotation.x = Math.PI / 2;
  const pGlass = new THREE.Mesh(
    new THREE.SphereGeometry(0.106, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.35),
    glassLensMat(0xeef8ff, 0.3),
  );
  pGlass.rotation.x = Math.PI / 2;
  pGlass.scale.set(1, 1, 0.25);
  pGlass.position.z = 0.012;
  const pNeedlePivot = new THREE.Group();
  pNeedlePivot.position.z = 0.018;
  const pNeedle = new THREE.Mesh(
    new THREE.BoxGeometry(0.008, 0.085, 0.006),
    new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.3 }),
  );
  pNeedle.position.y = 0.036;
  const pCap = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 16), gold);
  pCap.rotation.x = Math.PI / 2;
  pNeedlePivot.add(pNeedle, pCap);
  pGaugeGroup.add(pBezel, pFace, pNeedlePivot, pGlass);
  group.add(pGaugeGroup);

  // 雙側黃金軸承支架＋同軸中心主軸
  for (const sx of [-0.74, 0.74]) {
    const bracket = new THREE.Mesh(createBeveledBoxGeometry(0.08, 0.34, 0.26, 0.012, 2), darkGold);
    bracket.position.set(sx, 0.66, -0.15);
    const bearingCap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.1, 28), gold);
    bearingCap.rotation.z = Math.PI / 2;
    bearingCap.position.set(sx, 0.67, -0.15);
    group.add(bracket, bearingCap);
  }
  const mainAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.54, 32), chrome);
  mainAxle.rotation.z = Math.PI / 2;
  mainAxle.position.set(0, 0.67, -0.15);
  group.add(mainAxle);

  // 五組精密溝槽反向旋轉黃銅齒環（40 段溝槽鼓輪＋24 齒實體齒輪法蘭）
  const rings: THREE.Group[] = [];
  const ringTargets = [0, 0, 0, 0, 0];
  const vaultGearGeo = createToothedGearGeometry(0.268, 0.238, 24, 0.032, 0.18);

  for (let i = 0; i < 5; i += 1) {
    const rGroup = new THREE.Group();
    const mat = i % 2 === 0 ? gold : darkGold;
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.242, 0.242, 0.12, 40), mat);
    drum.rotation.z = Math.PI / 2;

    const gearFlange = new THREE.Mesh(vaultGearGeo, i % 2 === 0 ? darkGold : gold);
    gearFlange.rotation.y = Math.PI / 2;

    for (const gx of [-0.042, 0.042]) {
      const grooveRing = new THREE.Mesh(new THREE.TorusGeometry(0.244, 0.01, 14, 40), obsidian);
      grooveRing.rotation.y = Math.PI / 2;
      grooveRing.position.x = gx;
      rGroup.add(grooveRing);
    }

    rGroup.add(drum, gearFlange);
    rGroup.position.set(-0.56 + i * 0.28, 0.67, -0.15);
    group.add(rGroup);
    rings.push(rGroup);
  }

  // 三具輝光真空管（Nixie Tubes：散熱插座＋內部金屬網籠＋螺旋發光燈絲＋玻璃管身與端蓋）
  const filaments: THREE.MeshStandardMaterial[] = [];
  const cageMat = darkGold;
  for (let n = 0; n < 3; n += 1) {
    const x = -0.46 + n * 0.46;
    const z = 0.27;

    const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.12, 0.085, 32), darkGold);
    socket.position.set(x, 0.61, z);
    const socketCollar = new THREE.Mesh(new THREE.TorusGeometry(0.102, 0.014, 14, 32), gold);
    socketCollar.rotation.x = Math.PI / 2;
    socketCollar.position.set(x, 0.652, z);

    // 內部陽極金屬絲網籠（6 根細垂直銅柱＋3 道水平絲環）
    for (let r = 0; r < 6; r += 1) {
      const a = (r / 6) * Math.PI * 2;
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.23, 8), cageMat);
      wire.position.set(x + Math.cos(a) * 0.062, 0.78, z + Math.sin(a) * 0.062);
      group.add(wire);
    }
    for (const ry of [0.7, 0.78, 0.86]) {
      const meshRing = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.0035, 8, 24), cageMat);
      meshRing.rotation.x = Math.PI / 2;
      meshRing.position.set(x, ry, z);
      group.add(meshRing);
    }

    const filMat = new THREE.MeshStandardMaterial({
      color: 0xffcf7a,
      emissive: 0xff8c24,
      emissiveIntensity: 1.4,
      roughness: 0.18,
    });
    const coil = new THREE.Mesh(new THREE.TorusKnotGeometry(0.04, 0.009, 64, 12, 2, 3), filMat);
    coil.position.set(x, 0.78, z);

    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.28, 36), glassMat);
    tube.position.set(x, 0.79, z);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.085, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2), glassMat);
    dome.position.set(x, 0.93, z);
    const exhaustPip = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.036, 16), glassMat);
    exhaustPip.position.set(x, 1.028, z);
    const topCapRing = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.007, 12, 28), gold);
    topCapRing.rotation.x = Math.PI / 2;
    topCapRing.position.set(x, 0.985, z);

    group.add(socket, socketCollar, coil, tube, dome, exhaustPip, topCapRing);
    filaments.push(filMat);
  }

  // 左右雙鍍鉻液壓鎖栓活塞（壓力法蘭環＋螺旋避震彈簧＋液壓導管＋車床黃金頂冠）
  const pistons: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const px = sx * 0.94;
    const pz = -0.04;
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.096, 0.34, 32), darkGold);
    sleeve.position.set(px, 0.69, pz);
    group.add(sleeve);

    for (const cy of [0.58, 0.7, 0.82]) {
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.094, 0.015, 14, 32), gold);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(px, cy, pz);
      group.add(collar);
    }

    const pistonMoving = new THREE.Group();
    pistonMoving.position.set(px, 0.9, pz);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.34, 32), chrome);
    const shockSpring = createSpringCoil(0.064, 0.16, 6, 0.008, gold);
    shockSpring.position.y = -0.02;
    const finialCap = createLatheFinial(0.75, gold, 32);
    finialCap.position.y = 0.16;
    pistonMoving.add(rod, shockSpring, finialCap);
    group.add(pistonMoving);
    pistons.push(pistonMoving);

    // 弧形液壓銅管（連接機殼與活塞缸）
    const pipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.78, 0.56, 0.14),
      new THREE.Vector3(sx * 0.98, 0.56, 0.14),
      new THREE.Vector3(sx * 1.02, 0.68, 0.04),
      new THREE.Vector3(sx * 0.94, 0.72, -0.04),
    ]);
    const pipe = new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 24, 0.014, 12, false), gold);
    group.add(pipe);
  }

  let pulse = 0;

  return {
    group,
    triggerKeystroke(charIndex: number) {
      for (let i = 0; i < 5; i += 1) {
        const dir = i % 2 === 0 ? 1 : -1;
        ringTargets[i] += dir * (((charIndex + i) % 3) + 1) * ((Math.PI * 2) / 24);
      }
      pulse = 1;
    },
    update(dt: number, elapsed: number) {
      rings.forEach((r, idx) => {
        r.rotation.x += (ringTargets[idx] - r.rotation.x) * Math.min(1, dt * 7.5);
      });
      if (pulse > 0) pulse = Math.max(0, pulse - dt * 3.8);
      filaments.forEach((m, idx) => {
        m.emissiveIntensity = 1.2 + Math.sin(elapsed * 4 + idx * 1.9) * 0.24 + pulse * 1.75;
      });
      pistons.forEach((p, idx) => {
        p.position.y = 0.9 + Math.sin(pulse * Math.PI + idx * 0.5) * 0.065;
      });
      pNeedlePivot.rotation.z = -0.7 + Math.sin(elapsed * 3.1) * 0.18 + pulse * 1.15;
    },
  };
}

// ============================================================================
// 6. 第 6 章全新英雄機：穹頂星象觀測廳黃銅渾天儀密碼機（Observatory Armillary）
// ============================================================================
function buildObservatoryArmillaryModel(accent: number): AnimatedMachineRig {
  const group = new THREE.Group();
  const midnightStone = darkMetalMat(0x141c2b, 0.38, 0.45);
  const brass = brassMat(accent, 0.24, 0.88);
  const antiqueBrass = brassMat(0x886a30, 0.38, 0.78);
  const chrome = chromeMat();
  const sapphireCoreMat = new THREE.MeshStandardMaterial({
    color: 0x3b8cff,
    emissive: 0x1e64e8,
    emissiveIntensity: 0.95,
    roughness: 0.1,
    metalness: 0.22,
  });
  const lensGlass = glassLensMat(0x9bd4ff, 0.42);

  // 階梯式午夜大理石與齒輪方位底座（Azimuth Geared Base）
  const baseBottom = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.16, 0.14, 36), midnightStone);
  baseBottom.position.y = 0.07;
  const azimuthGear = new THREE.Mesh(createToothedGearGeometry(1.02, 0.96, 48, 0.055, 0.72), antiqueBrass);
  azimuthGear.rotation.x = Math.PI / 2;
  azimuthGear.position.y = 0.165;
  const baseUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.92, 0.12, 36), midnightStone);
  baseUpper.position.y = 0.25;
  const degreeBezel = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.022, 18, 48), brass);
  degreeBezel.rotation.x = Math.PI / 2;
  degreeBezel.position.y = 0.31;
  group.add(baseBottom, azimuthGear, baseUpper, degreeBezel);

  // 36 道方位角黃銅刻度線
  for (let i = 0; i < 36; i += 1) {
    const a = (i / 36) * Math.PI * 2;
    const isMajor = i % 3 === 0;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(isMajor ? 0.016 : 0.008, 0.012, isMajor ? 0.075 : 0.042), brass);
    tick.position.set(Math.sin(a) * 0.85, 0.322, Math.cos(a) * 0.85);
    tick.rotation.y = a;
    group.add(tick);
  }

  // 側面咬合驅動小齒輪
  const drivePinion = new THREE.Mesh(createToothedGearGeometry(0.16, 0.125, 16, 0.055, 0.035), brass);
  drivePinion.rotation.x = Math.PI / 2;
  drivePinion.position.set(-1.12, 0.165, 0.18);
  const pinionShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.24, 24), antiqueBrass);
  pinionShaft.position.set(-1.12, 0.12, 0.18);
  group.add(drivePinion, pinionShaft);

  // 四柱凹槽黃銅支撐架＋地平環
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const col = createFlutedColumn(0.038, 0.048, 0.44, antiqueBrass, brass, 10);
    col.position.set(Math.cos(a) * 0.62, 0.53, Math.sin(a) * 0.62);
    group.add(col);
  }

  const horizonRing = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.032, 20, 64), brass);
  horizonRing.rotation.x = Math.PI / 2;
  horizonRing.position.y = 0.76;
  group.add(horizonRing);

  // 渾天儀核心總成（位於 y = 0.94）
  const armillaryCenterY = 0.94;

  // 固定外子午環＋12 度分刻度＋下方懸吊校準黃銅鉛垂（1-10）
  const outerMeridian = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.026, 20, 64), antiqueBrass);
  outerMeridian.position.y = armillaryCenterY;
  const apexFinial = createLatheFinial(0.75, brass, 36);
  apexFinial.position.set(0, armillaryCenterY + 0.69, 0);
  group.add(outerMeridian, apexFinial);
  for (let m = 0; m < 12; m += 1) {
    const ma = (m / 12) * Math.PI * 2;
    const mMark = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.016, 0.045), brass);
    mMark.position.set(Math.cos(ma) * 0.68, armillaryCenterY + Math.sin(ma) * 0.68, 0);
    mMark.rotation.z = ma;
    group.add(mMark);
  }
  const plumbPivot = new THREE.Group();
  plumbPivot.position.set(0, 0.72, 0.22);
  const plumbCord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.24, 8), chrome);
  plumbCord.position.y = -0.12;
  const plumbBob = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 16), brass);
  plumbBob.rotation.x = Math.PI;
  plumbBob.position.y = -0.27;
  plumbPivot.add(plumbCord, plumbBob);
  group.add(plumbPivot);

  // 巢狀旋轉黃道／赤道／赤緯三環
  const eclipticRing = new THREE.Group();
  eclipticRing.position.y = armillaryCenterY;
  const eclipticBand = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.024, 18, 56), brass);
  const eclipticRimA = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.008, 12, 56), antiqueBrass);
  eclipticRimA.position.z = 0.02;
  const eclipticRimB = eclipticRimA.clone();
  eclipticRimB.position.z = -0.02;
  eclipticRing.add(eclipticBand, eclipticRimA, eclipticRimB);
  for (let z = 0; z < 12; z += 1) {
    const a = (z / 12) * Math.PI * 2;
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), brass);
    boss.position.set(Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0);
    eclipticRing.add(boss);
  }
  eclipticRing.rotation.x = 0.41; // 黃赤交角 23.5 度
  group.add(eclipticRing);

  const equatorialRing = new THREE.Group();
  equatorialRing.position.y = armillaryCenterY;
  const eqBand = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.02, 18, 48), antiqueBrass);
  equatorialRing.add(eqBand);
  equatorialRing.rotation.y = 0.6;
  group.add(equatorialRing);

  const declinationRing = new THREE.Group();
  declinationRing.position.y = armillaryCenterY;
  const decBand = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.016, 16, 48), brass);
  declinationRing.add(decBand);
  declinationRing.rotation.z = 0.5;
  group.add(declinationRing);

  // 中央天軸與刻面藍寶石核心
  const polarAxis = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.32, 20), chrome);
  polarAxis.position.y = armillaryCenterY;
  polarAxis.rotation.z = 0.26;
  group.add(polarAxis);

  const coreGroup = new THREE.Group();
  coreGroup.position.y = armillaryCenterY;
  const sapphireCrystal = new THREE.Mesh(new THREE.IcosahedronGeometry(0.155, 1), sapphireCoreMat);
  const coreHalo = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.01, 14, 40), brass);
  coreHalo.rotation.x = Math.PI / 2;
  coreGroup.add(sapphireCrystal, coreHalo);
  group.add(coreGroup);

  // 右前側黃銅星象望遠鏡光學筒（三段伸縮鏡筒＋調焦齒輪＋藍寶石物鏡與目鏡罩）
  const spyglassPivot = new THREE.Group();
  spyglassPivot.position.set(0.78, 0.78, 0.44);
  spyglassPivot.rotation.set(-0.32, -0.45, 0);

  const yokeStem = createFlutedColumn(0.028, 0.036, 0.46, antiqueBrass, brass, 8);
  yokeStem.position.set(0.78, 0.53, 0.44);
  group.add(yokeStem);

  const tubeRear = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.034, 0.28, 32), antiqueBrass);
  tubeRear.rotation.x = Math.PI / 2;
  tubeRear.position.z = 0.22;
  const tubeMid = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, 0.34, 36), brass);
  tubeMid.rotation.x = Math.PI / 2;
  tubeMid.position.z = -0.05;
  const tubeFront = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.064, 0.28, 36), antiqueBrass);
  tubeFront.rotation.x = Math.PI / 2;
  tubeFront.position.z = -0.32;
  const lensHood = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.012, 16, 36), brass);
  lensHood.position.z = -0.46;
  const objLens = new THREE.Mesh(new THREE.SphereGeometry(0.068, 28, 16), lensGlass);
  objLens.scale.set(1, 1, 0.22);
  objLens.position.z = -0.44;
  const eyeCup = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.01, 14, 28), darkMetalMat(0x161920));
  eyeCup.position.z = 0.36;
  const focusWheel = new THREE.Mesh(createToothedGearGeometry(0.042, 0.032, 16, 0.014, 0.008), brass);
  focusWheel.rotation.y = Math.PI / 2;
  focusWheel.position.set(0.062, -0.02, 0.14);

  spyglassPivot.add(tubeRear, tubeMid, tubeFront, lensHood, objLens, eyeCup, focusWheel);
  group.add(spyglassPivot);

  let energyPulse = 0;
  let spinBoost = 0;

  return {
    group,
    triggerKeystroke(charIndex: number) {
      energyPulse = 1;
      spinBoost = 2.6 + (charIndex % 4) * 0.4;
    },
    update(dt: number, elapsed: number) {
      if (energyPulse > 0) energyPulse = Math.max(0, energyPulse - dt * 2.4);
      if (spinBoost > 0) spinBoost = Math.max(0, spinBoost - dt * 3.2);

      const speed = 1 + spinBoost;
      eclipticRing.rotation.y += dt * 0.45 * speed;
      equatorialRing.rotation.x += dt * 0.58 * speed;
      equatorialRing.rotation.z -= dt * 0.24 * speed;
      declinationRing.rotation.y -= dt * 0.82 * speed;
      declinationRing.rotation.x += dt * 0.35 * speed;

      azimuthGear.rotation.z += dt * 0.18 * speed;
      drivePinion.rotation.z -= dt * 0.54 * speed;
      plumbPivot.rotation.z = Math.sin(elapsed * 1.4) * 0.06 + energyPulse * 0.09;

      coreGroup.rotation.y = elapsed * 0.9;
      coreGroup.rotation.x = Math.sin(elapsed * 0.7) * 0.3;
      sapphireCoreMat.emissiveIntensity = 0.85 + Math.sin(elapsed * 3.2) * 0.2 + energyPulse * 1.45;
      spyglassPivot.rotation.x = -0.32 + Math.sin(elapsed * 0.65) * 0.05;
    },
  };
}

// ============================================================================
// 6B. 第 7 章全新英雄機：冷戰穿孔紙帶電傳機＋螢光 CRT 示波器（Teletype）
// ============================================================================
function buildTeletypeMachineModel(accent: number): AnimatedMachineRig {
  const group = new THREE.Group();
  const oliveSteel = darkMetalMat(0x1b2b24, 0.42, 0.58);
  const castIron = darkMetalMat(0x151a1d, 0.46, 0.66);
  const brass = brassMat(accent, 0.28, 0.84);
  const darkBrass = brassMat(0x6d5a2b, 0.4, 0.78);
  const chrome = chromeMat();
  const tapeMat = new THREE.MeshStandardMaterial({ color: 0xe6dec8, roughness: 0.72, metalness: 0.06 });
  const crtMat = new THREE.MeshStandardMaterial({
    color: 0x38f2a8,
    emissive: 0x1ee68a,
    emissiveIntensity: 1.15,
    roughness: 0.14,
    metalness: 0.1,
  });
  const lensGlass = glassLensMat(0xaef7d8, 0.36);

  // 雙層斜角軍規鋼鐵基座＋四組螺旋減震彈簧腳座
  const basePlate = new THREE.Mesh(createBeveledBoxGeometry(2.38, 0.14, 1.24, 0.024, 3), castIron);
  basePlate.position.y = 0.09;
  const upperChassis = new THREE.Mesh(createBeveledBoxGeometry(2.08, 0.36, 0.94, 0.024, 3), oliveSteel);
  upperChassis.position.set(0, 0.34, -0.04);
  group.add(basePlate, upperChassis);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const shock = createSpringCoil(0.042, 0.06, 4, 0.008, brass);
      shock.position.set(sx * 1.04, 0.03, sz * 0.48);
      group.add(shock);
    }
  }
  addCornerRivets(group, 1.1, 0.54, 0.165, brass, 0.015);

  // 左側立式雙穿孔紙帶捲盤（Punched Tape Reels）與齒輪牽引機構
  const reels: THREE.Group[] = [];
  for (const [rx, ry, rz, rad] of [
    [-0.68, 0.78, -0.22, 0.26],
    [-0.22, 0.64, -0.24, 0.19],
  ] as const) {
    const reel = new THREE.Group();
    reel.position.set(rx, ry, rz);
    const flangeA = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.014, 14, 36), brass);
    const flangeB = flangeA.clone();
    flangeA.position.z = 0.042;
    flangeB.position.z = -0.042;
    const paperRoll = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.88, rad * 0.88, 0.072, 32), tapeMat);
    paperRoll.rotation.x = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.11, 24), darkBrass);
    hub.rotation.x = Math.PI / 2;
    for (let sp = 0; sp < 5; sp += 1) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(rad * 1.85, 0.016, 0.008), brass);
      spoke.rotation.z = (sp / 5) * Math.PI;
      spoke.position.z = 0.044;
      reel.add(spoke);
    }
    reel.add(flangeA, flangeB, paperRoll, hub);
    group.add(reel);
    reels.push(reel);

    const post = new THREE.Mesh(createBeveledBoxGeometry(0.075, ry - 0.34, 0.075, 0.01, 2), castIron);
    post.position.set(rx, (ry + 0.34) / 2, rz - 0.07);
    group.add(post);
  }

  // 穿孔紙帶導軌弧線＋中央五軌光學讀頭橋架＋右側輸出垂落紙帶（1-10）
  const tapeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.68, 0.56, -0.18),
    new THREE.Vector3(-0.46, 0.54, -0.04),
    new THREE.Vector3(-0.22, 0.49, -0.18),
    new THREE.Vector3(0.04, 0.56, 0.05),
  ]);
  const tapeStrip = new THREE.Mesh(new THREE.TubeGeometry(tapeCurve, 32, 0.022, 8, false), tapeMat);
  tapeStrip.scale.set(1, 0.35, 1);
  group.add(tapeStrip);

  const outputChute = new THREE.Mesh(createBeveledBoxGeometry(0.24, 0.05, 0.14, 0.006, 2), darkBrass);
  outputChute.position.set(0.02, 0.55, 0.14);
  const outTapeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.02, 0.56, 0.16),
    new THREE.Vector3(0.04, 0.46, 0.38),
    new THREE.Vector3(0.05, 0.22, 0.56),
  ]);
  const outTape = new THREE.Mesh(new THREE.TubeGeometry(outTapeCurve, 20, 0.026, 8, false), tapeMat);
  outTape.scale.set(1, 1, 0.25);
  group.add(outputChute, outTape);

  const readerBridge = new THREE.Mesh(createBeveledBoxGeometry(0.32, 0.16, 0.24, 0.014, 2), darkBrass);
  readerBridge.position.set(-0.44, 0.56, -0.02);
  group.add(readerBridge);
  for (let p = 0; p < 5; p += 1) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.06, 12), crtMat);
    pin.position.set(-0.52 + p * 0.04, 0.65, -0.02);
    group.add(pin);
  }

  // 右側傾斜式圓形綠光 CRT 示波器＋發光正弦波曲線網格（1-10）
  const crtGroup = new THREE.Group();
  crtGroup.position.set(0.58, 0.72, -0.12);
  crtGroup.rotation.set(-0.24, -0.22, 0);

  const crtCowl = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.29, 0.42, 36), oliveSteel);
  crtCowl.rotation.x = Math.PI / 2;
  const crtBezel = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.024, 18, 40), brass);
  crtBezel.position.z = 0.21;
  const crtScreen = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.02, 36), crtMat);
  crtScreen.rotation.x = Math.PI / 2;
  crtScreen.position.z = 0.205;
  const crtGlass = new THREE.Mesh(new THREE.SphereGeometry(0.23, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.3), lensGlass);
  crtGlass.rotation.x = Math.PI / 2;
  crtGlass.position.z = 0.19;
  const waveRing = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.01, 12, 36), chrome);
  waveRing.position.z = 0.225;
  const sineCurve = new THREE.CatmullRomCurve3(
    Array.from({ length: 13 }, (_, idx) => {
      const t = (idx / 12) * Math.PI * 2;
      return new THREE.Vector3(-0.18 + (idx / 12) * 0.36, Math.sin(t * 2) * 0.06, 0.222);
    }),
  );
  const sineWave = new THREE.Mesh(
    new THREE.TubeGeometry(sineCurve, 32, 0.008, 8, false),
    new THREE.MeshStandardMaterial({ color: 0xe6fff5, emissive: 0x6bffbe, emissiveIntensity: 1.8 }),
  );
  crtGroup.add(crtCowl, crtBezel, crtScreen, crtGlass, waveRing, sineWave);
  group.add(crtGroup);

  // 前方滑動印字頭導軸、黃銅機械撥桿與左前側微型摩斯電鍵（1-10）
  const printRail = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.72, 24), chrome);
  printRail.rotation.z = Math.PI / 2;
  printRail.position.set(0, 0.54, 0.26);
  const printHead = new THREE.Mesh(createBeveledBoxGeometry(0.18, 0.16, 0.18, 0.012, 2), brass);
  printHead.position.set(0, 0.56, 0.26);
  group.add(printRail, printHead);

  const morseBase = new THREE.Mesh(createBeveledBoxGeometry(0.18, 0.04, 0.26, 0.006, 2), brass);
  morseBase.position.set(-0.84, 0.18, 0.44);
  const morseArm = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.02, 0.2), chrome);
  morseArm.position.set(-0.84, 0.225, 0.44);
  const morseKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.024, 18), castIron);
  morseKnob.position.set(-0.84, 0.245, 0.52);
  group.add(morseBase, morseArm, morseKnob);

  const toggles: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i += 1) {
    const sw = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.11, 16), chrome);
    sw.position.set(-0.55 + i * 0.22, 0.28, 0.45);
    sw.rotation.x = 0.4;
    group.add(sw);
    toggles.push(sw);
  }

  let headTargetX = 0;
  let pulse = 0;
  let reelSpin = 0;

  return {
    group,
    triggerKeystroke(charIndex: number) {
      headTargetX = ((charIndex % 9) - 4) * 0.14;
      pulse = 1;
      reelSpin = 2.8;
      const t = toggles[Math.abs(charIndex) % toggles.length];
      if (t) t.rotation.x = t.rotation.x > 0 ? -0.42 : 0.42;
    },
    update(dt: number, elapsed: number) {
      if (pulse > 0) pulse = Math.max(0, pulse - dt * 3.4);
      if (reelSpin > 0) reelSpin = Math.max(0, reelSpin - dt * 3.8);

      printHead.position.x += (headTargetX - printHead.position.x) * Math.min(1, dt * 11);
      morseArm.rotation.x = pulse > 0 ? 0.18 : 0;
      outTape.rotation.z = Math.sin(elapsed * 3.5) * 0.025 + pulse * 0.05;
      reels.forEach((r, idx) => {
        r.rotation.z -= dt * (0.28 + reelSpin) * (idx === 0 ? 1 : 1.35);
      });
      waveRing.rotation.z = elapsed * 2.2;
      waveRing.scale.setScalar(0.88 + Math.sin(elapsed * 5.2) * 0.12 + pulse * 0.25);
      sineWave.scale.y = 0.75 + Math.sin(elapsed * 8.4) * 0.35 + pulse * 0.55;
      crtMat.emissiveIntensity = 0.9 + Math.sin(elapsed * 4.2) * 0.18 + pulse * 1.45;
    },
  };
}

// ============================================================================
// 6C. 第 8 章全新英雄機：量子晶格雷射干涉密碼儀（Quantum Lattice）
// ============================================================================
function buildQuantumLatticeModel(accent: number): AnimatedMachineRig {
  const group = new THREE.Group();
  const obsidian = darkMetalMat(0x140e1d, 0.26, 0.78);
  const titanium = chromeMat(0xd4d2e8, 0.22, 0.92);
  const gold = brassMat(accent, 0.24, 0.88);
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xd8b4fe,
    emissive: 0x9333ea,
    emissiveIntensity: 1.05,
    roughness: 0.12,
    metalness: 0.22,
  });
  const prismMat = glassLensMat(0x88f7ff, 0.44);
  const beamMat = new THREE.MeshStandardMaterial({
    color: 0xe9d5ff,
    emissive: 0xa855f7,
    emissiveIntensity: 1.35,
    transparent: true,
    opacity: 0.62,
    roughness: 0.1,
  });

  // 八角黑曜石與鈦金階梯量子基座
  const baseTier1 = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.24, 0.14, 8), obsidian);
  baseTier1.position.y = 0.07;
  const baseTier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.02, 0.1, 8), gold);
  baseTier2.position.y = 0.19;
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.022, 16, 48), titanium);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.245;
  group.add(baseTier1, baseTier2, baseRing);

  // 底部 24 齒相干驅動環
  const baseGear = new THREE.Mesh(createToothedGearGeometry(0.98, 0.91, 24, 0.04, 0.68), gold);
  baseGear.rotation.x = Math.PI / 2;
  baseGear.position.y = 0.15;
  group.add(baseGear);

  const coreCenterY = 0.88;

  // 三組 120° 超導雷射光學砲塔＋相位調變銅環＋二向色分光三稜鏡（1-10）
  const emitterGroup = new THREE.Group();
  const phaseRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const px = Math.cos(a) * 0.78;
    const pz = Math.sin(a) * 0.78;

    const pylon = createFlutedColumn(0.045, 0.062, 0.56, obsidian, gold, 8);
    pylon.position.set(px, 0.5, pz);

    const emitter = new THREE.Group();
    emitter.position.set(px, 0.82, pz);
    emitter.lookAt(0, coreCenterY, 0);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.062, 0.24, 24), titanium);
    barrel.rotation.x = Math.PI / 2;
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.012, 12, 24), gold);
    collar.position.z = 0.1;
    const phaseRing = new THREE.Mesh(createToothedGearGeometry(0.072, 0.058, 14, 0.018, 0.042), gold);
    phaseRing.position.z = 0.135;
    phaseRings.push(phaseRing);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.72, 12), beamMat);
    beam.rotation.x = Math.PI / 2;
    beam.position.z = 0.42;
    emitter.add(barrel, collar, phaseRing, beam);

    // 內圈光學分光三稜鏡支柱（1-10）
    const prismX = Math.cos(a) * 0.48;
    const prismZ = Math.sin(a) * 0.48;
    const prismPed = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.36, 12), titanium);
    prismPed.position.set(prismX, 0.42, prismZ);
    const prismBody = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.16, 3), prismMat);
    prismBody.position.set(prismX, 0.68, prismZ);
    prismBody.rotation.y = a;

    // 超導冷卻導管
    const pipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.44, 0.24, Math.sin(a) * 0.44),
      new THREE.Vector3(Math.cos(a) * 0.94, 0.4, Math.sin(a) * 0.94),
      new THREE.Vector3(px, 0.74, pz),
    ]);
    const pipe = new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 20, 0.015, 10, false), gold);

    emitterGroup.add(pylon, emitter, prismPed, prismBody, pipe);
  }
  group.add(emitterGroup);

  // 中央懸浮雙層量子晶格核心（十二面紫晶＋幾何籠＋三正交光子軌道環）
  const latticeCore = new THREE.Group();
  latticeCore.position.y = coreCenterY;
  const innerCrystal = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0), crystalMat);
  const outerCage = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.29, 0),
    new THREE.MeshStandardMaterial({ color: accent, wireframe: true, roughness: 0.25, metalness: 0.85 }),
  );
  latticeCore.add(innerCrystal, outerCage);
  group.add(latticeCore);

  const orbitRings: THREE.Group[] = [];
  for (let i = 0; i < 3; i += 1) {
    const orb = new THREE.Group();
    orb.position.y = coreCenterY;
    const r = 0.42 + i * 0.095;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.014, 14, 48), i === 1 ? titanium : gold);
    const photonA = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 12), crystalMat);
    photonA.position.x = r;
    const photonB = photonA.clone();
    photonB.position.x = -r;
    orb.add(ring, photonA, photonB);
    orb.rotation.x = i * 0.85;
    orb.rotation.y = i * 1.1;
    group.add(orb);
    orbitRings.push(orb);
  }

  let pulse = 0;
  let boost = 0;

  return {
    group,
    triggerKeystroke(charIndex: number) {
      pulse = 1;
      boost = 3.2 + (charIndex % 5) * 0.4;
    },
    update(dt: number, elapsed: number) {
      if (pulse > 0) pulse = Math.max(0, pulse - dt * 2.5);
      if (boost > 0) boost = Math.max(0, boost - dt * 3.1);

      const mul = 1 + boost;
      latticeCore.position.y = coreCenterY + Math.sin(elapsed * 2.1) * 0.032;
      innerCrystal.rotation.y += dt * 0.85 * mul;
      innerCrystal.rotation.x += dt * 0.45 * mul;
      outerCage.rotation.y -= dt * 0.65 * mul;
      outerCage.rotation.z += dt * 0.35 * mul;

      orbitRings[0].rotation.y += dt * 0.95 * mul;
      orbitRings[1].rotation.x -= dt * 0.78 * mul;
      orbitRings[2].rotation.z += dt * 0.64 * mul;
      phaseRings.forEach((pr, idx) => {
        pr.rotation.z += dt * 1.2 * mul * (idx % 2 === 0 ? 1 : -1);
      });
      baseGear.rotation.z += dt * 0.16 * mul;

      crystalMat.emissiveIntensity = 0.95 + Math.sin(elapsed * 3.8) * 0.22 + pulse * 1.65;
      beamMat.opacity = 0.45 + Math.sin(elapsed * 6.0) * 0.15 + pulse * 0.4;
    },
  };
}

// ============================================================================
// 6C. 第 9 章：全息光學與旋轉格柵投影儀（雙軸平衡環＋真開孔格柵＋三向分光稜鏡）
// ============================================================================

export function buildHologramProjectorModel(accent = 0x22d3ee): HeroMachineRig {
  const group = new THREE.Group();
  const brass = brassMat(0xcba352, 0.26, 0.86);
  const darkAlloy = darkMetalMat(0x161b24, 0.34, 0.78);
  const granite = new THREE.MeshStandardMaterial({ color: 0x1b212b, roughness: 0.74, metalness: 0.14 });
  const titanium = chromeMat(0xcbd5e1, 0.22, 0.9);
  const prismGlass = glassLensMat(0xa5f3fc, 0.48);

  const coreHoloMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 1.25,
    roughness: 0.16,
    metalness: 0.35,
    transparent: true,
    opacity: 0.86,
  });

  const beamMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 1.55,
    transparent: true,
    opacity: 0.34,
    roughness: 0.1,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // 六角花崗岩光學基準台＋鈦合金實驗平台＋微調測微腳墊
  const graniteBase = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.96, 0.08, 6), granite);
  graniteBase.position.y = 0.075;
  graniteBase.castShadow = true;
  graniteBase.receiveShadow = true;
  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.83, 0.017, 12, 48), brass);
  collarRing.rotation.x = Math.PI / 2;
  collarRing.position.y = 0.115;

  const opticalStage = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.78, 0.055, 32), darkAlloy);
  opticalStage.position.y = 0.14;
  opticalStage.castShadow = true;
  group.add(graniteBase, collarRing, opticalStage);

  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const foot = createTurnedFoot(0.068, 0.052, brass);
    foot.position.set(Math.cos(a) * 0.82, 0, Math.sin(a) * 0.82);
    group.add(foot);
  }

  // 外圈 24 組游標刻度鉚釘
  const tickGeo = new THREE.BoxGeometry(0.016, 0.014, 0.044);
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    const tick = new THREE.Mesh(tickGeo, i % 6 === 0 ? brass : titanium);
    tick.position.set(Math.cos(a) * 0.7, 0.173, Math.sin(a) * 0.7);
    tick.rotation.y = -a + Math.PI / 2;
    group.add(tick);
  }

  // 真實 3x3 開孔旋轉格柵齒輪盤（Cardan Grille Disk，內建 3 個非對稱透光窗孔）
  const grilleAssembly = new THREE.Group();
  grilleAssembly.position.y = 0.255;

  const grilleShape = new THREE.Shape();
  grilleShape.absarc(0, 0, 0.33, 0, Math.PI * 2, false);
  const holeCenters: [number, number][] = [
    [-0.145, 0.145],
    [0.145, 0.0],
    [0.0, -0.145],
  ];
  holeCenters.forEach(([hx, hy]) => {
    const hole = new THREE.Path();
    const hs = 0.046;
    hole.moveTo(hx - hs, hy - hs);
    hole.lineTo(hx + hs, hy - hs);
    hole.lineTo(hx + hs, hy + hs);
    hole.lineTo(hx - hs, hy + hs);
    hole.closePath();
    grilleShape.holes.push(hole);
  });
  const grilleDiskGeo = new THREE.ExtrudeGeometry(grilleShape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 32,
  });
  grilleDiskGeo.center();
  const grilleDisk = new THREE.Mesh(grilleDiskGeo, darkAlloy);
  grilleDisk.rotation.x = Math.PI / 2;

  const grilleGear = new THREE.Mesh(createToothedGearGeometry(0.385, 0.34, 36, 0.024, 0.31), brass);
  grilleGear.rotation.x = Math.PI / 2;
  grilleAssembly.add(grilleDisk, grilleGear);

  // 格柵盤上方交叉黃金分割刻度線
  const hairMat = new THREE.MeshStandardMaterial({ color: 0xe6c373, roughness: 0.35, metalness: 0.85 });
  for (const offset of [-0.072, 0.072]) {
    const barH = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.006, 0.006), hairMat);
    barH.position.set(0, 0.015, offset);
    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.42), hairMat);
    barV.position.set(offset, 0.015, 0);
    grilleAssembly.add(barH, barV);
  }
  group.add(grilleAssembly);

  // 格柵驅動側邊蝸桿齒輪機構
  const drivePinion = new THREE.Mesh(createToothedGearGeometry(0.095, 0.072, 14, 0.036, 0.022), brass);
  drivePinion.rotation.x = Math.PI / 2;
  drivePinion.position.set(-0.445, 0.255, 0);
  const driveAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.15, 16), titanium);
  driveAxle.position.set(-0.445, 0.19, 0);
  group.add(drivePinion, driveAxle);

  // 底部發光準直透鏡井（向上穿過格柵孔投影）
  const baseLensWell = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.04, 24), brass);
  baseLensWell.position.y = 0.18;
  const baseEmitterGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.015, 24), coreHoloMat);
  baseEmitterGlow.position.y = 0.196;
  group.add(baseLensWell, baseEmitterGlow);

  // 三座 120° 二向色分光稜鏡塔＋光束通道
  const prismHeads: THREE.Group[] = [];
  const coreY = 0.84;
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    const tower = new THREE.Group();
    tower.position.set(Math.cos(a) * 0.56, 0.17, Math.sin(a) * 0.56);
    tower.rotation.y = -a + Math.PI / 2;

    const rail = new THREE.Mesh(createBeveledBoxGeometry(0.14, 0.055, 0.18, 0.01), darkAlloy);
    rail.position.y = 0.03;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.04, 0.42, 16), brass);
    post.position.y = 0.25;
    const microWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.018, 20), titanium);
    microWheel.rotation.z = Math.PI / 2;
    microWheel.position.set(0.055, 0.34, 0);

    const head = new THREE.Group();
    head.position.set(0, 0.48, 0);
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.06, 0.16, 16), darkAlloy);
    housing.rotation.x = Math.PI / 2 - 0.32;
    const prism = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.16, 3), prismGlass);
    prism.rotation.z = Math.PI / 2;
    prism.position.z = -0.095;
    const apertureGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.012, 16), coreHoloMat);
    apertureGlow.rotation.x = Math.PI / 2 - 0.32;
    apertureGlow.position.set(0, 0.025, -0.085);

    const rayBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.052, 0.54, 12, 1, true),
      beamMat,
    );
    rayBeam.rotation.x = Math.PI / 2 - 0.34;
    rayBeam.position.set(0, 0.11, -0.32);

    head.add(housing, prism, apertureGlow, rayBeam);
    prismHeads.push(head);
    tower.add(rail, post, microWheel, head);
    group.add(tower);
  }

  // 雙側弧形黃銅支柱＋正交雙軸平衡環系統（Gimbal Rings）
  for (const sx of [-1, 1]) {
    const arcCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.64, 0.18, 0),
      new THREE.Vector3(sx * 0.58, 0.66, 0),
      new THREE.Vector3(sx * 0.46, coreY, 0),
    ]);
    const strut = new THREE.Mesh(new THREE.TubeGeometry(arcCurve, 24, 0.024, 12, false), brass);
    strut.castShadow = true;
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 12), titanium);
    joint.position.set(sx * 0.46, coreY, 0);
    group.add(strut, joint);
  }

  const outerGimbal = new THREE.Group();
  outerGimbal.position.y = coreY;
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.019, 14, 56), brass);
  outerGimbal.add(outerRing);

  const innerGimbal = new THREE.Group();
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.015, 14, 48), titanium);
  innerRing.rotation.x = Math.PI / 2;
  innerGimbal.add(innerRing);
  outerGimbal.add(innerGimbal);
  group.add(outerGimbal);

  // 中央懸浮八面體全息結晶＋相位莫列干擾雙環＋頂端聚光稜鏡錐
  const holoCore = new THREE.Group();
  holoCore.position.y = coreY;
  const innerOcta = new THREE.Mesh(new THREE.OctahedronGeometry(0.165, 0), coreHoloMat);
  const wireShell = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.245, 1),
    new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 0.65,
      wireframe: true,
      roughness: 0.2,
      metalness: 0.85,
    }),
  );
  const moireRingA = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.008, 10, 48), coreHoloMat);
  const moireRingB = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.008, 10, 48), coreHoloMat);
  moireRingB.rotation.x = Math.PI / 3;
  moireRingB.rotation.y = Math.PI / 4;
  holoCore.add(innerOcta, wireShell, moireRingA, moireRingB);
  group.add(holoCore);

  // 垂直穿透旋轉格柵的投影光束柱與頂部折射透鏡
  const centralColumnBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.09, 0.94, 24, 1, true),
    beamMat,
  );
  centralColumnBeam.position.y = 0.66;
  group.add(centralColumnBeam);

  const fresnelCollar = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.02, 12, 32), brass);
  fresnelCollar.rotation.x = Math.PI / 2;
  fresnelCollar.position.y = 1.25;
  const fresnelLens = new THREE.Mesh(new THREE.SphereGeometry(0.185, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.48), prismGlass);
  fresnelLens.rotation.x = Math.PI;
  fresnelLens.position.y = 1.26;
  group.add(fresnelCollar, fresnelLens);

  let pulse = 0;
  let boost = 0;
  let grilleAngle = 0;
  let targetGrilleAngle = 0;

  return {
    group,
    triggerKeystroke(charIndex: number) {
      pulse = 1;
      boost = 2.8 + (charIndex % 4) * 0.35;
      targetGrilleAngle += Math.PI / 2;
    },
    update(dt: number, elapsed: number) {
      if (pulse > 0) pulse = Math.max(0, pulse - dt * 2.5);
      if (boost > 0) boost = Math.max(0, boost - dt * 3.0);

      // 平滑步進旋轉卡當格柵盤（每次擊鍵 90 度分度）
      grilleAngle += (targetGrilleAngle - grilleAngle) * Math.min(1, dt * 11);
      grilleAssembly.rotation.y = grilleAngle;
      drivePinion.rotation.z = -grilleAngle * 3.6;

      const mul = 1 + boost;
      outerGimbal.rotation.y += dt * 0.55 * mul;
      outerGimbal.rotation.x = Math.sin(elapsed * 0.8) * 0.22;
      innerGimbal.rotation.z -= dt * 0.85 * mul;

      holoCore.position.y = coreY + Math.sin(elapsed * 2.4) * 0.03;
      innerOcta.rotation.y += dt * 1.15 * mul;
      innerOcta.rotation.x += dt * 0.55 * mul;
      wireShell.rotation.y -= dt * 0.72 * mul;
      moireRingA.rotation.z += dt * 1.4 * mul;
      moireRingB.rotation.y -= dt * 1.25 * mul;

      prismHeads.forEach((head, idx) => {
        head.rotation.x = Math.sin(elapsed * 1.8 + idx * 2.1) * 0.05;
      });

      coreHoloMat.emissiveIntensity = 1.05 + Math.sin(elapsed * 4.2) * 0.24 + pulse * 1.5;
      beamMat.opacity = 0.3 + Math.sin(elapsed * 5.2) * 0.1 + pulse * 0.35;
    },
  };
}

// ============================================================================
// 7. 博物館桃花心木黃銅落地擺鐘（v1.3 凹槽壁柱＋天鵝頸頂冠＋里拉琴擺錘版）
// ============================================================================
export function buildGrandfatherClock(accent: number): GrandfatherClockRig {
  const group = new THREE.Group();
  const mahogany = woodMat(0x361b12, 0.52, 0.12);
  const darkWood = woodMat(0x21110b, 0.62, 0.08);
  const brass = brassMat(accent, 0.24, 0.88);
  const darkBrass = brassMat(0x7c5c26, 0.38, 0.78);
  const ivory = new THREE.MeshStandardMaterial({ color: 0xf2e7d0, roughness: 0.5 });
  const glass = glassLensMat(0xd4eaf8, 0.2);

  // 多層斜角底座＋中段鐘身櫃體＋頂部鐘頭閣樓
  const plinthBase = new THREE.Mesh(createBeveledBoxGeometry(0.72, 0.12, 0.48, 0.016, 3), darkWood);
  plinthBase.position.y = 0.06;
  const plinthBody = new THREE.Mesh(createBeveledBoxGeometry(0.66, 0.34, 0.44, 0.016, 3), mahogany);
  plinthBody.position.y = 0.28;
  const plinthCap = new THREE.Mesh(createBeveledBoxGeometry(0.7, 0.06, 0.47, 0.012, 2), darkWood);
  plinthCap.position.y = 0.47;

  // 鐘身後壁與側壁（中空腔室以便透過玻璃門清晰看見擺錘）
  const trunkBack = new THREE.Mesh(createBeveledBoxGeometry(0.56, 1.18, 0.16, 0.012, 2), darkWood);
  trunkBack.position.set(0, 1.08, -0.09);
  for (const sx of [-0.24, 0.24]) {
    const sideWall = new THREE.Mesh(createBeveledBoxGeometry(0.08, 1.18, 0.34, 0.01, 2), mahogany);
    sideWall.position.set(sx, 1.08, 0);
    // 鐘身兩側凹槽古典壁柱
    const waistPilaster = createFlutedColumn(0.032, 0.036, 1.12, mahogany, brass, 10);
    waistPilaster.position.set(sx * 1.12, 1.08, 0.16);
    group.add(sideWall, waistPilaster);
  }

  const hood = new THREE.Mesh(createBeveledBoxGeometry(0.66, 0.58, 0.42, 0.018, 3), mahogany);
  hood.position.y = 1.96;
  for (const sx of [-0.29, 0.29]) {
    const hoodPilaster = createFlutedColumn(0.028, 0.032, 0.5, darkWood, brass, 10);
    hoodPilaster.position.set(sx, 1.96, 0.19);
    group.add(hoodPilaster);
  }
  const crown = new THREE.Mesh(createBeveledBoxGeometry(0.74, 0.085, 0.48, 0.016, 3), darkWood);
  crown.position.y = 2.28;
  group.add(plinthBase, plinthBody, plinthCap, trunkBack, hood, crown);

  // 雕塑天鵝頸斷拱頂冠＋三枚車床黃銅寶瓶尖頂
  for (const sx of [-1, 1]) {
    const scrollCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.34, 2.31, 0.02),
      new THREE.Vector3(sx * 0.22, 2.46, 0.02),
      new THREE.Vector3(sx * 0.09, 2.42, 0.02),
    ]);
    const scrollArch = new THREE.Mesh(new THREE.TubeGeometry(scrollCurve, 24, 0.032, 14, false), darkWood);
    const rosette = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.03, 24), brass);
    rosette.rotation.x = Math.PI / 2;
    rosette.position.set(sx * 0.09, 2.42, 0.045);
    group.add(scrollArch, rosette);
  }
  for (const [sx, scale, y] of [
    [-0.31, 0.62, 2.32],
    [0, 0.92, 2.32],
    [0.31, 0.62, 2.32],
  ] as const) {
    const finial = createLatheFinial(scale, brass, 32);
    finial.position.set(sx, y, 0.02);
    group.add(finial);
  }

  // 四邊斜角玻璃門框（中空鏤空，不會遮擋擺錘）＋黃銅門鉸鏈與鎖孔飾片
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.98), glass);
  pane.position.set(0, 1.08, 0.185);
  const frameTop = new THREE.Mesh(createBeveledBoxGeometry(0.44, 0.04, 0.032, 0.006, 2), brass);
  frameTop.position.set(0, 1.58, 0.185);
  const frameBot = frameTop.clone();
  frameBot.position.y = 0.58;
  const frameLeft = new THREE.Mesh(createBeveledBoxGeometry(0.04, 1.02, 0.032, 0.006, 2), brass);
  frameLeft.position.set(-0.2, 1.08, 0.185);
  const frameRight = frameLeft.clone();
  frameRight.position.x = 0.2;
  const keyhole = new THREE.Mesh(createBeveledBoxGeometry(0.022, 0.055, 0.012, 0.003, 2), darkBrass);
  keyhole.position.set(0.2, 1.08, 0.205);
  group.add(pane, frameTop, frameBot, frameLeft, frameRight, keyhole);

  // 里拉琴式五桿黃銅擺錘與圓透鏡造型擺錘體
  const pendulumPivot = new THREE.Group();
  pendulumPivot.position.set(0, 1.52, 0.08);
  const rodXs = [-0.034, -0.017, 0, 0.017, 0.034];
  rodXs.forEach((rx, idx) => {
    const rLen = idx === 2 ? 0.78 : 0.66;
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0055, 0.0055, rLen, 12),
      idx % 2 === 0 ? brass : chromeMat(),
    );
    rod.position.set(rx, -rLen / 2 - 0.04, 0);
    pendulumPivot.add(rod);
  });
  for (const by of [-0.14, -0.44, -0.66]) {
    const bridge = new THREE.Mesh(createBeveledBoxGeometry(0.088, 0.016, 0.018, 0.003, 2), brass);
    bridge.position.set(0, by, 0);
    pendulumPivot.add(bridge);
  }
  const bobLens = new THREE.Mesh(new THREE.SphereGeometry(0.105, 36, 24), brass);
  bobLens.scale.set(1, 1, 0.34);
  bobLens.position.y = -0.78;
  const bobRing = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.008, 14, 32), darkBrass);
  bobRing.position.set(0, -0.78, 0.034);
  const ratingNut = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.025, 16), darkBrass);
  ratingNut.position.y = -0.9;
  pendulumPivot.add(bobLens, bobRing, ratingNut);
  group.add(pendulumPivot);

  // 羅馬鐘面表圈、60 分刻度與雕花指針
  const faceMat = ivory.clone();
  faceMat.emissive = new THREE.Color(accent);
  faceMat.emissiveIntensity = 0.06;
  const dialFace = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.025, 48), faceMat);
  dialFace.rotation.x = Math.PI / 2;
  dialFace.position.set(0, 1.96, 0.212);
  const bezelOuter = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.022, 18, 48), brass);
  bezelOuter.position.set(0, 1.96, 0.225);
  const chapterRing = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.005, 12, 48), darkBrass);
  chapterRing.position.set(0, 1.96, 0.228);
  group.add(dialFace, bezelOuter, chapterRing);

  // 四角雕花黃銅表角飾件
  for (const sx of [-0.21, 0.21]) {
    for (const sy of [-0.2, 0.2]) {
      const spandrel = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), brass);
      spandrel.position.set(sx, 1.96 + sy, 0.218);
      group.add(spandrel);
    }
  }

  const tickMat = darkMetalMat(0x161920, 0.35, 0.72);
  for (let i = 0; i < 60; i += 1) {
    const a = (i / 60) * Math.PI * 2;
    const isHour = i % 5 === 0;
    const tick = new THREE.Mesh(
      new THREE.BoxGeometry(isHour ? 0.014 : 0.005, isHour ? 0.036 : 0.016, 0.008),
      tickMat,
    );
    tick.position.set(Math.sin(a) * (isHour ? 0.172 : 0.19), 1.96 + Math.cos(a) * (isHour ? 0.172 : 0.19), 0.228);
    tick.rotation.z = -a;
    group.add(tick);
  }

  const handMat = darkMetalMat(0x14171e, 0.32, 0.78);
  const minutePivot = new THREE.Group();
  minutePivot.position.set(0, 1.96, 0.238);
  const minuteHand = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.165, 8), handMat);
  minuteHand.position.y = 0.072;
  minutePivot.add(minuteHand);

  const hourPivot = new THREE.Group();
  hourPivot.position.set(0, 1.96, 0.235);
  const hourHand = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.11, 8), handMat);
  hourHand.position.y = 0.046;
  hourPivot.add(hourHand);

  const secondPivot = new THREE.Group();
  secondPivot.position.set(0, 1.96, 0.242);
  const secondHand = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.175, 0.005), brass);
  secondHand.position.y = 0.065;
  const centerCap = new THREE.Mesh(new THREE.SphereGeometry(0.015, 16, 12), brass);
  secondPivot.add(secondHand, centerCap);

  group.add(hourPivot, minutePivot, secondPivot);

  let chimeGlow = 0;

  return {
    group,
    triggerChime() {
      chimeGlow = 1;
    },
    update(dt: number, elapsed: number) {
      pendulumPivot.rotation.z = Math.sin(elapsed * 2.8) * 0.145;
      secondPivot.rotation.z = -elapsed * ((Math.PI * 2) / 60);
      minutePivot.rotation.z = -elapsed * ((Math.PI * 2) / 3600) - 0.85;
      hourPivot.rotation.z = -elapsed * ((Math.PI * 2) / 43200) - 0.15;
      if (chimeGlow > 0) {
        chimeGlow = Math.max(0, chimeGlow - dt * 1.4);
      }
      faceMat.emissiveIntensity = 0.06 + chimeGlow * 0.68;
    },
  };
}

// ============================================================================
// 8. 360° 模型鑑賞室多層斜角大理石與黃銅刻度轉台（v1.3 高面數版）
// ============================================================================
export function buildShowcasePedestal(accent: number): THREE.Group {
  const group = new THREE.Group();
  const obsidian = darkMetalMat(0x161922, 0.3, 0.68);
  const marble = new THREE.MeshStandardMaterial({ color: 0x262c38, roughness: 0.42, metalness: 0.22 });
  const brass = brassMat(accent, 0.22, 0.88);
  const darkBrass = brassMat(0x7c5c26, 0.36, 0.78);

  // 三層階梯式高精度圓盤（64 段）
  const topPlatter = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.82, 0.14, 64), marble);
  topPlatter.position.y = -0.07;
  const midTier = new THREE.Mesh(new THREE.CylinderGeometry(1.88, 2.02, 0.12, 64), obsidian);
  midTier.position.y = -0.2;
  const botTier = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 1.62, 0.1, 64), obsidian);
  botTier.position.y = -0.31;

  const ringTop = new THREE.Mesh(new THREE.TorusGeometry(1.74, 0.026, 18, 64), brass);
  ringTop.rotation.x = Math.PI / 2;
  ringTop.position.y = 0.0;
  const ringInner = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.012, 14, 64), darkBrass);
  ringInner.rotation.x = Math.PI / 2;
  ringInner.position.y = 0.002;
  const ringMid = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.02, 16, 64), darkBrass);
  ringMid.rotation.x = Math.PI / 2;
  ringMid.position.y = -0.14;
  group.add(topPlatter, midTier, botTier, ringTop, ringInner, ringMid);

  // 72 道精密黃銅角度刻度（每 5° 一格，每 30° 加粗加長）
  const majorTickGeo = new THREE.BoxGeometry(0.024, 0.012, 0.13);
  const minorTickGeo = new THREE.BoxGeometry(0.01, 0.008, 0.068);
  for (let i = 0; i < 72; i += 1) {
    const a = (i / 72) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    const tick = new THREE.Mesh(isMajor ? majorTickGeo : minorTickGeo, isMajor ? brass : darkBrass);
    const r = isMajor ? 1.56 : 1.6;
    tick.position.set(Math.sin(a) * r, 0.004, Math.cos(a) * r);
    tick.rotation.y = a;
    group.add(tick);
  }

  // 八方位鑲嵌黃銅指南輻線
  for (let s = 0; s < 4; s += 1) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.006, 0.016), darkBrass);
    spoke.rotation.y = (s / 4) * Math.PI;
    spoke.position.y = 0.002;
    group.add(spoke);
  }

  return group;
}

// ============================================================================
// 9. 保險庫互動大門（含六輻輪盤門把、斜角鑲板、鉚釘與平滑開啟）
// ============================================================================
export function buildVaultDoor(accent: number): VaultDoorRig {
  const group = new THREE.Group();
  const frameMat = darkMetalMat(0x21262e, 0.46, 0.68);
  const doorMat = woodMat(0x3a2a1d, 0.56, 0.22);
  const brass = brassMat(accent, 0.28, 0.84);

  // 斜角厚重門框
  const topFrame = new THREE.Mesh(createBeveledBoxGeometry(0.26, 0.16, 1.48, 0.018, 2), frameMat);
  topFrame.position.set(0, 2.33, 0);
  const leftFrame = new THREE.Mesh(createBeveledBoxGeometry(0.26, 2.34, 0.14, 0.016, 2), frameMat);
  leftFrame.position.set(0, 1.17, -0.67);
  const rightFrame = leftFrame.clone();
  rightFrame.position.z = 0.67;
  group.add(topFrame, leftFrame, rightFrame);

  // 頂部紅／綠狀態指示燈（護籠＋球形燈泡）
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.4,
    roughness: 0.22,
  });
  const beaconCage = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.07, 32), brass);
  beaconCage.rotation.z = Math.PI / 2;
  beaconCage.position.set(-0.12, 2.52, 0);
  const beaconBulb = new THREE.Mesh(new THREE.SphereGeometry(0.078, 24, 18), beaconMat);
  beaconBulb.position.set(-0.155, 2.52, 0);
  const beaconLight = new THREE.PointLight(0xef4444, 0.85, 4.5);
  beaconLight.position.set(-0.35, 2.52, 0);
  group.add(beaconCage, beaconBulb, beaconLight);

  // 門軸樞紐（位於 z = -0.58，讓門往展廳方向推開）
  const pivot = new THREE.Group();
  pivot.position.set(0, 0, -0.58);
  group.add(pivot);

  const leaf = new THREE.Mesh(createBeveledBoxGeometry(0.13, 2.24, 1.16, 0.014, 2), doorMat);
  leaf.position.set(0, 1.12, 0.58);
  leaf.userData.kind = 'door';
  pivot.add(leaf);

  // 門面立體斜角鑲板飾框＋黃銅鉚釘
  for (const y of [0.62, 1.62]) {
    const panel = new THREE.Mesh(createBeveledBoxGeometry(0.155, 0.74, 0.86, 0.012, 2), brass);
    panel.position.set(0, y, 0.58);
    pivot.add(panel);
    const inset = new THREE.Mesh(createBeveledBoxGeometry(0.168, 0.62, 0.74, 0.01, 2), woodMat(0x281b12));
    inset.position.set(0, y, 0.58);
    pivot.add(inset);
  }

  // 可旋轉六輻黃銅保險庫輪盤（36 段輪緣＋車床握把）
  const wheel = new THREE.Group();
  wheel.position.set(-0.12, 1.12, 0.94);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 18, 36), brass);
  rim.rotation.y = Math.PI / 2;
  wheel.add(rim);
  for (let i = 0; i < 6; i += 1) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.016, 0.3, 14), brass);
    spoke.rotation.x = (i / 6) * Math.PI;
    wheel.add(spoke);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.048, 0.08, 24), brass);
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);
  pivot.add(wheel);

  let openProgress = 0;

  return {
    group,
    pivot,
    wheel,
    beaconMat,
    beaconLight,
    update(dt: number, isOpen: boolean) {
      const target = isOpen ? 1 : 0;
      openProgress += (target - openProgress) * Math.min(1, dt * 3.5);
      pivot.rotation.y = openProgress * 1.18;
      wheel.rotation.x = openProgress * Math.PI * 1.5;
      const targetColor = isOpen ? 0x22c55e : 0xef4444;
      beaconMat.color.setHex(targetColor);
      beaconMat.emissive.setHex(targetColor);
      beaconLight.color.setHex(targetColor);
    },
  };
}

// ============================================================================
// 10. 藝術裝飾黃銅吊燈（v1.3 高面數弧臂與玻璃光暈版）
// ============================================================================
export function buildChandelier(wallH: number, lightColor: number): THREE.Group {
  const lamp = new THREE.Group();
  const brass = brassMat(0xcfa049, 0.28, 0.84);
  const dark = darkMetalMat(0x1f242c);

  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.08, 32), brass);
  canopy.position.y = wallH - 0.04;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 20), dark);
  rod.position.y = wallH - 0.21;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 16, 36), brass);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = wallH - 0.36;

  // 四道弧形藝術裝飾黃銅支架
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 0.06, wallH - 0.34, Math.sin(a) * 0.06),
      new THREE.Vector3(Math.cos(a) * 0.24, wallH - 0.36, Math.sin(a) * 0.24),
      new THREE.Vector3(Math.cos(a) * 0.35, wallH - 0.52, Math.sin(a) * 0.35),
    ]);
    const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 18, 0.013, 12, false), brass);
    lamp.add(arm);
  }

  const shadeMat = new THREE.MeshStandardMaterial({
    color: 0x242932,
    roughness: 0.38,
    metalness: 0.62,
    side: THREE.DoubleSide,
  });
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.25, 40, 1, true), shadeMat);
  shade.position.y = wallH - 0.48;
  const shadeTrim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.018, 16, 48), brass);
  shadeTrim.rotation.x = Math.PI / 2;
  shadeTrim.position.y = wallH - 0.605;

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffeaab,
    emissive: 0xffd25a,
    emissiveIntensity: 1.9,
    roughness: 0.24,
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.105, 28, 20), bulbMat);
  bulb.position.y = wallH - 0.58;

  const lampLight = new THREE.PointLight(lightColor, 3.0, 14, 1.35);
  lampLight.position.set(0, wallH - 0.68, 0);
  lamp.add(canopy, rod, collar, shade, shadeTrim, bulb, lampLight);
  return lamp;
}

// ============================================================================
// 11. 大展廳中央三層密碼星盤教學塔（v1.3 凹槽石柱與高精度星環版）
// ============================================================================
export function buildAstrolabeTower(hallFloor: number, wallColor: number, accent: number): AstrolabeTowerRig {
  const group = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.72, metalness: 0.12 });
  const brass = brassMat(accent, 0.26, 0.86);

  const step1 = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.54, 0.22, 8), stone);
  step1.position.y = hallFloor + 0.11;
  const step2 = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.18, 0.24, 8), stone);
  step2.position.y = hallFloor + 0.34;
  const column = createFlutedColumn(0.38, 0.52, 1.45, stone, brass, 16);
  column.position.y = hallFloor + 1.18;

  const coreMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 0.55,
    roughness: 0.2,
    metalness: 0.32,
  });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), coreMat);
  core.position.y = hallFloor + 2.34;

  const rings: THREE.Mesh[] = [];
  const radii = [0.68, 0.92, 1.16];
  radii.forEach((r, idx) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.038, 20, 64), brass);
    ring.position.y = hallFloor + 2.34;
    ring.rotation.x = idx * 0.7;
    ring.rotation.y = idx * 1.1;
    group.add(ring);
    rings.push(ring);
  });

  group.add(step1, step2, column, core);

  return {
    group,
    rings,
    coreMat,
    update(dt: number, elapsed: number, hintActive: boolean) {
      rings[0].rotation.x += dt * 0.55;
      rings[0].rotation.y += dt * 0.35;
      rings[1].rotation.y -= dt * 0.42;
      rings[1].rotation.z += dt * 0.28;
      rings[2].rotation.x -= dt * 0.24;
      rings[2].rotation.z -= dt * 0.32;
      core.rotation.y = elapsed * 0.8;
      coreMat.emissiveIntensity = hintActive
        ? 0.8 + Math.sin(elapsed * 5.5) * 0.45
        : 0.48 + Math.sin(elapsed * 1.8) * 0.12;
    },
  };
}

// ============================================================================
// 12. 下沉大展廳四大雕塑典藏展品＋絲絨圍欄＋六章星象徽記牆
// ============================================================================
export function buildHallExhibits(hallFloor: number, wallColor: number, accent: number, activeChapter = 0): THREE.Group {
  const group = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.74 });
  const brass = brassMat(accent, 0.28, 0.84);
  const glassMat = glassLensMat(0xd0e6f5, 0.22);

  // 展品 A（左前）：羅塞塔石碑
  const rosettaGroup = new THREE.Group();
  rosettaGroup.position.set(-4.2, hallFloor, 7.2);
  const rPed = new THREE.Mesh(createBeveledBoxGeometry(1.44, 0.76, 0.94, 0.03, 3), stone);
  rPed.position.y = 0.38;
  const rTrim = new THREE.Mesh(createBeveledBoxGeometry(1.5, 0.06, 1.0, 0.015, 2), brass);
  rTrim.position.y = 0.76;
  const stele = new THREE.Mesh(
    createBeveledBoxGeometry(0.95, 1.55, 0.22, 0.025, 2),
    new THREE.MeshStandardMaterial({ map: createRosettaTexture(), roughness: 0.75 }),
  );
  stele.position.y = 1.54;
  stele.rotation.y = 0.35;
  rosettaGroup.add(rPed, rTrim, stele);
  group.add(rosettaGroup);

  // 展品 B（右前）：斯巴達密碼棒玻璃展櫃
  const scytaleGroup = new THREE.Group();
  scytaleGroup.position.set(4.2, hallFloor, 7.2);
  const sPed = new THREE.Mesh(createBeveledBoxGeometry(1.22, 0.95, 1.22, 0.03, 3), stone);
  sPed.position.y = 0.475;
  const vitrine = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.06, 1.06), glassMat);
  vitrine.position.y = 1.48;
  const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.8, 28), woodMat(0x523620));
  baton.rotation.z = Math.PI / 3;
  baton.position.y = 1.42;
  const strip = createSpringCoil(0.095, 0.52, 5, 0.014, new THREE.MeshStandardMaterial({ color: 0xeae0c8 }));
  strip.rotation.z = Math.PI / 3;
  strip.position.y = 1.42;
  scytaleGroup.add(sPed, vitrine, baton, strip);
  group.add(scytaleGroup);

  // 展品 C & D（遠景左右）：古鐘齒輪紀念碑
  const monumentGearGeo = createToothedGearGeometry(0.6, 0.52, 24, 0.08, 0.38);
  for (const sx of [-1, 1]) {
    const mon = new THREE.Group();
    mon.position.set(sx * 4.8, hallFloor, 11.8);
    const p = createFlutedColumn(0.68, 0.82, 0.86, stone, brass, 12);
    p.position.y = 0.43;
    const gearRing = new THREE.Mesh(monumentGearGeo, brass);
    gearRing.position.y = 1.56;
    gearRing.rotation.y = sx * 0.45;
    mon.add(p, gearRing);
    group.add(mon);
  }

  // 大展廳遠端低矮黑曜石浮雕欄牆與九章星象進度徽記（支援 Chapter 1–9，零懸空穿幫）
  const friezeBase = new THREE.Mesh(
    new THREE.BoxGeometry(9.6, 0.56, 0.24),
    darkMetalMat(0x161b26, 0.68, 0.22),
  );
  friezeBase.position.set(0, hallFloor + 0.44, 14.88);
  const friezeCap = new THREE.Mesh(new THREE.BoxGeometry(9.76, 0.06, 0.3), brass);
  friezeCap.position.set(0, hallFloor + 0.74, 14.88);
  group.add(friezeBase, friezeCap);

  for (let ch = 1; ch <= 9; ch += 1) {
    const isCurrent = ch === activeChapter;
    const emblemMat = new THREE.MeshStandardMaterial({
      color: isCurrent ? accent : 0x6f6755,
      emissive: isCurrent ? accent : 0x3b3424,
      emissiveIntensity: isCurrent ? 1.25 : 0.25,
      roughness: 0.3,
      metalness: 0.8,
    });
    const med = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.032, 16, 40), emblemMat);
    med.position.set((ch - 5) * 1.02, hallFloor + 0.45, 14.74);
    group.add(med);
  }

  // 絲絨圍欄柱（車床黃銅柱頭與高精度垂墜絲絨繩）
  const velvetMat = new THREE.MeshStandardMaterial({ color: 0x7a1d24, roughness: 0.85 });
  const stanchionXs = [-3.6, -1.8, 1.8, 3.6];
  stanchionXs.forEach((x) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.9, 24), brass);
    post.position.set(x, hallFloor + 0.45, 5.2);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.048, 20, 14), brass);
    knob.position.set(x, hallFloor + 0.92, 5.2);
    const foot = createTurnedFoot(0.16, 0.06, brass);
    foot.position.set(x, hallFloor, 5.2);
    group.add(post, knob, foot);
  });
  for (const [x1, x2] of [
    [-3.6, -1.8],
    [1.8, 3.6],
  ]) {
    const ropeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x1, hallFloor + 0.82, 5.2),
      new THREE.Vector3((x1 + x2) / 2, hallFloor + 0.58, 5.2),
      new THREE.Vector3(x2, hallFloor + 0.82, 5.2),
    ]);
    const rope = new THREE.Mesh(new THREE.TubeGeometry(ropeCurve, 28, 0.025, 14, false), velvetMat);
    group.add(rope);
  }

  return group;
}

// ============================================================================
// 8. 展間角落玻璃典藏展示櫃（高細緻博物館文物陳列，零額外點光源）
// ============================================================================

export function buildRoomCornerVitrine(accent: number, variant = 0): THREE.Group {
  const group = new THREE.Group();
  const walnut = woodMat(0x2d1a10, 0.54, 0.12);
  const brass = brassMat(0xd4a448, 0.28, 0.85);
  const darkMetal = darkMetalMat(0x1b2029, 0.42, 0.72);
  const velvet = new THREE.MeshStandardMaterial({ color: 0x3b1219, roughness: 0.92 });
  const glass = glassLensMat(0xdcf2ff, 0.16);
  const glowMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 0.95,
    roughness: 0.25,
    metalness: 0.55,
  });

  // 雕花胡桃木底座櫥櫃
  const plinth = new THREE.Mesh(createBeveledBoxGeometry(0.62, 0.12, 0.62, 0.016), walnut);
  plinth.position.y = 0.06;
  plinth.castShadow = true;
  plinth.receiveShadow = true;

  const cabinetBody = new THREE.Mesh(createBeveledBoxGeometry(0.54, 0.78, 0.54, 0.014), walnut);
  cabinetBody.position.y = 0.51;
  cabinetBody.castShadow = true;

  const deck = new THREE.Mesh(createBeveledBoxGeometry(0.6, 0.06, 0.6, 0.012), brass);
  deck.position.y = 0.92;
  deck.castShadow = true;

  const cushion = new THREE.Mesh(createBeveledBoxGeometry(0.42, 0.035, 0.42, 0.01), velvet);
  cushion.position.y = 0.965;

  // 正面嵌入式銅框名牌與雙把手鈕
  const plaque = new THREE.Mesh(createBeveledBoxGeometry(0.24, 0.09, 0.016, 0.004), brass);
  plaque.position.set(0, 0.62, 0.275);
  for (const sx of [-0.1, 0.1]) {
    const pull = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 10), brass);
    pull.position.set(sx, 0.42, 0.282);
    group.add(pull);
  }
  group.add(plinth, cabinetBody, deck, cushion, plaque);

  // 上方四季銅柱透明玻璃罩與階梯簷蓋
  for (const sx of [-0.24, 0.24]) {
    for (const sz of [-0.24, 0.24]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.74, 12), brass);
      post.position.set(sx, 1.32, sz);
      group.add(post);
    }
  }
  const glassBox = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.72, 0.48), glass);
  glassBox.position.y = 1.32;
  const topCornice = new THREE.Mesh(createBeveledBoxGeometry(0.58, 0.06, 0.58, 0.014), brass);
  topCornice.position.y = 1.71;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 12), glowMat);
  finial.position.y = 1.775;
  group.add(glassBox, topCornice, finial);

  // 展品切換（依據房間索引循環三類古物標本）
  const artifact = new THREE.Group();
  artifact.position.y = 1.02;
  const mode = Math.abs(variant) % 3;
  if (mode === 0) {
    // 迷你天球儀與黃銅子午環
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.14, 16), brass);
    stand.position.y = 0.07;
    const sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 1), darkMetal);
    sphere.position.y = 0.26;
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.01, 10, 32), brass);
    ringA.position.y = 0.26;
    ringA.rotation.x = 0.5;
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.008, 10, 32), glowMat);
    ringB.position.y = 0.26;
    ringB.rotation.y = 0.7;
    artifact.add(stand, sphere, ringA, ringB);
  } else if (mode === 1) {
    // 古典羅馬密碼圓筒與單片放大鏡座
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.03, 20), brass);
    base.position.y = 0.015;
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.24, 18), darkMetal);
    drum.position.y = 0.16;
    for (let r = 0; r < 4; r += 1) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.008, 8, 24), brass);
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.08 + r * 0.054;
      artifact.add(band);
    }
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), glowMat);
    core.position.y = 0.33;
    artifact.add(base, drum, core);
  } else {
    // 微縮楔形泥板方碑＋黃銅規尺
    const stele = new THREE.Mesh(createBeveledBoxGeometry(0.2, 0.3, 0.06, 0.012), new THREE.MeshStandardMaterial({ color: 0x3b352d, roughness: 0.78, metalness: 0.18 }));
    stele.position.set(0, 0.17, 0);
    stele.rotation.x = -0.15;
    const seal = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 8, 20), glowMat);
    seal.position.set(0, 0.22, 0.032);
    const caliperA = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.22, 0.01), brass);
    caliperA.position.set(0.11, 0.11, 0.04);
    caliperA.rotation.z = 0.24;
    artifact.add(stele, seal, caliperA);
  }
  group.add(artifact);
  return group;
}

// ============================================================================
// 9. 工作桌兩側館長典藏道具組（左：復古銀行家黃銅閱讀燈＋皮革筆記；右：懷錶＋火漆捲軸）
// ============================================================================

export function buildDeskCuratorProps(accent: number): THREE.Group {
  const group = new THREE.Group();
  const brass = brassMat(0xcfa049, 0.26, 0.85);
  const emeraldGlass = new THREE.MeshStandardMaterial({
    color: 0x165e46,
    emissive: 0x0a3d2b,
    emissiveIntensity: 0.55,
    roughness: 0.16,
    metalness: 0.18,
  });
  const warmBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe6a6,
    emissive: 0xffd27a,
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x3f1d18, roughness: 0.65, metalness: 0.08 });
  const parchmentMat = new THREE.MeshStandardMaterial({ color: 0xdcc8a0, roughness: 0.82, metalness: 0.04 });
  const waxMat = new THREE.MeshStandardMaterial({
    color: accent,
    emissive: accent,
    emissiveIntensity: 0.38,
    roughness: 0.35,
  });

  // 左後方角落：館長黃銅閱讀燈＋密碼筆記本＋鋼筆
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-1.18, 0, -0.34);
  const lampFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.098, 0.032, 20), brass);
  lampFoot.position.y = 0.016;
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.03, 0),
    new THREE.Vector3(-0.04, 0.24, -0.02),
    new THREE.Vector3(0.06, 0.41, 0.04),
  ]);
  const lampNeck = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 16, 0.012, 10, false), brass);
  const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.095, 0.14, 16, 1, false, 0, Math.PI), emeraldGlass);
  cowl.rotation.set(0.35, 0.4, Math.PI / 2);
  cowl.position.set(0.08, 0.41, 0.06);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), warmBulbMat);
  bulb.position.set(0.08, 0.39, 0.06);
  lampGroup.add(lampFoot, lampNeck, cowl, bulb);

  const notebook = new THREE.Mesh(createBeveledBoxGeometry(0.24, 0.026, 0.3, 0.008), leatherMat);
  notebook.position.set(-1.08, 0.013, 0.12);
  notebook.rotation.y = 0.22;
  const pageTrim = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.02, 0.27), parchmentMat);
  pageTrim.position.set(-1.076, 0.014, 0.12);
  pageTrim.rotation.y = 0.22;
  const fountainPen = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.006, 0.18, 10), brass);
  fountainPen.rotation.set(Math.PI / 2, 0.45, 0);
  fountainPen.position.set(-1.02, 0.032, 0.13);
  group.add(lampGroup, notebook, pageTrim, fountainPen);

  // 右後方角落：銅座懷錶立架＋火漆羊皮紙密碼捲軸
  const watchGroup = new THREE.Group();
  watchGroup.position.set(1.16, 0, -0.32);
  watchGroup.rotation.y = -0.35;
  const standFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.024, 18), brass);
  standFoot.position.y = 0.012;
  const standStem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.16, 10), brass);
  standStem.position.y = 0.09;
  const watchCase = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.02, 24), brass);
  watchCase.rotation.x = Math.PI / 2 - 0.25;
  watchCase.position.set(0, 0.145, 0.012);
  const watchFace = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.006, 20), parchmentMat);
  watchFace.rotation.x = Math.PI / 2 - 0.25;
  watchFace.position.set(0, 0.148, 0.022);
  watchGroup.add(standFoot, standStem, watchCase, watchFace);

  const scrollTube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.28, 16), parchmentMat);
  scrollTube.rotation.set(0.24, 0, Math.PI / 2);
  scrollTube.position.set(1.08, 0.036, 0.16);
  const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.039, 0.008, 10, 20), waxMat);
  ribbon.rotation.set(0, Math.PI / 2, 0.24);
  ribbon.position.set(1.08, 0.036, 0.16);
  group.add(watchGroup, scrollTube, ribbon);

  return group;
}
