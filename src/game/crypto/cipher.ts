// 密碼學核心演算法庫（v1.3.0）：
// 涵蓋正規化、凱薩位移、漸進位移、單表替換、關鍵字替換、摩斯電碼、
// Atbash 鏡像、Rail Fence 柵欄、Vigenère 維吉尼亞、Polybius 棋盤、雙轉輪階進、
// A1Z26、培根雙態碼、仿射密碼、Hex XOR、欄式換位、敲擊密碼與普萊費爾雙字母加密。

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export const MORSE_MAP: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.',
  G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..',
  M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.',
  S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..',
};

const REVERSE_MORSE: Record<string, string> = Object.fromEntries(
  Object.entries(MORSE_MAP).map(([k, v]) => [v, k]),
);

/** 正規化答案：轉大寫，只保留 A-Z 與 0-9。 */
export function normalize(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isAnswerEqual(input: string, expected: string): boolean {
  return normalize(input) === normalize(expected);
}

/** 凱薩加密：每個字母向後移 shift 格。 */
export function caesarEncrypt(text: string, shift: number): string {
  const s = ((shift % 26) + 26) % 26;
  return text
    .toUpperCase()
    .split('')
    .map((ch) => {
      const idx = ALPHABET.indexOf(ch);
      if (idx < 0) return ch;
      return ALPHABET[(idx + s) % 26];
    })
    .join('');
}

/** 凱薩解密：向前移 shift 格。 */
export function caesarDecrypt(text: string, shift: number): string {
  return caesarEncrypt(text, -shift);
}

/** 漸進凱薩加密：第 i 個字母（由 0 起算）位移 startShift + i * step。 */
export function progressiveCaesarEncrypt(text: string, startShift = 1, step = 1): string {
  let letterIdx = 0;
  return text
    .toUpperCase()
    .split('')
    .map((ch) => {
      const idx = ALPHABET.indexOf(ch);
      if (idx < 0) return ch;
      const shift = startShift + letterIdx * step;
      letterIdx += 1;
      return ALPHABET[(((idx + shift) % 26) + 26) % 26];
    })
    .join('');
}

/** 漸進凱薩解密。 */
export function progressiveCaesarDecrypt(text: string, startShift = 1, step = 1): string {
  let letterIdx = 0;
  return text
    .toUpperCase()
    .split('')
    .map((ch) => {
      const idx = ALPHABET.indexOf(ch);
      if (idx < 0) return ch;
      const shift = startShift + letterIdx * step;
      letterIdx += 1;
      return ALPHABET[(((idx - shift) % 26) + 26) % 26];
    })
    .join('');
}

/** 列出 26 種位移的解密結果（供暴力列舉工具牆）。 */
export function bruteForceCaesar(ciphertext: string): string[] {
  const rows: string[] = [];
  for (let shift = 0; shift < 26; shift += 1) {
    rows.push(caesarDecrypt(ciphertext, shift));
  }
  return rows;
}

/** 由種子產生穩定的單表替換對應（明文字母 → 密文字母）。 */
export function substitutionPermutation(seed: number): Record<string, string> {
  const pool = ALPHABET.split('');
  let x = seed >>> 0;
  const rand = () => {
    x = (x * 1664525 + 1013904223) >>> 0;
    return x / 4294967296;
  };
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const map: Record<string, string> = {};
  ALPHABET.split('').forEach((plain, i) => {
    map[plain] = pool[i];
  });
  return map;
}

/** 用替換表加密（明文 → 密文）。 */
export function substitutionEncrypt(text: string, map: Record<string, string>): string {
  return text
    .toUpperCase()
    .split('')
    .map((ch) => map[ch] ?? ch)
    .join('');
}

/** 用替換表解密（密文 → 明文，傳入原明文→密文表）。 */
export function substitutionDecrypt(text: string, map: Record<string, string>): string {
  const inv = inverseMap(map);
  return text
    .toUpperCase()
    .split('')
    .map((ch) => inv[ch] ?? ch)
    .join('');
}

/** 反轉替換表（密文 → 明文）。 */
export function inverseMap(map: Record<string, string>): Record<string, string> {
  const inv: Record<string, string> = {};
  for (const [plain, cipher] of Object.entries(map)) {
    inv[cipher] = plain;
  }
  return inv;
}

/** 關鍵字產生替換表：關鍵字去重後接上剩餘字母表。 */
export function keywordTable(keyword: string): Record<string, string> {
  const seen: string[] = [];
  for (const ch of keyword.toUpperCase().replace(/[^A-Z]/g, '')) {
    if (!seen.includes(ch)) seen.push(ch);
  }
  for (const ch of ALPHABET) {
    if (!seen.includes(ch)) seen.push(ch);
  }
  const map: Record<string, string> = {};
  ALPHABET.split('').forEach((plain, i) => {
    map[plain] = seen[i];
  });
  return map;
}

/** 摩斯電碼編碼（字母以空白分隔，單詞以 / 分隔）。 */
export function encodeMorse(text: string): string {
  return text
    .toUpperCase()
    .trim()
    .split(/\s+/)
    .map((word) =>
      word
        .split('')
        .map((ch) => MORSE_MAP[ch] ?? '')
        .filter(Boolean)
        .join(' '),
    )
    .join(' / ');
}

/** 摩斯電碼解碼。 */
export function decodeMorse(morse: string): string {
  return morse
    .trim()
    .split(/\s*\/\s*/)
    .map((word) =>
      word
        .trim()
        .split(/\s+/)
        .map((code) => REVERSE_MORSE[code] ?? '')
        .join(''),
    )
    .join(' ');
}

/** Atbash 鏡像轉換（A↔Z, B↔Y, ...，加密解密同一函式）。 */
export function atbashTransform(text: string): string {
  return text
    .toUpperCase()
    .split('')
    .map((ch) => {
      const idx = ALPHABET.indexOf(ch);
      if (idx < 0) return ch;
      return ALPHABET[25 - idx];
    })
    .join('');
}

/** 柵欄換位加密（Rail Fence Cipher，去除空白後按 rails 軌折返排列）。 */
export function railFenceEncrypt(text: string, rails: number): string {
  const clean = text.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (rails <= 1 || rails >= clean.length) return clean;
  const rows: string[][] = Array.from({ length: rails }, () => []);
  let row = 0;
  let dir = 1;
  for (const ch of clean) {
    rows[row].push(ch);
    if (row === 0) dir = 1;
    else if (row === rails - 1) dir = -1;
    row += dir;
  }
  return rows.map((r) => r.join('')).join('');
}

/** 柵欄換位解密。 */
export function railFenceDecrypt(ciphertext: string, rails: number): string {
  const clean = ciphertext.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const n = clean.length;
  if (rails <= 1 || rails >= n) return clean;

  const pattern: number[] = [];
  let row = 0;
  let dir = 1;
  for (let i = 0; i < n; i += 1) {
    pattern.push(row);
    if (row === 0) dir = 1;
    else if (row === rails - 1) dir = -1;
    row += dir;
  }

  const counts = Array<number>(rails).fill(0);
  for (const r of pattern) counts[r] += 1;

  const slices: string[][] = [];
  let offset = 0;
  for (let r = 0; r < rails; r += 1) {
    slices.push(clean.slice(offset, offset + counts[r]).split(''));
    offset += counts[r];
  }

  const pos = Array<number>(rails).fill(0);
  return pattern.map((r) => slices[r][pos[r]++]).join('');
}

/** 維吉尼亞多表加密。 */
export function vigenereEncrypt(text: string, key: string): string {
  const cleanKey = key.toUpperCase().replace(/[^A-Z]/g, '');
  if (!cleanKey) return text.toUpperCase();
  let ki = 0;
  return text
    .toUpperCase()
    .split('')
    .map((ch) => {
      const idx = ALPHABET.indexOf(ch);
      if (idx < 0) return ch;
      const shift = ALPHABET.indexOf(cleanKey[ki % cleanKey.length]);
      ki += 1;
      return ALPHABET[(idx + shift) % 26];
    })
    .join('');
}

/** 維吉尼亞多表解密。 */
export function vigenereDecrypt(text: string, key: string): string {
  const cleanKey = key.toUpperCase().replace(/[^A-Z]/g, '');
  if (!cleanKey) return text.toUpperCase();
  let ki = 0;
  return text
    .toUpperCase()
    .split('')
    .map((ch) => {
      const idx = ALPHABET.indexOf(ch);
      if (idx < 0) return ch;
      const shift = ALPHABET.indexOf(cleanKey[ki % cleanKey.length]);
      ki += 1;
      return ALPHABET[(idx - shift + 26) % 26];
    })
    .join('');
}

const POLYBIUS_GRID = 'ABCDEFGHIKLMNOPQRSTUVWXYZ'; // I/J 共用

/** 波利比奧斯 5×5 棋盤編碼（回傳兩位數字對，空白分隔）。 */
export function polybiusEncrypt(text: string): string {
  const pairs: string[] = [];
  for (const raw of text.toUpperCase()) {
    const ch = raw === 'J' ? 'I' : raw;
    const idx = POLYBIUS_GRID.indexOf(ch);
    if (idx >= 0) {
      const r = Math.floor(idx / 5) + 1;
      const c = (idx % 5) + 1;
      pairs.push(`${r}${c}`);
    }
  }
  return pairs.join(' ');
}

/** 波利比奧斯 5×5 棋盤解碼。 */
export function polybiusDecrypt(code: string): string {
  const digits = code.replace(/[^1-5]/g, '');
  let out = '';
  for (let i = 0; i + 1 < digits.length; i += 2) {
    const r = Number(digits[i]) - 1;
    const c = Number(digits[i + 1]) - 1;
    out += POLYBIUS_GRID[r * 5 + c] ?? '';
  }
  return out;
}

/** 雙轉輪階進加密：每輸入一字，轉輪 1 偏移量遞增 step1，轉輪 2 偏移量固定或按 step2 遞增。 */
export function rotorStepEncrypt(text: string, r1Start: number, r2Start: number, step1 = 1, step2 = 2): string {
  let pos = 0;
  return text
    .toUpperCase()
    .split('')
    .map((ch) => {
      const idx = ALPHABET.indexOf(ch);
      if (idx < 0) return ch;
      const shift = (r1Start + pos * step1) + (r2Start + Math.floor(pos / 2) * step2);
      pos += 1;
      return ALPHABET[(((idx + shift) % 26) + 26) % 26];
    })
    .join('');
}

/** 雙轉輪階進解密。 */
export function rotorStepDecrypt(text: string, r1Start: number, r2Start: number, step1 = 1, step2 = 2): string {
  let pos = 0;
  return text
    .toUpperCase()
    .split('')
    .map((ch) => {
      const idx = ALPHABET.indexOf(ch);
      if (idx < 0) return ch;
      const shift = (r1Start + pos * step1) + (r2Start + Math.floor(pos / 2) * step2);
      pos += 1;
      return ALPHABET[(((idx - shift) % 26) + 26) % 26];
    })
    .join('');
}

/** 英文字母頻率（近似值，百分比），供頻率柱工具牆。 */
export const ENGLISH_FREQUENCY: Record<string, number> = {
  E: 12.7, T: 9.1, A: 8.2, O: 7.5, I: 7.0, N: 6.7, S: 6.3, H: 6.1,
  R: 6.0, D: 4.3, L: 4.0, C: 2.8, U: 2.8, M: 2.4, W: 2.4, F: 2.2,
  G: 2.0, Y: 2.0, P: 1.9, B: 1.5, V: 1.0, K: 0.8, J: 0.15, X: 0.15,
  Q: 0.10, Z: 0.07,
};

/** 統計一段文字的字母頻率（0-1 比例）。 */
export function letterFrequency(text: string): Record<string, number> {
  const counts: Record<string, number> = {};
  let total = 0;
  for (const ch of text.toUpperCase()) {
    if (ALPHABET.includes(ch)) {
      counts[ch] = (counts[ch] ?? 0) + 1;
      total += 1;
    }
  }
  const freq: Record<string, number> = {};
  for (const ch of ALPHABET) {
    freq[ch] = total > 0 ? (counts[ch] ?? 0) / total : 0;
  }
  return freq;
}

/** 統計前 N 名高頻雙字母組合。 */
export function bigramFrequency(text: string, topN = 8): [string, number][] {
  const counts: Record<string, number> = {};
  const words = text.toUpperCase().split(/[^A-Z]+/).filter(Boolean);
  for (const w of words) {
    for (let i = 0; i + 1 < w.length; i += 1) {
      const bg = w.slice(i, i + 2);
      counts[bg] = (counts[bg] ?? 0) + 1;
    }
  }
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN);
}

