/* Bomber Arena 3D - application orchestrator: boot, game loop, progression, tutorial, results. */
import { Game } from './engine.js';
import { FX } from './fx.js';
import { input, initInput, initTouch, pollGamepad } from './input.js';
import { UI, dailyInfo } from './ui.js';
import * as audio from './audio.js';
import { setLang, t } from './i18n.js';
import * as store from './storage.js';
import { icons_ok } from './selftest.js';
import { svg } from './icons.js';
import { STAGES, NS, WORLDS, HEROES, TINTS, AURAS, ITEMS, DAILY_REWARDS, DAILY_MISSIONS, DAILY_MODS, ENEMY_TYPES, VERSION, modelFiles, allModelNames } from './config.js';

const S = store.S;
const $ = id => document.getElementById(id);
const main = { state: 'boot', g: null, run: null, R: null, fx: new FX(), last: performance.now(), paused: false, tut: 0, installEvt: null };
window.bomber = main; // handy for debugging / tests

/* ---------- renderer ---------- */
async function makeRenderer() {
  const stage = $('stage');
  if (!location.search.includes('2d')) {
    try { const { Renderer3D } = await import('./render3d.js'); return new Renderer3D(stage); } catch (e) { console.warn('WebGL unavailable, using 2D renderer', e); }
  }
  const { Renderer2D } = await import('./render2d.js'); return new Renderer2D(stage);
}

/* ---------- configuration ---------- */
function applyCfg() {
  const c = S().cfg, b = document.body;
  setLang(c.lang);
  audio.setVolumes(c.music, c.sfx);
  b.classList.toggle('cb', !!c.cb); b.classList.toggle('rm', !!c.rm); b.classList.toggle('left', !!c.left);
  b.style.setProperty('--cs', c.ctrlSize);
  input.mode = c.ctrl; input.vib = c.vib;
  $('dpad').hidden = c.ctrl !== 'dpad'; $('joy').style.display = c.ctrl === 'joy' ? '' : 'none';
  if (main.R) { main.R.setQuality(c.quality); main.R.setCamMode(c.cam); main.R.cb = !!c.cb; main.R.rm = !!c.rm; }
  main.fx.calm = !!c.rm;
  UI.hud.setSound(audio.isMuted());
}
const heroSpec = (h, tintId, auraId) => {
  const tint = TINTS.find(x => x.id === tintId), aura = AURAS.find(x => x.id === auraId);
  return { hero: h, tint: tint && tint.color, aura: aura && aura.color };
};
const slotSpec = i => heroSpec(HEROES.find(h => h.id === (i ? S().hero2 : S().hero)) || HEROES[0], S().tint, S().aura);
function shiftFor() { return innerWidth > innerHeight * 1.15 ? 0.22 : 0; }
function showcase(h, tintId, o = {}) {
  const hh = h || HEROES.find(x => x.id === S().hero) || HEROES[0], tint = TINTS.find(x => x.id === (tintId || S().tint));
  main.R.setShowcase({ model: hh.model, color: hh.color, tint: tint && tint.color, hover: hh.hover }, S().lastWorld, { shiftX: o.shift != null ? o.shift : shiftFor(), shiftY: o.shiftY || 0, hide: !!o.hide });
}

/* ---------- loader ---------- */
function loaderOn(text, p) { const l = $('loader'); l.classList.remove('off'); l.style.display = ''; $('ltxt').textContent = text || t('loading'); $('lfill').style.width = Math.round((p || 0.1) * 100) + '%'; }
function loaderOff() { const l = $('loader'); l.classList.add('off'); setTimeout(() => { if (l.classList.contains('off')) l.style.display = 'none'; }, 450); document.body.classList.remove('loading'); }

