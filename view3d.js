import * as THREE from 'three';
import { GLTFLoader } from './lib/loaders/GLTFLoader.js';
import { clone } from './lib/utils/SkeletonUtils.js';

const cv = document.getElementById('c');
const stage = document.getElementById('stage');
const G = () => window.G3;
const CAM_MODES = ['angled', 'top', 'chase'];
let camModeIdx = 0;

if (location.search.includes('2d')) {
  window.R3 = { on: false, frame() {}, setCamMode() {}, getCamMode() { return '2D'; } };
  throw new Error('2D mode forced via query string');
}

let ren;
try {
  ren = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default', alpha: false });
} catch (err) {
  window.R3 = { on: false, frame() {}, setCamMode() {}, getCamMode() { return '2D'; } };
  throw err;
}

const el = ren.domElement;
ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
ren.outputColorSpace = THREE.SRGBColorSpace;
ren.toneMapping = THREE.ACESFilmicToneMapping;
ren.toneMappingExposure = 1.08;
el.style.cssText = 'position:absolute;pointer-events:none;border-radius:12px;display:block;box-shadow:0 6px 28px rgba(0,0,0,.42)';
stage.appendChild(el);

const sc = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 120);
sc.background = new THREE.Color('#0e1220');
sc.fog = new THREE.FogExp2('#0e1220', 0.012);

const hemiLight = new THREE.HemisphereLight(0xffffff, 0x556688, 1.85);
hemiLight.position.set(0, 20, 0);
sc.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfff6e5, 1.8);
dirLight.position.set(5, 14, 8);
sc.add(dirLight);

const rimLight = new THREE.DirectionalLight(0x7ab8ff, 0.7);
rimLight.position.set(-8, 8, -6);
sc.add(rimLight);

const box = new THREE.BoxGeometry(1, 1, 1);
const M = (c, r = 0.75) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.08 });
const mEdge = M('#434d6e', 0.65);
const mPil = M('#8a8f9c', 0.7);
const mBrick = M('#c4673a', 0.85);
const mShr = new THREE.MeshStandardMaterial({ color: '#a84a62', emissive: '#5a1628', emissiveIntensity: 0.45, roughness: 0.6 });

const floorGeo = new THREE.PlaneGeometry(15.2, 13.2);
const floorMat = M('#4a7c3a', 0.9);
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.set(6, 0, 5);
sc.add(floor);

const loader = new GLTFLoader();
const tl = new THREE.TextureLoader();
const cache = {};
const texCache = {};

const PM0 = ['Panda', 'Penguin', 'Pig', 'Chicken', 'Mushroom', 'Yeti', 'Deer', 'Crab'];
const EN = ['Demon', 'GreenDemon', 'Skull', 'Ghost', 'Alien', 'Cyclops', 'Bat', 'Bee', 'Cthulhu', 'Alien_Tall'];

function loadTex(name) {
  const path = 'models/' + name + '_Texture.png';
  if (texCache[path]) return texCache[path];
  texCache[path] = new Promise(res => {
    tl.load(
      path,
      t => {
        t.flipY = false;
        t.colorSpace = THREE.SRGBColorSpace;
        res(t);
      },
      undefined,
      () => res(null)
    );
  });
  return texCache[path];
}

function load(n) {
  if (cache[n]) return cache[n];
  cache[n] = new Promise(res => {
    loader.load(
      'models/' + n + '.gltf',
      g => {
        const b = new THREE.Box3().setFromObject(g.scene);
        const s = b.getSize(new THREE.Vector3());
        const maxDim = Math.max(s.x, s.y, s.z, 0.01);
        const k = 0.88 / maxDim;
        res({ n, scene: g.scene, anims: g.animations || [], k, min: b.min.y });
      },
      undefined,
      () => res(null)
    );
  });
  return cache[n];
}

const cells = new Map();
const bm = new Map();
const fm = new Map();
const im = new Map();
const pm = new Map();

let lastGrid = null;
let last = performance.now();
let cw = 0;
let ch = 0;

