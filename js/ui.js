/* DOM user interface: menus, HUD, modals, toasts. Talks to the rest of the game only through `UI.app` callbacks. */
import { svg } from './icons.js';
import { t, getLang } from './i18n.js';
import { WORLDS, STAGES, NS, HEROES, TINTS, AURAS, RARITY, ENEMY_TYPES, BOSSES, ITEMS, ACHIEVEMENTS, DAILY_MISSIONS, DAILY_REWARDS, DAILY_MODS, TIPS, VERSION } from './config.js';
import { S, persist, totalStars, rollDaily, streakStatus, cleanName, fetchTop, dayKey } from './storage.js';
import { buildStage } from './stages.js';
import { play as sfx } from './audio.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtTime = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const MISSION_ICON = { clear: 'skull', timed: 'clock', coins: 'coin', survive: 'heart', defend: 'tower', survival: 'flame', battle: 'swords' };
const stageMission = s => s.boss ? 'm_boss' : 'm_' + s.mission;

export const UI = {
  app: null, stack: [], cur: null, curName: '', hudKey: '', hudSlow: 0,

  init(app) {
    this.app = app; this.root = $('screens');
    $('bPause').innerHTML = svg('pause'); $('bCam').innerHTML = svg('camera'); $('bSnd').innerHTML = svg('sound'); $('bombBtn').innerHTML = svg('bomb'); $('bombBtn2').innerHTML = svg('bomb');
    document.body.addEventListener('click', e => { if (e.target.closest('.btn, .ib, .sq, .card, .hcard, .stg, .wtab, .seg button, .mode')) sfx('click'); }, true);
  },

  /* ---------- screen stack ---------- */
  screen(name, params = {}, opts = {}) {
    const prev = this.cur;
    if (!opts.replace && this.curName && this.curName !== 'home' && prev && !opts.noPush) this.stack.push({ name: this.curName, params: this.curParams });
    if (name === 'home') this.stack = [];
    this.curName = name; this.curParams = params;
    const el = document.createElement('div'); el.className = 'screen ' + (R[name].cls || '');
    el.innerHTML = R[name](params);
    this.root.appendChild(el); this.cur = el;
    if (prev) { prev.classList.add('out'); setTimeout(() => prev.remove(), 210); }
    el.addEventListener('click', e => { const a = e.target.closest('[data-a]'); if (a && A[a.dataset.a]) A[a.dataset.a](a, params, e); });
    el.addEventListener('input', e => { const a = e.target.closest('[data-i]'); if (a && A[a.dataset.i]) A[a.dataset.i](a, params, e); });
    if (R[name].post) R[name].post(el, params);
    if (this.app.onScreen) this.app.onScreen(name, params);
    return el;
  },
  back() {
    const p = this.stack.pop();
    if (p) this.screen(p.name, p.params, { noPush: true }); else this.screen('home');
  },
  refresh() { if (this.curName) this.screen(this.curName, this.curParams, { replace: true, noPush: true }); },
  clear() { this.root.innerHTML = ''; this.cur = null; this.curName = ''; this.stack = []; },
  hideScreens() { const c = this.cur; this.cur = null; this.curName = ''; if (c) { c.classList.add('out'); setTimeout(() => c.remove(), 210); } },

  /* ---------- modal / toast ---------- */
  modal(html, center = false) {
    const m = $('modal'); m.className = center ? 'center' : ''; m.innerHTML = '<div class="sheet">' + html + '</div>'; m.hidden = false;
    m.onclick = e => { if (e.target === m) this.closeModal(); const a = e.target.closest('[data-a]'); if (a && A[a.dataset.a]) A[a.dataset.a](a, this.curParams, e); };
    m.oninput = e => { const a = e.target.closest('[data-i]'); if (a && A[a.dataset.i]) A[a.dataset.i](a, this.curParams, e); };
    return m;
  },
  closeModal() { const m = $('modal'); m.hidden = true; m.innerHTML = ''; },
  toast(msg, kind = '', icon = '') {
    const d = document.createElement('div'); d.className = 'toast ' + kind; d.innerHTML = (icon ? svg(icon) : '') + '<span>' + esc(msg) + '</span>';
    $('toasts').appendChild(d); setTimeout(() => d.remove(), 3100);
  },
  confirm(msg, onYes) {
    this.modal('<h2>' + esc(msg) + '</h2><div class="row" style="margin-top:14px"><button class="btn bad grow" data-a="confirmYes">' + t('yes') + '</button><button class="btn grow" data-a="confirmNo">' + t('no') + '</button></div>', true);
    this._yes = onYes;
  },
  askName(cb) {
    this.modal('<h2>' + t('yourName') + '</h2><p class="mut small" style="margin-bottom:10px">A-Z, 0-9, max 12</p><input id="nmi" class="txtin" maxlength="12" autocomplete="off" value="' + esc(S().name) + '" placeholder="Player"><div class="row" style="margin-top:14px"><button class="btn pri grow" data-a="nameOk">' + t('save') + '</button><button class="btn grow" data-a="nameNo">' + t('skip') + '</button></div>', true);
    this._nameCb = cb; setTimeout(() => { const i = $('nmi'); if (i) { i.focus(); i.onkeydown = e => { if (e.key === 'Enter') A.nameOk(); }; } }, 60);
  },

  /* ---------- HUD ---------- */
  hud: {
    show(on) { $('hud').hidden = !on; if (!on) { $('bossBar').hidden = true; UI.hudKey = ''; } },
    setup(g, run) {
      UI.hudKey = ''; UI.g = g; UI.run = run;
      $('bCam').hidden = false;
    },
    update(g, run, force) {
      const now = performance.now(); if (!force && now - UI.hudSlow < 90) return; UI.hudSlow = now;
      const hum = g.ps.filter(p => p.human >= 0), p = hum[0];
      const en = g.enemies().filter(e => e.type !== 'rival' || true).length;
      let c = '';
      if (run.livesOn) c += '<span class="chip">' + svg('heart') + (run.lives) + '</span>';
      c += '<span class="chip">' + svg('trophy') + Math.floor(g.score) + '</span>';
      const lim = g.def.limit;
      const tm = (g.mission === 'timed' || g.mission === 'survive' || g.mission === 'defend' || (g.mission === 'coins' && lim)) ? Math.max(0, lim - g.time) : g.time;
      c += '<span class="chip ' + (lim && lim - g.time < 10 ? 'bad' : '') + '">' + svg('clock') + fmtTime(tm) + '</span>';
      if (g.mission === 'coins') c += '<span class="chip">' + svg('coin') + (g.coinPickCount || 0) + '/' + g.coinGoal + '</span>';
      else if (g.mission === 'defend' && g.core) c += '<span class="chip ' + (g.core.hp <= 3 ? 'bad' : '') + '">' + svg('tower') + g.core.hp + '/' + g.core.max + '</span>';
      else if (g.mission === 'survival') c += '<span class="chip">' + svg('flame') + t('wave') + ' ' + g.wave + '</span><span class="chip">' + svg('skull') + en + '</span>';
      else c += '<span class="chip">' + svg('skull') + en + '</span>';
      let s = '';
      for (const h of hum) {
        const pre = hum.length > 1 ? '<span class="chip s">P' + (h.human + 1) + '</span>' : '';
        s += pre + '<span class="chip s">' + svg('bomb') + h.maxB + '</span><span class="chip s">' + svg('flame') + h.range + '</span><span class="chip s">' + svg('bolt') + Math.round((h.spd - 3.7) / 0.5) + '</span>';
        if (h.sh > 0) s += '<span class="chip s">' + svg('shield') + h.sh + '</span>';
        if (h.kick) s += '<span class="chip s">' + svg('boot') + '</span>';
        for (const [k, key, bad] of [['R', 'remote'], ['P', 'pierce'], ['G', 'ghost'], ['M', 'magnet'], ['X', 'slow', 1], ['V', 'rev', 1], ['U', 'shortf', 1]]) if (h[key] > 0) s += '<span class="chip s ' + (bad ? 'bad' : 't') + '">' + svg(ITEMS[k].icon) + Math.ceil(h[key]) + '</span>';
        if (hum.length === 1 && h.alive === false) s += '';
      }
      const key = c + '|' + s; if (key !== UI.hudKey) { UI.hudKey = key; $('chips').innerHTML = c; $('status').innerHTML = s; }
      // boss bar
      const b = g.ps.find(q => q.boss && q.alive);
      $('bossBar').hidden = !b; if (b) { $('bossName').textContent = b.name; $('bossFill').style.width = Math.max(0, b.hp / b.hpMax * 100) + '%'; }
      // hint
      const hint = $('hint'); let txt = '', warn = false;
      if (g.result) txt = '';
      else if (g.shrinkOn && g.time > g.def.shr && g.shrinkIdx < g.shrinkList.length) { txt = t('shrinking'); warn = true; }
      else if (g.mission === 'clear' || g.mission === 'timed') txt = g.enemies().length ? (g.ps.some(q => q.boss && q.alive) ? t('hintBoss') : t('hintEnemies')) : g.door.shown ? t('hintExit') : t('hintBricks');
      else if (g.mission === 'coins') txt = t('hintCoins'); else if (g.mission === 'survive') txt = t('hintSurvive'); else if (g.mission === 'defend') txt = t('hintDefend'); else if (g.mission === 'battle') txt = t('m_battle'); else txt = t('hintBricks');
      if (hint._t !== txt || hint._w !== warn) { hint._t = txt; hint._w = warn; hint.textContent = txt; hint.className = warn ? 'warn' : ''; }
    },
    setSound(muted) { $('bSnd').innerHTML = svg(muted ? 'mute' : 'sound'); },
    height() { const h = $('hud'); return h.hidden ? 0 : Math.ceil(h.getBoundingClientRect().bottom); }
  },

  banner(text, opts = {}) {
    const b = $('banner'); if (!text) { b.hidden = true; return; }
    b.hidden = false; b.innerHTML = esc(text) + (opts.skip ? '<button class="skip" data-skip="1">' + t('skip') + '</button>' : '');
    b.querySelectorAll('[data-skip]').forEach(x => { x.onclick = () => UI.app.skipTutorial(); });
  },

  /* ---------- result ---------- */
  result(r) { this.screen('result', r, { replace: true, noPush: true }); },
  pauseScreen() { this.screen('pause', {}, { noPush: true }); }
};

