import * as THREE from 'three';
import { sfx } from '../audio/sfx';

/**
 * 九大展區的專屬建築語彙：每章有各自的展間結構、天花、牆面裝置、動態機構與展廳地標，
 * 不再只是色調不同。全部為程序化幾何與自發光材質（不新增 PointLight），輝光由後處理負責。
 */

export interface Interactive {
  hit: THREE.Mesh;
  label: string;
  use: () => void;
}

export interface ChapterArch {
  group: THREE.Group;
  textures: THREE.Texture[];
  interactives: Interactive[];
  update: (elapsed: number, reducedMotion: boolean) => void;
}

export interface ChapterAtmosphere {
  fogNear: number;
  fogFar: number;
  exposure: number;
  bloomStrength: number;
  bloomThreshold: number;
}

export const DEFAULT_ATMOSPHERE: ChapterAtmosphere = {
  fogNear: 24,
  fogFar: 96,
  exposure: 1.12,
  bloomStrength: 0.5,
  bloomThreshold: 0.86,
};

const ATMOSPHERES: Record<number, ChapterAtmosphere> = {
  1: { fogNear: 20, fogFar: 78, exposure: 1.1, bloomStrength: 0.34, bloomThreshold: 0.88 },
  2: { fogNear: 30, fogFar: 110, exposure: 1.2, bloomStrength: 0.36, bloomThreshold: 0.9 },
  3: { fogNear: 18, fogFar: 66, exposure: 1.04, bloomStrength: 0.58, bloomThreshold: 0.8 },
  4: { fogNear: 24, fogFar: 90, exposure: 1.1, bloomStrength: 0.44, bloomThreshold: 0.85 },
  5: { fogNear: 13, fogFar: 56, exposure: 0.98, bloomStrength: 0.6, bloomThreshold: 0.78 },
  6: { fogNear: 32, fogFar: 130, exposure: 1.14, bloomStrength: 0.62, bloomThreshold: 0.82 },
  7: { fogNear: 15, fogFar: 62, exposure: 1.02, bloomStrength: 0.78, bloomThreshold: 0.74 },
  8: { fogNear: 20, fogFar: 84, exposure: 1.08, bloomStrength: 0.92, bloomThreshold: 0.7 },
  9: { fogNear: 17, fogFar: 68, exposure: 1.04, bloomStrength: 1.05, bloomThreshold: 0.66 },
};

export function chapterAtmosphere(chapter: number): ChapterAtmosphere {
  return ATMOSPHERES[chapter] ?? DEFAULT_ATMOSPHERE;
}

type Anim = (t: number, dt: number) => void;

interface Build {
  group: THREE.Group;
  anims: Anim[];
  textures: THREE.Texture[];
  interactives: Interactive[];
  /** 最近一次 update 的時間（秒），供互動回呼計時。 */
  now: number;
  reduced: boolean;
}

interface BoothOpts {
  accent: number;
  wall: number;
  light: number;
}

function std(color: number, roughness = 0.6, metalness = 0.1): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function glow(color: number, intensity = 1.6): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.4 });
}

function additive(color: number, opacity: number, map?: THREE.Texture): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    map,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function box(w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  return mesh;
}

function cyl(rt: number, rb: number, h: number, m: THREE.Material, x: number, y: number, z: number, seg = 16): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  mesh.position.set(x, y, z);
  return mesh;
}

function gearGeometry(r: number, teeth: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const inner = r * 0.86;
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i += 1) {
    const a = i * step;
    const pts: [number, number][] = [
      [inner, a],
      [r, a + step * 0.18],
      [r, a + step * 0.42],
      [inner, a + step * 0.6],
    ];
    pts.forEach(([rad, ang], k) => {
      const x = Math.cos(ang) * rad;
      const y = Math.sin(ang) * rad;
      if (i === 0 && k === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
  }
  shape.closePath();
  const hub = new THREE.Path();
  hub.absarc(0, 0, r * 0.18, 0, Math.PI * 2, true);
  shape.holes.push(hub);
  for (let i = 0; i < 4; i += 1) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const h = new THREE.Path();
    h.absarc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.17, 0, Math.PI * 2, true);
    shape.holes.push(h);
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function addProxy(
  b: Build,
  size: [number, number, number],
  pos: [number, number, number],
  label: string,
  use: () => void,
): void {
  const hit = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(...pos);
  b.group.add(hit);
  b.interactives.push({ hit, label, use });
}

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ───────────────────────────── 展間（Booth）專屬結構 ───────────────────────────── */

/** 第 1 章「藏」報社印刷室：晾紙繩、鉛字盤牆、工業錐形吊燈。 */
function boothPrinting(o: BoothOpts, b: Build): void {
  const g = b.group;
  for (const z of [2.0, 2.75]) {
    g.add(box(6.0, 0.012, 0.012, std(0x1c1c1c), 0, 3.2, z));
    for (let i = 0; i < 9; i += 1) {
      const pivot = new THREE.Group();
      pivot.position.set(-2.5 + i * 0.62, 3.2, z);
      const sheet = new THREE.Mesh(
        new THREE.PlaneGeometry(0.34, 0.46),
        new THREE.MeshStandardMaterial({ color: 0xf1e8d2, roughness: 0.95, side: THREE.DoubleSide }),
      );
      sheet.position.y = -0.24;
      pivot.add(sheet);
      g.add(pivot);
      b.anims.push((t) => {
        pivot.rotation.z = Math.sin(t * 0.8 + i * 0.9 + z) * 0.06;
      });
    }
  }
  const tex = canvasTexture(512, 384, (ctx) => {
    ctx.fillStyle = '#1d1712';
    ctx.fillRect(0, 0, 512, 384);
    const r = seeded(11);
    for (let y = 0; y < 8; y += 1) {
      for (let x = 0; x < 12; x += 1) {
        const px = 8 + x * 41.5;
        const py = 8 + y * 46.5;
        ctx.fillStyle = '#0e0b08';
        ctx.fillRect(px, py, 38, 43);
        ctx.fillStyle = '#4a3a24';
        ctx.fillRect(px + 2, py + 2, 34, 4);
        ctx.fillStyle = '#9d8454';
        for (let k = 0; k < 7; k += 1) ctx.fillRect(px + 5 + k * 4.3, py + 12 + r() * 14, 2.5, 24);
      }
    }
  });
  b.textures.push(tex);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.9), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
  wall.rotation.y = Math.PI / 2;
  wall.position.set(-3.06, 1.75, -1.6);
  g.add(wall);
  g.add(box(2.7, 0.06, 0.1, std(o.accent, 0.4, 0.6), -3.04, 2.74, -1.6));
  for (const x of [-1.7, 0, 1.7]) {
    g.add(cyl(0.008, 0.008, 0.45, std(0x111111), x, 3.12, -0.7, 6));
    const shade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.34, 0.27, 20, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x1f4a3a, roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide }),
    );
    shade.position.set(x, 2.78, -0.7);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), glow(0xffd58a, 2.2));
    bulb.position.set(x, 2.7, -0.7);
    g.add(shade, bulb);
  }

  const iron = std(0x23262c, 0.5, 0.75);
  const press = new THREE.Group();
  press.position.set(2.2, 0, 2.3);
  press.add(box(0.9, 0.7, 0.6, iron, 0, 0.35, 0));
  press.add(box(0.08, 0.7, 0.08, iron, -0.4, 1.05, -0.2), box(0.08, 0.7, 0.08, iron, 0.4, 1.05, -0.2));
  const platen = box(0.7, 0.07, 0.5, std(o.accent, 0.4, 0.7), 0, 0.95, 0.05);
  press.add(platen);
  const leverPivot = new THREE.Group();
  leverPivot.position.set(0.48, 1.2, -0.2);
  leverPivot.add(box(0.8, 0.05, 0.05, iron, 0.4, 0, 0));
  leverPivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), std(0x6b4a22, 0.5, 0.3)));
  leverPivot.children[1].position.set(0.8, 0, 0);
  press.add(leverPivot);
  const sheetTex = canvasTexture(128, 160, (ctx) => {
    ctx.fillStyle = '#f1e8d2';
    ctx.fillRect(0, 0, 128, 160);
    ctx.fillStyle = '#1b1610';
    for (let i = 0; i < 9; i += 1) ctx.fillRect(14, 18 + i * 14, 70 + ((i * 37) % 40), 5);
  });
  b.textures.push(sheetTex);
  const printed = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.44), new THREE.MeshStandardMaterial({ map: sheetTex, roughness: 0.9, side: THREE.DoubleSide }));
  printed.rotation.x = -Math.PI / 2;
  printed.position.set(0, 0.72, 0.1);
  printed.visible = false;
  press.add(printed);
  g.add(press);
  let pressAt = -10;
  b.anims.push(() => {
    const p = (b.now - pressAt) / 1.3;
    if (p < 0 || p > 1) {
      if (p > 1) leverPivot.rotation.z = 0;
      return;
    }
    const s = Math.sin(p * Math.PI);
    leverPivot.rotation.z = -s * 0.9;
    platen.position.y = 0.95 - s * 0.2;
    printed.visible = p > 0.45;
    printed.position.z = 0.1 + Math.max(0, p - 0.45) * 0.9;
  });
  addProxy(b, [1.3, 1.6, 0.9], [2.4, 0.8, 2.3], '拉動手壓印刷機拉桿', () => {
    pressAt = b.now;
    sfx.keycapPress();
  });
}

