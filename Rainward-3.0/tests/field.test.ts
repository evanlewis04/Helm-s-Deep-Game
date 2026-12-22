import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {Field,SIDE_ARCH,obstruction,railHeight} from '../src/sim/field'
import {Fighter,defaultMatch,neutral,at,turn} from '../src/sim/core'
import {bestMelee,hurt,swing} from '../src/sim/combat'

test('the gate is solid to melee and arrows, the lit side door admits both sides before the horn',()=>{
 const f=new Field()
 const start=at(-27,-4.55),end=at(-27,5.18)
 assert.equal(f.clear(start,end),false)
 assert.equal(f.sight({...start,y:8},{...end,y:8}),false)
 assert.ok(obstruction(-27,1,false,false)>13)
 for(const side of ['ward','ash'] as const){
   const a=side==='ward'?start:end,b=side==='ward'?end:start
   const path=f.pathLength(a,b,side)
   assert.ok(path>10&&path<20)
   assert.ok(f.next(a,b,side).x> -25)
 }
 const inside=at(SIDE_ARCH,-4),outside=at(SIDE_ARCH,5)
 assert.ok(f.clear(inside,outside)&&f.clear(outside,inside))
 assert.ok(f.sight({...inside,y:8},{...outside,y:8}))
 assert.ok(obstruction(SIDE_ARCH,1,false,false)<8.1)
 f.open=true;f.rebuild()
 assert.ok(f.clear(start,end)&&f.sight({...start,y:8},{...end,y:8}))
 assert.ok(f.pathLength(start,end,'ash')<=10.1)
})

test('side walls of both stairs stop feet, camera and close strikes while the steps remain traversable',()=>{
 const b=new Battle(defaultMatch,'breach')
 b.units.length=1
 const f=b.field,p=b.player
 const foe=b.create('raider',2,-16);foe.shield=0
 for(const x of [37,-10])for(const sign of [-1,1]){
   const z=-19.25,x1=x+sign*2.35,x2=x+sign*3.91
   p.place(x1,f.height(x1,z),z,sign*Math.PI/2)
   foe.place(x2,f.height(x2,z),z,0)
   assert.ok(railHeight(x+sign*3.13,z)>2)
   assert.equal(f.contact(p,foe),false)
   assert.equal(bestMelee(b,p,p.yaw,4.7),null)
   const hp=foe.hp
   p.target=foe.id;swing(b,p)
   assert.equal(foe.hp,hp)
   f.move(p,sign*1.61,0)
   assert.ok(Math.abs(p.x-x)<2.55)
   assert.ok(f.clear(at(x,-22),at(x,-4)))
 }
})

test('guard feedback uses direction at impact and grouped damage never leaks into the next tick',()=>{
 const b=new Battle(defaultMatch,'breach')
 const p=b.player
 b.units.length=1
 p.place(0,0,-15,0);p.shield=0
 const a=b.create('raider',0,-13.4),c=b.create('raider',1.4,-14)
 a.shield=c.shield=0
 hurt(b,a,p,28,0);hurt(b,c,p,17,0)
 assert.equal(b.hitText,'45 · 2 hits')
 b.tick++
 hurt(b,c,p,13,0);assert.equal(b.hitText,'13')
 p.guard=.88;hurt(b,p,a,25,0)
 assert.ok(b.protected&&Math.abs(b.attackFrom)<1e-6)
 p.shield=0;a.place(0,0,-16.5,0);hurt(b,p,a,25,0)
 assert.ok(!b.protected&&Math.abs(turn(Math.PI,b.attackFrom))<1e-6)
 assert.equal(b.attackAt,b.time)
})

test('crossing the western ford cannot trap a rider on horseback or grant endless protection',()=>{
 const b=new Battle(defaultMatch,'dawn'),p=b.player
 p.place(-8,b.field.height(-8,52),52,0)
 p.shield=0;p.mounted=true
 const input={...neutral(0,.15),mount:true}
 assert.ok(b.mountReady)
 b.step(input);assert.equal(p.mounted,false)
 assert.ok(p.shield>0)
 p.shield=0
 b.step(input);assert.equal(p.mounted,true);assert.equal(p.shield,0)
})

test('the gate and steps never let a single high-speed push pass through masonry',()=>{
 const f=new Field(),u=new Fighter(1,'raider','ash')
 u.place(-27,8,-4.3,0)
 f.move(u,0,11);assert.ok(u.z<=-1)
 u.place(-10,4,-13,0)
 f.move(u,8,0);assert.ok(u.x< -7.35)
})

