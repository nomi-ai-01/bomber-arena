/* Bomber Arena 3D - static game data (no DOM, safe to import from Node tests) */

export const VERSION = '3.0.0';
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // up, right, down, left

/* ---------------- worlds ---------------- */
export const WORLDS = [
  { id: 'grass', name: 'Sunny Meadow', sky: ['#7ec8ff', '#d9f2c4'], floorA: '#6dbb4a', floorB: '#5fae42', wall: '#8f98aa', top: '#c3cad6', brick: '#c4673a', edge: '#4b5d86', accent: '#5be37d', gim: null, props: 'trees', amb: 'pollen', music: 0, blurb: 'Learn the basics in a sunny park.' },
  { id: 'desert', name: 'Dusty Dunes', sky: ['#ffcf8a', '#fff0cc'], floorA: '#e6c47a', floorB: '#d9b567', wall: '#a8794a', top: '#d3a971', brick: '#a8512f', edge: '#7e5230', accent: '#ffb347', gim: 'sand', props: 'cacti', amb: 'dust', music: 1, blurb: 'Quicksand slows you down.' },
  { id: 'ice', name: 'Frost Peaks', sky: ['#a9ddff', '#eaf8ff'], floorA: '#cfeaf5', floorB: '#b9dcec', wall: '#5f8fb0', top: '#a6cfe6', brick: '#6aa5d6', edge: '#3d6a8a', accent: '#6fd6ff', gim: 'ice', props: 'crystals', amb: 'snow', music: 2, blurb: 'Slippery ice: you slide until you hit something.' },
  { id: 'lava', name: 'Magma Forge', sky: ['#2b0b0b', '#7a2512'], floorA: '#6a3e38', floorB: '#5a322d', wall: '#4a4a58', top: '#7a7a8c', brick: '#c0592c', edge: '#1d1820', accent: '#ff6a2e', gim: 'lava', props: 'torches', amb: 'embers', music: 3, blurb: 'Lava tiles heat up on a timer. Watch the glow!' },
  { id: 'ocean', name: 'Pirate Bay', sky: ['#5fc8ff', '#2a86c0'], floorA: '#c9a56a', floorB: '#b8934f', wall: '#6a4a2a', top: '#93703f', brick: '#d09a3e', edge: '#2f5a78', accent: '#38d1d9', gim: 'current', props: 'barrels', amb: 'bubbles', music: 4, blurb: 'Water currents push you along.' },
  { id: 'space', name: 'Neon Orbit', sky: ['#04051a', '#221a6a'], floorA: '#38408c', floorB: '#2e3678', wall: '#5a62b4', top: '#8a92f0', brick: '#a45cf2', edge: '#171a3e', accent: '#ff4fd8', gim: 'tele', props: 'pylons', amb: 'stars', music: 5, blurb: 'Teleporter pairs link far-away tiles.' },
  { id: 'haunt', name: 'Haunted Mire', sky: ['#0f1a14', '#34452f'], floorA: '#506448', floorB: '#445639', wall: '#6c6c80', top: '#9a9aae', brick: '#8f6248', edge: '#1b231b', accent: '#9bff4f', gim: 'poison', props: 'lanterns', amb: 'fireflies', music: 6, blurb: 'Poison puddles reverse your controls.' }
];

/* ---------------- enemy types ---------------- */
export const ENEMY_TYPES = {
  chaser: { name: 'Chaser', icon: 'target', color: '#ff5a5a', spd: 1.0, touch: true, bombs: 0, weak: 'Slow to turn - lure it down a corridor and bomb the line.', models: ['Orc_Enemy', 'Spiky_Blob', 'Cyclops'] },
  trapper: { name: 'Trapper', icon: 'hex', color: '#b46cff', spd: 0.95, touch: true, bombs: 2, weak: 'Drops many bombs - stay out of straight lines and wait for the blasts.', models: ['Skull', 'Cthulhu', 'Goleling'] },
  coward: { name: 'Coward', icon: 'ghost', color: '#ffd23d', spd: 1.1, touch: false, bombs: 1, weak: 'Runs away but is harmless to touch - corner it.', models: ['Green_Blob', 'Alien', 'Bee'] },
  bomber: { name: 'Bomber', icon: 'bomb', color: '#ff9a3d', spd: 1.0, touch: true, bombs: 2, weak: 'Smart bomber - bait its bomb, then punish it.', models: ['Blue_Demon', 'Demon', 'GreenDemon'] },
  flyer: { name: 'Flyer', icon: 'wing', color: '#59d8ff', spd: 1.05, touch: true, bombs: 0, flying: true, weak: 'Flies over bricks. Blast it when it hovers in a lane.', models: ['Ghost', 'Bat', 'Ghost_Skull', 'Dragon'] },
  charger: { name: 'Charger', icon: 'dash', color: '#ff7ad0', spd: 0.9, touch: true, bombs: 0, weak: 'Dashes in straight lines, then gets dizzy against a wall.', models: ['Orc', 'Alien_Tall'] }
};

