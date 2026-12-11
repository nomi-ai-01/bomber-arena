/* Bomber Arena engine. No DOM / audio / rendering in here - it only mutates state and emits events.
   Renderers, audio and UI read the state and drain `game.events`. */
import { DIRS, STAGES, WORLDS, ENEMY_TYPES, BOSSES, ITEMS, ITEM_KEYS } from './config.js';
import { buildStage, isSolid, blastCells, mulberry, BRICK, CLOSED, GATE } from './stages.js';
import { think } from './ai.js';

export const BASE = { spd: 4.2, bombs: 1, range: 2, fuse: 2.3 };
export const DIFF = [
  { name: 'Easy', spd: 0.85, bomb: 0.45, think: 0.5, iq: 0.75 },
  { name: 'Normal', spd: 1.0, bomb: 0.7, think: 0.3, iq: 1 },
  { name: 'Hard', spd: 1.12, bomb: 0.9, think: 0.15, iq: 1.15 },
  { name: 'Insane', spd: 1.25, bomb: 1.0, think: 0.05, iq: 1.3 }
];
const GIM_DEFAULT = { grass: [], desert: [{ t: 'sand', n: 14 }], ice: [{ t: 'ice', n: 4 }], lava: [{ t: 'lava', n: 12 }], ocean: [{ t: 'current', n: 3 }], space: [{ t: 'tele', n: 2 }], haunt: [{ t: 'poison', n: 12 }] };
export const LAVA_CYCLE = 6, GATE_CYCLE = 7;

/* effective stage definition for a run config */
export function effectiveDef(cfg) {
  const m = cfg.mode;
  const wid = WORLDS[cfg.world || 0].id;
  if (m === 'survival') return { world: cfg.world || 0, name: 'Survival', w: 13, h: 11, shape: 'rect', pil: 'grid', pat: 'classic', dens: 0.6, n: 2, types: ['chaser', 'coward'], spd: 3.0, shr: 0, mission: 'survival', gim: GIM_DEFAULT[wid], par: 0 };
  if (m === 'battle') return { world: cfg.world || 0, name: 'Battle', w: 13, h: 11, shape: 'rect', pil: 'grid', pat: 'zig', dens: 0.66, n: 3, types: [], spd: 3.6, shr: 70, mission: 'battle', gim: GIM_DEFAULT[wid], par: 0 };
  const d = { ...STAGES[cfg.stage] };
  if (m === 'daily') { d.world = cfg.daily.world; d.boss = false; d.mission = 'clear'; d.limit = 0; d.gim = GIM_DEFAULT[WORLDS[d.world].id]; if (d.shape === 'donut' || d.shape === 'cross') d.shape = 'rect'; if (cfg.daily.mod === 'shrink') d.shr = Math.max(25, (d.shr || 60) * 0.6); if (!d.shr) d.shr = 60; }
  return d;
}

export class Game {
  constructor(cfg) {
    this.cfg = cfg;
    this.mode = cfg.mode;
    this.diff = DIFF[cfg.diff == null ? 1 : cfg.diff];
    this.def = effectiveDef(cfg);
    this.world = WORLDS[this.def.world];
    this.worldIdx = this.def.world;
    this.salt = cfg.salt != null ? cfg.salt : (Math.random() * 100000) | 0;
    this.rng = mulberry(this.salt * 13 + 5);
    this.daily = cfg.daily || null;
    this.mission = this.def.mission || 'clear';
    this.dropP = this.daily && this.daily.mod === 'rain' ? 0.7 : 0.42;
    this.dark = !!(this.daily && this.daily.mod === 'dark');
    this.tutorial = !!cfg.tutorial;
    this.events = [];
    this.held = [[], []];
    this.bombReq = [0, 0];
    this.time = 0; this.an = 0; this.score = 0; this.combo = 0; this.lastKill = -9;
    this.result = ''; this.endT = 0; this.reason = '';
    this.took = false; this.kills = 0; this.coinGot = 0; this.livesGain = 0;
    this.stats = { bricks: 0, kills: 0, items: 0, coinPick: 0, maxCombo: 0, teleUses: 0, bossKill: false, slides: 0, plays: 1 };
    this.steps = 0; this.bombsPlaced = 0; this.bricksBroken = 0;
    this.wave = 0; this.waveT = 6; this.telegraphs = []; this.shrinkT = 0; this.shrinkIdx = 0; this.shrinkWarned = false;
    this.nextId = 1;
    this.build();
  }

  emit(k, o) { this.events.push({ k, ...o }); }
  note(x, y, s, c) { this.emit('note', { x, y, s, c }); }

