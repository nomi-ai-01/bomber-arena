(()=>{
const W=13,H=11,T=48,CW=W*T,CH=H*T;
const DIRS=[[0,-1],[1,0],[0,1],[-1,0]];
const COLS=['#3da5ff','#ff5d73','#44d17a','#ffc83d'];
const SP0=[[1,1],[W-2,1],[1,H-2],[W-2,H-2]];
let SP=SP0,thI=0;

const STAGES=[
{n:'Classic Crossfire',bots:1,spd:2.8,dens:.6,shr:55,th:0},
{n:'Twin Tunnels',bots:2,spd:3.2,dens:.72,shr:45,th:1},
{n:'Crossroads Maze',bots:3,spd:3.4,dens:.74,shr:40,th:7},
{n:'Longway Corridors',bots:3,spd:4,dens:.78,shr:32,th:5},
{n:'Frozen Ring',bots:3,spd:4.2,dens:.7,shr:30,th:2},
{n:'Iron Fortress',bots:3,spd:4.4,dens:.86,shr:28,th:4},
{n:'Diamond Run',bots:3,spd:4.8,dens:.78,shr:24,th:6},
{n:'Zigzag Alley',bots:3,spd:5,dens:.8,shr:20,th:3},
{n:'Icebound Lanes',bots:3,spd:5,dens:.84,shr:22,th:2},
{n:'Jungle Grid',bots:3,spd:5.1,dens:.76,shr:20,th:7},
{n:'Lava Ring',bots:3,spd:5.3,dens:.8,shr:18,th:3},
{n:'Ocean Channels',bots:3,spd:5.2,dens:.78,shr:20,th:8},
{n:'Desert Passage',bots:3,spd:5.3,dens:.8,shr:19,th:9},
{n:'Toxic Labyrinth',bots:3,spd:5.4,dens:.82,shr:18,th:10},
{n:'Sunset Siege',bots:3,spd:5.5,dens:.84,shr:17,th:11},
{n:'Champion Colosseum',boss:1,bots:3,spd:5.6,dens:.82,shr:16,th:3}
];

const TH=[
['#4a7c3a','#437234','#8a8f9c','#b5bac6','#c4673a'],
['#d9b36a','#cfa65c','#a0693a','#c98d55','#b5532f'],
['#b9dcee','#a8d0e6','#5f8fb0','#9fd0ee','#8fb4c8'],
['#3a1f1f','#331a1a','#6b2c2c','#a04545','#d2512f'],
['#5c5c6e','#52525f','#2f2f3a','#4a4a5c','#8a6b4a'],
['#f6c3dc','#f2b5d2','#d86aa5','#ee9ac8','#6fb8e8'],
['#141a33','#10152b','#2d3a73','#4a5fb5','#7a4fc4'],
['#2f5a2c','#2a5127','#5b3d22','#8a5e36','#d29a2e'],
['#2a6f8f','#256582','#1d3f5a','#3c8fb5','#e0a458'],
['#e6c27a','#dcb56a','#8c5a2b','#b27a43','#c0482b'],
['#2d3b1f','#27341a','#4a5a2a','#7a9a3a','#b6e03d'],
['#6a3a5c','#5f3353','#3a1f3a','#8a4a7a','#ff8a4a']
];

const CHARS=[
['Panda','#3da5ff',0],
['Penguin','#b46cff',0],
['Pig','#ff8fd1',0],
['Chicken','#f2f4ff',0],
['Mushroom','#ffc83d',80],
['Yeti','#44d17a',120],
['Deer','#ff5d73',160],
['Crab','#222a44',250]
];
const SKINS=CHARS.map(c=>c[1]),PRICE=CHARS.map(c=>c[2]);
const NS=STAGES.length;

let mode2=false,lives=3,held2=[],bombReq2=false,combo=0,lastK=-9,lvl=0,unlocked=1,base=0,rng=Math.random,daily=false,skin=0,prevLvl=0;
const $=id=>document.getElementById(id);
const cv=$('c'),ctx=cv.getContext('2d'),stage=$('stage');
let grid,items,bombs,flames,ps,parts=[],txts=[],shake=0,state='menu',time=0,an=0,score=0,best=0,endT=0,result='',shrinkList=[],shrinkIdx=0,shrinkT=0,held=[],muted=false,bombReq=false;
let pausedFrom='play';

try{best=+localStorage.getItem('bomber-best')||0;unlocked=Math.min(NS,Math.max(1,+localStorage.getItem('bomber-unlocked')||1));skin=Math.min(SKINS.length-1,+localStorage.getItem('bomber-skin')||0)}catch(e){}
let coins=0,own=[0,1,2,3],streak=1;
try{coins=+localStorage.getItem('bomber-coins')||0;own=JSON.parse(localStorage.getItem('bomber-own')||'[0,1,2,3]');if(!Array.isArray(own)||!own.length)own=[0,1,2,3];if(!own.includes(skin))skin=own[0]||0}catch(e){}
const saveEco=()=>{try{localStorage.setItem('bomber-coins',String(coins));localStorage.setItem('bomber-own',JSON.stringify(own));localStorage.setItem('bomber-skin',String(skin))}catch(e){}};

let cfg={mus:.7,sfx:1,vib:1,diff:1,pad:1,left:0};
try{Object.assign(cfg,JSON.parse(localStorage.getItem('bomber-cfg')||'{}'))}catch(e){}
const saveCfg=()=>{try{localStorage.setItem('bomber-cfg',JSON.stringify(cfg))}catch(e){}};
const vib=n=>{if(cfg.vib&&navigator.vibrate)try{navigator.vibrate(n)}catch(e){}};

let door={x:-1,y:-1,shown:false};

/* ---------- audio ---------- */
let ac;
function snd(f,d,type,v,slide,m){
 if(muted)return;
 const k=m?cfg.mus:cfg.sfx;if(!k)return;
 try{
  ac=ac||new(window.AudioContext||window.webkitAudioContext)();
  if(ac.state==='suspended')ac.resume();
  const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;
  o.type=type||'square';o.frequency.setValueAtTime(f,t);
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),t+d);
  g.gain.setValueAtTime(Math.max(.0011,(v||.05)*k),t);g.gain.exponentialRampToValueAtTime(.001,t+d);
  o.connect(g);g.connect(ac.destination);o.start();o.stop(t+d);
 }catch(e){}
}

function noise(d,v,fq,m,sweep){
 if(muted)return;const k=m?cfg.mus:cfg.sfx;if(!k)return;
 try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();
 const n=Math.max(1,Math.floor(ac.sampleRate*d)),b=ac.createBuffer(1,n,ac.sampleRate),a=b.getChannelData(0);
 for(let i=0;i<n;i++)a[i]=Math.random()*2-1;
 const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain(),t=ac.currentTime;
 s.buffer=b;f.type='lowpass';f.frequency.setValueAtTime(fq,t);f.frequency.exponentialRampToValueAtTime(Math.max(60,sweep||fq),t+d);
 g.gain.setValueAtTime(Math.max(.0011,v*k),t);g.gain.exponentialRampToValueAtTime(.001,t+d);
 s.connect(f);f.connect(g);g.connect(ac.destination);s.start()}catch(e){}
}
const boom=()=>{noise(.7,.55,2600,0,80);snd(70,.5,'sine',.3,-40)};

