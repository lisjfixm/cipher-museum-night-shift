import {
  a1z26Encrypt,
  adfgxEncrypt,
  affineEncrypt,
  atbashTransform,
  autokeyEncrypt,
  baconianEncrypt,
  baudotEncrypt,
  bifidEncrypt,
  caesarEncrypt,
  encodeMorse,
  fourSquareEncrypt,
  grilleEncrypt,
  hexXorEncrypt,
  keywordTable,
  nihilistEncrypt,
  railFenceEncrypt,
  substitutionEncrypt,
  vigenereEncrypt,
  type GrilleCoord,
} from '../crypto/cipher';
import type { ChallengeAlgo, ChallengePuzzle } from '../types';

export const ALL_CHALLENGE_ALGOS: readonly ChallengeAlgo[] = [
  'caesar',
  'atbash',
  'railFence',
  'vigenere',
  'morse',
  'keyword',
  'a1z26',
  'baconian',
  'affine',
  'columnar',
  'tapcode',
  'xor',
  'bifid',
  'autokey',
  'baudot',
  'nihilist',
  'grille',
  'fourSquare',
  'adfgx',
];

const WORD_BANK: Record<'easy' | 'medium' | 'hard', string[]> = {
  easy: ['VAULT', 'CLOCK', 'BRASS', 'TORCH', 'KEYED', 'INDEX', 'SIGIL', 'CRYPT', 'GUARD', 'INKED'],
  medium: ['LANTERN', 'ARCHIVE', 'CHAMBER', 'COMPASS', 'PENDANT', 'CIPHERS', 'MYSTERY', 'PARLOUR', 'GALLERY', 'MONOLITH'],
  hard: ['CHRONOMETER', 'LABYRINTH', 'ASTROLABE', 'ENCRYPTION', 'NIGHTWATCH', 'SCRIPTORIUM', 'TRANSPOSE', 'CLOCKTOWER'],
};

const GRILLE_WORDS = [
  'HOLOGRAM',
  'APERTURE',
  'SPECTRUM',
  'PARALLAX',
  'ILLUSION',
  'TWILIGHT',
  'STARGAZE',
  'PENDULUM',
  'KEYSTONE',
  'ARTIFACT',
];

const FOUR_SQUARE_WORDS: Record<'easy' | 'medium' | 'hard', string[]> = {
  easy: ['CIPHER', 'PORTAL', 'PRISMS', 'OPTICS', 'BEACON', 'MATRIX', 'VECTOR', 'CRYPTA'],
  medium: ['SPECTRUM', 'PARALLAX', 'CHAMBERS', 'MONOLITH', 'STARGAZE', 'TREASURE'],
  hard: ['ENCRYPTION', 'CLOCKTOWER', 'NIGHTSHIFT', 'CHRONICLES'],
};

const GRILLE_PRESETS: readonly (readonly [GrilleCoord, GrilleCoord])[] = [
  [[0, 0], [1, 2]],
  [[0, 2], [1, 0]],
  [[0, 0], [0, 1]],
  [[2, 0], [0, 1]],
];

const FOUR_SQUARE_PAIRS: readonly [string, string][] = [
  ['OPTIC', 'LASER'],
  ['PRISM', 'LIGHT'],
  ['CROWN', 'BEAM'],
  ['STAR', 'MOON'],
];

const ADFGX_KEYS: readonly [string, string][] = [
  ['CROWN', 'RAY'],
  ['VAULT', 'WAR'],
  ['OPTIC', 'KEY'],
  ['PRISM', 'STAR'],
];

const VIG_KEYS = ['KEY', 'OWL', 'LOCK', 'DARK', 'MOON', 'SEAL', 'TIME'];
const SUB_KEYS = ['CIPHER', 'MUSEUM', 'VAULT', 'NIGHT', 'CLOCK'];
const COL_KEYS = ['KEY', 'STAR', 'DOME', 'LOCK', 'ARCH'];
const BIFID_KEYS = ['', 'STAR', 'PRISM', 'ORBIT', 'CROWN'];
const NIHILIST_KEYS = ['KEY', 'RAY', 'ARC', 'STAR'];
const XOR_KEYS = [0x20, 0x0f, 0x15, 0x2a, 0x33];

const TAP_CODE_GRID = 'ABCDEFGHIJLMNOPQRSTUVWXYZ'; // 標準 5×5 敲擊方陣（C/K 共用 1-3，完整保留 J）