/* ---------- run lifecycle ---------- */
function newRun(cfg) {
  const m = cfg.mode;
  return { cfg, mode: m, stage: cfg.stage, world: cfg.world, lives: 3, livesOn: ['campaign', 'coop', 'daily', 'timeattack'].includes(m), total: 0, attempts: 0 };
}
async function startRun(run) {
  main.run = run; main.state = 'loading'; UI.hideScreens(); UI.closeModal();
  loaderOn(t('loading'), 0.15);
  const cfg = { ...run.cfg, diff: S().cfg.diff, heroes: [slotSpec(0), slotSpec(1)] };
  if (run.mode === 'battle') cfg.rivals = HEROES.filter(h => h.id !== S().hero).sort(() => Math.random() - 0.5).slice(0, 3);
  if (run.mode === 'daily') { const d = dailyInfo(); cfg.stage = d.stage; cfg.daily = { world: d.world, mod: d.mod.id, salt: d.salt }; cfg.salt = d.day; run.cfg.stage = d.stage; }
  if (run.mode === 'campaign' && run.stage === 0 && !S().tutorialDone) cfg.tutorial = true;
  const g = new Game(cfg);
  g.held = input.held; // the engine reads the live input stacks
  main.g = g; main.tut = g.tutorial ? 1 : 0; main.paused = false;
  const names = g.ps.map(p => p.model);
  loaderOn(t('loading'), 0.35);
  let done = 0; const tasks = [...new Set(names)].map(n => main.R.loadModel(n).then(() => { done++; $('lfill').style.width = Math.round(35 + 55 * done / names.length) + '%'; }));
  await Promise.race([Promise.all(tasks), new Promise(r => setTimeout(r, 9000))]);
  main.fx.clear(); input.coop = g.mode === 'coop'; input.clear(); input.enabled = true;
  main.R.startGame(g, main.fx); main.R.setCamMode(S().cfg.cam);
  UI.hud.show(true); UI.hud.setup(g, run); layout();
  document.body.classList.toggle('coop', g.mode === 'coop');
  $('touch').hidden = false; $('touch2').hidden = g.mode !== 'coop';
  audio.music(g.world.music);
  main.state = 'play'; main.last = performance.now(); loaderOff();
  UI.hud.update(g, run, true);
  S().stats.plays++; store.addProgress('plays'); store.persist();
  if (main.tut) tutorialStep(true);
}
function layout() {
  if (!main.R) return;
  const top = main.state === 'play' || main.state === 'pause' ? UI.hud.height() + 4 : 0;
  const portrait = innerHeight > innerWidth;
  const bottom = document.body.classList.contains('has-touch') && portrait && main.state !== 'menu' ? Math.round(170 * S().cfg.ctrlSize) : 0;
  main.R.setInsets(top, bottom);
}
addEventListener('resize', () => { layout(); if (main.state === 'menu') refreshShowcase(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && main.state === 'menu' && audio.isMuted() === false && main.musicStarted) audio.music(WORLDS[S().lastWorld].music); });
addEventListener('orientationchange', () => setTimeout(layout, 200));

function stopGame() {
  main.state = 'menu'; main.g = null; main.paused = false; input.clear(); input.enabled = false;
  UI.hud.show(false); UI.banner(''); $('touch').hidden = true; $('touch2').hidden = true;
  main.R.stopGame(); main.fx.clear(); layout();
}

/* ---------- tutorial (first campaign stage) ---------- */
function tutorialStep(init) {
  const g = main.g; if (!g || !main.tut) return;
  const bomb = $('bombBtn'); let txt = '';
  if (main.tut === 1) { txt = t('tutorial1'); if (g.steps >= 4) main.tut = 2; }
  if (main.tut === 2) { txt = t('tutorial2'); bomb.classList.add('pulse'); if (g.bombsPlaced >= 1) { main.tut = 3; bomb.classList.remove('pulse'); } }
  if (main.tut === 3) { txt = t('tutorial3'); if (g.bricksBroken >= 1 && g.humans().length) { main.tut = 4; g.tutorial = false; S().tutorialDone = true; store.persist(); } }
  if (main.tut === 4) { txt = t('tutorial4'); if (g.time > (main.tutT || (main.tutT = g.time + 6))) { main.tut = 0; main.tutT = 0; UI.banner(''); return; } }
  if (init || UI._tut !== txt) { UI._tut = txt; UI.banner(txt, { skip: main.tut < 4 }); }
}
function skipTutorial() { main.tut = 0; if (main.g) main.g.tutorial = false; S().tutorialDone = true; store.persist(); $('bombBtn').classList.remove('pulse'); UI.banner(''); }

