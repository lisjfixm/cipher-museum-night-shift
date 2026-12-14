// Web Audio 程序化擬真音效引擎（v1.3.0）：
// 支援主音量、靜音、六章節專屬機械擊鍵音效、3D 機械鍵盤按壓回彈、門燈繼電器與重門滑動擬音、
// 大理石展廳腳步回音、摩斯電碼發聲器、擺鐘鐘鳴與可切換式六章節夜間博物館音景。

import type { MachineKind } from '../types';
import { MORSE_MAP } from '../crypto/cipher';

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let sfxVolume = 0.8;
let ambientVolume = 0.45;
let muted = false;

let ambientRunning = false;
let currentAmbientChapter = 1;
let ambientTimer: number | null = null;
let ambientMasterGain: GainNode | null = null;
let ambientSources: Array<{ stop: (when?: number) => void }> = [];
let ambientNodes: AudioNode[] = [];
let tickPhase = false;
let stepSide = false;

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function normalizeChapter(chapterIndex?: number): number {
  if (chapterIndex === undefined || !Number.isFinite(chapterIndex)) return 1;
  const rounded = Math.round(chapterIndex);
  if (rounded < 1) return 1;
  if (rounded > 9) return 9;
  return rounded;
}

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!ctx) {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 1;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
    return ctx;
  } catch {
    return null;
  }
}

function dest(): AudioNode | null {
  audio();
  return masterGain;
}

function updateMasterGain(): void {
  if (!masterGain || !ctx) return;
  try {
    masterGain.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.04);
  } catch {
    // 忽略無音訊環境例外
  }
}

function updateAmbientGain(): void {
  if (!ambientMasterGain || !ctx) return;
  try {
    const target = muted ? 0 : ambientVolume;
    ambientMasterGain.gain.setTargetAtTime(target, ctx.currentTime, 0.12);
  } catch {
    // 忽略無音訊環境例外
  }
}

function tone(
  freq: number,
  duration: number,
  type: OscillatorType,
  gain = 0.12,
  delay = 0,
  endFreq?: number,
  useAmbientBus = false,
): void {
  const ac = audio();
  const out = dest();
  const vol = useAmbientBus ? ambientVolume : sfxVolume;
  if (!ac || !out || muted || vol <= 0.001) return;

  try {
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    const t0 = ac.currentTime + Math.max(0, delay);
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
    }
    const scaledGain = Math.max(0.0001, gain * vol);
    const attack = Math.min(0.006, duration * 0.25);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.linearRampToValueAtTime(scaledGain, t0 + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(amp).connect(out);
    osc.start(t0);
    osc.stop(t0 + duration + 0.025);
  } catch {
    // 忽略無音訊或排程例外
  }
}

function noiseBurst(
  duration: number,
  gain = 0.06,
  filterFreq = 1200,
  delay = 0,
  filterType: BiquadFilterType = 'highpass',
  q = 1,
  decayRate = 0.35,
  useAmbientBus = false,
): void {
  const ac = audio();
  const out = dest();
  const vol = useAmbientBus ? ambientVolume : sfxVolume;
  if (!ac || !out || muted || vol <= 0.001) return;

  try {
    const bufferSize = Math.max(1, Math.floor(ac.sampleRate * duration));
    const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
    const data = buffer.getChannelData(0);
    const denom = Math.max(1, bufferSize * decayRate);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / denom);
    }
    const src = ac.createBufferSource();
    src.buffer = buffer;

    const filter = ac.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = filterFreq;
    filter.Q.value = q;

    const amp = ac.createGain();
    const t0 = ac.currentTime + Math.max(0, delay);
    amp.gain.setValueAtTime(Math.max(0.0001, gain * vol), t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    src.connect(filter).connect(amp).connect(out);
    src.start(t0);
  } catch {
    // 忽略無音訊或排程例外
  }
}

function createLoopedNoiseBuffer(ac: AudioContext, seconds = 3): AudioBuffer {
  const length = Math.max(1, Math.floor(ac.sampleRate * seconds));
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  // 粉紅感平滑雜訊，使環境空間底噪更柔和自然
  let last = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    last = last * 0.92 + white * 0.08;
    data[i] = last * 2.4;
  }
  return buffer;
}

