import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { MuseumGame, type InteractKind, type LevelUIState, type ShowcaseKind } from '../game/three/MuseumGame';
import { CHAPTERS } from '../game/data/chapters';
import { ACHIEVEMENTS } from '../game/data/achievements';
import {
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
};

const SHOWCASE_MODELS: { kind: ShowcaseKind; label: string; era: string; icon: IconName }[] = [
  { kind: 'typewriter', label: '1920s 機械打字機', era: '第 1 章 · 報社印刷室', icon: 'typewriter' },
  { kind: 'dial', label: '羅馬青銅星盤', era: '第 2 章 · 古羅馬碑廊', icon: 'compass' },
  { kind: 'bricks', label: '修道院活字密碼櫃', era: '第 3 章 · 羊皮紙抄經室', icon: 'book' },
  { kind: 'rotor', label: '恩尼格瑪機電轉輪', era: '第 4 章 · 精密鐘錶室', icon: 'gear' },
  { kind: 'vault', label: '黃金總庫五環真空管', era: '第 5 章 · 地下黃金總庫', icon: 'vault' },
  { kind: 'observatory', label: '青銅渾天星象儀', era: '第 6 章 · 穹頂星象觀測廳', icon: 'observatory' },
  { kind: 'clock', label: '桃花心木落地擺鐘', era: '大展廳 · 夜班計時核心', icon: 'clock' },
];

