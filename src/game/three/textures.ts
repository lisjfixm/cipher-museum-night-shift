// 程序化 PBR 材質紋理工廠與快取池（v1.3.0）：
// 高解析博物館深胡桃木地板、銳利大理石石脈、拉絲黃銅微刮痕護牆板、
// 觀星藍圖題目牆與下沉大展廳磨砂玻璃導覽銘牌。

import * as THREE from 'three';
import type { PuzzleLevel, WallTheme } from '../types';
import { encodeMorse } from '../crypto/cipher';

const tileCache = new Map<string, THREE.CanvasTexture>();
const materialTexCache = new Map<string, THREE.CanvasTexture>();

/** 簡易確定性偽亂數（確保同一貼圖跨次生成一致且無閃爍）。 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

/** 繪製拉絲黃銅微刮痕金屬條紋（供護牆板腰線、字磚邊框與按鈕頂面）。 */
function drawBrushedBrassStrokes(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  count: number,
  seed: number,
  alphaScale = 1,
): void {
  const rand = mulberry32(seed);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  for (let i = 0; i < count; i += 1) {
    const sy = y + rand() * h;
    const sx = x + rand() * w * 0.7;
    const len = 18 + rand() * Math.min(w * 0.55, 160);
    const bright = rand() > 0.45;
    ctx.strokeStyle = bright
      ? `rgba(255, 236, 185, ${(0.05 + rand() * 0.11) * alphaScale})`
      : `rgba(28, 18, 6, ${(0.06 + rand() * 0.12) * alphaScale})`;
    ctx.lineWidth = 0.6 + rand() * 1.1;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + len, sy + (rand() - 0.5) * 1.2);
    ctx.stroke();
  }
  ctx.restore();
}

