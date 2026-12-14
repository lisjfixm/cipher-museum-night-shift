import { CHAPTER_6 } from './chapters_ch6';
import { CHAPTER_7, CHAPTER_8 } from './chapters_ch7_8';
import { CHAPTER_9 } from './chapters_ch9';
import {
  a1z26Encrypt,
  affineEncrypt,
  atbashTransform,
  baconianEncrypt,
  hexXorEncrypt,
  bruteForceCaesar,
  caesarEncrypt,
  encodeMorse,
  keywordTable,
  polybiusEncrypt,
  progressiveCaesarEncrypt,
  railFenceEncrypt,
  rotorStepEncrypt,
  substitutionEncrypt,
  substitutionPermutation,
  vigenereEncrypt,
} from '../crypto/cipher';
import type { ChapterDef, WallLine } from '../types';

/** 輔助函式：精準計算某行最後一個英文字母的索引，避免人工算錯偏移。 */
function lastLetterIndex(text: string): number {
  for (let i = text.length - 1; i >= 0; i -= 1) {
    if (/[A-Za-z]/.test(text[i])) return i;
  }
  return 0;
}

/** 輔助函式：找出子字串所有字母位置索引。 */
function findLettersIndices(text: string, sub: string): number[] {
  const start = text.indexOf(sub);
  if (start < 0) return [];
  const out: number[] = [];
  for (let i = 0; i < sub.length; i += 1) {
    if (/[A-Za-z]/.test(sub[i])) out.push(start + i);
  }
  return out;
}

/** 輔助函式：計算子字串在文本中出現位置加上偏移量後的精準索引。 */
function nthCharIndex(text: string, sub: string, offset = 0): number {
  const idx = text.indexOf(sub);
  if (idx < 0) throw new Error(`無法在 "${text}" 找到子字串 "${sub}"`);
  return idx + offset;
}

// ============================================================================
// 大關一：藏（隱藏與誤導 · 1920s 印刷廠排版室）
// ============================================================================
const line11A = 'Late shadows fall across the press.';
const line11B = 'Warm lamps gleam with amber fire.';
const line11C = 'Silent rollers wait upon the platen.';
const line11D = 'Every drawer holds a heavy leaden fount.';
const line11E = 'Check the margin notes before dawn.';
const line11F = 'Night couriers gather by the door.';

const line13 = [
  'The dispatch comes from him.',
  'The messenger waits here.',
  'Beneath the pressed leaves.',
  'The ink never lessens.',
  'A narrow paper panorama.',
  'He inspects the catalog.',
  'The seal is on the envelope.',
];
// 驗證 1-3 尾字：hi[m], her[e], leave[s], lessen[s], panoram[a], catalo[g], envelop[e] => MESSAGE!

const line16Decoy = 'URGENT: F I N D   T H E   D E C O Y   N O W.';

