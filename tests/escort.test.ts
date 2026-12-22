import assert from 'node:assert/strict'
import test from 'node:test'
import {Battle} from '../src/sim/battle'
import {defaultMatch,neutral} from '../src/sim/core'
import {hurt,swing,shootAt,updateShots,courierThreat} from '../src/sim/combat'

function convoy(){
 const b=new Battle({...defaultMatch,side:'ash',length:'short'},'fuse')
 b.step(neutral())
 const p=b.player,c=b.d.courier!
 b.place(p,-13,45);b.place(c,-12,45)
 const u=b.units.find(u=>u.company==='intercept')!
 b.place(u,-12.5,46.7)
 p.guard=.9;p.yaw=0;u.yaw=Math.PI;c.shield=p.shield=u.shield=0
 return {b,p,c,u}
}
test('standing between the lantern and an attacker absorbs one swing at the guard rate',()=>{
 const {b,p,c,u}=convoy()
 // A third ally in the cone must not be struck by a redirected hit.
 const other=b.create('raider',-13.5,46);other.shield=0
 u.target=c.id;u.act('swing',1.13)
 swing(b,u)
 assert.equal(c.hp,c.max);assert.ok(p.hp<p.max&&p.hp>p.max-2)
 assert.equal(b.lastEarn,'Courier covered');assert.equal(other.hp,other.max)
 assert.ok(b.protected);assert.equal(b.attackAt,b.time)
})
test('a timed guard stuns the interceptor and does not wound the courier',()=>{
 const {b,p,c,u}=convoy()
 p.guard=.086
 hurt(b,c,u,30,1)
 assert.ok(u.stun>0&&u.action==='hit')
 assert.equal(c.hp,c.max);assert.equal(p.hp,p.max)
 assert.equal(b.hitText,'Parry')
})
test('the courier is vulnerable to rear strikes, broken formation and an absent guard',()=>{
 for(const caseName of ['rear','far','released','fallen','unblockable']){
   const {b,p,c,u}=convoy()
   if(caseName==='rear')p.yaw=Math.PI
   if(caseName==='far')p.x=-19
   if(caseName==='released')p.guard=0
   if(caseName==='fallen')p.hp=0
   hurt(b,c,u,12,1,caseName!=='unblockable')
   assert.equal(c.hp,c.max-12,caseName)
 }
})
test('the warning lasts from the bow draw until the arrow actually hits the shield',()=>{
 const {b,p,c,u}=convoy()
 b.place(u,-12,59);u.bow=true
 u.act('shoot',1.15);u.target=c.id;u.actionTime=.46
 const early=courierThreat(b)
 assert.equal(early?.from,u)
 assert.ok(early&&Math.abs(early.progress-.5)<.001)
 shootAt(b,u,c);u.landed=true
 const released=courierThreat(b)
 assert.equal(released?.progress,1)
 assert.ok(released&&released.left>0&&released.left<early.left)
 updateShots(b,.08);assert.equal(courierThreat(b)?.from,u)
 updateShots(b,.35)
 assert.equal(courierThreat(b),null)
 assert.equal(c.hp,c.max);assert.ok(p.hp<p.max)
})
test('a lantern cannot be protected from another level or after delivery',()=>{
 for(const name of ['high','lit']){
   const {b,p,c,u}=convoy()
   if(name==='high')p.y=c.y+7
   else b.d.ignition=b.time+2
   hurt(b,c,u,13,0)
   assert.equal(c.hp,c.max-13)
 }
})
test('the Ash route has two exposed flanks and the view from the wall keeps its original patrol',()=>{
 const {b}=convoy()
 const patrol=b.units.filter(u=>u.company==='intercept')
 assert.ok(patrol.some(u=>u.x< -20)&&patrol.some(u=>u.x> -8))
 assert.equal(patrol.filter(u=>u.bow).length,2)
 const guard=new Battle(defaultMatch,'fuse');guard.step(neutral())
 assert.equal(guard.units.filter(u=>u.company==='intercept').length,5)
})
