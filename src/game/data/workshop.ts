// 謎題工坊離線分享系統（v2.1.0）：
// 支援純靜態 CM21-... UTF-8 Base64URL 分享碼編碼／解碼、6 座館長特約密室合約，以及全 12 種演算動態生成 3D 密室。

import {
  adfgxEncrypt,
  atbashTransform,
  autokeyEncrypt,
  bifidEncrypt,
  caesarEncrypt,
  columnarEncrypt,
  DEFAULT_GRILLE_HOLES,
  encodeMorse,
  fourSquareEncrypt,
  grilleEncrypt,
  isValidGrilleHoles,
  normalize,
  playfairEncrypt,
  railFenceEncrypt,
  vigenereEncrypt,
  type GrilleCoord,
} from '../crypto/cipher';
import type { PuzzleLevel, ToolWallSpec, WorkshopAlgo, WorkshopPuzzleSpec } from '../types';

export interface MasterContract {
  id: string;
  difficulty: '標準' | '進階' | '大師';
  author: string;
  spec: WorkshopPuzzleSpec;
}

export const WORKSHOP_ALGO_LABELS: Record<WorkshopAlgo, string> = {
  caesar: '凱撒移位 (Caesar)',
  atbash: '阿特巴希鏡像 (Atbash)',
  vigenere: '維吉尼亞多表 (Vigenere)',
  railFence: '柵欄換位 (Rail Fence)',
  columnar: '縱欄換位 (Columnar)',
  playfair: '普萊費爾雙字 (Playfair)',
  bifid: '比菲德二分 (Bifid)',
  autokey: '自動密鑰流 (Autokey)',
  morse: '國際摩斯電碼 (Morse)',
  grille: '3×3 旋轉格柵 (Cardan Grille)',
  fourSquare: '四方雙鑰折射 (Four-Square)',
  adfgx: 'ADFGX 雙階電碼',
};

export const MASTER_CONTRACTS: MasterContract[] = [
  {
    id: 'contract_01_atelier',
    difficulty: '標準',
    author: '初代夜班館長・艾倫',
    spec: {
      title: '暗房底片的轉動光孔',
      algo: 'grille',
      answer: 'STARGAZE',
      keyA: '0,2;1,0',
      prompt: '暗房底片寫著九宮旋轉座標（初始孔 1,3 與 2,1），轉動透光格柵以還原 8 字母星象暗號。',
      hint: '可在工作台「全息／格柵」分頁將初始孔位切換至 (1,3) 與 (2,1) 一鍵旋轉預覽。',
    },
  },
  {
    id: 'contract_02_prism',
    difficulty: '進階',
    author: '首席光學技師・克萊拉',
    spec: {
      title: '雙折射分光稜鏡契約',
      algo: 'fourSquare',
      answer: 'VECTOR',
      keyA: 'PRISM',
      keyB: 'LIGHT',
      prompt: '三座二向色稜鏡塔以雙關鍵字（右上 PRISM、左下 LIGHT）將雙字母對折射編碼。',
      hint: '請在工作台「全息／格柵 → Four-Square」填入右上 PRISM、左下 LIGHT 解密。',
    },
  },
  {
    id: 'contract_03_verdun',
    difficulty: '大師',
    author: '陸軍電報解析官・潘萬',
    spec: {
      title: '一九一八西線電報殘片',
      algo: 'adfgx',
      answer: 'KEYSTONE',
      keyA: 'VAULT',
      keyB: 'WAR',
      prompt: '前線攔截僅由 ADFGX 五符號構成之雙階密電，方陣密鑰為 VAULT、換位密鑰為 WAR。',
      hint: '依 WAR 字母序還原欄換位後，配對座標填入 VAULT 5×5 方陣反查明文。',
    },
  },
  {
    id: 'contract_04_babbage',
    difficulty: '進階',
    author: '鐘錶機械師・漢斯',
    spec: {
      title: '黃銅擺錘裡的週期韻律',
      algo: 'vigenere',
      answer: 'AUTOMATA',
      keyA: 'CLOCK',
      prompt: '落地鐘鐘擺每次撞擊報時鐘聲，皆對準維吉尼亞密鑰 CLOCK 的下一個輪位。',
      hint: '開啟工作台「多表與現代 → Vigenere」，填入密鑰 CLOCK 解開週期移位。',
    },
  },
  {
    id: 'contract_05_scytale',
    difficulty: '標準',
    author: '古代文獻部主任・蘇菲',
    spec: {
      title: '三軌鐵道秘鑰交接',
      algo: 'railFence',
      answer: 'LABYRINTH',
      keyA: '3',
      prompt: '館長室留下一枚刻有三道波浪凹槽的黃銅條尺，象徵三軌鋸齒形換位序列。',
      hint: '於工作台切換「移位與經典 → Rail Fence」，將軌數設定為 3 即可重組。',
    },
  },
  {
    id: 'contract_06_monastery',
    difficulty: '標準',
    author: '夜間值班書記官・馬可',
    spec: {
      title: '第七級元老院金漆封印',
      algo: 'caesar',
      answer: 'SENTINEL',
      keyA: '7',
      prompt: '蠟印環側邊刻有 VII（7）道凹刻齒槽，所有明文字母皆順時針推進 7 位。',
      hint: '將字母統一往回位移 7 格（Shift -7），亦可直接在工作台凱撒暴力窮舉找出唯一英文詞。',
    },
  },
];

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64u: string): Uint8Array {
  let b64 = b64u.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4 !== 0) b64 += '=';
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function parseGrilleKey(raw?: string): readonly [GrilleCoord, GrilleCoord] {
  if (!raw) return DEFAULT_GRILLE_HOLES;
  const matches = [...raw.matchAll(/(\d)\s*,\s*(\d)/g)];
  if (matches.length >= 2) {
    const parsed: GrilleCoord[] = [
      [Number(matches[0][1]), Number(matches[0][2])],
      [Number(matches[1][1]), Number(matches[1][2])],
    ];
    if (isValidGrilleHoles(parsed)) {
      return [parsed[0], parsed[1]];
    }
  }
  return DEFAULT_GRILLE_HOLES;
}