const chapter1: ChapterDef = {
  index: 1,
  name: '藏',
  subtitle: '隱藏與誤導 · 印刷廠排版室',
  era: '1924 · 活版印刷暗房',
  palette: { wall: 0x3b2f24, floor: 0x251d16, accent: 0xd9a441, fog: 0x16110c, light: 0xffd28a },
  machine: 'typewriter',
  levels: [
    {
      id: '1-1',
      chapter: 1,
      title: '斜體活字',
      wallTheme: 'newspaper',
      machine: 'typewriter',
      input: 'text',
      answer: 'CIPHER',
      answerLabel: '6 字母單詞',
      codexUnlockId: 'steganography',
      hints: [
        '觀察展示板上六行英文，每行句中都藏著一個特別標註為金色斜體的活字字母。',
        '金色斜體不再集中於行首，而是分散在每句詞彙內部，由上至下逐行收集這六個字母。',
        '前三行斜體字母依序為 c - i - p（取自 across、with、platen），繼續找出後面三行即可。',
      ],
      wall: [
        { text: line11A, italic: [nthCharIndex(line11A, 'across', 1)] },
        { text: line11B, italic: [nthCharIndex(line11B, 'with', 1)] },
        { text: line11C, italic: [nthCharIndex(line11C, 'platen', 0)] },
        { text: line11D, italic: [nthCharIndex(line11D, 'heavy', 0)] },
        { text: line11E, italic: [nthCharIndex(line11E, 'before', 1)] },
        { text: line11F, italic: [lastLetterIndex(line11F)] },
      ],
    },
    {
      id: '1-2',
      chapter: 1,
      title: '對角階梯',
      wallTheme: 'newspaper',
      machine: 'typewriter',
      input: 'text',
      answer: 'PATTERN',
      answerLabel: '7 字母單詞',
      codexUnlockId: 'acrostic',
      hints: [
        '這次沒有任何金色標記。校樣上的備註提示：沿「對角線」由左上往右下閱讀。',
        '第 1 行取第 1 個字母，第 2 行取第 2 個字母，第 3 行取第 3 個字母……依此類推，共七行。',
        '前四個字母依序為 P - A - T - T，繼續取第 5、6、7 行的對應字母即可。',
      ],
      wall: [
        { text: '（校樣備註：訊息沿對角階梯由左上向右下排列）', italic: [] },
        { text: 'Paper folds along the crease.', italic: [] },
        { text: 'Barrels stand near the door.', italic: [] },
        { text: 'Rotten crates lie by the hall.', italic: [] },
        { text: 'Mostly the ink is dry.', italic: [] },
        { text: 'Blades of steel cut the proofs.', italic: [] },
        { text: 'Lanterns flicker near the press.', italic: [] },
        { text: 'Printing stops at midnight.', italic: [] },
      ],
    },
    {
      id: '1-3',
      chapter: 1,
      title: '句尾暗印',
      wallTheme: 'newspaper',
      machine: 'typewriter',
      input: 'text',
      answer: 'MESSAGE',
      answerLabel: '7 字母單詞',
      hints: [
        '這次版面沒有高光提示，秘密藏在每一句句號（.）之前的「最後一個英文字母」。',
        '七行結尾字母依序為 him 的 m、here 的 e、leaves 的 s、lessens 的 s……',
        '將七個句尾字母依序串接，就是代表「訊息」的英文單詞（M E S S A G E）。',
      ],
      wall: [
        { text: '（排版暗記：勿看行首，檢視每句句號前最後一字）', italic: [] },
        ...line13.map((text): WallLine => ({ text, italic: [] })),
      ],
    },
    {
      id: '1-4',
      chapter: 1,
      title: '索引取詞',
      wallTheme: 'newspaper',
      machine: 'typewriter',
      input: 'text',
      answer: 'LETTER',
      answerLabel: '6 字母單詞',
      hints: [
        '頂部索引序列 [2] - [4] - [1] - [3] - [2] - [5] 指定每行應挑選第幾個英文單詞（由左數起，第 1 詞為 1）。',
        '依序取出：第 1 行第 2 詞 Lanterns(L)、第 2 行第 4 詞 echo(E)、第 3 行第 1 詞 Typesetters(T)……',
        '第 4～6 行依 [3]-[2]-[5] 取出 traces(T)、editors(E)、release(R)，拼出「信件」L E T T E R。',
      ],
      wall: [
        { text: '校對索引單：[2] - [4] - [1] - [3] - [2] - [5]（依序取各行第 N 詞首字）', italic: [] },
        { text: 'Press Lanterns flicker softly.', italic: [] },
        { text: 'Cold brass rollers echo.', italic: [] },
        { text: 'Typesetters lock every frame.', italic: [] },
        { text: 'Dark ink traces margins.', italic: [] },
        { text: 'Quiet editors inspect proofs.', italic: [] },
        { text: 'Check the galley before release.', italic: [] },
      ],
    },
    {
      id: '1-5',
      chapter: 1,
      title: '邊框摩斯',
      wallTheme: 'morseBorder',
      machine: 'typewriter',
      input: 'text',
      answer: 'RADIO',
      answerLabel: '5 字母單詞',
      codexUnlockId: 'morse_code',
      toolWall: { kind: 'morse', title: '摩斯電碼銅版' },
      payload: { morseWord: 'RADIO', morseCode: encodeMorse('RADIO') },
      hints: [
        '看看題目報紙四邊的金色邊框，它是由點（·）與劃（—）構成的摩斯電碼。',
        '對照左側工具牆的摩斯電碼銅版，五組電碼依序是 .-. / .- / -.. / .. / --- 。',
        '前兩個字母是 R (.-.) 與 A (.-)，後面三組拼出無線電的英文。',
      ],
      wall: [
        { text: 'MORNING CHRONICLE · NIGHT EDITION', italic: [] },
        { text: '邊框電碼：.-.   .-   -..   ..   ---', italic: [] },
        { text: '對照左側摩斯銅版或開啟工作台[Tab]聆聽電碼。', italic: [] },
      ],
    },
    {
      id: '1-6',
      chapter: 1,
      title: '紅圈誤導',
      wallTheme: 'redCircles',
      machine: 'typewriter',
      input: 'text',
      answer: 'SECRET',
      answerLabel: '6 字母單詞',
      hints: [
        '頂部紅筆圈出的字樣剛好拼出 DECOY（誘餌），專程用來分散注意力，別填入它！',
        '依照審稿批註指示，改看最末句每個以大寫字母開頭的英文單詞首字。',
        'Silent Editors Conceal Rare Evening Telegrams 六詞首字合為 S E C R E T。',
      ],
      wall: [
        { text: line16Decoy, italic: [], redCircle: findLettersIndices(line16Decoy, 'D E C O Y') },
        { text: '審稿批註：紅筆圈選處皆為誘餌（DECOY），真正口令藏於下句大寫詞首。', italic: [] },
        { text: 'Silent Editors Conceal Rare Evening Telegrams.', italic: [] },
      ],
    },
    {
      id: '1-7',
      chapter: 1,
      title: '複合排版',
      wallTheme: 'newspaper',
      machine: 'typewriter',
      input: 'text',
      answer: 'HIDDENCODE',
      answerLabel: '兩詞短語（10 字母）',
      codexUnlockId: 'null_cipher',
      hints: [
        '本關融合兩種無標記手法：前六行英文取每行首字母（藏頭），最末行再按索引 [1]-[3]-[2]-[4] 重排取詞首。',
        '前六行首字 H-I-D-D-E-N；末句 Carefully(1) draft(2) our(3) edition(4) 依 [1]-[3]-[2]-[4] 取 C-O-D-E。',
        '將兩組結果直接合併輸入（無須空格）：H I D D E N C O D E。',
      ],
      wall: [
        { text: '（總校樣：前六行取行首藏頭，末行依 [1]-[3]-[2]-[4] 取詞首）', italic: [] },
        { text: 'Hidden lines run beneath the headlines.', italic: [] },
        { text: 'Ink drops drift down the column.', italic: [] },
        { text: 'Dated slips mark the margin.', italic: [] },
        { text: 'Dark recesses hold the cipher.', italic: [] },
        { text: 'Every clue hides in plain sight.', italic: [] },
        { text: 'Night couriers guard the proof.', italic: [] },
        { text: 'Carefully draft our edition.', italic: [] },
      ],
    },
  ],
};

// ============================================================================
// 大關二：移（凱薩位移 · 古羅馬營房碑廊）
// ============================================================================
const legionShift = 11;
const passage24Plain =
  'THE LEGION MARCHES AT DAWN AND CARRIES THE EAGLE TOWARD THE HILLS WHERE VICTORY WAITS';
const passage24Cipher = caesarEncrypt(passage24Plain, 7);
const stairsCipher = progressiveCaesarEncrypt('STAIRS', 1, 1); // TVDMWY