/** A1Z26 字母序號編碼（A=1 .. Z=26，空白分隔）。 */
export function a1z26Encrypt(text: string): string {
  const nums: string[] = [];
  for (const ch of text.toUpperCase()) {
    const idx = ALPHABET.indexOf(ch);
    if (idx >= 0) nums.push(String(idx + 1));
  }
  return nums.join(' ');
}

/** A1Z26 字母序號解碼。 */
export function a1z26Decrypt(code: string): string {
  return code
    .trim()
    .split(/[^0-9]+/)
    .filter(Boolean)
    .map((n) => {
      const v = Number(n);
      return v >= 1 && v <= 26 ? ALPHABET[v - 1] : '';
    })
    .join('');
}

/** 培根五位元雙態碼編碼（A=0, B=1 的 5 位二進位，A=AAAAA..Z=BBAAB）。 */
export function baconianEncrypt(text: string): string {
  const blocks: string[] = [];
  for (const ch of text.toUpperCase()) {
    const idx = ALPHABET.indexOf(ch);
    if (idx < 0) continue;
    let bits = '';
    for (let b = 4; b >= 0; b -= 1) {
      bits += ((idx >> b) & 1) === 1 ? 'B' : 'A';
    }
    blocks.push(bits);
  }
  return blocks.join(' ');
}