/** 第 2 章「移」古羅馬碑廊：凹槽壁柱、藻井天花、火盆。 */
function boothRoman(o: BoothOpts, b: Build): void {
  const g = b.group;
  const stone = std(0xcbbfa3, 0.78, 0.03);
  const placements: [number, number][] = [
    [-2.98, -2.6],
    [-2.98, -1.5],
    [-2.98, -0.4],
    [2.98, 2.0],
    [2.98, 2.8],
  ];
  for (const [x, z] of placements) {
    g.add(cyl(0.17, 0.2, 2.9, stone, x, 1.55, z, 18));
    g.add(box(0.5, 0.14, 0.5, stone, x, 3.2, z));
    g.add(box(0.5, 0.14, 0.5, stone, x, 0.1, z));
    g.add(box(0.42, 0.05, 0.42, std(o.accent, 0.4, 0.6), x, 3.12, z));
  }
  for (const x of [-2, 0, 2]) {
    for (const z of [-2, 0, 2]) {
      g.add(box(1.5, 0.1, 1.5, std(0x6f6552, 0.9), x, 3.27, z));
      g.add(box(1.2, 0.04, 1.2, std(0x2d2820, 0.95), x, 3.22, z));
    }
  }
  for (const [x, z] of [[-2.6, 2.6], [2.6, 2.6]] as [number, number][]) {
    g.add(cyl(0.05, 0.1, 0.8, std(0x6b4a22, 0.45, 0.7), x, 0.4, z, 10));
    const bowl = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x8a5e24, roughness: 0.4, metalness: 0.75, side: THREE.DoubleSide }),
    );
    bowl.position.set(x, 0.85, z);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.46, 10), glow(0xff9a3c, 2.6));
    flame.position.set(x, 1.1, z);
    g.add(bowl, flame);
    let lit = true;
    let level = 1;
    b.anims.push((t, dt) => {
      level += ((lit ? 1 : 0) - level) * Math.min(1, dt * 6);
      const f = 1 + Math.sin(t * 11 + x) * 0.12 + Math.sin(t * 17.3 + z) * 0.08;
      flame.visible = level > 0.03;
      flame.scale.set(level / f, level * f + 0.001, level / f);
    });
    addProxy(b, [0.7, 1.4, 0.7], [x, 0.7, z], '點燃／熄滅火盆', () => {
      lit = !lit;
      sfx.click();
    });
  }
}