/* ---------- events -> fx / audio / haptics ---------- */
const lastSfx = {};
function throttle(k, ms) { const n = performance.now(); if (n - (lastSfx[k] || 0) < ms) return false; lastSfx[k] = n; return true; }
function vib(ms) { if (S().cfg.vib && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* ignore */ } } }
function handleEvents(g) {
  for (const e of g.events) {
    main.fx.handle(e, g);
    switch (e.k) {
      case 'place': audio.play('place'); break;
      case 'explode': audio.play('explode'); break;
      case 'brick': if (throttle('brick', 60)) audio.play('brick'); break;
      case 'tick': if (throttle('tick', 150)) audio.play('tick'); break;
      case 'kill': audio.play(e.boss ? 'boss' : 'kill'); if (e.human) vib(200); else vib(30); break;
      case 'shield': audio.play('shield'); if (e.human) vib(90); main.R.flashAt(e.x, e.y); break;
      case 'bosshit': audio.play('hit'); main.R.flashAt(e.x, e.y); break;
      case 'core': audio.play('hit'); break;
      case 'item': if (e.it === 'C') audio.play('coin'); else audio.play('pick', e.it); if (e.human) vib(15); break;
      case 'door': audio.play('door'); break;
      case 'alarm': audio.play('alarm'); break;
      case 'tele_in': audio.play('tele'); break;
      case 'freeze': audio.play('freeze'); break;
      case 'rain': audio.play('rain'); break;
      case 'beam': audio.play('beam'); break;
      case 'boss_attack': audio.play('boss'); break;
      case 'dizzy': audio.play('dizzy'); break;
      case 'kick': audio.play('kick'); break;
      case 'gate': if (throttle('gate', 250)) audio.play('gate'); break;
      case 'wave': audio.play('wave'); break;
      case 'spawn': break;
      default: break;
    }
  }
  g.events.length = 0;
}

/* ---------- main loop ---------- */
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - main.last) / 1000; main.last = now;
  const dt = Math.min(raw, 0.05);
  pollGamepad();
  const g = main.g;
  if (main.state === 'play' && g && !main.paused) {
    for (let i = 0; i < 2; i++) { if (input.bomb[i]) { g.bombReq[i] += input.bomb[i]; input.bomb[i] = 0; } }
    g.update(dt);
    if (g.livesGain) { main.run.lives += g.livesGain; g.livesGain = 0; }
    handleEvents(g);
    main.fx.update(dt);
    UI.hud.update(g, main.run);
    if (main.tut) tutorialStep();
    if (g.done) onFinished(g);
  } else if (g && main.state === 'result') { main.fx.update(dt); g.events.length = 0; }
  else main.fx.update(dt);
  try { main.R.frame(dt, raw); } catch (e) { if (main.warned !== e.message) { main.warned = e.message; console.error(e); } }
}

