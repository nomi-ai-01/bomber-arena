import*as THREE from'three';
import{GLTFLoader}from'./lib/loaders/GLTFLoader.js';
import{clone}from'./lib/utils/SkeletonUtils.js';
const cv=document.getElementById('c'),G=()=>window.G3;
if(location.search.includes('2d'))throw 0;
const ren=new THREE.WebGLRenderer({antialias:true}),el=ren.domElement;
ren.setPixelRatio(Math.min(devicePixelRatio||1,2));el.style.cssText='position:absolute;pointer-events:none;border-radius:14px';cv.parentNode.appendChild(el);
const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(38,1,.1,100);
sc.background=new THREE.Color('#0e1220');
sc.add(new THREE.HemisphereLight(0xffffff,0x667788,1.7));const dl=new THREE.DirectionalLight(0xffffff,1.6);dl.position.set(4,10,6);sc.add(dl);
const box=new THREE.BoxGeometry(1,1,1),M=c=>new THREE.MeshStandardMaterial({color:c,roughness:.8});
const mEdge=M('#434d6e'),mPil=M('#888'),mBrick=M('#c4673a'),mShr=M('#8a4a5a');
const floor=new THREE.Mesh(new THREE.PlaneGeometry(13,11),M('#4a7c3a'));floor.rotation.x=-Math.PI/2;floor.position.set(6,0,5);sc.add(floor);
const loader=new GLTFLoader(),tl=new THREE.TextureLoader(),cache={};
const PM0=['Panda','Penguin','Pig','Chicken','Mushroom','Yeti','Deer','Crab'],EN=['Demon','GreenDemon','Skull','Ghost','Alien','Cyclops','Bat','Bee','Cthulhu','Alien_Tall'];
function load(n){return cache[n]||(cache[n]=new Promise(r=>loader.load('models/'+n+'.gltf',g=>{const b=new THREE.Box3().setFromObject(g.scene),s=b.getSize(new THREE.Vector3());r({n,scene:g.scene,anims:g.animations,k:.95/Math.max(s.x,s.y,s.z,.01),min:b.min.y})},undefined,()=>r(null))))}
const cells=new Map(),bm=new Map(),fm=new Map(),im=new Map(),pm=new Map();let lastGrid=null,last=performance.now(),cw=0,ch=0;
const IC={B:'#3d8bff',F:'#ff5a3d',S:'#2ecc71',H:'#a45cff',K:'#ffa31a'};
const bGeo=new THREE.SphereGeometry(.36,14,10),bMat=new THREE.MeshStandardMaterial({color:'#222'}),fMat=new THREE.MeshBasicMaterial({color:'#ffb02e',transparent:true,opacity:.9}),iGeo=new THREE.OctahedronGeometry(.28);
const door=new THREE.Mesh(box,M('#7a4a2a'));door.scale.set(.8,.15,.8);door.position.y=.08;sc.add(door);
function sweep(map,keep){for(const[k,m]of map)if(!keep.has(k)){sc.remove(m.isGroup?m:m);map.delete(k)}}
function mkP(p,g){
 const grp=new THREE.Group(),ph=new THREE.Mesh(new THREE.SphereGeometry(.35,12,10),M(p.col||'#fff'));ph.position.y=.4;grp.add(ph);sc.add(grp);
 const e={grp,ph,t:0,ang:0,acts:{},cur:null,mixer:null};
 const PM=(G()&&G().chars)||PM0,name=p.boss?'YellowDragon':!p.ai?PM[(p.i===0?g.skin:g.skin+3)%PM.length]:EN[(g.lvl*3+p.i)%EN.length];
 load(name).then(m=>{if(!m)return;const o=clone(m.scene);o.scale.setScalar(m.k*(p.boss?1.5:1.2));o.position.y=-m.min*m.k;
  o.traverse(c=>{c.frustumCulled=false;if(c.material&&!c.material.map){tl.load('models/'+name+'_Texture.png',t=>{t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;c.material=c.material.clone();c.material.map=t;c.material.needsUpdate=true})}});
  grp.remove(ph);grp.add(o);e.mixer=new THREE.AnimationMixer(o);m.anims.forEach(a=>e.acts[a.name]=e.mixer.clipAction(a))});
 return e}