/** 第 3 章「換」羊皮紙抄經室：尖拱肋穹頂、卷軸架、燭環吊燈。 */
function boothScriptorium(o: BoothOpts, b: Build): void {
  const g = b.group;
  const ribMat = std(0x6a5439, 0.8, 0.05);
  for (const x of [-2.7, -2.1, 2.1, 2.7]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.06, 8, 40, Math.PI), ribMat);
    rib.rotation.y = Math.PI / 2;
    rib.position.set(x, 0.12, 0);
    g.add(rib);
  }
  for (const z of [-1.5, 0, 1.5]) {
    g.add(box(6.1, 0.07, 0.07, ribMat, 0, 3.27, z));
  }
  const shelf = std(0x3b2c1b, 0.85);
  const scroll = std(0xd8c8a0, 0.9);
  for (let row = 0; row < 5; row += 1) {
    const y = 0.7 + row * 0.42;
    g.add(box(0.34, 0.04, 2.6, shelf, -2.9, y, -1.6));
    for (let col = 0; col < 9; col += 1) {
      const s = cyl(0.07, 0.07, 0.3, scroll, -2.88, y + 0.1, -2.7 + col * 0.27, 10);
      s.rotation.x = Math.PI / 2;
      g.add(s);
    }
  }
  const chand = new THREE.Group();
  chand.position.set(0, 2.55, 2.0);
  chand.add(new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.025, 8, 28), std(0x8a6a2c, 0.4, 0.8)));
  chand.children[0].rotation.x = Math.PI / 2;
  for (const dx of [-0.5, 0.5]) chand.add(cyl(0.006, 0.006, 0.8, std(0x777777), dx * 0.7, 0.4, 0, 6));
  const flames: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    chand.add(cyl(0.025, 0.025, 0.14, std(0xeee3c0, 0.8), Math.cos(a) * 0.5, 0.07, Math.sin(a) * 0.5, 8));
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), glow(0xffc067, 3));
    fl.scale.y = 1.7;
    fl.position.set(Math.cos(a) * 0.5, 0.18, Math.sin(a) * 0.5);
    chand.add(fl);
    flames.push(fl);
  }
  g.add(chand);
  b.anims.push((t) => {
    flames.forEach((f, i) => {
      f.scale.y = 1.7 + Math.sin(t * 9 + i * 1.7) * 0.25;
    });
    chand.rotation.y = t * 0.1;
  });

  const wood = std(0x4a3722, 0.8);
  const lectern = new THREE.Group();
  lectern.position.set(-2.2, 0, 2.4);
  lectern.add(cyl(0.07, 0.12, 1.0, wood, 0, 0.5, 0, 10));
  const desk = new THREE.Group();
  desk.position.y = 1.05;
  desk.rotation.x = -0.45;
  desk.add(box(0.8, 0.05, 0.6, wood, 0, 0, 0));
  const pageTex = canvasTexture(128, 160, (ctx) => {
    ctx.fillStyle = '#e7dcb8';
    ctx.fillRect(0, 0, 128, 160);
    ctx.fillStyle = '#3a2a16';
    for (let i = 0; i < 10; i += 1) ctx.fillRect(12, 14 + i * 14, 60 + ((i * 53) % 44), 3);
    ctx.fillStyle = '#9a2f2a';
    ctx.fillRect(12, 12, 18, 18);
  });
  b.textures.push(pageTex);
  const pageMat = new THREE.MeshStandardMaterial({ map: pageTex, roughness: 0.92, side: THREE.DoubleSide });
  for (const sx of [-1, 1]) {
    const pg = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.46), pageMat);
    pg.rotation.x = -Math.PI / 2;
    pg.position.set(sx * 0.18, 0.04, 0);
    desk.add(pg);
  }
  const flipPivot = new THREE.Group();
  flipPivot.position.set(0, 0.05, 0);
  const flipPage = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.46), pageMat);
  flipPage.rotation.x = -Math.PI / 2;
  flipPage.position.x = 0.18;
  flipPivot.add(flipPage);
  desk.add(flipPivot);
  lectern.add(desk);
  g.add(lectern);
  let target = 0;
  let angle = 0;
  b.anims.push((_t, dt) => {
    angle += (target - angle) * Math.min(1, dt * 5);
    flipPivot.rotation.z = angle * Math.PI;
    flipPage.position.y = Math.sin(angle * Math.PI) * 0.03;
  });
  addProxy(b, [1.0, 1.4, 0.9], [-2.2, 0.8, 2.4], '翻動手抄本', () => {
    target = target === 0 ? 1 : 0;
    sfx.click();
  });
  void o;
}

/** 第 4 章「織」精密鐘錶室：咬合齒輪牆、擺錘、黃銅管線。 */
function boothClockwork(o: BoothOpts, b: Build): void {
  const g = b.group;
  const brass = new THREE.MeshStandardMaterial({ color: 0xc89a3c, roughness: 0.32, metalness: 0.9 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8e96a3, roughness: 0.38, metalness: 0.85 });
  let boostEnd = -1;
  const boost = () => Math.max(0, (boostEnd - b.now) / 3);
  const addGear = (x: number, y: number, z: number, r: number, teeth: number, dir: number, mat: THREE.Material) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    pivot.rotation.y = Math.PI / 2;
    const m = new THREE.Mesh(gearGeometry(r, teeth, 0.08), mat);
    pivot.add(m);
    g.add(pivot);
    let ang = 0;
    b.anims.push((_t, dt) => {
      if (!b.reduced) ang += dt * 0.35 * dir * (12 / teeth) * (1 + 6 * boost());
      m.rotation.z = ang;
    });
  };
  addGear(-3.0, 1.9, -1.9, 0.9, 24, 1, brass);
  addGear(-3.0, 1.9 + 0.9 + 0.43, -1.9 + 0.35, 0.45, 12, -1, steel);
  addGear(-3.0, 1.1, -0.75, 0.5, 14, -1, steel);
  addGear(3.0, 2.2, 2.35, 0.65, 18, 1, brass);
  const pendulum = new THREE.Group();
  pendulum.position.set(2.2, 3.3, 2.2);
  pendulum.add(cyl(0.012, 0.012, 1.7, steel, 0, -0.85, 0, 8));
  const bob = cyl(0.2, 0.2, 0.06, brass, 0, -1.72, 0, 28);
  bob.rotation.x = Math.PI / 2;
  pendulum.add(bob);
  g.add(pendulum);
  b.anims.push((t) => {
    pendulum.rotation.z = Math.sin(t * 1.9) * (0.32 + 0.5 * boost());
  });
  addProxy(b, [0.8, 2.0, 0.8], [2.2, 2.3, 2.2], '推動擺錘', () => {
    boostEnd = b.now + 3;
    sfx.clockChime();
  });
  for (const x of [-2.7, 2.7]) {
    const pipe = cyl(0.06, 0.06, 6.0, brass, x, 3.1, 0, 12);
    pipe.rotation.x = Math.PI / 2;
    g.add(pipe);
    for (const z of [-2.2, 0, 2.2]) {
      const ring = cyl(0.09, 0.09, 0.08, std(o.accent, 0.35, 0.8), x, 3.1, z, 14);
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
    }
  }
}