/* ---------- progression ---------- */
function newStars(g, def) {
  let s = 1; if (!g.took) s++;
  const par = def.par || 90;
  if (def.mission === 'survive' || def.mission === 'defend') { if (g.kills >= (def.goalKills || 4)) s++; } else if (g.time <= par) s++;
  return s;
}
function mergeStats(g, won) {
  const st = S().stats, gs = g.stats;
  st.bricks += gs.bricks; st.kills += gs.kills; st.items += gs.items; st.coinPick += gs.coinPick; st.maxCombo = Math.max(st.maxCombo, gs.maxCombo); st.teleUses += gs.teleUses;
  store.addProgress('bricks', gs.bricks); store.addProgress('kills', gs.kills); store.addProgress('items', gs.items); store.addProgress('coinPick', gs.coinPick);
  if (won) { st.wins++; store.addProgress('wins', 1); }
}
function award(coins) {
  if (coins > 0) { S().coins += coins; S().stats.coinsEarned += coins; }
  syncHeroUnlocks();
  for (const a of store.checkAchievements()) { UI.toast(a.name + '  +' + a.reward, 'gold', 'trophy'); audio.play('star'); }
  syncHeroUnlocks(); store.persist(true);
}
function syncHeroUnlocks() {
  for (const h of HEROES) {
    if (S().ownHeroes.includes(h.id)) continue;
    const u = h.unlock; let ok = false;
    if (u.t === 'stars') ok = store.totalStars() >= u.n; else if (u.t === 'ach') ok = !!S().ach[u.id];
    if (ok) { S().ownHeroes.push(h.id); UI.toast(h.name + ' ' + t('unlocked'), 'gold', 'hero'); }
  }
}
function pushLocal(score, mode) {
  if (score <= 0) return; const lb = S().lb || (S().lb = []); lb.push({ n: S().name || 'You', s: Math.floor(score), m: mode, d: Date.now() }); lb.sort((a, b) => b.s - a.s); S().lb = lb.slice(0, 20);
}
async function submitRun(run) {
  if (!run || run.total <= 0 || run.submitted) return; run.submitted = true;
  pushLocal(run.total, run.mode);
  let r = await store.submitScore(run.total);
  if (r === 'needName') setTimeout(() => UI.askName(async n => { if (n) { S().name = n; store.persist(true); await store.submitScore(run.total); } }), 1600);
}

