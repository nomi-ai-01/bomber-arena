/* Enemy / rival AI. Each type returns a direction (0-3) or -1 and may place bombs through the game object. */
import { DIRS } from './config.js';
import { BRICK } from './stages.js';

const rnd = a => a[Math.floor(Math.random() * a.length)];

export function bfs(g, p, { flee = false, goal, spd = 3, maxN = 600 }) {
  const W = g.W, hz = g.hz, q = [[p.cx, p.cy, -1, 0]], seen = new Set([p.cy * W + p.cx]);
  for (let i = 0; i < q.length && i < maxN; i++) {
    const [x, y, f, n] = q[i];
    if (i > 0 && goal(x, y)) return f;
    for (let d = 0; d < 4; d++) {
      const nx = x + DIRS[d][0], ny = y + DIRS[d][1], k = ny * W + nx;
      if (seen.has(k) || !g.canEnter(p, nx, ny)) continue;
      const h = hz.get(k);
      if (h !== undefined) {
        if (!flee) continue;
        if (h < 0 || (n + 1) / spd > h - 0.4) continue;
      }
      seen.add(k); q.push([nx, ny, f < 0 ? d : f, n + 1]);
    }
  }
  return -2;
}

function targets(g, p) {
  if (p.human >= 0) return g.enemies();
  if (p.type === 'rival') return g.ps.filter(q => q.alive && q !== p);
  return g.humans();
}
function nearest(g, p) {
  let best = null, bd = 1e9;
  for (const t of targets(g, p)) { const [x, y] = g.lc(t), d = Math.abs(x - p.cx) + Math.abs(y - p.cy); if (d < bd) { bd = d; best = t; } }
  return best;
}
const safeCell = (g, x, y) => !g.hz.has(y * g.W + x);
function wander(g, p) {
  const opts = [0, 1, 2, 3].filter(d => g.canEnter(p, p.cx + DIRS[d][0], p.cy + DIRS[d][1]) && safeCell(g, p.cx + DIRS[d][0], p.cy + DIRS[d][1]));
  if (!opts.length) return -1;
  // keep going straight when possible (looks more natural)
  if (opts.includes(p.dir) && Math.random() < 0.7) return p.dir;
  return rnd(opts);
}

function chase(g, p, ignoreHz, careless) {
  const t = nearest(g, p);
  if (!t) return wander(g, p);
  const [tx, ty] = g.lc(t), spd = Math.max(1, p.spd);
  let d = bfs(g, p, { goal: (x, y) => x === tx && y === ty, spd, flee: !!careless });
  if (d >= 0) return d;
  if (ignoreHz) { // blocked by hazard: take any step that gets closer
    const opts = [0, 1, 2, 3].filter(k => g.canEnter(p, p.cx + DIRS[k][0], p.cy + DIRS[k][1]));
    opts.sort((a, b) => Math.abs(p.cx + DIRS[a][0] - tx) + Math.abs(p.cy + DIRS[a][1] - ty) - (Math.abs(p.cx + DIRS[b][0] - tx) + Math.abs(p.cy + DIRS[b][1] - ty)));
    if (opts.length) return opts[0];
  }
  return wander(g, p);
}

/* bomb-aware movement used by bombers, trappers, rivals and bosses */
function bomber(g, p, prob, hunt) {
  const hz = g.hz, W = g.W, spd = Math.max(1, p.spd), ts = targets(g, p);
  const targetAt = (x, y) => ts.some(q => { const c = g.lc(q); return c[0] === x && c[1] === y; });
  if (g.ownCount(p) < p.maxB && !g.bombAt(p.cx, p.cy) && Math.random() < prob) {
    const cells = g.cellsOf({ x: p.cx, y: p.cy, r: p.range });
    if (cells.some(([x, y]) => (x !== p.cx || y !== p.cy) && (g.grid[y][x] === BRICK || targetAt(x, y)))) {
      const h2 = new Map(hz);
      cells.forEach(([x, y]) => { const k = y * W + x, o = h2.get(k); h2.set(k, o === undefined ? 2.3 : Math.min(o, 2.3)); });
      const saved = g.hz; g.hz = h2;
      const esc = bfs(g, p, { flee: true, goal: (x, y) => !h2.has(y * W + x), spd });
      g.hz = saved;
      if (esc >= 0) { g.placeBomb(p); return -1; }
    }
  }
  const want = (x, y) => DIRS.some(([dx, dy]) => (g.grid[y + dy] && g.grid[y + dy][x + dx] === BRICK) || (hunt && targetAt(x + dx, y + dy)));
  const d = bfs(g, p, { goal: want, spd });
  if (d >= 0) return d;
  return wander(g, p);
}

