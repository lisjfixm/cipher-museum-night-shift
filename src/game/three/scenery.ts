// 玻璃外景：透明拱頂溫室迴廊、夜色中庭噴泉、月光運河燈船、石拱鐵道高架列車、3D 城市天際線、鐘樓、天文台探照燈、極光與流星。
// 嚴格不新增任何 PointLight / SpotLight，全數採用自發光材質與加法混合，確保 WebGL 60FPS。

import * as THREE from 'three';

export interface HallSceneryOptions {
  centerX: number;
  width: number;
  floorY: number;
  ceilY: number;
  frontZ: number;
  backZ: number;
  accent: number;
  light: number;
  wall: number;
  chapter: number;
  chapterName: string;
  /** 大展廳內立柱的 X 座標，旗幡與天窗桁架依此排列。 */
  columnXs: number[];
  /** 各展間中心 X，吊燈籠、閱讀長椅與展示台依此排列。 */
  roomXs: number[];
  /** 各展間跨度。 */
  roomSpan: number;
}

export interface HallSceneryRig {
  group: THREE.Group;
  textures: THREE.Texture[];
  update: (dt: number, elapsed: number) => void;
}

export interface ChapterLandmarkSpec {
  chapter: number;
  id: string;
  title: string;
  leftWingTitle: string;
  rightWingTitle: string;
}

/** 九大展區專屬戶外大型時代地標清冊（純資料無 DOM 依賴，供 3D 建構與測試檢驗）。 */
export const CHAPTER_LANDMARK_SPECS: readonly ChapterLandmarkSpec[] = [
  {
    chapter: 1,
    id: 'radio_mast',
    title: '1920s 報業發報無線電塔',
    leftWingTitle: '夏普山巔光學搖臂電報塔',
    rightWingTitle: '閃爍百葉莫爾斯信號燈樓',
  },
  {
    chapter: 2,
    id: 'roman_aqueduct',
    title: '高盧軍團雙層石拱水道橋',
    leftWingTitle: '高盧凱撒軍營旋轉密碼盤陣',
    rightWingTitle: '波利比奧斯雙列火炬高台',
  },
  {
    chapter: 3,
    id: 'gothic_abbey',
    title: '文藝復興哥德玫瑰花窗修道院',
    leftWingTitle: '卡爾達諾三層鏤空轉盤方塔',
    rightWingTitle: '天體儀與巴貝奇精密齒輪柱',
  },
  {
    chapter: 4,
    id: 'escapement_monument',
    title: '精密機電三聯嚙合齒輪塔',
    leftWingTitle: '布萊切利莊園高塔與電波天線',
    rightWingTitle: '圖靈炸彈機九輪破譯轉鼓牆',
  },
  {
    chapter: 5,
    id: 'bullion_rotunda',
    title: '國家黃金總庫圓頂警戒堡壘',
    leftWingTitle: '巴比倫伊斯塔爾琉璃階梯塔廟',
    rightWingTitle: '八角金庫旋轉打孔密碼卡塔',
  },
  {
    chapter: 6,
    id: 'radio_telescopes',
    title: '雙聯穹頂射電觀測望遠鏡',
    leftWingTitle: '瑪雅奇琴伊察渦形觀星古塔',
    rightWingTitle: '大明紫金山青銅渾天儀高台',
  },
  {
    chapter: 7,
    id: 'radar_array',
    title: '冷戰對流層散射雷達陣列塔',
    leftWingTitle: '北極圈冷戰雙聯白雪雷達穹頂',
    rightWingTitle: '超長波偶極電報帷幕天線塔',
  },
  {
    chapter: 8,
    id: 'quantum_spire',
    title: '超導量子晶格光子干涉尖塔',
    leftWingTitle: '希臘柏拉圖懸浮正多面體晶陣',
    rightWingTitle: '極低溫稀釋製冷機黃銅吊盞塔',
  },
  {
    chapter: 9,
    id: 'hologram_obelisk',
    title: '二向色分光全息光學方尖碑',
    leftWingTitle: '大戰雙柱戰地莫爾斯天線塔',
    rightWingTitle: '雙聯全息稜鏡旋轉密碼日晷',
  },
] as const;

export interface CourtyardCipherRelicSpec {
  index: number;
  id: string;
  era: string;
  title: string;
  subtitle: string;
}

/** 各章節展間窗外中庭的七大歷史密碼文明露天雕塑清冊（與展間 1-7 對應）。 */
export const COURTYARD_CIPHER_RELICS: readonly CourtyardCipherRelicSpec[] = [
  {
    index: 0,
    id: 'hieroglyph_cartouche',
    era: '前2400年・古埃及',
    title: '聖書體王名框方碑與太陽船盤',
    subtitle: '尼羅河象形代換與神廟秘儀刻紋',
  },
  {
    index: 1,
    id: 'babylon_prism',
    era: '前1750年・巴比倫',
    title: '漢摩拉比六稜楔形泥柱與滾筒封蠟',
    subtitle: '兩河流域六面陶柱法典與陶釉秘記',
  },
  {
    index: 2,
    id: 'sparta_polybius',
    era: '前5-前2世紀・古希臘',
    title: '斯巴達捲木軸與雙列烽火柱',
    subtitle: '羊皮螺旋換位與 5x5 光學矩陣通訊',
  },
  {
    index: 3,
    id: 'qin_tiger_bamboo',
    era: '前221年・中國秦漢',
    title: '雲夢竹簡錯金虎符與八卦太極磐',
    subtitle: '剖竹合符雙鑰驗證與八卦象數編碼',
  },
  {
    index: 4,
    id: 'caesar_wheel',
    era: '前50年・古羅馬',
    title: '高盧軍團三階移位青銅轉輪碑',
    subtitle: 'A->D 三位平移軍令圓盤與鷹徽柱',
  },
  {
    index: 5,
    id: 'baghdad_astrolabe',
    era: '850年・巴格達智慧宮',
    title: '阿爾金迪字母頻率星盤渾儀',
    subtitle: '史上首次以統計頻率破解單表替換',
  },
  {
    index: 6,
    id: 'modern_cryptex_prism',
    era: '1467-當代・機械至量子',
    title: '五重精密密碼筒與全息光子稜鏡柱',
    subtitle: '從多表輪盤演進至超導量子密鑰分發',
  },
] as const;

const FONT = "'Noto Serif TC','PingFang TC','Microsoft JhengHei',serif";