function onFinished(g) {
  const run = main.run, def = g.def, win = g.result === 'win';
  main.state = 'result'; input.enabled = false; input.clear(); $('touch').hidden = true; $('touch2').hidden = true; UI.banner('');
  audio.music(null); audio.play(win ? 'win' : 'lose');
  run.total += Math.floor(g.score); run.attempts++;
  mergeStats(g, win);
  const m = run.mode, rows = [], buttons = []; let coins = 0, stars = null, title = '', sub = '', gameOver = false;
  const retryBtn = { a: 'retry', label: t('retry'), icon: 'refresh', cls: 'pri' };
  if (m === 'survival') {
    const wv = g.wave; S().stats.waveBest = Math.max(S().stats.waveBest, wv); S().survivalBest = Math.max(S().survivalBest, Math.floor(g.score));
    coins = Math.round(wv * 12 + g.score / 25 + g.coinGot); rows.push([t('wavesReached'), wv], [t('kills'), g.kills], [t('score'), Math.floor(g.score)]);
    title = t('gameOver'); buttons.push(retryBtn, { a: 'toHome', label: t('home'), icon: 'home' }); gameOver = true; run.over = true; run.cfg.world = run.world;
    award(coins);
  } else if (m === 'battle') {
    if (win) { S().stats.battleWins++; } coins = (win ? 50 : 10) + g.coinGot; rows.push([t('kills'), g.kills], [t('score'), Math.floor(g.score)]);
    buttons.push(retryBtn, { a: 'toHome', label: t('home'), icon: 'home' }); award(coins);
  } else {
    const idx = run.cfg.stage, rec = S().stages[idx] || (S().stages[idx] = { stars: 0, best: 0, bestTime: 0 });
    if (win) {
      const ns = newStars(g, def), gain = Math.max(0, ns - rec.stars); stars = ns;
      if (!g.took) S().stats.noHit++;
      if (ns >= 3 && rec.stars < 3 && !['survive', 'defend'].includes(def.mission)) S().stats.speedStars++;
      rec.stars = Math.max(rec.stars, ns); rec.best = Math.max(rec.best, Math.floor(g.score));
      const prevBest = rec.bestTime; if (!rec.bestTime || g.time < rec.bestTime) rec.bestTime = Math.round(g.time * 10) / 10;
      if (m !== 'daily') { if (idx + 2 > S().unlocked && idx + 1 < NS) { S().unlocked = idx + 2; S().newUnlock = idx + 1; } }
      if (def.boss) { S().bosses[def.world] = true; S().stats.bossWins = Object.keys(S().bosses).length; }
      if (m === 'coop') S().stats.coopWins++;
      coins = Math.round(g.score / 10) + 20 + 10 * gain + g.coinGot;
      if (m === 'daily') { if (!S().daily.done) { S().daily.done = true; S().stats.dailyWins++; coins += 100; } S().daily.bestScore = Math.max(S().daily.bestScore, Math.floor(g.score)); }
      rows.push([t('score'), Math.floor(g.score)], [t('time'), Math.floor(g.time / 60) + ':' + String(Math.floor(g.time % 60)).padStart(2, '0') + (prevBest && g.time < prevBest ? '  ' + t('newBest') : '')], [t('kills'), g.kills]);
      if (def.mission === 'coins') rows.push([t('coins'), g.coinGot]);
      sub = m === 'daily' ? DAILY_MODS.find(x => x.id === g.daily.mod).name : '';
      if (m === 'timeattack') { title = t('timeattack'); }
      if (m === 'daily') buttons.push(retryBtn, { a: 'toHome', label: t('home'), icon: 'home' });
      else {
        if (idx + 1 < NS) buttons.push({ a: 'next', label: t('next'), icon: 'play', cls: 'pri' });
        buttons.push({ a: 'retry', label: t('retry'), icon: 'refresh' }, { a: 'toMap', label: t('world'), icon: 'globe' });
      }
      if (idx === NS - 1 && m !== 'daily') { sub = t('allStars'); }
    } else {
      coins = Math.round(g.score / 40) + g.coinGot; rows.push([t('score'), Math.floor(g.score)], [t('time'), Math.floor(g.time) + 's']);
      if (g.reason === 'time') sub = t('time') + '!'; else if (g.reason === 'core') sub = t('m_defend');
      if (run.livesOn) { run.lives--; if (run.lives <= 0) { gameOver = true; run.over = true; run.lives = 3; } else rows.push([t('lives'), run.lives]); }
      buttons.push(retryBtn, m === 'daily' ? { a: 'toHome', label: t('home'), icon: 'home' } : { a: 'toMap', label: t('world'), icon: 'globe' });
    }
    award(coins);
  }
  const showRes = () => { UI.hud.show(false); UI.result({ result: g.result || 'lose', title, sub, stars, rows, coins, buttons, gameOver }); };
  setTimeout(() => { if (main.state === 'result') showRes(); }, win ? 500 : 250);
  if (!win && g.result === 'draw') { /* draw handled by title */ }
}

