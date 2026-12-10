// 關卡資料驅動型別定義（對應 GDD v0.4 第六節）。

export type MachineKind = 'typewriter' | 'dial' | 'bricks' | 'keypad';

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
  | 'none';

export interface WallLine {
  /** 顯示文字；空白與標點保留作為排版。 */
  text: string;
  /** 需要標示斜體／高亮的字母在 text 中的索引。 */
  italic: number[];
}

export interface ToolWallSpec {
  kind: ToolWallKind;
  title: string;
  /** 工具牆所需資料（候選列表、頻率資料、替換表等）。 */
  data?: unknown;
}

export interface PuzzleLevel {
  /** 編號，例如 '1-1'。 */
  id: string;
  chapter: number;
  /** 場景內小關標題（銘牌）。 */
  title: string;
  /** 題目牆內容。 */
  wall: WallLine[];
  /** 密文（若有）。 */
  ciphertext?: string;
  /** 機器類型。 */
  machine: MachineKind;
  input: InputKind;
  /** 答案（已正規化的大寫形式）。 */
  answer: string;
  /** 答案格式提示（顯示在機器字槽旁的實體銘牌）。 */
  answerLabel: string;
  toolWall?: ToolWallSpec;
  /** 關卡專用參數（位移量、替換表、候選項等）。 */
  payload?: Record<string, unknown>;
}

export interface ChapterDef {
  index: number;
  name: string;
  subtitle: string;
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