/* ---------- helpers ---------- */
function topbar(title, o = {}) {
  return '<div class="bar">' + (o.back === false ? '' : '<button class="ib" data-a="back" aria-label="' + t('back') + '">' + svg('back') + '</button>') + '<h1>' + esc(title) + '</h1>' + (o.coins === false ? '' : '<span class="chip coinchip">' + svg('coin') + S().coins + '</span>') + (o.extra || '') + '</div>';
}
const hero = id => HEROES.find(h => h.id === id) || HEROES[0];
const stageStars = i => (S().stages[i] && S().stages[i].stars) || 0;
function starsHtml(n, big) { let h = ''; for (let i = 0; i < 3; i++) h += svg('star', i < n ? 'on' : ''); return '<span class="stars">' + h + '</span>'; }
function worldUnlocked(w) { return w * 4 < S().unlocked; }
const thumbCache = {};
function thumb(i, w = 6) {
  if (thumbCache[i]) return thumbCache[i];
  const def = STAGES[i], world = WORLDS[def.world], L = buildStage(def, 0), c = document.createElement('canvas'); c.width = L.w * w; c.height = L.h * w;
  const x = c.getContext('2d');
  for (let y = 0; y < L.h; y++) for (let xx = 0; xx < L.w; xx++) {
    const v = L.grid[y][xx]; x.fillStyle = v === 1 ? world.wall : v === 2 ? world.brick : (xx + y) % 2 ? world.floorA : world.floorB; x.fillRect(xx * w, y * w, w, w);
    const g = L.gim[y][xx]; if (g) { x.fillStyle = { sand: '#b99a5a', ice: '#e8f8ff', lava: '#ff6a2e', current: '#38d1d9', tele: '#c070ff', poison: '#7aff4a', gate: '#ffcb2e' }[g.t]; x.fillRect(xx * w + 1, y * w + 1, w - 2, w - 2); }
  }
  if (L.core) { x.fillStyle = '#5ae0ff'; x.fillRect(L.core.x * w, L.core.y * w, w, w); }
  x.fillStyle = 'rgba(255,255,255,.9)'; L.spawns.forEach(([sx, sy]) => x.fillRect(sx * w + 1, sy * w + 1, w - 2, w - 2));
  return (thumbCache[i] = c);
}
function statBars(h) {
  const bar = (label, v, max) => '<span>' + label + '</span><div class="bar2"><i style="width:' + Math.max(6, Math.min(100, v / max * 100)) + '%"></i></div>';
  return '<div class="bars">' + bar(t('speed'), 4.2 + h.spd - 3, 4) + bar(t('bombs'), 1 + h.bomb, 3) + bar(t('range'), 2 + h.range, 4) + bar(t('shield'), 0.4 + h.shield, 2) + bar(t('fuse'), 0.4 + h.fuse * 2, 1.4) + bar(t('coinBonus'), 0.3 + h.coin / 100 * 2, 1) + '</div>';
}
function unlockText(h) {
  if (h.unlock.t === 'coins') return h.unlock.n + ' ' + t('coins');
  if (h.unlock.t === 'stars') return t('needStars', { n: h.unlock.n });
  if (h.unlock.t === 'ach') { const a = ACHIEVEMENTS.find(x => x.id === h.unlock.id); return t('needAch', { n: a ? a.name : h.unlock.id }); }
  return '';
}
const own = id => S().ownHeroes.includes(id);
function dailyInfo() { // deterministic daily summary (matches main.js)
  const d = dayKey(), w = (d * 7 + 3) % WORLDS.length, mod = DAILY_MODS[(d * 5 + 1) % DAILY_MODS.length], pool = [];
  for (let i = 0; i < NS; i++) if (!STAGES[i].boss && STAGES[i].mission !== 'survive' && STAGES[i].mission !== 'defend') pool.push(i);
  return { day: d, world: w, mod, stage: pool[(d * 11 + 5) % pool.length], salt: (d * 13) % 97 };
}
export { dailyInfo };

