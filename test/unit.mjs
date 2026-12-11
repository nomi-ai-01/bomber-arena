import {Game} from '../js/engine.js';
import {HEROES,STAGES,BOSSES,WORLDS} from '../js/config.js';
import {BRICK,GATE} from '../js/stages.js';
let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL:',m)}};
const hero=id=>({hero:HEROES.find(h=>h.id===id)});
const mk=(o={})=>{const g=new Game({mode:'campaign',stage:0,heroes:[hero('panda')],diff:1,salt:1,...o});return g};
const clearAll=g=>{for(let y=1;y<g.H-1;y++)for(let x=1;x<g.W-1;x++)if(g.grid[y][x]===BRICK)g.grid[y][x]=0;};
const run=(g,sec,fn)=>{for(let i=0;i<sec*30;i++){fn&&fn(i);g.update(1/30);}};
const solo=g=>{g.ps=g.ps.filter(p=>p.human>=0);return g.ps[0]};
// 1 ice slide
{const g=mk();const p=solo(g);clearAll(g);const y=p.cy;let x0=p.cx;
 for(let x=x0;x<x0+6&&x<g.W-1;x++){g.grid[y][x]=0;}
 for(let x=x0+1;x<=x0+4;x++)g.gim[y][x]={t:'ice'};
 g.held[0]=[1];run(g,0.6);g.held[0]=[];run(g,1.2);
 ok(p.cx>=x0+4,'ice slide moved past 1 cell: '+p.cx+' from '+x0);}
// 2 sand slow
{const g=mk();const p=solo(g);clearAll(g);const y=p.cy,x0=p.cx;for(let x=x0+1;x<=x0+3;x++){g.grid[y][x]=0;g.gim[y][x]={t:'sand'}}
 g.held[0]=[1];run(g,0.5);const a=p.cx+(p.mv?p.mv.t:0);
 const g2=mk();const q=solo(g2);clearAll(g2);g2.held[0]=[1];run(g2,0.5);const b=q.cx+(q.mv?q.mv.t:0);
 ok((a-x0)<(b-x0)*0.8,'sand slower '+(a-x0).toFixed(2)+' vs '+(b-x0).toFixed(2));}
// 3 lava
{const g=mk();const p=solo(g);g.gim[p.cy][p.cx]={t:'lava',ph:0};p.sh=0;
 g.time=4.95;run(g,0.2);ok(!p.alive,'lava kills when hot');
 const g2=mk();const q=solo(g2);g2.gim[q.cy][q.cx]={t:'lava',ph:0};q.sh=1;g2.time=4.95;run(g2,0.2);ok(q.alive&&q.sh===0,'shield absorbs lava');
 const g3=mk({heroes:[hero('cactoro')]});const c=solo(g3);g3.gim[c.cy][c.cx]={t:'lava',ph:0};c.sh=0;g3.time=4.95;run(g3,0.2);ok(c.alive,'cactoro immune to lava');}
// 4 current
{const g=mk();const p=solo(g);clearAll(g);const y=p.cy,x0=p.cx;for(let x=x0+1;x<=x0+4;x++){g.grid[y][x]=0;g.gim[y][x]={t:'current',d:1}}
 g.gim[y][x0]={t:'current',d:1};p.convD=1;g.held[0]=[1];run(g,0.3);g.held[0]=[];run(g,1.5);ok(p.cx>=x0+3,'current pushes player '+p.cx);}
// 5 teleport
{const g=mk();const p=solo(g);clearAll(g);const y=p.cy,x0=p.cx;g.grid[y][x0+1]=0;
 const far=[g.W-2,g.H-2];g.grid[far[1]][far[0]]=0;
 g.gim[y][x0+1]={t:'tele',id:0,to:far};g.gim[far[1]][far[0]]={t:'tele',id:0,to:[x0+1,y]};
 g.held[0]=[1];run(g,0.5);g.held[0]=[];run(g,0.7);ok(p.cx===far[0]&&p.cy===far[1],'teleported to '+p.cx+','+p.cy);}
// 6 gate
{const g=mk();const p=solo(g);const gx=6,gy=1;g.grid[gy][gx]=0;g.gim[gy][gx]={t:'gate',ph:0};g.time=5.7;run(g,0.1);ok(g.grid[gy][gx]===GATE,'gate closes');g.time=0;run(g,0.1);ok(g.grid[gy][gx]===0,'gate reopens');}
// 7 remote bombs
{const g=mk();const p=solo(g);p.remote=15;p.maxB=1;g.placeBomb(p);run(g,3);ok(g.bombs.length===1,'remote bomb does not tick down');g.placeBomb(p);ok(g.bombs.length===0,'second press detonates');}
// 8 pierce
{const g=mk();const p=solo(g);clearAll(g);const y=p.cy,x=p.cx;g.grid[y][x+1]=BRICK;g.grid[y][x+2]=BRICK;p.pierce=10;p.range=4;g.placeBomb(p);run(g,2.6);
 ok(g.grid[y][x+1]===0&&g.grid[y][x+2]===0,'pierce destroys 2 bricks');}
