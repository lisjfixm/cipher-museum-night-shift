// 博物館中央序廳：一座完全空曠的大廳，四周以 9 扇大門通往 9 個展區。
// 只有已開啟的門會亮起傳送光幕並可走入；其餘大門緊閉、紅燈鎖定。

import * as THREE from 'three';
import { getMarbleFloorTexture, getWallPanelTexture } from './textures';

export const HUB = {
  halfW: 14,
  backZ: -20,
  frontZ: 4,
  wallH: 5.8,
  margin: 0.6,
} as const;

export interface HubDoorSpec {
  index: number;
  name: string;
  subtitle: string;
  accent: number;
}

export interface HubDoor {
  index: number;
  spec: HubDoorSpec;
  /** 門在牆面上的中心座標。 */
  x: number;
  z: number;
  /** 指向大廳內側的單位法線。 */
  nx: number;
  nz: number;
  open: boolean;
  progress: number;
  leaves: THREE.Mesh[];
  pips: THREE.Mesh[];
  solvedCount: number;
  lamp: THREE.Mesh;
  lampMat: THREE.MeshBasicMaterial;
  portalMat: THREE.MeshBasicMaterial;
  spillMat: THREE.MeshBasicMaterial;
}

export interface HubRig {
  group: THREE.Group;
  doors: HubDoor[];
  textures: THREE.Texture[];
  setOpen: (index: number, open: boolean, instant?: boolean) => void;
  setProgress: (solvedCounts: number[]) => void;
  update: (dt: number, elapsed: number) => void;
}

const FONT = "'Noto Serif TC','PingFang TC','Microsoft JhengHei',serif";
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];

/** 門的布局：後牆左→右 1,2,3；右牆後→前 4,5,6；左牆後→前 7,8,9。 */
export function hubDoorLayout(): { x: number; z: number; nx: number; nz: number }[] {
  const L: { x: number; z: number; nx: number; nz: number }[] = [];
  for (const x of [-6.4, 0, 6.4]) L.push({ x, z: HUB.backZ, nx: 0, nz: 1 });
  for (const z of [-15.5, -9, -2.5]) L.push({ x: HUB.halfW, z, nx: -1, nz: 0 });
  for (const z of [-15.5, -9, -2.5]) L.push({ x: -HUB.halfW, z, nx: 1, nz: 0 });
  return L;
}

export interface HubWindowBay {
  x: number;
  z: number;
  width: number;
  height: number;
  sillY: number;
}

/** 南牆（z = HUB.frontZ）三聯全景觀景落地玻璃拱窗位置與淨空尺寸。 */
export function hubWindowBays(): HubWindowBay[] {
  return [
    { x: -7.6, z: HUB.frontZ, width: 4.8, height: 4.1, sillY: 0.72 },
    { x: 0, z: HUB.frontZ, width: 4.8, height: 4.1, sillY: 0.72 },
    { x: 7.6, z: HUB.frontZ, width: 4.8, height: 4.1, sillY: 0.72 },
  ];
}

export interface HubCipherMonumentSpec {
  id: string;
  era: string;
  title: string;
  subtitle: string;
  x: number;
  z: number;
}

/** 中央大廳南側露台外圍的古文明密碼史露天紀念碑群（皆位於 z > HUB.frontZ，不佔用大廳內部空間）。 */
export const HUB_FORECOURT_CIPHER_MONUMENTS: readonly HubCipherMonumentSpec[] = [
  {
    id: 'rosetta_stele',
    era: '前196年・古埃及',
    title: '羅塞塔三語碑',
    subtitle: '聖書體・世俗體・希臘文對譯銘文',
    x: -10.2,
    z: 6.4,
  },
  {
    id: 'babylon_cuneiform',
    era: '前1500年・古巴比倫',
    title: '美索不達米亞楔形泥板',
    subtitle: '陶釉秘方泥板與三角形楔刻算記',
    x: -4.8,
    z: 6.4,
  },
  {
    id: 'spartan_scytale',
    era: '前5世紀・古希臘斯巴達',
    title: '萊庫古斯密碼棒羊皮捲',
    subtitle: '木軸徑向螺旋纏繞軍事換位密碼',
    x: 4.8,
    z: 6.4,
  },
  {
    id: 'qin_tiger_tally',
    era: '前221年・中國秦漢',
    title: '陽陵銅虎符與陰符雙璧',
    subtitle: '錯金剖竹合符雙半驗證與軍事密令',
    x: 10.2,
    z: 6.4,
  },
  {
    id: 'polybius_torch_tower',
    era: '前2世紀・古希臘',
    title: '波利比奧斯雙列十炬台',
    subtitle: '5x5 座標行列光學烽火電報矩陣',
    x: -9.4,
    z: 15.6,
  },
  {
    id: 'alberti_sundial',
    era: '1467年・文藝復興',
    title: '阿爾貝蒂雙銅盤密碼日晷',
    subtitle: '同心內外銅盤多表替換密碼之源',
    x: 9.4,
    z: 15.6,
  },
  {
    id: 'giza_ziggurat',
    era: '前2560年・古近東',
    title: '吉薩雙金字塔與烏爾塔廟',
    subtitle: '尼羅河星空神廟與美索不達米亞觀星壇',
    x: -20.5,
    z: 30.5,
  },
  {
    id: 'acropolis_beacon',
    era: '前1184年・地中海古道',
    title: '雅典柱廊與跨海烽火驛站',
    subtitle: '希臘高崖傳火接力與漢代舉烽告急牆',
    x: 20.5,
    z: 30.5,
  },
] as const;

function makeHieroglyphObeliskTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#4f4232');
  grad.addColorStop(0.5, '#3b3124');
  grad.addColorStop(1, '#2a2219');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // 花崗岩顆粒質感
  const r = hubRng(1960);
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = r() > 0.5 ? 'rgba(244, 210, 130, 0.08)' : 'rgba(15, 11, 8, 0.28)';
    ctx.fillRect(r() * 256, r() * 512, 2 + r() * 3, 2 + r() * 3);
  }

  // 三列縱向古埃及王名框（Cartouche）與象形雕刻符號
  const cols = [56, 128, 200];
  cols.forEach((cx, ci) => {
    ctx.strokeStyle = 'rgba(218, 178, 96, 0.42)';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 24, 18, 48, 476);

    // 橢圓王名框
    const cartY = 74 + ci * 136;
    ctx.strokeStyle = 'rgba(246, 208, 120, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(cx - 16, cartY - 38, 32, 76, 14);
    ctx.stroke();

    // 縱向抽象幾何聖書刻紋（荷魯斯之眼、安卡、太陽盤、水波、權杖）
    for (let row = 0; row < 12; row++) {
      const y = 38 + row * 38;
      ctx.strokeStyle = 'rgba(242, 198, 108, 0.68)';
      ctx.fillStyle = 'rgba(242, 198, 108, 0.55)';
      ctx.lineWidth = 2;
      const glyph = (row + ci * 3) % 5;
      if (glyph === 0) {
        // 安卡符號（Ankh）
        ctx.beginPath();
        ctx.arc(cx, y - 5, 5, 0, Math.PI * 2);
        ctx.moveTo(cx, y);
        ctx.lineTo(cx, y + 12);
        ctx.moveTo(cx - 7, y + 4);
        ctx.lineTo(cx + 7, y + 4);
        ctx.stroke();
      } else if (glyph === 1) {
        // 太陽盤與荷魯斯雙翼
        ctx.beginPath();
        ctx.arc(cx, y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx - 12, y - 3);
        ctx.lineTo(cx - 6, y);
        ctx.lineTo(cx - 12, y + 3);
        ctx.moveTo(cx + 12, y - 3);
        ctx.lineTo(cx + 6, y);
        ctx.lineTo(cx + 12, y + 3);
        ctx.stroke();
      } else if (glyph === 2) {
        // 尼羅河三層水波紋
        ctx.beginPath();
        for (let w = -10; w <= 10; w += 5) {
          ctx.lineTo(cx + w, y + (w % 10 === 0 ? -3 : 3));
        }
        ctx.stroke();
      } else if (glyph === 3) {
        // 聖甲蟲/金字塔雙角幾何
        ctx.beginPath();
        ctx.moveTo(cx - 9, y + 6);
        ctx.lineTo(cx, y - 7);
        ctx.lineTo(cx + 9, y + 6);
        ctx.closePath();
        ctx.stroke();
      } else {
        // 葦葉與權杖組合
        ctx.beginPath();
        ctx.moveTo(cx - 6, y + 8);
        ctx.lineTo(cx - 6, y - 8);
        ctx.lineTo(cx - 1, y - 4);
        ctx.moveTo(cx + 5, y - 8);
        ctx.lineTo(cx + 5, y + 8);
        ctx.stroke();
      }
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRosettaForecourtTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1b1d22';
  ctx.fillRect(0, 0, 512, 512);

  // 玄武岩自然石脈與缺角浮雕框
  const r = hubRng(1799);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.22)';
    ctx.fillRect(r() * 512, r() * 512, 3, 2);
  }
  ctx.strokeStyle = 'rgba(224, 186, 108, 0.52)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 476, 476);

  // 上層：聖書體 (Hieroglyphs) — 幾何象形雕紋與王名框
  ctx.fillStyle = 'rgba(244, 212, 134, 0.85)';
  ctx.font = '700 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('I. HIEROGLYPHIC  (PTOLEMY CARTOUCHE)', 256, 46);
  for (let row = 0; row < 4; row++) {
    const y = 68 + row * 24;
    for (let col = 0; col < 11; col++) {
      const x = 48 + col * 38;
      ctx.strokeStyle = 'rgba(240, 206, 128, 0.72)';
      ctx.lineWidth = 1.6;
      if ((row + col) % 4 === 0) {
        ctx.strokeRect(x - 10, y - 7, 20, 14);
      } else if ((row + col) % 4 === 1) {
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.stroke();
      } else if ((row + col) % 4 === 2) {
        ctx.beginPath();
        ctx.moveTo(x - 8, y + 6);
        ctx.lineTo(x, y - 6);
        ctx.lineTo(x + 8, y + 6);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(x - 9, y);
        ctx.lineTo(x + 9, y);
        ctx.moveTo(x, y - 6);
        ctx.lineTo(x, y + 6);
        ctx.stroke();
      }
    }
  }

  // 分隔線
  ctx.strokeStyle = 'rgba(218, 178, 96, 0.45)';
  ctx.beginPath();
  ctx.moveTo(32, 172);
  ctx.lineTo(480, 172);
  ctx.stroke();

  // 中層：世俗體 (Demotic) — 連筆草書條紋
  ctx.fillStyle = 'rgba(220, 188, 120, 0.8)';
  ctx.font = '700 16px sans-serif';
  ctx.fillText('II. DEMOTIC SCRIPT', 256, 196);
  for (let row = 0; row < 5; row++) {
    const y = 216 + row * 21;
    ctx.strokeStyle = 'rgba(228, 198, 134, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(42, y);
    for (let x = 52; x <= 470; x += 14) {
      ctx.lineTo(x, y + (r() - 0.5) * 9);
    }
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(218, 178, 96, 0.45)';
  ctx.beginPath();
  ctx.moveTo(32, 330);
  ctx.lineTo(480, 330);
  ctx.stroke();

  // 下層：古希臘文銘文 (Ancient Greek)
  ctx.fillStyle = 'rgba(244, 212, 134, 0.85)';
  ctx.font = '700 16px sans-serif';
  ctx.fillText('III. ANCIENT GREEK DECREE (196 BC)', 256, 356);
  const greekLines = [
    'ΒΑΣΙΛΕΥΟΝΤΟΣ ΤΟΥ ΝΕΟΥ ΚΑΙ ΠΑΡΑΛΑΒΟΝΤΟΣ',
    'ΤΗΝ ΒΑΣΙΛΕΙΑΝ ΠΑΡΑ ΤΟΥ ΠΑΤΡΟΣ ΚΥΡΙΟΥ',
    'ΠΤΟΛΕΜΑΙΟΥ ΑΙΩΝΟΒΙΟΥ ΗΓΑΠΗΜΕΝΟΥ ΦΘΑ',
    'ΕΠΙΦΑΝΟΥΣ ΕΥΧΑΡΙΣΤΟΥ ΜΗΝΟΣ ΞΑΝΔΙΚΟΥ',
  ];
  ctx.font = '600 13px monospace';
  ctx.fillStyle = 'rgba(242, 224, 172, 0.78)';
  greekLines.forEach((line, idx) => {
    ctx.fillText(line, 256, 386 + idx * 24);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBabylonCuneiformTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#c69a63');
  grad.addColorStop(0.5, '#a87d4b');
  grad.addColorStop(1, '#855f35');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // 烘烤赤陶顆粒
  const r = hubRng(1500);
  for (let i = 0; i < 800; i++) {
    ctx.fillStyle = r() > 0.5 ? 'rgba(255, 232, 190, 0.08)' : 'rgba(42, 24, 10, 0.14)';
    ctx.fillRect(r() * 512, r() * 512, 2 + r() * 3, 2 + r() * 3);
  }

  // 分格書寫線
  ctx.strokeStyle = 'rgba(48, 28, 12, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, 472, 472);
  for (let row = 1; row < 8; row++) {
    ctx.beginPath();
    ctx.moveTo(26, 20 + row * 59);
    ctx.lineTo(486, 20 + row * 59);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(256, 20);
  ctx.lineTo(256, 492);
  ctx.stroke();

  // 三角蘆葦壓痕（Cuneiform Wedges）
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 10; col++) {
      const baseX = 48 + col * 42 + (col >= 5 ? 12 : 0);
      const baseY = 48 + row * 59;
      const mode = Math.floor(r() * 3);
      ctx.fillStyle = 'rgba(38, 20, 8, 0.82)';
      if (mode === 0) {
        // 垂直楔形
        ctx.beginPath();
        ctx.moveTo(baseX - 6, baseY - 12);
        ctx.lineTo(baseX + 6, baseY - 12);
        ctx.lineTo(baseX, baseY + 14);
        ctx.closePath();
        ctx.fill();
      } else if (mode === 1) {
        // 水平雙楔形
        ctx.beginPath();
        ctx.moveTo(baseX - 12, baseY - 7);
        ctx.lineTo(baseX - 12, baseY + 3);
        ctx.lineTo(baseX + 12, baseY - 2);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(baseX - 10, baseY + 4);
        ctx.lineTo(baseX - 10, baseY + 12);
        ctx.lineTo(baseX + 10, baseY + 8);
        ctx.closePath();
        ctx.fill();
      } else {
        // 角鉤楔印
        ctx.beginPath();
        ctx.moveTo(baseX - 10, baseY);
        ctx.lineTo(baseX + 4, baseY - 10);
        ctx.lineTo(baseX + 10, baseY + 10);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTigerTallyTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#362d1c';
  ctx.fillRect(0, 0, 512, 256);

  // 古銅包漿與金絲雙框
  ctx.strokeStyle = '#e5bd64';
  ctx.lineWidth = 4;
  ctx.strokeRect(12, 12, 488, 232);
  ctx.strokeStyle = 'rgba(229, 189, 100, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(22, 22, 468, 212);

  // 錯金篆書：「甲兵之符，右在皇帝，左在陽陵」
  ctx.fillStyle = '#f8d784';
  ctx.font = '700 34px serif';
  ctx.textAlign = 'center';
  ctx.fillText('甲 兵 之 符', 256, 86);
  ctx.font = '700 28px serif';
  ctx.fillText('右 在 皇 帝 ・ 左 在 陽 陵', 256, 146);
  ctx.font = '600 18px monospace';
  ctx.fillStyle = '#d4aa54';
  ctx.fillText('QIN-HAN BRONZE TIGER TALLY (221 BC)', 256, 200);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function hubRng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeHubGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function makeHubMoonTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const r = hubRng(2027);
  const g = ctx.createRadialGradient(110, 108, 10, 128, 128, 124);
  g.addColorStop(0, '#fffdf4');
  g.addColorStop(0.7, '#f5ebd0');
  g.addColorStop(1, '#cbbba0');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 22; i += 1) {
    ctx.fillStyle = `rgba(145,134,118,${0.12 + r() * 0.22})`;
    ctx.beginPath();
    ctx.arc(44 + r() * 168, 44 + r() * 168, 5 + r() * 17, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHubAuroraTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const v = ctx.createLinearGradient(0, 0, 0, 128);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.35, 'rgba(130,210,255,0.58)');
  v.addColorStop(0.7, 'rgba(217,164,65,0.68)');
  v.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 512, 128);
  const r = hubRng(97);
  for (let i = 0; i < 56; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.05 + r() * 0.14})`;
    ctx.fillRect(r() * 512, 14, 3 + r() * 8, 100);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function makeHubFacadeTexture(seed: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const r = hubRng(seed * 3719 + 41);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#121828');
  g.addColorStop(1, '#090d16');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = '#182135';
  for (let x = 8; x < 256; x += 32) ctx.fillRect(x, 0, 4, 512);
  for (let row = 1; row < 23; row += 1) {
    const litBand = r() > 0.25;
    for (let col = 0; col < 8; col += 1) {
      if (litBand && r() > 0.42) {
        ctx.fillStyle = r() > 0.35 ? `rgba(255,216,138,${0.55 + r() * 0.4})` : `rgba(170,210,255,${0.45 + r() * 0.4})`;
      } else {
        ctx.fillStyle = 'rgba(18,26,42,0.75)';
      }
      ctx.fillRect(14 + col * 30, 14 + row * 20, 16, 11);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePlaqueTexture(spec: HubDoorSpec): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 280;
  const ctx = c.getContext('2d')!;
  const col = new THREE.Color(spec.accent);
  const g = ctx.createLinearGradient(0, 0, 0, 280);
  g.addColorStop(0, '#1b1f2a');
  g.addColorStop(1, '#0d1018');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 280);
  ctx.strokeStyle = col.getStyle();
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 1004, 260);
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, 976, 232);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = col.getStyle();
  ctx.font = `700 120px ${FONT}`;
  ctx.fillText(ROMAN[spec.index] ?? String(spec.index), 190, 140);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(350, 52);
  ctx.lineTo(350, 228);
  ctx.stroke();
  ctx.fillStyle = '#f4ead2';
  ctx.font = `700 78px ${FONT}`;
  ctx.fillText(`第${spec.index}章 · ${spec.name}`, 690, 112);
  ctx.fillStyle = 'rgba(244,234,210,0.72)';
  ctx.font = `500 34px ${FONT}`;
  const sub = spec.subtitle.length > 18 ? `${spec.subtitle.slice(0, 18)}…` : spec.subtitle;
  ctx.fillText(sub, 690, 198);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeLeafTexture(spec: HubDoorSpec, mirrored: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 640;
  const ctx = c.getContext('2d')!;
  const col = new THREE.Color(spec.accent);
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#2a2118');
  g.addColorStop(0.5, '#3a2c1d');
  g.addColorStop(1, '#241b13');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 640);
  // 木紋
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  for (let x = 6; x < 256; x += 9) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + Math.sin(x) * 3, 640);
    ctx.stroke();
  }
  // 黃銅嵌板
  ctx.strokeStyle = col.getStyle();
  ctx.lineWidth = 5;
  ctx.strokeRect(22, 30, 212, 250);
  ctx.strokeRect(22, 330, 212, 280);
  ctx.lineWidth = 2;
  ctx.strokeRect(34, 42, 188, 226);
  ctx.strokeRect(34, 342, 188, 256);
  // 半邊徽記（兩扇合起來是完整圓環）
  ctx.save();
  ctx.beginPath();
  ctx.rect(mirrored ? 0 : 128, 0, 128, 640);
  ctx.clip();
  ctx.strokeStyle = col.getStyle();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(mirrored ? 256 : 0, 320, 86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mirrored ? 256 : 0, 320, 56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // 門把
  ctx.fillStyle = '#d9b25a';
  ctx.beginPath();
  ctx.arc(mirrored ? 20 : 236, 330, 9, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePortalTexture(accent: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const col = new THREE.Color(accent);
  const light = col.clone().lerp(new THREE.Color(0xffffff), 0.55);
  const g = ctx.createRadialGradient(64, 150, 6, 64, 150, 150);
  g.addColorStop(0, light.getStyle());
  g.addColorStop(0.45, col.getStyle());
  g.addColorStop(1, col.clone().multiplyScalar(0.25).getStyle());
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);
  // 垂直光絲
  for (let i = 0; i < 18; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.04 + (i % 3) * 0.03})`;
    ctx.fillRect(4 + i * 7, 0, 2, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSpillTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#000000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function buildHub(specs: HubDoorSpec[], initialOpen: boolean[]): HubRig {
  const group = new THREE.Group();
  const textures: THREE.Texture[] = [];
  const layout = hubDoorLayout();
  const W = HUB.halfW * 2;
  const D = HUB.frontZ - HUB.backZ;
  const centerZ = (HUB.frontZ + HUB.backZ) / 2;

  // ---- 外殼：拋光大理石地板、潔淨鑲板牆、嵌燈藻井天花（中央完全空曠） ----
  const floorTex = getMarbleFloorTexture(0x272d3f, 7);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshPhysicalMaterial({
      map: floorTex,
      roughness: 0.42,
      metalness: 0.2,
      clearcoat: 0.7,
      clearcoatRoughness: 0.32,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, centerZ);
  group.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({
    map: getWallPanelTexture(0x384056),
    roughness: 0.85,
    side: THREE.DoubleSide,
  });
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(W, HUB.wallH), wallMat);
  backWall.position.set(0, HUB.wallH / 2, HUB.backZ);
  const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(D, HUB.wallH), wallMat);
  leftWall.position.set(-HUB.halfW, HUB.wallH / 2, centerZ);
  leftWall.rotation.y = Math.PI / 2;
  const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(D, HUB.wallH), wallMat);
  rightWall.position.set(HUB.halfW, HUB.wallH / 2, centerZ);
  rightWall.rotation.y = -Math.PI / 2;
  group.add(backWall, leftWall, rightWall);

  // 南牆（z = HUB.frontZ）：改建為三聯全景落地玻璃拱窗，讓大廳南望前廣場與夜城天際線
  const bays = hubWindowBays();
  const winTopY = bays[0].sillY + bays[0].height;
  const dadoH = bays[0].sillY;
  const southDado = new THREE.Mesh(new THREE.PlaneGeometry(W, dadoH), wallMat);
  southDado.position.set(0, dadoH / 2, HUB.frontZ);
  southDado.rotation.y = Math.PI;
  const southHeadH = HUB.wallH - winTopY;
  const southHeader = new THREE.Mesh(new THREE.PlaneGeometry(W, southHeadH), wallMat);
  southHeader.position.set(0, winTopY + southHeadH / 2, HUB.frontZ);
  southHeader.rotation.y = Math.PI;
  group.add(southDado, southHeader);

  const midWinH = bays[0].height;
  const midWinY = bays[0].sillY + midWinH / 2;
  for (const [px, pw] of [
    [-12.0, 4.0],
    [-3.8, 2.8],
    [3.8, 2.8],
    [12.0, 4.0],
  ] as const) {
    const pier = new THREE.Mesh(new THREE.PlaneGeometry(pw, midWinH), wallMat);
    pier.position.set(px, midWinY, HUB.frontZ);
    pier.rotation.y = Math.PI;
    group.add(pier);
  }

  // 藻井透明玻璃天頂（直視夜空繁星、極光與明月，無任何懸垂吊燈）
  const skylightGlassMat = new THREE.MeshStandardMaterial({
    color: 0xaad4f5,
    transparent: true,
    opacity: 0.12,
    roughness: 0.1,
    metalness: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const skylightRoof = new THREE.Mesh(new THREE.PlaneGeometry(W, D), skylightGlassMat);
  skylightRoof.rotation.x = Math.PI / 2;
  skylightRoof.position.set(0, HUB.wallH, centerZ);
  skylightRoof.renderOrder = 4;
  group.add(skylightRoof);

  // 藻井樑與壁腳線
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x2d3548, roughness: 0.68, metalness: 0.16 });
  for (let x = -12; x <= 12; x += 6) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, D), beamMat);
    b.position.set(x, HUB.wallH - 0.16, centerZ);
    group.add(b);
  }
  for (let z = HUB.backZ + 4; z < HUB.frontZ; z += 6) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(W, 0.32, 0.38), beamMat);
    b.position.set(0, HUB.wallH - 0.16, z);
    group.add(b);
  }
  const skirtMat = new THREE.MeshStandardMaterial({ color: 0x161a26, roughness: 0.52, metalness: 0.3 });
  const brassTrim = new THREE.MeshStandardMaterial({ color: 0xb98a3a, roughness: 0.3, metalness: 0.85 });
  for (const [sx, sz, sw, sd] of [
    [0, HUB.backZ + 0.08, W, 0.16],
    [0, HUB.frontZ - 0.08, W, 0.16],
    [-HUB.halfW + 0.08, centerZ, 0.16, D],
    [HUB.halfW - 0.08, centerZ, 0.16, D],
  ] as const) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.5, sd), skirtMat);
    s.position.set(sx, 0.25, sz);
    const t = new THREE.Mesh(new THREE.BoxGeometry(sw + (sw > sd ? 0 : 0.02), 0.04, sd + (sd > sw ? 0 : 0.02)), brassTrim);
    t.position.set(sx, 0.52, sz);
    group.add(s, t);
  }

  // 壁間半柱（貼合門間與南側窗間柱墩，確保三座南側落地玻璃窗毫無遮擋）
  const pilMat = new THREE.MeshStandardMaterial({ color: 0x3e4760, roughness: 0.68, metalness: 0.12 });
  const pilaster = (px: number, pz: number): void => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.66, HUB.wallH, 0.66), pilMat);
    p.position.set(px, HUB.wallH / 2, pz);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.2, 0.82), brassTrim);
    cap.position.set(px, HUB.wallH - 0.1, pz);
    const base = cap.clone();
    base.position.y = 0.1;
    group.add(p, cap, base);
  };
  for (const x of [-10.4, -3.2, 3.2, 10.4]) pilaster(x, HUB.backZ + 0.33);
  for (const z of [HUB.backZ + 0.33, -12.25, -5.75, HUB.frontZ - 0.33]) {
    pilaster(-HUB.halfW + 0.33, z);
    pilaster(HUB.halfW - 0.33, z);
  }
  for (const x of [-13.4, -10.3, -4.9, 4.9, 10.3, 13.4]) pilaster(x, HUB.frontZ - 0.33);

  // 三聯南側落地玻璃拱窗本體、大理石窗台與細黃銅窗欞
  const winGlassMat = new THREE.MeshStandardMaterial({
    color: 0xaad4f5,
    transparent: true,
    opacity: 0.13,
    roughness: 0.08,
    metalness: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sillTrimMat = new THREE.MeshStandardMaterial({ color: 0xcfc8b8, roughness: 0.52, metalness: 0.08 });
  for (const bay of bays) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(bay.width, bay.height), winGlassMat);
    pane.position.set(bay.x, bay.sillY + bay.height / 2, bay.z);
    pane.rotation.y = Math.PI;
    pane.renderOrder = 4;

    const marbleSill = new THREE.Mesh(new THREE.BoxGeometry(bay.width + 0.24, 0.08, 0.22), sillTrimMat);
    marbleSill.position.set(bay.x, bay.sillY, bay.z - 0.05);

    const topFrame = new THREE.Mesh(new THREE.BoxGeometry(bay.width + 0.16, 0.08, 0.12), brassTrim);
    topFrame.position.set(bay.x, bay.sillY + bay.height, bay.z - 0.03);
    const botFrame = topFrame.clone();
    botFrame.position.y = bay.sillY + 0.04;

    const transom = new THREE.Mesh(new THREE.BoxGeometry(bay.width, 0.055, 0.08), brassTrim);
    transom.position.set(bay.x, bay.sillY + bay.height - 1.15, bay.z - 0.03);

    for (const sx of [-bay.width / 2, -bay.width / 6, bay.width / 6, bay.width / 2]) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.055, bay.height, 0.08), brassTrim);
      mullion.position.set(bay.x + sx, bay.sillY + bay.height / 2, bay.z - 0.03);
      group.add(mullion);
    }

    const archRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.35, 0.045, 8, 28, Math.PI),
      brassTrim,
    );
    archRing.position.set(bay.x, bay.sillY + bay.height - 2.38, bay.z - 0.04);
    group.add(pane, marbleSill, topFrame, botFrame, transom, archRing);
  }

  // 天窗藻井內緣嵌平暖金極細燈帶框（中央完全通透仰望夜空，零垂掛物件）
  const skyCoveMat = new THREE.MeshBasicMaterial({ color: 0xf4e8cc, toneMapped: false });
  const skyBorderMat = new THREE.MeshStandardMaterial({ color: 0xb98a3a, roughness: 0.32, metalness: 0.82 });
  for (const [sx, sz, sw, sd] of [
    [0, -13, 4.6, 4.4],
    [-9, -13, 4.4, 4.4],
    [9, -13, 4.4, 4.4],
    [0, -7, 4.6, 4.4],
    [-9, -7, 4.4, 4.4],
    [9, -7, 4.4, 4.4],
  ] as const) {
    const trim = 0.06;
    const nBar = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.03, trim), skyCoveMat);
    nBar.position.set(sx, HUB.wallH - 0.03, sz - sd / 2);
    const sBar = nBar.clone();
    sBar.position.z = sz + sd / 2;
    const wBar = new THREE.Mesh(new THREE.BoxGeometry(trim, 0.03, sd), skyCoveMat);
    wBar.position.set(sx - sw / 2, HUB.wallH - 0.03, sz);
    const eBar = wBar.clone();
    eBar.position.x = sx + sw / 2;
    const crossX = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.03, 0.045), skyBorderMat);
    crossX.position.set(sx, HUB.wallH - 0.02, sz);
    const crossZ = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.03, sd), skyBorderMat);
    crossZ.position.set(sx, HUB.wallH - 0.02, sz);
    group.add(nBar, sBar, wBar, eBar, crossX, crossZ);
  }

  // =========================================================================
  // 序廳外部全景（全數位於室內空間之外：天頂夜空 y > 5.8 ＆ 南側前廣場 z > 4）
  // 嚴格零 PointLight / SpotLight，確保 60FPS 與大廳內部 100% 空曠
  // =========================================================================
  const hubAnimators: ((elapsed: number) => void)[] = [];
  const hubGlow = makeHubGlowTexture();
  const hubMoonTex = makeHubMoonTexture();
  const hubAuroraTex = makeHubAuroraTexture();
  textures.push(hubGlow, hubMoonTex, hubAuroraTex);

  // 1. 藻井上方與南天際線夜空穹頂（繁星、明月、極光絲帶、天頂流星）
  const skyCanopy = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 120),
    new THREE.MeshBasicMaterial({ color: 0x050914, fog: false, side: THREE.DoubleSide }),
  );
  skyCanopy.rotation.x = Math.PI / 2;
  skyCanopy.position.set(0, 32, -6);
  group.add(skyCanopy);

  const hubStarCount = 320;
  const hubStarPos = new Float32Array(hubStarCount * 3);
  const hRand = hubRng(2028);
  for (let i = 0; i < hubStarCount; i += 1) {
    hubStarPos[i * 3] = (hRand() - 0.5) * 104;
    hubStarPos[i * 3 + 1] = 15.5 + hRand() * 14.5;
    hubStarPos[i * 3 + 2] = -32 + hRand() * 74;
  }
  const hubStarGeo = new THREE.BufferGeometry();
  hubStarGeo.setAttribute('position', new THREE.BufferAttribute(hubStarPos, 3));
  const hubStarMat = new THREE.PointsMaterial({
    map: hubGlow,
    color: 0xfff8e8,
    size: 0.42,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    sizeAttenuation: true,
  });
  const hubStars = new THREE.Points(hubStarGeo, hubStarMat);
  hubStars.frustumCulled = false;
  group.add(hubStars);

  const hubMoonPos = new THREE.Vector3(5.0, 25.0, -14.0);
  const hubMoon = new THREE.Mesh(
    new THREE.CircleGeometry(2.8, 32),
    new THREE.MeshBasicMaterial({ map: hubMoonTex, fog: false, toneMapped: false, side: THREE.DoubleSide }),
  );
  hubMoon.position.copy(hubMoonPos);
  hubMoon.lookAt(0, 1.6, -6);
  const hubMoonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: hubGlow,
      color: 0xfff2cc,
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  hubMoonHalo.position.copy(hubMoonPos);
  hubMoonHalo.scale.set(14, 14, 1);
  group.add(hubMoon, hubMoonHalo);

  const hubAuroraGeo = new THREE.PlaneGeometry(74, 9.5, 36, 1);
  const haPos = hubAuroraGeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < haPos.count; i += 1) {
    haPos.setZ(i, Math.sin(haPos.getX(i) * 0.1) * 2.2);
  }
  hubAuroraGeo.computeVertexNormals();
  const hubAurora = new THREE.Mesh(
    hubAuroraGeo,
    new THREE.MeshBasicMaterial({
      map: hubAuroraTex,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
    }),
  );
  hubAurora.position.set(0, 21.5, -4);
  hubAurora.rotation.x = Math.PI * 0.42;
  group.add(hubAurora);

  const hubMeteor = new THREE.Group();
  const mHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false }),
  );
  const mTail = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 0.2),
    new THREE.MeshBasicMaterial({
      color: 0xbfe4ff,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
    }),
  );
  mTail.rotation.x = Math.PI / 2;
  mTail.position.x = -2.4;
  hubMeteor.add(mHead, mTail);
  hubMeteor.rotation.y = 0.28;
  group.add(hubMeteor);

  // 2. 南側月光前廣場、倒影水池、雙柱方尖碑、街燈、大門欄柵、夜間叮叮電車與遠城大聖堂
  const plazaFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(92, 22),
    new THREE.MeshStandardMaterial({ color: 0x1e2433, roughness: 0.82, metalness: 0.1 }),
  );
  plazaFloor.rotation.x = -Math.PI / 2;
  plazaFloor.position.set(0, -0.05, 15.2);
  group.add(plazaFloor);

  const fGrassMat = new THREE.MeshStandardMaterial({ color: 0x0f211a, roughness: 0.94 });
  for (const sx of [-1, 1]) {
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(24, 14), fGrassMat);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(sx * 24, -0.04, 11.4);
    group.add(lawn);
  }

  // 中央月光倒影水池（12m × 7m，位於 z = 7.5..14.5）＋ 噴泉與漣漪
  const poolZ = 11.0;
  const fDarkStone = new THREE.MeshStandardMaterial({ color: 0x262c3a, roughness: 0.72, metalness: 0.14 });
  const fStone = new THREE.MeshStandardMaterial({ color: 0xcfc8b8, roughness: 0.72, metalness: 0.06 });
  const fIron = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.52, metalness: 0.62 });
  const poolRim = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.22, 7.5), fDarkStone);
  poolRim.position.set(0, -0.08, poolZ);
  const poolWater = new THREE.Mesh(
    new THREE.PlaneGeometry(12.0, 7.0),
    new THREE.MeshStandardMaterial({ color: 0x071222, roughness: 0.12, metalness: 0.72 }),
  );
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(0, 0.04, poolZ);
  const poolPed = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.75, 12), fStone);
  poolPed.position.set(0, 0.36, poolZ);
  const poolJet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.16, 1.35, 10),
    new THREE.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.72, toneMapped: false }),
  );
  poolJet.position.set(0, 1.32, poolZ);
  const poolRippleMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const poolRipple = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.8, 28), poolRippleMat);
  poolRipple.rotation.x = -Math.PI / 2;
  poolRipple.position.set(0, 0.06, poolZ);
  group.add(poolRim, poolWater, poolPed, poolJet, poolRipple);

  const poolShimmerMat = new THREE.MeshBasicMaterial({
    color: 0xdbeeff,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const poolShimmers: { m: THREE.Mesh; bx: number; ph: number }[] = [];
  for (let i = 0; i < 10; i += 1) {
    const sx = -4.2 + i * 0.92;
    const sz = poolZ - 2.0 + (i % 4) * 1.3;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.1), poolShimmerMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(sx, 0.055, sz);
    group.add(m);
    poolShimmers.push({ m, bx: sx, ph: i * 0.85 });
  }

  // 雙座花崗岩古埃及聖書體方尖碑（水池左右兩側）
  const pyramidionMat = new THREE.MeshBasicMaterial({ color: 0xf4cf78, toneMapped: false });
  const hieroglyphTex = makeHieroglyphObeliskTexture();
  textures.push(hieroglyphTex);
  const hieroglyphShaftMat = new THREE.MeshStandardMaterial({
    map: hieroglyphTex,
    roughness: 0.56,
    metalness: 0.14,
  });
  for (const sx of [-7.8, 7.8]) {
    const ob = new THREE.Group();
    ob.position.set(sx, -0.04, 11.5);
    const base1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 1.5), fDarkStone);
    base1.position.y = 0.275;
    const base2 = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.35, 1.12), brassTrim);
    base2.position.y = 0.725;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 5.2, 4), hieroglyphShaftMat);
    shaft.rotation.y = Math.PI / 4;
    shaft.position.y = 3.5;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.7, 4), pyramidionMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.y = 6.45;
    ob.add(base1, base2, shaft, cap);
    group.add(ob);
  }

  // 8 盞維多利亞鑄鐵暖光街燈 ＋ 搖曳絲柏樹
  const fLampOrbMat = new THREE.MeshBasicMaterial({ color: 0xffd580, toneMapped: false });
  const fSpillMat = new THREE.MeshBasicMaterial({
    map: hubGlow,
    color: 0xffba5c,
    transparent: true,
    opacity: 0.26,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const fTreeMat = new THREE.MeshStandardMaterial({ color: 0x112b20, roughness: 0.9 });
  const fTrunkMat = new THREE.MeshStandardMaterial({ color: 0x2f2014, roughness: 0.85 });
  const fTrees: { g: THREE.Group; ph: number }[] = [];
  for (const lz of [7.4, 15.2]) {
    for (const [li, lx] of [-11.2, -6.8, 6.8, 11.2].entries()) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 3.2, 8), fIron);
      post.position.set(lx, 1.55, lz);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), fLampOrbMat);
      orb.position.set(lx, 3.3, lz);
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: hubGlow,
          color: 0xffca6a,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      halo.position.copy(orb.position);
      halo.scale.set(2.2, 2.2, 1);
      const spill = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), fSpillMat);
      spill.rotation.x = -Math.PI / 2;
      spill.position.set(lx, -0.02, lz);
      group.add(post, orb, halo, spill);

      const tg = new THREE.Group();
      tg.position.set(lx + (lx < 0 ? -1.8 : 1.8), -0.04, lz + 0.6);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.95, 7), fTrunkMat);
      trunk.position.y = 0.475;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.76, 3.8 + (li % 2) * 0.6, 9), fTreeMat);
      cone.position.y = 2.75;
      tg.add(trunk, cone);
      group.add(tg);
      fTrees.push({ g: tg, ph: li * 0.9 + lz * 0.2 });
    }
  }

  // 前廣場盡頭鍛鐵正門與圍欄（z = 18.2）
  const gateZ = 18.2;
  for (const sx of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(20.8, 0.08, 0.08), fIron);
    rail.position.set(sx * 13.6, 1.18, gateZ);
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.9, 0.76), fDarkStone);
    pier.position.set(sx * 3.2, 1.4, gateZ);
    const pierCap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), fLampOrbMat);
    pierCap.position.set(sx * 3.2, 3.06, gateZ);
    group.add(rail, pier, pierCap);
    for (let fx = 6.4; fx <= 24; fx += 4.4) {
      const fPier = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.65, 0.42), fDarkStone);
      fPier.position.set(sx * fx, 0.78, gateZ);
      const fCap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), brassTrim);
      fCap.position.set(sx * fx, 1.72, gateZ);
      group.add(fPier, fCap);
    }
  }
  const gateArch = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.075, 8, 28, Math.PI), brassTrim);
  gateArch.position.set(0, 2.85, gateZ);
  group.add(gateArch);

  // 林蔭大道軌道（z = 21.5）＋ 緩行復古夜間叮叮電車（Vintage Night Tram）
  const blvdZ = 21.5;
  const roadMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(92, 4.4),
    new THREE.MeshStandardMaterial({ color: 0x111520, roughness: 0.85, metalness: 0.1 }),
  );
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, -0.045, blvdZ);
  group.add(roadMesh);
  for (const rz of [blvdZ - 0.55, blvdZ + 0.55]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(92, 0.05, 0.06), brassTrim);
    rail.position.set(0, -0.02, rz);
    group.add(rail);
  }

  const tram = new THREE.Group();
  const tramBody = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 1.68, 1.56),
    new THREE.MeshStandardMaterial({ color: 0x163226, roughness: 0.45, metalness: 0.35 }),
  );
  tramBody.position.y = 0.94;
  const tramRoof = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.32, 1.48), fDarkStone);
  tramRoof.position.y = 1.92;
  const tramWinMat = new THREE.MeshBasicMaterial({ color: 0xffe49e, fog: false, toneMapped: false });
  const tramWins = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.58, 1.6), tramWinMat);
  tramWins.position.y = 1.12;
  const tramBand = new THREE.Mesh(new THREE.BoxGeometry(5.24, 0.14, 1.6), brassTrim);
  tramBand.position.y = 0.64;
  const tramLamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), tramWinMat);
  tramLamp.position.set(2.65, 0.78, 0);
  const tramBeam = new THREE.Mesh(
    new THREE.ConeGeometry(0.95, 5.2, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffe6a3,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
    }),
  );
  tramBeam.rotation.z = Math.PI / 2;
  tramBeam.position.set(5.2, 0.72, 0);
  const trolleyPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 2.2, 6), brassTrim);
  trolleyPole.rotation.z = 0.55;
  trolleyPole.position.set(-0.5, 2.8, 0);
  tram.add(tramBody, tramRoof, tramWins, tramBand, tramLamp, tramBeam, trolleyPole);
  tram.position.set(0, 0.0, blvdZ);
  group.add(tram);

  // 遠景圓頂大聖堂剪影 ＋ 18 棟天際線高樓（z = 34 .. 44）
  const cathedral = new THREE.Group();
  cathedral.position.set(0, 0, 38.5);
  const cathMat = new THREE.MeshBasicMaterial({ color: 0x111726, fog: false });
  const cathNave = new THREE.Mesh(new THREE.BoxGeometry(14, 9.5, 7), cathMat);
  cathNave.position.y = 4.75;
  const cathDrum = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.8, 4.2, 20), cathMat);
  cathDrum.position.y = 11.4;
  const cathDome = new THREE.Mesh(new THREE.SphereGeometry(3.6, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), cathMat);
  cathDome.position.y = 13.4;
  const cathSpire = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3.2, 8), fLampOrbMat);
  cathSpire.position.y = 18.2;
  const roseWin = new THREE.Mesh(new THREE.CircleGeometry(1.45, 24), tramWinMat);
  roseWin.position.set(0, 6.2, -3.55);
  roseWin.rotation.y = Math.PI;
  cathedral.add(cathNave, cathDrum, cathDome, cathSpire, roseWin);
  for (const sx of [-5.2, 5.2]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(2.4, 15.5, 2.4), cathMat);
    tower.position.set(sx, 7.75, -1.2);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.5, 4.8, 4), cathMat);
    spire.position.set(sx, 17.8, -1.2);
    spire.rotation.y = Math.PI / 4;
    cathedral.add(tower, spire);
  }
  group.add(cathedral);

  const hubFacades = [0, 1, 2].map((i) => {
    const ft = makeHubFacadeTexture(i + 1);
    textures.push(ft);
    return new THREE.MeshBasicMaterial({ map: ft, fog: false, toneMapped: false });
  });
  const hubBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b4e, fog: false, toneMapped: false });
  const hubBeacons: THREE.Mesh[] = [];
  const cityRand = hubRng(9031);
  for (let i = 0; i < 18; i += 1) {
    const side = i < 9 ? -1 : 1;
    const slotIdx = i % 9;
    const bx = side * (9.5 + slotIdx * 4.4 + (cityRand() - 0.5) * 1.4);
    const bz = 34 + (i % 2) * 5.2 + cityRand() * 3.8;
    const bw = 3.2 + cityRand() * 3.4;
    const bd = 2.8 + cityRand() * 2.4;
    const bh = 9.0 + cityRand() * 11.5;
    const bMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), hubFacades[i % hubFacades.length]);
    bMesh.position.set(bx, bh / 2 - 0.5, bz);
    group.add(bMesh);
    if (i % 3 === 0) {
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), hubBeaconMat);
      beacon.position.set(bx, bh + 0.1, bz);
      group.add(beacon);
      hubBeacons.push(beacon);
    }
  }

  // ---- 大廳南側窗外八座古文明密碼史露天紀念群（皆位於 z > HUB.frontZ，零額外 PointLight）----
  const monMap = new Map(HUB_FORECOURT_CIPHER_MONUMENTS.map((m) => [m.id, m]));
  const beaconGlowTex = makeHubGlowTexture();
  textures.push(beaconGlowTex);

  const basaltMat = new THREE.MeshStandardMaterial({ color: 0x1d2026, roughness: 0.72, metalness: 0.16 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0x9b7045, roughness: 0.78, metalness: 0.08 });
  const limestoneMat = new THREE.MeshStandardMaterial({ color: 0xc8b186, roughness: 0.76, metalness: 0.06 });
  const cedarWoodMat = new THREE.MeshStandardMaterial({ color: 0x6f4729, roughness: 0.68, metalness: 0.1 });
  const parchmentMat = new THREE.MeshStandardMaterial({ color: 0xe6d3a7, roughness: 0.78, metalness: 0.05 });
  const bronzePatinaMat = new THREE.MeshStandardMaterial({ color: 0x4f6452, roughness: 0.44, metalness: 0.68 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xb87344, roughness: 0.36, metalness: 0.78 });
  const amberStripMat = new THREE.MeshBasicMaterial({ color: 0xf4c46a, toneMapped: false });
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: 0xff8a2b,
    transparent: true,
    opacity: 0.92,
    toneMapped: false,
  });
  const flameCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfff0aa,
    transparent: true,
    opacity: 0.96,
    toneMapped: false,
  });

  // 1. 羅塞塔三語碑（西窗近景左）
  {
    const spec = monMap.get('rosetta_stele')!;
    const rosettaTex = makeRosettaForecourtTexture();
    textures.push(rosettaTex);
    const rGroup = new THREE.Group();
    rGroup.position.set(spec.x, -0.04, spec.z);
    rGroup.rotation.y = Math.PI + 0.14;

    const plinth1 = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.46, 1.38), fDarkStone);
    plinth1.position.y = 0.23;
    const plinth2 = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.24, 1.05), basaltMat);
    plinth2.position.y = 0.58;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.05, 0.08), amberStripMat);
    strip.position.set(0, 0.71, 0.34);

    const tilt = new THREE.Group();
    tilt.position.set(0, 0.7, 0);
    tilt.rotation.x = -0.1;

    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.54, 2.32, 0.34), basaltMat);
    slab.position.y = 1.16;
    // 模擬羅塞塔碑頂端殘缺玄武岩斜肩
    const topShoulder = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.36, 0.34), basaltMat);
    topShoulder.position.set(-0.14, 2.42, 0);
    topShoulder.rotation.z = 0.14;

    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(1.42, 2.08),
      new THREE.MeshBasicMaterial({ map: rosettaTex, toneMapped: false })
    );
    face.position.set(0, 1.18, 0.175);
    tilt.add(slab, topShoulder, face);

    for (const bx of [-0.95, 0.95]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.042, 0.85, 8), brassTrim);
      post.position.set(bx, 0.425, 0.56);
      rGroup.add(post);
    }
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.9, 8), brassTrim);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(0, 0.82, 0.56);
    rGroup.add(plinth1, plinth2, strip, tilt, rail);
    group.add(rGroup);
  }

  // 2. 美索不達米亞楔形泥板（西中窗近景）
  {
    const spec = monMap.get('babylon_cuneiform')!;
    const cuneiformTex = makeBabylonCuneiformTexture();
    textures.push(cuneiformTex);
    const cGroup = new THREE.Group();
    cGroup.position.set(spec.x, -0.04, spec.z);
    cGroup.rotation.y = Math.PI - 0.16;

    const base = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.48, 1.32), fDarkStone);
    base.position.y = 0.24;
    const ped = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.78, 0.84), limestoneMat);
    ped.position.y = 0.87;
    const tabletMount = new THREE.Group();
    tabletMount.position.set(0, 1.36, 0.06);
    tabletMount.rotation.x = -0.34;

    const tabletBody = new THREE.Mesh(new THREE.BoxGeometry(1.68, 1.44, 0.22), terracottaMat);
    tabletBody.position.y = 0.65;
    const frameRim = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.1, 0.34), brassTrim);
    frameRim.position.y = -0.04;
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(1.52, 1.28),
      new THREE.MeshBasicMaterial({ map: cuneiformTex, toneMapped: false })
    );
    face.position.set(0, 0.65, 0.115);

    // 雙枚巴比倫滾筒印章（Cylinder Seals）
    for (const [si, sx] of [-0.62, 0.62].entries()) {
      const seal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.42, 14),
        si === 0 ? limestoneMat : bronzePatinaMat
      );
      seal.position.set(sx, 0.16, 0.22);
      seal.rotation.z = 0.22 * (si === 0 ? 1 : -1);
      tabletMount.add(seal);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.05, 0.08), amberStripMat);
    bar.position.set(0, 0.02, 0.24);
    tabletMount.add(tabletBody, frameRim, face, bar);
    cGroup.add(base, ped, tabletMount);
    group.add(cGroup);
  }

  // 3. 斯巴達萊庫古斯密碼棒（Scytale，中東窗近景）
  let scytaleSpin: THREE.Group | null = null;
  {
    const spec = monMap.get('spartan_scytale')!;
    const sGroup = new THREE.Group();
    sGroup.position.set(spec.x, -0.04, spec.z);
    sGroup.rotation.y = Math.PI + 0.16;

    const base = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.44, 1.24), fDarkStone);
    base.position.y = 0.22;
    sGroup.add(base);

    for (const px of [-0.9, 0.9]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 1.44, 12), limestoneMat);
      col.position.set(px, 1.16, 0);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.42), brassTrim);
      cap.position.set(px, 1.94, 0);
      sGroup.add(col, cap);
    }

    const cradle = new THREE.Group();
    cradle.position.set(0, 2.08, 0);
    cradle.rotation.z = -0.18;

    const spin = new THREE.Group();
    spin.rotation.z = Math.PI / 2;
    const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 2.15, 8), cedarWoodMat);
    spin.add(baton);

    // 螺旋纏繞羊皮紙帶圈與黃銅定型環
    for (let i = -3; i <= 3; i++) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.036, 8, 20), parchmentMat);
      band.rotation.x = Math.PI / 2 + 0.16;
      band.position.y = i * 0.24;
      spin.add(band);
    }
    for (const ex of [-0.98, 0.98]) {
      const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.12, 12), brassTrim);
      ferrule.position.y = ex;
      spin.add(ferrule);
    }
    scytaleSpin = spin;
    cradle.add(spin);

    // 下垂未捲部分羊皮條帶
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 0.035), parchmentMat);
    tail.position.set(0.55, -0.44, 0.08);
    tail.rotation.z = 0.08;
    cradle.add(tail);

    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.05, 0.08), amberStripMat);
    bar.position.set(0, 0.46, 0.42);
    sGroup.add(cradle, bar);
    group.add(sGroup);
  }

  // 4. 中國秦漢陽陵銅虎符與陰符雙璧（東窗近景右）
  let tigerLeftHalf: THREE.Group | null = null;
  let tigerRightHalf: THREE.Group | null = null;
  {
    const spec = monMap.get('qin_tiger_tally')!;
    const tallyTex = makeTigerTallyTexture();
    textures.push(tallyTex);
    const tGroup = new THREE.Group();
    tGroup.position.set(spec.x, -0.04, spec.z);
    tGroup.rotation.y = Math.PI - 0.14;

    const base1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.46, 1.38), fDarkStone);
    base1.position.y = 0.23;
    const base2 = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.74, 1.06), basaltMat);
    base2.position.y = 0.83;
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.66, 0.58),
      new THREE.MeshBasicMaterial({ map: tallyTex, toneMapped: false })
    );
    plaque.position.set(0, 0.84, 0.535);
    const brassCap = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.1, 1.14), brassTrim);
    brassCap.position.y = 1.25;

    // 雕塑雙合銅虎（左右兩半可咬合展開）
    const buildTigerHalf = (side: -1 | 1): THREE.Group => {
      const half = new THREE.Group();
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.22), bronzePatinaMat);
      torso.position.set(0, 1.62, side * 0.13);
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.2), bronzePatinaMat);
      neck.position.set(-0.46, 1.78, side * 0.12);
      neck.rotation.z = 0.32;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.21), brassTrim);
      head.position.set(-0.62, 1.92, side * 0.12);
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), brassTrim);
      ear.position.set(-0.56, 2.08, side * 0.14);
      const legFront = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.16), bronzePatinaMat);
      legFront.position.set(-0.34, 1.42, side * 0.14);
      const legBack = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.32, 0.16), bronzePatinaMat);
      legBack.position.set(0.34, 1.42, side * 0.14);
      const tail = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 6, 12, Math.PI * 0.85), brassTrim);
      tail.position.set(0.55, 1.78, side * 0.12);
      tail.rotation.z = -0.35;
      // 錯金脊背刻文金線
      const goldSpine = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.08), amberStripMat);
      goldSpine.position.set(-0.04, 1.84, side * 0.12);
      half.add(torso, neck, head, ear, legFront, legBack, tail, goldSpine);
      return half;
    };

    tigerLeftHalf = buildTigerHalf(-1);
    tigerRightHalf = buildTigerHalf(1);
    tGroup.add(base1, base2, plaque, brassCap, tigerLeftHalf, tigerRightHalf);
    group.add(tGroup);
  }

  // 5. 古希臘波利比奧斯雙列十炬台（5x5 行列光學電報矩陣）
  const polybiusLeftFlames: { mesh: THREE.Mesh; halo: THREE.Sprite }[] = [];
  const polybiusRightFlames: { mesh: THREE.Mesh; halo: THREE.Sprite }[] = [];
  {
    const spec = monMap.get('polybius_torch_tower')!;
    const pGroup = new THREE.Group();
    pGroup.position.set(spec.x, -0.04, spec.z);
    pGroup.rotation.y = Math.PI;

    const podium = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.56, 1.65), fDarkStone);
    podium.position.y = 0.28;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.75, 1.35, 1.2), limestoneMat);
    bridge.position.y = 1.23;
    pGroup.add(podium, bridge);

    const buildTorchBank = (
      sideX: number,
      target: { mesh: THREE.Mesh; halo: THREE.Sprite }[]
    ): void => {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.65, 0.72), limestoneMat);
      rack.position.set(sideX, 2.22, 0);
      pGroup.add(rack);
      for (let i = 0; i < 5; i++) {
        const tx = sideX - 0.56 + i * 0.28;
        const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.05, 0.36, 8), fIron);
        brazier.position.set(tx, 2.72, 0);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.12, 8), brassTrim);
        bowl.position.set(tx, 2.94, 0);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 8), flameOuterMat.clone());
        flame.position.set(tx, 3.16, 0);
        const halo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: beaconGlowTex,
            color: 0xff9d3b,
            transparent: true,
            opacity: 0.78,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        halo.scale.set(0.85, 0.85, 1);
        halo.position.set(tx, 3.16, 0);
        pGroup.add(brazier, bowl, flame, halo);
        target.push({ mesh: flame, halo });
      }
    };
    buildTorchBank(-1.02, polybiusLeftFlames);
    buildTorchBank(1.02, polybiusRightFlames);
    group.add(pGroup);
  }

  // 6. 文藝復興阿爾貝蒂雙銅盤密碼日晷
  let albertiInnerDisc: THREE.Group | null = null;
  {
    const spec = monMap.get('alberti_sundial')!;
    const aGroup = new THREE.Group();
    aGroup.position.set(spec.x, -0.04, spec.z);
    aGroup.rotation.y = Math.PI;

    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.52, 0.55, 16), fDarkStone);
    base.position.y = 0.275;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.82, 1.15, 16), limestoneMat);
    ped.position.y = 1.12;
    aGroup.add(base, ped);

    const dialTilt = new THREE.Group();
    dialTilt.position.set(0, 2.08, 0.08);
    dialTilt.rotation.x = -0.56;

    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.11, 14, 36), bronzePatinaMat);
    const outerBack = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.16, 0.09, 32), basaltMat);
    outerBack.rotation.x = Math.PI / 2;
    outerBack.position.z = -0.04;
    dialTilt.add(outerRing, outerBack);

    // 外盤 24 刻齒索引
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.14, 0.06), brassTrim);
      tick.position.set(Math.cos(ang) * 1.04, Math.sin(ang) * 1.04, 0.04);
      tick.rotation.z = ang - Math.PI / 2;
      dialTilt.add(tick);
    }

    const inner = new THREE.Group();
    const innerPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, 0.08, 32), copperMat);
    innerPlate.rotation.x = Math.PI / 2;
    innerPlate.position.z = 0.05;
    const gnomon = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.56, 4), brassTrim);
    gnomon.rotation.x = Math.PI / 2;
    gnomon.position.set(0, 0, 0.34);
    const pointer = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 0.04), amberStripMat);
    pointer.position.set(0, 0.34, 0.11);
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 0.04), brassTrim);
    cross.position.set(0, 0, 0.1);
    inner.add(innerPlate, gnomon, pointer, cross);
    albertiInnerDisc = inner;
    dialTilt.add(inner);
    aGroup.add(dialTilt);
    group.add(aGroup);
  }

  // 7. 遠景西南側：吉薩雙金字塔與美索不達米亞烏爾階梯塔廟
  let zigguratFlame: THREE.Mesh | null = null;
  {
    const spec = monMap.get('giza_ziggurat')!;
    const gGroup = new THREE.Group();
    gGroup.position.set(spec.x, -0.04, spec.z);

    const sandMat = new THREE.MeshStandardMaterial({ color: 0x9b8256, roughness: 0.9, metalness: 0.04 });
    const greatPyr = new THREE.Mesh(new THREE.ConeGeometry(5.2, 6.2, 4), sandMat);
    greatPyr.rotation.y = Math.PI / 4;
    greatPyr.position.set(1.2, 3.1, 0);
    const greatCap = new THREE.Mesh(new THREE.ConeGeometry(0.75, 0.9, 4), amberStripMat);
    greatCap.rotation.y = Math.PI / 4;
    greatCap.position.set(1.2, 5.75, 0);

    const minorPyr = new THREE.Mesh(new THREE.ConeGeometry(3.3, 4.1, 4), sandMat);
    minorPyr.rotation.y = Math.PI / 4;
    minorPyr.position.set(5.8, 2.05, -1.8);

    // 烏爾三層階梯塔廟（Ziggurat）
    const ziggBase = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.45, 5.2), terracottaMat);
    ziggBase.position.set(-5.4, 0.725, -1.4);
    const ziggMid = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.35, 3.6), terracottaMat);
    ziggMid.position.set(-5.4, 2.125, -1.4);
    const ziggTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.15, 2.1), limestoneMat);
    ziggTop.position.set(-5.4, 3.375, -1.4);
    const zRamp = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.35, 3.2), limestoneMat);
    zRamp.position.set(-5.4, 1.3, -3.5);
    zRamp.rotation.x = 0.62;
    zigguratFlame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.9, 8), flameOuterMat.clone());
    zigguratFlame.position.set(-5.4, 4.35, -1.4);
    const zHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: beaconGlowTex,
        color: 0xffa644,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    zHalo.scale.set(3.2, 3.2, 1);
    zHalo.position.set(-5.4, 4.35, -1.4);

    gGroup.add(greatPyr, greatCap, minorPyr, ziggBase, ziggMid, ziggTop, zRamp, zigguratFlame, zHalo);
    group.add(gGroup);
  }

  // 8. 遠景東南側：雅典柱廊與漢塞跨海烽火台
  let acropolisFlame: THREE.Mesh | null = null;
  let acropolisHalo: THREE.Sprite | null = null;
  {
    const spec = monMap.get('acropolis_beacon')!;
    const eGroup = new THREE.Group();
    eGroup.position.set(spec.x, -0.04, spec.z);

    const cliff = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.85, 6.4), fDarkStone);
    cliff.position.y = 0.925;
    eGroup.add(cliff);

    // 希臘帕德嫩微型柱廊（左側高台）
    const templeFloor = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.25, 2.8), limestoneMat);
    templeFloor.position.set(-1.9, 1.98, 0);
    const templeRoof = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 4.5, 3), limestoneMat);
    templeRoof.rotation.z = Math.PI / 2;
    templeRoof.rotation.x = Math.PI / 6;
    templeRoof.scale.set(0.55, 1, 1);
    templeRoof.position.set(-1.9, 4.05, 0);
    eGroup.add(templeFloor, templeRoof);
    for (let cx = -3.7; cx <= -0.1; cx += 0.9) {
      for (const cz of [-1.05, 1.05]) {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.65, 8), limestoneMat);
        c.position.set(cx, 2.92, cz);
        eGroup.add(c);
      }
    }

    // 漢代夯土燧亭烽火台（右側高聳瞭望塔）
    const beaconWall = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.72, 5.2, 4), terracottaMat);
    beaconWall.rotation.y = Math.PI / 4;
    beaconWall.position.set(2.4, 4.45, -0.3);
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.45, 2.05), limestoneMat);
    parapet.position.set(2.4, 7.15, -0.3);
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.28, 0.55, 8), fIron);
    basket.position.set(2.4, 7.55, -0.3);
    acropolisFlame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.25, 8), flameCoreMat.clone());
    acropolisFlame.position.set(2.4, 8.2, -0.3);
    acropolisHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: beaconGlowTex,
        color: 0xff8f2d,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    acropolisHalo.scale.set(3.8, 3.8, 1);
    acropolisHalo.position.set(2.4, 8.2, -0.3);
    eGroup.add(beaconWall, parapet, basket, acropolisFlame, acropolisHalo);
    group.add(eGroup);
  }

  const polybiusSequence: readonly [number, number][] = [
    [1, 3], // C
    [2, 4], // I
    [3, 5], // P
    [2, 3], // H
    [1, 5], // E
    [4, 2], // R
  ];

  hubAnimators.push((elapsed) => {
    hubStarMat.opacity = 0.76 + Math.sin(elapsed * 1.3) * 0.14;
    hubAuroraTex.offset.x = elapsed * 0.018;
    hubAurora.position.y = 21.5 + Math.sin(elapsed * 0.35) * 0.6;

    const mCycle = elapsed % 9.0;
    if (mCycle < 1.35) {
      const u = mCycle / 1.35;
      hubMeteor.visible = true;
      hubMeteor.position.set(-28 + u * 58, 21.8, -14 + u * 18);
    } else {
      hubMeteor.visible = false;
    }

    const rPhase = (elapsed * 0.55) % 1;
    const rScale = 0.5 + rPhase * 3.2;
    poolRipple.scale.set(rScale, rScale, 1);
    poolRippleMat.opacity = (1 - rPhase) * 0.5;
    poolShimmers.forEach((s) => {
      s.m.position.x = s.bx + Math.sin(elapsed * 0.9 + s.ph) * 0.35;
    });
    fTrees.forEach((ft) => {
      ft.g.rotation.z = Math.sin(elapsed * 0.7 + ft.ph) * 0.026;
    });

    // 斯巴達密碼棒螺旋緩轉、秦虎符兩半開合驗證、阿爾貝蒂雙盤步進旋轉
    if (scytaleSpin) {
      scytaleSpin.rotation.y = elapsed * 0.42;
    }
    if (tigerLeftHalf && tigerRightHalf) {
      const gap = (0.5 - 0.5 * Math.cos(elapsed * 0.85)) * 0.14;
      tigerLeftHalf.position.z = -gap;
      tigerRightHalf.position.z = gap;
    }
    if (albertiInnerDisc) {
      const stepDur = 2.4;
      const stepIdx = Math.floor(elapsed / stepDur);
      const frac = (elapsed % stepDur) / stepDur;
      const moveT = Math.min(1, frac / 0.28);
      const eased = moveT * moveT * (3 - 2 * moveT);
      albertiInnerDisc.rotation.z = (stepIdx + eased) * ((Math.PI * 2) / 24);
    }

    // 波利比奧斯雙列火炬 5x5 座標週期循環發訊
    const pPair = polybiusSequence[Math.floor(elapsed / 2.2) % polybiusSequence.length]!;
    const flickerBase = 0.88 + Math.sin(elapsed * 8.4) * 0.12;
    polybiusLeftFlames.forEach((f, idx) => {
      const lit = idx < pPair[0];
      const sc = lit ? 1.15 * flickerBase : 0.28;
      f.mesh.scale.set(sc, lit ? 1.25 * flickerBase : 0.25, sc);
      (f.mesh.material as THREE.MeshBasicMaterial).opacity = lit ? 0.94 : 0.16;
      f.halo.scale.set(lit ? 0.98 * flickerBase : 0.22, lit ? 0.98 * flickerBase : 0.22, 1);
      f.halo.material.opacity = lit ? 0.84 : 0.1;
    });
    polybiusRightFlames.forEach((f, idx) => {
      const lit = idx < pPair[1];
      const sc = lit ? 1.15 * flickerBase : 0.28;
      f.mesh.scale.set(sc, lit ? 1.25 * flickerBase : 0.25, sc);
      (f.mesh.material as THREE.MeshBasicMaterial).opacity = lit ? 0.94 : 0.16;
      f.halo.scale.set(lit ? 0.98 * flickerBase : 0.22, lit ? 0.98 * flickerBase : 0.22, 1);
      f.halo.material.opacity = lit ? 0.84 : 0.1;
    });

    // 遠景烏爾塔廟聖火與漢塞烽火台跳動
    if (zigguratFlame) {
      const zPulse = 0.88 + Math.sin(elapsed * 4.6) * 0.16;
      zigguratFlame.scale.set(1, zPulse, 1);
    }
    if (acropolisFlame && acropolisHalo) {
      const aPulse = 0.9 + Math.sin(elapsed * 6.9 + 1.1) * 0.22;
      acropolisFlame.scale.set(1, aPulse, 1);
      acropolisHalo.scale.set(3.6 * aPulse, 3.6 * aPulse, 1);
    }

    // 電車持續平滑駛過前廣場林蔭大道
    const tSpan = 72;
    tram.position.x = (((elapsed * 4.2 + 36) % tSpan) - tSpan / 2);

    const blink = Math.sin(elapsed * 3.2) > 0.15;
    hubBeacons.forEach((b, idx) => {
      b.visible = idx % 2 === 0 ? blink : !blink;
    });
  });

  // ---- 九扇大門 ----
  const doors: HubDoor[] = [];
  const spillTex = makeSpillTexture();
  textures.push(spillTex);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x4a5068, roughness: 0.6, metalness: 0.2 });

  specs.forEach((spec, i) => {
    const lay = layout[i];
    if (!lay) return;
    const holder = new THREE.Group();
    holder.position.set(lay.x, 0, lay.z);
    holder.rotation.y = Math.atan2(lay.nx, lay.nz);
    group.add(holder);

    const accent = new THREE.Color(spec.accent);
    const accentMat = new THREE.MeshStandardMaterial({
      color: spec.accent,
      emissive: accent,
      emissiveIntensity: 0.4,
      roughness: 0.35,
      metalness: 0.7,
    });

    const depth = 0.9;
    const doorW = 1.7;
    const doorH = 3.0;

    // 門柱（內含滑門收納槽）與過樑
    for (const s of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.9, doorH + 0.3, depth), stoneMat);
      jamb.position.set(s * (doorW / 2 + 0.45), (doorH + 0.3) / 2, depth / 2);
      jamb.userData.hubDoorIndex = spec.index;
      const jc = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.14, depth + 0.1), accentMat);
      jc.position.set(s * (doorW / 2 + 0.45), doorH + 0.37, depth / 2);
      holder.add(jamb, jc);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + 1.8, 0.6, depth), stoneMat);
    lintel.position.set(0, doorH + 0.3, depth / 2);
    holder.add(lintel);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(doorW + 2.1, 0.12, depth + 0.14), accentMat);
    cornice.position.set(0, doorH + 0.66, depth / 2);
    holder.add(cornice);

    // 過樑正面 7 顆實時關卡進度燈（0/7 ～ 7/7）
    const pips: THREE.Mesh[] = [];
    const pipCollarGeo = new THREE.TorusGeometry(0.068, 0.014, 8, 16);
    const pipOrbGeo = new THREE.SphereGeometry(0.055, 10, 8);
    for (let k = 0; k < 7; k += 1) {
      const px = (k - 3) * 0.34;
      const py = doorH + 0.3;
      const collar = new THREE.Mesh(pipCollarGeo, brassTrim);
      collar.position.set(px, py, depth + 0.01);
      const orb = new THREE.Mesh(
        pipOrbGeo,
        new THREE.MeshBasicMaterial({ color: 0x252b3b, toneMapped: false }),
      );
      orb.position.set(px, py, depth + 0.022);
      holder.add(collar, orb);
      pips.push(orb);
    }

    // 章節名牌（一併支援點擊互動）
    const plaqueTex = makePlaqueTexture(spec);
    textures.push(plaqueTex);
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 0.93),
      new THREE.MeshBasicMaterial({ map: plaqueTex, toneMapped: false }),
    );
    plaque.position.set(0, doorH + 1.38, 0.04);
    plaque.userData.hubDoorIndex = spec.index;
    const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(3.5, 1.03, 0.06), brassTrim);
    plaqueFrame.position.set(0, doorH + 1.38, 0.01);
    plaqueFrame.userData.hubDoorIndex = spec.index;
    holder.add(plaqueFrame, plaque);

    // 狀態燈
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xe04848, toneMapped: false });
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), lampMat);
    lamp.position.set(0, doorH + 2.08, 0.12);
    const lampRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 24), brassTrim);
    lampRing.position.copy(lamp.position);
    holder.add(lamp, lampRing);

    // 傳送光幕（在牆面位置，被門扇遮住時不可見）
    const portalTex = makePortalTexture(spec.accent);
    textures.push(portalTex);
    const portalMat = new THREE.MeshBasicMaterial({
      map: portalTex,
      transparent: true,
      opacity: 0.0,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const portal = new THREE.Mesh(new THREE.PlaneGeometry(doorW, doorH), portalMat);
    portal.position.set(0, doorH / 2, 0.05);
    portal.userData.hubDoorIndex = spec.index;
    holder.add(portal);
    const back = new THREE.Mesh(
      new THREE.PlaneGeometry(doorW, doorH),
      new THREE.MeshBasicMaterial({ color: 0x05060a, side: THREE.DoubleSide }),
    );
    back.position.set(0, doorH / 2, 0.03);
    holder.add(back);

    // 門洞地面與平嵌黃銅門檻導引細線（維持地面鏡面空曠無立體阻礙）
    const sillMat = new THREE.MeshStandardMaterial({ color: 0x14161e, roughness: 0.4, metalness: 0.5 });
    const sill = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.04, depth), sillMat);
    sill.position.set(0, 0.02, depth / 2);
    holder.add(sill);

    const inlayMat = new THREE.MeshStandardMaterial({
      color: spec.accent,
      emissive: accent,
      emissiveIntensity: 0.25,
      roughness: 0.32,
      metalness: 0.85,
    });
    const thresholdLine = new THREE.Mesh(new THREE.PlaneGeometry(doorW + 0.14, 0.06), inlayMat);
    thresholdLine.rotation.x = -Math.PI / 2;
    thresholdLine.position.set(0, 0.004, depth + 0.04);
    holder.add(thresholdLine);
    for (const sx of [-doorW / 2 - 0.04, doorW / 2 + 0.04]) {
      const runner = new THREE.Mesh(new THREE.PlaneGeometry(0.045, 3.2), inlayMat);
      runner.rotation.x = -Math.PI / 2;
      runner.position.set(sx, 0.004, depth + 1.64);
      holder.add(runner);
    }

    // 兩扇滑門
    const leaves: THREE.Mesh[] = [];
    for (const s of [-1, 1]) {
      const tex = makeLeafTexture(spec, s > 0);
      textures.push(tex);
      const leaf = new THREE.Mesh(
        new THREE.BoxGeometry(doorW / 2, doorH, 0.1),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.3 }),
      );
      leaf.position.set(s * (doorW / 4), doorH / 2, depth - 0.12);
      leaf.userData.side = s;
      leaf.userData.hubDoorIndex = spec.index;
      holder.add(leaf);
      leaves.push(leaf);
    }

    // 地面光暈
    const spillMat = new THREE.MeshBasicMaterial({
      color: spec.accent,
      alphaMap: spillTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(doorW + 1.6, 4.2), spillMat);
    spill.rotation.x = -Math.PI / 2;
    spill.position.set(0, 0.02, depth + 2.1);
    holder.add(spill);

    doors.push({
      index: spec.index,
      spec,
      x: lay.x,
      z: lay.z,
      nx: lay.nx,
      nz: lay.nz,
      open: Boolean(initialOpen[i]),
      progress: initialOpen[i] ? 1 : 0,
      leaves,
      pips,
      solvedCount: 0,
      lamp,
      lampMat,
      portalMat,
      spillMat,
    });
  });

  const applyDoor = (d: HubDoor, elapsed: number): void => {
    const p = d.progress;
    const eased = p * p * (3 - 2 * p);
    for (const leaf of d.leaves) {
      const s = leaf.userData.side as number;
      // 滑入門柱收納槽：每扇向外移動 0.85（門柱寬 0.9）
      leaf.position.x = s * (0.425 + eased * 0.85);
    }
    d.lampMat.color.setHex(d.open ? 0x36c978 : 0xe04848);
    d.portalMat.opacity = Math.min(1, eased * 1.4) * (0.82 + Math.sin(elapsed * 2.4 + d.index) * 0.12);
    d.spillMat.opacity = eased * (0.5 + Math.sin(elapsed * 1.7 + d.index) * 0.08);
    d.lamp.scale.setScalar(d.open ? 1 + Math.sin(elapsed * 3 + d.index) * 0.1 : 1);
    for (let k = 0; k < d.pips.length; k += 1) {
      const lit = k < d.solvedCount;
      (d.pips[k].material as THREE.MeshBasicMaterial).color.setHex(lit ? 0x4ade80 : 0x252b3b);
    }
  };

  const rig: HubRig = {
    group,
    doors,
    textures,
    setOpen: (index, open, instant) => {
      const d = doors.find((x) => x.index === index);
      if (!d) return;
      d.open = open;
      if (instant) d.progress = open ? 1 : 0;
    },
    setProgress: (solvedCounts) => {
      doors.forEach((d, idx) => {
        d.solvedCount = Math.max(0, Math.min(7, solvedCounts[idx] ?? 0));
        applyDoor(d, 0);
      });
    },
    update: (dt, elapsed) => {
      for (const a of hubAnimators) a(elapsed);
      for (const d of doors) {
        const target = d.open ? 1 : 0;
        if (d.progress !== target) {
          const step = dt / 1.2;
          d.progress = d.progress < target ? Math.min(target, d.progress + step) : Math.max(target, d.progress - step);
        }
        applyDoor(d, elapsed);
      }
    },
  };
  doors.forEach((d) => applyDoor(d, 0));
  return rig;
}
