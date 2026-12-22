import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {STEP,at,defaultMatch,dist,type Pt} from '../src/sim/core'
import {road} from '../src/sim/roads'
import {GATE} from '../src/sim/field'

test('both shoulders of the causeway lead around to its foot from below',()=>{
 const b=new Battle({...defaultMatch,side:'ash',seed:137},'wall')
 const f=b.field,p=b.player
 for(const offset of [-6.08,-6.54,6.08,6.54])for(const z of [30.24,31.46,32.14,33.9,34.37]){
   const x=road(z,offset).x
   b.place(p,x,z)
   let far=z
   for(let tick=0;tick<710&&dist(p,GATE)>.75;tick++){
     const q=f.next(p,GATE,p.side),d=Math.max(dist(p,q),.01)
     f.move(p,(q.x-p.x)/d*.095,(q.z-p.z)/d*.095)
     assert.ok(f.walkable(p.x,p.z))
     far=Math.max(far,p.z)
   }
   assert.ok(far>34.35&&dist(p,GATE)<.8,'from '+x+','+z+' got stuck at '+p.x+','+p.z)
 }
})

test('after the wall falls AI companies can reach the keep even with all five ladders up',()=>{
 const b=new Battle({...defaultMatch,side:'ash',seed:137},'retreat')
 b.units.length=1
 const u=b.create('raider',-12,5)
 b.place(b.player,-16,45)
 const f=b.field
 for(const l of f.ladders)l.locked=true
 f.invalidate(true)
 b.crowd.prepare()
 const cases:[number,number,Pt][]=[[-12.11,4.81,at(-27,-13)],[-12.84,5.41,at(-19,-29)],[-11.61,4.58,at(-26,-6)],[-12.41,3.26,at(-28,-23)]]
 for(const [x,z,target] of cases){
   b.place(u,x,z)
   b.crowd.destination=()=>target
   for(let tick=0;tick<1800&&dist(u,target)>1.15;tick++){
     b.crowd.run(u,STEP)
     assert.ok(!u.link)
   }
   assert.ok(dist(u,target)<1.15,'from '+x+','+z+' stopped at '+u.x+','+u.z)
 }
 // An individual attacker can choose the ladder after the breach.
 const foot=f.ladders[3].foot
 assert.deepEqual(f.next(foot,at(-12,-2),'ash'),foot)
})
