// localStorage 存檔 v2（v1.3.0 擴充 6 章與連通展間／3D 鍵盤探索旗標）：完整向下相容 v1.0.0 / v1.1.0 / v1.2.0 存檔。

import type { GameSettings, LevelRecord } from '../types';
import { CODEX_ENTRIES } from '../data/codex';
import { ACHIEVEMENTS, evaluateAchievements } from '../data/achievements';

const SAVE_KEY_V2 = 'cipher-museum-save-v2';
const SAVE_KEY_V1 = 'cipher-museum-save-v1';

export interface SaveData {
  version: 2;
  /** 已解鎖到的關卡編號（依章節記錄最大索引，支援第 1–8 章）。 */
  unlocked: Record<number, number>;
  /** 相容舊版：已解開的關卡 id 與答案。 */
  solved: Record<string, string>;
  /** 詳細關卡紀錄（星級、最佳時間、提示次數）。 */
  records: Record<string, LevelRecord>;
  /** 工具牆草稿／替換對照（關卡 id → 任意狀態）。 */
  drafts: Record<string, unknown>;
  /** 每關獨立夜班推理筆記。 */
  notes: Record<string, string>;
  /** 已解鎖館長典藏 ID。 */
  unlockedCodex: string[];
  /** 已解鎖成就 ID。 */
  achievements: string[];
  /** 探索旗標（含 v1.3.0 與 v2.0.0 擴充旗標）。 */
  flags: {
    usedWorkbench: boolean;
    usedFlashlight: boolean;
    usedInspect: boolean;
    usedShowcase: boolean;
    testedShowcase: boolean;
    usedAnalyzer: boolean;
    usedKeypad: boolean;
    walkedBetweenRooms?: boolean;
    backtrackedRoom?: boolean;
    used3DKeyboard?: boolean;
    readGlassSignage?: boolean;
    usedExplodedView?: boolean;
    usedMinimap?: boolean;
    usedPipeline?: boolean;
  };
  /** 無限挑戰統計。 */
  challenge: {
    totalSolved: number;
    currentStreak: number;
    bestStreak: number;
    dailySolvedDate: string | null;
  };
  /** 玩家偏好設定。 */
  settings: GameSettings;
}

export const DEFAULT_SETTINGS: GameSettings = {
  sensitivity: 1.0,
  fov: 68,
  quality: 'high',
  reducedMotion: false,
  sfxVolume: 0.8,
  ambientVolume: 0.45,
  muted: false,
};

const INITIAL_CODEX = CODEX_ENTRIES.filter((e) => !e.unlockByLevel).map((e) => e.id);
const VALID_CODEX_IDS = new Set(CODEX_ENTRIES.map((e) => e.id));

export function createDefaultSave(): SaveData {
  return {
    version: 2,
    unlocked: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0 },
    solved: {},
    records: {},
    drafts: {},
    notes: {},
    unlockedCodex: [...INITIAL_CODEX],
    achievements: [],
    flags: {
      usedWorkbench: false,
      usedFlashlight: false,
      usedInspect: false,
      usedShowcase: false,
      testedShowcase: false,
      usedAnalyzer: false,
      usedKeypad: false,
      walkedBetweenRooms: false,
      backtrackedRoom: false,
      used3DKeyboard: false,
      readGlassSignage: false,
      usedExplodedView: false,
      usedMinimap: false,
      usedPipeline: false,
    },
    challenge: {
      totalSolved: 0,
      currentStreak: 0,
      bestStreak: 0,
      dailySolvedDate: null,
    },
    settings: { ...DEFAULT_SETTINGS },
  };
}

/**
 * 統一評估所有成就（含 v1.3.0 與 v2.0.0 新增章節與探索成就）。
 * 嚴格以 ACHIEVEMENTS 清單為白名單防護，避免解鎖未定義之成就 ID。
 */