const chapter2: ChapterDef = {
  index: 2,
  name: '移',
  subtitle: '位移密碼 · 古羅馬營房碑廊',
  era: '49 BC · 高盧軍團石碑廊',
  palette: { wall: 0x483f37, floor: 0x2c2824, accent: 0xc9a15a, fog: 0x10131a, light: 0xdfe8ff },
  machine: 'dial',
  levels: [
    {
      id: '2-1',
      chapter: 2,
      title: '已知位移',
      wallTheme: 'stone',
      machine: 'dial',
      input: 'text',
      answer: 'BRONZE',
      answerLabel: '6 字母單詞',
      codexUnlockId: 'caesar_cipher',
      ciphertext: caesarEncrypt('BRONZE', 3),
      payload: { shift: 3 },
      hints: [
        '旗幟上的羅馬數字 III 代表凱薩位移量為 3（密文由明文向後移 3 格）。',
        '將密文 E U R Q C H 每個字母往前退 3 格（E→B, U→R...）。',
        '前三個解密字母為 B R O，是一種古代青銅合金的英文名稱。',
      ],
      wall: [
        { text: '軍旗繡有羅馬數字 III（位移 +3）。', italic: [] },
        { text: caesarEncrypt('BRONZE', 3), italic: [] },
      ],
    },
    {
      id: '2-2',
      chapter: 2,
      title: '二十六行窮舉',
      wallTheme: 'stone',
      machine: 'dial',
      input: 'text',
      answer: 'LEGION',
      answerLabel: '6 字母單詞',
      ciphertext: caesarEncrypt('LEGION', legionShift),
      toolWall: { kind: 'brute26', title: '26 行窮舉滑動板', data: bruteForceCaesar(caesarEncrypt('LEGION', legionShift)) },
      payload: { shift: legionShift },
      hints: [
        '位移量未知時，凱薩密碼只有 26 種可能，可直接轉身看左側「26 行窮舉板」。',
        '在窮舉板或工作台[Tab]位移拉桿中，尋找唯一像真實英文單詞的那一行（位移 11）。',
        '位移 11 對應的單詞是古羅馬「軍團」的英文（L E G ...）。',
      ],
      wall: [
        { text: '石碑未標明位移量，請查閱左側窮舉板。', italic: [] },
        { text: caesarEncrypt('LEGION', legionShift), italic: [] },
      ],
    },
    {
      id: '2-3',
      chapter: 2,
      title: '往後十三',
      wallTheme: 'stone',
      machine: 'dial',
      input: 'text',
      answer: 'SHIELD',
      answerLabel: '6 字母單詞',
      codexUnlockId: 'rot13',
      ciphertext: caesarEncrypt('SHIELD', 13),
      payload: { shift: 13 },
      hints: [
        '「往後十三」即著名的 ROT13，因為英文字母有 26 個，往後與往前 13 格結果完全相同。',
        '把 F U V R Y Q 每個字母位移 13 格（F→S, U→H, V→I...）。',
        '答案為羅馬士兵防禦用的「盾牌」（S H I ...）。',
      ],
      wall: [
        { text: '牆角石刻：「往後十三（ROT13）」。', italic: [] },
        { text: caesarEncrypt('SHIELD', 13), italic: [] },
      ],
    },
    {
      id: '2-4',
      chapter: 2,
      title: '頻率定位移',
      wallTheme: 'stone',
      machine: 'dial',
      input: 'text',
      answer: 'VICTORY',
      answerLabel: '金框標註單詞（7 字母）',
      codexUnlockId: 'frequency_analysis',
      toolWall: { kind: 'frequency', title: '實體字母頻率柱' },
      payload: { shift: 7, target: 'VICTORY', targetCipher: caesarEncrypt('VICTORY', 7) },
      ciphertext: passage24Cipher,
      hints: [
        '觀察左側字母頻率柱，英文中最常出現的字母是 E；找出密文最高頻字母即可反推位移。',
        '這段碑文最高頻字母為 L（對應 E），L - E = 7，故整段碑文位移量為 +7。',
        '將目標密文單詞 CPJAVYF 往前退 7 格，得到「勝利」（V I C ...）。',
      ],
      wall: [
        { text: `目標單詞：${caesarEncrypt('VICTORY', 7)}（由下方長碑文頻率推算位移）`, italic: [] },
        { text: passage24Cipher, italic: [] },
      ],
    },
    {
      id: '2-5',
      chapter: 2,
      title: '漸進位移',
      wallTheme: 'stone',
      machine: 'dial',
      input: 'text',
      answer: 'STAIRS',
      answerLabel: '6 字母單詞',
      toolWall: { kind: 'shiftWheel', title: '遞增位移計算輪' },
      payload: { progressive: true, startShift: 1, step: 1 },
      ciphertext: stairsCipher,
      hints: [
        '階梯刻度 I, II, III 表示每個位置的位移依序遞增：第 1 字 +1，第 2 字 +2，第 3 字 +3……',
        '對密文 TVDMWY 逐位減去 1, 2, 3, 4, 5, 6：T-1=S, V-2=T, D-3=A……',
        '六個字母依序解出 S T A I R S（階梯）。',
      ],
      wall: [
        { text: '下方刻有 I, II, III, IV, V, VI 階梯遞增刻度。', italic: [] },
        { text: stairsCipher, italic: [] },
      ],
    },
    {
      id: '2-6',
      chapter: 2,
      title: '雙位移',
      wallTheme: 'stone',
      machine: 'dial',
      input: 'text',
      answer: 'SWORDSHIELD',
      answerLabel: '兩詞合併（11 字母）',
      toolWall: { kind: 'brute26', title: '上詞窮舉參照板', data: bruteForceCaesar(caesarEncrypt('SWORD', 5)) },
      payload: { shifts: [5, 9] },
      ciphertext: `${caesarEncrypt('SWORD', 5)} ${caesarEncrypt('SHIELD', 9)}`,
      hints: [
        '上下兩行銘文分別使用不同的位移量：上行位移 +5，下行位移 +9。',
        '上行 XBTWI 退 5 格為 SWORD；下行 BQRNUM 退 9 格為 SHIELD。',
        '將兩個單詞合併輸入：S W O R D S H I E L D。',
      ],
      wall: [
        { text: `上行（標記 V）：${caesarEncrypt('SWORD', 5)}`, italic: [] },
        { text: `下行（標記 IX）：${caesarEncrypt('SHIELD', 9)}`, italic: [] },
      ],
    },
    {
      id: '2-7',
      chapter: 2,
      title: '複合碑牆',
      wallTheme: 'stone',
      machine: 'dial',
      input: 'text',
      answer: 'FORUM',
      answerLabel: '下段目標單詞（5 字母）',
      toolWall: { kind: 'brute26', title: '26 行窮舉對照板', data: bruteForceCaesar(caesarEncrypt('FORUM', 4)) },
      payload: { shift: 4 },
      ciphertext: caesarEncrypt('FORUM', 4),
      hints: [
        '上下兩段共用同一個凱薩位移量；先看左側窮舉板找出唯一合理的拉丁／英文地名。',
        '位移量為 +4（上段 GEQT → CAMP）。',
        '下段 JSVYQ 往前退 4 格，即為羅馬廣場（F O R ...）。',
      ],
      wall: [
        { text: `上段營地：${caesarEncrypt('CAMP', 4)}`, italic: [] },
        { text: `下段目標：${caesarEncrypt('FORUM', 4)}`, italic: [] },
      ],
    },
  ],
};

