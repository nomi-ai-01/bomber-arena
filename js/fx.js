/* Visual effect state shared by both renderers: particles, floating texts, shockwave rings. Pure data + simulation. */
import { ITEMS } from './config.js';

export class FX {
  constructor() { this.parts = []; this.texts = []; this.rings = []; this.shake = 0; this.density = 1; this.calm = false; this.theme = { brick: '#c4673a' }; }
  clear() { this.parts.length = 0; this.texts.length = 0; this.rings.length = 0; this.shake = 0; }
  add(x, z, y, n, c, o = {}) {
    n = Math.max(0, Math.round(n * this.density));
    for (let i = 0; i < n && this.parts.length < 600; i++) {
      const a = Math.random() * 6.283, sp = (o.sp || 2.2) * (0.35 + Math.random());
      this.parts.push({ wx: x + (Math.random() - 0.5) * (o.spread || 0.2), wy: y, wz: z + (Math.random() - 0.5) * (o.spread || 0.2), ux: Math.cos(a) * sp, uz: Math.sin(a) * sp, uy: (o.up == null ? 2.2 : o.up) * (0.4 + Math.random()), g: o.g == null ? 9 : o.g, t: (o.life || 0.7) * (0.6 + Math.random() * 0.6), m: o.life || 0.7, c, s: o.size || 1 });
    }
  }
  text(x, z, s, c, y = 0.9) { if (this.texts.length < 24) this.texts.push({ wx: x, wy: y, wz: z, s, c: c || '#fff', t: s.length > 12 ? 1.6 : 1, m: s.length > 12 ? 1.6 : 1 }); }
  ring(x, z, c, r1 = 2, life = 0.5) { if (this.rings.length < 12) this.rings.push({ x, z, c, r1, t: life, m: life }); }
  handle(e, g) {
    switch (e.k) {
      case 'place': this.add(e.x, e.y, 0.1, 4, '#c8b89a', { sp: 0.8, up: 0.8, life: 0.4 }); break;
      case 'explode': this.add(e.x, e.y, 0.5, 16, '#ffae3a', { sp: 3.4, up: 2.6, life: 0.7 }); this.add(e.x, e.y, 0.5, 8, '#fff2a0', { sp: 2, up: 2, life: 0.5 }); this.add(e.x, e.y, 0.6, 6, '#666a78', { sp: 1, up: 1.4, g: -1, life: 1.1, size: 1.6 }); this.ring(e.x, e.y, '#ffb347', e.r + 0.6); this.shake = Math.max(this.shake, this.calm ? 0 : 0.22); break;
      case 'brick': this.add(e.x, e.y, 0.5, 9, this.theme.brick, { sp: 2.4, up: 3, life: 0.9, size: 1.5 }); this.add(e.x, e.y, 0.5, 4, '#d9cbb0', { sp: 1, up: 1, g: -1, life: 0.8 }); break;
      case 'kill': this.add(e.x, e.y, 0.6, e.boss ? 40 : 20, e.c || '#fff', { sp: 4, up: 3.5, life: 1.0, size: 1.4 }); this.ring(e.x, e.y, e.c || '#fff', e.boss ? 4 : 2.2, 0.7); this.shake = Math.max(this.shake, this.calm ? 0 : e.boss ? 0.5 : 0.3); break;
      case 'item': this.add(e.x, e.y, 0.5, 10, (ITEMS[e.it] || { color: '#fff' }).color, { sp: 2, up: 3, life: 0.7 }); this.ring(e.x, e.y, '#ffffff', 1.1, 0.35); break;
      case 'shield': this.add(e.x, e.y, 0.6, 12, '#c9a0ff', { sp: 3, up: 2, life: 0.6 }); this.ring(e.x, e.y, '#c9a0ff', 1.6, 0.45); break;
      case 'bosshit': this.add(e.x, e.y, 0.9, 16, '#ff8a8a', { sp: 3, up: 3, life: 0.7 }); this.shake = Math.max(this.shake, this.calm ? 0 : 0.3); break;
      case 'tele_in': case 'tele_out': this.add(e.x, e.y, 0.5, 14, '#d27aff', { sp: 1.6, up: 4, g: 2, life: 0.8 }); this.ring(e.x, e.y, '#d27aff', 1.4, 0.5); break;
      case 'spawn': this.add(e.x, e.y, 0.5, 10, e.c || '#fff', { sp: 2, up: 3, life: 0.7 }); this.ring(e.x, e.y, e.c || '#fff', 1.5, 0.5); break;
      case 'door': this.add(e.x, e.y, 0.5, 18, '#7dffb0', { sp: 2.5, up: 4, life: 1 }); this.ring(e.x, e.y, '#7dffb0', 2, 0.7); break;
      case 'shrink': this.add(e.x, e.y, 0.3, 4, '#a9a0b8', { sp: 1, up: 1.5, life: 0.5 }); break;
      case 'freeze': this.ring(e.x, e.y, '#9fe8ff', 8, 0.8); this.add(e.x, e.y, 0.8, 24, '#bdf0ff', { sp: 5, up: 2, life: 0.9 }); break;
      case 'rain': this.ring(e.x, e.y, '#5ad0ff', 3, 0.6); break;
      case 'beam': this.shake = Math.max(this.shake, this.calm ? 0 : 0.35); break;
      case 'boss_attack': this.ring(e.x, e.y, '#ff5d73', 3, 0.7); break;
      case 'core': this.add(e.x, e.y, 0.8, 12, '#ff8a8a', { sp: 2.5, up: 3, life: 0.6 }); break;
      case 'kick': this.add(e.x, e.y, 0.2, 5, '#fff', { sp: 1.5, up: 1, life: 0.3 }); break;
      case 'dash': case 'dizzy': this.add(e.x, e.y, 0.9, 6, '#ffe27a', { sp: 1.4, up: 2, life: 0.6 }); break;
      case 'note': this.text(e.x, e.y, e.s, e.c); break;
      case 'win': this.shake = 0; break;
      default: break;
    }
    void g;
  }
  update(dt) {
    const P = this.parts;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.t -= dt;
      if (p.t <= 0) { P[i] = P[P.length - 1]; P.pop(); continue; }
      p.wx += p.ux * dt; p.wz += p.uz * dt; p.wy += p.uy * dt; p.uy -= p.g * dt;
      if (p.wy < 0.04) { p.wy = 0.04; p.uy *= -0.3; p.ux *= 0.7; p.uz *= 0.7; }
    }
    for (const t of this.texts) { t.t -= dt; t.wy += 0.7 * dt; }
    this.texts = this.texts.filter(t => t.t > 0);
    for (const r of this.rings) r.t -= dt;
    this.rings = this.rings.filter(r => r.t > 0);
    this.shake = Math.max(0, this.shake - dt * 1.4);
  }
}
