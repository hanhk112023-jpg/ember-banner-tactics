// Ember Banner — tiny WebAudio synth: no audio files, everything is oscillators.
let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.06); },
  move() { tone(220, 0.12, 'sine', 0.05, 330); },
  hit() { tone(160, 0.16, 'sawtooth', 0.14, 60); tone(90, 0.2, 'square', 0.08, 45); },
  crit() { tone(880, 0.22, 'sawtooth', 0.12, 1760); tone(140, 0.25, 'square', 0.12, 50, 0.03); },
  miss() { tone(520, 0.14, 'sine', 0.06, 240); },
  heal() { tone(523, 0.18, 'sine', 0.08); tone(659, 0.18, 'sine', 0.08, null, 0.09); tone(784, 0.26, 'sine', 0.08, null, 0.18); },
  death() { tone(320, 0.5, 'triangle', 0.12, 70); },
  turn() { tone(392, 0.16, 'triangle', 0.09); tone(587, 0.24, 'triangle', 0.09, null, 0.12); },
  enemyTurn() { tone(196, 0.2, 'triangle', 0.1); tone(147, 0.3, 'triangle', 0.1, null, 0.14); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.11, null, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.11, null, i * 0.17)); },
  toggleMute() { muted = !muted; return muted; },
  get muted() { return muted; },
};