/** 第 5 章「鑰」地下黃金總庫：保險箱牆、鋼格柵天花、旋轉警示燈。 */
function boothVault(o: BoothOpts, b: Build): void {
  const g = b.group;
  const cols = 5;
  const rows = 6;
  const boxes = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.1, 0.34, 0.46),
    new THREE.MeshStandardMaterial({ color: 0x59606b, roughness: 0.38, metalness: 0.85 }),
    cols * rows,
  );
  const locks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.035, 0.035, 0.04, 12),
    glow(o.accent, 0.9),
    cols * rows,
  );
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2));
  let n = 0;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const y = 0.55 + r * 0.4;
      const z = -2.75 + c * 0.52;
      m.compose(new THREE.Vector3(-3.0, y, z), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1));
      boxes.setMatrixAt(n, m);
      m.compose(new THREE.Vector3(-2.94, y, z + 0.1), q, new THREE.Vector3(1, 1, 1));
      locks.setMatrixAt(n, m);
      n += 1;
    }
  }
  g.add(boxes, locks);
  const bars = std(0x2a2f38, 0.5, 0.8);
  for (let i = -5; i <= 5; i += 1) {
    g.add(box(0.05, 0.08, 6.2, bars, i * 0.55, 3.24, 0));
    g.add(box(6.2, 0.08, 0.05, bars, 0, 3.2, i * 0.55));
  }
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe3b23c, roughness: 0.22, metalness: 1, emissive: 0x6b4a08, emissiveIntensity: 0.6 });
  const drawerCells: [number, number][] = [[4, 1], [2, 3], [5, 4]];
  for (const [r, c] of drawerCells) {
    const y = 0.55 + r * 0.4;
    const z = -2.75 + c * 0.52;
    const drawer = new THREE.Group();
    drawer.position.set(-2.9, y, z);
    drawer.add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.42), new THREE.MeshStandardMaterial({ color: 0x7b828d, roughness: 0.3, metalness: 0.9 })));
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.07, 0.3), goldMat);
    bar.position.set(0.12, 0.05, 0);
    bar.visible = false;
    drawer.add(bar);
    g.add(drawer);
    let open = false;
    let amount = 0;
    b.anims.push((_t, dt) => {
      amount += ((open ? 1 : 0) - amount) * Math.min(1, dt * 6);
      drawer.position.x = -2.9 + amount * 0.3;
      bar.visible = amount > 0.4;
    });
    addProxy(b, [0.6, 0.36, 0.48], [-2.75, y, z], '拉開保險箱抽屜', () => {
      open = !open;
      sfx.doorSlideOpen();
    });
  }
  const beacon = new THREE.Group();
  beacon.position.set(2.85, 2.7, 2.5);
  beacon.add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 12), glow(0xff3b30, 2.4)));
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.8, 20, 1, true), additive(0xff3b30, 0.1));
  beam.rotation.z = Math.PI / 2;
  beam.position.x = -0.9;
  beacon.add(beam);
  g.add(beacon);
  b.anims.push((t) => {
    beacon.rotation.y = t * 2.4;
  });
}

/** 第 6 章「星」天文密碼觀象台：星空穹頂與星座連線、渾儀、望遠鏡、月光天縫。 */
function boothObservatory(o: BoothOpts, b: Build): void {
  const g = b.group;
  const r = seeded(66);
  const stars: number[] = [];
  const lines: number[] = [];
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 220; i += 1) {
    const p = new THREE.Vector3((r() - 0.5) * 6, 3.3, (r() - 0.5) * 6);
    pts.push(p);
    stars.push(p.x, p.y - 0.02, p.z);
  }
  for (let i = 0; i < 26; i += 1) {
    const a = pts[Math.floor(r() * pts.length)];
    const nearest = pts
      .filter((p) => p !== a && p.distanceTo(a) < 1.1)
      .sort((p, q) => p.distanceTo(a) - q.distanceTo(a))[0];
    if (nearest) lines.push(a.x, a.y - 0.02, a.z, nearest.x, nearest.y - 0.02, nearest.z);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xcfe0ff, size: 0.022, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  g.add(new THREE.Points(sg, starMat));
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  const lineMat = new THREE.LineBasicMaterial({ color: o.accent, transparent: true, opacity: 0.5 });
  g.add(new THREE.LineSegments(lg, lineMat));
  const slitMat = additive(0xaecbff, 0.45);
  const slit = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 6), slitMat);
  slit.rotation.x = Math.PI / 2;
  slit.position.set(0.5, 3.33, 0);
  g.add(slit);
  const armillary = new THREE.Group();
  armillary.position.set(-2.4, 1.25, 2.4);
  armillary.add(cyl(0.03, 0.06, 1.0, std(0x3b3f4d, 0.5, 0.7), 0, -0.6, 0, 10));
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i += 1) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28 + i * 0.07, 0.012, 8, 40), std(0xd9b45a, 0.3, 0.85));
    ring.rotation.set(i * 0.9, i * 0.5, 0);
    armillary.add(ring);
    rings.push(ring);
  }
  armillary.add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 12), glow(o.accent, 1.4)));
  g.add(armillary);
  let reveal = false;
  let rv = 0;
  let spin = 0;
  b.anims.push((t, dt) => {
    rv += ((reveal ? 1 : 0) - rv) * Math.min(1, dt * 3);
    if (!b.reduced) spin += dt * (1 + 5 * rv);
    lineMat.opacity = 0.5 + 0.5 * rv;
    slitMat.opacity = 0.45 + 0.4 * rv;
    starMat.size = 0.022 + 0.02 * rv * (0.7 + 0.3 * Math.sin(t * 6));
    rings.forEach((rg, i) => {
      rg.rotation.y = spin * (0.4 + i * 0.22);
      rg.rotation.x = i * 0.9 + spin * 0.12 * (i + 1);
    });
  });
  const useReveal = () => {
    reveal = !reveal;
    sfx.statusLampGreen();
  };
  addProxy(b, [0.9, 1.8, 0.9], [-2.4, 0.9, 2.4], '觀測星象：點亮星座連線', useReveal);
  addProxy(b, [1.0, 1.9, 1.0], [2.5, 0.95, 2.4], '觀測星象：點亮星座連線', useReveal);
  const scope = new THREE.Group();
  scope.position.set(2.5, 0, 2.4);
  for (const a of [0, 2.1, 4.2]) {
    const leg = cyl(0.02, 0.02, 1.2, std(0x30343f, 0.5, 0.6), Math.cos(a) * 0.22, 0.58, Math.sin(a) * 0.22, 6);
    leg.rotation.set(Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18);
    scope.add(leg);
  }
  const tube = cyl(0.09, 0.07, 1.3, std(0xdad4c4, 0.35, 0.5), 0, 1.35, 0, 18);
  tube.rotation.z = -0.9;
  scope.add(tube);
  g.add(scope);
}

