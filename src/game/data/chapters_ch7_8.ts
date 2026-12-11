import {
  atbashTransform,
  autokeyEncrypt,
  baudotEncrypt,
  bifidEncrypt,
  columnarEncrypt,
  hexXorEncrypt,
  hillEncrypt,
  nihilistEncrypt,
  railFenceEncrypt,
  toyRsaEncrypt,
  vigenereEncrypt,
} from '../crypto/cipher';
import type { ChapterDef } from '../types';

// ============================================================================
// 大關七（NEW v2.0.0）：電（訊號與流密碼 · 1968 冷戰電傳截聽室）
// ============================================================================
const c71Cipher = bifidEncrypt('SIGNAL', '');
const c72Cipher = bifidEncrypt('BEACON', 'RADAR');
const c73Cipher = autokeyEncrypt('TELETYPE', 'WIRE');
const c74Cipher = autokeyEncrypt('INTERCEPT', 'PULSE');
const c75Cipher = baudotEncrypt('HOTLINE');
const c76Autokey = autokeyEncrypt('RELAY', 'KEY');
const c76Cipher = railFenceEncrypt(c76Autokey, 2);
const c77Atbash = atbashTransform('MAINFRAME');
const c77Vig = vigenereEncrypt(c77Atbash, 'COLD');
const c77Cipher = columnarEncrypt(c77Vig, 'WAR');

