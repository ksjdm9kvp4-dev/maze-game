// audio.js — tiny WebAudio synth for Lantern Deep. No audio files: every
// sound is an oscillator blip shaped by a gain envelope. The context is
// created lazily on the first user gesture, as browsers require.

let ctx = null;
let muted = false;

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

/** One enveloped tone. type: oscillator waveform; slideTo: end frequency. */
function tone(freq, { type = 'sine', dur = 0.15, gain = 0.12, slideTo = null, delay = 0 } = {}) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const env = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  step() { tone(180 + Math.random() * 40, { type: 'triangle', dur: 0.05, gain: 0.025 }); },
  bump() { tone(90, { type: 'square', dur: 0.07, gain: 0.04, slideTo: 60 }); },
  gem() {
    tone(1318, { dur: 0.12, gain: 0.09 });
    tone(1975, { dur: 0.18, gain: 0.07, delay: 0.06 });
  },
  flask() { tone(520, { type: 'triangle', dur: 0.22, gain: 0.1, slideTo: 880 }); },
  key() {
    tone(880, { type: 'triangle', dur: 0.12, gain: 0.1 });
    tone(1174, { type: 'triangle', dur: 0.12, gain: 0.1, delay: 0.09 });
    tone(1568, { type: 'triangle', dur: 0.22, gain: 0.1, delay: 0.18 });
  },
  pulse() { tone(240, { dur: 0.5, gain: 0.08, slideTo: 960 }); },
  unlock() {
    tone(392, { type: 'triangle', dur: 0.16, gain: 0.11 });
    tone(587, { type: 'triangle', dur: 0.16, gain: 0.11, delay: 0.12 });
    tone(784, { type: 'triangle', dur: 0.3, gain: 0.11, delay: 0.24 });
  },
  locked() { tone(196, { type: 'square', dur: 0.14, gain: 0.05, slideTo: 147 }); },
  win() {
    [523, 659, 784, 1046].forEach((f, i) =>
      tone(f, { type: 'triangle', dur: 0.34, gain: 0.11, delay: i * 0.13 }));
  },
  lose() {
    [392, 330, 262, 196].forEach((f, i) =>
      tone(f, { type: 'triangle', dur: 0.4, gain: 0.1, delay: i * 0.16 }));
  },
  click() { tone(660, { type: 'triangle', dur: 0.06, gain: 0.06 }); },
};