/* ---------- screen renderers ---------- */
const R = {};

R.home = () => {
  const h = hero(S().hero), st = streakStatus(), canDaily = st.canClaim || S().daily.missions.some(id => { const m = DAILY_MISSIONS.find(x => x.id === id); return (S().daily.progress[id] || 0) >= m.n && !S().daily.claimed[id]; });
  return `<div class="row" style="justify-content:space-between"><span class="chip coinchip">${svg('coin')}${S().coins}</span><span class="chip">${svg('star')}${totalStars()}</span><button class="ib" data-a="settings" aria-label="${t('settings')}">${svg('settings')}</button></div>
  <div class="logo"><span class="l1">BOMBER</span><span class="l2">ARENA</span><span class="l3">3D</span></div>
  <div class="spacer grow" id="spinzone"></div>
  <div class="homebtns">
    <div class="herotag">${esc(h.name)} <span class="rar-${h.rar} small">${RARITY[h.rar].name}</span></div>
    <button class="btn pri big" data-a="play">${svg('play')} ${t('play')}</button>
    <div class="grid6">
      <button class="sq" data-a="modes">${svg('modes')}${t('modes')}</button>
      <button class="sq" data-a="heroes">${svg('heroes')}${t('heroes')}</button>
      <button class="sq" data-a="shop">${svg('shop')}${t('shop')}</button>
      <button class="sq" data-a="daily">${svg('daily')}${t('daily')}${canDaily ? '<i class="dot"></i>' : ''}</button>
      <button class="sq" data-a="ranks">${svg('globe')}${t('leaderboard')}</button>
      <button class="sq" data-a="awards">${svg('trophy')}${t('achievements')}</button>
    </div>
  </div>`;
};
R.home.cls = 'home';

