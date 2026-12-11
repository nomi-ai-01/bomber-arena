/* Simple top-down Canvas2D renderer used when WebGL is unavailable. Same interface as Renderer3D. */
import { WORLDS, ITEMS } from './config.js';
import { GATE, BRICK, CLOSED, WALL } from './stages.js';

export class Renderer2D {
  constructor(stage) {
    this.stage = stage; this.canvas = document.createElement('canvas'); this.canvas.id = 'gl'; this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
    stage.insertBefore(this.canvas, stage.firstChild); this.x = this.canvas.getContext('2d');
    this.g = null; this.fx = null; this.mode = 'showcase'; this.insets = { top: 0, bottom: 0 }; this.world = 0; this.spec = null; this.an = 0; this.cb = false; this.rm = false; this.lost = false; this.q = 0;
  }
  setQuality() {} setCamMode() {} setInsets(t, b) { this.insets = { top: t, bottom: b }; } preload() { return Promise.resolve(); } flashAt() {} cheer() {} spin() {}
  startGame(g, fx) { this.g = g; this.fx = fx; this.mode = 'game'; }
  stopGame() { this.g = null; this.mode = 'showcase'; }
  setShowcase(spec, w) { this.spec = spec; this.world = w; this.mode = 'showcase'; }
  frame(dt) {
    this.an += dt; const c = this.canvas, dpr = Math.min(2, window.devicePixelRatio || 1), w = this.stage.clientWidth, h = this.stage.clientHeight;
    if (c.width !== w * dpr || c.height !== h * dpr) { c.width = w * dpr; c.height = h * dpr; }
    const x = this.x; x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const world = this.g ? WORLDS[this.g.worldIdx] : WORLDS[this.world];
    x.fillStyle = world.sky[1]; x.fillRect(0, 0, w, h);
    if (!this.g) { x.fillStyle = this.spec ? this.spec.color : '#fff'; x.beginPath(); x.arc(w / 2, h / 2, Math.min(w, h) * 0.12, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 20px sans-serif'; x.textAlign = 'center'; x.fillText(this.spec ? this.spec.model : '', w / 2, h / 2 + Math.min(w, h) * 0.2); return; }
    const g = this.g, top = this.insets.top, bot = this.insets.bottom, fh = h - top - bot, T = Math.floor(Math.min(w / g.W, fh / g.H)), ox = (w - T * g.W) / 2, oy = top + (fh - T * g.H) / 2;
    const px = c2 => ox + c2 * T, py = r2 => oy + r2 * T;
    for (let y = 0; y < g.H; y++) for (let xx = 0; xx < g.W; xx++) {
      const v = g.grid[y][xx], edge = xx === 0 || y === 0 || xx === g.W - 1 || y === g.H - 1;
      x.fillStyle = (xx + y) % 2 ? world.floorA : world.floorB; x.fillRect(px(xx), py(y), T, T);
      const gi = g.gim[y][xx];
      if (gi) { x.fillStyle = { sand: '#b99a5a', ice: '#bfe9ff', lava: g.lavaState(gi) ? '#ff7a2e' : '#5a2a20', current: '#6fcfe8', tele: '#c070ff', poison: '#6fe04a', gate: '#ffcb2e' }[gi.t]; x.globalAlpha = 0.7; x.fillRect(px(xx) + 2, py(y) + 2, T - 4, T - 4); x.globalAlpha = 1; }
      if (v === WALL || v === GATE || v === CLOSED) { x.fillStyle = edge ? world.edge : v === CLOSED ? '#8a2f48' : world.wall; x.fillRect(px(xx), py(y), T, T); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(px(xx), py(y), T, T * 0.18); }
      else if (v === BRICK) { x.fillStyle = world.brick; x.fillRect(px(xx) + 1, py(y) + 1, T - 2, T - 2); x.strokeStyle = 'rgba(0,0,0,.3)'; x.strokeRect(px(xx) + 1, py(y) + 1, T - 2, T - 2); }
      const it = g.items[y][xx]; if (it) { x.fillStyle = ITEMS[it].color; x.beginPath(); x.arc(px(xx) + T / 2, py(y) + T / 2, T * 0.32, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = 'bold ' + T * 0.4 + 'px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(it, px(xx) + T / 2, py(y) + T / 2 + 1); }
    }
    if (g.door.shown) { x.fillStyle = '#2ecc71'; x.fillRect(px(g.door.x) + 3, py(g.door.y) + 3, T - 6, T - 6); }
    for (const [k, t] of g.hz) { if (t < 0 || t > 1.25) continue; x.fillStyle = 'rgba(255,60,60,' + (0.25 + 0.2 * Math.sin(this.an * 14)) + ')'; x.fillRect(px(k % g.W), py((k / g.W) | 0), T, T); }
    for (const b of g.bombs) { x.fillStyle = '#222'; x.beginPath(); x.arc(px(b.x) + T / 2, py(b.y) + T / 2, T * 0.34, 0, 7); x.fill(); }
    for (const f of g.flames) { x.fillStyle = '#ff9a2e'; x.fillRect(px(f.x) + 2, py(f.y) + 2, T - 4, T - 4); }
    if (g.core) { x.fillStyle = '#5ae0ff'; x.beginPath(); x.moveTo(px(g.core.x) + T / 2, py(g.core.y) + 2); x.lineTo(px(g.core.x) + T - 3, py(g.core.y) + T / 2); x.lineTo(px(g.core.x) + T / 2, py(g.core.y) + T - 2); x.lineTo(px(g.core.x) + 3, py(g.core.y) + T / 2); x.fill(); }
    for (const p of g.ps) {
      if (!p.alive && p.deathT > 1) continue; const [ex, ey] = g.pos(p);
      x.globalAlpha = p.alive ? 1 : 0.4; x.fillStyle = p.color; x.beginPath(); x.arc(px(ex) + T / 2, py(ey) + T / 2, T * (p.boss ? 0.5 : 0.36), 0, 7); x.fill();
      x.fillStyle = '#fff'; x.fillRect(px(ex) + T * 0.35, py(ey) + T * 0.38, T * 0.1, T * 0.12); x.fillRect(px(ex) + T * 0.55, py(ey) + T * 0.38, T * 0.1, T * 0.12);
      if (p.sh > 0) { x.strokeStyle = '#c9a0ff'; x.lineWidth = 2; x.beginPath(); x.arc(px(ex) + T / 2, py(ey) + T / 2, T * 0.46, 0, 7); x.stroke(); }
      x.globalAlpha = 1;
    }
    if (this.fx) {
      for (const p of this.fx.parts) { x.globalAlpha = Math.max(0, p.t / p.m); x.fillStyle = p.c; x.fillRect(px(p.wx) + T / 2, py(p.wz) + T / 2 - p.wy * T * 0.5, 3, 3); }
      x.globalAlpha = 1; x.font = 'bold ' + Math.max(12, T * 0.4) + 'px sans-serif'; x.textAlign = 'center';
      for (const t of this.fx.texts) { x.globalAlpha = Math.min(1, t.t * 2); x.fillStyle = t.c; x.strokeStyle = '#000'; x.lineWidth = 3; const tx = px(t.wx) + T / 2, ty = py(t.wz) - t.wy * T * 0.6; x.strokeText(t.s, tx, ty); x.fillText(t.s, tx, ty); }
      x.globalAlpha = 1;
    }
  }
}
