import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {defaultMatch,neutral,dist,Fighter} from '../src/sim/core'
import {Field,GATE,FUSE,KEEP,LADDERS,STAIRS} from '../src/sim/field'
import {road,roadX,roadY,roadScale,upper} from '../src/sim/roads'
import {chart} from '../src/ui/map'

test('the survey, player chart, ladders and two slopes agree on handedness',()=>{
 assert.deepEqual(LADDERS,[42,26,3,-12,22]);assert.deepEqual(STAIRS,[37,-10])
 assert.deepEqual(GATE,{x:-27,z:3.8});assert.deepEqual(FUSE,{x:13,z:3.9})
 assert.ok(KEEP.x<0&&chart(KEEP.x,KEEP.z).y>chart(GATE.x,GATE.z).y)
 assert.ok(chart(GATE.x,GATE.z).x<chart(FUSE.x,FUSE.z).x)
 assert.ok(roadX(37)-roadX(5)>17.99&&roadX(21)<-20&&roadX(37)<0)
 assert.equal(roadY(5),8);assert.equal(roadY(37),0)
 const f=new Field()
 for(let x=-19;x<=0;x+=.125){
   const p=upper(x)
   assert.ok(f.walkable(p.x,p.z)&&Math.abs(f.height(x,p.z)+8*x/19)<.001)
 }
})
test('continuous descent and ascent pass the ram, bend and foot in five files',()=>{
 const f=new Field(),u=new Fighter(1,'warden','ward')
 for(const lane of [-1.73,-.44,.87,2.18,3.49])for(const sign of [1,-1]){
   let z=sign===1?3.8:39.8
   u.place(road(z,lane).x,f.height(road(z,lane).x,z),z,0)
   for(let j=1;j<=360;j++){
     z+=.1*sign
     const q=road(z,lane)
     assert.ok(f.walkable(q.x,q.z),JSON.stringify(q))
     f.move(u,q.x-u.x,q.z-u.z)
     assert.ok(dist(u,q)<.001&&Math.abs(roadY(z)-u.y)<.001)
     if(z>9&&z<37){
       assert.ok(roadX(z)>roadX(z-.05)&&roadY(z)<roadY(z-.05))
       const tangent=(roadX(z+.05)-roadX(z-.05))/.1
       assert.ok(8.7*roadScale(z)/Math.hypot(tangent,1)>7.5)
     }
   }
 }
})
test('a closed gate diverts to the postern, breaking the wall opens a separate low route',()=>{
 const f=new Field(),a=road(9),b={x:-27,z:-8}
 f.rebuild();assert.equal(f.clear(a,b),false)
 const court={x:13,z:-12},field={x:13,z:9}
 assert.ok(f.pathLength(field,court,'ash')>100)
 assert.deepEqual(f.next(a,b,'ash'),{x:-24,z:3})
 f.broken=true;f.rebuild()
 const via=f.pathLength(a,b,'ash')
 assert.ok(via>19&&via<21)
 assert.ok(f.pathLength({x:13,z:9},{x:13,z:-12},'ash')<22)
 f.open=true;f.rebuild();assert.ok(f.pathLength(a,b,'ash')<18)
})
test('the four west carriers clear the outside coping for their entire approach',()=>{
 const b=new Battle({...defaultMatch,side:'ash',seed:137},'wall'),l=b.field.ladders[3]
 const team=b.units.filter(u=>u.crewSlot>=0&&u.lane===3)
 assert.equal(team.length,4)
 let ticks=0
 while(!l.locked&&b.time<17){
   b.step(neutral(Math.PI))
   for(const u of team)if(u.crewSlot>=0){
     assert.ok(u.x>roadX(u.z)+5.82*roadScale(u.z),u.x+'/'+u.z)
     assert.equal(b.field.height(u.x,u.z),0)
     assert.ok(b.field.walkable(u.x,u.z))
     ticks++
   }
 }
 assert.ok(ticks>800&&l.locked)
})
test('a soldier approaching the middle of a parapet cannot slide off a raised rail',()=>{
 const f=new Field()
 for(const sign of [-1,1]){
   const u=new Fighter(1,'warden','ward')
   u.place(roadX(19),roadY(19),19,0)
   f.move(u,sign*14,0)
   assert.equal(u.y,roadY(19));assert.ok(Math.abs(roadX(19)-u.x)<4.6*roadScale(19))
 }
})
