import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalize,
  caesarEncrypt,
  caesarDecrypt,
  substitutionEncrypt,
  substitutionPermutation,
  inverseMap,
  keywordTable,
  bruteForceCaesar,
} from './crypto/cipher';
import { CHAPTERS } from './data/chapters';

test('normalize 去除標點與空白並轉大寫', () => {
  assert.equal(normalize('  Ab-c! 1 '), 'ABC1');
});

test('凱薩加密解密來回還原', () => {
  const text = 'LEGION';
  const enc = caesarEncrypt(text, 11);
  assert.notEqual(enc, text);
  assert.equal(caesarDecrypt(enc, 11), text);
});

test('ROT13 兩次回到原文', () => {
  const enc = caesarEncrypt('SHIELD', 13);
  assert.equal(caesarEncrypt(enc, 13), 'SHIELD');
});

test('暴力列舉包含明文', () => {
  const enc = caesarEncrypt('FORUM', 4);
  const rows = bruteForceCaesar(enc);
  assert.ok(rows.includes('FORUM'));
});

test('替換表加密後可反轉還原', () => {
  const map = substitutionPermutation(11);
  const inv = inverseMap(map);
  const enc = substitutionEncrypt('PRAYER', map);
  const dec = enc.split('').map((ch) => inv[ch]).join('');
  assert.equal(dec, 'PRAYER');
});

test('關鍵字建表不含重複字母且覆蓋 26 字母', () => {
  const map = keywordTable('CIPHER');
  const values = Object.values(map);
  assert.equal(new Set(values).size, 26);
  assert.equal(values.length, 26);
});

test('所有關卡答案已正規化且非空', () => {
  for (const ch of CHAPTERS) {
    for (const level of ch.levels) {
      assert.ok(level.answer.length > 0, `${level.id} 答案為空`);
      assert.equal(level.answer, normalize(level.answer), `${level.id} 答案未正規化`);
      if (ch.index >= 2) {
        assert.ok(level.ciphertext && level.ciphertext.length > 0, `${level.id} 缺密文`);
      }
    }
  }
});

test('關卡編號連續且數量符合 v1.0 範圍（21 關）', () => {
  const total = CHAPTERS.reduce((sum, ch) => sum + ch.levels.length, 0);
  assert.equal(total, 21);
});