/* ---------------- bosses (one per world) ---------------- */
export const BOSSES = {
  grass: { name: 'Mushroom King', model: 'Mushroom_King', hp: 3, pattern: 'lob', color: '#ff7a7a', scale: 1.5 },
  desert: { name: 'Cactus Colossus', model: 'Cactoro_Boss', hp: 4, pattern: 'charge', color: '#8bd450', scale: 1.5 },
  ice: { name: 'Frost Yeti', model: 'Yeti_Boss', hp: 4, pattern: 'ring', color: '#9fe4ff', scale: 1.55 },
  lava: { name: 'Magma Dragon', model: 'Dragon_Evolved', hp: 5, pattern: 'beam', color: '#ff7a3a', scale: 1.6 },
  ocean: { name: 'Kraken Fish', model: 'Fish_Boss', hp: 5, pattern: 'summon', color: '#4fd8e0', scale: 1.5 },
  space: { name: 'Alien Overlord', model: 'Alien_Boss', hp: 6, pattern: 'teleport', color: '#ff6ae0', scale: 1.5 },
  haunt: { name: 'Demon Lord', model: 'Demon_Boss', hp: 7, pattern: 'rain', color: '#b0ff5a', scale: 1.6 }
};

/* ---------------- stages (28 = 7 worlds x 4, every 4th is a boss) ----------------
   w,h grid size (odd). shape: rect|cross|donut. pil: pillar style. pat: brick pattern.
   gim: gimmicks [{t,n}]. mission: clear|timed|coins|survive|defend. par: seconds for 3rd star. */
const st = (world, name, o) => ({ world, name, w: 13, h: 11, shape: 'rect', pil: 'grid', pat: 'classic', dens: 0.7, n: 1, types: ['chaser'], spd: 3, shr: 60, mission: 'clear', par: 90, gim: [], ...o });

