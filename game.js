(() => {
const W = 13, H = 11, T = 48, CW = W * T, CH = H * T;
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const COLS = ['#3da5ff', '#ff5d73', '#44d17a', '#ffc83d'];
const SP0 = [[1, 1], [W - 2, 1], [1, H - 2], [W - 2, H - 2]];
let SP = SP0, thI = 0;

/* 16 Classic Bomber Stages across 4 Worlds with unique layouts, armored crates (2-hit), ice tiles, and 4 bosses */
const STAGES = [
  // WORLD 1: EMERALD MEADOWS
  { n: 'Classic Grid',    w: 'World 1: Meadows', bots: 1, spd: 2.8, dens: .56, shr: 60, th: 0, lay: 0, arm: 0,   ice: 0 },
  { n: 'Garden Ruins',    w: 'World 1: Meadows', bots: 2, spd: 3.1, dens: .64, shr: 52, th: 7, lay: 1, arm: .12, ice: 0 },
  { n: 'Fortress Ring',   w: 'World 1: Meadows', bots: 3, spd: 3.3, dens: .68, shr: 46, th: 1, lay: 6, arm: .18, ice: 0 },
  { n: 'Boss: Cyclops',   w: 'World 1: Meadows', bots: 2, spd: 3.6, dens: .58, shr: 42, th: 0, lay: 7, arm: .20, ice: 0, boss: 1, bName: 'CYCLOPS' },

  // WORLD 2: FROSTBITE CITADEL
  { n: 'Frozen Pillars',  w: 'World 2: Glacier', bots: 3, spd: 3.7, dens: .66, shr: 40, th: 2, lay: 2, arm: .15, ice: .25 },
  { n: 'Slippery Cross',  w: 'World 2: Glacier', bots: 3, spd: 3.9, dens: .70, shr: 36, th: 8, lay: 3, arm: .20, ice: .35 },
  { n: 'Crystal Vault',   w: 'World 2: Glacier', bots: 3, spd: 4.1, dens: .74, shr: 34, th: 2, lay: 5, arm: .25, ice: .30 },
  { n: 'Boss: Cthulhu',   w: 'World 2: Glacier', bots: 2, spd: 4.3, dens: .60, shr: 32, th: 8, lay: 1, arm: .22, ice: .25, boss: 2, bName: 'CTHULHU' },

  // WORLD 3: VOLCANIC FORGE
  { n: 'Magma Lanes',     w: 'World 3: Inferno', bots: 3, spd: 4.3, dens: .74, shr: 30, th: 3, lay: 4, arm: .28, ice: 0 },
  { n: 'Obsidian Bunker', w: 'World 3: Inferno', bots: 3, spd: 4.5, dens: .78, shr: 28, th: 9, lay: 6, arm: .34, ice: 0 },
  { n: 'Cinder Spiral',   w: 'World 3: Inferno', bots: 3, spd: 4.7, dens: .80, shr: 26, th: 11, lay: 7, arm: .36, ice: 0 },
  { n: 'Boss: Infernal',  w: 'World 3: Inferno', bots: 2, spd: 4.8, dens: .64, shr: 25, th: 3, lay: 0, arm: .30, ice: 0, boss: 3, bName: 'DEMON LORD' },

  // WORLD 4: NEON CYBER CORE
  { n: 'Cyber Matrix',    w: 'World 4: Core',    bots: 3, spd: 4.9, dens: .78, shr: 24, th: 6, lay: 2, arm: .35, ice: .20 },
  { n: 'Toxic Reactor',   w: 'World 4: Core',    bots: 3, spd: 5.1, dens: .82, shr: 22, th: 10, lay: 5, arm: .40, ice: .15 },
  { n: 'Omega Gauntlet',  w: 'World 4: Core',    bots: 3, spd: 5.3, dens: .84, shr: 20, th: 4, lay: 3, arm: .45, ice: .20 },
  { n: 'Final Dragon',    w: 'World 4: Core',    bots: 3, spd: 5.5, dens: .72, shr: 20, th: 6, lay: 7, arm: .35, ice: .15, boss: 4, bName: 'DRAGON KING' }
];

const TH = [
  ['#4a7c3a', '#437234', '#8a8f9c', '#b5bac6', '#c4673a'],
  ['#d9b36a', '#cfa65c', '#a0693a', '#c98d55', '#b5532f'],
  ['#b9dcee', '#a8d0e6', '#5f8fb0', '#9fd0ee', '#7aa6c2'],
  ['#3a1f1f', '#331a1a', '#6b2c2c', '#a04545', '#d2512f'],
  ['#5c5c6e', '#52525f', '#2f2f3a', '#4a4a5c', '#8a6b4a'],
  ['#f6c3dc', '#f2b5d2', '#d86aa5', '#ee9ac8', '#6fb8e8'],
  ['#141a33', '#10152b', '#2d3a73', '#4a5fb5', '#7a4fc4'],
  ['#2f5a2c', '#2a5127', '#5b3d22', '#8a5e36', '#d29a2e'],
  ['#2a6f8f', '#256582', '#1d3f5a', '#3c8fb5', '#e0a458'],
  ['#e6c27a', '#dcb56a', '#8c5a2b', '#b27a43', '#c0482b'],
  ['#2d3b1f', '#27341a', '#4a5a2a', '#7a9a3a', '#b6e03d'],
  ['#6a3a5c', '#5f3353', '#3a1f3a', '#8a4a7a', '#ff8a4a']
];

const CHARS = [
  ['Panda',    '#3da5ff', 0,   'Balanced Hero'],
  ['Penguin',  '#b46cff', 0,   'Agile Bomber'],
  ['Pig',      '#ff8fd1', 0,   'Lucky Finder'],
  ['Chicken',  '#f2f4ff', 0,   'Quick Dasher'],
  ['Mushroom', '#ffc83d', 80,  'Spore Master'],
  ['Yeti',     '#44d17a', 120, 'Frost Titan'],
  ['Deer',     '#ff5d73', 160, 'Forest Scout'],
  ['Crab',     '#29c7ac', 250, 'Shell Guardian']
];
const SKINS = CHARS.map(c => c[1]), PRICE = CHARS.map(c => c[2]);
const NS = STAGES.length;

let mode2 = false, lives = 3, held2 = [], bombReq2 = false, combo = 0, lastK = -9, lvl = 0, unlocked = 1, base = 0, rng = Math.random, daily = false, skin = 0, prevLvl = 0;
const $ = id => document.getElementById(id);
const cv = $('c'), ctx = cv.getContext('2d'), stage = $('stage');

// grid values: 0=floor, 1=solid pillar/wall, 2=brick, 3=shrink block, 4=armored crate (2-hit), 5=ice/boost floor
let grid, items, bombs, flames, ps, parts = [], txts = [], shake = 0, state = 'menu', time = 0, an = 0, score = 0, best = 0, endT = 0, result = '', shrinkList = [], shrinkIdx = 0, shrinkT = 0, held = [], muted = false, bombReq = false, detReq = false;
let pausedFrom = 'play';

try {
  best = +localStorage.getItem('bomber-best') || 0;
  unlocked = Math.min(NS, Math.max(1, +localStorage.getItem('bomber-unlocked') || 1));
  skin = Math.min(SKINS.length - 1, +localStorage.getItem('bomber-skin') || 0);
} catch (e) {}

let coins = 0, own = [0, 1, 2, 3], streak = 1;
try {
  coins = +localStorage.getItem('bomber-coins') || 0;
  own = JSON.parse(localStorage.getItem('bomber-own') || '[0,1,2,3]');
  if (!Array.isArray(own) || !own.length) own = [0, 1, 2, 3];
  if (!own.includes(skin)) skin = own[0] || 0;
} catch (e) {}
const saveEco = () => {
  try {
    localStorage.setItem('bomber-coins', String(coins));
    localStorage.setItem('bomber-own', JSON.stringify(own));
    localStorage.setItem('bomber-skin', String(skin));
  } catch (e) {}
};

let cfg = { mus: .7, sfx: 1, vib: 1, diff: 1, pad: 1, left: 0 };
try { Object.assign(cfg, JSON.parse(localStorage.getItem('bomber-cfg') || '{}')); } catch (e) {}
const saveCfg = () => { try { localStorage.setItem('bomber-cfg', JSON.stringify(cfg)); } catch (e) {} };
const vib = n => { if (cfg.vib && navigator.vibrate) try { navigator.vibrate(n); } catch (e) {} };

let door = { x: -1, y: -1, shown: false };

/* ---------- audio ---------- */
let ac;
function snd(f, d, type, v, slide, m) {
  if (muted) return;
  const k = m ? cfg.mus : cfg.sfx;
  if (!k) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type || 'square';
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(Math.max(.0011, (v || .05) * k), t);
    g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g); g.connect(ac.destination); o.start(); o.stop(t + d);
  } catch (e) {}
}

function noise(d, v, fq, m, sweep) {
  if (muted) return;
  const k = m ? cfg.mus : cfg.sfx;
  if (!k) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const n = Math.max(1,