  /* ---------- setup ---------- */
  build() {
    const L = buildStage(this.def, this.salt, { seedExtra: this.daily ? this.daily.salt : 0 });
    this.L = L; this.W = L.w; this.H = L.h;
    this.grid = L.grid; this.gim = L.gim;
    this.items = L.grid.map(r => r.map(() => null));
    this.bombs = []; this.flames = []; this.ps = [];
    this.door = L.door ? { x: L.door.x, y: L.door.y, shown: false } : { x: -1, y: -1, shown: false };
    this.core = L.core ? { x: L.core.x, y: L.core.y, hp: 8, max: 8, cd: 0 } : null;
    L.coinCells.forEach(([x, y]) => { this.items[y][x] = 'C'; });
    this.coinGoal = this.mission === 'coins' ? L.coinCells.length : 0;
    const humans = this.mode === 'coop' ? 2 : 1;
    const heroes = this.cfg.heroes || [];
    for (let i = 0; i < humans; i++) this.ps.push(this.makeHuman(i, heroes[i] || heroes[0], L.spawns[i]));
    if (this.mode === 'battle') {
      for (let i = 1; i < 4; i++) this.ps.push(this.makeRival(i, L.spawns[i]));
    } else if (this.mission !== 'survival') {
      const n = this.def.n, types = this.def.types;
      const free = humans === 2 ? [L.spawns[2], L.spawns[3]] : [L.spawns[1], L.spawns[2], L.spawns[3]];
      const total = this.def.boss ? n + 1 : n;
      for (let i = 0; i < total; i++) {
        const isBoss = this.def.boss && i === 0;
        const sp = free[i % free.length] ? this.spawnSpot(i < free.length ? free[i] : null) : this.spawnSpot(null);
        this.ps.push(isBoss ? this.makeBoss(sp) : this.makeEnemy(types[(i - (this.def.boss ? 1 : 0)) % types.length], sp));
      }
    } else {
      for (let i = 0; i < 2; i++) this.ps.push(this.makeEnemy(this.def.types[i % 2], this.spawnSpot(null)));
      this.wave = 1;
    }
    this.shrinkList = this.spiral();
    this.shrinkOn = (this.def.shr > 0) && ['clear', 'timed', 'battle'].includes(this.mission);
    this.refreshHazards();
  }

  spawnSpot(preferred) {
    if (preferred && !this.ps.some(p => p.alive && p.cx === preferred[0] && p.cy === preferred[1])) return preferred;
    const hum = this.ps.filter(p => p.human >= 0);
    for (let tries = 0; tries < 80; tries++) {
      const x = 1 + Math.floor(this.rng() * (this.W - 2)), y = 1 + Math.floor(this.rng() * (this.H - 2));
      if (this.grid[y][x] !== 0 || this.gim[y][x] || this.bombAt(x, y) || (this.core && this.core.x === x && this.core.y === y)) continue;
      if (this.ps.some(p => p.alive && p.cx === x && p.cy === y)) continue;
      if (hum.every(h => Math.abs(h.cx - x) + Math.abs(h.cy - y) >= 6)) return [x, y];
    }
    for (let y = 1; y < this.H - 1; y++) for (let x = 1; x < this.W - 1; x++) if (this.grid[y][x] === 0 && !this.ps.some(p => p.alive && p.cx === x && p.cy === y)) return [x, y];
    return [1, 1];
  }

  base(i, sp) {
    return { id: this.nextId++, i, cx: sp[0], cy: sp[1], mv: null, dir: 2, alive: true, deathT: 0, carry: 0, inv: 0, sh: 0, kick: false, remote: 0, pierce: 0, ghost: 0, magnet: 0, slow: 0, rev: 0, shortf: 0, frozen: 0, stun: 0, lock: 0, tp: null, tpCool: 0, slide: false, imm: new Set(), flying: false, human: -1, ai: false, hp: 1, hpMax: 1, bt: 0, think: 0 };
  }
  makeHuman(i, spec, sp) {
    const hero = spec.hero, p = this.base(i, sp);
    Object.assign(p, {
      human: i, type: 'hero', name: i ? 'P2' : 'P1', model: hero.model, hero: hero.id, hover: hero.hover, color: spec.aura || hero.color, tint: spec.tint || null, scale: 1,
      spd: BASE.spd + hero.spd, maxB: BASE.bombs + hero.bomb, range: BASE.range + hero.range + (this.daily && this.daily.mod === 'blast' ? 2 : 0),
      sh: hero.shield, fuse: hero.fuse, kick: hero.kick, remote: hero.remote || 0, coinBonus: hero.coin || 0
    });
    hero.immune.forEach(x => p.imm.add(x));
    if (hero.hover) { p.imm.add('sand'); p.imm.add('poison'); }
    return p;
  }
  makeEnemy(type, sp, extra = {}) {
    const ET = ENEMY_TYPES[type] || ENEMY_TYPES.chaser, p = this.base(0, sp);
    const models = ET.models, fast = this.daily && this.daily.mod === 'fast' ? 1.15 : 1;
    Object.assign(p, {
      ai: true, type, etype: ET, name: ET.name, model: models[Math.floor(this.rng() * models.length)], color: ET.color, scale: 1,
      spd: (extra.spd || this.def.spd) * ET.spd * this.diff.spd * fast, maxB: ET.bombs, range: type === 'trapper' ? 3 : 2, fuse: 0, flying: !!ET.flying
    });
    p.iq = Math.max(0.2, Math.min(1, [0.4, 0.55, 0.7, 0.8, 0.9, 1, 1][this.worldIdx] * this.diff.iq)); // how well it avoids blasts
    if (this.mission === 'survival') { p.spd = Math.min(5.4, 3.0 + this.wave * 0.18) * ET.spd * this.diff.spd; p.iq = Math.min(1, 0.5 + this.wave * 0.06) * this.diff.iq > 1 ? 1 : Math.min(1, 0.5 + this.wave * 0.06) * this.diff.iq; }
    this.emit('spawn', { x: sp[0], y: sp[1], c: ET.color });
    return p;
  }
  makeRival(i, sp) {
    const p = this.base(i, sp), hs = this.cfg.rivals || [];
    const hero = hs[i - 1] || { model: 'Panda', color: '#ff5d73', id: 'panda' };
    Object.assign(p, { ai: true, type: 'rival', etype: null, name: 'Bot ' + i, model: hero.model, color: hero.color, hover: hero.hover, spd: 3.8 * this.diff.spd, maxB: 2, range: 2, scale: 1 });
    return p;
  }
  makeBoss(sp) {
    const B = BOSSES[this.world.id], p = this.base(0, sp);
    Object.assign(p, { ai: true, type: 'boss', boss: B, etype: null, name: B.name, model: B.model, color: B.color, scale: B.scale, hp: B.hp, hpMax: B.hp, iq: 1, spd: (this.def.spd || 3) * 0.8 * this.diff.spd, maxB: 1, range: 3, bt: 2.5, flying: false });
    return p;
  }

