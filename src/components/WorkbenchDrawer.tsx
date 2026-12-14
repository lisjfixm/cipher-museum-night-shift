// 側滑式互動密碼學工作台 v5（v2.1.0）：
// 整合自動重合指數（IC）診斷器、凱薩、單表替換、摩斯、多表／轉輪、算術／位元、
// 幾何／方陣（Tap Code / Columnar / Playfair / Bifid）、電傳流密碼（Autokey / Baudot）、
// 矩陣／數論（Nihilist / Hill 2×2 / RSA）、全息光學／旋轉格柵（Grille / Four-Square / ADFGX）、
// 複合解密流水線（Multi-Stage Pipeline）與夜班筆記。

import { useEffect, useMemo, useRef, useState } from 'react';
import { useDialogA11y } from './useDialogA11y';
import type { PuzzleLevel } from '../game/types';
import {
  a1z26Decrypt,
  adfgxDecrypt,
  affineDecrypt,
  ALPHABET,
  analyzeCiphertext,
  atbashTransform,
  autokeyDecrypt,
  baconianDecrypt,
  baudotDecrypt,
  bifidDecrypt,
  caesarDecrypt,
  caesarEncrypt,
  columnarDecrypt,
  DEFAULT_GRILLE_HOLES,
  fourSquareDecrypt,
  getGrilleRotationSteps,
  grilleDecrypt,
  hexXorDecrypt,
  hillDecrypt,
  hillInverseMatrix,
  isValidGrilleHoles,
  letterFrequency,
  MORSE_MAP,
  nihilistDecrypt,
  playfairDecrypt,
  polybiusDecrypt,
  railFenceDecrypt,
  rotorStepDecrypt,
  tapCodeDecrypt,
  toyRsaDecrypt,
  vigenereDecrypt,
  type GrilleCoord,
} from '../game/crypto/cipher';
import { buildFiveByFiveSquare } from '../game/data/toolData';
import { parseGrilleKey } from '../game/data/workshop';
import { sfx } from '../game/audio/sfx';
import { Icon } from './Icons';

type WorkbenchTab =
  | 'caesar'
  | 'sub'
  | 'morse'
  | 'modern'
  | 'vault'
  | 'geo'
  | 'stream'
  | 'quantum'
  | 'optic'
  | 'pipeline'
  | 'notes';

type PipelineOp =
  | 'none'
  | 'columnar'
  | 'rail2'
  | 'rail3'
  | 'vigenere'
  | 'autokey'
  | 'bifid'
  | 'playfair'
  | 'hill'
  | 'xor'
  | 'caesar'
  | 'atbash'
  | 'tapcode'
  | 'grille'
  | 'fourSquare'
  | 'adfgx'
  | 'reverse';

interface PipelineStage {
  op: PipelineOp;
  param: string;
}

interface Props {
  level: PuzzleLevel;
  note: string;
  onNoteChange: (text: string) => void;
  onApplyAnswer: (text: string) => void;
  onAnalyzerUsed?: () => void;
  onPipelineUsed?: () => void;
  onClose: () => void;
}

const VALID_AFFINE_A = [1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25];

const TAP_CODE_ROWS: readonly (readonly string[])[] = [
  ['A', 'B', 'C', 'D', 'E'],
  ['F', 'G', 'H', 'I', 'J'],
  ['L', 'M', 'N', 'O', 'P'],
  ['Q', 'R', 'S', 'T', 'U'],
  ['V', 'W', 'X', 'Y', 'Z'],
];

const PIPELINE_OP_LABELS: { op: PipelineOp; label: string; placeholder: string }[] = [
  { op: 'none', label: '（不執行此步驟）', placeholder: '' },
  { op: 'columnar', label: '欄式換位還原 (密鑰)', placeholder: '例如 WAR / BEAM' },
  { op: 'rail2', label: '2 軌柵欄換位還原', placeholder: '無須參數' },
  { op: 'rail3', label: '3 軌柵欄換位還原', placeholder: '無須參數' },
  { op: 'vigenere', label: '維吉尼亞解密 (密鑰)', placeholder: '例如 COLD / LENS' },
  { op: 'autokey', label: 'Autokey 自動密鑰 (前導詞)', placeholder: '例如 KEY / WIRE' },
  { op: 'bifid', label: '比菲德二分解密 (方陣密鑰)', placeholder: '留空表標準，或如 CROWN' },
  { op: 'playfair', label: '普萊費爾解密 (方陣密鑰)', placeholder: '例如 ORBIT' },
  { op: 'hill', label: 'Hill 2×2 解密 (a,b,c,d)', placeholder: '例如 3,3,2,5' },
  { op: 'xor', label: 'Hex XOR 解密 (十六進位)', placeholder: '例如 2A 或 20' },
  { op: 'caesar', label: '凱薩解密 (逆移 n，+n 為正移)', placeholder: '例如 -4 或 5' },
  { op: 'atbash', label: 'Atbash 鏡像反射 (A↔Z)', placeholder: '無須參數' },
  { op: 'tapcode', label: '5×5 敲擊碼解碼', placeholder: '無須參數' },
  { op: 'grille', label: '3×3 旋轉格柵還原 (孔座標)', placeholder: '例如 0,0;0,1' },
  { op: 'fourSquare', label: 'Four-Square 雙鑰 (k1,k2)', placeholder: '例如 OPTIC,LASER' },
  { op: 'adfgx', label: 'ADFGX 雙階還原 (方陣,欄鑰)', placeholder: '例如 CROWN,RAY' },
  { op: 'reverse', label: '鏡像反轉字串順序', placeholder: '無須參數' },
];

function tapCodeDecodeLocal(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const hasDots = /[.·•]/.test(trimmed);
  if (hasDots) {
    const groups = trimmed.match(/[.·•]+/g) ?? [];
    let out = '';
    for (let i = 0; i + 1 < groups.length; i += 2) {
      const r = groups[i].length;
      const c = groups[i + 1].length;
      if (r >= 1 && r <= 5 && c >= 1 && c <= 5) {
        out += TAP_CODE_ROWS[r - 1]?.[c - 1] ?? '';
      }
    }
    return out;
  }
  return tapCodeDecrypt(trimmed);
}

function columnarKeyRanks(key: string): { ch: string; rank: number }[] {
  const cleanKey = key.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!cleanKey) return [];
  const order = Array.from({ length: cleanKey.length }, (_, idx) => idx).sort((a, b) => {
    const diff = cleanKey.charCodeAt(a) - cleanKey.charCodeAt(b);
    return diff !== 0 ? diff : a - b;
  });
  const ranks = new Array<number>(cleanKey.length);
  order.forEach((origIdx, pos) => {
    ranks[origIdx] = pos + 1;
  });
  return cleanKey.split('').map((ch, idx) => ({ ch, rank: ranks[idx] }));
}