function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeSkyPanelTexture(seed: number, accent: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const r = rng(seed * 9973 + 17);
  const acc = new THREE.Color(accent);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#040710');
  g.addColorStop(0.55, acc.clone().multiplyScalar(0.14).getStyle());
  g.addColorStop(0.88, acc.clone().multiplyScalar(0.4).getStyle());
  g.addColorStop(1, '#080c15');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 85; i += 1) {
    ctx.fillStyle = `rgba(255,248,225,${0.3 + r() * 0.65})`;
    ctx.fillRect(r() * w, r() * h * 0.65, 1.3, 1.3);
  }
  ctx.fillStyle = '#070b14';
  let x = 0;
  while (x < w) {
    const bw = 18 + r() * 24;
    const bh = 60 + r() * 110;
    const top = h - bh;
    ctx.fillRect(x, top, bw, bh);
    for (let wy = top + 8; wy < h - 8; wy += 10) {
      for (let wx = x + 4; wx < x + bw - 5; wx += 7) {
        if (r() > 0.72) {
          ctx.fillStyle = r() > 0.4 ? 'rgba(255,214,130,0.85)' : 'rgba(170,220,255,0.75)';
          ctx.fillRect(wx, wy, 2.2, 3.2);
        }
      }
    }
    ctx.fillStyle = '#070b14';
    x += bw + 2;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBuildingFacadeTexture(seed: number, accent: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const r = rng(seed * 4919 + 31);
  const acc = new THREE.Color(accent);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#121828');
  g.addColorStop(1, '#090d16');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);

  // 建築垂直肋柱
  ctx.fillStyle = '#182135';
  for (let x = 8; x < 256; x += 32) {
    ctx.fillRect(x, 0, 4, 512);
  }

  // 發光窗格
  const cols = 8;
  const rows = 24;
  for (let row = 1; row < rows - 1; row += 1) {
    const litBand = r() > 0.25;
    for (let col = 0; col < cols; col += 1) {
      if (litBand && r() > 0.42) {
        const warm = r() > 0.35;
        ctx.fillStyle = warm
          ? `rgba(255,216,138,${0.55 + r() * 0.4})`
          : `rgba(${Math.round(acc.r * 160 + 80)},${Math.round(acc.g * 160 + 95)},255,${0.45 + r() * 0.4})`;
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

function makeClockDialTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 120);
  g.addColorStop(0, '#fff7dc');
  g.addColorStop(0.85, '#f2d99a');
  g.addColorStop(1, '#b88a38');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3c2a12';
  ctx.lineWidth = 8;
  ctx.stroke();
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
    ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
    ctx.lineWidth = i % 3 === 0 ? 6 : 3;
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMoonTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const r = rng(2026);
  const g = ctx.createRadialGradient(110, 108, 10, 128, 128, 124);
  g.addColorStop(0, '#fffdf4');
  g.addColorStop(0.7, '#f5ebd0');
  g.addColorStop(1, '#cbbba0');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 24; i += 1) {
    ctx.fillStyle = `rgba(145,134,118,${0.12 + r() * 0.22})`;
    ctx.beginPath();
    ctx.arc(44 + r() * 168, 44 + r() * 168, 5 + r() * 18, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeAuroraTexture(accent: number, light: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const acc = new THREE.Color(accent);
  const lgt = new THREE.Color(light);
  const v = ctx.createLinearGradient(0, 0, 0, 128);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.35, `rgba(${Math.round(lgt.r * 255)},${Math.round(lgt.g * 255)},${Math.round(lgt.b * 255)},0.65)`);
  v.addColorStop(0.7, `rgba(${Math.round(acc.r * 255)},${Math.round(acc.g * 255)},${Math.round(acc.b * 255)},0.85)`);
  v.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 512, 128);

  const r = rng(88);
  for (let i = 0; i < 64; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${0.05 + r() * 0.16})`;
    ctx.fillRect(r() * 512, 16, 3 + r() * 8, 96);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function makeCloudTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  for (const [cx, cy, rx, ry, a] of [
    [70, 56, 56, 22, 0.25],
    [126, 46, 70, 28, 0.34],
    [182, 56, 52, 20, 0.24],
  ]) {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    g.addColorStop(0, `rgba(180,205,240,${a})`);
    g.addColorStop(1, 'rgba(180,205,240,0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.restore();
    ctx.fill();
  }
  return new THREE.CanvasTexture(c);
}

function makeSkyBackdropTexture(accent: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const acc = new THREE.Color(accent);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#02040a');
  g.addColorStop(0.45, '#070c1a');
  g.addColorStop(0.82, acc.clone().multiplyScalar(0.28).lerp(new THREE.Color('#131b30'), 0.55).getStyle());
  g.addColorStop(1, '#090c14');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBannerTexture(glyph: string, accent: number, sub: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 640;
  const ctx = c.getContext('2d')!;
  const col = new THREE.Color(accent);
  const base = col.clone().multiplyScalar(0.34).getStyle();
  const g = ctx.createLinearGradient(0, 0, 0, 640);
  g.addColorStop(0, base);
  g.addColorStop(1, col.clone().multiplyScalar(0.16).getStyle());
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 600);
  ctx.beginPath();
  ctx.moveTo(0, 600);
  ctx.lineTo(128, 640);
  ctx.lineTo(256, 600);
  ctx.fill();
  ctx.strokeStyle = col.getStyle();
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, 232, 580);
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, 208, 556);
  ctx.fillStyle = col.getStyle();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 150px ${FONT}`;
  ctx.fillText(glyph, 128, 240);
  ctx.font = `600 26px ${FONT}`;
  ctx.fillStyle = '#f4ead2';
  ctx.fillText(sub, 128, 420);
  ctx.strokeStyle = 'rgba(244,234,210,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(60, 370);
  ctx.lineTo(196, 370);
  ctx.moveTo(60, 470);
  ctx.lineTo(196, 470);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(128, 520, 22, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGlowTexture(): THREE.CanvasTexture {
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

function makeRoseWindowTexture(accent: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const col = new THREE.Color(accent);
  const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 122);
  g.addColorStop(0, '#fff7d6');
  g.addColorStop(0.45, col.getStyle());
  g.addColorStop(0.85, '#6c2d7a');
  g.addColorStop(1, '#121521');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#181a24';
  ctx.lineWidth = 6;
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + Math.cos(a) * 120, 128 + Math.sin(a) * 120);
    ctx.stroke();
  }
  for (const r of [42, 82, 118]) {
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildChapterSignatureLandmark(
  o: HallSceneryOptions,
  stone: THREE.MeshStandardMaterial,
  darkStone: THREE.MeshStandardMaterial,
  ironMat: THREE.MeshStandardMaterial,
  brass: THREE.MeshStandardMaterial,
  glow: THREE.CanvasTexture,
  shaftAlpha: THREE.CanvasTexture,
  textures: THREE.Texture[],
  animators: ((dt: number, t: number) => void)[],
): THREE.Group {
  const lm = new THREE.Group();
  lm.position.set(o.centerX - 3.5, 0, o.backZ + 20.8);

  // 砌石島台基底偏後放置於運河後岸側（避開 canalZ + 1.5 航道與高架橋）
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.5, 1.5), darkStone);
  plinth.position.set(0, 0.25, 0.72);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.22, 1.75), stone);
  deck.position.set(0, 1.08, 0.72);
  lm.add(plinth, deck);

  const stage = new THREE.Group();
  stage.position.set(0, 1.2, 0.72);
  lm.add(stage);

  const foglessGold = new THREE.MeshBasicMaterial({ color: 0xffd580, fog: false, toneMapped: false });
  const foglessAccent = new THREE.MeshBasicMaterial({ color: o.accent, fog: false, toneMapped: false });
  const foglessLight = new THREE.MeshBasicMaterial({ color: o.light, fog: false, toneMapped: false });
  const foglessDark = new THREE.MeshBasicMaterial({ color: 0x181e2c, fog: false });

  switch (o.chapter) {
    case 1: {
      // 第 1 章：1920s 報業大樓鋼構無線電發報鐵塔 ＋ 摩斯電波擴散環
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(2.6, 4.2, 1.4), darkStone);
      bldg.position.y = 2.1;
      const winBand = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.45, 1.44), foglessGold);
      winBand.position.y = 3.35;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.75, 10.5, 4), ironMat);
      mast.position.y = 9.4;
      const cross1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.14), brass);
      cross1.position.y = 11.4;
      const cross2 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.12), brass);
      cross2.position.y = 13.0;
      const tip = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xff4b5c, fog: false, toneMapped: false }),
      );
      tip.position.y = 14.8;
      stage.add(bldg, winBand, mast, cross1, cross2, tip);

      const pulseRings: { mesh: THREE.Mesh; offset: number }[] = [];
      for (let k = 0; k < 3; k += 1) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.7, 0.88, 28),
          new THREE.MeshBasicMaterial({
            color: o.light,
            transparent: true,
            opacity: 0.7,
            side: THREE.DoubleSide,
            fog: false,
            toneMapped: false,
          }),
        );
        ring.position.y = 14.8;
        stage.add(ring);
        pulseRings.push({ mesh: ring, offset: k * 0.6 });
      }
      animators.push((_dt, t) => {
        tip.visible = Math.sin(t * 5.2) > 0;
        pulseRings.forEach((pr) => {
          const u = ((t * 0.55 + pr.offset) % 1.8) / 1.8;
          const sc = 0.6 + u * 4.2;
          pr.mesh.scale.setScalar(sc);
          (pr.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - u) * 0.68;
        });
      });
      break;
    }

    case 2: {
      // 第 2 章：高盧軍團雙層石拱水道橋 ＋ 五座躍動火盆
      const topEnt = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.75, 1.3), stone);
      topEnt.position.y = 9.2;
      const midEnt = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.6, 1.35), darkStone);
      midEnt.position.y = 4.9;
      stage.add(topEnt, midEnt);
      for (let i = 0; i < 5; i += 1) {
        const px = (i - 2) * 2.0;
        const pierLow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 4.9, 1.2), stone);
        pierLow.position.set(px, 2.45, 0);
        const pierHi = new THREE.Mesh(new THREE.BoxGeometry(0.52, 4.0, 1.1), stone);
        pierHi.position.set(px, 7.0, 0);
        stage.add(pierLow, pierHi);
      }
      const flames: THREE.Mesh[] = [];
      for (let i = 0; i < 5; i += 1) {
        const bx = (i - 2) * 2.0;
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.16, 0.35, 10), brass);
        bowl.position.set(bx, 9.75, 0);
        const flame = new THREE.Mesh(
          new THREE.ConeGeometry(0.24, 0.82, 10),
          new THREE.MeshBasicMaterial({ color: 0xffa73b, fog: false, toneMapped: false }),
        );
        flame.position.set(bx, 10.28, 0);
        stage.add(bowl, flame);
        flames.push(flame);
      }
      animators.push((_dt, t) => {
        flames.forEach((f, idx) => {
          f.scale.set(1, 0.85 + Math.sin(t * 8.2 + idx * 1.3) * 0.25, 1);
        });
      });
      break;
    }

    case 3: {
      // 第 3 章：哥德雙尖塔修道院鐘樓 ＋ 彩繪發光玫瑰花窗
      const nave = new THREE.Mesh(new THREE.BoxGeometry(4.4, 7.2, 1.5), darkStone);
      nave.position.y = 3.6;
      const gable = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.2, 4), stone);
      gable.rotation.y = Math.PI / 4;
      gable.position.y = 8.8;
      stage.add(nave, gable);
      for (const sx of [-2.4, 2.4]) {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(1.2, 10.2, 1.35), darkStone);
        tower.position.set(sx, 5.1, 0);
        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.88, 3.8, 4), brass);
        spire.rotation.y = Math.PI / 4;
        spire.position.set(sx, 12.1, 0);
        stage.add(tower, spire);
      }
      const roseTex = makeRoseWindowTexture(o.accent);
      textures.push(roseTex);
      const roseMat = new THREE.MeshBasicMaterial({
        map: roseTex,
        fog: false,
        toneMapped: false,
        side: THREE.DoubleSide,
      });
      const rose = new THREE.Mesh(new THREE.CircleGeometry(1.18, 24), roseMat);
      rose.position.set(0, 5.1, -0.78);
      rose.rotation.y = Math.PI;
      const roseFrame = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.08, 8, 28), brass);
      roseFrame.position.set(0, 5.1, -0.77);
      stage.add(roseFrame, rose);
      animators.push((_dt, t) => {
        const s = 1 + Math.sin(t * 1.4) * 0.02;
        rose.scale.setScalar(s);
      });
      break;
    }

    case 4: {
      // 第 4 章：巨型三聯嚙合黃銅齒輪紀念塔
      const pylonL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 11.4, 0.7), darkStone);
      pylonL.position.set(-2.3, 5.7, 0.2);
      const pylonR = pylonL.clone();
      pylonR.position.x = 2.3;
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.55, 0.8), brass);
      bridge.position.set(0, 11.4, 0.2);
      stage.add(pylonL, pylonR, bridge);

      const mkGear = (radius: number, teeth: number, mat: THREE.Material) => {
        const g = new THREE.Group();
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.82, radius * 0.82, 0.24, 24), mat);
        hub.rotation.x = Math.PI / 2;
        const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.88, radius * 0.08, 8, 28), foglessGold);
        g.add(hub, rim);
        for (let k = 0; k < teeth; k += 1) {
          const a = (k / teeth) * Math.PI * 2;
          const tooth = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.22, radius * 0.26, 0.28), mat);
          tooth.position.set(Math.cos(a) * radius * 0.96, Math.sin(a) * radius * 0.96, 0);
          tooth.rotation.z = a;
          g.add(tooth);
        }
        return g;
      };
      const gear1 = mkGear(2.1, 12, brass);
      gear1.position.set(-0.65, 5.4, -0.15);
      const gear2 = mkGear(1.35, 8, stone);
      gear2.position.set(1.55, 8.2, -0.15);
      const gear3 = mkGear(1.05, 8, brass);
      gear3.position.set(-1.35, 9.4, -0.15);
      stage.add(gear1, gear2, gear3);
      animators.push((dt) => {
        gear1.rotation.z += dt * 0.45;
        gear2.rotation.z -= dt * 0.675;
        gear3.rotation.z -= dt * 0.675;
      });
      break;
    }

    case 5: {
      // 第 5 章：黃金總庫圓頂裝甲堡壘 ＋ 雙守望塔掃描探照光束
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.9, 5.0, 12), darkStone);
      drum.position.y = 2.5;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(2.6, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), foglessGold);
      dome.position.y = 5.0;
      const vaultDoor = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.16, 10, 28), brass);
      vaultDoor.position.set(0, 2.4, -2.55);
      stage.add(drum, dome, vaultDoor);

      const towers: { pv: THREE.Group; ph: number }[] = [];
      for (const [tx, ph] of [
        [-3.4, 0],
        [3.4, 1.8],
      ]) {
        const wt = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 9.2, 8), stone);
        wt.position.set(tx, 4.6, 0);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), foglessGold);
        cap.position.set(tx, 9.5, 0);
        const pv = new THREE.Group();
        pv.position.set(tx, 9.5, 0);
        const beam = new THREE.Mesh(
          new THREE.ConeGeometry(1.4, 14, 12, 1, true),
          new THREE.MeshBasicMaterial({
            color: 0xffd580,
            alphaMap: shaftAlpha,
            transparent: true,
            opacity: 0.18,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
            fog: false,
            toneMapped: false,
          }),
        );
        beam.rotation.x = Math.PI * 0.62;
        beam.position.set(0, 1.8, -6.2);
        pv.add(beam);
        stage.add(wt, cap, pv);
        towers.push({ pv, ph });
      }
      animators.push((_dt, t) => {
        towers.forEach((tw) => {
          tw.pv.rotation.y = Math.sin(t * 0.65 + tw.ph) * 0.55;
        });
      });
      break;
    }

    case 6: {
      // 第 6 章：雙聯射電觀測望遠鏡碟盤 ＋ 懸浮黃道赤道星環
      const dishes: THREE.Group[] = [];
      for (const [dx, dy, dz, scale] of [
        [-2.0, 5.2, 0, 1.0],
        [2.2, 4.4, 0.2, 0.82],
      ]) {
        const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * scale, 0.55 * scale, dy, 12), stone);
        ped.position.set(dx, dy / 2, dz);
        const dishPv = new THREE.Group();
        dishPv.position.set(dx, dy, dz);
        const bowl = new THREE.Mesh(
          new THREE.SphereGeometry(1.9 * scale, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.42),
          new THREE.MeshBasicMaterial({ color: 0x3b4d70, fog: false, side: THREE.DoubleSide }),
        );
        bowl.rotation.x = Math.PI * 0.68;
        const rim = new THREE.Mesh(new THREE.TorusGeometry(1.85 * scale, 0.06, 8, 28), foglessAccent);
        rim.rotation.x = Math.PI * 0.18;
        rim.position.set(0, 0.45 * scale, -0.35 * scale);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), foglessLight);
        beacon.position.set(0, 1.15 * scale, -1.1 * scale);
        dishPv.add(bowl, rim, beacon);
        stage.add(ped, dishPv);
        dishes.push(dishPv);
      }
      const armSphere = new THREE.Group();
      armSphere.position.set(0, 9.8, 0);
      const rA = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.055, 8, 28), brass);
      const rB = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.05, 8, 24), foglessLight);
      rB.rotation.x = Math.PI / 3;
      armSphere.add(rA, rB);
      stage.add(armSphere);
      animators.push((dt, t) => {
        dishes.forEach((d, i) => {
          d.rotation.x = -0.25 + Math.sin(t * 0.35 + i * 1.4) * 0.22;
          d.rotation.y = Math.cos(t * 0.24 + i) * 0.25;
        });
        armSphere.rotation.y += dt * 0.4;
        armSphere.rotation.z += dt * 0.22;
      });
      break;
    }

    case 7: {
      // 第 7 章：冷戰對流層散射雷達陣列塔（360 度旋轉雷達網格碟盤＋翡翠掃描扇）
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.95, 9.0, 8), ironMat);
      mast.position.y = 4.5;
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.45, 12), brass);
      collar.position.y = 8.9;
      stage.add(mast, collar);

      const radarHead = new THREE.Group();
      radarHead.position.y = 9.8;
      const dish = new THREE.Mesh(
        new THREE.SphereGeometry(2.1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.36),
        foglessDark,
      );
      dish.rotation.x = -Math.PI / 2;
      const dishTrim = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.08, 8, 24), foglessAccent);
      const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.5, 8), foglessGold);
      horn.rotation.x = Math.PI / 2;
      horn.position.z = -1.2;
      const sweepFan = new THREE.Mesh(
        new THREE.CircleGeometry(6.8, 18, -0.35, 0.7),
        new THREE.MeshBasicMaterial({
          color: 0x38d9a9,
          transparent: true,
          opacity: 0.18,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
          toneMapped: false,
        }),
      );
      sweepFan.rotation.x = Math.PI / 2;
      sweepFan.rotation.z = -Math.PI / 2;
      radarHead.add(dish, dishTrim, horn, sweepFan);
      stage.add(radarHead);
      animators.push((dt) => {
        radarHead.rotation.y += dt * 0.75;
      });
      break;
    }

    case 8: {
      // 第 8 章：超導量子晶格光子干涉尖塔（三正交紫晶電漿環＋垂直雷射光柱）
      for (const sx of [-1.8, 1.8]) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.48, 10.6, 0.65), darkStone);
        fin.position.set(sx, 5.3, 0);
        stage.add(fin);
      }
      const qRings: THREE.Mesh[] = [];
      for (let k = 0; k < 3; k += 1) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.75 - k * 0.34, 0.065, 10, 32),
          k % 2 === 0 ? foglessAccent : foglessLight,
        );
        ring.position.y = 7.2;
        ring.rotation.set(k * 0.7, k * 1.1, 0);
        stage.add(ring);
        qRings.push(ring);
      }
      const qCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), foglessLight);
      qCore.position.y = 7.2;
      const qBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.65, 22, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: o.accent,
          transparent: true,
          opacity: 0.24,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
          toneMapped: false,
        }),
      );
      qBeam.position.y = 11.5;
      stage.add(qCore, qBeam);
      animators.push((dt, t) => {
        qRings[0].rotation.x += dt * 0.9;
        qRings[1].rotation.y += dt * 1.1;
        qRings[2].rotation.z -= dt * 1.3;
        qCore.rotation.y = t * 1.5;
      });
      break;
    }

    case 9:
    default: {
      // 第 9 章：二向色分光全息光學方尖碑（懸浮巨型晶格菱碑 ＋ 6 層全息干涉光環）
      const emitter = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.0, 0.85, 6), foglessDark);
      emitter.position.y = 0.425;
      const obelisk = new THREE.Mesh(new THREE.OctahedronGeometry(1.45, 0), foglessAccent);
      obelisk.scale.set(0.65, 3.2, 0.65);
      obelisk.position.y = 7.2;
      const hBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.85, 22, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.22,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
          toneMapped: false,
        }),
      );
      hBeam.position.y = 11.4;
      stage.add(emitter, obelisk, hBeam);

      const haloRings: THREE.Mesh[] = [];
      for (let k = 0; k < 6; k += 1) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.95 + k * 0.24, 0.045, 8, 32),
          k % 2 === 0 ? foglessLight : foglessAccent,
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 2.4 + k * 1.85;
        stage.add(ring);
        haloRings.push(ring);
      }
      animators.push((_dt, t) => {
        obelisk.rotation.y = t * 0.45;
        obelisk.position.y = 7.2 + Math.sin(t * 1.2) * 0.35;
        haloRings.forEach((hr, idx) => {
          const s = 0.92 + Math.sin(t * 2.0 + idx * 0.75) * 0.14;
          hr.scale.set(s, s, 1);
          hr.position.y = 2.4 + idx * 1.85 + Math.cos(t * 1.5 + idx) * 0.2;
        });
      });
      break;
    }
  }

  return lm;
}

function makeShaftAlphaTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.6, '#555555');
  g.addColorStop(1, '#000000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 8, 128);
  return new THREE.CanvasTexture(c);
}

function archShape(w: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  const rr = w / 2;
  s.moveTo(-rr, 0);
  s.lineTo(rr, 0);
  s.lineTo(rr, h - rr);
  s.absarc(0, h - rr, rr, 0, Math.PI, false);
  s.lineTo(-rr, 0);
  return s;
}

