// Web Audio 程序化合成音效：無外部音檔。

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, duration: number, type: OscillatorType, gain = 0.12, delay = 0): void {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t0 = ac.currentTime + delay;
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

export const sfx = {
  click(): void {
    tone(1200, 0.04, 'square', 0.06);
  },
  key(): void {
    tone(880, 0.03, 'square', 0.05);
  },
  error(): void {
    tone(160, 0.16, 'sawtooth', 0.1);
    tone(120, 0.18, 'sawtooth', 0.08, 0.05);
  },
  ok(): void {
    tone(520, 0.12, 'triangle', 0.12);
    tone(780, 0.18, 'triangle', 0.12, 0.1);
  },
  door(): void {
    tone(220, 0.3, 'triangle', 0.1);
    tone(330, 0.25, 'triangle', 0.08, 0.12);
  },
  hint(): void {
    tone(660, 0.15, 'sine', 0.08);
    tone(660, 0.15, 'sine', 0.08, 0.25);
  },
};
