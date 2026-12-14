// 工具牆參考資料與高解析 Canvas 繪製（v2.1.0）：
// 支援全 30 種密碼學工具牆（涵蓋第 1–9 章：新增 卡丹旋轉格柵、Four-Square 四方雙鑰與 ADFGX 雙階分餾）。

import {
  ALPHABET,
  bigramFrequency,
  DEFAULT_GRILLE_HOLES,
  ENGLISH_FREQUENCY,
  getGrilleRotationSteps,
  hillInverseMatrix,
  keywordTable,
  letterFrequency,
  modPow,
  MORSE_MAP,
  type GrilleCoord,
} from '../crypto/cipher';

export const MORSE = MORSE_MAP;

export const COMMON_WORDS = ['THE', 'AND', 'THAT', 'FOR', 'WITH', 'HAVE', 'THIS', 'FROM', 'THEY', 'WERE'];

export const COMMON_BIGRAMS = ['TH', 'HE', 'IN', 'ER', 'AN', 'RE', 'ON', 'AT', 'EN', 'ND'];

/** 標準 5×5 敲擊碼字母方陣（C 與 K 共用第 1 列第 3 欄）。 */
export const TAP_CODE_GRID = 'ABCDEFGHIJLMNOPQRSTUVWXYZ';

/** 標準 5×5 波利比奧斯／普萊費爾／比菲德基礎方陣（I 與 J 共用）。 */
export const FIVE_BY_FIVE_IJ_GRID = 'ABCDEFGHIKLMNOPQRSTUVWXYZ';

/** 所有已實作繪製邏輯的 30 種工具牆類型清單。 */
export const SUPPORTED_TOOL_WALL_KINDS = [
  'morse',
  'brute26',
  'frequency',
  'shiftWheel',
  'substitution',
  'commonWords',
  'bigram',
  'keywordTable',
  'atbash',
  'railFence',
  'polybius',
  'vigenere',
  'rotor',
  'a1z26',
  'baconian',
  'affine',
  'xor',
  'composite',
  'columnar',
  'tapcode',
  'playfair',
  'bifid',
  'autokey',
  'baudot',
  'hill',
  'nihilist',
  'rsa',
  'grille',
  'fourSquare',
  'adfgx',
] as const;

export interface ToolDrawInput {
  kind: string;
  title: string;
  data?: unknown;
  ciphertext?: string;
}

/** 依關鍵字建構 5×5 方陣（J 併入 I，去重後補齊剩餘字母）。 */
export function buildFiveByFiveSquare(keyword = ''): { grid: string; keyLen: number } {
  const seen: string[] = [];
  const cleanKey = keyword.toUpperCase().replace(/[^A-Z]/g, '').replace(/J/g, 'I');
  for (const ch of cleanKey) {
    if (!seen.includes(ch)) seen.push(ch);
  }
  const keyLen = seen.length;
  for (const ch of FIVE_BY_FIVE_IJ_GRID) {
    if (!seen.includes(ch)) seen.push(ch);
  }
  return { grid: seen.join(''), keyLen };
}

function drawFrame(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#12161d');
  grad.addColorStop(1, '#0b0e13');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // 細微網格紋理
  ctx.strokeStyle = 'rgba(217,164,65,0.06)';
  ctx.lineWidth = 1;
  for (let x = 40; x < w; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 16);
    ctx.lineTo(x, h - 16);
    ctx.stroke();
  }
  for (let y = 40; y < h; y += 40) {
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(w - 16, y);
    ctx.stroke();
  }

  // 雙層黃銅邊框與角飾
  ctx.strokeStyle = 'rgba(217,164,65,0.65)';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, w - 24, h - 24);
  ctx.strokeStyle = 'rgba(217,164,65,0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(20, 20, w - 40, h - 40);
}

function drawHeader(ctx: CanvasRenderingContext2D, title: string, w: number): void {
  ctx.fillStyle = '#d9a441';
  ctx.font = 'bold 30px "Noto Sans TC", "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 36, 52);

  ctx.strokeStyle = 'rgba(217,164,65,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(36, 76);
  ctx.lineTo(w - 36, 76);
  ctx.stroke();
}

/** 繪製共用 5×5 方陣元件（供 Playfair 與 Bifid 工具牆使用）。 */
function drawFiveByFiveGrid(
  ctx: CanvasRenderingContext2D,
  grid: string,
  keyLen: number,
  startX: number,
  startY: number,
  cell: number,
  mergeChar: 'I' | 'C',
): void {
  ctx.textBaseline = 'middle';
  for (let c = 0; c < 5; c += 1) {
    ctx.fillStyle = '#d9a441';
    ctx.font = 'bold 20px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(c + 1), startX + c * cell + (cell - 6) / 2, startY - 18);
  }
  for (let r = 0; r < 5; r += 1) {
    ctx.fillStyle = '#d9a441';
    ctx.font = 'bold 20px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(String(r + 1), startX - 16, startY + r * cell + (cell - 6) / 2);
    for (let c = 0; c < 5; c += 1) {
      const idx = r * 5 + c;
      const x = startX + c * cell;
      const y = startY + r * cell;
      const isKey = idx < keyLen;
      ctx.fillStyle = isKey ? 'rgba(217,164,65,0.22)' : 'rgba(130,185,255,0.09)';
      ctx.fillRect(x, y, cell - 6, cell - 6);
      ctx.strokeStyle = isKey ? 'rgba(240,192,90,0.72)' : 'rgba(158,197,232,0.42)';
      ctx.lineWidth = isKey ? 1.8 : 1.2;
      ctx.strokeRect(x, y, cell - 6, cell - 6);

      const ch = grid[idx] ?? '';
      const label = ch === mergeChar ? (mergeChar === 'I' ? 'I/J' : 'C/K') : ch;
      ctx.fillStyle = isKey ? '#f5d27a' : '#e8eef7';
      ctx.font = label.length > 1 ? 'bold 20px "IBM Plex Mono", monospace' : 'bold 24px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(label, x + (cell - 6) / 2, y + (cell - 6) / 2 + 1);
    }
  }
  ctx.textAlign = 'left';
}