export function encodeWorkshopCode(spec: WorkshopPuzzleSpec): string {
  const cleanPayload: WorkshopPuzzleSpec = {
    title: spec.title.trim().slice(0, 36) || '館長自訂密室',
    algo: spec.algo,
    answer: normalize(spec.answer).slice(0, 12) || 'CIPHER',
    keyA: spec.keyA?.trim().slice(0, 24),
    keyB: spec.keyB?.trim().slice(0, 24),
    prompt: spec.prompt.trim().slice(0, 140) || '破解這道由館長手工鑄造的加密機關。',
    hint: spec.hint?.trim().slice(0, 120),
  };
  const json = JSON.stringify(cleanPayload);
  const bytes = new TextEncoder().encode(json);
  return `CM21-${bytesToBase64Url(bytes)}`;
}

const VALID_WORKSHOP_ALGOS = new Set<WorkshopAlgo>([
  'caesar',
  'atbash',
  'vigenere',
  'railFence',
  'columnar',
  'playfair',
  'bifid',
  'autokey',
  'morse',
  'grille',
  'fourSquare',
  'adfgx',
]);

export function decodeWorkshopCode(code: string): WorkshopPuzzleSpec | null {
  try {
    const trimmed = code.trim();
    if (!trimmed.startsWith('CM21-')) return null;
    const payload = trimmed.slice(5);
    if (!payload) return null;
    const bytes = base64UrlToBytes(payload);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<WorkshopPuzzleSpec>;
    if (!parsed || typeof parsed.title !== 'string' || typeof parsed.answer !== 'string') return null;
    if (!parsed.algo || !VALID_WORKSHOP_ALGOS.has(parsed.algo)) return null;
    const cleanAnswer = normalize(parsed.answer).slice(0, 12);
    if (cleanAnswer.length < 3) return null;
    return {
      title: parsed.title.trim().slice(0, 36) || '館長自訂密室',
      algo: parsed.algo,
      answer: cleanAnswer,
      keyA: typeof parsed.keyA === 'string' ? parsed.keyA.trim().slice(0, 24) : undefined,
      keyB: typeof parsed.keyB === 'string' ? parsed.keyB.trim().slice(0, 24) : undefined,
      prompt: typeof parsed.prompt === 'string' ? parsed.prompt.trim().slice(0, 140) : '破解自訂加密謎題。',
      hint: typeof parsed.hint === 'string' ? parsed.hint.trim().slice(0, 120) : undefined,
    };
  } catch {
    return null;
  }
}

