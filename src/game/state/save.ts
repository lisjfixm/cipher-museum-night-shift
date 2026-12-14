// localStorage 存檔 v2（v1.3.0 擴充 6 章與連通展間／3D 鍵盤探索旗標）：完整向下相容 v1.0.0 / v1.1.0 / v1.2.0 存檔。

import type { GameSettings, LevelRecord } from '../types';
import { CHAPTERS } from '../data/chapters';
import { CODEX_ENTRIES } from '../data/codex';
import { ACHIEVEMENTS, evaluateAchievements } from '../data/achievements';

const SAVE_KEY_V2 = 'cipher-museum-save-v2';
const SAVE_KEY_V1 = 'cipher-museum-save-v1';
const SAVE_KEY_V2_BACKUP = 'cipher-museum-save-v2-backup';

export interface SaveData {
  version: 2;
  /** 已解鎖到的關卡編號（依章節記錄最大索引，支援第 1–9 章）。 */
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
  /** 探索旗標（含 v1.3.0、v2.0.0 與 v2.1.0 擴充旗標）。 */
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
    usedDoorShowcase?: boolean;
  };
  /** 無限挑戰與閃電戰統計。 */
  challenge: {
    totalSolved: number;
    currentStreak: number;
    bestStreak: number;
    dailySolvedDate: string | null;
    bestBlitzScore?: number;
  };
  /** 各章節極速競時賽最佳通關秒數。 */
  speedrunBest?: Record<number, number>;
  /** 自訂工坊創作次數與已通關特約密室 ID。 */
  workshopCreated?: number;
  workshopSolved?: string[];
  /** 玩家偏好設定。 */
  settings: GameSettings;
}

export const DEFAULT_SETTINGS: GameSettings = {
  sensitivity: 1.0,
  fov: 68,
  quality: 'high',
  autoQuality: true,
  reducedMotion: false,
  highContrast: false,
  largeText: false,
  sfxVolume: 0.8,
  ambientVolume: 0.45,
  muted: false,
};

const INITIAL_CODEX = CODEX_ENTRIES.filter((e) => !e.unlockByLevel).map((e) => e.id);
const VALID_CODEX_IDS = new Set(CODEX_ENTRIES.map((e) => e.id));

function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function createDefaultSave(): SaveData {
  return {
    version: 2,
    unlocked: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 },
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
      usedDoorShowcase: false,
    },
    challenge: {
      totalSolved: 0,
      currentStreak: 0,
      bestStreak: 0,
      dailySolvedDate: null,
      bestBlitzScore: 0,
    },
    speedrunBest: {},
    workshopCreated: 0,
    workshopSolved: [],
    settings: { ...DEFAULT_SETTINGS, reducedMotion: prefersReducedMotion() },
  };
}

