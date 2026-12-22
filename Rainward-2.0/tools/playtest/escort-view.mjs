/**
 * Test a forward guard immediately after F, as in the recorded Isengard patrol.
 * Same input, same soldiers. Only the instant of joining the runner changes.
 *   node --import tsx tools/playtest/escort-view.mjs [--release]
 */
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Battle} from '../../src/sim/battle.ts'
import {defaultMatch,neutral,at,face,dist,turn} from '../../src/sim/core.ts'
import {besideCourier} from '../../src/sim/combat.ts'
import {round,pct} from './harness.mjs'
const release=process.argv.includes('--release')
const choices={
 original:{dx:null,dz:3,lead:0},
 lead:{dx:null,dz:3,lead:9},
 inside:{dx:1.84,dz:1.69,lead:11},
 parallel:{dx:1.84,dz:1.69,lead:Infinity},
 ...(release?{release:{}}:{})
}
function trial(name,seed,kit,when){
 const role=kit==='vark'?kit:'raider',assault=kit==='vark'?'raider':kit
 const b=new Battle({...defaultMatch,length:'slice',side:'ash',seed,assault},'fuse',role)
 const p=b.player
 assert.equal(p.x,-10)
 assert.equal(p.z,66)
 for(let i=0;i<when;i++)b.step(neutral(b.faceYaw,b.facePitch))
 const c=b.d.courier
 assert.ok(b.rallyAvailable&&c?.alive&&b.d.ignition<0)
 const {dx,dz,lead}=choices[name]
 if(name!=='release'){
   b.spawnPoint=()=>at(dx===null?-10:c.x+dx,Math.max(9,c.z+dz))
   const deploy=b.deployPlayer.bind(b)
   b.deployPlayer=(where,role)=>{
     deploy(where,role)
     b.faceYaw=p.yaw=p.oldYaw=Number.isFinite(lead)?face(p,at(c.x,c.z-lead)):Math.PI
   }
 }
 const mark=b.respawned
 b.step({...neutral(b.faceYaw,b.facePitch),secondary:true})
 assert.equal(b.respawned,mark+1)
 const yaw=b.faceYaw,HP=c.hp
 const start=dist(p,c)
 let guard=0,frames=0,worst=0,last=0
 for(let i=0;i<84&&b.d.ignition<0;i++){
   b.step({...neutral(b.faceYaw,b.facePitch),forward:i<3?0:1,block:i>=3})
   if(i<3)continue
   if(besideCourier(b)&&p.guard)guard++
   frames++
   last=dist(p,c)
   worst=Math.max(worst,last)
 }
 const angle=turn(yaw,face(p,c))
 // Horizontal bearing from the standard boom, ignoring any wall compression.
 const lateral=last*Math.sin(angle)-.64,forward=3.45+last*Math.cos(angle)
 return {seed,kit,when,start:round(start),heading:round(turn(Math.PI,yaw)*180/Math.PI),frames,guard,last:round(last),
   worst:round(worst),offAxis:round(Math.abs(Math.atan2(lateral,forward))*180/Math.PI),hpLost:HP-c.hp}
}
const all={}
for(const name of Object.keys(choices)){
 const rows=[]
 for(const seed of [137,7,42])for(const kit of ['raider','pikeman','climber','vark'])for(const when of [1,44,100,210]){
   rows.push(trial(name,seed,kit,when))
 }
 const sum=k=>rows.reduce((a,b)=>a+b[k],0),average=k=>round(sum(k)/rows.length)
 const summary={cases:rows.length,eligiblePct:pct(sum('guard'),sum('frames')),averageFinalMetres:average('last'),
  below4mAtEnd:rows.filter(r=>r.last<4).length,meanAbsAngle:average('offAxis'),over45:rows.filter(r=>r.offAxis>45).length,averageLostHP:average('hpLost')}
 all[name]={summary,rows}
 console.log(name,summary)
}
const method='Seeded slice, Isengard, chapter 3. F after 1, 44, 100 or 210 ticks. Release after 0.1 s, hold W and K together 2.7 s. Angle approximates the standard boom, measured to the bearer at the end. Guard eligibility is a living courier on the same ground within 4 m with guard up, before checking the direction of each attack. Earlier deaths shorten the sample. No camera steering. This isolates entry, not the whole escort.'
if(release)assert.deepEqual(all.release,all.inside)
mkdirSync('reports/studies',{recursive:true})
writeFileSync('reports/studies/escort-view.json',JSON.stringify({method,choices,all},(k,x)=>x===Infinity?'straight':x,2)+'\n')

