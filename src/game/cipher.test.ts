import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  atbashTransform,
  bigramFrequency,
  bruteForceCaesar,
  caesarDecrypt,
  caesarEncrypt,
  decodeMorse,
  encodeMorse,
  inverseMap,
  keywordTable,
  normalize,
  polybiusDecrypt,
  polybiusEncrypt,
  progressiveCaesarDecrypt,
  progressiveCaesarEncrypt,
  railFenceDecrypt,
  railFenceEncrypt,
  rotorStepDecrypt,
  rotorStepEncrypt,
  substitutionDecrypt,
  substitutionEncrypt,
  substitutionPermutation,
  vigenereDecrypt,
  vigenereEncrypt,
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

test('漸進凱薩加密解密來回還原（2-5 STAIRS 驗證）', () => {
  const enc = progressiveCaesarEncrypt('STAIRS', 1, 1);
  assert.equal(enc, 'TVDMWY');
  assert.equal(progressiveCaesarDecrypt(enc, 1, 1), 'STAIRS');
});

test('ROT13 兩次回到原文', () => {
  const enc = caesarEncrypt('SHIELD', 13);
  assert.equal(caesarEncrypt(enc, 13), 'SHIELD');
});

test('暴力列舉包含明文', () => {
  const enc = caesarEncrypt('FORUM', 4);
  const rows = bruteForceCaesar(enc);
  assert.equal(rows.length, 26);
  assert.ok(rows.includes('FORUM'));
});

test('替換表加密後可反轉還原', () => {
  const map = substitutionPermutation(11);
  const inv = inverseMap(map);
  const enc = substitutionEncrypt('PRAYER', map);
  assert.equal(substitutionDecrypt(enc, map), 'PRAYER');
  const dec = enc.split('').map((ch) => inv[ch]).join('');
  assert.equal(dec, 'PRAYER');
});

test('關鍵字建表不含重複字母且覆蓋 26 字母', () => {
  const map = keywordTable('CIPHER');
  const values = Object.values(map);
  assert.equal(new Set(values).size, 26);
  assert.equal(values.length, 26);
});

test('摩斯電碼編碼與解碼來回還原', () => {
  const code = encodeMorse('RADIO');
  assert.equal(code, '.-. .- -.. .. ---');
  assert.equal(decodeMorse(code), 'RADIO');
});

test('Atbash 鏡像對稱轉換', () => {
  const enc = atbashTransform('MIRROR');
  assert.equal(enc, 'NRIILI');
  assert.equal(atbashTransform(enc), 'MIRROR');
});

test('柵欄換位加密解密來回還原（2 軌與 3 軌）', () => {
  const enc2 = railFenceEncrypt('CLOCKWORK', 2);
  assert.equal(railFenceDecrypt(enc2, 2), 'CLOCKWORK');
  const enc3 = railFenceEncrypt('CHRONOMETER', 3);
  assert.equal(railFenceDecrypt(enc3, 3), 'CHRONOMETER');
});

test('波利比奧斯 5×5 棋盤編碼與解碼', () => {
  const code = polybiusEncrypt('VAULT');
  assert.equal(code, '51 11 45 31 44');
  assert.equal(polybiusDecrypt(code), 'VAULT');
});

test('維吉尼亞多表加密解密來回還原', () => {
  const enc = vigenereEncrypt('NIGHTSHIFT', 'WATCH');
  assert.notEqual(enc, 'NIGHTSHIFT');
  assert.equal(vigenereDecrypt(enc, 'WATCH'), 'NIGHTSHIFT');
});

test('雙轉輪階進加密解密來回還原', () => {
  const enc = rotorStepEncrypt('ENIGMA', 2, 1, 1, 2);
  assert.notEqual(enc, 'ENIGMA');
  assert.equal(rotorStepDecrypt(enc, 2, 1, 1, 2), 'ENIGMA');
});

test('雙字母頻率統計正確回傳排行', () => {
  const top = bigramFrequency('THE THERE THAT THEN', 3);
  assert.equal(top[0][0], 'TH');
  assert.ok(top[0][1] >= 4);
});

test('全部 8 章共 56 關資料完整、正規化、含三階提示且索引精準對應答案', () => {
  assert.equal(CHAPTERS.length, 8);
  const total = CHAPTERS.reduce((sum, ch) => sum + ch.levels.length, 0);
  assert.equal(total, 56);

  for (const ch of CHAPTERS) {
    for (const level of ch.levels) {
      assert.ok(level.answer.length > 0, `${level.id} 答案為空`);
      assert.equal(level.answer, normalize(level.answer), `${level.id} 答案未正規化`);
      assert.equal(level.hints.length, 3, `${level.id} 缺少三階提示`);
      if (ch.index >= 2) {
        assert.ok(level.ciphertext && level.ciphertext.length > 0, `${level.id} 缺密文`);
      }
      // 驗證第一章凡有 italic 索引的關卡，其標記字元串接後 100% 等於答案！
      const marked = level.wall
        .flatMap((line) => line.italic.map((idx) => line.text[idx] ?? ''))
        .join('');
      if (marked.length > 0) {
        assert.equal(normalize(marked), level.answer, `${level.id} 斜體標記字元 (${marked}) 與答案 (${level.answer}) 不符`);
      }
    }
  }
});