/** 培根五位元雙態碼解碼。 */
export function baconianDecrypt(code: string): string {
  const clean = code.toUpperCase().replace(/[^AB]/g, '');
  let out = '';
  for (let i = 0; i + 5 <= clean.length; i += 5) {
    let val = 0;
    for (let b = 0; b < 5; b += 1) {
      val = (val << 1) | (clean[i + b] === 'B' ? 1 : 0);
    }
    if (val < 26) out += ALPHABET[val];
  }
  return out;
}

/** 求 a 在 mod 26 下的乘法逆元（若不互質回傳 null）。 */
export function modInverse26(a: number): number | null {
  const norm = ((a % 26) + 26) % 26;
  for (let x = 1; x < 26; x += 1) {
    if ((norm * x) % 26 === 1) return x;
  }
  return null;
}

/** 仿射密碼加密：E(x) = (a * x + b) mod 26。 */
export function affineEncrypt(text: string, a: number, b: number): string {
  return text
    .toUpperCase()
    .split('')
    .map((ch) => {
      const idx = ALPHABET.indexOf(ch);
      if (idx < 0) return ch;
      return ALPHABET[(((a * idx + b) % 26) + 26) % 26];
    })
    .join('');
}

/** 仿射密碼解密：D(y) = a^-1 * (y - b) mod 26。 */
export function affineDecrypt(text: string, a: number, b: number): string {
  const inv = modInverse26(a);
  if (inv === null) return text.toUpperCase();
  return text
    .toUpperCase()
    .split('')
    .map((ch) => {
      const idx = ALPHABET.indexOf(ch);
      if (idx < 0) return ch;
      return ALPHABET[(((inv * (idx - b)) % 26) + 26) % 26];
    })
    .join('');
}

/** Hex XOR 編碼：每個字元的 ASCII 碼與 key 做互斥或，輸出兩位十六進位。 */
export function hexXorEncrypt(text: string, key: number): string {
  const k = key & 0xff;
  return text
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .split('')
    .map((ch) => (ch.charCodeAt(0) ^ k).toString(16).toUpperCase().padStart(2, '0'))
    .join(' ');
}

/** Hex XOR 解碼。 */
export function hexXorDecrypt(hexStr: string, key: number): string {
  const k = key & 0xff;
  return hexStr
    .trim()
    .split(/[^0-9A-Fa-f]+/)
    .filter((tok) => tok.length === 2)
    .map((hex) => String.fromCharCode(parseInt(hex, 16) ^ k))
    .join('');
}

/** 計算欄式換位密鑰的字母排序欄位索引（遇同字母依出現先後穩定排序）。 */
function columnarKeyOrder(cleanKey: string): number[] {
  return cleanKey
    .split('')
    .map((ch, idx) => ({ ch, idx }))
    .sort((a, b) => a.ch.localeCompare(b.ch) || a.idx - b.idx)
    .map((item) => item.idx);
}

/** 欄式換位加密（Columnar Transposition；支援不規則尾列，無填充確保精準來回還原）。 */
export function columnarEncrypt(plaintext: string, key: string): string {
  const clean = plaintext.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const cleanKey = key.toUpperCase().replace(/[^A-Z]/g, '');
  const cols = cleanKey.length;
  if (cols <= 1 || clean.length <= 1) return clean;

  const order = columnarKeyOrder(cleanKey);
  const rows = Math.ceil(clean.length / cols);
  let out = '';
  for (const colIdx of order) {
    for (let r = 0; r < rows; r += 1) {
      const pos = r * cols + colIdx;
      if (pos < clean.length) out += clean[pos];
    }
  }
  return out;
}

