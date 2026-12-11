// 側滑式互動密碼學工作台（v1.3.0）：
// 整合自動重合指數（IC）密文診斷器、凱薩、單表替換板、摩斯、多表／轉輪、算術／位元（A1Z26／培根／仿射／XOR）、幾何／換位（5×5 敲擊碼／欄換位）與夜班筆記。

import { useEffect, useMemo, useState } from 'react';
import type { PuzzleLevel } from '../game/types';
import {
  a1z26Decrypt,
  affineDecrypt,
  ALPHABET,
  analyzeCiphertext,
  atbashTransform,
  baconianDecrypt,
  caesarDecrypt,
  hexXorDecrypt,
  letterFrequency,
  MORSE_MAP,
  polybiusDecrypt,
  railFenceDecrypt,
  rotorStepDecrypt,
  vigenereDecrypt,
} from '../game/crypto/cipher';
import { sfx } from '../game/audio/sfx';
import { Icon } from './Icons';

type WorkbenchTab = 'caesar' | 'sub' | 'morse' | 'modern' | 'vault' | 'geo' | 'notes';

interface Props {
  level: PuzzleLevel;
  note: string;
  onNoteChange: (text: string) => void;
  onApplyAnswer: (text: string) => void;
  onAnalyzerUsed?: () => void;
  onClose: () => void;
}

const VALID_AFFINE_A = [1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23, 25];

const TAP_CODE_ROWS: readonly (readonly string[])[] = [
  ['A', 'B', 'C', 'D', 'E'],
  ['F', 'G', 'H', 'I', 'J'],
  ['L', 'M', 'N', 'O', 'P'],
  ['Q', 'R', 'S', 'T', 'U'],
  ['V', 'W', 'X', 'Y', 'Z'],
];

/** 5×5 敲擊碼本地解碼器（支援點號組「.. ...」或數字對「23 / 2-3 / 2,3」，C/K 共用 1,3）。 */
function tapCodeDecodeLocal(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';

  const hasDots = /[.·•]/.test(trimmed);
  const pairs: [number, number][] = [];

  if (hasDots) {
    const groups = trimmed.match(/[.·•]+/g) ?? [];
    for (let i = 0; i + 1 < groups.length; i += 2) {
      const r = groups[i].length;
      const c = groups[i + 1].length;
      if (r >= 1 && r <= 5 && c >= 1 && c <= 5) {
        pairs.push([r, c]);
      }
    }
  } else {
    const digits = trimmed.replace(/[^1-5]/g, '');
    for (let i = 0; i + 1 < digits.length; i += 2) {
      pairs.push([Number(digits[i]), Number(digits[i + 1])]);
    }
  }

  return pairs.map(([r, c]) => TAP_CODE_ROWS[r - 1]?.[c - 1] ?? '').join('');
}

/** 欄換位密碼本地解碼器（依密鑰字母或數字順序還原各欄長度並逐列讀回明文）。 */
function columnarDecodeLocal(ciphertext: string, key: string): string {
  const cleanText = ciphertext.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const cleanKey = key.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!cleanText) return '';
  if (cleanKey.length <= 1) return cleanText;

  const cols = cleanKey.length;
  const n = cleanText.length;
  const rows = Math.ceil(n / cols);
  const fullCols = n % cols === 0 ? cols : n % cols;

  const order = Array.from({ length: cols }, (_, idx) => idx).sort((a, b) => {
    const diff = cleanKey.charCodeAt(a) - cleanKey.charCodeAt(b);
    return diff !== 0 ? diff : a - b;
  });

  const columns: string[][] = Array.from({ length: cols }, () => []);
  let offset = 0;
  for (const colIdx of order) {
    const colLen = colIdx < fullCols ? rows : rows - 1;
    columns[colIdx] = cleanText.slice(offset, offset + colLen).split('');
    offset += colLen;
  }

  let out = '';
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (r < columns[c].length) out += columns[c][r];
    }
  }
  return out;
}

