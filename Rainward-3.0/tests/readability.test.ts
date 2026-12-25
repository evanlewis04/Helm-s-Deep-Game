import test from 'node:test'
import assert from 'node:assert/strict'
import * as S from '../src/render/shaders'

// The camera's crowd measure is plain arithmetic. No canvas or GPU is opened.
Object.assign(globalThis,{location:new URL('file:///rainward.html')})
const {crowding,easeCrowd,easeHeight,nextHeight}=await import('../src/render/view')
type Body=Parameters<typeof crowding>[1]
const man=(x:number,z:number,more:Partial<Body>={}):Body=>({x,y:0,z,alive:true,mounted:false,look:'warden',...more})
const hero=man(0,0)
/** The player faces +z, so the lens stands on the far side of -z. */
const press=(...men:Body[])=>crowding([hero,...men],hero,0)
const STEP=1/30

test('bodies between the lens and the player count for more than those beside or before him',()=>{
 assert.equal(press(),0)
 const lane=press(man(.2,-1.4),man(-.3,-2.6)),beside=press(man(1.9,0),man(-2.2,.1)),before=press(man(.2,1.4),man(-.3,2.6))
 assert.ok(lane>.15,'two men in the lane should already move the lens: '+lane)
 assert.ok(lane>beside*2&&lane>before*2)
 let last=0
 const men:Body[]=[]
 for(let i=0;i<9;i++){
   men.push(man((i%3-1)*.8,-1-Math.floor(i/3)*1.1))
   const now=press(...men)
   assert.ok(now>=last);last=now
 }
 assert.equal(last,1)
 // The lane turns with the view.
 const behind=[man(0,-1.4),man(.2,-2.4),man(-.2,-3.4)]
 assert.ok(crowding(behind,hero,0)>crowding(behind,hero,Math.PI)*2)
})

test('a ring of fighters opens the view even with a clear lane',()=>{
 const ring=(n:number)=>Array.from({length:n},(_,i)=>man(2.4*Math.sin((i+.5)*1.9/n-.95),2.4*Math.cos((i+.5)*1.9/n-.95)))
 assert.equal(press(...ring(3)),0)
 assert.ok(press(...ring(10))>.35)
 assert.ok(press(...ring(10))<press(...ring(10),man(0,-1.5)))
})

test('the dead, other floors and far ranks are left out',()=>{
 const spot=[[.2,-1.4],[-.4,-2.2],[.5,-3],[0,-3.9]]
 const crowd=(more:Partial<Body>)=>press(...spot.map(([x,z])=>man(x,z,more)))
 assert.ok(crowd({})>.4)
 assert.equal(crowd({y:8}),0)
 assert.equal(crowd({y:-3}),0)
 assert.equal(crowd({alive:false}),0)
 assert.equal(press(...Array.from({length:40},(_,i)=>man(i%8-4,-9-i%5))),0)
 assert.ok(crowd({look:'troll'})>crowd({}))
})

test('one man stepping over an edge never jumps the measure',()=>{
 const few=[man(.4,-1.6),man(-.5,-2.4),man(1.6,.4)]
 for(const path of [(t:number)=>man(t*8-4,-2),(t:number)=>man(.3,t*16-8),(t:number)=>man(t*14-7,.5)]){
   let last=press(...few,path(0))
   for(let i=1;i<=400;i++){
     const now=press(...few,path(i/400))
     assert.ok(Math.abs(now-last)<.03);last=now
   }
 }
})

test('the lens rises soon, comes down late and does not pump',()=>{
 let now=0
 for(let i=0;i<30;i++)now=easeCrowd(now,1,STEP)
 assert.ok(now>.9,'up within a second: '+now)
 const top=now
 for(let i=0;i<15;i++){const next=easeCrowd(now,0,STEP);assert.ok(next<=now&&now-next<.04);now=next}
 assert.ok(now>top*.55,'still up half a second later')
 for(let i=0;i<300;i++)now=easeCrowd(now,0,STEP)
 assert.equal(now,0)
 // One soldier steps in and out twice a second for ten seconds.
 let low=1,high=0
 now=.6
 for(let i=0;i<300;i++){
   now=easeCrowd(now,i%15<7?.62:.48,STEP)
   if(i>60){low=Math.min(low,now);high=Math.max(high,now)}
 }
 assert.ok(high-low<.01,'swing of '+(high-low))
 // The frame rate changes nothing that can be seen.
 let slow=.1,fast=.1
 for(let i=0;i<20;i++)slow=easeCrowd(slow,.9,.05)
 for(let i=0;i<140;i++)fast=easeCrowd(fast,.9,1/140)
 assert.ok(Math.abs(slow-fast)<.001)
})

test('aiming or climbing lets the raised view go at once',()=>{
 let now=1
 for(let i=0;i<12;i++)now=easeCrowd(now,0,STEP,true)
 assert.ok(now<.05)
 for(let i=0;i<20;i++)now=easeCrowd(now,0,STEP,true)
 assert.equal(now,0)
 // Whatever crowd is about, a free view keeps none of it.
 assert.equal(easeCrowd(0,1,STEP,true),0)
})

test('the hidden part of the player shares the skinning of his body and keeps his place on the screen',()=>{
 assert.ok(S.veilVert.startsWith(S.artVert.slice(0,S.artVert.lastIndexOf('void main'))))
 assert.match(S.veilVert,/gl_Position=viewProjection\*vec4\(pos,1\.\);\s+gl_Position\.z=/)
 assert.doesNotMatch(S.veilFrag,/\bdiscard\b/)
})
test('the height key first shows the other view, then holds this one, then lets go',()=>{
 assert.deepEqual([nextHeight('auto','low'),nextHeight('high','low'),nextHeight('low','low')],['high','low','auto'])
 assert.deepEqual([nextHeight('auto','high'),nextHeight('low','high'),nextHeight('high','high')],['low','high','auto'])
})
test('a chosen height arrives soon, stays, and never overshoots',()=>{
 for(const goal of [0,1]){
   let now=1-goal
   for(let i=0;i<45;i++){const next=easeHeight(now,goal,STEP);assert.ok(Math.abs(next-goal)<=Math.abs(now-goal));now=next}
   assert.equal(Math.abs(now-goal)<.01,true)
   for(let i=0;i<60;i++)now=easeHeight(now,goal,STEP)
   assert.equal(now,goal)
 }
})
