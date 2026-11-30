// Små syntljud via WebAudio – inga ljudfiler behövs.

import { store } from './progress.js';

let ctx = null;
const ac = () => (ctx ??= new (window.AudioContext || window.webkitAudioContext)());

function tone(freq, dur, { type = 'sine', gain = 0.07, delay = 0 } = {}) {
  if (!store.state.prefs.sound) return;
  try {
    const a = ac();
    const t = a.currentTime + delay;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  } catch {
    /* ljud är aldrig kritiskt */
  }
}

export const sfx = {
  correct() {
    tone(660, 0.1);
    tone(990, 0.14, { delay: 0.07 });
  },
  wrong() {
    tone(196, 0.22, { type: 'square', gain: 0.04 });
  },
  combo() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, { delay: i * 0.06, type: 'triangle' }));
  },
  finish() {
    [392, 523, 659, 784].forEach((f, i) => tone(f, 0.2, { delay: i * 0.1, type: 'triangle' }));
  },
  unlock() {
    [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.18, { delay: i * 0.08 }));
  },
};