/* ---------- sizing ---------- */
function resize(){
 const r=stage.getBoundingClientRect();
 const availW=Math.max(180,r.width-12);
 const availH=Math.max(150,r.height-12);
 const s=Math.min(availW/CW,availH/CH);
 const w=Math.max(160,Math.floor(CW*s));
 const h=Math.max(135,Math.floor(w*CH/CW));
 const dpr=Math.min(window.devicePixelRatio||1,3);
 cv.style.width=w+'px';
 cv.style.height=h+'px';
 cv.width=Math.max(1,Math.round(w*dpr));
 cv.height=Math.max(1,Math.round(h*dpr));
}
window.addEventListener('resize',resize);
window.addEventListener('orientationchange',()=>setTimeout(resize,200));
if(window.visualViewport)window.visualViewport.addEventListener('resize',resize);

/* ---------- effects ---------- */
function spark(x,y,c,n,sp){for(let i=0;i<n;i++){const a=Math.random()*6.283,v=(.4+Math.random())*(sp||90);parts.push({x:x*T+T/2,y:y*T+T/2,vx:Math.cos(a)*v,vy:Math.sin(a)*v-20,t:.5+Math.random()*.4,m:.9,c})}}
function note(x,y,s,c){txts.push({x:x*T+T/2,y:y*T+4,t:.9,s,c:c||'#fff'})}
function fx(dt){
 parts=parts.filter(p=>{p.t-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=160*dt;return p.t>0});
 txts=txts.filter(p=>{p.t-=dt;p.y-=30*dt;return p.t>0});
 shake=Math.max(0,shake-dt*30);
}

/* ---------- world ---------- */
const solid=g=>g===1||g===3;
const bombAt=(x,y)=>bombs.some(b=>b.x===x&&b.y===y);
const canEnter=(x,y)=>Boolean(grid[y]&&grid[y][x]===0&&!bombAt(x,y));
const lc=p=>p.mv&&p.mv.t>.5?[p.mv.x,p.mv.y]:[p.cx,p.cy];
const ownCount=p=>bombs.filter(b=>b.o===p).length;

function spiral(){
 const o=[];let x0=1,y0=1,x1=W-2,y1=H-2;
 while(x0<=x1&&y0<=y1){
  for(let x=x0;x<=x1;x++)o.push([x,y0]);
  for(let y=y0+1;y<=y1;y++)o.push([x1,y]);
  if(y0<y1)for(let x=x1-1;x>=x0;x--)o.push([x,y1]);
  if(x0<x1)for(let y=y1-1;y>y0;y--)o.push([x0,y]);
  x0++;y0++;x1--;y1--;
 }
 return o;
}
/* Hand-authored Bomberman-style arena families.
   Every stage keeps the classic indestructible pillar grid, while brick corridors
   and central structures change deliberately from level to level. */
function stageHardBlock(x,y){return x%2===0&&y%2===0}
function stageBrick(x,y,stage){
 const sx=Math.min(x,W-1-x), sy=Math.min(y,H-1-y);
 const h=(x*17+y*31+stage*47+(x*y*7))%11;
 let v=false;
 switch(stage){
  case 0: v=(x%2===1&&y%2===1)||((x+y)%4===1); break;                         // Classic
  case 1: v=(sx===2||sx===4||sy===2||sy===3)&&h<8; break;                    // Twin lanes
  case 2: v=((sx+sy)%3===1)||((sx===3||sx===5)&&sy===4); break;               // Cross maze
  case 3: v=(sy===2||sy===4||sy===6)&&sx!==1&&h<9; break;                    // Long corridors
  case 4: v=(Math.max(sx,sy)===2||Math.max(sx,sy)===4)&&h<8; break;           // Ring arena
  case 5: v=(sx===2||sx===4||sx===5)&&(sy===1||sy===3||sy===4)&&h<9; break;  // Fortress
  case 6: v=(sx+sy>=4&&sx+sy<=7&&h<8); break;                                // Diamond
  case 7: v=(sx===2||sy===2||sx===5||sy===4)&&h<7; break;                    // Zig-zag
  case 8: v=(sx===3&&sy!==1)||(sy===3&&sx!==1)||((sx+sy)%4===0&&h<6); break; // Ice lanes
  case 9: v=(sx===2||sx===5||sy===2||sy===4)&&h<7; break;                    // Jungle grid
  case 10:v=(Math.max(sx,sy)===3||Math.max(sx,sy)===5)&&h<9; break;           // Lava ring
  case 11:v=(sx===2||sx===4)&&sy!==1&&h<8; break;                            // Ocean channels
  case 12:v=(sy===2||sy===4||sy===6)&&sx!==1&&h<8; break;                    // Desert lanes
  case 13:v=((sx*2+sy)%5<=1)&&h<8; break;                                   // Toxic maze
  case 14:v=(sx===2||sx===5||sy===2||sy===5)&&h<9; break;                    // Final siege
  default:v=(Math.max(sx,sy)===2||Math.max(sx,sy)===4)&&h<9;                 // Boss arena
 }
 // Preserve four spawn pockets and the first escape corridors.
 const nearSpawn=SP0.some(([a,b])=>Math.abs(x-a)+Math.abs(y-b)<=2);
 if(nearSpawn)return false;
 // Keep a continuous perimeter lane so every spawn can reach every quadrant.
 if(x===1||x===W-2||y===1||y===H-2)return false;
 // Keep the central cross open enough for readable routes and fair movement.
 if((x===6&&y%2===1)||(y===5&&x%2===1))return false;
 return v;
}
function pickLayout(){return stageHardBlock}

function init(){
 grid=[];items=[];bombs=[];flames=[];parts=[];txts=[];shake=0;
 {const r=Math.floor(rng()*4);SP=SP0.map((_,i)=>SP0[(i+r)%4])}
 thI=daily?lvl%TH.length:(STAGES[lvl].th||0)%TH.length;
 const PL=pickLayout();
 for(let y=0;y<H;y++){grid.push([]);items.push([]);
  for(let x=0;x<W;x++){
   const edge=x===0||y===0||x===W-1||y===H-1;
   grid[y].push(edge||PL(x,y)?1:(stageBrick(x,y,lvl)?2:0));
   items[y].push(null);
  }}
 SP.forEach(([sx,sy])=>{for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
  const x=sx+dx,y=sy+dy;
  if(Math.abs(dx)+Math.abs(dy)<=1&&x>0&&y>0&&x<W-1&&y<H-1&&grid[y][x]===2)grid[y][x]=0;}});
 {const c=[];for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(grid[y][x]===2&&Math.abs(x-SP[0][0])+Math.abs(y-SP[0][1])>5)c.push([x,y]);
 const d=c.length?c[Math.floor(rng()*c.length)]:[W-2,5];if(!c.length)grid[5][W-2]=0;door={x:d[0],y:d[1],shown:!c.length}}
 ps=SP.slice(0,Math.min(4,STAGES[lvl].bots+1+(mode2?1:0))).map((s,i)=>({
  i,
  ai:i>0&&!(mode2&&i===1),
  cx:s[0],
  cy:s[1],
  mv:null,
  dir:2,
  alive:true,
  maxB:1,
  range:2,
  spd:i&&!(mode2&&i===1)?STAGES[lvl].spd*[.8,1,1.2][cfg.diff]:4.2,
  col:i?COLS[i]:SKINS[skin],
  carry:0,
  sh:0,
  inv:0,
  kick:false
 }));
 shrinkList=spiral();shrinkIdx=0;shrinkT=0;time=0;endT=0;result='';lastK=-9;combo=0;
 if(STAGES[lvl].boss){const b=ps[mode2?2:1];if(b){b.boss=true;b.sh=3;b.range=4;b.maxB=2;b.col='#ff2e63'}}
}