  spiral() {
    const o = []; let x0 = 1, y0 = 1, x1 = this.W - 2, y1 = this.H - 2;
    while (x0 <= x1 && y0 <= y1) {
      for (let x = x0; x <= x1; x++) o.push([x, y0]);
      for (let y = y0 + 1; y <= y1; y++) o.push([x1, y]);
      if (y1 > y0) for (let x = x1 - 1; x >= x0; x--) o.push([x, y1]);
      if (x1 > x0) for (let y = y1 - 1; y > y0; y--) o.push([x0, y]);
      x0++; y0++; x1--; y1--;
    }
    return o;
  }

  /* ---------- queries ---------- */
  lc(p) { return p.mv && p.mv.t >= 0.5 ? [p.mv.x, p.mv.y] : [p.cx, p.cy]; }
  pos(p) { return p.mv ? [p.cx + (p.mv.x - p.cx) * p.mv.t, p.cy + (p.mv.y - p.cy) * p.mv.t] : [p.cx, p.cy]; }
  inb(x, y) { return y >= 0 && y < this.H && x >= 0 && x < this.W; }
  bombAt(x, y) { return this.bombs.find(b => b.x === x && b.y === y); }
  ownCount(p) { return this.bombs.filter(b => b.o === p).length; }
  humans() { return this.ps.filter(p => p.human >= 0 && p.alive); }
  enemies() { return this.ps.filter(p => p.ai && p.alive); }
  canEnter(p, x, y) {
    if (!this.inb(x, y)) return false;
    const v = this.grid[y][x];
    if (isSolid(v)) return false;
    if (v === BRICK && !(p.ghost > 0 || p.flying)) return false;
    if (!p.flying && this.bombAt(x, y)) return false;
    if (this.core && this.core.x === x && this.core.y === y) return false;
    return true;
  }
  cellsOf(b) { return blastCells(this.grid, b.x, b.y, b.r, !!b.pierce); }

