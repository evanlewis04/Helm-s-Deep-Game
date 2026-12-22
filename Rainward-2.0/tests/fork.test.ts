import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {neutral,defaultMatch,face,turn} from '../src/sim/core'
import {forkPoint,railAngle,heel,station} from '../src/sim/assault'
import {pose,JOINTS,type Look} from '../src/art'

const setup={...defaultMatch,length:'slice' as const,seed:137}
test('both pairs stay under the rails until the rear hands pass overhead',()=>{
 const b=new Battle(setup,'wall'),l=b.field.ladders[1]
 const crew=b.units.filter(u=>u.lane===1&&u.crewSlot>=0)
 assert.equal(crew.length,4)
 let onShoulder=false,under=false,headReleased=false,clear=false
 for(let i=0;i<163;i++){
   b.step()
   let front=0,rear=0
   for(const u of crew)if(u.crewSlot>=0){
     if(u.crewSlot<2)front++;else rear++
     const distance=station(u.crewSlot)
     assert.ok(Math.abs(u.z-(l.haul+5+distance*Math.sin(railAngle(l))))<.02)
     const y=heel(l)+distance*Math.cos(railAngle(l))
     assert.ok(y<=1.86||u.crewSlot<2)
   }
   if(l.bearing>.1&&front+rear===4)onShoulder=true
   if(l.lift>0&&rear===2&&front===2)under=true
   if(!rear&&front===2&&l.lift>.2)headReleased=true
   if(!front&&!rear&&l.locked)clear=true
 }
 assert.deepEqual({onShoulder,under,headReleased,clear},{onShoulder:true,under:true,headReleased:true,clear:true})
})

test('a committed swing cannot also push a ladder, one held action repels it exactly once',()=>{
 const b=new Battle(setup,'wall'),p=b.player,l=b.field.ladders[1]
 b.units.length=1;l.locked=true;l.bearing=0;l.lift=1;l.raised=1
 b.place(p,l.x+1,.63)
 const key={...neutral(),use:true}
 p.act('swing',.59)
 for(let t=0;t<5;t++)b.step(key)
 assert.equal(l.pushing,0);assert.equal(p.action,'swing');assert.equal(b.working?.index??-1,-1)
 for(let t=0;t<20;t++)b.step(key)
 assert.equal(b.working,l);assert.ok(l.pushing>0)
 assert.ok(Math.abs(turn(p.yaw,face(p,forkPoint(l,b.time,false))))<.03)
 for(let t=0;t<48;t++)b.step(key)
 assert.equal(b.pushTotal,1);assert.ok(!l.locked&&l.lift<1);assert.equal(b.working,null)
})

test('lifting faces the rising rung and releases immediately when the player lets go',()=>{
 const b=new Battle({...setup,side:'ash'},'wall'),p=b.player,l=b.field.ladders[4]
 b.units.length=1;l.bearing=0;l.lift=0;l.locked=false
 b.place(p,l.x-1,5.87)
 const key={...neutral(Math.PI),use:true}
 for(let t=0;t<10;t++)b.step(key)
 assert.ok(b.working===l&&l.lift>.17)
 assert.ok(Math.abs(turn(p.yaw,face(p,forkPoint(l,b.time,true))))<.04)
 b.step(neutral(Math.PI))
 assert.equal(b.working,null)
 for(let t=0;t<90&&!p.link;t++)b.step(key)
 assert.ok(l.locked&&p.link)
})

test('the front grip stays on the line from the rear hand to the rung across selectable rigs',()=>{
 const m=new Float32Array(JOINTS*12)
 for(const look of ['warden','serin','tor','kesh','vela','rider','raider','pikeman','climber','vark'] as Look[]){
   const lift=['raider','pikeman','climber','vark'].includes(look)
   let max=0
   for(let i=0;i<=80;i++){
     const t=i/80,a=1.57-1.77*t*t*(3-2*t)
     const fork={x:0,y:lift?.094+3.571*Math.cos(a):1.01,z:lift?Math.hypot(1.3,3.571*Math.sin(a)):2.9,lift,progress:t}
     pose(look,{time:t*1.4,action:'idle',speed:0,stride:.1,variant:0,aim:0,mounted:false,progress:0,fork},m)
     assert.ok(m.every(Number.isFinite))
     const x=m[63],y=m[67],z=m[71],dx=-x,dy=fork.y-y,dz=fork.z-z
     const u=m[99]-x,v=m[103]-y,w=m[107]-z
     const along=(dx*u+dy*v+dz*w)/(dx*dx+dy*dy+dz*dz)
     max=Math.max(max,Math.hypot(u-dx*along,v-dy*along,w-dz*along))
     assert.ok(along>0&&along<1)
   }
   assert.ok(max<.048,look+' grip offset in metres '+max)
 }
})