export function evaluateAllAchievements(save: SaveData): string[] {
  const validIds = new Set(ACHIEVEMENTS.map((a) => a.id));
  const baseNew = evaluateAchievements(save).filter((id) => validIds.has(id));
  const seen = new Set<string>([...save.achievements, ...baseNew]);
  const extra: string[] = [];

  const tryUnlock = (id: string, condition: boolean) => {
    if (condition && validIds.has(id) && !seen.has(id)) {
      seen.add(id);
      extra.push(id);
    }
  };

  const solvedIds = Object.keys(save.records);
  const records = Object.values(save.records);
  const totalStars = records.reduce((sum, r) => sum + r.stars, 0);

  const ch6LevelIds = ['6-1', '6-2', '6-3', '6-4', '6-5', '6-6', '6-7'];
  const ch6Cleared = ch6LevelIds.every((id) => Boolean(save.records[id]));
  const ch6Perfect = ch6LevelIds.every((id) => (save.records[id]?.stars ?? 0) === 3);

  tryUnlock('ch6_clear', ch6Cleared);
  tryUnlock('ch6_perfect', ch6Perfect);
  tryUnlock('all_42_clear', solvedIds.length >= 42);
  tryUnlock('all_56_clear', solvedIds.length >= 56);
  tryUnlock('stars_126', totalStars >= 126);
  tryUnlock('stars_168', totalStars >= 168);

  tryUnlock('playfair_solver', Boolean(save.records['6-3']));
  tryUnlock('observatory_seal', Boolean(save.records['6-7']));

  tryUnlock('walk_between_rooms', Boolean(save.flags.walkedBetweenRooms));
  tryUnlock('backtrack_visitor', Boolean(save.flags.backtrackedRoom));
  tryUnlock('keycap_3d_typist', Boolean(save.flags.used3DKeyboard));
  tryUnlock('glass_wall_reader', Boolean(save.flags.readGlassSignage));
  tryUnlock('exploded_inspector', Boolean(save.flags.usedExplodedView));
  tryUnlock('codex_all_52', save.unlockedCodex.length >= 52);

  return [...baseNew, ...extra];
}

function getStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function loadSave(): SaveData {
  const storage = getStorage();
  const base = createDefaultSave();
  if (!storage) return base;
  try {
    const rawV2 = storage.getItem(SAVE_KEY_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<SaveData>;
      return {
        ...base,
        ...parsed,
        version: 2,
        unlocked: { ...base.unlocked, ...(parsed.unlocked ?? {}) },
        solved: parsed.solved ?? {},
        records: parsed.records ?? {},
        drafts: parsed.drafts ?? {},
        notes: parsed.notes ?? {},
        unlockedCodex: Array.from(new Set([...INITIAL_CODEX, ...(parsed.unlockedCodex ?? [])])),
        achievements: parsed.achievements ?? [],
        flags: { ...base.flags, ...(parsed.flags ?? {}) },
        challenge: { ...base.challenge, ...(parsed.challenge ?? {}) },
        settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      };
    }
    // 遷移舊版 v1.0.0 存檔
    const rawV1 = storage.getItem(SAVE_KEY_V1);
    if (rawV1) {
      const old = JSON.parse(rawV1) as {
        unlocked?: Record<number, number>;
        solved?: Record<string, string>;
        drafts?: Record<string, unknown>;
      };
      const migrated: SaveData = {
        ...base,
        unlocked: { ...base.unlocked, ...(old.unlocked ?? {}) },
        solved: old.solved ?? {},
        drafts: old.drafts ?? {},
      };
      for (const [levelId, answer] of Object.entries(migrated.solved)) {
        migrated.records[levelId] = {
          answer,
          stars: 3,
          bestTimeSec: 60,
          hintsUsed: 0,
          attempts: 1,
          solvedAt: Date.now(),
        };
      }
      persistSave(migrated);
      return migrated;
    }
  } catch {
    // 損壞資料時安全回退預設存檔
  }
  return base;
}

export function persistSave(data: SaveData): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(SAVE_KEY_V2, JSON.stringify(data));
  } catch {
    // 隱私模式或配額滿時不阻斷遊玩
  }
}

export function resetSave(): SaveData {
  const fresh = createDefaultSave();
  persistSave(fresh);
  return fresh;
}

export function computeStars(hintsUsed: number): number {
  if (hintsUsed <= 0) return 3;
  if (hintsUsed === 1) return 2;
  return 1;
}

