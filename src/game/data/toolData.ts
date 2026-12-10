// 工具牆參考資料：摩斯表、常見字、雙字母組合、工具牆貼圖繪製。

export const MORSE: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.',
  G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..',
  M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.',
  S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..',
};

export const COMMON_WORDS = ['THE', 'AND', 'THAT', 'FOR', 'WITH', 'YOU', 'THEY', 'THIS', 'HAVE', 'NOT'];

export const COMMON_BIGRAMS = ['TH', 'HE', 'AN', 'ER', 'IN', 'ON', 'AT', 'EN', 'ND', 'RE'];

export interface ToolDrawInput {
  kind: string;
  title: string;
  data?: unknown;
  ciphertext?: string;
}

function fill(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = '#10130f';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(217,164,65,0.5)';
  ctx.strokeRect(10, 10, w - 20, h - 20);
}

function drawTitle(ctx: CanvasRenderingContext2D, title: string, w: number): void {
  ctx.fillStyle = '#d9a441';
  ctx.font = 'bold 30px "Noto Sans TC", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(title, 36, 52);
}

/** 產生工具牆 CanvasTexture 所需的畫布內容。 */
export function drawToolWall(canvas: HTMLCanvasElement, input: ToolDrawInput): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  fill(ctx, w, h);
  drawTitle(ctx, input.title, w);
  ctx.fillStyle = '#e8dcc2';
  ctx.font = '24px monospace';
  ctx.textAlign = 'left';

  switch (input.kind) {
    case 'morse': {
      const entries = Object.entries(MORSE);
      entries.forEach(([letter, code], i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = 36 + col * 460;
        const y = 100 + row * 42;
        ctx.fillText(`${letter}  ${code}`, x, y);
      });
      break;
    }
    case 'brute26': {
      const rows = (input.data as string[] | undefined) ?? [];
      rows.forEach((row, i) => {
        const col = i % 2;
        const r = Math.floor(i / 2);
        ctx.fillText(`${String(i).padStart(2, ' ')}  ${row}`, 36 + col * 460, 100 + r * 38);
      });
      break;
    }
    case 'frequency': {
      // 由密文算頻率畫柱狀圖（右側對照英文標準頻率）。
      const freq = letterFreq(input.ciphertext ?? '');
      const letters = Object.keys(freq).sort((a, b) => freq[b] - freq[a]);
      const max = Math.max(0.01, ...Object.values(freq));
      letters.forEach((letter, i) => {
        const barH = (freq[letter] / max) * 180;
        const x = 50 + i * 36;
        ctx.fillStyle = '#d9a441';
        ctx.fillRect(x, 300 - barH, 22, barH);
        ctx.fillStyle = '#e8dcc2';
        ctx.font = '18px monospace';
        ctx.fillText(letter, x, 330);
      });
      ctx.font = '20px "Noto Sans TC", monospace';
      ctx.fillText('最高頻字母先對應 E', 36, 390);
      break;
    }
    case 'shiftWheel': {
      ctx.fillText('位移依位置遞增：+1, +2, +3 …', 36, 110);
      ctx.fillText('逐格把字母往回減對應的步數。', 36, 150);
      for (let s = 0; s < 26; s += 1) {
        ctx.fillText(`${s}`, 36 + (s % 7) * 130, 210 + Math.floor(s / 7) * 44);
      }
      break;
    }
    case 'substitution':
    case 'commonWords':
    case 'bigram':
    case 'keywordTable': {
      const map = (input.data as { map?: Record<string, string>; keyword?: string } | undefined)?.map;
      if (map) {
        const entries = Object.entries(map);
        entries.forEach(([plain, cipher], i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          ctx.fillText(`${plain} → ${cipher}`, 36 + col * 460, 100 + row * 38);
        });
      } else if (input.kind === 'commonWords') {
        COMMON_WORDS.forEach((word, i) => ctx.fillText(word, 36 + (i % 2) * 220, 110 + Math.floor(i / 2) * 42));
      } else if (input.kind === 'bigram') {
        COMMON_BIGRAMS.forEach((bg, i) => ctx.fillText(bg, 36 + (i % 2) * 220, 110 + Math.floor(i / 2) * 42));
      }
      break;
    }
    default:
      ctx.fillText('（本關無工具牆）', 36, 110);
  }
}

function letterFreq(text: string): Record<string, number> {
  const counts: Record<string, number> = {};
  let total = 0;
  for (const ch of text.toUpperCase()) {
    if (/[A-Z]/.test(ch)) {
      counts[ch] = (counts[ch] ?? 0) + 1;
      total += 1;
    }
  }
  const freq: Record<string, number> = {};
  for (let i = 65; i <= 90; i += 1) {
    const l = String.fromCharCode(i);
    freq[l] = total > 0 ? (counts[l] ?? 0) / total : 0;
  }
  return freq;
}