export const STAGES = [
  // 1 Sunny Meadow
  st(0, 'Sunny Start', { w: 11, h: 9, pat: 'classic', dens: 0.55, n: 1, types: ['chaser'], spd: 2.8, shr: 70, par: 70 }),
  st(0, 'Meadow Maze', { pat: 'lanes', dens: 0.62, n: 2, types: ['chaser', 'coward'], spd: 3.0, shr: 60, mission: 'coins', goal: 8, par: 80 }),
  st(0, 'Garden Gates', { pat: 'rings', dens: 0.66, n: 2, types: ['chaser', 'trapper'], spd: 3.2, shr: 60, mission: 'timed', limit: 100, shr: 0, par: 70, gim: [{ t: 'gate', n: 4 }] }),
  st(0, 'Mushroom King', { pat: 'classic', dens: 0.6, n: 2, types: ['coward', 'chaser'], spd: 3.3, shr: 0, boss: true, par: 110 }),
  // 2 Dusty Dunes
  st(1, 'Dune Run', { pat: 'zig', dens: 0.66, n: 2, types: ['chaser', 'coward'], spd: 3.4, shr: 55, par: 85, gim: [{ t: 'sand', n: 16 }] }),
  st(1, 'Cactus Canyon', { w: 15, h: 11, shape: 'cross', pat: 'lanes', dens: 0.7, n: 3, types: ['chaser', 'charger', 'coward'], spd: 3.5, shr: 55, par: 95, gim: [{ t: 'sand', n: 14 }] }),
  st(1, 'Oasis Defense', { pat: 'diamond', dens: 0.55, n: 3, types: ['chaser', 'flyer'], spd: 3.0, mission: 'defend', limit: 60, shr: 0, par: 60, goalKills: 4, gim: [{ t: 'sand', n: 10 }] }),
  st(1, 'Cactus Colossus', { pat: 'rings', dens: 0.6, n: 2, types: ['charger', 'coward'], spd: 3.6, shr: 0, boss: true, par: 120 }),
  // 3 Frost Peaks
  st(2, 'Slippery Start', { pat: 'classic', dens: 0.68, n: 2, types: ['chaser', 'trapper'], spd: 3.7, shr: 55, par: 85, gim: [{ t: 'ice', n: 4 }] }),
  st(2, 'Frozen Lake', { w: 15, h: 13, shape: 'donut', pat: 'lanes', dens: 0.7, n: 3, types: ['chaser', 'flyer', 'trapper'], spd: 3.8, shr: 50, par: 100, gim: [{ t: 'ice', n: 5 }] }),
  st(2, 'Blizzard Rush', { pat: 'diamond', dens: 0.7, n: 3, types: ['charger', 'chaser'], spd: 3.9, mission: 'timed', limit: 85, shr: 0, par: 60, gim: [{ t: 'ice', n: 4 }] }),
  st(2, 'Frost Yeti', { pat: 'zig', dens: 0.62, n: 2, types: ['trapper', 'flyer'], spd: 4.0, shr: 0, boss: true, par: 130, gim: [{ t: 'ice', n: 3 }] }),
  // 4 Magma Forge
  st(3, 'Ember Road', { pat: 'lanes', dens: 0.72, n: 3, types: ['chaser', 'bomber', 'flyer'], spd: 4.1, shr: 50, par: 100, gim: [{ t: 'lava', n: 12 }] }),
  st(3, 'Forge Floor', { w: 15, h: 13, pat: 'rings', dens: 0.72, n: 3, types: ['bomber', 'trapper', 'charger'], spd: 4.2, shr: 50, par: 115, gim: [{ t: 'lava', n: 14 }] }),
  st(3, 'Molten Coins', { pat: 'zig', dens: 0.62, n: 3, types: ['chaser', 'flyer', 'coward'], spd: 4.2, mission: 'coins', goal: 12, shr: 0, par: 90, gim: [{ t: 'lava', n: 14 }] }),
  st(3, 'Magma Dragon', { pat: 'classic', dens: 0.6, n: 2, types: ['bomber', 'chaser'], spd: 4.3, shr: 0, boss: true, par: 140, gim: [{ t: 'lava', n: 10 }] }),
  // 5 Pirate Bay
  st(4, 'Harbor Drift', { pat: 'classic', dens: 0.7, n: 3, types: ['chaser', 'bomber', 'trapper'], spd: 4.4, shr: 48, par: 100, gim: [{ t: 'current', n: 3 }] }),
  st(4, 'Pirate Deck', { w: 15, h: 11, shape: 'cross', pat: 'lanes', dens: 0.74, n: 3, types: ['bomber', 'flyer', 'charger'], spd: 4.5, shr: 48, par: 110, gim: [{ t: 'current', n: 4 }] }),
  st(4, 'Tide Defense', { pat: 'diamond', dens: 0.55, n: 3, types: ['chaser', 'flyer', 'trapper'], spd: 4.0, mission: 'defend', limit: 70, shr: 0, par: 70, goalKills: 5, gim: [{ t: 'current', n: 2 }] }),
  st(4, 'Kraken Fish', { pat: 'rings', dens: 0.62, n: 2, types: ['coward', 'trapper'], spd: 4.5, shr: 0, boss: true, par: 140, gim: [{ t: 'current', n: 3 }] }),
  // 6 Neon Orbit
  st(5, 'Launch Pad', { pat: 'zig', dens: 0.7, n: 3, types: ['chaser', 'bomber', 'flyer'], spd: 4.6, shr: 45, par: 105, gim: [{ t: 'tele', n: 2 }] }),
  st(5, 'Orbit Ring', { w: 15, h: 13, shape: 'donut', pat: 'rings', dens: 0.72, n: 4, types: ['bomber', 'charger', 'trapper', 'flyer'], spd: 4.7, shr: 45, par: 125, gim: [{ t: 'tele', n: 2 }] }),
  st(5, 'Comet Rush', { pat: 'lanes', dens: 0.64, n: 3, types: ['charger', 'flyer', 'chaser'], spd: 4.8, mission: 'coins', goal: 14, limit: 100, shr: 0, par: 80, gim: [{ t: 'tele', n: 3 }] }),
  st(5, 'Alien Overlord', { pat: 'classic', dens: 0.6, n: 2, types: ['flyer', 'bomber'], spd: 4.8, shr: 0, boss: true, par: 150, gim: [{ t: 'tele', n: 2 }] }),
  // 7 Haunted Mire
  st(6, 'Foggy Gate', { pat: 'classic', dens: 0.74, n: 3, types: ['trapper', 'flyer', 'chaser'], spd: 4.9, shr: 42, par: 110, gim: [{ t: 'poison', n: 14 }, { t: 'gate', n: 4 }] }),
  st(6, 'Crypt Maze', { w: 15, h: 13, pat: 'zig', dens: 0.76, n: 4, types: ['bomber', 'trapper', 'charger', 'flyer'], spd: 5.0, shr: 42, par: 130, gim: [{ t: 'poison', n: 16 }] }),
  st(6, 'Ghost Wave', { pat: 'diamond', dens: 0.58, n: 3, types: ['flyer', 'chaser', 'bomber'], spd: 4.8, mission: 'survive', limit: 75, shr: 0, par: 75, goalKills: 8, gim: [{ t: 'poison', n: 10 }] }),
  st(6, 'Demon Lord', { pat: 'rings', dens: 0.64, n: 3, types: ['bomber', 'flyer', 'trapper'], spd: 5.0, shr: 0, boss: true, par: 170, gim: [{ t: 'poison', n: 8 }, { t: 'gate', n: 4 }] })
];
export const NS = STAGES.length;
export const stageWorld = i => WORLDS[STAGES[i].world];
export const stageInWorld = i => i - STAGES.findIndex(s => s.world === STAGES[i].world);

