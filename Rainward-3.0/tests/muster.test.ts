import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {hurt,startAttack} from '../src/sim/combat'
import {assaultKits,defaultMatch,phases,neutral,type Assault} from '../src/sim/core'
import {swingDamage,timing} from '../src/sim/weapon'
import {stature} from '../src/sim/ballistics'
import {TROLL} from '../src/sim/muster'

test('the host brings every kind of soldier, and exactly one troll at normal density',()=>{
 for(const phase of phases){
  const b=new Battle({...defaultMatch,seed:137},phase),seen=new Map<string,number>()
  for(const u of b.units)if(u.side==='ash')seen.set(u.look,(seen.get(u.look)??0)+1)
  for(const k of Object.keys(assaultKits))assert.ok(seen.get(k),phase+' has no '+k)
  assert.equal(seen.get('troll'),1)
  assert.ok(b.units.every(u=>u.side==='ash'||u.look==='warden'||u.role!=='raider'))
 }
 assert.equal(new Battle({...defaultMatch,density:1.8},'breach').units.filter(u=>u.look==='troll').length,2)
})
test('returning soldiers always get a real kit and whole health',()=>{
 const b=new Battle({...defaultMatch,seed:31},'dawn')
 for(let round=0;round<4;round++){
  for(const u of b.units)if(u.side==='ash'&&!u.player&&u.alive)hurt(b,u,null,9999,0)
  for(let i=0;i<300;i++)b.step()
  for(const u of b.units){
   assert.ok(u.look,'soldier '+u.id+' has no kit')
   assert.ok(Number.isFinite(u.max)&&u.hp<=u.max)
  }
 }
})
test('heavy soldiers and bowmen leave the ladders to the light ones',()=>{
 const b=new Battle({...defaultMatch,seed:137},'wall')
 let climbed=0
 for(let i=0;i<30*50;i++){
  b.step()
  if(b.field.broken)break
  for(const u of b.units)if(u.side==='ash'&&u.link){
   climbed++
   assert.ok(!['troll','mauler','bowman'].includes(u.look),u.look+' climbed a ladder')
  }
 }
 assert.ok(climbed>0,'the wall is still climbed')
})
test('bowmen shoot at range and a guard can survive a volley',()=>{
 const b=new Battle({...defaultMatch,seed:137},'wall')
 const v=b.units.find(u=>u.look==='bowman')!,p=b.player
 b.units.splice(0,b.units.length,p,v)
 p.id=0;v.id=1
 b.place(p,20,12);b.place(v,20,26);p.shield=v.shield=0
 let loosed=false
 for(let i=0;i<150&&!loosed;i++){b.step(neutral(0,0));loosed=b.shots.some(s=>s.source===v)}
 assert.ok(loosed,'the bowman never loosed')
 assert.ok(p.hp>p.max*.5)
})
test('the troll is slow, heavy and shrugs off ordinary cuts',()=>{
 const b=new Battle({...defaultMatch,seed:137},'breach'),u=b.units.find(u=>u.look==='troll')!
 assert.equal(stature(u),TROLL)
 const line=b.units.find(v=>v.look==='raider'&&!v.player&&!v.elite)!
 assert.ok(u.max>line.max*5)
 assert.ok(timing(u,false)>1.5&&swingDamage(u)>30&&swingDamage(u)<60)
 u.shield=0;u.cd=0;u.stun=0
 startAttack(b,u,null,false,0)
 const guard=b.units.find(v=>v.role==='warden')!
 hurt(b,u,guard,14,3)
 assert.equal(u.action,'swing','a plain cut does not interrupt the club')
 u.shield=0
 hurt(b,u,guard,14,9)
 assert.equal(u.action,'hit','a hammer blow does')
})
test('no new blow kills a healthy guard outright',()=>{
 const b=new Battle({...defaultMatch,seed:137},'breach')
 for(const k of Object.keys(assaultKits) as Assault[]){
  const u=b.units.find(v=>v.look===k&&!v.elite)!
  assert.ok(swingDamage(u)<86,k)
 }
})