export function encryptWorkshopPlaintext(
  algo: WorkshopAlgo,
  rawAnswer: string,
  keyA = '',
  keyB = '',
): { ciphertext: string; normalizedAnswer: string; infoNote: string } {
  let ans = normalize(rawAnswer).replace(/[^A-Z]/g, '');
  if (!ans) ans = 'CIPHER';

  switch (algo) {
    case 'caesar': {
      const shift = Math.max(1, Math.min(25, Number.parseInt(keyA, 10) || 3));
      return {
        ciphertext: caesarEncrypt(ans, shift),
        normalizedAnswer: ans,
        infoNote: `凱撒正移位 +${shift}`,
      };
    }
    case 'atbash':
      return {
        ciphertext: atbashTransform(ans),
        normalizedAnswer: ans,
        infoNote: '鏡像對稱轉換 A↔Z',
      };
    case 'vigenere': {
      const key = (keyA || 'KEY').toUpperCase().replace(/[^A-Z]/g, '') || 'KEY';
      return {
        ciphertext: vigenereEncrypt(ans, key),
        normalizedAnswer: ans,
        infoNote: `維吉尼亞密鑰 ${key}`,
      };
    }
    case 'railFence': {
      const rails = Math.max(2, Math.min(5, Number.parseInt(keyA, 10) || 3));
      return {
        ciphertext: railFenceEncrypt(ans, rails),
        normalizedAnswer: ans,
        infoNote: `鋸齒換位軌數 ${rails}`,
      };
    }
    case 'columnar': {
      const key = (keyA || 'STAR').toUpperCase().replace(/[^A-Z]/g, '') || 'STAR';
      return {
        ciphertext: columnarEncrypt(ans, key),
        normalizedAnswer: ans,
        infoNote: `縱欄換位密鑰 ${key}`,
      };
    }
    case 'playfair': {
      let clean = ans.replace(/J/g, 'I');
      if (clean.length % 2 === 1) clean = `${clean}X`;
      const key = (keyA || 'ORBIT').toUpperCase().replace(/[^A-Z]/g, '') || 'ORBIT';
      return {
        ciphertext: playfairEncrypt(clean, key),
        normalizedAnswer: clean,
        infoNote: `Playfair 方陣 ${key}`,
      };
    }
    case 'bifid': {
      const clean = ans.replace(/J/g, 'I');
      const key = (keyA || '').toUpperCase().replace(/[^A-Z]/g, '');
      return {
        ciphertext: bifidEncrypt(clean, key),
        normalizedAnswer: clean,
        infoNote: key ? `Bifid 方陣 ${key}` : 'Bifid 標準方陣',
      };
    }
    case 'autokey': {
      const primer = (keyA || 'WIRE').toUpperCase().replace(/[^A-Z]/g, '') || 'WIRE';
      return {
        ciphertext: autokeyEncrypt(ans, primer),
        normalizedAnswer: ans,
        infoNote: `Autokey 前導詞 ${primer}`,
      };
    }
    case 'morse':
      return {
        ciphertext: encodeMorse(ans),
        normalizedAnswer: ans,
        infoNote: '國際摩斯電碼',
      };
    case 'grille': {
      const paddedAns = (ans + 'ARTIFACT').slice(0, 8);
      const holes = parseGrilleKey(keyA);
      return {
        ciphertext: grilleEncrypt(paddedAns, holes),
        normalizedAnswer: paddedAns,
        infoNote: `3×3 格柵 (${holes[0][0] + 1},${holes[0][1] + 1}) & (${holes[1][0] + 1},${holes[1][1] + 1})`,
      };
    }
    case 'fourSquare': {
      let clean = ans.replace(/J/g, 'I');
      if (clean.length % 2 === 1) clean = `${clean}X`;
      const k1 = (keyA || 'OPTIC').toUpperCase().replace(/[^A-Z]/g, '').replace(/J/g, 'I') || 'OPTIC';
      const k2 = (keyB || 'LASER').toUpperCase().replace(/[^A-Z]/g, '').replace(/J/g, 'I') || 'LASER';
      return {
        ciphertext: fourSquareEncrypt(clean, k1, k2),
        normalizedAnswer: clean,
        infoNote: `四方雙鑰 ${k1} ＋ ${k2}`,
      };
    }
    case 'adfgx': {
      const clean = ans.replace(/J/g, 'I');
      const poly = (keyA || 'CROWN').toUpperCase().replace(/[^A-Z]/g, '').replace(/J/g, 'I') || 'CROWN';
      const col = (keyB || 'RAY').toUpperCase().replace(/[^A-Z]/g, '') || 'RAY';
      return {
        ciphertext: adfgxEncrypt(clean, poly, col),
        normalizedAnswer: clean,
        infoNote: `ADFGX 方陣 ${poly} ＋ 欄鑰 ${col}`,
      };
    }
    default:
      return {
        ciphertext: caesarEncrypt(ans, 3),
        normalizedAnswer: ans,
        infoNote: '預設移位',
      };
  }
}

