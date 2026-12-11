import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeCiphertext,
  atbashTransform,
  autokeyDecrypt,
  autokeyEncrypt,
  baudotDecrypt,
  baudotEncrypt,
  bifidDecrypt,
  bifidEncrypt,
  columnarDecrypt,
  hexXorDecrypt,
  hillDecrypt,
  hillEncrypt,
  hillInverseMatrix,
  nihilistDecrypt,
  nihilistEncrypt,
  railFenceDecrypt,
  toyRsaDecrypt,
  toyRsaEncrypt,
  vigenereDecrypt,
} from './crypto/cipher';
import { CHAPTERS } from './data/chapters';
import { CHAPTER_7, CHAPTER_8 } from './data/chapters_ch7_8';
import { CODEX_ENTRIES } from './data/codex';
import { SUPPORTED_TOOL_WALL_KINDS } from './data/toolData';
import { createDefaultSave, evaluateAllAchievements, markSolved, setFlag } from './state/save';
import type { ChallengeAlgo, MachineKind, ToolWallKind, WallTheme } from './types';

test('v2.0.0 新增 6 種高階密碼演算法往返加解密 100% 精準可逆', () => {
  // 1. Bifid
  assert.equal(bifidDecrypt(bifidEncrypt('SIGNAL', ''), ''), 'SIGNAL');
  assert.equal(bifidDecrypt(bifidEncrypt('BEACON', 'RADAR'), 'RADAR'), 'BEACON');

  // 2. Autokey
  assert.equal(autokeyDecrypt(autokeyEncrypt('TELETYPE', 'WIRE'), 'WIRE'), 'TELETYPE');
  assert.equal(autokeyDecrypt(autokeyEncrypt('INTERCEPT', 'PULSE'), 'PULSE'), 'INTERCEPT');

  // 3. Baudot 5-bit（含點號穿孔解析）
  const bEnc = baudotEncrypt('HOTLINE');
  assert.equal(baudotDecrypt(bEnc), 'HOTLINE');
  assert.equal(baudotDecrypt(bEnc.replace(/0/g, '○').replace(/1/g, '●')), 'HOTLINE');

  // 4. Nihilist
  assert.equal(nihilistDecrypt(nihilistEncrypt('MATRIX', '', 'KEY'), '', 'KEY'), 'MATRIX');
  assert.equal(nihilistDecrypt(nihilistEncrypt('PHOTON', 'PRISM', 'RAY'), 'PRISM', 'RAY'), 'PHOTON');

  // 5. Hill 2×2 矩陣與逆矩陣
  assert.deepEqual(hillInverseMatrix([3, 3, 2, 5]), [15, 17, 20, 9]);
  assert.deepEqual(hillInverseMatrix([5, 8, 17, 3]), [9, 2, 1, 15]);
  assert.equal(hillDecrypt(hillEncrypt('VECTOR', [3, 3, 2, 5]), [3, 3, 2, 5]), 'VECTOR');
  assert.equal(hillDecrypt(hillEncrypt('TENSOR', [5, 8, 17, 3]), [5, 8, 17, 3]), 'TENSOR');

  // 6. Toy RSA (n=33, e=3, d=7) 對全部 A..Z 26 字母 100% 無碰撞雙射
  const fullAlpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  assert.equal(toyRsaDecrypt(toyRsaEncrypt(fullAlpha, 3, 33), 7, 33), fullAlpha);
  assert.equal(toyRsaDecrypt(toyRsaEncrypt('QUBIT', 3, 33), 7, 33), 'QUBIT');
});