function addDroneOsc(
  ac: AudioContext,
  target: AudioNode,
  freq: number,
  type: OscillatorType,
  gainValue: number,
  detuneCents = 0,
): { osc: OscillatorNode; gain: GainNode } {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  osc.detune.value = detuneCents;
  gain.gain.value = gainValue;
  osc.connect(gain).connect(target);
  osc.start();
  ambientSources.push(osc);
  ambientNodes.push(osc, gain);
  return { osc, gain };
}

function addLfo(
  ac: AudioContext,
  param: AudioParam,
  rateHz: number,
  depth: number,
): void {
  const lfo = ac.createOscillator();
  const lfoGain = ac.createGain();
  lfo.type = 'sine';
  lfo.frequency.value = rateHz;
  lfoGain.gain.value = depth;
  lfo.connect(lfoGain).connect(param);
  lfo.start();
  ambientSources.push(lfo);
  ambientNodes.push(lfo, lfoGain);
}

function addFilteredRoomNoise(
  ac: AudioContext,
  target: AudioNode,
  filterType: BiquadFilterType,
  freq: number,
  q: number,
  gainValue: number,
): { filter: BiquadFilterNode; gain: GainNode } {
  const src = ac.createBufferSource();
  src.buffer = createLoopedNoiseBuffer(ac, 3);
  src.loop = true;

  const filter = ac.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = freq;
  filter.Q.value = q;

  const gain = ac.createGain();
  gain.gain.value = gainValue;

  src.connect(filter).connect(gain).connect(target);
  src.start();
  ambientSources.push(src);
  ambientNodes.push(src, filter, gain);
  return { filter, gain };
}

function clearAmbientGraph(): void {
  if (ambientTimer !== null) {
    clearInterval(ambientTimer);
    ambientTimer = null;
  }
  for (const src of ambientSources) {
    try {
      src.stop();
    } catch {
      // 忽略已停止的音源
    }
  }
  for (const node of ambientNodes) {
    try {
      node.disconnect();
    } catch {
      // 忽略已斷開的節點
    }
  }
  ambientSources = [];
  ambientNodes = [];
  if (ambientMasterGain) {
    try {
      ambientMasterGain.disconnect();
    } catch {
      // ignore
    }
    ambientMasterGain = null;
  }
  ambientRunning = false;
}