R.modes = () => {
  const M = [['campaign', 'map', 'modes'], ['dailyChallenge', 'daily', 'daily'], ['survival', 'survival', 'flame'], ['battle', 'battle', 'skull'], ['coop', 'coop', 'heroes'], ['timeattack', 'timeattack', 'clock']];
  return topbar(t('modes')) + '<div class="scroll">' + M.map(([k, a, ic]) => `<button class="card glass mode" data-a="mode_${a}"><span class="mi">${svg(ic)}</span><span class="grow"><h3>${t(k)}</h3><span class="mut small">${t(k === 'dailyChallenge' ? 'dailyD' : k + 'D')}</span></span>${svg('play')}</button>`).join('') + '</div>';
};
R.worlds = (p) => {
  const mode = p.mode || 'campaign', w = p.world != null ? p.world : S().lastWorld, W = WORLDS[w];
  const title = mode === 'coop' ? t('coop') : mode === 'timeattack' ? t('timeattack') : t('campaign');
  let tabs = WORLDS.map((x, i) => `<button class="wtab ${i === w ? 'on' : ''} ${worldUnlocked(i) ? '' : 'lk'}" style="--wc:${x.accent}" data-a="world" data-w="${i}">${worldUnlocked(i) ? '' : svg('lock') + ' '}${x.name}</button>`).join('');
  let list = '';
  for (let k = 0; k < 4; k++) {
    const i = w * 4 + k, s = STAGES[i], unlocked = i < S().unlocked, best = S().stages[i];
    list += `<button class="stg ${unlocked ? '' : 'lk'} ${S().newUnlock === i ? 'new' : ''}" data-a="stage" data-i="${i}"><canvas data-th="${i}" width="78" height="66"></canvas><span class="num">${i + 1}</span><span class="grow"><h3>${esc(s.name)}</h3><span class="mut small">${svg(MISSION_ICON[s.boss ? 'clear' : s.mission])} ${t(stageMission(s), { n: s.goal || '' })}</span><br>${unlocked ? starsHtml(stageStars(i)) : svg('lock')}</span>${s.boss ? '<span class="bossb">' + svg('crown') + '</span>' : ''}</button>`;
  }
  return topbar(title) + `<div class="wtabs">${tabs}</div><div class="scroll"><div class="glass pad" style="margin-bottom:10px"><b>${W.name}</b><br><span class="mut small">${W.blurb}</span></div>${list}</div>`;
};
R.worlds.post = (el, p) => {
  el.querySelectorAll('canvas[data-th]').forEach(c => { const src = thumb(+c.dataset.th); c.getContext('2d').imageSmoothingEnabled = false; c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); });
  const w = p.world != null ? p.world : S().lastWorld; S().newUnlock = -1; persist();
  const on = el.querySelector('.wtab.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
  if (UI.app.preview) UI.app.preview(w);
};
R.mode_picker = () => '';

R.heroes = (p) => heroPanel(p, false);
R.heroes.cls = 'hs';
R.heroes.post = (el, p) => heroPost(el, p);
R.shop = (p) => heroPanel(p, true);
R.shop.cls = 'hs';
R.shop.post = (el, p) => heroPost(el, p);