/** 欄式換位解密（與 columnarEncrypt 精準互逆）。 */
export function columnarDecrypt(ciphertext: string, key: string): string {
  const clean = ciphertext.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const cleanKey = key.toUpperCase().replace(/[^A-Z]/g, '');
  const cols = cleanKey.length;
  const n = clean.length;
  if (cols <= 1 || n <= 1) return clean;

  const order = columnarKeyOrder(cleanKey);
  const fullRows = Math.floor(n / cols);
  const rem = n % cols;

  const colSlices: string[][] = Array.from({ length: cols }, () => []);
  let offset = 0;
  for (const colIdx of order) {
    const len = fullRows + (colIdx < rem ? 1 : 0);
    colSlices[colIdx] = clean.slice(offset, offset + len).split('');
    offset += len;
  }

  let out = '';
  for (let i = 0; i < n; i += 1) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    out += colSlices[c][r] ?? '';
  }
  return out;
}

const TAP_CODE_GRID = 'ABCDEFGHIJLMNOPQRSTUVWXYZ'; // C/K 共用（K 映射至 C）

/** 敲擊密碼 5×5 編碼（Tap Code / Knock Code，C/K 合併，輸出 1-1 至 5-5 空白分隔）。 */
export function tapCodeEncrypt(plaintext: string): string {
  const pairs: string[] = [];
  for (const raw of plaintext.toUpperCase()) {
    const ch = raw === 'K' ? 'C' : raw;
    const idx = TAP_CODE_GRID.indexOf(ch);
    if (idx >= 0) {
      const r = Math.floor(idx / 5) + 1;
      const c = (idx % 5) + 1;
      pairs.push(`${r}-${c}`);
    }
  }
  return pairs.join(' ');
}

/** 敲擊密碼 5×5 解碼（支援 1-1 連字號格式與純數字對）。 */
export function tapCodeDecrypt(code: string): string {
  const hyphenMatches = Array.from(code.matchAll(/([1-5])\s*-\s*([1-5])/g));
  if (hyphenMatches.length > 0) {
    return hyphenMatches
      .map((m) => TAP_CODE_GRID[(Number(m[1]) - 1) * 5 + (Number(m[2]) - 1)] ?? '')
      .join('');
  }
  const digits = code.replace(/[^1-5]/g, '');
  let out = '';
  for (let i = 0; i + 1 < digits.length; i += 2) {
    const r = Number(digits[i]) - 1;
    const c = Number(digits[i + 1]) - 1;
    out += TAP_CODE_GRID[r * 5 + c] ?? '';
  }
  return out;
}

/** 建立普萊費爾 5×5 密鑰方陣（I/J 合併為 I）。 */
function buildPlayfairGrid(key: string): string[] {
  const seen: string[] = [];
  for (const raw of key.toUpperCase().replace(/[^A-Z]/g, '')) {
    const ch = raw === 'J' ? 'I' : raw;
    if (!seen.includes(ch)) seen.push(ch);
  }
  for (const ch of POLYBIUS_GRID) {
    if (!seen.includes(ch)) seen.push(ch);
  }
  return seen;
}

/** 普萊費爾 5×5 雙字母加密（I/J 合併，遇重複雙字或奇數長度自動補 X/Z）。 */
export function playfairEncrypt(plaintext: string, key: string): string {
  const grid = buildPlayfairGrid(key);
  const clean = plaintext.toUpperCase().replace(/[^A-Z]/g, '').replace(/J/g, 'I');
  if (!clean) return '';

  const pairs: [string, string][] = [];
  let i = 0;
  while (i < clean.length) {
    const a = clean[i];
    const b = clean[i + 1];
    if (!b || a === b) {
      pairs.push([a, a === 'X' ? 'Z' : 'X']);
      i += 1;
    } else {
      pairs.push([a, b]);
      i += 2;
    }
  }

  let out = '';
  for (const [a, b] of pairs) {
    const idx1 = grid.indexOf(a);
    const idx2 = grid.indexOf(b);
    const r1 = Math.floor(idx1 / 5);
    const c1 = idx1 % 5;
    const r2 = Math.floor(idx2 / 5);
    const c2 = idx2 % 5;

    if (r1 === r2) {
      out += grid[r1 * 5 + ((c1 + 1) % 5)] + grid[r2 * 5 + ((c2 + 1) % 5)];
    } else if (c1 === c2) {
      out += grid[((r1 + 1) % 5) * 5 + c1] + grid[((r2 + 1) % 5) * 5 + c2];
    } else {
      out += grid[r1 * 5 + c2] + grid[r2 * 5 + c1];
    }
  }
  return out;
}

/** 普萊費爾 5×5 雙字母解密（I/J 合併）。 */
export function playfairDecrypt(ciphertext: string, key: string): string {
  const grid = buildPlayfairGrid(key);
  const clean = ciphertext.toUpperCase().replace(/[^A-Z]/g, '').replace(/J/g, 'I');
  let out = '';
  for (let i = 0; i + 1 < clean.length; i += 2) {
    const idx1 = grid.indexOf(clean[i]);
    const idx2 = grid.indexOf(clean[i + 1]);
    if (idx1 < 0 || idx2 < 0) continue;
    const r1 = Math.floor(idx1 / 5);
    const c1 = idx1 % 5;
    const r2 = Math.floor(idx2 / 5);
    const c2 = idx2 % 5;

    if (r1 === r2) {
      out += grid[r1 * 5 + ((c1 + 4) % 5)] + grid[r2 * 5 + ((c2 + 4) % 5)];
    } else if (c1 === c2) {
      out += grid[((r1 + 4) % 5) * 5 + c1] + grid[((r2 + 4) % 5) * 5 + c2];
    } else {
      out += grid[r1 * 5 + c2] + grid[r2 * 5 + c1];
    }
  }
  return out;
}

