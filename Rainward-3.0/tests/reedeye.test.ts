import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {neutral,defaultMatch,quickdraw,STEP} from '../src/sim/core'
import {timing} from '../src/sim/weapon'
import {playerNock} from '../src/sim/ballistics'
import {shootAt} from '../src/sim/combat'
import {JOINTS,pose} from '../src/art'

test('the Orc earns a bow after his infantry life and Quickdraw never fires for him',()=>{
  const b=new Battle({...defaultMatch,side:'ash'},'wall')
  const p=b.player
  assert.equal(b.select('rusk'),false)
  b.earn(1000,'Post')
  assert.ok(b.select('rusk'))
  b.units.length=1;b.place(p,13,19)
  assert.equal(p.kit.name,'Rusk Reedeye')
  assert.ok(b.aiming)
  const slow=timing(p,true)
  b.step({...neutral(0),ability:true})
  assert.ok(quickdraw(p)>3.9&&timing(p,true)<slow*.6)
  const fast=timing(p,true)
  for(let i=0;i<30;i++)b.step(neutral())
  assert.equal(p.action,'idle')
  assert.equal(b.shots.length,0)
  b.step({...neutral(),attack:true})
  assert.equal(p.action,'shoot')
  assert.equal(p.duration,fast)
  for(let i=0;i<Math.floor(.79*fast/STEP);i++)b.step(neutral())
  assert.equal(b.shots.length,0)
  b.step(neutral())
  assert.equal(b.shots.length,1)
  for(let i=0;i<90;i++)b.step(neutral())
  assert.equal(quickdraw(p),0)
  assert.equal(timing(p,true),slow)
  assert.ok(p.cool>0)
})
test('the arrow begins at the drawing hand, with yaw and the rig scale applied exactly once',()=>{
  const b=new Battle({...defaultMatch,side:'ash'},'wall','rusk')
  const m=new Float32Array(JOINTS*12),p=b.player
  b.units.length=1
  for(const role of ['rusk','kesh','tor','vark','rider','warden','raider','serin'] as const){
    p.role=role
    for(const mounted of [false,true])for(const yaw of [0,Math.PI/2,-.64])for(const aim of [-.31,0,.38]){
      p.mounted=mounted;p.aim=aim;p.yaw=yaw;p.speed=0
      const profile={time:b.time,style:0,stride:p.stride,speed:0,variant:0,action:'shoot' as const,
        progress:.798,aim,mounted,bow:true,heading:yaw}
      pose(role,profile,m)
      const nock=playerNock(p,b.time)
      const x=nock.x-p.x,z=nock.z-p.z,s=Math.sin(yaw),c=Math.cos(yaw)
      const at=[x*c-z*s,nock.y-p.y,z*c+x*s]
      for(const joint of [5,19,22])for(let k=0;k<3;k++)assert.ok(Math.abs(at[k]-m[joint*12+3+4*k])<.00001)
      shootAt(b,p,null)
      assert.deepEqual(b.shots.pop()!.from,nock)
    }
  }
})
