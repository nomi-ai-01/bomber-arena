/* Three.js renderer: game scene + hero showcase scene (menus). Reads game state, never mutates it. */
import * as THREE from 'three';
import { GLTFLoader } from '../lib/loaders/GLTFLoader.js';
import { clone } from '../lib/utils/SkeletonUtils.js';
import { WORLDS, ITEMS, ENEMY_TYPES, OLD_GLTF } from './config.js';
import { GATE, BRICK, CLOSED, WALL } from './stages.js';
import { floorCanvas, stoneCanvas, brickCanvas, gateCanvas, arrowCanvas, rippleCanvas, glowCanvas, skyCanvas, iconCanvas, labelCanvas, barCanvas, toTex, shade } from './textures.js';
import { mulberry } from './stages.js';

const LIGHT = { grass: 1.8, desert: 1.9, ice: 1.9, lava: 2.0, ocean: 1.8, space: 1.9, haunt: 1.7 };
const ANIMS = { idle: ['idle', 'flying_idle'], walk: ['walk', 'run', 'fast_flying', 'flying'], death: ['death'], dance: ['dance', 'wave', 'yes'] };
const TELE_COL = ['#d27aff', '#5ae0ff', '#ffd23d'];
const MAX_P = 600;
const SW = 17, SH = 13, SCX = 8, SCZ = 6; // showcase diorama size and centre