/* ---------- app callbacks used by the UI ---------- */
const app = {
  startStage(i, mode) {
    const m = mode === 'coop' ? 'coop' : mode === 'timeattack' ? 'timeattack' : 'campaign';
    startRun(newRun({ mode: m, stage: i, world: STAGES[i].world }));
  },
  startMode(mode, o) {
    if (mode === 'daily') startRun(newRun({ mode: 'daily', stage: 0, world: 0 }));
    else startRun(newRun({ mode, world: o.world || 0, stage: 0 }));
  },
  resume() { resume(); },
  restart() { restartRun(); },
  toHome() { leave('home'); },
  toMap() { leave('map'); },
  next() { const run = main.run, i = run.cfg.stage + 1; if (i >= NS || i >= S().unlocked) { leave('map'); return; } run.cfg = { ...run.cfg, stage: i, world: STAGES[i].world }; run.stage = i; run.submitted = false; startRun(run); },
  cfgChanged(k) { applyCfg(); if (k === 'lang' || k === 'all') { UI.refresh(); } if (k === 'quality') layout(); },
  showHero(h, tintId) { const land = innerWidth > innerHeight * 1.15; showcase(h, tintId, { shift: land ? 0.24 : 0, shiftY: land ? 0 : 0.17 }); },
  cheer() { main.R.cheer(); },
  spin(dx) { main.R.spin(dx); },
  preview(w) { S().lastWorld = w; showcase(null, null, { shift: 0, hide: true }); audio.music(WORLDS[w].music); },
  onScreen(name) {
    if (main.state !== 'menu') return;
    if (name === 'home') showcase(null, null, { shift: shiftFor() });
    else if (name !== 'heroes' && name !== 'shop') showcase(null, null, { shift: 0, hide: true });
    layout();
  },
  afterBuy() { award(0); },
  claimStreak() { const n = store.claimStreak(); if (n >= 0 && S().streak.claimedDay === store.dayKey()) { const r = DAILY_REWARDS[n]; S().coins += r; S().stats.coinsEarned += r; UI.toast('+' + r, 'gold', 'coin'); audio.play('buy'); award(0); store.persist(true); } },
  claimMission(id) { const m = DAILY_MISSIONS.find(x => x.id === id), D = S().daily; if (!m || D.claimed[id] || (D.progress[id] || 0) < m.n) return; D.claimed[id] = 1; S().coins += m.reward; S().stats.coinsEarned += m.reward; UI.toast('+' + m.reward, 'gold', 'coin'); audio.play('buy'); award(0); },
  exportCode: () => store.exportCode(),
  importCode(c) { const ok = store.importCode(c); if (ok) { applyCfg(); } return ok; },
  resetAll() { store.reset(); store.rollDaily(); applyCfg(); showcase(); },
  skipTutorial,
  canInstall: () => !!main.installEvt,
  install() { if (main.installEvt) { main.installEvt.prompt(); main.installEvt = null; } },
  async offline() {
    UI.toast(t('loading'), '', 'download');
    try {
      const c = await caches.open('bomber-' + VERSION); let bad = 0;
      for (const n of allModelNames()) for (const u of modelFiles(n)) { try { await c.add(u); } catch (e) { bad++; } }
      UI.toast(t(bad ? 'offlineFail' : 'offlineOk'), bad ? 'bad' : 'good', 'check');
    } catch (e) { UI.toast(t('offlineFail'), 'bad'); }
  }
};

function pause() {
  if (main.state !== 'play' || main.paused) return;
  main.paused = true; main.state = 'pause'; input.clear(); input.enabled = false; audio.suspend(); UI.pauseScreen();
}
function resume() {
  if (main.state !== 'pause') return;
  UI.hideScreens(); main.paused = false; main.state = 'play'; input.enabled = true; main.last = performance.now(); audio.resumeMusic(); if (main.g) audio.music(main.g.world.music);
}
function restartRun() {
  const run = main.run; if (!run) return; UI.hideScreens(); UI.closeModal();
  if (run.over) { submitRun(run); run.total = 0; run.submitted = false; run.over = false; }
  if (main.state === 'pause' && run.livesOn) { run.lives--; if (run.lives <= 0) { run.lives = 3; run.total = 0; } }
  startRun(run);
}
function leave(where) {
  const run = main.run; if (run) submitRun(run);
  stopGame(); UI.clear(); audio.music(WORLDS[S().lastWorld].music);
  if (where === 'map' && run) { const w = run.cfg.stage != null && run.mode !== 'survival' && run.mode !== 'battle' ? STAGES[run.cfg.stage].world : S().lastWorld; S().lastWorld = w; UI.screen('worlds', { mode: run.mode === 'coop' || run.mode === 'timeattack' ? run.mode : 'campaign', world: w }); }
  else UI.screen('home');
  main.run = null; main.state = 'menu';
}

