import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MORSE, COMMON_WORDS, COMMON_BIGRAMS } from './data/toolData';
import { CHAPTERS } from './data/chapters';

test('摩斯表覆蓋 26 個英文字母', () => {
  assert.equal(Object.keys(MORSE).length, 26);
  for (let i = 65; i <= 90; i += 1) {
    assert.ok(MORSE[String.fromCharCode(i)]);
  }
});

test('常見字與雙字母清單非空', () => {
  assert.ok(COMMON_WORDS.length >= 8);
  assert.ok(COMMON_BIGRAMS.length >= 8);
});

test('所有工具牆種類皆受支援，窮舉列表含 26 行', () => {
  const supported = new Set([
    'morse', 'brute26', 'frequency', 'shiftWheel',
    'substitution', 'commonWords', 'bigram', 'keywordTable',
  ]);
  for (const ch of CHAPTERS) {
    for (const level of ch.levels) {
      if (!level.toolWall) continue;
      assert.ok(supported.has(level.toolWall.kind), `${level.id} 未支援 ${level.toolWall.kind}`);
      if (level.toolWall.kind === 'brute26') {
        const rows = level.toolWall.data as string[];
        assert.equal(rows.length, 26, `${level.id} 窮舉行數不足`);
      }
    }
  }
});
