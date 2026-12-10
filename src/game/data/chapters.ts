import {
  caesarEncrypt,
  substitutionEncrypt,
  substitutionPermutation,
  keywordTable,
  bruteForceCaesar,
} from '../crypto/cipher';
import type { ChapterDef, PuzzleLevel } from '../types';

// 大關一：藏（隱藏與誤導）
const chapter1: ChapterDef = {
  index: 1,
  name: '藏',
  subtitle: '隱藏與誤導 · 印刷廠排版室',
  palette: { wall: 0x3a2f24, floor: 0x241d16, accent: 0xd9a441, fog: 0x1a140e, light: 0xffd28a },
  machine: 'typewriter',
  levels: [
    {
      id: '1-1',
      chapter: 1,
      title: '斜體字母',
      machine: 'typewriter',
      input: 'text',
      answer: 'CIPHER',
      answerLabel: '6 字母單詞',
      wall: [
        { text: 'Circles of ink stain the old desk.', italic: [0] },
        { text: 'Ink spreads across the wet paper.', italic: [0] },
        { text: 'Press the lever to release the platen.', italic: [0] },
        { text: 'Heavy type clatters through the night.', italic: [0] },
        { text: 'Every sheet carries a hidden mark.', italic: [0] },
        { text: 'Ribbons of dye fade by noon.', italic: [0] },
      ],
    },
    {
      id: '1-2',
      chapter: 1,
      title: '藏頭詩',
      machine: 'typewriter',
      input: 'text',
      answer: 'PATTERN',
      answerLabel: '7 字母單詞',
      wall: [
        { text: 'Paper folds along the crease.', italic: [0] },
        { text: 'Arrows point to the margin.', italic: [0] },
        { text: 'Tall columns line the press.', italic: [0] },
        { text: 'The foreman checks each line.', italic: [0] },
        { text: 'Engraved seals mark the dispatch.', italic: [0] },
        { text: 'Rusted hinges groan slowly.', italic: [0] },
        { text: 'Notes are pinned beneath the sheet.', italic: [0] },
      ],
    },
    {
      id: '1-3',
      chapter: 1,
      title: '藏尾字',
      machine: 'typewriter',
      input: 'text',
      answer: 'MESSAGE',
      answerLabel: '7 字母單詞',
      wall: [
        { text: 'The dispatch comes from him.', italic: [25] },
        { text: 'The messenger waits here.', italic: [24] },
        { text: 'Beneath the pressed leaves.', italic: [24] },
        { text: 'The ink never lessens.', italic: [21] },
        { text: 'A narrow paper panorama.', italic: [23] },
        { text: 'He reads every dog-eared page.', italic: [27] },
        { text: 'The seal is on the envelope.', italic: [27] },
      ],
    },
    {
      id: '1-4',
      chapter: 1,
      title: '異常字距',
      machine: 'typewriter',
      input: 'text',
      answer: 'LETTER',
      answerLabel: '6 字母單詞',
      wall: [
        { text: 'Leave  every  token  to  reveal  the  encoded  reply.', italic: [0, 8, 16, 23, 31, 40] },
      ],
    },
    {
      id: '1-5',
      chapter: 1,
      title: '邊框摩斯',
      machine: 'typewriter',
      input: 'text',
      answer: 'RADIO',
      answerLabel: '5 字母單詞',
      toolWall: { kind: 'morse', title: '摩斯電碼銅版' },
      wall: [
        { text: '（報紙四邊裝飾邊框由短線與長線組成）', italic: [] },
      ],
    },
    {
      id: '1-6',
      chapter: 1,
      title: '紅圈誤導',
      machine: 'typewriter',
      input: 'text',
      answer: 'SECRET',
      answerLabel: '6 字母單詞',
      wall: [
        { text: '紅筆圈出的三個字母只是假線索。', italic: [] },
        { text: '頁邊小字：s e c r e t 藏在角落。', italic: [10, 12, 14, 16, 18, 20] },
      ],
    },
    {
      id: '1-7',
      chapter: 1,
      title: '複合排版',
      machine: 'typewriter',
      input: 'text',
      answer: 'HIDDENCODE',
      answerLabel: '兩詞短語',
      wall: [
        { text: 'Hidden lines run beneath the headlines.', italic: [0] },
        { text: 'Ink drops drift down the column.', italic: [0] },
        { text: 'Dated slips mark the margin.', italic: [0] },
        { text: 'Dark recesses hold the code.', italic: [0] },
        { text: 'Every clue hides in plain sight.', italic: [0] },
        { text: 'Note the spaced letters below.', italic: [0] },
      ],
    },
  ],
};

