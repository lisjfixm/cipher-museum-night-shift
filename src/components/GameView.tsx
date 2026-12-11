import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import {
  MuseumGame,
  type InteractKind,
  type LevelUIState,
  type ShowcaseKind,
  type ShowcaseLightingMode,
} from '../game/three/MuseumGame';
import { CHAPTERS } from '../game/data/chapters';
import { ACHIEVEMENTS } from '../game/data/achievements';
import { CODEX_ENTRIES } from '../game/data/codex';
import {
  computeStars,
  loadSave,
  markSolved,
  recordChallengeResult,
  resetSave,
  saveNote,
  setFlag,
  updateSettings,
  type SaveData,
} from '../game/state/save';
import { sfx } from '../game/audio/sfx';
import { Icon, MuseumEmblem, type IconName } from './Icons';
import { WorkbenchDrawer } from './WorkbenchDrawer';
import { MuseumDrawer, type DrawerTab } from './MuseumDrawer';
import '../styles/atelier.css';

const initialUI: LevelUIState = {
  screen: 'lobby',
  chapterIndex: 0,
  chapterName: '',
  chapterSubtitle: '',
  chapterEra: '',
  levelId: '',
  levelTitle: '',
  answerLabel: '',
  answerLength: 0,
  input: '',
  status: 'idle',
  prompt: '選擇一個展區開始夜班',
  toolWallTitle: undefined,
  levelIndex: 0,
  levelCount: 0,
  hint: false,
  focused: 'none',
  hovered: 'none',
  doorOpen: false,
  inspecting: 'none',
  flashlightOn: false,
  elapsedSec: 0,
  isLastLevel: false,
};

const IS_TOUCH =
  typeof window !== 'undefined' &&
  ('ontouchstart' in window || navigator.maxTouchPoints > 0);

const JOY_R = 44;

const CHAPTER_ICONS: Record<number, IconName> = {
  1: 'typewriter',
  2: 'compass',
  3: 'book',
  4: 'gear',
  5: 'vault',
  6: 'observatory',
  7: 'teletype',
  8: 'quantum',
};

const CHAPTER_TAGS: Record<number, string[]> = {
  1: ['隱寫術', '藏頭詩', '摩斯'],
  2: ['凱薩位移', 'ROT13', '頻率'],
  3: ['單表替換', '雙字母', '關鍵字'],
  4: ['Atbash', '維吉尼亞', '恩尼格瑪'],
  5: ['A1Z26', '仿射', 'Hex XOR'],
  6: ['柱狀換位', '敲擊碼', 'Playfair'],
  7: ['Bifid', 'Autokey', 'Baudot'],
  8: ['Nihilist', 'Hill 2×2', 'RSA'],
};

interface ShowcaseMeta {
  kind: ShowcaseKind;
  label: string;
  era: string;
  icon: IconName;
  mechanism: string;
  craft: string;
}

const SHOWCASE_MODELS: ShowcaseMeta[] = [
  {
    kind: 'typewriter',
    label: '1920s 機械打字機',
    era: '第 1 章 · 報社印刷室',
    icon: 'typewriter',
    mechanism: '字錘連桿與雙色帶軸聯動',
    craft: '斜角橡木底座、滾花黃銅旋鈕與關節放大鏡',
  },
  {
    kind: 'dial',
    label: '羅馬青銅星盤',
    era: '第 2 章 · 古羅馬碑廊',
    icon: 'compass',
    mechanism: '雙層步進齒輪與游標指針',
    craft: '三足雕花爪腳、八角大理石座與雙微縮方尖碑',
  },
  {
    kind: 'bricks',
    label: '修道院活字密碼櫃',
    era: '第 3 章 · 羊皮紙抄經室',
    icon: 'book',
    mechanism: '浮雕黃銅活字塊與火漆壓印',
    craft: '哥德尖拱橡木框、黃銅鉸鏈與泥金手抄本講架',
  },
  {
    kind: 'rotor',
    label: '恩尼格瑪機電轉輪',
    era: '第 4 章 · 精密鐘錶室',
    icon: 'gear',
    mechanism: '三轉輪進位棘輪＋寶石燈盤',
    craft: '編織插線板跳線、雙錶圈電壓表與滾花撥動開關',
  },
  {
    kind: 'vault',
    label: '黃金總庫五環真空管',
    era: '第 5 章 · 地下黃金總庫',
    icon: 'vault',
    mechanism: '五組反向齒環＋雙液壓活塞',
    craft: '八角黑曜石金座與三具內網籠輝光真空管',
  },
  {
    kind: 'observatory',
    label: '青銅渾天星象儀',
    era: '第 6 章 · 穹頂星象觀測廳',
    icon: 'observatory',
    mechanism: '三層巢狀子午黃道銅環聯動',
    craft: '刻面藍寶石核心、方位齒盤與三段式天文望遠鏡',
  },
  {
    kind: 'teletype',
    label: '冷戰穿孔電傳機',
    era: '第 7 章 · 冷戰電傳截聽室',
    icon: 'teletype',
    mechanism: '雙穿孔紙帶捲盤＋光學讀頭',
    craft: '軍規綠鋼機殼、減震彈簧腳與螢光綠 CRT 示波器',
  },
  {
    kind: 'quantum',
    label: '量子晶格干涉儀',
    era: '第 8 章 · 量子光學密室',
    icon: 'quantum',
    mechanism: '三正交光子軌道環＋超導晶格',
    craft: '三組 120° 雷射砲塔、紫晶核心與鈦金階梯基座',
  },
  {
    kind: 'clock',
    label: '桃花心木落地擺鐘',
    era: '大展廳 · 夜班計時核心',
    icon: 'clock',
    mechanism: '里拉琴五桿擺錘與擒縱齒輪',
    craft: '天鵝頸斷拱頂冠、凹槽古典壁柱與 60 分羅馬錶面',
  },
];