export function buildWorkshopPuzzleLevel(spec: WorkshopPuzzleSpec, id = 'workshop-custom'): PuzzleLevel {
  const { ciphertext, normalizedAnswer, infoNote } = encryptWorkshopPlaintext(
    spec.algo,
    spec.answer,
    spec.keyA,
    spec.keyB,
  );
  const holes = parseGrilleKey(spec.keyA);

  const machineByAlgo: Record<WorkshopAlgo, PuzzleLevel['machine']> = {
    caesar: 'dial',
    atbash: 'bricks',
    vigenere: 'rotor',
    railFence: 'dial',
    columnar: 'observatory',
    playfair: 'observatory',
    bifid: 'teletype',
    autokey: 'teletype',
    morse: 'typewriter',
    grille: 'hologram',
    fourSquare: 'hologram',
    adfgx: 'hologram',
  };

  const toolWallByAlgo: Record<WorkshopAlgo, ToolWallSpec> = {
    caesar: { kind: 'shiftWheel', title: `凱撒環轉對照（${infoNote}）`, data: { shift: Number.parseInt(spec.keyA ?? '', 10) || 3 } },
    atbash: { kind: 'atbash', title: 'Atbash A↔Z 對稱反射表' },
    vigenere: { kind: 'vigenere', title: `維吉尼亞密鑰鎖（${(spec.keyA || 'KEY').toUpperCase()}）`, data: { keyword: (spec.keyA || 'KEY').toUpperCase() } },
    railFence: { kind: 'railFence', title: `柵欄換位示意圖（${infoNote}）`, data: { rails: Number.parseInt(spec.keyA ?? '', 10) || 3, length: normalizedAnswer.length } },
    columnar: { kind: 'columnar', title: `縱欄換位（${infoNote}）`, data: { keyword: (spec.keyA || 'STAR').toUpperCase(), length: normalizedAnswer.length } },
    playfair: { kind: 'playfair', title: `普萊費爾 5×5 方陣（${infoNote}）`, data: { keyword: (spec.keyA || 'ORBIT').toUpperCase() } },
    bifid: { kind: 'bifid', title: `Bifid 二分座標表（${infoNote}）`, data: { keyword: (spec.keyA || '').toUpperCase() } },
    autokey: { kind: 'autokey', title: `Autokey 前導詞（${infoNote}）`, data: { primer: (spec.keyA || 'WIRE').toUpperCase() } },
    morse: { kind: 'morse', title: '國際摩斯電碼對照表' },
    grille: { kind: 'grille', title: `3×3 旋轉格柵孔洞圖（${infoNote}）`, data: { holes, cipher: ciphertext } },
    fourSquare: { kind: 'fourSquare', title: `四方雙鑰矩陣（${infoNote}）`, data: { key1: spec.keyA || 'OPTIC', key2: spec.keyB || 'LASER' } },
    adfgx: { kind: 'adfgx', title: `ADFGX 雙階電碼（${infoNote}）`, data: { polyKey: spec.keyA || 'CROWN', colKey: spec.keyB || 'RAY' } },
  };

  const defaultHint = spec.hint?.trim() || `請善用右側道具牆提示，並開啟工作台 [Tab] 輔助還原：${infoNote}。`;

  return {
    id,
    chapter: 9,
    title: spec.title || '工坊自訂密室',
    wallTheme: machineByAlgo[spec.algo] === 'hologram' ? 'hologramCyan' : 'blueprint',
    machine: machineByAlgo[spec.algo],
    input: 'text',
    answer: normalizedAnswer,
    answerLabel: `${normalizedAnswer.length} 字母工坊挑戰`,
    ciphertext,
    toolWall: toolWallByAlgo[spec.algo],
    payload: {
      algo: spec.algo === 'railFence' ? 'rail' : spec.algo,
      key: spec.keyA,
      key1: spec.keyA,
      key2: spec.keyB,
      polyKey: spec.keyA,
      colKey: spec.keyB,
      holes,
      shift: Number.parseInt(spec.keyA ?? '', 10) || 3,
      rails: Number.parseInt(spec.keyA ?? '', 10) || 3,
    },
    hints: [
      defaultHint,
      `核心參數線索：${infoNote}（明文長度為 ${normalizedAnswer.length} 字元）。`,
      `正確解鎖口令開頭為 ${normalizedAnswer.slice(0, 2)}...（完整答案：${normalizedAnswer}）。`,
    ],
    wall: [
      { text: `【工坊特約密室】${spec.title}（${WORKSHOP_ALGO_LABELS[spec.algo]}）`, italic: [] },
      { text: `${spec.prompt} · 參數：${infoNote}`, italic: [] },
      { text: `待破譯密文：${ciphertext}`, italic: [] },
    ],
  };
}
