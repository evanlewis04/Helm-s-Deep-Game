import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {defaultMatch,neutral} from '../src/sim/core'
import {clearOfBlast,fallingSpan,Field} from '../src/sim/field'
import {Replay} from '../src/sim/replay'
import {FrameMeter} from '../src/perf'

test('danger includes the back corners of the falling span even outside the radius',()=>{
 const back={x:17.75,y:8,z:-5}
 assert.ok(fallingSpan(back)&&!clearOfBlast(back))
 assert.ok(!fallingSpan({...back,y:0})&&clearOfBlast({...back,y:0}))
 assert.ok(clearOfBlast({x:21,y:0,z:3.9}))
 assert.ok(!clearOfBlast({x:20.8,y:0,z:3.9}))
})
test('courier, breach, decisions and bodies are identical with and without the countdown cache',()=>{
 const deploy=()=>new Battle({...defaultMatch,mode:'chronicle',side:'ash',length:'short',density:1,seed:137},'fuse')
 const a=deploy(),b=deploy(),r=new Replay('match'),q=new Replay('match')
 b.crowd.prepareBlast=()=>{}
 let frame=0
 while(a.phase!=='breach'||a.time-a.d.blownAt<2){
   a.step(r.command(a));b.step(q.command(b))
   assert.ok(++frame<1800)
 }
 assert.ok(a.field.broken&&b.field.broken)
 assert.deepEqual(a.rng,b.rng)
 assert.deepEqual(a.units.map(u=>[u.id,u.x,u.z,u.y,u.hp,u.action]),b.units.map(u=>[u.id,u.x,u.z,u.y,u.hp,u.action]))
})
test('regroup clears the whole explosive radius from both sides and still faces the wall',()=>{
 for(const side of ['ward','ash'] as const){
   const b=new Battle({...defaultMatch,side,length:'short'},'fuse')
   b.step();b.d.ignition=b.time+4;b.offerRegroup()
   b.step({...neutral(),secondary:true})
   const p=b.player
   assert.ok(clearOfBlast(p))
   assert.ok(Math.abs(p.z-b.d.objective().z)<.01)
   assert.ok(Math.abs(p.z)>14&&Math.cos(b.faceYaw)*p.z<-14&&b.facePitch<0)
 }
})
test('gate state invalidates a preview, ladder changes cannot leak between battles',()=>{
 const f=new Field(),preview=new Field(true,true)
 const from={x:-27,z:10},to={x:-27,z:-7}
 const cost=preview.pathLength(from,to,'ward')
 f.broken=true;f.rebuild(preview)
 assert.ok(f.pathLength(from,to,'ward')>cost+1)
 const a=new Field(),b=new Field()
 a.ladders[0].locked=true;a.invalidate(true)
 assert.ok(a.pathLength({x:42,z:7},{x:42,z:0},'ash')<b.pathLength({x:42,z:7},{x:42,z:0},'ash'))
})
test('phase lows use the slowest ceil(1 percent), including frames over 400 ms',()=>{
 const meter=new FrameMeter()
 const frame=(t:number,phase:string)=>meter.frame(t,{phase,active:1,background:0,visible:1,squads:0,renderScale:1})
 for(let i=0;i<100;i++)frame(i*16,'wall')
 frame(1624,'wall');frame(2124,'dawn');frame(2144,'dawn')
 const m=meter.snapshot()
 assert.equal(m.phases.wall.onePercentLow?.frames,2)
 assert.equal(m.phases.wall.onePercentLow?.fps,3.7)
 assert.equal(m.phases.dawn.onePercentLow?.fps,50)
})