type LobbyFilter = 'all' | 'classic' | 'mechanical' | 'modern' | 'incomplete';

const KEYPAD_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getCuratorRank(stars: number, maxStars: number): { title: string; nextAt: number; pct: number } {
  const pct = maxStars > 0 ? Math.min(100, Math.round((stars / maxStars) * 100)) : 0;
  if (stars >= maxStars) return { title: '萬象終極皇家館長', nextAt: maxStars, pct: 100 };
  if (stars >= 140) return { title: '大滿貫守門館長', nextAt: maxStars, pct };
  if (stars >= 90) return { title: '皇家秘庫總管', nextAt: 140, pct };
  if (stars >= 50) return { title: '資深密碼分析師', nextAt: 90, pct };
  if (stars >= 20) return { title: '助理破譯官', nextAt: 50, pct };
  return { title: '見習夜班巡檢員', nextAt: 20, pct };
}

function hoverLabel(kind: InteractKind, doorOpen: boolean): string {
  switch (kind) {
    case 'machine':
      return '點擊操作密碼機';
    case 'wall':
      return '點擊近距離閱讀題目牆';
    case 'tool':
      return '點擊近距離檢視工具牆';
    case 'door':
      return doorOpen ? '點擊開啟展區大門' : '密門上鎖中（解開密碼解鎖）';
    case 'submit':
      return '點擊提交答案';
    case 'back':
      return '點擊退格';
    case 'clear':
      return '點擊清空輸入';
    default:
      return '';
  }
}

