import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {defaultMatch,neutral,turn,STEP} from '../src/sim/core'
import {lance,saddle,mountedContact,LANCE_SPEED} from '../src/sim/riding'

function field(){
 const b=new Battle({...defaultMatch,density:.5},'dawn','rider','ford')
 b.units.length=1
 const p=b.player
 b.place(p,-13,19);p.shield=0
 saddle(p,true)
 return b
}
const sprint={...neutral(),forward:1,sprint:true}

test('a horse builds speed, cannot reverse on the spot and can brake',()=>{
 const b=field(),p=b.player
 b.step({...sprint,ability:true})
 assert.ok(p.gallop<1&&p.cool===0&&p.chargeTime===0)
 for(let i=0;i<35;i++)b.step(sprint)
 assert.ok(p.gallop>LANCE_SPEED)
 const yaw=p.yaw,z=p.z
 b.step({...sprint,yaw:Math.PI})
 assert.ok(Math.abs(turn(yaw,p.yaw))<.09)
 assert.ok(p.z>z,'momentum must be conserved on a rapid camera turn')
 for(let i=0;i<20;i++)b.step({...neutral(),forward:-1})
 assert.ok(p.gallop<0&&p.gallop>=-2.67)
})

test('a galloping charge passes through the file once per target and can be cancelled',()=>{
 const b=field(),p=b.player
 for(let i=0;i<38;i++)b.step(sprint)
 const line=[[0,4],[0,6.5],[0,9],[2.7,5]].map(([x,z])=>{
   const v=b.create('raider',p.x+x,p.z+z,'refuge')
   v.fixed=true;v.shield=0;v.hp=v.max=300
   return v
 })
 b.step({...sprint,ability:true})
 assert.ok(p.cool>8&&p.chargeTime>1)
 for(let i=0;i<25;i++)b.step(sprint)
 assert.deepEqual(line.map(u=>u.max-u.hp),[105,105,105,0])
 b.step({...neutral(),forward:-1})
 assert.equal(p.chargeTime,0)
 const cd=p.cool
 b.step({...sprint,ability:true})
 assert.ok(p.cool<cd)
})

test('a front-facing braced pike stops a lance, while an exposed flank does not',()=>{
 for(const brace of [true,false]){
   const b=field(),p=b.player
   p.gallop=13;p.chargeTime=p.charge=1
   const v=b.create('raider',p.x,p.z+2.8,'refuge')
   v.assault='pikeman';v.shield=0;v.guard=.65;v.yaw=brace?Math.PI:0
   mountedContact(b,p,13*STEP,STEP)
   if(brace){
     assert.equal(v.hp,v.max);assert.ok(p.hp<p.max&&p.chargeTime===0&&p.gallop<3)
   }else assert.ok(v.hp<v.max&&p.hp===p.max&&p.chargeTime>0)
 }
})

test('a closed portal denies charging without spending the cooldown',()=>{
 const b=new Battle({...defaultMatch},'wall','rider','gate'),p=b.player
 b.place(p,27,-3.55);saddle(p,true)
 b.faceYaw=0;p.gallop=12
 lance(b)
 assert.equal(p.cool,0);assert.equal(p.chargeTime,0)
 b.field.open=true;b.field.rebuild()
 lance(b)
 assert.ok(p.cool>0&&p.chargeTime>0)
})

test('a direct Chronicle dawn deployment on the attacking side has no invented quota',()=>{
 const b=new Battle({...defaultMatch,side:'ash'},'dawn','vark')
 assert.equal(b.d.raid,false)
 b.d.finish()
 assert.ok(b.d.result?.preview)
 assert.equal(b.d.result?.winner,'ward')
 assert.doesNotMatch(b.d.result?.detail??'',/needed 0/)
})