/** 比菲德二分分數密碼加密（Bifid Cipher，5×5 I/J 合併方陣，全篇週期拆分座標後橫向重組）。 */
export function bifidEncrypt(plaintext: string, key = ''): string {
  const grid = buildPlayfairGrid(key);
  const clean = plaintext.toUpperCase().replace(/[^A-Z]/g, '').replace(/J/g, 'I');
  if (!clean) return '';

  const rows: number[] = [];
  const cols: number[] = [];
  for (const ch of clean) {
    const idx = grid.indexOf(ch);
    if (idx < 0) continue;
    rows.push(Math.floor(idx / 5));
    cols.push(idx % 5);
  }
  const combined = [...rows, ...cols];
  let out = '';
  for (let i = 0; i + 1 < combined.length; i += 2) {
    out += grid[combined[i] * 5 + combined[i + 1]] ?? '';
  }
  return out;
}

/** 比菲德二分分數密碼解密（與 bifidEncrypt 精準互逆）。 */
export function bifidDecrypt(ciphertext: string, key = ''): string {
  const grid = buildPlayfairGrid(key);
  const clean = ciphertext.toUpperCase().replace(/[^A-Z]/g, '').replace(/J/g, 'I');
  if (!clean) return '';

  const coords: number[] = [];
  for (const ch of clean) {
    const idx = grid.indexOf(ch);
    if (idx < 0) continue;
    coords.push(Math.floor(idx / 5), idx % 5);
  }
  const n = Math.floor(coords.length / 2);
  let out = '';
  for (let i = 0; i < n; i += 1) {
    const r = coords[i];
    const c = coords[n + i];
    out += grid[r * 5 + c] ?? '';
  }
  return out;
}

/** 自動密鑰密碼加密（Autokey Cipher：密鑰流 = primer + 明文）。 */
export function autokeyEncrypt(plaintext: string, primer: string): string {
  const cleanPrimer = primer.toUpperCase().replace(/[^A-Z]/g, '');
  const cleanPlain = plaintext.toUpperCase().replace(/[^A-Z]/g, '');
  if (!cleanPrimer) return plaintext.toUpperCase();
  const keyStream = cleanPrimer + cleanPlain;
  let ki = 0;
  return plaintext
    .toUpperCase()
    .split('')
    .map((ch) => {
      const idx = ALPHABET.indexOf(ch);
      if (idx < 0) return ch;
      const shift = ALPHABET.indexOf(keyStream[ki] ?? 'A');
      ki += 1;
      return ALPHABET[(idx + shift) % 26];
    })
    .join('');
}

/** 自動密鑰密碼解密（隨明文逐字還原動態延伸密鑰流）。 */
export function autokeyDecrypt(ciphertext: string, primer: string): string {
  const cleanPrimer = primer.toUpperCase().replace(/[^A-Z]/g, '');
  if (!cleanPrimer) return ciphertext.toUpperCase();
  const keyQueue = cleanPrimer.split('');
  let ki = 0;
  return ciphertext
    .toUpperCase()
    .split('')
    .map((ch) => {
      const idx = ALPHABET.indexOf(ch);
      if (idx < 0) return ch;
      const shift = ALPHABET.indexOf(keyQueue[ki] ?? 'A');
      ki += 1;
      const plain = ALPHABET[(idx - shift + 26) % 26];
      keyQueue.push(plain);
      return plain;
    })
    .join('');
}

/** 五位元電傳穿孔碼編碼（Baudot / 5-bit Binary Ordinal：A=00001 .. Z=11010）。 */
export function baudotEncrypt(plaintext: string): string {
  const out: string[] = [];
  for (const ch of plaintext.toUpperCase()) {
    const idx = ALPHABET.indexOf(ch);
    if (idx < 0) continue;
    out.push((idx + 1).toString(2).padStart(5, '0'));
  }
  return out.join(' ');
}

/** 五位元電傳穿孔碼解碼（支援 0/1 與穿孔點符號 ○/●）。 */
export function baudotDecrypt(code: string): string {
  const normalized = code.replace(/○/g, '0').replace(/●/g, '1');
  const tokens = normalized.trim().split(/[^01]+/).filter(Boolean);
  let out = '';
  for (const tok of tokens) {
    if (tok.length === 5) {
      const v = parseInt(tok, 2);
      if (v >= 1 && v <= 26) out += ALPHABET[v - 1];
    } else if (tok.length > 5 && tok.length % 5 === 0) {
      for (let i = 0; i < tok.length; i += 5) {
        const v = parseInt(tok.slice(i, i + 5), 2);
        if (v >= 1 && v <= 26) out += ALPHABET[v - 1];
      }
    }
  }
  return out;
}

/** 虛無主義 5×5 方陣加法密碼加密（Nihilist Cipher：明文座標 + 循環密鑰座標）。 */
export function nihilistEncrypt(plaintext: string, polyKey = '', addKey = 'KEY'): string {
  const grid = buildPlayfairGrid(polyKey);
  const cleanAdd = addKey.toUpperCase().replace(/[^A-Z]/g, '').replace(/J/g, 'I');
  const coordOf = (raw: string): number | null => {
    const ch = raw === 'J' ? 'I' : raw;
    const idx = grid.indexOf(ch);
    if (idx < 0) return null;
    return (Math.floor(idx / 5) + 1) * 10 + ((idx % 5) + 1);
  };

  const addVals = cleanAdd
    .split('')
    .map((c) => coordOf(c))
    .filter((v): v is number => v !== null);
  const out: string[] = [];
  let ki = 0;
  for (const ch of plaintext.toUpperCase()) {
    const pVal = coordOf(ch);
    if (pVal === null) continue;
    const kVal = addVals.length > 0 ? addVals[ki % addVals.length] : 0;
    ki += 1;
    out.push(String(pVal + kVal));
  }
  return out.join(' ');
}

