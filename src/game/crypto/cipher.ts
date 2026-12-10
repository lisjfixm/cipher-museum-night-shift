// 密碼學基礎輔助函式：正規化、凱薩位移、單表替換。
// v1.0 範圍僅含大關一至三所需的演算法。

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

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
    .map((ch) => {
      const enc = map[ch];
      return enc ?? ch;
    })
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
