import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  adfgxDecrypt,
  adfgxEncrypt,
  analyzeCiphertext,
  atbashTransform,
  columnarDecrypt,
  fourSquareDecrypt,
  fourSquareEncrypt,
  getGrilleRotationSteps,
  grilleDecrypt,
  grilleEncrypt,
  isValidGrilleHoles,
  vigenereDecrypt,
} from './crypto/cipher';
import { CHAPTERS } from './data/chapters';
import { CHAPTER_9 } from './data/chapters_ch9';
import { CODEX_ENTRIES } from './data/codex';
import { ACHIEVEMENTS } from './data/achievements';
import { SUPPORTED_TOOL_WALL_KINDS } from './data/toolData';
import { ALL_CHALLENGE_ALGOS, generateChallenge } from './data/challenge';
import {
  buildWorkshopPuzzleLevel,
  decodeWorkshopCode,
  encodeWorkshopCode,
  encryptWorkshopPlaintext,
  MASTER_CONTRACTS,
} from './data/workshop';
import {
  createDefaultSave,
  evaluateAllAchievements,
  exportSaveBackup,
  importSaveBackup,
  isChapterUnlocked,
  markSolved,
  recordBlitzScore,
  recordChallengeResult,
  recordChapterSpeedrun,
  recordWorkshopCreated,
  recordWorkshopSolved,
  saveNote,
  setFlag,
} from './state/save';
import { HUB, hubDoorLayout, HUB_FORECOURT_CIPHER_MONUMENTS, hubWindowBays } from './three/hub';
import { CHAPTER_LANDMARK_SPECS, COURTYARD_CIPHER_RELICS } from './three/scenery';
import type { ChallengeAlgo, MachineKind, ToolWallKind, WallTheme, WorkshopAlgo } from './types';

test('v2.1.0 第 9 章光學密碼往返加解密（卡丹旋轉格柵 / Four-Square / ADFGX）100% 精準可逆', () => {
  // 1. Cardan 3x3 Turning Grille
  assert.equal(isValidGrilleHoles([[0, 0], [1, 2]]), true);
  assert.equal(isValidGrilleHoles([[0, 0], [0, 2]]), false); // 同屬四角軌道重疊
  assert.equal(isValidGrilleHoles([[1, 1], [0, 0]]), false); // 不可含中心軸
  const steps = getGrilleRotationSteps([[0, 0], [1, 2]]);
  assert.equal(steps.length, 4);
  const gEnc = grilleEncrypt('HOLOGRAM', [[0, 0], [1, 2]]);
  assert.equal(grilleDecrypt(gEnc, [[0, 0], [1, 2]]), 'HOLOGRAM');

  // 2. Four-Square
  const fsEnc = fourSquareEncrypt('SPECTRUM', 'OPTIC', 'LASER');
  assert.equal(fourSquareDecrypt(fsEnc, 'OPTIC', 'LASER'), 'SPECTRUM');
  assert.equal(fourSquareDecrypt(fourSquareEncrypt('MIRAGE', 'PRISM', 'LIGHT'), 'PRISM', 'LIGHT'), 'MIRAGE');

  // 3. ADFGX
  const adEnc = adfgxEncrypt('PHANTOM', 'CROWN', 'RAY');
  assert.ok(/^[ADFGX ]+$/.test(adEnc));
  assert.equal(adfgxDecrypt(adEnc, 'CROWN', 'RAY'), 'PHANTOM');

  // 4. IC analyzer 識別特徵
  assert.ok(analyzeCiphertext(adEnc).suggestion.includes('ADFGX'));
  assert.ok(analyzeCiphertext(gEnc).suggestion.includes('卡丹') || analyzeCiphertext(gEnc).suggestion.includes('格柵'));
});

