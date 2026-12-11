import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultSave,
  evaluateAllAchievements,
  loadSave,
  markSolved,
  persistSave,
  resetSave,
  setFlag,
} from './state/save';
import type { ChallengeAlgo, MachineKind, ToolWallKind, WallTheme } from './types';

function createMockStorage(initial: Record<string, string> = {}): Storage {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

function withMockStorage(initial: Record<string, string>, fn: (storage: Storage) => void): void {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const mock = createMockStorage(initial);
  Object.defineProperty(globalThis, 'localStorage', {
    value: mock,
    configurable: true,
    writable: true,
  });
  try {
    fn(mock);
  } finally {
    if (desc) {
      Object.defineProperty(globalThis, 'localStorage', desc);
    } else {
      delete (globalThis as Record<string, unknown>).localStorage;
    }
  }
}

test('v1.3.0 預設存檔包含第 6 章初始進度與 4 項新探索旗標', () => {
  const save = createDefaultSave();
  assert.equal(save.version, 2);
  assert.equal(save.unlocked[1], 0);
  assert.equal(save.unlocked[5], 0);
  assert.equal(save.unlocked[6], 0);
  assert.equal(save.flags.walkedBetweenRooms, false);
  assert.equal(save.flags.backtrackedRoom, false);
  assert.equal(save.flags.used3DKeyboard, false);
  assert.equal(save.flags.readGlassSignage, false);
});

test('向下相容 v1.0.0（save-v1）存檔：完整遷移舊進度並補齊第 5–6 章與新旗標', () => {
  const legacyV1 = {
    unlocked: { 1: 4, 2: 2 },
    solved: { '1-1': 'CIPHER', '1-2': 'NIGHT' },
    drafts: { '2-1': { shift: 3 } },
  };
  withMockStorage({ 'cipher-museum-save-v1': JSON.stringify(legacyV1) }, (storage) => {
    const loaded = loadSave();
    assert.equal(loaded.version, 2);
    assert.equal(loaded.unlocked[1], 4);
    assert.equal(loaded.unlocked[2], 2);
    assert.equal(loaded.unlocked[5], 0);
    assert.equal(loaded.unlocked[6], 0);
    assert.equal(loaded.solved['1-1'], 'CIPHER');
    assert.equal(loaded.records['1-1']?.stars, 3);
    assert.equal(loaded.records['1-2']?.answer, 'NIGHT');
    assert.equal(loaded.flags.walkedBetweenRooms, false);
    assert.equal(loaded.flags.backtrackedRoom, false);
    assert.equal(loaded.flags.used3DKeyboard, false);
    assert.equal(loaded.flags.readGlassSignage, false);
    // 遷移後應同步寫入 v2 鍵值
    assert.ok(storage.getItem('cipher-museum-save-v2'));
  });
});

test('向下相容 v1.1.0 / v1.2.0（save-v2）存檔：無第 6 章與新旗標時自動補齊且不遺失舊紀錄', () => {
  const legacyV2 = {
    version: 2,
    unlocked: { 1: 7, 2: 7, 3: 3, 4: 1, 5: 2 },
    solved: { '5-1': 'VAULT', '5-2': 'KEYED' },
    records: {
      '5-1': { answer: 'VAULT', stars: 3, bestTimeSec: 18, hintsUsed: 0, attempts: 1, solvedAt: 1700000000000 },
    },
    drafts: {},
    notes: { '5-1': '22-1-21-12-20' },
    unlockedCodex: ['steganography'],
    achievements: ['first_crack', 'a1z26_solver'],
    flags: {
      usedWorkbench: true,
      usedFlashlight: true,
      usedInspect: false,
      usedShowcase: true,
      testedShowcase: false,
      usedAnalyzer: true,
      usedKeypad: false,
    },
    challenge: { totalSolved: 4, currentStreak: 2, bestStreak: 4, dailySolvedDate: '2026-12-09' },
    settings: { sensitivity: 1.25, fov: 72, quality: 'balanced', reducedMotion: true, sfxVolume: 0.6, ambientVolume: 0.3, muted: false },
  };

  withMockStorage({ 'cipher-museum-save-v2': JSON.stringify(legacyV2) }, () => {
    const loaded = loadSave();
    assert.equal(loaded.unlocked[1], 7);
    assert.equal(loaded.unlocked[5], 2);
    assert.equal(loaded.unlocked[6], 0);
    assert.equal(loaded.records['5-1']?.bestTimeSec, 18);
    assert.equal(loaded.notes['5-1'], '22-1-21-12-20');
    assert.equal(loaded.flags.usedWorkbench, true);
    assert.equal(loaded.flags.usedAnalyzer, true);
    assert.equal(loaded.flags.walkedBetweenRooms, false);
    assert.equal(loaded.flags.backtrackedRoom, false);
    assert.equal(loaded.flags.used3DKeyboard, false);
    assert.equal(loaded.flags.readGlassSignage, false);
    assert.equal(loaded.settings.fov, 72);
    assert.equal(loaded.settings.reducedMotion, true);
  });
});

test('v1.3.0 四項新探索旗標可正確設定、持久化並具冪等性', () => {
  withMockStorage({}, () => {
    let save = resetSave();
    const flagNames = [
      'walkedBetweenRooms',
      'backtrackedRoom',
      'used3DKeyboard',
      'readGlassSignage',
    ] as const;

    for (const flag of flagNames) {
      const first = setFlag(save, flag);
      save = first.save;
      assert.equal(save.flags[flag], true);

      // 重複設定應為冪等操作且不重複觸發成就
      const second = setFlag(save, flag);
      assert.equal(second.newAchievements.length, 0);
      assert.equal(second.save, save);
    }

    const reloaded = loadSave();
    assert.equal(reloaded.flags.walkedBetweenRooms, true);
    assert.equal(reloaded.flags.backtrackedRoom, true);
    assert.equal(reloaded.flags.used3DKeyboard, true);
    assert.equal(reloaded.flags.readGlassSignage, true);
  });
});

test('第 6 章關卡進度（6-1 至 6-7）可正確遞增解鎖並持久化至 localStorage', () => {
  withMockStorage({}, () => {
    let save = resetSave();
    const ch6Answers = ['ORBIT', 'PULSE', 'COMET', 'STAR', 'NOVA', 'ZENITH', 'ECLIPSE'];

    ch6Answers.forEach((ans, idx) => {
      const levelId = `6-${idx + 1}`;
      const res = markSolved(save, levelId, 6, idx, ans, {
        timeSec: 25 + idx * 5,
        hintsUsed: idx === 0 ? 0 : 1,
        attempts: 1,
      });
      save = res.save;
      assert.equal(save.unlocked[6], idx + 1);
      assert.equal(save.solved[levelId], ans);
      assert.equal(save.records[levelId]?.stars, idx === 0 ? 3 : 2);
    });

    // 重玩較前關卡時不應回退 unlocked[6] 最高解鎖進度
    const replay = markSolved(save, '6-2', 6, 1, 'PULSE', {
      timeSec: 15,
      hintsUsed: 0,
      attempts: 1,
    });
    save = replay.save;
    assert.equal(save.unlocked[6], 7);
    assert.equal(save.records['6-2']?.stars, 3);
    assert.equal(save.records['6-2']?.bestTimeSec, 15);

    persistSave(save);
    const reloaded = loadSave();
    assert.equal(reloaded.unlocked[6], 7);
    assert.equal(Object.keys(reloaded.records).filter((id) => id.startsWith('6-')).length, 7);
    assert.equal(reloaded.records['6-7']?.answer, 'ECLIPSE');
  });
});

test('evaluateAllAchievements 白名單防護：不產生重複 ID 且僅回傳已註冊成就', () => {
  const save = createDefaultSave();
  save.flags.walkedBetweenRooms = true;
  save.flags.backtrackedRoom = true;
  save.flags.used3DKeyboard = true;
  save.flags.readGlassSignage = true;
  for (let i = 1; i <= 7; i += 1) {
    save.records[`6-${i}`] = {
      answer: 'ASTRO',
      stars: 3,
      bestTimeSec: 15,
      hintsUsed: 0,
      attempts: 1,
      solvedAt: Date.now(),
    };
  }

  const firstPass = evaluateAllAchievements(save);
  assert.equal(new Set(firstPass).size, firstPass.length);
  save.achievements = [...firstPass];
  const secondPass = evaluateAllAchievements(save);
  assert.equal(secondPass.length, 0);
});

test('v1.3.0 核心型別契約檢查（第 6 章機型、主題、工具牆與挑戰演算法）', () => {
  const machine: MachineKind = 'observatory';
  const theme: WallTheme = 'observatoryBlue';
  const tools: ToolWallKind[] = ['columnar', 'tapcode', 'playfair', 'bifid'];
  const algos: ChallengeAlgo[] = ['columnar', 'tapcode', 'xor'];
  assert.equal(machine, 'observatory');
  assert.equal(theme, 'observatoryBlue');
  assert.equal(tools.length, 4);
  assert.equal(algos.length, 3);
});