export default function GameView() {
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<MuseumGame | null>(null);
  const hiddenInputRef = useRef<HTMLInputElement>(null);

  const [ui, setUi] = useState<LevelUIState>(initialUI);
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [workbenchOpen, setWorkbenchOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab | null>(null);
  const [hintTier, setHintTier] = useState(0);
  const [completedChapter, setCompletedChapter] = useState<number | null>(null);
  const [toastQueue, setToastQueue] = useState<string[]>([]);
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [transitioning, setTransitioning] = useState(false);

  // v2.0.0 大廳篩選與小地圖收合
  const [lobbyFilter, setLobbyFilter] = useState<LobbyFilter>('all');
  const [minimapCollapsed, setMinimapCollapsed] = useState(false);

  // 360° 3D 模型鑑賞室狀態
  const [showcaseOpen, setShowcaseOpen] = useState(false);
  const [showcaseKind, setShowcaseKind] = useState<ShowcaseKind>('quantum');
  const [showcaseAutoRotate, setShowcaseAutoRotate] = useState(true);
  const [showcaseExploded, setShowcaseExploded] = useState(false);
  const [showcaseLighting, setShowcaseLighting] = useState<ShowcaseLightingMode>('warm');

  const hintTierRef = useRef(0);
  hintTierRef.current = hintTier;

  const joyRef = useRef<HTMLDivElement>(null);
  const joyPointer = useRef<number | null>(null);
  const [nub, setNub] = useState({ x: 0, y: 0 });

  const pushAchievementToasts = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    sfx.achievement();
    setToastQueue((prev) => [...prev, ...ids]);
  }, []);

  const triggerFlag = useCallback(
    (flag: keyof SaveData['flags']) => {
      setSave((prev) => {
        const res = setFlag(prev, flag);
        if (res.newAchievements.length > 0) pushAchievementToasts(res.newAchievements);
        return res.save;
      });
    },
    [pushAchievementToasts],
  );

  const flashTransition = useCallback(() => {
    if (save.settings.reducedMotion) return;
    setTransitioning(true);
    window.setTimeout(() => setTransitioning(false), 220);
  }, [save.settings.reducedMotion]);

  useEffect(() => {
    if (toastQueue.length === 0) return;
    const t = window.setTimeout(() => {
      setToastQueue((prev) => prev.slice(1));
    }, 3600);
    return () => clearTimeout(t);
  }, [toastQueue]);

  useEffect(() => {
    setHintTier(0);
    setKeypadOpen(false);
  }, [ui.levelId]);

  useEffect(() => {
    if (!hostRef.current) return;
    const game = new MuseumGame(hostRef.current, {
      onUI: setUi,
      onSolved: (levelId, chapter, levelIndex, answer, meta) => {
        setSave((prev) => {
          const res = markSolved(prev, levelId, chapter, levelIndex, answer, {
            timeSec: meta.timeSec,
            hintsUsed: hintTierRef.current,
            attempts: meta.attempts,
            codexUnlockId: meta.codexUnlockId,
          });
          if (res.newAchievements.length > 0) pushAchievementToasts(res.newAchievements);
          return res.save;
        });
      },
      onChapterComplete: (chapterIndex) => {
        setCompletedChapter(chapterIndex);
      },
      onInspectUsed: () => triggerFlag('usedInspect'),
      onFlashlightUsed: () => triggerFlag('usedFlashlight'),
      onRoomWalk: (isBacktrack) => {
        triggerFlag('walkedBetweenRooms');
        if (isBacktrack) triggerFlag('backtrackedRoom');
      },
    });
    game.applySettings(save.settings);
    gameRef.current = game;
    return () => {
      game.dispose();
      gameRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pushAchievementToasts, triggerFlag]);

  useEffect(() => {
    gameRef.current?.applySettings(save.settings);
  }, [save.settings]);

  useEffect(() => {
    const anyOverlay = workbenchOpen || drawerTab !== null || completedChapter !== null;
    gameRef.current?.setOverlayOpen(anyOverlay);
  }, [workbenchOpen, drawerTab, completedChapter]);

  useEffect(() => {
    if (IS_TOUCH && ui.focused === 'machine') {
      hiddenInputRef.current?.focus({ preventScroll: true });
    }
  }, [ui.focused, ui.levelId]);

  const currentLevel = useMemo(() => {
    const ch = CHAPTERS.find((c) => c.index === ui.chapterIndex);
    return ch?.levels[ui.levelIndex] ?? null;
  }, [ui.chapterIndex, ui.levelIndex]);

  const toggleWorkbench = useCallback(() => {
    setWorkbenchOpen((prev) => {
      const next = !prev;
      if (next) triggerFlag('usedWorkbench');
      return next;
    });
  }, [triggerFlag]);

  const requestNextHint = useCallback(() => {
    if (!currentLevel) return;
    setHintTier((prev) => {
      const next = Math.min(3, prev + 1);
      if (next !== prev) sfx.hint();
      return next;
    });
  }, [currentLevel]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement;
      const typingInDom = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
      if (e.key === 'Tab' && ui.screen === 'level') {
        e.preventDefault();
        toggleWorkbench();
        return;
      }
      if (e.key === 'Escape') {
        if (typingInDom && el instanceof HTMLElement) {
          el.blur();
          return;
        }
        if (showcaseOpen) {
          setShowcaseOpen(false);
          setShowcaseExploded(false);
          gameRef.current?.exitShowcase();
          setUi({ ...initialUI });
          return;
        }
        if (workbenchOpen) {
          setWorkbenchOpen(false);
          return;
        }
        if (drawerTab !== null) {
          setDrawerTab(null);
          return;
        }
        if (completedChapter !== null) {
          setCompletedChapter(null);
          return;
        }
        return;
      }
      if (typingInDom || ui.focused === 'machine' || drawerTab !== null || showcaseOpen) return;
      if (ui.screen === 'level') {
        if (e.code === 'KeyH') {
          e.preventDefault();
          requestNextHint();
        } else if (e.code === 'KeyC') {
          e.preventDefault();
          setDrawerTab('codex');
        } else if (e.code === 'KeyM') {
          e.preventDefault();
          setSave((prev) => updateSettings(prev, { muted: !prev.settings.muted }));
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ui.screen, ui.focused, showcaseOpen, workbenchOpen, drawerTab, completedChapter, toggleWorkbench, requestNextHint]);

  const enterChapter = (index: number, levelIdx?: number): void => {
    const def = CHAPTERS.find((c) => c.index === index);
    if (!def || !gameRef.current) return;
    flashTransition();
    setShowcaseOpen(false);
    setShowcaseExploded(false);
    setCompletedChapter(null);
    setWorkbenchOpen(false);
    setDrawerTab(null);
    const startIdx = levelIdx ?? Math.min(save.unlocked[index] ?? 0, def.levels.length - 1);
    sfx.startAmbient(index);
    gameRef.current.startChapter(def, startIdx);
  };

  const resumeLatestShift = (): void => {
    for (const ch of CHAPTERS) {
      const idx = ch.levels.findIndex((lv) => !save.records[lv.id]);
      if (idx >= 0) {
        enterChapter(ch.index, idx);
        return;
      }
    }
    const lastCh = CHAPTERS[CHAPTERS.length - 1];
    enterChapter(lastCh.index, lastCh.levels.length - 1);
  };

  const openShowcase = (kind: ShowcaseKind = 'quantum'): void => {
    if (!gameRef.current) return;
    flashTransition();
    setShowcaseKind(kind);
    setShowcaseOpen(true);
    setShowcaseAutoRotate(true);
    setShowcaseExploded(false);
    setShowcaseLighting('warm');
    setDrawerTab(null);
    setWorkbenchOpen(false);
    gameRef.current.setShowcaseAutoRotate(true);
    gameRef.current.setShowcaseExploded(false);
    gameRef.current.setShowcaseLighting('warm');
    gameRef.current.enterShowcase(kind);
    setUi({ ...initialUI, screen: 'showcase' });
    triggerFlag('usedShowcase');
  };

  const backToLobby = (): void => {
    flashTransition();
    joyPointer.current = null;
    setNub({ x: 0, y: 0 });
    setShowcaseOpen(false);
    setShowcaseExploded(false);
    setWorkbenchOpen(false);
    setDrawerTab(null);
    setCompletedChapter(null);
    setKeypadOpen(false);
    gameRef.current?.setMoveAxis(0, 0);
    sfx.stopAmbient();
    gameRef.current?.returnToLobby();
    setUi({ ...initialUI });
  };

  const joyStart = (e: PointerEvent<HTMLDivElement>): void => {
    joyPointer.current = e.pointerId;
    joyRef.current?.setPointerCapture(e.pointerId);
    joyMove(e);
  };

  const joyMove = (e: PointerEvent<HTMLDivElement>): void => {
    if (joyPointer.current !== e.pointerId || !joyRef.current) return;
    const rect = joyRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const len = Math.hypot(dx, dy);
    if (len > JOY_R) {
      dx = (dx / len) * JOY_R;
      dy = (dy / len) * JOY_R;
    }
    setNub({ x: dx, y: dy });
    gameRef.current?.setMoveAxis(dx / JOY_R, -dy / JOY_R);
  };

  const joyEnd = (e: PointerEvent<HTMLDivElement>): void => {
    if (joyPointer.current !== e.pointerId) return;
    joyPointer.current = null;
    setNub({ x: 0, y: 0 });
    gameRef.current?.setMoveAxis(0, 0);
  };

  const inLevel = ui.screen === 'level';
  const totalSolved = Object.keys(save.records).length;
  const totalLevels = CHAPTERS.reduce((s, c) => s + c.levels.length, 0);
  const totalStars = Object.values(save.records).reduce((s, r) => s + r.stars, 0);
  const maxStars = totalLevels * 3;
  const rank = getCuratorRank(totalStars, maxStars);
  const activeToast = toastQueue[0] ? ACHIEVEMENTS.find((a) => a.id === toastQueue[0]) : null;
  const ctxLabel = hoverLabel(ui.hovered, ui.doorOpen);
  const activeShowcaseMeta = SHOWCASE_MODELS.find((m) => m.kind === showcaseKind) ?? SHOWCASE_MODELS[0];

  const filteredChapters = useMemo(() => {
    return CHAPTERS.filter((ch) => {
      if (lobbyFilter === 'classic') return ch.index >= 1 && ch.index <= 3;
      if (lobbyFilter === 'mechanical') return ch.index >= 4 && ch.index <= 6;
      if (lobbyFilter === 'modern') return ch.index >= 7 && ch.index <= 8;
      if (lobbyFilter === 'incomplete') {
        const chStars = ch.levels.reduce((s, l) => s + (save.records[l.id]?.stars ?? 0), 0);
        return chStars < ch.levels.length * 3;
      }
      return true;
    });
  }, [lobbyFilter, save.records]);

  const unlockedCodexTitle = useMemo(() => {
    if (!currentLevel?.codexUnlockId) return null;
    return CODEX_ENTRIES.find((c) => c.id === currentLevel.codexUnlockId)?.title ?? null;
  }, [currentLevel]);

  const currentStarsEarned = ui.status === 'ok' ? (save.records[ui.levelId]?.stars ?? computeStars(hintTier)) : 0;

  return (
    <div className="cm-root">
      <div ref={hostRef} style={{ position: 'absolute', inset: 0 }} />

      {/* 關卡切換黑曜石柔和淡入遮罩 */}
      <div className={`cm-fade-curtain ${transitioning ? 'active' : ''}`} />

      {/* 觸控端隱藏輸入框 */}
      <input
        ref={hiddenInputRef}
        value={ui.input}
        onChange={(e) => gameRef.current?.setAnswerText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') gameRef.current?.submitAnswer();
        }}
        inputMode="text"
        autoCapitalize="characters"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        aria-label="密碼答案輸入"
        style={{ position: 'absolute', bottom: 0, left: 0, width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}
      />

      {/* 成就解鎖浮動通知 */}
      {activeToast && (
        <div className="cm-toast" role="status">
          <Icon name="trophy" size={16} />
          <span>成就解鎖：{activeToast.title}</span>
        </div>
      )}

      {/* 360° 3D 模型鑑賞室浮動 HUD（支援結構拆解＋三段燈光＋工藝藍圖規格卡） */}
      {showcaseOpen && (
        <>
          <header className="cm-topbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button className="cm-icon-btn" onClick={backToLobby} title="返回博物館大廳 (Esc)">
                <Icon name="home" size={16} />
                <span>返回大廳</span>
              </button>
              <div className="cm-pill">
                <Icon name="cube" size={15} style={{ color: 'var(--brass-bright)' }} />
                <strong>360° 3D 模型鑑賞室</strong>
                <span style={{ color: 'var(--muted)' }}>· {activeShowcaseMeta.label}</span>
              </div>
            </div>
            <div className="cm-toolbar">
              <button
                className="cm-btn primary"
                style={{ padding: '7px 13px', fontSize: 12 }}
                onClick={() => {
                  gameRef.current?.triggerShowcaseDemo();
                  triggerFlag('testedShowcase');
                }}
              >
                <Icon name="play" size={14} /> 觸發機械試打
              </button>
              <button
                className={`cm-icon-btn ${showcaseExploded ? 'active' : ''}`}
                onClick={() => {
                  const next = !showcaseExploded;
                  setShowcaseExploded(next);
                  gameRef.current?.setShowcaseExploded(next);
                  sfx.click();
                  if (next) triggerFlag('usedExplodedView');
                }}
                title="機械結構拆解視圖（Exploded View）"
              >
                <Icon name="layers" size={15} />
                <span className="cm-hide-sm">結構拆解</span>
              </button>
              <button
                className={`cm-icon-btn ${showcaseAutoRotate ? 'active' : ''}`}
                onClick={() => {
                  const next = !showcaseAutoRotate;
                  setShowcaseAutoRotate(next);
                  gameRef.current?.setShowcaseAutoRotate(next);
                }}
                title="切換自動旋轉"
              >
                <Icon name="refresh" size={15} />
                <span className="cm-hide-sm">自動旋轉</span>
              </button>
            </div>
          </header>

          {/* 工藝藍圖規格卡＋三段氛圍燈切換 */}
          <aside className="cm-showcase-spec-card" aria-label="工藝藍圖規格">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Icon name={activeShowcaseMeta.icon} size={18} style={{ color: 'var(--brass-bright)' }} />
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--ivory)' }}>{activeShowcaseMeta.label}</div>
                <div style={{ fontSize: 11, color: 'var(--brass)' }}>{activeShowcaseMeta.era}</div>
              </div>
            </div>
            <div style={{ fontSize: 11, color: 'var(--muted)', lineHeight: 1.5 }}>
              <div><strong style={{ color: 'var(--ivory)' }}>核心機構：</strong>{activeShowcaseMeta.mechanism}</div>
              <div style={{ marginTop: 4 }}><strong style={{ color: 'var(--ivory)' }}>雕塑工藝：</strong>{activeShowcaseMeta.craft}</div>
            </div>
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 8 }}>
              <div style={{ fontSize: 10, color: 'var(--muted)', marginBottom: 5 }}>展廳燈光氛圍</div>
              <div style={{ display: 'flex', gap: 4 }}>
                {(
                  [
                    ['warm', '暖金館藏'],
                    ['blueprint', '藍圖冷光'],
                    ['emerald', '電傳翡翠'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    className={`cm-tab ${showcaseLighting === mode ? 'active' : ''}`}
                    style={{ flex: 1, justifyContent: 'center', fontSize: 11, padding: '4px 6px' }}
                    onClick={() => {
                      setShowcaseLighting(mode);
                      gameRef.current?.setShowcaseLighting(mode);
                      sfx.click();
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </aside>

          <div className="cm-showcase-dock">
            <div className="cm-prompt-chip">
              {activeShowcaseMeta.era} · 滑鼠拖曳 360° 旋轉 · 滾輪縮放 · 支援「結構拆解」透視內部齒輪
            </div>
            <div className="cm-showcase-pills">
              {SHOWCASE_MODELS.map((m) => (
                <button
                  key={m.kind}
                  className={`cm-tab ${showcaseKind === m.kind ? 'active' : ''}`}
                  onClick={() => {
                    setShowcaseKind(m.kind);
                    gameRef.current?.setShowcaseModel(m.kind);
                    sfx.click();
                  }}
                >
                  <Icon name={m.icon} size={14} /> {m.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {/* 關卡內極簡懸浮頂部工具列 */}
      {inLevel && (
        <header className="cm-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="cm-icon-btn" onClick={backToLobby} title="返回博物館大廳">
              <Icon name="home" size={16} />
              <span className="cm-hide-sm">大廳</span>
            </button>
            <div className="cm-pill">
              <strong style={{ color: 'var(--brass-bright)' }}>第 {ui.chapterName} 關</strong>
              <span className="cm-mono">{ui.levelId}</span>
              <span>{ui.levelTitle}</span>
              <span style={{ color: 'var(--muted)' }}>
                ({ui.levelIndex + 1}/{ui.levelCount})
              </span>
            </div>
            <div className="cm-pill cm-mono" style={{ gap: 6 }}>
              <Icon name="clock" size={14} style={{ color: 'var(--brass)' }} />
              <span>{formatTime(ui.elapsedSec)}</span>
            </div>
          </div>

          <div className="cm-toolbar">
            <button
              className={`cm-icon-btn ${workbenchOpen ? 'active' : ''}`}
              onClick={toggleWorkbench}
              title="互動密碼學工作台 v4 (Tab)"
            >
              <Icon name="sliders" size={16} />
              <span className="cm-hide-sm">工作台</span>
            </button>
            <button
              className={`cm-icon-btn ${hintTier > 0 ? 'active' : ''}`}
              onClick={requestNextHint}
              title="三階漸進提示 (H)"
            >
              <Icon name="help" size={16} />
              <span className="cm-hide-sm">提示{hintTier > 0 ? ` ${hintTier}/3` : ''}</span>
            </button>
            <button
              className={`cm-icon-btn ${ui.inspecting !== 'none' ? 'active' : ''}`}
              onClick={() => gameRef.current?.toggleInspect('wall')}
              title="近距離檢視題目牆 (F)"
            >
              <Icon name="eye" size={16} />
            </button>
            <button
              className={`cm-icon-btn ${ui.flashlightOn ? 'active' : ''}`}
              onClick={() => gameRef.current?.toggleFlashlight()}
              title="隨身手電筒 (L)"
            >
              <Icon name="light" size={16} />
            </button>
            <button
              className="cm-icon-btn"
              onClick={() => setDrawerTab('map')}
              title="展區星圖／典藏／成就／設定"
            >
              <Icon name="map" size={16} />
            </button>
            <button
              className="cm-icon-btn"
              onClick={() => setSave((prev) => updateSettings(prev, { muted: !prev.settings.muted }))}
              title="靜音切換 (M)"
            >
              <Icon name={save.settings.muted ? 'mute' : 'volume'} size={16} />
            </button>
          </div>
        </header>
      )}

      {/* 動態語境準星與互動小地圖 */}
      {inLevel && !workbenchOpen && drawerTab === null && completedChapter === null && ui.inspecting === 'none' && (
        <>
          {ui.doorStates && ui.doorStates.length > 0 && (
            <div className="cm-corridor-strip" aria-label="展間連通進度">
              {ui.doorStates.map((open, idx) => (
                <button
                  key={idx}
                  className={`cm-corridor-node ${idx === ui.levelIndex ? 'current' : ''} ${open ? 'open' : 'locked'}`}
                  onClick={() => {
                    if (open || idx <= ui.levelIndex) {
                      const ch = CHAPTERS.find((c) => c.index === ui.chapterIndex);
                      if (ch) gameRef.current?.startChapter(ch, idx);
                    }
                  }}
                  title={`展間 ${idx + 1}（${open ? '綠燈已開啟' : '紅燈鎖定'}）`}
                >
                  <span className="cm-corridor-dot" />
                  <span>{idx + 1}</span>
                </button>
              ))}
            </div>
          )}

          {/* 左下角可收合互動式展廳平面小地圖 */}
          {ui.doorStates && ui.doorStates.length > 0 && (
            <div className="cm-minimap" aria-label="展廳平面小地圖">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--brass-bright)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Icon name="radar" size={13} /> 展廳平面圖
                </span>
                <button
                  className="cm-tab"
                  style={{ padding: '2px 7px', fontSize: 10 }}
                  onClick={() => {
                    setMinimapCollapsed((v) => !v);
                    triggerFlag('usedMinimap');
                  }}
                >
                  {minimapCollapsed ? '展開' : '收合'}
                </button>
              </div>
              {!minimapCollapsed && (
                <>
                  <div className="cm-minimap-row">
                    {ui.doorStates.map((open, idx) => {
                      const prevUnlocked = idx === 0 || ui.doorStates?.[idx - 1];
                      const reachable = Boolean(open || idx <= ui.levelIndex || prevUnlocked);
                      return (
                        <div key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <button
                            disabled={!reachable}
                            className={`cm-minimap-room cm-mono ${idx === ui.levelIndex ? 'current' : ''} ${open ? 'open' : ''}`}
                            onClick={() => {
                              const ch = CHAPTERS.find((c) => c.index === ui.chapterIndex);
                              if (ch) {
                                triggerFlag('usedMinimap');
                                gameRef.current?.startChapter(ch, idx);
                              }
                            }}
                            title={`跳轉至展間 ${ui.chapterIndex}-${idx + 1}`}
                          >
                            {idx + 1}
                          </button>
                          {idx < (ui.doorStates?.length ?? 0) - 1 && (
                            <span className={`cm-minimap-bridge ${open ? 'open' : ''}`} />
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--muted)' }}>
                    第 {ui.chapterIndex} 翼 · 點擊綠燈展室即可快速巡檢
                  </div>
                </>
              )}
            </div>
          )}

          {ui.doorOpen && ui.status === 'ok' && (
            <div className="cm-door-banner" role="status">
              <Icon name="door" size={16} />
              <span>綠燈解鎖 · 通道門已緩緩開啟，請步行前往下一展間（或點擊下方快速通關）</span>
            </div>
          )}

          {ui.canFocusInput && !ui.keyboard3dOpen && ui.focused !== 'machine' && (
            <button
              className="cm-reticle-action-btn"
              onClick={() => {
                gameRef.current?.focusMachine();
                triggerFlag('used3DKeyboard');
              }}
            >
              <Icon name="keyboard" size={16} />
              <span>輸入密碼（彈出 3D 鍵盤）</span>
            </button>
          )}

          <div className="cm-reticle-wrap">
            <div className={`cm-reticle ${ctxLabel ? 'interactive' : ''}`} />
            {ctxLabel && <div className="cm-reticle-label">{ctxLabel}</div>}
          </div>
        </>
      )}

      {/* 底部極簡互動 HUD ＋ 破譯成功星級結算卡 */}
      {inLevel && (
        <div className={`cm-bottom-hud ${IS_TOUCH ? 'touch' : ''} ${ui.keyboard3dOpen ? 'kb3d-active' : ''}`}>
          {hintTier > 0 && currentLevel && (
            <div className="cm-hint-banner">
              <Icon name="help" size={16} style={{ color: 'var(--brass-bright)' }} />
              <span style={{ flex: 1 }}>
                <strong>提示 {hintTier}/3：</strong>
                {currentLevel.hints[hintTier - 1]}
              </span>
              {hintTier < 3 && (
                <button
                  className="cm-tab"
                  style={{ borderColor: 'var(--brass)', color: 'var(--brass-bright)' }}
                  onClick={requestNextHint}
                >
                  下一階
                </button>
              )}
            </div>
          )}

          {ui.hint && hintTier === 0 && (
            <div className="cm-hint-banner">
              <Icon name="light" size={16} />
              <span>需要線索嗎？可點擊上方「提示」或按 Tab 開啟互動密碼工作台 v4。</span>
            </div>
          )}

          {(ui.focused === 'machine' || ui.input.length > 0 || ui.status !== 'idle' || keypadOpen) && !ui.doorOpen && (
            <div className="cm-slots-bar">
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', justifyContent: 'center' }}>
                {Array.from({ length: ui.answerLength }).map((_, i) => {
                  const ch = ui.input[i];
                  const cls =
                    ui.status === 'ok'
                      ? 'cm-slot ok'
                      : ui.status === 'wrong'
                        ? 'cm-slot wrong'
                        : ch
                          ? 'cm-slot filled'
                          : 'cm-slot';
                  return (
                    <span key={i} className={`${cls} cm-mono`}>
                      {ch ?? ''}
                    </span>
                  );
                })}
              </div>
              <button
                className={`cm-icon-btn ${keypadOpen ? 'active' : ''}`}
                onClick={() => {
                  const next = !keypadOpen;
                  setKeypadOpen(next);
                  if (next) triggerFlag('usedKeypad');
                }}
                title="展開／收合精簡虛擬鍵盤"
                style={{ height: 32, minWidth: 32 }}
              >
                <Icon name="keyboard" size={15} />
              </button>
              <button
                className="cm-icon-btn"
                onClick={() => gameRef.current?.backspace()}
                title="退格"
                style={{ height: 32, minWidth: 32 }}
              >
                <Icon name="delete" size={15} />
              </button>
              <button
                className="cm-icon-btn"
                onClick={() => gameRef.current?.clearInput()}
                title="全部清除 (CLR)"
                style={{ height: 32, padding: '0 8px', fontSize: 11 }}
              >
                CLR
              </button>
              <button
                className="cm-btn primary"
                onClick={() => gameRef.current?.submitAnswer()}
                style={{ padding: '6px 12px', fontSize: 12 }}
              >
                <Icon name="check" size={14} /> 提交
              </button>
            </div>
          )}

          {keypadOpen && !ui.doorOpen && (
            <div className="cm-keypad" aria-label="精簡虛擬鍵盤">
              {KEYPAD_ROWS.map((row) => (
                <div key={row} className="cm-keypad-row">
                  {row.split('').map((ch) => (
                    <button
                      key={ch}
                      className="cm-key cm-mono"
                      onClick={() => {
                        gameRef.current?.appendChar(ch);
                        triggerFlag('usedKeypad');
                      }}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          )}

          {/* 破譯成功星級結算卡 / 引導提示條 */}
          {ui.doorOpen ? (
            <div className="cm-victory-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Icon name="unlock" size={18} style={{ color: 'var(--ok)' }} />
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#dcfce7' }}>
                      {ui.levelId} {ui.levelTitle} · 破譯解鎖！
                    </div>
                    <div className="cm-mono" style={{ fontSize: 11, color: 'rgba(187,247,208,0.78)' }}>
                      答案：{ui.input || currentLevel?.answer} ｜ 耗時 {formatTime(ui.elapsedSec)}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 3, color: 'var(--brass-bright)' }}>
                  {[1, 2, 3].map((n) => (
                    <Icon key={n} name={currentStarsEarned >= n ? 'starFilled' : 'star'} size={17} />
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {unlockedCodexTitle ? (
                  <button
                    className="cm-tab"
                    style={{ borderColor: 'rgba(217,164,65,0.45)', color: 'var(--brass-bright)' }}
                    onClick={() => setDrawerTab('codex')}
                  >
                    <Icon name="book" size={13} /> 閱讀典藏：{unlockedCodexTitle}
                  </button>
                ) : (
                  <span style={{ fontSize: 11, color: 'var(--muted)' }}>可步行穿過右側大門或直接前往下一關</span>
                )}
                <button
                  className="cm-btn emerald"
                  onClick={() => {
                    flashTransition();
                    gameRef.current?.advance();
                  }}
                >
                  {ui.isLastLevel ? `完成第 ${ui.chapterName} 關巡檢` : '前往下一關'}
                  <Icon name="arrowRight" size={15} />
                </button>
              </div>
            </div>
          ) : (
            <div className="cm-prompt-chip">
              {ui.answerLabel}
              {ui.toolWallTitle ? ` · 左側工具牆：${ui.toolWallTitle}` : ''} · {ui.prompt}
            </div>
          )}
        </div>
      )}

      {/* 觸控裝置專屬單一虛擬搖桿與快捷鍵 */}
      {IS_TOUCH && inLevel && !workbenchOpen && drawerTab === null && (
        <>
          <div
            ref={joyRef}
            onPointerDown={joyStart}
            onPointerMove={joyMove}
            onPointerUp={joyEnd}
            onPointerCancel={joyEnd}
            style={{
              position: 'absolute',
              left: 20,
              bottom: 24,
              width: 114,
              height: 114,
              borderRadius: '50%',
              border: '1px solid rgba(217,164,65,0.4)',
              background: 'rgba(10,13,19,0.55)',
              touchAction: 'none',
              zIndex: 25,
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: 48,
                height: 48,
                borderRadius: '50%',
                background: 'rgba(217,164,65,0.72)',
                transform: `translate(calc(-50% + ${nub.x}px), calc(-50% + ${nub.y}px))`,
              }}
            />
          </div>
          <div style={{ position: 'absolute', right: 18, bottom: 32, display: 'flex', flexDirection: 'column', gap: 8, zIndex: 25 }}>
            <button
              className="cm-btn primary"
              onClick={() => {
                gameRef.current?.focusMachine();
                hiddenInputRef.current?.focus({ preventScroll: true });
              }}
            >
              <Icon name="key" size={15} /> 輸入答案
            </button>
          </div>
        </>
      )}

      {/* 側滑互動式密碼工作台 v4 */}
      {inLevel && workbenchOpen && currentLevel && (
        <WorkbenchDrawer
          level={currentLevel}
          note={save.notes[currentLevel.id] ?? ''}
          onNoteChange={(text) => {
            setSave((prev) => {
              const res = saveNote(prev, currentLevel.id, text);
              if (res.newAchievements.length > 0) pushAchievementToasts(res.newAchievements);
              return res.save;
            });
          }}
          onApplyAnswer={(text) => {
            gameRef.current?.setAnswerText(text);
            gameRef.current?.focusMachine();
          }}
          onAnalyzerUsed={() => triggerFlag('usedAnalyzer')}
          onPipelineUsed={() => triggerFlag('usedPipeline')}
          onClose={() => setWorkbenchOpen(false)}
        />
      )}

      {/* 大廳皇家館長指揮中心（8 章 · 56 關 · 168 星） */}
      {ui.screen === 'lobby' && !showcaseOpen && (
        <main className="cm-lobby">
          <div className="cm-lobby-card">
            <div className="cm-lobby-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <MuseumEmblem size={50} />
                <div>
                  <div style={{ fontSize: 11, letterSpacing: 2.2, color: 'var(--brass)', textTransform: 'uppercase' }}>
                    Grand Royal Curator & Quantum Horology · v2.0.0
                  </div>
                  <h1 style={{ margin: '2px 0', fontSize: 26, letterSpacing: 3 }}>密碼博物館夜班</h1>
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                    Night Shift at the Cipher Museum · 八翼連通展廳與量子光學密室
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <div className="cm-pill cm-mono">
                  <Icon name="key" size={14} style={{ color: 'var(--brass)' }} />
                  <span>{totalSolved}/{totalLevels} 關</span>
                </div>
                <div className="cm-pill cm-mono">
                  <Icon name="starFilled" size={14} style={{ color: 'var(--brass-bright)' }} />
                  <span>{totalStars}/{maxStars}</span>
                </div>
                <button className="cm-btn primary" onClick={resumeLatestShift}>
                  <Icon name="play" size={14} /> {totalSolved > 0 ? '繼續夜班巡檢' : '開啟首夜值勤'}
                </button>
              </div>
            </div>

            {/* 館長榮譽階級進度列 */}
            <div className="cm-rank-banner">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 10,
                    background: 'rgba(217,164,65,0.2)',
                    border: '1px solid rgba(217,164,65,0.45)',
                    color: 'var(--brass-bright)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon name="award" size={20} />
                </span>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--brass)' }}>現任館長職銜</div>
                  <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--ivory)' }}>{rank.title}</div>
                </div>
              </div>
              <div className="cm-rank-progress">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--muted)' }}>
                  <span>全館星辰典藏度（{rank.pct}%）</span>
                  <span className="cm-mono" style={{ color: 'var(--brass-bright)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {totalStars} / {rank.nextAt} <Icon name="starFilled" size={11} />
                  </span>
                </div>
                <div className="cm-progress-track">
                  <div className="cm-progress-fill" style={{ width: `${rank.pct}%` }} />
                </div>
              </div>
            </div>

            {/* 展區時代篩選列 */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div className="cm-tabs">
                {(
                  [
                    ['all', `全部展區 (${CHAPTERS.length})`],
                    ['classic', '古典隱寫與替換 (1–3)'],
                    ['mechanical', '機電與天文 (4–6)'],
                    ['modern', '冷戰與量子 (7–8)'],
                    ['incomplete', '待滿星挑戰'],
                  ] as [LobbyFilter, string][]
                ).map(([f, lbl]) => (
                  <button
                    key={f}
                    className={`cm-tab ${lobbyFilter === f ? 'active' : ''}`}
                    onClick={() => setLobbyFilter(f)}
                  >
                    <Icon name={f === 'all' ? 'spark' : 'filter'} size={12} /> {lbl}
                  </button>
                ))}
              </div>
              <span style={{ fontSize: 11, color: 'var(--muted)' }}>
                涵蓋 27 種實體工具牆 · 52 篇手札 · 75 項成就
              </span>
            </div>

            <div className="cm-chapter-grid">
              {filteredChapters.map((ch) => {
                const solvedCount = ch.levels.filter((l) => Boolean(save.records[l.id])).length;
                const chStars = ch.levels.reduce((s, l) => s + (save.records[l.id]?.stars ?? 0), 0);
                const pct = Math.round((solvedCount / ch.levels.length) * 100);
                const accentCss = `#${ch.palette.accent.toString(16).padStart(6, '0')}`;
                const tags = CHAPTER_TAGS[ch.index] ?? [];
                return (
                  <button
                    key={ch.index}
                    className="cm-chapter-card"
                    style={{ '--ch-accent': accentCss } as CSSProperties}
                    onClick={() => enterChapter(ch.index)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 9,
                          background: `${accentCss}24`,
                          border: `1px solid ${accentCss}66`,
                          color: accentCss,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Icon name={CHAPTER_ICONS[ch.index] ?? 'key'} size={18} />
                      </span>
                      <span className="cm-mono" style={{ fontSize: 11, color: 'var(--brass-bright)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <Icon name="starFilled" size={12} /> {chStars}/{ch.levels.length * 3}
                      </span>
                    </div>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 700 }}>
                        第 {ch.index} 章 · {ch.name}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>{ch.subtitle}</div>
                      <div style={{ fontSize: 10.5, color: accentCss, marginTop: 3 }}>{ch.era}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {tags.map((t) => (
                        <span key={t} className="cm-algo-pill">{t}</span>
                      ))}
                    </div>
                    <div className="cm-progress-track">
                      <div className="cm-progress-fill" style={{ width: `${pct}%`, background: accentCss }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--muted)' }}>
                      <span>進度 {solvedCount} / {ch.levels.length}</span>
                      <span style={{ color: accentCss }}>進入展區 →</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* 底部整合快捷入口 */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button className="cm-btn primary" onClick={() => setDrawerTab('challenge')}>
                  <Icon name="terminal" size={15} /> 無限密碼挑戰
                </button>
                <button className="cm-btn" onClick={() => openShowcase('quantum')}>
                  <Icon name="cube" size={15} /> 3D 模型鑑賞室 (9 款)
                </button>
                <button className="cm-btn" onClick={() => setDrawerTab('map')}>
                  <Icon name="map" size={15} /> 展區星圖
                </button>
                <button className="cm-btn" onClick={() => setDrawerTab('codex')}>
                  <Icon name="book" size={15} /> 館長典藏 ({save.unlockedCodex.length}/{CODEX_ENTRIES.length})
                </button>
                <button className="cm-btn" onClick={() => setDrawerTab('achievements')}>
                  <Icon name="trophy" size={15} /> 成就 ({save.achievements.length}/{ACHIEVEMENTS.length})
                </button>
                <button className="cm-btn" onClick={() => setDrawerTab('settings')}>
                  <Icon name="settings" size={15} /> 設定
                </button>
              </div>
              <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                {IS_TOUCH ? '左搖桿移動 · 右滑轉頭 · 點擊互動' : 'WASD 移動 · 滑鼠轉頭 · Tab 工作台 v4 · F 近看 · L 手電筒'}
              </div>
            </div>
          </div>
        </main>
      )}

      {/* 章節通關慶典彈窗 */}
      {completedChapter !== null && (
        <div className="cm-modal-backdrop">
          <div className="cm-modal" style={{ maxWidth: 460, padding: 26, textAlign: 'center', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <MuseumEmblem size={56} />
            </div>
            <div style={{ fontSize: 12, letterSpacing: 2, color: 'var(--brass)' }}>CHAPTER CLEARED</div>
            <h2 style={{ margin: 0, fontSize: 22 }}>
              第 {CHAPTERS.find((c) => c.index === completedChapter)?.name} 關巡檢完成
            </h2>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)', lineHeight: 1.6 }}>
              {completedChapter < CHAPTERS.length
                ? '該展區所有機械鎖已解除，下一座深夜展廳的大門已為你敞開。'
                : `恭喜你破譯全館 ${CHAPTERS.length} 大展區全部 ${totalLevels} 道密碼裝置，榮獲 ${maxStars} 星萬象終極館長認證！`}
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 8 }}>
              {completedChapter < CHAPTERS.length && (
                <button className="cm-btn primary" onClick={() => enterChapter(completedChapter + 1, 0)}>
                  前往第 {completedChapter + 1} 章 <Icon name="arrowRight" size={15} />
                </button>
              )}
              <button className="cm-btn" onClick={backToLobby}>
                <Icon name="home" size={15} /> 返回大廳
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 全館控制台彈窗 */}
      {drawerTab !== null && (
        <MuseumDrawer
          initialTab={drawerTab}
          save={save}
          onJumpLevel={(chIdx, lvIdx) => enterChapter(chIdx, lvIdx)}
          onChallengeSubmit={(correct, daily) => {
            setSave((prev) => {
              const res = recordChallengeResult(prev, correct, daily);
              if (res.newAchievements.length > 0) pushAchievementToasts(res.newAchievements);
              return res.save;
            });
          }}
          onUpdateSettings={(partial) => setSave((prev) => updateSettings(prev, partial))}
          onResetSave={() => setSave(resetSave())}
          onClose={() => setDrawerTab(null)}
        />
      )}
    </div>
  );
}