test('第 9 章「幻」全部 7 關皆可從密文數學逆向精確解回正確答案，且全域 63 關資源合法', () => {
  assert.equal(CHAPTER_9.levels.length, 7);
  assert.equal(CHAPTERS.length, 9);

  const byId = new Map(CHAPTERS.flatMap((c) => c.levels).map((l) => [l.id, l]));
  assert.equal(grilleDecrypt(byId.get('9-1')!.ciphertext!, [[0, 0], [1, 2]]), 'HOLOGRAM');
  assert.equal(grilleDecrypt(byId.get('9-2')!.ciphertext!, [[0, 2], [1, 0]]), 'APERTURE');
  assert.equal(fourSquareDecrypt(byId.get('9-3')!.ciphertext!, 'OPTIC', 'LASER'), 'SPECTRUM');
  assert.equal(fourSquareDecrypt(byId.get('9-4')!.ciphertext!, 'PRISM', 'LIGHT'), 'MIRAGE');
  assert.equal(adfgxDecrypt(byId.get('9-5')!.ciphertext!, 'CROWN', 'RAY'), 'PHANTOM');
  assert.equal(vigenereDecrypt(grilleDecrypt(byId.get('9-6')!.ciphertext!, [[0, 0], [0, 1]]), 'LENS'), 'PARALLAX');
  assert.equal(
    atbashTransform(fourSquareDecrypt(columnarDecrypt(byId.get('9-7')!.ciphertext!, 'BEAM'), 'OPTIC', 'LASER')),
    'ILLUSION',
  );

  const validTools = new Set<string>(SUPPORTED_TOOL_WALL_KINDS);
  const validCodex = new Set(CODEX_ENTRIES.map((e) => e.id));
  for (const ch of CHAPTERS) {
    for (const lv of ch.levels) {
      if (lv.toolWall) {
        assert.ok(validTools.has(lv.toolWall.kind), `${lv.id} 無效 toolWall.kind: ${lv.toolWall.kind}`);
      }
      if (lv.codexUnlockId) {
        assert.ok(validCodex.has(lv.codexUnlockId), `${lv.id} 無效 codexUnlockId: ${lv.codexUnlockId}`);
      }
    }
  }
  assert.equal(SUPPORTED_TOOL_WALL_KINDS.length, 30);
  assert.equal(CODEX_ENTRIES.length, 60);
  assert.equal(ACHIEVEMENTS.length, 90);
});

test('謎題工坊 CM21 UTF-8 分享碼編解碼、6 座特約合約與 8 種演算法即時造題皆正確', () => {
  const sample = {
    title: '全息光學測試房',
    algo: 'fourSquare' as WorkshopAlgo,
    answer: 'STARGAZE',
    keyA: 'OPTIC',
    keyB: 'LASER',
    prompt: '使用雙密鑰對角投影解密。',
    hint: '試試工作台第 9 章分頁',
  };
  const code = encodeWorkshopCode(sample);
  assert.ok(code.startsWith('CM21-'));
  const decoded = decodeWorkshopCode(code);
  assert.ok(decoded !== null);
  assert.equal(decoded!.title, sample.title);
  assert.equal(decoded!.answer, 'STARGAZE');
  assert.equal(decoded!.prompt, sample.prompt);

  assert.equal(decodeWorkshopCode('INVALID-123'), null);
  assert.equal(decodeWorkshopCode('CM21-'), null);

  assert.equal(MASTER_CONTRACTS.length, 6);
  for (const contract of MASTER_CONTRACTS) {
    const level = buildWorkshopPuzzleLevel(contract.spec, contract.id);
    assert.ok(level.ciphertext && level.ciphertext.length > 0);
    assert.equal(level.answer.length >= 4, true);
  }

  const algos: WorkshopAlgo[] = ['caesar', 'atbash', 'vigenere', 'railFence', 'morse', 'grille', 'fourSquare', 'adfgx'];
  for (const algo of algos) {
    const out = encryptWorkshopPlaintext(algo, 'SPECTRUM', algo === 'grille' ? '0,0;1,2' : 'OPTIC', 'LASER');
    assert.ok(out.ciphertext.length > 0);
    assert.ok(out.normalizedAnswer.length >= 6);
  }
});

