// 關卡資料驅動型別定義（v2.0.0 Grand Royal Curator & Quantum Horology Edition）。

export type MachineKind =
  | 'typewriter'
  | 'dial'
  | 'bricks'
  | 'rotor'
  | 'vault'
  | 'observatory'
  | 'teletype'
  | 'quantum'
  | 'hologram';

export type InputKind = 'text' | 'number' | 'toggle' | 'choice';

export type ToolWallKind =
  | 'morse'
  | 'brute26'
  | 'frequency'
  | 'shiftWheel'
  | 'substitution'
  | 'commonWords'
  | 'bigram'
  | 'keywordTable'
  | 'atbash'
  | 'railFence'
  | 'polybius'
  | 'vigenere'
  | 'rotor'
  | 'a1z26'
  | 'baconian'
  | 'affine'
  | 'xor'
  | 'composite'
  | 'columnar'
  | 'tapcode'
  | 'playfair'
  | 'bifid'
  | 'autokey'
  | 'baudot'
  | 'hill'
  | 'nihilist'
  | 'rsa'
  | 'grille'
  | 'fourSquare'
  | 'adfgx'
  | 'none';

export type WallTheme =
  | 'newspaper'
  | 'morseBorder'
  | 'redCircles'
  | 'stone'
  | 'parchment'
  | 'blueprint'
  | 'vaultGold'
  | 'observatoryBlue'
  | 'teletypeGreen'
  | 'quantumViolet'
  | 'hologramCyan';

export interface WallLine {
  /** 顯示文字；空白與標點保留作為排版。 */
  text: string;
  /** 需要標示斜體／高亮的字母在 text 中的索引。 */
  italic: number[];
  /** 可選：假線索紅圈標記索引（供 1-6 紅圈誤導使用）。 */
  redCircle?: number[];
}

export interface ToolWallSpec {
  kind: ToolWallKind;
  title: string;
  /** 工具牆所需資料（候選列表、頻率資料、部分提示等）。 */
  data?: unknown;
}

export interface PuzzleLevel {
  /** 編號，例如 '1-1'。 */
  id: string;
  chapter: number;
  /** 場景內小關標題（銘牌）。 */
  title: string;
  /** 題目牆主題樣式。 */
  wallTheme?: WallTheme;
  /** 題目牆內容。 */
  wall: WallLine[];
  /** 密文（若有，供工具牆統計與互動工作台載入）。 */
  ciphertext?: string;
  /** 機器類型。 */
  machine: MachineKind;
  input: InputKind;
  /** 答案（已正規化的大寫形式）。 */
  answer: string;
  /** 答案格式提示（顯示在機器字槽旁的實體銘牌）。 */
  answerLabel: string;
  /** 三階漸進提示：[方法提示, 結構線索, 局部揭示]。 */
  hints: [string, string, string];
  toolWall?: ToolWallSpec;
  /** 通關解鎖的典藏條目 ID。 */
  codexUnlockId?: string;
  /** 關卡專用參數（位移量、替換表、關鍵字、摩斯單詞等）。 */
  payload?: Record<string, unknown>;
}

export interface ChapterDef {
  index: number;
  name: string;
  subtitle: string;
  era: string;
  /** 場景主題色：牆面、地板、光線。 */
  palette: {
    wall: number;
    floor: number;
    accent: number;
    fog: number;
    light: number;
  };
  machine: MachineKind;
  levels: PuzzleLevel[];
}

export interface GameSettings {
  sensitivity: number;
  fov: number;
  quality: 'high' | 'balanced' | 'low';
  /** 偵測到持續低幀率時自動降一級畫質。 */
  autoQuality: boolean;
  reducedMotion: boolean;
  highContrast: boolean;
  largeText: boolean;
  sfxVolume: number;
  ambientVolume: number;
  muted: boolean;
}

export interface LevelRecord {
  answer: string;
  stars: number; // 1..3
  bestTimeSec: number;
  hintsUsed: number;
  attempts: number;
  solvedAt: number;
}

export interface CodexEntry {
  id: string;
  chapter: number;
  era: string;
  title: string;
  subtitle: string;
  summary: string;
  mechanism: string;
  historicalNote: string;
  unlockByLevel?: string;
}

export type AchievementCategory = 'chapter' | 'mastery' | 'explorer' | 'challenge';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  category: AchievementCategory;
  icon: string;
}

export type ChallengeAlgo =
  | 'caesar'
  | 'atbash'
  | 'railFence'
  | 'vigenere'
  | 'morse'
  | 'keyword'
  | 'a1z26'
  | 'baconian'
  | 'affine'
  | 'columnar'
  | 'tapcode'
  | 'xor'
  | 'bifid'
  | 'autokey'
  | 'baudot'
  | 'nihilist'
  | 'grille'
  | 'fourSquare'
  | 'adfgx';

export interface ChallengePuzzle {
  id: string;
  algo: ChallengeAlgo;
  algoName: string;
  difficulty: 'easy' | 'medium' | 'hard';
  prompt: string;
  ciphertext: string;
  clue: string;
  answer: string;
  hint: string;
}

export type WorkshopAlgo =
  | 'caesar'
  | 'atbash'
  | 'vigenere'
  | 'railFence'
  | 'columnar'
  | 'playfair'
  | 'bifid'
  | 'autokey'
  | 'fourSquare'
  | 'adfgx'
  | 'grille'
  | 'morse';

export interface WorkshopPuzzleSpec {
  id?: string;
  title: string;
  algo: WorkshopAlgo;
  answer: string;
  keyA?: string;
  keyB?: string;
  numParam?: number;
  prompt: string;
  hint?: string;
  author?: string;
}

