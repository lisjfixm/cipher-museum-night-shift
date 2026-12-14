import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS } from './data/chapters';
import { MORSE, COMMON_WORDS, COMMON_BIGRAMS } from './data/toolData';

test('摩斯表覆蓋 26 個英文字母', () => {
  assert.equal(Object.keys(MORSE).length, 26);
  assert.equal(MORSE.R, '.-.');
  assert.equal(MORSE.O, '---');
});

test('常見字與雙字母清單非空', () => {
  assert.ok(COMMON_WORDS.includes('THE'));
  assert.ok(COMMON_BIGRAMS.includes('TH'));
});

test('所有工具牆種類皆受支援，窮舉列表含 26 行，且第 3 章工具牆絕不洩漏完整答案表', () => {
  const supported = new Set([
    'morse',
    'brute26',
    'frequency',
    'shiftWheel',
    'substitution',
    'commonWords',
    'bigram',
    'keywordTable',
    'atbash',
    'railFence',
    'polybius',
    'vigenere',
    'rotor',
    'a1z26',
    'baconian',
    'affine',
    'xor',
    'composite',
    'columnar',
    'tapcode',
    'playfair',
    'bifid',
    'autokey',
    'baudot',
    'hill',
    'nihilist',
    'rsa',
    'grille',
    'fourSquare',
    'adfgx',
    'none',
  ]);
  for (const ch of CHAPTERS) {
    for (const lv of ch.levels) {
      if (!lv.toolWall) continue;
      assert.ok(supported.has(lv.toolWall.kind), `不支援的工具牆：${lv.toolWall.kind}`);
      if (lv.toolWall.kind === 'brute26') {
        const rows = lv.toolWall.data as string[];
        assert.equal(rows.length, 26, `${lv.id} 窮舉列數不為 26`);
      }
      if (ch.index === 3 && lv.toolWall.kind !== 'keywordTable') {
        const data = (lv.toolWall.data ?? {}) as Record<string, unknown>;
        assert.equal(data.map, undefined, `${lv.id} 工具牆不應洩漏完整 map 答案表`);
      }
    }
  }
});