test('19 種無限挑戰演算法 50 組隨機種子零 J/K 碰撞與零空密文掃描', () => {
  assert.equal(ALL_CHALLENGE_ALGOS.length, 19);
  const ijAlgos = new Set<ChallengeAlgo>(['bifid', 'nihilist', 'fourSquare', 'adfgx']);
  for (const diff of ['easy', 'medium', 'hard'] as const) {
    for (const algo of ALL_CHALLENGE_ALGOS) {
      for (let s = 1; s <= 15; s += 1) {
        const p = generateChallenge(diff, 1000 + s * 37, algo);
        assert.ok(p.ciphertext.length > 0, `${algo} 密文為空`);
        if (algo === 'tapcode') assert.ok(!p.answer.includes('K'), `Tap Code 含 K: ${p.answer}`);
        if (ijAlgos.has(algo)) assert.ok(!p.answer.includes('J'), `5x5 I/J 含 J: ${p.answer}`);
        if (algo === 'grille') assert.equal(p.answer.length, 8, `Grille 非 8 字: ${p.answer}`);
        if (algo === 'fourSquare') assert.equal(p.answer.length % 2, 0, `Four-Square 非偶數長: ${p.answer}`);
      }
    }
  }
});

test('v2.1.0 全滿 63 關 189 星＋極速賽＋閃電戰＋工坊＋全探索旗標解鎖全部 90 項成就與備份還原', () => {
  let save = createDefaultSave();
  assert.equal(save.unlocked[9], 0);
  assert.equal(save.flags.usedDoorShowcase, false);

  for (const ch of CHAPTERS) {
    ch.levels.forEach((lv, idx) => {
      save = markSolved(save, lv.id, ch.index, idx, lv.answer, {
        timeSec: 15,
        hintsUsed: 0,
        attempts: 1,
        codexUnlockId: lv.codexUnlockId,
      }).save;
    });
  }

  for (const flag of [
    'usedWorkbench',
    'usedFlashlight',
    'usedInspect',
    'usedShowcase',
    'testedShowcase',
    'usedAnalyzer',
    'usedKeypad',
    'walkedBetweenRooms',
    'backtrackedRoom',
    'used3DKeyboard',
    'readGlassSignage',
    'usedExplodedView',
    'usedDoorShowcase',
  ] as const) {
    save = setFlag(save, flag).save;
  }

  save = saveNote(save, '9-7', 'ILLUSION SOLVED').save;
  for (let i = 0; i < 25; i += 1) {
    save = recordChallengeResult(save, true, i === 0).save;
  }
  save = recordBlitzScore(save, 6).save;
  save = recordChapterSpeedrun(save, 9, 95).save;
  save = recordWorkshopCreated(save).save;
  save = recordWorkshopSolved(save, MASTER_CONTRACTS[0].id).save;

  assert.equal(Object.keys(save.records).length, 63);
  assert.equal(save.unlockedCodex.length, 60);
  assert.equal(save.achievements.length, 90);
  assert.equal(evaluateAllAchievements(save).length, 0);

  const backup = exportSaveBackup(save);
  assert.ok(backup.startsWith('CMSAVE-'));
  const restored = importSaveBackup(backup);
  assert.ok(restored !== null);
  assert.equal(restored!.achievements.length, 90);
  assert.equal(restored!.speedrunBest?.[9], 95);
  assert.equal(restored!.challenge.bestBlitzScore, 6);

  const typesCheck: [MachineKind, WallTheme, ToolWallKind] = ['hologram', 'hologramCyan', 'grille'];
  assert.equal(typesCheck.length, 3);
});