function play(e,n,once){const a=e.acts[n]||e.acts.Flying||e.acts.Idle;if(!a||e.cur===a)return;if(once){a.setLoop(THREE.LoopOnce);a.clampWhenFinished=true}a.reset().fadeIn(.15).play();if(e.cur)e.cur.fadeOut(.15);e.cur=a}
function frame(){
 const g=G();if(!g||!g.grid)return;const now=performance.now(),dt=Math.min((now-last)/1000,.1);last=now;
 const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
 if(w!==cw||h!==ch){cw=w;ch=h;ren.setSize(w,h,false);el.style.width=w+'px';el.style.height=h+'px';cam.aspect=w/h;
  const t=Math.tan(cam.fov*Math.PI/360),d=Math.max(7.4/(t*cam.aspect),7.2/t*.8);cam.userData.d=d;cam.updateProjectionMatrix()}
 {const a=cv.getBoundingClientRect(),b=cv.parentNode.getBoundingClientRect();el.style.left=(a.left-b.left)+'px';el.style.top=(a.top-b.top)+'px'}cv.style.visibility='hidden';
 const d=cam.userData.d||16,sh=g.shake>0?(Math.random()-.5)*g.shake*.02:0;cam.position.set(6+sh,d*.82,5+d*.57);cam.lookAt(6,0,5.2);
 const th=g.TH[g.thI];floor.material.color.set(th[0]);mPil.color.set(th[2]);mBrick.color.set(th[4]);
 if(g.grid!==lastGrid){cells.forEach(m=>sc.remove(m));cells.clear();lastGrid=g.grid}
 for(let y=0;y<g.H;y++)for(let x=0;x<g.W;x++){const v=g.grid[y][x],t=v>=1&&v<=3?v:0,k=y*g.W+x,m=cells.get(k);
  if(m&&m.userData.t===t)continue;if(m){sc.remove(m);cells.delete(k)}
  if(t){const e=x===0||y===0||x===g.W-1||y===g.H-1,n=new THREE.Mesh(box,t===1?(e?mEdge:mPil):t===2?mBrick:mShr);n.position.set(x,t===2?.45:.5,y);n.scale.y=t===2?.9:1;n.userData.t=t;sc.add(n);cells.set(k,n)}}
 let s=new Set();g.bombs.forEach(b=>{s.add(b);let m=bm.get(b);if(!m){m=new THREE.Mesh(bGeo,bMat);sc.add(m);bm.set(b,m)}m.position.set(b.x,.38,b.y);m.scale.setScalar(1+.14*Math.sin(g.an*12))});sweep(bm,s);
 s=new Set();g.flames.forEach(f=>{s.add(f);let m=fm.get(f);if(!m){m=new THREE.Mesh(box,fMat);sc.add(m);fm.set(f,m)}m.position.set(f.x,.3,f.y);m.scale.set(.92,.6*Math.min(1,f.t*4)+.1,.92)});sweep(fm,s);
 s=new Set();for(let y=0;y<g.H;y++)for(let x=0;x<g.W;x++){const it=g.items[y][x];if(!it)continue;const k=y*g.W+x;s.add(k);let m=im.get(k);if(!m||m.userData.c!==it){if(m)sc.remove(m);m=new THREE.Mesh(iGeo,new THREE.MeshStandardMaterial({color:IC[it]||'#fff',emissive:IC[it]||'#fff',emissiveIntensity:.5}));m.userData.c=it;sc.add(m);im.set(k,m)}m.position.set(x,.55+Math.sin(g.an*4+x)*.08,y);m.rotation.y=g.an*2}sweep(im,s);
 door.visible=!!g.door.shown;door.position.x=g.door.x;door.position.z=g.door.y;door.material.color.set(g.ps.some(p=>p.ai&&p.alive)?'#7a4a2a':'#2ecc71');
 s=new Set();g.ps.forEach(p=>{s.add(p);let e=pm.get(p);if(!e){e=mkP(p,g);pm.set(p,e)}
  let x=p.cx,y=p.cy;if(p.mv){x+=(p.mv.x-p.cx)*p.mv.t;y+=(p.mv.y-p.cy)*p.mv.t}
  e.grp.position.set(x,p.ai&&e.acts.Flying&&!e.acts.Walk?.15:0,y);
  const dv=g.DIRS[p.dir]||[0,1],ta=Math.atan2(dv[0],dv[1]);let da=ta-e.ang;da=Math.atan2(Math.sin(da),Math.cos(da));e.ang+=da*Math.min(1,dt*12);e.grp.rotation.y=e.ang;
  e.grp.visible=!(p.inv>0&&Math.sin(g.an*40)>0)&&(p.alive||e.t<1.6);
  if(!p.alive){e.t+=dt;play(e,'Death',true)}else play(e,p.mv?'Walk':'Idle');
  if(p.sh>0&&!e.sh){e.sh=new THREE.Mesh(new THREE.SphereGeometry(.62,14,10),new THREE.MeshBasicMaterial({color:0xbe82ff,transparent:true,opacity:.3}));e.sh.position.y=.5;e.grp.add(e.sh)}
  if(e.sh)e.sh.visible=p.sh>0&&p.alive;
  if(e.mixer)e.mixer.update(dt)});
 for(const[k,e]of pm)if(!s.has(k)){sc.remove(e.grp);pm.delete(k)}
 ren.render(sc,cam)}
window.R3={on:true,frame};
