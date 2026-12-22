import {Battle} from '../src/sim/battle'
import {neutral,defaultMatch,dist,sq,STEP,type Side,type Phase,type Duration} from '../src/sim/core'
import {Replay} from '../src/sim/replay'
const [side='ward',phase='rain',start='100',end='165',kind='match',duration='short',seed='137']=process.argv.slice(2)
const b=new Battle({...defaultMatch,side:side as Side,length:duration as Duration,seed:+seed},phase as Phase)
const ai=new Replay()
const describe=(u:typeof b.player)=>[u.id,u.company,Math.round(u.x),Math.round(u.y),Math.round(u.z),u.action,u.target,[+u.intent.x.toFixed(1),+u.intent.z.toFixed(1)],[u.goal.x,u.goal.z]]
for(let n=0;n<+end*30&&!b.d.result;n++){
 b.step(kind==='idle'?neutral():ai.command(b))
 if(b.time<+start||n%150)continue
 const p=b.player,q=b.d.objective()
 const roll=(side:Side)=>{
  const all=b.units.filter(u=>u.alive&&u.side===side)
  const by=(f:(u:typeof p)=>boolean)=>all.filter(f).length
  return [all.length,by(u=>u.link!==null),by(u=>u.z<3&&u.y===8),by(u=>u.z>=3),by(u=>u.z<3&&u.y<2),by(u=>sq(u,q)<65),by(u=>u.action==='swing'),by(u=>u.target===0)]
 }
 console.log([Math.floor(b.time),b.phase,b.d.index,[+p.x.toFixed(1),+p.z.toFixed(1)],Math.round(p.hp),b.kills,b.deaths,roll('ward'),roll('ash')].map(z=>JSON.stringify(z)).join(' '))
 if(n%600===0){
  const ash=b.units.filter(u=>u.alive&&u.side==='ash'&&u.company==='line').sort((a,v)=>sq(a,q)-sq(v,q))
  console.log('Nearest',JSON.stringify(ash.slice(0,3).map(describe)))
  console.log('Average',JSON.stringify(ash.slice(ash.length/2,ash.length/2+3).map(describe)))
 }
}