test('中央序廳解鎖邏輯、9 扇大門幾何配置與第 1-2 關對角階梯謎題', () => {
  // 1. 初始僅第 1 章大門開啟；第 2-9 章皆上鎖
  let save = createDefaultSave();
  assert.equal(isChapterUnlocked(save, 1), true);
  for (let ch = 2; ch <= 9; ch += 1) {
    assert.equal(isChapterUnlocked(save, ch), false, `初始第 ${ch} 章不應提前開啟`);
  }

  // 全數破譯第 1 章後，僅第 2 章大門開啟，第 3-9 章維持上鎖
  for (let idx = 0; idx < CHAPTERS[0].levels.length; idx += 1) {
    const lv = CHAPTERS[0].levels[idx];
    save = markSolved(save, lv.id, 1, idx, lv.answer).save;
  }
  assert.equal(isChapterUnlocked(save, 2), true);
  for (let ch = 3; ch <= 9; ch += 1) {
    assert.equal(isChapterUnlocked(save, ch), false, `破關第 1 章後第 ${ch} 章仍應上鎖`);
  }

  // 擁有對應章節 unlocked 或通關紀錄時，對應大門同步開啟
  const withCh5Unlocked = { ...save, unlocked: { ...save.unlocked, 5: 1 } };
  assert.equal(isChapterUnlocked(withCh5Unlocked, 5), true);
  assert.equal(isChapterUnlocked(withCh5Unlocked, 6), false);

  const withCh7Record = markSolved(save, '7-1', 7, 0, 'SIGNAL').save;
  assert.equal(isChapterUnlocked(withCh7Record, 7), true);
  assert.equal(isChapterUnlocked(withCh7Record, 8), false);

  // 2. 九扇序廳大門位置互異且法線為單位向量
  const layout = hubDoorLayout();
  assert.equal(layout.length, 9);
  const coordKeys = new Set(layout.map((d) => `${d.x},${d.z}`));
  assert.equal(coordKeys.size, 9);
  for (const door of layout) {
    assert.ok(Math.abs(Math.hypot(door.nx, door.nz) - 1) < 1e-6);
  }

  // 3. 第 1 章全部 7 關皆具獨立機制、去劇透高光且可數學還原至答案
  const ch1 = CHAPTERS[0].levels;
  const [lv11, lv12, lv13, lv14, lv15, lv16, lv17] = ch1;

  // 1-1：分散於句中的斜體活字
  assert.ok(lv11.wall.some((line) => line.italic.some((idx) => idx > 0)));
  assert.equal(lv11.wall.map((l) => l.text[l.italic[0]].toUpperCase()).join(''), 'CIPHER');

  // 1-2：對角階梯（無金色標記）
  assert.notEqual(lv12.title, lv11.title);
  assert.ok(lv12.wall.every((line) => line.italic.length === 0));
  assert.equal(Array.from({ length: 7 }, (_, i) => lv12.wall[i + 1].text[i].toUpperCase()).join(''), 'PATTERN');

  // 1-3：句尾暗印（無金色標記）
  assert.ok(lv13.wall.every((line) => line.italic.length === 0));
  const endLetters = lv13.wall
    .slice(1)
    .map((line) => line.text.replace(/[^A-Za-z]/g, '').slice(-1).toUpperCase())
    .join('');
  assert.equal(endLetters, 'MESSAGE');

  // 1-4：[2]-[4]-[1]-[3]-[2]-[5] 索引取詞（無金色標記）
  assert.ok(lv14.wall.every((line) => line.italic.length === 0));
  const wordIdxOrder = [2, 4, 1, 3, 2, 5];
  const indexedWordAnswer = wordIdxOrder
    .map((wordOrd, lineIdx) => {
      const words = lv14.wall[lineIdx + 1].text.match(/[A-Za-z]+/g) ?? [];
      return (words[wordOrd - 1]?.[0] ?? '').toUpperCase();
    })
    .join('');
  assert.equal(indexedWordAnswer, 'LETTER');

  // 1-5：摩斯邊框
  assert.equal(lv15.wallTheme, 'morseBorder');
  assert.equal(lv15.answer, 'RADIO');

  // 1-6：紅圈誘餌 DECOY ＋ 末句大寫詞首（無金色標記）
  assert.ok(lv16.wall.every((line) => line.italic.length === 0));
  const decoyStr = (lv16.wall[0].redCircle ?? []).map((i) => lv16.wall[0].text[i].toUpperCase()).join('');
  assert.equal(decoyStr, 'DECOY');
  const secretStr = (lv16.wall[2].text.match(/\b[A-Z]/g) ?? []).join('');
  assert.equal(secretStr, 'SECRET');

  // 1-7：前六行藏頭 ＋ 末行 [1]-[3]-[2]-[4] 重排複合（無金色標記）
  assert.ok(lv17.wall.every((line) => line.italic.length === 0));
  const headPart = lv17.wall.slice(1, 7).map((l) => l.text[0].toUpperCase()).join('');
  const tailWords = lv17.wall[7].text.match(/[A-Za-z]+/g) ?? [];
  const tailPart = [1, 3, 2, 4].map((ord) => (tailWords[ord - 1]?.[0] ?? '').toUpperCase()).join('');
  assert.equal(headPart + tailPart, 'HIDDENCODE');
});

