// localStorage 存檔：解鎖進度、已解答案、工具牆草稿。

const SAVE_KEY = 'cipher-museum-save-v1';

export interface SaveData {
  /** 已解鎖到的關卡編號（依章節記錄最大索引）。 */
  unlocked: Record<number, number>;
  /** 已解開的關卡 id 與答案。 */
  solved: Record<string, string>;
  /** 工具牆草稿（關卡 id → 任意狀態）。 */
  drafts: Record<string, unknown>;
}

const defaultSave: SaveData = { unlocked: { 1: 0, 2: 0, 3: 0 }, solved: {}, drafts: {} };

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { ...defaultSave };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      unlocked: { ...defaultSave.unlocked, ...(parsed.unlocked ?? {}) },
      solved: parsed.solved ?? {},
      drafts: parsed.drafts ?? {},
    };
  } catch {
    return { ...defaultSave };
  }
}

export function persistSave(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // 儲存失敗不阻斷遊玩（例如隱私模式）。
  }
}

export function markSolved(data: SaveData, levelId: string, chapter: number, levelIndex: number, answer: string): SaveData {
  const next: SaveData = {
    unlocked: { ...data.unlocked },
    solved: { ...data.solved, [levelId]: answer },
    drafts: { ...data.drafts },
  };
  next.unlocked[chapter] = Math.max(next.unlocked[chapter] ?? 0, levelIndex + 1);
  persistSave(next);
  return next;
}

export function saveDraft(data: SaveData, levelId: string, draft: unknown): SaveData {
  const next: SaveData = { ...data, drafts: { ...data.drafts, [levelId]: draft } };
  persistSave(next);
  return next;
}
