import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {animateAttack,bestAim,hurt,inSwing,power,shootAt,startAttack,swing,updateShots} from '../src/sim/combat'
import {STEP,defaultMatch,kits,neutral,type Assault,type Role} from '../src/sim/core'
import {warnings} from '../src/ui/threats'
import {reach,timing} from '../src/sim/weapon'

function arena(role:Role,assault:Assault='raider'){
 const side=kits[role].side
 const b=new Battle({...defaultMatch,density:.5,side,assault},'wall',role)
 b.units.length=1
 const p=b.player
 p.place(13,0,19,0);b.faceYaw=0;b.facePitch=0
 p.hp=p.max=p.kit.hp;p.shield=0
 function foe(x:number,z:number){
   const u=b.create(side==='ward'?'raider':'warden',p.x+x,p.z+z)
   u.yaw=Math.PI;u.shield=u.cd=0
   return u
 }
 b.crowd.prepare()
 function special(){
   power(b,0)
   for(let n=0;n<33;n++)animateAttack(b,p,STEP)
 }
 return {b,p,foe,special}
}

test('the marshal gets one short, committed counter after a timely parry',()=>{
 const {b,p,foe}=arena('serin')
 const v=foe(0,1.85),other=foe(.5,1.85)
 v.hp=200;p.guard=.23
 hurt(b,p,v,28,1)
 assert.ok(p.counter>.8&&p.hp===p.max&&v.stun>.4)
 startAttack(b,p,v,false,0)
 assert.equal(p.counter,0);assert.ok(p.riposte&&p.duration<.44)
 for(let i=0;i<8;i++)animateAttack(b,p,STEP)
 assert.ok(b.hitText.includes('Riposte')&&v.hp===104)
 assert.equal(other.hp,other.max)
 animateAttack(b,p,1);p.cd=0;startAttack(b,p,v,false,0)
 assert.equal(p.riposte,false);assert.ok(p.duration>=.48)
})
test('a held guard, a slow follow-up and a shield soldier never get a counter strike',()=>{
 for(const role of ['serin','warden'] as const){
   const {p,b,foe}=arena(role)
   p.guard=.56
   hurt(b,p,foe(0,1.8),28,2)
   assert.equal(p.counter,0)
   p.guard=.12;p.shield=0
   hurt(b,p,b.units[1],28,2)
   assert.equal(p.counter>0,role==='serin')
   b.units.length=1
   for(let i=0;i<33;i++)b.step(neutral())
   assert.equal(p.counter,0)
 }
})
test('Durn gives up reach for a committed hammer blow that staggers survivors',()=>{
 const {b,p,foe}=arena('tor')
 const close=foe(0,1.9),far=foe(0,2.32);close.hp=180
 const sword=arena('serin').p
 assert.ok(reach(p)<reach(sword)&&timing(p,false)>timing(sword,false))
 assert.equal(inSwing(b,p,far),false)
 p.target=close.id;swing(b,p)
 assert.ok(close.hp<100&&close.stun>.7)
 assert.equal(far.hp,far.max)
})
test('an orc pike reaches the second rank in a narrow lane, with more warning than a hook',()=>{
 const {p,b,foe}=arena('warden')
 const v=foe(0,2.91)
 v.assault='climber'
 assert.equal(inSwing(b,v,p),false)
 const fast=timing(v,false)
 v.assault='pikeman'
 assert.equal(inSwing(b,v,p),true)
 // The AI keeps a margin inside its actual reach. Let it take that step.
 for(let i=0;i<20&&v.action!=='swing';i++)b.step(neutral())
 assert.ok(v.duration>fast&&v.action==='swing')
 assert.ok(warnings(b)[0]?.left>.7)
 p.x+=1.42
 const hp=p.hp
 assert.equal(inSwing(b,v,p),false);swing(b,v);assert.equal(p.hp,hp)
})
test('the shield hooks two front fighters, the climber takes one and the pike breaks a narrow file',()=>{
 for(const sub of ['raider','climber','pikeman'] as const){
   const {p,foe,special}=arena('raider',sub)
   assert.equal(p.look,sub)
   const far=foe(0,3.98),flank=foe(1.57,2.75),rank=foe(0,2.73),near=foe(0,1.71)
   const all=[far,flank,rank,near]
   for(const u of all)u.guard=1
   special()
   assert.ok(near.hp<near.max&&near.stun>0&&!near.guard)
   assert.equal(flank.hp,flank.max)
   assert.equal(all.filter(u=>u.hp<u.max).length,sub==='raider'?2:sub==='climber'?1:3)
   assert.equal(near.vz>0,sub==='pikeman')
   if(sub==='climber')assert.ok(near.stun>1.5)
 }
})
test('a left shoulder reticle keeps its target in a narrow stairwell',()=>{
 const {b,p,foe}=arena('kesh')
 b.place(p,-8,-15)
 const v=foe(-2,0)
 const yaw=-1.4404729,pitch=.19417848
 assert.equal(bestAim(b,yaw,pitch),null)
 assert.equal(bestAim(b,yaw,pitch,{offset:-.26,height:1.47,back:2.64}),v)
})
test('precision rewards a steady head shot but still checks for a sidestep before impact',()=>{
 const {b,p,foe}=arena('kesh')
 const v=foe(.57,14)
 v.hp=250
 const pitch=Math.atan2(1.47-1.73,14)
 assert.equal(bestAim(b,0,pitch),v);assert.equal(p.precise,false)
 p.steady=.4
 assert.equal(bestAim(b,0,pitch),v);assert.equal(p.precise,true)
 shootAt(b,p,v);updateShots(b,.4)
 assert.ok(v.hp<120&&b.hitText.includes('Precision'))
 const second=foe(.57,14),hp=second.hp
 shootAt(b,p,second);second.x+=5;updateShots(b,.4)
 assert.equal(second.hp,hp)
})
test('once the parapet is taken, the order teaches defence and reverse travel stays optional',()=>{
 const b=new Battle({...defaultMatch,side:'ash'},'wall')
 const l=b.field.ladders[b.d.order.lane]
 l.locked=true;l.lift=1;l.bearing=0
 b.units.length=1
 b.place(b.player,l.x,1.4)
 b.step(neutral(Math.PI))
 assert.match(b.d.objective().label,/Hold/)
 assert.doesNotMatch(b.d.objective().hint,/foot|climb/)
 assert.doesNotMatch(b.usePrompt,/Climb down/)
 b.step({...neutral(Math.PI),use:true})
 assert.equal(b.player.link?.dir,-1)
})