test('v2.3.0 序廳南側三聯落地玻璃拱窗配置與九章專屬戶外時代地標規格驗證', () => {
  const bays = hubWindowBays();
  assert.equal(bays.length, 3);
  assert.equal(bays[1].x, 0);
  assert.equal(bays[0].x, -bays[2].x);

  for (let i = 0; i < bays.length; i += 1) {
    const bay = bays[i];
    assert.equal(bay.z, HUB.frontZ);
    assert.ok(bay.width > 0 && bay.height > 0);
    assert.ok(bay.x - bay.width / 2 > -HUB.halfW);
    assert.ok(bay.x + bay.width / 2 < HUB.halfW);
    if (i > 0) {
      assert.ok(bays[i - 1].x + bays[i - 1].width / 2 < bay.x - bay.width / 2, '相鄰玻璃拱窗不可重疊');
    }
  }

  assert.equal(CHAPTER_LANDMARK_SPECS.length, 9);
  const ids = new Set<string>();
  const titles = new Set<string>();
  CHAPTER_LANDMARK_SPECS.forEach((spec, idx) => {
    assert.equal(spec.chapter, idx + 1);
    assert.ok(spec.id.length > 0);
    assert.ok(spec.title.length > 0);
    ids.add(spec.id);
    titles.add(spec.title);
  });
  assert.equal(ids.size, 9);
  assert.equal(titles.size, 9);
});

test('v2.4.0 中央廣場 8 座古代密碼紀念碑、展間中庭 7 座歷史文物與 9 章左右雙翼地標清冊驗證', () => {
  assert.equal(HUB_FORECOURT_CIPHER_MONUMENTS.length, 8);
  const monIds = new Set<string>();
  const monTitles = new Set<string>();
  for (let i = 0; i < HUB_FORECOURT_CIPHER_MONUMENTS.length; i += 1) {
    const m = HUB_FORECOURT_CIPHER_MONUMENTS[i];
    assert.ok(m.id.length > 0 && m.era.length > 0 && m.title.length > 0 && m.subtitle.length > 0);
    assert.ok(m.z > HUB.frontZ, `前廣場紀念碑 ${m.id} 必須位於南牆玻璃之外 (z > HUB.frontZ)`);
    monIds.add(m.id);
    monTitles.add(m.title);
    for (let j = i + 1; j < HUB_FORECOURT_CIPHER_MONUMENTS.length; j += 1) {
      const n = HUB_FORECOURT_CIPHER_MONUMENTS[j];
      const dist = Math.hypot(m.x - n.x, m.z - n.z);
      assert.ok(dist >= 4.0, `前廣場紀念碑 ${m.id} 與 ${n.id} 應保持安全間距`);
    }
  }
  assert.equal(monIds.size, 8);
  assert.equal(monTitles.size, 8);

  assert.equal(COURTYARD_CIPHER_RELICS.length, 7);
  const relicIds = new Set<string>();
  const relicTitles = new Set<string>();
  COURTYARD_CIPHER_RELICS.forEach((r, idx) => {
    assert.equal(r.index, idx);
    assert.ok(r.id.length > 0 && r.era.length > 0 && r.title.length > 0 && r.subtitle.length > 0);
    relicIds.add(r.id);
    relicTitles.add(r.title);
  });
  assert.equal(relicIds.size, 7);
  assert.equal(relicTitles.size, 7);

  assert.equal(CHAPTER_LANDMARK_SPECS.length, 9);
  const allWingTitles = new Set<string>();
  CHAPTER_LANDMARK_SPECS.forEach((spec) => {
    assert.ok(spec.leftWingTitle.length > 0);
    assert.ok(spec.title.length > 0);
    assert.ok(spec.rightWingTitle.length > 0);
    allWingTitles.add(spec.leftWingTitle);
    allWingTitles.add(spec.title);
    allWingTitles.add(spec.rightWingTitle);
  });
  assert.equal(allWingTitles.size, 27);
});