/* ---------- global wiring ---------- */
input.onAction = a => {
  if (a === 'pause') { if (main.state === 'play') pause(); else if (main.state === 'pause') resume(); }
  else if (a === 'hidden') { if (main.state === 'play') pause(); audio.suspend(); }
  else if (a === 'mute') toggleMute();
  else if (a === 'camera') cycleCam();
  else if (a === 'fullscreen') toggleFs();
};
function toggleMute() { audio.setMuted(!audio.isMuted()); UI.hud.setSound(audio.isMuted()); if (!audio.isMuted() && main.state !== 'menu' && main.g) audio.music(main.g.world.music); }
function cycleCam() { const o = ['angled', 'top', 'chase'], n = o[(o.indexOf(S().cfg.cam) + 1) % 3]; S().cfg.cam = n; store.persist(); main.R.setCamMode(n); UI.toast(t('camera') + ': ' + t({ angled: 'camAngled', top: 'camTop', chase: 'camChase' }[n]), '', 'camera'); }
function toggleFs() { const d = document, e = d.documentElement; if (!d.fullscreenElement) (e.requestFullscreen || e.webkitRequestFullscreen || (() => {})).call(e); else (d.exitFullscreen || d.webkitExitFullscreen || (() => {})).call(d); }
function refreshShowcase() { if (main.R && main.state === 'menu') { if (UI.curName === 'home') showcase(null, null, { shift: shiftFor() }); else if (UI.curName === 'heroes' || UI.curName === 'shop') UI.refresh(); else showcase(null, null, { shift: 0, hide: true }); } }

async function boot() {
  store.load(); store.rollDaily(); syncAfterLoad();
  document.body.classList.toggle('has-touch', matchMedia('(pointer: coarse)').matches || location.search.includes('touch'));
  main.R = await makeRenderer();
  input.enabled = false; initInput(); initTouch();
  UI.init(app); applyCfg();
  $('bPause').onclick = pause; $('bCam').onclick = cycleCam; $('bSnd').onclick = toggleMute;
  $('stage').addEventListener('pointerdown', e => { audio.unlock(); main.spinX = e.clientX; });
  addEventListener('pointerdown', () => { audio.unlock(); if (!main.musicStarted) { main.musicStarted = true; audio.music(WORLDS[S().lastWorld].music); } }, { once: false });
  // drag to spin the hero on menu screens
  let drag = null;
  addEventListener('pointerdown', e => { if (e.target.closest('#spinzone')) drag = e.clientX; });
  addEventListener('pointermove', e => { if (drag != null) { main.R.spin((e.clientX - drag) * 0.012); drag = e.clientX; } });
  addEventListener('pointerup', () => { drag = null; });
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); main.installEvt = e; });
  const upd = $('upd'); upd.textContent = t('update');
  if ('serviceWorker' in navigator) {
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { upd.textContent = t('update'); upd.hidden = false; upd.onclick = () => location.reload(); } });
    navigator.serviceWorker.register('sw.js').then(r => setInterval(() => r.update().catch(() => {}), 30 * 60 * 1000)).catch(() => {});
  }
  main.state = 'menu';
  showcase(); UI.screen('home'); loaderOff();
  const q = location.search;
  if (/mode=daily/.test(q)) setTimeout(() => app.startMode('daily', {}), 400); else if (/mode=coop/.test(q)) setTimeout(() => UI.screen('worlds', { mode: 'coop' }), 300);
  main.last = performance.now(); requestAnimationFrame(frame);
}
function syncAfterLoad() { for (const h of HEROES) { const u = h.unlock; if (!S().ownHeroes.includes(h.id) && ((u.t === 'stars' && store.totalStars() >= u.n) || (u.t === 'ach' && S().ach[u.id]))) S().ownHeroes.push(h.id); } }

Object.assign(main, { S, store, UI, app, startRun, pause, resume, stopGame, applyCfg, showcase, layout, newRun });
boot().catch(e => { console.error(e); const l = $('ltxt'); if (l) l.textContent = 'Error: ' + e.message; });
void svg; void ITEMS; void ENEMY_TYPES; void icons_ok;