/* ---------- bombs and blasts ---------- */
function cellsOf(x,y,r){
 const o=[[x,y]];
 for(const [dx,dy] of DIRS)for(let k=1;k<=r;k++){
  const nx=x+dx*k,ny=y+dy*k;
  if(!grid[ny]||grid[ny][nx]===undefined)break;
  const g=grid[ny][nx];
  if(solid(g))break;
  o.push([nx,ny]);
  if(g===2)break;
 }
 return o;
}
function placeBomb(p){
 const [x,y]=lc(p);
 if(!p.alive||ownCount(p)>=p.maxB||bombAt(x,y))return false;
 bombs.push({x,y,t:2.3,r:p.range,o:p});
 snd(220,.12,'square',.05,-90);noise(.15,.07,6000,0,2000);
 return true;
}
function explode(b){
 const i=bombs.indexOf(b);if(i<0)return;
 bombs.splice(i,1);
 boom();vib(20);shake=Math.max(shake,5);
 for(const [x,y] of cellsOf(b.x,b.y,b.r)){
  flames.push({x,y,t:.45,o:b.o});
  items[y][x]=null;spark(x,y,'#ffb43d',5,110);
  if(grid[y][x]===2){
   grid[y][x]=0;spark(x,y,TH[thI][4],8,120);
   if(x===door.x&&y===door.y&&!door.shown){door.shown=true;snd(660,.3,'triangle',.08,500);note(x,y,'EXIT FOUND!','#7dffb0')}
   if(b.o&&!b.o.ai){score+=10;note(x,y,'+10','#ffd23d')}
   const r=rng();
   if(r<.42)items[y][x]=r<.11?'B':r<.22?'F':r<.31?'S':r<.37?'H':'K';
  }
  const o=bombs.find(q=>q.x===x&&q.y===y);
  if(o)explode(o);
 }
}
function kill(p,by){
 if(!p.alive)return;
 p.alive=false;if(!p.ai)vib([120,50,160]);snd(300,.5,'sawtooth',.07,-220);noise(.45,.25,1800,0,150);shake=8;
 spark(p.cx,p.cy,p.col,22,150);
 if(by&&by!==p&&!by.ai){
  if(p.boss){score+=500;note(p.cx,p.cy,'BOSS +500','#ffd23d')}
  const c=time-lastK<4?++combo:(combo=1);lastK=time;
  const v=100*c;score+=v;note(p.cx,p.cy,'+'+v+(c>1?' combo x'+c:''),'#ff8f8f')
 }
}

/* ---------- bots ---------- */
function hazard(){
 const m=new Map();
 bombs.forEach(b=>cellsOf(b.x,b.y,b.r).forEach(c=>{const k=c[1]*W+c[0],o=m.get(k);if(o===undefined||b.t<o)m.set(k,b.t)}));
 flames.forEach(f=>m.set(f.y*W+f.x,-1));
 return m;
}
function bfs(sx,sy,hz,flee,goal,spd){
 const q=[[sx,sy,-1,0]],seen=new Set([sy*W+sx]);
 for(let i=0;i<q.length;i++){
  const [x,y,f,n]=q[i];
  if(i>0&&goal(x,y))return f;
  for(let d=0;d<4;d++){
   const nx=x+DIRS[d][0],ny=y+DIRS[d][1],k=ny*W+nx;
   if(seen.has(k)||!canEnter(nx,ny))continue;
   const h=hz.get(k);
   if(h!==undefined){
    if(!flee)continue;
    if(h<0||(n+1)/spd>h-.4)continue;
   }
   seen.add(k);q.push([nx,ny,f<0?d:f,n+1]);
  }
 }
 return -2;
}
function enemyAt(p,x,y){return ps.some(q=>q!==p&&q.alive&&lc(q)[0]===x&&lc(q)[1]===y)}
function decide(p){
 const hz=hazard(),here=p.cy*W+p.cx;
 const safe=(x,y)=>!hz.has(y*W+x);
 if(hz.has(here)){
  const d=bfs(p.cx,p.cy,hz,true,safe,p.spd);
  return d>=0?d:-1;
 }
 if(ownCount(p)<p.maxB&&!bombAt(p.cx,p.cy)&&Math.random()<[.45,.7,.9][cfg.diff]){
  const cells=cellsOf(p.cx,p.cy,p.range);
  if(cells.some(([x,y])=>(x!==p.cx||y!==p.cy)&&(grid[y][x]===2||enemyAt(p,x,y)))){
   const h2=new Map(hz);
   cells.forEach(([x,y])=>{const k=y*W+x,o=h2.get(k);h2.set(k,o===undefined?2.3:Math.min(o,2.3))});
   if(bfs(p.cx,p.cy,h2,true,(x,y)=>!h2.has(y*W+x),p.spd)>=0){placeBomb(p);return -1}
  }
 }
 const want=(x,y)=>DIRS.some(([dx,dy])=>grid[y+dy]&&grid[y+dy][x+dx]===2||enemyAt(p,x+dx,y+dy));
 let d=bfs(p.cx,p.cy,hz,false,want,p.spd);
 if(d>=0)return d;
 const opts=[0,1,2,3].filter(k=>canEnter(p.cx+DIRS[k][0],p.cy+DIRS[k][1])&&safe(p.cx+DIRS[k][0],p.cy+DIRS[k][1]));
 return opts.length?opts[Math.random()*opts.length|0]:-1;
}

function bossAttack(b){
 const t=ps.find(q=>!q.ai&&q.alive);if(!t)return;
 const [tx,ty]=lc(t),c=[];
 for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++)if(grid[y][x]===0&&!bombAt(x,y)&&Math.abs(x-tx)+Math.abs(y-ty)<=3)c.push([x,y]);
 c.sort(()=>Math.random()-.5);
 c.slice(0,3+(b.sh<2?1:0)).forEach(([x,y])=>{bombs.push({x,y,t:1.6,r:2,o:b});spark(x,y,'#ff2e63',6,60)});
 snd(80,.5,'sawtooth',.1,-40);shake=10;note(b.cx,b.cy,'BOSS ATTACK!','#ff5d73');
}

