import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {defaultMatch,dist,STEP,Fighter} from '../src/sim/core'
import {guardPost} from '../src/sim/reserves'
import {road} from '../src/sim/roads'
import {KEEP} from '../src/sim/field'

test('reserve posts fit on the high court without blocking the path back to the horn',()=>{
 const b=new Battle({...defaultMatch,side:'ward',length:'full'},'retreat')
 const f=b.field
 const posts:{x:number,z:number}[]=[]
 for(let i=0;i<10;i++)for(let div=7;div<=9;div++){
   const u=new Fighter(i*10+div,'warden','ward')
   u.place(10,0,-23,0)
   assert.equal(guardPost(u),KEEP)
   u.place(-28,8,-23,0)
   const q=guardPost(u)
   assert.ok(dist(q,KEEP)<7)
   assert.ok(f.walkable(q.x,q.z)&&f.height(q.x,q.z)===8)
   for(const x of [-20,-28.9])for(const z of [-28.3,-18]){
     const corner={x,z}
     assert.ok(dist(corner,q)<12&&f.clear(corner,q),JSON.stringify({corner,q}))
   }
   assert.ok(posts.every(p=>dist(p,q)>1.23))
   posts.push(q)
 }
 assert.equal(posts.length,30)
 const refugee=b.units.find(v=>v.company==='refuge')!
 assert.equal(b.crowd.destination(refugee),KEEP)
})

test('the counterattack does not resurrect its captains in reach of an enemy at the arch',()=>{
 for(const [x,z] of [[27.21,2.45],[23.6,5.4],[26,-6],[24,12]]){
   const b=new Battle({...defaultMatch,side:'ash',length:'full'},'retreat')
   b.place(b.player,-x,z)
   const pair=b.units.filter(u=>u.role==='serin'||u.role==='tor')
   assert.equal(pair.length,2)
   for(const u of pair){u.hp=0;u.dead=1}
   b.counterAttack()
   for(const u of pair){
     assert.ok(u.alive&&u.company==='sally'&&u.arriving)
     assert.ok(dist(u,b.player)>=12)
     assert.ok(b.field.walkable(u.x,u.z))
     assert.ok(u.y>6)
   }
   assert.ok(dist(pair[0],pair[1])>1.2)
 }
})
test('a living captain in view must not blink out when the counterattack starts',()=>{
 const b=new Battle({...defaultMatch,side:'ash'},'retreat')
 b.place(b.player,-25,-17)
 const u=b.units.find(v=>v.role==='serin')!
 b.place(u,-24,-18)
 b.counterAttack()
 assert.equal(u.company,'sally')
 assert.deepEqual([u.x,u.z],[-24,-18])
})
test('neither a wave on the causeway nor a mounted column can appear on a camping opponent',()=>{
 for(const side of ['ward','ash'] as const)for(const density of [1,1.8])for(const z of side==='ward'?[16,21,24,32]:[-5,-12,-19]){
   const b=new Battle({...defaultMatch,side,density},'retreat')
   b.place(b.player,road(z,.6).x,z)
   const mark=b.units.length
   if(side==='ward')b.counterAttack()
   else {
     b.units.find(u=>u.role==='serin')!.hp=0
     b.sortie()
   }
   const group=b.units.slice(mark)
   assert.ok(group.length>=(side==='ward'?7:5),side+' '+density+' '+z+' members '+group.length)
   for(const u of group){
     assert.ok(u.side!==side&&u.arriving&&u.alive)
     assert.ok(dist(b.player,u)>=12)
     assert.ok(b.field.walkable(u.x,u.z))
     if(side==='ash')assert.ok(u.mounted)
     for(const v of group)if(u!==v)assert.ok(dist(u,v)>1.21,'the column needs separated files')
   }
   for(let k=0;k<1/STEP;k++)b.step()
   for(const u of group)if(u.alive)assert.ok(b.field.walkable(u.x,u.z))
 }
})

test('the relief column clears a player on the ridge and keeps its riders and both captains',()=>{
 for(const [x,z] of [[-13,90],[1,88],[3,90],[3.1,92],[12,93],[30,87],[39,94],[13,75.9],[13,77]]){
   const b=new Battle({...defaultMatch,side:'ash'},'sortie')
   b.place(b.player,-x,z)
   const first=b.units.length
   b.d.start('dawn')
   const mounted=b.units.slice(first).filter(u=>u.company==='rider')
   assert.equal(mounted.length,28)
   assert.equal(mounted.filter(u=>u.role==='rider'||u.role==='vela').length,2)
   for(const u of mounted){
     assert.ok(u.mounted&&b.field.walkable(u.x,u.z))
     assert.ok(dist(b.player,u)>=12)
     for(const other of mounted)if(other!==u)assert.ok(dist(u,other)>1.5)
   }
 }
})
