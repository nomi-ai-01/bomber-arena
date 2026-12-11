/* Stage layout generator. Pure functions: deterministic for a given (def, salt). */
import { DIRS } from './config.js';

export const WALL = 1, BRICK = 2, CLOSED = 3, GATE = 4;
export const isSolid = v => v === WALL || v === CLOSED || v === GATE;

export function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (x, y, s) => (((x * 73856093) ^ (y * 19349663) ^ (s * 83492791)) >>> 0) % 100;

function brickPattern(pat, x, y, w, h, hh) {
  const sx = Math.min(x, w - 1 - x), sy = Math.min(y, h - 1 - y), m = Math.max(sx, sy);
  switch (pat) {
    case 'lanes': return (sy === 2 || sy === 4 || sy === 6 || sx === 3) && hh < 80;
    case 'rings': return (m === 2 || m === 4 || m === 6) && hh < 82;
    case 'zig': return (sx === 2 || sy === 2 || sx === 5 || sy === 4) && hh < 72;
    case 'diamond': return sx + sy >= 4 && sx + sy <= 8 && hh < 80;
    default: return (x % 2 === 1 && y % 2 === 1) || (x + y) % 4 === 1; // classic
  }
}

function neighbors(x, y) { return DIRS.map(([dx, dy]) => [x + dx, y + dy]); }