/** 虛無主義 5×5 方陣加法密碼解密。 */
export function nihilistDecrypt(ciphertext: string, polyKey = '', addKey = 'KEY'): string {
  const grid = buildPlayfairGrid(polyKey);
  const cleanAdd = addKey.toUpperCase().replace(/[^A-Z]/g, '').replace(/J/g, 'I');
  const coordOf = (raw: string): number | null => {
    const ch = raw === 'J' ? 'I' : raw;
    const idx = grid.indexOf(ch);
    if (idx < 0) return null;
    return (Math.floor(idx / 5) + 1) * 10 + ((idx % 5) + 1);
  };
  const addVals = cleanAdd
    .split('')
    .map((c) => coordOf(c))
    .filter((v): v is number => v !== null);

  const nums = ciphertext.trim().split(/[^0-9]+/).filter(Boolean).map(Number);
  let out = '';
  for (let i = 0; i < nums.length; i += 1) {
    const kVal = addVals.length > 0 ? addVals[i % addVals.length] : 0;
    const rawCoord = nums[i] - kVal;
    const r = Math.floor(rawCoord / 10) - 1;
    const c = (rawCoord % 10) - 1;
    if (r >= 0 && r < 5 && c >= 0 && c < 5) {
      out += grid[r * 5 + c] ?? '';
    }
  }
  return out;
}

export type HillMatrix2x2 = readonly [number, number, number, number];

/** 計算 2×2 希爾矩陣在 mod 26 下的逆矩陣；若行列式不可逆回傳 null。 */
export function hillInverseMatrix(matrix: HillMatrix2x2): [number, number, number, number] | null {
  const [a, b, c, d] = matrix;
  const det = (((a * d - b * c) % 26) + 26) % 26;
  const invDet = modInverse26(det);
  if (invDet === null) return null;
  const mod26 = (v: number) => ((v % 26) + 26) % 26;
  return [
    mod26(invDet * d),
    mod26(invDet * -b),
    mod26(invDet * -c),
    mod26(invDet * a),
  ];
}

/** 希爾 2×2 矩陣加密（A=0..Z=25，若為奇數長度尾端補 X）。 */
export function hillEncrypt(plaintext: string, matrix: HillMatrix2x2): string {
  let clean = plaintext.toUpperCase().replace(/[^A-Z]/g, '');
  if (!clean) return '';
  if (clean.length % 2 === 1) clean += 'X';
  const [a, b, c, d] = matrix;
  let out = '';
  for (let i = 0; i < clean.length; i += 2) {
    const x1 = ALPHABET.indexOf(clean[i]);
    const x2 = ALPHABET.indexOf(clean[i + 1]);
    const y1 = (((a * x1 + b * x2) % 26) + 26) % 26;
    const y2 = (((c * x1 + d * x2) % 26) + 26) % 26;
    out += ALPHABET[y1] + ALPHABET[y2];
  }
  return out;
}

/** 希爾 2×2 矩陣解密（自動計算 mod 26 逆矩陣）。 */
export function hillDecrypt(ciphertext: string, matrix: HillMatrix2x2): string {
  const inv = hillInverseMatrix(matrix);
  if (!inv) return ciphertext.toUpperCase();
  const clean = ciphertext.toUpperCase().replace(/[^A-Z]/g, '');
  const [a, b, c, d] = inv;
  let out = '';
  for (let i = 0; i + 1 < clean.length; i += 2) {
    const y1 = ALPHABET.indexOf(clean[i]);
    const y2 = ALPHABET.indexOf(clean[i + 1]);
    const x1 = (((a * y1 + b * y2) % 26) + 26) % 26;
    const x2 = (((c * y1 + d * y2) % 26) + 26) % 26;
    out += ALPHABET[x1] + ALPHABET[x2];
  }
  return out;
}

/** 快速整數模冪運算 (base^exp) mod mod。 */
export function modPow(base: number, exp: number, mod: number): number {
  if (mod <= 1) return 0;
  let result = 1;
  let b = ((base % mod) + mod) % mod;
  let e = Math.max(0, Math.floor(exp));
  while (e > 0) {
    if (e % 2 === 1) result = (result * b) % mod;
    b = (b * b) % mod;
    e = Math.floor(e / 2);
  }
  return result;
}

/** 教學用 RSA 模冪加密（A=1..Z=26，預設 n=33, e=3, d=7 對 1..26 完全雙射）。 */
export function toyRsaEncrypt(plaintext: string, e = 3, n = 33): string {
  const out: string[] = [];
  for (const ch of plaintext.toUpperCase()) {
    const idx = ALPHABET.indexOf(ch);
    if (idx < 0) continue;
    const m = idx + 1;
    const c = modPow(m, e, n);
    out.push(String(c).padStart(2, '0'));
  }
  return out.join(' ');
}

/** 教學用 RSA 模冪解密（m = c^d mod n，還原 A=1..Z=26）。 */
export function toyRsaDecrypt(ciphertext: string, d = 7, n = 33): string {
  const nums = ciphertext.trim().split(/[^0-9]+/).filter(Boolean).map(Number);
  let out = '';
  for (const c of nums) {
    const m = modPow(c, d, n);
    if (m >= 1 && m <= 26) out += ALPHABET[m - 1];
  }
  return out;
}

export type GrilleCoord = readonly [number, number];

export const DEFAULT_GRILLE_HOLES: readonly [GrilleCoord, GrilleCoord] = [
  [0, 0],
  [1, 2],
];

