import {
  atbashTransform,
  caesarEncrypt,
  columnarEncrypt,
  playfairEncrypt,
  tapCodeEncrypt,
} from '../crypto/cipher';
import type { ChapterDef } from '../types';

// ============================================================================
// 大關六（NEW v1.3.0）：鏡（幾何與換位 · 1952 穹頂星象觀測廳）
// ============================================================================
const c61Cipher = tapCodeEncrypt('PRISM');
const c62Cipher = columnarEncrypt('GALAXY', 'SUN');
const c63Cipher = columnarEncrypt('MERIDIAN', 'STAR');
const c64Cipher = playfairEncrypt('ZENITH', 'ORBIT');
const c65Reversed = 'HORIZON'.split('').reverse().join(''); // NOZIROH
const c65Cipher = caesarEncrypt(c65Reversed, 4);
const c66Atbash = atbashTransform('NEBULA'); // MVYFOZ
const c66Cipher = tapCodeEncrypt(c66Atbash);
const c67Atbash = atbashTransform('CELESTIAL');
const c67Caesar = caesarEncrypt(c67Atbash, 3);
const c67Cipher = columnarEncrypt(c67Caesar, 'SKY');

export const CHAPTER_6: ChapterDef = {
  index: 6,
  name: '鏡',
  subtitle: '幾何與換位 · 穹頂星象觀測廳',
  era: '1952 · 穹頂天文密碼觀測廳',
  palette: { wall: 0x101828, floor: 0x162033, accent: 0x5ea8ff, fog: 0x0a101d, light: 0x9ecbff },
  machine: 'observatory',
  levels: [
    {
      id: '6-1',
      chapter: 6,
      title: '穹頂敲擊暗號',
      wallTheme: 'observatoryBlue',
      machine: 'observatory',
      input: 'text',
      answer: 'PRISM',
      answerLabel: '5 字母單詞',
      codexUnlockId: 'tap_code',
      ciphertext: c61Cipher,
      toolWall: { kind: 'tapcode', title: '敲擊密碼 5×5 星象方陣（C/K 共格）' },
      payload: { algo: 'tapcode' },
      hints: [
        '每組「列-行」數字對代表 5×5 敲擊方陣中的座標（C 與 K 共用第 1 列第 3 行）。',
        '依序查表：3-5 為 P、4-2 為 R、2-4 為 I、4-3 為 S、3-2 為 M。',
        '答案是折射星光的「稜鏡」（P R I S M）。',
      ],
      wall: [
        { text: '星象觀測台銅管敲擊紀錄（5×5 方陣，C/K 合併）。', italic: [] },
        { text: `敲擊座標：${c61Cipher}`, italic: [] },
      ],
    },
    {
      id: '6-2',
      chapter: 6,
      title: '三欄星軌換位',
      wallTheme: 'observatoryBlue',
      machine: 'observatory',
      input: 'text',
      answer: 'GALAXY',
      answerLabel: '6 字母單詞',
      codexUnlockId: 'columnar_transposition',
      ciphertext: c62Cipher,
      toolWall: { kind: 'columnar', title: '三欄換位星軌表（密鑰 SUN）', data: { key: 'SUN' } },
      payload: { algo: 'columnar', key: 'SUN' },
      hints: [
        '密鑰 SUN 按字母順序排列為 N(1)、S(2)、U(3)，共 3 欄、每欄 2 個字母。',
        '將密文每 2 字切分填入對應欄位：N 欄 LY、S 欄 GA、U 欄 AX，再依 S-U-N 順序橫向讀出。',
        '橫向兩列依序為 G-A-L 與 A-X-Y，拼出「星系」（G A L ...）。',
      ],
      wall: [
        { text: '欄式換位密碼：密鑰 SUN（依字母序 N→S→U 縱向讀出）。', italic: [] },
        { text: `待破譯密文：${c62Cipher}`, italic: [] },
      ],
    },
    {
      id: '6-3',
      chapter: 6,
      title: '四象限欄式換位',
      wallTheme: 'observatoryBlue',
      machine: 'observatory',
      input: 'text',
      answer: 'MERIDIAN',
      answerLabel: '8 字母單詞',
      codexUnlockId: 'playfair_cipher',
      ciphertext: c63Cipher,
      toolWall: { kind: 'columnar', title: '四欄換位校準表（密鑰 STAR）', data: { key: 'STAR' } },
      payload: { algo: 'columnar', key: 'STAR' },
      hints: [
        '密鑰 STAR 的字母順序為 A(1)、R(2)、S(3)、T(4)，共 4 欄、每欄 2 個字母。',
        '將 8 字密文拆為 4 組（RA / IN / MD / EI），分別填回 A、R、S、T 四欄，再依 S-T-A-R 橫讀。',
        '答案是天文測量基準線「子午線」（M E R I ...）。',
      ],
      wall: [
        { text: '四象限欄式換位：密鑰 STAR（字母序 A→R→S→T）。', italic: [] },
        { text: `待破譯密文：${c63Cipher}`, italic: [] },
      ],
    },
    {
      id: '6-4',
      chapter: 6,
      title: '雙字母星盤矩陣',
      wallTheme: 'observatoryBlue',
      machine: 'observatory',
      input: 'text',
      answer: 'ZENITH',
      answerLabel: '6 字母單詞',
      codexUnlockId: 'armillary_cryptograph',
      ciphertext: c64Cipher,
      toolWall: { kind: 'playfair', title: '普萊費爾 5×5 雙字母方陣（密鑰 ORBIT）', data: { key: 'ORBIT' } },
      payload: { algo: 'playfair', key: 'ORBIT' },
      hints: [
        '以密鑰 ORBIT 建立 5×5 方陣（I/J 合併），將密文每兩字分為一組進行逆向雙字母替換。',
        '解密規則：同列左移 1 格、同行上移 1 格、對角則互換行座標；可用工作台[Tab]即時還原。',
        '三組雙字母依序還原為 ZE、NI、TH，意為「天頂」（Z E N ...）。',
      ],
      wall: [
        { text: '普萊費爾雙字母密碼：密鑰 ORBIT（5×5 方陣，I/J 共格）。', italic: [] },
        { text: `待破譯密文：${c64Cipher}`, italic: [] },
      ],
    },
    {
      id: '6-5',
      chapter: 6,
      title: '鏡像反轉位移鎖',
      wallTheme: 'observatoryBlue',
      machine: 'observatory',
      input: 'text',
      answer: 'HORIZON',
      answerLabel: '7 字母單詞',
      codexUnlockId: 'mirror_shift_composite',
      ciphertext: c65Cipher,
      toolWall: {
        kind: 'composite',
        title: '鏡像反轉＋位移拆解圖',
        data: { steps: ['1. 凱薩逆位移 -4', '2. 鏡像反轉字串順序'] },
      },
      payload: { algo: 'composite', shift: 4, steps: ['caesar:-4', 'reverse'] },
      hints: [
        '觀測鏡將明文先「前後反轉」，再套用凱薩位移 +4；解密必須先退回位移再翻轉字串。',
        `將密文 ${c65Cipher} 往前退 4 格會得到 ${c65Reversed}，接著由右向左反轉閱讀。`,
        '答案是天際相接的「地平線」（H O R I ...）。',
      ],
      wall: [
        { text: '雙層鏡像加密：明文 → 鏡像反轉 → 凱薩位移 (+4)。', italic: [] },
        { text: `待破譯密文：${c65Cipher}`, italic: [] },
      ],
    },
    {
      id: '6-6',
      chapter: 6,
      title: '敲擊鏡像雙重鎖',
      wallTheme: 'observatoryBlue',
      machine: 'observatory',
      input: 'text',
      answer: 'NEBULA',
      answerLabel: '6 字母單詞',
      codexUnlockId: 'bifid_cipher',
      ciphertext: c66Cipher,
      toolWall: {
        kind: 'composite',
        title: '敲擊＋鏡像複合拆解圖',
        data: { steps: ['1. 敲擊密碼 5×5 解碼（C/K 共格）', '2. Atbash 鏡像反射（A↔Z）'] },
      },
      payload: { algo: 'composite', steps: ['tapcode', 'atbash'] },
      hints: [
        '先將敲擊密碼座標解回英文字母，再執行一次 Atbash 字母鏡像（A↔Z, B↔Y）。',
        `敲擊座標解碼後得到中間密文 ${c66Atbash}，將每字做鏡像對映即可還原。`,
        '答案是深空中的「星雲」（N E B ...）。',
      ],
      wall: [
        { text: '雙重加密：明文 → Atbash 鏡像 → 5×5 敲擊密碼。', italic: [] },
        { text: `敲擊密文：${c66Cipher}`, italic: [] },
      ],
    },
    {
      id: '6-7',
      chapter: 6,
      title: '穹頂星象終極封印',
      wallTheme: 'observatoryBlue',
      machine: 'observatory',
      input: 'text',
      answer: 'CELESTIAL',
      answerLabel: '9 字母終極觀測密令',
      codexUnlockId: 'observatory_master_seal',
      ciphertext: c67Cipher,
      toolWall: {
        kind: 'composite',
        title: '穹頂星象三重封印拆解圖',
        data: {
          steps: [
            '1. 欄式換位還原（密鑰 SKY）',
            '2. 凱薩逆位移 -3',
            '3. Atbash 鏡像反射（A↔Z）',
          ],
        },
      },
      payload: { algo: 'composite', key: 'SKY', shift: 3, steps: ['columnar:SKY', 'caesar:-3', 'atbash'] },
      hints: [
        '終極封印採三層防護：Atbash → 凱薩 (+3) → 欄式換位（密鑰 SKY），解密請嚴格由外往內剝離。',
        `先以密鑰 SKY 還原欄式換位得 ${c67Caesar}，再做凱薩 -3 得 ${c67Atbash}，最後執行 Atbash。`,
        '九字終極密令意為「天穹／星辰的」（C E L E S ...）。',
      ],
      wall: [
        { text: '穹頂總封印順序：Atbash → 凱薩 (+3) → 欄式換位（密鑰 SKY）。', italic: [] },
        { text: `終極密文：${c67Cipher}`, italic: [] },
      ],
    },
  ],
};
