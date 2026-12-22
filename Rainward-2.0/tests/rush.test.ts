import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {hurt,power} from '../src/sim/combat'
import {defaultMatch,RUSH_HEALTH,RUSH_SECONDS} from '../src/sim/core'

function away(){
 const b=new Battle({...defaultMatch,side:'ash',mode:'free'},'breach','vark')
 b.units.length=1
 const p=b.player,v=b.create('warden',-14,-12.5)
 b.place(p,-14,-17)
 v.shield=0;p.shield=0;p.hp=100
 return {b,p,v}
}
test('a cache buff alone cannot activate blood rush, or extend it after five seconds',()=>{
 const {b,p,v}=away()
 p.buff=5;hurt(b,v,p,10,0)
 assert.equal(p.hp,100)
 power(b,0)
 b.time+=RUSH_SECONDS;p.buff=4
 hurt(b,v,p,10,0)
 assert.equal(p.hp,100)
 assert.equal(b.rushRestored,0)
})

test('blood rush spends its allowance only on wounds and actual missing health',()=>{
 const {b,p,v}=away()
 p.hp=p.max;p.guard=.05;power(b,0)
 assert.equal(p.guard,0)
 hurt(b,v,p,12,0)
 assert.equal(b.rushRestored,0)
 p.hp=100;v.hp=5;hurt(b,v,p,900,0)
 assert.ok(Math.abs(p.hp-100.9)<1e-6,'absorb 18% of the last five HP')
 assert.equal(v.hp,0)
 for(let j=0;j<13;j++){
   const u=b.create('warden',p.x,p.z+1)
   u.shield=0
   hurt(b,u,p,73,0)
 }
 assert.ok(Math.abs(b.rushRestored-RUSH_HEALTH)<1e-6)
 assert.ok(Math.abs(p.hp-100-RUSH_HEALTH)<1e-6)
 p.hp=99;b.recoverRush(63);assert.equal(p.hp,99)
})

test('redeployment removes pending blood rush credit and life steal',()=>{
 const {b,p}=away()
 power(b,0);b.recoverRush(60)
 assert.ok(b.rushRestored>0)
 b.deployPlayer('order','vark')
 p.hp=130
 b.recoverRush(73)
 assert.equal(p.hp,130)
 assert.equal(b.rushRestored,0)
})