/** 檢驗 3×3 格柵的 2 個孔洞經 4 次順時針旋轉 90° 是否完整無重複覆蓋全部 8 格非中心座標。 */
export function isValidGrilleHoles(holes: readonly GrilleCoord[]): boolean {
  if (holes.length !== 2) return false;
  const seen = new Set<string>();
  for (let step = 0; step < 4; step += 1) {
    for (const [r0, c0] of holes) {
      let r = r0;
      let c = c0;
      for (let k = 0; k < step; k += 1) {
        const nr = c;
        const nc = 2 - r;
        r = nr;
        c = nc;
      }
      if (r < 0 || r > 2 || c < 0 || c > 2 || (r === 1 && c === 1)) return false;
      const key = `${r},${c}`;
      if (seen.has(key)) return false;
      seen.add(key);
    }
  }
  return seen.size === 8;
}

/** 依順時針 90° 旋轉計算每一步（0° / 90° / 180° / 270°）按閱讀順序排序的兩個透孔座標。 */
export function getGrilleRotationSteps(
  holes: readonly GrilleCoord[] = DEFAULT_GRILLE_HOLES,
): [GrilleCoord, GrilleCoord][] {
  const safeHoles = isValidGrilleHoles(holes) ? holes : DEFAULT_GRILLE_HOLES;
  const result: [GrilleCoord, GrilleCoord][] = [];
  for (let step = 0; step < 4; step += 1) {
    const rotated: GrilleCoord[] = safeHoles.map(([r0, c0]) => {
      let r = r0;
      let c = c0;
      for (let k = 0; k < step; k += 1) {
        const nr = c;
        const nc = 2 - r;
        r = nr;
        c = nc;
      }
      return [r, c] as const;
    });
    rotated.sort((a, b) => a[0] * 3 + a[1] - (b[0] * 3 + b[1]));
    result.push([rotated[0], rotated[1]]);
  }
  return result;
}

/**
 * 卡丹 3×3 旋轉格柵加密（Cardan Turning Grille）：
 * 中心格固定為軸心飾符 'X'，將 8 字元明文依 0°→90°→180°→270° 順時針四度讀取順序填入 3×3 網格，
 * 最後按列輸出三組三字密文（例如 "ABC DXE FGH"）。
 */
export function grilleEncrypt(
  plaintext: string,
  holes: readonly GrilleCoord[] = DEFAULT_GRILLE_HOLES,
): string {
  const clean = plaintext.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const padded = (clean + 'XXXXXXXX').slice(0, 8);
  const grid = [
    ['X', 'X', 'X'],
    ['X', 'X', 'X'],
    ['X', 'X', 'X'],
  ];
  const steps = getGrilleRotationSteps(holes);
  let idx = 0;
  for (const pair of steps) {
    for (const [r, c] of pair) {
      grid[r][c] = padded[idx] ?? 'X';
      idx += 1;
    }
  }
  return grid.map((row) => row.join('')).join(' ');
}

/** 卡丹 3×3 旋轉格柵解密（與 grilleEncrypt 對 8 字母明文 100% 精準互逆）。 */
export function grilleDecrypt(
  ciphertext: string,
  holes: readonly GrilleCoord[] = DEFAULT_GRILLE_HOLES,
): string {
  const clean = ciphertext.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length < 9) return clean;
  const grid = [
    clean.slice(0, 3).split(''),
    clean.slice(3, 6).split(''),
    clean.slice(6, 9).split(''),
  ];
  const steps = getGrilleRotationSteps(holes);
  let out = '';
  for (const pair of steps) {
    for (const [r, c] of pair) {
      out += grid[r]?.[c] ?? '';
    }
  }
  return out;
}

/** 四方雙鑰 5×5 雙字母矩陣加密（Four-Square Cipher，I/J 共格）。 */
export function fourSquareEncrypt(plaintext: string, key1: string, key2: string): string {
  const q1 = POLYBIUS_GRID;
  const q4 = POLYBIUS_GRID;
  const q2 = buildPlayfairGrid(key1).join('');
  const q3 = buildPlayfairGrid(key2).join('');

  let clean = plaintext.toUpperCase().replace(/[^A-Z]/g, '').replace(/J/g, 'I');
  if (!clean) return '';
  if (clean.length % 2 === 1) clean += 'X';

  let out = '';
  for (let i = 0; i + 1 < clean.length; i += 2) {
    const idx1 = q1.indexOf(clean[i]);
    const idx2 = q4.indexOf(clean[i + 1]);
    if (idx1 < 0 || idx2 < 0) continue;
    const r1 = Math.floor(idx1 / 5);
    const c1 = idx1 % 5;
    const r2 = Math.floor(idx2 / 5);
    const c2 = idx2 % 5;
    out += q2[r1 * 5 + c2] + q3[r2 * 5 + c1];
  }
  return out;
}

/** 四方雙鑰 5×5 雙字母矩陣解密（與 fourSquareEncrypt 精準互逆）。 */
export function fourSquareDecrypt(ciphertext: string, key1: string, key2: string): string {
  const q1 = POLYBIUS_GRID;
  const q4 = POLYBIUS_GRID;
  const q2 = buildPlayfairGrid(key1).join('');
  const q3 = buildPlayfairGrid(key2).join('');

  const clean = ciphertext.toUpperCase().replace(/[^A-Z]/g, '').replace(/J/g, 'I');
  let out = '';
  for (let i = 0; i + 1 < clean.length; i += 2) {
    const idx1 = q2.indexOf(clean[i]);
    const idx2 = q3.indexOf(clean[i + 1]);
    if (idx1 < 0 || idx2 < 0) continue;
    const r1 = Math.floor(idx1 / 5);
    const c2 = idx1 % 5;
    const r2 = Math.floor(idx2 / 5);
    const c1 = idx2 % 5;
    out += q1[r1 * 5 + c1] + q4[r2 * 5 + c2];
  }
  return out;
}

const ADFGX_HEADERS = 'ADFGX';