test('第 7 章與第 8 章共 14 道全新關卡密文皆可數學逆向還原至唯一正確答案', () => {
  assert.equal(CHAPTER_7.levels.length, 7);
  assert.equal(CHAPTER_8.levels.length, 7);

  const byId = new Map(CHAPTERS.flatMap((c) => c.levels).map((l) => [l.id, l]));

  assert.equal(bifidDecrypt(byId.get('7-1')!.ciphertext!, ''), 'SIGNAL');
  assert.equal(bifidDecrypt(byId.get('7-2')!.ciphertext!, 'RADAR'), 'BEACON');
  assert.equal(autokeyDecrypt(byId.get('7-3')!.ciphertext!, 'WIRE'), 'TELETYPE');
  assert.equal(autokeyDecrypt(byId.get('7-4')!.ciphertext!, 'PULSE'), 'INTERCEPT');
  assert.equal(baudotDecrypt(byId.get('7-5')!.ciphertext!), 'HOTLINE');
  assert.equal(autokeyDecrypt(railFenceDecrypt(byId.get('7-6')!.ciphertext!, 2), 'KEY'), 'RELAY');
  assert.equal(
    atbashTransform(vigenereDecrypt(columnarDecrypt(byId.get('7-7')!.ciphertext!, 'WAR'), 'COLD')),
    'MAINFRAME',
  );

  assert.equal(nihilistDecrypt(byId.get('8-1')!.ciphertext!, '', 'KEY'), 'MATRIX');
  assert.equal(nihilistDecrypt(byId.get('8-2')!.ciphertext!, 'PRISM', 'RAY'), 'PHOTON');
  assert.equal(hillDecrypt(byId.get('8-3')!.ciphertext!, [3, 3, 2, 5]), 'VECTOR');
  assert.equal(hillDecrypt(byId.get('8-4')!.ciphertext!, [5, 8, 17, 3]), 'TENSOR');
  assert.equal(toyRsaDecrypt(byId.get('8-5')!.ciphertext!, 7, 33), 'QUBIT');
  assert.equal(hillDecrypt(hexXorDecrypt(byId.get('8-6')!.ciphertext!, 0x2a), [3, 3, 2, 5]), 'QUANTA');
  assert.equal(
    atbashTransform(vigenereDecrypt(bifidDecrypt(byId.get('8-7')!.ciphertext!, 'CROWN'), 'SIGMA')),
    'SOVEREIGN',
  );
});

test('IC 自動診斷器可正確識別 Baudot 與 Nihilist 特徵，且支援 27 種工具牆與 52 篇典藏白名單', () => {
  const dBaudot = analyzeCiphertext(baudotEncrypt('HOTLINE'));
  assert.ok(dBaudot.suggestion.includes('Baudot'));

  const dNihilist = analyzeCiphertext(nihilistEncrypt('MATRIX', '', 'KEY'));
  assert.ok(dNihilist.suggestion.includes('Nihilist'));

  assert.equal(SUPPORTED_TOOL_WALL_KINDS.length, 27);
  assert.equal(CODEX_ENTRIES.length, 52);

  // 驗證第 7-8 章每個關卡的 codexUnlockId 皆為合法註冊 ID
  const validCodex = new Set(CODEX_ENTRIES.map((c) => c.id));
  for (const lv of [...CHAPTER_7.levels, ...CHAPTER_8.levels]) {
    assert.ok(lv.codexUnlockId && validCodex.has(lv.codexUnlockId), `${lv.id} codexUnlockId 無效`);
  }
});

test('v2.0.0 預設存檔、新旗標與第 7–8 章成就評估正確無誤', () => {
  let save = createDefaultSave();
  assert.equal(save.unlocked[7], 0);
  assert.equal(save.unlocked[8], 0);
  assert.equal(save.flags.usedExplodedView, false);
  assert.equal(save.flags.usedMinimap, false);
  assert.equal(save.flags.usedPipeline, false);

  save = setFlag(save, 'usedExplodedView').save;
  assert.ok(save.achievements.includes('exploded_inspector'));

  for (const ch of CHAPTERS) {
    ch.levels.forEach((lv, idx) => {
      save = markSolved(save, lv.id, ch.index, idx, lv.answer, {
        timeSec: 18,
        hintsUsed: 0,
        attempts: 1,
        codexUnlockId: lv.codexUnlockId,
      }).save;
    });
  }

  assert.equal(Object.keys(save.records).length, 56);
  assert.equal(save.unlockedCodex.length, 52);
  assert.ok(save.achievements.includes('all_56_clear'));
  assert.ok(save.achievements.includes('stars_168'));
  assert.ok(save.achievements.includes('quantum_sovereign'));
  assert.ok(save.achievements.includes('codex_all_52'));
  assert.equal(evaluateAllAchievements(save).length, 0);
});

test('v2.0.0 核心型別契約檢查', () => {
  const machines: MachineKind[] = ['teletype', 'quantum'];
  const themes: WallTheme[] = ['teletypeGreen', 'quantumViolet'];
  const tools: ToolWallKind[] = ['autokey', 'baudot', 'hill', 'nihilist', 'rsa'];
  const algos: ChallengeAlgo[] = ['bifid', 'autokey', 'baudot', 'nihilist'];
  assert.equal(machines.length, 2);
  assert.equal(themes.length, 2);
  assert.equal(tools.length, 5);
  assert.equal(algos.length, 4);
});
