import {Game,DIFF} from '../js/engine.js';
import {autopilot} from '../js/ai.js';
import {STAGES,HEROES,NS} from '../js/config.js';
const hero=h=>({hero:HEROES.find(x=>x.id===h)});
function run(cfg,maxT=200){
  const g=new Game(cfg);let n=0;const dt=1/30;
  while(n++<maxT*30){
    for(const p of g.humans()){
      if(!p.mv){const d=autopilot(g,p);g.held[p.human]=d>=0?[d]:[];}
    }
    g.ps.forEach(q=>{if(q.human>=0)q.think=0});
    // drop bombs for autopilot: autopilot calls placeBomb directly via bomber()
    g.update(dt);g.events.length=0;g.held[0]=[];g.held[1]=[];
    for(const p of g.ps){if(!isFinite(p.cx)||!isFinite(p.cy)||(p.mv&&!isFinite(p.mv.t)))throw new Error('NaN pos');}
    if(g.done)break;
  }
  return g;
}
const out={win:0,lose:0,draw:0,none:0};let errs=0;
const t0=Date.now();
for(let i=0;i<NS;i++){
  for(const diff of [1]){
    try{
      const g=run({mode:"campaign",stage:i,heroes:[hero("panda")],diff,salt:i*7+3},300);
      const r=g.result||'none';out[r]++;
      console.log(String(i+1).padStart(2),STAGES[i].name.padEnd(16),STAGES[i].mission.padEnd(8),r.padEnd(5),'t='+g.time.toFixed(0).padStart(3),'score',g.score,'kills',g.kills,'bricks',g.bricksBroken,'coins',g.coinGot);
    }catch(e){errs++;console.log('ERR stage',i+1,e.stack.split('\n').slice(0,4).join(' | '))}
  }
}
for(const mode of ['survival','battle','coop','daily']){
  try{
    const cfg={mode,stage:4,world:3,heroes:[hero('panda'),hero('cat')],diff:1,salt:5,daily:mode==='daily'?{world:2,mod:'rain',salt:3}:null};
    const g=run(cfg,120);console.log(mode.padEnd(9),(g.result||'none').padEnd(5),'t='+g.time.toFixed(0),'wave',g.wave,'score',g.score,'ps',g.ps.length);
  }catch(e){errs++;console.log('ERR mode',mode,e.stack.split('\n').slice(0,4).join(' | '))}
}
console.log(JSON.stringify(out),'errors',errs,'ms',Date.now()-t0);