/** 第 7 章「電」冷戰電傳截聽室：閃爍機櫃、日光燈管、穿孔紙帶。 */
function boothTeletype(o: BoothOpts, b: Build): void {
  const g = b.group;
  const rackMat = std(0x232831, 0.55, 0.6);
  const ledCount = 3 * 14 * 4;
  const leds = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.035, 0.035), new THREE.MeshBasicMaterial({ color: 0xffffff }), ledCount);
  const m = new THREE.Matrix4();
  const colors = [0x39ff7a, 0xffb02e, 0xff4040, 0x4dc3ff];
  let n = 0;
  for (const z of [-2.4, -1.5, -0.6]) {
    g.add(box(0.7, 2.3, 0.74, rackMat, -2.75, 1.15, z));
    for (let row = 0; row < 14; row += 1) {
      for (let k = 0; k < 4; k += 1) {
        m.makeTranslation(-2.39, 0.35 + row * 0.14, z - 0.27 + k * 0.18);
        leds.setMatrixAt(n, m);
        leds.setColorAt(n, new THREE.Color(colors[(row + k) % 4]));
        n += 1;
      }
    }
  }
  g.add(leds);
  const rnd = seeded(7);
  let last = -1;
  let burstEnd = -1;
  const bursting = () => b.now < burstEnd;
  b.anims.push((t) => {
    if (t - last < (bursting() ? 0.06 : 0.18) || !leds.instanceColor) return;
    last = t;
    const c = new THREE.Color();
    for (let i = 0; i < ledCount; i += 1) {
      const on = rnd() > (bursting() ? 0.05 : 0.35);
      c.setHex(colors[i % 4]).multiplyScalar(on ? (bursting() ? 2.2 : 1.6) : 0.12);
      leds.setColorAt(i, c);
    }
    leds.instanceColor.needsUpdate = true;
  });
  addProxy(b, [1.0, 2.4, 2.6], [-2.7, 1.2, -1.5], '啟動電傳截聽', () => {
    burstEnd = b.now + 3.5;
    sfx.keycapPress();
  });
  const tubeMats: THREE.MeshStandardMaterial[] = [];
  for (const x of [-1.6, 0, 1.6]) {
    const mat = glow(0xdff3ff, 2.0);
    tubeMats.push(mat);
    g.add(box(0.12, 0.05, 5.0, mat, x, 3.28, 0));
  }
  b.anims.push((t) => {
    tubeMats[1].emissiveIntensity = 2.0 * (Math.sin(t * 31) > -0.9 ? 1 : 0.2) * (0.85 + 0.15 * Math.sin(t * 3));
    tubeMats[0].emissiveIntensity = bursting() ? 3.4 : 2.0;
    tubeMats[2].emissiveIntensity = bursting() ? 3.4 : 2.0;
  });
  const tex = canvasTexture(64, 512, (ctx) => {
    ctx.fillStyle = '#e8dfc4';
    ctx.fillRect(0, 0, 64, 512);
    const r = seeded(3);
    ctx.fillStyle = '#2b2418';
    for (let y = 6; y < 512; y += 12) {
      ctx.beginPath();
      ctx.arc(32, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
      for (const x of [10, 20, 44, 54]) {
        if (r() > 0.5) {
          ctx.beginPath();
          ctx.arc(x, y, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  });
  tex.wrapT = THREE.RepeatWrapping;
  b.textures.push(tex);
  b.anims.push((_t, dt) => {
    if (bursting() && !b.reduced) tex.offset.y -= dt * 1.6;
  });
  const tape = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 1.8), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide }));
  const tapePivot = new THREE.Group();
  tapePivot.position.set(2.2, 3.3, 2.3);
  tape.position.y = -0.9;
  tapePivot.add(tape);
  g.add(tapePivot);
  b.anims.push((t) => {
    tapePivot.rotation.x = Math.sin(t * 0.9) * 0.08;
    tapePivot.rotation.z = Math.sin(t * 0.6 + 1) * 0.05;
  });
  g.add(box(6.0, 0.06, 0.34, std(o.accent, 0.5, 0.6), 0, 3.0, 2.9));
}

/** 第 8 章「量」量子光學密碼密室：交錯雷射、環繞光球、玻璃光柱。 */
function boothQuantum(o: BoothOpts, b: Build): void {
  const g = b.group;
  const laserMats: THREE.MeshBasicMaterial[] = [];
  const laser = (len: number, color: number, x: number, y: number, z: number, rotY: number, rotZ: number) => {
    const mat = additive(color, 0.55);
    laserMats.push(mat);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 6), mat);
    mesh.rotation.set(0, rotY, rotZ);
    mesh.position.set(x, y, z);
    g.add(mesh);
  };
  laser(6.2, 0x2fd0ff, 0, 3.05, 1.2, 0, Math.PI / 2);
  laser(6.2, 0xff4fd8, 0, 2.85, 2.1, 0, Math.PI / 2 + 0.06);
  laser(6.2, 0x2fd0ff, 1.2, 3.1, 0, Math.PI / 2, Math.PI / 2);
  laser(6.2, 0xff4fd8, -1.3, 2.9, 0, Math.PI / 2, Math.PI / 2 - 0.05);
  laser(7.0, 0x9a7bff, 0, 3.0, 0, Math.PI / 4, Math.PI / 2);
  let collapseAt = -10;
  const flash = () => {
    const d = b.now - collapseAt;
    return d > 0.5 && d < 1.1 ? 1 - Math.abs(d - 0.75) / 0.35 : 0;
  };
  b.anims.push((t) => {
    const f = Math.max(0, flash());
    laserMats.forEach((mat, i) => {
      mat.opacity = Math.min(1, 0.4 + 0.25 * Math.sin(t * 2.2 + i * 1.3) + 0.5 * f);
    });
  });
  const orbitCenter = new THREE.Group();
  orbitCenter.position.set(0, 2.7, 1.9);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.008, 6, 48), additive(0x7fd8ff, 0.5));
  ring.rotation.x = Math.PI / 2;
  orbitCenter.add(ring, new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), glow(0x7fd8ff, 2.4)));
  const orbs: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i += 1) {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), glow(i === 1 ? 0xff4fd8 : 0x2fd0ff, 3));
    orbitCenter.add(orb);
    orbs.push(orb);
  }
  g.add(orbitCenter);
  b.anims.push((t) => {
    const d = b.now - collapseAt;
    const radius = d < 0 || d > 1.6 ? 1 : d < 0.5 ? 1 - d / 0.5 : d < 0.7 ? 0 : (d - 0.7) / 0.9;
    orbs.forEach((orb, i) => {
      const a = t * (0.9 + i * 0.35) + (i * Math.PI * 2) / 3;
      orb.position.set(Math.cos(a) * 0.62 * radius, Math.sin(a * 1.3) * 0.12 * radius, Math.sin(a) * 0.62 * radius);
    });
    orbitCenter.scale.setScalar(1 + 0.35 * Math.max(0, flash()));
  });
  addProxy(b, [1.6, 1.4, 1.6], [0, 2.6, 1.9], '測量光球：使其坍縮', () => {
    collapseAt = b.now;
    sfx.ok();
  });
  for (const [x, z] of [[-2.85, 2.85], [2.85, 2.85], [-2.85, -2.85]] as [number, number][]) {
    const tube = cyl(0.13, 0.13, 3.1, new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.3 }), x, 1.55, z, 18);
    const core = cyl(0.025, 0.025, 3.0, glow(o.accent, 2.2), x, 1.55, z, 8);
    g.add(tube, core);
  }
}

