/**
 * Compare two formations on the actual high court. One rear company
 * must let nine guards get to the horn. Keeps the collision and navigation
 * code but removes other attackers, casualties, objectives and respawns.
 * node --import tsx tools/playtest/keep.mjs
 */
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {Battle} from '../../src/sim/battle.ts'
import {KEEP} from '../../src/sim/field.ts'
import {STEP,defaultMatch,dist,at} from '../../src/sim/core.ts'
import {guardPost} from '../../src/sim/reserves.ts'
import {round,pct} from './harness.mjs'
function run(seed,files,size,nearby){
 const b=new Battle({...defaultMatch,seed},'retreat')
 b.units.length=1
 b.place(b.player,nearby?33:-14,nearby?-21:-8)
 const f=b.field,actors=[],guards=[]
 // Reserve IDs end in 7, 8 or 9. Keep the other positions unoccupied.
 for(let j=1;actors.length<size;j++){
   const u=b.create('warden',22.5+(j%5)*1.25,-6.9-1.46*(Math.floor(j/5)%8))
   if(j%10<7){u.hp=0;continue}
   b.place(u,22.5+(actors.length%5)*1.25,-5.9-1.43*Math.floor(actors.length/5))
   actors.push(u)
 }
 b.crowd.destination=u=>u.company==='refuge'||!files?KEEP:guardPost(u)
 const samples=[]
 const last=new Map()
 let stalled=0,overlaps=0,maxPack=0,inside=0,moving=0
 for(let tick=1;tick<=30*30;tick++){
   if(tick===300)for(let j=0;j<9;j++)guards.push(b.create('warden',19.2+(j%3)*.95,-30.4+Math.floor(j/3)*1.18,'refuge'))
   b.time=tick*STEP;b.tick=tick
   b.crowd.prepare()
   for(const u of [...actors,...guards])if(u.alive){
     u.timeAlive+=STEP
     if(u.active)b.crowd.run(u,STEP)
     else if((tick+u.id)%3===0)b.crowd.run(u,STEP*3)
     assert.ok(f.walkable(u.x,u.z))
   }
   if(tick%30===0){
     let pack=0
     for(const u of actors){
       const prev=last.get(u.id)
       if(dist(u,KEEP)<2.5)pack++
       if(tick>=360){
         inside++
         if(Math.hypot(u.intent.x,u.intent.z)>.6){
           moving++;if(prev&&dist(u,prev)<.12)stalled++
         }
         if(actors.some(v=>u.id!==v.id&&dist(u,v)<.63))overlaps++
       }
       last.set(u.id,at(u.x,u.z))
     }
     maxPack=Math.max(maxPack,pack)
     samples.push({second:tick/30,pack,safe:b.d.saved})
   }
 }
 return {seed,size,files,nearby,saved:b.d.saved,allSafeAt:samples.find(s=>s.safe===9)?.second??null,
   maxWithin2p5m:maxPack,samples:inside,moving,stalled,overlaps,stalledPct:pct(stalled,inside),overlapPct:pct(overlaps,inside),
   end:actors.map(u=>[round(u.x),round(u.z)])}
}
const trials=[]
for(const size of [18,27,40])for(const seed of [137,7,42])for(const files of [false,true])for(const near of [true,false])trials.push(run(seed,files,size,near))
const results=[]
for(const size of [18,27,40])for(const files of [false,true]){
 const rows=trials.filter(t=>t.size===size&&t.files===files)
 const mean=k=>round(rows.reduce((s,t)=>s+t[k],0)/rows.length)
 results.push({size,files,safe:mean('saved'),peak:mean('maxWithin2p5m'),moving:pct(mean('moving'),mean('samples')),stall:mean('stalledPct'),overlap:mean('overlapPct')})
}
console.table(results)
writeFileSync('reports/studies/keep.json',JSON.stringify({method:'30 s on a clear high court. Seeded friendlies only, with the player both nearby and far, to include both update rates. Incoming nine run to the horn after 10 s. Peak counts those within 2.5 m of it. Sampled each second from 12 s for motion under .12 m while pushing forward and overlaps closer than .63 m. The campaign test uses a stricter four-second stall definition.',results,trials},null,2)+'\n')
