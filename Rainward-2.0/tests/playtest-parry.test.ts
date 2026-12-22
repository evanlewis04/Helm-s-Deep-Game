import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {defaultMatch,face} from '../src/sim/core'
import {swing} from '../src/sim/combat'
import {warnings} from '../src/ui/threats'

test('a perfectly parried attack cannot continue through a nearby bystander',()=>{
  for(const playerGuards of [false,true]){
    const b=new Battle({...defaultMatch,side:'ward'},'wall'),p=b.player
    b.units.length=1
    b.place(p,-26,-.5)
    const ally=b.create('warden',-25.55,-.5),raider=b.create('raider',-25.78,1.12)
    const guard=playerGuards?p:ally
    p.shield=ally.shield=raider.shield=0
    guard.guard=.13;guard.yaw=face(guard,raider)
    raider.yaw=face(raider,guard);raider.target=guard.id;raider.act('swing',1.13)
    assert.equal(warnings(b).some(c=>c.from===raider),playerGuards)
    const before=[p.hp,ally.hp]
    swing(b,raider)
    assert.ok(raider.stun>0)
    assert.deepEqual([p.hp,ally.hp],before)
    assert.ok(!b.effects.some(e=>e.kind==='strike'))
  }
})

test('if the primary target actually evades, the exposed neighbour receives a cue and can be hit',()=>{
  const b=new Battle({...defaultMatch,side:'ward'},'wall'),p=b.player
  b.units.length=1
  b.place(p,-26,-.5)
  const ally=b.create('warden',-25.55,-.5),raider=b.create('raider',-25.78,1.12)
  p.shield=ally.shield=raider.shield=0
  ally.evade=.68
  raider.yaw=face(raider,ally);raider.target=ally.id;raider.act('swing',1.13)
  raider.actionTime=.38
  assert.ok(warnings(b).some(c=>c.from===raider&&c.left>.2))
  const hp=p.hp
  swing(b,raider)
  assert.ok(p.hp<hp)
})
