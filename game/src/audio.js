// Tiny WebAudio synth for A Thousand Lanterns: every sound is generated,
// no audio files. A soft pentatonic pluck rises with your streak.

let ctx = null;
let enabled = true;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, { type = 'sine', dur = 0.22, vol = 0.16, delay = 0, glide = 0 } = {}) {
  if (!enabled) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (glide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + glide), t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];

export const sfx = {
  get enabled() { return enabled; },
  toggle() { enabled = !enabled; if (enabled) tone(880, { dur: 0.12 }); return enabled; },
  find(streak = 1) {
    const base = PENTA[Math.min(streak - 1, PENTA.length - 1)];
    tone(base, { type: 'triangle', dur: 0.3, vol: 0.2 });
    tone(base * 2, { dur: 0.24, vol: 0.07, delay: 0.03 });
    tone(base * 1.5, { type: 'triangle', dur: 0.34, vol: 0.1, delay: 0.09 });
  },
  wrong() {
    tone(196, { type: 'sawtooth', dur: 0.2, vol: 0.07, glide: -70 });
    tone(147, { type: 'square', dur: 0.16, vol: 0.045, delay: 0.02 });
  },
  hint() {
    tone(1567.98, { dur: 0.4, vol: 0.08 });
    tone(2093, { dur: 0.5, vol: 0.05, delay: 0.12 });
  },
  click() { tone(740, { type: 'triangle', dur: 0.08, vol: 0.08 }); },
  win() {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) =>
      tone(f, { type: 'triangle', dur: 0.5, vol: 0.16, delay: i * 0.11 }));
    tone(1567.98, { dur: 0.9, vol: 0.1, delay: 0.58 });
  },
  lose() {
    [392, 329.63, 261.63].forEach((f, i) =>
      tone(f, { type: 'triangle', dur: 0.42, vol: 0.13, delay: i * 0.16 }));
  },
  tick() { tone(1174.66, { dur: 0.05, vol: 0.045 }); },
};
