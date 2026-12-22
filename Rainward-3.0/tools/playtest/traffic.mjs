/**
 * Count journeys by actual bodies. Respawns, deploys, teleports, ladders,
 * and broken tracks cannot produce a crossing. No orders or AI are overridden.
 * node --import tsx tools/playtest/traffic.mjs [ward|ash] [fuse] [short] [137]
 */
import {Battle} from '../../src/sim/battle.ts'
import {Replay} from '../../src/sim/replay.ts'
import {defaultMatch,dist,STEP} from '../../src/sim/core.ts'
import {onRoad,roadScale,roadX} from '../../src/sim/roads.ts'
import {mkdirSync,writeFileSync} from 'node:fs'
const [side='ash',start='breach',length='short',seed='137',until='dawn']=process.argv.slice(2)
const b=new Battle({...defaultMatch,side,mode:'chronicle',density:1,length,seed:+seed},start)
const r=new Replay('match'),tracks=new Map(),events=[],timeline=[],rollup={},stalls=[],packs={},level={}
let last='',peak=0,stopped=0,samples=0
// Follow up every three-second pause until a metre of travel, death, or
// redeployment. A defender engaging a target is distinct from a deadlock.
const waiting=[],resolved=[]
function followUp(final=false){
 for(let i=waiting.length-1;i>=0;i--){
   const f=waiting[i],u=f.u,delta=dist(u,f)
   if(u.action!=='idle'||u.stun>0)f.interrupted=true
   let result=!u.alive?'casualty':u.timeAlive<f.life||dist(u,f.last)>1.45?'redeployed':
     delta>=1?'moved':final?'pending':null
   if(result){
     const t=(b.tick-f.tick)/30
     resolved.push({at:stalls[f.index][0],id:u.id,index:f.index,task:stalls[f.index][1],result,
       extra:+t.toFixed(3),interrupted:f.interrupted,nearGoal:f.nearGoal,nearby:f.nearby})
     waiting.splice(i,1)
   }else f.last={x:u.x,z:u.z}
 }
}
function watch(){
  followUp()
  const p=b.phase,stamp=p+' / '+b.d.index+' / '+b.d.order?.task
  if(last!==stamp){
    timeline.push({t:+b.time.toFixed(2),order:stamp,broken:b.field.broken,open:b.field.open})
    last=stamp
  }
  let packed=0
  for(const u of b.units){
    if(u.player)continue
    if(!u.alive||u.flight||u.link){tracks.delete(u.id);continue}
    const z=u.z,x=u.x,gap=b.field.broken&&Math.abs(x-13)<5.5&&z>=-8&&z<=7&&u.y<.7
    const ramp=onRoad(x,z,.32)
    if(!gap&&!ramp){tracks.delete(u.id);continue}
    const road=gap?'gap':'ramp',low=gap?-5.6:8,high=gap?4.2:33
    let t=tracks.get(u.id)
    if(!t||t.road!==road||t.life>u.timeAlive||dist(t,u)>1.45){
      t={x,z,road,life:u.timeAlive,from:0,loc:{x,z},still:0,moving:false}
      tracks.set(u.id,t)
    }
    const end=z<=low?-1:z>=high?1:0
    if(!end){
      if(gap&&Math.abs(z)<3.2)packed++
      if(u.action==='idle'&&u.stun===0&&Math.hypot(u.intent.x,u.intent.z)>.4&&dist(u,t.loc)<.5){
        t.still+=STEP
        if(t.still>3&&t.still-STEP<=3){
          stopped++
          const g=b.crowd.destination(u),wall=gap?x-13:(x-roadX(z))/roadScale(z)
          const key=stamp+' '+u.side+' '+road
          level[key]=(level[key]||0)+1
          waiting.push({u,x,z,tick:b.tick,life:u.timeAlive,last:{x,z},index:stalls.length,
            interrupted:false,nearGoal:dist(u,g)<1.25,nearby:b.units.filter(v=>v!==u&&v.alive&&Math.abs(v.y-u.y)<1&&dist(u,v)<2.45).length})
          stalls.push([+b.time.toFixed(2),key,u.id,u.company,+x.toFixed(2),+z.toFixed(2),+wall.toFixed(2),+g.x.toFixed(2),+g.z.toFixed(2),+u.intent.x.toFixed(2),+u.intent.z.toFixed(2)])
        }
      }else {t.still=0;t.loc={x,z}}
      samples++
    }
    if(end&&t.from!==end){
      if(t.from&&t.lane!=null){
        const direction=end>0?(gap?'out':'down'):(gap?'in':'up')
        const key=[p,road,direction,u.side].join(' ')
        rollup[key]=(rollup[key]||0)+1
        events.push({t:+b.time.toFixed(2),id:u.id,company:u.company,key,from:t.began,
         broken:b.field.broken,open:b.field.open,lane:t.lane,mounted:u.mounted})
      }
      t.from=end;t.began=+b.time.toFixed(2);t.lane=null
    }
    if(Math.abs(z-(low+high)*.5)<.6)t.lane=+(gap?x-13:(x-roadX(z))/roadScale(z)).toFixed(2)
    t.x=x;t.z=z;t.life=u.timeAlive
  }
  peak=Math.max(packed,peak)
  if(packed)packs[stamp]=Math.max(packs[stamp]||0,packed)
}
while(!b.d.result&&b.phase!==until&&b.time<2000){
  b.step(r.command(b))
  watch()
}
followUp(true)
const summary={side,start,length,seed:+seed,end:b.phase,t:+b.time.toFixed(2),peakInGap:peak,stopped3s:stopped,samples,rollup}
console.log(JSON.stringify(summary,null,1))
mkdirSync('reports/routes',{recursive:true})
writeFileSync('reports/routes/'+[side,start,length,seed].join('-')+'.json',JSON.stringify({...summary,timeline,level,packs,stalls,resolved,events},null,1)+'\n')