const KEYPAD_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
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

  // 360° 3D 模型鑑賞室狀態
  const [showcaseOpen, setShowcaseOpen] = useState(false);
  const [showcaseKind, setShowcaseKind] = useState<ShowcaseKind>('vault');
  const [showcaseAutoRotate, setShowcaseAutoRotate] = useState(true);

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
    setCompletedChapter(null);
    setWorkbenchOpen(false);
    setDrawerTab(null);
    const startIdx = levelIdx ?? Math.min(save.unlocked[index] ?? 0, def.levels.length - 1);
    sfx.startAmbient();
    gameRef.current.startChapter(def, startIdx);
  };

  const openShowcase = (kind: ShowcaseKind = 'vault'): void => {
    if (!gameRef.current) return;
    flashTransition();
    setShowcaseKind(kind);
    setShowcaseOpen(true);
    setShowcaseAutoRotate(true);
    setDrawerTab(null);
    setWorkbenchOpen(false);
    gameRef.current.setShowcaseAutoRotate(true);
    gameRef.current.enterShowcase(kind);
    setUi({ ...initialUI, screen: 'showcase' });
    triggerFlag('usedShowcase');
  };

  const backToLobby = (): void => {
    flashTransition();
    joyPointer.current = null;
    setNub({ x: 0, y: 0 });
    setShowcaseOpen(false);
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
  const activeToast = toastQueue[0] ? ACHIEVEMENTS.find((a) => a.id === toastQueue[0]) : null;
  const ctxLabel = hoverLabel(ui.hovered, ui.doorOpen);
  const activeShowcaseMeta = SHOWCASE_MODELS.find((m) => m.kind === showcaseKind) ?? SHOWCASE_MODELS[0];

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

      {/* 360° 3D 模型鑑賞室浮動 HUD */}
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
                style={{ padding: '7px 14px', fontSize: 12 }}
                onClick={() => {
                  gameRef.current?.triggerShowcaseDemo();
                  triggerFlag('testedShowcase');
                }}
              >
                <Icon name="play" size={14} /> 觸發機械試打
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

          <div className="cm-showcase-dock">
            <div className="cm-prompt-chip">
              {activeShowcaseMeta.era} · 滑鼠拖曳 360° 旋轉 · 滾輪縮放檢視工藝細節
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
              title="互動密碼學工作台 (Tab)"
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

      {/* 動態語境準星 */}
      {inLevel && !workbenchOpen && drawerTab === null && completedChapter === null && ui.inspecting === 'none' && (
        <>
          {/* 極簡 7 展間連通走廊狀態條 */}
          {ui.doorStates && ui.doorStates.length > 0 && (
            <div className="cm-corridor-strip" aria-label="展間連通進度">
              {ui.doorStates.map((open, idx) => (
                <button
                  key={idx}
                  className={`cm-corridor-node ${idx === ui.levelIndex ? 'current' : ''} ${open ? 'open' : 'locked'}`}
                  onClick={() => {
                    if (open || idx <= ui.levelIndex) {
                      const ch = CHAPTERS.find((c) => c.index === ui.chapterIndex); if (ch) gameRef.current?.startChapter(ch, idx);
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

          {/* 綠燈開門步行提示 */}
          {ui.doorOpen && ui.status === 'ok' && (
            <div className="cm-door-banner" role="status">
              <Icon name="door" size={16} />
              <span>綠燈解鎖 · 通道門已緩緩開啟，請直接步行前往下一展間（可隨時折返）</span>
            </div>
          )}

          {/* 準星對準密碼輸入區時浮現輸入按鈕（行動端／滑鼠皆可一鍵聚焦並彈出 3D 實體鍵盤） */}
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

      {/* 底部極簡互動 HUD */}
      {inLevel && (
        <div className={`cm-bottom-hud ${IS_TOUCH ? 'touch' : ''} ${ui.keyboard3dOpen ? 'kb3d-active' : ''}`}>
          {/* 三階提示橫幅 */}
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

          {/* 閒置自動引導 */}
          {ui.hint && hintTier === 0 && (
            <div className="cm-hint-banner">
              <Icon name="light" size={16} />
              <span>需要線索嗎？可點擊上方「提示」或按 Tab 開啟互動密碼工作台。</span>
            </div>
          )}

          {/* 答案字槽條（含可摺疊精簡虛擬鍵盤開關） */}
          {(ui.focused === 'machine' || ui.input.length > 0 || ui.status !== 'idle' || keypadOpen) && (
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

          {/* 可摺疊精簡 QWERTY 虛擬鍵盤 */}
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

          {/* 門開啟後的一鍵通關按鈕 */}
          {ui.doorOpen ? (
            <button
              className="cm-btn emerald"
              onClick={() => {
                flashTransition();
                gameRef.current?.advance();
              }}
            >
              <Icon name="unlock" size={16} />
              {ui.isLastLevel ? `完成第 ${ui.chapterName} 關巡檢` : '進入下一關'}
              <Icon name="arrowRight" size={16} />
            </button>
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

      {/* 側滑互動式密碼工作台 v2 */}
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
          onClose={() => setWorkbenchOpen(false)}
        />
      )}

      {/* 大廳玻璃擬態介面 */}
      {ui.screen === 'lobby' && !showcaseOpen && (
        <main className="cm-lobby">
          <div className="cm-lobby-card">
            <div className="cm-lobby-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <MuseumEmblem size={48} />
                <div>
                  <div style={{ fontSize: 11, letterSpacing: 2.2, color: 'var(--brass)', textTransform: 'uppercase' }}>
                    Master Horology & Cryptanalysis Vault · v1.3.0
                  </div>
                  <h1 style={{ margin: '2px 0', fontSize: 26, letterSpacing: 3 }}>密碼博物館夜班</h1>
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>Night Shift at the Cipher Museum</div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <div className="cm-pill cm-mono">
                  <Icon name="key" size={14} style={{ color: 'var(--brass)' }} />
                  <span>{totalSolved}/{totalLevels} 關</span>
                </div>
                <div className="cm-pill cm-mono">
                  <Icon name="starFilled" size={14} style={{ color: 'var(--brass-bright)' }} />
                  <span>{totalStars}/{maxStars}</span>
                </div>
              </div>
            </div>

            <div className="cm-chapter-grid">
              {CHAPTERS.map((ch) => {
                const solvedCount = ch.levels.filter((l) => Boolean(save.records[l.id])).length;
                const chStars = ch.levels.reduce((s, l) => s + (save.records[l.id]?.stars ?? 0), 0);
                const pct = Math.round((solvedCount / ch.levels.length) * 100);
                return (
                  <button
                    key={ch.index}
                    className="cm-chapter-card"
                    onClick={() => enterChapter(ch.index)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 9,
                          background: 'rgba(217,164,65,0.14)',
                          border: '1px solid rgba(217,164,65,0.35)',
                          color: 'var(--brass-bright)',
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
                      <div style={{ fontSize: 16, fontWeight: 700 }}>
                        第 {ch.index} 章 · {ch.name}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>{ch.subtitle}</div>
                      <div style={{ fontSize: 11, color: 'rgba(217,164,65,0.75)', marginTop: 3 }}>{ch.era}</div>
                    </div>
                    <div className="cm-progress-track">
                      <div className="cm-progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--muted)' }}>
                      <span>進度 {solvedCount} / {ch.levels.length}</span>
                      <span style={{ color: 'var(--brass-bright)' }}>進入展區 →</span>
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
                <button className="cm-btn" onClick={() => openShowcase('vault')}>
                  <Icon name="cube" size={15} /> 3D 模型鑑賞室
                </button>
                <button className="cm-btn" onClick={() => setDrawerTab('map')}>
                  <Icon name="map" size={15} /> 展區星圖
                </button>
                <button className="cm-btn" onClick={() => setDrawerTab('codex')}>
                  <Icon name="book" size={15} /> 館長典藏
                </button>
                <button className="cm-btn" onClick={() => setDrawerTab('achievements')}>
                  <Icon name="trophy" size={15} /> 成就 ({save.achievements.length}/{ACHIEVEMENTS.length})
                </button>
                <button className="cm-btn" onClick={() => setDrawerTab('settings')}>
                  <Icon name="settings" size={15} /> 設定
                </button>
              </div>
              <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                {IS_TOUCH ? '左搖桿移動 · 右滑轉頭 · 點擊互動' : 'WASD 移動 · 滑鼠轉頭 · Tab 工作台 · F 近看 · L 手電筒'}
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
                : '恭喜你破譯全館五大展區全部 35 道密碼裝置，獲得密碼博物館榮譽終極館長認證！'}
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
