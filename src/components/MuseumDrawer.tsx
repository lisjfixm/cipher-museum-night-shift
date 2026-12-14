// 夜班控制台彈窗（v2.1.0 Grand Horological & Optical Mastery Edition）：
// 整合 9 章 63 關星圖與章節極速計時賽、19 種無限隨機挑戰＋60 秒限時閃電戰、
// 謎題工坊（CM21 離線分享碼＋6 座特約密室）、60 篇館長典藏手札、90 項成就篩選與設定備份中心。

import { useEffect, useRef, useState } from 'react';
import type {
  AchievementCategory,
  ChallengePuzzle,
  GameSettings,
  PuzzleLevel,
  WorkshopAlgo,
  WorkshopPuzzleSpec,
} from '../game/types';
import { exportSaveBackup, importSaveBackup, isChapterUnlocked, parseSaveBackup, type SaveData } from '../game/state/save';
import { CHAPTERS } from '../game/data/chapters';
import { CODEX_ENTRIES } from '../game/data/codex';
import { ACHIEVEMENTS } from '../game/data/achievements';
import { ALL_CHALLENGE_ALGOS, generateChallenge, getDailyChallenge } from '../game/data/challenge';
import {
  buildWorkshopPuzzleLevel,
  decodeWorkshopCode,
  encodeWorkshopCode,
  encryptWorkshopPlaintext,
  MASTER_CONTRACTS,
  WORKSHOP_ALGO_LABELS,
} from '../game/data/workshop';
import { isAnswerEqual } from '../game/crypto/cipher';
import { sfx } from '../game/audio/sfx';
import { Icon, type IconName } from './Icons';
import { useDialogA11y } from './useDialogA11y';

export type DrawerTab = 'map' | 'challenge' | 'workshop' | 'codex' | 'achievements' | 'settings';

interface Props {
  initialTab: DrawerTab;
  save: SaveData;
  onJumpLevel: (chapterIndex: number, levelIndex: number) => void;
  onStartSpeedrun?: (chapterIndex: number) => void;
  onLaunchWorkshopLevel?: (level: PuzzleLevel, contractId?: string) => void;
  onChallengeSubmit: (correct: boolean, isDaily: boolean) => void;
  onBlitzComplete?: (score: number) => void;
  onWorkshopCreated?: () => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onSaveReplaced?: (nextSave: SaveData) => void;
  onResetSave: () => void;
  onClose: () => void;
}

type ChallengeMode = 'standard' | 'daily' | 'blitz';
type WorkshopSubTab = 'contracts' | 'forge' | 'import';

const ACH_CATEGORY_LABELS: { id: AchievementCategory | 'all'; label: string }[] = [
  { id: 'all', label: '全部分類' },
  { id: 'chapter', label: '展區進度' },
  { id: 'mastery', label: '三星精通' },
  { id: 'explorer', label: '探索百科' },
  { id: 'challenge', label: '試煉競速' },
];