/** 深胡桃木拼花地板紋理（印刷室／鐘錶室，1024px 高解析多層木紋）。 */
export function getParquetTexture(baseHex: number): THREE.CanvasTexture {
  const key = `parquet-${baseHex}`;
  const cached = materialTexCache.get(key);
  if (cached) return cached;

  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const base = new THREE.Color(baseHex);
  const r = Math.round(base.r * 255);
  const g = Math.round(base.g * 255);
  const b = Math.round(base.b * 255);
  const rand = mulberry32(baseHex ^ 0x51a7c3);

  // 深色接縫底層
  ctx.fillStyle = `rgb(${Math.round(r * 0.45)},${Math.round(g * 0.42)},${Math.round(b * 0.4)})`;
  ctx.fillRect(0, 0, size, size);

  const plankW = 128;
  const plankH = 256;
  const stepY = plankH / 2;

  for (let row = 0; row < size / stepY; row += 1) {
    const y = row * stepY;
    const offset = (row % 2) * (plankW / 2);
    for (let x = -plankW; x < size + plankW; x += plankW) {
      const px = x + offset;
      const shade = 0.78 + rand() * 0.34;
      const warmShift = (rand() - 0.5) * 12;
      const pr = Math.min(255, Math.max(0, Math.round(r * shade + warmShift)));
      const pg = Math.min(255, Math.max(0, Math.round(g * shade + warmShift * 0.5)));
      const pb = Math.min(255, Math.max(0, Math.round(b * shade * 0.92)));

      // 木板本體漸層（表現深胡桃木漆面反光與色差）
      const pGrad = ctx.createLinearGradient(px, y, px + plankW, y + stepY);
      pGrad.addColorStop(0, `rgb(${Math.min(255, pr + 8)},${Math.min(255, pg + 5)},${pb})`);
      pGrad.addColorStop(0.55, `rgb(${pr},${pg},${pb})`);
      pGrad.addColorStop(1, `rgb(${Math.max(0, pr - 12)},${Math.max(0, pg - 10)},${Math.max(0, pb - 8)})`);
      ctx.fillStyle = pGrad;
      ctx.fillRect(px + 2, y + 2, plankW - 4, stepY - 4);

      // 裁切至單塊木板內部繪製有機胡桃木紋與導管細絲
      ctx.save();
      ctx.beginPath();
      ctx.rect(px + 2, y + 2, plankW - 4, stepY - 4);
      ctx.clip();

      const grainLines = 14;
      for (let k = 0; k < grainLines; k += 1) {
        const gy = y + 5 + (k / grainLines) * (stepY - 10) + (rand() - 0.5) * 4;
        const amp = 2 + rand() * 4.5;
        const isDark = rand() > 0.32;
        ctx.strokeStyle = isDark
          ? `rgba(14, 7, 3, ${0.14 + rand() * 0.16})`
          : `rgba(215, 162, 102, ${0.06 + rand() * 0.08})`;
        ctx.lineWidth = 0.8 + rand() * 1.6;
        ctx.beginPath();
        ctx.moveTo(px + 2, gy);
        ctx.bezierCurveTo(
          px + plankW * 0.33,
          gy + amp * (rand() > 0.5 ? 1 : -1),
          px + plankW * 0.66,
          gy - amp * (rand() > 0.5 ? 1 : -1),
          px + plankW - 2,
          gy + (rand() - 0.5) * 3,
        );
        ctx.stroke();
      }

      // 偶發深胡桃木年輪結紋
      if (rand() > 0.72) {
        const kx = px + 24 + rand() * (plankW - 48);
        const ky = y + 22 + rand() * (stepY - 44);
        ctx.strokeStyle = 'rgba(18, 9, 4, 0.22)';
        ctx.lineWidth = 1.2;
        for (let ring = 1; ring <= 3; ring += 1) {
          ctx.beginPath();
          ctx.ellipse(kx, ky, ring * 9, ring * 3.2, (rand() - 0.5) * 0.2, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // 木板倒角邊緣高光與陰影
      ctx.strokeStyle = 'rgba(255, 224, 178, 0.08)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px + 3, y + stepY - 3);
      ctx.lineTo(px + 3, y + 3);
      ctx.lineTo(px + plankW - 3, y + 3);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.moveTo(px + plankW - 3, y + 3);
      ctx.lineTo(px + plankW - 3, y + stepY - 3);
      ctx.lineTo(px + 3, y + stepY - 3);
      ctx.stroke();

      ctx.restore();
    }
  }

  const tex = finalizeTexture(c, 4, 4);
  materialTexCache.set(key, tex);
  return tex;
}

/** 大理石／石灰華地磚紋理（古羅馬碑廊／大展廳／黃金總庫／觀星台，1024px 銳利多支石脈）。 */
export function getMarbleFloorTexture(baseHex: number, repeat = 4): THREE.CanvasTexture {
  const key = `marble-${baseHex}-${repeat}`;
  const cached = materialTexCache.get(key);
  if (cached) return cached;

  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const base = new THREE.Color(baseHex);
  const r = Math.round(base.r * 255);
  const g = Math.round(base.g * 255);
  const b = Math.round(base.b * 255);
  const rand = mulberry32(baseHex ^ 0x9e3779b9);

  // 深色石材勾縫底色
  ctx.fillStyle = `rgb(${Math.round(r * 0.52)},${Math.round(g * 0.52)},${Math.round(b * 0.54)})`;
  ctx.fillRect(0, 0, size, size);

  // 2×2 大尺幅拋光石板
  const tile = size / 2;
  for (let ty = 0; ty < 2; ty += 1) {
    for (let tx = 0; tx < 2; tx += 1) {
      const ox = tx * tile;
      const oy = ty * tile;
      const f = (tx + ty) % 2 === 0 ? 1.07 : 0.93;
      const tr = Math.min(255, Math.round(r * f));
      const tg = Math.min(255, Math.round(g * f));
      const tb = Math.min(255, Math.round(b * f));

      // 石板本體斜向微色差漸層
      const grad = ctx.createLinearGradient(ox, oy, ox + tile, oy + tile);
      grad.addColorStop(0, `rgb(${Math.min(255, tr + 10)},${Math.min(255, tg + 9)},${Math.min(255, tb + 8)})`);
      grad.addColorStop(0.5, `rgb(${tr},${tg},${tb})`);
      grad.addColorStop(1, `rgb(${Math.max(0, tr - 10)},${Math.max(0, tg - 10)},${Math.max(0, tb - 9)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(ox + 4, oy + 4, tile - 8, tile - 8);

      ctx.save();
      ctx.beginPath();
      ctx.rect(ox + 4, oy + 4, tile - 8, tile - 8);
      ctx.clip();

      // 天然礦物雲霧暈染斑塊
      for (let m = 0; m < 6; m += 1) {
        const mx = ox + rand() * tile;
        const my = oy + rand() * tile;
        const mr = 70 + rand() * 140;
        const mGrad = ctx.createRadialGradient(mx, my, 4, mx, my, mr);
        const lightCloud = rand() > 0.45;
        mGrad.addColorStop(0, lightCloud ? 'rgba(255, 248, 232, 0.065)' : 'rgba(8, 10, 14, 0.08)');
        mGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = mGrad;
        ctx.fillRect(ox, oy, tile, tile);
      }

      // 銳利主石脈與分叉毛細石裂紋
      const veinCount = 4;
      for (let v = 0; v < veinCount; v += 1) {
        const startEdge = v % 2 === 0;
        let vx = startEdge ? ox + 8 : ox + 40 + rand() * (tile - 80);
        let vy = startEdge ? oy + 36 + rand() * (tile - 72) : oy + 8;
        const isGoldVein = v === 0;

        // 柔和礦物暈邊
        const pts: [number, number][] = [[vx, vy]];
        const segs = 9;
        for (let s = 1; s <= segs; s += 1) {
          vx += startEdge ? (tile / segs) * (0.85 + rand() * 0.35) : (rand() - 0.35) * 76;
          vy += startEdge ? (rand() - 0.35) * 68 : (tile / segs) * (0.85 + rand() * 0.35);
          pts.push([vx, vy]);
        }

        // 外層寬柔光暈
        ctx.strokeStyle = isGoldVein
          ? 'rgba(244, 224, 178, 0.08)'
          : 'rgba(235, 240, 248, 0.05)';
        ctx.lineWidth = 6.5;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        ctx.stroke();

        // 銳利主裂脈核心
        ctx.strokeStyle = isGoldVein
          ? 'rgba(255, 238, 198, 0.22)'
          : 'rgba(240, 244, 250, 0.16)';
        ctx.lineWidth = isGoldVein ? 1.8 : 1.25;
        ctx.beginPath();
        pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
        ctx.stroke();

        // 暗色伴生礦物邊線（增加立體銳利度）
        ctx.strokeStyle = 'rgba(10, 12, 16, 0.18)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px + 1.5, py + 1.5) : ctx.lineTo(px + 1.5, py + 1.5)));
        ctx.stroke();

        // 分叉細支脈
        for (let s = 2; s < pts.length - 1; s += 2) {
          if (rand() > 0.35) {
            const [bx, by] = pts[s];
            const angle = (rand() - 0.5) * 1.4 + (startEdge ? 0.6 : 0.9);
            const len = 36 + rand() * 72;
            const mx = bx + Math.cos(angle) * len * 0.5 + (rand() - 0.5) * 14;
            const my = by + Math.sin(angle) * len * 0.5 + (rand() - 0.5) * 14;
            const ex = bx + Math.cos(angle) * len;
            const ey = by + Math.sin(angle) * len;
            ctx.strokeStyle = isGoldVein
              ? 'rgba(255, 236, 190, 0.14)'
              : 'rgba(235, 240, 248, 0.11)';
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.quadraticCurveTo(mx, my, ex, ey);
            ctx.stroke();
          }
        }
      }

      // 石板拋光倒角內框
      ctx.strokeStyle = 'rgba(255, 248, 230, 0.1)';
      ctx.lineWidth = 2;
      ctx.strokeRect(ox + 5, oy + 5, tile - 10, tile - 10);

      ctx.restore();
    }
  }

  const tex = finalizeTexture(c, repeat, repeat);
  materialTexCache.set(key, tex);
  return tex;
}

/** 博物館護牆板紋理（Wainscoting & Brushed Brass Trim，1024px 高解析）。 */
export function getWallPanelTexture(baseHex: number): THREE.CanvasTexture {
  const key = `wall-${baseHex}`;
  const cached = materialTexCache.get(key);
  if (cached) return cached;

  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const base = new THREE.Color(baseHex);
  const r = Math.round(base.r * 255);
  const g = Math.round(base.g * 255);
  const b = Math.round(base.b * 255);
  const rand = mulberry32(baseHex ^ 0x42a1b3);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, `rgb(${Math.round(r * 0.84)},${Math.round(g * 0.84)},${Math.round(b * 0.85)})`);
  grad.addColorStop(0.61, `rgb(${r},${g},${b})`);
  grad.addColorStop(0.64, `rgb(${Math.round(r * 0.62)},${Math.round(g * 0.62)},${Math.round(b * 0.64)})`);
  grad.addColorStop(1, `rgb(${Math.round(r * 0.7)},${Math.round(g * 0.7)},${Math.round(b * 0.72)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // 上半部牆面細緻石灰灰泥微粒肌理
  for (let i = 0; i < 420; i += 1) {
    const sx = rand() * size;
    const sy = rand() * 635;
    const sw = 12 + rand() * 42;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 245, 225, 0.022)' : 'rgba(0, 0, 0, 0.032)';
    ctx.fillRect(sx, sy, sw, 1.5 + rand() * 2);
  }

  // 頂部線板陰影
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(0, 0, size, 16);
  ctx.fillStyle = 'rgba(255, 236, 198, 0.08)';
  ctx.fillRect(0, 16, size, 4);

  // 中段拉絲黃銅腰線（Dado Rail with brushed brass micro-scratches）
  const brassGrad = ctx.createLinearGradient(0, 636, 0, 660);
  brassGrad.addColorStop(0, '#6e5225');
  brassGrad.addColorStop(0.35, '#c89b4b');
  brassGrad.addColorStop(0.65, '#8c692c');
  brassGrad.addColorStop(1, '#3d2c12');
  ctx.fillStyle = brassGrad;
  ctx.fillRect(0, 636, size, 24);
  drawBrushedBrassStrokes(ctx, 0, 636, size, 24, 160, baseHex ^ 0x7711, 1.15);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.fillRect(0, 660, size, 12);

  // 下半部護牆板立體凹框（4 格精雕斜角框）
  for (let i = 0; i < 4; i += 1) {
    const px = 32 + i * 248;
    const py = 702;
    const pw = 216;
    const ph = 272;

    // 外凹槽陰影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.fillRect(px, py, pw, ph);

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.lineWidth = 5;
    ctx.strokeRect(px, py, pw, ph);

    // 內斜角高光與金屬細框
    ctx.strokeStyle = 'rgba(255, 238, 200, 0.1)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(px + 12, py + 12, pw - 24, ph - 24);

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 18, py + 18, pw - 36, ph - 36);
  }

  const tex = finalizeTexture(c, 2, 1);
  materialTexCache.set(key, tex);
  return tex;
}

/** 3D 拉絲黃銅鑲框字磚貼圖快取池（零記憶體洩漏，256px 高解析）。 */
export function getLetterTileTexture(
  ch: string,
  state: 'idle' | 'ok' | 'wrong',
): THREE.CanvasTexture {
  const key = `${ch}-${state}`;
  const cached = tileCache.get(key);
  if (cached) return cached;

  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const bgTop = state === 'ok' ? '#163022' : state === 'wrong' ? '#361619' : '#181c26';
  const bgBot = state === 'ok' ? '#0d1d14' : state === 'wrong' ? '#200c0e' : '#0d1016';
  const border = state === 'ok' ? '#4ade80' : state === 'wrong' ? '#f87171' : '#d9a441';
  const fg = state === 'ok' ? '#bbf7d0' : state === 'wrong' ? '#fecaca' : '#f5e8cc';

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, bgTop);
  grad.addColorStop(1, bgBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // 外圈拉絲黃銅／狀態金屬框與微刮痕
  ctx.strokeStyle = border;
  ctx.lineWidth = 11;
  ctx.strokeRect(12, 12, size - 24, size - 24);
  drawBrushedBrassStrokes(ctx, 8, 8, size - 16, size - 16, 48, ch.charCodeAt(0) * 31, 0.75);

  // 內圈細刻線與四角鉚釘
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(28, 28, size - 56, size - 56);

  ctx.fillStyle = border;
  for (const [rx, ry] of [
    [22, 22],
    [size - 22, 22],
    [22, size - 22],
    [size - 22, size - 22],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = fg;
  ctx.font = 'bold 138px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ch, size / 2, size / 2 + 8);

  const tex = finalizeTexture(c);
  tileCache.set(key, tex);
  return tex;
}

/** 3D 實體按鈕頂面高對比拉絲金屬向量貼圖（512×256）。 */
export function makeButtonCapTexture(
  mainText: string,
  subText: string,
  bgHex: string,
  accentHex: string,
): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, w, h);

  // 微妙拉絲金屬質感與頂部高光
  drawBrushedBrassStrokes(ctx, 14, 14, w - 28, h - 28, 85, mainText.length * 131 + subText.length * 17, 0.65);

  const sheen = ctx.createLinearGradient(0, 0, 0, h);
  sheen.addColorStop(0, 'rgba(255, 245, 220, 0.12)');
  sheen.addColorStop(0.5, 'rgba(0, 0, 0, 0)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  ctx.strokeStyle = 'rgba(255, 245, 220, 0.18)';
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, w - 52, h - 52);

  ctx.fillStyle = '#f7edd9';
  ctx.font = 'bold 82px "IBM Plex Mono", "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(mainText, w / 2, 104);

  ctx.fillStyle = accentHex;
  ctx.font = 'bold 42px "Noto Sans TC", monospace';
  ctx.fillText(subText, w / 2, 188);

  return finalizeTexture(c);
}

/** 大展廳羅塞塔石碑高解析貼圖（768×1152 玄武岩鑿刻質感）。 */
export function createRosettaTexture(): THREE.CanvasTexture {
  const key = 'rosetta-stele';
  const cached = materialTexCache.get(key);
  if (cached) return cached;

  const w = 768;
  const h = 1152;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(0x196bc);

  const bgGrad = ctx.createLinearGradient(0, 0, w, h);
  bgGrad.addColorStop(0, '#2a2c31');
  bgGrad.addColorStop(0.5, '#212328');
  bgGrad.addColorStop(1, '#181a1e');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // 玄武岩微細鑿痕與礦物結晶顆粒
  for (let i = 0; i < 600; i += 1) {
    const sx = rand() * w;
    const sy = rand() * h;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 245, 220, 0.035)' : 'rgba(0, 0, 0, 0.09)';
    ctx.fillRect(sx, sy, 2 + rand() * 8, 1.5 + rand() * 3);
  }

  // 三段歷史銘文分隔線
  ctx.strokeStyle = 'rgba(217, 164, 65, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(56, 376);
  ctx.lineTo(w - 56, 376);
  ctx.moveTo(56, 758);
  ctx.lineTo(w - 56, 758);
  ctx.stroke();

  ctx.fillStyle = 'rgba(235, 224, 198, 0.46)';
  ctx.font = '25px "IBM Plex Mono", monospace';
  const rows = [
    'I  .  II  .  III  .  IV  .  V  .  VI  .  VII',
    'ALPHA  BETA  GAMMA  DELTA  EPSILON  ZETA',
    'CIPHER  MUSEUM  PARALLEL  DECREE  196 BC',
  ];
  for (let band = 0; band < 3; band += 1) {
    const baseY = 82 + band * 382;
    for (let line = 0; line < 7; line += 1) {
      ctx.fillText(rows[band], 62, baseY + line * 39);
    }
  }

  const tex = finalizeTexture(c);
  materialTexCache.set(key, tex);
  return tex;
}

/** 繪製觀星台主題四角銀藍與金色光學準星（observatoryBlue 專屬）。 */
function drawObservatoryCornerReticles(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): void {
  const corners: [number, number, number, number][] = [
    [42, 42, 1, 1],
    [width - 42, 42, -1, 1],
    [42, height - 42, 1, -1],
    [width - 42, height - 42, -1, -1],
  ];

  for (const [cx, cy, dx, dy] of corners) {
    // 金色外角括號
    ctx.strokeStyle = 'rgba(226, 184, 92, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * 38);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * 38, cy);
    ctx.stroke();

    // 銀藍色內準星圓弧與十字刻度
    const rx = cx + dx * 18;
    const ry = cy + dy * 18;
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.58)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(rx, ry, 10, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(rx - 15, ry);
    ctx.lineTo(rx - 6, ry);
    ctx.moveTo(rx + 6, ry);
    ctx.lineTo(rx + 15, ry);
    ctx.moveTo(rx, ry - 15);
    ctx.lineTo(rx, ry - 6);
    ctx.moveTo(rx, ry + 6);
    ctx.lineTo(rx, ry + 15);
    ctx.stroke();

    ctx.fillStyle = 'rgba(226, 184, 92, 0.85)';
    ctx.beginPath();
    ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** 高解析題目展示牆渲染器（自動換行、支援報紙／摩斯邊框／紅圈／石碑／羊皮紙／藍圖／黃金總庫／觀星藍圖）。 */
export function makePuzzleWallTexture(
  level: PuzzleLevel,
  accentHex: string,
  width = 1280,
  height = 680,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const theme: WallTheme = level.wallTheme ?? 'newspaper';

  // 背景底色依主題區分
  const bgMap: Record<WallTheme, [string, string]> = {
    newspaper: ['#1a1510', '#120e0a'],
    morseBorder: ['#19140e', '#100c08'],
    redCircles: ['#1a1410', '#110d09'],
    stone: ['#1c1a18', '#12110f'],
    parchment: ['#1c1a12', '#12110b'],
    blueprint: ['#0e1828', '#09111d'],
    vaultGold: ['#1d180f', '#100d07'],
    observatoryBlue: ['#0a172e', '#050b18'],
    teletypeGreen: ['#0a1d17', '#05100d'],
    quantumViolet: ['#160c24', '#0b0514'],
    hologramCyan: ['#081b24', '#040d14'],
  };
  const [c0, c1] = bgMap[theme];
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, c0);
  grad.addColorStop(1, c1);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // 全息青藍莫列波紋干涉與十字光軸準星
  if (theme === 'hologramCyan') {
    const cx = width * 0.5;
    const cy = height * 0.52;
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.11)';
    ctx.lineWidth = 1.1;
    for (let r = 80; r <= 520; r += 44) {
      ctx.beginPath();
      ctx.arc(cx - 26, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.08)';
    for (let r = 80; r <= 520; r += 44) {
      ctx.beginPath();
      ctx.arc(cx + 26, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(40, cy);
    ctx.lineTo(width - 40, cy);
    ctx.moveTo(cx, 36);
    ctx.lineTo(cx, height - 36);
    ctx.stroke();
  }

  // 冷戰電傳綠底示波掃描紋
  if (theme === 'teletypeGreen') {
    ctx.strokeStyle = 'rgba(56, 217, 169, 0.08)';
    ctx.lineWidth = 1;
    for (let y = 32; y < height - 24; y += 18) {
      ctx.beginPath();
      ctx.moveTo(28, y);
      ctx.lineTo(width - 28, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(56, 217, 169, 0.14)';
    ctx.beginPath();
    for (let x = 36; x <= width - 36; x += 12) {
      const wy = height * 0.52 + Math.sin(x * 0.025) * 42 + Math.cos(x * 0.07) * 14;
      if (x === 36) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  // 量子紫晶六角晶格網紋
  if (theme === 'quantumViolet') {
    const cx = width * 0.5;
    const cy = height * 0.52;
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.11)';
    ctx.lineWidth = 1.3;
    for (const r of [120, 220, 340, 460]) {
      ctx.beginPath();
      for (let k = 0; k <= 6; k += 1) {
        const ang = (k / 6) * Math.PI * 2;
        const hx = cx + Math.cos(ang) * r;
        const hy = cy + Math.sin(ang) * r;
        if (k === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.stroke();
    }
  }

  // 藍圖網格
  if (theme === 'blueprint') {
    ctx.strokeStyle = 'rgba(130,185,255,0.09)';
    ctx.lineWidth = 1;
    for (let x = 40; x < width; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 20);
      ctx.lineTo(x, height - 20);
      ctx.stroke();
    }
    for (let y = 40; y < height; y += 40) {
      ctx.beginPath();
      ctx.moveTo(20, y);
      ctx.lineTo(width - 20, y);
      ctx.stroke();
    }
  }

  // 黃金總庫同心幾何暗紋
  if (theme === 'vaultGold') {
    ctx.strokeStyle = 'rgba(240,184,76,0.08)';
    ctx.lineWidth = 1.5;
    for (const r of [140, 240, 340]) {
      ctx.beginPath();
      ctx.arc(width / 2, height / 2 + 20, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 四角黃金斜切徽記
    ctx.strokeStyle = 'rgba(240,184,76,0.35)';
    ctx.lineWidth = 2;
    const corners: [number, number, number, number][] = [
      [34, 34, 1, 1],
      [width - 34, 34, -1, 1],
      [34, height - 34, 1, -1],
      [width - 34, height - 34, -1, -1],
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * 28);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * 28, cy);
      ctx.stroke();
    }
  }

  // 第六章觀星台主題：午夜藍寶石星象儀座標弧線與銀藍／金四角準星
  if (theme === 'observatoryBlue') {
    const cx = width * 0.5;
    const cy = height * 0.54;

    // 中央午夜藍寶石微光暈
    const glow = ctx.createRadialGradient(cx, cy, 24, cx, cy, width * 0.52);
    glow.addColorStop(0, 'rgba(56, 130, 224, 0.16)');
    glow.addColorStop(0.55, 'rgba(22, 58, 122, 0.07)');
    glow.addColorStop(1, 'rgba(5, 11, 24, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(20, 20, width - 40, height - 40);

    ctx.save();
    ctx.beginPath();
    ctx.rect(24, 24, width - 48, height - 48);
    ctx.clip();

    // 天球星象儀同心赤緯圓環
    for (const [radius, color, dash] of [
      [135, 'rgba(147, 197, 253, 0.13)', [] as number[]],
      [230, 'rgba(226, 184, 92, 0.14)', [8, 6]],
      [330, 'rgba(147, 197, 253, 0.11)', [] as number[]],
      [440, 'rgba(147, 197, 253, 0.08)', [4, 10]],
    ] as const) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // 黃道偏心座標弧線
    ctx.strokeStyle = 'rgba(226, 184, 92, 0.12)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(cx + 95, cy - 45, 290, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(147, 197, 253, 0.1)';
    ctx.beginPath();
    ctx.arc(cx - 110, cy + 50, 260, 0, Math.PI * 2);
    ctx.stroke();

    // 方位角輻射經線與刻度齒
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.085)';
    ctx.lineWidth = 1;
    for (let deg = 0; deg < 360; deg += 30) {
      const rad = (deg * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(rad) * 135, cy + Math.sin(rad) * 135);
      ctx.lineTo(cx + Math.cos(rad) * 440, cy + Math.sin(rad) * 440);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(226, 184, 92, 0.24)';
    ctx.lineWidth = 1.2;
    for (let deg = 0; deg < 360; deg += 15) {
      const rad = (deg * Math.PI) / 180;
      const tickLen = deg % 45 === 0 ? 14 : 7;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(rad) * (230 - tickLen), cy + Math.sin(rad) * (230 - tickLen));
      ctx.lineTo(cx + Math.cos(rad) * 230, cy + Math.sin(rad) * 230);
      ctx.stroke();
    }

    // 微弱星圖定點
    const starRand = mulberry32(0x60b5e4);
    for (let i = 0; i < 48; i += 1) {
      const sx = 46 + starRand() * (width - 92);
      const sy = 46 + starRand() * (height - 92);
      const sr = 0.8 + starRand() * 1.4;
      ctx.fillStyle = starRand() > 0.3 ? 'rgba(186, 220, 255, 0.22)' : 'rgba(240, 206, 128, 0.24)';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    drawObservatoryCornerReticles(ctx, width, height);
  }

  // 經典報紙版面分欄暗線與四角校對十字準星
  if (theme === 'newspaper' || theme === 'redCircles') {
    ctx.strokeStyle = 'rgba(217, 164, 65, 0.08)';
    ctx.lineWidth = 1;
    for (const cx of [width / 3, (width * 2) / 3]) {
      ctx.beginPath();
      ctx.moveTo(cx, 54);
      ctx.lineTo(cx, height - 44);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(217, 164, 65, 0.16)';
    for (const [rx, ry] of [
      [48, 48],
      [width - 48, 48],
      [48, height - 48],
      [width - 48, height - 48],
    ]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 8, 0, Math.PI * 2);
      ctx.moveTo(rx - 13, ry);
      ctx.lineTo(rx + 13, ry);
      ctx.moveTo(rx, ry - 13);
      ctx.lineTo(rx, ry + 13);
      ctx.stroke();
    }
  }

  // 古羅馬石碑陰刻內斜面框與四角門楣徽印
  if (theme === 'stone') {
    ctx.strokeStyle = 'rgba(235, 224, 201, 0.09)';
    ctx.lineWidth = 2;
    ctx.strokeRect(42, 42, width - 84, height - 84);
    ctx.strokeStyle = 'rgba(201, 161, 90, 0.28)';
    for (const [cx, cy, dx, dy] of [
      [42, 42, 1, 1],
      [width - 42, 42, -1, 1],
      [42, height - 42, 1, -1],
      [width - 42, height - 42, -1, -1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + dy * 24);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + dx * 24, cy);
      ctx.stroke();
    }
  }

  // 文藝復興羊皮紙細橫行暗格與雙環角紋
  if (theme === 'parchment') {
    ctx.strokeStyle = 'rgba(210, 185, 130, 0.06)';
    ctx.lineWidth = 1;
    for (let y = 112; y < height - 56; y += 44) {
      ctx.beginPath();
      ctx.moveTo(54, y);
      ctx.lineTo(width - 54, y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(54, 48);
    ctx.lineTo(54, height - 48);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(217, 164, 65, 0.2)';
    for (const [fx, fy] of [
      [50, 50],
      [width - 50, 50],
      [50, height - 50],
      [width - 50, height - 50],
    ]) {
      ctx.beginPath();
      ctx.arc(fx, fy, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(fx, fy, 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 外框裝飾
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, width - 40, height - 40);
  ctx.strokeStyle =
    theme === 'observatoryBlue'
      ? 'rgba(147,197,253,0.28)'
      : theme === 'hologramCyan'
        ? 'rgba(103,232,249,0.28)'
        : 'rgba(232,220,194,0.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(30, 30, width - 60, height - 60);

  // 1-5 專屬：四邊繪製真實摩斯電碼金色裝飾邊框
  if (theme === 'morseBorder') {
    const word = String(level.payload?.morseWord ?? level.answer);
    const codeStr = encodeMorse(word);
    const drawMorseBar = (startX: number, y: number, barW: number) => {
      let cx = startX;
      const dotW = 14;
      const dashW = 42;
      const gap = 14;
      const letterGap = 36;
      ctx.fillStyle = accentHex;
      for (const ch of codeStr) {
        if (cx > startX + barW - 40) break;
        if (ch === '.') {
          ctx.beginPath();
          ctx.arc(cx + dotW / 2, y, 6.5, 0, Math.PI * 2);
          ctx.fill();
          cx += dotW + gap;
        } else if (ch === '-') {
          ctx.fillRect(cx, y - 5, dashW, 10);
          cx += dashW + gap;
        } else if (ch === ' ') {
          cx += letterGap;
        }
      }
    };
    drawMorseBar(120, 48, width - 240);
    drawMorseBar(120, height - 48, width - 240);
  }

  // 頂部關卡銘牌標題列
  const headerY = theme === 'morseBorder' ? 92 : 66;
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 24px "IBM Plex Mono", "Noto Sans TC", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(`EXHIBIT ${level.id}  ·  ${level.title}`, 64, headerY);

  ctx.fillStyle =
    theme === 'observatoryBlue'
      ? 'rgba(186,218,255,0.72)'
      : theme === 'hologramCyan'
        ? 'rgba(165,243,252,0.76)'
        : 'rgba(232,220,194,0.58)';
  ctx.font = '20px "Noto Sans TC", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(level.answerLabel, width - 64, headerY);
  ctx.textAlign = 'left';

  ctx.strokeStyle =
    theme === 'observatoryBlue'
      ? 'rgba(147,197,253,0.36)'
      : theme === 'hologramCyan'
        ? 'rgba(34,211,238,0.38)'
        : 'rgba(217,164,65,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(64, headerY + 26);
  ctx.lineTo(width - 64, headerY + 26);
  ctx.stroke();

  // 自動換行並保留每個字元的 italic / redCircle 索引
  interface StyledChar {
    ch: string;
    italic: boolean;
    redCircle: boolean;
  }

  const maxLineWidth = width - 140;
  const totalChars = level.wall.reduce((s, l) => s + l.text.length, 0);
  const fontSize = totalChars > 140 ? 28 : level.wall.length >= 6 ? 32 : 38;
  const regularFont = `${fontSize}px "IBM Plex Mono", "Noto Sans TC", monospace`;
  const italicFont = `italic 700 ${fontSize}px "IBM Plex Mono", "Noto Sans TC", monospace`;

  const wrappedRows: StyledChar[][] = [];
  for (const line of level.wall) {
    const chars: StyledChar[] = line.text.split('').map((ch, idx) => ({
      ch,
      italic: line.italic.includes(idx),
      redCircle: line.redCircle?.includes(idx) ?? false,
    }));

    let current: StyledChar[] = [];
    let currentW = 0;
    let i = 0;
    while (i < chars.length) {
      let end = i + 1;
      if (/[A-Za-z0-9]/.test(chars[i].ch)) {
        while (end < chars.length && /[A-Za-z0-9'-]/.test(chars[end].ch)) end += 1;
      }
      const token = chars.slice(i, end);
      let tokenW = 0;
      for (const sc of token) {
        ctx.font = sc.italic ? italicFont : regularFont;
        tokenW += ctx.measureText(sc.ch).width + 1.5;
      }
      if (current.length > 0 && currentW + tokenW > maxLineWidth) {
        wrappedRows.push(current);
        current = [];
        currentW = 0;
        if (token.length === 1 && token[0].ch === ' ') {
          i = end;
          continue;
        }
      }
      current.push(...token);
      currentW += tokenW;
      i = end;
    }
    if (current.length > 0) wrappedRows.push(current);
  }

  const contentTop = headerY + 62;
  const contentBottom = theme === 'morseBorder' ? height - 92 : height - 64;
  const availH = Math.max(120, contentBottom - contentTop);
  const lineH = Math.min(64, availH / Math.max(1, wrappedRows.length));
  const startY = contentTop + (availH - lineH * wrappedRows.length) / 2 + lineH / 2;

  wrappedRows.forEach((row, rIdx) => {
    const y = startY + rIdx * lineH;
    let x = 70;
    for (const sc of row) {
      ctx.font = sc.italic ? italicFont : regularFont;
      const cw = ctx.measureText(sc.ch).width;
      if (sc.italic) {
        ctx.fillStyle = accentHex;
        ctx.shadowColor = accentHex;
        ctx.shadowBlur = 8;
        ctx.fillText(sc.ch, x, y);
        ctx.shadowBlur = 0;
      } else {
        ctx.fillStyle =
          theme === 'observatoryBlue'
            ? '#e6f0ff'
            : theme === 'hologramCyan'
              ? '#e6fbff'
              : '#ebe0ca';
        ctx.fillText(sc.ch, x, y);
      }
      if (sc.redCircle) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.ellipse(x + cw / 2, y, cw * 0.85, fontSize * 0.62, -0.15, 0, Math.PI * 2);
        ctx.stroke();
      }
      x += cw + 1.5;
    }
  });

  return finalizeTexture(canvas);
}

/** 別名匯出：保持與 createPuzzleWallTexture 呼叫介面相容。 */
export const createPuzzleWallTexture = makePuzzleWallTexture;

export interface GrandHallSignOptions {
  chapterIndex: number;
  chapterName: string;
  chapterSubtitle: string;
  era: string;
  roomIndex: number;
  totalRooms: number;
  accentHex: string;
}

const GRAND_HALL_INTROS: Record<number, [string, string]> = {
  1: [
    '俯瞰下方下沉式中央大廳，羅塞塔石碑複製品與古典星象塔在暖金光束下靜靜佇立。',
    '此翼樓典藏二十世紀初活版印刷與隱寫檔案，見證文字如何以排版與留白藏匿密訊。',
  ],
  2: [
    '透過觀景玻璃望向中庭碑廊，大理石柱列與中央大廳的凱薩圓盤展櫃遙相呼應。',
    '此區重現羅馬軍團戰地石刻與位移密碼遺構，記錄人類最早以規律偏移守護軍令的歷史。',
  ],
  3: [
    '下沉大廳的穹頂微光映入長廊，與抄經室內的羊皮紙手稿及蠟封展櫃交織成靜謐畫卷。',
    '本展翼聚焦文藝復興時期的單表替換與頻率分析工藝，展現語言結構與密碼破譯的角力。',
  ],
  4: [
    '自玻璃長廊俯瞰中庭，星象儀齒輪與巨型座鐘的精密節拍迴盪於挑高展廳之中。',
    '此區陳列多表替換、棋盤座標與機電轉輪原型，標誌密碼學由手工演進至機械運算的時代。',
  ],
  5: [
    '越過防彈玻璃俯視下沉總廳，黃銅穹頂與遠處金庫重門在深夜聚光燈下熠熠生輝。',
    '本密室匯聚算術同餘、位元異或與複合鎖具典藏，乃歷代館長以數學構造守護機密之核心。',
  ],
  6: [
    '自最高層觀星玻璃廊道俯瞰整座下沉大廳，羅塞塔碑與星象塔在午夜藍光中盡收眼底。',
    '本觀測翼樓專研矩陣換位、雙字母方陣與星圖座標密碼，以幾何秩序編織終極夜班謎題。',
  ],
  7: [
    '冷戰時期地下電傳截聽室以綠色示波光影照亮整座下沉大廳，銅軸穿孔紙帶日夜運轉不停。',
    '此展翼重現自動滾動密鑰流、鮑多五位元穿孔電碼與高階二分法加密的通訊角力史。',
  ],
  8: [
    '博物館最深處的量子光學殿堂懸浮著紫水晶晶格，與中庭星盤遙遙共鳴出跨越世紀的秩序之美。',
    '本最終密室匯聚二階希爾線性矩陣、非對稱質數金鑰與多層複合封印，靜候萬象館長揭曉真章。',
  ],
  9: [
    '藏於建築地心最深處的「幻」全息光學暗房交錯著莫列波紋、分光稜鏡與雙軸卡丹旋轉格柵。',
    '此翼重現旋轉孔洞遮罩、四方雙鑰折射矩陣與 ADFGX 雙階分餾換位，展現光影幾何加密的巔峰美學。',
  ],
};

/** 繪製磨砂玻璃銘牌上的純向量指南針徽章（零 Emoji）。 */
function drawVectorCompassEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  accentHex: string,
): void {
  ctx.save();

  // 外圈與內刻度環
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(235, 240, 248, 0.32)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.78, 0, Math.PI * 2);
  ctx.stroke();

  // 16 方位微刻度線
  for (let i = 0; i < 16; i += 1) {
    const ang = (i * Math.PI) / 8;
    const inner = i % 4 === 0 ? radius * 0.64 : radius * 0.82;
    ctx.strokeStyle = i % 4 === 0 ? accentHex : 'rgba(235, 240, 248, 0.3)';
    ctx.lineWidth = i % 4 === 0 ? 1.8 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * inner, cy + Math.sin(ang) * inner);
    ctx.lineTo(cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius);
    ctx.stroke();
  }

  // 四方位菱形羅盤主針（N / E / S / W）
  const drawNeedle = (angle: number, len: number, halfW: number, fillA: string, fillB: string) => {
    const tipX = cx + Math.cos(angle) * len;
    const tipY = cy + Math.sin(angle) * len;
    const leftX = cx + Math.cos(angle - Math.PI / 2) * halfW;
    const leftY = cy + Math.sin(angle - Math.PI / 2) * halfW;
    const rightX = cx + Math.cos(angle + Math.PI / 2) * halfW;
    const rightY = cy + Math.sin(angle + Math.PI / 2) * halfW;

    ctx.fillStyle = fillA;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(leftX, leftY);
    ctx.lineTo(tipX, tipY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = fillB;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(rightX, rightY);
    ctx.lineTo(tipX, tipY);
    ctx.closePath();
    ctx.fill();
  };

  // 次方位斜針
  for (let i = 0; i < 4; i += 1) {
    drawNeedle((i * Math.PI) / 2 + Math.PI / 4, radius * 0.52, 4.5, 'rgba(235,240,248,0.28)', 'rgba(235,240,248,0.12)');
  }
  // 主方位羅盤針（北針高亮主題色）
  drawNeedle(-Math.PI / 2, radius * 0.86, 7, accentHex, 'rgba(255, 245, 220, 0.72)');
  drawNeedle(Math.PI / 2, radius * 0.82, 6.5, 'rgba(235,240,248,0.45)', 'rgba(140,155,175,0.35)');
  drawNeedle(0, radius * 0.82, 6.5, 'rgba(235,240,248,0.45)', 'rgba(140,155,175,0.35)');
  drawNeedle(Math.PI, radius * 0.82, 6.5, 'rgba(235,240,248,0.45)', 'rgba(140,155,175,0.35)');

  // 中心軸樞
  ctx.fillStyle = '#0d131d';
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.restore();
}

/** 俯瞰下沉大展廳的博物館級磨砂玻璃導覽銘牌貼圖（零 Emoji，支援 1..6 章客製導覽）。 */
export function createGrandHallSignTexture(opts: GrandHallSignOptions): THREE.CanvasTexture {
  const w = 1400;
  const h = 620;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const { chapterIndex, chapterName, chapterSubtitle, era, roomIndex, totalRooms, accentHex } = opts;
  const rand = mulberry32(chapterIndex * 997 + roomIndex * 131 + 0x2026);

  // 1. 磨砂深色玻璃基底漸層
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, 'rgba(14, 21, 32, 0.94)');
  bg.addColorStop(0.5, 'rgba(10, 16, 26, 0.96)');
  bg.addColorStop(1, 'rgba(15, 22, 34, 0.94)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 斜向玻璃反光帶
  const sheen = ctx.createLinearGradient(0, 0, w * 0.85, h * 0.85);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  sheen.addColorStop(0.28, 'rgba(255, 255, 255, 0.02)');
  sheen.addColorStop(0.52, 'rgba(255, 255, 255, 0.065)');
  sheen.addColorStop(0.72, 'rgba(255, 255, 255, 0.01)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0.04)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // 細微磨砂霧面顆粒
  for (let i = 0; i < 520; i += 1) {
    const gx = rand() * w;
    const gy = rand() * h;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 255, 255, 0.022)' : 'rgba(150, 190, 235, 0.018)';
    ctx.fillRect(gx, gy, 2 + rand() * 3, 2);
  }

  // 2. 幾何雙層向量邊框與四角建築托架
  ctx.strokeStyle = 'rgba(220, 234, 250, 0.24)';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, w - 36, h - 36);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(30, 30, w - 60, h - 60);

  const brackets: [number, number, number, number][] = [
    [30, 30, 1, 1],
    [w - 30, 30, -1, 1],
    [30, h - 30, 1, -1],
    [w - 30, h - 30, -1, -1],
  ];
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 5;
  for (const [bx, by, dx, dy] of brackets) {
    ctx.beginPath();
    ctx.moveTo(bx, by + dy * 36);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + dx * 36, by);
    ctx.stroke();
  }

  // 3. 頂部方向導覽列（← 前序展間 ｜ 展間 X / N ｜ 下一展間 →）
  const topBarY = 82;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.fillRect(48, 52, w - 96, 60);

  ctx.textBaseline = 'middle';
  ctx.font = 'bold 26px "Noto Sans TC", "IBM Plex Mono", sans-serif';

  // 左側：前序展間
  ctx.textAlign = 'left';
  if (roomIndex > 0) {
    ctx.fillStyle = accentHex;
    ctx.fillText('← 前序展間', 78, topBarY);
  } else {
    ctx.fillStyle = 'rgba(205, 220, 238, 0.42)';
    ctx.fillText('展翼起點', 78, topBarY);
  }

  // 中央：展間進度指標
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2ead8';
  ctx.font = 'bold 28px "IBM Plex Mono", "Noto Sans TC", sans-serif';
  ctx.fillText(`展間 ${roomIndex + 1} / ${totalRooms}`, w / 2, topBarY);

  // 右側：下一展間
  ctx.textAlign = 'right';
  ctx.font = 'bold 26px "Noto Sans TC", "IBM Plex Mono", sans-serif';
  if (roomIndex < totalRooms - 1) {
    ctx.fillStyle = accentHex;
    ctx.fillText('下一展間 →', w - 78, topBarY);
  } else {
    ctx.fillStyle = 'rgba(205, 220, 238, 0.42)';
    ctx.fillText('展翼終點', w - 78, topBarY);
  }

  // 頂部分隔金線
  ctx.strokeStyle = 'rgba(220, 234, 250, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(48, 126);
  ctx.lineTo(w - 48, 126);
  ctx.stroke();

  // 4. 左側向量羅盤徽章 + 主展廳標題與年代
  drawVectorCompassEmblem(ctx, 148, 258, 66, accentHex);

  const textLeft = 252;
  ctx.textAlign = 'left';
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 24px "IBM Plex Mono", "Noto Sans TC", sans-serif';
  ctx.fillText(`第 ${chapterIndex} 展區  ·  ${era}`, textLeft, 206);

  ctx.fillStyle = '#f6efe0';
  ctx.font = 'bold 54px "Noto Sans TC", serif';
  ctx.fillText(`「${chapterName}」${chapterSubtitle}`, textLeft, 274);

  // 標題下方細飾線
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(textLeft, 326);
  ctx.lineTo(textLeft + 180, 326);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(220, 234, 250, 0.18)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(textLeft + 194, 326);
  ctx.lineTo(w - 72, 326);
  ctx.stroke();

  // 5. 下沉式大展廳雙行建築與歷史導覽文案（依章節 1..6 專屬撰寫）
  const [introLine1, introLine2] = GRAND_HALL_INTROS[chapterIndex] ?? [
    '透過觀景玻璃俯瞰下沉式中央大廳，古典密碼展櫃與星象塔在夜色光束中交相輝映。',
    '每座展間皆串聯著不同時代的加密工藝，靜候夜班解碼員揭開館藏深處的最終密令。',
  ];

  ctx.fillStyle = 'rgba(232, 240, 250, 0.9)';
  ctx.font = '28px "Noto Sans TC", sans-serif';
  ctx.fillText(introLine1, 78, 412);
  ctx.fillStyle = 'rgba(205, 220, 238, 0.82)';
  ctx.fillText(introLine2, 78, 466);

  // 6. 底部建築標高／觀景廊標示條
  ctx.strokeStyle = 'rgba(220, 234, 250, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(78, 524);
  ctx.lineTo(w - 78, 524);
  ctx.stroke();

  ctx.fillStyle = 'rgba(186, 206, 228, 0.62)';
  ctx.font = '20px "IBM Plex Mono", "Noto Sans TC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('GRAND SUNKEN ATRIUM OVERLOOK  ·  下沉中央大展廳觀景廊', 78, 558);

  ctx.textAlign = 'right';
  ctx.fillStyle = accentHex;
  ctx.fillText(`GALLERY WING 0${chapterIndex}`, w - 78, 558);

  return finalizeTexture(canvas);
}

/** 釋放全域快取貼圖（僅於整局卸載時呼叫）。 */
export function disposeAllCachedTextures(): void {
  tileCache.forEach((t) => t.dispose());
  tileCache.clear();
  materialTexCache.forEach((t) => t.dispose());
  materialTexCache.clear();
}