// 大關二：移（凱薩位移）
const legionShift = 11;
const chapter2: ChapterDef = {
  index: 2,
  name: '移',
  subtitle: '位移密碼 · 古羅馬營房碑廊',
  palette: { wall: 0x4a4038, floor: 0x2e2a26, accent: 0xc9a15a, fog: 0x10131a, light: 0xdfe8ff },
  machine: 'dial',
  levels: [
    {
      id: '2-1',
      chapter: 2,
      title: '已知位移',
      machine: 'dial',
      input: 'text',
      answer: 'BRONZE',
      answerLabel: '6 字母單詞',
      ciphertext: caesarEncrypt('BRONZE', 3),
      payload: { shift: 3 },
      wall: [
        { text: '旗幟繡有羅馬數字 III。', italic: [] },
        { text: caesarEncrypt('BRONZE', 3), italic: [] },
      ],
    },
    {
      id: '2-2',
      chapter: 2,
      title: '二十六行窮舉',
      machine: 'dial',
      input: 'text',
      answer: 'LEGION',
      answerLabel: '明文單詞',
      ciphertext: caesarEncrypt('LEGION', legionShift),
      toolWall: { kind: 'brute26', title: '26 行窮舉滑動板', data: bruteForceCaesar(caesarEncrypt('LEGION', legionShift)) },
      payload: { shift: legionShift },
      wall: [
        { text: caesarEncrypt('LEGION', legionShift), italic: [] },
      ],
    },
    {
      id: '2-3',
      chapter: 2,
      title: '往後十三',
      machine: 'dial',
      input: 'text',
      answer: 'SHIELD',
      answerLabel: '6 字母單詞',
      ciphertext: caesarEncrypt('SHIELD', 13),
      payload: { shift: 13 },
      wall: [
        { text: '牆角刻著「往後十三」。', italic: [] },
        { text: caesarEncrypt('SHIELD', 13), italic: [] },
      ],
    },
    {
      id: '2-4',
      chapter: 2,
      title: '頻率定位移',
      machine: 'dial',
      input: 'text',
      answer: 'VICTORY',
      answerLabel: '金框標註單詞',
      toolWall: { kind: 'frequency', title: '實體字母頻率柱' },
      payload: { shift: 7, target: 'VICTORY' },
      ciphertext: caesarEncrypt(
        'THE LEGION MARCHES AT DAWN AND CARRIES THE EAGLE TOWARD THE HILLS WHERE THE VICTORY IS WAITING',
        7,
      ),
      wall: [
        { text: '（長碑文，末詞金框標註）', italic: [] },
        { text: caesarEncrypt('THE LEGION MARCHES AT DAWN AND CARRIES THE EAGLE TOWARD THE HILLS WHERE THE VICTORY IS WAITING', 7), italic: [] },
      ],
    },
    {
      id: '2-5',
      chapter: 2,
      title: '漸進位移',
      machine: 'dial',
      input: 'text',
      answer: 'STAIRS',
      answerLabel: '6 字母單詞',
      toolWall: { kind: 'shiftWheel', title: '遞增位移計算輪' },
      payload: { progressive: true },
      ciphertext: 'VSFOMX',
      wall: [
        { text: '下方刻有 I, II, III 階梯刻度。', italic: [] },
        { text: 'VSFOMX', italic: [] },
      ],
    },
    {
      id: '2-6',
      chapter: 2,
      title: '雙位移',
      machine: 'dial',
      input: 'text',
      answer: 'SWORDSHIELD',
      answerLabel: '兩詞短語',
      toolWall: { kind: 'frequency', title: '雙組字母頻率柱' },
      payload: { shifts: [5, 9] },
      ciphertext: `${caesarEncrypt('SWORD', 5)} ${caesarEncrypt('SHIELD', 9)}`,
      wall: [
        { text: caesarEncrypt('SWORD', 5), italic: [] },
        { text: caesarEncrypt('SHIELD', 9), italic: [] },
      ],
    },
    {
      id: '2-7',
      chapter: 2,
      title: '複合碑牆',
      machine: 'dial',
      input: 'text',
      answer: 'FORUM',
      answerLabel: '下段金框單詞',
      toolWall: { kind: 'brute26', title: '頻率柱＋窮舉板', data: bruteForceCaesar(caesarEncrypt('FORUM', 4)) },
      payload: { shift: 4 },
      ciphertext: caesarEncrypt('FORUM', 4),
      wall: [
        { text: `上段：${caesarEncrypt('CAMP', 4)}　下段：${caesarEncrypt('FORUM', 4)}`, italic: [] },
      ],
    },
  ],
};

// 大關三：換（單表替換）
const map31 = substitutionPermutation(11);
const map32 = substitutionPermutation(23);
const map33 = substitutionPermutation(37);
const map34 = substitutionPermutation(41);
const map35 = keywordTable('CIPHER');
const map36 = substitutionPermutation(59);
const map37 = substitutionPermutation(71);