/** 產生工具牆 CanvasTexture 所需的畫布內容。 */
export function drawToolWall(canvas: HTMLCanvasElement, input: ToolDrawInput): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  drawFrame(ctx, w, h);
  drawHeader(ctx, input.title, w);
  ctx.fillStyle = '#e8dcc2';
  ctx.font = '22px "IBM Plex Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  const data = (input.data ?? {}) as Record<string, unknown>;

  switch (input.kind) {
    case 'morse': {
      const entries = Object.entries(MORSE);
      entries.forEach(([letter, code], i) => {
        const col = Math.floor(i / 9);
        const row = i % 9;
        const x = 44 + col * 315;
        const y = 112 + row * 52;
        ctx.fillStyle = '#d9a441';
        ctx.font = 'bold 26px "IBM Plex Mono", monospace';
        ctx.fillText(letter, x, y);
        ctx.fillStyle = '#e8dcc2';
        ctx.font = '24px "IBM Plex Mono", monospace';
        ctx.fillText(code, x + 46, y);
      });
      ctx.fillStyle = 'rgba(232,220,194,0.65)';
      ctx.font = '18px "Noto Sans TC", sans-serif';
      ctx.fillText('提示：短音為點 (.)，長音為劃 (-)，開啟工作台 [Tab] 可聆聽發聲', 44, h - 40);
      break;
    }

    case 'brute26': {
      const rows = (Array.isArray(input.data) ? input.data : []) as string[];
      rows.forEach((row, i) => {
        const col = i < 13 ? 0 : 1;
        const r = i % 13;
        const x = 44 + col * 475;
        const y = 104 + r * 39;
        ctx.fillStyle = 'rgba(217,164,65,0.85)';
        ctx.font = 'bold 20px "IBM Plex Mono", monospace';
        ctx.fillText(`-${String(i).padStart(2, '0')}`, x, y);
        ctx.fillStyle = '#e8dcc2';
        ctx.font = '22px "IBM Plex Mono", monospace';
        ctx.fillText(row.slice(0, 26), x + 64, y);
      });
      break;
    }

    case 'frequency': {
      const freq = letterFrequency(input.ciphertext ?? '');
      const sorted = Object.keys(freq)
        .filter((l) => freq[l] > 0)
        .sort((a, b) => freq[b] - freq[a])
        .slice(0, 14);
      const max = Math.max(0.01, ...sorted.map((l) => freq[l]));

      ctx.fillStyle = '#e8dcc2';
      ctx.font = '20px "Noto Sans TC", sans-serif';
      ctx.fillText('密文前 14 高頻字母（金色） vs 英文標準頻率參考', 40, 108);

      sorted.forEach((letter, i) => {
        const barH = (freq[letter] / max) * 200;
        const x = 48 + i * 64;
        ctx.fillStyle = i === 0 ? '#f0c05a' : '#c89238';
        ctx.fillRect(x, 345 - barH, 34, barH);
        ctx.fillStyle = '#e8dcc2';
        ctx.font = 'bold 20px "IBM Plex Mono", monospace';
        ctx.fillText(letter, x + 9, 370);
        ctx.fillStyle = 'rgba(232,220,194,0.7)';
        ctx.font = '14px "IBM Plex Mono", monospace';
        ctx.fillText(`${Math.round(freq[letter] * 100)}%`, x + 2, 332 - barH);
      });

      // 標準英文高頻對照條
      const stdTop = ['E', 'T', 'A', 'O', 'I', 'N', 'S', 'H', 'R', 'D'];
      ctx.fillStyle = 'rgba(217,164,65,0.9)';
      ctx.font = 'bold 20px "Noto Sans TC", sans-serif';
      ctx.fillText('標準英文高頻順序：', 40, 425);
      stdTop.forEach((ch, i) => {
        ctx.fillStyle = '#9ec5e8';
        ctx.font = 'bold 20px "IBM Plex Mono", monospace';
        ctx.fillText(`${ch} ${ENGLISH_FREQUENCY[ch].toFixed(1)}%`, 40 + (i % 5) * 185, 464 + Math.floor(i / 5) * 34);
      });

      const partial = data.partial as [string, string][] | undefined;
      if (partial && partial.length > 0) {
        ctx.fillStyle = '#d9a441';
        ctx.font = '18px "Noto Sans TC", monospace';
        ctx.fillText(
          `已知殘片（明→密）：${partial.map(([p, c]) => `${p}→${c}`).join('  ')}`,
          40,
          h - 42,
        );
      }
      break;
    }

    case 'shiftWheel': {
      ctx.fillStyle = '#e8dcc2';
      ctx.font = '24px "Noto Sans TC", sans-serif';
      ctx.fillText('漸進位移規則：第 N 個字母向前退 N 格（1→-1, 2→-2, 3→-3…）', 40, 120);
      ctx.fillStyle = '#d9a441';
      ctx.font = 'bold 22px "IBM Plex Mono", monospace';
      for (let i = 0; i < 26; i += 1) {
        const col = i % 13;
        const row = Math.floor(i / 13);
        const x = 44 + col * 72;
        const y = 200 + row * 120;
        ctx.fillStyle = '#d9a441';
        ctx.fillText(ALPHABET[i], x, y);
        ctx.fillStyle = 'rgba(232,220,194,0.75)';
        ctx.font = '18px "IBM Plex Mono", monospace';
        ctx.fillText(String(i + 1).padStart(2, '0'), x - 2, y + 32);
        ctx.font = 'bold 22px "IBM Plex Mono", monospace';
      }
      ctx.fillStyle = 'rgba(232,220,194,0.75)';
      ctx.font = '20px "Noto Sans TC", sans-serif';
      ctx.fillText('例：密文第 3 字為 D(4)，退 3 格為 A(1)。', 40, h - 60);
      break;
    }

    case 'substitution': {
      const partial = data.partial as [string, string][] | undefined;
      ctx.fillStyle = '#d9a441';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText('蠟封已知明密對應（明文 → 密文）：', 40, 114);
      if (partial && partial.length > 0) {
        partial.forEach(([plain, cipher], i) => {
          const col = i % 4;
          const row = Math.floor(i / 4);
          const x = 48 + col * 235;
          const y = 175 + row * 72;
          ctx.fillStyle = 'rgba(217,164,65,0.14)';
          ctx.fillRect(x - 10, y - 24, 195, 48);
          ctx.strokeStyle = 'rgba(217,164,65,0.5)';
          ctx.strokeRect(x - 10, y - 24, 195, 48);
          ctx.fillStyle = '#e8dcc2';
          ctx.font = 'bold 26px "IBM Plex Mono", monospace';
          ctx.fillText(`${plain}  →  ${cipher}`, x + 22, y + 1);
        });
      }
      ctx.fillStyle = 'rgba(232,220,194,0.75)';
      ctx.font = '20px "Noto Sans TC", sans-serif';
      ctx.fillText('解密時請由右側密文字母反查左側明文字母。按 [Tab] 可開啟連動替換工作台。', 40, h - 55);
      break;
    }

    case 'commonWords': {
      ctx.fillStyle = '#d9a441';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText('英文高頻短詞木牌（優先從 3 字母詞 THE / AND 突破）：', 40, 114);
      COMMON_WORDS.forEach((word, i) => {
        const col = i % 5;
        const row = Math.floor(i / 5);
        const x = 48 + col * 185;
        const y = 175 + row * 68;
        ctx.fillStyle = 'rgba(217,164,65,0.12)';
        ctx.fillRect(x - 8, y - 22, 155, 44);
        ctx.fillStyle = '#f0e2c6';
        ctx.font = 'bold 26px "IBM Plex Mono", monospace';
        ctx.fillText(word, x + 28, y + 1);
      });
      const partial = data.partial as [string, string][] | undefined;
      if (partial && partial.length > 0) {
        ctx.fillStyle = '#d9a441';
        ctx.font = '22px "Noto Sans TC", sans-serif';
        ctx.fillText('殘存字母線索（明文 → 密文）：', 40, 355);
        ctx.fillStyle = '#e8dcc2';
        ctx.font = 'bold 24px "IBM Plex Mono", monospace';
        ctx.fillText(partial.map(([p, c]) => `${p}→${c}`).join('    '), 40, 405);
      }
      break;
    }

    case 'bigram': {
      const topBigrams = bigramFrequency(input.ciphertext ?? '', 8);
      ctx.fillStyle = '#d9a441';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText('密文高頻雙字母排行', 44, 114);
      ctx.fillText('英文標準雙字母排行', 520, 114);

      topBigrams.forEach(([bg, count], i) => {
        ctx.fillStyle = '#f0c05a';
        ctx.font = 'bold 24px "IBM Plex Mono", monospace';
        ctx.fillText(`${i + 1}. ${bg}`, 48, 162 + i * 42);
        ctx.fillStyle = 'rgba(232,220,194,0.8)';
        ctx.fillText(`× ${count}`, 170, 162 + i * 42);
      });

      COMMON_BIGRAMS.slice(0, 8).forEach((bg, i) => {
        ctx.fillStyle = '#9ec5e8';
        ctx.font = 'bold 24px "IBM Plex Mono", monospace';
        ctx.fillText(`${i + 1}. ${bg}`, 524, 162 + i * 42);
      });

      const partial = data.partial as [string, string][] | undefined;
      if (partial && partial.length > 0) {
        ctx.fillStyle = '#d9a441';
        ctx.font = '20px "Noto Sans TC", monospace';
        ctx.fillText(`已知字母（明→密）：${partial.map(([p, c]) => `${p}→${c}`).join('   ')}`, 44, h - 48);
      }
      break;
    }

    case 'keywordTable': {
      const keyword = String(data.keyword ?? 'CIPHER');
      const map = keywordTable(keyword);
      ctx.fillStyle = '#d9a441';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText(`關鍵字建表法：將 ${keyword} 置首，後接剩餘字母`, 40, 114);

      const drawRow = (start: number, end: number, yBase: number) => {
        ctx.fillStyle = 'rgba(217,164,65,0.85)';
        ctx.font = '18px "Noto Sans TC", sans-serif';
        ctx.fillText('明文', 40, yBase);
        ctx.fillText('密文', 40, yBase + 46);
        for (let i = start; i < end; i += 1) {
          const x = 112 + (i - start) * 66;
          const plain = ALPHABET[i];
          const cipher = map[plain];
          ctx.fillStyle = '#e8dcc2';
          ctx.font = 'bold 26px "IBM Plex Mono", monospace';
          ctx.fillText(plain, x, yBase);
          ctx.fillStyle = i < keyword.length ? '#f0c05a' : '#9ec5e8';
          ctx.fillText(cipher, x, yBase + 46);
        }
      };
      drawRow(0, 13, 195);
      drawRow(13, 26, 345);

      ctx.fillStyle = 'rgba(232,220,194,0.72)';
      ctx.font = '19px "Noto Sans TC", sans-serif';
      ctx.fillText('解密方式：在下排「密文」找到字母，讀取正上方「明文」。', 40, h - 55);
      break;
    }

    case 'atbash': {
      ctx.fillStyle = '#d9a441';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText('Atbash 鏡像對照（上下互為鏡像）', 40, 120);
      for (let i = 0; i < 13; i += 1) {
        const x = 52 + i * 72;
        ctx.fillStyle = '#f0e2c6';
        ctx.font = 'bold 30px "IBM Plex Mono", monospace';
        ctx.fillText(ALPHABET[i], x, 220);
        ctx.fillStyle = '#d9a441';
        ctx.font = '22px "IBM Plex Mono", monospace';
        ctx.fillText('↕', x + 4, 275);
        ctx.fillStyle = '#9ec5e8';
        ctx.font = 'bold 30px "IBM Plex Mono", monospace';
        ctx.fillText(ALPHABET[25 - i], x, 330);
      }
      ctx.fillStyle = 'rgba(232,220,194,0.75)';
      ctx.font = '20px "Noto Sans TC", sans-serif';
      ctx.fillText('A↔Z, B↔Y, C↔X ... 加密與解密操作完全對稱。', 40, h - 65);
      break;
    }

    case 'railFence': {
      ctx.fillStyle = '#d9a441';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText('2 軌柵欄換位（Rail Fence）解密步驟：', 40, 120);
      const steps = [
        '1. 計算密文總長度 N（例如 N = 9）。',
        '2. 上軌取前 ceil(N / 2) 個字元（前 5 字）。',
        '3. 下軌取剩餘 floor(N / 2) 個字元（後 4 字）。',
        '4. 上下軌逐字交錯合併：上1 → 下1 → 上2 → 下2 → ...',
      ];
      ctx.fillStyle = '#e8dcc2';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      steps.forEach((s, i) => ctx.fillText(s, 48, 190 + i * 54));

      // 鋸齒示意圖
      ctx.strokeStyle = '#d9a441';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 9; i += 1) {
        const x = 110 + i * 95;
        const y = i % 2 === 0 ? 445 : 535;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      for (let i = 0; i < 9; i += 1) {
        const x = 110 + i * 95;
        const y = i % 2 === 0 ? 445 : 535;
        ctx.fillStyle = '#12161d';
        ctx.beginPath();
        ctx.arc(x, y, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f0e2c6';
        ctx.font = 'bold 20px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(i + 1), x, y + 1);
      }
      ctx.textAlign = 'left';
      break;
    }

    case 'polybius': {
      const grid = FIVE_BY_FIVE_IJ_GRID;
      ctx.fillStyle = '#d9a441';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText('5×5 波利比奧斯棋盤（I 與 J 共用 24）', 40, 114);
      const startX = 240;
      const startY = 170;
      const cell = 78;
      for (let c = 0; c < 5; c += 1) {
        ctx.fillStyle = '#d9a441';
        ctx.font = 'bold 24px "IBM Plex Mono", monospace';
        ctx.fillText(String(c + 1), startX + c * cell + 30, startY - 18);
      }
      for (let r = 0; r < 5; r += 1) {
        ctx.fillStyle = '#d9a441';
        ctx.fillText(String(r + 1), startX - 42, startY + r * cell + 42);
        for (let c = 0; c < 5; c += 1) {
          const x = startX + c * cell;
          const y = startY + r * cell;
          ctx.fillStyle = 'rgba(217,164,65,0.1)';
          ctx.fillRect(x, y, cell - 6, cell - 6);
          ctx.strokeStyle = 'rgba(217,164,65,0.5)';
          ctx.strokeRect(x, y, cell - 6, cell - 6);
          const ch = grid[r * 5 + c];
          ctx.fillStyle = '#f0e2c6';
          ctx.font = 'bold 26px "IBM Plex Mono", monospace';
          ctx.fillText(ch === 'I' ? 'I/J' : ch, x + (ch === 'I' ? 14 : 26), y + 38);
        }
      }
      break;
    }

    case 'vigenere': {
      const key = String(data.key ?? 'KEY');
      ctx.fillStyle = '#d9a441';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText(`維吉尼亞多表解密（當前密鑰：${key}）`, 40, 116);
      ctx.fillStyle = '#e8dcc2';
      ctx.font = '21px "Noto Sans TC", sans-serif';
      ctx.fillText('將密鑰重複對齊密文，明文 = (密文字母值 - 密鑰字母值) mod 26：', 40, 162);

      // 顯示密鑰各字母位移值
      key.split('').forEach((kch, i) => {
        const shift = ALPHABET.indexOf(kch);
        const x = 48 + i * 180;
        ctx.fillStyle = 'rgba(217,164,65,0.16)';
        ctx.fillRect(x, 200, 155, 64);
        ctx.strokeStyle = 'rgba(217,164,65,0.55)';
        ctx.strokeRect(x, 200, 155, 64);
        ctx.fillStyle = '#f0c05a';
        ctx.font = 'bold 26px "IBM Plex Mono", monospace';
        ctx.fillText(`${kch} = -${shift}`, x + 22, 232);
      });

      // 字母索引表 A=0..Z=25
      for (let i = 0; i < 26; i += 1) {
        const col = i % 13;
        const row = Math.floor(i / 13);
        const x = 48 + col * 72;
        const y = 335 + row * 100;
        ctx.fillStyle = '#e8dcc2';
        ctx.font = 'bold 22px "IBM Plex Mono", monospace';
        ctx.fillText(ALPHABET[i], x, y);
        ctx.fillStyle = 'rgba(158,197,232,0.85)';
        ctx.font = '18px "IBM Plex Mono", monospace';
        ctx.fillText(String(i).padStart(2, '0'), x - 2, y + 30);
      }
      break;
    }

    case 'rotor': {
      const r1 = Number(data.r1 ?? 2);
      const r2 = Number(data.r2 ?? 1);
      const step1 = Number(data.step1 ?? 1);
      const step2 = Number(data.step2 ?? 2);
      ctx.fillStyle = '#d9a441';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText('恩尼格瑪雙轉輪步進總位移對照表', 40, 116);
      ctx.fillStyle = '#e8dcc2';
      ctx.font = '20px "Noto Sans TC", sans-serif';
      ctx.fillText(`初始 R1=${r1}（每字 +${step1}），R2=${r2}（每雙字 +${step2}），總位移 = R1 + R2`, 40, 158);

      for (let pos = 0; pos < 6; pos += 1) {
        const v1 = r1 + pos * step1;
        const v2 = r2 + Math.floor(pos / 2) * step2;
        const total = v1 + v2;
        const y = 215 + pos * 56;
        ctx.fillStyle = 'rgba(217,164,65,0.12)';
        ctx.fillRect(44, y - 22, w - 88, 44);
        ctx.fillStyle = '#f0c05a';
        ctx.font = 'bold 22px "IBM Plex Mono", monospace';
        ctx.fillText(`第 ${pos + 1} 字`, 64, y);
        ctx.fillStyle = '#e8dcc2';
        ctx.fillText(`R1 = ${v1}    R2 = ${v2}    →    總位移 -${total}`, 220, y);
      }
      ctx.fillStyle = 'rgba(158,197,232,0.85)';
      ctx.font = '19px "Noto Sans TC", sans-serif';
      ctx.fillText('提示：將對應位置的密文字母往前退「總位移」格，或於工作台[Tab]使用轉輪解算器。', 44, h - 42);
      break;
    }

    case 'a1z26': {
      ctx.fillStyle = '#d9a441';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText('A1Z26 黃金序號對照（A = 1 …… Z = 26）', 40, 114);
      for (let i = 0; i < 26; i += 1) {
        const col = i % 13;
        const row = Math.floor(i / 13);
        const x = 48 + col * 72;
        const y = 200 + row * 130;
        ctx.fillStyle = '#f0c05a';
        ctx.font = 'bold 28px "IBM Plex Mono", monospace';
        ctx.fillText(ALPHABET[i], x, y);
        ctx.fillStyle = '#e8dcc2';
        ctx.font = '20px "IBM Plex Mono", monospace';
        ctx.fillText(String(i + 1).padStart(2, '0'), x - 2, y + 38);
      }
      break;
    }

    case 'baconian': {
      ctx.fillStyle = '#d9a441';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText('培根五位元雙態碼（A = 0, B = 1，每 5 字一組）', 40, 112);
      for (let i = 0; i < 26; i += 1) {
        const col = Math.floor(i / 9);
        const row = i % 9;
        const x = 44 + col * 318;
        const y = 152 + row * 48;
        let bits = '';
        for (let b = 4; b >= 0; b -= 1) bits += ((i >> b) & 1) === 1 ? 'B' : 'A';
        ctx.fillStyle = '#f0c05a';
        ctx.font = 'bold 24px "IBM Plex Mono", monospace';
        ctx.fillText(ALPHABET[i], x, y);
        ctx.fillStyle = '#e8dcc2';
        ctx.font = '22px "IBM Plex Mono", monospace';
        ctx.fillText(bits, x + 44, y);
      }
      break;
    }

    case 'affine': {
      const a = Number(data.a ?? 5);
      const b = Number(data.b ?? 8);
      ctx.fillStyle = '#d9a441';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText(`仿射密碼算術公式：E(x) = (${a}x + ${b}) mod 26`, 40, 120);
      ctx.fillStyle = '#e8dcc2';
      ctx.font = '21px "Noto Sans TC", sans-serif';
      ctx.fillText('解密公式：D(y) = 21 × (y - 8) mod 26（因為 5 × 21 = 105 ≡ 1 mod 26）', 40, 168);
      for (let i = 0; i < 26; i += 1) {
        const col = i % 13;
        const row = Math.floor(i / 13);
        const x = 48 + col * 72;
        const y = 260 + row * 120;
        ctx.fillStyle = '#9ec5e8';
        ctx.font = 'bold 24px "IBM Plex Mono", monospace';
        ctx.fillText(ALPHABET[i], x, y);
        ctx.fillStyle = '#e8dcc2';
        ctx.font = '18px "IBM Plex Mono", monospace';
        ctx.fillText(String(i).padStart(2, '0'), x - 2, y + 32);
      }
      ctx.fillStyle = '#f0c05a';
      ctx.font = '20px "Noto Sans TC", sans-serif';
      ctx.fillText('提示：按 [Tab] 開啟工作台「現代／算術」分頁可直接輸入 a, b 驗證。', 40, h - 46);
      break;
    }

    case 'xor': {
      const keyHex = String(data.keyHex ?? '0x20');
      ctx.fillStyle = '#d9a441';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText(`Hex XOR 位元對照表（Key = ${keyHex}）`, 40, 118);
      ctx.fillStyle = '#e8dcc2';
      ctx.font = '20px "Noto Sans TC", sans-serif';
      ctx.fillText('大寫英文字母 ASCII 為 0x41(A) ～ 0x5A(Z)，與 0x20 做 XOR 剛好變為 0x61 ～ 0x7A：', 40, 162);
      for (let i = 0; i < 26; i += 1) {
        const col = Math.floor(i / 7);
        const row = i % 7;
        const x = 44 + col * 235;
        const y = 218 + row * 50;
        const hex = ((65 + i) ^ 0x20).toString(16).toUpperCase().padStart(2, '0');
        ctx.fillStyle = '#f0c05a';
        ctx.font = 'bold 22px "IBM Plex Mono", monospace';
        ctx.fillText(`${hex} → ${ALPHABET[i]}`, x, y);
      }
      break;
    }

    case 'composite': {
      const steps = (data.steps as string[] | undefined) ?? [];
      ctx.fillStyle = '#d9a441';
      ctx.font = '24px "Noto Sans TC", sans-serif';
      ctx.fillText('雙層複合鎖逆向拆解流程（由外而內剝除）：', 40, 128);
      steps.forEach((step, idx) => {
        const y = 210 + idx * 110;
        ctx.fillStyle = 'rgba(217,164,65,0.14)';
        ctx.fillRect(48, y - 34, w - 96, 72);
        ctx.strokeStyle = 'rgba(217,164,65,0.55)';
        ctx.strokeRect(48, y - 34, w - 96, 72);
        ctx.fillStyle = '#f5ead6';
        ctx.font = 'bold 26px "Noto Sans TC", monospace';
        ctx.fillText(step, 76, y + 2);
      });
      ctx.fillStyle = 'rgba(158,197,232,0.85)';
      ctx.font = '20px "Noto Sans TC", sans-serif';
      ctx.fillText('提示：先在工作台[Tab]完成第 1 步，記下中間結果後再執行第 2 步。', 48, h - 55);
      break;
    }

    case 'columnar': {
      const rawKey = String(data.key ?? data.keyword ?? 'STAR')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '') || 'STAR';
      const cols = rawKey.length;
      const indexed = rawKey.split('').map((ch, idx) => ({ ch, idx }));
      const sorted = [...indexed].sort((a, b) => (a.ch === b.ch ? a.idx - b.idx : a.ch.localeCompare(b.ch)));
      const ranks = new Array<number>(cols);
      sorted.forEach((item, rank) => {
        ranks[item.idx] = rank + 1;
      });

      const cleanCipher = (input.ciphertext ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      const totalLen = cleanCipher.length;
      const baseRows = totalLen > 0 ? Math.floor(totalLen / cols) : 3;
      const extraCols = totalLen > 0 ? totalLen % cols : 0;

      ctx.fillStyle = '#d9a441';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText(`欄位換位（Columnar Transposition）｜密鑰：${rawKey}（共 ${cols} 欄）`, 40, 114);

      const cardW = Math.min(150, Math.floor((w - 120) / cols) - 14);
      const totalBarW = cols * cardW + (cols - 1) * 14;
      const startX = Math.max(48, Math.floor((w - totalBarW) / 2));

      for (let c = 0; c < cols; c += 1) {
        const x = startX + c * (cardW + 14);
        const colRows = baseRows + (c < extraCols ? 1 : 0);

        // 密鑰欄首盒
        ctx.fillStyle = 'rgba(217,164,65,0.18)';
        ctx.fillRect(x, 152, cardW, 74);
        ctx.strokeStyle = 'rgba(240,192,90,0.72)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, 152, cardW, 74);

        ctx.textAlign = 'center';
        ctx.fillStyle = '#f5e8cc';
        ctx.font = 'bold 30px "IBM Plex Mono", monospace';
        ctx.fillText(rawKey[c], x + cardW / 2, 178);

        ctx.fillStyle = '#9ec5e8';
        ctx.font = 'bold 18px "IBM Plex Mono", monospace';
        ctx.fillText(`順序 #${ranks[c]}`, x + cardW / 2, 208);

        // 欄位列數示意格
        const previewRows = Math.min(3, Math.max(2, colRows));
        for (let r = 0; r < previewRows; r += 1) {
          const ry = 238 + r * 42;
          ctx.fillStyle = 'rgba(130,185,255,0.08)';
          ctx.fillRect(x, ry, cardW, 34);
          ctx.strokeStyle = 'rgba(158,197,232,0.32)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x, ry, cardW, 34);
          ctx.fillStyle = 'rgba(232,220,194,0.65)';
          ctx.font = '16px "IBM Plex Mono", monospace';
          ctx.fillText(`R${r + 1}`, x + cardW / 2, ry + 18);
        }

        if (totalLen > 0) {
          ctx.fillStyle = '#f0c05a';
          ctx.font = '16px "Noto Sans TC", monospace';
          ctx.fillText(`${colRows} 字`, x + cardW / 2, 248 + previewRows * 42 + 12);
        }
      }
      ctx.textAlign = 'left';

      const steps = [
        `1. 依密鑰字母順序 #1 → #${cols} 決定各欄切分次序。`,
        totalLen > 0
          ? `2. 密文共 ${totalLen} 字：前 ${extraCols || cols} 欄每欄 ${extraCols ? baseRows + 1 : baseRows} 字，其餘每欄 ${baseRows} 字，依順序回填各欄。`
          : '2. 將密文依欄順序由上而下回填各直欄，最後由左至右逐橫列讀出明文。',
        '3. 按 [Tab] 開啟工作台即可輸入密鑰直接還原欄位換位矩陣。',
      ];
      ctx.fillStyle = '#e8dcc2';
      ctx.font = '20px "Noto Sans TC", sans-serif';
      steps.forEach((line, idx) => ctx.fillText(line, 44, 448 + idx * 46));
      break;
    }

    case 'tapcode': {
      ctx.fillStyle = '#d9a441';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText('5×5 敲擊碼方陣（Tap Code · C 與 K 共用第 1 列第 3 欄）', 40, 114);

      const startX = 122;
      const startY = 186;
      const cell = 72;

      // 頂部欄號與點數提示
      for (let c = 0; c < 5; c += 1) {
        const cx = startX + c * cell + (cell - 6) / 2;
        ctx.fillStyle = '#d9a441';
        ctx.font = 'bold 20px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(c + 1), cx, startY - 34);
        for (let d = 0; d <= c; d += 1) {
          ctx.fillStyle = '#9ec5e8';
          ctx.beginPath();
          ctx.arc(cx + (d - c / 2) * 9, startY - 14, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 左側列號與點數提示 + 5×5 方格
      for (let r = 0; r < 5; r += 1) {
        const cy = startY + r * cell + (cell - 6) / 2;
        ctx.fillStyle = '#d9a441';
        ctx.font = 'bold 20px "IBM Plex Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(String(r + 1), startX - 48, cy);
        for (let d = 0; d <= r; d += 1) {
          ctx.fillStyle = '#9ec5e8';
          ctx.beginPath();
          ctx.arc(startX - 40 + d * 7.5, cy, 2.7, 0, Math.PI * 2);
          ctx.fill();
        }

        for (let c = 0; c < 5; c += 1) {
          const x = startX + c * cell;
          const y = startY + r * cell;
          const ch = TAP_CODE_GRID[r * 5 + c];
          const isCK = ch === 'C';
          ctx.fillStyle = isCK ? 'rgba(217,164,65,0.22)' : 'rgba(130,185,255,0.09)';
          ctx.fillRect(x, y, cell - 6, cell - 6);
          ctx.strokeStyle = isCK ? 'rgba(240,192,90,0.75)' : 'rgba(158,197,232,0.45)';
          ctx.lineWidth = isCK ? 1.8 : 1.2;
          ctx.strokeRect(x, y, cell - 6, cell - 6);

          ctx.fillStyle = isCK ? '#f5d27a' : '#f0e6d2';
          ctx.font = isCK ? 'bold 20px "IBM Plex Mono", monospace' : 'bold 25px "IBM Plex Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(isCK ? 'C/K' : ch, x + (cell - 6) / 2, y + (cell - 6) / 2 + 1);
        }
      }
      ctx.textAlign = 'left';

      // 右側敲擊範例與規則卡
      const panelX = 532;
      ctx.fillStyle = 'rgba(217,164,65,0.09)';
      ctx.fillRect(panelX, 156, 444, 386);
      ctx.strokeStyle = 'rgba(217,164,65,0.42)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(panelX, 156, 444, 386);

      ctx.fillStyle = '#f0c05a';
      ctx.font = 'bold 22px "Noto Sans TC", sans-serif';
      ctx.fillText('敲擊讀碼規則', panelX + 24, 196);

      const notes = [
        '• 每組字母由兩段敲擊組成：',
        '  第一段 = 橫列（Row 1–5）',
        '  第二段 = 直欄（Col 1–5）',
        '• 範例解讀：',
        '  . ...   → (1, 3) = C / K',
        '  .... .... → (4, 4) = T',
        '  . .     → (1, 1) = A',
        '• 開啟工作台 [Tab] 可一鍵轉譯。',
      ];
      ctx.fillStyle = '#e8dcc2';
      ctx.font = '20px "Noto Sans TC", "IBM Plex Mono", sans-serif';
      notes.forEach((line, idx) => ctx.fillText(line, panelX + 24, 244 + idx * 36));
      break;
    }

    case 'playfair': {
      const keyword = String(data.key ?? data.keyword ?? 'ASTRO');
      const { grid, keyLen } = buildFiveByFiveSquare(keyword);

      ctx.fillStyle = '#d9a441';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText(`普萊費爾雙字母方陣（Playfair · 密鑰：${keyword.toUpperCase()}，I/J 共用）`, 40, 114);

      drawFiveByFiveGrid(ctx, grid, keyLen, 94, 184, 70, 'I');

      // 右側解密三規則卡片
      const px = 496;
      ctx.fillStyle = 'rgba(130,185,255,0.08)';
      ctx.fillRect(px, 152, 480, 396);
      ctx.strokeStyle = 'rgba(158,197,232,0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px, 152, 480, 396);

      ctx.fillStyle = '#f0c05a';
      ctx.font = 'bold 22px "Noto Sans TC", sans-serif';
      ctx.fillText('密文每 2 字母一組，依序逆向解密：', px + 22, 194);

      const rules: [string, string][] = [
        ['1. 同橫列（Same Row）', '兩字母各自向左移 1 格（最左折返最右）'],
        ['2. 同直欄（Same Col）', '兩字母各自向上移 1 格（最上折返最下）'],
        ['3. 構成矩形（Rectangle）', '保持原本橫列，互換彼此的直欄座標'],
      ];
      rules.forEach(([head, desc], idx) => {
        const y = 248 + idx * 82;
        ctx.fillStyle = '#9ec5e8';
        ctx.font = 'bold 20px "Noto Sans TC", sans-serif';
        ctx.fillText(head, px + 24, y);
        ctx.fillStyle = '#e8dcc2';
        ctx.font = '19px "Noto Sans TC", sans-serif';
        ctx.fillText(desc, px + 24, y + 32);
      });

      ctx.fillStyle = 'rgba(240,192,90,0.9)';
      ctx.font = '18px "Noto Sans TC", sans-serif';
      ctx.fillText('註：解密後可移除末尾或雙字間的填充字元 X。', px + 24, 514);
      break;
    }

    case 'bifid': {
      const keyword = String(data.key ?? data.keyword ?? '');
      const { grid, keyLen } = buildFiveByFiveSquare(keyword);

      ctx.fillStyle = '#d9a441';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText(
        keyword
          ? `比菲德分層座標方陣（Bifid · 密鑰：${keyword.toUpperCase()}，I/J 共用）`
          : '比菲德分層座標方陣（Bifid · 標準 5×5 棋盤，I/J 共用）',
        40,
        114,
      );

      drawFiveByFiveGrid(ctx, grid, keyLen, 94, 184, 70, 'I');

      // 右側逆向分層四步驟卡片
      const px = 496;
      ctx.fillStyle = 'rgba(130,185,255,0.08)';
      ctx.fillRect(px, 152, 480, 396);
      ctx.strokeStyle = 'rgba(158,197,232,0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px, 152, 480, 396);

      ctx.fillStyle = '#f0c05a';
      ctx.font = 'bold 22px "Noto Sans TC", sans-serif';
      ctx.fillText('比菲德逆向分層解密步驟（設密文長 N）：', px + 22, 194);

      const steps = [
        '1. 查方陣：將每個密文字母轉為 (列, 欄) 座標。',
        '2. 串成數列：依序排成總長 2N 的單行數字列。',
        '3. 對半切分：前 N 碼為「列序 R」，後 N 碼為「欄序 C」。',
        '4. 逐對反查：依 (R1,C1), (R2,C2)... 查回明文！',
      ];
      ctx.fillStyle = '#e8dcc2';
      ctx.font = '19px "Noto Sans TC", sans-serif';
      steps.forEach((s, idx) => ctx.fillText(s, px + 22, 248 + idx * 48));

      // 視覺流程條
      const boxes = ['密文 N 字', '2N 數列', '拆 R / C', '還原明文'];
      boxes.forEach((label, idx) => {
        const bx = px + 22 + idx * 112;
        const by = 456;
        ctx.fillStyle = idx === 3 ? 'rgba(217,164,65,0.22)' : 'rgba(217,164,65,0.12)';
        ctx.fillRect(bx, by, 96, 44);
        ctx.strokeStyle = 'rgba(217,164,65,0.58)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(bx, by, 96, 44);
        ctx.fillStyle = '#f5ead6';
        ctx.font = 'bold 16px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, bx + 48, by + 23);
        if (idx < boxes.length - 1) {
          ctx.fillStyle = '#d9a441';
          ctx.fillText('→', bx + 104, by + 23);
        }
      });
      ctx.textAlign = 'left';
      break;
    }

    case 'autokey': {
      const primer = String(data.key ?? data.primer ?? 'WIRE').toUpperCase();
      ctx.fillStyle = '#38d9a9';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText(`自動密鑰滾動流（Autokey Cipher · 前導詞：${primer}）`, 40, 114);

      ctx.fillStyle = 'rgba(56, 217, 169, 0.08)';
      ctx.fillRect(42, 148, w - 84, 152);
      ctx.strokeStyle = 'rgba(56, 217, 169, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(42, 148, w - 84, 152);

      ctx.fillStyle = '#8ce99a';
      ctx.font = 'bold 21px "Noto Sans TC", sans-serif';
      ctx.fillText('自生密鑰原理（Self-Extending Keystream）：', 66, 184);
      ctx.fillStyle = '#e8dcc2';
      ctx.font = '20px "IBM Plex Mono", "Noto Sans TC", sans-serif';
      ctx.fillText(`加密公式：C[i] = (P[i] + K[i]) mod 26，其中 K = "${primer}" + 明文 P`, 66, 224);
      ctx.fillText(`解密公式：P[i] = (C[i] - K[i] + 26) mod 26，並即時將 P[i] 接續為後續密鑰！`, 66, 264);

      // 字母位移對照條
      ctx.fillStyle = '#d9a441';
      ctx.font = 'bold 18px "Noto Sans TC", sans-serif';
      ctx.fillText('字母算術序號對照（A=0 .. Z=25）：', 42, 336);
      for (let i = 0; i < 26; i += 1) {
        const col = i % 13;
        const row = Math.floor(i / 13);
        const bx = 42 + col * 72;
        const by = 368 + row * 72;
        ctx.fillStyle = 'rgba(56, 217, 169, 0.1)';
        ctx.fillRect(bx, by, 64, 58);
        ctx.strokeStyle = 'rgba(56, 217, 169, 0.36)';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, 64, 58);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f5ead6';
        ctx.font = 'bold 20px "IBM Plex Mono", monospace';
        ctx.fillText(ALPHABET[i], bx + 32, by + 20);
        ctx.fillStyle = '#8ce99a';
        ctx.font = '16px "IBM Plex Mono", monospace';
        ctx.fillText(String(i), bx + 32, by + 44);
      }
      ctx.textAlign = 'left';

      ctx.fillStyle = 'rgba(232,220,194,0.8)';
      ctx.font = '19px "Noto Sans TC", sans-serif';
      ctx.fillText('提示：按 [Tab] 開啟工作台「電傳流密碼」分頁，填入前導詞即可逐步還原全文。', 42, 558);
      break;
    }

    case 'baudot': {
      ctx.fillStyle = '#38d9a9';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText('五軌電傳穿孔紙帶對照表（5-Bit Baudot · 權重 16-8-4-2-1）', 40, 114);

      for (let i = 0; i < 26; i += 1) {
        const col = Math.floor(i / 9);
        const row = i % 9;
        const x = 44 + col * 316;
        const y = 160 + row * 48;
        const bits = (i + 1).toString(2).padStart(5, '0');

        ctx.fillStyle = '#8ce99a';
        ctx.font = 'bold 22px "IBM Plex Mono", monospace';
        ctx.fillText(`${ALPHABET[i]}(${String(i + 1).padStart(2, '0')})`, x, y);

        // 五個穿孔圓點示意
        for (let b = 0; b < 5; b += 1) {
          const cx = x + 98 + b * 22;
          const punched = bits[b] === '1';
          ctx.beginPath();
          ctx.arc(cx, y, 6.5, 0, Math.PI * 2);
          if (punched) {
            ctx.fillStyle = '#38d9a9';
            ctx.fill();
          } else {
            ctx.strokeStyle = 'rgba(140, 233, 154, 0.42)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        }

        ctx.fillStyle = '#e8dcc2';
        ctx.font = '18px "IBM Plex Mono", monospace';
        ctx.fillText(bits, x + 214, y);
      }

      ctx.fillStyle = 'rgba(232,220,194,0.75)';
      ctx.font = '18px "Noto Sans TC", sans-serif';
      ctx.fillText('實心點代表 1、空心孔代表 0；將 5 位二進位轉十進位 1..26 即對應 A..Z。', 44, h - 38);
      break;
    }

    case 'nihilist': {
      const polyKey = String(data.polyKey ?? '');
      const addKey = String(data.addKey ?? 'KEY').toUpperCase();
      const { grid, keyLen } = buildFiveByFiveSquare(polyKey);

      ctx.fillStyle = '#c084fc';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText(
        polyKey
          ? `虛無主義 5×5 座標加法（方陣密鑰：${polyKey.toUpperCase()} ＋ 加數：${addKey}）`
          : `虛無主義 5×5 座標加法（標準棋盤 ＋ 加數密鑰：${addKey}）`,
        40,
        114,
      );

      drawFiveByFiveGrid(ctx, grid, keyLen, 94, 184, 70, 'I');

      const px = 496;
      ctx.fillStyle = 'rgba(192, 132, 252, 0.08)';
      ctx.fillRect(px, 152, 480, 396);
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px, 152, 480, 396);

      ctx.fillStyle = '#e9d5ff';
      ctx.font = 'bold 22px "Noto Sans TC", sans-serif';
      ctx.fillText('加數密鑰循環座標値（列×10 + 欄）：', px + 24, 194);

      const addEntries = addKey.split('').map((raw) => {
        const ch = raw === 'J' ? 'I' : raw;
        const idx = grid.indexOf(ch);
        const val = idx >= 0 ? (Math.floor(idx / 5) + 1) * 10 + ((idx % 5) + 1) : 0;
        return `${raw} → ${val}`;
      });
      ctx.fillStyle = '#f5d27a';
      ctx.font = 'bold 24px "IBM Plex Mono", monospace';
      ctx.fillText(addEntries.join('   '), px + 24, 246);

      const notes = [
        '解密流程：',
        '1. 依序將密文數字減去循環加數密鑰座標値。',
        '2. 所得兩位數十位為「橫列 R」、個位為「直欄 C」。',
        '3. 於左側 5×5 方陣依 (R, C) 反查出原明文字母。',
        '4. 開啟工作台 [Tab]「矩陣數論」可即時還原整段數列。',
      ];
      ctx.fillStyle = '#e8dcc2';
      ctx.font = '19px "Noto Sans TC", sans-serif';
      notes.forEach((line, idx) => ctx.fillText(line, px + 24, 306 + idx * 44));
      break;
    }

    case 'hill': {
      const m = (Array.isArray(data.matrix) ? data.matrix : [3, 3, 2, 5]) as [number, number, number, number];
      const inv = hillInverseMatrix(m) ?? (data.invMatrix as [number, number, number, number]) ?? [15, 17, 20, 9];

      ctx.fillStyle = '#c084fc';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText('希爾 2×2 線性矩陣變換（Hill Cipher · mod 26 算術，A=0..Z=25）', 40, 114);

      // 左側：加密矩陣與逆矩陣卡片
      for (const [bx, title, mat, colHex] of [
        [44, '加密矩陣 K', m, '#e9d5ff'],
        [312, '解密逆矩陣 K⁻¹ (mod 26)', inv, '#4ade80'],
      ] as const) {
        ctx.fillStyle = 'rgba(192, 132, 252, 0.09)';
        ctx.fillRect(bx, 152, 244, 184);
        ctx.strokeStyle = colHex;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(bx, 152, 244, 184);

        ctx.fillStyle = colHex;
        ctx.font = 'bold 18px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(title, bx + 122, 182);

        ctx.font = 'bold 34px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#f5ead6';
        ctx.fillText(`[ ${String(mat[0]).padStart(2, ' ')}  ${String(mat[1]).padStart(2, ' ')} ]`, bx + 122, 242);
        ctx.fillText(`[ ${String(mat[2]).padStart(2, ' ')}  ${String(mat[3]).padStart(2, ' ')} ]`, bx + 122, 294);
      }
      ctx.textAlign = 'left';

      // 右側：向量乘法與解密步驟
      ctx.fillStyle = 'rgba(217, 164, 65, 0.08)';
      ctx.fillRect(580, 152, 400, 184);
      ctx.strokeStyle = 'rgba(217, 164, 65, 0.45)';
      ctx.strokeRect(580, 152, 400, 184);
      ctx.fillStyle = '#f5d27a';
      ctx.font = 'bold 19px "Noto Sans TC", sans-serif';
      ctx.fillText('解密公式（兩字母一組）：', 602, 188);
      ctx.fillStyle = '#e8dcc2';
      ctx.font = '18px "IBM Plex Mono", "Noto Sans TC", sans-serif';
      ctx.fillText(`x₁ = (${inv[0]}·y₁ + ${inv[1]}·y₂) mod 26`, 602, 232);
      ctx.fillText(`x₂ = (${inv[2]}·y₁ + ${inv[3]}·y₂) mod 26`, 602, 268);
      ctx.fillStyle = '#8ce99a';
      ctx.font = '16px "Noto Sans TC", sans-serif';
      ctx.fillText('按 [Tab] 工作台「矩陣數論」可直接演算！', 602, 310);

      // 下方 A=0..Z=25 速查條
      ctx.fillStyle = '#c084fc';
      ctx.font = 'bold 18px "Noto Sans TC", sans-serif';
      ctx.fillText('零起算字母向量索引（A=0 .. Z=25）：', 44, 376);
      for (let i = 0; i < 26; i += 1) {
        const col = i % 13;
        const row = Math.floor(i / 13);
        const cx = 44 + col * 72;
        const cy = 404 + row * 72;
        ctx.fillStyle = 'rgba(192, 132, 252, 0.09)';
        ctx.fillRect(cx, cy, 64, 58);
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.34)';
        ctx.strokeRect(cx, cy, 64, 58);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f5ead6';
        ctx.font = 'bold 20px "IBM Plex Mono", monospace';
        ctx.fillText(ALPHABET[i], cx + 32, cy + 20);
        ctx.fillStyle = '#c084fc';
        ctx.font = '16px "IBM Plex Mono", monospace';
        ctx.fillText(String(i), cx + 32, cy + 44);
      }
      ctx.textAlign = 'left';
      break;
    }

    case 'rsa': {
      const n = Number(data.n ?? 33);
      const e = Number(data.e ?? 3);
      const d = Number(data.d ?? 7);
      ctx.fillStyle = '#c084fc';
      ctx.font = '22px "Noto Sans TC", sans-serif';
      ctx.fillText(`RSA 非對稱數論模冪對照表（n=${n}, 公鑰 e=${e}, 私鑰 d=${d}, M = C^${d} mod ${n}）`, 40, 114);

      for (let i = 0; i < 26; i += 1) {
        const col = Math.floor(i / 7);
        const row = i % 7;
        const x = 44 + col * 236;
        const y = 160 + row * 56;
        const m = i + 1;
        const c = modPow(m, e, n);

        ctx.fillStyle = 'rgba(192, 132, 252, 0.1)';
        ctx.fillRect(x, y, 218, 44);
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.38)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x, y, 218, 44);

        ctx.fillStyle = '#f5d27a';
        ctx.font = 'bold 20px "IBM Plex Mono", monospace';
        ctx.fillText(`C=${String(c).padStart(2, '0')}`, x + 14, y + 23);
        ctx.fillStyle = '#9ec5e8';
        ctx.fillText('→', x + 84, y + 23);
        ctx.fillStyle = '#f5ead6';
        ctx.fillText(`${ALPHABET[i]} (${String(m).padStart(2, '0')})`, x + 114, y + 23);
      }

      ctx.fillStyle = 'rgba(232,220,194,0.75)';
      ctx.font = '18px "Noto Sans TC", sans-serif';
      ctx.fillText('因 n = 3×11 = 33, φ(33) = 20 且 3×7 ≡ 1 (mod 20)，對 1..26 皆具唯一可逆解。', 44, h - 38);
      break;
    }

    case 'grille': {
      const holes = (Array.isArray(data.holes) && data.holes.length === 2
        ? data.holes
        : DEFAULT_GRILLE_HOLES) as readonly [GrilleCoord, GrilleCoord];
      const steps = getGrilleRotationSteps(holes);
      const cipherStr = String(data.cipher ?? input.ciphertext ?? 'HOLOGRAM').toUpperCase();
      const rawChars = cipherStr.replace(/[^A-Z]/g, '');

      ctx.fillStyle = '#67e8f9';
      ctx.font = '21px "Noto Sans TC", sans-serif';
      ctx.fillText('卡丹 3×3 旋轉格柵：中心軸 (2,2) 固定為樞紐，每轉順時針 90° 透過青框亮孔讀 2 字元', 40, 110);

      const angleLabels = ['0° 初始孔位', '90° 順時針', '180° 半周轉', '270° 末轉'];
      const panelW = 216;
      const cell = 54;
      steps.forEach((pair, sIdx) => {
        const px = 42 + sIdx * 238;
        const py = 165;
        ctx.fillStyle = 'rgba(34, 211, 238, 0.08)';
        ctx.fillRect(px, py, panelW, 250);
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.42)';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(px, py, panelW, 250);

        ctx.fillStyle = '#67e8f9';
        ctx.font = 'bold 18px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(angleLabels[sIdx], px + panelW / 2, py + 26);

        const gx = px + (panelW - cell * 3) / 2;
        const gy = py + 52;
        for (let r = 0; r < 3; r += 1) {
          for (let c = 0; c < 3; c += 1) {
            const x = gx + c * cell;
            const y = gy + r * cell;
            const isCenter = r === 1 && c === 1;
            const isHole = pair.some(([hr, hc]) => hr === r && hc === c);
            ctx.fillStyle = isCenter
              ? 'rgba(217,164,65,0.2)'
              : isHole
                ? 'rgba(34, 211, 238, 0.34)'
                : 'rgba(15, 23, 42, 0.72)';
            ctx.fillRect(x, y, cell - 4, cell - 4);
            ctx.strokeStyle = isCenter
              ? '#f5d27a'
              : isHole
                ? '#22d3ee'
                : 'rgba(148, 163, 184, 0.32)';
            ctx.lineWidth = isHole ? 2.4 : 1;
            ctx.strokeRect(x, y, cell - 4, cell - 4);

            const gridIdx = r * 3 + c;
            const cellText = isCenter ? 'AXIS' : (rawChars[gridIdx] ?? String(gridIdx + 1));
            ctx.fillStyle = isCenter ? '#f5d27a' : isHole ? '#ecfeff' : 'rgba(148,163,184,0.5)';
            ctx.font = isCenter ? 'bold 12px "IBM Plex Mono", monospace' : 'bold 20px "IBM Plex Mono", monospace';
            ctx.fillText(cellText, x + (cell - 4) / 2, y + (cell - 4) / 2 + 1);
          }
        }
        ctx.fillStyle = '#a5f3fc';
        ctx.font = '14px "IBM Plex Mono", monospace';
        ctx.fillText(`(${pair[0][0] + 1},${pair[0][1] + 1}) & (${pair[1][0] + 1},${pair[1][1] + 1})`, px + panelW / 2, py + 230);
      });

      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(232,220,194,0.78)';
      ctx.font = '18px "Noto Sans TC", sans-serif';
      ctx.fillText(`密文 8 字依九宮格序寫入（跳過中心軸），再依 0° → 90° → 180° → 270° 各開孔由左至右依序讀出。`, 42, h - 42);
      break;
    }

    case 'fourSquare': {
      const key1 = String(data.key1 ?? 'OPTIC');
      const key2 = String(data.key2 ?? 'LASER');
      ctx.fillStyle = '#67e8f9';
      ctx.font = '20px "Noto Sans TC", sans-serif';
      ctx.fillText(`Four-Square 四方雙鑰表：右上關鍵字「${key1}」、左下關鍵字「${key2}」（對角矩形投影解密）`, 40, 108);

      const cell = 38;
      const topY = 148;
      const gap = 225;
      const leftX = 86;
      const rightX = leftX + gap;
      const botY = topY + gap - 18;

      const labels = [
        { x: leftX, y: topY, title: '左上 明文標準表', grid: FIVE_BY_FIVE_IJ_GRID, kLen: 0 },
        { x: rightX, y: topY, title: `右上 密鑰 ${key1}`, ...buildFiveByFiveSquare(key1) },
        { x: leftX, y: botY, title: `左下 密鑰 ${key2}`, ...buildFiveByFiveSquare(key2) },
        { x: rightX, y: botY, title: '右下 明文標準表', grid: FIVE_BY_FIVE_IJ_GRID, kLen: 0 },
      ];

      labels.forEach((sq, idx) => {
        ctx.fillStyle = idx === 1 || idx === 2 ? '#f5d27a' : '#67e8f9';
        ctx.font = 'bold 16px "Noto Sans TC", sans-serif';
        ctx.fillText(sq.title, sq.x, sq.y - 12);
        for (let r = 0; r < 5; r += 1) {
          for (let c = 0; c < 5; c += 1) {
            const ci = r * 5 + c;
            const ch = sq.grid[ci] ?? '';
            const cx = sq.x + c * cell;
            const cy = sq.y + r * cell;
            const isKey = ci < (sq.kLen ?? 0);
            ctx.fillStyle = isKey
              ? 'rgba(217,164,65,0.24)'
              : idx === 1 || idx === 2
                ? 'rgba(34,211,238,0.12)'
                : 'rgba(130,185,255,0.08)';
            ctx.fillRect(cx, cy, cell - 4, cell - 4);
            ctx.strokeStyle = isKey ? '#f5d27a' : 'rgba(148,163,184,0.42)';
            ctx.lineWidth = 1;
            ctx.strokeRect(cx, cy, cell - 4, cell - 4);
            ctx.textAlign = 'center';
            ctx.fillStyle = isKey ? '#f5d27a' : '#e8eef7';
            ctx.font = ch === 'I' ? 'bold 14px "IBM Plex Mono", monospace' : 'bold 17px "IBM Plex Mono", monospace';
            ctx.fillText(ch === 'I' ? 'I/J' : ch, cx + (cell - 4) / 2, cy + (cell - 4) / 2 + 1);
            ctx.textAlign = 'left';
          }
        }
      });

      // 右側幾何矩形說明卡片
      const tipX = 568;
      ctx.fillStyle = 'rgba(34,211,238,0.08)';
      ctx.fillRect(tipX, 170, 412, 330);
      ctx.strokeStyle = 'rgba(34,211,238,0.38)';
      ctx.strokeRect(tipX, 170, 412, 330);
      ctx.fillStyle = '#f5d27a';
      ctx.font = 'bold 21px "Noto Sans TC", sans-serif';
      ctx.fillText('四方投影幾何三步驟', tipX + 22, 206);
      const guide = [
        '1. 將密文每兩字分為一組 (C1, C2)',
        `2. 在右上「${key1}」找 C1 座標 (r1, c2)`,
        `3. 在左下「${key2}」找 C2 座標 (r2, c1)`,
        '4. 交叉取列欄形成明文對：',
        '   M1 = 左上標準表 [r1, c1]',
        '   M2 = 右下標準表 [r2, c2]',
        '5. 於工作台 [Tab] 可一鍵代入雙鑰還原',
      ];
      ctx.fillStyle = '#e8dcc2';
      ctx.font = '18px "Noto Sans TC", sans-serif';
      guide.forEach((line, idx) => ctx.fillText(line, tipX + 22, 250 + idx * 36));
      break;
    }

    case 'adfgx': {
      const polyKey = String(data.polyKey ?? 'CROWN');
      const colKey = String(data.colKey ?? 'RAY');
      const sq = buildFiveByFiveSquare(polyKey);
      const adfgxAxis = ['A', 'D', 'F', 'G', 'X'];

      ctx.fillStyle = '#67e8f9';
      ctx.font = '20px "Noto Sans TC", sans-serif';
      ctx.fillText(`ADFGX 雙階電報密陣：5×5 方陣關鍵字「${polyKey}」＋ 縱欄換位密鑰「${colKey}」`, 40, 108);

      const cell = 64;
      const gx = 92;
      const gy = 178;
      for (let i = 0; i < 5; i += 1) {
        ctx.fillStyle = '#22d3ee';
        ctx.font = 'bold 24px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(adfgxAxis[i], gx + i * cell + (cell - 6) / 2, gy - 20);
        ctx.fillText(adfgxAxis[i], gx - 24, gy + i * cell + (cell - 6) / 2);
      }
      for (let r = 0; r < 5; r += 1) {
        for (let c = 0; c < 5; c += 1) {
          const idx = r * 5 + c;
          const ch = sq.grid[idx] ?? '';
          const isKey = idx < sq.keyLen;
          const cx = gx + c * cell;
          const cy = gy + r * cell;
          ctx.fillStyle = isKey ? 'rgba(217,164,65,0.24)' : 'rgba(34,211,238,0.1)';
          ctx.fillRect(cx, cy, cell - 6, cell - 6);
          ctx.strokeStyle = isKey ? '#f5d27a' : 'rgba(148,163,184,0.45)';
          ctx.strokeRect(cx, cy, cell - 6, cell - 6);
          ctx.fillStyle = isKey ? '#f5d27a' : '#f1f5f9';
          ctx.font = ch === 'I' ? 'bold 19px "IBM Plex Mono", monospace' : 'bold 24px "IBM Plex Mono", monospace';
          ctx.fillText(ch === 'I' ? 'I/J' : ch, cx + (cell - 6) / 2, cy + (cell - 6) / 2 + 1);
        }
      }
      ctx.textAlign = 'left';

      const sx = 470;
      ctx.fillStyle = 'rgba(34,211,238,0.08)';
      ctx.fillRect(sx, 162, 510, 340);
      ctx.strokeStyle = 'rgba(34,211,238,0.38)';
      ctx.strokeRect(sx, 162, 510, 340);
      ctx.fillStyle = '#f5d27a';
      ctx.font = 'bold 22px "Noto Sans TC", sans-serif';
      ctx.fillText(`第 2 階：縱欄換位密鑰「${colKey}」排序`, sx + 22, 200);

      const cleanCol = colKey.toUpperCase().replace(/[^A-Z]/g, '');
      const colOrder = [...cleanCol]
        .map((c, idx) => ({ c, idx }))
        .sort((a, b) => (a.c < b.c ? -1 : a.c > b.c ? 1 : a.idx - b.idx));
      colOrder.forEach((item, rank) => {
        const bx = sx + 26 + item.idx * 68;
        ctx.fillStyle = 'rgba(217,164,65,0.22)';
        ctx.fillRect(bx, 232, 54, 54);
        ctx.strokeStyle = '#f5d27a';
        ctx.strokeRect(bx, 232, 54, 54);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ecfeff';
        ctx.font = 'bold 22px "IBM Plex Mono", monospace';
        ctx.fillText(item.c, bx + 27, 250);
        ctx.fillStyle = '#f5d27a';
        ctx.font = '14px "IBM Plex Mono", monospace';
        ctx.fillText(`#${rank + 1}`, bx + 27, 274);
      });
      ctx.textAlign = 'left';
      ctx.fillStyle = '#e8dcc2';
      ctx.font = '18px "Noto Sans TC", sans-serif';
      ctx.fillText('1. 先依欄密鑰字母序計算各欄應歸還的原始長度，切回表格。', sx + 22, 326);
      ctx.fillText('2. 逐列讀回等長成對字母座標（例：AD, GX, FA...）。', sx + 22, 368);
      ctx.fillText('3. 左側 ADFGX 橫列縱欄反查每個雙字母對，即得最終明文。', sx + 22, 410);
      break;
    }

    default:
      ctx.fillText('（本關無專用工具牆）', 40, 120);
  }
}
