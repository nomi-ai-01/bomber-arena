/* Unified input: keyboard, gamepad and touch (joystick / d-pad / swipe). Produces held[] direction stacks and bomb requests. */
export const input = {
  held: [[], []], bomb: [0, 0], coop: false, mode: 'joy', onAction: null, enabled: true, touchOn: false,
  press(pi, d) { const h = this.held[pi]; const i = h.indexOf(d); if (i >= 0) h.splice(i, 1); h.push(d); },
  release(pi, d) { const h = this.held[pi]; const i = h.indexOf(d); if (i >= 0) h.splice(i, 1); },
  clearDirs() { this.held[0].length = 0; this.held[1].length = 0; this.sources = {}; },
  clear() { this.clearDirs(); this.bomb[0] = this.bomb[1] = 0; },
  act(a) { if (this.onAction) this.onAction(a); }
};

const KEYMAP = { w: [0, 0], s: [0, 2], a: [0, 3], d: [0, 1], ArrowUp: [0, 0], ArrowDown: [0, 2], ArrowLeft: [0, 3], ArrowRight: [0, 1] };
const KEYMAP2 = { ArrowUp: [1, 0], ArrowDown: [1, 2], ArrowLeft: [1, 3], ArrowRight: [1, 1] };
const KEYMAP1_COOP = { w: [0, 0], s: [0, 2], a: [0, 3], d: [0, 1] };
const down = new Set();

export function initInput() {
  input.sources = {};
  addEventListener('keydown', e => {
    if (e.target && e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key) && input.enabled) e.preventDefault();
    if (e.repeat) return;
    if (k === 'Escape' || k === 'p') { input.act('pause'); return; }
    if (k === 'm') { input.act('mute'); return; }
    if (k === 'c') { input.act('camera'); return; }
    if (k === 'f') { input.act('fullscreen'); return; }
    if (!input.enabled) return;
    const map = input.coop ? (KEYMAP2[k] || KEYMAP1_COOP[k]) : KEYMAP[k];
    if (map) { down.add(k); input.press(map[0], map[1]); return; }
    if (k === ' ' || k === 'b') { input.bomb[0]++; e.preventDefault(); return; }
    if (k === 'Enter') { if (input.coop) input.bomb[1]++; else input.act('enter'); return; }
    if (k === 'q' && input.coop) input.bomb[1]++;
  });
  addEventListener('keyup', e => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const map = input.coop ? (KEYMAP2[k] || KEYMAP1_COOP[k]) : KEYMAP[k];
    if (map) { down.delete(k); input.release(map[0], map[1]); }
  });
  addEventListener('blur', () => { down.clear(); input.clear(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { down.clear(); input.clear(); input.act('hidden'); } });
}