function archGeometry(w: number, h: number): THREE.ShapeGeometry {
  const geo = new THREE.ShapeGeometry(archShape(w, h), 24);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    uv.setXY(i, (pos.getX(i) + w / 2) / w, pos.getY(i) / h);
  }
  uv.needsUpdate = true;
  return geo;
}

function makeAncientScriptPlaqueTexture(relicIdx: number, accentHex: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 288;
  const ctx = c.getContext('2d')!;
  const relic = COURTYARD_CIPHER_RELICS[relicIdx % COURTYARD_CIPHER_RELICS.length]!;
  const accent = `#${new THREE.Color(accentHex).getHexString()}`;

  ctx.fillStyle = '#12161e';
  ctx.fillRect(0, 0, 512, 288);
  ctx.strokeStyle = '#d7b060';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 492, 268);
  ctx.strokeStyle = 'rgba(215, 176, 96, 0.36)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(20, 20, 472, 248);

  // 右側歷史文字說明欄
  ctx.fillStyle = accent;
  ctx.font = `700 18px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(relic.era, 178, 66);

  ctx.fillStyle = '#f6ebd2';
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText(relic.title.slice(0, 15), 178, 110);

  ctx.fillStyle = '#c4b89d';
  ctx.font = `500 16px ${FONT}`;
  ctx.fillText(relic.subtitle.slice(0, 20), 178, 152);
  ctx.fillText('V 窗景解說 | 對應展間歷史線索', 178, 228);

  // 左側時代專屬幾何密碼徽章（無 Emoji，純幾何線稿）
  const cx = 96;
  const cy = 144;
  ctx.strokeStyle = '#f3cb74';
  ctx.fillStyle = 'rgba(243, 203, 116, 0.22)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const kind = relicIdx % 7;
  if (kind === 0) {
    // 聖書體王名框與安卡符號
    ctx.strokeRect(cx - 24, cy - 34, 48, 68);
    ctx.beginPath();
    ctx.arc(cx, cy - 10, 11, 0, Math.PI * 2);
    ctx.moveTo(cx, cy + 1);
    ctx.lineTo(cx, cy + 25);
    ctx.moveTo(cx - 14, cy + 11);
    ctx.lineTo(cx + 14, cy + 11);
    ctx.stroke();
  } else if (kind === 1) {
    // 巴比倫楔形三刻印
    ctx.fillStyle = '#f3cb74';
    for (let k = -1; k <= 1; k++) {
      const y = cy + k * 18;
      ctx.beginPath();
      ctx.moveTo(cx - 26, y - 5);
      ctx.lineTo(cx + 18, y);
      ctx.lineTo(cx - 26, y + 5);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 2) {
    // 波利比奧斯 5x5 矩陣
    for (let r = 0; r < 5; r++) {
      for (let col = 0; col < 5; col++) {
        ctx.fillStyle = (r + col) % 2 === 0 ? '#f3cb74' : 'rgba(243,203,116,0.28)';
        ctx.fillRect(cx - 28 + col * 12, cy - 28 + r * 12, 8, 8);
      }
    }
  } else if (kind === 3) {
    // 秦虎符對開與八卦線
    ctx.beginPath();
    ctx.arc(cx - 8, cy, 24, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 8, cy, 24, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
  } else if (kind === 4) {
    // 凱撒雙環平移輪
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f6ebd2';
    ctx.font = '700 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('A->D', cx, cy + 5);
  } else if (kind === 5) {
    // 阿爾金迪星盤頻率條紋
    ctx.fillStyle = '#f3cb74';
    const bars = [18, 42, 26, 52, 30, 14];
    bars.forEach((bh, i) => {
      ctx.fillRect(cx - 32 + i * 11, cy + 28 - bh, 7, bh);
    });
  } else {
    // 量子八面體菱晶核心
    ctx.beginPath();
    ctx.moveTo(cx, cy - 34);
    ctx.lineTo(cx + 28, cy);
    ctx.lineTo(cx, cy + 34);
    ctx.lineTo(cx - 28, cy);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 28, cy);
    ctx.lineTo(cx + 28, cy);
    ctx.moveTo(cx, cy - 34);
    ctx.lineTo(cx, cy + 34);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCourtyardCipherRelics(
  o: HallSceneryOptions,
  gardenY: number,
  fXs: number[],
  stone: THREE.Material,
  darkStone: THREE.Material,
  ironMat: THREE.Material,
  brass: THREE.Material,
  glow: THREE.Texture,
  textures: THREE.Texture[],
  animators: ((dt: number, t: number) => void)[],
): THREE.Group {
  const root = new THREE.Group();
  const basaltMat = new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 0.72, metalness: 0.16 });
  const clayMat = new THREE.MeshStandardMaterial({ color: 0xab7d4c, roughness: 0.78, metalness: 0.06 });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xbda172, roughness: 0.82, metalness: 0.05 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xb87344, roughness: 0.36, metalness: 0.78 });
  const emeraldMat = new THREE.MeshBasicMaterial({ color: 0x45f2b6, toneMapped: false });
  const accentStripMat = new THREE.MeshBasicMaterial({ color: o.accent, toneMapped: false });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff9436, transparent: true, opacity: 0.92, toneMapped: false });

  o.roomXs.forEach((origRx, idx) => {
    const relicIdx = idx % COURTYARD_CIPHER_RELICS.length;
    // 自動閃避噴水池軸線，維持清晰賞景走廊
    let rx = origRx;
    if (fXs.some((fx) => Math.abs(rx - fx) < 2.6)) {
      rx += rx >= o.centerX ? 1.9 : -1.9;
    }

    const g = new THREE.Group();
    g.position.set(rx, gardenY, o.backZ + 3.7);
    g.rotation.y = Math.PI;

    const plinthBase = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.4, 1.4), darkStone);
    plinthBase.position.y = 0.2;
    const plinthCap = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.65, 1.15), basaltMat);
    plinthCap.position.y = 0.72;
    const rim = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.08, 1.24), brass);
    rim.position.y = 1.08;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.05, 0.06), accentStripMat);
    strip.position.set(0, 1.13, 0.56);

    const plaqueTex = makeAncientScriptPlaqueTexture(relicIdx, o.accent);
    textures.push(plaqueTex);
    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.36, 0.54),
      new THREE.MeshBasicMaterial({ map: plaqueTex, toneMapped: false }),
    );
    plaque.position.set(0, 0.72, 0.585);
    g.add(plinthBase, plinthCap, rim, strip, plaque);

    if (relicIdx === 0) {
      // 古埃及聖書體王名框方尖碑＋旋轉太陽船輪
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 2.35, 4), sandMat);
      shaft.rotation.y = Math.PI / 4;
      shaft.position.y = 2.28;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.52, 4), brass);
      cap.rotation.y = Math.PI / 4;
      cap.position.y = 3.72;
      const sunHalo = new THREE.Group();
      sunHalo.position.set(0, 2.65, 0);
      const sunRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 8, 28), brass);
      const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), accentStripMat);
      sunOrb.position.set(0, 0.62, 0);
      sunHalo.add(sunRing, sunOrb);
      g.add(shaft, cap, sunHalo);
      animators.push((_dt, t) => {
        sunHalo.rotation.z = t * 0.42;
      });
    } else if (relicIdx === 1) {
      // 巴比倫漢摩拉比六稜楔形泥柱＋滾筒石印
      const prism = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 1.85, 6), clayMat);
      prism.position.y = 2.08;
      const prismCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.25, 6), brass);
      prismCrown.position.y = 3.12;
      g.add(prism, prismCrown);
      for (const sx of [-0.62, 0.62]) {
        const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.42, 12), stone);
        seal.position.set(sx, 1.32, 0.22);
        seal.rotation.z = sx > 0 ? -0.25 : 0.25;
        g.add(seal);
      }
      animators.push((_dt, t) => {
        prism.rotation.y = t * 0.32;
        prismCrown.rotation.y = t * 0.32;
      });
    } else if (relicIdx === 2) {
      // 斯巴達捲木密碼棒＋古希臘雙列火炬柱
      const baton = new THREE.Group();
      baton.position.set(0, 2.02, 0);
      baton.rotation.z = 0.24;
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.45, 8), clayMat);
      staff.rotation.z = Math.PI / 2;
      baton.add(staff);
      for (let r = -2; r <= 2; r++) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.03, 6, 16), stone);
        band.rotation.y = Math.PI / 2 + 0.15;
        band.position.x = r * 0.24;
        baton.add(band);
      }
      g.add(baton);
      const torchFlames: THREE.Mesh[] = [];
      for (const sx of [-0.68, 0.68]) {
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.08, 0.45, 8), ironMat);
        bowl.position.set(sx, 1.34, 0);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.36, 8), flameMat.clone());
        flame.position.set(sx, 1.72, 0);
        torchFlames.push(flame);
        g.add(bowl, flame);
      }
      animators.push((_dt, t) => {
        baton.rotation.x = t * 0.48;
        torchFlames.forEach((fm, fi) => {
          const p = 0.85 + Math.sin(t * 7.5 + fi * 1.7) * 0.18;
          fm.scale.set(p, p * 1.12, p);
        });
      });
    } else if (relicIdx === 3) {
      // 中國雲夢秦簡錯金虎符與旋轉八卦太極盤
      const splitRings = new THREE.Group();
      splitRings.position.y = 1.98;
      const halfL = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.09, 8, 18, Math.PI), brass);
      halfL.rotation.z = Math.PI / 2;
      const halfR = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.09, 8, 18, Math.PI), copperMat);
      halfR.rotation.z = -Math.PI / 2;
      const bagua = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 8), basaltMat);
      bagua.rotation.x = Math.PI / 2;
      splitRings.add(halfL, halfR, bagua);
      g.add(splitRings);
      animators.push((_dt, t) => {
        const sep = (0.5 - 0.5 * Math.cos(t * 0.9 + idx)) * 0.14;
        halfL.position.x = -sep;
        halfR.position.x = sep;
        bagua.rotation.y = t * 0.35;
      });
    } else if (relicIdx === 4) {
      // 羅馬高盧三階凱撒平移銅輪與鷹徽柱
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.55, 10), stone);
      post.position.y = 1.88;
      const outerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.075, 8, 24), copperMat);
      outerWheel.position.set(0, 2.25, 0.08);
      const innerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 8, 20), brass);
      innerWheel.position.set(0, 2.25, 0.14);
      const eagle = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), brass);
      eagle.scale.set(1.6, 0.85, 0.6);
      eagle.position.set(0, 3.05, 0);
      g.add(post, outerWheel, innerWheel, eagle);
      animators.push((_dt, t) => {
        outerWheel.rotation.z = t * 0.25;
        innerWheel.rotation.z = -t * 0.52;
      });
    } else if (relicIdx === 5) {
      // 巴格達智慧宮阿爾金迪三軸渾天星盤
      const cradle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.72, 12), ironMat);
      cradle.position.y = 1.46;
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.045, 8, 28), brass);
      ringA.position.y = 2.24;
      const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 8, 24), copperMat);
      ringB.position.y = 2.24;
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), emeraldMat);
      core.position.y = 2.24;
      g.add(cradle, ringA, ringB, core);
      animators.push((_dt, t) => {
        ringA.rotation.y = t * 0.48;
        ringA.rotation.x = Math.sin(t * 0.35) * 0.35;
        ringB.rotation.x = t * 0.65;
        ringB.rotation.z = t * 0.32;
        core.rotation.y = -t * 0.9;
      });
    } else {
      // 當代五重密碼筒與全息光子稜鏡核心
      const collars: THREE.Mesh[] = [];
      for (let k = 0; k < 5; k++) {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.18, 12), k % 2 === 0 ? brass : copperMat);
        ring.position.y = 1.42 + k * 0.22;
        collars.push(ring);
        g.add(ring);
      }
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), emeraldMat);
      crystal.position.y = 2.74;
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glow,
          color: o.light,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      halo.scale.set(1.6, 1.6, 1);
      halo.position.copy(crystal.position);
      g.add(crystal, halo);
      animators.push((_dt, t) => {
        collars.forEach((cMesh, ci) => {
          cMesh.rotation.y = t * (ci % 2 === 0 ? 0.55 : -0.45) + ci * 0.7;
        });
        crystal.rotation.y = t * 0.85;
        crystal.position.y = 2.74 + Math.sin(t * 2.1) * 0.08;
        halo.position.y = crystal.position.y;
      });
    }

    root.add(g);
  });

  return root;
}

function buildChapterWingLandmarks(
  o: HallSceneryOptions,
  darkStone: THREE.Material,
  stone: THREE.Material,
  ironMat: THREE.Material,
  brass: THREE.Material,
  glow: THREE.Texture,
  textures: THREE.Texture[],
  animators: ((dt: number, t: number) => void)[],
): THREE.Group {
  const root = new THREE.Group();
  const chIdx = ((Math.max(1, o.chapter) - 1) % 9) + 1;
  const leftX = o.centerX - Math.max(11.5, Math.min(22.5, o.width * 0.31));
  const rightX = o.centerX + Math.max(10.5, Math.min(17.5, o.width * 0.25));
  const wingZ = o.backZ + 20.6;

  const copperMat = new THREE.MeshStandardMaterial({ color: 0xb67242, roughness: 0.36, metalness: 0.78 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xa27444, roughness: 0.78, metalness: 0.06 });
  const lapisMat = new THREE.MeshStandardMaterial({ color: 0x1a447c, roughness: 0.42, metalness: 0.22 });
  const whiteDomeMat = new THREE.MeshStandardMaterial({ color: 0xdce4ee, roughness: 0.4, metalness: 0.14 });
  const cyanNeonMat = new THREE.MeshBasicMaterial({ color: 0x52ecff, toneMapped: false });
  const amberNeonMat = new THREE.MeshBasicMaterial({ color: 0xffc65c, toneMapped: false });
  const crimsonMat = new THREE.MeshBasicMaterial({ color: 0xff4c58, toneMapped: false });
  const accentGlowMat = new THREE.MeshBasicMaterial({ color: o.accent, toneMapped: false });

  const leftG = new THREE.Group();
  leftG.position.set(leftX, 0, wingZ);
  const rightG = new THREE.Group();
  rightG.position.set(rightX, 0, wingZ);

  if (chIdx === 1) {
    // 1. 左翼：夏普山巔光學搖臂電報塔；右翼：百葉莫爾斯信號燈樓
    const lHill = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 2.2, 8), darkStone);
    lHill.position.y = 1.1;
    const lTower = new THREE.Mesh(new THREE.BoxGeometry(2.0, 7.6, 2.0), stone);
    lTower.position.y = 6.0;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.4, 8), ironMat);
    mast.position.y = 11.8;
    const reg = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.22, 0.18), brass);
    reg.position.y = 13.4;
    const armL = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 0.16), amberNeonMat);
    armL.position.set(-1.85, 13.4, 0.12);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.22, 0.16), amberNeonMat);
    armR.position.set(1.85, 13.4, 0.12);
    leftG.add(lHill, lTower, mast, reg, armL, armR);
    animators.push((_dt, t) => {
      reg.rotation.z = Math.sin(t * 0.7) * 0.65;
      armL.rotation.z = Math.cos(t * 1.1) * 1.1;
      armR.rotation.z = -Math.sin(t * 1.3) * 1.1;
    });

    const rHouse = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.0, 8.8, 8), darkStone);
    rHouse.position.y = 4.4;
    const shutter = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.3, 12), brass);
    shutter.position.y = 9.45;
    const lampEye = new THREE.Mesh(new THREE.SphereGeometry(0.65, 14, 12), amberNeonMat);
    lampEye.position.y = 9.45;
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glow,
        color: 0xffd072,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.position.y = 9.45;
    halo.scale.set(4.5, 4.5, 1);
    rightG.add(rHouse, shutter, lampEye, halo);
    animators.push((_dt, t) => {
      const mBit = Math.sin(t * 4.5) > 0 ? 1 : 0.18;
      halo.scale.set(4.8 * mBit, 4.8 * mBit, 1);
      lampEye.scale.setScalar(0.5 + 0.5 * mBit);
    });
  } else if (chIdx === 2) {
    // 2. 左翼：高盧凱撒軍營旋轉密碼盤陣；右翼：波利比奧斯雙列火炬高台
    const fort = new THREE.Mesh(new THREE.BoxGeometry(3.6, 5.8, 3.2), stone);
    fort.position.y = 2.9;
    const wheelOut = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.24, 10, 28), copperMat);
    wheelOut.position.y = 7.9;
    const wheelIn = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.2, 10, 24), brass);
    wheelIn.position.y = 7.9;
    leftG.add(fort, wheelOut, wheelIn);
    animators.push((_dt, t) => {
      wheelOut.rotation.z = t * 0.24;
      wheelIn.rotation.z = -t * 0.45;
    });

    const pBase = new THREE.Mesh(new THREE.BoxGeometry(4.4, 6.2, 2.2), darkStone);
    pBase.position.y = 3.1;
    rightG.add(pBase);
    const wingFlames: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const bx = -1.75 + i * 0.7;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.1, 0.6, 8), ironMat);
      bowl.position.set(bx, 6.5, 0);
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.72, 8), amberNeonMat.clone());
      fl.position.set(bx, 7.15, 0);
      wingFlames.push(fl);
      rightG.add(bowl, fl);
    }
    animators.push((_dt, t) => {
      wingFlames.forEach((f, fi) => {
        const active = Math.sin(t * 2.1 + fi * 0.9) > -0.2;
        f.scale.setScalar(active ? 1.15 : 0.3);
      });
    });
  } else if (chIdx === 3) {
    // 3. 左翼：卡爾達諾三層鏤空轉盤方塔；右翼：天體儀與齒輪柱
    const tower = new THREE.Mesh(new THREE.BoxGeometry(2.8, 10.2, 2.8), stone);
    tower.position.y = 5.1;
    const grille = new THREE.Group();
    grille.position.set(0, 7.4, -1.52);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.16, 8, 24), brass);
    const crossA = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.22, 0.14), ironMat);
    const crossB = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.5, 0.14), ironMat);
    grille.add(frame, crossA, crossB);
    leftG.add(tower, grille);
    animators.push((_dt, t) => {
      grille.rotation.z = Math.floor(t / 2.2) * (Math.PI / 2) + Math.sin(t * 0.8) * 0.08;
    });

    const col = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.35, 8.6, 12), darkStone);
    col.position.y = 4.3;
    const cog = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.22, 8, 16), copperMat);
    cog.position.y = 9.8;
    const orbit = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.1, 8, 28), brass);
    orbit.position.y = 9.8;
    rightG.add(col, cog, orbit);
    animators.push((_dt, t) => {
      cog.rotation.z = t * 0.45;
      orbit.rotation.y = t * 0.6;
      orbit.rotation.x = 0.55;
    });
  } else if (chIdx === 4) {
    // 4. 左翼：布萊切利莊園高塔；右翼：圖靈 Bombe 九輪轉鼓牆
    const manor = new THREE.Mesh(new THREE.BoxGeometry(4.2, 7.2, 3.2), darkStone);
    manor.position.y = 3.6;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.9, 4.2, 4), copperMat);
    spire.rotation.y = Math.PI / 4;
    spire.position.y = 9.3;
    const aerial = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.4, 6), ironMat);
    aerial.position.y = 12.8;
    const redOrb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), crimsonMat);
    redOrb.position.y = 14.5;
    leftG.add(manor, spire, aerial, redOrb);

    const bombeCab = new THREE.Mesh(new THREE.BoxGeometry(4.6, 8.8, 2.2), ironMat);
    bombeCab.position.y = 4.4;
    rightG.add(bombeCab);
    const drums: THREE.Mesh[] = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const drum = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.45, 0.48, 14),
          r === 0 ? crimsonMat : r === 1 ? copperMat : brass,
        );
        drum.rotation.x = Math.PI / 2;
        drum.position.set(-1.3 + c * 1.3, 3.2 + r * 1.75, -1.2);
        drums.push(drum);
        rightG.add(drum);
      }
    }
    animators.push((_dt, t) => {
      redOrb.visible = Math.sin(t * 3.0) > 0;
      drums.forEach((d, di) => {
        d.rotation.y = t * (0.9 + (di % 3) * 0.45);
      });
    });
  } else if (chIdx === 5) {
    // 5. 左翼：巴比倫伊斯塔爾琉璃階梯塔廟；右翼：八角旋轉打孔密碼卡塔
    const z1 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.4, 5.6), lapisMat);
    z1.position.y = 1.2;
    const z2 = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.2, 4.0), terracottaMat);
    z2.position.y = 3.5;
    const z3 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.0, 2.4), lapisMat);
    z3.position.y = 5.6;
    const altar = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), amberNeonMat);
    altar.position.y = 7.25;
    leftG.add(z1, z2, z3, altar);

    const octTower = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.3, 8.6, 8), darkStone);
    octTower.position.y = 4.3;
    const punchDrum = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 2.4, 16), brass);
    punchDrum.position.y = 10.1;
    rightG.add(octTower, punchDrum);
    animators.push((_dt, t) => {
      altar.scale.setScalar(0.9 + Math.sin(t * 4.1) * 0.14);
      punchDrum.rotation.y = t * 0.38;
    });
  } else if (chIdx === 6) {
    // 6. 左翼：瑪雅渦形觀星塔；右翼：大明青銅渾天儀高台
    const mayaBase = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 3.4, 12), stone);
    mayaBase.position.y = 1.7;
    const mayaTower = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 4.8, 16), terracottaMat);
    mayaTower.position.y = 5.8;
    const mayaDome = new THREE.Mesh(
      new THREE.SphereGeometry(1.9, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      darkStone,
    );
    mayaDome.position.y = 8.2;
    leftG.add(mayaBase, mayaTower, mayaDome);

    const terrace = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.4, 4.2), stone);
    terrace.position.y = 1.7;
    const armA = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.14, 10, 28), brass);
    armA.position.y = 6.2;
    const armB = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.12, 10, 24), copperMat);
    armB.position.y = 6.2;
    const starCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), cyanNeonMat);
    starCore.position.y = 6.2;
    rightG.add(terrace, armA, armB, starCore);
    animators.push((_dt, t) => {
      armA.rotation.y = t * 0.35;
      armB.rotation.x = t * 0.45;
      starCore.rotation.y = -t * 0.9;
    });
  } else if (chIdx === 7) {
    // 7. 左翼：北極圈冷戰雙聯白雪雷達穹頂；右翼：超長波偶極帷幕天線塔
    const bunker = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.8, 3.2), darkStone);
    bunker.position.y = 1.4;
    const domeL = new THREE.Mesh(new THREE.SphereGeometry(1.65, 16, 12), whiteDomeMat);
    domeL.position.set(-1.45, 4.1, 0);
    const domeR = new THREE.Mesh(new THREE.SphereGeometry(1.35, 16, 12), whiteDomeMat);
    domeR.position.set(1.55, 3.85, 0);
    leftG.add(bunker, domeL, domeR);

    for (const sx of [-1.6, 1.6]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 11.4, 8), ironMat);
      m.position.set(sx, 5.7, 0);
      rightG.add(m);
    }
    const bars: THREE.Mesh[] = [];
    for (let k = 0; k < 4; k++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.1, 0.1), cyanNeonMat.clone());
      bar.position.set(0, 5.2 + k * 1.85, 0);
      bars.push(bar);
      rightG.add(bar);
    }
    animators.push((_dt, t) => {
      bars.forEach((b, bi) => {
        b.scale.x = 0.72 + Math.sin(t * 3.4 - bi * 0.8) * 0.28;
      });
    });
  } else if (chIdx === 8) {
    // 8. 左翼：希臘柏拉圖懸浮正多面體晶陣；右翼：量子稀釋製冷機黃銅吊盞塔
    const pPed = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, 3.6, 8), darkStone);
    pPed.position.y = 1.8;
    const octa = new THREE.Mesh(new THREE.OctahedronGeometry(1.45, 0), cyanNeonMat);
    octa.position.y = 6.4;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.08, 8, 28), brass);
    ring.position.y = 6.4;
    leftG.add(pPed, octa, ring);
    animators.push((_dt, t) => {
      octa.rotation.y = t * 0.72;
      octa.position.y = 6.4 + Math.sin(t * 1.8) * 0.4;
      ring.rotation.x = t * 0.5;
    });

    const rigFrame = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.4, 14), brass);
    rigFrame.position.y = 11.6;
    rightG.add(rigFrame);
    for (let k = 0; k < 5; k++) {
      const r = 1.6 - k * 0.24;
      const stage = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.2, 16), copperMat);
      stage.position.y = 10.6 - k * 1.4;
      rightG.add(stage);
    }
    const cryoCore = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 2.1, 10), cyanNeonMat);
    cryoCore.position.y = 3.9;
    rightG.add(cryoCore);
  } else {
    // 9. 左翼：大戰雙柱戰地莫爾斯天線塔；右翼：雙聯全息稜鏡密碼日晷
    for (const sx of [-1.4, 1.4]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 11.8, 6), ironMat);
      m.position.set(sx, 5.9, 0);
      const topBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), accentGlowMat);
      topBeacon.position.set(sx, 11.9, 0);
      leftG.add(m, topBeacon);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 0.22), brass);
    bridge.position.y = 9.2;
    leftG.add(bridge);

    const sunPed = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.1, 3.8, 8), darkStone);
    sunPed.position.y = 1.9;
    const prismA = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 0), cyanNeonMat);
    prismA.position.y = 6.4;
    const prismB = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.11, 8, 28), amberNeonMat);
    prismB.position.y = 6.4;
    rightG.add(sunPed, prismA, prismB);
    animators.push((_dt, t) => {
      prismA.rotation.y = t * 0.65;
      prismA.rotation.x = t * 0.4;
      prismB.rotation.z = -t * 0.48;
      prismB.rotation.y = Math.sin(t * 0.35) * 0.4;
    });
  }

  void textures;
  root.add(leftG, rightG);
  return root;
}

function buildCipherConstellations(
  o: HallSceneryOptions,
  skyZ: number,
  glow: THREE.Texture,
  animators: ((dt: number, t: number) => void)[],
): THREE.Group {
  const root = new THREE.Group();
  const baseZ = skyZ - 1.2;

  // 四組高空幾何密碼星宿線網：Polybius 網格 / Scytale 螺旋 / 八卦八芒星 / Enigma 轉子脈絡
  const lineVerts: number[] = [];
  const nodeVerts: number[] = [];

  const pushSegment = (ax: number, ay: number, bx: number, by: number): void => {
    lineVerts.push(ax, ay, baseZ, bx, by, baseZ);
  };
  const pushNode = (nx: number, ny: number): void => {
    nodeVerts.push(nx, ny, baseZ);
  };

  // 1. 西方天際：Polybius 4x4 矩陣星網
  const px0 = o.centerX - Math.max(24, o.width * 0.38);
  const py0 = 20;
  for (let i = 0; i <= 3; i++) {
    pushSegment(px0, py0 + i * 2.2, px0 + 6.6, py0 + i * 2.2);
    pushSegment(px0 + i * 2.2, py0, px0 + i * 2.2, py0 + 6.6);
    for (let j = 0; j <= 3; j++) {
      pushNode(px0 + i * 2.2, py0 + j * 2.2);
    }
  }

  // 2. 東方天際：先天八卦八芒星陣列
  const bx0 = o.centerX + Math.max(24, o.width * 0.36);
  const by0 = 24;
  for (let i = 0; i < 8; i++) {
    const a1 = (i / 8) * Math.PI * 2;
    const a2 = ((i + 1) / 8) * Math.PI * 2;
    const r = 4.6;
    const x1 = bx0 + Math.cos(a1) * r;
    const y1 = by0 + Math.sin(a1) * r;
    const x2 = bx0 + Math.cos(a2) * r;
    const y2 = by0 + Math.sin(a2) * r;
    pushSegment(x1, y1, x2, y2);
    pushSegment(x1, y1, bx0 + Math.cos(a1 + Math.PI * 0.75) * r, by0 + Math.sin(a1 + Math.PI * 0.75) * r);
    pushNode(x1, y1);
  }

  // 3. 中西螺旋星雲波紋（Scytale 捲木軌跡）
  const sx0 = o.centerX - 10;
  const sy0 = 28;
  for (let k = 0; k < 10; k++) {
    const xA = sx0 + k * 2.1;
    const yA = sy0 + Math.sin(k * 0.85) * 2.6;
    const xB = sx0 + (k + 1) * 2.1;
    const yB = sy0 + Math.sin((k + 1) * 0.85) * 2.6;
    pushSegment(xA, yA, xB, yB);
    pushNode(xA, yA);
  }

  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lineVerts, 3));
  const lineMat = new THREE.LineBasicMaterial({
    color: o.light,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  root.add(new THREE.LineSegments(lineGeo, lineMat));

  const ptGeo = new THREE.BufferGeometry();
  ptGeo.setAttribute('position', new THREE.Float32BufferAttribute(nodeVerts, 3));
  const ptMat = new THREE.PointsMaterial({
    map: glow,
    color: 0xffefc6,
    size: 0.95,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  root.add(new THREE.Points(ptGeo, ptMat));

  animators.push((_dt, t) => {
    lineMat.opacity = 0.24 + Math.sin(t * 0.9) * 0.11;
    ptMat.opacity = 0.72 + Math.cos(t * 1.2) * 0.16;
  });

  return root;
}

export function buildHallScenery(o: HallSceneryOptions): HallSceneryRig {
  const group = new THREE.Group();
  const textures: THREE.Texture[] = [];
  const animators: ((dt: number, t: number) => void)[] = [];

  const accentCol = new THREE.Color(o.accent);
  const brass = new THREE.MeshStandardMaterial({ color: 0xc2933f, roughness: 0.3, metalness: 0.85 });
  const darkBrass = new THREE.MeshStandardMaterial({ color: 0x3b3120, roughness: 0.5, metalness: 0.72 });
  const stone = new THREE.MeshStandardMaterial({ color: 0xcfc8b8, roughness: 0.72, metalness: 0.05 });
  const darkStone = new THREE.MeshStandardMaterial({ color: 0x262b38, roughness: 0.75, metalness: 0.14 });
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x242a36, roughness: 0.6, metalness: 0.2 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.52, metalness: 0.62 });
  const velvet = new THREE.MeshStandardMaterial({ color: 0x7a1424, roughness: 0.85, metalness: 0.02 });
  const oakMat = new THREE.MeshStandardMaterial({ color: 0x4b2f1c, roughness: 0.62, metalness: 0.08 });
  const roofGlassMat = new THREE.MeshStandardMaterial({
    color: 0xaad4f5,
    transparent: true,
    opacity: 0.1,
    roughness: 0.1,
    metalness: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const glow = makeGlowTexture();
  textures.push(glow);
  const shaftAlpha = makeShaftAlphaTexture();
  textures.push(shaftAlpha);

  // =========================================================================
  // 一、溫室玻璃穹頂天窗 ＋ 全景開放式石柱拱廊（取代封閉背牆）
  // =========================================================================
  const atriumSpanZ = o.backZ - o.frontZ;
  const atriumMidZ = (o.frontZ + o.backZ) / 2;
  const trussPeak = 0.85;

  // 透光玻璃天窗蓋（直通上方星空）
  const skyRoof = new THREE.Mesh(new THREE.PlaneGeometry(o.width, atriumSpanZ), roofGlassMat);
  skyRoof.rotation.x = Math.PI / 2;
  skyRoof.position.set(o.centerX, o.ceilY + 0.05, atriumMidZ);
  skyRoof.renderOrder = 4;
  group.add(skyRoof);

  // 縱向鋼銅桁條
  for (const pz of [o.frontZ + 2.6, o.frontZ + 6.0, o.frontZ + 9.4, o.backZ - 0.15]) {
    const purlin = new THREE.Mesh(new THREE.BoxGeometry(o.width, 0.08, 0.09), darkBrass);
    purlin.position.set(o.centerX, o.ceilY + 0.04, pz);
    group.add(purlin);
  }

  // 橫向拱形天窗肋架
  for (const colX of o.columnXs) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, atriumSpanZ), darkBrass);
    beam.position.set(colX, o.ceilY + 0.03, atriumMidZ);
    const crownStrut = new THREE.Mesh(new THREE.BoxGeometry(0.08, trussPeak, 0.12), brass);
    crownStrut.position.set(colX, o.ceilY + trussPeak / 2, atriumMidZ);
    group.add(beam, crownStrut);
    for (const half of [-1, 1]) {
      const rafterLen = Math.hypot(atriumSpanZ / 2, trussPeak);
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, rafterLen), brass);
      rafter.position.set(colX, o.ceilY + trussPeak / 2, atriumMidZ + half * (atriumSpanZ / 4));
      rafter.rotation.x = half * Math.atan2(trussPeak, atriumSpanZ / 2);
      group.add(rafter);
    }
  }

  // 後緣全景開放式石柱拱廊（z = o.backZ，上方樑帶＋低欄杆＋開闊透視柱間）
  const slots = Math.max(4, Math.floor(o.width / 5.0));
  const bayStep = o.width / slots;
  const wallH = o.ceilY - o.floorY;

  // 低欄杆底台與扶手（y = floorY .. floorY + 0.92），柱間完全開放通往外景
  const parapetBase = new THREE.Mesh(new THREE.BoxGeometry(o.width, 0.34, 0.38), darkStone);
  parapetBase.position.set(o.centerX, o.floorY + 0.17, o.backZ);
  const parapetRail = new THREE.Mesh(new THREE.BoxGeometry(o.width, 0.08, 0.3), stone);
  parapetRail.position.set(o.centerX, o.floorY + 0.88, o.backZ);
  const entablature = new THREE.Mesh(new THREE.BoxGeometry(o.width, 0.42, 0.44), darkStone);
  entablature.position.set(o.centerX, o.ceilY - 0.16, o.backZ);
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(o.width, 0.09, 0.52), brass);
  cornice.position.set(o.centerX, o.ceilY + 0.06, o.backZ);
  group.add(parapetBase, parapetRail, entablature, cornice);

  const bayXs: number[] = [];
  for (let i = 0; i <= slots; i += 1) {
    const px = o.centerX - o.width / 2 + i * bayStep;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, wallH - 0.3, 14), stone);
    col.position.set(px, o.floorY + wallH / 2, o.backZ);
    const colBase = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.56), darkStone);
    colBase.position.set(px, o.floorY + 0.18, o.backZ);
    const colCap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.16, 0.58), brass);
    colCap.position.set(px, o.ceilY - 0.44, o.backZ);
    group.add(col, colBase, colCap);
    if (i < slots) {
      const cx = px + bayStep / 2;
      bayXs.push(cx);
      // 柱間細鐵藝欄柱
      for (let b = -3; b <= 3; b += 1) {
        const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.52, 8), ironMat);
        bal.position.set(cx + b * (bayStep * 0.115), o.floorY + 0.6, o.backZ);
        group.add(bal);
      }
      // 拱頂半環飾條
      const archRing = new THREE.Mesh(
        new THREE.TorusGeometry(bayStep * 0.42, 0.045, 8, 28, Math.PI),
        brass,
      );
      archRing.position.set(cx, o.ceilY - 1.45, o.backZ);
      group.add(archRing);
      // 淡光束從拱廊外斜灑地面
      if (i % 2 === 0) {
        const sGeo = new THREE.PlaneGeometry(2.6, 5.2);
        const sMesh = new THREE.Mesh(
          sGeo,
          new THREE.MeshBasicMaterial({
            color: o.light,
            alphaMap: shaftAlpha,
            transparent: true,
            opacity: 0.075,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
            toneMapped: false,
          }),
        );
        sMesh.position.set(cx, o.floorY + 1.45, o.backZ - 1.8);
        sMesh.rotation.x = 0.72;
        group.add(sMesh);
        animators.push((_dt, t) => {
          (sMesh.material as THREE.MeshBasicMaterial).opacity = 0.065 + Math.sin(t * 0.5 + i) * 0.02;
        });
      }
    }
  }

  // 兩側實牆的夜空拱窗
  const skyPanelTex = [0, 1].map((i) => {
    const t = makeSkyPanelTexture(o.chapter * 5 + i, o.accent);
    textures.push(t);
    return t;
  });
  for (const wz of [o.frontZ + 3.4, o.frontZ + 6.6, o.frontZ + 9.8]) {
    for (const [side, rotY, vi] of [
      [-1, Math.PI / 2, 0],
      [1, -Math.PI / 2, 1],
    ] as const) {
      const holder = new THREE.Group();
      holder.position.set(o.centerX + side * (o.width / 2 - 0.03), o.floorY + 0.55, wz);
      holder.rotation.y = rotY;
      const frame = new THREE.Mesh(archGeometry(2.24, 3.16), darkBrass);
      const sky = new THREE.Mesh(
        archGeometry(1.94, 2.98),
        new THREE.MeshBasicMaterial({ map: skyPanelTex[vi], toneMapped: false }),
      );
      sky.position.z = 0.012;
      const vbar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.0, 0.05), brass);
      vbar.position.set(0, 1.0, 0.04);
      holder.add(frame, sky, vbar);
      group.add(holder);
    }
  }

  // =========================================================================
  // 二、豐富下沉大展廳中景（每間展間窗外都看得見精緻博物館陳設）
  // =========================================================================
  const busts: THREE.Group[] = [];
  for (let i = 0; i < bayXs.length; i += 2) {
    const bx = bayXs[i];
    const bust = new THREE.Group();
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.92, 0.58), plinthMat);
    plinth.position.y = o.floorY + 0.46;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.68), brass);
    cap.position.y = o.floorY + 0.96;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.4, 14), stone);
    torso.position.y = o.floorY + 1.22;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), stone);
    head.position.y = o.floorY + 1.62;
    head.scale.set(0.9, 1.1, 0.95);
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.016, 8, 22), brass);
    crown.position.y = o.floorY + 1.72;
    crown.rotation.x = Math.PI / 2;
    bust.add(plinth, cap, torso, head, crown);
    bust.position.set(bx, 0, o.backZ - 1.15);
    group.add(bust);
    busts.push(bust);
  }
  animators.push((_dt, t) => {
    busts.forEach((b, i) => {
      b.children[3].rotation.y = Math.sin(t * 0.28 + i) * 0.35;
    });
  });

  // 側牆壁燈
  const flames: THREE.Mesh[] = [];
  const addSconce = (sx: number, sz: number, rotY: number): void => {
    const g = new THREE.Group();
    g.position.set(sx, o.floorY + 1.9, sz);
    g.rotation.y = rotY;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.34, 0.05), brass);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.04, 0.09, 12), brass);
    cup.position.set(0, -0.03, 0.22);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.045, 0.16, 10),
      new THREE.MeshBasicMaterial({ color: 0xffc766, toneMapped: false }),
    );
    flame.position.set(0, 0.07, 0.22);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glow,
        color: 0xffb455,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.scale.set(0.75, 0.75, 1);
    halo.position.set(0, 0.07, 0.24);
    g.add(plate, cup, flame, halo);
    group.add(g);
    flames.push(flame);
  };
  for (const wz of [o.frontZ + 5.0, o.frontZ + 8.2, o.frontZ + 11.4]) {
    addSconce(o.centerX - o.width / 2 + 0.05, wz, Math.PI / 2);
    addSconce(o.centerX + o.width / 2 - 0.05, wz, -Math.PI / 2);
  }
  animators.push((_dt, t) => {
    flames.forEach((f, i) => {
      f.scale.set(1, 1 + Math.sin(t * 9 + i * 1.7) * 0.12, 1);
    });
  });

  // 立柱間旗幡
  const banners: THREE.Group[] = [];
  const glyph = o.chapterName.slice(0, 1) || '密';
  const bannerTex = makeBannerTexture(glyph, o.accent, `第 ${o.chapter} 展區`);
  textures.push(bannerTex);
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.9,
    side: THREE.DoubleSide,
    emissive: accentCol,
    emissiveIntensity: 0.06,
  });
  for (let i = 0; i < o.columnXs.length - 1; i += 1) {
    const bx = (o.columnXs[i] + o.columnXs[i + 1]) / 2;
    const pivot = new THREE.Group();
    pivot.position.set(bx, o.ceilY - 0.08, o.frontZ + 6.4);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.16, 8), brass);
    rod.rotation.z = Math.PI / 2;
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 2.2), bannerMat);
    cloth.position.y = -1.18;
    pivot.add(rod, cloth);
    group.add(pivot);
    banners.push(pivot);
  }
  animators.push((_dt, t) => {
    banners.forEach((b, i) => {
      b.rotation.z = Math.sin(t * 0.8 + i * 1.3) * 0.035;
      b.rotation.x = Math.sin(t * 0.55 + i * 0.9) * 0.05;
    });
  });

  // 吊燈籠
  const lanterns: { g: THREE.Group; baseY: number; phase: number }[] = [];
  const lanternMat = new THREE.MeshBasicMaterial({ color: o.light, toneMapped: false });
  o.roomXs.forEach((rx, i) => {
    const g = new THREE.Group();
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.78, 6), brass);
    chain.position.y = 0.39;
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), lanternMat);
    const cage = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.012, 6, 20), brass);
    cage.rotation.x = Math.PI / 2;
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glow,
        color: o.light,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.scale.set(1.4, 1.4, 1);
    g.add(chain, orb, cage, halo);
    const by = o.ceilY - 1.45;
    g.position.set(rx, by, o.frontZ + 2.0 + (i % 2) * 1.4);
    group.add(g);
    lanterns.push({ g, baseY: by, phase: i * 1.1 });
  });
  animators.push((_dt, t) => {
    lanterns.forEach((l) => {
      l.g.position.y = l.baseY + Math.sin(t * 0.9 + l.phase) * 0.06;
    });
  });

  // 各展間窗外沿線：銀行家桌燈閱讀長椅 ＆ 發光玻璃金字塔展櫃
  const gemMat = new THREE.MeshBasicMaterial({ color: o.light, toneMapped: false });
  const bankerLampMat = new THREE.MeshBasicMaterial({ color: 0x52e59a, toneMapped: false });
  const vitrineGems: THREE.Mesh[] = [];
  o.roomXs.forEach((rx, idx) => {
    if (idx % 2 === 0) {
      const bench = new THREE.Group();
      bench.position.set(rx, o.floorY, o.frontZ + 3.2);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.56), oakMat);
      seat.position.y = 0.46;
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.46, 0.07), oakMat);
      back.position.set(0, 0.68, -0.25);
      for (const lx of [-0.72, 0.72]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.5), brass);
        leg.position.set(lx, 0.23, 0);
        bench.add(leg);
      }
      // 長椅旁黃銅閱讀立燈
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 1.25, 8), brass);
      pole.position.set(1.05, 0.625, 0);
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.18, 0.14, 12), bankerLampMat);
      shade.position.set(1.05, 1.26, 0);
      bench.add(seat, back, pole, shade);
      group.add(bench);
    } else {
      const ped = new THREE.Group();
      ped.position.set(rx, o.floorY, o.frontZ + 7.9);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.96, 0.76), plinthMat);
      base.position.y = 0.48;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.84), brass);
      trim.position.y = 0.98;
      const glassDome = new THREE.Mesh(
        new THREE.ConeGeometry(0.42, 0.68, 4),
        new THREE.MeshStandardMaterial({
          color: 0xd0ecff,
          transparent: true,
          opacity: 0.26,
          roughness: 0.1,
          metalness: 0.2,
        }),
      );
      glassDome.position.y = 1.34;
      glassDome.rotation.y = Math.PI / 4;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), gemMat);
      gem.position.y = 1.26;
      ped.add(base, trim, glassDome, gem);
      group.add(ped);
      vitrineGems.push(gem);
    }
  });
  animators.push((dt, t) => {
    vitrineGems.forEach((g, i) => {
      g.rotation.y += dt * 0.9;
      g.position.y = 1.26 + Math.sin(t * 2.0 + i) * 0.04;
    });
  });

  // 左右兩翼大理石雙向台階＋盆栽柏樹
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x173424, roughness: 0.88 });
  const terracePotMat = new THREE.MeshStandardMaterial({ color: 0x6f5a44, roughness: 0.75 });
  for (const colX of o.columnXs) {
    const planter = new THREE.Group();
    planter.position.set(colX, o.floorY, o.backZ - 0.88);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.42, 10), terracePotMat);
    pot.position.y = 0.21;
    const bush = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.9, 10), foliageMat);
    bush.position.y = 0.78;
    planter.add(pot, bush);
    group.add(planter);
  }
  for (const side of [-1, 1]) {
    const sx = o.centerX + side * (o.width / 2 - 1.5);
    for (let s = 0; s < 5; s += 1) {
      const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.22, 0.55), stone);
      stepMesh.position.set(sx, o.floorY + 0.11 + s * 0.22, o.frontZ + 1.5 + s * 0.55);
      group.add(stepMesh);
    }
  }

  // 兩側天球儀、中心地上銘刻徽環、懸空天文動態雕塑
  const orreries: THREE.Group[] = [];
  const ringMat = new THREE.MeshStandardMaterial({
    color: o.accent,
    emissive: accentCol,
    emissiveIntensity: 0.55,
    roughness: 0.3,
    metalness: 0.8,
  });
  const orrZ = o.frontZ + 6.2;
  for (const side of [-1, 1]) {
    const og = new THREE.Group();
    og.position.set(o.centerX + side * o.width * 0.3, 0, orrZ);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.34, 1.9, 16), plinthMat);
    ped.position.y = o.floorY + 0.95;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16), ringMat);
    core.position.y = 1.55;
    og.add(ped, core);
    for (let k = 0; k < 3; k += 1) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42 + k * 0.17, 0.016, 8, 48), ringMat);
      ring.position.y = 1.55;
      ring.rotation.set(k * 0.9, k * 0.5, k * 0.3);
      ring.name = `ring${k}`;
      og.add(ring);
    }
    group.add(og);
    orreries.push(og);
  }
  animators.push((dt) => {
    orreries.forEach((og, idx) => {
      for (let k = 0; k < 3; k += 1) {
        const ring = og.getObjectByName(`ring${k}`);
        if (ring) {
          ring.rotation.x += dt * (0.35 + k * 0.18) * (idx ? -1 : 1);
          ring.rotation.y += dt * (0.22 + k * 0.12);
        }
      }
    });
  });

  // 懸吊動態天文雕塑（天窗下方）
  const mobile = new THREE.Group();
  mobile.position.set(o.centerX, o.ceilY - 0.55, o.frontZ + 4.8);
  const mobileArm1 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.03, 0.03), brass);
  const mobileArm2 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.025, 0.025), brass);
  mobileArm2.position.y = -0.36;
  const planetL = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), lanternMat);
  planetL.position.set(-1.9, -0.05, 0);
  const planetR = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.024, 8, 24), ringMat);
  planetR.position.set(1.9, -0.05, 0);
  mobile.add(mobileArm1, mobileArm2, planetL, planetR);
  group.add(mobile);
  animators.push((_dt, t) => {
    mobileArm1.rotation.y = t * 0.25;
    mobileArm2.rotation.y = -t * 0.42;
    mobile.rotation.z = Math.sin(t * 0.6) * 0.04;
  });

  const medallion = new THREE.Group();
  medallion.position.set(o.centerX, o.floorY + 0.012, o.frontZ + 6.2);
  const inlayMat = new THREE.MeshBasicMaterial({
    color: o.accent,
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  for (const [ri, ro] of [
    [2.8, 2.9],
    [3.4, 3.46],
    [4.6, 4.74],
  ]) {
    const r = new THREE.Mesh(new THREE.RingGeometry(ri, ro, 64), inlayMat);
    r.rotation.x = -Math.PI / 2;
    medallion.add(r);
  }
  const studs = new THREE.Group();
  for (let k = 0; k < 24; k += 1) {
    const a = (k / 24) * Math.PI * 2;
    const stud = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.01, 0.34), inlayMat);
    stud.position.set(Math.cos(a) * 4.1, 0, Math.sin(a) * 4.1);
    stud.rotation.y = -a;
    studs.add(stud);
  }
  medallion.add(studs);
  group.add(medallion);
  animators.push((dt) => {
    studs.rotation.y += dt * 0.08;
  });

  // 絲絨圍繩
  const ropeZ = o.frontZ + 1.5;
  const ropeStart = o.centerX - o.width / 2 + 3.5;
  const ropeEnd = o.centerX + o.width / 2 - 3.5;
  const postXs: number[] = [];
  for (let x = ropeStart; x <= ropeEnd + 0.01; x += 2.2) postXs.push(x);
  const postGeo = new THREE.CylinderGeometry(0.035, 0.05, 0.95, 10);
  const knobGeo = new THREE.SphereGeometry(0.06, 10, 8);
  postXs.forEach((px, i) => {
    const post = new THREE.Mesh(postGeo, brass);
    post.position.set(px, o.floorY + 0.5, ropeZ);
    const knob = new THREE.Mesh(knobGeo, brass);
    knob.position.set(px, o.floorY + 1.0, ropeZ);
    group.add(post, knob);
    if (i + 1 < postXs.length) {
      const nx = postXs[i + 1];
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(px, o.floorY + 0.88, ropeZ),
        new THREE.Vector3((px + nx) / 2, o.floorY + 0.72, ropeZ),
        new THREE.Vector3(nx, o.floorY + 0.88, ropeZ),
      ]);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.022, 6, false), velvet));
    }
  });

  // =========================================================================
  // 三、戶外月光庭園（z = backZ + 0.5 .. backZ + 14.5）：三座動態噴泉、路燈、柏樹、鍛鐵欄柵
  // =========================================================================
  const outdoorW = o.width + 46;
  const gardenY = o.floorY - 0.08;
  const stoneDeck = new THREE.Mesh(
    new THREE.PlaneGeometry(outdoorW, 14.5),
    new THREE.MeshStandardMaterial({ color: 0x202634, roughness: 0.82, metalness: 0.08 }),
  );
  stoneDeck.rotation.x = -Math.PI / 2;
  stoneDeck.position.set(o.centerX, gardenY, o.backZ + 7.25);
  group.add(stoneDeck);

  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x10221c, roughness: 0.95 });
  for (const lz of [o.backZ + 3.2, o.backZ + 10.6]) {
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(outdoorW - 4, 3.2), lawnMat);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(o.centerX, gardenY + 0.015, lz);
    group.add(lawn);
  }

  // 三座 3D 噴水池＋上升水柱粒子動畫
  const fountainWaterMat = new THREE.MeshBasicMaterial({
    color: o.light,
    transparent: true,
    opacity: 0.72,
    toneMapped: false,
  });
  const rippleRings: { mesh: THREE.Mesh; phase: number }[] = [];
  const fXs = [o.centerX - o.width * 0.28, o.centerX, o.centerX + o.width * 0.28];
  const fZ = o.backZ + 6.8;
  const dropCount = fXs.length * 42;
  const dropPos = new Float32Array(dropCount * 3);
  const dropMeta: { cx: number; ph: number; ang: number; spd: number }[] = [];
  const fRand = rng(o.chapter * 131 + 9);

  fXs.forEach((fx, fi) => {
    const f = new THREE.Group();
    f.position.set(fx, gardenY, fZ);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.4, 0.56, 8), stone);
    basin.position.y = 0.28;
    const pool = new THREE.Mesh(new THREE.CircleGeometry(2.05, 16), fountainWaterMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.54;
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.36, 1.45, 12), stone);
    spire.position.y = 0.75;
    const bowlMid = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.24, 0.24, 14), stone);
    bowlMid.position.y = 1.15;
    const jetCore = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 1.1, 8), fountainWaterMat);
    jetCore.position.y = 1.9;
    const ripple = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.62, 24),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.y = 0.56;
    f.add(basin, pool, spire, bowlMid, jetCore, ripple);
    group.add(f);
    rippleRings.push({ mesh: ripple, phase: fi * 1.4 });

    for (let k = 0; k < 42; k += 1) {
      dropMeta.push({ cx: fx, ph: fRand(), ang: fRand() * Math.PI * 2, spd: 0.65 + fRand() * 0.5 });
    }
  });

  const dropGeo = new THREE.BufferGeometry();
  dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
  const dropPoints = new THREE.Points(
    dropGeo,
    new THREE.PointsMaterial({
      map: glow,
      color: 0xdff6ff,
      size: 0.18,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  dropPoints.frustumCulled = false;
  group.add(dropPoints);
  animators.push((_dt, t) => {
    rippleRings.forEach((rr) => {
      const p = (t * 0.55 + rr.phase) % 1;
      const sc = 0.4 + p * 2.5;
      rr.mesh.scale.set(sc, sc, 1);
      (rr.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.5;
    });
    for (let i = 0; i < dropMeta.length; i += 1) {
      const m = dropMeta[i];
      const u = (t * m.spd + m.ph) % 1;
      const rad = 0.12 + u * 1.35;
      const y = gardenY + 0.55 + 2.35 * (4 * u * (1 - u));
      dropPos[i * 3] = m.cx + Math.cos(m.ang) * rad;
      dropPos[i * 3 + 1] = y;
      dropPos[i * 3 + 2] = fZ + Math.sin(m.ang) * rad;
    }
    (dropGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  });

  // 維多利亞鑄鐵街燈 ＆ 搖曳絲柏樹 ＆ 紀念方尖碑
  const lampOrbMat = new THREE.MeshBasicMaterial({ color: 0xffd580, toneMapped: false });
  const groundSpillMat = new THREE.MeshBasicMaterial({
    map: glow,
    color: 0xffba5c,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const swayTrees: { g: THREE.Group; ph: number }[] = [];
  const treeMat = new THREE.MeshStandardMaterial({ color: 0x112b20, roughness: 0.9 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2f2014, roughness: 0.85 });

  const lampCount = Math.max(6, Math.floor(outdoorW / 7.5));
  for (let i = 0; i <= lampCount; i += 1) {
    const lx = o.centerX - outdoorW / 2 + 2 + i * ((outdoorW - 4) / lampCount);
    const lz = i % 2 === 0 ? o.backZ + 2.1 : o.backZ + 12.6;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 3.2, 8), ironMat);
    post.position.set(lx, gardenY + 1.6, lz);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), lampOrbMat);
    orb.position.set(lx, gardenY + 3.35, lz);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glow,
        color: 0xffca6a,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.position.copy(orb.position);
    halo.scale.set(2.2, 2.2, 1);
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), groundSpillMat);
    spill.rotation.x = -Math.PI / 2;
    spill.position.set(lx, gardenY + 0.03, lz);
    group.add(post, orb, halo, spill);

    // 絲柏樹交錯種植
    const tx = lx + 3.1;
    const tz = o.backZ + (i % 2 === 0 ? 11.2 : 3.4);
    const tg = new THREE.Group();
    tg.position.set(tx, gardenY, tz);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 1.0, 7), trunkMat);
    trunk.position.y = 0.5;
    const cone1 = new THREE.Mesh(new THREE.ConeGeometry(0.75, 3.6 + (i % 3) * 0.5, 9), treeMat);
    cone1.position.y = 2.6;
    tg.add(trunk, cone1);
    group.add(tg);
    swayTrees.push({ g: tg, ph: i * 0.85 });
  }
  animators.push((_dt, t) => {
    swayTrees.forEach((st) => {
      st.g.rotation.z = Math.sin(t * 0.7 + st.ph) * 0.028;
    });
  });

  // 兩翼玻璃溫室庭園圓亭（八角石台、銅柱、半球玻璃穹頂與發光結晶觀賞樹）
  const pavOffset = Math.max(10.5, o.width * 0.38);
  for (const sx of [-1, 1]) {
    const pav = new THREE.Group();
    pav.position.set(o.centerX + sx * pavOffset, gardenY, o.backZ + 7.2);
    const pavBase = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.28, 8), darkStone);
    pavBase.position.y = 0.14;
    const pavRim = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.055, 8, 24), brass);
    pavRim.rotation.x = Math.PI / 2;
    pavRim.position.y = 3.05;
    const pavDome = new THREE.Mesh(
      new THREE.SphereGeometry(2.15, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      roofGlassMat,
    );
    pavDome.position.y = 3.05;
    const pavFinial = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 8), brass);
    pavFinial.position.y = 5.45;
    pav.add(pavBase, pavRim, pavDome, pavFinial);
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.8, 8), brass);
      col.position.set(Math.cos(a) * 1.98, 1.65, Math.sin(a) * 1.98);
      pav.add(col);
    }
    const crysStem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 1.1, 8), darkStone);
    crysStem.position.y = 0.8;
    const crysCrown = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 1), lanternMat);
    crysCrown.position.y = 1.68;
    pav.add(crysStem, crysCrown);
    group.add(pav);
  }

  // 庭園盡頭石柱鍛鐵圍欄（z = o.backZ + 14.2）
  const fenceZ = o.backZ + 14.2;
  const fenceRail = new THREE.Mesh(new THREE.BoxGeometry(outdoorW, 0.08, 0.08), ironMat);
  fenceRail.position.set(o.centerX, gardenY + 1.15, fenceZ);
  group.add(fenceRail);
  for (let fx = o.centerX - outdoorW / 2; fx <= o.centerX + outdoorW / 2; fx += 6.0) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.55, 0.42), darkStone);
    pier.position.set(fx, gardenY + 0.77, fenceZ);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), brass);
    cap.position.set(fx, gardenY + 1.66, fenceZ);
    group.add(pier, cap);
  }

  // 七座歷史密碼文明中庭露天雕塑（各展間窗外沿 z = o.backZ + 3.7）
  group.add(buildCourtyardCipherRelics(o, gardenY, fXs, stone, darkStone, ironMat, brass, glow, textures, animators));

  // =========================================================================
  // 四、月光運河、石拱人行步橋、雙向交會燈船 ＆ 石砌高架鐵道橋與夜行特快列車（z = backZ + 15 .. backZ + 25）
  // =========================================================================
  const canalSpanW = o.width + 96;
  const canalZ = o.backZ + 18.8;
  const canalY = gardenY - 0.18;
  const canal = new THREE.Mesh(
    new THREE.PlaneGeometry(canalSpanW, 8.8),
    new THREE.MeshStandardMaterial({ color: 0x06101e, roughness: 0.14, metalness: 0.7 }),
  );
  canal.rotation.x = -Math.PI / 2;
  canal.position.set(o.centerX, canalY, canalZ);
  group.add(canal);

  // 月光水面波紋光條
  const shimmerMat = new THREE.MeshBasicMaterial({
    color: 0xdbeeff,
    transparent: true,
    opacity: 0.25,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const shimmers: { m: THREE.Mesh; bx: number; ph: number }[] = [];
  for (let i = 0; i < 16; i += 1) {
    const sx = o.centerX - 18 + i * 2.4;
    const sz = canalZ - 1.8 + (i % 4) * 1.1;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.12), shimmerMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(sx, canalY + 0.02, sz);
    group.add(m);
    shimmers.push({ m, bx: sx, ph: i * 0.9 });
  }

  // 橫跨運河的古典石砌單拱步橋（預留充足船隻淨空）
  const footX = o.centerX - Math.min(12, o.width * 0.16);
  const footBridge = new THREE.Group();
  footBridge.position.set(footX, canalY, canalZ);
  for (const sz of [-4.2, 4.2]) {
    const abut = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.35, 1.1), darkStone);
    abut.position.set(0, 0.55, sz);
    footBridge.add(abut);
  }
  const archSpanPts = [
    new THREE.Vector3(0, 1.15, -4.4),
    new THREE.Vector3(0, 1.95, 0),
    new THREE.Vector3(0, 1.15, 4.4),
  ];
  const archCurve = new THREE.CatmullRomCurve3(archSpanPts);
  const archSpine = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 20, 0.26, 8, false), stone);
  archSpine.scale.set(3.8, 0.45, 1.0);
  footBridge.add(archSpine);
  for (const sz of [-2.4, 2.4]) {
    for (const sx of [-0.95, 0.95]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.85, 8), ironMat);
      post.position.set(sx, 1.98, sz);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), lampOrbMat);
      bulb.position.set(sx, 2.44, sz);
      footBridge.add(post, bulb);
    }
  }
  group.add(footBridge);

  // 雙向運河燈船（暖金燈船 ＆ 反向青藍琥珀雙色燈船優雅交會）
  const mkGondola = (winColor: number, haloHex: number) => {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 0.95), oakMat);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.55, 0.72), darkStone);
    cabin.position.y = 0.48;
    const winMat = new THREE.MeshBasicMaterial({ color: winColor, toneMapped: false });
    const cabinWin = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.22, 0.52), winMat);
    cabinWin.position.y = 0.52;
    const bowOrb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), winMat);
    bowOrb.position.set(1.5, 0.65, 0);
    const bowHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glow,
        color: haloHex,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    bowHalo.position.copy(bowOrb.position);
    bowHalo.scale.set(1.9, 1.9, 1);
    g.add(hull, cabin, cabinWin, bowOrb, bowHalo);
    group.add(g);
    return g;
  };
  const boat = mkGondola(0xffd580, 0xffd078);
  boat.position.set(o.centerX, canalY + 0.12, canalZ - 1.4);
  const boat2 = mkGondola(0x67e8f9, 0x38d9ff);
  boat2.position.set(o.centerX, canalY + 0.12, canalZ + 1.5);

  animators.push((_dt, t) => {
    shimmers.forEach((s) => {
      s.m.position.x = s.bx + Math.sin(t * 0.9 + s.ph) * 0.4;
    });
    const range = canalSpanW * 0.36;
    const raw1 = ((t * 1.6) % (range * 2)) - range;
    const dir1 = Math.floor((t * 1.6) / (range * 2)) % 2 === 0 ? 1 : -1;
    boat.position.x = o.centerX + raw1 * dir1;
    boat.rotation.y = dir1 > 0 ? 0 : Math.PI;
    boat.position.y = canalY + 0.14 + Math.sin(t * 1.8) * 0.04;

    const raw2 = (((t + 9.5) * 1.35) % (range * 2)) - range;
    const dir2 = Math.floor(((t + 9.5) * 1.35) / (range * 2)) % 2 === 0 ? -1 : 1;
    boat2.position.x = o.centerX + raw2 * dir2;
    boat2.rotation.y = dir2 > 0 ? 0 : Math.PI;
    boat2.position.y = canalY + 0.14 + Math.cos(t * 1.65) * 0.04;
  });

  // 石砌高架鐵道橋（z = o.backZ + 23.2）
  const viaZ = o.backZ + 23.2;
  const viaDeckY = 2.65;
  const viaDeck = new THREE.Mesh(new THREE.BoxGeometry(canalSpanW, 0.62, 1.5), darkStone);
  viaDeck.position.set(o.centerX, viaDeckY, viaZ);
  group.add(viaDeck);
  for (let vx = o.centerX - canalSpanW / 2; vx <= o.centerX + canalSpanW / 2; vx += 6.2) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.1, viaDeckY - canalY, 1.3), darkStone);
    pier.position.set(vx, (viaDeckY + canalY) / 2, viaZ);
    group.add(pier);
  }

  // 夜間特快列車（6 節發光車廂＋金色車頭燈光錐）
  const train = new THREE.Group();
  train.position.set(o.centerX, viaDeckY + 0.66, viaZ);
  const loco = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.92, 0.96), ironMat);
  loco.position.x = 10.2;
  const trainGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe49e, fog: false, toneMapped: false });
  const headlight = new THREE.Mesh(
    new THREE.ConeGeometry(0.95, 5.5, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffe6a3,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
    }),
  );
  headlight.rotation.z = Math.PI / 2;
  headlight.position.set(14.4, 0.02, 0);
  train.add(loco, headlight);
  for (let c = 0; c < 5; c += 1) {
    const cx = 6.2 - c * 3.6;
    const car = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.85, 0.94), darkStone);
    car.position.x = cx;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.24, 0.97), trainGlowMat);
    strip.position.set(cx, 0.1, 0);
    train.add(car, strip);
  }
  group.add(train);
  animators.push((_dt, t) => {
    const span = canalSpanW + 34;
    const x = (((t * 7.5) % span) - span / 2) + o.centerX;
    train.position.x = x;
  });

  // =========================================================================
  // 五、3D 夜城天際線、大笨鐘樓、山頂天文台掃描探照燈與星空極光流星（z = backZ + 27 .. backZ + 56）
  // =========================================================================
  const skySpanW = o.width + 130;
  const facadeTextures = [0, 1, 2].map((i) => {
    const t = makeBuildingFacadeTexture(o.chapter * 11 + i, o.accent);
    textures.push(t);
    return t;
  });
  const facadeMats = facadeTextures.map(
    (tex) =>
      new THREE.MeshBasicMaterial({
        map: tex,
        fog: false,
        toneMapped: false,
      }),
  );
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b4e, fog: false, toneMapped: false });
  const beacons: THREE.Mesh[] = [];

  const cityRand = rng(o.chapter * 77 + 3);
  const bCount = 30;
  for (let i = 0; i < bCount; i += 1) {
    const bx = o.centerX - skySpanW / 2 + 4 + (i / (bCount - 1)) * (skySpanW - 8) + (cityRand() - 0.5) * 2.5;
    const bz = o.backZ + (i % 2 === 0 ? 28.5 : 35.5) + cityRand() * 4.5;
    const bw = 3.2 + cityRand() * 4.2;
    const bd = 3.0 + cityRand() * 3.0;
    const bh = (i % 2 === 0 ? 7.5 : 11.5) + cityRand() * 9.0;
    const bMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), facadeMats[i % facadeMats.length]);
    bMesh.position.set(bx, bh / 2 - 0.8, bz);
    group.add(bMesh);

    if (i % 3 === 0) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(bw * 0.36, 3.4, 8), darkStone);
      spire.position.set(bx, bh + 0.9, bz);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 2.8, 6), ironMat);
      mast.position.set(bx, bh + 3.4, bz);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), beaconMat);
      beacon.position.set(bx, bh + 4.8, bz);
      group.add(spire, mast, beacon);
      beacons.push(beacon);
    }
  }
  animators.push((_dt, t) => {
    const blink = Math.sin(t * 3.2) > 0.15;
    beacons.forEach((b, idx) => {
      b.visible = idx % 2 === 0 ? blink : !blink;
    });
  });

  // 紀念大鐘樓（旋轉長短針）
  const ctX = o.centerX + 8.5;
  const ctZ = o.backZ + 30.0;
  const ctGroup = new THREE.Group();
  ctGroup.position.set(ctX, 0, ctZ);
  const ctShaft = new THREE.Mesh(new THREE.BoxGeometry(3.4, 18.0, 3.4), darkStone);
  ctShaft.position.y = 8.4;
  const ctRoof = new THREE.Mesh(new THREE.ConeGeometry(2.5, 5.2, 4), ironMat);
  ctRoof.position.y = 20.0;
  ctRoof.rotation.y = Math.PI / 4;
  const dialTex = makeClockDialTexture();
  textures.push(dialTex);
  const dialFace = new THREE.Mesh(
    new THREE.CircleGeometry(1.18, 24),
    new THREE.MeshBasicMaterial({ map: dialTex, fog: false, toneMapped: false }),
  );
  dialFace.position.set(0, 15.2, -1.73);
  dialFace.rotation.y = Math.PI;
  const handMat = new THREE.MeshBasicMaterial({ color: 0x1a1208, fog: false });
  const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.04), handMat);
  minHand.position.set(0, 15.5, -1.76);
  const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.04), handMat);
  hourHand.position.set(0, 15.32, -1.77);
  ctGroup.add(ctShaft, ctRoof, dialFace, minHand, hourHand);
  group.add(ctGroup);
  animators.push((_dt, t) => {
    minHand.rotation.z = -t * 0.4;
    hourHand.rotation.z = -t * 0.05;
  });

  // 遠方山丘天文台圓頂 ＋ 兩束緩緩掃過夜空的探照光柱
  const obsX = o.centerX - 15.0;
  const obsZ = o.backZ + 33.5;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3.4, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), stone);
  dome.position.set(obsX, 6.2, obsZ);
  const obsBase = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 7.2, 18), darkStone);
  obsBase.position.set(obsX, 2.8, obsZ);
  group.add(obsBase, dome);

  const beamPivots: { p: THREE.Group; ph: number }[] = [];
  for (const [bx, ph] of [
    [obsX - 1.2, 0],
    [o.centerX + 22, 2.1],
  ]) {
    const pv = new THREE.Group();
    pv.position.set(bx, 8.6, obsZ);
    const beamCone = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 0.25, 38, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: o.light,
        alphaMap: shaftAlpha,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
      }),
    );
    beamCone.position.y = 19;
    pv.add(beamCone);
    group.add(pv);
    beamPivots.push({ p: pv, ph });
  }
  animators.push((_dt, t) => {
    beamPivots.forEach((bp) => {
      bp.p.rotation.z = Math.sin(t * 0.28 + bp.ph) * 0.48;
      bp.p.rotation.x = Math.cos(t * 0.2 + bp.ph) * 0.12;
    });
  });

  // 遠距離懸索跨海大橋（雙主塔、懸鏈纜線燈串與對向車燈流，z = backZ + 26.2）
  const bridgeZ = o.backZ + 26.2;
  const bridgeSpanW = o.width + 96;
  const bridgeDeckY = 3.85;
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(bridgeSpanW, 0.34, 1.35), darkStone);
  bridgeDeck.position.set(o.centerX, bridgeDeckY, bridgeZ);
  group.add(bridgeDeck);

  const halfTower = Math.min(28, Math.max(17, o.width * 0.38));
  const leftTX = o.centerX - halfTower;
  const rightTX = o.centerX + halfTower;
  const towerTopY = 13.4;
  for (const tx of [leftTX, rightTX]) {
    for (const tzOff of [-0.52, 0.52]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.62, towerTopY, 0.45), ironMat);
      leg.position.set(tx, towerTopY / 2 - 0.8, bridgeZ + tzOff);
      group.add(leg);
    }
    const crossHi = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.48, 1.55), ironMat);
    crossHi.position.set(tx, towerTopY - 1.4, bridgeZ);
    const crossMid = crossHi.clone();
    crossMid.position.y = 8.4;
    const tLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd580, fog: false, toneMapped: false }),
    );
    tLight.position.set(tx, towerTopY - 0.6, bridgeZ);
    group.add(crossHi, crossMid, tLight);
  }

  const cableOrbMat = new THREE.MeshBasicMaterial({ color: 0xffdc92, fog: false, toneMapped: false });
  const cableSegments: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [
    [
      new THREE.Vector3(o.centerX - bridgeSpanW / 2, bridgeDeckY + 0.5, bridgeZ),
      new THREE.Vector3((o.centerX - bridgeSpanW / 2 + leftTX) / 2, bridgeDeckY + 2.4, bridgeZ),
      new THREE.Vector3(leftTX, towerTopY - 1.0, bridgeZ),
    ],
    [
      new THREE.Vector3(leftTX, towerTopY - 1.0, bridgeZ),
      new THREE.Vector3(o.centerX, bridgeDeckY + 1.15, bridgeZ),
      new THREE.Vector3(rightTX, towerTopY - 1.0, bridgeZ),
    ],
    [
      new THREE.Vector3(rightTX, towerTopY - 1.0, bridgeZ),
      new THREE.Vector3((o.centerX + bridgeSpanW / 2 + rightTX) / 2, bridgeDeckY + 2.4, bridgeZ),
      new THREE.Vector3(o.centerX + bridgeSpanW / 2, bridgeDeckY + 0.5, bridgeZ),
    ],
  ];
  for (const pts of cableSegments) {
    const curve = new THREE.CatmullRomCurve3(pts);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.08, 6, false), brass));
    for (let k = 1; k < 6; k += 1) {
      const p = curve.getPoint(k / 6);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 6), cableOrbMat);
      orb.position.copy(p);
      group.add(orb);
    }
  }

  const carEastMat = new THREE.MeshBasicMaterial({ color: 0xfff0c2, fog: false, toneMapped: false });
  const carWestMat = new THREE.MeshBasicMaterial({ color: 0xff4b5c, fog: false, toneMapped: false });
  const bridgeCars: { mesh: THREE.Mesh; offset: number; dir: number; spd: number }[] = [];
  for (let i = 0; i < 10; i += 1) {
    const dir = i % 2 === 0 ? 1 : -1;
    const cm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.18), dir > 0 ? carEastMat : carWestMat);
    cm.position.set(o.centerX, bridgeDeckY + 0.25, bridgeZ + (dir > 0 ? -0.34 : 0.34));
    group.add(cm);
    bridgeCars.push({ mesh: cm, offset: i * 11.4, dir, spd: 5.5 + (i % 3) * 1.1 });
  }
  animators.push((_dt, t) => {
    const span = bridgeSpanW + 12;
    bridgeCars.forEach((c) => {
      const u = ((t * c.spd + c.offset) % span) / span;
      c.mesh.position.x = o.centerX + (c.dir > 0 ? -span / 2 + u * span : span / 2 - u * span);
    });
  });

  // 遠岸夜間發光摩天觀景輪（雙 A 字支架 ＋ 16 座自發光水平垂掛吊艙）
  const fwCenter = new THREE.Vector3(o.centerX + 22, 11.2, o.backZ + 29.2);
  const fwRadius = 7.5;
  for (const sz of [-0.95, 0.95]) {
    for (const ang of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 13.0, 0.38), ironMat);
      leg.position.set(fwCenter.x + Math.sin(ang) * 2.8, 5.2, fwCenter.z + sz);
      leg.rotation.z = ang;
      group.add(leg);
    }
  }
  const fwWheel = new THREE.Group();
  fwWheel.position.copy(fwCenter);
  const fwRimMat = new THREE.MeshBasicMaterial({ color: o.light, fog: false, toneMapped: false });
  const fwCabinWarmMat = new THREE.MeshBasicMaterial({ color: 0xffd580, fog: false, toneMapped: false });
  const fwCabinAccMat = new THREE.MeshBasicMaterial({ color: o.accent, fog: false, toneMapped: false });
  for (const rz of [-0.55, 0.55]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(fwRadius, 0.12, 8, 48), fwRimMat);
    rim.position.z = rz;
    fwWheel.add(rim);
  }
  const fwCabins: THREE.Mesh[] = [];
  for (let k = 0; k < 16; k += 1) {
    const a = (k / 16) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, fwRadius * 2, 6),
      ironMat,
    );
    spoke.rotation.z = a;
    if (k < 8) fwWheel.add(spoke);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.86, 0.76),
      k % 2 === 0 ? fwCabinWarmMat : fwCabinAccMat,
    );
    cabin.position.set(Math.cos(a) * fwRadius, Math.sin(a) * fwRadius, 0);
    fwWheel.add(cabin);
    fwCabins.push(cabin);
  }
  group.add(fwWheel);
  animators.push((_dt, t) => {
    const rot = t * 0.16;
    fwWheel.rotation.z = rot;
    fwCabins.forEach((c) => {
      c.rotation.z = -rot;
    });
  });

  // 遠海岬角條紋燈塔與雙向旋轉探照光錐
  const lhGroup = new THREE.Group();
  lhGroup.position.set(o.centerX + 35, 0, o.backZ + 41.5);
  const reef = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.8, 3.6, 10), darkStone);
  reef.position.y = 1.0;
  lhGroup.add(reef);
  const stripeWhite = new THREE.MeshBasicMaterial({ color: 0xf4ead2, fog: false, toneMapped: false });
  const stripeRed = new THREE.MeshBasicMaterial({ color: 0xc93b42, fog: false, toneMapped: false });
  for (let s = 0; s < 4; s += 1) {
    const rBot = 1.55 - s * 0.16;
    const rTop = 1.39 - s * 0.16;
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, 3.8, 16),
      s % 2 === 0 ? stripeWhite : stripeRed,
    );
    seg.position.y = 4.6 + s * 3.8;
    lhGroup.add(seg);
  }
  const lanternRoom = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.05, 1.55, 14),
    new THREE.MeshBasicMaterial({ color: 0xfff3c8, fog: false, toneMapped: false }),
  );
  lanternRoom.position.y = 18.6;
  const lhDome = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), brass);
  lhDome.position.y = 19.3;
  const lhBeams = new THREE.Group();
  lhBeams.position.y = 18.6;
  const lhBeamMat = new THREE.MeshBasicMaterial({
    color: 0xfff0c2,
    alphaMap: shaftAlpha,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    toneMapped: false,
  });
  for (const dir of [-1, 1]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.4, 22, 14, 1, true), lhBeamMat);
    cone.rotation.z = dir * (Math.PI / 2);
    cone.position.x = dir * 11;
    lhBeams.add(cone);
  }
  lhGroup.add(lanternRoom, lhDome, lhBeams);
  group.add(lhGroup);
  animators.push((_dt, t) => {
    lhBeams.rotation.y = t * 0.55;
  });

  // 九大展區專屬時代巨型外景地標（中央黃金軸線 ＋ 左右雙翼密碼建築）
  group.add(buildChapterSignatureLandmark(o, stone, darkStone, ironMat, brass, glow, shaftAlpha, textures, animators));
  group.add(buildChapterWingLandmarks(o, darkStone, stone, ironMat, brass, glow, textures, animators));

  // ---- 天幕、繁星、明月、飄雲、極光、夜間飛艇與雙流星（全數 fog: false）----
  const skyZ = o.backZ + 52;
  const skyBackTex = makeSkyBackdropTexture(o.accent);
  textures.push(skyBackTex);
  const skyDome = new THREE.Mesh(
    new THREE.PlaneGeometry(skySpanW + 80, 62),
    new THREE.MeshBasicMaterial({ map: skyBackTex, fog: false, toneMapped: false, side: THREE.DoubleSide }),
  );
  skyDome.position.set(o.centerX, 21, skyZ);
  group.add(skyDome);

  // 繁星點點與呼吸閃爍
  const starCount = 420;
  const starPos = new Float32Array(starCount * 3);
  const sr = rng(o.chapter * 557 + 13);
  for (let i = 0; i < starCount; i += 1) {
    starPos[i * 3] = o.centerX + (sr() - 0.5) * (skySpanW + 60);
    starPos[i * 3 + 1] = 6 + sr() * 38;
    starPos[i * 3 + 2] = skyZ - 1.5;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    map: glow,
    color: 0xfff8e8,
    size: 0.45,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    sizeAttenuation: true,
  });
  group.add(new THREE.Points(starGeo, starMat));
  animators.push((_dt, t) => {
    starMat.opacity = 0.76 + Math.sin(t * 1.3) * 0.14;
  });

  // 天幕古代與幾何密碼星宿連線（Polybius網格、八卦八芒星、Scytale螺旋軌跡）
  group.add(buildCipherConstellations(o, skyZ, glow, animators));

  // 緩緩巡航的夜間飛艇（發光座艙＋船首探照光錐＋閃爍尾燈）
  const airship = new THREE.Group();
  const hullGeo = new THREE.SphereGeometry(2.1, 20, 14);
  const airshipHull = new THREE.Mesh(
    hullGeo,
    new THREE.MeshBasicMaterial({ color: 0x1d2538, fog: false }),
  );
  airshipHull.scale.set(3.6, 1.0, 1.0);
  const airshipBelt = new THREE.Mesh(
    new THREE.CylinderGeometry(2.12, 2.12, 0.28, 20),
    new THREE.MeshBasicMaterial({ color: o.accent, fog: false, toneMapped: false }),
  );
  airshipBelt.rotation.z = Math.PI / 2;
  const finV = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 2.5, 0.12),
    new THREE.MeshBasicMaterial({ color: 0x263149, fog: false }),
  );
  finV.position.set(-6.1, 0.4, 0);
  const gondola = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.72, 0.9),
    new THREE.MeshBasicMaterial({ color: 0x141824, fog: false }),
  );
  gondola.position.set(0.3, -2.35, 0);
  const gondolaWin = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.24, 0.96),
    new THREE.MeshBasicMaterial({ color: 0xffe49e, fog: false, toneMapped: false }),
  );
  gondolaWin.position.set(0.3, -2.35, 0);
  const tailNav = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xff3b4e, fog: false, toneMapped: false }),
  );
  tailNav.position.set(-7.6, 0, 0);
  const shipBeam = new THREE.Mesh(
    new THREE.ConeGeometry(1.4, 8.5, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfff0c2,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
    }),
  );
  shipBeam.rotation.z = Math.PI * 0.32;
  shipBeam.position.set(4.8, -3.3, 0);
  airship.add(airshipHull, airshipBelt, finV, gondola, gondolaWin, tailNav, shipBeam);
  airship.position.set(o.centerX, 26.5, o.backZ + 38);
  group.add(airship);
  animators.push((_dt, t) => {
    const span = skySpanW + 30;
    airship.position.x = o.centerX + (((t * 1.8 + 20) % span) - span / 2);
    airship.position.y = 26.5 + Math.sin(t * 0.4) * 0.45;
    airship.rotation.z = Math.sin(t * 0.35) * 0.02;
    tailNav.visible = Math.sin(t * 4.2) > 0;
  });

  // 一輪巨月＋外層月暈
  const moonTex = makeMoonTexture();
  textures.push(moonTex);
  const moonPos = new THREE.Vector3(o.centerX - 18, 22.5, skyZ - 3.0);
  const moonMesh = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 32),
    new THREE.MeshBasicMaterial({ map: moonTex, fog: false, toneMapped: false, side: THREE.DoubleSide }),
  );
  moonMesh.position.copy(moonPos);
  moonMesh.rotation.y = Math.PI;
  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glow,
      color: 0xfff2cc,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  moonHalo.position.copy(moonPos);
  moonHalo.scale.set(17, 17, 1);
  group.add(moonMesh, moonHalo);

  // 飄浮夜雲
  const cloudTex = makeCloudTexture();
  textures.push(cloudTex);
  const clouds: { m: THREE.Mesh; bx: number; spd: number }[] = [];
  for (let i = 0; i < 6; i += 1) {
    const cm = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 7.5),
      new THREE.MeshBasicMaterial({
        map: cloudTex,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
      }),
    );
    const bx = o.centerX - 50 + i * 22;
    cm.position.set(bx, 16 + (i % 3) * 3.2, skyZ - 5 - (i % 2) * 2);
    group.add(cm);
    clouds.push({ m: cm, bx, spd: 0.25 + (i % 3) * 0.14 });
  }
  animators.push((_dt, t) => {
    clouds.forEach((c) => {
      c.m.position.x = o.centerX + (((c.bx - o.centerX + t * c.spd + 70) % 140) - 70);
    });
  });

  // 極光絲帶（依章節光色飄蕩起伏）
  const auroraTex = makeAuroraTexture(o.accent, o.light);
  textures.push(auroraTex);
  const auroraGeo = new THREE.PlaneGeometry(skySpanW + 30, 8.5, 48, 1);
  const auPos = auroraGeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < auPos.count; i += 1) {
    const ax = auPos.getX(i);
    auPos.setZ(i, Math.sin(ax * 0.08) * 3.8);
  }
  auroraGeo.computeVertexNormals();
  const aurora = new THREE.Mesh(
    auroraGeo,
    new THREE.MeshBasicMaterial({
      map: auroraTex,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
    }),
  );
  aurora.position.set(o.centerX, 24.5, skyZ - 7);
  group.add(aurora);
  animators.push((_dt, t) => {
    auroraTex.offset.x = t * 0.02;
    aurora.position.y = 24.5 + Math.sin(t * 0.35) * 0.7;
  });

  // 劃過夜空的雙錯位流星
  const mkMeteor = (tailColor: number, rotZ: number, tailSign: number) => {
    const g = new THREE.Group();
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false }),
    );
    const tail = new THREE.Mesh(
      new THREE.PlaneGeometry(5.5, 0.24),
      new THREE.MeshBasicMaterial({
        color: tailColor,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: false,
      }),
    );
    tail.position.x = tailSign * 2.75;
    g.add(head, tail);
    g.rotation.z = rotZ;
    group.add(g);
    return g;
  };
  const meteor = mkMeteor(o.light, -0.34, -1);
  const meteor2 = mkMeteor(0xffe7b8, 0.28, 1);
  animators.push((_dt, t) => {
    const cycle1 = t % 7.5;
    if (cycle1 < 1.35) {
      const u = cycle1 / 1.35;
      meteor.visible = true;
      meteor.position.set(o.centerX - 38 + u * 86, 30 - u * 14, skyZ - 4);
    } else {
      meteor.visible = false;
    }
    const cycle2 = (t + 4.3) % 11.5;
    if (cycle2 < 1.2) {
      const u = cycle2 / 1.2;
      meteor2.visible = true;
      meteor2.position.set(o.centerX + 42 - u * 84, 28 - u * 13, skyZ - 4.2);
    } else {
      meteor2.visible = false;
    }
  });

  // =========================================================================
  // 六、中庭飄浮星塵／螢火蟲
  // =========================================================================
  const flyCount = 90;
  const base = new Float32Array(flyCount * 3);
  const pos = new Float32Array(flyCount * 3);
  const rr = rng(o.chapter * 313 + 5);
  for (let i = 0; i < flyCount; i += 1) {
    base[i * 3] = o.centerX + (rr() - 0.5) * o.width * 0.92;
    base[i * 3 + 1] = o.floorY + 0.4 + rr() * (o.ceilY - o.floorY - 0.5);
    base[i * 3 + 2] = o.frontZ + 1 + rr() * (o.backZ - o.frontZ - 2);
  }
  pos.set(base);
  const flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const flies = new THREE.Points(
    flyGeo,
    new THREE.PointsMaterial({
      map: glow,
      color: o.light,
      size: 0.16,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    }),
  );
  flies.frustumCulled = false;
  group.add(flies);
  animators.push((_dt, t) => {
    for (let i = 0; i < flyCount; i += 1) {
      const ph = i * 0.73;
      pos[i * 3] = base[i * 3] + Math.sin(t * 0.31 + ph) * 0.9;
      pos[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.47 + ph * 1.3) * 0.35;
      pos[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.27 + ph) * 0.9;
    }
    (flyGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  });

  return {
    group,
    textures,
    update: (dt, elapsed) => {
      for (const a of animators) a(dt, elapsed);
    },
  };
}