/* ---------- update ---------- */
function tryMove(p,d,carry){
 p.dir=d;
 const nx=p.cx+DIRS[d][0],ny=p.cy+DIRS[d][1];
 if(canEnter(nx,ny))p.mv={x:nx,y:ny,t:carry||0};
 else if(p.kick){const b=bombs.find(q=>q.x===nx&&q.y===ny);if(b&&b.sl===undefined&&canEnter(nx+DIRS[d][0],ny+DIRS[d][1])){b.sl=d;b.st=0;snd(260,.08,'square',.04)}}
}
function closeNext(){
 while(shrinkIdx<shrinkList.length){
  const [x,y]=shrinkList[shrinkIdx++];
  if(solid(grid[y][x])||(x===door.x&&y===door.y))continue;
  grid[y][x]=3;items[y][x]=null;shake=Math.max(shake,3);spark(x,y,'#c27f8d',6,80);
  bombs=bombs.filter(b=>!(b.x===x&&b.y===y));
  ps.forEach(p=>{if(p.alive&&((p.cx===x&&p.cy===y)||(p.mv&&p.mv.x===x&&p.mv.y===y)))kill(p)});
  snd(90,.2,'square',.05,-30);
  break;
 }
}
function update(dt){
 time+=dt;
 for(const p of ps){
  if(!p.alive)continue;
  if(p.inv>0)p.inv=Math.max(0,p.inv-dt);
  if(p.boss&&p.alive){p.bt=(p.bt||0)+dt;if(p.bt>5.5-(3-Math.max(0,p.sh))*1.2){p.bt=0;bossAttack(p)}}
  if(p.mv){
   p.mv.t+=dt*p.spd;
   if(p.mv.t>=1){p.carry=p.mv.t-1;p.cx=p.mv.x;p.cy=p.mv.y;p.mv=null}
  }
  if(!p.mv){
   const hh=p.i===1?held2:held,d=p.ai?decide(p):(hh.length?hh[hh.length-1]:-1);
   if(d>=0)tryMove(p,d,p.ai?0:p.carry);
   p.carry=0;
  }
 }
 if(bombReq){bombReq=false;if(ps[0]&&ps[0].alive)placeBomb(ps[0])}
 if(bombReq2){bombReq2=false;if(ps[1]&&!ps[1].ai&&ps[1].alive)placeBomb(ps[1])}
 for(const b of bombs){if(b.sl===undefined)continue;b.st+=dt;if(b.st>=.07){b.st=0;const nx=b.x+DIRS[b.sl][0],ny=b.y+DIRS[b.sl][1];if(canEnter(nx,ny)&&!ps.some(q=>q.alive&&lc(q)[0]===nx&&lc(q)[1]===ny)){b.x=nx;b.y=ny}else b.sl=undefined}}
 for(const b of bombs.slice()){b.t-=dt;b.tk=(b.tk||0)-dt;if(b.t<1&&b.tk<=0){b.tk=.2;snd(1000,.04,'square',.02)}if(b.t<=0)explode(b)}
 flames=flames.filter(f=>(f.t-=dt)>0);
 for(const p of ps){
  if(!p.alive)continue;
  const [x,y]=lc(p);
  const f=flames.find(f=>f.x===x&&f.y===y);
  if(f){
   if(p.inv>0)continue;
   if(p.sh>0){p.sh--;p.inv=1.5;snd(700,.2,'triangle',.06,-300);spark(x,y,'#b46cff',12,120);if(!p.ai)note(x,y,'Shield!','#d9b3ff')}
   else kill(p,f.o);
   continue;
  }
  const it=items[y]&&items[y][x];
  if(it){
   items[y][x]=null;
   if(it==='B')p.maxB=Math.min(5,p.maxB+1);
   if(it==='F')p.range=Math.min(7,p.range+1);
   if(it==='S')p.spd=Math.min(p.ai?5.2:6.4,p.spd+.5);
   if(it==='H')p.sh=Math.min(2,p.sh+1);
   if(it==='K')p.kick=true;
   if(!p.ai){score+=20;vib(15);[1,1.25,1.5].forEach((m,i)=>setTimeout(()=>snd(520*m,.1,'triangle',.06),i*60));note(x,y,'+20','#7dffb0');spark(x,y,'#fff',8,70)}
  }
 }
 if(time>STAGES[lvl].shr){shrinkT-=dt;if(shrinkT<=0){closeNext();shrinkT=.6}}
 const left=ps.filter(p=>p.ai&&p.alive).length,hum=ps.filter(p=>!p.ai&&p.alive).length;
 if(!endT){
  if(!hum){endT=1.3;result=left?'lose':'draw'}
  else if(!left&&door.shown&&ps.some(p=>!p.ai&&p.alive&&lc(p)[0]===door.x&&lc(p)[1]===door.y)){endT=1.3;result='win';score+=500+Math.max(0,Math.round(150-time));snd(520,.4,'triangle',.07,400)}
 }else if((endT-=dt)<=0)finish();
}

