import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { MuseumGame, type LevelUIState } from '../game/three/MuseumGame';
import { CHAPTERS } from '../game/data/chapters';
import { loadSave, markSolved, type SaveData } from '../game/state/save';

const initialUI: LevelUIState = {
  screen: 'lobby',
  chapterName: '',
  chapterSubtitle: '',
  levelId: '',
  levelTitle: '',
  answerLabel: '',
  input: '',
  status: 'idle',
  prompt: '選擇一個展區開始夜班',
  toolWallTitle: undefined,
  levelIndex: 0,
  levelCount: 0,
  hint: false,
  focused: 'none',
  doorOpen: false,
};

const IS_TOUCH =
  typeof window !== 'undefined' &&
  ('ontouchstart' in window || navigator.maxTouchPoints > 0);

const JOY_R = 46;

export default function GameView() {
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<MuseumGame | null>(null);
  const [ui, setUi] = useState<LevelUIState>(initialUI);
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [chapterIndex, setChapterIndex] = useState<number | null>(null);

  // 虛擬搖桿狀態
  const joyRef = useRef<HTMLDivElement>(null);
  const joyPointer = useRef<number | null>(null);
  const [nub, setNub] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!hostRef.current) return;
    const game = new MuseumGame(hostRef.current, {
      onUI: setUi,
      onSolved: (levelId, chapter, levelIndex, answer) => {
        setSave((prev) => markSolved(prev, levelId, chapter, levelIndex, answer));
      },
    });
    gameRef.current = game;
    return () => {
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  const enterChapter = (index: number): void => {
    const def = CHAPTERS.find((c) => c.index === index);
    if (!def || !gameRef.current) return;
    setChapterIndex(index);
    gameRef.current.startChapter(def);
  };

  const backToLobby = (): void => {
    joyPointer.current = null;
    setNub({ x: 0, y: 0 });
    gameRef.current?.setMoveAxis(0, 0);
    gameRef.current?.returnToLobby();
    setChapterIndex(null);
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

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <div ref={hostRef} style={{ position: 'absolute', inset: 0 }} />

      {/* 頂部狀態列 */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          padding: '12px 16px',
          display: 'flex',
          justifyContent: 'space-between',
          color: '#e8dcc2',
          fontSize: 14,
          pointerEvents: 'none',
          textShadow: '0 1px 2px #000',
        }}
      >
        <span>
          {inLevel ? `第 ${ui.chapterName} 關 · ${ui.levelId} ${ui.levelTitle}` : '密碼博物館夜班'}
        </span>
        <span>{inLevel ? `${ui.levelIndex + 1} / ${ui.levelCount}` : ''}</span>
      </div>

      {/* 準星 */}
      {inLevel && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: 6,
            height: 6,
            marginLeft: -3,
            marginTop: -3,
            borderRadius: '50%',
            background: 'rgba(232,220,194,0.8)',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* 底部提示與輸入 */}
      {inLevel && (
        <div
          style={{
            position: 'absolute',
            bottom: IS_TOUCH ? 120 : 24,
            left: 0,
            right: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 8,
            color: '#e8dcc2',
            pointerEvents: 'none',
            padding: '0 16px',
          }}
        >
          <div style={{ fontSize: 13, opacity: 0.8, textAlign: 'center' }}>
            {ui.answerLabel}{ui.toolWallTitle ? ` · 工具牆：${ui.toolWallTitle}` : ''}
          </div>
          <input
            value={ui.input}
            disabled={ui.focused !== 'machine'}
            onChange={(e) => gameRef.current?.setAnswerText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') gameRef.current?.submitAnswer();
            }}
            inputMode="text"
            autoCapitalize="characters"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            placeholder="······"
            style={{
              fontFamily: 'monospace',
              fontSize: 24,
              letterSpacing: 6,
              padding: '8px 16px',
              border: '1px solid rgba(232,220,194,0.35)',
              borderRadius: 6,
              background: 'rgba(10,12,16,0.6)',
              color: ui.status === 'ok' ? '#7be38a' : ui.status === 'wrong' ? '#e37b7b' : '#e8dcc2',
              textAlign: 'center',
              width: 'min(78vw, 320px)',
              pointerEvents: 'auto',
            }}
          />
          <div style={{ fontSize: 13, opacity: 0.75, textAlign: 'center' }}>{ui.prompt}</div>
          {ui.hint && (
            <div style={{ fontSize: 13, color: '#d9a441', opacity: 0.9 }}>卡住了？轉頭看看玻璃後方的教學板</div>
          )}

          {/* 行動按鈕（觸控裝置） */}
          {IS_TOUCH && (
            <div style={{ display: 'flex', gap: 10, marginTop: 4, pointerEvents: 'auto' }}>
              {ui.focused === 'machine' && ui.status !== 'ok' && (
                <>
                  <button
                    onClick={() => gameRef.current?.backspace()}
                    style={btnStyle}
                  >
                    退格
                  </button>
                  <button
                    onClick={() => gameRef.current?.submitAnswer()}
                    style={{ ...btnStyle, background: '#2a3b2a', borderColor: '#4d7a4d' }}
                  >
                    提交
                  </button>
                </>
              )}
              {ui.doorOpen && (
                <button
                  onClick={() => gameRef.current?.advance()}
                  style={{ ...btnStyle, background: '#2a343b', borderColor: '#46627a' }}
                >
                  進入下一關
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* 虛擬搖桿（觸控裝置、關卡中顯示） */}
      {IS_TOUCH && inLevel && (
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
            width: 120,
            height: 120,
            borderRadius: '50%',
            border: '1px solid rgba(232,220,194,0.25)',
            background: 'rgba(10,12,16,0.4)',
            touchAction: 'none',
            pointerEvents: 'auto',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: 52,
              height: 52,
              borderRadius: '50%',
              background: 'rgba(217,164,65,0.7)',
              transform: `translate(calc(-50% + ${nub.x}px), calc(-50% + ${nub.y}px))`,
            }}
          />
        </div>
      )}

      {/* 大廳選單 */}
      {ui.screen === 'lobby' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 16,
            background: 'rgba(8,10,14,0.72)',
            color: '#e8dcc2',
            padding: '24px 16px',
          }}
        >
          <h1 style={{ margin: 0, fontSize: IS_TOUCH ? 24 : 30, letterSpacing: 4, textAlign: 'center' }}>
            密碼博物館夜班
          </h1>
          <div style={{ fontSize: 14, opacity: 0.7 }}>Night Shift at the Cipher Museum</div>
          {CHAPTERS.map((ch) => {
            const solvedCount = Object.keys(save.solved).filter((id) => id.startsWith(`${ch.index}-`)).length;
            return (
              <button
                key={ch.index}
                onClick={() => enterChapter(ch.index)}
                style={{
                  width: 'min(86vw, 280px)',
                  padding: '14px 18px',
                  background: '#1a2029',
                  border: '1px solid #3a4656',
                  borderRadius: 8,
                  color: '#e8dcc2',
                  fontSize: 16,
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <div>第 {ch.name} 關 · {ch.subtitle}</div>
                <div style={{ fontSize: 12, opacity: 0.6 }}>已解開 {solvedCount} / {ch.levels.length}</div>
              </button>
            );
          })}
          <div style={{ fontSize: 12, opacity: 0.5, textAlign: 'center' }}>
            {IS_TOUCH ? '左側搖桿移動 · 拖曳右側轉頭 · 點擊機器聚焦' : 'WASD 移動 · 滑鼠轉頭 · 點擊聚焦機器'}
          </div>
        </div>
      )}

      {chapterIndex !== null && inLevel && (
        <button
          onClick={backToLobby}
          style={{
            position: 'absolute',
            top: 48,
            left: 16,
            background: 'none',
            border: '1px solid #3a4656',
            color: '#e8dcc2',
            borderRadius: 6,
            padding: '6px 10px',
            cursor: 'pointer',
            fontSize: 12,
          }}
        >
          返回大廳
        </button>
      )}
    </div>
  );
}

const btnStyle: CSSProperties = {
  background: '#1a2029',
  border: '1px solid #3a4656',
  color: '#e8dcc2',
  borderRadius: 6,
  padding: '10px 16px',
  fontSize: 15,
  cursor: 'pointer',
};