/** ADFGX 雙階分餾換位加密（5×5 ADFGX 方陣替換 → 欄式換位）。 */
export function adfgxEncrypt(plaintext: string, polyKey: string, colKey: string): string {
  const grid = buildPlayfairGrid(polyKey);
  const clean = plaintext.toUpperCase().replace(/[^A-Z]/g, '').replace(/J/g, 'I');
  if (!clean) return '';

  let fractionated = '';
  for (const ch of clean) {
    const idx = grid.indexOf(ch);
    if (idx < 0) continue;
    fractionated += ADFGX_HEADERS[Math.floor(idx / 5)] + ADFGX_HEADERS[idx % 5];
  }
  return columnarEncrypt(fractionated, colKey || 'KEY');
}

/** ADFGX 雙階分餾換位解密（欄式還原 → 成對 ADFGX 座標查回 5×5 方陣）。 */
export function adfgxDecrypt(ciphertext: string, polyKey: string, colKey: string): string {
  const grid = buildPlayfairGrid(polyKey);
  const restored = columnarDecrypt(ciphertext, colKey || 'KEY');
  let out = '';
  for (let i = 0; i + 1 < restored.length; i += 2) {
    const r = ADFGX_HEADERS.indexOf(restored[i]);
    const c = ADFGX_HEADERS.indexOf(restored[i + 1]);
    if (r >= 0 && c >= 0) {
      out += grid[r * 5 + c] ?? '';
    }
  }
  return out;
}

/** 計算英文字母重合指數（Index of Coincidence；自然英文約 0.066，隨機均勻約 0.038）。 */
export function indexOfCoincidence(text: string): number {
  const counts: Record<string, number> = {};
  let n = 0;
  for (const ch of text.toUpperCase()) {
    if (ALPHABET.includes(ch)) {
      counts[ch] = (counts[ch] ?? 0) + 1;
      n += 1;
    }
  }
  if (n <= 1) return 0;
  let num = 0;
  for (const c of Object.values(counts)) num += c * (c - 1);
  return num / (n * (n - 1));
}

/** 自動密碼學特徵分析（供工作台分析儀使用）。 */
export function analyzeCiphertext(text: string): {
  length: number;
  letterCount: number;
  ic: number;
  topLetters: string[];
  suggestion: string;
} {
  const trimmed = text.trim();
  const lettersOnly = trimmed.toUpperCase().replace(/[^A-Z]/g, '');
  const freq = letterFrequency(lettersOnly);
  const topLetters = Object.entries(freq)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([k]) => k);
  const ic = indexOfCoincidence(lettersOnly);

  let suggestion = '標準英文字母密文，可嘗試凱薩位移、單表替換或換位／矩陣分析。';
  if (/^[.\-\s/]+$/.test(trimmed) && trimmed.length > 0) {
    suggestion = '偵測為點劃符號：極可能為摩斯電碼（Morse Code）。';
  } else if (/^([01○●]{5}\s*)+$/.test(trimmed)) {
    suggestion = '偵測為 5 位元二進位穿孔群組：符合鮑多電傳穿孔碼（Baudot 5-Bit）。';
  } else if (/^[AB\s]+$/i.test(trimmed) && lettersOnly.length >= 5 && lettersOnly.length % 5 === 0) {
    suggestion = '僅含 A/B 且為 5 的倍數：符合培根五位元雙態碼（Baconian Cipher）。';
  } else if (/^[ADFGX\s]+$/i.test(trimmed) && lettersOnly.length >= 4 && lettersOnly.length % 2 === 0) {
    suggestion = '僅含 A/D/F/G/X 且長度為偶數：極可能為德軍 ADFGX 雙階分餾換位密碼。';
  } else if (/^[A-Z0-9]{3}\s+[A-Z0-9]X[A-Z0-9]\s+[A-Z0-9]{3}$/i.test(trimmed)) {
    suggestion = '偵測為 3×3 九宮格排列且正中心為 X：符合卡丹旋轉格柵密碼（Cardan Grille）。';
  } else if (/^([0-9A-F]{2}\s*)+$/i.test(trimmed) && /[A-F]/i.test(trimmed)) {
    suggestion = '偵測為成對十六進位碼：符合 Hex XOR 位元加密。';
  } else if (/^[1-5]-[1-5](\s+[1-5]-[1-5])*$/.test(trimmed)) {
    suggestion = '連字號 1–5 座標對：符合敲擊密碼（Tap Code / Knock Code，C/K 合併）。';
  } else if (/^[1-5]{2}(\s+[1-5]{2})*$/.test(trimmed)) {
    suggestion = '成對 1–5 數字座標：符合波利比奧斯 5×5 棋盤（Polybius Square）。';
  } else if (/^\d{2,3}(\s+\d{2,3})*$/.test(trimmed) && trimmed.split(/\s+/).some((t) => Number(t) > 55)) {
    suggestion = '雙位至三位數疊加序列（含大於 55 數值）：符合 Nihilist 座標加法或 RSA 模冪數列。';
  } else if (/^\d+([\s\-]+\d+)*$/.test(trimmed)) {
    suggestion = '純數字序列（1–26 或模餘數）：符合 A1Z26 字母序號或數論密碼編碼。';
  } else if (lettersOnly.length >= 25 && ic >= 0.055) {
    suggestion = `重合指數 IC=${ic.toFixed(3)} 接近英文常數（0.066），屬單表位移／替換或換位密碼。`;
  } else if (lettersOnly.length >= 25 && ic < 0.055) {
    suggestion = `重合指數 IC=${ic.toFixed(3)} 偏平坦，可能屬維吉尼亞、自動密鑰、轉輪步進或希爾矩陣密碼。`;
  } else if (lettersOnly.length >= 4 && lettersOnly.length % 2 === 0 && !trimmed.includes(' ')) {
    suggestion = '偶數長度連續密文：可考量四方雙鑰（Four-Square）、Playfair、Hill 2×2 或比菲德二分。';
  }

  return { length: trimmed.length, letterCount: lettersOnly.length, ic, topLetters, suggestion };
}