export const CHAPTER_7: ChapterDef = {
  index: 7,
  name: '電',
  subtitle: '訊號與流密碼 · 冷戰電傳截聽室',
  era: '1968 · 地下電傳截聽中心',
  palette: { wall: 0x15231f, floor: 0x0f1916, accent: 0x38d9a9, fog: 0x09110f, light: 0x8ce99a },
  machine: 'teletype',
  levels: [
    {
      id: '7-1',
      chapter: 7,
      title: '二分座標初探',
      wallTheme: 'teletypeGreen',
      machine: 'teletype',
      input: 'text',
      answer: 'SIGNAL',
      answerLabel: '6 字母單詞',
      codexUnlockId: 'bifid_cipher',
      ciphertext: c71Cipher,
      toolWall: { kind: 'bifid', title: '比菲德 5×5 二分座標方陣（標準棋盤）', data: { key: '' } },
      payload: { algo: 'bifid', key: '' },
      hints: [
        '比菲德（Bifid）將每個密文字母查回 5×5 方陣的 (列, 欄) 座標，串成總長 12 的數字序列。',
        '將 12 個座標數字對半切分：前 6 碼是列序 R，後 6 碼是欄序 C，依 (Ri, Ci) 配對查表。',
        '六組座標依序還原為「訊號」（S I G N A L）。',
      ],
      wall: [
        { text: '電傳截聽網格：比菲德二分密碼（標準 5×5 方陣，I/J 共格）。', italic: [] },
        { text: `待破譯密文：${c71Cipher}`, italic: [] },
      ],
    },
    {
      id: '7-2',
      chapter: 7,
      title: '雷達二分方陣',
      wallTheme: 'teletypeGreen',
      machine: 'teletype',
      input: 'text',
      answer: 'BEACON',
      answerLabel: '6 字母單詞',
      codexUnlockId: 'bifid_keyed',
      ciphertext: c72Cipher,
      toolWall: { kind: 'bifid', title: '比菲德密鑰方陣（密鑰 RADAR）', data: { key: 'RADAR' } },
      payload: { algo: 'bifid', key: 'RADAR' },
      hints: [
        '先以密鑰 RADAR（去重後為 R A D）建立 5×5 方陣，再將密文拆成 12 個橫縱座標值。',
        '前 6 個數字與後 6 個數字垂直對齊配對，或使用工作台 [Tab]「幾何方陣 → Bifid」輸入密鑰 RADAR。',
        '答案是導引夜間航機的「信標」（B E A C O N）。',
      ],
      wall: [
        { text: '雷達站加密電報：比菲德分層方陣（密鑰 RADAR）。', italic: [] },
        { text: `待破譯密文：${c72Cipher}`, italic: [] },
      ],
    },
    {
      id: '7-3',
      chapter: 7,
      title: '自動延展密鑰',
      wallTheme: 'teletypeGreen',
      machine: 'teletype',
      input: 'text',
      answer: 'TELETYPE',
      answerLabel: '8 字母單詞',
      codexUnlockId: 'autokey_cipher',
      ciphertext: c73Cipher,
      toolWall: { kind: 'autokey', title: '自動密鑰滾動流（前導詞 WIRE）', data: { key: 'WIRE' } },
      payload: { algo: 'autokey', key: 'WIRE' },
      hints: [
        '自動密鑰（Autokey）前 4 字使用前導詞 WIRE 解密，解出的明文字母會自動成為後續位置的新密鑰！',
        '前 4 位由 WIRE 解得 T E L E，接著即以 T E L E 作為第 5–8 位的位移密鑰。',
        '答案是冷戰電報室主角「電傳打字機」（T E L E ...）。',
      ],
      wall: [
        { text: 'Autokey 自動密鑰電報：前導詞 WIRE（密鑰流 = WIRE + 明文）。', italic: [] },
        { text: `截獲密文：${c73Cipher}`, italic: [] },
      ],
    },
    {
      id: '7-4',
      chapter: 7,
      title: '截聽室滾動流',
      wallTheme: 'teletypeGreen',
      machine: 'teletype',
      input: 'text',
      answer: 'INTERCEPT',
      answerLabel: '9 字母單詞',
      codexUnlockId: 'autokey_cipher',
      ciphertext: c74Cipher,
      toolWall: { kind: 'autokey', title: '自動密鑰滾動流（前導詞 PULSE）', data: { key: 'PULSE' } },
      payload: { algo: 'autokey', key: 'PULSE' },
      hints: [
        '前導詞為 5 字母 PULSE，依序從前五個密文字母減去 P-U-L-S-E 即可解出前五位明文。',
        '前五位明文 I-N-T-E-R 即刻接續在 PULSE 後方，用來解密剩餘的 4 個字母。',
        '九字母動詞代表截聽站任務：「攔截」（I N T E R ...）。',
      ],
      wall: [
        { text: '長距電傳自動密鑰流：前導詞 PULSE。', italic: [] },
        { text: `截獲密文：${c74Cipher}`, italic: [] },
      ],
    },
    {
      id: '7-5',
      chapter: 7,
      title: '五軌穿孔紙帶',
      wallTheme: 'teletypeGreen',
      machine: 'teletype',
      input: 'text',
      answer: 'HOTLINE',
      answerLabel: '7 字母單詞',
      codexUnlockId: 'baudot_tape',
      ciphertext: c75Cipher,
      toolWall: { kind: 'baudot', title: '五位元電傳穿孔紙帶對照表（A=00001..Z=11010）' },
      payload: { algo: 'baudot' },
      hints: [
        '每組五位二進位代表該字母在字母表中的序號（16-8-4-2-1 權重加總）。',
        '第一組 01000 = 8 (H)，第二組 01111 = 15 (O)，第三組 10100 = 20 (T)。',
        '答案是直通兩大總部的紅色「熱線」（H O T L ...）。',
      ],
      wall: [
        { text: '五軌電傳穿孔紙帶二進位碼（A = 00001，Z = 11010）：', italic: [] },
        { text: c75Cipher, italic: [] },
      ],
    },
    {
      id: '7-6',
      chapter: 7,
      title: '電傳換位雙重鎖',
      wallTheme: 'teletypeGreen',
      machine: 'teletype',
      input: 'text',
      answer: 'RELAY',
      answerLabel: '5 字母單詞',
      codexUnlockId: 'teletype_composite',
      ciphertext: c76Cipher,
      toolWall: {
        kind: 'composite',
        title: '雙軌柵欄＋自動密鑰拆解圖',
        data: { steps: ['1. 2 軌柵欄換位還原', '2. Autokey 自動密鑰解密（前導詞 KEY）'] },
      },
      payload: { algo: 'composite', key: 'KEY', rails: 2, steps: ['rail:2', 'autokey:KEY'] },
      hints: [
        '密文經過 Autokey（前導詞 KEY）與 2 軌柵欄加密；解密須先拆 2 軌柵欄再解 Autokey。',
        `2 軌柵欄還原後得到中間密文 ${c76Autokey}，接著以 KEY 作為前導詞進行滾動解密。`,
        '答案是負責放大訊號的「中繼站」（R E L A Y）。',
      ],
      wall: [
        { text: '雙層電傳防護：Autokey（前導詞 KEY）→ 2 軌柵欄換位。', italic: [] },
        { text: `待破譯密文：${c76Cipher}`, italic: [] },
      ],
    },
    {
      id: '7-7',
      chapter: 7,
      title: '冷戰熱線終極密令',
      wallTheme: 'teletypeGreen',
      machine: 'teletype',
      input: 'text',
      answer: 'MAINFRAME',
      answerLabel: '9 字母冷戰總機密令',
      codexUnlockId: 'cold_war_hotline',
      ciphertext: c77Cipher,
      toolWall: {
        kind: 'composite',
        title: '冷戰電傳三重封印拆解圖',
        data: {
          steps: [
            '1. 欄式換位還原（密鑰 WAR）',
            '2. 維吉尼亞解密（密鑰 COLD）',
            '3. Atbash 鏡像反射（A↔Z）',
          ],
        },
      },
      payload: { algo: 'composite', key: 'COLD', columnarKey: 'WAR', steps: ['columnar:WAR', 'vigenere:COLD', 'atbash'] },
      hints: [
        '三重封印由外而內依序為：欄式換位（WAR）→ 維吉尼亞（COLD）→ Atbash 鏡像。',
        `欄式換位還原得 ${c77Vig}，再以密鑰 COLD 執行維吉尼亞解密得 ${c77Atbash}。`,
        '最終九字母代號指向地下計算中樞：「大型主機」（M A I N ...）。',
      ],
      wall: [
        { text: '電傳室總封印順序：Atbash → 維吉尼亞 (COLD) → 欄換位 (WAR)。', italic: [] },
        { text: `終極密文：${c77Cipher}`, italic: [] },
      ],
    },
  ],
};