/** 計算欄換位密鑰每個字元的讀取序位（1-indexed）。 */
function columnarKeyRanks(key: string): { ch: string; rank: number }[] {
  const cleanKey = key.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!cleanKey) return [];
  const order = Array.from({ length: cleanKey.length }, (_, idx) => idx).sort((a, b) => {
    const diff = cleanKey.charCodeAt(a) - cleanKey.charCodeAt(b);
    return diff !== 0 ? diff : a - b;
  });
  const ranks = new Array<number>(cleanKey.length);
  order.forEach((origIdx, pos) => {
    ranks[origIdx] = pos + 1;
  });
  return cleanKey.split('').map((ch, idx) => ({ ch, rank: ranks[idx] }));
}

function defaultTabForLevel(level: PuzzleLevel): WorkbenchTab {
  if (level.toolWall?.kind === 'morse') return 'morse';
  if (
    level.toolWall?.kind === 'tapcode' ||
    level.toolWall?.kind === 'columnar' ||
    level.toolWall?.kind === 'playfair' ||
    level.toolWall?.kind === 'bifid' ||
    level.chapter === 6
  ) {
    return 'geo';
  }
  if (level.chapter === 2) return 'caesar';
  if (level.chapter === 3) return 'sub';
  if (level.chapter === 4) return 'modern';
  if (level.chapter === 5) return 'vault';
  return 'notes';
}

