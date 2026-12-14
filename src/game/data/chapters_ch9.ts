import {
  adfgxEncrypt,
  atbashTransform,
  columnarEncrypt,
  fourSquareEncrypt,
  grilleEncrypt,
  vigenereEncrypt,
} from '../crypto/cipher';
import type { ChapterDef } from '../types';

// ============================================================================
// 大關九（NEW v2.1.0）：幻（視覺遮罩與多階分餾 · 1979 全息光學暗房）
// ============================================================================
const c91Holes: readonly [readonly [number, number], readonly [number, number]] = [
  [0, 0],
  [1, 2],
];
const c92Holes: readonly [readonly [number, number], readonly [number, number]] = [
  [0, 2],
  [1, 0],
];
const c96Holes: readonly [readonly [number, number], readonly [number, number]] = [
  [0, 0],
  [0, 1],
];

const c91Cipher = grilleEncrypt('HOLOGRAM', c91Holes);
const c92Cipher = grilleEncrypt('APERTURE', c92Holes);
const c93Cipher = fourSquareEncrypt('SPECTRUM', 'OPTIC', 'LASER');
const c94Cipher = fourSquareEncrypt('MIRAGE', 'PRISM', 'LIGHT');
const c95Cipher = adfgxEncrypt('PHANTOM', 'CROWN', 'RAY');
const c96Vig = vigenereEncrypt('PARALLAX', 'LENS');
const c96Cipher = grilleEncrypt(c96Vig, c96Holes);
const c97Atbash = atbashTransform('ILLUSION');
const c97FourSq = fourSquareEncrypt(c97Atbash, 'OPTIC', 'LASER');
const c97Cipher = columnarEncrypt(c97FourSq, 'BEAM');

