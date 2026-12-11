import {STAGES,WORLDS} from '../js/config.js';
import {buildStage,validateLayout} from '../js/stages.js';
let bad=0;
STAGES.forEach((d,i)=>{
  for(const salt of [0,1,2,3,17]){
    const L=buildStage(d,salt);const p=validateLayout(d,L);
    if(p.length){bad++;console.log('STAGE',i+1,d.name,'salt',salt,p.join('; '))}
  }
  const L=buildStage(d,0);const g={};L.gim.flat().filter(Boolean).forEach(o=>g[o.t]=(g[o.t]||0)+1);
  console.log(String(i+1).padStart(2),d.name.padEnd(16),`${L.w}x${L.h}`,d.shape.padEnd(6),'bricks',String(L.bricks).padStart(3),'gim',JSON.stringify(g),L.door?'door':'', L.core?'core':'',L.coinCells.length?'coins'+L.coinCells.length:'');
});
console.log('BAD',bad);
