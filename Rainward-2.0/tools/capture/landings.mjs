/** Look for a common, reachable moment of sword combat in both releases.
 * A short walk to the hook and a sustained block, no character edits.
 * Optional. Needs the original source in the parent of the 2.0 folder. */
import {Battle as Original} from '../../../src/sim/battle.ts'
import {Battle} from '../../src/sim/battle.ts'
import {defaultMatch,neutral,face,turn} from '../../src/sim/core.ts'
const found=[]
for(const [yaw,n] of [[.38,19],[.18,21],[.34,24],[.53,26],[-.19,25],[0,23],[.72,25],[.21,19]]){
 const pair=[Original,Battle].map(B=>new B({...defaultMatch,side:'ward',length:'short',density:1,seed:137},'wall','warden'))
 for(let i=0;i<480;i++){
   const inputs={...neutral(yaw,.14),forward:i<n?1:0,block:i>=n}
   const points=pair.map(b=>{
     b.step({...inputs})
     const p=b.player,dist=v=>Math.hypot(v.x-p.x,v.y-p.y,v.z-p.z)
     const opponents=b.units.filter(u=>u.side==='ash'&&u.alive&&dist(u)<2.61&&Math.abs(turn(yaw,face(p,u)))<1.12&&!u.link)
     const v=opponents.sort((a,c)=>dist(a)-dist(c))[0]
     if(!p.alive||!v)return null
     const angle=turn(yaw,face(p,v)),facing=turn(v.yaw,face(v,p))
     const faceOffset=Math.abs(.27-angle)
     const score=faceOffset*1.71+Math.abs(facing)+Math.abs(1.63-dist(v))*.45
     return {x:p.x,z:p.z,r:dist(v),role:v.look,score}
   })
   if(points.some(v=>!v))continue
   const gap=Math.hypot(points[0].x-points[1].x,points[0].z-points[1].z)
   const score=points[0].score+points[1].score*1.25+gap*2
   found.push({score,yaw,n,tick:i+1,gap,r:points.map(a=>a.r),who:points[1].role})
 }
}
let best=[]
for(const sample of found.sort((a,b)=>a.score-b.score)){
 if(best.some(e=>e.yaw===sample.yaw&&Math.abs(e.tick-sample.tick)<60))continue
 best.push(sample)
 console.log(sample.yaw,sample.n,sample.tick,sample.gap.toFixed(2),sample.r.map(v=>v.toFixed(2)),sample.who)
 if(best.length>=10)break
}