function heroPanel(p, shop) {
  const tab = p.tab || 'heroes', slot = p.slot || 0, sel = p.sel || (slot ? S().hero2 : S().hero), h = hero(sel), owned = own(h.id);
  const tabs = shop ? `<div class="seg" style="margin-bottom:8px"><button class="${tab === 'heroes' ? 'on' : ''}" data-a="tab" data-t="heroes">${t('heroes')}</button><button class="${tab === 'tint' ? 'on' : ''}" data-a="tab" data-t="tint">${t('tint')}</button><button class="${tab === 'aura' ? 'on' : ''}" data-a="tab" data-t="aura">${t('aura')}</button></div>` : `<div class="seg" style="margin-bottom:8px"><button class="${slot === 0 ? 'on' : ''}" data-a="slot" data-s="0">P1</button><button class="${slot === 1 ? 'on' : ''}" data-a="slot" data-s="1">P2</button></div>`;
  let body = '';
  if (tab === 'heroes') {
    const cards = HEROES.map(x => `<button class="hcard ${x.id === sel ? 'sel' : ''} ${own(x.id) ? '' : 'lk'}" data-a="pick" data-h="${x.id}"><div class="av" style="background:${x.color}">${esc(x.name[0])}</div>${esc(x.name)}${own(x.id) ? '' : svg('lock', 'lockic')}</button>`).join('');
    const equipped = (slot ? S().hero2 : S().hero) === h.id;
    let act = '';
    if (owned) act = equipped ? `<button class="btn dis grow">${svg('check')} ${t('equipped')}</button>` : `<button class="btn pri grow" data-a="equip">${t('equip')}</button>`;
    else if (h.unlock.t === 'coins') act = `<button class="btn gold grow ${S().coins >= h.unlock.n ? '' : 'dis'}" data-a="buyHero">${svg('coin')} ${t('buy')} ${h.unlock.n}</button>`;
    else act = `<button class="btn dis grow">${svg('lock')} ${esc(unlockText(h))}</button>`;
    body = `<div class="row"><div class="grow"><h2 style="margin:0">${esc(h.name)} <span class="small rar-${h.rar}">${RARITY[h.rar].name}</span></h2><p class="mut small">${esc(h.passive)}</p></div></div>${statBars(h)}<div class="hrow" style="margin-top:10px">${cards}</div><div class="row">${act}</div>`;
  } else {
    const list = tab === 'tint' ? TINTS : AURAS, ownList = tab === 'tint' ? S().ownTints : S().ownAuras, cur = tab === 'tint' ? S().tint : S().aura;
    body = `<div class="cards" style="grid-template-columns:repeat(auto-fill,minmax(130px,1fr))">` + list.map(x => { const o = ownList.includes(x.id), col = x.color || h.color; return `<button class="card ${cur === x.id ? 'sel' : ''}" data-a="item" data-k="${tab}" data-id="${x.id}"><div class="row"><span class="swatch" style="background:${col}"></span><span><b>${x.name}</b><br><span class="small ${o ? 'mut' : 'gold'}">${o ? (cur === x.id ? t('equipped') : t('owned')) : x.price + ' ' + t('coins')}</span></span></div></button>`; }).join('') + '</div>';
  }
  return topbar(shop ? t('shop') : t('heroes')) + '<div class="spin grow" id="spinzone"></div><div class="glass pad" style="max-height:62%;overflow-y:auto;touch-action:pan-y">' + tabs + body + '</div>';
}
function heroPost(el, p) {
  const tab = p.tab || 'heroes', slot = p.slot || 0, sel = p.sel || (slot ? S().hero2 : S().hero), h = hero(sel);
  UI.app.showHero(h, tab === 'tint' ? S().tint : S().tint, true);
  const hr = el.querySelector('.hrow'); const on = el.querySelector('.hcard.sel'); if (on && hr) hr.scrollLeft = on.offsetLeft - 120;
}