/* build the cell grid for a stage definition */
export function buildStage(def, salt = 0, opts = {}) {
  const w = def.w, h = def.h;
  const rng = mulberry(salt * 977 + w * 31 + h * 7 + (def.pat || 'x').length * 13 + (def.world || 0) * 101 + (opts.seedExtra || 0));
  const grid = [], gim = [];
  for (let y = 0; y < h; y++) {
    grid.push(new Array(w).fill(0));
    gim.push(new Array(w).fill(null));
  }
  const cx0 = Math.floor(w / 3), cx1 = w - 1 - cx0, cy0 = Math.floor(h / 3), cy1 = h - 1 - cy0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      let wall = edge || (def.pil !== 'none' && x % 2 === 0 && y % 2 === 0);
      if (!edge && def.shape === 'cross' && (x < cx0 || x > cx1) && (y < cy0 || y > cy1)) wall = true;
      if (!edge && def.shape === 'donut' && x > cx0 + 1 && x < cx1 - 1 && y > cy0 + 1 && y < cy1 - 1) wall = true;
      grid[y][x] = wall ? WALL : 0;
    }
  }

  /* spawns: nearest open cell to each corner (TL, TR, BL, BR) */
  const corners = [[1, 1], [w - 2, 1], [1, h - 2], [w - 2, h - 2]];
  const spawns = corners.map(([cx, cy]) => {
    let best = null, bd = 1e9;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      if (grid[y][x] !== 0) continue;
      const free = neighbors(x, y).filter(([a, b]) => grid[b][a] === 0).length;
      if (free < 2) continue;
      const d = Math.abs(x - cx) + Math.abs(y - cy);
      if (d < bd) { bd = d; best = [x, y]; }
    }
    return best || [cx, cy];
  });
  const nearSpawn = (x, y, r) => spawns.some(([a, b]) => Math.abs(x - a) + Math.abs(y - b) <= r);

  /* bricks */
  const extra = Math.max(0.1, (def.dens - 0.45) * 1.1);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (grid[y][x] !== 0) continue;
    const hh = hash(x, y, salt + 7);
    let v = brickPattern(def.pat, x, y, w, h, hh) || hash(x, y, salt * 3 + 11) < extra * 100;
    if (nearSpawn(x, y, 3)) v = false;
    // keep the central cross a little open for readable routes
    if (x === (w >> 1) && y % 2 === 1) v = false;
    if (v) grid[y][x] = BRICK;
  }

  /* make everything reachable: unreachable open cells become walls */
  const reach = (from) => {
    const seen = new Set([from[1] * w + from[0]]), q = [from];
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      for (const [nx, ny] of neighbors(x, y)) {
        if (!grid[ny] || grid[ny][nx] === undefined || isSolid(grid[ny][nx]) || seen.has(ny * w + nx)) continue;
        seen.add(ny * w + nx); q.push([nx, ny]);
      }
    }
    return seen;
  };
  let seen = reach(spawns[0]);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (!isSolid(grid[y][x]) && !seen.has(y * w + x)) grid[y][x] = WALL;

  /* gimmicks (never on the spawn pockets) */
  const freeCell = (x, y) => grid[y] && grid[y][x] !== undefined && !isSolid(grid[y][x]) && !gim[y][x];
  const candidates = () => {
    const c = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (freeCell(x, y) && !nearSpawn(x, y, 3)) c.push([x, y]);
    return c;
  };
  const pick = arr => arr[Math.floor(rng() * arr.length)];
  const mark = (x, y, o) => { grid[y][x] = grid[y][x] === BRICK ? 0 : grid[y][x]; gim[y][x] = o; };
  const blob = (t, n, extraProps) => {
    let placed = 0, guard = 0;
    while (placed < n && guard++ < 200) {
      const c = candidates(); if (!c.length) break;
      let [x, y] = pick(c);
      const size = 2 + Math.floor(rng() * 3);
      for (let k = 0; k < size && placed < n; k++) {
        if (freeCell(x, y) && !nearSpawn(x, y, 3)) { mark(x, y, { t, ...extraProps(placed) }); placed++; }
        const nb = neighbors(x, y).filter(([a, b]) => freeCell(a, b) && !nearSpawn(a, b, 3));
        if (!nb.length) break;
        [x, y] = pick(nb);
      }
    }
  };
  const segment = (t, len, props) => { // straight run on an odd row/col corridor
    for (let tries = 0; tries < 60; tries++) {
      const horiz = rng() < 0.5;
      const line = 1 + 2 * Math.floor(rng() * ((horiz ? h : w) / 2 - 0.5));
      const start = 1 + Math.floor(rng() * (Math.max(1, (horiz ? w : h) - len - 1)));
      const cells = [];
      for (let k = 0; k < len; k++) cells.push(horiz ? [start + k, line] : [line, start + k]);
      if (cells.every(([x, y]) => grid[y] && grid[y][x] !== undefined && !isSolid(grid[y][x]) && !gim[y][x] && !nearSpawn(x, y, 3))) {
        cells.forEach(([x, y], k) => mark(x, y, { t, ...props(k, horiz) }));
        return true;
      }
    }
    return false;
  };
  for (const g of def.gim || []) {
    if (g.t === 'sand') blob('sand', g.n, () => ({}));
    else if (g.t === 'poison') blob('poison', g.n, () => ({}));
    else if (g.t === 'lava') blob('lava', g.n, i => ({ ph: Math.floor(i / 3) * 1.3 }));
    else if (g.t === 'ice') for (let i = 0; i < g.n; i++) segment('ice', 4 + Math.floor(rng() * 3), () => ({}));
    else if (g.t === 'current') for (let i = 0; i < g.n; i++) { const dirSign = rng() < 0.5 ? 1 : -1; segment('current', 4, (k, horiz) => ({ d: horiz ? (dirSign > 0 ? 1 : 3) : (dirSign > 0 ? 2 : 0) })); }
    else if (g.t === 'tele') {
      for (let i = 0; i < g.n; i++) {
        const c = candidates(); if (c.length < 2) break;
        const a = pick(c);
        const far = c.filter(([x, y]) => Math.abs(x - a[0]) + Math.abs(y - a[1]) >= 7);
        if (!far.length) continue;
        const b = pick(far);
        mark(a[0], a[1], { t: 'tele', id: i, to: [b[0], b[1]] });
        mark(b[0], b[1], { t: 'tele', id: i, to: [a[0], a[1]] });
      }
    } else if (g.t === 'gate') {
      for (let i = 0; i < g.n; i++) { const c = candidates().filter(([x, y]) => x % 2 === 1 || y % 2 === 1); if (!c.length) break; const [x, y] = pick(c); mark(x, y, { t: 'gate', ph: i * 1.5 }); }
    }
  }

  /* core to defend (centre-most open cell) */
  let core = null;
  if (def.mission === 'defend') {
    let bd = 1e9;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      if (isSolid(grid[y][x]) || gim[y][x]) continue;
      const d = Math.abs(x - (w - 1) / 2) + Math.abs(y - (h - 1) / 2);
      if (d < bd) { bd = d; core = { x, y }; }
    }
    if (core) { grid[core.y][core.x] = 0; neighbors(core.x, core.y).forEach(([a, b]) => { if (grid[b][a] === BRICK) grid[b][a] = 0; }); }
  }

  /* coins for the coin mission */
  const coinCells = [];
  if (def.mission === 'coins') {
    const c = candidates().filter(([x, y]) => grid[y][x] === 0 && (!gim[y][x] || gim[y][x].t !== 'lava'));
    for (let i = 0; i < (def.goal || 8) && c.length; i++) coinCells.push(c.splice(Math.floor(rng() * c.length), 1)[0]);
  }

  /* guarantee a healthy number of bricks (gimmicks and carving can remove some) */
  {
    let have = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (grid[y][x] === BRICK) have++;
    const want = Math.round(w * h * 0.17) + (def.boss ? 2 : 0);
    const pool = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      if (grid[y][x] !== 0 || gim[y][x] || nearSpawn(x, y, 3) || x === (w >> 1)) continue;
      if (core && Math.abs(x - core.x) + Math.abs(y - core.y) <= 2) continue;
      if (coinCells.some(([a, b]) => a === x && b === y)) continue;
      pool.push([x, y]);
    }
    while (have < want && pool.length) { const [x, y] = pool.splice(Math.floor(rng() * pool.length), 1)[0]; grid[y][x] = BRICK; have++; }
  }

  /* door: a brick far from the first spawn */
  let door = null;
  if (def.mission === 'clear' || def.mission === 'timed' || def.boss) {
    const dist = new Map([[spawns[0][1] * w + spawns[0][0], 0]]), q = [spawns[0]];
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      for (const [nx, ny] of neighbors(x, y)) {
        const k = ny * w + nx;
        if (!grid[ny] || grid[ny][nx] === undefined || isSolid(grid[ny][nx]) || dist.has(k)) continue;
        dist.set(k, dist.get(y * w + x) + 1); q.push([nx, ny]);
      }
    }
    const bricks = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (grid[y][x] === BRICK && !gim[y][x]) bricks.push([x, y, dist.get(y * w + x) || 0]);
    const far = bricks.filter(b => b[2] >= 6);
    const list = far.length ? far : bricks.sort((a, b) => b[2] - a[2]).slice(0, 3);
    if (list.length) { const d = list[Math.floor(rng() * list.length)]; door = { x: d[0], y: d[1] }; }
    else { // no bricks at all: open cell far away
      let bestK = null, bd = -1;
      dist.forEach((d, k) => { const x = k % w, y = (k / w) | 0; if (d > bd && !gim[y][x] && !nearSpawn(x, y, 2)) { bd = d; bestK = [x, y]; } });
      door = bestK ? { x: bestK[0], y: bestK[1] } : { x: w - 2, y: (h - 1) >> 1 };
    }
  }

  let bricks = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (grid[y][x] === BRICK) bricks++;
  return { w, h, grid, gim, spawns, door, core, coinCells, bricks };
}