function buildChapterAmbient(ac: AudioContext, out: AudioNode, chapter: number): void {
  const master = ac.createGain();
  const now = ac.currentTime;
  master.gain.setValueAtTime(0.0001, now);
  master.gain.setTargetAtTime(muted ? 0 : ambientVolume, now, 0.25);
  master.connect(out);
  ambientMasterGain = master;
  ambientNodes.push(master);

  const toneBus = ac.createBiquadFilter();
  toneBus.type = 'lowpass';
  toneBus.Q.value = 0.7;
  toneBus.connect(master);
  ambientNodes.push(toneBus);

  switch (chapter) {
    case 1: {
      // 第一章：安靜報社排版室底噪與遠處老式座鐘柔和滴答
      toneBus.frequency.value = 240;
      const d1 = addDroneOsc(ac, toneBus, 55, 'sine', 0.032);
      addDroneOsc(ac, toneBus, 110, 'sine', 0.012, 3);
      addLfo(ac, d1.gain.gain, 0.11, 0.006);
      addFilteredRoomNoise(ac, master, 'lowpass', 260, 0.6, 0.018);

      ambientTimer = window.setInterval(() => {
        if (muted || ambientVolume <= 0.02 || !ctx || ctx.state !== 'running') return;
        tickPhase = !tickPhase;
        tone(tickPhase ? 1680 : 1340, 0.022, 'triangle', 0.024, 0, undefined, true);
      }, 1000);
      break;
    }

    case 2: {
      // 第二章：古石砌長廊低沉空氣共鳴與偶發石廳泛音
      toneBus.frequency.value = 220;
      const d1 = addDroneOsc(ac, toneBus, 65.41, 'sine', 0.03);
      const d2 = addDroneOsc(ac, toneBus, 98.0, 'triangle', 0.014, -4);
      addLfo(ac, d1.gain.gain, 0.08, 0.007);
      addLfo(ac, d2.osc.frequency, 0.06, 0.35);
      const air = addFilteredRoomNoise(ac, master, 'bandpass', 310, 1.4, 0.016);
      addLfo(ac, air.filter.frequency, 0.09, 55);

      ambientTimer = window.setInterval(() => {
        if (muted || ambientVolume <= 0.02 || !ctx || ctx.state !== 'running') return;
        if (Math.random() < 0.35) {
          const notes = [196.0, 261.63, 293.66];
          const f = notes[Math.floor(Math.random() * notes.length)];
          tone(f, 1.1, 'sine', 0.014, 0, f * 0.996, true);
        }
      }, 2800);
      break;
    }

    case 3: {
      // 第三章：修道院密室溫潤低音泛音和聲
      toneBus.frequency.value = 290;
      const d1 = addDroneOsc(ac, toneBus, 73.42, 'sine', 0.028);
      const d2 = addDroneOsc(ac, toneBus, 110.0, 'sine', 0.018, 4);
      const d3 = addDroneOsc(ac, toneBus, 146.83, 'triangle', 0.01, -5);
      addLfo(ac, d1.gain.gain, 0.07, 0.006);
      addLfo(ac, d2.gain.gain, 0.05, 0.005);
      addLfo(ac, d3.gain.gain, 0.09, 0.003);
      addFilteredRoomNoise(ac, master, 'lowpass', 210, 0.7, 0.012);

      ambientTimer = window.setInterval(() => {
        if (muted || ambientVolume <= 0.02 || !ctx || ctx.state !== 'running') return;
        if (Math.random() < 0.3) {
          const harmonics = [293.66, 329.63, 440.0];
          const f = harmonics[Math.floor(Math.random() * harmonics.length)];
          tone(f, 1.4, 'sine', 0.012, 0, undefined, true);
        }
      }, 3400);
      break;
    }

    case 4: {
      // 第四章：機電鐘錶廳精密擒縱與微弱繼電器脈動
      toneBus.frequency.value = 260;
      const d1 = addDroneOsc(ac, toneBus, 82.41, 'sine', 0.026);
      addDroneOsc(ac, toneBus, 123.47, 'triangle', 0.011, 2);
      addLfo(ac, d1.gain.gain, 0.14, 0.005);
      addFilteredRoomNoise(ac, master, 'bandpass', 420, 1.1, 0.01);

      let pulseCount = 0;
      ambientTimer = window.setInterval(() => {
        if (muted || ambientVolume <= 0.02 || !ctx || ctx.state !== 'running') return;
        pulseCount += 1;
        tickPhase = !tickPhase;
        // 柔和精密擺輪節拍
        tone(tickPhase ? 1920 : 1540, 0.016, 'triangle', 0.018, 0, tickPhase ? 1200 : 980, true);
        if (pulseCount % 8 === 0) {
          // 偶發遠處黃銅繼電器輕微吸合聲
          noiseBurst(0.014, 0.012, 2400, 0.04, 'bandpass', 2.0, 0.3, true);
          tone(480, 0.03, 'sine', 0.012, 0.04, 360, true);
        }
      }, 500);
      break;
    }

    case 5: {
      // 第五章：地下黃金總庫深沉電磁低鳴與氣壓微息
      toneBus.frequency.value = 185;
      const d1 = addDroneOsc(ac, toneBus, 49.0, 'sine', 0.036);
      const d2 = addDroneOsc(ac, toneBus, 98.0, 'triangle', 0.013, -3);
      addDroneOsc(ac, toneBus, 146.83, 'sine', 0.007, 5);
      addLfo(ac, d1.gain.gain, 0.065, 0.008);
      addLfo(ac, d2.gain.gain, 0.12, 0.003);
      const hum = addFilteredRoomNoise(ac, master, 'lowpass', 150, 0.9, 0.018);
      addLfo(ac, hum.filter.frequency, 0.08, 30);

      ambientTimer = window.setInterval(() => {
        if (muted || ambientVolume <= 0.02 || !ctx || ctx.state !== 'running') return;
        if (Math.random() < 0.25) {
          tone(98.0, 0.85, 'sine', 0.014, 0, 92.5, true);
        }
      }, 3600);
      break;
    }

    case 6: {
      // 第六章：觀星天文台玻璃琴水晶微光音景
      toneBus.frequency.value = 720;
      const d1 = addDroneOsc(ac, toneBus, 130.81, 'sine', 0.02);
      const d2 = addDroneOsc(ac, toneBus, 196.0, 'sine', 0.016, 4);
      const d3 = addDroneOsc(ac, toneBus, 261.63, 'sine', 0.012, -5);
      const d4 = addDroneOsc(ac, toneBus, 329.63, 'sine', 0.008, 7);
      addLfo(ac, d1.gain.gain, 0.07, 0.005);
      addLfo(ac, d2.gain.gain, 0.11, 0.005);
      addLfo(ac, d3.gain.gain, 0.13, 0.004);
      addLfo(ac, d4.osc.frequency, 0.16, 0.6);

      ambientTimer = window.setInterval(() => {
        if (muted || ambientVolume <= 0.02 || !ctx || ctx.state !== 'running') return;
        if (Math.random() < 0.45) {
          const glassNotes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51];
          const f = glassNotes[Math.floor(Math.random() * glassNotes.length)];
          tone(f, 1.35, 'sine', 0.011, 0, f * 1.002, true);
          tone(f * 2, 0.75, 'sine', 0.004, 0.06, undefined, true);
        }
      }, 2400);
      break;
    }

    case 7: {
      // 第七章：冷戰地下電傳截聽室（螢光示波載波＋偶發遠距電報脈衝）
      toneBus.frequency.value = 340;
      const d1 = addDroneOsc(ac, toneBus, 60, 'sine', 0.028);
      addDroneOsc(ac, toneBus, 180, 'triangle', 0.01, -4);
      addLfo(ac, d1.gain.gain, 0.09, 0.006);
      const radio = addFilteredRoomNoise(ac, master, 'bandpass', 720, 2.2, 0.013);
      addLfo(ac, radio.filter.frequency, 0.13, 120);

      ambientTimer = window.setInterval(() => {
        if (muted || ambientVolume <= 0.02 || !ctx || ctx.state !== 'running') return;
        if (Math.random() < 0.42) {
          const f = Math.random() > 0.5 ? 880 : 1046.5;
          tone(f, 0.045, 'sine', 0.012, 0, undefined, true);
          tone(f, 0.095, 'sine', 0.01, 0.09, undefined, true);
        }
      }, 2100);
      break;
    }

    case 8: {
      // 第八章：量子光學密室（高維晶格共振＋光子干涉弦音）
      toneBus.frequency.value = 920;
      const d1 = addDroneOsc(ac, toneBus, 146.83, 'sine', 0.018);
      const d2 = addDroneOsc(ac, toneBus, 220.0, 'sine', 0.015, 5);
      const d3 = addDroneOsc(ac, toneBus, 293.66, 'sine', 0.012, -4);
      const d4 = addDroneOsc(ac, toneBus, 440.0, 'sine', 0.007, 8);
      addLfo(ac, d1.gain.gain, 0.06, 0.005);
      addLfo(ac, d2.gain.gain, 0.1, 0.004);
      addLfo(ac, d3.gain.gain, 0.14, 0.004);
      addLfo(ac, d4.osc.frequency, 0.22, 1.1);

      ambientTimer = window.setInterval(() => {
        if (muted || ambientVolume <= 0.02 || !ctx || ctx.state !== 'running') return;
        if (Math.random() < 0.5) {
          const quantumScale = [587.33, 659.25, 880.0, 987.77, 1174.66, 1318.51];
          const f = quantumScale[Math.floor(Math.random() * quantumScale.length)];
          tone(f, 1.5, 'sine', 0.01, 0, f * 1.004, true);
          tone(f * 1.5, 0.9, 'sine', 0.004, 0.08, undefined, true);
        }
      }, 2200);
      break;
    }

    case 9:
    default: {
      // 第九章：幻全息光學暗房（青藍莫列諧振低鳴＋光學快門輕微步進脈衝）
      toneBus.frequency.value = 1040;
      const d1 = addDroneOsc(ac, toneBus, 164.81, 'sine', 0.017);
      const d2 = addDroneOsc(ac, toneBus, 246.94, 'sine', 0.013, 4);
      const d3 = addDroneOsc(ac, toneBus, 329.63, 'sine', 0.01, -5);
      addLfo(ac, d1.gain.gain, 0.05, 0.004);
      addLfo(ac, d2.gain.gain, 0.09, 0.004);
      addLfo(ac, d3.osc.frequency, 0.18, 0.8);

      ambientTimer = window.setInterval(() => {
        if (muted || ambientVolume <= 0.02 || !ctx || ctx.state !== 'running') return;
        if (Math.random() < 0.45) {
          const holoScale = [659.25, 783.99, 987.77, 1174.66, 1318.51];
          const f = holoScale[Math.floor(Math.random() * holoScale.length)];
          tone(f, 1.4, 'sine', 0.009, 0, f * 0.997, true);
          noiseBurst(0.01, 0.008, 3400, 0.02, 'highpass', 1.2, 0.3, true);
        }
      }, 2300);
      break;
    }
  }
}