/* ---------------- heroes ---------------- */
// stats are additive on top of base: spd 4.2, bombs 1, range 2, shield 0, fuse 2.3s
const h = (id, name, model, rar, unlock, o) => ({ id, name, model, rar, unlock, color: '#ffffff', spd: 0, bomb: 0, range: 0, shield: 0, fuse: 0, coin: 0, kick: false, hover: false, immune: [], remote: 0, passive: 'Balanced fighter', ...o });
export const HEROES = [
  h('panda', 'Panda', 'Panda', 'common', { t: 'free' }, { color: '#e8e8ee', passive: 'Balanced fighter' }),
  h('penguin', 'Penguin', 'Penguin', 'common', { t: 'free' }, { color: '#59c8ff', spd: 0.4, passive: 'Slick: +0.4 speed' }),
  h('pig', 'Pig', 'Pig', 'common', { t: 'free' }, { color: '#ff9ab0', coin: 15, passive: 'Lucky snout: +15% coins' }),
  h('chicken', 'Chicken', 'Chicken', 'common', { t: 'free' }, { color: '#ffd23d', fuse: 0.3, passive: 'Hot beak: bombs explode 0.3s sooner' }),
  h('mushroom', 'Mushroom', 'Mushroom', 'common', { t: 'coins', n: 100 }, { color: '#ff7a7a', range: 1, passive: 'Spore blast: +1 blast range' }),
  h('yeti', 'Yeti', 'Yeti', 'common', { t: 'coins', n: 120 }, { color: '#44d17a', shield: 1, passive: 'Thick fur: starts with a shield' }),
  h('deer', 'Deer', 'Deer', 'common', { t: 'coins', n: 120 }, { color: '#ffb36b', spd: 0.7, passive: 'Swift: +0.7 speed' }),
  h('crab', 'Crab', 'Crab', 'common', { t: 'coins', n: 150 }, { color: '#ff5d73', kick: true, passive: 'Strong claws: can kick bombs' }),
  h('cat', 'Cat', 'Cat', 'common', { t: 'coins', n: 150 }, { color: '#ffa94d', spd: 0.5, coin: 10, passive: 'Nimble: +0.5 speed, +10% coins' }),
  h('frog', 'Frog', 'Frog', 'common', { t: 'coins', n: 180 }, { color: '#6ee07a', spd: 0.3, immune: ['sand', 'poison'], passive: 'Swamp skin: ignores sand and poison' }),
  h('bunny', 'Bunny', 'Bunny', 'common', { t: 'coins', n: 180 }, { color: '#ffc2e0', spd: 0.6, passive: 'Hop hop: +0.6 speed' }),
  h('birb', 'Birb', 'Birb', 'common', { t: 'coins', n: 200 }, { color: '#6ab7ff', range: 1, fuse: 0.2, passive: '+1 range, bombs 0.2s sooner' }),
  h('pigeon', 'Pigeon', 'Pigeon', 'common', { t: 'coins', n: 200 }, { color: '#a7b0c8', spd: 0.2, immune: ['ice'], passive: 'Sure-footed: never slides on ice' }),
  h('pinkblob', 'Pink Blob', 'Pink_Blob', 'common', { t: 'coins', n: 220 }, { color: '#ff8ad0', shield: 1, passive: 'Squishy: starts with a shield' }),
  h('ninja', 'Ninja', 'Ninja', 'rare', { t: 'coins', n: 300 }, { color: '#4a4f66', spd: 0.6, fuse: 0.3, passive: '+0.6 speed, bombs 0.3s sooner' }),
  h('wizard', 'Wizard', 'Wizard', 'rare', { t: 'coins', n: 320 }, { color: '#a45cff', range: 1, remote: 12, passive: '+1 range, remote bombs for 12s at start' }),
  h('dino', 'Dino', 'Dino', 'rare', { t: 'coins', n: 350 }, { color: '#7be04a', bomb: 1, passive: 'Big lungs: +1 bomb capacity' }),
  h('cactoro', 'Cactoro', 'Cactoro', 'rare', { t: 'coins', n: 380 }, { color: '#59c26a', shield: 1, immune: ['lava'], passive: 'Thorny: shield + immune to lava' }),
  h('monkroose', 'Monkroose', 'Monkroose', 'rare', { t: 'coins', n: 400 }, { color: '#ffb07a', coin: 30, spd: 0.3, passive: 'Treasure hunter: +30% coins, +0.3 speed' }),
  h('alpaking', 'Alpaking', 'Alpaking', 'epic', { t: 'coins', n: 600 }, { color: '#ffd9a0', hover: true, bomb: 1, spd: 0.5, passive: 'Royal: +1 bomb, +0.5 speed' }),
  h('armabee', 'Armabee', 'Armabee', 'epic', { t: 'stars', n: 20 }, { color: '#ffd23d', hover: true, spd: 0.8, shield: 1, passive: 'Armoured: +0.8 speed and a shield' }),
  h('glub', 'Glub', 'Glub', 'epic', { t: 'coins', n: 700 }, { color: '#6fd3ff', hover: true, range: 1, shield: 1, passive: 'Bubble guard: +1 range, shield' }),
  h('squidle', 'Squidle', 'Squidle', 'epic', { t: 'stars', n: 35 }, { color: '#ff7ab0', hover: true, bomb: 1, range: 1, passive: 'Ink burst: +1 bomb, +1 range' }),
  h('hywirl', 'Hywirl', 'Hywirl', 'legend', { t: 'ach', id: 'allbosses' }, { color: '#c08cff', hover: true, spd: 0.6, bomb: 1, range: 1, shield: 1, kick: true, passive: 'Whirlwind: everything +, can kick bombs' })
];
export const RARITY = { common: { name: 'Common', color: '#9fb0d0' }, rare: { name: 'Rare', color: '#5aa8ff' }, epic: { name: 'Epic', color: '#c070ff' }, legend: { name: 'Legend', color: '#ffb02e' } };
export const TINTS = [
  { id: 'none', name: 'Original', color: null, price: 0 },
  { id: 'red', name: 'Ruby', color: '#ff7a7a', price: 120 },
  { id: 'blue', name: 'Ocean', color: '#7ab4ff', price: 120 },
  { id: 'mint', name: 'Mint', color: '#7affcf', price: 150 },
  { id: 'gold', name: 'Gold', color: '#ffd84a', price: 300 },
  { id: 'violet', name: 'Violet', color: '#c99cff', price: 200 },
  { id: 'pink', name: 'Candy', color: '#ff9ad6', price: 200 },
  { id: 'shadow', name: 'Shadow', color: '#6a7090', price: 400 }
];
export const AURAS = [
  { id: 'hero', name: 'Hero colour', color: null, price: 0 },
  { id: 'cyan', name: 'Cyan', color: '#35e0ff', price: 80 },
  { id: 'lime', name: 'Lime', color: '#a6ff3a', price: 80 },
  { id: 'orange', name: 'Sunset', color: '#ff9a3a', price: 100 },
  { id: 'magenta', name: 'Magenta', color: '#ff3ad8', price: 100 },
  { id: 'white', name: 'Pure', color: '#ffffff', price: 150 },
  { id: 'gold', name: 'Gold', color: '#ffc830', price: 250 }
];