function runPipelineStage(input: string, stage: PipelineStage): string {
  if (!input || stage.op === 'none') return input;
  switch (stage.op) {
    case 'columnar':
      return columnarDecrypt(input, stage.param || 'KEY');
    case 'rail2':
      return railFenceDecrypt(input, 2);
    case 'rail3':
      return railFenceDecrypt(input, 3);
    case 'vigenere':
      return vigenereDecrypt(input, stage.param || 'KEY');
    case 'autokey':
      return autokeyDecrypt(input, stage.param || 'KEY');
    case 'bifid':
      return bifidDecrypt(input, stage.param || '');
    case 'playfair':
      return playfairDecrypt(input, stage.param || 'ORBIT');
    case 'hill': {
      const nums = stage.param
        .split(/[^0-9-]+/)
        .filter(Boolean)
        .map(Number);
      if (nums.length >= 4) {
        return hillDecrypt(input, [nums[0], nums[1], nums[2], nums[3]]);
      }
      return hillDecrypt(input, [3, 3, 2, 5]);
    }
    case 'xor': {
      const byte = parseInt(stage.param.replace(/[^0-9A-Fa-f]/g, '') || '20', 16) & 0xff;
      return hexXorDecrypt(input, byte);
    }
    case 'caesar': {
      const trimmed = stage.param.trim();
      const s = Number(trimmed) || 0;
      return trimmed.startsWith('+') ? caesarEncrypt(input, s) : caesarDecrypt(input, Math.abs(s));
    }
    case 'atbash':
      return atbashTransform(input);
    case 'tapcode':
      return tapCodeDecodeLocal(input);
    case 'grille':
      return grilleDecrypt(input, parseGrilleKey(stage.param));
    case 'fourSquare': {
      const parts = stage.param.split(/[,;|/\s]+/).filter(Boolean);
      return fourSquareDecrypt(input, parts[0] || 'OPTIC', parts[1] || 'LASER');
    }
    case 'adfgx': {
      const parts = stage.param.split(/[,;|/\s]+/).filter(Boolean);
      return adfgxDecrypt(input, parts[0] || 'CROWN', parts[1] || 'RAY');
    }
    case 'reverse':
      return input.split('').reverse().join('');
    default:
      return input;
  }
}

function parseStepsToStages(rawSteps: unknown): PipelineStage[] {
  const empty: PipelineStage[] = [
    { op: 'none', param: '' },
    { op: 'none', param: '' },
    { op: 'none', param: '' },
  ];
  if (!Array.isArray(rawSteps)) return empty;
  return [0, 1, 2].map((idx) => {
    const raw = typeof rawSteps[idx] === 'string' ? rawSteps[idx] : '';
    if (!raw) return { op: 'none', param: '' };
    const [head, arg = ''] = raw.split(':');
    switch (head) {
      case 'columnar':
        return { op: 'columnar', param: arg };
      case 'rail':
        return { op: arg === '3' ? 'rail3' : 'rail2', param: '' };
      case 'vigenere':
        return { op: 'vigenere', param: arg };
      case 'autokey':
        return { op: 'autokey', param: arg };
      case 'bifid':
        return { op: 'bifid', param: arg };
      case 'playfair':
        return { op: 'playfair', param: arg };
      case 'hill':
        return { op: 'hill', param: arg };
      case 'xor':
        return { op: 'xor', param: arg };
      case 'caesar':
        return { op: 'caesar', param: arg };
      case 'atbash':
        return { op: 'atbash', param: '' };
      case 'tapcode':
        return { op: 'tapcode', param: '' };
      case 'grille':
        return { op: 'grille', param: arg };
      case 'fourSquare':
        return { op: 'fourSquare', param: arg };
      case 'adfgx':
        return { op: 'adfgx', param: arg };
      case 'reverse':
        return { op: 'reverse', param: '' };
      default:
        return { op: 'none', param: '' };
    }
  });
}

function resolveHolesFromPayload(payload?: Record<string, unknown>): readonly [GrilleCoord, GrilleCoord] {
  const raw = payload?.holes;
  if (
    Array.isArray(raw) &&
    raw.length >= 2 &&
    Array.isArray(raw[0]) &&
    Array.isArray(raw[1])
  ) {
    const candidate: GrilleCoord[] = [
      [Number(raw[0][0]) || 0, Number(raw[0][1]) || 0],
      [Number(raw[1][0]) || 0, Number(raw[1][1]) || 0],
    ];
    if (isValidGrilleHoles(candidate)) return [candidate[0], candidate[1]];
  }
  return DEFAULT_GRILLE_HOLES;
}

function resolveXorHexFromLevel(level: PuzzleLevel): string {
  const raw = level.payload?.xorKey ?? level.payload?.key;
  const num = typeof raw === 'number' ? raw : Number.parseInt(String(raw ?? ''), 16);
  const safe = Number.isNaN(num) ? 0x20 : num & 0xff;
  return safe.toString(16).toUpperCase().padStart(2, '0');
}

function defaultTabForLevel(level: PuzzleLevel): WorkbenchTab {
  if (level.toolWall?.kind === 'composite' || level.payload?.algo === 'composite') return 'pipeline';
  if (
    level.toolWall?.kind === 'grille' ||
    level.toolWall?.kind === 'fourSquare' ||
    level.toolWall?.kind === 'adfgx' ||
    level.chapter === 9
  ) {
    return 'optic';
  }
  if (level.toolWall?.kind === 'morse') return 'morse';
  if (level.toolWall?.kind === 'autokey' || level.toolWall?.kind === 'baudot') return 'stream';
  if (
    level.toolWall?.kind === 'nihilist' ||
    level.toolWall?.kind === 'hill' ||
    level.toolWall?.kind === 'rsa' ||
    level.chapter === 8
  ) {
    return 'quantum';
  }
  if (
    level.toolWall?.kind === 'tapcode' ||
    level.toolWall?.kind === 'columnar' ||
    level.toolWall?.kind === 'playfair' ||
    level.toolWall?.kind === 'bifid' ||
    level.chapter === 6 ||
    level.chapter === 7
  ) {
    return 'geo';
  }
  if (level.chapter === 2) return 'caesar';
  if (level.chapter === 3) return 'sub';
  if (level.chapter === 4) return 'modern';
  if (level.chapter === 5) return 'vault';
  return 'notes';
}