R.daily = () => {
  rollDaily(); const D = S().daily, info = dailyInfo(), st = streakStatus(), W = WORLDS[info.world];
  const days = DAILY_REWARDS.map((r, i) => `<div class="day ${i === st.count % 7 ? 'cur' : ''} ${i < st.count % 7 ? 'done' : ''}">${t('today') && i === st.count % 7 ? t('today') : 'D' + (i + 1)}<br>${svg('coin')}${r}</div>`).join('');
  const ms = D.missions.map(id => { const m = DAILY_MISSIONS.find(x => x.id === id), pr = Math.min(m.n, D.progress[id] || 0), done = pr >= m.n, cl = D.claimed[id]; return `<div class="glass ach ${done ? 'done' : ''}"><span class="ai">${svg(done ? 'check' : 'target')}</span><span class="grow"><b>${t('m_' + 'x') && m.name.replace('{n}', m.n)}</b><div class="pb"><i style="width:${pr / m.n * 100}%"></i></div></span>${cl ? '<span class="mut small">' + t('claimed') + '</span>' : done ? `<button class="btn gold sm" data-a="claimM" data-id="${id}">+${m.reward}</button>` : `<span class="small gold">${svg('coin')}${m.reward}</span>`}</div>`; }).join('');
  return topbar(t('daily')) + `<div class="scroll"><div class="glass pad" style="margin-bottom:10px"><h2>${t('dailyChallenge')}</h2><p><b style="color:${W.accent}">${W.name}</b> · ${esc(info.mod.name)}</p><p class="mut small">${esc(info.mod.desc)}</p><div class="row" style="margin-top:10px"><button class="btn pri grow" data-a="playDaily">${svg('play')} ${t('play')}</button></div>${D.done ? '<p class="small gold" style="margin-top:6px">' + svg('check') + ' ' + t('cleared') + '</p>' : ''}</div>
  <div class="glass pad" style="margin-bottom:10px"><h2>${svg('gift')} ${t('streak')}: ${st.count}</h2><div class="days">${days}</div><button class="btn gold ${st.canClaim ? '' : 'dis'}" style="width:100%;margin-top:10px" data-a="claimStreak">${st.canClaim ? t('claim') + ' +' + DAILY_REWARDS[st.count % 7] : t('claimed')}</button></div>
  <h2>${t('dailyMissions')}</h2>${ms}</div>`;
};
R.awards = () => {
  const stats = { ...S().stats, stars: totalStars() }, done = ACHIEVEMENTS.filter(a => S().ach[a.id]).length;
  return topbar(t('achievements') + ' ' + done + '/' + ACHIEVEMENTS.length) + '<div class="scroll">' + ACHIEVEMENTS.map(a => { const v = Math.min(a.n, stats[a.key] || 0), d = !!S().ach[a.id]; return `<div class="glass ach ${d ? 'done' : ''}"><span class="ai">${svg(d ? 'trophy' : 'lock')}</span><span class="grow"><b>${esc(a.name)}</b><br><span class="mut small">${esc(a.desc)}</span><div class="pb"><i style="width:${v / a.n * 100}%"></i></div></span><span class="small gold">${svg('coin')}${a.reward}</span></div>`; }).join('') + '</div>';
};
R.ranks = (p) => {
  const tab = p.tab || 'local';
  return topbar(t('leaderboard')) + `<div class="seg" style="align-self:flex-start;margin-bottom:8px"><button class="${tab === 'local' ? 'on' : ''}" data-a="rtab" data-t="local">${t('local')}</button><button class="${tab === 'week' ? 'on' : ''}" data-a="rtab" data-t="week">${t('weekly')}</button><button class="${tab === 'world' ? 'on' : ''}" data-a="rtab" data-t="world">${t('worldTop')}</button></div><div class="scroll" id="lbbody"><p class="mut">${t('loading')}</p></div>`;
};
R.ranks.post = async (el, p) => {
  const body = el.querySelector('#lbbody'), tab = p.tab || 'local';
  const rows = a => a.length ? a.map((x, i) => `<div class="lbrow"><span class="rk">${i + 1}</span><span class="grow">${esc(x.n)}</span><span class="gold">${x.s}</span></div>`).join('') : '<p class="mut">-</p>';
  if (tab === 'local') { const a = (S().lb || []).slice().sort((x, y) => y.s - x.s).slice(0, 10); body.innerHTML = rows(a); return; }
  const a = await fetchTop(tab === 'week'); if (UI.curName !== 'ranks') return;
  body.innerHTML = a ? rows(a) : '<p class="mut">' + t('onlineSoon') + '</p>';
};
R.settings = () => {
  const c = S().cfg, tg = (k, on) => `<button class="tgl ${on ? 'on' : ''}" data-a="tgl" data-k="${k}" role="switch" aria-checked="${on}"></button>`;
  const seg = (k, opts, cur) => '<div class="seg">' + opts.map(([v, l]) => `<button class="${String(cur) === String(v) ? 'on' : ''}" data-a="segv" data-k="${k}" data-v="${v}">${l}</button>`).join('') + '</div>';
  return topbar(t('settings'), { coins: false }) + `<div class="scroll"><div class="glass pad">
  <h3>${svg('sound')} Audio</h3>
  <div class="set"><label>${t('music')}</label><input type="range" min="0" max="100" value="${Math.round(c.music * 100)}" data-i="rng" data-k="music"></div>
  <div class="set"><label>${t('sfx')}</label><input type="range" min="0" max="100" value="${Math.round(c.sfx * 100)}" data-i="rng" data-k="sfx"></div>
  <div class="set"><label>${t('vibration')}</label>${tg('vib', c.vib)}</div>
  <h3 style="margin-top:12px">${svg('camera')} ${t('quality')}</h3>
  <div class="set"><label>${t('quality')}</label>${seg('quality', [['auto', t('qAuto')], ['low', t('qLow')], ['medium', t('qMed')], ['high', t('qHigh')]], c.quality)}</div>
  <div class="set"><label>${t('camera')}</label>${seg('cam', [['angled', t('camAngled')], ['top', t('camTop')], ['chase', t('camChase')]], c.cam)}</div>
  <h3 style="margin-top:12px">${svg('gamepad')} ${t('controls')}</h3>
  <div class="set"><label>${t('controls')}</label>${seg('ctrl', [['joy', t('cJoy')], ['dpad', t('cDpad')], ['swipe', t('cSwipe')]], c.ctrl)}</div>
  <div class="set"><label>${t('ctrlSize')}</label><input type="range" min="70" max="140" value="${Math.round(c.ctrlSize * 100)}" data-i="rng" data-k="ctrlSize"></div>
  <div class="set"><label>${t('leftHand')}</label>${tg('left', c.left)}</div>
  <div class="set"><label>${t('difficulty')}</label>${seg('diff', [[0, 'Easy'], [1, 'Normal'], [2, 'Hard'], [3, 'Insane']], c.diff)}</div>
  <h3 style="margin-top:12px">${svg('info')} ${t('language')} / Access</h3>
  <div class="set"><label>${t('language')}</label>${seg('lang', [['en', 'English'], ['rm', 'Roman Urdu']], c.lang)}</div>
  <div class="set"><label>${t('colorblind')}</label>${tg('cb', c.cb)}</div>
  <div class="set"><label>${t('reduceMotion')}</label>${tg('rm', c.rm)}</div>
  <h3 style="margin-top:12px">${svg('hero')} ${t('name')}</h3>
  <div class="set"><label>${esc(S().name) || '-'}</label><button class="btn sm" data-a="setName">${t('save')}</button></div>
  <div class="set"><label>${t('saveCode')}</label><button class="btn sm" data-a="exp">${t('export')}</button><button class="btn sm" data-a="imp">${t('import')}</button></div>
  <div class="set"><label>${t('offline')}</label><button class="btn sm" data-a="offline">${svg('download')}</button></div>
  ${UI.app.canInstall && UI.app.canInstall() ? `<div class="set"><label>${t('install')}</label><button class="btn sm pri" data-a="install">${svg('plus')}</button></div>` : ''}
  <div class="set"><label>${t('reset')}</label><button class="btn sm bad" data-a="resetAll">${svg('close')}</button></div>
  <p class="mut small" style="margin-top:10px">Bomber Arena 3D v${VERSION}<br>Models: Quaternius (CC0).</p></div></div>`;
};
R.pause = () => `<div class="res glass" style="margin:auto"><h1>${t('paused')}</h1><div class="btns"><button class="btn pri big" data-a="resume">${svg('play')} ${t('resume')}</button><button class="btn" data-a="restart">${svg('refresh')} ${t('restart')}</button><button class="btn" data-a="settings">${svg('settings')} ${t('settings')}</button><button class="btn bad" data-a="toHome">${svg('home')} ${t('home')}</button></div></div>`;
R.pause.cls = 'dim center';
R.result = (r) => {
  const win = r.result === 'win';
  const title = r.title || (win ? t('victory') : r.result === 'draw' ? t('draw') : r.gameOver ? t('gameOver') : t('defeat'));
  const rows = (r.rows || []).map(([k, v]) => `<div class="stat"><span class="mut">${k}</span><span>${v}</span></div>`).join('');
  const stars = r.stars != null ? `<div class="bigstars">${[0, 1, 2].map(i => svg('star', i < r.stars ? 'on' : '').replace('class="ic', `style="animation-delay:${0.4 + i * 0.35}s" class="ic`)).join('')}</div>` : '';
  return `<div class="res glass"><h1 style="color:${win ? 'var(--gold)' : 'var(--bad)'}">${esc(title)}</h1>${r.sub ? '<p class="mut">' + esc(r.sub) + '</p>' : ''}${stars}${rows}<div class="stat"><span class="mut">${t('coins')}</span><span class="gold">${svg('coin')} <b id="coinCount">0</b></span></div><div class="btns">${(r.buttons || []).map(b => `<button class="btn ${b.cls || ''}" data-a="${b.a}">${b.icon ? svg(b.icon) : ''} ${b.label}</button>`).join('')}</div></div>`;
};
R.result.cls = 'dim center';
R.result.post = (el, r) => {
  const c = el.querySelector('#coinCount'), target = r.coins || 0; let n = 0; const t0 = performance.now();
  if (r.stars) for (let i = 0; i < r.stars; i++) setTimeout(() => sfx('star'), 400 + i * 350);
  const tick = () => { const k = Math.min(1, (performance.now() - t0) / 900); n = Math.round(target * k); if (c.isConnected) { c.textContent = n; if (k < 1) requestAnimationFrame(tick); } };
  tick();
};