/* ---------------- items ---------------- */
export const ITEMS = {
  B: { name: 'Bomb+', icon: 'bomb', color: '#3d8bff', w: 10, desc: '+1 bomb at a time' },
  F: { name: 'Fire+', icon: 'flame', color: '#ff5a3d', w: 10, desc: '+1 blast range' },
  S: { name: 'Speed', icon: 'bolt', color: '#2ecc71', w: 8, desc: 'Run faster' },
  H: { name: 'Shield', icon: 'shield', color: '#a45cff', w: 5, desc: 'Absorbs one hit' },
  K: { name: 'Kick', icon: 'boot', color: '#ffa31a', w: 4, desc: 'Kick bombs away' },
  R: { name: 'Remote', icon: 'remote', color: '#ff4f9a', w: 3, dur: 15, desc: 'Remote bombs: press bomb again to detonate' },
  P: { name: 'Pierce', icon: 'pierce', color: '#ffd23d', w: 3, dur: 15, desc: 'Blasts pierce bricks' },
  N: { name: 'Bomb Rain', icon: 'rain', color: '#5ad0ff', w: 2, desc: 'Bombs rain on your enemies' },
  Z: { name: 'Freeze', icon: 'snow', color: '#9fe8ff', w: 3, desc: 'Freezes enemies for 5s' },
  G: { name: 'Ghost', icon: 'ghost', color: '#d8e0ff', w: 2, dur: 8, desc: 'Walk through bricks' },
  M: { name: 'Magnet', icon: 'magnet', color: '#ff6a6a', w: 3, dur: 12, desc: 'Pulls power-ups and coins' },
  L: { name: 'Life', icon: 'heart', color: '#ff4f6a', w: 1, desc: '+1 life' },
  C: { name: 'Coin', icon: 'coin', color: '#ffd23d', w: 13, desc: '+10 coins' },
  X: { name: 'Slow', icon: 'snail', color: '#7a8a6a', w: 3, dur: 6, bad: true, desc: 'Bad: slows you down' },
  V: { name: 'Reverse', icon: 'reverse', color: '#b06aff', w: 2, dur: 6, bad: true, desc: 'Bad: controls reversed' },
  U: { name: 'Short Fuse', icon: 'fuse', color: '#c0c070', w: 3, dur: 10, bad: true, desc: 'Bad: bombs explode in 1s' }
};
export const ITEM_KEYS = Object.keys(ITEMS);