const IC = { B: '#3d8bff', F: '#ff5a3d', S: '#2ecc71', H: '#a45cff', K: '#ffa31a' };
const bGeo = new THREE.SphereGeometry(0.36, 16, 12);
const bMat = new THREE.MeshStandardMaterial({ color: '#262b3d', roughness: 0.4, metalness: 0.25 });
const fuseGeo = new THREE.CylinderGeometry(0.035, 0.045, 0.22, 8);
const fuseMat = new THREE.MeshStandardMaterial({ color: '#caa46a', roughness: 0.7 });
const sparkGeo = new THREE.SphereGeometry(0.08, 8, 8);
const sparkMat = new THREE.MeshBasicMaterial({ color: '#ffd23d' });

const fGeo = new THREE.BoxGeometry(0.92, 0.65, 0.92);
const fMat = new THREE.MeshBasicMaterial({ color: '#ff8f24', transparent: true, opacity: 0.88 });
const fCoreGeo = new THREE.BoxGeometry(0.56, 0.75, 0.56);
const fCoreMat = new THREE.MeshBasicMaterial({ color: '#fff08a', transparent: true, opacity: 0.95 });

const iGeo = new THREE.OctahedronGeometry(0.28, 0);
const door = new THREE.Mesh(box, new THREE.MeshStandardMaterial({ color: '#7a4a2a', roughness: 0.6 }));
door.scale.set(0.84, 0.16, 0.84);
door.position.set(0, 0.08, 0);
door.visible = false;
sc.add(door);

function sweep(map, keep) {
  for (const [k, m] of map) {
    if (!keep.has(k)) {
      sc.remove(m);
      map.delete(k);
    }
  }
}

function mkBombMesh() {
  const grp = new THREE.Group();
  const sphere = new THREE.Mesh(bGeo, bMat);
  sphere.name = 'body';
  const fuse = new THREE.Mesh(fuseGeo, fuseMat);
  fuse.position.set(0.14, 0.38, 0);
  fuse.rotation.z = -0.45;
  const sp = new THREE.Mesh(sparkGeo, sparkMat);
  sp.name = 'spark';
  sp.position.set(0.22, 0.49, 0);
  grp.add(sphere, fuse, sp);
  return grp;
}

function mkFlameMesh() {
  const grp = new THREE.Group();
  const outer = new THREE.Mesh(fGeo, fMat);
  outer.name = 'outer';
  const inner = new THREE.Mesh(fCoreGeo, fCoreMat);
  grp.add(outer, inner);
  return grp;
}

function mkP(p, g) {
  const grp = new THREE.Group();
  const ph = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 12), M(p.col || '#fff', 0.5));
  ph.position.y = 0.42;
  grp.add(ph);
  sc.add(grp);

  const e = { grp, ph, t: 0, ang: 0, acts: {}, cur: null, mixer: null, sh: null, loaded: false };
  const PM = (G() && G().chars) || PM0;
  const name = p.boss
    ? 'YellowDragon'
    : !p.ai
    ? PM[(p.i === 0 ? g.skin : (g.skin + 3) % PM.length) % PM.length]
    : EN[(g.lvl * 3 + p.i) % EN.length];

  Promise.all([load(name), loadTex(name)]).then(([m, tex]) => {
    if (!m || !grp.parent) return;
    const o = clone(m.scene);
    const scaleFactor = m.k * (p.boss ? 1.45 : 0.96);
    o.scale.setScalar(scaleFactor);
    o.position.y = -m.min * scaleFactor;
    o.traverse(c => {
      c.frustumCulled = false;
      if (c.isMesh && c.material) {
        c.material = c.material.clone();
        if (tex) {
          c.material.map = tex;
        }
        if (p.boss) {
          c.material.emissive = new THREE.Color('#440818');
          c.material.emissiveIntensity = 0.35;
        }
        c.material.needsUpdate = true;
      }
    });
    grp.remove(ph);
    grp.add(o);
    e.loaded = true;
    if (m.anims && m.anims.length) {
      e.mixer = new THREE.AnimationMixer(o);
      m.anims.forEach(a => {
        e.acts[a.name] = e.mixer.clipAction(a);
      });
    }
  });
  return e;
}