/** 第 9 章「幻」全息暗房：全息網格地面、懸浮線框體、掃描線。 */
function boothHologram(o: BoothOpts, b: Build): void {
  const g = b.group;
  const gridTex = canvasTexture(256, 256, (ctx) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 8; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 32, 0);
      ctx.lineTo(i * 32, 256);
      ctx.moveTo(0, i * 32);
      ctx.lineTo(256, i * 32);
      ctx.stroke();
    }
  });
  b.textures.push(gridTex);
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 6.1), additive(0x35e0ff, 0.38, gridTex));
  grid.rotation.x = -Math.PI / 2;
  grid.position.y = 0.014;
  g.add(grid);
  const shapes: { mesh: THREE.Mesh; base: number; speed: number }[] = [];
  const spots: [number, number, number, number][] = [
    [-2.4, 2.0, 2.3, 0x35e0ff],
    [2.4, 2.2, 2.3, 0xff5bd6],
    [-2.5, 1.6, -1.4, 0xa58bff],
    [0, 2.95, 1.9, 0x35e0ff],
  ];
  const makeGeometry = (mode: number, r: number): THREE.BufferGeometry => {
    switch (mode) {
      case 1:
        return new THREE.OctahedronGeometry(r * 1.1, 0);
      case 2:
        return new THREE.TorusKnotGeometry(r * 0.75, 0.07, 56, 8);
      case 3:
        return new THREE.DodecahedronGeometry(r, 0);
      default:
        return new THREE.IcosahedronGeometry(r, 1);
    }
  };
  let holoMode = 0;
  let pop = 0;
  spots.forEach(([x, y, z, color], i) => {
    const mesh = new THREE.Mesh(makeGeometry(0, 0.3 - i * 0.02), new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    mesh.position.set(x, y, z);
    g.add(mesh);
    shapes.push({ mesh, base: y, speed: 0.5 + i * 0.17 });
    addProxy(b, [0.8, 0.8, 0.8], [x, y, z], '切換全息投影形體', () => {
      holoMode = (holoMode + 1) % 4;
      shapes.forEach((s, k) => {
        s.mesh.geometry.dispose();
        s.mesh.geometry = makeGeometry(holoMode, 0.3 - k * 0.02);
      });
      pop = 1;
      sfx.click();
    });
  });
  const scan = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.05), additive(o.accent, 0.5));
  scan.position.set(0, 1.5, -3.0);
  g.add(scan);
  b.anims.push((t) => {
    pop = Math.max(0, pop - 0.03);
    shapes.forEach((s, i) => {
      s.mesh.rotation.x = t * s.speed;
      s.mesh.rotation.y = t * s.speed * 1.3;
      s.mesh.position.y = s.base + Math.sin(t * 0.9 + i) * 0.08;
      s.mesh.scale.setScalar(1 + 0.6 * pop * pop);
    });
    scan.position.y = 0.3 + ((t * 0.35) % 1) * 2.9;
  });
}

const BOOTH_BUILDERS: Record<number, (o: BoothOpts, b: Build) => void> = {
  1: boothPrinting,
  2: boothRoman,
  3: boothScriptorium,
  4: boothClockwork,
  5: boothVault,
  6: boothObservatory,
  7: boothTeletype,
  8: boothQuantum,
  9: boothHologram,
};

/** 以展間中心為原點（x、z 範圍 ±3.1，地面 y=0）的章節專屬結構，呼叫端需把 group 移到該展間的 cx。 */
export function buildBoothArchitecture(chapter: number, opts: BoothOpts): ChapterArch {
  const build: Build = { group: new THREE.Group(), anims: [], textures: [], interactives: [], now: 0, reduced: false };
  BOOTH_BUILDERS[chapter]?.(opts, build);
  let last = 0;
  return {
    group: build.group,
    textures: build.textures,
    interactives: build.interactives,
    update(elapsed, reduced) {
      const dt = Math.min(0.1, Math.max(0, elapsed - last));
      last = elapsed;
      build.now = elapsed;
      build.reduced = reduced;
      for (const a of build.anims) a(reduced ? 0 : elapsed, dt);
    },
  };
}

/* ───────────────────────────── 大展廳（Hall）專屬地標 ───────────────────────────── */

export interface HallArchOpts {
  centerX: number;
  floorY: number;
  ceilY: number;
  zNear: number;
  zFar: number;
  accent: number;
  wall: number;
}