function coward(g, p) {
  const t = nearest(g, p);
  if (t) {
    const [tx, ty] = g.lc(t), dist = Math.abs(tx - p.cx) + Math.abs(ty - p.cy);
    if (dist <= 6) {
      let best = -1, bs = dist * 2 + free(g, p, p.cx, p.cy);
      const cur = bs;
      for (let d = 0; d < 4; d++) {
        const nx = p.cx + DIRS[d][0], ny = p.cy + DIRS[d][1];
        if (!g.canEnter(p, nx, ny) || !safeCell(g, nx, ny)) continue;
        const s = (Math.abs(tx - nx) + Math.abs(ty - ny)) * 2 + free(g, p, nx, ny) + Math.random() * 0.8;
        if (s > bs) { bs = s; best = d; }
      }
      if (best < 0 && cur >= 0 && g.ownCount(p) < p.maxB && !g.bombAt(p.cx, p.cy) && Math.random() < 0.5) {
        const cells = g.cellsOf({ x: p.cx, y: p.cy, r: p.range }), h2 = new Map(g.hz);
        cells.forEach(([x, y]) => h2.set(y * g.W + x, 2.3));
        const saved = g.hz; g.hz = h2;
        const esc = bfs(g, p, { flee: true, goal: (x, y) => !h2.has(y * g.W + x), spd: p.spd });
        g.hz = saved;
        if (esc >= 0) g.placeBomb(p);
      }
      return best;
    }
  }
  return bomber(g, p, 0.35, false);
}
function free(g, p, x, y) { let n = 0; for (const [dx, dy] of DIRS) if (g.canEnter(p, x + dx, y + dy)) n++; return n; }

function charger(g, p) {
  if (p.dash) {
    const nx = p.cx + DIRS[p.dir][0], ny = p.cy + DIRS[p.dir][1];
    if (g.canEnter(p, nx, ny) && safeCell(g, nx, ny)) return p.dir;
    p.dash = false; p.stun = 1.3; g.emit('dizzy', { x: p.cx, y: p.cy });
    return -1;
  }
  const t = nearest(g, p);
  if (t) {
    const [tx, ty] = g.lc(t);
    if (tx === p.cx || ty === p.cy) {
      const d = tx === p.cx ? (ty < p.cy ? 0 : 2) : (tx < p.cx ? 3 : 1);
      let x = p.cx, y = p.cy, clear = true, n = 0;
      while ((x !== tx || y !== ty) && n++ < 14) { x += DIRS[d][0]; y += DIRS[d][1]; if (!g.canEnter(p, x, y)) { clear = false; break; } }
      if (clear && n <= 10) { p.dash = true; p.dir = d; g.emit('dash', { x: p.cx, y: p.cy }); return d; }
    }
  }
  return chase(g, p, false);
}

export function think(g, p) {
  if (p.rush) return chase(g, p, true);
  const W = g.W, hz = g.hz, here = p.cy * W + p.cx;
  const careless = p.human < 0 && p.iq != null && Math.random() > p.iq; // low-iq bots sometimes walk into blast lanes
  if (hz.has(here) && !(careless && hz.get(here) > 0.5)) {
    const d = bfs(g, p, { flee: true, goal: (x, y) => !hz.has(y * W + x), spd: Math.max(1, p.spd) });
    if (d >= 0) { p.dash = false; return d; }
    return -1;
  }
  const bp = g.diff.bomb;
  switch (p.type) {
    case 'chaser': case 'flyer': return Math.random() < 0.08 ? wander(g, p) : chase(g, p, false, careless);
    case 'trapper': return bomber(g, p, Math.min(1, bp + 0.25), true);
    case 'coward': return coward(g, p);
    case 'charger': return charger(g, p);
    case 'boss': return bomber(g, p, 0.5, true);
    case 'rival': return bomber(g, p, bp, true);
    default: return bomber(g, p, bp, true);
  }
}

/* Simple autopilot for a human-controlled entity (used by the headless self-test and the demo). */
export function autopilot(g, p) {
  const W = g.W, hz = g.hz, spd = Math.max(1, p.spd);
  if (hz.has(p.cy * W + p.cx)) { const d = bfs(g, p, { flee: true, goal: (x, y) => !hz.has(y * W + x), spd }); return d >= 0 ? d : -1; }
  // evade touching enemies
  let near = null, nd = 99;
  for (const e of g.enemies()) { if (e.etype && !e.etype.touch) continue; const d = Math.abs(e.cx - p.cx) + Math.abs(e.cy - p.cy); if (d < nd) { nd = d; near = e; } }
  if (near && nd <= 2) {
    let best = -1, bs = -1;
    for (let d = 0; d < 4; d++) {
      const nx = p.cx + DIRS[d][0], ny = p.cy + DIRS[d][1];
      if (!g.canEnter(p, nx, ny) || hz.has(ny * W + nx)) continue;
      const sc = Math.abs(nx - near.cx) + Math.abs(ny - near.cy) + free(g, p, nx, ny) * 0.3 + Math.random() * 0.4;
      if (sc > bs) { bs = sc; best = d; }
    }
    if (best >= 0) return best;
  }
  const m = g.mission;
  if ((m === 'clear' || m === 'timed') && g.door.shown && !g.enemies().length) {
    const d = bfs(g, p, { goal: (x, y) => x === g.door.x && y === g.door.y, spd }); if (d >= 0) return d;
  }
  if (m === 'coins') {
    const d = bfs(g, p, { goal: (x, y) => g.items[y][x] === 'C', spd }); if (d >= 0) return d;
  }
  const d = bfs(g, p, { goal: (x, y) => g.items[y][x] && !g.items[y][x].match(/[XVU]/), spd, maxN: 40 });
  if (d >= 0 && Math.random() < 0.5) return d;
  return bomber(g, p, 0.9, true);
}