export const sfx = {
  unlockAudio(): void {
    audio();
  },

  setVolume(v: number): void {
    sfxVolume = clamp01(v);
  },

  setAmbientVolume(v: number): void {
    ambientVolume = clamp01(v);
    updateAmbientGain();
  },

  setMuted(m: boolean): void {
    muted = Boolean(m);
    updateMasterGain();
    updateAmbientGain();
  },

  configure(opts: { sfxVolume?: number; ambientVolume?: number; muted?: boolean }): void {
    if (opts.sfxVolume !== undefined) sfxVolume = clamp01(opts.sfxVolume);
    if (opts.ambientVolume !== undefined) ambientVolume = clamp01(opts.ambientVolume);
    if (opts.muted !== undefined) muted = opts.muted;
    updateMasterGain();
    updateAmbientGain();
  },

  startAmbient(chapterIndex?: number): void {
    if (typeof window === 'undefined') return;
    const targetChapter = normalizeChapter(chapterIndex ?? currentAmbientChapter);
    if (ambientRunning && currentAmbientChapter === targetChapter) return;

    const ac = audio();
    const out = dest();
    if (!ac || !out) return;

    if (ambientRunning) {
      clearAmbientGraph();
    }

    currentAmbientChapter = targetChapter;
    try {
      buildChapterAmbient(ac, out, targetChapter);
      ambientRunning = true;
    } catch {
      clearAmbientGraph();
    }
  },

  stopAmbient(): void {
    clearAmbientGraph();
  },

  click(): void {
    tone(1180, 0.035, 'triangle', 0.07, 0, 720);
    noiseBurst(0.015, 0.025, 2200);
  },

  /** 依章節密碼機類型合成專屬機械按鍵音效。 */
  key(machine: MachineKind = 'typewriter'): void {
    switch (machine) {
      case 'typewriter':
        // 1920s 打字機字錘敲擊清脆聲
        noiseBurst(0.03, 0.09, 1800);
        tone(920 + Math.random() * 140, 0.028, 'square', 0.045, 0, 320);
        break;
      case 'dial':
        // 青銅密碼盤棘輪卡嗒聲
        tone(640 + Math.random() * 60, 0.045, 'triangle', 0.08, 0, 290);
        noiseBurst(0.02, 0.04, 1400, 0.01);
        break;
      case 'bricks':
        // 橡木活字塊落槽低沉敲擊聲
        tone(280 + Math.random() * 40, 0.055, 'triangle', 0.1, 0, 140);
        noiseBurst(0.025, 0.045, 900);
        break;
      case 'rotor':
        // 機電轉輪繼電器與棘爪咔嗒聲
        tone(1120 + Math.random() * 100, 0.025, 'sawtooth', 0.045, 0, 480);
        tone(340, 0.04, 'triangle', 0.06, 0.018, 220);
        break;
      case 'vault':
        // 地下黃金總庫：沉厚電磁鎖栓＋真空管微鳴
        tone(210 + Math.random() * 35, 0.065, 'triangle', 0.11, 0, 130);
        tone(1320 + Math.random() * 90, 0.035, 'sine', 0.055, 0.012, 980);
        noiseBurst(0.022, 0.05, 1600, 0.005);
        break;
      case 'observatory': {
        // 觀星天文台：黃銅齒環定位與藍寶石水晶清脆泛音點擊
        const jitter = (Math.random() - 0.5) * 90;
        tone(540 + jitter * 0.3, 0.048, 'triangle', 0.075, 0, 370);
        tone(2080 + jitter, 0.085, 'sine', 0.055, 0.004, 1960 + jitter * 0.6);
        tone(3120 + jitter * 1.2, 0.065, 'sine', 0.03, 0.008, 2980 + jitter * 0.5);
        noiseBurst(0.016, 0.032, 3200, 0, 'highpass', 1.2);
        break;
      }
      case 'teletype': {
        // 冷戰電傳穿孔打字機：高速鋼針穿孔＋短促示波載波脈衝
        const jitter = (Math.random() - 0.5) * 70;
        noiseBurst(0.02, 0.075, 2900 + jitter, 0, 'bandpass', 2.4, 0.28);
        tone(760 + jitter, 0.03, 'square', 0.038, 0, 460);
        tone(1420 + jitter * 0.5, 0.025, 'sine', 0.045, 0.008, 1280);
        break;
      }
      case 'quantum': {
        // 量子晶格干涉儀：紫晶雙光束諧振清鳴
        const jitter = (Math.random() - 0.5) * 110;
        tone(1760 + jitter, 0.11, 'sine', 0.055, 0, 1680 + jitter * 0.6);
        tone(2640 + jitter * 1.3, 0.09, 'sine', 0.035, 0.01, 2520 + jitter * 0.5);
        tone(390 + jitter * 0.2, 0.05, 'triangle', 0.05, 0, 290);
        noiseBurst(0.012, 0.022, 3600, 0, 'highpass', 1.1);
        break;
      }
      case 'hologram': {
        // 全息光學格柵儀：格柵旋轉棘輪＋稜鏡三色折光雙重清鳴
        const jitter = (Math.random() - 0.5) * 90;
        tone(680 + jitter * 0.3, 0.04, 'triangle', 0.07, 0, 440);
        tone(1980 + jitter, 0.1, 'sine', 0.055, 0.006, 2240 + jitter * 0.5);
        tone(2960 + jitter * 1.1, 0.075, 'sine', 0.03, 0.014, 2800);
        noiseBurst(0.014, 0.03, 3500, 0, 'highpass', 1.2);
        break;
      }
    }
  },

  /** 3D 實體機械鍵盤按鍵下壓觸感與觸底聲。 */
  keycapPress(): void {
    const pitchJitter = 0.94 + Math.random() * 0.12;
    // 軸體段落清脆接觸聲
    noiseBurst(0.018, 0.055, 2550 * pitchJitter, 0, 'bandpass', 2.1, 0.28);
    // 鍵帽觸底低中頻厚實敲擊感
    tone(255 * pitchJitter, 0.034, 'triangle', 0.095, 0.003, 96 * pitchJitter);
    // 微量金屬軸芯高頻瞬間點聲
    tone(1520 * pitchJitter, 0.016, 'sine', 0.035, 0, 640 * pitchJitter);
  },

  /** 3D 實體機械鍵盤按鍵彈簧回彈聲。 */
  keycapRelease(): void {
    const pitchJitter = 0.95 + Math.random() * 0.1;
    // 軸蓋回頂輕巧清脆聲
    tone(450 * pitchJitter, 0.024, 'triangle', 0.048, 0, 270 * pitchJitter);
    // 細緻彈簧回彈瞬態
    noiseBurst(0.012, 0.024, 3100 * pitchJitter, 0.002, 'highpass', 1.0, 0.25);
    tone(1880 * pitchJitter, 0.014, 'sine', 0.018, 0.003, 1420 * pitchJitter);
  },

  /** 門上狀態指示燈由紅轉綠：清脆電磁繼電器吸合＋溫潤上行黃銅和弦。 */
  statusLampGreen(): void {
    // 電磁繼電器俐落雙段吸合聲
    tone(165, 0.038, 'triangle', 0.09, 0, 88);
    noiseBurst(0.018, 0.065, 1950, 0, 'bandpass', 2.2, 0.28);
    noiseBurst(0.014, 0.045, 2500, 0.026, 'highpass', 1.2, 0.25);
    // 溫潤上行黃銅確認鐘聲（D 大調上行）
    const notes = [587.33, 739.99, 880.0, 1174.66];
    notes.forEach((f, idx) => {
      const t = 0.055 + idx * 0.065;
      const dur = idx === notes.length - 1 ? 0.42 : 0.2;
      tone(f, dur, 'triangle', 0.085, t);
      tone(f * 2, dur * 0.65, 'sine', 0.025, t + 0.008);
    });
  },

  /** 重型石質／黃銅展廳大門解鎖滑開低頻轟鳴與門栓釋放（約 1.2 秒平滑包絡）。 */
  doorSlideOpen(): void {
    const ac = audio();
    const out = dest();
    if (!ac || !out || muted || sfxVolume <= 0.001) return;

    // 1. 門栓解鎖金屬釋放聲（0.00s - 0.12s）
    tone(215, 0.075, 'triangle', 0.1, 0, 110);
    tone(1160, 0.038, 'triangle', 0.055, 0.012, 620);
    noiseBurst(0.045, 0.065, 1450, 0.006, 'bandpass', 1.6, 0.35);

    try {
      const t0 = ac.currentTime + 0.06;
      const slideDur = 1.16;

      // 2. 低通濾波石門滑動摩擦低頻轟鳴
      const bufSize = Math.max(1, Math.floor(ac.sampleRate * slideDur));
      const buf = ac.createBuffer(1, bufSize, ac.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < bufSize; i += 1) {
        const w = Math.random() * 2 - 1;
        last = last * 0.85 + w * 0.15;
        data[i] = last * 2.2;
      }

      const rumbleSrc = ac.createBufferSource();
      rumbleSrc.buffer = buf;

      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 1.4;
      lp.frequency.setValueAtTime(125, t0);
      lp.frequency.exponentialRampToValueAtTime(300, t0 + 0.42);
      lp.frequency.exponentialRampToValueAtTime(115, t0 + slideDur);

      const rumbleGain = ac.createGain();
      const peakRumble = Math.max(0.0001, 0.19 * sfxVolume);
      rumbleGain.gain.setValueAtTime(0.0001, t0);
      rumbleGain.gain.linearRampToValueAtTime(peakRumble, t0 + 0.16);
      rumbleGain.gain.setValueAtTime(peakRumble * 0.88, t0 + 0.78);
      rumbleGain.gain.exponentialRampToValueAtTime(0.0001, t0 + slideDur);

      rumbleSrc.connect(lp).connect(rumbleGain).connect(out);
      rumbleSrc.start(t0);

      // 3. 黃銅軌道低沉機械共振
      const railOsc = ac.createOscillator();
      const railFilter = ac.createBiquadFilter();
      const railGain = ac.createGain();
      railOsc.type = 'triangle';
      railOsc.frequency.setValueAtTime(56, t0);
      railOsc.frequency.linearRampToValueAtTime(74, t0 + 0.45);
      railOsc.frequency.linearRampToValueAtTime(50, t0 + slideDur);
      railFilter.type = 'lowpass';
      railFilter.frequency.value = 160;
      const peakRail = Math.max(0.0001, 0.075 * sfxVolume);
      railGain.gain.setValueAtTime(0.0001, t0);
      railGain.gain.linearRampToValueAtTime(peakRail, t0 + 0.18);
      railGain.gain.exponentialRampToValueAtTime(0.0001, t0 + slideDur);

      railOsc.connect(railFilter).connect(railGain).connect(out);
      railOsc.start(t0);
      railOsc.stop(t0 + slideDur + 0.03);

      // 4. 輕微黃銅滑輪摩擦質感
      noiseBurst(0.85, 0.025, 680, 0.14, 'bandpass', 2.4, 0.65);

      // 5. 門扇定位輕微沉穩止動聲
      tone(92, 0.13, 'sine', 0.085, 1.1, 52);
    } catch {
      // 忽略無音訊或排程例外
    }
  },

  /** 大理石展廳柔和隨機化腳步聲與輕微長廊回音。 */
  footstep(): void {
    stepSide = !stepSide;
    const sideOffset = stepSide ? 1.03 : 0.96;
    const jitter = (0.95 + Math.random() * 0.1) * sideOffset;

    // 主腳步：皮底輕踏大理石的清脆接觸與低頻地板共鳴
    noiseBurst(0.024, 0.042, 1650 * jitter, 0, 'bandpass', 1.8, 0.3);
    tone(128 * jitter, 0.048, 'triangle', 0.058, 0, 68 * jitter);

    // 展廳石牆柔和早期反射回音（雙次衰減）
    noiseBurst(0.022, 0.015, 1280 * jitter, 0.085, 'bandpass', 1.4, 0.35);
    tone(116 * jitter, 0.04, 'sine', 0.018, 0.085, 72 * jitter);
    noiseBurst(0.02, 0.007, 980 * jitter, 0.175, 'lowpass', 0.9, 0.4);
  },

  backspace(): void {
    tone(420, 0.04, 'triangle', 0.06, 0, 260);
    noiseBurst(0.02, 0.03, 1200);
  },

  error(): void {
    tone(185, 0.14, 'sawtooth', 0.1, 0, 140);
    tone(135, 0.2, 'sawtooth', 0.09, 0.07, 98);
  },

  wrong(): void {
    this.error();
  },

  ok(): void {
    // 黃銅鈴聲與和弦確認
    tone(523.25, 0.16, 'triangle', 0.11, 0);
    tone(659.25, 0.18, 'triangle', 0.11, 0.08);
    tone(783.99, 0.24, 'triangle', 0.12, 0.16);
    tone(1046.5, 0.36, 'sine', 0.09, 0.24);
  },

  clockChime(): void {
    // 老式落地擺鐘渾厚黃銅鐘鳴
    tone(392.0, 0.45, 'sine', 0.09, 0);
    tone(783.99, 0.32, 'triangle', 0.045, 0.02);
    tone(293.66, 0.65, 'sine', 0.085, 0.26);
  },

  door(): void {
    // 保險庫重金屬鎖栓與開門聲
    noiseBurst(0.12, 0.07, 450);
    tone(180, 0.26, 'triangle', 0.11, 0, 120);
    tone(290, 0.28, 'triangle', 0.09, 0.14, 340);
    tone(440, 0.22, 'sine', 0.07, 0.26);
  },

  hint(): void {
    tone(660, 0.14, 'sine', 0.08, 0);
    tone(880, 0.22, 'sine', 0.08, 0.16);
  },

  achievement(): void {
    tone(587.33, 0.14, 'triangle', 0.1, 0);
    tone(880, 0.16, 'triangle', 0.1, 0.09);
    tone(1174.66, 0.34, 'sine', 0.11, 0.18);
  },

  flashlight(on: boolean): void {
    noiseBurst(0.02, 0.05, on ? 2200 : 1400);
    tone(on ? 1400 : 900, 0.025, 'square', 0.04);
  },

  /** 播放標準 680Hz 摩斯電碼（支援單一字元或整組單詞）。 */
  playMorse(text: string): void {
    const unit = 0.085;
    let offset = 0.02;
    for (const ch of text.toUpperCase()) {
      if (ch === ' ') {
        offset += unit * 4;
        continue;
      }
      const code = MORSE_MAP[ch] ?? (ch === '.' || ch === '-' ? ch : '');
      for (const sym of code) {
        const dur = sym === '-' ? unit * 3 : unit;
        tone(680, dur, 'sine', 0.1, offset);
        offset += dur + unit;
      }
      offset += unit * 2;
    }
  },
};