function hallPrinting(o: HallArchOpts, b: Build, z: number): void {
  const g = b.group;
  const iron = std(0x23262c, 0.5, 0.75);
  for (const dx of [-9, 0, 9]) {
    const x = o.centerX + dx;
    g.add(box(2.4, 0.9, 1.4, iron, x, o.floorY + 0.45, z));
    g.add(box(0.3, 2.0, 1.2, iron, x - 1.0, o.floorY + 1.6, z));
    g.add(box(0.3, 2.0, 1.2, iron, x + 1.0, o.floorY + 1.6, z));
    g.add(box(2.3, 0.3, 1.2, iron, x, o.floorY + 2.7, z));
    g.add(box(1.4, 0.35, 1.0, std(0xf0e7cf, 0.95), x, o.floorY + 1.05, z + 0.1));
    const wheel = new THREE.Group();
    wheel.position.set(x + 1.3, o.floorY + 1.7, z);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.07, 8, 32), std(o.accent, 0.4, 0.8));
    wheel.add(rim);
    for (let i = 0; i < 6; i += 1) {
      const spoke = box(0.06, 1.5, 0.06, iron, 0, 0, 0);
      spoke.rotation.z = (i * Math.PI) / 3;
      wheel.add(spoke);
    }
    const spin = new THREE.Group();
    spin.position.copy(wheel.position);
    spin.rotation.y = Math.PI / 2;
    wheel.position.set(0, 0, 0);
    spin.add(wheel);
    g.add(spin);
    b.anims.push((t) => {
      wheel.rotation.z = t * 0.9;
    });
  }
}

function hallRoman(o: HallArchOpts, b: Build, z: number): void {
  const g = b.group;
  const stone = std(0xd6cab0, 0.8, 0.03);
  const h = o.ceilY - o.floorY - 0.4;
  const x = o.centerX;
  g.add(box(1.3, h, 1.3, stone, x - 3.3, o.floorY + h / 2, z));
  g.add(box(1.3, h, 1.3, stone, x + 3.3, o.floorY + h / 2, z));
  const arch = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.5, 10, 36, Math.PI), stone);
  arch.position.set(x, o.floorY + h - 1.1, z);
  g.add(arch);
  g.add(box(8.2, 0.4, 1.5, std(o.accent, 0.45, 0.6), x, o.ceilY - 0.2, z));
}

function hallScriptorium(o: HallArchOpts, b: Build, z: number): void {
  const g = b.group;
  const wood = std(0x4a3722, 0.8);
  for (const dx of [-8, -4, 4, 8]) {
    const lectern = new THREE.Group();
    lectern.position.set(o.centerX + dx, o.floorY, z);
    lectern.add(box(0.2, 1.0, 0.2, wood, 0, 0.5, 0));
    const top = box(1.1, 0.06, 0.8, wood, 0, 1.08, 0);
    top.rotation.x = -0.4;
    lectern.add(top);
    const page = box(0.9, 0.02, 0.62, std(0xe7dcb8, 0.9), 0, 1.13, 0.02);
    page.rotation.x = -0.4;
    lectern.add(page);
    g.add(lectern);
  }
  const ring = new THREE.Group();
  ring.position.set(o.centerX, o.ceilY - 1.3, z);
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.05, 8, 40), std(0x8a6a2c, 0.4, 0.8));
  hoop.rotation.x = Math.PI / 2;
  ring.add(hoop);
  const flames: THREE.Mesh[] = [];
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), glow(0xffc067, 3));
    f.scale.y = 1.8;
    f.position.set(Math.cos(a) * 1.5, 0.12, Math.sin(a) * 1.5);
    ring.add(f);
    flames.push(f);
  }
  ring.add(cyl(0.015, 0.015, 1.4, std(0x777777), 0, 0.7, 0, 6));
  g.add(ring);
  b.anims.push((t) => {
    flames.forEach((f, i) => {
      f.scale.y = 1.8 + Math.sin(t * 9 + i) * 0.3;
    });
    ring.rotation.y = t * 0.08;
  });
}

function hallClock(o: HallArchOpts, b: Build, z: number): void {
  const g = b.group;
  const brass = std(0xc89a3c, 0.32, 0.9);
  const h = o.ceilY - o.floorY;
  g.add(box(2.4, h, 1.6, std(0x2e3138, 0.6, 0.4), o.centerX, o.floorY + h / 2, z));
  const face = new THREE.Mesh(new THREE.CircleGeometry(1.0, 48), std(0xeee6cf, 0.6));
  face.rotation.y = Math.PI;
  face.position.set(o.centerX, o.floorY + h * 0.62, z - 0.82);
  g.add(face);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.07, 10, 48), brass);
  rim.position.copy(face.position);
  rim.position.z -= 0.02;
  g.add(rim);
  const makeHand = (len: number, w: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(o.centerX, o.floorY + h * 0.62, z - 0.86);
    const hand = box(w, len, 0.03, std(0x15171c, 0.5, 0.4), 0, len / 2 - 0.1, 0);
    pivot.add(hand);
    g.add(pivot);
    return pivot;
  };
  const minute = makeHand(0.85, 0.05);
  const hour = makeHand(0.55, 0.08);
  const pend = new THREE.Group();
  pend.position.set(o.centerX, o.floorY + h * 0.36, z - 0.86);
  pend.add(cyl(0.015, 0.015, 1.1, brass, 0, -0.55, 0, 6));
  const bob = cyl(0.26, 0.26, 0.06, brass, 0, -1.15, 0, 28);
  bob.rotation.x = Math.PI / 2;
  pend.add(bob);
  g.add(pend);
  b.anims.push((t) => {
    minute.rotation.z = -t * 0.35;
    hour.rotation.z = -t * 0.35 / 12;
    pend.rotation.z = Math.sin(t * 1.7) * 0.3;
  });
}

function hallVault(o: HallArchOpts, b: Build, z: number): void {
  const g = b.group;
  const steel = new THREE.MeshStandardMaterial({ color: 0x6b727d, roughness: 0.3, metalness: 0.92 });
  const door = new THREE.Group();
  door.position.set(o.centerX, o.floorY + 2.1, z);
  const disc = cyl(2.0, 2.0, 0.55, steel, 0, 0, 0, 48);
  disc.rotation.x = Math.PI / 2;
  door.add(disc);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.09, 10, 48), std(o.accent, 0.35, 0.85));
  trim.position.z = -0.3;
  door.add(trim);
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    const bolt = cyl(0.07, 0.07, 0.12, std(0xb0b6c0, 0.3, 0.9), Math.cos(a) * 1.6, Math.sin(a) * 1.6, -0.3, 10);
    bolt.rotation.x = Math.PI / 2;
    door.add(bolt);
  }
  const wheel = new THREE.Group();
  wheel.position.z = -0.4;
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 8, 32), std(o.accent, 0.35, 0.85)));
  for (let i = 0; i < 6; i += 1) {
    const s = box(0.06, 1.1, 0.06, std(o.accent, 0.35, 0.85), 0, 0, 0);
    s.rotation.z = (i * Math.PI) / 3;
    wheel.add(s);
  }
  door.add(wheel);
  g.add(door);
  g.add(box(4.8, 4.4, 0.6, std(0x30343c, 0.6, 0.5), o.centerX, o.floorY + 2.2, z + 0.5));
  const gold = new THREE.MeshStandardMaterial({ color: 0xe3b23c, roughness: 0.22, metalness: 1 });
  for (const sx of [-1, 1]) {
    for (let layer = 0; layer < 4; layer += 1) {
      for (let i = 0; i < 4 - layer; i += 1) {
        g.add(box(0.55, 0.22, 0.28, gold, o.centerX + sx * 4.2 + (i - (3 - layer) / 2) * 0.58, o.floorY + 0.11 + layer * 0.23, z - 1.0));
      }
    }
  }
  b.anims.push((t) => {
    wheel.rotation.z = t * 0.25;
  });
}