export function WorkbenchDrawer({ level, note, onNoteChange, onApplyAnswer, onAnalyzerUsed, onClose }: Props) {
  const [tab, setTab] = useState<WorkbenchTab>(() => defaultTabForLevel(level));
  const [shift, setShift] = useState(3);
  const [vigKey, setVigKey] = useState(() => String(level.payload?.key ?? 'KEY'));
  const [rails, setRails] = useState(() => Number(level.payload?.rails ?? 2));
  const [r1, setR1] = useState(() => Number(level.payload?.r1 ?? 2));
  const [r2, setR2] = useState(() => Number(level.payload?.r2 ?? 1));
  const [affineA, setAffineA] = useState(() => Number(level.payload?.a ?? 5));
  const [affineB, setAffineB] = useState(() => Number(level.payload?.b ?? 8));
  const [xorKeyHex, setXorKeyHex] = useState(() => {
    const k = Number(level.payload?.xorKey ?? 0x20);
    return k.toString(16).toUpperCase().padStart(2, '0');
  });
  const [tapInput, setTapInput] = useState(() => level.ciphertext ?? '');
  const [colKey, setColKey] = useState(() => String(level.payload?.columnarKey ?? level.payload?.key ?? 'STAR'));
  const [colInput, setColInput] = useState(() => level.ciphertext ?? '');
  const [subMap, setSubMap] = useState<Record<string, string>>({});
  const [showDiagnosis, setShowDiagnosis] = useState(false);

  useEffect(() => {
    setTab(defaultTabForLevel(level));
    setVigKey(String(level.payload?.key ?? 'KEY'));
    setRails(Number(level.payload?.rails ?? 2));
    setR1(Number(level.payload?.r1 ?? 2));
    setR2(Number(level.payload?.r2 ?? 1));
    setAffineA(Number(level.payload?.a ?? 5));
    setAffineB(Number(level.payload?.b ?? 8));
    setXorKeyHex(Number(level.payload?.xorKey ?? 0x20).toString(16).toUpperCase().padStart(2, '0'));
    setTapInput(level.ciphertext ?? '');
    setColKey(String(level.payload?.columnarKey ?? level.payload?.key ?? 'STAR'));
    setColInput(level.ciphertext ?? '');
    setShowDiagnosis(false);
    const partial = level.payload?.partial as [string, string][] | undefined;
    if (partial) {
      const init: Record<string, string> = {};
      for (const [plain, cipher] of partial) init[cipher] = plain;
      setSubMap(init);
    } else {
      setSubMap({});
    }
  }, [level]);

  const cipherText = level.ciphertext ?? '';
  const targetCipher = String(level.payload?.targetCipher ?? cipherText);

  const diagnosis = useMemo(() => analyzeCiphertext(cipherText || level.wall.map((w) => w.text).join(' ')), [cipherText, level.wall]);

  const freqEntries = useMemo(() => {
    const f = letterFrequency(cipherText);
    return Object.entries(f)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
  }, [cipherText]);

  const subPreview = useMemo(() => {
    return targetCipher
      .toUpperCase()
      .split('')
      .map((ch) => (ALPHABET.includes(ch) ? (subMap[ch] ? subMap[ch] : '_') : ch))
      .join('');
  }, [targetCipher, subMap]);

  const fullPassagePreview = useMemo(() => {
    return cipherText
      .toUpperCase()
      .split('')
      .map((ch) => (ALPHABET.includes(ch) ? (subMap[ch] ? subMap[ch] : ch.toLowerCase()) : ch))
      .join('');
  }, [cipherText, subMap]);

  const parsedXorByte = useMemo(() => {
    const v = parseInt(xorKeyHex, 16);
    return Number.isNaN(v) ? 0x20 : v & 0xff;
  }, [xorKeyHex]);

  const a1z26Out = useMemo(() => (cipherText ? a1z26Decrypt(cipherText) : ''), [cipherText]);
  const baconianOut = useMemo(() => (cipherText ? baconianDecrypt(cipherText) : ''), [cipherText]);
  const affineOut = useMemo(() => (cipherText ? affineDecrypt(cipherText, affineA, affineB) : ''), [cipherText, affineA, affineB]);
  const xorOut = useMemo(() => {
    if (!cipherText) return '';
    const tokens = cipherText.trim().split(/\s+/);
    if (!tokens.every((t) => /^[0-9A-Fa-f]{2}$/.test(t))) return '';
    const raw = hexXorDecrypt(cipherText, parsedXorByte);
    return raw && !/[\x00-\x1F\x7F-\xFF]/.test(raw) ? raw : '';
  }, [cipherText, parsedXorByte]);

  const tapCodeOut = useMemo(() => tapCodeDecodeLocal(tapInput), [tapInput]);
  const columnarOut = useMemo(() => columnarDecodeLocal(colInput, colKey), [colInput, colKey]);
  const colRanks = useMemo(() => columnarKeyRanks(colKey), [colKey]);

  return (
    <aside className="cm-drawer" aria-label="密碼學工作台">
      <div className="cm-drawer-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Icon name="sliders" size={18} style={{ color: 'var(--brass-bright)' }} />
          <div>
            <div style={{ fontSize: 14, fontWeight: 700 }}>密碼學工作台 v3</div>
            <div style={{ fontSize: 11, color: 'var(--muted)' }}>
              {level.id} {level.title}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            className={`cm-icon-btn ${showDiagnosis ? 'active' : ''}`}
            onClick={() => {
              const next = !showDiagnosis;
              setShowDiagnosis(next);
              sfx.click();
              if (next) onAnalyzerUsed?.();
            }}
            title="自動密文診斷與重合指數分析 (IC)"
          >
            <Icon name="bolt" size={14} />
            <span>診斷</span>
          </button>
          <button className="cm-icon-btn" onClick={onClose} title="關閉工作台 (Tab)">
            <Icon name="close" size={16} />
          </button>
        </div>
      </div>

      <div className="cm-drawer-body">
        {/* 自動重合指數（IC）與結構診斷器 */}
        {showDiagnosis && (
          <div className="cm-analyzer-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <strong style={{ fontSize: 12, color: 'var(--brass-bright)' }}>自動結構診斷報告</strong>
              <span className="cm-mono" style={{ fontSize: 11, color: 'var(--ok)' }}>
                IC = {diagnosis.ic.toFixed(4)}
              </span>
            </div>
            <div style={{ fontSize: 11, color: 'var(--muted)', display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 6 }}>
              <span>總字元：{diagnosis.length}</span>
              <span>英文字母：{diagnosis.letterCount}</span>
              <span>最高頻：{diagnosis.topLetters.slice(0, 3).join(', ') || '無'}</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--ivory)', lineHeight: 1.45 }}>
              建議方向：<strong style={{ color: 'var(--brass-bright)' }}>{diagnosis.suggestion}</strong>
            </div>
          </div>
        )}

        <div className="cm-tabs">
          <button className={`cm-tab ${tab === 'caesar' ? 'active' : ''}`} onClick={() => setTab('caesar')}>
            <Icon name="compass" size={13} /> 凱薩
          </button>
          <button className={`cm-tab ${tab === 'sub' ? 'active' : ''}`} onClick={() => setTab('sub')}>
            <Icon name="grid" size={13} /> 替換板
          </button>
          <button className={`cm-tab ${tab === 'morse' ? 'active' : ''}`} onClick={() => setTab('morse')}>
            <Icon name="wave" size={13} /> 摩斯
          </button>
          <button className={`cm-tab ${tab === 'modern' ? 'active' : ''}`} onClick={() => setTab('modern')}>
            <Icon name="gear" size={13} /> 多表／轉輪
          </button>
          <button className={`cm-tab ${tab === 'vault' ? 'active' : ''}`} onClick={() => setTab('vault')}>
            <Icon name="vault" size={13} /> 算術／位元
          </button>
          <button className={`cm-tab ${tab === 'geo' ? 'active' : ''}`} onClick={() => setTab('geo')}>
            <Icon name="observatory" size={13} /> 幾何／換位
          </button>
          <button className={`cm-tab ${tab === 'notes' ? 'active' : ''}`} onClick={() => setTab('notes')}>
            <Icon name="pen" size={13} /> 筆記
          </button>
        </div>

        {/* 1. 凱薩拉桿 */}
        {tab === 'caesar' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>
              拖動位移量（0–25），即時觀察當前關卡密文解密結果：
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input
                type="range"
                min={0}
                max={25}
                value={shift}
                onChange={(e) => setShift(Number(e.target.value))}
                style={{ flex: 1, accentColor: '#d9a441' }}
              />
              <span className="cm-mono" style={{ minWidth: 52, textAlign: 'right', color: 'var(--brass-bright)', fontWeight: 700 }}>
                -{shift}
              </span>
            </div>
            <div
              className="cm-mono"
              style={{
                padding: 12,
                borderRadius: 8,
                background: 'rgba(0,0,0,0.45)',
                border: '1px solid rgba(217,164,65,0.25)',
                fontSize: 13,
                lineHeight: 1.6,
                wordBreak: 'break-word',
              }}
            >
              {cipherText ? caesarDecrypt(targetCipher, shift) : '（本關無固定位移密文）'}
            </div>
            {cipherText && (
              <button
                className="cm-btn"
                onClick={() => onApplyAnswer(caesarDecrypt(targetCipher, shift))}
              >
                <Icon name="check" size={15} /> 將此結果填入密碼機
              </button>
            )}
          </div>
        )}

        {/* 2. 互動單表替換板 */}
        {tab === 'sub' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>
              目標密文還原預覽（大寫為已指派，底線為待推敲）：
            </div>
            <div
              className="cm-mono"
              style={{
                padding: 10,
                borderRadius: 8,
                background: 'rgba(217,164,65,0.1)',
                border: '1px solid var(--glass-border)',
                fontSize: 15,
                letterSpacing: 2,
                color: 'var(--brass-bright)',
              }}
            >
              {subPreview || '（本關無替換密文）'}
            </div>

            {cipherText.length > targetCipher.length && (
              <div
                className="cm-mono"
                style={{
                  padding: 8,
                  borderRadius: 8,
                  background: 'rgba(0,0,0,0.38)',
                  fontSize: 11,
                  lineHeight: 1.5,
                  color: 'var(--ivory)',
                  maxHeight: 84,
                  overflowY: 'auto',
                }}
              >
                {fullPassagePreview}
              </div>
            )}

            {freqEntries.length > 0 && (
              <div style={{ display: 'flex', gap: 4, alignItems: 'flex-end', height: 52, paddingTop: 4 }}>
                {freqEntries.map(([ch, val]) => (
                  <div key={ch} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                    <div
                      style={{
                        width: '75%',
                        height: Math.max(6, Math.round(val * 220)),
                        background: 'var(--brass)',
                        borderRadius: '3px 3px 0 0',
                      }}
                    />
                    <span className="cm-mono" style={{ fontSize: 10 }}>{ch}</span>
                  </div>
                ))}
              </div>
            )}

            <div style={{ fontSize: 11, color: 'var(--muted)' }}>密文字母 → 推測明文（鍵盤單字輸入）：</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 5 }}>
              {Array.from(new Set(targetCipher.replace(/[^A-Z]/g, '').split(''))).map((cch) => (
                <label
                  key={cch}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 2,
                    padding: '4px 2px',
                    borderRadius: 6,
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(217,164,65,0.2)',
                  }}
                >
                  <span className="cm-mono" style={{ fontSize: 11, color: 'var(--brass-bright)' }}>{cch}</span>
                  <input
                    className="cm-input cm-mono"
                    maxLength={1}
                    value={subMap[cch] ?? ''}
                    onChange={(e) => {
                      const v = e.target.value.toUpperCase().replace(/[^A-Z]/g, '');
                      setSubMap((prev) => ({ ...prev, [cch]: v }));
                    }}
                    style={{ textAlign: 'center', padding: '3px 0', fontSize: 13 }}
                  />
                </label>
              ))}
            </div>

            {subPreview && !subPreview.includes('_') && (
              <button className="cm-btn primary" onClick={() => onApplyAnswer(subPreview)}>
                <Icon name="check" size={15} /> 套用還原結果至密碼機
              </button>
            )}
          </div>
        )}

        {/* 3. 摩斯電碼互動發聲表 */}
        {tab === 'morse' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>點擊任一字母聆聽標準 680Hz 電碼：</span>
              {level.payload?.morseWord ? (
                <button
                  className="cm-btn"
                  style={{ padding: '5px 10px', fontSize: 12 }}
                  onClick={() => sfx.playMorse(String(level.payload?.morseWord))}
                >
                  <Icon name="play" size={13} /> 播放本關電碼
                </button>
              ) : null}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
              {Object.entries(MORSE_MAP).map(([ch, code]) => (
                <button
                  key={ch}
                  onClick={() => sfx.playMorse(ch)}
                  className="cm-mono"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '6px 8px',
                    borderRadius: 6,
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(217,164,65,0.2)',
                    color: 'var(--ivory)',
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  <strong style={{ color: 'var(--brass-bright)' }}>{ch}</strong>
                  <span>{code}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 4. 多表／換位／轉輪解算器 */}
        {tab === 'modern' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>
              當前密文：<span className="cm-mono" style={{ color: 'var(--brass-bright)' }}>{cipherText || '無'}</span>
            </div>

            {cipherText && (
              <>
                <div style={{ padding: 10, borderRadius: 8, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(217,164,65,0.2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 4 }}>Atbash 鏡像結果</div>
                    <div className="cm-mono" style={{ fontSize: 14, color: 'var(--ivory)' }}>{atbashTransform(cipherText)}</div>
                  </div>
                  <button className="cm-tab" onClick={() => onApplyAnswer(atbashTransform(cipherText))}>套用</button>
                </div>

                <div style={{ padding: 10, borderRadius: 8, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(217,164,65,0.2)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span style={{ fontSize: 11, color: 'var(--muted)' }}>柵欄換位解密（軌道數：{rails}）</span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {[2, 3].map((n) => (
                        <button key={n} className={`cm-tab ${rails === n ? 'active' : ''}`} onClick={() => setRails(n)}>
                          {n} 軌
                        </button>
                      ))}
                      <button className="cm-tab" onClick={() => onApplyAnswer(railFenceDecrypt(cipherText, rails))}>套用</button>
                    </div>
                  </div>
                  <div className="cm-mono" style={{ fontSize: 14, color: 'var(--ivory)' }}>
                    {railFenceDecrypt(cipherText, rails)}
                  </div>
                </div>

                {/^[1-5\s]+$/.test(cipherText) && (
                  <div style={{ padding: 10, borderRadius: 8, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(217,164,65,0.2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 4 }}>波利比奧斯 5×5 解碼</div>
                      <div className="cm-mono" style={{ fontSize: 14, color: 'var(--brass-bright)' }}>
                        {polybiusDecrypt(cipherText)}
                      </div>
                    </div>
                    <button className="cm-tab" onClick={() => onApplyAnswer(polybiusDecrypt(cipherText))}>套用</button>
                  </div>
                )}

                <div style={{ padding: 10, borderRadius: 8, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(217,164,65,0.2)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, color: 'var(--muted)' }}>維吉尼亞多表解密（輸入密鑰）</span>
                    <button className="cm-tab" onClick={() => onApplyAnswer(vigenereDecrypt(cipherText, vigKey || 'A'))}>套用</button>
                  </div>
                  <input
                    className="cm-input cm-mono"
                    value={vigKey}
                    onChange={(e) => setVigKey(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))}
                    placeholder="例如 KEY / WATCH"
                  />
                  <div className="cm-mono" style={{ fontSize: 14, color: 'var(--brass-bright)' }}>
                    {vigenereDecrypt(cipherText, vigKey || 'A')}
                  </div>
                </div>

                <div style={{ padding: 10, borderRadius: 8, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(217,164,65,0.2)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, color: 'var(--muted)' }}>雙轉輪步進解算器（R1 +1/字，R2 +2/雙字）</span>
                    <button className="cm-tab" onClick={() => onApplyAnswer(rotorStepDecrypt(cipherText, r1, r2, 1, 2))}>套用</button>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <label style={{ flex: 1, fontSize: 11 }}>
                      R1 起始
                      <input
                        type="number"
                        className="cm-input cm-mono"
                        value={r1}
                        onChange={(e) => setR1(Number(e.target.value) || 0)}
                      />
                    </label>
                    <label style={{ flex: 1, fontSize: 11 }}>
                      R2 起始
                      <input
                        type="number"
                        className="cm-input cm-mono"
                        value={r2}
                        onChange={(e) => setR2(Number(e.target.value) || 0)}
                      />
                    </label>
                  </div>
                  <div className="cm-mono" style={{ fontSize: 14, color: 'var(--brass-bright)' }}>
                    {rotorStepDecrypt(cipherText, r1, r2, 1, 2)}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* 5. 第 5 章：算術與位元解算器（A1Z26 / Baconian / Affine / Hex XOR） */}
        {tab === 'vault' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>
              當前密文：<span className="cm-mono" style={{ color: 'var(--brass-bright)' }}>{cipherText || '無'}</span>
            </div>

            {cipherText && (
              <>
                <div style={{ padding: 10, borderRadius: 8, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(217,164,65,0.2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 3 }}>A1Z26 序數解碼</div>
                    <div className="cm-mono" style={{ fontSize: 14, color: 'var(--brass-bright)' }}>{a1z26Out || '—'}</div>
                  </div>
                  {a1z26Out && <button className="cm-tab" onClick={() => onApplyAnswer(a1z26Out)}>套用</button>}
                </div>

                <div style={{ padding: 10, borderRadius: 8, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(217,164,65,0.2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 3 }}>培根雙態（A/B 5位碼）</div>
                    <div className="cm-mono" style={{ fontSize: 14, color: 'var(--brass-bright)' }}>{baconianOut || '—'}</div>
                  </div>
                  {baconianOut && <button className="cm-tab" onClick={() => onApplyAnswer(baconianOut)}>套用</button>}
                </div>

                <div style={{ padding: 10, borderRadius: 8, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(217,164,65,0.2)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, color: 'var(--muted)' }}>仿射密碼 D(y) = a⁻¹(y - b) mod 26</span>
                    {affineOut && <button className="cm-tab" onClick={() => onApplyAnswer(affineOut)}>套用</button>}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <label style={{ flex: 1, fontSize: 11 }}>
                      係數 a
                      <select
                        className="cm-input cm-mono"
                        value={affineA}
                        onChange={(e) => setAffineA(Number(e.target.value))}
                      >
                        {VALID_AFFINE_A.map((n) => (
                          <option key={n} value={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                    <label style={{ flex: 1, fontSize: 11 }}>
                      偏移 b (0–25)
                      <input
                        type="number"
                        min={0}
                        max={25}
                        className="cm-input cm-mono"
                        value={affineB}
                        onChange={(e) => setAffineB(Math.max(0, Math.min(25, Number(e.target.value) || 0)))}
                      />
                    </label>
                  </div>
                  <div className="cm-mono" style={{ fontSize: 14, color: 'var(--brass-bright)' }}>{affineOut || '—'}</div>
                </div>

                <div style={{ padding: 10, borderRadius: 8, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(217,164,65,0.2)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, color: 'var(--muted)' }}>十六進位 XOR（單一 Byte 密鑰）</span>
                    {xorOut && <button className="cm-tab" onClick={() => onApplyAnswer(xorOut)}>套用</button>}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="cm-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>0x</span>
                    <input
                      className="cm-input cm-mono"
                      maxLength={2}
                      value={xorKeyHex}
                      onChange={(e) => setXorKeyHex(e.target.value.toUpperCase().replace(/[^0-9A-F]/g, ''))}
                      style={{ width: 72 }}
                    />
                    <span className="cm-mono" style={{ fontSize: 14, color: 'var(--brass-bright)', flex: 1 }}>
                      {xorOut || '—'}
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* 6. 第 6 章：幾何／換位解算器（5×5 敲擊碼 / 欄換位密碼） */}
        {tab === 'geo' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Tap Code (5×5 敲擊碼) */}
            <div className="cm-geo-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--brass-bright)' }}>
                  5×5 敲擊碼（Tap Code · C/K 共用）
                </span>
                {tapCodeOut && (
                  <button className="cm-tab active" onClick={() => onApplyAnswer(tapCodeOut)}>
                    <Icon name="check" size={12} /> 套用
                  </button>
                )}
              </div>
              <input
                className="cm-input cm-mono"
                value={tapInput}
                onChange={(e) => setTapInput(e.target.value)}
                placeholder="輸入 1-5 座標對（如 34 42 12）或點號（如 ... ....）"
              />
              <div className="cm-geo-output cm-mono">
                {tapCodeOut || '（等待有效敲擊座標 1–5）'}
              </div>
              <div className="cm-tap-grid" aria-label="5x5 敲擊碼參考表">
                {TAP_CODE_ROWS.map((row, rIdx) =>
                  row.map((ch, cIdx) => (
                    <button
                      key={`${rIdx}-${cIdx}`}
                      type="button"
                      className="cm-tap-cell cm-mono"
                      title={`第 ${rIdx + 1} 列第 ${cIdx + 1} 欄：${ch === 'C' ? 'C/K' : ch}`}
                      onClick={() => {
                        sfx.click();
                        setTapInput((prev) => (prev.trim() ? `${prev.trim()} ${rIdx + 1}${cIdx + 1}` : `${rIdx + 1}${cIdx + 1}`));
                      }}
                    >
                      <span className="cm-tap-coord">{rIdx + 1},{cIdx + 1}</span>
                      <strong>{ch === 'C' ? 'C/K' : ch}</strong>
                    </button>
                  )),
                )}
              </div>
            </div>

            {/* Columnar Transposition (欄換位密碼) */}
            <div className="cm-geo-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--brass-bright)' }}>
                  欄換位解碼（Columnar Transposition）
                </span>
                {columnarOut && (
                  <button className="cm-tab active" onClick={() => onApplyAnswer(columnarOut)}>
                    <Icon name="check" size={12} /> 套用
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <label style={{ fontSize: 11, color: 'var(--muted)' }}>
                  欄序密鑰（字母或數字）
                  <input
                    className="cm-input cm-mono"
                    style={{ marginTop: 4 }}
                    value={colKey}
                    onChange={(e) => setColKey(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                    placeholder="例如 STAR / ORBIT / 3142"
                  />
                </label>
                {colRanks.length > 0 && (
                  <div className="cm-key-ranks cm-mono">
                    {colRanks.map((item, idx) => (
                      <span key={`${item.ch}-${idx}`} className="cm-key-rank-pill">
                        <strong>{item.ch}</strong>
                        <span>{item.rank}</span>
                      </span>
                    ))}
                  </div>
                )}
                <label style={{ fontSize: 11, color: 'var(--muted)' }}>
                  待解密文
                  <input
                    className="cm-input cm-mono"
                    style={{ marginTop: 4 }}
                    value={colInput}
                    onChange={(e) => setColInput(e.target.value.toUpperCase())}
                    placeholder="自動載入本關密文，亦可手動編輯"
                  />
                </label>
              </div>
              <div className="cm-geo-output cm-mono">
                {columnarOut || '（輸入密文與密鑰以檢視還原結果）'}
              </div>
            </div>
          </div>
        )}

        {/* 7. 夜班個人筆記 */}
        {tab === 'notes' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>
              本關專屬草稿筆記（自動儲存至瀏覽器）：
            </div>
            <textarea
              className="cm-textarea cm-mono"
              rows={10}
              value={note}
              onChange={(e) => onNoteChange(e.target.value)}
              placeholder="在此記下字母對應、位移推理或線索..."
            />
          </div>
        )}
      </div>
    </aside>
  );
}