/* ---------------- daily ---------------- */
export const DAILY_MODS = [
  { id: 'fast', name: 'Speedy bots', desc: 'Enemies run 15% faster' },
  { id: 'blast', name: 'Big blasts', desc: 'Everyone starts with +2 range' },
  { id: 'shrink', name: 'Quick shrink', desc: 'The arena closes sooner' },
  { id: 'rain', name: 'Item rain', desc: 'Bricks drop many more items' },
  { id: 'dark', name: 'Night mode', desc: 'Lights out! Fog is thick' }
];
export const DAILY_REWARDS = [50, 75, 100, 150, 200, 300, 500];
export const DAILY_MISSIONS = [
  { id: 'bricks', name: 'Break {n} bricks', n: 40, key: 'bricks', reward: 40 },
  { id: 'kills', name: 'Defeat {n} enemies', n: 8, key: 'kills', reward: 50 },
  { id: 'items', name: 'Collect {n} power-ups', n: 6, key: 'items', reward: 40 },
  { id: 'wins', name: 'Win {n} stages', n: 2, key: 'wins', reward: 60 },
  { id: 'plays', name: 'Play {n} matches', n: 3, key: 'plays', reward: 30 },
  { id: 'coins', name: 'Pick up {n} coins', n: 5, key: 'coinPick', reward: 40 }
];