const partialPairs = Object.entries(map31).slice(0, 6);

const chapter3: ChapterDef = {
  index: 3,
  name: '換',
  subtitle: '單表替換 · 修道院抄經室',
  palette: { wall: 0x2e3326, floor: 0x1c2018, accent: 0xb9a05a, fog: 0x0e120c, light: 0xffe6b0 },
  machine: 'bricks',
  levels: [
    {
      id: '3-1',
      chapter: 3,
      title: '部分對應表',
      machine: 'bricks',
      input: 'text',
      answer: 'PRAYER',
      answerLabel: '英文短語',
      ciphertext: substitutionEncrypt('PRAYER', map31),
      payload: { map: map31, partial: partialPairs },
      wall: [
        { text: '蠟封貼著六組已知明密對應。', italic: [] },
        { text: substitutionEncrypt('PRAYER', map31), italic: [] },
      ],
    },
    {
      id: '3-2',
      chapter: 3,
      title: '頻率定位 E',
      machine: 'bricks',
      input: 'text',
      answer: 'VELVET',
      answerLabel: '紅線標註單詞',
      toolWall: { kind: 'substitution', title: '即時連動替換板＋頻率柱', data: { map: map32 } },
      ciphertext: substitutionEncrypt('VELVET', map32),
      payload: { map: map32 },
      wall: [
        { text: substitutionEncrypt('VELVET', map32), italic: [] },
      ],
    },
    {
      id: '3-3',
      chapter: 3,
      title: '常見字猜測',
      machine: 'bricks',
      input: 'text',
      answer: 'CHAPTER',
      answerLabel: '目標兩詞短語',
      toolWall: { kind: 'commonWords', title: '即時替換板＋常見字木牌', data: { map: map33 } },
      ciphertext: substitutionEncrypt('CHAPTER', map33),
      payload: { map: map33 },
      wall: [
        { text: substitutionEncrypt('CHAPTER', map33), italic: [] },
      ],
    },
    {
      id: '3-4',
      chapter: 3,
      title: '雙字母組合',
      machine: 'bricks',
      input: 'text',
      answer: 'SCRIPT',
      answerLabel: '紅線標註單詞',
      toolWall: { kind: 'bigram', title: '即時替換板＋雙字母統計板', data: { map: map34 } },
      ciphertext: substitutionEncrypt('SCRIPT', map34),
      payload: { map: map34 },
      wall: [
        { text: substitutionEncrypt('SCRIPT', map34), italic: [] },
      ],
    },
    {
      id: '3-5',
      chapter: 3,
      title: '關鍵字建表',
      machine: 'bricks',
      input: 'text',
      answer: 'LIBRARY',
      answerLabel: '目標英文單詞',
      toolWall: { kind: 'keywordTable', title: '關鍵字滑軌建表器', data: { map: map35, keyword: 'CIPHER' } },
      ciphertext: substitutionEncrypt('LIBRARY', map35),
      payload: { map: map35, keyword: 'CIPHER' },
      wall: [
        { text: '火漆章印有關鍵字 CIPHER。', italic: [] },
        { text: substitutionEncrypt('LIBRARY', map35), italic: [] },
      ],
    },
    {
      id: '3-6',
      chapter: 3,
      title: '完整破譯',
      machine: 'bricks',
      input: 'text',
      answer: 'OPENTHETOMB',
      answerLabel: '2–3 詞通關口令',
      toolWall: { kind: 'substitution', title: '全套即時連動破譯台', data: { map: map36 } },
      ciphertext: substitutionEncrypt('OPEN THE TOMB', map36),
      payload: { map: map36 },
      wall: [
        { text: substitutionEncrypt('OPEN THE TOMB', map36), italic: [] },
      ],
    },
    {
      id: '3-7',
      chapter: 3,
      title: '共用替換表',
      machine: 'bricks',
      input: 'text',
      answer: 'SCROLL',
      answerLabel: '下卷明文單詞',
      toolWall: { kind: 'substitution', title: '全套即時連動破譯台', data: { map: map37 } },
      ciphertext: substitutionEncrypt('SCROLL', map37),
      payload: { map: map37 },
      wall: [
        { text: '兩卷羊皮紙共用同一張替換表。', italic: [] },
        { text: substitutionEncrypt('SCROLL', map37), italic: [] },
      ],
    },
  ],
};

export const CHAPTERS: ChapterDef[] = [chapter1, chapter2, chapter3];

export function getChapter(index: number): ChapterDef {
  return CHAPTERS.find((c) => c.index === index) ?? CHAPTERS[0];
}