function play(e, n, once) {
  if (!e.mixer) return;
  const a = e.acts[n] || e.acts.Walk || e.acts.Flying || e.acts.Idle;
  if (!a || e.cur === a) return;
  if (once) {
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
  } else {
    a.setLoop(THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = false;
  }
  a.reset().fadeIn(0.14).play();
  if (e.cur && e.cur !== a) e.cur.fadeOut(0.14);
  e.cur = a;
}

function updateCamera(g, dt) {
  const mode = CAM_MODES[camModeIdx];
  const d = cam.userData.d || 16;
  const sh = g.shake > 0 ? (Math.random() - 0.5) * g.shake * 0.022 : 0;
  const p1 = g.ps && g.ps[0] && g.ps[0].alive ? g.ps[0] : null;
  let px = 6, py = 5;
  if (p1) {
    px = p1.cx + (p1.mv ? (p1.mv.x - p1.cx) * p1.mv.t : 0);
    py = p1.cy + (p1.mv ? (p1.mv.y - p1.cy) * p1.mv.t : 0);
  }

  if (mode === 'top') {
    cam.position.set(6 + sh, d * 1.05, 5.1);
    cam.lookAt(6, 0, 5.05);
  } else if (mode === 'chase' && p1) {
    const dv = (g.DIRS && g.DIRS[p1.dir]) || [0, 1];
    const tx = 6 * 0.45 + px * 0.55;
    const tz = 5.2 * 0.45 + py * 0.55;
    const cx = tx - dv[0] * 3.2 + sh;
    const cz = tz - dv[1] * 3.2 + 5.5;
    cam.position.x += (cx - cam.position.x) * Math.min(1, dt * 8);
    cam.position.y += (d * 0.72 - cam.position.y) * Math.min(1, dt * 8);
    cam.position.z += (cz - cam.position.z) * Math.min(1, dt * 8);
    cam.lookAt(tx, 0.2, tz);
  } else {
    cam.position.set(6 + sh, d * 0.84, 5 + d * 0.58);
    cam.lookAt(6, 0, 5.2);
  }
}

function frame() {
  const g = G();
  if (!g || !g.grid) return;
  const now = performance.now();
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;

  const w = cv.clientWidth;
  const h = cv.clientHeight;
  if (!w || !h) return;

  if (w !== cw || h !== ch) {
    cw = w;
    ch = h;
    ren.setSize(w, h, false);
    el.style.width = w + 'px';
    el.style.height = h + 'px';
    el.style.left = cv.offsetLeft + 'px';
    el.style.top = cv.offsetTop + 'px';
    cam.aspect = w / h;
    const t = Math.tan((cam.fov * Math.PI) / 360);
    const d = Math.max(7.6 / (t * cam.aspect), (7.4 / t) * 0.82);
    cam.userData.d = d;
    cam.updateProjectionMatrix();
  }

  cv.style.visibility = 'hidden';
  el.style.visibility = 'visible';

  updateCamera(g, dt);

  const th = g.TH[g.thI] || g.TH[0];
  floor.material.color.set(th[0]);
  mPil.color.set(th[2]);
  mBrick.color.set(th[4]);
  sc.background.set(th[1]);
  if (sc.fog) sc.fog.color.set(th[1]);

  if (g.grid !== lastGrid) {
    cells.forEach(m => sc.remove(m));
    cells.clear();
    lastGrid = g.grid;
  }

  for (let y = 0; y < g.H; y++) {
    for (let x = 0; x < g.W; x++) {
      const v = g.grid[y][x];
      const t = v >= 1 && v <= 3 ? v : 0;
      const k = y * g.W + x;
      const m = cells.get(k);
      if (m && m.userData.t === t) continue;
      if (m) {
        sc.remove(m);
        cells.delete(k);
      }
      if (t) {
        const edge = x === 0 || y === 0 || x === g.W - 1 || y === g.H - 1;
        const n = new THREE.Mesh(
          box,
          t === 1 ? (edge ? mEdge : mPil) : t === 2 ? mBrick : mShr
        );
        n.position.set(x, t === 2 ? 0.44 : 0.5, y);
        n.scale.set(t === 2 ? 0.92 : 1, t === 2 ? 0.88 : 1, t === 2 ? 0.92 : 1);
        n.userData.t = t;
        sc.add(n);
        cells.set(k, n);
      }
    }
  }

  let keep = new Set();
  g.bombs.forEach(b => {
    keep.add(b);
    let m = bm.get(b);
    if (!m) {
      m = mkBombMesh();
      sc.add(m);
      bm.set(b, m);
    }
    const pulse = 1 + 0.14 * Math.sin(g.an * 12);
    m.position.set(b.x, 0.36, b.y);
    m.scale.setScalar(pulse);
    const sp = m.getObjectByName('spark');
    if (sp) sp.visible = Math.sin(g.an * 28) > 0;
  });
  sweep(bm, keep);

  keep = new Set();
  g.flames.forEach(f => {
    keep.add(f);
    let m = fm.get(f);
    if (!m) {
      m = mkFlameMesh();
      sc.add(m);
      fm.set(f, m);
    }
    const hScale = 0.65 * Math.min(1, f.t * 4) + 0.15;
    m.position.set(f.x, 0.34, f.y);
    m.scale.set(0.92, hScale, 0.92);
  });
  sweep(fm, keep);

  keep = new Set();
  for (let y = 0; y < g.H; y++) {
    for (let x = 0; x < g.W; x++) {
      const it = g.items[y][x];
      if (!it) continue;
      const k = y * g.W + x;
      keep.add(k);
      let m = im.get(k);
      if (!m || m.userData.c !== it) {
        if (m) sc.remove(m);
        const col = IC[it] || '#ffffff';
        m = new THREE.Mesh(
          iGeo,
          new THREE.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: 0.55,
            roughness: 0.3,
            metalness: 0.2
          })
        );
        m.userData.c = it;
        sc.add(m);
        im.set(k, m);
      }
      m.position.set(x, 0.55 + Math.sin(g.an * 4 + x) * 0.09, y);
      m.rotation.y = g.an * 2.2;
      m.rotation.x = Math.sin(g.an * 1.5 + y) * 0.2;
    }
  }
  sweep(im, keep);

  door.visible = !!(g.door && g.door.shown);
  if (door.visible) {
    door.position.x = g.door.x;
    door.position.z = g.door.y;
    const open = !(g.ps && g.ps.some(p => p.ai && p.alive));
    door.material.color.set(open ? '#2ecc71' : '#8b522c');
    door.material.emissive = new THREE.Color(open ? '#116633' : '#2e1606');
    door.material.emissiveIntensity = open ? 0.5 : 0.2;
  }

  keep = new Set();
  g.ps.forEach(p => {
    keep.add(p);
    let e = pm.get(p);
    if (!e) {
      e = mkP(p, g);
      pm.set(p, e);
    }
    let x = p.cx;
    let y = p.cy;
    if (p.mv) {
      x += (p.mv.x - p.cx) * p.mv.t;
      y += (p.mv.y - p.cy) * p.mv.t;
    }
    const flyLift = p.ai && e.acts.Flying && !e.acts.Walk ? 0.2 + Math.sin(g.an * 6 + p.i) * 0.05 : 0;
    e.grp.position.set(x, flyLift, y);

    const dv = g.DIRS[p.dir] || [0, 1];
    const ta = Math.atan2(dv[0], dv[1]);
    let da = ta - e.ang;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    e.ang += da * Math.min(1, dt * 13);
    e.grp.rotation.y = e.ang;

    e.grp.visible = !(p.inv > 0 && Math.sin(g.an * 40) > 0) && (p.alive || e.t < 1.6);
    if (!p.alive) {
      e.t += dt;
      play(e, 'Death', true);
    } else {
      play(e, p.mv ? 'Walk' : 'Idle', false);
    }

    if (p.sh > 0 && !e.sh) {
      e.sh = new THREE.Mesh(
        new THREE.SphereGeometry(p.boss ? 0.78 : 0.6, 16, 12),
        new THREE.MeshBasicMaterial({ color: 0xbe82ff, transparent: true, opacity: 0.28, wireframe: false })
      );
      e.sh.position.y = p.boss ? 0.65 : 0.48;
      e.grp.add(e.sh);
    }
    if (e.sh) {
      e.sh.visible = p.sh > 0 && p.alive;
      e.sh.rotation.y = g.an * 1.8;
    }
    if (e.mixer) e.mixer.update(dt);
  });

  for (const [k, e] of pm) {
    if (!keep.has(k)) {
      sc.remove(e.grp);
      pm.delete(k);
    }
  }

  ren.render(sc, cam);
}

function setCamMode(idx) {
  if (typeof idx === 'number') camModeIdx = ((idx % CAM_MODES.length) + CAM_MODES.length) % CAM_MODES.length;
  else camModeIdx = (camModeIdx + 1) % CAM_MODES.length;
  return CAM_MODES[camModeIdx];
}

function getCamMode() {
  return CAM_MODES[camModeIdx];
}

window.R3 = { on: true, frame, setCamMode, getCamMode };