  /* map: cell index -> seconds until it becomes dangerous (-1 = dangerous right now) */
  refreshHazards() {
    const m = new Map(), W = this.W;
    const put = (x, y, t) => { const k = y * W + x, o = m.get(k); if (o === undefined || t < o) m.set(k, t); };
    for (const b of this.bombs) this.cellsOf(b).forEach(([x, y]) => put(x, y, Math.max(0, b.t)));
    this.flames.forEach(f => put(f.x, f.y, -1));
    for (const t of this.telegraphs) t.cells.forEach(([x, y]) => put(x, y, Math.max(0, t.t)));
    for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) {
      const g = this.gim[y][x];
      if (g && g.t === 'lava') { const s = this.lavaState(g); if (s === 2) put(x, y, -1); else if (s === 1) put(x, y, 0.5); }
      else if (g && g.t === 'gate' && this.grid[y][x] === GATE) put(x, y, -1);
    }
    this.hz = m;
    return m;
  }
  lavaState(g) { const ph = (this.time + (g.ph || 0)) % LAVA_CYCLE; return ph < 3.8 ? 0 : ph < 4.9 ? 1 : 2; }
  gateState(g) { const ph = (this.time + (g.ph || 0)) % GATE_CYCLE; return ph < 4.6 ? 0 : ph < 5.6 ? 1 : 2; }

  /* ---------- bombs ---------- */
  placeBomb(p, opts = {}) {
    if (!p.alive) return false;
    const [x, y] = this.lc(p);
    if (p.remote > 0 && this.ownCount(p) >= p.maxB) { // detonate the oldest remote bomb
      const rb = this.bombs.find(b => b.o === p && b.remote);
      if (rb) { this.explode(rb); return true; }
    }
    if (this.ownCount(p) >= p.maxB || this.bombAt(x, y)) return false;
    if (this.core && this.core.x === x && this.core.y === y) return false;
    const fuse = p.shortf > 0 ? 1.0 : Math.max(1.2, BASE.fuse - (p.fuse || 0));
    this.bombs.push({ id: this.nextId++, x, y, t: opts.t || fuse, r: p.range, o: p, remote: p.remote > 0 && !opts.t, pierce: p.pierce > 0, sl: undefined, st: 0, tk: 0 });
    if (p.human >= 0) this.bombsPlaced++;
    this.emit('place', { x, y, human: p.human >= 0 });
    return true;
  }
  dropBomb(owner, x, y, t, r) {
    if (!this.inb(x, y) || isSolid(this.grid[y][x]) || this.bombAt(x, y)) return false;
    this.bombs.push({ id: this.nextId++, x, y, t, r, o: owner, remote: false, pierce: false, sl: undefined, st: 0, tk: 0 });
    this.emit('place', { x, y, human: false });
    return true;
  }
  explode(b) {
    const i = this.bombs.indexOf(b); if (i < 0) return;
    this.bombs.splice(i, 1);
    this.emit('explode', { x: b.x, y: b.y, r: b.r });
    for (const [x, y] of this.cellsOf(b)) {
      this.flames.push({ x, y, t: 0.45, o: b.o });
      if (this.items[y][x] && this.items[y][x] !== 'C') this.items[y][x] = null;
      if (this.core && this.core.x === x && this.core.y === y && b.o && b.o.ai) this.hurtCore(1);
      if (this.grid[y][x] === BRICK) this.breakBrick(x, y, b.o);
      const o = this.bombs.find(q => q.x === x && q.y === y);
      if (o) this.explode(o);
    }
  }
  breakBrick(x, y, owner) {
    this.grid[y][x] = 0;
    this.emit('brick', { x, y });
    this.bricksBroken++;
    if (owner && owner.human >= 0) { this.score += 10; this.stats.bricks++; this.note(x, y, '+10', '#ffd23d'); }
    if (x === this.door.x && y === this.door.y && !this.door.shown) { this.door.shown = true; this.emit('door', { x, y }); this.note(x, y, 'EXIT FOUND!', '#7dffb0'); }
    if (this.rng() < this.dropP) this.items[y][x] = this.pickItem();
  }
  pickItem() {
    let tot = 0; const pool = [];
    for (const k of ITEM_KEYS) {
      const it = ITEMS[k];
      if (it.bad && this.worldIdx < 1) continue;
      if (k === 'L' && this.mode === 'survival') continue;
      pool.push([k, it.w]); tot += it.w;
    }
    let r = this.rng() * tot;
    for (const [k, w] of pool) { if ((r -= w) <= 0) return k; }
    return 'B';
  }

  /* ---------- damage ---------- */
  hurtCore(n) {
    if (!this.core || this.core.cd > 0) return;
    this.core.hp = Math.max(0, this.core.hp - n); this.core.cd = 0.8;
    this.emit('core', { x: this.core.x, y: this.core.y }); this.note(this.core.x, this.core.y, 'Core hit!', '#ff8f8f');
  }
  hit(p, by, why) {
    if (!p.alive || p.inv > 0) return;
    if (p.human >= 0) this.took = true;
    if (p.sh > 0) { p.sh--; p.inv = 1.5; this.emit('shield', { x: p.cx, y: p.cy, human: p.human >= 0 }); if (p.human >= 0) this.note(p.cx, p.cy, 'Shield!', '#d9b3ff'); return; }
    if (p.hp > 1) { p.hp--; p.inv = 1.8; this.emit('bosshit', { x: p.cx, y: p.cy, id: p.id }); this.note(p.cx, p.cy, 'HIT!', '#ffd23d'); this.score += (by && by.human >= 0) ? 100 : 0; return; }
    this.kill(p, by);
  }
  kill(p, by) {
    if (!p.alive) return;
    p.alive = false; p.deathT = 0; p.cause = by === p ? 'self' : by ? (by.ai ? 'enemy:' + by.type : 'player') : 'hazard';
    this.emit('kill', { x: p.cx, y: p.cy, c: p.color, human: p.human >= 0, boss: !!p.boss });
    if (p.human < 0 && by && by.human >= 0) {
      this.kills++; this.stats.kills++;
      if (p.boss) { this.score += 500; this.stats.bossKill = true; this.note(p.cx, p.cy, 'BOSS +500', '#ffd23d'); }
      this.combo = this.time - this.lastKill < 4 ? this.combo + 1 : 1; this.lastKill = this.time;
      this.stats.maxCombo = Math.max(this.stats.maxCombo, this.combo);
      const v = 100 * this.combo; this.score += v;
      this.note(p.cx, p.cy, '+' + v + (this.combo > 1 ? ' x' + this.combo : ''), '#ff8f8f');
    }
  }

  /* ---------- items ---------- */
  apply(p, k) {
    const ai = p.ai;
    switch (k) {
      case 'B': p.maxB = Math.min(6, p.maxB + 1); break;
      case 'F': p.range = Math.min(8, p.range + 1); break;
      case 'S': p.spd = Math.min(ai ? 5.4 : 6.6, p.spd + 0.5); break;
      case 'H': p.sh = Math.min(3, p.sh + 1); break;
      case 'K': p.kick = true; break;
      case 'R': p.remote = ITEMS.R.dur; break;
      case 'P': p.pierce = ITEMS.P.dur; break;
      case 'G': p.ghost = ITEMS.G.dur; break;
      case 'M': p.magnet = ITEMS.M.dur; break;
      case 'X': p.slow = ITEMS.X.dur; break;
      case 'V': p.rev = ITEMS.V.dur; break;
      case 'U': p.shortf = ITEMS.U.dur; break;
      case 'L': this.livesGain++; break;
      case 'C': { const g = Math.round(10 * (1 + (p.coinBonus || 0) / 100)); this.coinGot += g; this.coinPickCount = (this.coinPickCount || 0) + 1; this.stats.coinPick++; this.score += 25; break; }
      case 'Z': for (const e of this.ps) if (e.alive && e !== p && (e.ai)) e.frozen = 5; this.emit('freeze', { x: p.cx, y: p.cy }); break;
      case 'N': this.rain(p); break;
      default: break;
    }
  }
  rain(p) {
    const targets = this.ps.filter(q => q.alive && q !== p && (q.ai || this.mode === 'battle'));
    let n = 0, guard = 0;
    while (n < 6 && guard++ < 60) {
      const t = targets.length ? targets[Math.floor(this.rng() * targets.length)] : p;
      const x = t.cx + Math.floor(this.rng() * 5) - 2, y = t.cy + Math.floor(this.rng() * 5) - 2;
      if (Math.abs(x - p.cx) + Math.abs(y - p.cy) < 2) continue;
      if (this.dropBomb(p, x, y, 1.4 + n * 0.12, 2)) n++;
    }
    this.emit('rain', { x: p.cx, y: p.cy });
  }
  grab(p) {
    const [x, y] = this.lc(p), it = this.items[y] && this.items[y][x];
    if (!it) return;
    if (p.ai && !(p.type === 'bomber' || p.type === 'trapper' || p.type === 'rival')) return;
    if (p.ai && ITEMS[it].bad) return;
    this.items[y][x] = null;
    this.apply(p, it);
    this.emit('item', { x, y, it, human: p.human >= 0 });
    if (p.human >= 0) {
      if (it !== 'C') { this.score += 20; this.stats.items++; }
      this.note(x, y, it === 'C' ? '+' + Math.round(10 * (1 + (p.coinBonus || 0) / 100)) + ' coins' : ITEMS[it].name, ITEMS[it].bad ? '#ff9d9d' : '#7dffb0');
    }
  }
  magnet(p, dt) {
    p.magT = (p.magT || 0) - dt; if (p.magT > 0) return; p.magT = 0.14;
    const [px, py] = this.lc(p);
    for (let y = py - 4; y <= py + 4; y++) for (let x = px - 4; x <= px + 4; x++) {
      if (!this.inb(x, y) || !this.items[y][x] || (x === px && y === py)) continue;
      if (Math.abs(x - px) + Math.abs(y - py) > 5) continue;
      const dx = Math.sign(px - x), dy = Math.sign(py - y);
      const nx = Math.abs(px - x) >= Math.abs(py - y) ? x + dx : x, ny = Math.abs(px - x) >= Math.abs(py - y) ? y : y + dy;
      if (!this.inb(nx, ny) || this.grid[ny][nx] !== 0 || this.items[ny][nx] || this.bombAt(nx, ny)) continue;
      this.items[ny][nx] = this.items[y][x]; this.items[y][x] = null;
    }
  }

  /* ---------- movement ---------- */
  speedOf(p) {
    if (p.frozen > 0 || p.stun > 0 || p.lock > 0) return 0;
    let s = p.spd;
    if (p.slow > 0) s *= 0.6;
    if (p.dash) s *= 2.3;
    if (p.rush) s *= 2.2;
    return s;
  }
  stepFactor(p, x, y) {
    const g = this.gim[y][x];
    if (!g || p.flying) return g && g.t === 'current' ? 1.15 : 1;
    if (g.t === 'sand' && !p.imm.has('sand')) return 0.55;
    if (g.t === 'poison' && !p.imm.has('poison')) return 0.7;
    if (g.t === 'current') return 1.2;
    return 1;
  }
  tryMove(p, d, carry) {
    p.dir = d;
    const nx = p.cx + DIRS[d][0], ny = p.cy + DIRS[d][1];
    if (this.canEnter(p, nx, ny)) { p.mv = { x: nx, y: ny, t: carry || 0, f: this.stepFactor(p, nx, ny) }; if (p.human >= 0) this.steps++; return true; }
    if (p.kick && p.human >= 0) {
      const b = this.bombAt(nx, ny);
      if (b && b.sl === undefined && this.canBombGo(b, nx + DIRS[d][0], ny + DIRS[d][1])) { b.sl = d; b.st = 0; this.emit('kick', { x: nx, y: ny }); }
    }
    return false;
  }
  canBombGo(b, x, y) {
    if (!this.inb(x, y) || isSolid(this.grid[y][x]) || this.grid[y][x] === BRICK || this.bombAt(x, y)) return false;
    if (this.core && this.core.x === x && this.core.y === y) return false;
    return !this.ps.some(q => q.alive && !q.flying && this.lc(q)[0] === x && this.lc(q)[1] === y);
  }
  arrive(p) {
    p.cx = p.mv.x; p.cy = p.mv.y; p.mv = null;
    const g = this.gim[p.cy][p.cx];
    p.slide = false; p.convD = -1;
    if (g) {
      if (g.t === 'ice' && !p.imm.has('ice') && !p.flying) { p.slide = true; if (p.human >= 0) this.stats.slides++; }
      else if (g.t === 'current' && !p.flying) p.convD = g.d;
      else if (g.t === 'tele' && !p.tpCool && !p.flying) { p.tp = g.to; p.lock = 0.3; this.emit('tele_in', { x: p.cx, y: p.cy }); }
      else if (g.t === 'poison' && !p.imm.has('poison') && !p.flying && p.human >= 0) { if (!(p.rev > 0)) this.note(p.cx, p.cy, 'Poisoned!', '#b6ff6a'); p.rev = Math.max(p.rev, 4); }
    }
    this.grab(p);
  }

  inputDir(p) {
    const h = this.held[p.human];
    if (!h || !h.length) return -1;
    const d = h[h.length - 1];
    return p.rev > 0 ? (d + 2) % 4 : d;
  }

  /* ---------- main update ---------- */
  update(dt) {
    if (this.result && !this.endT) return;
    this.time += dt; this.an += dt;
    for (const p of this.ps) {
      for (const k of ['inv', 'frozen', 'stun', 'lock', 'tpCool', 'slow', 'rev', 'shortf', 'ghost', 'magnet', 'pierce', 'remote']) if (p[k] > 0) p[k] = Math.max(0, p[k] - dt);
      if (!p.alive) p.deathT += dt;
    }
    if (this.core && this.core.cd > 0) this.core.cd -= dt;
    this.updateGates();
    this.refreshHazards();

    const passive = this.tutorial;
    for (const p of this.ps) {
      if (!p.alive) continue;
      if (p.tp && p.lock <= 0) { // finish teleport
        const [tx, ty] = p.tp; p.tp = null;
        if (this.inb(tx, ty) && !this.bombAt(tx, ty) && !this.ps.some(q => q.alive && q !== p && q.cx === tx && q.cy === ty)) {
          this.emit('tele_out', { x: tx, y: ty });
          p.cx = tx; p.cy = ty; p.mv = null; p.tpCool = 1.2; if (p.human >= 0) this.stats.teleUses++;
        }
      }
      if (p.mv) {
        const s = this.speedOf(p);
        p.mv.t += dt * s * p.mv.f;
        if (p.mv.t >= 1) { p.carry = Math.min(0.5, p.mv.t - 1); this.arrive(p); } else if (s === 0) p.carry = 0;
      }
      if (!p.mv && p.lock <= 0) {
        let d = -1;
        const human = p.human >= 0;
        if (p.slide) {
          if (this.canEnter(p, p.cx + DIRS[p.dir][0], p.cy + DIRS[p.dir][1])) d = p.dir; else p.slide = false;
        }
        if (d < 0) {
          if (human) d = this.inputDir(p);
          else if (!(passive && p.ai && !p.boss) && p.frozen <= 0 && p.stun <= 0) { p.think -= dt; if (p.think <= 0) { d = think(this, p); if (d === -1) p.think = this.diff.think * 0.5; } }
          if (d < 0 && p.convD >= 0 && p.convD !== undefined && this.canEnter(p, p.cx + DIRS[p.convD][0], p.cy + DIRS[p.convD][1])) d = p.convD;
        }
        if (d >= 0 && this.speedOf(p) > 0) this.tryMove(p, d, human ? p.carry : 0);
        else if (d >= 0) p.dir = d;
        p.carry = 0;
      }
      if (p.magnet > 0) this.magnet(p, dt);
      if (p.human < 0 && p.boss) this.bossThink(p, dt);
    }
    for (let i = 0; i < 2; i++) {
      while (this.bombReq[i] > 0) { this.bombReq[i]--; const p = this.ps.find(q => q.human === i); if (p && p.alive) this.placeBomb(p); }
    }
    // sliding (kicked) bombs
    for (const b of this.bombs) {
      if (b.sl === undefined) continue;
      b.st += dt;
      if (b.st >= 0.07) { b.st = 0; const nx = b.x + DIRS[b.sl][0], ny = b.y + DIRS[b.sl][1]; if (this.canBombGo(b, nx, ny)) { b.x = nx; b.y = ny; } else b.sl = undefined; }
    }
    for (const b of this.bombs.slice()) {
      if (b.remote && b.o && b.o.remote <= 0) b.remote = false;
      if (!b.remote) b.t -= dt;
      else b.t = Math.max(b.t, 1.5);
      b.tk -= dt; if (b.t < 1 && b.tk <= 0 && !b.remote) { b.tk = 0.2; this.emit('tick', { x: b.x, y: b.y }); }
      if (b.t <= 0) this.explode(b);
    }
    this.flames = this.flames.filter(f => (f.t -= dt) > 0);
    this.updateTelegraphs(dt);

    for (const p of this.ps) {
      if (!p.alive) continue;
      const [x, y] = this.lc(p);
      const f = this.flames.find(q => q.x === x && q.y === y);
      if (f) { this.hit(p, f.o); }
      const g = this.gim[y][x];
      if (g && g.t === 'lava' && this.lavaState(g) === 2 && !p.flying && !p.imm.has('lava') && !p.hover) this.hit(p, null);
      if (g && g.t === 'gate' && this.grid[y][x] === GATE) this.kill(p, null);
    }
    // contact damage from enemies
    if (!this.tutorial) {
      const hs = this.mode === 'battle' ? this.ps.filter(q => q.alive) : this.humans();
      for (const e of this.ps) {
        if (!e.alive || !e.ai || e.type === 'rival' || (e.etype && !e.etype.touch) || e.frozen > 0) continue;
        const [ex, ey] = this.pos(e);
        for (const h of this.humans()) {
          const [hx, hy] = this.pos(h);
          if (Math.abs(ex - hx) < 0.55 && Math.abs(ey - hy) < 0.55) this.hit(h, e, 'touch');
        }
        if (this.core && Math.abs(ex - this.core.x) + Math.abs(ey - this.core.y) < 1.3) this.hurtCore(1);
      }
      void hs;
    }
    this.pump(dt);
    this.missionTick(dt);
  }

  updateGates() {
    for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) {
      const g = this.gim[y][x];
      if (!g || g.t !== 'gate') continue;
      const s = this.gateState(g);
      if (s === 2 && this.grid[y][x] === 0) {
        const occ = this.ps.some(p => p.alive && !p.flying && ((p.cx === x && p.cy === y) || (p.mv && p.mv.x === x && p.mv.y === y))) || this.bombAt(x, y);
        if (!occ) { this.grid[y][x] = GATE; this.items[y][x] = null; this.emit('gate', { x, y, closed: true }); }
      } else if (s !== 2 && this.grid[y][x] === GATE) { this.grid[y][x] = 0; this.emit('gate', { x, y, closed: false }); }
    }
  }

  /* ---------- boss ---------- */
  bossThink(b, dt) {
    if (this.tutorial) return;
    b.bt -= dt;
    if (b.rushT > 0) { b.rushT -= dt; if (b.rushT <= 0) { b.rush = false; b.stun = 1.2; } }
    if (b.bt > 0) return;
    const prog = 1 - b.hp / b.hpMax;
    b.bt = Math.max(2.2, 5.0 - prog * 2.2);
    const t = this.humans().sort((a, c) => (Math.abs(a.cx - b.cx) + Math.abs(a.cy - b.cy)) - (Math.abs(c.cx - b.cx) + Math.abs(c.cy - b.cy)))[0];
    if (!t) return;
    const pat = b.boss.pattern;
    this.emit('boss_attack', { x: b.cx, y: b.cy, pat });
    this.note(b.cx, b.cy, pat === 'charge' ? 'CHARGE!' : 'BOSS ATTACK!', '#ff5d73');
    const freeCell = (x, y) => this.inb(x, y) && this.grid[y][x] === 0 && !this.bombAt(x, y) && !(this.core && this.core.x === x && this.core.y === y);
    if (pat === 'lob' || (pat === 'summon' && this.enemies().length > 3)) {
      const c = [];
      for (let y = 1; y < this.H - 1; y++) for (let x = 1; x < this.W - 1; x++) if (freeCell(x, y) && Math.abs(x - t.cx) + Math.abs(y - t.cy) <= 3) c.push([x, y]);
      c.sort(() => this.rng() - 0.5);
      c.slice(0, 3 + (prog > 0.5 ? 1 : 0)).forEach(([x, y]) => this.dropBomb(b, x, y, 1.7, 2));
    } else if (pat === 'charge') {
      b.rush = true; b.rushT = 2.0; b.bt += 1.5;
    } else if (pat === 'ring') {
      let n = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === 2 && freeCell(b.cx + dx, b.cy + dy) && n < 8) { this.dropBomb(b, b.cx + dx, b.cy + dy, 2.0, 2); n++; }
    } else if (pat === 'beam') {
      const cells = blastCells(this.grid, b.cx, b.cy, 12, false).filter(([x, y]) => !(x === b.cx && y === b.cy));
      this.telegraphs.push({ cells, t: 1.2, kind: 'beam', o: b });
    } else if (pat === 'summon') {
      for (let i = 0; i < 2; i++) { const sp = this.spawnSpot(null); this.ps.push(this.makeEnemy(i ? 'chaser' : 'coward', sp)); }
    } else if (pat === 'teleport') {
      const c = [];
      for (let y = 1; y < this.H - 1; y++) for (let x = 1; x < this.W - 1; x++) { const d = Math.abs(x - t.cx) + Math.abs(y - t.cy); if (freeCell(x, y) && d >= 3 && d <= 6 && !this.gim[y][x]) c.push([x, y]); }
      if (c.length) { const [x, y] = c[Math.floor(this.rng() * c.length)]; this.emit('tele_out', { x: b.cx, y: b.cy }); b.cx = x; b.cy = y; b.mv = null; this.emit('tele_out', { x, y }); }
      const c2 = [];
      for (let yy = 1; yy < this.H - 1; yy++) for (let xx = 1; xx < this.W - 1; xx++) if (freeCell(xx, yy) && Math.abs(xx - t.cx) + Math.abs(yy - t.cy) <= 2) c2.push([xx, yy]);
      c2.sort(() => this.rng() - 0.5).slice(0, 3).forEach(([x, y]) => this.dropBomb(b, x, y, 1.6, 2));
    } else if (pat === 'rain') {
      let n = 0, g = 0;
      while (n < 7 && g++ < 80) { const x = 1 + Math.floor(this.rng() * (this.W - 2)), y = 1 + Math.floor(this.rng() * (this.H - 2)); if (freeCell(x, y) && this.dropBomb(b, x, y, 1.8 + n * 0.1, 1)) n++; }
    }
  }
  updateTelegraphs(dt) {
    for (const t of this.telegraphs) {
      t.t -= dt;
      if (t.t <= 0) {
        t.done = true;
        if (t.kind === 'beam') for (const [x, y] of t.cells) this.flames.push({ x, y, t: 0.7, o: t.o });
        this.emit('beam', { x: t.o.cx, y: t.o.cy });
      }
    }
    this.telegraphs = this.telegraphs.filter(t => !t.done);
  }

  /* ---------- arena shrink, waves, missions ---------- */
  closeNext() {
    while (this.shrinkIdx < this.shrinkList.length) {
      const [x, y] = this.shrinkList[this.shrinkIdx++];
      if (isSolid(this.grid[y][x]) || (x === this.door.x && y === this.door.y) || (this.core && this.core.x === x && this.core.y === y)) continue;
      this.grid[y][x] = CLOSED; this.items[y][x] = null; this.gim[y][x] = null;
      this.bombs = this.bombs.filter(b => !(b.x === x && b.y === y));
      this.emit('shrink', { x, y });
      for (const p of this.ps) if (p.alive && ((p.cx === x && p.cy === y) || (p.mv && p.mv.x === x && p.mv.y === y))) this.kill(p, null);
      break;
    }
  }
  pump(dt) {
    if (this.shrinkOn && this.time > this.def.shr) {
      if (!this.shrinkWarned) { this.shrinkWarned = true; this.emit('alarm', {}); this.note((this.W - 1) / 2, (this.H - 1) / 2, 'ARENA SHRINKING!', '#ff9d9d'); }
      this.shrinkT -= dt; if (this.shrinkT <= 0) { this.closeNext(); this.shrinkT = 0.6; }
    }
    if (this.mission === 'survival' || this.mission === 'survive' || this.mission === 'defend') {
      this.waveT -= dt;
      const alive = this.enemies().length;
      const cap = this.mission === 'survival' ? Math.min(7, 2 + Math.floor(this.wave / 2)) : this.def.n + 2;
      if (this.waveT <= 0) {
        this.waveT = this.mission === 'survival' ? 10 : 13;
        if (this.mission === 'survival' && alive === 0) { this.wave++; this.emit('wave', { wave: this.wave }); this.note((this.W - 1) / 2, 3, 'WAVE ' + this.wave, '#ffd23d'); }
        const types = this.mission === 'survival' ? ['chaser', 'coward', 'flyer', 'trapper', 'charger', 'bomber'].slice(0, Math.min(6, 2 + Math.floor(this.wave / 2))) : this.def.types;
        for (let i = 0; i < 2 && this.enemies().length < cap; i++) this.ps.push(this.makeEnemy(types[Math.floor(this.rng() * types.length)], this.spawnSpot(null)));
      }
      if (this.mission === 'survival' && alive === 0 && this.waveT > 1.2) this.waveT = 1.2;
    }
  }
  missionTick(dt) {
    if (this.result) { if (this.endT > 0) { this.endT -= dt; if (this.endT <= 0) { this.endT = 0; this.done = true; } } return; }
    const hum = this.humans(), en = this.enemies();
    const fin = (res, reason) => { this.result = res; this.reason = reason || ''; this.endT = 1.3; this.emit(res === 'win' ? 'win' : 'lose', {}); };
    if (!hum.length) { fin(this.mode === 'battle' && !this.ps.some(p => p.alive) ? 'draw' : 'lose', 'dead'); return; }
    if (this.core && this.core.hp <= 0) { fin('lose', 'core'); return; }
    const m = this.mission;
    if (m === 'clear' || m === 'timed') {
      if (!en.length && !this.door.shown && this.door.x >= 0) { this.door.shown = true; if (this.grid[this.door.y][this.door.x] === BRICK) this.breakBrick(this.door.x, this.door.y, null); this.emit('door', { x: this.door.x, y: this.door.y }); this.note(this.door.x, this.door.y, 'EXIT OPEN!', '#7dffb0'); }
      if (!en.length && this.door.shown && hum.some(p => this.lc(p)[0] === this.door.x && this.lc(p)[1] === this.door.y)) { this.win(); return; }
      if (m === 'timed' && this.time >= this.def.limit) fin('lose', 'time');
    } else if (m === 'coins') {
      if (this.coinGot >= this.coinGoal * 10 || (this.coinPickCount || 0) >= this.coinGoal) { this.win(); return; }
      if (this.def.limit && this.time >= this.def.limit) fin('lose', 'time');
    } else if (m === 'survive' || m === 'defend') {
      if (this.time >= this.def.limit) this.win();
    } else if (m === 'battle') {
      if (!en.length) this.win();
    }
  }
  win() {
    this.result = 'win'; this.endT = 1.3;
    this.score += 500 + Math.max(0, Math.round(150 - this.time));
    this.emit('win', {});
  }
  timeLeft() { return this.def.limit ? Math.max(0, this.def.limit - this.time) : 0; }
}