/* ---------- actions ---------- */
const A = {
  back() { UI.back(); },
  play() { UI.screen('worlds', { mode: 'campaign' }); },
  modes() { UI.screen('modes'); }, heroes() { UI.screen('heroes', {}); }, shop() { UI.screen('shop', {}); }, daily() { UI.screen('daily'); }, ranks() { UI.screen('ranks', {}); }, awards() { UI.screen('awards'); }, settings() { UI.screen('settings'); },
  mode_map() { UI.screen('worlds', { mode: 'campaign' }); },
  mode_coop() { UI.screen('worlds', { mode: 'coop' }); },
  mode_timeattack() { UI.screen('worlds', { mode: 'timeattack' }); },
  mode_daily() { UI.screen('daily'); },
  mode_survival() { worldPicker('survival'); }, mode_battle() { worldPicker('battle'); },
  world(a, p) { const w = +a.dataset.w; S().lastWorld = w; persist(); UI.screen('worlds', { ...p, world: w }, { replace: true, noPush: true }); },
  stage(a, p) {
    const i = +a.dataset.i; if (i >= S().unlocked) { UI.toast(t('locked'), 'bad', 'lock'); sfx('error'); return; }
    const s = STAGES[i], mode = p.mode || 'campaign', b = S().stages[i] || {};
    const types = [...new Set(s.types)].map(k => { const e = ENEMY_TYPES[k]; return `<div class="etype"><span class="ei" style="background:${e.color}">${svg(e.icon)}</span><span class="grow"><b>${e.name}</b><br><span class="mut small">${t('weak')}: ${e.weak}</span></span></div>`; }).join('');
    const boss = s.boss ? (() => { const B = BOSSES[WORLDS[s.world].id]; return `<div class="etype"><span class="ei" style="background:${B.color}">${svg('crown')}</span><span class="grow"><b>${B.name}</b><br><span class="mut small">${B.hp} HP · ${B.pattern}</span></span></div>`; })() : '';
    UI.modal(`<div class="row"><canvas id="mthumb" class="thumbbig" style="width:46%"></canvas><div class="grow"><h2 style="margin:0">${i + 1}. ${esc(s.name)}</h2>${starsHtml(stageStars(i))}<p class="small mut" style="margin-top:6px">${svg(MISSION_ICON[s.boss ? 'clear' : s.mission])} ${t(stageMission(s), { n: s.goal || '' })}</p><p class="small mut">${t('par')}: ${fmtTime(s.par)}${b.bestTime ? ' · ' + t('bestTime') + ': ' + fmtTime(b.bestTime) : ''}${b.best ? ' · ' + t('best') + ': ' + b.best : ''}</p></div></div><div style="margin:10px 0 6px">${boss}${types}</div><button class="btn pri big" style="width:100%" data-a="startStage" data-i="${i}" data-m="${mode}">${svg('play')} ${t('start')}</button>`);
    const c = $('mthumb'); if (c) { c.width = 78; c.height = 66; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(thumb(i), 0, 0, 78, 66); }
  },
  startStage(a) { UI.closeModal(); UI.app.startStage(+a.dataset.i, a.dataset.m); },
  pickWorld(a) { UI.closeModal(); UI.app.startMode(a.dataset.mode, { world: +a.dataset.w }); },
  tab(a, p) { UI.screen('shop', { ...p, tab: a.dataset.t }, { replace: true, noPush: true }); },
  slot(a, p) { UI.screen('heroes', { slot: +a.dataset.s }, { replace: true, noPush: true }); },
  pick(a, p) { UI.screen(UI.curName, { ...p, sel: a.dataset.h }, { replace: true, noPush: true }); },
  equip(a, p) { const sel = p.sel || (p.slot ? S().hero2 : S().hero); if (p.slot) S().hero2 = sel; else S().hero = sel; persist(); UI.app.cheer(); sfx('buy'); UI.refresh(); },
  buyHero(a, p) { const h = hero(p.sel || S().hero); if (S().coins < h.unlock.n) { UI.toast(t('notEnough'), 'bad'); sfx('error'); return; } S().coins -= h.unlock.n; S().ownHeroes.push(h.id); S().stats.purchases++; persist(true); sfx('buy'); UI.app.cheer(); UI.toast(h.name + ' ' + t('owned'), 'gold', 'check'); UI.app.afterBuy(); UI.refresh(); },
  item(a, p) {
    const kind = a.dataset.k, id = a.dataset.id, list = kind === 'tint' ? TINTS : AURAS, it = list.find(x => x.id === id), ol = kind === 'tint' ? S().ownTints : S().ownAuras;
    if (!ol.includes(id)) { if (S().coins < it.price) { UI.toast(t('notEnough'), 'bad'); sfx('error'); return; } S().coins -= it.price; ol.push(id); S().stats.purchases++; sfx('buy'); UI.app.afterBuy(); }
    if (kind === 'tint') S().tint = id; else S().aura = id; persist(true); UI.app.cheer(); UI.refresh();
  },
  playDaily() { UI.app.startMode('daily', {}); },
  claimStreak() { UI.app.claimStreak(); UI.refresh(); },
  claimM(a) { UI.app.claimMission(a.dataset.id); UI.refresh(); },
  rtab(a, p) { UI.screen('ranks', { tab: a.dataset.t }, { replace: true, noPush: true }); },
  tgl(a) { const k = a.dataset.k; S().cfg[k] = !S().cfg[k]; persist(); UI.app.cfgChanged(k); UI.refresh(); },
  segv(a) { const k = a.dataset.k; let v = a.dataset.v; if (k === 'diff') v = +v; S().cfg[k] = v; persist(); UI.app.cfgChanged(k); UI.refresh(); },
  rng(a) { const k = a.dataset.k, v = +a.value / 100; S().cfg[k] = v; persist(); UI.app.cfgChanged(k); },
  setName() { UI.askName(n => { if (n) { S().name = n; persist(true); } UI.refresh(); }); },
  nameOk() { const n = cleanName(($('nmi') || {}).value) || 'Player'; UI.closeModal(); if (UI._nameCb) UI._nameCb(n); },
  nameNo() { UI.closeModal(); if (UI._nameCb) UI._nameCb(null); },
  exp() { const code = UI.app.exportCode(); UI.modal(`<h2>${t('saveCode')}</h2><textarea class="txtin" readonly id="codebox">${esc(code)}</textarea><div class="row" style="margin-top:12px"><button class="btn pri grow" data-a="copyCode">${t('copied').replace('!', '')}</button><button class="btn grow" data-a="closeM">${t('back')}</button></div>`, true); },
  copyCode() { const b = $('codebox'); b.select(); try { navigator.clipboard.writeText(b.value); } catch (e) { document.execCommand('copy'); } UI.toast(t('copied'), 'good'); },
  imp() { UI.modal(`<h2>${t('saveCode')}</h2><textarea class="txtin" id="codein" placeholder="..."></textarea><div class="row" style="margin-top:12px"><button class="btn pri grow" data-a="doImport">${t('import')}</button><button class="btn grow" data-a="closeM">${t('back')}</button></div>`, true); },
  doImport() { const ok = UI.app.importCode($('codein').value); UI.closeModal(); UI.toast(t(ok ? 'imported' : 'invalid'), ok ? 'good' : 'bad'); if (ok) UI.app.cfgChanged('all'); UI.refresh(); },
  closeM() { UI.closeModal(); },
  offline() { UI.app.offline(); },
  install() { UI.app.install(); },
  resetAll() { UI.confirm(t('confirmReset'), () => { UI.app.resetAll(); UI.screen('home'); }); },
  confirmYes() { UI.closeModal(); if (UI._yes) UI._yes(); },
  confirmNo() { UI.closeModal(); },
  resume() { UI.app.resume(); },
  restart() { UI.app.restart(); },
  toHome() { UI.app.toHome(); },
  next() { UI.app.next(); },
  retry() { UI.app.restart(); },
  toMap() { UI.app.toMap(); }
};
function worldPicker(mode) {
  const chips = WORLDS.map((w, i) => `<button class="btn sm ${worldUnlocked(i) ? '' : 'dis'}" style="margin:3px;border-color:${w.accent}" data-a="pickWorld" data-mode="${mode}" data-w="${i}">${worldUnlocked(i) ? '' : svg('lock')}${w.name}</button>`).join('');
  UI.modal(`<h2>${t(mode)}</h2><p class="mut small" style="margin-bottom:8px">${t('world')}</p><div class="row wrap">${chips}</div>`);
}
export { R as screens, A as actions, TIPS };