// ============================================================================
// 大關三：換（單表替換 · 修道院抄經室）
// 徹底修復：每關附上完整手抄段落供頻率／常見字／雙字母分析，絕不洩漏整張答案表！
// ============================================================================
const map31 = substitutionPermutation(11);
const map32 = substitutionPermutation(23);
const map33 = substitutionPermutation(37);
const map34 = substitutionPermutation(41);
const map35 = keywordTable('CIPHER');
const map36 = substitutionPermutation(59);
const map37 = substitutionPermutation(71);

// 3-1 精準提供 PRAYER 所需字母（加上數個參考字），讓玩家能透過蠟封線索解出完整單詞
const partial31: [string, string][] = ['P', 'R', 'A', 'Y', 'E', 'S', 'T', 'N'].map((p) => [p, map31[p]]);

const p32Plain = 'THE MONK KEEPS THE VELVET ROBE BESIDE THE ETERNAL FLAME EVERY EVENING';
const p32Cipher = substitutionEncrypt(p32Plain, map32);
const p32Partial: [string, string][] = ['V', 'L', 'T', 'H', 'R', 'M'].map((p) => [p, map32[p]]);

const p33Plain = 'THE ABBEY AND THAT OLD CHAPTER HAVE KEPT THE BOOK FOR MANY YEARS';
const p33Cipher = substitutionEncrypt(p33Plain, map33);
const p33Partial: [string, string][] = ['C', 'P', 'R', 'B', 'K'].map((p) => [p, map33[p]]);

const p34Plain = 'THERE IN THE STONE ARCHIVE THE SCRIBE READS THE ANCIENT SCRIPT ON PARCHMENT';
const p34Cipher = substitutionEncrypt(p34Plain, map34);
const p34Partial: [string, string][] = ['S', 'C', 'P', 'I', 'T'].map((p) => [p, map34[p]]);

const p35Cipher = substitutionEncrypt('LIBRARY', map35);

const p36Plain = 'THE SECRET KEY TO OPEN THE TOMB RESTS UNDER THE NORTH STONE ALTAR';
const p36Cipher = substitutionEncrypt(p36Plain, map36);
const p36Partial: [string, string][] = ['O', 'P', 'N', 'M', 'B', 'T', 'H', 'E'].map((p) => [p, map36[p]]);

const p37UpperPlain = 'THE OLD CLOISTER KEEPS THE GOLDEN SCROLL';
const p37UpperCipher = substitutionEncrypt(p37UpperPlain, map37);
const p37TargetCipher = substitutionEncrypt('SCROLL', map37);
const p37Partial: [string, string][] = ['S', 'C', 'R', 'O', 'L', 'T', 'H', 'E'].map((p) => [p, map37[p]]);