/* ---------------- achievements ---------------- */
export const ACHIEVEMENTS = [
  { id: 'firstwin', name: 'First Blood', desc: 'Win your first stage', key: 'wins', n: 1, reward: 30 },
  { id: 'win10', name: 'On a Roll', desc: 'Win 10 stages', key: 'wins', n: 10, reward: 80 },
  { id: 'win50', name: 'Veteran', desc: 'Win 50 stages', key: 'wins', n: 50, reward: 250 },
  { id: 'bricks100', name: 'Demolition', desc: 'Break 100 bricks', key: 'bricks', n: 100, reward: 40 },
  { id: 'bricks1000', name: 'Wrecking Ball', desc: 'Break 1000 bricks', key: 'bricks', n: 1000, reward: 200 },
  { id: 'kills10', name: 'Hunter', desc: 'Defeat 10 enemies', key: 'kills', n: 10, reward: 40 },
  { id: 'kills100', name: 'Exterminator', desc: 'Defeat 100 enemies', key: 'kills', n: 100, reward: 200 },
  { id: 'combo3', name: 'Combo Master', desc: 'Get a x3 combo', key: 'maxCombo', n: 3, reward: 60 },
  { id: 'boss1', name: 'Boss Slayer', desc: 'Defeat a boss', key: 'bossWins', n: 1, reward: 80 },
  { id: 'allbosses', name: 'Legend', desc: 'Defeat all 7 bosses', key: 'bossWins', n: 7, reward: 500 },
  { id: 'items50', name: 'Collector', desc: 'Collect 50 power-ups', key: 'items', n: 50, reward: 60 },
  { id: 'coins500', name: 'Rich', desc: 'Earn 500 coins', key: 'coinsEarned', n: 500, reward: 50 },
  { id: 'stars15', name: 'Star Seeker', desc: 'Collect 15 stars', key: 'stars', n: 15, reward: 80 },
  { id: 'stars50', name: 'Star Hunter', desc: 'Collect 50 stars', key: 'stars', n: 50, reward: 200 },
  { id: 'stars84', name: 'Perfectionist', desc: 'Collect all 84 stars', key: 'stars', n: 84, reward: 600 },
  { id: 'nohit', name: 'Untouchable', desc: 'Win 5 stages without taking damage', key: 'noHit', n: 5, reward: 100 },
  { id: 'speed', name: 'Speed Demon', desc: 'Earn 5 speed stars', key: 'speedStars', n: 5, reward: 100 },
  { id: 'daily3', name: 'Daily Player', desc: 'Clear 3 daily challenges', key: 'dailyWins', n: 3, reward: 80 },
  { id: 'streak7', name: 'Dedicated', desc: 'Reach a 7 day streak', key: 'bestStreak', n: 7, reward: 200 },
  { id: 'wave10', name: 'Survivor', desc: 'Reach wave 10 in Survival', key: 'waveBest', n: 10, reward: 150 },
  { id: 'battle', name: 'Arena Champion', desc: 'Win 3 Battle matches', key: 'battleWins', n: 3, reward: 100 },
  { id: 'coop', name: 'Team Work', desc: 'Win a Co-op stage', key: 'coopWins', n: 1, reward: 60 },
  { id: 'tele', name: 'Portal Hopper', desc: 'Use teleporters 20 times', key: 'teleUses', n: 20, reward: 60 },
  { id: 'shop', name: 'Shopper', desc: 'Buy something in the shop', key: 'purchases', n: 1, reward: 30 }
];

export const TIPS = [
  'Break bricks to find power-ups.',
  'Shields absorb one hit - collect them!',
  'Bombs chain react. Plan your blast!',
  'Watch the red tiles: they explode soon.',
  'Ghost lets you walk through bricks.',
  'Coins are never destroyed by blasts.'
];

/* model files: the original 19 are .gltf + _Texture.png, everything else is a self-contained .glb */
export const OLD_GLTF = ['Panda', 'Penguin', 'Pig', 'Chicken', 'Mushroom', 'Yeti', 'Deer', 'Crab', 'Cyclops', 'Skull', 'Cthulhu', 'Bee', 'Demon', 'GreenDemon', 'Ghost', 'Bat', 'Alien', 'Alien_Tall', 'YellowDragon'];
export const allModelNames = () => [...new Set([...HEROES.map(h => h.model), ...Object.values(ENEMY_TYPES).flatMap(e => e.models), ...Object.values(BOSSES).map(b => b.model)])];
export const modelFiles = n => OLD_GLTF.includes(n) ? ['models/' + n + '.gltf', 'models/' + n + '_Texture.png'] : ['models/' + n + '.glb'];
