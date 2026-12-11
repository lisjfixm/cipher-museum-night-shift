// 夜班控制台彈窗（v2.0.0）：
// 動態支援全館展區星圖（8 章 / 56 關 / 168 星）、16 種無限隨機挑戰、館長典藏（52 篇 · 第 1–8 章篩選）、75 項成就牆與設定中心。

import { useState } from 'react';
import type { ChallengePuzzle, GameSettings } from '../game/types';
import type { SaveData } from '../game/state/save';
import { CHAPTERS } from '../game/data/chapters';
import { CODEX_ENTRIES } from '../game/data/codex';
import { ACHIEVEMENTS } from '../game/data/achievements';
import { generateChallenge, getDailyChallenge } from '../game/data/challenge';
import { isAnswerEqual } from '../game/crypto/cipher';
import { sfx } from '../game/audio/sfx';
import { Icon, type IconName } from './Icons';

export type DrawerTab = 'map' | 'challenge' | 'codex' | 'achievements' | 'settings';

interface Props {
  initialTab: DrawerTab;
  save: SaveData;
  onJumpLevel: (chapterIndex: number, levelIndex: number) => void;
  onChallengeSubmit: (correct: boolean, isDaily: boolean) => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onResetSave: () => void;
  onClose: () => void;
}

export function MuseumDrawer({
  initialTab,
  save,
  onJumpLevel,
  onChallengeSubmit,
  onUpdateSettings,
  onResetSave,
  onClose,
}: Props) {
  const [tab, setTab] = useState<DrawerTab>(initialTab);
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [isDaily, setIsDaily] = useState(true);
  const [challenge, setChallenge] = useState<ChallengePuzzle>(() => getDailyChallenge());
  const [challengeInput, setChallengeInput] = useState('');
  const [challengeFeedback, setChallengeFeedback] = useState<'idle' | 'ok' | 'wrong'>('idle');
  const [showChallengeHint, setShowChallengeHint] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [codexFilter, setCodexFilter] = useState<number | 'all'>('all');
  const [codexQuery, setCodexQuery] = useState('');
  const [achFilter, setAchFilter] = useState<'all' | 'unlocked' | 'locked'>('all');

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
    new Set([...CHAPTERS.map((c) => c.index), 1, 2, 3, 4, 5, 6, 7, 8]),
  ).sort((a, b) => a - b);

  const loadNewChallenge = (diff: 'easy' | 'medium' | 'hard', daily: boolean) => {
    setIsDaily(daily);
    setDifficulty(diff);
    setChallenge(daily ? getDailyChallenge() : generateChallenge(diff, Date.now() + Math.floor(Math.random() * 9999)));
    setChallengeInput('');
    setChallengeFeedback('idle');
    setShowChallengeHint(false);
  };

  const submitChallenge = () => {
    const ok = isAnswerEqual(challengeInput, challenge.answer);
    setChallengeFeedback(ok ? 'ok' : 'wrong');
    if (ok) sfx.ok();
    else sfx.error();
    onChallengeSubmit(ok, isDaily);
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
    if (achFilter === 'unlocked') return unlocked;
    if (achFilter === 'locked') return !unlocked;
    return true;
  });

  return (
    <div className="cm-modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cm-modal" role="dialog" aria-label="夜班控制台">
        <div className="cm-drawer-head">
          <div className="cm-tabs">
            {(
              [
                ['map', 'map', '展區星圖'],
                ['challenge', 'terminal', '無限挑戰'],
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
          {/* 1. 展區星圖（動態讀取全館章節／關卡／星數） */}
          {tab === 'map' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <span style={{ fontSize: 13, color: 'var(--muted)' }}>
                  點擊任意已解鎖關卡即可直接跳轉重玩或挑戰三星評價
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
                const maxUnlocked = save.unlocked[ch.index] ?? 0;
                const chStars = ch.levels.reduce((acc, lv) => acc + (save.records[lv.id]?.stars ?? 0), 0);
                const chMaxStars = ch.levels.length * 3;
                return (
                  <div
                    key={ch.index}
                    style={{
                      padding: 14,
                      borderRadius: 12,
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid rgba(217,164,65,0.2)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 14 }}>第 {ch.index} 章 · {ch.name}（{ch.subtitle}）</strong>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                        <span style={{ fontSize: 11, color: 'var(--muted)' }}>{ch.era}</span>
                        <span className="cm-mono" style={{ fontSize: 11, color: 'var(--brass-bright)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <Icon name="starFilled" size={11} /> {chStars}/{chMaxStars}
                        </span>
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 8 }}>
                      {ch.levels.map((lv, idx) => {
                        const rec = save.records[lv.id];
                        const unlocked = idx <= maxUnlocked || Boolean(rec);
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

          {/* 2. 無限隨機密碼挑戰 */}
          {tab === 'challenge' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div className="cm-tabs">
                  <button className={`cm-tab ${isDaily ? 'active' : ''}`} onClick={() => loadNewChallenge('medium', true)}>
                    <Icon name="clock" size={13} /> 今日夜班題
                  </button>
                  {(['easy', 'medium', 'hard'] as const).map((d) => (
                    <button
                      key={d}
                      className={`cm-tab ${!isDaily && difficulty === d ? 'active' : ''}`}
                      onClick={() => loadNewChallenge(d, false)}
                    >
                      {d === 'easy' ? '初階隨機' : d === 'medium' ? '中階隨機' : '高階隨機'}
                    </button>
                  ))}
                </div>
                <div className="cm-mono" style={{ fontSize: 12, color: 'var(--brass-bright)' }}>
                  連勝 {save.challenge.currentStreak} ｜ 最高 {save.challenge.bestStreak} ｜ 累計 {save.challenge.totalSolved}
                </div>
              </div>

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
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, color: 'var(--brass-bright)', fontWeight: 700 }}>
                    {isDaily ? '每日挑戰' : '無限試煉'} · {challenge.algoName}
                  </span>
                  <span className="cm-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>{challenge.clue}</span>
                </div>
                <div style={{ fontSize: 13 }}>{challenge.prompt}</div>
                <div
                  className="cm-mono"
                  style={{
                    padding: '14px 16px',
                    borderRadius: 8,
                    background: 'rgba(217,164,65,0.1)',
                    fontSize: 18,
                    fontWeight: 700,
                    letterSpacing: 2,
                    textAlign: 'center',
                    color: 'var(--brass-bright)',
                    wordBreak: 'break-word',
                  }}
                >
                  {challenge.ciphertext}
                </div>

                {showChallengeHint && (
                  <div style={{ fontSize: 12, color: '#f6dca0' }}>提示：{challenge.hint}</div>
                )}

                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="cm-input cm-mono"
                    value={challengeInput}
                    onChange={(e) => setChallengeInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => e.key === 'Enter' && submitChallenge()}
                    placeholder="輸入破譯後的英文單詞..."
                  />
                  <button className="cm-btn primary" onClick={submitChallenge}>
                    <Icon name="check" size={15} /> 驗證
                  </button>
                  <button className="cm-btn" onClick={() => setShowChallengeHint(true)}>
                    <Icon name="help" size={15} /> 提示
                  </button>
                </div>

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
            </div>
          )}

          {/* 3. 館長手札典藏（關鍵字搜尋＋第 1–6 章篩選） */}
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
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 10 }}>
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
                        <div style={{ fontSize: 14, fontWeight: 700, color: unlocked ? 'var(--ivory)' : 'var(--muted)' }}>
                          {unlocked ? entry.title : '未解鎖典藏檔案'}
                        </div>
                        {unlocked ? (
                          <>
                            <div style={{ fontSize: 12, color: 'var(--ivory)', lineHeight: 1.5 }}>{entry.summary}</div>
                            <div style={{ fontSize: 11, color: 'var(--muted)', lineHeight: 1.45 }}>
                              原理：{entry.mechanism}
                            </div>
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

          {/* 4. 夜班成就牆（動態總數＋進度條與篩選） */}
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

          {/* 5. 設定中心 */}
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
                </div>
              </div>

              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}>
                <span style={{ fontSize: 13 }}>降低動態效果（關閉步行搖晃、震動與鏡頭環繞）</span>
                <input
                  type="checkbox"
                  checked={save.settings.reducedMotion}
                  onChange={(e) => onUpdateSettings({ reducedMotion: e.target.checked })}
                  style={{ width: 18, height: 18, accentColor: '#d9a441' }}
                />
              </label>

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