/* ---------- drawing ---------- */
function rr(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function block(px,py,c,hi){
 const g=ctx.createLinearGradient(px,py,px+T,py+T);g.addColorStop(0,hi);g.addColorStop(1,c);
 ctx.fillStyle=g;rr(px+1,py+1,T-2,T-2,6);ctx.fill();
 ctx.fillStyle='rgba(255,255,255,.22)';ctx.fillRect(px+5,py+4,T-10,3);
 ctx.strokeStyle='rgba(0,0,0,.35)';ctx.lineWidth=2;rr(px+1,py+1,T-2,T-2,6);ctx.stroke();
}
function brick(px,py,col){
 const g=ctx.createLinearGradient(px,py,px,py+T);g.addColorStop(0,col);g.addColorStop(1,'rgba(60,25,10,1)');
 ctx.fillStyle=col;rr(px+2,py+2,T-4,T-4,5);ctx.fill();
 ctx.globalAlpha=.45;ctx.fillStyle=g;rr(px+2,py+2,T-4,T-4,5);ctx.fill();ctx.globalAlpha=1;
 ctx.strokeStyle='rgba(0,0,0,.4)';ctx.lineWidth=2;
 ctx.beginPath();
 for(let k=1;k<3;k++){ctx.moveTo(px+3,py+2+k*(T-4)/3);ctx.lineTo(px+T-3,py+2+k*(T-4)/3)}
 ctx.moveTo(px+T/2,py+3);ctx.lineTo(px+T/2,py+T/3+1);
 ctx.moveTo(px+T/3,py+T/3);ctx.lineTo(px+T/3,py+2*T/3);
 ctx.moveTo(px+2*T/3,py+T/3);ctx.lineTo(px+2*T/3,py+2*T/3);
 ctx.moveTo(px+T/2,py+2*T/3);ctx.lineTo(px+T/2,py+T-3);
 ctx.stroke();
 ctx.fillStyle='rgba(255,255,255,.2)';ctx.fillRect(px+4,py+4,T-8,3);
}
function drawP(p){
 let x=p.cx,y=p.cy;
 if(p.mv){x+=(p.mv.x-p.cx)*p.mv.t;y+=(p.mv.y-p.cy)*p.mv.t}
 if(p.inv>0&&Math.sin(an*40)>0)return;
 const px=x*T+T/2,py=y*T+T/2,bob=p.mv?Math.abs(Math.sin(an*14))*3:0;
 if(p.boss){ctx.save();ctx.translate(px,py);ctx.scale(1.35,1.35);ctx.translate(-px,-py)}
 ctx.fillStyle='rgba(0,0,0,.3)';ctx.beginPath();ctx.ellipse(px,py+16,15,6,0,0,7);ctx.fill();
 const g=ctx.createRadialGradient(px-6,py-11-bob,2,px,py-3-bob,19);g.addColorStop(0,'#fff');g.addColorStop(.25,p.col);g.addColorStop(1,'rgba(0,0,0,.55)');
 ctx.fillStyle=p.col;ctx.beginPath();ctx.arc(px,py-3-bob,17,0,7);ctx.fill();
 ctx.fillStyle=g;ctx.globalAlpha=.8;ctx.beginPath();ctx.arc(px,py-3-bob,17,0,7);ctx.fill();ctx.globalAlpha=1;
 ctx.strokeStyle='rgba(0,0,0,.4)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(px,py-3-bob,17,0,7);ctx.stroke();
 const dx=DIRS[p.dir][0]*3,dy=DIRS[p.dir][1]*2;
 for(const s of[-6,6]){
  ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse(px+s+dx,py-5-bob+dy,4.5,5.5,0,0,7);ctx.fill();
  ctx.fillStyle='#111';ctx.beginPath();ctx.arc(px+s+dx*1.6,py-5-bob+dy*1.4,2.2,0,7);ctx.fill();
 }
 if(!p.ai){
  const a=skin%4,ty=py-20-bob;ctx.fillStyle='#222';ctx.strokeStyle='#222';ctx.lineWidth=2;
  if(a===0){ctx.beginPath();ctx.moveTo(px,ty);ctx.lineTo(px,ty-9);ctx.stroke();ctx.fillStyle='#ff5a2e';ctx.beginPath();ctx.arc(px,ty-11,3.5,0,7);ctx.fill()}
  else if(a===1){ctx.fillStyle=p.col;for(const s of[-1,1]){ctx.beginPath();ctx.moveTo(px+s*14,ty+3);ctx.lineTo(px+s*13,ty-9);ctx.lineTo(px+s*4,ty);ctx.closePath();ctx.fill();ctx.stroke()}}
  else if(a===2){ctx.fillStyle='#ffd23d';ctx.beginPath();ctx.moveTo(px-10,ty+2);ctx.lineTo(px-10,ty-8);ctx.lineTo(px-5,ty-3);ctx.lineTo(px,ty-10);ctx.lineTo(px+5,ty-3);ctx.lineTo(px+10,ty-8);ctx.lineTo(px+10,ty+2);ctx.closePath();ctx.fill();ctx.stroke()}
  else{ctx.fillRect(px-13,py-8-bob,26,6)}
  const b=Math.sin(an*6)*2;
  ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(px-6,py-31-bob+b);ctx.lineTo(px+6,py-31-bob+b);ctx.lineTo(px,py-24-bob+b);ctx.closePath();ctx.fill();
 }
 if(p.sh>0){ctx.strokeStyle='rgba(190,130,255,'+(.6+.3*Math.sin(an*8))+')';ctx.lineWidth=3;ctx.beginPath();ctx.arc(px,py-3-bob,22,0,7);ctx.stroke()}
 if(p.boss)ctx.restore();
}
const IC={B:['#3d8bff','B'],F:['#ff5a3d','F'],S:['#2ecc71','S'],H:['#a45cff','H'],K:['#ffa31a','K']};
function draw(){
 if(window.R3&&window.R3.on){window.R3.frame();return}
 const th=TH[thI];
 ctx.setTransform(cv.width/CW,0,0,cv.height/CH,0,0);
 ctx.clearRect(0,0,CW,CH);
 ctx.save();
 if(shake>0)ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const px=x*T,py=y*T,g=grid[y][x];
  ctx.fillStyle=(x+y)%2?th[0]:th[1];ctx.fillRect(px,py,T,T);
  if(g===1){const e=x===0||y===0||x===W-1||y===H-1;block(px,py,e?'#434d6e':th[2],e?'#566285':th[3])}
  else if(g===3)block(px,py,'#8a4a5a','#c27f8d');
  else if(g===2)brick(px,py,th[4]);
  else if(y>0&&solid(grid[y-1][x])){ctx.fillStyle='rgba(0,0,0,.2)';ctx.fillRect(px,py,T,8)}
 }
 ctx.textAlign='center';ctx.textBaseline='middle';
 if(door.shown){const px=door.x*T,py=door.y*T,op=!ps.some(p=>p.ai&&p.alive);
  ctx.fillStyle=op?'#2ecc71':'#7a4a2a';rr(px+6,py+4,T-12,T-8,10);ctx.fill();
  ctx.fillStyle=op?'#0b3d1e':'#2b180c';rr(px+12,py+12,T-24,T-16,8);ctx.fill();
  ctx.font='bold 13px Trebuchet MS, sans-serif';ctx.fillStyle='#fff';ctx.fillText(op?'EXIT':'🔒',px+T/2,py+T/2+4)}
 ctx.font='bold 18px Trebuchet MS, sans-serif';
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const it=items[y][x];if(!it)continue;
  const cx=x*T+T/2,cy=y*T+T/2+Math.sin(an*4+x)*2;
  const g=ctx.createRadialGradient(cx-5,cy-6,2,cx,cy,17);g.addColorStop(0,'#fff');g.addColorStop(.3,IC[it][0]);g.addColorStop(1,IC[it][0]);
  ctx.shadowColor=IC[it][0];ctx.shadowBlur=12;
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,16,0,7);ctx.fill();
  ctx.shadowBlur=0;ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle='#fff';ctx.fillText(IC[it][1],cx,cy+1);
 }
 for(const f of flames){
  const a=Math.min(1,f.t/.3),px=f.x*T,py=f.y*T;
  ctx.shadowColor='#ff8a2e';ctx.shadowBlur=14;
  ctx.fillStyle='rgba(255,110,30,'+a+')';rr(px+3,py+3,T-6,T-6,10);ctx.fill();
  ctx.shadowBlur=0;
  ctx.fillStyle='rgba(255,220,90,'+a+')';rr(px+10,py+10,T-20,T-20,7);ctx.fill();
 }
 for(const b of bombs){
  const cx=b.x*T+T/2,cy=b.y*T+T/2+3,s=1+.08*Math.sin(an*12);
  ctx.fillStyle='rgba(0,0,0,.3)';ctx.beginPath();ctx.ellipse(cx,cy+13,14,5,0,0,7);ctx.fill();
  const hot=b.t<.7&&Math.sin(an*30)>0;
  const g=ctx.createRadialGradient(cx-5,cy-6,2,cx,cy,17*s);g.addColorStop(0,hot?'#ff7a6a':'#555a70');g.addColorStop(1,hot?'#c0392b':'#14141c');
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,16*s,0,7);ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.35)';ctx.beginPath();ctx.arc(cx-5,cy-6,4,0,7);ctx.fill();
  ctx.strokeStyle='#caa46a';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(cx+6,cy-12);ctx.quadraticCurveTo(cx+12,cy-20,cx+16,cy-17);ctx.stroke();
  ctx.fillStyle=Math.sin(an*25)>0?'#ffd23d':'#ff6a2e';ctx.beginPath();ctx.arc(cx+16,cy-17,3.5,0,7);ctx.fill();
 }
 ps.filter(p=>p.alive).sort((a,b)=>a.cy-b.cy).forEach(drawP);
 for(const p of parts){ctx.globalAlpha=Math.max(0,p.t/p.m);ctx.fillStyle=p.c;ctx.fillRect(p.x-2.5,p.y-2.5,5,5)}
 ctx.globalAlpha=1;
 ctx.font='bold 15px Trebuchet MS, sans-serif';
 for(const t of txts){ctx.globalAlpha=Math.min(1,t.t*2);ctx.fillStyle=t.c;ctx.fillText(t.s,t.x,t.y)}
 ctx.globalAlpha=1;
 ctx.restore();
 const v=ctx.createRadialGradient(CW/2,CH/2,CH*.35,CW/2,CH/2,CW*.65);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.35)');
 ctx.fillStyle=v;ctx.fillRect(0,0,CW,CH);
 if(state==='play'){const o=!ps.some(p=>p.ai&&p.alive);
  ctx.textAlign='center';ctx.font='bold 14px Trebuchet MS, sans-serif';ctx.fillStyle='rgba(255,255,255,.8)';
  ctx.fillText(!door.shown?'Break bricks to find the EXIT door':o?'RUN to the EXIT!':'Defeat all bots, then enter the EXIT',CW/2,CH-12)}
 if(time>STAGES[lvl].shr&&state==='play'&&shrinkIdx<shrinkList.length){ctx.textAlign='center';
  ctx.font='bold 16px Trebuchet MS, sans-serif';ctx.fillStyle='rgba(255,255,255,'+(.55+.4*Math.sin(an*5))+')';
  ctx.fillText('Arena is shrinking!',CW/2,T/2);
 }
}