export const CHAPTER_9: ChapterDef = {
  index: 9,
  name: '幻',
  subtitle: '光學格柵與雙階分餾 · 全息暗房',
  era: '1979 · 全息光學密碼暗房',
  palette: { wall: 0x0f1f29, floor: 0x09131a, accent: 0x22d3ee, fog: 0x060e14, light: 0xa5f3fc },
  machine: 'hologram',
  levels: [
    {
      id: '9-1',
      chapter: 9,
      title: '九宮旋轉格柵',
      wallTheme: 'hologramCyan',
      machine: 'hologram',
      input: 'text',
      answer: 'HOLOGRAM',
      answerLabel: '8 字母單詞',
      codexUnlockId: 'cardan_grille',
      ciphertext: c91Cipher,
      toolWall: {
        kind: 'grille',
        title: '卡丹 3×3 旋轉格柵孔洞圖（初始孔 (1,1) 與 (2,3)）',
        data: { holes: c91Holes, cipher: c91Cipher },
      },
      payload: { algo: 'grille', holes: c91Holes },
      hints: [
        '將 3×3 格柵卡片覆蓋於三列三字密文上方（中心 X 為旋轉軸心），每順時針旋轉 90° 依閱讀順序讀出 2 孔字元。',
        '初始孔洞 (1,1) 與 (2,3) 首次讀出 H-O；順時針轉 90° 後讀 L-O，轉 180° 讀 G-R，轉 270° 讀 A-M！',
        '答案是以光波干涉重建三維影像的「全息圖」（H O L O G R A M）。',
      ],
      wall: [
        { text: '卡丹旋轉格柵（Cardan Turning Grille · 中心軸 X · 順時針四轉）。', italic: [] },
        { text: `九宮密文矩陣：${c91Cipher}`, italic: [] },
      ],
    },
    {
      id: '9-2',
      chapter: 9,
      title: '雙孔光圈格柵',
      wallTheme: 'hologramCyan',
      machine: 'hologram',
      input: 'text',
      answer: 'APERTURE',
      answerLabel: '8 字母單詞',
      codexUnlockId: 'turning_grille_math',
      ciphertext: c92Cipher,
      toolWall: {
        kind: 'grille',
        title: '雙軌對角孔旋轉格柵（初始孔 (1,3) 與 (2,1)）',
        data: { holes: c92Holes, cipher: c92Cipher },
      },
      payload: { algo: 'grille', holes: c92Holes },
      hints: [
        '將三組字填入 3×3 九宮格後，依工具牆展示的 0°、90°、180°、270° 透孔遮罩依序取字。',
        '開啟工作台 [Tab]「全息／格柵」分頁，設定孔位 [0,2] 與 [1,0] 即可一鍵預覽四段旋轉明文。',
        '答案是控制光學鏡頭進光量的「光圈」（A P E R T U R E）。',
      ],
      wall: [
        { text: '光學暗房快門遮罩：初始孔位 (1,3) 與 (2,1)，順時針 90° 步進。', italic: [] },
        { text: `九宮密文矩陣：${c92Cipher}`, italic: [] },
      ],
    },
    {
      id: '9-3',
      chapter: 9,
      title: '四方雙鑰折射',
      wallTheme: 'hologramCyan',
      machine: 'hologram',
      input: 'text',
      answer: 'SPECTRUM',
      answerLabel: '8 字母單詞',
      codexUnlockId: 'four_square_cipher',
      ciphertext: c93Cipher,
      toolWall: {
        kind: 'fourSquare',
        title: '四方雙鑰 5×5 折射方陣（右上 OPTIC ＋ 左下 LASER）',
        data: { key1: 'OPTIC', key2: 'LASER' },
      },
      payload: { algo: 'fourSquare', key1: 'OPTIC', key2: 'LASER' },
      hints: [
        '將密文每兩字分為一組（C1, C2）：於右上方陣（OPTIC）查 C1 位置，於左下方陣（LASER）查 C2 位置。',
        '交換雙字的「欄座標」並維持各自橫列，再分別從左上與右下「標準明文方陣」讀回雙字母明文！',
        '答案是白光經稜鏡折射展開的「光譜」（S P E C T R U M）。',
      ],
      wall: [
        { text: '四方雙鑰矩陣（Four-Square Cipher · 密鑰 OPTIC ＋ LASER）。', italic: [] },
        { text: `待破譯密文：${c93Cipher}`, italic: [] },
      ],
    },
    {
      id: '9-4',
      chapter: 9,
      title: '海市蜃樓矩陣',
      wallTheme: 'hologramCyan',
      machine: 'hologram',
      input: 'text',
      answer: 'MIRAGE',
      answerLabel: '6 字母單詞',
      codexUnlockId: 'delastelle_polygraphic',
      ciphertext: c94Cipher,
      toolWall: {
        kind: 'fourSquare',
        title: '四方折射密陣（右上 PRISM ＋ 左下 LIGHT）',
        data: { key1: 'PRISM', key2: 'LIGHT' },
      },
      payload: { algo: 'fourSquare', key1: 'PRISM', key2: 'LIGHT' },
      hints: [
        '本題由雙字一組進行對角映射：首字在右上 PRISM 方陣找列、左下 LIGHT 方陣找欄即可交會於左上標準表。',
        '可用工作台 [Tab]「全息／格柵 → Four-Square」填入密鑰 PRISM 與 LIGHT 即時還原。',
        '答案是光線在大氣層全反射產生的光學奇景「幻象／海市蜃樓」（M I R A G E）。',
      ],
      wall: [
        { text: '四方雙鑰折射鎖：右上關鍵字 PRISM ｜ 左下關鍵字 LIGHT。', italic: [] },
        { text: `待破譯密文：${c94Cipher}`, italic: [] },
      ],
    },
    {
      id: '9-5',
      chapter: 9,
      title: '雙階分餾電碼',
      wallTheme: 'hologramCyan',
      machine: 'hologram',
      input: 'text',
      answer: 'PHANTOM',
      answerLabel: '7 字母單詞',
      codexUnlockId: 'adfgvx_history',
      ciphertext: c95Cipher,
      toolWall: {
        kind: 'adfgx',
        title: 'ADFGX 雙階分餾矩陣（方陣 CROWN ＋ 欄密鑰 RAY）',
        data: { polyKey: 'CROWN', colKey: 'RAY' },
      },
      payload: { algo: 'adfgx', polyKey: 'CROWN', colKey: 'RAY' },
      hints: [
        '密文僅含 A/D/F/G/X 五個字符！第一階須先對密文執行密鑰 RAY 的欄式換位還原，恢復原始成對座標。',
        '還原出成對 A/D/F/G/X 座標後，於左側以 CROWN 建立的 5×5 ADFGX 方陣依（橫標列, 縱標欄）反查字母。',
        '答案意為如光影般虛實難辨的「幻影」（P H A N T O M）。',
      ],
      wall: [
        { text: 'ADFGX 雙階加密：5×5 方陣 (CROWN) → 欄式換位 (RAY)。', italic: [] },
        { text: `電碼密文：${c95Cipher}`, italic: [] },
      ],
    },
    {
      id: '9-6',
      chapter: 9,
      title: '格柵多表複合鎖',
      wallTheme: 'hologramCyan',
      machine: 'hologram',
      input: 'text',
      answer: 'PARALLAX',
      answerLabel: '8 字母單詞',
      codexUnlockId: 'grille_poly_hybrid',
      ciphertext: c96Cipher,
      toolWall: {
        kind: 'composite',
        title: '格柵＋維吉尼亞複合拆解圖',
        data: {
          steps: [
            '1. 卡丹 3×3 旋轉格柵解碼（初始孔 (1,1), (1,2)）',
            '2. 維吉尼亞解密（密鑰 LENS）',
          ],
        },
      },
      payload: {
        algo: 'composite',
        key: 'LENS',
        holes: c96Holes,
        steps: ['grille:0,0;0,1', 'vigenere:LENS'],
      },
      hints: [
        '光學鎖結合了維吉尼亞（LENS）與 3×3 旋轉格柵（孔位 0,0 與 0,1）；破譯須先轉出中間密文再解維吉尼亞。',
        `由格柵四度旋轉取出中間串 ${c96Vig}，接著於工作台流水線代入維吉尼亞密鑰 LENS。`,
        '答案是隨觀察視角移動而產生位移差的光學名詞「視差」（P A R A L L A X）。',
      ],
      wall: [
        { text: '雙層光學流鎖：維吉尼亞 (LENS) → 旋轉格柵 (孔 0,0 / 0,1)。', italic: [] },
        { text: `九宮密文矩陣：${c96Cipher}`, italic: [] },
      ],
    },
    {
      id: '9-7',
      chapter: 9,
      title: '萬象全息終極聖印',
      wallTheme: 'hologramCyan',
      machine: 'hologram',
      input: 'text',
      answer: 'ILLUSION',
      answerLabel: '8 字母終極全息聖印',
      codexUnlockId: 'hologram_sovereign',
      ciphertext: c97Cipher,
      toolWall: {
        kind: 'composite',
        title: '全息光學暗房三重終極聖印',
        data: {
          steps: [
            '1. 欄式換位還原（密鑰 BEAM）',
            '2. 四方雙鑰矩陣解密（OPTIC, LASER）',
            '3. Atbash 鏡像反射（A↔Z）',
          ],
        },
      },
      payload: {
        algo: 'composite',
        key: 'BEAM',
        key1: 'OPTIC',
        key2: 'LASER',
        steps: ['columnar:BEAM', 'fourSquare:OPTIC,LASER', 'atbash'],
      },
      hints: [
        '第九展翼壓軸三重聖印順序：Atbash → 四方雙鑰 (OPTIC, LASER) → 欄式換位 (BEAM)。',
        `先解欄換位 BEAM 得 ${c97FourSq}，再解四方雙鑰得 ${c97Atbash}，最後翻轉 Atbash！`,
        '開啟工作台 v5「複合解密流水線」可自動預載全部三階參數，答案為「幻境」（I L L U S I O N）。',
      ],
      wall: [
        { text: '全息三重封印：Atbash → Four-Square (OPTIC/LASER) → Columnar (BEAM)。', italic: [] },
        { text: `終極密文：${c97Cipher}`, italic: [] },
      ],
    },
  ],
};