/**
 * 統一評估所有成就（含 v1.3.0、v2.0.0 與 v2.1.0 全數 90 項成就）。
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
  tryUnlock('all_63_clear', solvedIds.length >= 63);
  tryUnlock('stars_126', totalStars >= 126);
  tryUnlock('stars_150', totalStars >= 150);
  tryUnlock('stars_168', totalStars >= 168);
  tryUnlock('stars_189', totalStars >= 189);

  tryUnlock('playfair_solver', Boolean(save.records['6-4'] || save.records['6-3']));
  tryUnlock('observatory_seal', Boolean(save.records['6-7']));

  tryUnlock('walk_between_rooms', Boolean(save.flags.walkedBetweenRooms));
  tryUnlock('backtrack_visitor', Boolean(save.flags.backtrackedRoom));
  tryUnlock('keycap_3d_typist', Boolean(save.flags.used3DKeyboard));
  tryUnlock('glass_wall_reader', Boolean(save.flags.readGlassSignage));
  tryUnlock('exploded_inspector', Boolean(save.flags.usedExplodedView));
  tryUnlock('door_showcase_inspector', Boolean(save.flags.usedDoorShowcase));
  tryUnlock('codex_all_52', save.unlockedCodex.length >= 52);
  tryUnlock('codex_all_60', save.unlockedCodex.length >= 60);

  return [...baseNew, ...extra];
}

function getStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** 讀取並驗證存檔 JSON；資料損壞或結構不符時回傳 null，由呼叫端改用備份槽。 */
function readValidSave(storage: Storage, key: string): Partial<SaveData> | null {
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SaveData> | null;
    if (!parsed || typeof parsed !== 'object' || !parsed.records || !parsed.unlocked) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function loadSave(): SaveData {
  const storage = getStorage();
  const base = createDefaultSave();
  if (!storage) return base;
  try {
    const rawV2 = readValidSave(storage, SAVE_KEY_V2) ?? readValidSave(storage, SAVE_KEY_V2_BACKUP);
    if (rawV2) {
      const parsed = rawV2 as Partial<SaveData>;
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
        speedrunBest: parsed.speedrunBest ?? {},
        workshopCreated: parsed.workshopCreated ?? 0,
        workshopSolved: parsed.workshopSolved ?? [],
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
    const previous = storage.getItem(SAVE_KEY_V2);
    if (previous && readValidSave(storage, SAVE_KEY_V2)) storage.setItem(SAVE_KEY_V2_BACKUP, previous);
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
      ...data.challenge,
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

export function recordBlitzScore(
  data: SaveData,
  score: number,
): { save: SaveData; newAchievements: string[]; isBest: boolean } {
  const cleanScore = Math.max(0, Math.floor(score));
  const prevBest = data.challenge.bestBlitzScore ?? 0;
  const isBest = cleanScore > prevBest;
  const next: SaveData = {
    ...data,
    challenge: {
      ...data.challenge,
      totalSolved: data.challenge.totalSolved + cleanScore,
      bestBlitzScore: Math.max(prevBest, cleanScore),
    },
  };
  const newAchievements = evaluateAllAchievements(next);
  if (newAchievements.length > 0) {
    next.achievements = Array.from(new Set([...next.achievements, ...newAchievements]));
  }
  persistSave(next);
  return { save: next, newAchievements, isBest };
}

export function recordChapterSpeedrun(
  data: SaveData,
  chapter: number,
  totalSec: number,
): { save: SaveData; newAchievements: string[]; isBest: boolean } {
  const cleanSec = Math.max(1, Math.round(totalSec));
  const prevBest = data.speedrunBest?.[chapter];
  const isBest = prevBest === undefined || cleanSec < prevBest;
  const nextBest = {
    ...(data.speedrunBest ?? {}),
    [chapter]: isBest ? cleanSec : prevBest,
  };
  const next: SaveData = {
    ...data,
    speedrunBest: nextBest,
  };
  const newAchievements = evaluateAllAchievements(next);
  if (newAchievements.length > 0) {
    next.achievements = Array.from(new Set([...next.achievements, ...newAchievements]));
  }
  persistSave(next);
  return { save: next, newAchievements, isBest };
}

export function recordWorkshopCreated(data: SaveData): { save: SaveData; newAchievements: string[] } {
  const next: SaveData = {
    ...data,
    workshopCreated: (data.workshopCreated ?? 0) + 1,
  };
  const newAchievements = evaluateAllAchievements(next);
  if (newAchievements.length > 0) {
    next.achievements = Array.from(new Set([...next.achievements, ...newAchievements]));
  }
  persistSave(next);
  return { save: next, newAchievements };
}

export function recordWorkshopSolved(
  data: SaveData,
  contractId: string,
): { save: SaveData; newAchievements: string[] } {
  const nextList = Array.from(new Set([...(data.workshopSolved ?? []), contractId]));
  const next: SaveData = {
    ...data,
    workshopSolved: nextList,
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

export function exportSaveBackup(data: SaveData): string {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return `CMSAVE-${btoa(bin)}`;
}

/** 解析備份碼但不寫入儲存空間；格式無效回傳 null。 */
export function parseSaveBackup(raw: string): SaveData | null {
  try {
    const clean = raw.trim();
    const b64 = clean.startsWith('CMSAVE-') ? clean.slice(7) : clean;
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<SaveData>;
    if (!parsed || typeof parsed !== 'object' || !parsed.records || !parsed.unlocked) return null;
    const base = createDefaultSave();
    const merged: SaveData = {
      ...base,
      ...parsed,
      version: 2,
      unlocked: { ...base.unlocked, ...parsed.unlocked },
      solved: parsed.solved ?? {},
      records: parsed.records ?? {},
      drafts: parsed.drafts ?? {},
      notes: parsed.notes ?? {},
      unlockedCodex: Array.from(new Set([...INITIAL_CODEX, ...(parsed.unlockedCodex ?? [])])),
      achievements: parsed.achievements ?? [],
      flags: { ...base.flags, ...(parsed.flags ?? {}) },
      challenge: { ...base.challenge, ...(parsed.challenge ?? {}) },
      speedrunBest: parsed.speedrunBest ?? {},
      workshopCreated: parsed.workshopCreated ?? 0,
      workshopSolved: parsed.workshopSolved ?? [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    };
    return merged;
  } catch {
    return null;
  }
}

export function importSaveBackup(raw: string): SaveData | null {
  const merged = parseSaveBackup(raw);
  if (merged) persistSave(merged);
  return merged;
}

/** 判斷第 chapterIndex 章大門與地圖是否已開啟：第 1 章恆開，其餘須具存檔進度或前一章全數通關。 */
export function isChapterUnlocked(save: SaveData, chapterIndex: number): boolean {
  if (chapterIndex <= 1) return true;
  const def = CHAPTERS.find((c) => c.index === chapterIndex);
  const prev = CHAPTERS.find((c) => c.index === chapterIndex - 1);
  if (!def) return false;
  if ((save.unlocked[chapterIndex] ?? 0) > 0) return true;
  if (def.levels.some((l) => Boolean(save.records[l.id]) || Boolean(save.solved[l.id]))) return true;
  return Boolean(prev && prev.levels.every((l) => Boolean(save.records[l.id]) || Boolean(save.solved[l.id])));
}