/* ---------- ui and flow ---------- */
const ov=$('ov'),go=$('go'),sh=$('sh');
function setHud(){
 $('sc').textContent=score;
 const t=Math.floor(time);$('tm').textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
 $('bt').textContent=ps.filter(p=>p.ai&&p.alive).length;
 $('st').textContent=(lvl+1)+'❤'+lives;
 const p0=ps[0]||{maxB:1,range:2,sh:0,kick:false};
 $('pw').textContent=p0.maxB+'/'+p0.range+(p0.sh?' 🛡'+p0.sh:'')+(p0.kick?' 🦶':'');
 const boss=ps.find(p=>p.boss);
 if(boss&&boss.alive){
  $('bossHud').hidden=false;
  const hp=Math.max(0,boss.sh+1);
  $('bhp').textContent='♥'.repeat(hp)||'0';
 }else{
  $('bossHud').hidden=true;
 }
}
function showOv(title,sub,btn,share){
 $('ot').textContent=title;$('os').textContent=sub;go.textContent=btn;sh.hidden=!share;sh.textContent='Share score';
 $('pk').hidden=state!=='menu';$('lb').textContent=lbText();ov.hidden=false;
 const card=$('ov').querySelector('.card');if(card)card.scrollTop=0;
}
function mul(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function dayKey(){const d=new Date();return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate()}
function lbText(){let a=[],d=0;try{a=JSON.parse(localStorage.getItem('bomber-lb')||'[]');d=+localStorage.getItem('bomber-d'+dayKey())||0}catch(e){}const t=a.length?'Top scores: '+a.map(x=>x.s).join(', ')+'.':'';return t+(d?(t?' ':'')+'Daily best today: '+d+'.':'')}
function buildSkn(){const e=$('skn');e.innerHTML='';own.forEach(i=>{if(!SKINS[i])return;const s=SKINS[i],b=document.createElement('button');b.style.background=s;b.className=i===skin?'sel':'';b.title=CHARS[i][0];b.setAttribute('aria-label',CHARS[i][0]);b.onclick=()=>{skin=i;saveEco();init();buildSkn()};e.appendChild(b)})}

/* music: bass + lead + hi-hat + kick */
let mt=null,mstep=0;
const LEAD=[12,-1,15,-1,19,-1,15,-1,17,-1,19,17,15,-1,12,-1,14,-1,17,-1,21,-1,17,-1,19,-1,21,19,17,-1,14,-1];
const BASSN=[0,0,0,7,5,5,5,12,3,3,3,10,7,7,7,5];
const hz=n=>220*Math.pow(2,n/12);
function music(on){
 clearInterval(mt);mt=null;
 if(on&&!muted&&cfg.mus>0)mt=setInterval(()=>{
  const s=mstep++,tr=(lvl%4)*2,n=LEAD[s%32],b=BASSN[(s>>1)%16];
  if(n>=0)snd(hz(n+tr),.11,'square',.028,0,1);
  if(s%2===0)snd(hz(b+tr-12),.2,'triangle',.06,0,1);
  if(s%4===0)snd(110,.1,'sine',.09,-70,1);
  if(s%8===4)noise(.1,.08,5000,1,1200);
  if(s%2===1)noise(.03,.025,9000,1,6000);
 },115);
}
function begin(newRun){
 if(newRun)score=0;
 base=score;
 rng=daily?mul(dayKey()*10+lvl):Math.random;
 init();
 held=[];held2=[];bombReq=false;bombReq2=false;
 state='play';
 ov.hidden=true;$('home').hidden=true;$('pn').hidden=true;
 go.blur();
 resize();
 snd(440,.15,'triangle',.05,200);
 music(true);
}
function desc(){const s=STAGES[lvl];return 'Stage '+(lvl+1)+': '+s.n+'. Beat '+s.bots+(s.bots>1?' bots':' bot')+' before the arena starts shrinking at '+s.shr+'s.'+(s.boss?' Boss ahead!':'')}
function buildStg(){const e=$('stg');e.innerHTML='';STAGES.forEach((s,i)=>{const b=document.createElement('button');b.textContent=i+1;b.disabled=i>=unlocked;b.title=(i+1)+'. '+s.n;b.className=i===lvl?'sel':'';b.onclick=()=>{lvl=i;buildStg();$('os').textContent=desc();init()};e.appendChild(b)})}
function pause(){if(state!=='play')return;pausedFrom=state;state='pause';held=[];held2=[];music(false);showOv('Paused','Take a break. Your game is waiting.','Resume',false)}
function resume(){if(state!=='pause')return;state=pausedFrom||'play';ov.hidden=true;go.blur();music(true)}
function finish(){
 state='over';music(false);
 try{if(score>0){const a=JSON.parse(localStorage.getItem('bomber-lb')||'[]');a.push({s:score});a.sort((x,y)=>y.s-x.s);localStorage.setItem('bomber-lb',JSON.stringify(a.slice(0,5)));if(daily){const k='bomber-d'+dayKey();if(score>(+localStorage.getItem(k)||0))localStorage.setItem(k,String(score))}}}catch(e){}
 if(score>best){best=score;try{localStorage.setItem('bomber-best',String(best))}catch(e){}}
 const last=lvl===NS-1,win=result==='win';
 const gain=Math.floor(Math.max(0,score-base)/10)+(win?20:0);coins+=gain;saveEco();
 if(!win&&!daily)lives--;
 jingle(win?[523,659,784,1047]:[330,262,196]);
 if(win&&!last&&!daily){unlocked=Math.max(unlocked,lvl+2);try{localStorage.setItem('bomber-unlocked',String(unlocked))}catch(e){}}
 const t=daily&&win?'Daily cleared!':win?(last?'All 16 stages cleared!':'Stage '+(lvl+1)+' cleared!'):result==='draw'?'Draw':'You were blown up';
 const s=win?'Score: '+score+'.':'Score: '+score+'. Keep an escape route from every bomb.';
 const dead=!win&&!daily&&lives<=0;
 showOv(dead?'Game over':t,s+' Best: '+best+'. +'+gain+' coins.'+(!win&&!daily&&!dead?' Lives left: '+lives+'.':''),daily?'Play daily again':win?(last?'Play again':'Next stage'):dead?'New game':'Retry stage',true);
 ((dead||(win&&last))?onlineSubmit():Promise.resolve()).then(onlineTop);
}
go.addEventListener('click',()=>{
 if(state==='pause')return resume();
 if(state==='over'&&daily)return begin(true);
 if(state==='over'&&result==='win'&&lvl<NS-1){lvl++;return begin(false)}
 if(state==='over'&&result==='win'){lvl=0;lives=3;return begin(true)}
 if(state==='over'){if(lives<=0){lives=3;lvl=0;return begin(true)}score=base;return begin(false)}
 daily=false;lives=3;lvl=Math.min(lvl,unlocked-1);begin(true);
});
$('dl').addEventListener('click',()=>{if(!daily)prevLvl=lvl;daily=true;lvl=4;begin(true)});
$('mn').addEventListener('click',()=>{if(daily){daily=false;lvl=Math.min(prevLvl,unlocked-1)}held=[];held2=[];music(false);init();goHome()});
sh.addEventListener('click',async()=>{
 const text='I scored '+score+' in Bomber Arena 3D! Can you beat me? '+location.href;
 try{
  if(navigator.share)await navigator.share({text});
  else if(navigator.clipboard&&navigator.clipboard.writeText){await navigator.clipboard.writeText(text);sh.textContent='Copied to clipboard'}
 }catch(e){}
});
$('pz').addEventListener('click',()=>state==='pause'?resume():pause());
$('mu').addEventListener('click',e=>{muted=!muted;e.currentTarget.textContent=muted?'🔇':'🔊';music(!muted&&state==='play')});
$('camBtn').addEventListener('click',()=>{
 if(window.R3&&window.R3.setCamMode){
  const m=window.R3.setCamMode();
  note(ps[0]?ps[0].cx:6,ps[0]?ps[0].cy:5,'Cam: '+m.toUpperCase(),'#ffd23d');
 }
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='play')pause()});

