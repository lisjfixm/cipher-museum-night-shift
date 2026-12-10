import { useEffect, useRef, useState } from 'react';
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
};

export default function GameView() {
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<MuseumGame | null>(null);
  const [ui, setUi] = useState<LevelUIState>(initialUI);
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [chapterIndex, setChapterIndex] = useState<number | null>(null);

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
    setChapterIndex(null);
    setUi({ ...initialUI });
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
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
          {ui.screen === 'level' ? `第 ${ui.chapterName} 關 · ${ui.levelId} ${ui.levelTitle}` : '密碼博物館夜班'}
        </span>
        <span>
          {ui.screen === 'level' ? `${ui.levelIndex + 1} / ${ui.levelCount}` : ''}
        </span>
      </div>

      {/* 準星 */}
      {ui.screen === 'level' && (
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
      {ui.screen === 'level' && (
        <div
          style={{
            position: 'absolute',
            bottom: 24,
            left: 0,
            right: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 8,
            color: '#e8dcc2',
            pointerEvents: 'none',
          }}
        >
          <div style={{ fontSize: 13, opacity: 0.8 }}>{ui.answerLabel}{ui.toolWallTitle ? ` · 工具牆：${ui.toolWallTitle}` : ''}</div>
          <div
            style={{
              fontFamily: 'monospace',
              fontSize: 28,
              letterSpacing: 6,
              padding: '8px 20px',
              border: '1px solid rgba(232,220,194,0.35)',
              borderRadius: 6,
              background: 'rgba(10,12,16,0.6)',
              color: ui.status === 'ok' ? '#7be38a' : ui.status === 'wrong' ? '#e37b7b' : '#e8dcc2',
            }}
          >
            {ui.input || '······'}
          </div>
          <div style={{ fontSize: 13, opacity: 0.75 }}>{ui.prompt}</div>
          {ui.hint && (
            <div style={{ fontSize: 13, color: '#d9a441', opacity: 0.9 }}>卡住了？轉頭看看玻璃後方的教學板</div>
          )}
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
            gap: 18,
            background: 'rgba(8,10,14,0.72)',
            color: '#e8dcc2',
          }}
        >
          <h1 style={{ margin: 0, fontSize: 30, letterSpacing: 4 }}>密碼博物館夜班</h1>
          <div style={{ fontSize: 14, opacity: 0.7 }}>Night Shift at the Cipher Museum</div>
          {CHAPTERS.map((ch) => {
            const solvedCount = Object.keys(save.solved).filter((id) => id.startsWith(`${ch.index}-`)).length;
            return (
              <button
                key={ch.index}
                onClick={() => enterChapter(ch.index)}
                style={{
                  width: 280,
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
          <div style={{ fontSize: 12, opacity: 0.5 }}>WASD 移動 · 滑鼠轉頭 · 點擊聚焦機器 · E 互動</div>
        </div>
      )}

      {chapterIndex !== null && ui.screen === 'level' && (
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