/* ---------- shared geometry ---------- */
function vertexColoredBox() {
  const g = new THREE.BoxGeometry(1, 1, 1), n = g.attributes.normal, c = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) {
    const ny = n.getY(i), nx = n.getX(i);
    const v = ny > 0.5 ? 1.0 : ny < -0.5 ? 0.5 : Math.abs(nx) > 0.5 ? 0.78 : 0.88;
    c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

export class Renderer3D {
  constructor(stage) {
    this.stage = stage;
    this.ren = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false });
    this.canvas = this.ren.domElement;
    this.canvas.id = 'gl';
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
    stage.insertBefore(this.canvas, stage.firstChild);
    this.ren.outputColorSpace = THREE.SRGBColorSpace;
    this.ren.toneMapping = THREE.ACESFilmicToneMapping;
    this.ren.toneMappingExposure = 1.08;
    this.ren.shadowMap.type = THREE.PCFShadowMap;
    this.sc = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(40, 1, 0.1, 160);
    this.sc.fog = new THREE.FogExp2('#101020', 0.012);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x556688, 1.8); this.sc.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff4e0, 1.7); this.sun.position.set(6, 14, 9); this.sc.add(this.sun); this.sc.add(this.sun.target);
    this.rim = new THREE.DirectionalLight(0x7ab8ff, 0.6); this.rim.position.set(-8, 8, -6); this.sc.add(this.rim);
    this.torch = new THREE.PointLight(0xffe0a0, 0, 7, 1.6); this.sc.add(this.torch);
    this.worldG = new THREE.Group(); this.gameG = new THREE.Group(); this.showG = new THREE.Group();
    this.sc.add(this.worldG, this.gameG, this.showG);
    this.mode = 'showcase'; this.g = null; this.fx = null;
    this.cells = new Map(); this.bm = new Map(); this.fm = new Map(); this.im = new Map(); this.pm = new Map(); this.gimObjs = []; this.dangerPool = [];
    this.models = new Map(); this.wres = new Map(); this.textures = new Map();
    this.world = -1; this.W = 13; this.H = 11; this.an = 0; this.insets = { top: 0, bottom: 0 }; this.camMode = 'angled'; this.shiftX = 0; this.cb = false; this.rm = false;
    this.pixRatio = 1; this.q = 2; this.qSetting = 'auto'; this.slowAcc = 0; this.slowN = 0; this.lastAdapt = 0;
    this.showChar = null; this.showRot = 0; this.showSpin = true; this.cw = 0; this.ch = 0; this.lost = false; this.aoHash = ''; this.noteDom = [];
    this.initShared();
    this.makeOverlay();
    this.setQuality('auto');
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    this.canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.cw = 0; this.world = -1; if (this.g) this.startGame(this.g, this.fx); });
    new ResizeObserver(() => { this.cw = 0; }).observe(stage);
  }

  /* ---------- shared resources ---------- */
  initShared() {
    this.boxV = vertexColoredBox();
    this.plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.circle = new THREE.CircleGeometry(0.46, 20).rotateX(-Math.PI / 2);
    this.ringG = new THREE.RingGeometry(0.4, 0.5, 28).rotateX(-Math.PI / 2);
    this.ringThin = new THREE.RingGeometry(0.92, 1, 40).rotateX(-Math.PI / 2);
    this.glowTex = toTex(glowCanvas());
    this.glowMat = new THREE.SpriteMaterial({ map: this.glowTex, color: 0xffa030, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.blobMat = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.32, depthWrite: false });
    this.blobG = new THREE.CircleGeometry(0.38, 16).rotateX(-Math.PI / 2);
    this.bombG = new THREE.SphereGeometry(0.36, 16, 12);
    this.bombM = new THREE.MeshStandardMaterial({ color: '#242a3c', roughness: 0.4, metalness: 0.25, emissive: '#000000' });
    this.fuseG = new THREE.CylinderGeometry(0.035, 0.045, 0.22, 8);
    this.fuseM = new THREE.MeshStandardMaterial({ color: '#caa46a', roughness: 0.7 });
    this.sparkG = new THREE.SphereGeometry(0.08, 8, 8); this.sparkM = new THREE.MeshBasicMaterial({ color: '#ffd23d' });
    this.flameG = new THREE.BoxGeometry(0.92, 0.6, 0.92); this.flameM = new THREE.MeshBasicMaterial({ color: '#ff8f24', transparent: true, opacity: 0.85 });
    this.coreG = new THREE.BoxGeometry(0.55, 0.72, 0.55); this.coreM = new THREE.MeshBasicMaterial({ color: '#fff08a', transparent: true, opacity: 0.95 });
    this.shG = new THREE.SphereGeometry(0.6, 16, 12); this.shGB = new THREE.SphereGeometry(0.95, 16, 12);
    this.shM = new THREE.MeshBasicMaterial({ color: 0xbe82ff, transparent: true, opacity: 0.26, depthWrite: false });
    this.phG = new THREE.SphereGeometry(0.34, 14, 12);
    this.dangerM = new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.3, depthWrite: false });
    this.ringMats = new Map(); this.phMats = new Map(); this.iconTex = new Map(); this.itemDefs = {};
    this.rippleTex = toTex(rippleCanvas('#8a6a30'), true);
    this.arrowTex = toTex(arrowCanvas(), true);
    this.gateTex = toTex(gateCanvas(), true);
    // particles
    this.pPos = new Float32Array(MAX_P * 3); this.pCol = new Float32Array(MAX_P * 3);
    this.pGeo = new THREE.BufferGeometry();
    this.pGeo.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.pGeo.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3).setUsage(THREE.DynamicDrawUsage));
    this.pGeo.setDrawRange(0, 0);
    this.pts = new THREE.Points(this.pGeo, new THREE.PointsMaterial({ map: this.glowTex, alphaTest: 0.01, size: 0.34, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
    this.pts.frustumCulled = false; this.sc.add(this.pts);
    this.colCache = new Map();
    // shockwave rings
    this.ringPool = []; this.ringMat = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    // AO overlay
    this.aoCanvas = document.createElement('canvas'); this.aoTex = new THREE.CanvasTexture(this.aoCanvas);
    this.aoMesh = new THREE.Mesh(this.plane, new THREE.MeshBasicMaterial({ map: this.aoTex, transparent: true, depthWrite: false })); this.aoMesh.position.y = 0.012; this.gameG.add(this.aoMesh);
    // ambient dust
    this.ambN = 140; this.ambPos = new Float32Array(this.ambN * 3); this.ambVel = new Float32Array(this.ambN * 3);
    this.ambGeo = new THREE.BufferGeometry(); this.ambGeo.setAttribute('position', new THREE.BufferAttribute(this.ambPos, 3));
    this.ambMat = new THREE.PointsMaterial({ map: this.glowTex, size: 0.12, color: 0xffffff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
    this.amb = new THREE.Points(this.ambGeo, this.ambMat); this.amb.frustumCulled = false; this.worldG.add(this.amb);
    this.starPts = null;
  }
  makeOverlay() {
    const d = document.createElement('div'); d.id = 'fxl'; this.stage.appendChild(d); this.overlay = d;
  }

  setQuality(s) {
    this.qSetting = s;
    const mobile = /Android|iPhone|iPad/i.test(navigator.userAgent), weak = (navigator.hardwareConcurrency || 4) <= 4;
    this.q = s === 'low' ? 0 : s === 'medium' ? 1 : s === 'high' ? 2 : (mobile ? (weak ? 0 : 1) : 2);
    this.pixRatio = Math.min(window.devicePixelRatio || 1, this.q === 0 ? 1 : this.q === 1 ? 1.5 : 2);
    this.ren.setPixelRatio(this.pixRatio);
    const sh = this.q === 2;
    if (this.ren.shadowMap.enabled !== sh) { this.ren.shadowMap.enabled = sh; this.sc.traverse(o => { if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; }); } }); }
    this.sun.castShadow = sh;
    if (sh) { this.sun.shadow.mapSize.set(1024, 1024); const s = this.sun.shadow.camera; s.left = -11; s.right = 11; s.top = 10; s.bottom = -10; s.near = 1; s.far = 40; s.updateProjectionMatrix(); this.sun.shadow.bias = -0.0008; }
    if (this.fx) this.fx.density = this.q === 0 ? 0.5 : this.q === 1 ? 0.8 : 1;
    this.cw = 0; this.slowAcc = 0; this.slowN = 0;
    if (this.world >= 0) { const w = this.world; this.world = -1; this.buildWorld(w, this.W, this.H); }
  }
  setInsets(top, bottom) { this.insets = { top, bottom }; this.cw = 0; }
  setCamMode(m) { this.camMode = m; this.cw = 0; }

  /* ---------- models ---------- */
  loadModel(name) {
    if (this.models.has(name)) return this.models.get(name);
    const loader = this._loader || (this._loader = new GLTFLoader());
    const done = (g, glb, tex, res) => {
      // skinned meshes: bring bones to their bind pose first, otherwise the bounding box is garbage for rigs with scaled armatures
      g.scene.updateMatrixWorld(true);
      g.scene.traverse(c => { if (c.isSkinnedMesh && c.skeleton) { c.skeleton.update(); c.boundingBox = null; if (c.computeBoundingBox) c.computeBoundingBox(); } });
      const b = new THREE.Box3().setFromObject(g.scene), s = b.getSize(new THREE.Vector3());
      const mx = Math.max(s.x, s.y, s.z);
      const k = mx > 1e-6 && isFinite(mx) ? 0.88 / mx : 1;
      res({ name, scene: g.scene, anims: g.animations || [], k, min: isFinite(b.min.y) ? b.min.y : 0, glb, tex });
    };
    const p = new Promise(res => {
      if (OLD_GLTF.includes(name)) {
        loader.load('models/' + name + '.gltf', g => {
          new THREE.TextureLoader().load('models/' + name + '_Texture.png', t => { t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; done(g, false, t, res); }, undefined, () => done(g, false, null, res));
        }, undefined, () => res(null));
      } else loader.load('models/' + name + '.glb', g => done(g, true, null, res), undefined, () => res(null));
    });
    this.models.set(name, p);
    return p;
  }
  preload(names) { return Promise.all([...new Set(names)].map(n => this.loadModel(n))); }

  ringColorMat(c) { if (!this.ringMats.has(c)) this.ringMats.set(c, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, depthWrite: false })); return this.ringMats.get(c); }
  phMat(c) { if (!this.phMats.has(c)) this.phMats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 })); return this.phMats.get(c); }
  spriteMat(key, make) { if (!this.iconTex.has(key)) this.iconTex.set(key, new THREE.SpriteMaterial({ map: toTex(make()), transparent: true, depthTest: false, toneMapped: false })); return this.iconTex.get(key); }

  /* builds a character (hero, enemy or boss) */
  buildChar(spec, opts = {}) {
    const grp = new THREE.Group();
    const e = { grp, root: null, mixer: null, acts: {}, cur: null, mats: [], flash: 0, ang: 0, t: 0, scale: spec.scale || 1, hover: !!spec.hover, sh: null, spec, disposed: false, loaded: false, base: 1 };
    const ph = new THREE.Mesh(this.phG, this.phMat(spec.color || '#fff')); ph.position.y = 0.42; grp.add(ph); e.ph = ph;
    if (!opts.noBlob) {
      const blob = new THREE.Mesh(this.blobG, this.blobMat); blob.position.y = 0.02; blob.scale.setScalar(e.scale > 1 ? 1.6 : 1); grp.add(blob);
      const ring = new THREE.Mesh(this.ringG, this.ringColorMat(spec.ring || spec.color || '#fff')); ring.position.y = 0.03; ring.scale.setScalar(e.scale > 1 ? 1.7 : 1); grp.add(ring); e.ring = ring;
    }
    this.loadModel(spec.model).then(m => {
      if (!m || e.disposed) return;
      const o = clone(m.scene), sf = m.k * 1.12 * e.scale;
      o.scale.setScalar(sf); o.position.y = -m.min * sf; e.base = sf;
      const tint = spec.tint ? new THREE.Color(spec.tint) : null;
      o.traverse(c => {
        c.frustumCulled = false;
        if (c.isMesh) {
          if (c.material) {
            c.material = c.material.clone(); c.userData.own = true;
            if (m.tex) c.material.map = m.tex;
            if (tint) c.material.color.multiply(tint);
            if (spec.glow && c.material.emissive) { c.material.emissive.set(spec.glow); c.material.emissiveIntensity = 0.3; }
            c.material.needsUpdate = true; if (c.material.emissive) e.mats.push(c.material); // unlit materials have no emissive
          }
          c.castShadow = this.q === 2;
        }
      });
      grp.remove(ph); grp.add(o); e.root = o; e.loaded = true;
      if (m.anims.length) {
        e.mixer = new THREE.AnimationMixer(o);
        m.anims.forEach(a => { e.acts[a.name.split('|').pop().toLowerCase()] = e.mixer.clipAction(a); });
      }
      if (opts.onLoad) opts.onLoad(e);
    });
    if (spec.icon) {
      const sp = new THREE.Sprite(this.spriteMat('t:' + spec.icon + spec.color, () => iconCanvas(spec.icon, spec.color)));
      sp.scale.set(0.55, 0.55, 1); sp.position.y = 1.35 * Math.max(1, e.scale * 0.9); sp.renderOrder = 12; grp.add(sp); e.icon = sp;
    }
    if (spec.tag) {
      const sp = new THREE.Sprite(this.spriteMat('n:' + spec.tag + spec.color, () => labelCanvas(spec.tag, spec.color)));
      sp.scale.set(0.9, 0.225, 1); sp.position.y = 1.5; sp.renderOrder = 12; grp.add(sp); e.tag = sp;
    }
    return e;
  }
  findAnim(e, want) {
    for (const n of ANIMS[want]) if (e.acts[n]) return e.acts[n];
    if (want === 'idle') return e.acts.walk || Object.values(e.acts)[0];
    if (want === 'walk') return e.acts.idle || Object.values(e.acts)[0];
    return null;
  }
  playAnim(e, want, once) {
    if (!e.mixer) return;
    const a = this.findAnim(e, want); if (!a || e.cur === a) return;
    if (once) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } else { a.setLoop(THREE.LoopRepeat, Infinity); a.clampWhenFinished = false; }
    a.reset().fadeIn(0.14).play(); if (e.cur) e.cur.fadeOut(0.14); e.cur = a;
  }
  disposeChar(e) {
    e.disposed = true;
    if (e.mixer) { e.mixer.stopAllAction(); if (e.root) e.mixer.uncacheRoot(e.root); e.mixer = null; }
    if (e.root) e.root.traverse(c => { if (c.isSkinnedMesh && c.skeleton) c.skeleton.dispose(); if (c.userData.own && c.material) c.material.dispose(); });
    if (e.grp.parent) e.grp.parent.remove(e.grp);
  }

  /* ---------- world dressing ---------- */
  worldRes(wi) {
    if (this.wres.has(wi)) return this.wres.get(wi);
    const w = WORLDS[wi];
    const r = {
      floor: toTex(floorCanvas(w, wi + 1), true), sky: toTex(skyCanvas(w.sky)),
      wall: new THREE.MeshStandardMaterial({ map: toTex(stoneCanvas(w.wall), true), vertexColors: true, roughness: 0.85 }),
      edge: new THREE.MeshStandardMaterial({ map: toTex(stoneCanvas(w.edge), true), vertexColors: true, roughness: 0.9 }),
      brick: new THREE.MeshStandardMaterial({ map: toTex(brickCanvas(w.brick), true), vertexColors: true, roughness: 0.85 }),
      closed: new THREE.MeshStandardMaterial({ color: '#8a2f48', emissive: '#4a1020', emissiveIntensity: 0.5, vertexColors: true, roughness: 0.6 }),
      gate: new THREE.MeshStandardMaterial({ map: this.gateTex, vertexColors: true, roughness: 0.6 }),
      sandM: new THREE.MeshBasicMaterial({ map: this.rippleTex, transparent: true, depthWrite: false, color: shade(w.floorA, 0.6) }),
      props: {}
    };
    r.floor.anisotropy = 8;
    this.wres.set(wi, r); return r;
  }
  clearGroup(g) { while (g.children.length) g.remove(g.children[0]); }
  buildWorld(wi, W, H) {
    if (this.world === wi && this.W === W && this.H === H && !this.dirtyWorld) return;
    this.dirtyWorld = false;
    const w = WORLDS[wi], r = this.worldRes(wi); this.world = wi; this.W = W; this.H = H;
    const keep = [this.amb];
    for (const c of [...this.worldG.children]) if (!keep.includes(c)) this.worldG.remove(c);
    this.sc.background = r.sky;
    const fogC = new THREE.Color(w.sky[1]).multiplyScalar(wi === 3 || wi === 5 || wi === 6 ? 0.6 : 0.95);
    this.sc.fog.color.copy(fogC); this.sc.fog.density = 0.014;
    this.hemi.color.set(w.sky[0]); this.hemi.groundColor.set(w.floorB); this.hemi.intensity = LIGHT[w.id];
    this.sun.intensity = wi === 3 || wi === 6 || wi === 5 ? 1.5 : 1.7; this.sun.color.set(wi === 3 ? '#ffb070' : wi === 5 ? '#b0a0ff' : '#fff4e0');
    const cx = (W - 1) / 2, cz = (H - 1) / 2;
    r.floor.repeat.set(W / 2, H / 2); r.floor.needsUpdate = true;
    const floor = new THREE.Mesh(this.plane, new THREE.MeshStandardMaterial({ map: r.floor, roughness: wi === 2 ? 0.25 : 0.9, metalness: wi === 2 ? 0.15 : 0 }));
    floor.scale.set(W, 1, H); floor.position.set(cx, 0, cz); floor.receiveShadow = true; this.worldG.add(floor);
    const ground = new THREE.Mesh(this.plane, new THREE.MeshBasicMaterial({ color: shade(w.floorB, 0.45) })); ground.scale.set(120, 1, 120); ground.position.set(cx, -0.03, cz); this.worldG.add(ground);
    this.sun.position.set(cx + 6, 14, cz + 9); this.sun.target.position.set(cx, 0, cz); this.sun.target.updateMatrixWorld();
    this.addProps(w, W, H, r); this.setupAmbient(w, W, H);
    if (w.id === 'space') {
      const n = 220, pos = new Float32Array(n * 3), R = mulberry(3);
      for (let i = 0; i < n; i++) { pos[i * 3] = cx + (R() - 0.5) * 90; pos[i * 3 + 1] = 6 + R() * 30; pos[i * 3 + 2] = cz - 25 - R() * 30; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.worldG.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 0.5, color: 0xffffff, fog: false })));
    }
    this.cells.forEach(m => this.gameG.remove(m)); this.cells.clear(); this.aoHash = '';
  }
  addProps(w, W, H, r) {
    const count = this.q === 0 ? 0 : this.q === 1 ? 14 : 30; if (!count) return;
    const R = mulberry(w.id.length * 31 + 7), cx = (W - 1) / 2, cz = (H - 1) / 2, placed = [];
    const mk = this.propMakers(w, r);
    for (let i = 0, guard = 0; i < count && guard++ < 400; i++) {
      const a = R() * 6.283, hx = W / 2 + 1.6 + R() * 3.2, hz = H / 2 + 1.6 + R() * 3.2;
      const x = cx + Math.cos(a) * hx * 1.05, z = cz + Math.sin(a) * hz * 1.05;
      if (Math.abs(x - cx) < W / 2 + 1.2 && Math.abs(z - cz) < H / 2 + 1.2) { i--; continue; }
      if (placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < 1.6)) { i--; continue; }
      placed.push([x, z]);
      const o = mk(R); o.position.set(x, 0, z); o.rotation.y = R() * 6.283; this.worldG.add(o);
    }
  }
  propMakers(w, r) {
    const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
    const em = (c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9, roughness: 0.4 });
    const P = r.props; const cache = (k, f) => P[k] || (P[k] = f());
    const sprite = c => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); return s; };
    switch (w.id) {
      case 'grass': return R => { const o = new THREE.Group(), s = 0.8 + R() * 0.7; const tr = cache('tr', () => new THREE.CylinderGeometry(0.12, 0.18, 0.8, 6)), co = cache('co', () => new THREE.ConeGeometry(0.7, 1.2, 8)); const m1 = cache('m1', () => std('#6b4a2a')), m2 = cache('m2', () => std('#2f9e4a')), m3 = cache('m3', () => std('#3fb85a'));
        const t = new THREE.Mesh(tr, m1); t.position.y = 0.4; const a = new THREE.Mesh(co, m2); a.position.y = 1.2; const b = new THREE.Mesh(co, m3); b.position.y = 1.8; b.scale.setScalar(0.72); o.add(t, a, b); o.scale.setScalar(s); return o; };
      case 'desert': return R => { const o = new THREE.Group(), s = 0.8 + R() * 0.8; const bd = cache('bd', () => new THREE.CylinderGeometry(0.22, 0.26, 1.5, 8)), ar = cache('ar', () => new THREE.CylinderGeometry(0.13, 0.15, 0.7, 8)), m = cache('m', () => std('#3f9a4a'));
        const b = new THREE.Mesh(bd, m); b.position.y = 0.75; const a1 = new THREE.Mesh(ar, m); a1.position.set(0.32, 0.9, 0); const a2 = new THREE.Mesh(ar, m); a2.position.set(-0.3, 1.15, 0); o.add(b, a1, a2); o.scale.setScalar(s); return o; };
      case 'ice': return R => { const o = new THREE.Group(), s = 0.8 + R() * 1.1; const g = cache('g', () => new THREE.ConeGeometry(0.28, 1.6, 5)), m = cache('m', () => new THREE.MeshStandardMaterial({ color: '#9fe4ff', emissive: '#3aa0d0', emissiveIntensity: 0.5, roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.88 }));
        for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(g, m); c.position.set((i - 1) * 0.35, 0.8 * (1 - i * 0.15), (i % 2) * 0.2); c.scale.setScalar(1 - i * 0.18); c.rotation.z = (i - 1) * 0.15; o.add(c); } o.scale.setScalar(s); return o; };
      case 'lava': return R => { const o = new THREE.Group(); const pg = cache('pg', () => new THREE.CylinderGeometry(0.1, 0.12, 1.6, 6)), bg = cache('bg', () => new THREE.SphereGeometry(0.28, 10, 8)), m = cache('m', () => std('#3a3a44')), f = cache('f', () => em('#ff7a2e'));
        const p = new THREE.Mesh(pg, m); p.position.y = 0.8; const b = new THREE.Mesh(bg, f); b.position.y = 1.7; const s = sprite('#ff7a2e'); s.position.y = 1.7; s.scale.setScalar(1.1); o.add(p, b, s); o.userData.flick = R() * 6; o.userData.glow = s; return o; };
      case 'ocean': return R => { const o = new THREE.Group(); const bg = cache('bg', () => new THREE.CylinderGeometry(0.4, 0.4, 0.8, 12)), cg = cache('cg', () => new THREE.BoxGeometry(0.8, 0.8, 0.8)), m1 = cache('m1', () => std('#8a5a2a')), m2 = cache('m2', () => std('#c4893a'));
        if (R() < 0.5) { const b = new THREE.Mesh(bg, m1); b.position.y = 0.4; o.add(b); } else { const c = new THREE.Mesh(cg, m2); c.position.y = 0.4; o.add(c); } o.scale.setScalar(0.9 + R() * 0.7); return o; };
      case 'space': return R => { const o = new THREE.Group(), h = 1.4 + R() * 1.4; const bg = cache('bg', () => new THREE.BoxGeometry(0.28, 1, 0.28)), m = cache('m', () => std('#3a3f86')), e = cache('e', () => em('#ff4fd8'));
        const b = new THREE.Mesh(bg, m); b.scale.y = h; b.position.y = h / 2; const t = new THREE.Mesh(this.sparkG, e); t.position.y = h + 0.1; t.scale.setScalar(2); const s = sprite('#ff4fd8'); s.position.y = h + 0.1; s.scale.setScalar(0.9); o.add(b, t, s); return o; };
      default: return R => { const o = new THREE.Group(); const pg = cache('pg', () => new THREE.CylinderGeometry(0.06, 0.08, 1.5, 6)), lg = cache('lg', () => new THREE.SphereGeometry(0.2, 10, 8)), tg = cache('tg', () => new THREE.BoxGeometry(0.5, 0.8, 0.14)), m = cache('m', () => std('#3a3a44')), e = cache('e', () => em('#9bff4f')), tm = cache('tm', () => std('#6a6a78'));
        if (R() < 0.6) { const p = new THREE.Mesh(pg, m); p.position.y = 0.75; const l = new THREE.Mesh(lg, e); l.position.y = 1.55; const s = sprite('#9bff4f'); s.position.y = 1.55; s.scale.setScalar(0.8); o.add(p, l, s); } else { const t = new THREE.Mesh(tg, tm); t.position.y = 0.4; t.rotation.z = (R() - 0.5) * 0.3; o.add(t); } return o; };
    }
  }
  setupAmbient(w, W, H) {
    const type = w.amb, cx = (W - 1) / 2, cz = (H - 1) / 2, R = mulberry(11);
    this.ambType = type; this.ambBox = { cx, cz, hx: W / 2 + 4, hz: H / 2 + 4 };
    const n = this.q === 0 ? 0 : this.q === 1 ? 70 : this.ambN; this.ambActive = n; this.ambGeo.setDrawRange(0, n);
    const col = { pollen: '#fff6b0', dust: '#f0d8a0', snow: '#ffffff', embers: '#ff9a3a', bubbles: '#9fefff', stars: '#ffffff', fireflies: '#c6ff5a' }[type];
    this.ambMat.color.set(col); this.ambMat.size = type === 'snow' ? 0.2 : 0.11;
    for (let i = 0; i < this.ambN; i++) {
      this.ambPos[i * 3] = cx + (R() - 0.5) * this.ambBox.hx * 2; this.ambPos[i * 3 + 1] = R() * 7; this.ambPos[i * 3 + 2] = cz + (R() - 0.5) * this.ambBox.hz * 2;
      const v = { pollen: [0.15, 0.05, 0.1], dust: [0.9, 0.0, 0.2], snow: [0.1, -0.7, 0.1], embers: [0.15, 0.7, 0.1], bubbles: [0.05, 0.5, 0.05], stars: [0, 0, 0], fireflies: [0.2, 0.1, 0.2] }[type];
      this.ambVel[i * 3] = v[0] * (0.5 + R()); this.ambVel[i * 3 + 1] = v[1] * (0.5 + R()); this.ambVel[i * 3 + 2] = v[2] * (0.5 + R());
    }
  }
  updateAmbient(dt) {
    if (!this.ambActive || this.rm) return;
    const b = this.ambBox, p = this.ambPos, v = this.ambVel, t = this.an;
    for (let i = 0; i < this.ambActive; i++) {
      let x = p[i * 3] + v[i * 3] * dt, y = p[i * 3 + 1] + v[i * 3 + 1] * dt, z = p[i * 3 + 2] + v[i * 3 + 2] * dt;
      if (this.ambType === 'fireflies' || this.ambType === 'pollen') { x += Math.sin(t + i) * 0.004; z += Math.cos(t * 0.8 + i) * 0.004; }
      if (y > 7) y = 0.1; if (y < 0) y = 7; if (x > b.cx + b.hx) x -= b.hx * 2; if (x < b.cx - b.hx) x += b.hx * 2; if (z > b.cz + b.hz) z -= b.hz * 2; if (z < b.cz - b.hz) z += b.hz * 2;
      p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
    }
    this.ambGeo.attributes.position.needsUpdate = true;
    if (this.ambType === 'fireflies' || this.ambType === 'stars') this.ambMat.opacity = 0.55 + 0.35 * Math.sin(t * 2.4);
  }

  /* ---------- game scene ---------- */
  startGame(g, fx) {
    this.g = g; this.fx = fx; this.mode = 'game'; if (fx) { fx.density = this.q === 0 ? 0.5 : this.q === 1 ? 0.8 : 1; fx.theme.brick = WORLDS[g.worldIdx].brick; }
    this.buildWorld(g.worldIdx, g.W, g.H);
    this.clearGame();
    this.showG.visible = false; this.gameG.visible = true;
    this.sun.visible = true;
    // gimmick visuals
    const R = this.worldRes(g.worldIdx);
    for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) {
      const gi = g.gim[y][x]; if (!gi) continue;
      const o = { t: gi.t, x, y, g: gi };
      if (gi.t === 'sand') { o.m = new THREE.Mesh(this.plane, R.sandM); o.m.position.set(x, 0.014, y); o.m.scale.set(0.98, 1, 0.98); }
      else if (gi.t === 'poison') { const m = (this.poisonM || (this.poisonM = new THREE.MeshBasicMaterial({ color: '#5cff3a', transparent: true, opacity: 0.5, depthWrite: false }))); o.m = new THREE.Mesh(this.circle, m); o.m.position.set(x, 0.02, y); o.m.scale.setScalar(1.9);
        o.b = new THREE.Mesh(this.sparkG, new THREE.MeshBasicMaterial({ color: '#c6ff7a' })); o.b.position.set(x, 0.1, y); this.gameG.add(o.b); this.gimExtra = (this.gimExtra || []).concat(o.b); }
      else if (gi.t === 'ice') { const m = (this.iceM || (this.iceM = new THREE.MeshStandardMaterial({ color: '#c8ecff', roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.8 }))); o.m = new THREE.Mesh(this.plane, m); o.m.position.set(x, 0.016, y); o.m.scale.set(0.98, 1, 0.98); }
      else if (gi.t === 'lava') { o.m = new THREE.Mesh(this.plane, this.lavaMat(0)); o.m.position.set(x, 0.018, y); o.m.scale.set(0.98, 1, 0.98); }
      else if (gi.t === 'current') { const m = (this.curM || (this.curM = new THREE.MeshBasicMaterial({ map: this.arrowTex, transparent: true, depthWrite: false, color: '#bff3ff', opacity: 0.85 }))); o.m = new THREE.Mesh(this.plane, m); o.m.position.set(x, 0.02, y); o.m.scale.set(0.9, 1, 0.9); o.m.rotation.y = [Math.PI / 2, 0, -Math.PI / 2, Math.PI][gi.d]; }
      else if (gi.t === 'tele') { const c = TELE_COL[gi.id % 3]; o.m = new THREE.Group(); const ring = new THREE.Mesh(this.ringG, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); ring.scale.setScalar(1.7); ring.position.y = 0.03; const disc = new THREE.Mesh(this.circle, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); disc.scale.setScalar(1.7); disc.position.y = 0.025; o.m.add(ring, disc); o.ring = ring; o.disc = disc; o.m.position.set(x, 0, y); }
      else if (gi.t === 'gate') { o.m = new THREE.Mesh(this.boxV, R.gate); o.m.position.set(x, -0.5, y); o.m.castShadow = this.q === 2; }
      if (o.m) { this.gameG.add(o.m); this.gimObjs.push(o); }
    }
    if (g.core) { const m = new THREE.Group(); const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), new THREE.MeshStandardMaterial({ color: '#5ae0ff', emissive: '#2aa0d0', emissiveIntensity: 0.9, roughness: 0.2, metalness: 0.3 })); cr.scale.y = 1.5; cr.position.y = 0.85; const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: '#5ae0ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); gl.scale.setScalar(2.4); gl.position.y = 0.85;
      this.coreBar = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(barCanvas(1, '#5ae0ff')), transparent: true, depthTest: false })); this.coreBar.scale.set(1.1, 0.17, 1); this.coreBar.position.y = 1.7; this.coreBar.renderOrder = 12; this.coreHp = -1;
      m.add(cr, gl, this.coreBar); m.position.set(g.core.x, 0, g.core.y); this.coreMesh = m; this.coreCr = cr; this.gameG.add(m); }
    this.aoMesh.scale.set(g.W, 1, g.H); this.aoMesh.position.set((g.W - 1) / 2, 0.012, (g.H - 1) / 2);
    this.aoCanvas.width = g.W * 24; this.aoCanvas.height = g.H * 24; this.aoHash = '';
    this.torch.intensity = g.dark ? 2.2 : 0; if (g.dark) { this.hemi.intensity *= 0.4; this.sun.intensity *= 0.4; this.sc.fog.density = 0.06; }
    this.cw = 0;
    this.preloadGame(g);
  }
  preloadGame(g) { this.preload(g.ps.map(p => p.model)); }
  lavaMat(s) {
    this.lavaMats = this.lavaMats || [0, 1, 2].map(i => new THREE.MeshStandardMaterial({ color: ['#3a2220', '#6a3016', '#ffae3a'][i], emissive: ['#401408', '#ff5a1e', '#ff9a2e'][i], emissiveIntensity: [0.25, 0.8, 1.4][i], roughness: 0.7 }));
    return this.lavaMats[s];
  }
  clearGame() {
    for (const m of [this.cells, this.bm, this.fm, this.im]) { m.forEach(o => this.gameG.remove(o)); m.clear(); }
    this.pm.forEach(e => this.disposeChar(e)); this.pm.clear();
    for (const o of this.gimObjs) this.gameG.remove(o.m);
    (this.gimExtra || []).forEach(m => this.gameG.remove(m)); this.gimExtra = []; this.gimObjs = [];
    if (this.coreMesh) { this.gameG.remove(this.coreMesh); this.coreMesh = null; }
    this.dangerPool.forEach(m => { m.visible = false; });
    this.ringPool.forEach(m => { m.visible = false; });
    this.hemi.intensity = LIGHT[WORLDS[Math.max(0, this.world)].id]; this.torch.intensity = 0;
  }
  stopGame() { this.clearGame(); this.g = null; this.mode = 'showcase'; this.gameG.visible = false; this.sun.intensity = 1.7; this.sc.fog.density = 0.014; }

  syncCells(g) {
    const R = this.worldRes(g.worldIdx); let hash = '';
    for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) {
      const v = g.grid[y][x], edge = x === 0 || y === 0 || x === g.W - 1 || y === g.H - 1;
      const t = v === WALL ? (edge ? 11 : 1) : v === BRICK ? 2 : v === CLOSED ? 3 : 0;
      hash += t ? '1' : '0';
      const k = y * g.W + x, m = this.cells.get(k);
      if (m && m.userData.t === t) continue;
      if (m) { this.gameG.remove(m); this.cells.delete(k); }
      if (!t) continue;
      const mesh = new THREE.Mesh(this.boxV, t === 11 ? R.edge : t === 1 ? R.wall : t === 2 ? R.brick : R.closed);
      const hgt = t === 11 ? 1.2 : t === 2 ? 0.92 : 1;
      mesh.scale.set(t === 2 ? 0.94 : 1, hgt, t === 2 ? 0.94 : 1); mesh.position.set(x, hgt / 2, y);
      mesh.userData.t = t; mesh.castShadow = this.q === 2; mesh.receiveShadow = this.q === 2;
      this.gameG.add(mesh); this.cells.set(k, mesh);
    }
    if (hash !== this.aoHash && this.q > 0) { this.aoHash = hash; this.drawAO(g); }
  }
  drawAO(g) {
    const c = this.aoCanvas, x = c.getContext('2d'), s = 24; x.clearRect(0, 0, c.width, c.height);
    x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 10; x.shadowOffsetX = 10000; x.fillStyle = '#000';
    for (let y = 0; y < g.H; y++) for (let xx = 0; xx < g.W; xx++) { const v = g.grid[y][xx]; if (v === WALL || v === BRICK || v === CLOSED) x.fillRect(xx * s - 10000 + 1, y * s + 1, s - 2, s - 2); }
    this.aoTex.needsUpdate = true;
  }

  itemDef(k) {
    if (this.itemDefs[k]) return this.itemDefs[k];
    const it = ITEMS[k], col = it.color, bad = !!it.bad;
    const geos = { B: new THREE.SphereGeometry(0.22, 14, 10), F: new THREE.ConeGeometry(0.2, 0.46, 10), S: new THREE.OctahedronGeometry(0.27, 0), H: new THREE.IcosahedronGeometry(0.25, 0), K: new THREE.BoxGeometry(0.34, 0.34, 0.34), C: new THREE.CylinderGeometry(0.24, 0.24, 0.06, 18).rotateX(Math.PI / 2) };
    const geo = geos[k] || (bad ? new THREE.TetrahedronGeometry(0.3, 0) : new THREE.DodecahedronGeometry(0.24, 0));
    return (this.itemDefs[k] = {
      geo, mat: new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.6, roughness: 0.3, metalness: 0.25 }),
      glow: new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }),
      spr: new THREE.SpriteMaterial({ map: toTex(iconCanvas(it.icon, col, k === 'C' ? null : k)), transparent: true, depthTest: false, toneMapped: false })
    });
  }
  mkItem(k) {
    const d = this.itemDef(k), grp = new THREE.Group();
    const shape = new THREE.Mesh(d.geo, d.mat), glow = new THREE.Mesh(this.ringG, d.glow); glow.position.y = 0.04; glow.scale.setScalar(1.1);
    const spr = new THREE.Sprite(d.spr); spr.scale.set(k === 'C' ? 0.6 : 0.9, k === 'C' ? 0.6 : 0.9, 1); spr.renderOrder = 10;
    grp.add(shape, glow, spr); grp.userData = { k, shape, glow, spr }; return grp;
  }
  dangerMesh(i) {
    let m = this.dangerPool[i];
    if (!m) { m = new THREE.Mesh(this.plane, this.dangerM); m.scale.set(0.96, 1, 0.96); m.position.y = 0.03; this.gameG.add(m); this.dangerPool[i] = m; }
    return m;
  }
  ringMesh(i) {
    let m = this.ringPool[i];
    if (!m) { m = new THREE.Mesh(this.ringThin, this.ringMat.clone()); m.position.y = 0.08; this.gameG.add(m); this.ringPool[i] = m; }
    return m;
  }

  /* ---------- camera ---------- */
  fitDist(el, W, H, aspect) {
    const cam = this.cam, tgt = new THREE.Vector3((W - 1) / 2, 0, (H - 1) / 2 + 0.2), dir = new THREE.Vector3(0, Math.sin(el), Math.cos(el));
    const top = this.insets.top, bot = this.insets.bottom, hh = this.ch || 600;
    const limY = Math.max(0.35, (hh - top - bot) / hh) * 0.95, limX = 0.95;
    const pts = [[-0.7, 0, -0.7], [W - 0.3, 0, -0.7], [-0.7, 0, H - 0.3], [W - 0.3, 0, H - 0.3], [-0.7, 1.3, -0.7], [W - 0.3, 1.3, -0.7]].map(a => new THREE.Vector3(...a));
    let lo = 4, hi = 90;
    cam.aspect = aspect; cam.updateProjectionMatrix();
    for (let i = 0; i < 22; i++) {
      const d = (lo + hi) / 2; cam.position.copy(tgt).addScaledVector(dir, d); cam.lookAt(tgt); cam.updateMatrixWorld(true);
      let mx = 0, my = 0; for (const p of pts) { const v = p.clone().project(cam); mx = Math.max(mx, Math.abs(v.x)); my = Math.max(my, Math.abs(v.y)); }
      if (mx <= limX && my <= limY) hi = d; else lo = d;
    }
    return hi;
  }
  resize() {
    const w = this.stage.clientWidth, h = this.stage.clientHeight; if (!w || !h) return false;
    this.cw = w; this.ch = h; this.ren.setSize(w, h, false); this.cam.clearViewOffset();
    this.cam.aspect = w / h;
    const W = this.mode === 'game' && this.g ? this.g.W : 9, H = this.mode === 'game' && this.g ? this.g.H : 7; // (showcase uses a fixed camera)
    const el = this.camMode === 'top' ? 1.46 : 1.0;
    this.fitD = this.fitDist(el, W, H, w / h); this.fitEl = el;
    const dy = (this.insets.top - this.insets.bottom) / 2;
    if (this.mode === 'game') this.cam.setViewOffset(w, h, 0, -dy, w, h); else this.cam.setViewOffset(w, h, -w * this.shiftX, h * (this.shiftY || 0), w, h);
    this.cam.updateProjectionMatrix(); return true;
  }
  placeCamera(dt) {
    const cam = this.cam, g = this.g;
    if (this.mode === 'game' && g) {
      const cx = (g.W - 1) / 2, cz = (g.H - 1) / 2 + 0.2, sh = this.fx && this.fx.shake > 0 && !this.rm ? this.fx.shake : 0;
      const jx = sh ? (Math.random() - 0.5) * sh * 0.7 : 0, jz = sh ? (Math.random() - 0.5) * sh * 0.7 : 0;
      if (this.camMode === 'chase' && g.ps[0] && g.ps[0].alive) {
        const p = g.ps[0], [px, py] = g.pos(p), d = this.fitD * 0.6, el = 0.95;
        const tx = cx * 0.35 + px * 0.65, tz = cz * 0.35 + py * 0.65, k = Math.min(1, dt * 5);
        this.chase = this.chase || new THREE.Vector3(tx, 0, tz); this.chase.x += (tx - this.chase.x) * k; this.chase.z += (tz - this.chase.z) * k;
        cam.position.set(this.chase.x + jx, Math.sin(el) * d, this.chase.z + Math.cos(el) * d + jz); cam.lookAt(this.chase.x, 0, this.chase.z);
      } else {
        this.chase = null; const el = this.fitEl, d = this.fitD;
        cam.position.set(cx + jx, Math.sin(el) * d, cz + Math.cos(el) * d + jz); cam.lookAt(cx, 0, cz);
      }
      if (this.g.dark && g.ps[0]) { const [px, py] = g.pos(g.ps[0]); this.torch.position.set(px, 1.6, py); }
    } else {
      const cx = SCX, cz = SCZ, asp = this.cam.aspect, d = asp < 0.8 ? 7.4 : 6.2;
      cam.position.set(cx, 2.1, cz + d); cam.lookAt(cx, 0.95, cz);
    }
  }

  /* ---------- per-frame ---------- */
  adapt(raw, now) {
    if (raw > 0.25 || this.mode !== 'game') return;
    this.slowAcc += raw; this.slowN++;
    if (this.slowN < 90) return;
    const avg = this.slowAcc / this.slowN; this.slowAcc = 0; this.slowN = 0;
    if (avg > 0.028 && this.pixRatio > 1 && now - this.lastAdapt > 3000) { this.pixRatio = Math.max(1, this.pixRatio - 0.5); this.ren.setPixelRatio(this.pixRatio); this.cw = 0; this.lastAdapt = now; }
  }
  frame(dt, raw) {
    if (this.lost) return;
    this.an += dt;
    if (!this.cw || this.stage.clientWidth !== this.cw || this.stage.clientHeight !== this.ch) if (!this.resize()) return;
    this.adapt(raw || dt, performance.now());
    if (this.mode === 'game' && this.g) this.frameGame(dt); else this.frameShow(dt);
    this.placeCamera(dt);
    this.updateAmbient(dt);
    this.ren.render(this.sc, this.cam);
    this.updateOverlay();
  }

  frameGame(dt) {
    const g = this.g, an = this.an;
    this.gameG.visible = true; this.showG.visible = false;
    this.syncCells(g);
    // gimmicks
    this.arrowTex.offset.x -= dt * 0.9;
    for (const o of this.gimObjs) {
      if (o.t === 'lava') { const s = g.lavaState(o.g); o.m.material = this.lavaMat(s); if (s === 1) this.lavaMats[1].emissiveIntensity = 0.6 + 0.5 * Math.sin(an * 14); if (s === 2) this.lavaMats[2].emissiveIntensity = 1.3 + 0.3 * Math.sin(an * 20); }
      else if (o.t === 'tele') { o.ring.rotation.y = an * 2; o.ring.scale.setScalar(1.6 + 0.12 * Math.sin(an * 4)); o.disc.material.opacity = 0.3 + 0.15 * Math.sin(an * 5); }
      else if (o.t === 'poison') { o.b.position.y = 0.1 + 0.08 * Math.abs(Math.sin(an * 2 + o.x)); o.b.position.x = o.x + 0.18 * Math.sin(an + o.y); o.b.position.z = o.y + 0.18 * Math.cos(an * 1.3 + o.x); }
      else if (o.t === 'gate') { const s = g.gateState(o.g), closed = g.grid[o.y][o.x] === GATE; const target = closed ? 0.5 : s === 1 ? 0.12 + 0.12 * Math.sin(an * 16) : -0.5; o.m.position.y += (target - o.m.position.y) * Math.min(1, dt * 14); }
    }
    if (this.coreMesh && g.core) { this.coreCr.rotation.y = an * 1.5; this.coreCr.position.y = 0.85 + Math.sin(an * 2) * 0.08; if (this.coreHp !== g.core.hp) { this.coreHp = g.core.hp; this.coreBar.material.map.image = barCanvas(g.core.hp / g.core.max, g.core.hp > 3 ? '#5ae0ff' : '#ff5d5d'); this.coreBar.material.map.needsUpdate = true; } }
    // danger tiles
    let di = 0; const pulse = k => 0.2 + 0.32 * (0.5 + 0.5 * Math.sin(an * (8 + k * 14)));
    this.dangerM.color.set(this.cb ? '#2f8bff' : '#ff3b3b');
    for (const [k, t] of g.hz) {
      if (t < 0 || t > 1.25) continue; const x = k % g.W, y = (k / g.W) | 0, gi = g.gim[y][x]; if (gi && gi.t === 'lava') continue;
      const m = this.dangerMesh(di++); m.visible = true; m.position.x = x; m.position.z = y;
    }
    this.dangerM.opacity = pulse(0.5);
    for (let i = di; i < this.dangerPool.length; i++) this.dangerPool[i].visible = false;
    // bombs
    let keep = new Set();
    for (const b of g.bombs) {
      keep.add(b); let m = this.bm.get(b);
      if (!m) { m = new THREE.Group(); const s = new THREE.Mesh(this.bombG, this.bombM.clone()); const f = new THREE.Mesh(this.fuseG, this.fuseM); f.position.set(0.14, 0.38, 0); f.rotation.z = -0.45; const sp = new THREE.Mesh(this.sparkG, this.sparkM); sp.position.set(0.22, 0.49, 0); const gl = new THREE.Sprite(this.glowMat.clone()); gl.scale.setScalar(1.2); gl.position.y = 0.3; const bl = new THREE.Mesh(this.blobG, this.blobMat); bl.position.y = -0.34; m.add(s, f, sp, gl, bl); m.userData = { s, sp, gl }; s.castShadow = this.q === 2; this.gameG.add(m); this.bm.set(b, m); }
      m.position.set(b.x, 0.36, b.y);
      const ph = 1 + 0.14 * Math.sin(an * (b.t < 1 ? 20 : 12)); m.scale.setScalar(ph);
      m.userData.sp.visible = Math.sin(an * 28) > 0;
      m.userData.s.material.emissive.set(b.remote ? '#ff2f8a' : b.pierce ? '#caa000' : b.t < 0.8 ? '#ff2a00' : '#000'); m.userData.s.material.emissiveIntensity = b.t < 0.8 ? 0.5 + 0.5 * Math.sin(an * 30) : 0.6;
      m.userData.gl.material.opacity = b.t < 1.2 ? 0.55 : 0.12;
      if (this.fx && b.t > 0 && Math.random() < dt * 14 * this.fx.density) this.fx.add(b.x + 0.22, b.y, 0.9, 1, '#ffd23d', { sp: 0.5, up: 1.2, g: 3, life: 0.35, spread: 0.05 });
    }
    this.sweep(this.bm, keep);
    keep = new Set();
    for (const f of g.flames) {
      keep.add(f); let m = this.fm.get(f);
      if (!m) { m = new THREE.Group(); const a = new THREE.Mesh(this.flameG, this.flameM), c = new THREE.Mesh(this.coreG, this.coreM), gl = new THREE.Sprite(this.glowMat); gl.scale.setScalar(2); gl.position.y = 0.4; m.add(a, c, gl); this.gameG.add(m); this.fm.set(f, m); }
      m.position.set(f.x, 0.32, f.y); const k = Math.min(1, f.t * 3.5); m.scale.set(0.92, 0.3 + 0.7 * k, 0.92); m.rotation.y = an * 3;
    }
    this.sweep(this.fm, keep);
    keep = new Set();
    for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) {
      const it = g.items[y][x]; if (!it) continue; const k = y * g.W + x; keep.add(k);
      let m = this.im.get(k);
      if (!m || m.userData.k !== it) { if (m) this.gameG.remove(m); m = this.mkItem(it); this.gameG.add(m); this.im.set(k, m); }
      const u = m.userData, ph = an * 4 + x; m.position.set(x, 0, y);
      u.shape.position.y = 0.5 + Math.sin(ph) * 0.09; u.shape.rotation.y = an * 2.2; u.spr.position.y = 1.12 + Math.sin(ph) * 0.05; u.glow.scale.setScalar(1.1 + 0.18 * Math.sin(an * 5 + y));
    }
    this.sweep(this.im, keep);
    // rings
    const rings = this.fx ? this.fx.rings : [];
    for (let i = 0; i < Math.max(rings.length, this.ringPool.length); i++) {
      const r = rings[i]; if (!r) { if (this.ringPool[i]) this.ringPool[i].visible = false; continue; }
      const m = this.ringMesh(i), k = 1 - r.t / r.m; m.visible = true; m.position.x = r.x; m.position.z = r.z; m.scale.setScalar(0.3 + r.r1 * k); m.material.color.set(r.c); m.material.opacity = (1 - k) * 0.85;
    }
    // characters
    const won = g.result === 'win';
    keep = new Set();
    for (const p of g.ps) {
      keep.add(p); let e = this.pm.get(p);
      if (!e) {
        const spec = { model: p.model, color: p.color, ring: p.color, tint: p.tint, scale: p.scale, hover: p.hover || p.flying, glow: p.boss ? '#440818' : null, icon: p.etype ? p.etype.icon : p.boss ? 'crown' : null, tag: (g.mode === 'coop' || g.mode === 'battle') && !p.boss && (p.human >= 0 || p.type === 'rival') ? p.name : null };
        e = this.buildChar(spec); this.pm.set(p, e); this.gameG.add(e.grp);
      }
      const [x, y] = g.pos(p), lift = (p.hover || p.flying) ? 0.28 + Math.sin(an * 5 + p.id) * 0.05 : 0;
      e.grp.position.set(x, lift, y);
      const dv = [[0, -1], [1, 0], [0, 1], [-1, 0]][p.dir] || [0, 1];
      let da = Math.atan2(dv[0], dv[1]) - e.ang; da = Math.atan2(Math.sin(da), Math.cos(da)); e.ang += da * Math.min(1, dt * 13); e.grp.rotation.y = e.ang;
      const dying = !p.alive;
      e.grp.visible = !(p.inv > 0 && p.alive && Math.sin(an * 40) > 0) && (p.alive || p.deathT < 1.3);
      if (dying) { this.playAnim(e, 'death', true); if (!e.acts.death && e.root) { const s = Math.max(0, 1 - p.deathT * 2); e.root.scale.setScalar(e.base * s); } }
      else if (won && p.human >= 0 && this.findAnim(e, 'dance')) this.playAnim(e, 'dance');
      else this.playAnim(e, p.mv && g.speedOf(p) > 0 ? 'walk' : 'idle');
      if (e.ring) { e.ring.visible = p.alive; if (p.human >= 0) e.ring.scale.setScalar(1 + 0.06 * Math.sin(an * 5)); }
      if (e.icon) e.icon.visible = p.alive;
      if (e.tag) e.tag.visible = p.alive;
      if (p.sh > 0 && !e.sh) { e.sh = new THREE.Mesh(e.scale > 1 ? this.shGB : this.shG, this.shM); e.sh.position.y = 0.5 * e.scale; e.grp.add(e.sh); }
      if (e.sh) { e.sh.visible = p.sh > 0 && p.alive; e.sh.rotation.y = an * 1.8; }
      // status tint: frozen / flash
      const frozen = p.frozen > 0; e.flash = Math.max(0, e.flash - dt);
      if (e.mats.length) { const f = e.flash > 0 ? e.flash * 4 : 0; for (const m of e.mats) { if (frozen) { m.emissive.set('#69c8ff'); m.emissiveIntensity = 0.7; } else if (f > 0) { m.emissive.set('#ffffff'); m.emissiveIntensity = f; } else if (p.boss) { m.emissive.set('#440818'); m.emissiveIntensity = 0.3 + (p.rush ? 0.5 : 0); } else if (p.stun > 0) { m.emissive.set('#ffe27a'); m.emissiveIntensity = 0.4 * (0.5 + 0.5 * Math.sin(an * 20)); } else if (m.emissiveIntensity !== 0) { m.emissiveIntensity = 0; } } }
      if (e.mixer) e.mixer.update(frozen || p.stun > 0 ? 0 : dt);
    }
    for (const [k, e] of this.pm) if (!keep.has(k)) { this.disposeChar(e); this.pm.delete(k); }
    this.updateParticles();
  }
  flashAt(x, y) { for (const [p, e] of this.pm) { const [px, py] = this.g ? this.g.pos(p) : [0, 0]; if (Math.abs(px - x) < 0.9 && Math.abs(py - y) < 0.9) e.flash = 0.25; } }
  sweep(map, keep) { for (const [k, m] of map) if (!keep.has(k)) { this.gameG.remove(m); map.delete(k); } }
  rgb(c) { let v = this.colCache.get(c); if (!v) { const k = new THREE.Color(c); v = [k.r, k.g, k.b]; this.colCache.set(c, v); } return v; }
  updateParticles() {
    const a = this.fx ? this.fx.parts : [], n = Math.min(a.length, MAX_P);
    for (let i = 0; i < n; i++) { const p = a[i], f = Math.max(0, Math.min(1, p.t / (p.m || 1))) * 1.3, c = this.rgb(p.c || '#fff'); this.pPos[i * 3] = p.wx; this.pPos[i * 3 + 1] = p.wy; this.pPos[i * 3 + 2] = p.wz; this.pCol[i * 3] = c[0] * f; this.pCol[i * 3 + 1] = c[1] * f; this.pCol[i * 3 + 2] = c[2] * f; }
    this.pGeo.setDrawRange(0, n); this.pGeo.attributes.position.needsUpdate = true; this.pGeo.attributes.color.needsUpdate = true;
  }
  updateOverlay() {
    const tx = this.fx && this.mode === 'game' ? this.fx.texts : [], v = new THREE.Vector3(), w = this.cw, h = this.ch;
    this.overlay.style.fontSize = Math.max(12, Math.min(26, w / 26)) + 'px';
    for (let i = 0; i < tx.length; i++) {
      const t = tx[i]; let d = this.noteDom[i];
      if (!d) { d = document.createElement('div'); d.className = 'ft'; this.overlay.appendChild(d); this.noteDom[i] = d; }
      v.set(t.wx, t.wy, t.wz).project(this.cam);
      if (v.z > 1) { d.style.display = 'none'; continue; }
      if (d._s !== t.s) { d.textContent = t.s; d._s = t.s; } if (d._c !== t.c) { d.style.color = t.c; d._c = t.c; }
      d.style.display = ''; d.style.opacity = Math.min(1, t.t * 2.2);
      d.style.transform = 'translate(' + ((v.x * 0.5 + 0.5) * w).toFixed(1) + 'px,' + ((-v.y * 0.5 + 0.5) * h).toFixed(1) + 'px) translate(-50%,-50%)';
    }
    for (let i = tx.length; i < this.noteDom.length; i++) this.noteDom[i].style.display = 'none';
  }

  /* ---------- showcase (menus) ---------- */
  setShowcase(spec, worldIdx, o = {}) {
    this.mode = 'showcase'; this.gameG.visible = false; this.showG.visible = true;
    this.shiftX = o.shiftX || 0; this.showSpin = o.spin !== false; this.cw = 0;
    if (this.world !== worldIdx || this.W !== SW || this.H !== SH) { this.clearGame(); this.buildWorld(worldIdx, SW, SH); }
    this.shiftY = o.shiftY || 0; this.showHidden = !!o.hide;
    this.hemi.intensity = LIGHT[WORLDS[worldIdx].id]; this.torch.intensity = 0; this.sc.fog.density = 0.014;
    if (!this.pedestal) {
      this.pedestal = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.15, 0.28, 32), new THREE.MeshStandardMaterial({ color: '#2a3052', roughness: 0.4, metalness: 0.4 })); base.position.y = 0.14;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.95, 0.06, 32), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.15, roughness: 0.3, metalness: 0.2 })); top.position.y = 0.31;
      this.pedRing = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.3, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); this.pedRing.position.y = 0.05;
      this.pedestal.add(base, top, this.pedRing); this.pedestal.position.set(SCX, 0, SCZ); this.showG.add(this.pedestal);
    }
    this.pedRing.material.color.set(WORLDS[worldIdx].accent);
    if (spec) {
      const key = spec.model + '|' + spec.tint + '|' + spec.color;
      if (this.showKey !== key) {
        this.showKey = key; if (this.showChar) this.disposeChar(this.showChar);
        const e = this.buildChar({ model: spec.model, color: spec.color, ring: spec.color, tint: spec.tint, hover: spec.hover, scale: 1.3 }, { noBlob: true, onLoad: (c) => { this.playAnim(c, 'idle'); } });
        e.grp.position.set(SCX, 0.34 + (spec.hover ? 0.35 : 0), SCZ); this.showChar = e; this.showG.add(e.grp);
      }
    }
  }
  cheer() { if (this.showChar && this.findAnim(this.showChar, 'dance')) { this.playAnim(this.showChar, 'dance'); clearTimeout(this._cheer); this._cheer = setTimeout(() => this.showChar && this.playAnim(this.showChar, 'idle'), 2200); } if (this.fx) this.fx.add(SCX, SCZ, 1, 24, '#ffd23d', { sp: 2.5, up: 4, life: 1.1 }); }
  spin(dx) { this.showRot += dx; }
  frameShow(dt) {
    this.gameG.visible = false; this.showG.visible = !this.showHidden;
    if (this.showChar) {
      if (this.showSpin) this.showRot += dt * 0.6;
      this.showChar.grp.rotation.y = this.showRot; if (this.showChar.mixer) this.showChar.mixer.update(dt);
      if (this.showChar.spec.hover) this.showChar.grp.position.y = 0.7 + Math.sin(this.an * 2) * 0.06;
    }
    if (this.pedRing) this.pedRing.scale.setScalar(1 + 0.05 * Math.sin(this.an * 2));
    this.updateParticles();
    for (let i = 0; i < this.noteDom.length; i++) this.noteDom[i].style.display = 'none';
  }
}