/* blast cells of a bomb at (x,y) with range r on a plain grid (used by the escape test and the engine) */
export function blastCells(grid, x, y, r, pierce = false) {
  const out = [[x, y]];
  for (const [dx, dy] of DIRS) {
    for (let k = 1; k <= r; k++) {
      const nx = x + dx * k, ny = y + dy * k;
      if (!grid[ny] || grid[ny][nx] === undefined) break;
      const v = grid[ny][nx];
      if (isSolid(v)) break;
      out.push([nx, ny]);
      if (v === BRICK && !pierce) break;
    }
  }
  return out;
}

/* can a player standing on `spawn` drop a bomb (range r) and still reach safety in time? */
export function escapeOk(layout, spawn, r = 2, steps = 6) {
  const { grid, w } = layout;
  const blast = new Set(blastCells(grid, spawn[0], spawn[1], r).map(([x, y]) => y * w + x));
  const seen = new Set([spawn[1] * w + spawn[0]]);
  let frontier = [spawn];
  for (let d = 0; d < steps; d++) {
    const next = [];
    for (const [x, y] of frontier) {
      for (const [nx, ny] of neighbors(x, y)) {
        if (!grid[ny] || grid[ny][nx] !== 0 || seen.has(ny * w + nx)) continue;
        if (!blast.has(ny * w + nx)) return true;
        seen.add(ny * w + nx); next.push([nx, ny]);
      }
    }
    frontier = next;
  }
  return false;
}

/* full validity report for a built stage (used by the self-test) */
export function validateLayout(def, L) {
  const problems = [];
  const { w, h, grid } = L;
  const seen = new Set([L.spawns[0][1] * w + L.spawns[0][0]]), q = [L.spawns[0]];
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    for (const [nx, ny] of neighbors(x, y)) {
      if (!grid[ny] || grid[ny][nx] === undefined || isSolid(grid[ny][nx]) || seen.has(ny * w + nx)) continue;
      seen.add(ny * w + nx); q.push([nx, ny]);
    }
  }
  let open = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!isSolid(grid[y][x])) open++;
  if (seen.size !== open) problems.push('unreachable open cells ' + seen.size + '/' + open);
  L.spawns.forEach((s, i) => {
    if (!seen.has(s[1] * w + s[0])) problems.push('spawn ' + i + ' unreachable');
    if (!escapeOk(L, s)) problems.push('spawn ' + i + ' has no escape');
  });
  if ((def.mission === 'clear' || def.mission === 'timed' || def.boss) && !L.door) problems.push('no door');
  if (L.door && !seen.has(L.door.y * w + L.door.x)) problems.push('door unreachable');
  if (def.mission === 'defend' && !L.core) problems.push('no core');
  if (def.mission === 'coins' && L.coinCells.length < (def.goal || 8)) problems.push('not enough coin cells');
  if (L.bricks < Math.max(10, Math.round(w * h * 0.1))) problems.push('too few bricks ' + L.bricks);
  return problems;
}