const chapter3: ChapterDef = {
  index: 3,
  name: '換',
  subtitle: '單表替換 · 修道院抄經室',
  era: '1467 · 阿爾貝蒂抄經堂',
  palette: { wall: 0x2c3226, floor: 0x1a1f16, accent: 0xc2a85e, fog: 0x0d110b, light: 0xffe6b0 },
  machine: 'bricks',
  levels: [
    {
      id: '3-1',
      chapter: 3,
      title: '部分對應表',
      wallTheme: 'parchment',
      machine: 'bricks',
      input: 'text',
      answer: 'PRAYER',
      answerLabel: '6 字母英文單詞',
      codexUnlockId: 'monoalphabetic',
      ciphertext: substitutionEncrypt('PRAYER', map31),
      toolWall: { kind: 'substitution', title: '蠟封已知對應殘頁', data: { partial: partial31 } },
      payload: { map: map31, partial: partial31 },
      hints: [
        '單表替換中每個明文字母固定對應一個密文字母，請查看左側工具牆上的蠟封已知對應。',
        '注意「明文 → 密文」方向：若 P → X，則看到密文 X 要反查還原為 P。',
        '依序反查六個密文字母，即為修道院的「禱詞」（P R A ...）。',
      ],
      wall: [
        { text: '蠟封殘頁記有八組明密對應（見左側工具牆）。', italic: [] },
        { text: `待破譯密文：${substitutionEncrypt('PRAYER', map31)}`, italic: [] },
      ],
    },
    {
      id: '3-2',
      chapter: 3,
      title: '頻率定位 E',
      wallTheme: 'parchment',
      machine: 'bricks',
      input: 'text',
      answer: 'VELVET',
      answerLabel: '6 字母目標單詞',
      toolWall: { kind: 'frequency', title: '抄經室頻率統計＋線索', data: { partial: p32Partial } },
      ciphertext: p32Cipher,
      payload: { map: map32, partial: p32Partial, targetCipher: substitutionEncrypt('VELVET', map32) },
      hints: [
        '整段抄經密文中出現次數最多的字母對應英文的 E；搭配工作台[Tab]替換板快速驗證！',
        `目標密文為 ${substitutionEncrypt('VELVET', map32)}，其中第 2 與第 5 格是同一個最高頻字母 E。`,
        '結合已知線索 V、L、T，這件長袍的材質是「絲絨」（V E L ...）。',
      ],
      wall: [
        { text: `目標密文：${substitutionEncrypt('VELVET', map32)}（配合下方完整密文頻率破譯）`, italic: [] },
        { text: p32Cipher, italic: [] },
      ],
    },
    {
      id: '3-3',
      chapter: 3,
      title: '常見字猜測',
      wallTheme: 'parchment',
      machine: 'bricks',
      input: 'text',
      answer: 'CHAPTER',
      answerLabel: '7 字母目標單詞',
      toolWall: { kind: 'commonWords', title: '高頻常見字木牌＋殘片', data: { partial: p33Partial } },
      ciphertext: p33Cipher,
      payload: { map: map33, partial: p33Partial, targetCipher: substitutionEncrypt('CHAPTER', map33) },
      hints: [
        '先在長密文中找出反覆出現的三字母常見字 THE（開頭第一個詞），即可鎖定 T、H、E！',
        `再用 AND 與 THAT 補齊 A、N、D，套入目標密文 ${substitutionEncrypt('CHAPTER', map33)}。`,
        '答案是修道院典籍的「章節」（C H A P ...）。',
      ],
      wall: [
        { text: `目標密文：${substitutionEncrypt('CHAPTER', map33)}（利用 THE / AND / THAT 破譯）`, italic: [] },
        { text: p33Cipher, italic: [] },
      ],
    },
    {
      id: '3-4',
      chapter: 3,
      title: '雙字母組合',
      wallTheme: 'parchment',
      machine: 'bricks',
      input: 'text',
      answer: 'SCRIPT',
      answerLabel: '6 字母目標單詞',
      codexUnlockId: 'bigram_analysis',
      toolWall: { kind: 'bigram', title: '雙字母統計木板', data: { partial: p34Partial } },
      ciphertext: p34Cipher,
      payload: { map: map34, partial: p34Partial, targetCipher: substitutionEncrypt('SCRIPT', map34) },
      hints: [
        '英文中最常見的雙字母為 TH、HE、ER、IN、RE；對照左側雙字母統計板鎖定這幾個核心字母。',
        `目標密文為 ${substitutionEncrypt('SCRIPT', map34)}，可開啟工作台[Tab]輸入已知字母 S, C, P, I, T 並補上 R。`,
        '答案是修道院抄寫的「手稿／字體」（S C R ...）。',
      ],
      wall: [
        { text: `目標密文：${substitutionEncrypt('SCRIPT', map34)}（觀察 TH / HE / ER 雙字母）`, italic: [] },
        { text: p34Cipher, italic: [] },
      ],
    },
    {
      id: '3-5',
      chapter: 3,
      title: '關鍵字建表',
      wallTheme: 'parchment',
      machine: 'bricks',
      input: 'text',
      answer: 'LIBRARY',
      answerLabel: '7 字母英文單詞',
      codexUnlockId: 'keyword_cipher',
      toolWall: { kind: 'keywordTable', title: '關鍵字滑軌建表器', data: { keyword: 'CIPHER' } },
      ciphertext: p35Cipher,
      payload: { map: map35, keyword: 'CIPHER' },
      hints: [
        '關鍵字 CIPHER 置於密文字母表最前方，後面按順序補齊剩餘未出現的 A–Z 字母。',
        '對照左側工具牆的「明文 A–Z vs 密文 CIPHERABDFG...」，由下排密文反查上排明文。',
        '七個字母還原後是修道院收藏古籍之處（L I B ...）。',
      ],
      wall: [
        { text: '火漆章印有關鍵字：CIPHER（見左側建表器）。', italic: [] },
        { text: `待破譯密文：${p35Cipher}`, italic: [] },
      ],
    },
    {
      id: '3-6',
      chapter: 3,
      title: '完整破譯',
      wallTheme: 'parchment',
      machine: 'bricks',
      input: 'text',
      answer: 'OPENTHETOMB',
      answerLabel: '三詞通關口令（11 字母）',
      toolWall: { kind: 'substitution', title: '全套連動破譯台', data: { partial: p36Partial } },
      ciphertext: p36Cipher,
      payload: { map: map36, partial: p36Partial, targetCipher: substitutionEncrypt('OPEN THE TOMB', map36) },
      hints: [
        '開啟互動工作台[Tab]，利用工具牆上的已知對應字母直接還原整段密文。',
        `目標三詞密文為：${substitutionEncrypt('OPEN THE TOMB', map36)}。`,
        '合併輸入三個英文單詞（不需空格）：O P E N T H E T O M B。',
      ],
      wall: [
        { text: `目標口令：${substitutionEncrypt('OPEN THE TOMB', map36)}`, italic: [] },
        { text: p36Cipher, italic: [] },
      ],
    },
    {
      id: '3-7',
      chapter: 3,
      title: '共用替換表',
      wallTheme: 'parchment',
      machine: 'bricks',
      input: 'text',
      answer: 'SCROLL',
      answerLabel: '下卷目標單詞（6 字母）',
      toolWall: { kind: 'substitution', title: '雙卷對照破譯台', data: { partial: p37Partial } },
      ciphertext: p37UpperCipher,
      payload: { map: map37, partial: p37Partial, targetCipher: p37TargetCipher },
      hints: [
        '上下兩卷羊皮紙使用完全相同的單表替換規則，末兩字為重複雙字母（LL）。',
        `目標密文為 ${p37TargetCipher}，對照左側已知線索與工作台即可逐字還原。`,
        '答案是修道院珍藏的「卷軸」（S C R ...）。',
      ],
      wall: [
        { text: `上卷：${p37UpperCipher}`, italic: [] },
        { text: `下卷目標：${p37TargetCipher}`, italic: [] },
      ],
    },
  ],
};

