/* Procedural audio: master bus + compressor, shared noise buffer, music scheduled on the Web Audio clock. */
let ac = null, master, musBus, sfxBus, nbuf, mt = null, mstep = 0, muted = false, musicOn = false, curStyle = -1;
const vol = { mus: 0.7, sfx: 0.9 };

function ctx() {
  if (!ac) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    ac = new C();
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 6;
    master = ac.createGain(); master.gain.value = 0.9; master.connect(comp); comp.connect(ac.destination);
    musBus = ac.createGain(); musBus.gain.value = vol.mus; musBus.connect(master);
    sfxBus = ac.createGain(); sfxBus.gain.value = vol.sfx; sfxBus.connect(master);
    const n = Math.floor(ac.sampleRate * 1.5); nbuf = ac.createBuffer(1, n, ac.sampleRate);
    const d = nbuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function tone(f, d, type, v, slide, bus, at) {
  if (muted) return;
  try {
    const a = ctx(); if (!a) return; const t = at || a.currentTime;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(Math.max(0.0011, v || 0.05), t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g); g.connect(bus === 'mus' ? musBus : sfxBus); o.start(t); o.stop(t + d + 0.02);
  } catch (e) { /* ignore */ }
}
function noise(d, v, fq, sweep, bus, at) {
  if (muted) return;
  try {
    const a = ctx(); if (!a) return; const t = at || a.currentTime;
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = nbuf; f.type = 'lowpass'; f.frequency.setValueAtTime(fq, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, sweep || fq), t + d);
    g.gain.setValueAtTime(Math.max(0.0011, v), t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    s.connect(f); f.connect(g); g.connect(bus === 'mus' ? musBus : sfxBus);
    s.start(t, Math.random() * Math.max(0, nbuf.duration - d - 0.05), d + 0.02);
  } catch (e) { /* ignore */ }
}
const now = () => (ac ? ac.currentTime : 0);
const seq = (notes, type, v, step, d) => { const a = ctx(); if (!a) return; notes.forEach((f, i) => tone(f, d || 0.12, type || 'triangle', v || 0.06, 0, 'sfx', a.currentTime + i * (step || 0.07))); };

export const SFX = {
  click() { tone(660, 0.05, 'triangle', 0.04); },
  place() { tone(220, 0.12, 'square', 0.05, -90); noise(0.15, 0.06, 6000, 2000); },
  explode() { noise(0.45, 0.26, 2400, 200); tone(90, 0.3, 'sawtooth', 0.09, -50); },
  brick() { noise(0.12, 0.08, 4200, 900); },
  tick() { tone(1000, 0.04, 'square', 0.02); },
  kick() { tone(260, 0.08, 'square', 0.04); },
  shield() { tone(700, 0.2, 'triangle', 0.06, -300); },
  hit() { tone(180, 0.25, 'sawtooth', 0.07, -100); noise(0.2, 0.12, 1800, 200); },
  kill() { tone(300, 0.5, 'sawtooth', 0.07, -220); noise(0.45, 0.22, 1800, 150); },
  door() { tone(520, 0.12, 'triangle', 0.07, 300); setTimeout(() => tone(780, 0.2, 'triangle', 0.07), 90); },
  alarm() { for (let i = 0; i < 3; i++) tone(i % 2 ? 660 : 880, 0.16, 'square', 0.05, 0, 'sfx', ctx() ? ctx().currentTime + i * 0.2 : 0); },
  tele() { tone(300, 0.25, 'sine', 0.07, 900); },
  freeze() { seq([1400, 1100, 1700, 900], 'sine', 0.05, 0.05, 0.2); },
  rain() { seq([500, 420, 360, 300, 240], 'triangle', 0.05, 0.06, 0.15); },
  beam() { noise(0.5, 0.18, 6000, 600); tone(120, 0.5, 'sawtooth', 0.08, 200); },
  boss() { tone(80, 0.5, 'sawtooth', 0.1, -40); noise(0.3, 0.1, 1200, 200); },
  dizzy() { seq([400, 340, 400, 340], 'sine', 0.04, 0.08, 0.1); },
  gate() { tone(140, 0.2, 'square', 0.04, -40); },
  wave() { seq([392, 523, 659], 'square', 0.05, 0.1, 0.14); },
  buy() { seq([659, 880, 1175], 'triangle', 0.06, 0.07, 0.14); },
  error() { tone(160, 0.2, 'square', 0.05, -40); },
  star() { seq([880, 1109], 'triangle', 0.07, 0.09, 0.2); },
  win() { seq([523, 659, 784, 1047], 'triangle', 0.07, 0.12, 0.25); },
  lose() { seq([330, 262, 196], 'triangle', 0.07, 0.18, 0.3); },
  coin() { tone(988, 0.07, 'square', 0.04); setTimeout(() => tone(1319, 0.14, 'square', 0.04), 70); },
  pick(k) {
    const m = { B: [392, 523, 659], F: [330, 415, 554], S: [440, 587, 880], H: [262, 392, 523], K: [294, 392, 587], R: [523, 622, 784], P: [440, 554, 740], G: [600, 800, 1000], M: [350, 450, 550], L: [523, 659, 880, 1047], X: [300, 240, 190], V: [400, 300, 400], U: [500, 380, 280], Z: [1200, 1500], N: [400, 500] };
    seq(m[k] || [520, 650, 780], 'triangle', 0.06, 0.06, 0.12);
  }
};
export function play(name, arg) { if (SFX[name]) SFX[name](arg); }

/* ---------- music (7 styles, one per world) ---------- */
const hz = n => 220 * Math.pow(2, n / 12);
const MUSIC = [
  { bpm: 130, w: 'square', lead: [12, -1, 15, -1, 19, -1, 15, -1, 17, -1, 19, 17, 15, -1, 12, -1, 14, -1, 17, -1, 21, -1, 17, -1, 19, -1, 21, 19, 17, -1, 14, -1], bass: [0, 0, 0, 7, 5, 5, 5, 12, 3, 3, 3, 10, 7, 7, 7, 5], kick: 4 },
  { bpm: 112, w: 'triangle', lead: [12, 13, -1, 16, -1, 13, 12, -1, 8, -1, 12, 13, -1, 16, 17, -1, 12, 13, -1, 16, -1, 13, 12, -1, 8, -1, 7, -1, 8, -1, -1, -1], bass: [0, 0, 1, 0, 0, 0, 1, 0, -4, -4, -3, -4, -4, -4, -3, -4], kick: 4 },
  { bpm: 120, w: 'sine', lead: [24, -1, 28, -1, 31, -1, 28, -1, 26, -1, 29, -1, 33, -1, 29, -1, 24, -1, 28, -1, 31, -1, 36, -1, 33, -1, 31, -1, 28, -1, 26, -1], bass: [0, 0, 7, 7, 5, 5, 12, 12, 3, 3, 10, 10, 7, 7, 0, 0], kick: 8 },
  { bpm: 152, w: 'sawtooth', lead: [12, 12, -1, 15, -1, 12, -1, 10, 12, 12, -1, 17, -1, 15, -1, 12, 12, 12, -1, 20, -1, 17, -1, 15, 12, -1, 15, -1, 17, -1, 15, -1], bass: [0, 0, 0, 0, -2, -2, -2, -2, 3, 3, 3, 3, -4, -4, -4, -4], kick: 2 },
  { bpm: 100, w: 'triangle', lead: [17, -1, -1, 21, -1, 24, -1, -1, 22, -1, -1, 19, -1, 17, -1, -1, 17, -1, -1, 21, -1, 24, -1, 28, 26, -1, 24, -1, 21, -1, -1, -1], bass: [0, 0, 0, 0, 5, 5, 5, 5, 7, 7, 7, 7, 5, 5, 3, 3], kick: 4 },
  { bpm: 138, w: 'square', lead: [12, 19, 24, 19, 12, 19, 24, 19, 10, 17, 22, 17, 10, 17, 22, 17, 8, 15, 20, 15, 8, 15, 20, 15, 10, 17, 22, 17, 14, 21, 26, 21], bass: [0, 0, 0, 0, -2, -2, -2, -2, -4, -4, -4, -4, -2, -2, -2, -2], kick: 4 },
  { bpm: 92, w: 'triangle', lead: [12, -1, -1, 15, -1, 14, -1, -1, 12, -1, 10, -1, -1, -1, 9, -1, 12, -1, -1, 15, -1, 18, -1, -1, 17, -1, 15, -1, 14, -1, -1, -1], bass: [0, 0, 0, 0, -2, -2, -2, -2, 3, 3, 3, 3, -5, -5, -5, -5], kick: 8 }
];
function sched(S, s, t) {
  const n = S.lead[s % 32], b = S.bass[(s >> 1) % 16];
  if (n >= 0) tone(hz(n), 0.11, S.w, 0.028, 0, 'mus', t);
  if (s % 2 === 0) tone(hz(b - 12), 0.2, 'triangle', 0.06, 0, 'mus', t);
  if (s % S.kick === 0) tone(110, 0.1, 'sine', 0.09, -70, 'mus', t);
  if (s % 8 === 4) noise(0.1, 0.08, 5000, 1200, 'mus', t);
  if (s % 2 === 1) noise(0.03, 0.025, 9000, 6000, 'mus', t);
}
export function music(styleIdx) { // null = stop
  clearInterval(mt); mt = null; musicOn = styleIdx != null;
  if (musicOn && !muted && vol.mus > 0) {
    const a = ctx(); if (!a) return;
    musBus.gain.cancelScheduledValues(a.currentTime); musBus.gain.setTargetAtTime(vol.mus, a.currentTime, 0.05);
    const S = MUSIC[styleIdx % MUSIC.length], sd = 60 / S.bpm / 4; let next = a.currentTime + 0.08; curStyle = styleIdx;
    mt = setInterval(() => { while (next < ac.currentTime + 0.25) { sched(S, mstep++, next); next += sd; } }, 40);
  } else if (musBus) musBus.gain.setTargetAtTime(0, ac.currentTime, 0.03);
}
export function unlock() { ctx(); }
export function setVolumes(m, s) {
  vol.mus = m; vol.sfx = s;
  if (ac) { musBus.gain.setTargetAtTime(muted ? 0 : m, ac.currentTime, 0.05); sfxBus.gain.setTargetAtTime(s, ac.currentTime, 0.05); }
}
export function setMuted(m) { muted = m; if (ac) { master.gain.setTargetAtTime(m ? 0 : 0.9, ac.currentTime, 0.03); } }
export const isMuted = () => muted;
export function resumeMusic() { if (musicOn && curStyle >= 0 && !mt) music(curStyle); }
export function suspend() { clearInterval(mt); mt = null; }
export const now_ = now;