export function WorkbenchDrawer({
  level,
  note,
  onNoteChange,
  onApplyAnswer,
  onAnalyzerUsed,
  onPipelineUsed,
  onClose,
}: Props) {
  const drawerRef = useRef<HTMLElement>(null);
  useDialogA11y(drawerRef);
  const [tab, setTab] = useState<WorkbenchTab>(() => defaultTabForLevel(level));
  const [shift, setShift] = useState(3);
  const [vigKey, setVigKey] = useState(() => String(level.payload?.key ?? 'KEY'));
  const [rails, setRails] = useState(() => Number(level.payload?.rails ?? 2));
  const [r1, setR1] = useState(() => Number(level.payload?.r1 ?? 2));
  const [r2, setR2] = useState(() => Number(level.payload?.r2 ?? 1));
  const [affineA, setAffineA] = useState(() => Number(level.payload?.a ?? 5));
  const [affineB, setAffineB] = useState(() => Number(level.payload?.b ?? 8));
  const [xorKeyHex, setXorKeyHex] = useState(() => resolveXorHexFromLevel(level));
  const [tapInput, setTapInput] = useState(() => level.ciphertext ?? '');
  const [colKey, setColKey] = useState(() => String(level.payload?.columnarKey ?? level.payload?.key ?? 'STAR'));
  const [colInput, setColInput] = useState(() => level.ciphertext ?? '');
  const [pfKey, setPfKey] = useState(() => String(level.payload?.key ?? 'ORBIT'));
  const [pfInput, setPfInput] = useState(() => level.ciphertext ?? '');
  const [bifidKey, setBifidKey] = useState(() => String(level.payload?.key ?? ''));
  const [bifidInput, setBifidInput] = useState(() => level.ciphertext ?? '');

  // 第 7 章電傳／流密碼狀態
  const [autokeyPrimer, setAutokeyPrimer] = useState(() => String(level.payload?.key ?? 'WIRE'));
  const [autokeyInput, setAutokeyInput] = useState(() => level.ciphertext ?? '');
  const [baudotInput, setBaudotInput] = useState(() => level.ciphertext ?? '');

  // 第 8 章矩陣／數論狀態
  const [nihilistPolyKey, setNihilistPolyKey] = useState(() => String(level.payload?.polyKey ?? ''));
  const [nihilistAddKey, setNihilistAddKey] = useState(() => String(level.payload?.addKey ?? 'KEY'));
  const [nihilistInput, setNihilistInput] = useState(() => level.ciphertext ?? '');
  const [hillMat, setHillMat] = useState<[number, number, number, number]>(() => {
    const m = level.payload?.matrix as number[] | undefined;
    return m && m.length === 4 ? [m[0], m[1], m[2], m[3]] : [3, 3, 2, 5];
  });
  const [hillInput, setHillInput] = useState(() => level.ciphertext ?? '');
  const [rsaD, setRsaD] = useState(() => Number(level.payload?.d ?? 7));
  const [rsaN, setRsaN] = useState(() => Number(level.payload?.n ?? 33));
  const [rsaInput, setRsaInput] = useState(() => level.ciphertext ?? '');

  // 第 9 章全息光學／旋轉格柵／四方／ADFGX 狀態
  const [grilleHoles, setGrilleHoles] = useState<readonly [GrilleCoord, GrilleCoord]>(() =>
    resolveHolesFromPayload(level.payload),
  );
  const [grilleInput, setGrilleInput] = useState(() => level.ciphertext ?? '');
  const [fsKey1, setFsKey1] = useState(() => String(level.payload?.key1 ?? 'OPTIC'));
  const [fsKey2, setFsKey2] = useState(() => String(level.payload?.key2 ?? 'LASER'));
  const [fsInput, setFsInput] = useState(() => level.ciphertext ?? '');
  const [adfgxPolyKey, setAdfgxPolyKey] = useState(() => String(level.payload?.polyKey ?? 'CROWN'));
  const [adfgxColKey, setAdfgxColKey] = useState(() => String(level.payload?.colKey ?? 'RAY'));
  const [adfgxInput, setAdfgxInput] = useState(() => level.ciphertext ?? '');

  // 複合解密流水線狀態
  const [pipeInput, setPipeInput] = useState(() => level.ciphertext ?? '');
  const [pipeStages, setPipeStages] = useState<PipelineStage[]>(() => parseStepsToStages(level.payload?.steps));

  const [subMap, setSubMap] = useState<Record<string, string>>({});
  const [showDiagnosis, setShowDiagnosis] = useState(false);

  useEffect(() => {
    setTab(defaultTabForLevel(level));
    setVigKey(String(level.payload?.key ?? 'KEY'));
    setRails(Number(level.payload?.rails ?? 2));
    setR1(Number(level.payload?.r1 ?? 2));
    setR2(Number(level.payload?.r2 ?? 1));
    setAffineA(Number(level.payload?.a ?? 5));
    setAffineB(Number(level.payload?.b ?? 8));
    setXorKeyHex(resolveXorHexFromLevel(level));
    setTapInput(level.ciphertext ?? '');
    setColKey(String(level.payload?.columnarKey ?? level.payload?.key ?? 'STAR'));
    setColInput(level.ciphertext ?? '');
    setPfKey(String(level.payload?.key ?? 'ORBIT'));
    setPfInput(level.ciphertext ?? '');
    setBifidKey(String(level.payload?.key ?? ''));
    setBifidInput(level.ciphertext ?? '');
    setAutokeyPrimer(String(level.payload?.key ?? 'WIRE'));
    setAutokeyInput(level.ciphertext ?? '');
    setBaudotInput(level.ciphertext ?? '');
    setNihilistPolyKey(String(level.payload?.polyKey ?? ''));
    setNihilistAddKey(String(level.payload?.addKey ?? 'KEY'));
    setNihilistInput(level.ciphertext ?? '');
    const m = level.payload?.matrix as number[] | undefined;
    setHillMat(m && m.length === 4 ? [m[0], m[1], m[2], m[3]] : [3, 3, 2, 5]);
    setHillInput(level.ciphertext ?? '');
    setRsaD(Number(level.payload?.d ?? 7));
    setRsaN(Number(level.payload?.n ?? 33));
    setRsaInput(level.ciphertext ?? '');
    setGrilleHoles(resolveHolesFromPayload(level.payload));
    setGrilleInput(level.ciphertext ?? '');
    setFsKey1(String(level.payload?.key1 ?? 'OPTIC'));
    setFsKey2(String(level.payload?.key2 ?? 'LASER'));
    setFsInput(level.ciphertext ?? '');
    setAdfgxPolyKey(String(level.payload?.polyKey ?? 'CROWN'));
    setAdfgxColKey(String(level.payload?.colKey ?? 'RAY'));
    setAdfgxInput(level.ciphertext ?? '');
    setPipeInput(level.ciphertext ?? '');
    setPipeStages(parseStepsToStages(level.payload?.steps));
    setShowDiagnosis(false);
    const partial = level.payload?.partial as [string, string][] | undefined;
    if (partial) {
      const init: Record<string, string> = {};
      for (const [plain, cipher] of partial) init[cipher] = plain;
      setSubMap(init);
    } else {
      setSubMap({});
    }
  }, [level]);

  const recommendedTab = useMemo(() => defaultTabForLevel(level), [level]);
  const cipherText = level.ciphertext ?? '';
  const targetCipher = String(level.payload?.targetCipher ?? cipherText);

  const diagnosis = useMemo(
    () => analyzeCiphertext(cipherText || level.wall.map((w) => w.text).join(' ')),
    [cipherText, level.wall],
  );

  const freqEntries = useMemo(() => {
    const f = letterFrequency(cipherText);
    return Object.entries(f)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
  }, [cipherText]);

  const subPreview = useMemo(() => {
    return targetCipher
      .toUpperCase()
      .split('')
      .map((ch) => (ALPHABET.includes(ch) ? (subMap[ch] ? subMap[ch] : '_') : ch))
      .join('');
  }, [targetCipher, subMap]);

  const fullPassagePreview = useMemo(() => {
    return cipherText
      .toUpperCase()
      .split('')
      .map((ch) => (ALPHABET.includes(ch) ? (subMap[ch] ? subMap[ch] : ch.toLowerCase()) : ch))
      .join('');
  }, [cipherText, subMap]);

  const parsedXorByte = useMemo(() => {
    const v = parseInt(xorKeyHex, 16);
    return Number.isNaN(v) ? 0x20 : v & 0xff;
  }, [xorKeyHex]);

  const a1z26Out = useMemo(() => (cipherText ? a1z26Decrypt(cipherText) : ''), [cipherText]);
  const baconianOut = useMemo(() => (cipherText ? baconianDecrypt(cipherText) : ''), [cipherText]);
  const affineOut = useMemo(() => (cipherText ? affineDecrypt(cipherText, affineA, affineB) : ''), [cipherText, affineA, affineB]);
  const xorOut = useMemo(() => {
    if (!cipherText) return '';
    const tokens = cipherText.trim().split(/\s+/);
    if (!tokens.every((t) => /^[0-9A-Fa-f]{2}$/.test(t))) return '';
    const raw = hexXorDecrypt(cipherText, parsedXorByte);
    return raw && !/[\x00-\x1F\x7F-\xFF]/.test(raw) ? raw : '';
  }, [cipherText, parsedXorByte]);

  const tapCodeOut = useMemo(() => tapCodeDecodeLocal(tapInput), [tapInput]);
  const columnarOut = useMemo(() => (colInput ? columnarDecrypt(colInput, colKey) : ''), [colInput, colKey]);
  const colRanks = useMemo(() => columnarKeyRanks(colKey), [colKey]);
  const playfairOut = useMemo(() => (pfInput ? playfairDecrypt(pfInput, pfKey || 'ORBIT') : ''), [pfInput, pfKey]);
  const playfairGrid = useMemo(() => buildFiveByFiveSquare(pfKey || 'ORBIT').grid, [pfKey]);
  const bifidOut = useMemo(() => (bifidInput ? bifidDecrypt(bifidInput, bifidKey) : ''), [bifidInput, bifidKey]);

  const autokeyOut = useMemo(
    () => (autokeyInput && autokeyPrimer ? autokeyDecrypt(autokeyInput, autokeyPrimer) : ''),
    [autokeyInput, autokeyPrimer],
  );
  const baudotOut = useMemo(() => (baudotInput ? baudotDecrypt(baudotInput) : ''), [baudotInput]);

  const nihilistOut = useMemo(
    () => (nihilistInput ? nihilistDecrypt(nihilistInput, nihilistPolyKey, nihilistAddKey) : ''),
    [nihilistInput, nihilistPolyKey, nihilistAddKey],
  );
  const hillInv = useMemo(() => hillInverseMatrix(hillMat), [hillMat]);
  const hillOut = useMemo(() => (hillInput && hillInv ? hillDecrypt(hillInput, hillMat) : ''), [hillInput, hillMat, hillInv]);
  const rsaOut = useMemo(() => (rsaInput ? toyRsaDecrypt(rsaInput, rsaD, rsaN) : ''), [rsaInput, rsaD, rsaN]);

  const grilleValid = useMemo(() => isValidGrilleHoles(grilleHoles), [grilleHoles]);
  const grilleSteps = useMemo(() => getGrilleRotationSteps(grilleHoles), [grilleHoles]);
  const grilleOut = useMemo(
    () => (grilleInput && grilleValid ? grilleDecrypt(grilleInput, grilleHoles) : ''),
    [grilleInput, grilleHoles, grilleValid],
  );
  const fourSquareOut = useMemo(
    () => (fsInput ? fourSquareDecrypt(fsInput, fsKey1 || 'OPTIC', fsKey2 || 'LASER') : ''),
    [fsInput, fsKey1, fsKey2],
  );
  const adfgxOut = useMemo(
    () => (adfgxInput ? adfgxDecrypt(adfgxInput, adfgxPolyKey || 'CROWN', adfgxColKey || 'RAY') : ''),
    [adfgxInput, adfgxPolyKey, adfgxColKey],
  );

  const toggleGrilleCell = (r: number, c: number) => {
    if (r === 1 && c === 1) return;
    sfx.click();
    const existsIdx = grilleHoles.findIndex(([hr, hc]) => hr === r && hc === c);
    if (existsIdx >= 0) return;
    const candidate: GrilleCoord[] = [grilleHoles[1], [r, c]];
    if (isValidGrilleHoles(candidate)) {
      setGrilleHoles([candidate[0], candidate[1]]);
    } else {
      const alt: GrilleCoord[] = [grilleHoles[0], [r, c]];
      if (isValidGrilleHoles(alt)) {
        setGrilleHoles([alt[0], alt[1]]);
      } else {
        // 自動尋找對應正交軌道配對一孔
        const fallback: GrilleCoord = (r === 0 && c === 0) || (r === 0 && c === 2) || (r === 2 && c === 0) || (r === 2 && c === 2)
          ? [1, 2]
          : [0, 0];
        setGrilleHoles([[r, c], fallback]);
      }
    }
  };

  const pipeResults = useMemo(() => {
    const out1 = runPipelineStage(pipeInput, pipeStages[0]);
    const out2 = runPipelineStage(out1, pipeStages[1]);
    const out3 = runPipelineStage(out2, pipeStages[2]);
    return [out1, out2, out3];
  }, [pipeInput, pipeStages]);

  const applyFromPipeline = (text: string) => {
    onPipelineUsed?.();
    onApplyAnswer(text);
  };

  return (
    <aside className="cm-drawer" role="dialog" aria-label="密碼學工作台" ref={drawerRef}>
      <div className="cm-drawer-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Icon name="sliders" size={18} style={{ color: 'var(--brass-bright)' }} />
          <div>
            <div style={{ fontSize: 14, fontWeight: 700 }}>密碼學工作台 v5</div>
            <div style={{ fontSize: 11, color: 'var(--muted)' }}>
              {level.id} {level.title}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            className={`cm-icon-btn ${showDiagnosis ? 'active' : ''}`}
            onClick={() => {
              const next = !showDiagnosis;
              setShowDiagnosis(next);
              sfx.click();
              if (next) onAnalyzerUsed?.();
            }}
            title="自動密文診斷與重合指數分析 (IC)"
          >
            <Icon name="bolt" size={14} />
            <span>診斷</span>
          </button>
          <button className="cm-icon-btn" onClick={onClose} title="關閉工作台 (Tab)">
            <Icon name="close" size={16} />
          </button>
        </div>
      </div>

      <div className="cm-drawer-body">
        {showDiagnosis && (
          <div className="cm-analyzer-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <strong style={{ fontSize: 12, color: 'var(--brass-bright)' }}>自動結構診斷報告</strong>
              <span className="cm-mono" style={{ fontSize: 11, color: 'var(--ok)' }}>
                IC = {diagnosis.ic.toFixed(4)}
              </span>
            </div>
            <div style={{ fontSize: 11, color: 'var(--muted)', display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 6 }}>
              <span>總字元：{diagnosis.length}</span>
              <span>英文字母：{diagnosis.letterCount}</span>
              <span>最高頻：{diagnosis.topLetters.slice(0, 3).join(', ') || '無'}</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--ivory)', lineHeight: 1.45 }}>
              建議方向：<strong style={{ color: 'var(--brass-bright)' }}>{diagnosis.suggestion}</strong>
            </div>
          </div>
        )}

        <div className="cm-tabs">
          {(
            [
              { id: 'caesar', label: '凱薩', icon: 'compass' },
              { id: 'sub', label: '替換板', icon: 'grid' },
              { id: 'morse', label: '摩斯', icon: 'wave' },
              { id: 'modern', label: '多表／轉輪', icon: 'gear' },
              { id: 'vault', label: '算術／位元', icon: 'vault' },
              { id: 'geo', label: '幾何／方陣', icon: 'observatory' },
              { id: 'stream', label: '電傳／流密碼', icon: 'teletype' },
              { id: 'quantum', label: '矩陣／數論', icon: 'quantum' },
              { id: 'optic', label: '全息／格柵', icon: 'hologram' },
              { id: 'pipeline', label: '複合流水線', icon: 'layers' },
              { id: 'notes', label: '筆記', icon: 'pen' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              className={`cm-tab ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
              title={recommendedTab === t.id ? '系統推薦此關卡使用此分頁' : undefined}
            >
              <Icon name={t.icon} size={13} />
              <span>{t.label}</span>
              {recommendedTab === t.id && <span className="cm-rec-dot" aria-label="推薦" />}
            </button>
          ))}
        </div>

        {/* 1. 凱薩拉桿 */}
        {tab === 'caesar' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>
              拖動位移量（0–25），即時觀察當前關卡密文解密結果：
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input
                type="range"
                min={0}
                max={25}
                value={shift}
                onChange={(e) => setShift(Number(e.target.value))}
                style={{ flex: 1, accentColor: '#d9a441' }}
              />
              <span className="cm-mono" style={{ minWidth: 52, textAlign: 'right', color: 'var(--brass-bright)', fontWeight: 700 }}>
                -{shift}
              </span>
            </div>
            <div className="cm-geo-output cm-mono">
              {cipherText ? caesarDecrypt(targetCipher, shift) : '（本關無固定位移密文）'}
            </div>
            {cipherText && (
              <button className="cm-btn" onClick={() => onApplyAnswer(caesarDecrypt(targetCipher, shift))}>
                <Icon name="check" size={15} /> 將此結果填入密碼機
              </button>
            )}
          </div>
        )}

        {/* 2. 互動單表替換板 */}
        {tab === 'sub' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>
              目標密文還原預覽（大寫為已指派，底線為待推敲）：
            </div>
            <div
              className="cm-mono"
              style={{
                padding: 10,
                borderRadius: 8,
                background: 'rgba(217,164,65,0.1)',
                border: '1px solid var(--glass-border)',
                fontSize: 15,
                letterSpacing: 2,
                color: 'var(--brass-bright)',
              }}
            >
              {subPreview || '（本關無替換密文）'}
            </div>

            {cipherText.length > targetCipher.length && (
              <div
                className="cm-mono"
                style={{
                  padding: 8,
                  borderRadius: 8,
                  background: 'rgba(0,0,0,0.38)',
                  fontSize: 11,
                  lineHeight: 1.5,
                  color: 'var(--ivory)',
                  maxHeight: 84,
                  overflowY: 'auto',
                }}
              >
                {fullPassagePreview}
              </div>
            )}

            {freqEntries.length > 0 && (
              <div style={{ display: 'flex', gap: 4, alignItems: 'flex-end', height: 52, paddingTop: 4 }}>
                {freqEntries.map(([ch, val]) => (
                  <div key={ch} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                    <div
                      style={{
                        width: '75%',
                        height: Math.max(6, Math.round(val * 220)),
                        background: 'var(--brass)',
                        borderRadius: '3px 3px 0 0',
                      }}
                    />
                    <span className="cm-mono" style={{ fontSize: 10 }}>{ch}</span>
                  </div>
                ))}
              </div>
            )}

            <div style={{ fontSize: 11, color: 'var(--muted)' }}>密文字母 → 推測明文（鍵盤單字輸入）：</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 5 }}>
              {Array.from(new Set(targetCipher.replace(/[^A-Z]/g, '').split(''))).map((cch) => (
                <label
                  key={cch}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 2,
                    padding: '4px 2px',
                    borderRadius: 6,
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(217,164,65,0.2)',
                  }}
                >
                  <span className="cm-mono" style={{ fontSize: 11, color: 'var(--brass-bright)' }}>{cch}</span>
                  <input
                    className="cm-input cm-mono"
                    maxLength={1}
                    value={subMap[cch] ?? ''}
                    onChange={(e) => {
                      const v = e.target.value.toUpperCase().replace(/[^A-Z]/g, '');
                      setSubMap((prev) => ({ ...prev, [cch]: v }));
                    }}
                    style={{ textAlign: 'center', padding: '3px 0', fontSize: 13 }}
                  />
                </label>
              ))}
            </div>

            {subPreview && !subPreview.includes('_') && (
              <button className="cm-btn primary" onClick={() => onApplyAnswer(subPreview)}>
                <Icon name="check" size={15} /> 套用還原結果至密碼機
              </button>
            )}
          </div>
        )}

        {/* 3. 摩斯電碼互動發聲表 */}
        {tab === 'morse' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>點擊任一字母聆聽標準 680Hz 電碼：</span>
              {level.payload?.morseWord ? (
                <button
                  className="cm-btn"
                  style={{ padding: '5px 10px', fontSize: 12 }}
                  onClick={() => sfx.playMorse(String(level.payload?.morseWord))}
                >
                  <Icon name="play" size={13} /> 播放本關電碼
                </button>
              ) : null}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
              {Object.entries(MORSE_MAP).map(([ch, code]) => (
                <button
                  key={ch}
                  onClick={() => sfx.playMorse(ch)}
                  className="cm-mono"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '6px 8px',
                    borderRadius: 6,
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(217,164,65,0.2)',
                    color: 'var(--ivory)',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  <strong style={{ color: 'var(--brass-bright)' }}>{ch}</strong>
                  <span>{code}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 4. 多表／轉輪解算器 */}
        {tab === 'modern' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>
              當前密文：<span className="cm-mono" style={{ color: 'var(--brass-bright)' }}>{cipherText || '無'}</span>
            </div>

            {cipherText && (
              <>
                <div className="cm-geo-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 11, color: 'var(--muted)' }}>Atbash 鏡像結果</span>
                    <button className="cm-tab" onClick={() => onApplyAnswer(atbashTransform(cipherText))}>套用</button>
                  </div>
                  <div className="cm-mono" style={{ fontSize: 14, color: 'var(--ivory)' }}>{atbashTransform(cipherText)}</div>
                </div>

                <div className="cm-geo-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, color: 'var(--muted)' }}>柵欄換位解密（軌道數：{rails}）</span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {[2, 3].map((n) => (
                        <button key={n} className={`cm-tab ${rails === n ? 'active' : ''}`} onClick={() => setRails(n)}>
                          {n} 軌
                        </button>
                      ))}
                      <button className="cm-tab" onClick={() => onApplyAnswer(railFenceDecrypt(cipherText, rails))}>套用</button>
                    </div>
                  </div>
                  <div className="cm-mono" style={{ fontSize: 14, color: 'var(--ivory)' }}>
                    {railFenceDecrypt(cipherText, rails)}
                  </div>
                </div>

                {/^[1-5\s]+$/.test(cipherText) && (
                  <div className="cm-geo-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 11, color: 'var(--muted)' }}>波利比奧斯 5×5 解碼</span>
                      <button className="cm-tab" onClick={() => onApplyAnswer(polybiusDecrypt(cipherText))}>套用</button>
                    </div>
                    <div className="cm-mono" style={{ fontSize: 14, color: 'var(--brass-bright)' }}>
                      {polybiusDecrypt(cipherText)}
                    </div>
                  </div>
                )}

                <div className="cm-geo-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, color: 'var(--muted)' }}>維吉尼亞多表解密（輸入密鑰）</span>
                    <button className="cm-tab" onClick={() => onApplyAnswer(vigenereDecrypt(cipherText, vigKey || 'A'))}>套用</button>
                  </div>
                  <input
                    className="cm-input cm-mono"
                    value={vigKey}
                    onChange={(e) => setVigKey(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                    placeholder="例如 KEY / WATCH"
                  />
                  <div className="cm-mono" style={{ fontSize: 14, color: 'var(--brass-bright)' }}>
                    {vigenereDecrypt(cipherText, vigKey || 'A')}
                  </div>
                </div>

                <div className="cm-geo-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, color: 'var(--muted)' }}>雙轉輪步進解算器（R1 +1/字，R2 +2/雙字）</span>
                    <button className="cm-tab" onClick={() => onApplyAnswer(rotorStepDecrypt(cipherText, r1, r2, 1, 2))}>套用</button>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <label style={{ flex: 1, fontSize: 11 }}>
                      R1 起始
                      <input
                        type="number"
                        className="cm-input cm-mono"
                        value={r1}
                        onChange={(e) => setR1(Number(e.target.value) || 0)}
                      />
                    </label>
                    <label style={{ flex: 1, fontSize: 11 }}>
                      R2 起始
                      <input
                        type="number"
                        className="cm-input cm-mono"
                        value={r2}
                        onChange={(e) => setR2(Number(e.target.value) || 0)}
                      />
                    </label>
                  </div>
                  <div className="cm-mono" style={{ fontSize: 14, color: 'var(--brass-bright)' }}>
                    {rotorStepDecrypt(cipherText, r1, r2, 1, 2)}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* 5. 算術／位元解算器 */}
        {tab === 'vault' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>
              當前密文：<span className="cm-mono" style={{ color: 'var(--brass-bright)' }}>{cipherText || '無'}</span>
            </div>

            {cipherText && (
              <>
                <div className="cm-geo-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, color: 'var(--muted)' }}>A1Z26 序數解碼</span>
                    {a1z26Out && <button className="cm-tab" onClick={() => onApplyAnswer(a1z26Out)}>套用</button>}
                  </div>
                  <div className="cm-mono" style={{ fontSize: 14, color: 'var(--brass-bright)' }}>{a1z26Out || '—'}</div>
                </div>

                <div className="cm-geo-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, color: 'var(--muted)' }}>培根雙態（A/B 5位碼）</span>
                    {baconianOut && <button className="cm-tab" onClick={() => onApplyAnswer(baconianOut)}>套用</button>}
                  </div>
                  <div className="cm-mono" style={{ fontSize: 14, color: 'var(--brass-bright)' }}>{baconianOut || '—'}</div>
                </div>

                <div className="cm-geo-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, color: 'var(--muted)' }}>仿射密碼 D(y) = a⁻¹(y - b) mod 26</span>
                    {affineOut && <button className="cm-tab" onClick={() => onApplyAnswer(affineOut)}>套用</button>}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <label style={{ flex: 1, fontSize: 11 }}>
                      係數 a
                      <select
                        className="cm-input cm-mono"
                        value={affineA}
                        onChange={(e) => setAffineA(Number(e.target.value))}
                      >
                        {VALID_AFFINE_A.map((n) => (
                          <option key={n} value={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                    <label style={{ flex: 1, fontSize: 11 }}>
                      偏移 b (0–25)
                      <input
                        type="number"
                        min={0}
                        max={25}
                        className="cm-input cm-mono"
                        value={affineB}
                        onChange={(e) => setAffineB(Math.max(0, Math.min(25, Number(e.target.value) || 0)))}
                      />
                    </label>
                  </div>
                  <div className="cm-mono" style={{ fontSize: 14, color: 'var(--brass-bright)' }}>{affineOut || '—'}</div>
                </div>

                <div className="cm-geo-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, color: 'var(--muted)' }}>十六進位 XOR（單一 Byte 密鑰）</span>
                    {xorOut && <button className="cm-tab" onClick={() => onApplyAnswer(xorOut)}>套用</button>}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="cm-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>0x</span>
                    <input
                      className="cm-input cm-mono"
                      maxLength={2}
                      value={xorKeyHex}
                      onChange={(e) => setXorKeyHex(e.target.value.toUpperCase().replace(/[^0-9A-F]/g, ''))}
                      style={{ width: 72 }}
                    />
                    <span className="cm-mono" style={{ fontSize: 14, color: 'var(--brass-bright)', flex: 1 }}>
                      {xorOut || '—'}
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* 6. 幾何／方陣解算器（Tap Code / Columnar / Playfair / Bifid） */}
        {tab === 'geo' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Bifid 二分座標拆合解密 */}
            <div className="cm-geo-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--brass-bright)' }}>
                  比菲德二分方陣（Bifid · I/J 共用）
                </span>
                {bifidOut && (
                  <button className="cm-tab active" onClick={() => onApplyAnswer(bifidOut)}>
                    <Icon name="check" size={12} /> 套用
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="cm-input cm-mono"
                  style={{ flex: 1 }}
                  value={bifidKey}
                  onChange={(e) => setBifidKey(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                  placeholder="方陣密鑰（留空為標準方陣，如 RADAR）"
                />
              </div>
              <input
                className="cm-input cm-mono"
                value={bifidInput}
                onChange={(e) => setBifidInput(e.target.value.toUpperCase())}
                placeholder="待解比菲德密文"
              />
              <div className="cm-geo-output cm-mono">{bifidOut || '（等待比菲德密文）'}</div>
            </div>

            {/* Playfair 5×5 雙字母方陣解密 */}
            <div className="cm-geo-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--brass-bright)' }}>
                  普萊費爾 5×5 雙字替換（Playfair）
                </span>
                {playfairOut && (
                  <button className="cm-tab active" onClick={() => onApplyAnswer(playfairOut)}>
                    <Icon name="check" size={12} /> 套用
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <span style={{ fontSize: 11, color: 'var(--muted)', whiteSpace: 'nowrap' }}>密鑰：</span>
                <input
                  className="cm-input cm-mono"
                  value={pfKey}
                  onChange={(e) => setPfKey(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                  placeholder="例如 ORBIT"
                />
              </div>
              <div className="cm-tap-grid" aria-label="Playfair 5x5 方陣預覽">
                {playfairGrid.split('').map((ch, idx) => (
                  <span key={`${ch}-${idx}`} className="cm-tap-cell cm-mono" style={{ cursor: 'default', minHeight: 28 }}>
                    <strong>{ch === 'I' ? 'I/J' : ch}</strong>
                  </span>
                ))}
              </div>
              <input
                className="cm-input cm-mono"
                value={pfInput}
                onChange={(e) => setPfInput(e.target.value.toUpperCase())}
                placeholder="待解 Playfair 雙字母密文"
              />
              <div className="cm-geo-output cm-mono">{playfairOut || '（等待雙字母密文）'}</div>
            </div>

            {/* Columnar Transposition */}
            <div className="cm-geo-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--brass-bright)' }}>
                  欄換位解碼（Columnar Transposition）
                </span>
                {columnarOut && (
                  <button className="cm-tab active" onClick={() => onApplyAnswer(columnarOut)}>
                    <Icon name="check" size={12} /> 套用
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: 11, color: 'var(--muted)' }}>
                  欄序密鑰（字母）
                  <input
                    className="cm-input cm-mono"
                    style={{ marginTop: 4 }}
                    value={colKey}
                    onChange={(e) => setColKey(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                    placeholder="例如 STAR / SUN / WAR"
                  />
                </label>
                {colRanks.length > 0 && (
                  <div className="cm-key-ranks cm-mono">
                    {colRanks.map((item, idx) => (
                      <span key={`${item.ch}-${idx}`} className="cm-key-rank-pill">
                        <strong>{item.ch}</strong>
                        <span>{item.rank}</span>
                      </span>
                    ))}
                  </div>
                )}
                <label style={{ fontSize: 11, color: 'var(--muted)' }}>
                  待解密文
                  <input
                    className="cm-input cm-mono"
                    style={{ marginTop: 4 }}
                    value={colInput}
                    onChange={(e) => setColInput(e.target.value.toUpperCase())}
                    placeholder="自動載入本關密文，亦可手動編輯"
                  />
                </label>
              </div>
              <div className="cm-geo-output cm-mono">
                {columnarOut || '（輸入密文與密鑰以檢視還原結果）'}
              </div>
            </div>

            {/* Tap Code */}
            <div className="cm-geo-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--brass-bright)' }}>
                  5×5 敲擊碼（Tap Code · C/K 共用）
                </span>
                {tapCodeOut && (
                  <button className="cm-tab active" onClick={() => onApplyAnswer(tapCodeOut)}>
                    <Icon name="check" size={12} /> 套用
                  </button>
                )}
              </div>
              <input
                className="cm-input cm-mono"
                value={tapInput}
                onChange={(e) => setTapInput(e.target.value)}
                placeholder="輸入 1-5 座標對（如 3-5 4-2）或點號"
              />
              <div className="cm-geo-output cm-mono">
                {tapCodeOut || '（等待有效敲擊座標 1–5）'}
              </div>
              <div className="cm-tap-grid" aria-label="5x5 敲擊碼參考表">
                {TAP_CODE_ROWS.map((row, rIdx) =>
                  row.map((ch, cIdx) => (
                    <button
                      key={`${rIdx}-${cIdx}`}
                      type="button"
                      className="cm-tap-cell cm-mono"
                      title={`第 ${rIdx + 1} 列第 ${cIdx + 1} 欄：${ch === 'C' ? 'C/K' : ch}`}
                      onClick={() => {
                        sfx.click();
                        setTapInput((prev) => (prev.trim() ? `${prev.trim()} ${rIdx + 1}-${cIdx + 1}` : `${rIdx + 1}-${cIdx + 1}`));
                      }}
                    >
                      <span className="cm-tap-coord">{rIdx + 1},{cIdx + 1}</span>
                      <strong>{ch === 'C' ? 'C/K' : ch}</strong>
                    </button>
                  )),
                )}
              </div>
            </div>
          </div>
        )}

        {/* 7. 第 7 章：電傳與流密碼解算器（Autokey / Baudot 5-bit） */}
        {tab === 'stream' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="cm-geo-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#38d9a9' }}>
                  Autokey 自動密鑰滾動解算器
                </span>
                {autokeyOut && (
                  <button className="cm-tab active" onClick={() => onApplyAnswer(autokeyOut)}>
                    <Icon name="check" size={12} /> 套用
                  </button>
                )}
              </div>
              <label style={{ fontSize: 11, color: 'var(--muted)' }}>
                前導詞 Primer（密鑰流 = Primer + 已解出明文）
                <input
                  className="cm-input cm-mono"
                  style={{ marginTop: 4 }}
                  value={autokeyPrimer}
                  onChange={(e) => setAutokeyPrimer(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                  placeholder="例如 WIRE / PULSE / KEY"
                />
              </label>
              <label style={{ fontSize: 11, color: 'var(--muted)' }}>
                待解密文
                <input
                  className="cm-input cm-mono"
                  style={{ marginTop: 4 }}
                  value={autokeyInput}
                  onChange={(e) => setAutokeyInput(e.target.value.toUpperCase())}
                />
              </label>
              <div className="cm-geo-output cm-mono">{autokeyOut || '（輸入前導詞與密文）'}</div>
            </div>

            <div className="cm-geo-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#38d9a9' }}>
                  Baudot 五軌穿孔紙帶解碼（A=00001..Z=11010）
                </span>
                {baudotOut && (
                  <button className="cm-tab active" onClick={() => onApplyAnswer(baudotOut)}>
                    <Icon name="check" size={12} /> 套用
                  </button>
                )}
              </div>
              <input
                className="cm-input cm-mono"
                value={baudotInput}
                onChange={(e) => setBaudotInput(e.target.value)}
                placeholder="輸入 5 位二進位組，如 01000 01111 10100"
              />
              <div className="cm-geo-output cm-mono">{baudotOut || '（等待 5 位元二進位穿孔序列）'}</div>
            </div>
          </div>
        )}

        {/* 8. 第 8 章：矩陣與數論解算器（Nihilist / Hill 2×2 / RSA） */}
        {tab === 'quantum' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Nihilist */}
            <div className="cm-geo-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#c084fc' }}>
                  Nihilist 5×5 座標加法解算器
                </span>
                {nihilistOut && (
                  <button className="cm-tab active" onClick={() => onApplyAnswer(nihilistOut)}>
                    <Icon name="check" size={12} /> 套用
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <label style={{ flex: 1, fontSize: 11, color: 'var(--muted)' }}>
                  方陣密鑰（可留空）
                  <input
                    className="cm-input cm-mono"
                    style={{ marginTop: 3 }}
                    value={nihilistPolyKey}
                    onChange={(e) => setNihilistPolyKey(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                    placeholder="標準留空或 PRISM"
                  />
                </label>
                <label style={{ flex: 1, fontSize: 11, color: 'var(--muted)' }}>
                  加數密鑰
                  <input
                    className="cm-input cm-mono"
                    style={{ marginTop: 3 }}
                    value={nihilistAddKey}
                    onChange={(e) => setNihilistAddKey(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                    placeholder="KEY / RAY"
                  />
                </label>
              </div>
              <input
                className="cm-input cm-mono"
                value={nihilistInput}
                onChange={(e) => setNihilistInput(e.target.value)}
                placeholder="輸入雙位數加總密文（如 57 26 98）"
              />
              <div className="cm-geo-output cm-mono">{nihilistOut || '（等待數列座標和）'}</div>
            </div>

            {/* Hill 2×2 */}
            <div className="cm-geo-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#c084fc' }}>
                  Hill 2×2 線性矩陣逆運算器 (mod 26)
                </span>
                {hillOut && (
                  <button className="cm-tab active" onClick={() => onApplyAnswer(hillOut)}>
                    <Icon name="check" size={12} /> 套用
                  </button>
                )}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
                {(['K[0,0]', 'K[0,1]', 'K[1,0]', 'K[1,1]'] as const).map((lbl, idx) => (
                  <label key={lbl} style={{ fontSize: 10, color: 'var(--muted)' }}>
                    {lbl}
                    <input
                      type="number"
                      className="cm-input cm-mono"
                      value={hillMat[idx]}
                      onChange={(e) => {
                        const v = Number(e.target.value) || 0;
                        setHillMat((prev) => {
                          const copy: [number, number, number, number] = [...prev];
                          copy[idx] = v;
                          return copy;
                        });
                      }}
                    />
                  </label>
                ))}
              </div>
              <div className="cm-mono" style={{ fontSize: 11, color: hillInv ? '#8ce99a' : 'var(--danger)' }}>
                {hillInv
                  ? `K⁻¹ (mod 26) = [[${hillInv[0]}, ${hillInv[1]}], [${hillInv[2]}, ${hillInv[3]}]]`
                  : '行列式與 26 不互質，此矩陣不可逆！'}
              </div>
              <input
                className="cm-input cm-mono"
                value={hillInput}
                onChange={(e) => setHillInput(e.target.value.toUpperCase())}
                placeholder="輸入偶數長度英文字母密文"
              />
              <div className="cm-geo-output cm-mono">{hillOut || '（等待矩陣密文）'}</div>
            </div>

            {/* Toy RSA */}
            <div className="cm-geo-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#c084fc' }}>
                  RSA 非對稱模冪計算器（M = Cᵈ mod n）
                </span>
                {rsaOut && (
                  <button className="cm-tab active" onClick={() => onApplyAnswer(rsaOut)}>
                    <Icon name="check" size={12} /> 套用
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <label style={{ flex: 1, fontSize: 11, color: 'var(--muted)' }}>
                  私鑰 d
                  <input
                    type="number"
                    className="cm-input cm-mono"
                    value={rsaD}
                    onChange={(e) => setRsaD(Math.max(1, Number(e.target.value) || 1))}
                  />
                </label>
                <label style={{ flex: 1, fontSize: 11, color: 'var(--muted)' }}>
                  模數 n
                  <input
                    type="number"
                    className="cm-input cm-mono"
                    value={rsaN}
                    onChange={(e) => setRsaN(Math.max(2, Number(e.target.value) || 33))}
                  />
                </label>
              </div>
              <input
                className="cm-input cm-mono"
                value={rsaInput}
                onChange={(e) => setRsaInput(e.target.value)}
                placeholder="輸入模冪密文數列（如 08 21 08 27 29）"
              />
              <div className="cm-geo-output cm-mono">{rsaOut || '（等待數論密文）'}</div>
            </div>
          </div>
        )}

        {/* 8B. 第 9 章：全息光學／旋轉格柵／四方／ADFGX 解算器 */}
        {tab === 'optic' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Cardan Turning Grille */}
            <div className="cm-geo-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#22d3ee' }}>
                  卡丹 3×3 旋轉格柵模擬器
                </span>
                {grilleOut && (
                  <button className="cm-tab active" onClick={() => onApplyAnswer(grilleOut)}>
                    <Icon name="check" size={12} /> 套用
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontSize: 11, color: 'var(--muted)' }}>孔位預設：</span>
                {(
                  [
                    { label: '(1,1)&(2,3)', holes: [[0, 0], [1, 2]] as readonly [GrilleCoord, GrilleCoord] },
                    { label: '(1,3)&(2,1)', holes: [[0, 2], [1, 0]] as readonly [GrilleCoord, GrilleCoord] },
                    { label: '(1,1)&(1,2)', holes: [[0, 0], [0, 1]] as readonly [GrilleCoord, GrilleCoord] },
                  ]
                ).map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className={`cm-tab ${
                      grilleHoles[0][0] === preset.holes[0][0] &&
                      grilleHoles[0][1] === preset.holes[0][1] &&
                      grilleHoles[1][0] === preset.holes[1][0] &&
                      grilleHoles[1][1] === preset.holes[1][1]
                        ? 'active'
                        : ''
                    }`}
                    onClick={() => {
                      sfx.click();
                      setGrilleHoles(preset.holes);
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 44px)', gap: 5, justifyContent: 'center', margin: '4px 0' }}>
                {[0, 1, 2].map((r) =>
                  [0, 1, 2].map((c) => {
                    const isCenter = r === 1 && c === 1;
                    const isHole = grilleHoles.some(([hr, hc]) => hr === r && hc === c);
                    const cleanGrid = grilleInput.toUpperCase().replace(/[^A-Z0-9]/g, '');
                    const gridCh = isCenter ? 'AXIS' : (cleanGrid[r * 3 + c] ?? `${r + 1},${c + 1}`);
                    return (
                      <button
                        key={`${r}-${c}`}
                        type="button"
                        disabled={isCenter}
                        onClick={() => toggleGrilleCell(r, c)}
                        className="cm-tap-cell cm-mono"
                        style={{
                          minHeight: 40,
                          background: isCenter
                            ? 'rgba(217,164,65,0.16)'
                            : isHole
                              ? 'rgba(34,211,238,0.28)'
                              : undefined,
                          borderColor: isCenter ? '#d9a441' : isHole ? '#22d3ee' : undefined,
                          color: isCenter ? '#f5d27a' : isHole ? '#ecfeff' : 'var(--muted)',
                        }}
                      >
                        <strong>{gridCh}</strong>
                      </button>
                    );
                  }),
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: grilleValid ? '#67e8f9' : 'var(--danger)' }}>
                <span>{grilleValid ? '非重疊四轉軌道驗證通過' : '孔位旋轉重疊，請重選對偶孔'}</span>
                <span className="cm-mono">
                  {grilleSteps.map((p, idx) => `${idx * 90}°:[${p[0][0] + 1},${p[0][1] + 1}&${p[1][0] + 1},${p[1][1] + 1}]`).join(' ')}
                </span>
              </div>

              <input
                className="cm-input cm-mono"
                value={grilleInput}
                onChange={(e) => setGrilleInput(e.target.value.toUpperCase())}
                placeholder="輸入 3×3 九宮密文（如 HOL XGX RAM）"
              />
              <div className="cm-geo-output cm-mono">{grilleOut || '（等待 9 字元九宮密文）'}</div>
            </div>

            {/* Four-Square */}
            <div className="cm-geo-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#22d3ee' }}>
                  Four-Square 四方雙鑰折射解算器（I/J 共用）
                </span>
                {fourSquareOut && (
                  <button className="cm-tab active" onClick={() => onApplyAnswer(fourSquareOut)}>
                    <Icon name="check" size={12} /> 套用
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <label style={{ flex: 1, fontSize: 11, color: 'var(--muted)' }}>
                  右上密鑰 K1
                  <input
                    className="cm-input cm-mono"
                    style={{ marginTop: 3 }}
                    value={fsKey1}
                    onChange={(e) => setFsKey1(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                    placeholder="OPTIC / PRISM"
                  />
                </label>
                <label style={{ flex: 1, fontSize: 11, color: 'var(--muted)' }}>
                  左下密鑰 K2
                  <input
                    className="cm-input cm-mono"
                    style={{ marginTop: 3 }}
                    value={fsKey2}
                    onChange={(e) => setFsKey2(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                    placeholder="LASER / LIGHT"
                  />
                </label>
              </div>
              <input
                className="cm-input cm-mono"
                value={fsInput}
                onChange={(e) => setFsInput(e.target.value.toUpperCase())}
                placeholder="輸入偶數長度雙字母密文"
              />
              <div className="cm-geo-output cm-mono">{fourSquareOut || '（等待四方雙字母密文）'}</div>
            </div>

            {/* ADFGX */}
            <div className="cm-geo-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#22d3ee' }}>
                  ADFGX 雙階電報還原器
                </span>
                {adfgxOut && (
                  <button className="cm-tab active" onClick={() => onApplyAnswer(adfgxOut)}>
                    <Icon name="check" size={12} /> 套用
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <label style={{ flex: 1, fontSize: 11, color: 'var(--muted)' }}>
                  5×5 方陣密鑰
                  <input
                    className="cm-input cm-mono"
                    style={{ marginTop: 3 }}
                    value={adfgxPolyKey}
                    onChange={(e) => setAdfgxPolyKey(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                    placeholder="CROWN / VAULT"
                  />
                </label>
                <label style={{ flex: 1, fontSize: 11, color: 'var(--muted)' }}>
                  縱欄換位密鑰
                  <input
                    className="cm-input cm-mono"
                    style={{ marginTop: 3 }}
                    value={adfgxColKey}
                    onChange={(e) => setAdfgxColKey(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                    placeholder="RAY / WAR"
                  />
                </label>
              </div>
              <input
                className="cm-input cm-mono"
                value={adfgxInput}
                onChange={(e) => setAdfgxInput(e.target.value.toUpperCase())}
                placeholder="輸入僅含 A/D/F/G/X 之電報序列"
              />
              <div className="cm-geo-output cm-mono">{adfgxOut || '（等待 ADFGX 密文序列）'}</div>
            </div>
          </div>
        )}

        {/* 9. 複合解密流水線（Multi-Stage Pipeline） */}
        {tab === 'pipeline' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.5 }}>
              按「由外而內」解密順序串接最多 3 道演算法，每層即時輸出中間密文：
            </div>

            <label style={{ fontSize: 11, color: 'var(--muted)' }}>
              原始輸入密文
              <input
                className="cm-input cm-mono"
                style={{ marginTop: 3 }}
                value={pipeInput}
                onChange={(e) => setPipeInput(e.target.value)}
              />
            </label>

            {pipeStages.map((stage, idx) => {
              const meta = PIPELINE_OP_LABELS.find((m) => m.op === stage.op);
              const needsParam =
                stage.op !== 'none' &&
                stage.op !== 'rail2' &&
                stage.op !== 'rail3' &&
                stage.op !== 'atbash' &&
                stage.op !== 'tapcode' &&
                stage.op !== 'reverse';
              return (
                <div key={idx} className="cm-geo-card" style={{ padding: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--brass-bright)' }}>
                      第 {idx + 1} 階解密處理
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <select
                      className="cm-input"
                      style={{ flex: 1, minWidth: 150 }}
                      value={stage.op}
                      onChange={(e) => {
                        const op = e.target.value as PipelineOp;
                        setPipeStages((prev) => prev.map((s, sIdx) => (sIdx === idx ? { ...s, op } : s)));
                      }}
                    >
                      {PIPELINE_OP_LABELS.map((item) => (
                        <option key={item.op} value={item.op}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                    {needsParam && (
                      <input
                        className="cm-input cm-mono"
                        style={{ width: 128 }}
                        value={stage.param}
                        onChange={(e) => {
                          const param = e.target.value;
                          setPipeStages((prev) => prev.map((s, sIdx) => (sIdx === idx ? { ...s, param } : s)));
                        }}
                        placeholder={meta?.placeholder}
                      />
                    )}
                  </div>
                  <div className="cm-mono" style={{ fontSize: 12, color: 'var(--ivory)', marginTop: 4, wordBreak: 'break-all' }}>
                    輸出：{pipeResults[idx] || '—'}
                  </div>
                </div>
              );
            })}

            <div className="cm-geo-output cm-mono" style={{ fontSize: 16 }}>
              {pipeResults[2] || '—'}
            </div>
            {pipeResults[2] && (
              <button className="cm-btn primary" onClick={() => applyFromPipeline(pipeResults[2])}>
                <Icon name="check" size={15} /> 將流水線最終結果填入密碼機
              </button>
            )}
          </div>
        )}

        {/* 10. 夜班個人筆記 */}
        {tab === 'notes' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>
              本關專屬草稿筆記（自動儲存至瀏覽器）：
            </div>
            <textarea
              className="cm-textarea cm-mono"
              rows={10}
              value={note}
              onChange={(e) => onNoteChange(e.target.value)}
              placeholder="在此記下字母對應、位移推理或線索..."
            />
          </div>
        )}
      </div>
    </aside>
  );
}