// ============================================================================
// 大關四（NEW v1.1.0）：織（多表與轉輪密碼 · 鐘錶密室）
// ============================================================================
const c41Cipher = atbashTransform('MIRROR');
const c42Cipher = railFenceEncrypt('CLOCKWORK', 2); // C O K O K + L C W R => COKOKLCWR
const c43Cipher = polybiusEncrypt('VAULT'); // 51 11 45 31 44
const c44Cipher = vigenereEncrypt('PENDULUM', 'KEY');
const c45Cipher = vigenereEncrypt('NIGHTSHIFT', 'WATCH');
const c46Cipher = rotorStepEncrypt('COG', 3, 2, 1, 2);
const c47Cipher = rotorStepEncrypt('ENIGMA', 2, 1, 1, 2);

const chapter4: ChapterDef = {
  index: 4,
  name: '織',
  subtitle: '多表與轉輪 · 鐘錶機電密室',
  era: '1938 · 機電轉輪研究室',
  palette: { wall: 0x222a38, floor: 0x141922, accent: 0xd9a84e, fog: 0x0a0d14, light: 0xc8deff },
  machine: 'rotor',
  levels: [
    {
      id: '4-1',
      chapter: 4,
      title: '鏡像倒影',
      wallTheme: 'blueprint',
      machine: 'rotor',
      input: 'text',
      answer: 'MIRROR',
      answerLabel: '6 字母單詞',
      codexUnlockId: 'atbash',
      ciphertext: c41Cipher,
      toolWall: { kind: 'atbash', title: 'Atbash 鏡像字母盤' },
      payload: { algo: 'atbash' },
      hints: [
        'Atbash 密碼將字母表首尾完全對調：A↔Z、B↔Y、C↔X……',
        `對照左側鏡像字母盤，將 ${c41Cipher} 逐字映射到對側字母（N→M, R→I, I→R...）。`,
        '答案就是「鏡子」的英文單詞（M I R ...）。',
      ],
      wall: [
        { text: '藍圖註記：A ↔ Z 鏡像反射（Atbash Cipher）。', italic: [] },
        { text: `待破譯密文：${c41Cipher}`, italic: [] },
      ],
    },
    {
      id: '4-2',
      chapter: 4,
      title: '柵欄軌道',
      wallTheme: 'blueprint',
      machine: 'rotor',
      input: 'text',
      answer: 'CLOCKWORK',
      answerLabel: '9 字母單詞',
      codexUnlockId: 'rail_fence',
      ciphertext: c42Cipher,
      toolWall: { kind: 'railFence', title: '2 軌柵欄換位示意板', data: { rails: 2 } },
      payload: { algo: 'railFence', rails: 2 },
      hints: [
        '2 軌柵欄密碼不改變字母本身，而是把奇數位置放上軌、偶數位置放下軌再串接。',
        `將 9 字母密文 ${c42Cipher} 拆為上軌前 5 字（${c42Cipher.slice(0, 5)}）與下軌後 4 字（${c42Cipher.slice(5)}），交錯穿插讀出！`,
        '交錯讀出 C-L-O-C-K-W-O-R-K（發條機械）。',
      ],
      wall: [
        { text: '換位規則：2 軌柵欄密碼（Rail Fence · 2 Rails）。', italic: [] },
        { text: `待破譯密文：${c42Cipher}`, italic: [] },
      ],
    },
    {
      id: '4-3',
      chapter: 4,
      title: '波利比奧斯方陣',
      wallTheme: 'blueprint',
      machine: 'rotor',
      input: 'text',
      answer: 'VAULT',
      answerLabel: '5 字母單詞',
      codexUnlockId: 'polybius',
      ciphertext: c43Cipher,
      toolWall: { kind: 'polybius', title: '5×5 波利比奧斯棋盤' },
      payload: { algo: 'polybius' },
      hints: [
        '每組兩位數字代表棋盤中的「列（橫排）＋欄（直排）」，例如 11 = A、12 = B。',
        '依序查閱左側 5×5 棋盤：51→V、11→A、45→U、31→L、44→T。',
        '答案是博物館深處的「金庫／密室」（V A U ...）。',
      ],
      wall: [
        { text: '座標格式：第一位為列（Row），第二位為欄（Col）。', italic: [] },
        { text: `座標密文：${c43Cipher}`, italic: [] },
      ],
    },
    {
      id: '4-4',
      chapter: 4,
      title: '維吉尼亞短鑰',
      wallTheme: 'blueprint',
      machine: 'rotor',
      input: 'text',
      answer: 'PENDULUM',
      answerLabel: '8 字母單詞',
      codexUnlockId: 'vigenere',
      ciphertext: c44Cipher,
      toolWall: { kind: 'vigenere', title: '維吉尼亞多表方陣', data: { key: 'KEY' } },
      payload: { algo: 'vigenere', key: 'KEY' },
      hints: [
        '維吉尼亞密碼循環使用密鑰 KEY（位移值 K=10, E=4, Y=24）加密每個位置的字母。',
        '可開啟工作台[Tab]的維吉尼亞工具，輸入密鑰 KEY 即可即時還原密文！',
        '答案是老式座鐘擺動的「鐘擺」（P E N D ...）。',
      ],
      wall: [
        { text: '多表密鑰（Key）：KEY', italic: [] },
        { text: `待破譯密文：${c44Cipher}`, italic: [] },
      ],
    },
    {
      id: '4-5',
      chapter: 4,
      title: '維吉尼亞雙詞',
      wallTheme: 'blueprint',
      machine: 'rotor',
      input: 'text',
      answer: 'NIGHTSHIFT',
      answerLabel: '兩詞合併（10 字母）',
      ciphertext: c45Cipher,
      toolWall: { kind: 'vigenere', title: '維吉尼亞多表方陣', data: { key: 'WATCH' } },
      payload: { algo: 'vigenere', key: 'WATCH' },
      hints: [
        '使用五字母密鑰 WATCH 循環解密十個密文字母（W=22, A=0, T=19, C=2, H=7）。',
        '打開工作台[Tab]維吉尼亞解算器，填入密鑰 WATCH 觀察解密結果。',
        '這正是你今晚的身份：N I G H T S H I F T（夜班）。',
      ],
      wall: [
        { text: '懷錶背面刻著密鑰（Key）：WATCH', italic: [] },
        { text: `待破譯密文：${c45Cipher}`, italic: [] },
      ],
    },
    {
      id: '4-6',
      chapter: 4,
      title: '雙重位移轉輪',
      wallTheme: 'blueprint',
      machine: 'rotor',
      input: 'text',
      answer: 'COG',
      answerLabel: '3 字母單詞',
      codexUnlockId: 'enigma_rotor',
      ciphertext: c46Cipher,
      toolWall: { kind: 'rotor', title: '雙轉輪步進校準圖', data: { r1: 3, r2: 2, step1: 1, step2: 2 } },
      payload: { algo: 'rotor', r1: 3, r2: 2, step1: 1, step2: 2 },
      hints: [
        '雙轉輪總位移 = 轉輪 I + 轉輪 II；起始為 3 + 2 = 5，每輸入一字轉輪 I 加 1，每兩字轉輪 II 加 2。',
        '三個位置的總位移依序為：第 1 字 +5、第 2 字 +6、第 3 字 +9（3+2, 4+2, 5+4）。',
        `將密文 ${c46Cipher} 依序減去 5, 6, 9，得到「齒輪」（C O G）。`,
      ],
      wall: [
        { text: '轉輪初始設定：R1 = 3（每字 +1）｜R2 = 2（每兩字 +2）', italic: [] },
        { text: `待破譯密文：${c46Cipher}`, italic: [] },
      ],
    },
    {
      id: '4-7',
      chapter: 4,
      title: '恩尼格瑪終極密令',
      wallTheme: 'blueprint',
      machine: 'rotor',
      input: 'text',
      answer: 'ENIGMA',
      answerLabel: '6 字母終極口令',
      ciphertext: c47Cipher,
      toolWall: { kind: 'rotor', title: '恩尼格瑪雙轉輪步進表', data: { r1: 2, r2: 1, step1: 1, step2: 2 } },
      payload: { algo: 'rotor', r1: 2, r2: 1, step1: 1, step2: 2 },
      hints: [
        '與上一關相同的雙轉輪步進機制：初始 R1=2、R2=1，每字 R1+1，每兩字 R2+2。',
        '六個位置的總位移為：3, 4, 7, 8, 11, 12；可用工作台[Tab]轉輪解算器一鍵驗證！',
        '六字密令正是歷史上最著名的轉輪密碼機之名（E N I ...）。',
      ],
      wall: [
        { text: '最終金庫轉輪設定：R1 = 2（+1/字）｜R2 = 1（+2/雙字）', italic: [] },
        { text: `終極密文：${c47Cipher}`, italic: [] },
      ],
    },
  ],
};