/** 本地縱欄換位加密（依密鑰字母順序讀出各欄，無填充，100% 唯一可逆）。 */
function columnarEncryptLocal(text: string, key: string): string {
  const clean = text.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const cleanKey = key.toUpperCase().replace(/[^A-Z]/g, '');
  const cols = cleanKey.length;
  if (cols <= 1 || clean.length <= 1) return clean;

  const rows = Math.ceil(clean.length / cols);
  const order = Array.from({ length: cols }, (_, i) => i).sort((a, b) => {
    if (cleanKey[a] < cleanKey[b]) return -1;
    if (cleanKey[a] > cleanKey[b]) return 1;
    return a - b;
  });

  let out = '';
  for (const col of order) {
    for (let r = 0; r < rows; r += 1) {
      const idx = r * cols + col;
      if (idx < clean.length) out += clean[idx];
    }
  }
  return out;
}

/** 本地敲擊密碼編碼（5×5 方陣：A-E / F-J / L-P / Q-U / V-Z，C 與 K 共用 1-3）。 */
function tapCodeEncryptLocal(text: string): string {
  const pairs: string[] = [];
  for (const raw of text.toUpperCase()) {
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

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateChallenge(
  difficulty: 'easy' | 'medium' | 'hard' = 'medium',
  seed = Date.now(),
  forcedAlgo?: ChallengeAlgo,
): ChallengePuzzle {
  const rand = mulberry32(seed);
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
  const algo = forcedAlgo ?? pick(ALL_CHALLENGE_ALGOS);
  const pickSafeWord = (): string => {
    if (algo === 'grille') return pick(GRILLE_WORDS);
    if (algo === 'fourSquare') return pick(FOUR_SQUARE_WORDS[difficulty]);
    if (algo === 'tapcode') {
      const pool = WORD_BANK[difficulty].filter((w) => !w.includes('K'));
      return pool.length > 0 ? pick(pool) : 'VAULT';
    }
    if (algo === 'bifid' || algo === 'nihilist' || algo === 'adfgx') {
      const pool = WORD_BANK[difficulty].filter((w) => !w.includes('J'));
      return pool.length > 0 ? pick(pool) : 'VAULT';
    }
    return pick(WORD_BANK[difficulty]);
  };
  const word = pickSafeWord();
  const id = `ch-${algo}-${seed}`;

  switch (algo) {
    case 'caesar': {
      const shift = 2 + Math.floor(rand() * 23);
      const ciphertext = caesarEncrypt(word, shift);
      return {
        id,
        algo,
        algoName: '凱薩位移',
        difficulty,
        prompt: `已知凱薩位移量為 +${shift}，請還原以下密文：`,
        ciphertext,
        clue: `位移量：+${shift}`,
        answer: word,
        hint: `將每個字母向前退 ${shift} 格（首字母為 ${word[0]}）。`,
      };
    }
    case 'atbash': {
      const ciphertext = atbashTransform(word);
      return {
        id,
        algo,
        algoName: 'Atbash 鏡像',
        difficulty,
        prompt: '本題採用 A↔Z 鏡像字母對換，請還原以下密文：',
        ciphertext,
        clue: '規則：A↔Z, B↔Y, C↔X ...',
        answer: word,
        hint: `鏡像對換具對稱性，首字母 ${ciphertext[0]} 對應 ${word[0]}。`,
      };
    }
    case 'railFence': {
      const rails = difficulty === 'hard' ? 3 : 2;
      const ciphertext = railFenceEncrypt(word, rails);
      return {
        id,
        algo,
        algoName: `${rails} 軌柵欄換位`,
        difficulty,
        prompt: `以下密文經過 ${rails} 軌柵欄換位加密，請重組原單詞：`,
        ciphertext,
        clue: `軌道數：${rails} 軌，長度 ${word.length}`,
        answer: word,
        hint: `共 ${word.length} 個字母，開頭兩字母為 ${word.slice(0, 2)}。`,
      };
    }
    case 'vigenere': {
      const key = pick(VIG_KEYS);
      const ciphertext = vigenereEncrypt(word, key);
      return {
        id,
        algo,
        algoName: '維吉尼亞多表',
        difficulty,
        prompt: `使用循環密鑰「${key}」解密以下維吉尼亞密文：`,
        ciphertext,
        clue: `密鑰：${key}`,
        answer: word,
        hint: `首字母由密鑰 ${key[0]} 解出為 ${word[0]}，可使用工作台維吉尼亞解算器。`,
      };
    }
    case 'morse': {
      const ciphertext = encodeMorse(word);
      return {
        id,
        algo,
        algoName: '摩斯電碼',
        difficulty,
        prompt: '截獲一段館內夜間電報，請解碼為英文單詞：',
        ciphertext,
        clue: '點(.) / 劃(-)，空白分隔字母',
        answer: word,
        hint: `共 ${word.length} 個字母，首字母為 ${word[0]}。`,
      };
    }
    case 'a1z26': {
      const ciphertext = a1z26Encrypt(word);
      return {
        id,
        algo,
        algoName: 'A1Z26 序號',
        difficulty,
        prompt: '以下為 A=1 至 Z=26 的數字序號編碼，請還原英文單詞：',
        ciphertext,
        clue: `共 ${word.length} 組數字（A=1..Z=26）`,
        answer: word,
        hint: `第一個數字對應字母 ${word[0]}。`,
      };
    }
    case 'baconian': {
      const ciphertext = baconianEncrypt(word);
      return {
        id,
        algo,
        algoName: '培根雙態碼',
        difficulty,
        prompt: '請解碼以下培根五位元雙態碼（A=0, B=1）：',
        ciphertext,
        clue: `每 5 字一組，共 ${word.length} 組`,
        answer: word,
        hint: `首組編碼對應字母 ${word[0]}。`,
      };
    }
    case 'affine': {
      const ciphertext = affineEncrypt(word, 5, 8);
      return {
        id,
        algo,
        algoName: '仿射密碼',
        difficulty,
        prompt: '已知仿射加密式 E(x) = (5x + 8) mod 26，請還原以下密文：',
        ciphertext,
        clue: '參數 a = 5, b = 8（逆元 21）',
        answer: word,
        hint: `首字母 ${ciphertext[0]} 還原後為 ${word[0]}。`,
      };
    }
    case 'keyword': {
      const kw = pick(SUB_KEYS);
      const map = keywordTable(kw);
      const ciphertext = substitutionEncrypt(word, map);
      return {
        id,
        algo,
        algoName: '關鍵字替換',
        difficulty,
        prompt: `使用關鍵字「${kw}」建立密文表，反查以下密文：`,
        ciphertext,
        clue: `關鍵字：${kw}（A→${map.A}, B→${map.B}, C→${map.C}...）`,
        answer: word,
        hint: `密文首字 ${ciphertext[0]} 對應明文 ${word[0]}。`,
      };
    }
    case 'columnar': {
      const colKey = pick(COL_KEYS);
      const ciphertext = columnarEncryptLocal(word, colKey);
      return {
        id,
        algo,
        algoName: '縱欄換位',
        difficulty,
        prompt: `以下密文使用密鑰「${colKey}」進行縱欄換位加密，請依欄順序重組原單詞：`,
        ciphertext,
        clue: `密鑰：${colKey}（${colKey.length} 欄，共 ${word.length} 字）`,
        answer: word,
        hint: `依 ${colKey} 的字母表順序切分各欄後橫讀，開頭兩字母為 ${word.slice(0, 2)}。`,
      };
    }
    case 'tapcode': {
      const ciphertext = tapCodeEncryptLocal(word);
      return {
        id,
        algo,
        algoName: '敲擊密碼',
        difficulty,
        prompt: '以下為 5×5 敲擊密碼（Tap Code）列-欄座標，請還原英文單詞：',
        ciphertext,
        clue: `5×5 敲擊方陣（C/K 同格，共 ${word.length} 組）`,
        answer: word,
        hint: `首組座標對應字母 ${word[0]}，前兩字母為 ${word.slice(0, 2)}。`,
      };
    }
    case 'xor': {
      const xorKey = difficulty === 'easy' ? 0x20 : pick(XOR_KEYS);
      const hexKey = `0x${xorKey.toString(16).toUpperCase().padStart(2, '0')}`;
      const ciphertext = hexXorEncrypt(word, xorKey);
      return {
        id,
        algo,
        algoName: '十六進位 XOR',
        difficulty,
        prompt: `以下十六進位序列以單一位元組密鑰 ${hexKey} 進行 ASCII XOR 加密，請還原原單詞：`,
        ciphertext,
        clue: `XOR 密鑰：${hexKey}（共 ${word.length} 位元組）`,
        answer: word,
        hint: `將每個十六進位碼與 ${hexKey} 再次執行 XOR 即可還原，首字母為 ${word[0]}。`,
      };
    }
    case 'bifid': {
      const bKey = difficulty === 'easy' ? '' : pick(BIFID_KEYS);
      const ciphertext = bifidEncrypt(word, bKey);
      return {
        id,
        algo,
        algoName: '比菲德二分',
        difficulty,
        prompt: bKey
          ? `請使用密鑰「${bKey}」建立 5×5 方陣（I/J 共格），解開以下 Bifid 二分密文：`
          : '請使用標準 5×5 方陣（I/J 共格），解開以下 Bifid 二分密文：',
        ciphertext,
        clue: bKey ? `方陣密鑰：${bKey}（長度 ${word.length}）` : `標準方陣（長度 ${word.length}）`,
        answer: word,
        hint: `將每字的座標拆為總長 ${word.length * 2} 數列，對半配對為 (列, 欄)，首兩字為 ${word.slice(0, 2)}。`,
      };
    }
    case 'autokey': {
      const primer = pick(VIG_KEYS);
      const ciphertext = autokeyEncrypt(word, primer);
      return {
        id,
        algo,
        algoName: '自動密鑰流',
        difficulty,
        prompt: `請以前導詞「${primer}」啟動 Autokey 滾動流解密：`,
        ciphertext,
        clue: `前導詞 Primer：${primer}`,
        answer: word,
        hint: `前 ${primer.length} 字由 ${primer} 解出，接著以剛解出的字母接續解密，開頭為 ${word.slice(0, 2)}。`,
      };
    }
    case 'baudot': {
      const ciphertext = baudotEncrypt(word);
      return {
        id,
        algo,
        algoName: 'Baudot 穿孔碼',
        difficulty,
        prompt: '截獲一段五軌電傳穿孔二進位電文（A=00001..Z=11010），請解碼為英文單詞：',
        ciphertext,
        clue: `共 ${word.length} 組 5 位元編碼`,
        answer: word,
        hint: `每組 5 位元轉為 1–26 序號對應 A–Z，首字母為 ${word[0]}。`,
      };
    }
    case 'nihilist': {
      const addKey = pick(NIHILIST_KEYS);
      const ciphertext = nihilistEncrypt(word, '', addKey);
      return {
        id,
        algo,
        algoName: '虛無主義座標和',
        difficulty,
        prompt: `以下數列由標準 5×5 座標加上循環加數密鑰「${addKey}」構成，請還原原單詞：`,
        ciphertext,
        clue: `加數密鑰：${addKey}（I/J 共格）`,
        answer: word,
        hint: `依序減去 ${addKey} 的 5×5 雙位座標值再反查方陣，首字母為 ${word[0]}。`,
      };
    }
    case 'grille': {
      const holes = pick(GRILLE_PRESETS);
      const ciphertext = grilleEncrypt(word, holes);
      return {
        id,
        algo,
        algoName: '卡丹旋轉格柵',
        difficulty,
        prompt: `使用 3×3 旋轉格柵（初始孔 (${holes[0][0] + 1},${holes[0][1] + 1}) 與 (${holes[1][0] + 1},${holes[1][1] + 1})，順時針 90° 四轉）讀取密文：`,
        ciphertext,
        clue: `孔洞參數：${holes[0][0]},${holes[0][1]};${holes[1][0]},${holes[1][1]}`,
        answer: word,
        hint: `中心 X 為軸，0° 讀取兩字為 ${word.slice(0, 2)}，共 8 字。`,
      };
    }
    case 'fourSquare': {
      const [k1, k2] = pick(FOUR_SQUARE_PAIRS);
      const ciphertext = fourSquareEncrypt(word, k1, k2);
      return {
        id,
        algo,
        algoName: 'Four-Square 四方雙鑰',
        difficulty,
        prompt: `請以四方密碼（右上「${k1}」、左下「${k2}」，I/J 共格）還原雙字組密文：`,
        ciphertext,
        clue: `雙鑰：${k1} ＋ ${k2}（每組兩字對角投影）`,
        answer: word,
        hint: `首對密字 ${ciphertext.slice(0, 2)} 對應明文前兩字 ${word.slice(0, 2)}。`,
      };
    }
    case 'adfgx': {
      const [polyKey, colKey] = pick(ADFGX_KEYS);
      const ciphertext = adfgxEncrypt(word, polyKey, colKey);
      return {
        id,
        algo,
        algoName: 'ADFGX 雙階分餾',
        difficulty,
        prompt: `解開一戰雙階 ADFGX 電報：方陣關鍵字「${polyKey}」、縱欄密鑰「${colKey}」：`,
        ciphertext,
        clue: `方陣：${polyKey} ｜ 欄密鑰：${colKey}`,
        answer: word,
        hint: `先對密文依 ${colKey} 執行欄換位反解，再由 ${polyKey} 方陣轉出明文（首字 ${word[0]}）。`,
      };
    }
  }
}

/** 依當日日期產生固定「今日夜班挑戰」。 */
export function getDailyChallenge(date = new Date()): ChallengePuzzle {
  const seed = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  return generateChallenge('medium', seed);
}
