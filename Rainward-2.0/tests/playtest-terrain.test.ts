import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {defaultMatch,neutral,soldier,STEP,type Fighter,type Side} from '../src/sim/core'
import {updateFlight} from '../src/sim/combat'

function isolated(side:Side,phase:'fuse'|'retreat'){
  const b=new Battle({...defaultMatch,side,length:'short',density:.5},phase)
  b.units.length=1
  return b
}
function closeGate(b:Battle){
  assert.ok(b.field.open)
  b.d.index=b.d.list.length-1
  b.d.begin()
  assert.ok(b.d.barred&&!b.field.open)
}
function landed(b:Battle,u:Fighter){
  for(let t=0;t<60&&u.flight;t++)updateFlight(b,u,STEP)
  assert.equal(u.flight,null)
  assert.ok(u.alive&&b.field.walkable(u.x,u.z),JSON.stringify([u.id,u.x,u.y,u.z]))
  assert.equal(u.y,b.field.height(u.x,u.z))
}

test('the descending grate frees both companies on their nearer side and leaves the player in control',()=>{
  for(const side of ['ward','ash'] as const){
    const b=isolated(side,'retreat'),p=b.player
    b.place(p,27,.6)
    p.hp=51;p.cool=3.15;p.guard=.69;p.yaw=1.1
    const other=b.create(soldier(b.ward?'ash':'ward'),28,1.31)
    closeGate(b)
    landed(b,p);landed(b,other)
    assert.ok(p.z<0&&other.z>2.95)
    assert.deepEqual([p.role,p.hp,p.cool,p.guard,p.yaw],[soldier(side),51,3.15,.69,1.1])
    assert.equal(b.deaths,0)
    for(let t=0;t<24;t++)b.step({...neutral(Math.PI),forward:1,sprint:true})
    assert.ok(p.z< -4,'ordinary movement must leave the shutter without regroup')
  }
})

test('blast survivors step off both newly blocked shoulders or drop through the opening',()=>{
  const b=isolated('ward','fuse'),p=b.player
  b.place(p,-18.09,0)
  p.shield=3;p.cool=2.4;p.hp=47
  const east=b.create('raider',-7.91,0)
  const low=b.create('warden',-17.3,-5.18)
  const outer=b.create('raider',-8.7,3.18)
  const middle=b.create('warden',-13,0)
  for(const u of b.units){
    assert.ok(b.field.walkable(u.x,u.z))
    u.shield=3
  }
  b.d.start('breach')
  assert.ok(b.field.broken)
  assert.equal(middle.flight?.type,'drop')
  for(const u of [p,east,low,outer,middle])landed(b,u)
  assert.ok(p.x< -18&&east.x> -8)
  assert.deepEqual([p.hp,p.cool,p.y,east.y,low.y,outer.y,middle.y],[47,2.4,8,8,0,0,0])
  assert.ok(b.field.clear({x:-13,z:8},{x:-13,z:-8}))
  b.units.length=1
  for(let t=0;t<12;t++)b.step({...neutral(0),forward:1})
  assert.ok(p.z>.8,'the upper edge must permit a step along the rampart')
})

test('a flight already in progress checks the new landing when terrain changes',()=>{
  for(const phase of ['fuse','retreat'] as const){
    const b=isolated('ash',phase),p=b.player
    const gate=phase==='retreat'
    b.place(p,gate?27:-19,gate?-3:0)
    b.drop(p,{x:gate?27:-18.09,z:gate?1.2:0})
    const target=p.flight!.points.at(-1)!
    assert.ok(b.field.walkable(target.x,target.z))
    if(gate)closeGate(b)
    else b.d.start('breach')
    assert.ok(!b.field.walkable(target.x,target.z))
    landed(b,p)
    assert.equal(p.y,8)
  }
})
