import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type {
  MuseumGame,
  InteractKind,
  LevelUIState,
  ShowcaseCameraPreset,
  ShowcaseKind,
  ShowcaseLightingMode,
} from '../game/three/MuseumGame';
import type { PuzzleLevel } from '../game/types';
import { CHAPTERS } from '../game/data/chapters';
import { ACHIEVEMENTS } from '../game/data/achievements';
import { CODEX_ENTRIES } from '../game/data/codex';
import {
  computeStars,
  isChapterUnlocked,
  loadSave,
  markSolved,
  recordBlitzScore,
  recordChallengeResult,
  recordChapterSpeedrun,
  recordWorkshopCreated,
  recordWorkshopSolved,
  resetSave,
  saveNote,
  setFlag,
  updateSettings,
  type SaveData,
} from '../game/state/save';
import { sfx } from '../game/audio/sfx';
import { Icon, MuseumEmblem, type IconName } from './Icons';
import type { DrawerTab } from './MuseumDrawer';

const WorkbenchDrawer = lazy(() => import('./WorkbenchDrawer').then((m) => ({ default: m.WorkbenchDrawer })));
const MuseumDrawer = lazy(() => import('./MuseumDrawer').then((m) => ({ default: m.MuseumDrawer })));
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
  ('ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia?.('(pointer: coarse)').matches ||
    new URLSearchParams(window.location.search).get('touch') === '1');

const JOY_R = 44;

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
    craft: '斜角橡木底座、滾花黃銅旋鈕、水晶玻璃字鍵帽與滑車響鈴',
  },
  {
    kind: 'dial',
    label: '羅馬青銅星盤',
    era: '第 2 章 · 古羅馬碑廊',
    icon: 'compass',
    mechanism: '雙層步進齒輪與游標指針',
    craft: '三足雕花爪腳、底部蝸桿搖臂曲柄與三層遊標內鑲刻盤',
  },
  {
    kind: 'bricks',
    label: '修道院活字密碼櫃',
    era: '第 3 章 · 羊皮紙抄經室',
    icon: 'book',
    mechanism: '浮雕黃銅活字塊與火漆壓印',
    craft: '哥德尖拱玫瑰窗格、手抄本金屬金箔邊頁與動畫蠟印章',
  },
  {
    kind: 'rotor',
    label: '恩尼格瑪機電轉輪',
    era: '第 4 章 · 精密鐘錶室',
    icon: 'gear',
    mechanism: 'UKW 反射鼓與三轉輪進位',
    craft: '護蓋頂視讀數窗、26 顆聯動機械字鍵與編織插線板跳線',
  },
  {
    kind: 'vault',
    label: '黃金總庫五環真空管',
    era: '第 5 章 · 地下黃金總庫',
    icon: 'vault',
    mechanism: '五組反向齒環＋雙液壓活塞',
    craft: '八角黑曜石金座、雙銅散熱鰭片散熱座與脈動中央壓力計',
  },
  {
    kind: 'observatory',
    label: '青銅渾天星象儀',
    era: '第 6 章 · 穹頂星象觀測廳',
    icon: 'observatory',
    mechanism: '三層巢狀子午黃道銅環聯動',
    craft: '刻面藍寶石核心、子午線分度弧環、黃銅垂線錘與光學望遠鏡',
  },
  {
    kind: 'teletype',
    label: '冷戰穿孔電傳機',
    era: '第 7 章 · 冷戰電傳截聽室',
    icon: 'teletype',
    mechanism: '雙穿孔紙帶捲盤＋光學讀頭',
    craft: '軍規綠鋼機殼、實時正弦波形 CRT 示波器、紙帶滑槽與電鍵',
  },
  {
    kind: 'quantum',
    label: '量子晶格干涉儀',
    era: '第 8 章 · 量子光學密室',
    icon: 'quantum',
    mechanism: '三正交光子軌道環＋超導晶格',
    craft: '三座 120° 雙色稜鏡砲塔、懸浮相位對準環與紫晶雷射 core',
  },
  {
    kind: 'hologram',
    label: '全息光學旋轉格柵儀',
    era: '第 9 章 · 全息光學暗房',
    icon: 'hologram',
    mechanism: '雙軸平衡環＋步進 90° 真開孔格柵盤',
    craft: '六角花崗岩基準台、渦輪蝸桿格柵齒盤、三稜鏡光束與全息結晶',
  },
  {
    kind: 'clock',
    label: '桃花心木落地擺鐘',
    era: '大展廳 · 夜班計時核心',
    icon: 'clock',
    mechanism: '里拉琴五桿擺錘與擒縱齒輪',
    craft: '天鵝頸斷拱頂冠、凹槽古典壁柱與 60 分羅馬錶面',
  },
  {
    kind: 'door',
    label: '博物館六輻金庫大門',
    era: '展間防護門 · 重型聯動',
    icon: 'door',
    mechanism: '六輻黃銅輪盤門把＋紅綠指示燈樞軸',
    craft: '斜角橡木鋼框、嵌板銅釘飾邊與漸進式氣密滑門機構',
  },
];