function jingle(a){a.forEach((f,i)=>setTimeout(()=>snd(f,.2,'triangle',.06),i*130))}
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('button'))snd(520,.05,'square',.03)});
const fsb=$('fs');
const canFs=Boolean(document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen);
if(!canFs)fsb.hidden=true;
fsb.addEventListener('click',()=>{
 try{
  const cur=document.fullscreenElement||document.webkitFullscreenElement;
  if(cur){
   if(document.exitFullscreen)document.exitFullscreen();
   else if(document.webkitExitFullscreen)document.webkitExitFullscreen();
  }else{
   if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen();
   else if(document.documentElement.webkitRequestFullscreen)document.documentElement.webkitRequestFullscreen();
  }
 }catch(e){}
});
['fullscreenchange','webkitfullscreenchange'].forEach(ev=>document.addEventListener(ev,()=>setTimeout(resize,200)));

const isApp=(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone;
let dip=null,offReady=false;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();dip=e});
addEventListener('appinstalled',()=>{$('ins').hidden=true});
$('ins').addEventListener('click',async()=>{if(dip){dip.prompt();try{await dip.userChoice}catch(x){}dip=null}else alert('Install: Chrome menu (3 dots) > Install app / Add to Home screen. iPhone: Safari Share > Add to Home Screen.')});
if(isApp)$('ins').hidden=true;

/* 2 players (co-op) */
$('p2').addEventListener('click',()=>{mode2=!mode2;$('p2').textContent='2 Players: '+(mode2?'On':'Off');document.body.classList.toggle('m2',mode2);init();resize()});

/* online leaderboard */
const LB_URL='https://bomber-arena-default-rtdb.firebaseio.com';
const getQ=()=>{try{return JSON.parse(localStorage.getItem('bomber-pending')||'[]')}catch(e){return[]}};
const setQ=a=>{try{localStorage.setItem('bomber-pending',JSON.stringify(a.slice(-20)))}catch(e){}};
async function flushQ(){
 if(!LB_URL||!navigator.onLine)return;
 const a=getQ();
 while(a.length){
  try{const r=await fetch(LB_URL+'/scores.json',{method:'POST',body:JSON.stringify(a[0])});if(!r.ok)break;a.shift();setQ(a)}catch(e){break}
 }
}
async function onlineSubmit(){
 if(!LB_URL||score<=0||daily)return;
 let n='Player';
 try{n=localStorage.getItem('bomber-name')||'';if(!n){n=(prompt('Name for the leaderboard (max 12 letters)')||'Player').slice(0,12).trim()||'Player';localStorage.setItem('bomber-name',n)}}catch(e){n='Player'}
 setQ(getQ().concat([{n,s:score}]));
 await flushQ();
}
async function onlineTop(){
 if(!LB_URL||!navigator.onLine)return;
 try{const r=await fetch(LB_URL+'/scores.json?orderBy="$key"&limitToLast=60');const o=await r.json();const a=Object.values(o||{}).filter(x=>x&&typeof x.s==='number').sort((x,y)=>y.s-x.s);if(a.length)$('lb').textContent='World top: '+a.slice(0,5).map(x=>String(x.n||'Player').slice(0,12)+' '+x.s).join(', ')}catch(e){}
}
addEventListener('online',()=>{flushQ().then(onlineTop)});

/* keyboard */
const KEYS2={ArrowUp:0,ArrowRight:1,ArrowDown:2,ArrowLeft:3};
const KEYS={ArrowUp:0,w:0,W:0,ArrowRight:1,d:1,D:1,ArrowDown:2,s:2,S:2,ArrowLeft:3,a:3,A:3};
addEventListener('keydown',e=>{
 if(e.repeat&&(e.key===' '||e.key==='Enter'))return;
 if(e.key==='p'||e.key==='P'||e.key==='Escape'){e.preventDefault();state==='pause'?resume():pause();return}
 if(mode2&&state==='play'){if(e.key in KEYS2){e.preventDefault();const d=KEYS2[e.key];if(!held2.includes(d))held2.push(d);return}if(e.key==='Enter'){e.preventDefault();bombReq2=true;return}}
 if(e.key===' '||e.key==='Enter'){
  e.preventDefault();
  if(state==='menu'||state==='over')go.click();
  else if(state==='home')$('hp').click();
  else if(state==='pause')resume();
  else bombReq=true;
  return;
 }
 if(e.key==='b'||e.key==='B'){bombReq=true;return}
 if(e.key in KEYS){e.preventDefault();const d=KEYS[e.key];if(!held.includes(d))held.push(d)}
});
addEventListener('keyup',e=>{if(e.key in KEYS2){const i=held2.indexOf(KEYS2[e.key]);if(i>=0)held2.splice(i,1)}if(e.key in KEYS){const i=held.indexOf(KEYS[e.key]);if(i>=0)held.splice(i,1)}});
addEventListener('blur',()=>{held=[];held2=[]});

/* touch */
document.querySelectorAll('#dp button,#dp2 button').forEach(b=>{
 const H=()=>b.parentElement.id==='dp2'?held2:held;
 const d=+b.dataset.d;
 const off=()=>{const i=H().indexOf(d);if(i>=0)H().splice(i,1);b.classList.remove('on')};
 b.addEventListener('pointerdown',e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch(x){}if(!H().includes(d))H().push(d);b.classList.add('on')});
 b.addEventListener('pointerup',off);b.addEventListener('pointercancel',off);b.addEventListener('lostpointercapture',off);
});
const bm=$('bm');
bm.addEventListener('pointerdown',e=>{e.preventDefault();bombReq=true;bm.classList.add('on')});
['pointerup','pointercancel','pointerleave'].forEach(n=>bm.addEventListener(n,()=>bm.classList.remove('on')));
const bm2=$('bm2');
bm2.addEventListener('pointerdown',e=>{e.preventDefault();bombReq2=true;bm2.classList.add('on')});
['pointerup','pointercancel','pointerleave'].forEach(n=>bm2.addEventListener(n,()=>bm2.classList.remove('on')));
addEventListener('contextmenu',e=>e.preventDefault());

