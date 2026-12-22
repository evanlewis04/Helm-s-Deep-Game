import {Battle} from '../src/sim/battle'
import {defaultMatch,type Duration,type Side,type Mode,type Phase} from '../src/sim/core'
import {Replay} from '../src/sim/replay'
const [side='ward',length='slice',mode='chronicle',phase='rain',seed='137',secs='2400',density='1']=process.argv.slice(2)
const b=new Battle({...defaultMatch,length:length as Duration,side:side as Side,mode:mode as Mode,seed:+seed,density:+density},phase as Phase)
const ai=new Replay()
let prev='',high=0,climbed=new Set<number>(),cross=new Set<number>(),riders=false
const start=performance.now()
for(let n=0;n<30*+secs&&!b.d.result;n++){
 const input=ai.command(b);b.step(input)
 const p=b.player,d=b.d,cur=b.phase+d.index
 if(prev!==cur){
  console.log(n/30|0,cur,d.objective().tag,Math.round(p.x),Math.round(p.z),p.role,Math.round(b.renown),b.kills,b.deaths,d.last??'-',b.crowd.full,d.gateHP)
  prev=cur
 }
 high=Math.max(b.crowd.full,high)
 for(const u of b.units){
   if(u.link&&u.link.value>.95)climbed.add(u.id)
   if(u.side==='ash'&&u.z<=-4&&u.y<1&&Math.abs(u.x+13)<4.8)cross.add(u.id)
 }
 if(p.mounted)riders=true
}
console.log(b.state(),{peak:high,climbers:climbed.size,crossed:cross.size,riders,ms:performance.now()-start})