export function markSolved(
  data: SaveData,
  levelId: string,
  chapter: number,
  levelIndex: number,
  answer: string,
  meta?: { timeSec?: number; hintsUsed?: number; attempts?: number; codexUnlockId?: string },
): { save: SaveData; newAchievements: string[]; stars: number } {
  const hintsUsed = meta?.hintsUsed ?? 0;
  const timeSec = Math.max(1, Math.round(meta?.timeSec ?? 30));
  const attempts = Math.max(1, meta?.attempts ?? 1);
  const stars = computeStars(hintsUsed);
  const prevRec = data.records[levelId];

  const mergedRecord: LevelRecord = prevRec
    ? {
        answer,
        stars: Math.max(prevRec.stars, stars),
        bestTimeSec: Math.min(prevRec.bestTimeSec, timeSec),
        hintsUsed: Math.min(prevRec.hintsUsed, hintsUsed),
        attempts: Math.min(prevRec.attempts, attempts),
        solvedAt: Date.now(),
      }
    : {
        answer,
        stars,
        bestTimeSec: timeSec,
        hintsUsed,
        attempts,
        solvedAt: Date.now(),
      };

  const codexSet = new Set(data.unlockedCodex.filter((id) => VALID_CODEX_IDS.has(id)));
  if (meta?.codexUnlockId && VALID_CODEX_IDS.has(meta.codexUnlockId)) codexSet.add(meta.codexUnlockId);
  for (const entry of CODEX_ENTRIES) {
    if (entry.unlockByLevel === levelId) codexSet.add(entry.id);
  }

  const next: SaveData = {
    ...data,
    unlocked: { ...data.unlocked, [chapter]: Math.max(data.unlocked[chapter] ?? 0, levelIndex + 1) },
    solved: { ...data.solved, [levelId]: answer },
    records: { ...data.records, [levelId]: mergedRecord },
    unlockedCodex: Array.from(codexSet),
  };

  const newAchievements = evaluateAllAchievements(next);
  if (newAchievements.length > 0) {
    next.achievements = Array.from(new Set([...next.achievements, ...newAchievements]));
  }
  persistSave(next);
  return { save: next, newAchievements, stars };
}

export function saveDraft(data: SaveData, levelId: string, draft: unknown): SaveData {
  const next: SaveData = { ...data, drafts: { ...data.drafts, [levelId]: draft } };
  persistSave(next);
  return next;
}

export function saveNote(data: SaveData, levelId: string, note: string): { save: SaveData; newAchievements: string[] } {
  const next: SaveData = { ...data, notes: { ...data.notes, [levelId]: note } };
  const newAchievements = evaluateAllAchievements(next);
  if (newAchievements.length > 0) {
    next.achievements = Array.from(new Set([...next.achievements, ...newAchievements]));
  }
  persistSave(next);
  return { save: next, newAchievements };
}

export function setFlag(
  data: SaveData,
  flag: keyof SaveData['flags'],
): { save: SaveData; newAchievements: string[] } {
  if (data.flags[flag]) return { save: data, newAchievements: [] };
  const next: SaveData = { ...data, flags: { ...data.flags, [flag]: true } };
  const newAchievements = evaluateAllAchievements(next);
  if (newAchievements.length > 0) {
    next.achievements = Array.from(new Set([...next.achievements, ...newAchievements]));
  }
  persistSave(next);
  return { save: next, newAchievements };
}

export function recordChallengeResult(
  data: SaveData,
  correct: boolean,
  isDaily = false,
): { save: SaveData; newAchievements: string[] } {
  const today = new Date().toISOString().slice(0, 10);
  const nextStreak = correct ? data.challenge.currentStreak + 1 : 0;
  const next: SaveData = {
    ...data,
    challenge: {
      totalSolved: data.challenge.totalSolved + (correct ? 1 : 0),
      currentStreak: nextStreak,
      bestStreak: Math.max(data.challenge.bestStreak, nextStreak),
      dailySolvedDate: correct && isDaily ? today : data.challenge.dailySolvedDate,
    },
  };
  const newAchievements = evaluateAllAchievements(next);
  if (newAchievements.length > 0) {
    next.achievements = Array.from(new Set([...next.achievements, ...newAchievements]));
  }
  persistSave(next);
  return { save: next, newAchievements };
}

export function updateSettings(data: SaveData, partial: Partial<GameSettings>): SaveData {
  const next: SaveData = { ...data, settings: { ...data.settings, ...partial } };
  persistSave(next);
  return next;
}
