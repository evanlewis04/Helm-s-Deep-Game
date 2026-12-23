import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {defaultMatch,kits,neutral,soldier,STEP} from '../src/sim/core'
import {shootAt,updateShots} from '../src/sim/combat'

test('each playable captain has one identity across selection and return to the infantry',()=>{
  for(const role of ['serin','tor','kesh','vark','vela','rider','rusk'] as const){
    const side=kits[role].side
    const b=new Battle({...defaultMatch,side},'dawn')
    const ai=b.units.find(u=>!u.player&&u.role===role)
    assert.ok(ai)
    if(role==='rider'||role==='vela')assert.ok(ai.mounted)
    const id=ai.id
    b.earn(1000,'Objective')
    assert.ok(b.select(role))
    assert.equal(b.units.filter(u=>u.role===role).length,1)
    assert.equal(b.units[id],ai,'keep the same actor for existing threats and projectiles')
    assert.equal(ai.role,soldier(side))
    assert.equal(b.player.role,role)
    if(role==='rider')assert.ok(b.player.mounted)
    b.player.shield=0
    b.hit(b.player,null,1000,0)
    b.player.dead=b.player.respawn
    b.step()
    assert.equal(b.player.role,soldier(side))
    assert.equal(ai.role,role)
    assert.equal(b.units.filter(u=>u.role===role).length,1)
  }
})

test('the mounted captain is reserved for dawn with direct test deployments available earlier',()=>{
  const b=new Battle({...defaultMatch},'wall')
  b.earn(1000,'Objective')
  assert.ok(!b.heroes.includes('rider')&&!b.select('rider'))
  const ridge=new Battle({...defaultMatch},'dawn','rider','ford')
  assert.ok(ridge.player.mounted)
  assert.equal(ridge.units.filter(u=>u.role==='rider').length,1)
  const wall=new Battle({...defaultMatch},'wall','rider','wall')
  assert.equal(wall.player.role,'rider')
  assert.ok(!wall.player.mounted&&!wall.mountReady)
})

test('F at the stairs rejoins unless a slide can actually start',()=>{
  for(const [z,dash,mounted,slide] of [[-20,0,false,false],[-9,2,false,false],[-9,0,true,false],[-9,0,false,true]] as const){
    const b=new Battle({...defaultMatch},mounted?'dawn':'wall','kesh'),p=b.player
    b.units.length=1
    b.place(p,-10,z);p.mounted=mounted;p.dash=dash
    b.offerRegroup()
    b.step(neutral(Math.PI))
    const prior=b.respawned
    assert.equal(/slide/i.test(b.usePrompt),slide)
    b.step({...neutral(Math.PI),secondary:true})
    assert.equal(b.respawned>prior,!slide)
    assert.equal(p.flight?.type==='slide',slide)
  }
})

test('a light burst splashes nearby foes on the wall and leaves those below unharmed',()=>{
  const b=new Battle({...defaultMatch},'dawn','vela'),p=b.player
  b.units.length=1
  b.place(p,29,1.8)
  const primary=b.create('raider',26,1.8),near=b.create('raider',25,1.8),below=b.create('raider',26,3.08)
  primary.shield=near.shield=below.shield=0
  assert.ok(primary.y-below.y>7)
  shootAt(b,p,primary)
  updateShots(b,.3)
  assert.ok(primary.hp<primary.max&&near.hp<near.max)
  assert.equal(below.hp,below.max)
  assert.equal(below.stun,0)
})

test('an unattended start cannot earn a hero and passive objective credit expires after active play',()=>{
  const b=new Battle({...defaultMatch},'wall')
  b.units.length=1
  b.place(b.player,26,.4)
  for(let i=0;i<3/STEP;i++)b.step()
  assert.equal(b.renown,0)
  assert.equal(b.d.participation,0)
  b.step({...neutral(),block:true})
  for(let i=0;i<13/STEP;i++)b.step()
  const renown=b.renown,time=b.d.participation
  assert.ok(renown>0&&renown<100&&time>0)
  for(let i=0;i<2/STEP;i++)b.step()
  assert.equal(b.renown,renown)
  assert.equal(b.d.participation,time)
})