function formatSpeed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`;
}

const IS_TOUCH =
  typeof window !== 'undefined' &&
  ('ontouchstart' in window || navigator.maxTouchPoints > 0);

const CHALLENGE_KEYPAD_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

export function MuseumDrawer({
  initialTab,
  save,
  onJumpLevel,
  onStartSpeedrun,
  onLaunchWorkshopLevel,
  onChallengeSubmit,
  onBlitzComplete,
  onWorkshopCreated,
  onUpdateSettings,
  onSaveReplaced,
  onResetSave,
  onClose,
}: Props) {
  const [tab, setTab] = useState<DrawerTab>(initialTab);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogA11y(dialogRef);
  const backupFileRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<SaveData | null>(null);

  // ---- 標準／每日挑戰狀態 ----
  const [challengeMode, setChallengeMode] = useState<ChallengeMode>('daily');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [challenge, setChallenge] = useState<ChallengePuzzle>(() => getDailyChallenge());
  const [challengeInput, setChallengeInput] = useState('');
  const [challengeFeedback, setChallengeFeedback] = useState<'idle' | 'ok' | 'wrong'>('idle');
  const [showChallengeHint, setShowChallengeHint] = useState(false);

  // ---- 60 秒限時閃電戰狀態 ----
  const [blitzActive, setBlitzActive] = useState(false);
  const [blitzFinished, setBlitzFinished] = useState(false);
  const [blitzTimeLeft, setBlitzTimeLeft] = useState(60);
  const [blitzScore, setBlitzScore] = useState(0);
  const [blitzPuzzle, setBlitzPuzzle] = useState<ChallengePuzzle>(() => generateChallenge('easy', Date.now() + 17));
  const [blitzInput, setBlitzInput] = useState('');
  const [blitzFeedback, setBlitzFeedback] = useState<'idle' | 'wrong' | 'hit'>('idle');
  const blitzScoreRef = useRef(0);
  blitzScoreRef.current = blitzScore;

  // ---- 謎題工坊狀態 ----
  const [workshopTab, setWorkshopTab] = useState<WorkshopSubTab>('contracts');
  const [forgeTitle, setForgeTitle] = useState('午夜全息迴廊');
  const [forgeAlgo, setForgeAlgo] = useState<WorkshopAlgo>('grille');
  const [forgeAnswer, setForgeAnswer] = useState('SPECTRUM');
  const [forgeKeyA, setForgeKeyA] = useState('0,0;1,2');
  const [forgeKeyB, setForgeKeyB] = useState('LASER');
  const [forgePrompt, setForgePrompt] = useState('轉動 3×3 光學格柵，解開館長藏於九宮格的密令。');
  const [forgeHint, setForgeHint] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [importText, setImportText] = useState('');

  // ---- 典藏 / 成就 / 存檔狀態 ----
  const [confirmReset, setConfirmReset] = useState(false);
  const [codexFilter, setCodexFilter] = useState<number | 'all'>('all');
  const [codexQuery, setCodexQuery] = useState('');
  const [achFilter, setAchFilter] = useState<'all' | 'unlocked' | 'locked'>('all');
  const [achCat, setAchCat] = useState<AchievementCategory | 'all'>('all');
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [backupInput, setBackupInput] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!blitzActive) return;
    const timer = window.setInterval(() => {
      setBlitzTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setBlitzActive(false);
          setBlitzFinished(true);
          sfx.ok();
          onBlitzComplete?.(blitzScoreRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [blitzActive, onBlitzComplete]);

  const totalChapters = CHAPTERS.length;
  const totalLevels = CHAPTERS.reduce((s, c) => s + c.levels.length, 0);
  const solvedLevels = CHAPTERS.reduce(
    (s, c) => s + c.levels.filter((lv) => Boolean(save.records[lv.id])).length,
    0,
  );
  const totalStars = CHAPTERS.reduce(
    (s, c) => s + c.levels.reduce((ls, lv) => ls + (save.records[lv.id]?.stars ?? 0), 0),
    0,
  );
  const maxStars = totalLevels * 3;
  const achPct = ACHIEVEMENTS.length > 0 ? Math.round((save.achievements.length / ACHIEVEMENTS.length) * 100) : 0;

  const codexChapterIndices = Array.from(
    new Set([...CHAPTERS.map((c) => c.index), 1, 2, 3, 4, 5, 6, 7, 8, 9]),
  ).sort((a, b) => a - b);

  const loadNewChallenge = (diff: 'easy' | 'medium' | 'hard', daily: boolean) => {
    setChallengeMode(daily ? 'daily' : 'standard');
    setBlitzActive(false);
    setDifficulty(diff);
    setChallenge(daily ? getDailyChallenge() : generateChallenge(diff, Date.now() + Math.floor(Math.random() * 99999)));
    setChallengeInput('');
    setChallengeFeedback('idle');
    setShowChallengeHint(false);
  };

  // BUG FIX: 已通關同一道題目不可重複按下驗證刷無限連勝
  const submitChallenge = () => {
    if (challengeFeedback === 'ok') return;
    const ok = isAnswerEqual(challengeInput, challenge.answer);
    setChallengeFeedback(ok ? 'ok' : 'wrong');
    if (ok) sfx.ok();
    else sfx.error();
    onChallengeSubmit(ok, challengeMode === 'daily');
  };

  const startBlitz = () => {
    sfx.click();
    setChallengeMode('blitz');
    setBlitzScore(0);
    setBlitzTimeLeft(60);
    setBlitzFinished(false);
    setBlitzActive(true);
    setBlitzFeedback('idle');
    setBlitzInput('');
    setBlitzPuzzle(generateChallenge('easy', Date.now() + Math.floor(Math.random() * 99999)));
  };

  const nextBlitzPuzzle = (scoreNext: number) => {
    const diff = scoreNext >= 4 ? 'medium' : 'easy';
    setBlitzPuzzle(generateChallenge(diff, Date.now() + Math.floor(Math.random() * 999999) + scoreNext));
    setBlitzInput('');
  };

  const submitBlitz = () => {
    if (!blitzActive) return;
    if (isAnswerEqual(blitzInput, blitzPuzzle.answer)) {
      sfx.ok();
      const nextScore = blitzScore + 1;
      setBlitzScore(nextScore);
      setBlitzFeedback('hit');
      nextBlitzPuzzle(nextScore);
    } else {
      sfx.error();
      setBlitzFeedback('wrong');
    }
  };

  const skipBlitz = () => {
    if (!blitzActive) return;
    sfx.click();
    setBlitzTimeLeft((t) => Math.max(1, t - 3));
    setBlitzFeedback('idle');
    nextBlitzPuzzle(blitzScore);
  };

  const forgePreview = encryptWorkshopPlaintext(forgeAlgo, forgeAnswer, forgeKeyA, forgeKeyB);
  const forgeSpec: WorkshopPuzzleSpec = {
    title: forgeTitle.trim() || '館長自訂密室',
    algo: forgeAlgo,
    answer: forgePreview.normalizedAnswer,
    keyA: forgeKeyA,
    keyB: forgeKeyB,
    prompt: forgePrompt.trim() || '破解館長手工鑄造的加密機關。',
    hint: forgeHint.trim() || undefined,
  };
  const forgeShareCode = encodeWorkshopCode(forgeSpec);
  const decodedImport = importText.trim() ? decodeWorkshopCode(importText) : null;

  const copyShareCode = (code: string, tag: string, markCreated = false) => {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    sfx.click();
    setCopiedCode(tag);
    if (markCreated) onWorkshopCreated?.();
    window.setTimeout(() => setCopiedCode(null), 2200);
  };

  const normalizedQuery = codexQuery.trim().toLowerCase();
  const filteredCodex = CODEX_ENTRIES.filter((entry) => {
    if (codexFilter !== 'all' && entry.chapter !== codexFilter) return false;
    if (!normalizedQuery) return true;
    const unlocked = save.unlockedCodex.includes(entry.id);
    const haystack = unlocked
      ? `${entry.title} ${entry.subtitle} ${entry.era} ${entry.summary} ${entry.mechanism} ${entry.historicalNote} ${entry.unlockByLevel ?? ''}`
      : `${entry.era} ${entry.unlockByLevel ?? ''} 未解鎖典藏檔案`;
    return haystack.toLowerCase().includes(normalizedQuery);
  });

  const filteredAch = ACHIEVEMENTS.filter((a) => {
    const unlocked = save.achievements.includes(a.id);
    if (achFilter === 'unlocked' && !unlocked) return false;
    if (achFilter === 'locked' && unlocked) return false;
    if (achCat !== 'all' && a.category !== achCat) return false;
    return true;
  });

  return (
    <div className="cm-modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cm-modal" role="dialog" aria-modal="true" aria-label="夜班控制台" ref={dialogRef}>
        <div className="cm-drawer-head">
          <div className="cm-tabs">
            {(
              [
                ['map', 'map', '展區星圖'],
                ['challenge', 'terminal', '無限挑戰'],
                ['workshop', 'wrench', '謎題工坊'],
                ['codex', 'book', `典藏 (${save.unlockedCodex.length}/${CODEX_ENTRIES.length})`],
                ['achievements', 'trophy', `成就 (${save.achievements.length}/${ACHIEVEMENTS.length})`],
                ['settings', 'settings', '設定'],
              ] as [DrawerTab, IconName, string][]
            ).map(([id, icon, label]) => (
              <button key={id} className={`cm-tab ${tab === id ? 'active' : ''}`} onClick={() => setTab(id)}>
                <Icon name={icon} size={14} /> {label}
              </button>
            ))}
          </div>
          <button className="cm-icon-btn" onClick={onClose} title="關閉 (Esc)">
            <Icon name="close" size={16} />
          </button>
        </div>

        <div className="cm-drawer-body" style={{ padding: 20 }}>
          {/* 1. 展區星圖＋章節極速計時賽 */}
          {tab === 'map' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <span style={{ fontSize: 13, color: 'var(--muted)' }}>
                  點擊已解鎖關卡跳轉重玩，或啟動「極速計時賽」連續衝刺整章 7 關！
                </span>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
                  <span className="cm-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
                    {totalChapters} 展區 · {solvedLevels} / {totalLevels} 關
                  </span>
                  <span className="cm-mono" style={{ fontSize: 13, color: 'var(--brass-bright)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <Icon name="starFilled" size={14} /> {totalStars} / {maxStars}
                  </span>
                </div>
              </div>
              {CHAPTERS.map((ch) => {
                const chapterOpen = isChapterUnlocked(save, ch.index);
                const maxUnlocked = save.unlocked[ch.index] ?? 0;
                const chStars = ch.levels.reduce((acc, lv) => acc + (save.records[lv.id]?.stars ?? 0), 0);
                const chMaxStars = ch.levels.length * 3;
                const bestSpeed = save.speedrunBest?.[ch.index];
                return (
                  <div
                    key={ch.index}
                    style={{
                      padding: 14,
                      borderRadius: 12,
                      background: 'rgba(255,255,255,0.03)',
                      border: `1px solid ${chapterOpen ? 'rgba(217,164,65,0.2)' : 'rgba(255,255,255,0.08)'}`,
                      opacity: chapterOpen ? 1 : 0.68,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 14 }}>第 {ch.index} 章 · {ch.name}（{ch.subtitle}）</strong>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        {!chapterOpen && (
                          <span style={{ fontSize: 11, color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Icon name="lock" size={11} /> 大門未開啟
                          </span>
                        )}
                        {bestSpeed !== undefined && (
                          <span className="cm-speedrun-badge cm-mono">
                            <Icon name="timer" size={11} /> 最佳 {formatSpeed(bestSpeed)}
                          </span>
                        )}
                        {onStartSpeedrun && (
                          <button
                            className="cm-btn"
                            disabled={!chapterOpen}
                            style={{ padding: '4px 10px', fontSize: 11, opacity: chapterOpen ? 1 : 0.45, cursor: chapterOpen ? 'pointer' : 'not-allowed' }}
                            onClick={() => {
                              onStartSpeedrun(ch.index);
                              onClose();
                            }}
                          >
                            <Icon name="timer" size={12} /> 極速計時賽
                          </button>
                        )}
                        <span className="cm-mono" style={{ fontSize: 11, color: 'var(--brass-bright)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <Icon name="starFilled" size={11} /> {chStars}/{chMaxStars}
                        </span>
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 8 }}>
                      {ch.levels.map((lv, idx) => {
                        const rec = save.records[lv.id];
                        const unlocked = chapterOpen && (idx <= maxUnlocked || Boolean(rec));
                        return (
                          <button
                            key={lv.id}
                            disabled={!unlocked}
                            onClick={() => {
                              onJumpLevel(ch.index, idx);
                              onClose();
                            }}
                            style={{
                              padding: '8px 10px',
                              borderRadius: 8,
                              border: `1px solid ${rec ? 'rgba(74,222,128,0.45)' : unlocked ? 'rgba(217,164,65,0.35)' : 'rgba(255,255,255,0.08)'}`,
                              background: rec ? 'rgba(74,222,128,0.08)' : unlocked ? 'rgba(217,164,65,0.08)' : 'rgba(0,0,0,0.25)',
                              color: unlocked ? 'var(--ivory)' : 'rgba(255,255,255,0.28)',
                              cursor: unlocked ? 'pointer' : 'not-allowed',
                              textAlign: 'left',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 4,
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700 }}>
                              <span className="cm-mono">{lv.id}</span>
                              {!unlocked && <Icon name="lock" size={12} />}
                            </div>
                            <div style={{ fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {lv.title}
                            </div>
                            <div style={{ display: 'flex', gap: 2, color: 'var(--brass-bright)' }}>
                              {[1, 2, 3].map((n) => (
                                <Icon key={n} name={rec && rec.stars >= n ? 'starFilled' : 'star'} size={11} />
                              ))}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 2. 19 種無限隨機挑戰 ＋ 60 秒限時閃電戰 */}
          {tab === 'challenge' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div className="cm-tabs">
                  <button
                    className={`cm-tab ${challengeMode === 'daily' ? 'active' : ''}`}
                    onClick={() => loadNewChallenge('medium', true)}
                  >
                    <Icon name="clock" size={13} /> 今日夜班題
                  </button>
                  {(['easy', 'medium', 'hard'] as const).map((d) => (
                    <button
                      key={d}
                      className={`cm-tab ${challengeMode === 'standard' && difficulty === d ? 'active' : ''}`}
                      onClick={() => loadNewChallenge(d, false)}
                    >
                      {d === 'easy' ? '初階隨機' : d === 'medium' ? '中階隨機' : '高階隨機'}
                    </button>
                  ))}
                  <button
                    className={`cm-tab ${challengeMode === 'blitz' ? 'active' : ''}`}
                    onClick={() => {
                      sfx.click();
                      setChallengeMode('blitz');
                    }}
                  >
                    <Icon name="timer" size={13} /> 60 秒閃電戰
                  </button>
                </div>
                <div className="cm-mono" style={{ fontSize: 12, color: 'var(--brass-bright)' }}>
                  連勝 {save.challenge.currentStreak} ｜ 閃電紀錄 {save.challenge.bestBlitzScore ?? 0} 題 ｜ 累計 {save.challenge.totalSolved}
                </div>
              </div>

              {challengeMode === 'blitz' ? (
                <div className="cm-blitz-banner">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <strong style={{ fontSize: 15, color: '#22d3ee' }}>60 秒快速破譯閃電戰</strong>
                      <span className="cm-mono" style={{ fontSize: 13, color: 'var(--brass-bright)' }}>
                        本局得分：{blitzScore}
                      </span>
                    </div>
                    <span
                      className="cm-mono"
                      style={{
                        fontSize: 18,
                        fontWeight: 700,
                        color: blitzTimeLeft <= 10 && blitzActive ? 'var(--danger)' : '#67e8f9',
                      }}
                    >
                      {blitzTimeLeft}s
                    </span>
                  </div>

                  {!blitzActive ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '12px 0' }}>
                      {blitzFinished ? (
                        <div style={{ fontSize: 14, color: 'var(--ok)' }}>
                          閃電戰結束！本輪共破譯 <strong>{blitzScore}</strong> 道題目（歷史最高：{Math.max(save.challenge.bestBlitzScore ?? 0, blitzScore)} 題）。
                        </div>
                      ) : (
                        <div style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.6 }}>
                          在 60 秒倒數內連續破譯橫跨 {ALL_CHALLENGE_ALGOS.length} 種演算法的快速謎題；答對立即切換下一題，遇難題可消耗 3 秒略過！
                        </div>
                      )}
                      <div>
                        <button className="cm-btn primary" onClick={startBlitz}>
                          <Icon name="play" size={15} /> {blitzFinished ? '再挑戰一輪 60 秒' : '開始 60 秒閃電戰'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--brass-bright)' }}>
                        <span>{blitzPuzzle.algoName}</span>
                        <span className="cm-mono" style={{ color: 'var(--muted)' }}>{blitzPuzzle.clue}</span>
                      </div>
                      <div style={{ fontSize: 13 }}>{blitzPuzzle.prompt}</div>
                      <div className="cm-challenge-cipher cm-mono">{blitzPuzzle.ciphertext}</div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          className="cm-input cm-mono"
                          autoFocus={!IS_TOUCH}
                          inputMode={IS_TOUCH ? 'none' : 'text'}
                          readOnly={IS_TOUCH}
                          value={blitzInput}
                          onChange={(e) => {
                            setBlitzInput(e.target.value.toUpperCase());
                            if (blitzFeedback !== 'idle') setBlitzFeedback('idle');
                          }}
                          onKeyDown={(e) => e.key === 'Enter' && submitBlitz()}
                          placeholder={IS_TOUCH ? '點擊下方虛擬鍵盤作答...' : '快速輸入英文答案並按 Enter...'}
                        />
                        <button className="cm-btn primary" onClick={submitBlitz}>
                          <Icon name="check" size={15} /> 送出
                        </button>
                        <button className="cm-btn" onClick={skipBlitz}>
                          跳過 (-3s)
                        </button>
                      </div>
                      {IS_TOUCH && (
                        <div className="cm-keypad" aria-label="閃電戰內建虛擬鍵盤">
                          {CHALLENGE_KEYPAD_ROWS.map((row) => (
                            <div key={row} className="cm-keypad-row">
                              {row.split('').map((ch) => (
                                <button
                                  key={ch}
                                  type="button"
                                  className="cm-key cm-mono"
                                  onClick={() => {
                                    setBlitzInput((prev) => prev + ch);
                                    if (blitzFeedback !== 'idle') setBlitzFeedback('idle');
                                  }}
                                >
                                  {ch}
                                </button>
                              ))}
                            </div>
                          ))}
                          <div className="cm-keypad-row">
                            <button
                              type="button"
                              className="cm-key cm-mono"
                              style={{ padding: '0 12px' }}
                              onClick={() => setBlitzInput((prev) => prev.slice(0, -1))}
                            >
                              DEL
                            </button>
                            <button
                              type="button"
                              className="cm-key cm-mono"
                              style={{ padding: '0 12px' }}
                              onClick={() => setBlitzInput('')}
                            >
                              CLR
                            </button>
                          </div>
                        </div>
                      )}
                      {blitzFeedback === 'wrong' && (
                        <div style={{ color: 'var(--danger)', fontSize: 12 }}>答案不正確，請再檢查一次！</div>
                      )}
                      {blitzFeedback === 'hit' && (
                        <div style={{ color: 'var(--ok)', fontSize: 12 }}>漂亮！已切換下一題</div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div
                  style={{
                    padding: 18,
                    borderRadius: 12,
                    background: 'rgba(0,0,0,0.42)',
                    border: '1px solid var(--glass-border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    <span style={{ fontSize: 12, color: 'var(--brass-bright)', fontWeight: 700 }}>
                      {challengeMode === 'daily' ? '每日挑戰' : `無限試煉（${ALL_CHALLENGE_ALGOS.length} 演算法隨機）`} · {challenge.algoName}
                    </span>
                    <span className="cm-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>{challenge.clue}</span>
                  </div>
                  <div style={{ fontSize: 13 }}>{challenge.prompt}</div>
                  <div className="cm-challenge-cipher cm-mono">{challenge.ciphertext}</div>

                  {showChallengeHint && (
                    <div style={{ fontSize: 12, color: '#f6dca0' }}>提示：{challenge.hint}</div>
                  )}

                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      className="cm-input cm-mono"
                      inputMode={IS_TOUCH ? 'none' : 'text'}
                      readOnly={IS_TOUCH}
                      value={challengeInput}
                      onChange={(e) => setChallengeInput(e.target.value.toUpperCase())}
                      onKeyDown={(e) => e.key === 'Enter' && submitChallenge()}
                      placeholder={IS_TOUCH ? '點擊下方虛擬鍵盤作答...' : '輸入破譯後的英文單詞...'}
                    />
                    <button
                      className="cm-btn primary"
                      disabled={challengeFeedback === 'ok'}
                      onClick={submitChallenge}
                    >
                      <Icon name="check" size={15} /> {challengeFeedback === 'ok' ? '已破譯' : '驗證'}
                    </button>
                    <button className="cm-btn" onClick={() => setShowChallengeHint(true)}>
                      <Icon name="help" size={15} /> 提示
                    </button>
                  </div>
                  {IS_TOUCH && challengeFeedback !== 'ok' && (
                    <div className="cm-keypad" aria-label="挑戰模式內建虛擬鍵盤">
                      {CHALLENGE_KEYPAD_ROWS.map((row) => (
                        <div key={row} className="cm-keypad-row">
                          {row.split('').map((ch) => (
                            <button
                              key={ch}
                              type="button"
                              className="cm-key cm-mono"
                              onClick={() => setChallengeInput((prev) => prev + ch)}
                            >
                              {ch}
                            </button>
                          ))}
                        </div>
                      ))}
                      <div className="cm-keypad-row">
                        <button
                          type="button"
                          className="cm-key cm-mono"
                          style={{ padding: '0 12px' }}
                          onClick={() => setChallengeInput((prev) => prev.slice(0, -1))}
                        >
                          DEL
                        </button>
                        <button
                          type="button"
                          className="cm-key cm-mono"
                          style={{ padding: '0 12px' }}
                          onClick={() => setChallengeInput('')}
                        >
                          CLR
                        </button>
                      </div>
                    </div>
                  )}

                  {challengeFeedback === 'ok' && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--ok)', fontSize: 13 }}>
                      <span>破譯成功！正確答案：{challenge.answer}</span>
                      <button className="cm-btn emerald" onClick={() => loadNewChallenge(difficulty, false)}>
                        <Icon name="refresh" size={14} /> 下一道隨機題
                      </button>
                    </div>
                  )}
                  {challengeFeedback === 'wrong' && (
                    <div style={{ color: 'var(--danger)', fontSize: 13 }}>答案不符，請再核對一次或檢視提示。</div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 3. 謎題工坊（館長特約密室＋離線分享碼創作＋匯入遊玩） */}
          {tab === 'workshop' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div className="cm-tabs">
                  <button
                    className={`cm-tab ${workshopTab === 'contracts' ? 'active' : ''}`}
                    onClick={() => setWorkshopTab('contracts')}
                  >
                    <Icon name="award" size={13} /> 館長特約合約 ({MASTER_CONTRACTS.length})
                  </button>
                  <button
                    className={`cm-tab ${workshopTab === 'forge' ? 'active' : ''}`}
                    onClick={() => setWorkshopTab('forge')}
                  >
                    <Icon name="wrench" size={13} /> 鑄造自訂密室
                  </button>
                  <button
                    className={`cm-tab ${workshopTab === 'import' ? 'active' : ''}`}
                    onClick={() => setWorkshopTab('import')}
                  >
                    <Icon name="share" size={13} /> 匯入 CM21 分享碼
                  </button>
                </div>
                <span className="cm-mono" style={{ fontSize: 11, color: 'var(--brass-bright)' }}>
                  已創 {save.workshopCreated ?? 0} 題 ｜ 已破 {(save.workshopSolved ?? []).length}/{MASTER_CONTRACTS.length} 約
                </span>
              </div>

              {workshopTab === 'contracts' && (
                <div className="cm-workshop-grid">
                  {MASTER_CONTRACTS.map((contract) => {
                    const solved = (save.workshopSolved ?? []).includes(contract.id);
                    const code = encodeWorkshopCode(contract.spec);
                    return (
                      <div key={contract.id} className="cm-workshop-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
                          <span style={{ color: 'var(--brass-bright)', fontWeight: 700 }}>{contract.difficulty}委託</span>
                          <span style={{ color: solved ? 'var(--ok)' : 'var(--muted)' }}>
                            {solved ? '已通關' : contract.author}
                          </span>
                        </div>
                        <div style={{ fontSize: 15, fontWeight: 700 }}>{contract.spec.title}</div>
                        <div style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.5 }}>{contract.spec.prompt}</div>
                        <div className="cm-mono" style={{ fontSize: 11, color: '#67e8f9' }}>
                          {WORKSHOP_ALGO_LABELS[contract.spec.algo]}
                        </div>
                        <div style={{ display: 'flex', gap: 6, marginTop: 'auto', paddingTop: 6 }}>
                          {onLaunchWorkshopLevel && (
                            <button
                              className="cm-btn primary"
                              style={{ flex: 1, justifyContent: 'center', fontSize: 12 }}
                              onClick={() => {
                                onLaunchWorkshopLevel(buildWorkshopPuzzleLevel(contract.spec, contract.id), contract.id);
                                onClose();
                              }}
                            >
                              <Icon name="play" size={13} /> 進入 3D 密室
                            </button>
                          )}
                          <button
                            className="cm-btn"
                            style={{ fontSize: 12 }}
                            onClick={() => copyShareCode(code, contract.id)}
                          >
                            <Icon name="copy" size={13} /> {copiedCode === contract.id ? '已複製' : '分享碼'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {workshopTab === 'forge' && (
                <div className="cm-geo-card" style={{ gap: 10 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
                    <label style={{ fontSize: 11, color: 'var(--muted)' }}>
                      自訂密室名稱
                      <input
                        className="cm-input"
                        style={{ marginTop: 4 }}
                        value={forgeTitle}
                        onChange={(e) => setForgeTitle(e.target.value)}
                      />
                    </label>
                    <label style={{ fontSize: 11, color: 'var(--muted)' }}>
                      選用密碼演算法
                      <select
                        className="cm-input"
                        style={{ marginTop: 4 }}
                        value={forgeAlgo}
                        onChange={(e) => {
                          const nextAlgo = e.target.value as WorkshopAlgo;
                          setForgeAlgo(nextAlgo);
                          if (nextAlgo === 'grille') setForgeKeyA('0,0;1,2');
                          else if (nextAlgo === 'fourSquare') {
                            setForgeKeyA('OPTIC');
                            setForgeKeyB('LASER');
                          } else if (nextAlgo === 'adfgx') {
                            setForgeKeyA('CROWN');
                            setForgeKeyB('RAY');
                          } else if (nextAlgo === 'caesar' || nextAlgo === 'railFence') {
                            setForgeKeyA('3');
                          } else if (nextAlgo === 'vigenere') {
                            setForgeKeyA('CLOCK');
                          }
                        }}
                      >
                        {(Object.keys(WORKSHOP_ALGO_LABELS) as WorkshopAlgo[]).map((k) => (
                          <option key={k} value={k}>{WORKSHOP_ALGO_LABELS[k]}</option>
                        ))}
                      </select>
                    </label>
                    <label style={{ fontSize: 11, color: 'var(--muted)' }}>
                      明文通關密語（英文 A–Z）
                      <input
                        className="cm-input cm-mono"
                        style={{ marginTop: 4 }}
                        value={forgeAnswer}
                        onChange={(e) => setForgeAnswer(e.target.value.toUpperCase())}
                      />
                    </label>
                    {forgeAlgo !== 'atbash' && forgeAlgo !== 'morse' && (
                      <label style={{ fontSize: 11, color: 'var(--muted)' }}>
                        {forgeAlgo === 'grille'
                          ? '孔洞座標 (如 0,0;1,2)'
                          : forgeAlgo === 'caesar'
                            ? '位移量 (1–25)'
                            : forgeAlgo === 'railFence'
                              ? '軌道數 (2–5)'
                              : forgeAlgo === 'fourSquare'
                                ? '右上表密鑰 K1'
                                : forgeAlgo === 'adfgx'
                                  ? '方陣密鑰'
                                  : '關鍵字密鑰'}
                        <input
                          className="cm-input cm-mono"
                          style={{ marginTop: 4 }}
                          value={forgeKeyA}
                          onChange={(e) => setForgeKeyA(e.target.value.toUpperCase())}
                        />
                      </label>
                    )}
                    {(forgeAlgo === 'fourSquare' || forgeAlgo === 'adfgx') && (
                      <label style={{ fontSize: 11, color: 'var(--muted)' }}>
                        {forgeAlgo === 'fourSquare' ? '左下表密鑰 K2' : '縱欄換位密鑰'}
                        <input
                          className="cm-input cm-mono"
                          style={{ marginTop: 4 }}
                          value={forgeKeyB}
                          onChange={(e) => setForgeKeyB(e.target.value.toUpperCase())}
                        />
                      </label>
                    )}
                  </div>

                  <label style={{ fontSize: 11, color: 'var(--muted)' }}>
                    題目牆背景敘述
                    <input
                      className="cm-input"
                      style={{ marginTop: 4 }}
                      value={forgePrompt}
                      onChange={(e) => setForgePrompt(e.target.value)}
                    />
                  </label>
                  <label style={{ fontSize: 11, color: 'var(--muted)' }}>
                    給破譯者的自訂提示（選填）
                    <input
                      className="cm-input"
                      style={{ marginTop: 4 }}
                      value={forgeHint}
                      onChange={(e) => setForgeHint(e.target.value)}
                      placeholder="留空則自動由參數產生提示"
                    />
                  </label>

                  <div style={{ padding: 10, borderRadius: 8, background: 'rgba(34,211,238,0.08)', border: '1px solid rgba(34,211,238,0.28)' }}>
                    <div style={{ fontSize: 11, color: '#67e8f9', marginBottom: 4 }}>
                      即時預覽密文（最終採納明文：{forgePreview.normalizedAnswer} · {forgePreview.infoNote}）
                    </div>
                    <div className="cm-mono" style={{ fontSize: 15, color: 'var(--ivory)', letterSpacing: 1.5 }}>
                      {forgePreview.ciphertext}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      className="cm-btn primary"
                      onClick={() => {
                        onWorkshopCreated?.();
                        onLaunchWorkshopLevel?.(buildWorkshopPuzzleLevel(forgeSpec, `forge-${Date.now()}`));
                        onClose();
                      }}
                    >
                      <Icon name="play" size={14} /> 生成並進入 3D 密室試玩
                    </button>
                    <button
                      className="cm-btn"
                      onClick={() => copyShareCode(forgeShareCode, 'forge', true)}
                    >
                      <Icon name="copy" size={14} /> {copiedCode === 'forge' ? '已複製 CM21 分享碼！' : '產生並複製 CM21 分享碼'}
                    </button>
                  </div>
                  <div className="cm-mono" style={{ fontSize: 10, color: 'var(--muted)', wordBreak: 'break-all' }}>
                    {forgeShareCode}
                  </div>
                </div>
              )}

              {workshopTab === 'import' && (
                <div className="cm-geo-card" style={{ gap: 10 }}>
                  <div style={{ fontSize: 13, color: 'var(--muted)' }}>
                    貼上其他館長分享的 <span className="cm-mono" style={{ color: 'var(--brass-bright)' }}>CM21-...</span> 離線加密代碼，無須連線即可立刻投影為 3D 密室關卡：
                  </div>
                  <textarea
                    className="cm-textarea cm-mono"
                    rows={3}
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder="CM21-..."
                  />
                  {importText.trim() && (
                    decodedImport ? (
                      <div style={{ padding: 12, borderRadius: 8, background: 'rgba(74,222,128,0.08)', border: '1px solid rgba(74,222,128,0.35)' }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ok)' }}>{decodedImport.title}</div>
                        <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
                          演算法：{WORKSHOP_ALGO_LABELS[decodedImport.algo]} · 明文長度：{decodedImport.answer.length} 字元
                        </div>
                        <div style={{ marginTop: 10 }}>
                          <button
                            className="cm-btn primary"
                            onClick={() => {
                              onLaunchWorkshopLevel?.(buildWorkshopPuzzleLevel(decodedImport, `import-${Date.now()}`));
                              onClose();
                            }}
                          >
                            <Icon name="play" size={14} /> 立即載入並進入 3D 密室
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div style={{ fontSize: 12, color: 'var(--danger)' }}>
                        無效的 CM21 分享碼格式，請確認文字是否完整複製。
                      </div>
                    )
                  )}
                </div>
              )}
            </div>
          )}

          {/* 4. 館長手札典藏（60 條＋全 9 章節篩選＋副標題與史料附註） */}
          {tab === 'codex' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="cm-codex-toolbar">
                <div className="cm-tabs">
                  {(
                    [
                      ['all', '全部'],
                      [0, '館藏總綱'],
                      ...codexChapterIndices.map((idx): [number, string] => [idx, `第 ${idx} 章`]),
                    ] as [number | 'all', string][]
                  ).map(([val, lbl]) => (
                    <button
                      key={String(val)}
                      className={`cm-tab ${codexFilter === val ? 'active' : ''}`}
                      onClick={() => setCodexFilter(val)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <div className="cm-search-wrap">
                  <svg
                    className="cm-search-icon"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                  <input
                    type="search"
                    className="cm-input cm-search-input"
                    value={codexQuery}
                    onChange={(e) => setCodexQuery(e.target.value)}
                    placeholder="搜尋典藏名稱、年代或原理..."
                    aria-label="搜尋館長典藏"
                  />
                  {codexQuery && (
                    <button
                      type="button"
                      className="cm-search-clear"
                      onClick={() => setCodexQuery('')}
                      aria-label="清除搜尋"
                    >
                      <Icon name="close" size={12} />
                    </button>
                  )}
                </div>
              </div>

              {filteredCodex.length === 0 ? (
                <div
                  style={{
                    padding: '28px 16px',
                    borderRadius: 10,
                    background: 'rgba(0,0,0,0.28)',
                    border: '1px solid rgba(217,164,65,0.16)',
                    textAlign: 'center',
                    fontSize: 13,
                    color: 'var(--muted)',
                  }}
                >
                  找不到符合「{codexQuery.trim()}」的典藏條目。
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(245px, 1fr))', gap: 10 }}>
                  {filteredCodex.map((entry) => {
                    const unlocked = save.unlockedCodex.includes(entry.id);
                    return (
                      <div
                        key={entry.id}
                        style={{
                          padding: 14,
                          borderRadius: 10,
                          background: unlocked ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.3)',
                          border: `1px solid ${unlocked ? 'rgba(217,164,65,0.3)' : 'rgba(255,255,255,0.08)'}`,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--brass)' }}>
                          <span>{entry.era}</span>
                          {!unlocked && <Icon name="lock" size={12} />}
                        </div>
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: unlocked ? 'var(--ivory)' : 'var(--muted)' }}>
                            {unlocked ? entry.title : '未解鎖典藏檔案'}
                          </div>
                          {unlocked && entry.subtitle && (
                            <div className="cm-mono" style={{ fontSize: 10, color: '#67e8f9', marginTop: 2 }}>
                              {entry.subtitle}
                            </div>
                          )}
                        </div>
                        {unlocked ? (
                          <>
                            <div style={{ fontSize: 12, color: 'var(--ivory)', lineHeight: 1.5 }}>{entry.summary}</div>
                            <div style={{ fontSize: 11, color: 'var(--muted)', lineHeight: 1.45 }}>
                              原理：{entry.mechanism}
                            </div>
                            {entry.historicalNote && (
                              <div style={{ fontSize: 11, color: '#e6c373', lineHeight: 1.45, borderTop: '1px solid rgba(255,255,255,0.06)', paddingTop: 5 }}>
                                史料：{entry.historicalNote}
                              </div>
                            )}
                          </>
                        ) : (
                          <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                            通關關卡 {entry.unlockByLevel} 後自動收錄。
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 5. 90 項夜班成就牆（狀態與分類篩選） */}
          {tab === 'achievements' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div className="cm-tabs">
                  <button className={`cm-tab ${achFilter === 'all' ? 'active' : ''}`} onClick={() => setAchFilter('all')}>
                    全部 ({ACHIEVEMENTS.length})
                  </button>
                  <button className={`cm-tab ${achFilter === 'unlocked' ? 'active' : ''}`} onClick={() => setAchFilter('unlocked')}>
                    已解鎖 ({save.achievements.length})
                  </button>
                  <button className={`cm-tab ${achFilter === 'locked' ? 'active' : ''}`} onClick={() => setAchFilter('locked')}>
                    未解鎖 ({ACHIEVEMENTS.length - save.achievements.length})
                  </button>
                </div>
                <span className="cm-mono" style={{ fontSize: 12, color: 'var(--brass-bright)' }}>
                  完成度 {achPct}%
                </span>
              </div>

              <div className="cm-tabs">
                {ACH_CATEGORY_LABELS.map((cat) => (
                  <button
                    key={cat.id}
                    className={`cm-tab ${achCat === cat.id ? 'active' : ''}`}
                    onClick={() => setAchCat(cat.id)}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="cm-progress-track">
                <div className="cm-progress-fill" style={{ width: `${achPct}%` }} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
                {filteredAch.map((ach) => {
                  const unlocked = save.achievements.includes(ach.id);
                  return (
                    <div
                      key={ach.id}
                      style={{
                        padding: 12,
                        borderRadius: 10,
                        background: unlocked ? 'rgba(217,164,65,0.12)' : 'rgba(0,0,0,0.28)',
                        border: `1px solid ${unlocked ? 'var(--brass)' : 'rgba(255,255,255,0.08)'}`,
                        display: 'flex',
                        gap: 10,
                        alignItems: 'center',
                        opacity: unlocked ? 1 : 0.55,
                      }}
                    >
                      <div
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 8,
                          background: unlocked ? 'rgba(217,164,65,0.25)' : 'rgba(255,255,255,0.05)',
                          color: unlocked ? 'var(--brass-bright)' : 'var(--muted)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Icon name={ach.icon as IconName} size={18} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 700 }}>{ach.title}</div>
                        <div style={{ fontSize: 11, color: 'var(--muted)' }}>{ach.description}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6. 設定中心（操作快捷鍵速查＋存檔備份碼） */}
          {tab === 'settings' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 13 }}>視角靈敏度（{save.settings.sensitivity.toFixed(1)}×）</span>
                <input
                  type="range"
                  min={0.4}
                  max={2.2}
                  step={0.1}
                  value={save.settings.sensitivity}
                  onChange={(e) => onUpdateSettings({ sensitivity: Number(e.target.value) })}
                  style={{ width: 200, accentColor: '#d9a441' }}
                />
              </label>

              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 13 }}>攝影機視野角 FOV（{save.settings.fov}°）</span>
                <input
                  type="range"
                  min={56}
                  max={84}
                  step={2}
                  value={save.settings.fov}
                  onChange={(e) => onUpdateSettings({ fov: Number(e.target.value) })}
                  style={{ width: 200, accentColor: '#d9a441' }}
                />
              </label>

              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 13 }}>機械音效音量（{Math.round(save.settings.sfxVolume * 100)}%）</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={save.settings.sfxVolume}
                  onChange={(e) => onUpdateSettings({ sfxVolume: Number(e.target.value) })}
                  style={{ width: 200, accentColor: '#d9a441' }}
                />
              </label>

              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 13 }}>深夜環境音與座鐘（{Math.round(save.settings.ambientVolume * 100)}%）</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={save.settings.ambientVolume}
                  onChange={(e) => onUpdateSettings({ ambientVolume: Number(e.target.value) })}
                  style={{ width: 200, accentColor: '#d9a441' }}
                />
              </label>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13 }}>渲染畫質等級</span>
                <div className="cm-tabs">
                  <button
                    className={`cm-tab ${save.settings.quality === 'high' ? 'active' : ''}`}
                    onClick={() => onUpdateSettings({ quality: 'high' })}
                  >
                    高解析（Retina）
                  </button>
                  <button
                    className={`cm-tab ${save.settings.quality === 'balanced' ? 'active' : ''}`}
                    onClick={() => onUpdateSettings({ quality: 'balanced' })}
                  >
                    流暢節能
                  </button>
                  <button
                    className={`cm-tab ${save.settings.quality === 'low' ? 'active' : ''}`}
                    onClick={() => onUpdateSettings({ quality: 'low' })}
                  >
                    省電
                  </button>
                </div>
              </div>

              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', gap: 12 }}>
                <span style={{ fontSize: 13 }}>幀率過低時自動降低畫質</span>
                <input
                  type="checkbox"
                  checked={save.settings.autoQuality}
                  onChange={(e) => onUpdateSettings({ autoQuality: e.target.checked })}
                  style={{ width: 18, height: 18, accentColor: '#d9a441' }}
                />
              </label>

              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', gap: 12 }}>
                <span style={{ fontSize: 13 }}>高對比介面（加強文字與邊框對比）</span>
                <input
                  type="checkbox"
                  checked={save.settings.highContrast}
                  onChange={(e) => onUpdateSettings({ highContrast: e.target.checked })}
                  style={{ width: 18, height: 18, accentColor: '#d9a441' }}
                />
              </label>

              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer', gap: 12 }}>
                <span style={{ fontSize: 13 }}>放大介面文字</span>
                <input
                  type="checkbox"
                  checked={save.settings.largeText}
                  onChange={(e) => onUpdateSettings({ largeText: e.target.checked })}
                  style={{ width: 18, height: 18, accentColor: '#d9a441' }}
                />
              </label>

              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}>
                <span style={{ fontSize: 13 }}>降低動態效果（關閉步行搖晃、震動與鏡頭環繞）</span>
                <input
                  type="checkbox"
                  checked={save.settings.reducedMotion}
                  onChange={(e) => onUpdateSettings({ reducedMotion: e.target.checked })}
                  style={{ width: 18, height: 18, accentColor: '#d9a441' }}
                />
              </label>

              {/* 操作快捷鍵速查表 */}
              <div className="cm-geo-card" style={{ gap: 6 }}>
                <strong style={{ fontSize: 12, color: 'var(--brass-bright)' }}>館內鍵盤快速控制一覽</strong>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 6, fontSize: 11, color: 'var(--muted)' }}>
                  <span><strong className="cm-mono">WASD / 方向鍵</strong>：展廊移動</span>
                  <span><strong className="cm-mono">E / 點密碼機</strong>：輸入密碼</span>
                  <span><strong className="cm-mono">F / 點牆面或後牌</strong>：特寫檢視</span>
                  <span><strong className="cm-mono">Tab</strong>：開啟工作台</span>
                  <span><strong className="cm-mono">L</strong>：隨身手電筒</span>
                  <span><strong className="cm-mono">C / 鑑賞室空白鍵</strong>：觸發機構演示</span>
                </div>
              </div>

              {/* 存檔離線備份匯出與匯入 */}
              <div className="cm-geo-card" style={{ gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <span style={{ fontSize: 12, color: 'var(--ivory)' }}>進度備份（CMSAVE 離線備份碼）</span>
                  <button
                    className="cm-btn"
                    style={{ fontSize: 12 }}
                    onClick={() => {
                      const code = exportSaveBackup(save);
                      setBackupInput(code);
                      sfx.click();
                      if (navigator.clipboard?.writeText) {
                        navigator.clipboard.writeText(code).then(
                          () => setBackupMsg('已產生並複製完整存檔備份碼！'),
                          () => setBackupMsg('已產生備份碼，但無法自動複製，請手動複製下方文字或改用下載檔案。'),
                        );
                      } else {
                        setBackupMsg('已產生備份碼，請手動複製下方文字或改用下載檔案。');
                      }
                    }}
                  >
                    <Icon name="copy" size={13} /> 匯出並複製備份碼
                  </button>
                  <button
                    className="cm-btn"
                    style={{ fontSize: 12 }}
                    onClick={() => {
                      const blob = new Blob([exportSaveBackup(save)], { type: 'text/plain;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `cipher-museum-save-${new Date().toISOString().slice(0, 10)}.cmsave.txt`;
                      a.click();
                      URL.revokeObjectURL(url);
                      sfx.click();
                      setBackupMsg('已下載存檔備份檔。');
                    }}
                  >
                    下載備份檔
                  </button>
                  <button className="cm-btn" style={{ fontSize: 12 }} onClick={() => backupFileRef.current?.click()}>
                    選擇備份檔
                  </button>
                  <input
                    ref={backupFileRef}
                    type="file"
                    accept=".txt,text/plain"
                    hidden
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      file.text().then((text) => setBackupInput(text.trim()));
                    }}
                  />
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="cm-input cm-mono"
                    value={backupInput}
                    onChange={(e) => setBackupInput(e.target.value)}
                    placeholder="貼上 CMSAVE-... 備份碼以還原進度"
                  />
                  <button
                    className="cm-btn"
                    onClick={() => {
                      const restored = parseSaveBackup(backupInput);
                      if (restored) {
                        setPendingImport(restored);
                        setBackupMsg('備份碼有效。確認後將覆蓋目前進度（系統會自動保留上一份存檔作為備援）。');
                      } else {
                        sfx.error();
                        setBackupMsg('備份碼格式不正確，還原失敗。');
                      }
                    }}
                  >
                    匯入還原
                  </button>
                </div>
                {pendingImport && (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      className="cm-btn danger"
                      onClick={() => {
                        const restored = importSaveBackup(backupInput);
                        setPendingImport(null);
                        if (restored) {
                          sfx.ok();
                          onSaveReplaced?.(restored);
                          setBackupMsg('存檔還原成功！');
                        } else {
                          sfx.error();
                          setBackupMsg('還原失敗。');
                        }
                      }}
                    >
                      確認覆蓋目前進度
                    </button>
                    <button className="cm-btn" onClick={() => setPendingImport(null)}>
                      取消
                    </button>
                  </div>
                )}
                {backupMsg && <div style={{ fontSize: 12, color: 'var(--brass-bright)' }}>{backupMsg}</div>}
              </div>

              <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>重置全部通關紀錄、星數與成就</span>
                {!confirmReset ? (
                  <button className="cm-btn danger" onClick={() => setConfirmReset(true)}>
                    清除本機存檔
                  </button>
                ) : (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      className="cm-btn danger"
                      onClick={() => {
                        onResetSave();
                        setConfirmReset(false);
                      }}
                    >
                      確認永久清除
                    </button>
                    <button className="cm-btn" onClick={() => setConfirmReset(false)}>
                      取消
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