/* gamepad */
let gpHeld=[],gpBtn=false;
function pollPad(){
 const g=(navigator.getGamepads?navigator.getGamepads():[])[0];if(!g)return;
 const ax=g.axes[0]||0,ay=g.axes[1]||0,b=g.buttons,P=i=>!!(b[i]&&b[i].pressed),w=[];
 if(ay<-.5||P(12))w.push(0);if(ax>.5||P(15))w.push(1);if(ay>.5||P(13))w.push(2);if(ax<-.5||P(14))w.push(3);
 held=held.filter(d=>!gpHeld.includes(d));w.forEach(d=>held.push(d));gpHeld=w;
 const bb=P(0);if(bb&&!gpBtn&&state==='play')bombReq=true;gpBtn=bb;
}

/* save backup */
$('ex').onclick=async()=>{const o={};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith('bomber-'))o[k]=localStorage.getItem(k)}}catch(e){}
 const t=btoa(unescape(encodeURIComponent(JSON.stringify(o))));try{await navigator.clipboard.writeText(t);$('ex').textContent='✅ Copied!'}catch(e){prompt('Copy this save code',t)}};
$('im').onclick=()=>{const t=prompt('Paste save code');if(!t)return;try{const o=JSON.parse(decodeURIComponent(escape(atob(t.trim()))));for(const k in o)if(k.startsWith('bomber-')&&typeof o[k]==='string')localStorage.setItem(k,o[k]);location.reload()}catch(e){alert('Invalid save code')}};

/* settings panel */
const LV=['Easy','Normal','Hard'];
function cfgUi(){
 $('cm').value=cfg.mus;$('cs').value=cfg.sfx;$('cz').value=cfg.pad;
 $('cv').textContent='Vibration: '+(cfg.vib?'On':'Off');
 $('cl').textContent='Left-handed: '+(cfg.left?'On':'Off');
 $('cd').textContent='Bots: '+LV[cfg.diff];
 document.body.classList.toggle('lh',!!cfg.left);
 $('touch').style.setProperty('--ps',cfg.pad);
}
try{
 $('cm').oninput=e=>{cfg.mus=+e.target.value;saveCfg();if(!mt&&state==='play')music(true)};
 $('cs').oninput=e=>{cfg.sfx=+e.target.value;saveCfg()};
 $('cz').oninput=e=>{cfg.pad=+e.target.value;saveCfg();cfgUi()};
 $('cv').onclick=()=>{cfg.vib=cfg.vib?0:1;saveCfg();cfgUi()};
 $('cl').onclick=()=>{cfg.left=cfg.left?0:1;saveCfg();cfgUi()};
 $('cd').onclick=()=>{cfg.diff=(cfg.diff+1)%3;saveCfg();cfgUi()};
 cfgUi();
}catch(e){}

/* home, shop, help */
function updHome(){$('hs').textContent='🪙 '+coins+'    🔥 Day streak: '+streak+(offReady?'    ✅ Offline ready':'');$('hlb').textContent=lbText()}
function goHome(){state='home';ov.hidden=true;$('pn').hidden=true;$('home').hidden=false;music(false);updHome()}
function showPn(t){$('pt').textContent=t;$('home').hidden=true;$('pn').hidden=false}
function openShop(){
 const b=$('pb');b.innerHTML='';$('cfp').hidden=true;
 CHARS.forEach(([cname,c],i)=>{const o=own.includes(i),el=document.createElement('button');el.className='sec sk'+(i===skin?' sel':'');
  el.innerHTML='<i style="background:'+c+'"></i> '+cname+' — '+(o?(i===skin?'Selected':'Use'):'Buy  🪙 '+PRICE[i]);
  el.onclick=()=>{if(o)skin=i;else if(coins>=PRICE[i]){coins-=PRICE[i];own.push(i);skin=i}else{el.textContent='Not enough coins';return}saveEco();init();openShop()};
  b.appendChild(el)});
 showPn('Shop  🪙 '+coins);
}
$('hp').onclick=()=>{$('home').hidden=true;state='menu';buildStg();buildSkn();showOv('Bomber Arena',desc(),'Play',false)};
$('hsh').onclick=openShop;
$('hst').onclick=()=>{$('pb').innerHTML='';$('cfp').hidden=false;cfgUi();showPn('Settings')};
$('hhp').onclick=()=>{$('cfp').hidden=true;$('pb').innerHTML='<p><b>1 Player:</b> Move with arrows or WASD, bomb with Space/B. Blow up bricks, collect power-ups, beat all bots, then enter the EXIT before the arena shrinks.</p><p><b>16 Stages & Boss:</b> Every stage has a new theme & layout. Stage 16 features the Boss Champion!</p><p><b>2 Players (PC):</b> Enable "2 Players" on Home. P1: WASD + Space. P2: Arrow keys + Enter.</p><p><b>2 Players (Phone):</b> P1 pad at the bottom, P2 pad at the top.</p><p><b>Camera:</b> Tap 📷 in the top bar to switch Angled, Top, or Chase 3D view.</p><p><b>Items:</b> <b>B</b> +1 bomb, <b>F</b> +1 fire range, <b>S</b> speed, <b>H</b> shield, <b>K</b> kick bombs.</p>';showPn('How to play')};
$('pback').onclick=()=>{$('pn').hidden=true;$('home').hidden=false;updHome()};

try{const dk=dayKey();let st=JSON.parse(localStorage.getItem('bomber-streak')||'{}');if(st.d!==dk){const y=new Date(Date.now()-864e5),yk=y.getFullYear()*10000+(y.getMonth()+1)*100+y.getDate();st={d:dk,n:st.d===yk?(st.n||0)+1:1};coins+=10*Math.min(st.n,7);saveEco();localStorage.setItem('bomber-streak',JSON.stringify(st))}streak=st.n||1}catch(e){}

/* loop */
let last=performance.now();
function loop(now){
 const dt=Math.min(.05,(now-last)/1000);last=now;
 try{
  an+=dt;
  pollPad();
  if(state==='play')update(dt);
  else if(state==='over'){flames=flames.filter(f=>(f.t-=dt)>0)}
  if(state!=='pause')fx(dt);
  draw();setHud();
 }catch(e){if(!loop.er){loop.er=1;window.__err&&window.__err(e.message+' | '+String(e.stack||'').split('\n')[1])}}
 requestAnimationFrame(loop);
}
init();buildStg();buildSkn();$('os').textContent=desc();$('lb').textContent=lbText();resize();goHome();
window.G3={get chars(){return CHARS.map(c=>c[0])},get grid(){return grid},get items(){return items},get bombs(){return bombs},get flames(){return flames},get ps(){return ps},get door(){return door},get thI(){return thI},get lvl(){return lvl},get an(){return an},get skin(){return skin},get shake(){return shake},TH,W,H,DIRS};
requestAnimationFrame(loop);
if(typeof ResizeObserver!=='undefined')new ResizeObserver(resize).observe(stage);
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{offReady=true;if(state==='home')updHome()}).catch(()=>{});
flushQ();
onlineTop();
const qs=location.search||'';if(/mode=daily/.test(qs))setTimeout(()=>$('dl').click(),300);else if(/mode=coop/.test(qs))setTimeout(()=>$('p2').click(),300);
})();
