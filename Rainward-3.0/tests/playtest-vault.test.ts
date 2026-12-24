import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {defaultMatch,neutral,STEP} from '../src/sim/core'

function arena(role:'kesh'|'serin'){
  const b=new Battle({...defaultMatch,side:'ward'},'wall')
  b.units.length=1
  b.deployPlayer('order',role)
  b.place(b.player,13,19)
  const target=(x:number,z:number)=>{
    const u=b.create('raider',x,z,'refuge')
    u.fixed=true;u.shield=0;u.hp=u.max=300;u.injury=-10;u.yaw=Math.PI
    return u
  }
  return {b,p:b.player,target}
}

test('a slide needs a downhill command and never fires on its own',()=>{
  const {b,p,target}=arena('kesh')
  b.place(p,-10,-7)
  const v=target(-10,-23)
  b.step({...neutral(),secondary:true})
  assert.ok(!p.flight)
  b.step({...neutral(Math.PI,.45),secondary:true})
  assert.equal(p.action,'slide')
  for(let t=0;t<52;t++){
    b.step(neutral(Math.PI,.45))
    assert.equal(b.shots.length,0)
  }
  assert.equal(v.hp,v.max);assert.equal(p.z,-22)
})
test('the vault ignores a nearer flank and follows the aimed line',()=>{
  const {b,p,target}=arena('kesh')
  const flank=target(14.6,19.4),ahead=target(13,22)
  b.step({...neutral(),ability:true})
  assert.equal(p.flight?.points[1].target,ahead.id)
  assert.ok(!p.flight?.points.some(v=>v.target===flank.id))
})
test('a vault visits each planned enemy once even in a close formation',()=>{
  const {b,p,target}=arena('kesh')
  const foes=[22,23,24].map(z=>target(13,z))
  b.step({...neutral(),ability:true})
  assert.ok(p.flight&&p.flight.type==='leap')
  for(let t=0;t<75&&p.flight;t++)b.step(neutral())
  assert.ok(!p.flight&&b.field.walkable(p.x,p.z))
  const damage=foes.map(u=>u.max-u.hp)
  assert.ok(damage.every(n=>n>0))
  assert.equal(new Set(damage).size,1)
})

test('a vault along the parapet never strikes a nearer enemy below the wall',()=>{
  const {b,p,target}=arena('kesh')
  b.place(p,29,1.8)
  const lower=target(26,3.08),higher=target(26,1.8)
  assert.ok(higher.y-lower.y>7)
  b.step({...neutral(-Math.PI/2),ability:true})
  assert.equal(p.flight?.type,'leap')
  for(let t=0;t<75&&p.flight;t++)b.step(neutral(-Math.PI/2))
  assert.equal(lower.hp,lower.max)
  assert.ok(higher.hp<higher.max)
  assert.ok(p.y>7&&b.field.walkable(p.x,p.z))
})

test('a moving vault target can escape without transferring the blow to a bystander',()=>{
  const {b,p,target}=arena('kesh')
  const chosen=target(13,22)
  b.step({...neutral(),ability:true})
  assert.equal(p.flight?.type,'leap')
  chosen.place(9,0,22,Math.PI)
  const replacement=target(13,22)
  for(let t=0;t<75&&p.flight;t++)b.step(neutral())
  assert.equal(chosen.hp,chosen.max)
  assert.equal(replacement.hp,replacement.max)
})

test('a perfect deflection locks attacks, power and evade until the player recovers',()=>{
  for(const key of ['attack','ability','evade'] as const){
    const {b,p,target}=arena('serin')
    // Captains turn a cut aside. The ranks only cover up.
   const v=target(13,20.8);v.deputy='Drazh Sootmane';v.guard=.1
    b.step({...neutral(),attack:true})
    for(let i=0;i<30&&!p.stun;i++)b.step(neutral())
    assert.ok(p.stun>STEP)
    const action={...neutral(),[key]:true}
    for(let i=0;i<30&&p.stun>STEP;i++){
      b.step(action)
      assert.equal(p.cool,0)
      assert.equal(p.evade,0)
      assert.ok(!p.flight&&p.action!=='swing'&&p.action!=='cast')
    }
    for(let i=0;i<30&&!(p.cool>0||p.evade>0||p.action==='swing');i++)b.step(action)
    assert.ok(!p.stun&&(p.cool>0||p.evade>0||p.action==='swing'))
  }
})
