import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStars,
  createDefaultSave,
  markSolved,
  recordChallengeResult,
  saveNote,
  setFlag,
} from './state/save';
import { CHAPTERS } from './data/chapters';
import { ACHIEVEMENTS } from './data/achievements';
import { CODEX_ENTRIES } from './data/codex';
import { generateChallenge, getDailyChallenge } from './data/challenge';
import {
  a1z26Decrypt,
  a1z26Encrypt,
  affineDecrypt,
  affineEncrypt,
  analyzeCiphertext,
  baconianDecrypt,
  baconianEncrypt,
  hexXorDecrypt,
  hexXorEncrypt,
  indexOfCoincidence,
  isAnswerEqual,
} from './crypto/cipher';
import type { ChallengeAlgo } from './types';

test('星級計算規則：0提示=3星，1提示=2星，2+提示=1星', () => {
  assert.equal(computeStars(0), 3);
  assert.equal(computeStars(1), 2);
  assert.equal(computeStars(2), 1);
  assert.equal(computeStars(3), 1);
});

test('markSolved 正確解鎖關卡、典藏與首殺／三星／速通成就', () => {
  const base = createDefaultSave();
  const res = markSolved(base, '1-1', 1, 0, 'CIPHER', {
    timeSec: 12,
    hintsUsed: 0,
    attempts: 1,
    codexUnlockId: 'steganography',
  });
  assert.equal(res.stars, 3);
  assert.equal(res.save.unlocked[1], 1);
  assert.ok(res.save.unlockedCodex.includes('steganography'));
  assert.ok(res.newAchievements.includes('first_crack'));
  assert.ok(res.newAchievements.includes('first_three_star'));
  assert.ok(res.newAchievements.includes('speed_demon'));
});

test('探索旗標（工作台、鑑賞室、試打、診斷器、虛擬鍵盤）與筆記正確觸發成就', () => {
  let s = createDefaultSave();
  const r1 = setFlag(s, 'usedWorkbench');
  s = r1.save;
  assert.ok(r1.newAchievements.includes('use_workbench'));
  const r2 = setFlag(s, 'usedShowcase');
  s = r2.save;
  assert.ok(r2.newAchievements.includes('showcase_visitor'));
  const r3 = setFlag(s, 'testedShowcase');
  s = r3.save;
  assert.ok(r3.newAchievements.includes('showcase_tester'));
  const r4 = setFlag(s, 'usedAnalyzer');
  s = r4.save;
  assert.ok(r4.newAchievements.includes('use_analyzer'));
  const r5 = setFlag(s, 'usedKeypad');
  s = r5.save;
  assert.ok(r5.newAchievements.includes('use_keypad'));
  const r6 = saveNote(s, '1-1', 'C I P H E R');
  assert.ok(r6.newAchievements.includes('write_note'));
});

test('v1.2.0 新增算術／位元密碼演算法往返加解密與 IC 診斷器正確無誤', () => {
  assert.equal(a1z26Decrypt(a1z26Encrypt('VAULT')), 'VAULT');
  assert.equal(baconianDecrypt(baconianEncrypt('KEYED')), 'KEYED');
  assert.equal(affineDecrypt(affineEncrypt('CLOCK', 5, 8), 5, 8), 'CLOCK');
  assert.equal(hexXorDecrypt(hexXorEncrypt('NIGHT', 0x20), 0x20), 'NIGHT');

  const ic = indexOfCoincidence('THE QUICK BROWN FOX JUMPS OVER THE LAZY DOG AND THE CLOCK');
  assert.ok(ic > 0.03 && ic < 0.12);

  const diagHex = analyzeCiphertext('6E 69 67 68 74');
  assert.ok(diagHex.suggestion.includes('XOR') || diagHex.suggestion.includes('十六進位'));

  const diagNum = analyzeCiphertext('22-1-21-12-20');
  assert.ok(diagNum.suggestion.includes('A1Z26'));

  const diagBacon = analyzeCiphertext('ABABA AABAA BAAAB AABAA AAABB');
  assert.ok(diagBacon.suggestion.includes('培根'));
});

test('無限密碼挑戰全部 19 種演算法皆能穩定產生且驗證答案', () => {
  const algos: ChallengeAlgo[] = [
    'caesar',
    'atbash',
    'railFence',
    'vigenere',
    'morse',
    'keyword',
    'a1z26',
    'baconian',
    'affine',
    'columnar',
    'tapcode',
    'xor',
    'bifid',
    'autokey',
    'baudot',
    'nihilist',
    'grille',
    'fourSquare',
    'adfgx',
  ];
  for (const algo of algos) {
    const p = generateChallenge('medium', 20261210, algo);
    assert.ok(p.ciphertext.length > 0, `${algo} 密文為空`);
    assert.ok(p.answer.length >= 4, `${algo} 答案過短`);
    assert.ok(isAnswerEqual(p.answer, p.answer));
  }
  const daily1 = getDailyChallenge(new Date('2026-12-10T00:00:00Z'));
  const daily2 = getDailyChallenge(new Date('2026-12-10T12:00:00Z'));
  assert.equal(daily1.answer, daily2.answer);
});

test('挑戰連勝紀錄正確累計與歸零並解鎖成就', () => {
  let s = createDefaultSave();
  for (let i = 0; i < 3; i += 1) {
    s = recordChallengeResult(s, true, i === 0).save;
  }
  assert.equal(s.challenge.currentStreak, 3);
  assert.equal(s.challenge.bestStreak, 3);
  assert.ok(s.achievements.includes('challenge_first'));
  assert.ok(s.achievements.includes('challenge_streak_3'));
  s = recordChallengeResult(s, false).save;
  assert.equal(s.challenge.currentStreak, 0);
  assert.equal(s.challenge.bestStreak, 3);
});

test('v2.1.0 規模驗證：9 大展區 63 關、60 篇典藏與 90 項成就', () => {
  assert.equal(CHAPTERS.length, 9);
  const totalLevels = CHAPTERS.reduce((sum, c) => sum + c.levels.length, 0);
  assert.equal(totalLevels, 63);
  assert.equal(CODEX_ENTRIES.length, 60);
  assert.equal(ACHIEVEMENTS.length, 90);
});
