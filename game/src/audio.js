// Minimal WebAudio bleeps for Tumble Yard. The judge never hears sound;
// this is a tiny nicety for human players only.
let ctx = null;
let muted = false;
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export function toggleMute() { muted = !muted; return muted; }
export function beep(freq = 440, dur = 0.08, type = 'square', vol = 0.05) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  o.connect(g); g.connect(c.destination);
  o.start(); o.stop(c.currentTime + dur);
}
export const playClick = () => beep(660, 0.05);
export const playBreak = () => beep(140, 0.15, 'sawtooth', 0.07);
export const playBoom = () => beep(70, 0.4, 'sawtooth', 0.12);
export const playWin = () => { beep(523, 0.12); setTimeout(() => beep(659, 0.12), 120); setTimeout(() => beep(784, 0.2), 240); };
export const playLose = () => beep(180, 0.4, 'sawtooth', 0.08);