function hallObservatory(o: HallArchOpts, b: Build, z: number): void {
  const g = b.group;
  const sphere = new THREE.Group();
  sphere.position.set(o.centerX, o.floorY + 2.2, z);
  const gold = std(0xd9b45a, 0.3, 0.88);
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i += 1) {
    const rg = new THREE.Mesh(new THREE.TorusGeometry(1.0 + i * 0.22, 0.03, 8, 64), gold);
    rg.rotation.set(i * 0.7, i * 0.4, i * 0.2);
    sphere.add(rg);
    rings.push(rg);
  }
  sphere.add(new THREE.Mesh(new THREE.SphereGeometry(0.35, 24, 18), glow(o.accent, 1.6)));
  g.add(sphere);
  g.add(cyl(0.12, 0.3, 1.9, std(0x2b2f3c, 0.5, 0.7), o.centerX, o.floorY + 0.95, z, 14));
  b.anims.push((t) => {
    rings.forEach((rg, i) => {
      rg.rotation.y = t * (0.25 + i * 0.12);
      rg.rotation.x = i * 0.7 + t * 0.08 * (i + 1);
    });
  });
}

function hallTeletype(o: HallArchOpts, b: Build, z: number): void {
  const g = b.group;
  const steel = std(0x9ba3ae, 0.35, 0.8);
  g.add(cyl(0.18, 0.28, 3.0, std(0x2c313a, 0.5, 0.6), o.centerX, o.floorY + 1.5, z, 14));
  const dish = new THREE.Group();
  dish.position.set(o.centerX, o.floorY + 3.1, z);
  const bowl = new THREE.Mesh(
    new THREE.SphereGeometry(1.5, 28, 14, 0, Math.PI * 2, 0, Math.PI / 3.2),
    new THREE.MeshStandardMaterial({ color: 0xc7ced8, roughness: 0.32, metalness: 0.85, side: THREE.DoubleSide }),
  );
  bowl.rotation.x = -Math.PI / 2.6;
  bowl.position.y = 0.6;
  dish.add(bowl);
  const feed = cyl(0.025, 0.025, 1.4, steel, 0, 0.9, 0.55, 6);
  feed.rotation.x = -0.9;
  dish.add(feed, new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), glow(0xff4040, 2.6)));
  dish.children[dish.children.length - 1].position.set(0, 1.45, 1.0);
  g.add(dish);
  b.anims.push((t) => {
    dish.rotation.y = t * 0.3;
  });
}

function hallQuantum(o: HallArchOpts, b: Build, z: number): void {
  const g = b.group;
  const ringGroup = new THREE.Group();
  ringGroup.position.set(o.centerX, o.floorY + 2.6, z);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.12, 12, 64), std(0x1b2740, 0.3, 0.8));
  ringGroup.add(ring);
  ringGroup.add(new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.03, 8, 64), additive(0x5fd4ff, 0.7)));
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.4, 20, 16), glow(0x7fd8ff, 2.8));
  ringGroup.add(core);
  const beads: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i += 1) {
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), glow(i % 2 ? 0xff4fd8 : 0x2fd0ff, 3.2));
    ringGroup.add(bead);
    beads.push(bead);
  }
  g.add(ringGroup);
  b.anims.push((t) => {
    beads.forEach((bead, i) => {
      const a = t * 0.8 + (i / 12) * Math.PI * 2;
      bead.position.set(Math.cos(a) * 2.6, Math.sin(a) * 2.6, 0);
    });
    core.scale.setScalar(1 + Math.sin(t * 2.4) * 0.12);
    ringGroup.rotation.y = Math.sin(t * 0.2) * 0.2;
  });
}

function hallHologram(o: HallArchOpts, b: Build, z: number): void {
  const g = b.group;
  const meshes: THREE.Mesh[] = [];
  const colors = [0x35e0ff, 0xff5bd6, 0xa58bff, 0x35e0ff, 0xff5bd6];
  colors.forEach((color, i) => {
    const m = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.9 + (i % 2) * 0.35, 1),
      new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    m.position.set(o.centerX + (i - 2) * 3.2, o.floorY + 2.0 + (i % 2) * 0.6, z + (i % 3) * 0.8);
    g.add(m);
    meshes.push(m);
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.6), additive(0x35e0ff, 0.07));
  plane.position.set(o.centerX, o.floorY + 2.4, z - 1.2);
  plane.rotation.y = Math.PI;
  g.add(plane);
  b.anims.push((t) => {
    meshes.forEach((m, i) => {
      m.rotation.x = t * (0.25 + i * 0.05);
      m.rotation.y = t * (0.35 + i * 0.04);
      m.position.y = o.floorY + 2.0 + (i % 2) * 0.6 + Math.sin(t * 0.8 + i) * 0.1;
    });
  });
}

const HALL_BUILDERS: Record<number, (o: HallArchOpts, b: Build, z: number) => void> = {
  1: hallPrinting,
  2: hallRoman,
  3: hallScriptorium,
  4: hallClock,
  5: hallVault,
  6: hallObservatory,
  7: hallTeletype,
  8: hallQuantum,
  9: hallHologram,
};

export function buildHallArchitecture(chapter: number, opts: HallArchOpts): ChapterArch {
  const build: Build = { group: new THREE.Group(), anims: [], textures: [], interactives: [], now: 0, reduced: false };
  const z = opts.zNear + (opts.zFar - opts.zNear) * 0.55;
  HALL_BUILDERS[chapter]?.(opts, build, z);
  return {
    group: build.group,
    textures: build.textures,
    interactives: build.interactives,
    update(elapsed, reduced) {
      if (reduced) return;
      for (const a of build.anims) a(elapsed, 0.016);
    },
  };
}