const KEYPAD_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getCuratorRank(stars: number, maxStars: number): { title: string; nextAt: number; pct: number } {
  const pct = maxStars > 0 ? Math.min(100, Math.round((stars / maxStars) * 100)) : 0;
  if (stars >= maxStars) return { title: '萬象九翼終極皇家館長', nextAt: maxStars, pct: 100 };
  if (stars >= 168) return { title: '大圓滿傳奇館長', nextAt: maxStars, pct };
  if (stars >= 120) return { title: '皇家秘庫大總管', nextAt: 168, pct };
  if (stars >= 65) return { title: '資深密碼分析師', nextAt: 120, pct };
  if (stars >= 25) return { title: '助理破譯官', nextAt: 65, pct };
  return { title: '見習夜班巡檢員', nextAt: 25, pct };
}

function hoverLabel(kind: InteractKind, doorOpen: boolean, propLabel = ''): string {
  switch (kind) {
    case 'prop':
      return propLabel ? `點擊互動：${propLabel}` : '';
    case 'machine':
      return '點擊操作密碼機';
    case 'wall':
      return '點擊近距離閱讀題目牆';
    case 'tool':
      return '點擊近距離檢視工具牆';
    case 'sign':
      return '點擊近看觀景窗展覽資訊牌';
    case 'vista':
      return '點擊貼近觀景玻璃欣賞夜景 (V)';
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
  const [gameReady, setGameReady] = useState(false);
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [workbenchOpen, setWorkbenchOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab | null>(null);
  const [hintTier, setHintTier] = useState(0);
  const [completedChapter, setCompletedChapter] = useState<number | null>(null);
  const [toastQueue, setToastQueue] = useState<string[]>([]);
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [transitioning, setTransitioning] = useState(false);

  // v2.1.0 極速競時賽與自訂工坊密室
  const [speedrunActive, setSpeedrunActive] = useState(false);
  const [speedrunStartMs, setSpeedrunStartMs] = useState(0);
  const [speedrunElapsedSec, setSpeedrunElapsedSec] = useState(0);
  const [lastSpeedrunResult, setLastSpeedrunResult] = useState<{ sec: number; isBest: boolean } | null>(null);
  const [activeCustomLevel, setActiveCustomLevel] = useState<PuzzleLevel | null>(null);
  const [activeContractId, setActiveContractId] = useState<string | null>(null);
  const [customSolvedInfo, setCustomSolvedInfo] = useState<{ title: string; timeSec: number } | null>(null);

  // 360° 3D 模型鑑賞室狀態
  const [showcaseOpen, setShowcaseOpen] = useState(false);
  const [showcaseKind, setShowcaseKind] = useState<ShowcaseKind>('hologram');
  const [showcaseAutoRotate, setShowcaseAutoRotate] = useState(true);
  const [showcaseExploded, setShowcaseExploded] = useState(false);
  const [showcaseLighting, setShowcaseLighting] = useState<ShowcaseLightingMode>('warm');
  const [showcaseSpecMobileOpen, setShowcaseSpecMobileOpen] = useState(false);

  const hintTierRef = useRef(0);
  hintTierRef.current = hintTier;

  const speedrunActiveRef = useRef(false);
  speedrunActiveRef.current = speedrunActive;
  const speedrunStartMsRef = useRef(0);
  speedrunStartMsRef.current = speedrunStartMs;
  const activeContractIdRef = useRef<string | null>(null);
  activeContractIdRef.current = activeContractId;
  const activeCustomLevelRef = useRef<PuzzleLevel | null>(null);
  activeCustomLevelRef.current = activeCustomLevel;

  const enterChapterRef = useRef<((index: number, levelIdx?: number) => void) | null>(null);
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
    if (!speedrunActive || completedChapter !== null) return;
    const t = window.setInterval(() => {
      setSpeedrunElapsedSec(Math.max(0, Math.floor((Date.now() - speedrunStartMsRef.current) / 1000)));
    }, 500);
    return () => clearInterval(t);
  }, [speedrunActive, completedChapter]);

  useEffect(() => {
    setHintTier(0);
    setKeypadOpen(false);
  }, [ui.levelId]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let cancelled = false;
    let game: MuseumGame | null = null;
    void import('../game/three/MuseumGame').then(({ MuseumGame: GameClass }) => {
      if (cancelled) return;
      game = new GameClass(host, {
      onUI: setUi,
      onLowFps: () =>
        setSave((prev) => {
          if (!prev.settings.autoQuality || prev.settings.quality === 'low') return prev;
          return updateSettings(prev, { quality: prev.settings.quality === 'high' ? 'balanced' : 'low' });
        }),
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
        if (speedrunActiveRef.current) {
          const totalSec = Math.max(1, Math.round((Date.now() - speedrunStartMsRef.current) / 1000));
          setSpeedrunElapsedSec(totalSec);
          setSpeedrunActive(false);
          setSave((prev) => {
            const res = recordChapterSpeedrun(prev, chapterIndex, totalSec);
            setLastSpeedrunResult({ sec: totalSec, isBest: res.isBest });
            if (res.newAchievements.length > 0) pushAchievementToasts(res.newAchievements);
            return res.save;
          });
        } else {
          setLastSpeedrunResult(null);
        }
        setCompletedChapter(chapterIndex);
      },
      onEnterChapter: (chapterIndex) => enterChapterRef.current?.(chapterIndex),
      onInspectUsed: () => triggerFlag('usedInspect'),
      onFlashlightUsed: () => triggerFlag('usedFlashlight'),
      on3DKeycapUsed: () => triggerFlag('used3DKeyboard'),
      onGlassSignRead: () => triggerFlag('readGlassSignage'),
      onCustomSolved: (_levelId, timeSec) => {
        const contractId = activeContractIdRef.current;
        const customLvl = activeCustomLevelRef.current;
        if (contractId) {
          setSave((prev) => {
            const res = recordWorkshopSolved(prev, contractId);
            if (res.newAchievements.length > 0) pushAchievementToasts(res.newAchievements);
            return res.save;
          });
        }
        setCustomSolvedInfo({ title: customLvl?.title ?? '工坊自訂密室', timeSec });
      },
      onRoomWalk: (isBacktrack) => {
        triggerFlag('walkedBetweenRooms');
        if (isBacktrack) triggerFlag('backtrackedRoom');
      },
      });
      game.applySettings(save.settings);
      gameRef.current = game;
      setGameReady(true);
    });
    return () => {
      cancelled = true;
      game?.dispose();
      gameRef.current = null;
      setGameReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pushAchievementToasts, triggerFlag]);

  useEffect(() => {
    gameRef.current?.applySettings(save.settings);
  }, [save.settings, gameReady]);

  // 依存檔同步序廳 9 扇大門的開關與 7 顆過樑進度燈
  useEffect(() => {
    const flags = CHAPTERS.map((c) => isChapterUnlocked(save, c.index));
    const counts = CHAPTERS.map(
      (c) => c.levels.filter((l) => Boolean(save.records[l.id]) || Boolean(save.solved[l.id])).length,
    );
    gameRef.current?.setHubDoors(flags, counts);
  }, [save, gameReady]);

  useEffect(() => {
    const anyOverlay = workbenchOpen || drawerTab !== null || completedChapter !== null || customSolvedInfo !== null;
    gameRef.current?.setOverlayOpen(anyOverlay);
  }, [workbenchOpen, drawerTab, completedChapter, customSolvedInfo, gameReady]);

  // 行動端禁用系統原生鍵盤自動彈出，改以遊戲內 3D 機械鍵盤與內建虛擬鍵盤操作

  const currentLevel = useMemo(() => {
    if (ui.isCustomLevel && activeCustomLevel) return activeCustomLevel;
    const ch = CHAPTERS.find((c) => c.index === ui.chapterIndex);
    return ch?.levels[ui.levelIndex] ?? null;
  }, [ui.isCustomLevel, activeCustomLevel, ui.chapterIndex, ui.levelIndex]);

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
      const insideDialog = el instanceof HTMLElement && el.closest('[role="dialog"], [aria-modal="true"], .cm-drawer') !== null;
      if (e.key === 'Tab' && ui.screen === 'level' && !insideDialog && drawerTab === null) {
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
          setShowcaseSpecMobileOpen(false);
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
        if (customSolvedInfo !== null) {
          setCustomSolvedInfo(null);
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
  }, [
    ui.screen,
    ui.focused,
    showcaseOpen,
    workbenchOpen,
    drawerTab,
    completedChapter,
    customSolvedInfo,
    toggleWorkbench,
    requestNextHint,
  ]);

  const enterChapter = (index: number, levelIdx?: number): void => {
    const def = CHAPTERS.find((c) => c.index === index);
    if (!def || !gameRef.current) return;
    if (!isChapterUnlocked(save, index)) {
      sfx.error();
      return;
    }
    flashTransition();
    setShowcaseOpen(false);
    setShowcaseExploded(false);
    setShowcaseSpecMobileOpen(false);
    setSpeedrunActive(false);
    setLastSpeedrunResult(null);
    setActiveCustomLevel(null);
    setActiveContractId(null);
    setCustomSolvedInfo(null);
    setCompletedChapter(null);
    setWorkbenchOpen(false);
    setDrawerTab(null);
    const startIdx = levelIdx ?? Math.min(save.unlocked[index] ?? 0, def.levels.length - 1);
    sfx.startAmbient(index);
    gameRef.current.startChapter(def, startIdx);
  };
  enterChapterRef.current = enterChapter;

  const startSpeedrun = (chapterIndex: number): void => {
    const def = CHAPTERS.find((c) => c.index === chapterIndex);
    if (!def || !gameRef.current) return;
    if (!isChapterUnlocked(save, chapterIndex)) {
      sfx.error();
      return;
    }
    flashTransition();
    setShowcaseOpen(false);
    setShowcaseExploded(false);
    setShowcaseSpecMobileOpen(false);
    setActiveCustomLevel(null);
    setActiveContractId(null);
    setCustomSolvedInfo(null);
    setCompletedChapter(null);
    setWorkbenchOpen(false);
    setDrawerTab(null);
    setLastSpeedrunResult(null);
    setSpeedrunElapsedSec(0);
    setSpeedrunStartMs(Date.now());
    setSpeedrunActive(true);
    sfx.startAmbient(chapterIndex);
    gameRef.current.startChapter(def, 0);
  };

  const launchWorkshopLevel = (level: PuzzleLevel, contractId?: string): void => {
    if (!gameRef.current) return;
    flashTransition();
    setShowcaseOpen(false);
    setShowcaseExploded(false);
    setShowcaseSpecMobileOpen(false);
    setSpeedrunActive(false);
    setCompletedChapter(null);
    setCustomSolvedInfo(null);
    setActiveCustomLevel(level);
    setActiveContractId(contractId ?? null);
    setWorkbenchOpen(false);
    setDrawerTab(null);
    sfx.startAmbient(9);
    gameRef.current.startCustomLevel(level);
  };

  const resumeLatestShift = (): void => {
    const unlockedChapters = CHAPTERS.filter((ch) => isChapterUnlocked(save, ch.index));
    for (let i = unlockedChapters.length - 1; i >= 0; i -= 1) {
      const ch = unlockedChapters[i];
      const idx = ch.levels.findIndex((lv) => !save.records[lv.id]);
      if (idx >= 0) {
        enterChapter(ch.index, idx);
        return;
      }
    }
    const latest = unlockedChapters[unlockedChapters.length - 1] ?? CHAPTERS[0];
    enterChapter(latest.index, Math.max(0, latest.levels.length - 1));
  };

  const openShowcase = (kind: ShowcaseKind = 'hologram'): void => {
    if (!gameRef.current) return;
    flashTransition();
    setShowcaseKind(kind);
    setShowcaseOpen(true);
    setShowcaseAutoRotate(true);
    setShowcaseExploded(false);
    setShowcaseLighting('warm');
    setShowcaseSpecMobileOpen(false);
    setDrawerTab(null);
    setWorkbenchOpen(false);
    gameRef.current.setShowcaseAutoRotate(true);
    gameRef.current.setShowcaseExploded(false);
    gameRef.current.setShowcaseLighting('warm');
    gameRef.current.enterShowcase(kind);
    setUi({ ...initialUI, screen: 'showcase' });
    triggerFlag('usedShowcase');
    if (kind === 'door') triggerFlag('usedDoorShowcase');
  };

  const backToLobby = (): void => {
    flashTransition();
    joyPointer.current = null;
    setNub({ x: 0, y: 0 });
    setShowcaseOpen(false);
    setShowcaseExploded(false);
    setShowcaseSpecMobileOpen(false);
    setSpeedrunActive(false);
    setActiveCustomLevel(null);
    setActiveContractId(null);
    setCustomSolvedInfo(null);
    setWorkbenchOpen(false);
    setDrawerTab(null);
    setCompletedChapter(null);
    setKeypadOpen(false);
    gameRef.current?.setMoveAxis(0, 0);
    sfx.stopAmbient();
    gameRef.current?.returnToLobby(ui.screen === 'level' && !ui.isCustomLevel ? ui.chapterIndex : 0);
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
  const ctxLabel = hoverLabel(ui.hovered, ui.doorOpen, ui.propLabel);
  const activeShowcaseMeta = SHOWCASE_MODELS.find((m) => m.kind === showcaseKind) ?? SHOWCASE_MODELS[0];

  const unlockedCodexTitle = useMemo(() => {
    if (!currentLevel?.codexUnlockId) return null;
    return CODEX_ENTRIES.find((c) => c.id === currentLevel.codexUnlockId)?.title ?? null;
  }, [currentLevel]);

  const currentStarsEarned = ui.status === 'ok' ? (save.records[ui.levelId]?.stars ?? computeStars(hintTier)) : 0;

  return (
    <div
      className={`cm-root${save.settings.highContrast ? ' cm-hc' : ''}${save.settings.largeText ? ' cm-large-text' : ''}`}
    >
      <div ref={hostRef} style={{ position: 'absolute', inset: 0 }} />

      {/* 關卡切換黑曜石柔和淡入遮罩 */}
      <div className={`cm-fade-curtain ${transitioning ? 'active' : ''}`} />

      {/* 觸控端禁用系統鍵盤彈出之輔助輸入框 */}
      <input
        ref={hiddenInputRef}
        value={ui.input}
        onChange={(e) => gameRef.current?.setAnswerText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') gameRef.current?.submitAnswer();
        }}
        inputMode="none"
        readOnly={IS_TOUCH}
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

      {/* 360° 3D 模型鑑賞室浮動 HUD（支援結構拆解＋四段氛圍燈＋四視角＋11 款文物） */}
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
                <strong>360° 鑑賞室</strong>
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
                  if (showcaseKind === 'door') triggerFlag('usedDoorShowcase');
                }}
              >
                <Icon name="play" size={14} /> {showcaseKind === 'door' ? '開關金門測試' : '觸發機械試打'}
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
              {IS_TOUCH && (
                <button
                  className={`cm-icon-btn ${showcaseSpecMobileOpen ? 'active' : ''}`}
                  onClick={() => setShowcaseSpecMobileOpen((v) => !v)}
                  title="展開／收合規格面板"
                >
                  <Icon name="book" size={15} />
                </button>
              )}
            </div>
          </header>

          {/* 工藝藍圖規格卡＋四段氛圍燈＋四預設鏡頭切換 */}
          <aside
            className={`cm-showcase-spec-card ${showcaseSpecMobileOpen ? 'mobile-open' : ''}`}
            aria-label="工藝藍圖規格"
          >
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
              <div style={{ fontSize: 10, color: 'var(--muted)', marginBottom: 5 }}>攝影機預設視角</div>
              <div style={{ display: 'flex', gap: 4 }}>
                {(
                  [
                    ['iso', '等角'],
                    ['front', '正視'],
                    ['top', '俯視'],
                    ['macro', '微距'],
                  ] as [ShowcaseCameraPreset, string][]
                ).map(([preset, label]) => (
                  <button
                    key={preset}
                    className="cm-tab"
                    style={{ flex: 1, justifyContent: 'center', fontSize: 11, padding: '4px 5px' }}
                    onClick={() => gameRef.current?.setShowcaseCameraPreset(preset)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 8 }}>
              <div style={{ fontSize: 10, color: 'var(--muted)', marginBottom: 5 }}>展廳燈光氛圍</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 4 }}>
                {(
                  [
                    ['warm', '暖金館藏'],
                    ['blueprint', '藍圖冷光'],
                    ['emerald', '電傳翡翠'],
                    ['violet', '紫晶全息'],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    className={`cm-tab ${showcaseLighting === mode ? 'active' : ''}`}
                    style={{ justifyContent: 'center', fontSize: 11, padding: '4px 6px' }}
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
              {activeShowcaseMeta.era} · 單指／滑鼠拖曳旋轉 · 雙指捏合／滾輪／+- 縮放 · 空白鍵觸發演示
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
                    if (m.kind === 'door') triggerFlag('usedDoorShowcase');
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button className="cm-icon-btn" onClick={backToLobby} title="返回博物館大廳">
              <Icon name="home" size={16} />
              <span className="cm-hide-sm">大廳</span>
            </button>
            {ui.isCustomLevel && (
              <button
                className="cm-icon-btn"
                onClick={() => {
                  backToLobby();
                  setDrawerTab('workshop');
                }}
                title="返回謎題工坊"
              >
                <Icon name="wrench" size={15} />
                <span className="cm-hide-sm">工坊</span>
              </button>
            )}
            <div className="cm-pill">
              <strong style={{ color: 'var(--brass-bright)' }}>
                {ui.isCustomLevel ? '工坊特約密室' : `第 ${ui.chapterIndex} 章 · ${ui.chapterName}`}
              </strong>
              {!ui.isCustomLevel && <span className="cm-mono">{ui.levelId}</span>}
              <span>{ui.levelTitle}</span>
              {!ui.isCustomLevel && (
                <span style={{ color: 'var(--muted)' }}>
                  ({ui.levelIndex + 1}/{ui.levelCount})
                </span>
              )}
            </div>
            {speedrunActive ? (
              <div className="cm-speedrun-pill cm-mono" role="timer">
                <Icon name="timer" size={13} />
                <span>極速賽 {formatTime(speedrunElapsedSec)}</span>
              </div>
            ) : (
              <div className="cm-pill cm-mono" style={{ gap: 6 }}>
                <Icon name="clock" size={14} style={{ color: 'var(--brass)' }} />
                <span>{formatTime(ui.elapsedSec)}</span>
              </div>
            )}
          </div>

          <div className="cm-toolbar">
            <button
              className={`cm-icon-btn ${workbenchOpen ? 'active' : ''}`}
              onClick={toggleWorkbench}
              title="互動密碼學工作台 v5 (Tab)"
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
              title="展區星圖／工坊／典藏／成就／設定"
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

      {/* 動態語境準星與展間連通條 */}
      {inLevel && !workbenchOpen && drawerTab === null && completedChapter === null && ui.inspecting === 'none' && (
        <>
          {!ui.isCustomLevel && ui.doorStates && ui.doorStates.length > 0 && (
            <div className="cm-corridor-strip" aria-label="展間連通進度">
              {ui.doorStates.map((open, idx) => (
                <button
                  key={idx}
                  className={`cm-corridor-node ${idx === ui.levelIndex ? 'current' : ''} ${open ? 'open' : 'locked'}`}
                  onClick={() => {
                    if (open || idx <= ui.levelIndex) {
                      gameRef.current?.loadLevel(idx);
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

          {ui.doorOpen && ui.status === 'ok' && (
            <div className="cm-door-banner" role="status">
              <Icon name="door" size={16} />
              <span>綠燈解鎖 · 通道門已緩緩開啟，請步行前往下一展間（或點擊下方快速通關）</span>
            </div>
          )}

          {!IS_TOUCH && ui.canFocusInput && !ui.keyboard3dOpen && ui.focused !== 'machine' && (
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
              <span>需要線索嗎？可點擊上方「提示」或按 Tab 開啟互動密碼工作台 v5。</span>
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
                      {ui.isCustomLevel ? ui.levelTitle : `${ui.levelId} ${ui.levelTitle}`} · 破譯解鎖！
                    </div>
                    <div className="cm-mono" style={{ fontSize: 11, color: 'rgba(187,247,208,0.78)' }}>
                      答案：{ui.input || currentLevel?.answer} ｜ 耗時 {formatTime(ui.elapsedSec)}
                    </div>
                  </div>
                </div>
                {!ui.isCustomLevel && (
                  <div style={{ display: 'flex', gap: 3, color: 'var(--brass-bright)' }}>
                    {[1, 2, 3].map((n) => (
                      <Icon key={n} name={currentStarsEarned >= n ? 'starFilled' : 'star'} size={17} />
                    ))}
                  </div>
                )}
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
                {ui.isCustomLevel ? (
                  <button
                    className="cm-btn emerald"
                    onClick={() => {
                      backToLobby();
                      setDrawerTab('workshop');
                    }}
                  >
                    返回謎題工坊
                    <Icon name="arrowRight" size={15} />
                  </button>
                ) : (
                  <button
                    className="cm-btn emerald"
                    onClick={() => {
                      flashTransition();
                      gameRef.current?.advance();
                    }}
                  >
                    {ui.isLastLevel ? `完成第 ${ui.chapterIndex} 章巡檢` : '前往下一關'}
                    <Icon name="arrowRight" size={15} />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="cm-prompt-chip">
              {ui.answerLabel} · {ui.prompt}
            </div>
          )}
        </div>
      )}

      {/* 觸控裝置專屬單一虛擬搖桿與語境快捷鍵 */}
      {IS_TOUCH &&
        (inLevel || ui.screen === 'lobby') &&
        !showcaseOpen &&
        !workbenchOpen &&
        drawerTab === null &&
        completedChapter === null &&
        customSolvedInfo === null && (
          <>
            <div
              ref={joyRef}
              onPointerDown={joyStart}
              onPointerMove={joyMove}
              onPointerUp={joyEnd}
              onPointerCancel={joyEnd}
              className="cm-joystick"
              role="group"
              aria-label="移動搖桿"
            >
              <div
                className="cm-joystick-nub"
                style={{
                  transform: `translate(calc(-50% + ${nub.x}px), calc(-50% + ${nub.y}px))`,
                }}
              />
            </div>
            {inLevel ? (
              <div className="cm-touch-actions">
                <button
                  className="cm-btn primary"
                  onClick={() => {
                    gameRef.current?.focusMachine();
                    triggerFlag('used3DKeyboard');
                  }}
                >
                  <Icon name="key" size={15} /> 輸入答案
                </button>
              </div>
            ) : ui.screen === 'lobby' &&
              ui.hubNearIndex &&
              ui.hubNearIndex > 0 &&
              isChapterUnlocked(save, ui.hubNearIndex) ? (
              <div className="cm-touch-actions">
                <button className="cm-btn primary" onClick={() => enterChapter(ui.hubNearIndex!)}>
                  <Icon name="door" size={15} /> 進入第 {ui.hubNearIndex} 章
                </button>
              </div>
            ) : null}
          </>
        )}

      {/* 側滑互動式密碼工作台 v5 */}
      {inLevel && workbenchOpen && currentLevel && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      {/* 中央序廳 HUD：完全空曠大廳＋九扇大門，無任何啟動看板或頂部橫幅，僅保留極簡右上角圖示與底部一句提示 */}
      {ui.screen === 'lobby' && !showcaseOpen && (
        <>
          <div className="cm-hub-corner">
            <button className="cm-icon-btn" onClick={() => setDrawerTab('map')} title="展區星圖／選單" aria-label="展區星圖／選單">
              <Icon name="map" size={16} />
            </button>
            <button className="cm-icon-btn" onClick={() => setDrawerTab('workshop')} title="謎題工坊" aria-label="謎題工坊">
              <Icon name="wrench" size={16} />
            </button>
            <button className="cm-icon-btn" onClick={() => setDrawerTab('challenge')} title="無限挑戰" aria-label="無限挑戰">
              <Icon name="terminal" size={16} />
            </button>
            <button className="cm-icon-btn" onClick={() => openShowcase('hologram')} title="360° 3D 鑑賞室" aria-label="360° 3D 鑑賞室">
              <Icon name="cube" size={16} />
            </button>
            <button
              className="cm-icon-btn"
              onClick={() => setSave((prev) => updateSettings(prev, { muted: !prev.settings.muted }))}
              title="靜音切換"
              aria-label="靜音切換"
            >
              <Icon name={save.settings.muted ? 'mute' : 'volume'} size={16} />
            </button>
          </div>

          {drawerTab === null && completedChapter === null && (
            <>
              <div className="cm-reticle-wrap">
                <div className={`cm-reticle ${ui.hubPrompt ? 'interactive' : ''}`} />
              </div>
              <div className={`cm-bottom-hud ${IS_TOUCH ? 'touch' : ''}`}>
                <div className={`cm-prompt-chip ${ui.hubPrompt ? 'hub-near' : ''}`}>
                  {ui.hubPrompt ||
                    (IS_TOUCH
                      ? '左搖桿移動 · 右滑轉頭 · 走入發光的門進入展區'
                      : 'WASD／方向鍵移動 · 拖曳或點擊鎖定轉頭 · 走入發光的門進入展區')}
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* 章節通關慶典彈窗（含極速計時賽破紀錄徽章） */}
      {completedChapter !== null && (
        <div className="cm-modal-backdrop">
          <div className="cm-modal" style={{ maxWidth: 460, padding: 26, textAlign: 'center', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <MuseumEmblem size={56} />
            </div>
            <div style={{ fontSize: 12, letterSpacing: 2, color: 'var(--brass)' }}>CHAPTER CLEARED</div>
            <h2 style={{ margin: 0, fontSize: 22 }}>
              第 {completedChapter} 章「{CHAPTERS.find((c) => c.index === completedChapter)?.name}」巡檢完成
            </h2>
            {lastSpeedrunResult && (
              <div className="cm-speedrun-pill cm-mono" style={{ margin: '0 auto' }}>
                <Icon name="timer" size={14} />
                <span>
                  極速計時賽完賽：{formatTime(lastSpeedrunResult.sec)}
                  {lastSpeedrunResult.isBest ? ' · 新紀錄！' : ''}
                </span>
              </div>
            )}
            <p style={{ margin: 0, fontSize: 13, color: 'var(--muted)', lineHeight: 1.6 }}>
              {completedChapter < CHAPTERS.length
                ? '該展區所有機械鎖已解除，下一座深夜展廳的大門已為你敞開。'
                : `恭喜你破譯全館 ${CHAPTERS.length} 大展區全部 ${totalLevels} 道密碼裝置，榮獲 ${maxStars} 星萬象九翼終極館長認證！`}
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

      {/* 工坊特約密室通關祝賀彈窗 */}
      {customSolvedInfo && (
        <div className="cm-modal-backdrop">
          <div className="cm-modal" style={{ maxWidth: 430, padding: 26, textAlign: 'center', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <MuseumEmblem size={52} />
            </div>
            <div style={{ fontSize: 12, letterSpacing: 2, color: '#67e8f9' }}>WORKSHOP CLEARED</div>
            <h2 style={{ margin: 0, fontSize: 21 }}>{customSolvedInfo.title}</h2>
            <div className="cm-mono" style={{ fontSize: 13, color: 'var(--ok)' }}>
              破譯成功！總耗時 {formatTime(customSolvedInfo.timeSec)}
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 6 }}>
              <button
                className="cm-btn primary"
                onClick={() => {
                  backToLobby();
                  setDrawerTab('workshop');
                }}
              >
                <Icon name="wrench" size={15} /> 返回謎題工坊
              </button>
              <button className="cm-btn" onClick={backToLobby}>
                <Icon name="home" size={15} /> 返回大廳
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 全館控制台彈窗 */}
      {drawerTab !== null && (
        <Suspense fallback={null}>
        <MuseumDrawer
          initialTab={drawerTab}
          save={save}
          onJumpLevel={(chIdx, lvIdx) => enterChapter(chIdx, lvIdx)}
          onStartSpeedrun={(chIdx) => startSpeedrun(chIdx)}
          onLaunchWorkshopLevel={(lv, contractId) => launchWorkshopLevel(lv, contractId)}
          onChallengeSubmit={(correct, daily) => {
            setSave((prev) => {
              const res = recordChallengeResult(prev, correct, daily);
              if (res.newAchievements.length > 0) pushAchievementToasts(res.newAchievements);
              return res.save;
            });
          }}
          onBlitzComplete={(score) => {
            setSave((prev) => {
              const res = recordBlitzScore(prev, score);
              if (res.newAchievements.length > 0) pushAchievementToasts(res.newAchievements);
              return res.save;
            });
          }}
          onWorkshopCreated={() => {
            setSave((prev) => {
              const res = recordWorkshopCreated(prev);
              if (res.newAchievements.length > 0) pushAchievementToasts(res.newAchievements);
              return res.save;
            });
          }}
          onUpdateSettings={(partial) => setSave((prev) => updateSettings(prev, partial))}
          onSaveReplaced={(nextSave) => setSave(nextSave)}
          onResetSave={() => setSave(resetSave())}
          onClose={() => setDrawerTab(null)}
        />
        </Suspense>
      )}
    </div>
  );
}