/* ---------- touch controls ---------- */
const $ = id => document.getElementById(id);
function dirFromVec(dx, dy, dead) {
  if (Math.hypot(dx, dy) < dead) return -1;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
}
export function initTouch() {
  const joy = $('joy'), knob = $('joyKnob'), dpad = $('dpad'), bombBtn = $('bombBtn'), stage = $('stage');
  let joyId = null, ox = 0, oy = 0, curJ = -1, swId = null, sx = 0, sy = 0, curS = -1;
  const setDir = (pi, key, d) => { // replace the direction contributed by this source
    const prev = input.sources[key];
    if (prev === d) return;
    if (prev !== undefined && prev >= 0) input.release(pi, prev);
    input.sources[key] = d;
    if (d >= 0) input.press(pi, d);
  };
  /* floating joystick */
  joy.addEventListener('pointerdown', e => {
    if (input.mode !== 'joy' || joyId !== null) return;
    joyId = e.pointerId; joy.setPointerCapture(joyId); const r = joy.getBoundingClientRect();
    ox = e.clientX; oy = e.clientY; knob.style.opacity = 1;
    knob.style.left = (ox - r.left) + 'px'; knob.style.top = (oy - r.top) + 'px'; $('joyBase').style.left = knob.style.left; $('joyBase').style.top = knob.style.top; $('joyBase').style.opacity = 1;
    e.preventDefault();
  });
  joy.addEventListener('pointermove', e => {
    if (e.pointerId !== joyId) return;
    let dx = e.clientX - ox, dy = e.clientY - oy; const m = 46, len = Math.hypot(dx, dy);
    if (len > m) { dx = dx / len * m; dy = dy / len * m; }
    const r = joy.getBoundingClientRect();
    knob.style.left = (ox + dx - r.left) + 'px'; knob.style.top = (oy + dy - r.top) + 'px';
    const d = dirFromVec(dx, dy, 14); if (d !== curJ) { curJ = d; setDir(0, 'joy', d); }
  });
  const joyEnd = e => { if (e.pointerId !== joyId) return; joyId = null; curJ = -1; setDir(0, 'joy', -1); knob.style.opacity = 0.35; $('joyBase').style.opacity = 0.35; knob.style.left = '50%'; knob.style.top = '50%'; $('joyBase').style.left = '50%'; $('joyBase').style.top = '50%'; };
  joy.addEventListener('pointerup', joyEnd); joy.addEventListener('pointercancel', joyEnd);
  /* d-pad buttons (supports sliding between buttons) */
  const dp = new Map();
  const dpHit = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY); return el && el.closest && el.closest('[data-d]') && dpad.contains(el) ? +el.closest('[data-d]').dataset.d : -1; };
  dpad.addEventListener('pointerdown', e => { if (input.mode !== 'dpad') return; dpad.setPointerCapture(e.pointerId); const d = dpHit(e); dp.set(e.pointerId, d); setDir(0, 'dp' + e.pointerId, d); e.preventDefault(); });
  dpad.addEventListener('pointermove', e => { if (!dp.has(e.pointerId)) return; const d = dpHit(e); if (d !== dp.get(e.pointerId)) { dp.set(e.pointerId, d); setDir(0, 'dp' + e.pointerId, d); } });
  const dpEnd = e => { if (!dp.has(e.pointerId)) return; setDir(0, 'dp' + e.pointerId, -1); dp.delete(e.pointerId); };
  dpad.addEventListener('pointerup', dpEnd); dpad.addEventListener('pointercancel', dpEnd);
  /* swipe anywhere on the arena */
  stage.addEventListener('pointerdown', e => {
    if (input.mode !== 'swipe' || !input.enabled || e.target.closest('button, .screen, .touch, #hud')) return;
    swId = e.pointerId; sx = e.clientX; sy = e.clientY; curS = -1;
  });
  stage.addEventListener('pointermove', e => {
    if (e.pointerId !== swId) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    const d = dirFromVec(dx, dy, 22);
    if (d >= 0) { if (d !== curS) { curS = d; setDir(0, 'sw', d); } sx = e.clientX - dx * 0.3; sy = e.clientY - dy * 0.3; }
  });
  const swEnd = e => { if (e.pointerId !== swId) return; swId = null; curS = -1; setDir(0, 'sw', -1); };
  stage.addEventListener('pointerup', swEnd); stage.addEventListener('pointercancel', swEnd);
  /* bomb buttons */
  const bombDown = pi => e => { input.bomb[pi]++; e.currentTarget.classList.add('on'); if (navigator.vibrate && input.vib) navigator.vibrate(8); e.preventDefault(); };
  const bombUp = e => e.currentTarget.classList.remove('on');
  bombBtn.addEventListener('pointerdown', bombDown(0)); bombBtn.addEventListener('pointerup', bombUp); bombBtn.addEventListener('pointercancel', bombUp); bombBtn.addEventListener('pointerleave', bombUp);
  /* player 2 pad (co-op on one touch screen) */
  const p2 = $('dpad2'), b2 = $('bombBtn2'); const dp2 = new Map();
  const hit2 = e => { const el = document.elementFromPoint(e.clientX, e.clientY); return el && el.closest && el.closest('[data-d]') && p2.contains(el) ? +el.closest('[data-d]').dataset.d : -1; };
  p2.addEventListener('pointerdown', e => { p2.setPointerCapture(e.pointerId); const d = hit2(e); dp2.set(e.pointerId, d); setDir(1, 'q' + e.pointerId, d); e.preventDefault(); });
  p2.addEventListener('pointermove', e => { if (!dp2.has(e.pointerId)) return; const d = hit2(e); if (d !== dp2.get(e.pointerId)) { dp2.set(e.pointerId, d); setDir(1, 'q' + e.pointerId, d); } });
  const p2End = e => { if (!dp2.has(e.pointerId)) return; setDir(1, 'q' + e.pointerId, -1); dp2.delete(e.pointerId); };
  p2.addEventListener('pointerup', p2End); p2.addEventListener('pointercancel', p2End);
  b2.addEventListener('pointerdown', bombDown(1)); b2.addEventListener('pointerup', bombUp); b2.addEventListener('pointercancel', bombUp);
  for (const el of [joy, dpad, bombBtn, p2, b2]) el.addEventListener('contextmenu', e => e.preventDefault());
}

/* ---------- gamepad ---------- */
const pad = [{ dir: -1, a: false }, { dir: -1, a: false }];
let startHeld = false;
export function pollGamepad() {
  const gps = navigator.getGamepads ? navigator.getGamepads() : [];
  for (let i = 0; i < 2; i++) {
    const gp = gps[i]; if (!gp) continue;
    const pi = input.coop ? i : 0; if (i === 1 && !input.coop) continue;
    let d = -1; const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    if (Math.hypot(ax, ay) > 0.5) d = Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? 1 : 3) : (ay > 0 ? 2 : 0);
    if (gp.buttons[12] && gp.buttons[12].pressed) d = 0; if (gp.buttons[15] && gp.buttons[15].pressed) d = 1;
    if (gp.buttons[13] && gp.buttons[13].pressed) d = 2; if (gp.buttons[14] && gp.buttons[14].pressed) d = 3;
    if (d !== pad[i].dir) { if (pad[i].dir >= 0) input.release(pi, pad[i].dir); if (d >= 0) input.press(pi, d); pad[i].dir = d; }
    const a = !!((gp.buttons[0] && gp.buttons[0].pressed) || (gp.buttons[2] && gp.buttons[2].pressed));
    if (a && !pad[i].a) input.bomb[pi]++;
    pad[i].a = a;
    const st = !!(gp.buttons[9] && gp.buttons[9].pressed);
    if (st && !startHeld) input.act('pause');
    startHeld = st;
  }
}