// ============================================================================
// 大關五（NEW v1.2.0）：鑰（算術與複合密碼 · 1945 地下黃金總庫）
// ============================================================================
const c51Cipher = a1z26Encrypt('VAULT');
const c52Cipher = baconianEncrypt('KEYED');
const c53Cipher = affineEncrypt('CLOCK', 5, 8);
const c54Cipher = hexXorEncrypt('NIGHT', 0x20);
const c55Cipher = caesarEncrypt(atbashTransform('MASTER'), 5);
const c56Cipher = railFenceEncrypt(vigenereEncrypt('ARCHIVE', 'KEY'), 2);
const c57Cipher = rotorStepEncrypt('CURATOR', 4, 3, 1, 2);

const chapter5: ChapterDef = {
  index: 5,
  name: '鑰',
  subtitle: '算術與複合 · 地下黃金總庫',
  era: '1945 · 館長黃金密庫',
  palette: { wall: 0x24201c, floor: 0x141210, accent: 0xe6b84c, fog: 0x0b0a08, light: 0xffe4a0 },
  machine: 'vault',
  levels: [
    {
      id: '5-1',
      chapter: 5,
      title: '字母序號鎖',
      wallTheme: 'vaultGold',
      machine: 'vault',
      input: 'text',
      answer: 'VAULT',
      answerLabel: '5 字母單詞',
      codexUnlockId: 'a1z26_cipher',
      ciphertext: c51Cipher,
      toolWall: { kind: 'a1z26', title: 'A1Z26 黃金序號刻度板' },
      payload: { algo: 'a1z26' },
      hints: [
        '每個數字代表英文字母表中的順序位置：1 = A、2 = B …… 26 = Z。',
        '依序對照左側工具牆或工作台[Tab]：22→V、1→A、21→U、12→L、20→T。',
        '答案是地下室的「金庫」（V A U L T）。',
      ],
      wall: [
        { text: '黃金刻盤標示：A = 1, B = 2 ... Z = 26。', italic: [] },
        { text: `序號密文：${c51Cipher}`, italic: [] },
      ],
    },
    {
      id: '5-2',
      chapter: 5,
      title: '培根雙態碼',
      wallTheme: 'vaultGold',
      machine: 'vault',
      input: 'text',
      answer: 'KEYED',
      answerLabel: '5 字母單詞',
      codexUnlockId: 'baconian_cipher',
      ciphertext: c52Cipher,
      toolWall: { kind: 'baconian', title: '培根五位元雙態表（A=0, B=1）' },
      payload: { algo: 'baconian' },
      hints: [
        '每 5 個 A/B 字母組成一個 5 位二進位數（A=0, B=1），對應 0=A 至 25=Z。',
        '例如 ABABA = 01010(二進位) = 10 → 第 11 個字母 K；可開啟工作台[Tab]一鍵解碼。',
        '五組解出「已上鎖／具密鑰」之意（K E Y ...）。',
      ],
      wall: [
        { text: '法蘭西斯・培根 5-bit 雙態編碼（A=0, B=1）。', italic: [] },
        { text: c52Cipher, italic: [] },
      ],
    },
    {
      id: '5-3',
      chapter: 5,
      title: '仿射函數鎖',
      wallTheme: 'vaultGold',
      machine: 'vault',
      input: 'text',
      answer: 'CLOCK',
      answerLabel: '5 字母單詞',
      codexUnlockId: 'affine_cipher',
      ciphertext: c53Cipher,
      toolWall: { kind: 'affine', title: '仿射算術逆元板（a=5, b=8）', data: { a: 5, b: 8 } },
      payload: { algo: 'affine', a: 5, b: 8 },
      hints: [
        '加密函數為 y = (5x + 8) mod 26；因 5 × 21 ≡ 1 (mod 26)，解密為 x = 21 × (y - 8) mod 26。',
        '開啟工作台[Tab]「現代／算術」分頁，設定 a=5、b=8 即可即時還原密文。',
        '答案是館內滴答作響的「座鐘」（C L O ...）。',
      ],
      wall: [
        { text: '金庫算術式：E(x) = (5x + 8) mod 26（A=0..Z=25）。', italic: [] },
        { text: `待破譯密文：${c53Cipher}`, italic: [] },
      ],
    },
    {
      id: '5-4',
      chapter: 5,
      title: '位元異或鎖',
      wallTheme: 'vaultGold',
      machine: 'vault',
      input: 'text',
      answer: 'NIGHT',
      answerLabel: '5 字母單詞',
      codexUnlockId: 'hex_xor',
      ciphertext: c54Cipher,
      toolWall: { kind: 'xor', title: 'ASCII / Hex XOR 位元對照板', data: { keyHex: '0x20' } },
      payload: { algo: 'xor', key: 0x20, xorKey: 0x20 },
      hints: [
        '每組兩位十六進位數與 0x20 做 XOR（互斥或）即還原為標準大寫英文字母的 ASCII 碼。',
        '在工作台[Tab]「現代／算術」分頁中選擇 Hex XOR（Key=32 / 0x20）即可直接解碼！',
        '答案是博物館的「夜晚」（N I G ...）。',
      ],
      wall: [
        { text: '機電保險箱金鑰：Hex XOR Key = 0x20（十進位 32）。', italic: [] },
        { text: `十六進位密文：${c54Cipher}`, italic: [] },
      ],
    },
    {
      id: '5-5',
      chapter: 5,
      title: '鏡像位移雙鎖',
      wallTheme: 'vaultGold',
      machine: 'vault',
      input: 'text',
      answer: 'MASTER',
      answerLabel: '6 字母單詞',
      codexUnlockId: 'superencryption',
      ciphertext: c55Cipher,
      toolWall: { kind: 'composite', title: '雙層複合鎖拆解圖', data: { steps: ['1. 凱薩逆位移 -5', '2. Atbash 鏡像反射 (A↔Z)'] } },
      payload: { algo: 'composite', steps: ['caesar:-5', 'atbash'] },
      hints: [
        '本題經兩道工序加密：先 Atbash 鏡像，再凱薩位移 +5；解密必須「反向剝除」！',
        `先將 ${c55Cipher} 凱薩向前退 5 格得到 ${atbashTransform('MASTER')}，再做一次 Atbash 鏡像。`,
        '答案是「大師／主鑰」（M A S ...）。',
      ],
      wall: [
        { text: '雙層複合加密順序：明文 → Atbash → 凱薩 (+5)。', italic: [] },
        { text: `待破譯密文：${c55Cipher}`, italic: [] },
      ],
    },
    {
      id: '5-6',
      chapter: 5,
      title: '維吉尼亞柵欄鎖',
      wallTheme: 'vaultGold',
      machine: 'vault',
      input: 'text',
      answer: 'ARCHIVE',
      answerLabel: '7 字母單詞',
      ciphertext: c56Cipher,
      toolWall: { kind: 'composite', title: '多表＋換位複合拆解板', data: { steps: ['1. 2 軌柵欄還原', '2. 維吉尼亞解密（密鑰 KEY）'] } },
      payload: { algo: 'composite', key: 'KEY', rails: 2, steps: ['rail:2', 'vigenere:KEY'] },
      hints: [
        '加密順序為先維吉尼亞（密鑰 KEY），再 2 軌柵欄換位；解密需先還原 2 軌柵欄！',
        `2 軌柵欄還原後得 ${vigenereEncrypt('ARCHIVE', 'KEY')}，再用密鑰 KEY 做維吉尼亞解密。`,
        '答案是館藏核心「檔案室」（A R C H ...）。',
      ],
      wall: [
        { text: '雙重加密：維吉尼亞（密鑰 KEY）→ 2 軌柵欄換位。', italic: [] },
        { text: `待破譯密文：${c56Cipher}`, italic: [] },
      ],
    },
    {
      id: '5-7',
      chapter: 5,
      title: '館長黃金總庫密令',
      wallTheme: 'vaultGold',
      machine: 'vault',
      input: 'text',
      answer: 'CURATOR',
      answerLabel: '7 字母終極館長密令',
      codexUnlockId: 'grand_vault',
      ciphertext: c57Cipher,
      toolWall: { kind: 'rotor', title: '黃金總庫雙轉輪步進表', data: { r1: 4, r2: 3, step1: 1, step2: 2 } },
      payload: { algo: 'rotor', r1: 4, r2: 3, step1: 1, step2: 2 },
      hints: [
        '黃金總庫最終機械鎖採雙轉輪步進：R1 起始 4（每字 +1）、R2 起始 3（每兩字 +2）。',
        '開啟工作台[Tab]雙轉輪解算器，填入 R1=4、R2=3 即可見證最終真相。',
        '七字密令象徵你的終極頭銜：「館長」（C U R A T O R）。',
      ],
      wall: [
        { text: '黃金總庫終極鎖定：R1 = 4（+1/字）｜R2 = 3（+2/雙字）', italic: [] },
        { text: `終極密文：${c57Cipher}`, italic: [] },
      ],
    },
  ],
};

export const CHAPTERS: ChapterDef[] = [
  chapter1,
  chapter2,
  chapter3,
  chapter4,
  chapter5,
  CHAPTER_6,
  CHAPTER_7,
  CHAPTER_8,
  CHAPTER_9,
];


export function getChapter(index: number): ChapterDef {
  return CHAPTERS.find((c) => c.index === index) ?? CHAPTERS[0];
}

export function getAllLevels() {
  return CHAPTERS.flatMap((c) => c.levels);
}
