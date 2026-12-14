import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultSave,
  exportSaveBackup,
  importSaveBackup,
  loadSave,
  parseSaveBackup,
  persistSave,
} from './state/save';

function createMockStorage(initial: Record<string, string> = {}): Storage {
  const store = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => void store.delete(key),
    setItem: (key: string, value: string) => void store.set(key, String(value)),
  };
}

function withMockStorage(initial: Record<string, string>, fn: (storage: Storage) => void): void {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    value: createMockStorage(initial),
    configurable: true,
    writable: true,
  });
  try {
    fn((globalThis as unknown as { localStorage: Storage }).localStorage);
  } finally {
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc);
    else delete (globalThis as Record<string, unknown>).localStorage;
  }
}

test('v2.5 預設設定含自動畫質、高對比與放大文字開關', () => {
  const settings = createDefaultSave().settings;
  assert.equal(settings.autoQuality, true);
  assert.equal(settings.highContrast, false);
  assert.equal(settings.largeText, false);
  assert.equal(settings.quality, 'high');
});

test('舊版存檔缺少新設定欄位時自動補齊預設值', () => {
  const legacy = createDefaultSave();
  const { autoQuality: _a, highContrast: _h, largeText: _l, ...oldSettings } = legacy.settings;
  withMockStorage({ 'cipher-museum-save-v2': JSON.stringify({ ...legacy, settings: oldSettings }) }, () => {
    const loaded = loadSave();
    assert.equal(loaded.settings.autoQuality, true);
    assert.equal(loaded.settings.highContrast, false);
    assert.equal(loaded.settings.largeText, false);
  });
});

test('主存檔損壞時自動改用備援槽，不丟失進度', () => {
  withMockStorage({}, (storage) => {
    const first = createDefaultSave();
    first.solved['1-1'] = 'ANSWER';
    first.records['1-1'] = { answer: 'ANSWER', stars: 3, bestTimeSec: 10, hintsUsed: 0, attempts: 1, solvedAt: 1 };
    persistSave(first);
    persistSave({ ...first, workshopCreated: 5 });
    storage.setItem('cipher-museum-save-v2', '{broken json');
    const loaded = loadSave();
    assert.equal(loaded.solved['1-1'], 'ANSWER');
  });
});

test('主存檔與備援皆損壞時回退預設存檔而不拋錯', () => {
  withMockStorage(
    { 'cipher-museum-save-v2': 'nope', 'cipher-museum-save-v2-backup': '[]' },
    () => {
      const loaded = loadSave();
      assert.equal(loaded.version, 2);
      assert.deepEqual(loaded.solved, {});
    },
  );
});

test('parseSaveBackup 不寫入儲存空間，importSaveBackup 才會寫入', () => {
  withMockStorage({}, (storage) => {
    const source = createDefaultSave();
    source.workshopCreated = 7;
    const code = exportSaveBackup(source);
    const parsed = parseSaveBackup(code);
    assert.equal(parsed?.workshopCreated, 7);
    assert.equal(storage.getItem('cipher-museum-save-v2'), null);
    importSaveBackup(code);
    assert.ok(storage.getItem('cipher-museum-save-v2'));
  });
});

test('無效備份碼回傳 null', () => {
  assert.equal(parseSaveBackup('CMSAVE-%%%'), null);
  assert.equal(parseSaveBackup(''), null);
});