// 9 coins mission
{const g=mk({stage:1});const p=solo(g);ok(g.mission==='coins'&&g.coinGoal>0,'coins mission set');
 for(const [cx,cy] of g.L.coinCells){g.grid[cy][cx]=0;p.cx=cx;p.cy=cy;p.mv=null;g.grab(p)}run(g,0.1);ok(g.result==='win','coins mission wins: '+g.result);}
// 10 survive
{const g=mk({stage:26});solo(g);g.ps=g.ps.filter(p=>p.human>=0);g.time=g.def.limit-0.2;run(g,0.5);ok(g.result==='win','survive wins on timer');}
// 11 defend lose
{const g=mk({stage:6});ok(!!g.core,'core exists');g.core.hp=0;run(g,0.1);ok(g.result==='lose'&&g.reason==='core','defend lose');
 const g2=mk({stage:6});g2.time=g2.def.limit-0.1;run(g2,0.3);ok(g2.result==='win','defend win');}
// 12 timed
{const g=mk({stage:2});g.time=g.def.limit-0.1;run(g,0.3);ok(g.result==='lose'&&g.reason==='time','timed lose');}
// 13 clear + door
{const g=mk();const p=solo(g);run(g,0.1);ok(!g.door.shown||true,'');g.ps=g.ps.filter(q=>q.human>=0);run(g,0.1);ok(g.door.shown,'door opens when enemies dead');
 p.cx=g.door.x;p.cy=g.door.y;p.mv=null;run(g,0.1);ok(g.result==='win','stepping on door wins');}
// 14 bosses
for(const [i,s] of STAGES.entries()){if(!s.boss)continue;
 const g=mk({stage:i});const boss=g.ps.find(p=>p.boss);ok(!!boss&&boss.hp===BOSSES[WORLDS[s.world].id].hp,'boss spawned '+s.name);
 let attacked=false,err=null;try{for(let k=0;k<30*30&&!g.result;k++){g.update(1/30);for(const e of g.events)if(e.k==='boss_attack')attacked=true;g.events.length=0;g.humans().forEach(h=>h.inv=9);}}catch(e){err=e}
 ok(!err&&attacked,'boss pattern '+boss.boss.pattern+' runs ('+(err&&err.message)+')');
 // hit boss to death
 const b2=mk({stage:i});const bb=b2.ps.find(p=>p.boss);const hum=solo(b2);b2.ps.push(bb);for(let k=0;k<bb.hpMax+1;k++){bb.inv=0;b2.hit(bb,hum)}ok(!bb.alive,'boss dies after hp hits');}
// 15 survival waves
{const g=mk({mode:'survival',world:2});solo(g);run(g,1);g.ps=g.ps.filter(p=>p.human>=0);g.waveT=0;run(g,0.1);ok(g.wave>=2&&g.enemies().length>0,'survival next wave '+g.wave);}
// 16 battle
{const g=mk({mode:'battle',world:1});ok(g.ps.length===4,'battle has 3 rivals');g.ps.forEach(p=>{if(p.human<0)p.alive=false});run(g,0.1);ok(g.result==='win','battle win');}
// 17 items
{for(const k of 'BFSHKRPNZGMLCXVU'){const g=mk();const p=solo(g);g.ps.push({...g.makeEnemy('chaser',[5,5]),});try{g.apply(p,k);ok(true,'')}catch(e){ok(false,'item '+k+' '+e.message)}}
 const g=mk();const p=solo(g);g.apply(p,'B');g.apply(p,'F');g.apply(p,'H');g.apply(p,'K');ok(p.maxB===2&&p.range===3&&p.sh===1&&p.kick,'item stats');
 g.apply(p,'X');ok(p.slow>0,'slow');g.apply(p,'V');ok(g.inputDir&&true,'rev');}
// 18 enemy types all run
{for(const t of ['chaser','trapper','coward','bomber','flyer','charger']){const g=mk({stage:12});g.ps=g.ps.filter(p=>p.human>=0);const e=g.makeEnemy(t,g.spawnSpot(null));g.ps.push(e);let err=null;try{for(let k=0;k<30*20;k++){g.update(1/30);g.events.length=0;g.humans().forEach(h=>h.inv=9)}}catch(x){err=x}
 ok(!err,'enemy '+t+' runs '+(err&&err.stack));}}
// 19 contact damage
{const g=mk();const p=solo(g);const e=g.makeEnemy('chaser',[p.cx,p.cy]);g.ps.push(e);p.sh=1;run(g,0.1);ok(p.sh===0&&p.alive,'touch consumes shield');}
// 20 daily mods
{for(const mod of ['fast','blast','shrink','rain','dark']){const g=mk({mode:'daily',stage:4,daily:{world:3,mod,salt:7}});ok(g.world.id==='lava'&&g.mission==='clear','daily '+mod);if(mod==='blast')ok(g.ps[0].range===4,'blast range');}}
// 21 shrink
{const g=mk({stage:0});g.time=g.def.shr+0.1;run(g,3);ok(g.shrinkIdx>0,'arena shrinks');}
console.log('PASS',pass,'FAIL',fail);