// ============================================================================
// 大關八（NEW v2.0.0）：量（數論矩陣與量子晶格 · 1994 量子光學密室）
// ============================================================================
const c81Cipher = nihilistEncrypt('MATRIX', '', 'KEY');
const c82Cipher = nihilistEncrypt('PHOTON', 'PRISM', 'RAY');
const c83Cipher = hillEncrypt('VECTOR', [3, 3, 2, 5]);
const c84Cipher = hillEncrypt('TENSOR', [5, 8, 17, 3]);
const c85Cipher = toyRsaEncrypt('QUBIT', 3, 33);
const c86Hill = hillEncrypt('QUANTA', [3, 3, 2, 5]);
const c86Cipher = hexXorEncrypt(c86Hill, 0x2a);
const c87Atbash = atbashTransform('SOVEREIGN');
const c87Vig = vigenereEncrypt(c87Atbash, 'SIGMA');
const c87Cipher = bifidEncrypt(c87Vig, 'CROWN');

export const CHAPTER_8: ChapterDef = {
  index: 8,
  name: '量',
  subtitle: '數論矩陣與量子晶格 · 量子光學密室',
  era: '1994 · 量子光學密碼實驗室',
  palette: { wall: 0x1d1528, floor: 0x130d1c, accent: 0xc084fc, fog: 0x0b0711, light: 0xe9d5ff },
  machine: 'quantum',
  levels: [
    {
      id: '8-1',
      chapter: 8,
      title: '虛無主義座標和',
      wallTheme: 'quantumViolet',
      machine: 'quantum',
      input: 'text',
      answer: 'MATRIX',
      answerLabel: '6 字母單詞',
      codexUnlockId: 'nihilist_cipher',
      ciphertext: c81Cipher,
      toolWall: { kind: 'nihilist', title: '虛無主義 5×5 座標加法表（加數密鑰 KEY）', data: { polyKey: '', addKey: 'KEY' } },
      payload: { algo: 'nihilist', polyKey: '', addKey: 'KEY' },
      hints: [
        'Nihilist 密碼將明文 5×5 座標（11..55）加上循環密鑰 KEY 的座標（K=25, E=15, Y=54）。',
        '將密文數列依序減去 25、15、54、25、15、54，所得雙位數再反查標準 5×5 方陣。',
        '答案是線性代數基石「矩陣」（M A T R I X）。',
      ],
      wall: [
        { text: 'Nihilist 座標加法：標準 5×5 方陣（I/J 共格）＋ 加數密鑰 KEY。', italic: [] },
        { text: `數列密文：${c81Cipher}`, italic: [] },
      ],
    },
    {
      id: '8-2',
      chapter: 8,
      title: '稜鏡雙重座標',
      wallTheme: 'quantumViolet',
      machine: 'quantum',
      input: 'text',
      answer: 'PHOTON',
      answerLabel: '6 字母單詞',
      codexUnlockId: 'nihilist_keyed',
      ciphertext: c82Cipher,
      toolWall: {
        kind: 'nihilist',
        title: '虛無主義密鑰方陣（方陣 PRISM ＋ 加數 RAY）',
        data: { polyKey: 'PRISM', addKey: 'RAY' },
      },
      payload: { algo: 'nihilist', polyKey: 'PRISM', addKey: 'RAY' },
      hints: [
        '先以 PRISM 建立 5×5 亂序方陣，在此方陣中讀取加數密鑰 RAY 的座標（R=12, A=21, Y=54）。',
        '將每個密文數字循環減去 12、21、54 後，於 PRISM 方陣查回座標字母（亦可用工作台一鍵運算）。',
        '答案是傳遞電磁交互作用的基本粒子「光子」（P H O ...）。',
      ],
      wall: [
        { text: '雙密鑰 Nihilist：方陣密鑰 PRISM ｜ 加數密鑰 RAY。', italic: [] },
        { text: `數列密文：${c82Cipher}`, italic: [] },
      ],
    },
    {
      id: '8-3',
      chapter: 8,
      title: '希爾二階矩陣',
      wallTheme: 'quantumViolet',
      machine: 'quantum',
      input: 'text',
      answer: 'VECTOR',
      answerLabel: '6 字母單詞',
      codexUnlockId: 'hill_cipher',
      ciphertext: c83Cipher,
      toolWall: {
        kind: 'hill',
        title: '希爾 2×2 線性矩陣鎖（加密 [3,3; 2,5] · 逆矩陣 [15,17; 20,9]）',
        data: { matrix: [3, 3, 2, 5], invMatrix: [15, 17, 20, 9] },
      },
      payload: { algo: 'hill', matrix: [3, 3, 2, 5] },
      hints: [
        'Hill 密碼將相鄰兩字母視為二維向量 (A=0..Z=25)，在模 26 空間乘上逆矩陣 [15, 17; 20, 9]。',
        '開啟工作台 [Tab]「矩陣數論」頁籤，輸入矩陣 [3, 3, 2, 5] 即可自動計算模 26 逆矩陣還原三組向量。',
        '答案是兼具大小與方向的物理量「向量」（V E C T O R）。',
      ],
      wall: [
        { text: 'Hill 2×2 矩陣加密：K = [[3, 3], [2, 5]] mod 26（A=0..Z=25）。', italic: [] },
        { text: `矩陣密文：${c83Cipher}`, italic: [] },
      ],
    },
    {
      id: '8-4',
      chapter: 8,
      title: '高維張量變換',
      wallTheme: 'quantumViolet',
      machine: 'quantum',
      input: 'text',
      answer: 'TENSOR',
      answerLabel: '6 字母單詞',
      codexUnlockId: 'hill_matrix_theory',
      ciphertext: c84Cipher,
      toolWall: {
        kind: 'hill',
        title: '希爾 2×2 張量矩陣鎖（加密 [5,8; 17,3] · 逆矩陣 [9,2; 1,15]）',
        data: { matrix: [5, 8, 17, 3], invMatrix: [9, 2, 1, 15] },
      },
      payload: { algo: 'hill', matrix: [5, 8, 17, 3] },
      hints: [
        '加密矩陣 [[5, 8], [17, 3]] 的行列式為 15 − 136 = −121 ≡ 9 (mod 26)，逆元為 3。',
        '逆矩陣為 [[9, 2], [1, 15]]，將密文兩字一組代入運算即可解出六字母原文。',
        '答案是多線性空間中的高維量「張量」（T E N S O R）。',
      ],
      wall: [
        { text: 'Hill 張量加密：K = [[5, 8], [17, 3]] mod 26（K⁻¹ = [[9, 2], [1, 15]]）。', italic: [] },
        { text: `矩陣密文：${c84Cipher}`, italic: [] },
      ],
    },
    {
      id: '8-5',
      chapter: 8,
      title: '非對稱質數金鑰',
      wallTheme: 'quantumViolet',
      machine: 'quantum',
      input: 'text',
      answer: 'QUBIT',
      answerLabel: '5 字母單詞',
      codexUnlockId: 'rsa_asymmetric',
      ciphertext: c85Cipher,
      toolWall: {
        kind: 'rsa',
        title: 'RSA 模冪數論金鑰表（n=33, 公鑰 e=3, 私鑰 d=7）',
        data: { n: 33, e: 3, d: 7 },
      },
      payload: { algo: 'rsa', n: 33, e: 3, d: 7 },
      hints: [
        '已知模數 n = 3×11 = 33、歐拉函數 φ(33) = 20，公鑰 e = 3 的私鑰乘法逆元為 d = 7（3×7 ≡ 1 mod 20）。',
        '對每個數字 C 計算 M = C⁷ mod 33（或直接查左側完整 RSA 模冪對照表），再將 1..26 轉為 A..Z。',
        '答案是量子計算的基本資訊單位「量子位元」（Q U B I T）。',
      ],
      wall: [
        { text: 'RSA 公鑰鎖：C = M³ mod 33（A=1..Z=26，私鑰 d = 7）。', italic: [] },
        { text: `數論密文：${c85Cipher}`, italic: [] },
      ],
    },
    {
      id: '8-6',
      chapter: 8,
      title: '光子干涉複合鎖',
      wallTheme: 'quantumViolet',
      machine: 'quantum',
      input: 'text',
      answer: 'QUANTA',
      answerLabel: '6 字母單詞',
      codexUnlockId: 'quantum_composite',
      ciphertext: c86Cipher,
      toolWall: {
        kind: 'composite',
        title: '光子位元＋希爾矩陣拆解圖',
        data: { steps: ['1. Hex XOR 解密（密鑰 0x2A）', '2. Hill 2×2 逆矩陣 [15,17; 20,9] 還原'] },
      },
      payload: { algo: 'composite', xorKey: 0x2a, matrix: [3, 3, 2, 5], steps: ['xor:2A', 'hill:3,3,2,5'] },
      hints: [
        '雙層光學鎖先經 Hill 矩陣 [[3,3],[2,5]] 加密，再以 0x2A 進行 Hex XOR 編碼。',
        `先將十六進位序列與 0x2A 執行 XOR 得中間字串 ${c86Hill}，再乘上 Hill 逆矩陣 [15,17; 20,9]。`,
        '答案是能量不可再分的最小份額「量子」（Q U A N T A）。',
      ],
      wall: [
        { text: '雙層運算：Hill [[3,3],[2,5]] → ASCII Hex XOR (0x2A)。', italic: [] },
        { text: `十六進位密文：${c86Cipher}`, italic: [] },
      ],
    },
    {
      id: '8-7',
      chapter: 8,
      title: '萬象密碼館終極聖印',
      wallTheme: 'quantumViolet',
      machine: 'quantum',
      input: 'text',
      answer: 'SOVEREIGN',
      answerLabel: '9 字母終極萬象聖印',
      codexUnlockId: 'quantum_sovereign',
      ciphertext: c87Cipher,
      toolWall: {
        kind: 'composite',
        title: '萬象密碼館終極三重聖印',
        data: {
          steps: [
            '1. 比菲德二分解密（方陣密鑰 CROWN）',
            '2. 維吉尼亞解密（密鑰 SIGMA）',
            '3. Atbash 鏡像反射（A↔Z）',
          ],
        },
      },
      payload: { algo: 'composite', key: 'CROWN', vigKey: 'SIGMA', steps: ['bifid:CROWN', 'vigenere:SIGMA', 'atbash'] },
      hints: [
        '全館最終聖印為三重高階複合加密：Atbash → 維吉尼亞 (SIGMA) → 比菲德二分 (CROWN)。',
        `先以密鑰 CROWN 解開 Bifid 得 ${c87Vig}，再以 SIGMA 做維吉尼亞解密得 ${c87Atbash}，最後翻轉 Atbash。`,
        '開啟工作台「複合解密流水線」依序執行，九字真言即為「至高主權」（S O V E R E I G N）。',
      ],
      wall: [
        { text: '終極聖印流程：Atbash → 維吉尼亞 (SIGMA) → 比菲德 (CROWN)。', italic: [] },
        { text: `終極密文：${c87Cipher}`, italic: [] },
      ],
    },
  ],
};
