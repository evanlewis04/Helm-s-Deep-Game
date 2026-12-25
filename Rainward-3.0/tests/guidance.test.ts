import test from 'node:test'
import assert from 'node:assert/strict'
import {Field, LADDERS, SIDE_ARCH, X0, X1, Z1, ridge} from '../src/sim/field'
import {Battle} from '../src/sim/battle'
import {at, defaultMatch, type Pt, type Side} from '../src/sim/core'

// Follow only the corner suggested to the player. A blocked marker may not
// require clipping a wall or walking through an arch before it opens.
function follow(f:Field,a:Pt,b:Pt,side:Side){
 const stops:ReturnType<typeof f.guide>[]=[]
 for(let n=0;n<18&&!f.clear(a,b);n++){
   const q=f.guide(a,b,side)
   assert.ok(q,'missing turn from '+JSON.stringify(a)+' towards '+JSON.stringify(b))
   assert.ok(f.clear(a,q),'blocked turn towards '+q.tag)
   assert.ok(q.hook||f.pathLength(q,b,side)<f.pathLength(a,b,side),'route must advance')
   stops.push(q)
   if(q.hook)return stops
   a=q
 }
 assert.ok(f.clear(a,b),'last turn must reveal the destination')
 return stops
}

test('a shut gate leads both armies through the side arch, an open gate clears the detour',()=>{
 const f=new Field()
 for(const side of ['ash','ward'] as const){
   const a=at(-27,side==='ash'?6:-6),b=at(-27,side==='ash'?-6:6)
   const points=follow(f,a,b,side)
   assert.ok(points.some(p=>p?.tag==='Side passage'&&Math.abs(p.x-SIDE_ARCH)<1))
 }
 f.open=true;f.rebuild()
 assert.equal(f.guide(at(-27,-6),at(-27,6),'ward'),null)
 assert.equal(f.guide(at(-27,6),at(-27,-6),'ash'),null)
})

test('ladder guidance ends at the foot of a real hook and expires on a repel',()=>{
 const f=new Field()
 for(const [i,x] of LADDERS.entries()){
   const l=f.ladders[i]
   const from=at(x,11)
   assert.equal(f.guide(from,l.foot,'ash'),null)
   assert.ok(!f.guide(from,l.top,'ash')?.hook)
   l.locked=true;f.invalidate(true)
   const q=follow(f,from,l.top,'ash').at(-1)
   assert.deepEqual(q,{x,z:5,tag:'Climb here',hook:true})
   assert.ok(!f.guide(from,l.top,'ward')?.hook)
   l.locked=false;f.invalidate(true)
   assert.ok(!f.guide(from,l.top,'ash')?.hook)
 }
})

test('the broken wall invalidates the long approach, stair and upper ramp lead to the keep',()=>{
 const f=new Field()
 const toe=at(13,16),court=at(13,-13)
 assert.ok(f.guide(toe,court,'ash'))
 f.broken=true;f.rebuild()
 assert.equal(f.guide(toe,court,'ash'),null)
 const route=follow(f,at(27,-1),at(13,-11),'ward')
 assert.ok(route.some(s=>s?.tag==='East stair'))
 const ramp=follow(f,at(13,-15),at(-24,-23),'ward')
 assert.ok(ramp.some(s=>s?.tag==='Upper ramp'))
})

test('the first order points at the foot, landing or return stair according to the actual approach',()=>{
 for(const seed of [1,42,137,2026])for(const side of ['ash','ward'] as const){
   const b=new Battle({...defaultMatch,seed,side},'wall')
   const p=b.player,order=b.d.order!
   const l=b.field.ladders[order.lane]
   let o=b.d.objective()
   assert.equal(o.x,l.x)
   assert.equal(o.z,side==='ash'?5:order.z)
   if(side==='ash')assert.match(o.hint,/raise|climb/)
   if(side==='ash'){
     b.place(p,l.x,0);assert.equal(b.d.objective().label,'Hold the parapet')
   }
   b.place(p,-12,-1)
   o=b.d.objective()
   assert.doesNotMatch(o.label,/Hold the parapet/)
   assert.match(o.hint,/route|marker/)
   if(side==='ash'){
     // The garrison's stairs are shut to the host until the wall is down.
     assert.ok(b.field.barred(36,-6.6,side))
     continue
   }
   b.place(p,27,-16)
   o=b.d.objective()
   assert.equal(o.z,order.z,'a soldier inside the curtain wall should take the stair')
   assert.ok(b.field.guide(p,o,side))
 }
})

test('the relief ridge keeps every axial and diagonal edge inside the nav step limit',()=>{
 for(let z=51;z<Z1;z++)for(let x=X0;x<=X1;x++){
   const y=ridge(x,z)
   for(let a=Math.max(X0,x-1);a<=Math.min(X1,x+1);a++){
     assert.ok(Math.abs(ridge(a,z+1)-y)<.7)
     assert.ok(Math.abs(ridge(a,z)-y)<.7)
   }
 }
 assert.equal(ridge(-14,51),0)
 assert.ok(ridge(-14,Z1)>16)
})
