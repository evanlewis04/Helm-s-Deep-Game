import assert from 'node:assert/strict'
import test from 'node:test'
import {LEVELS,Pace} from '../src/render/pace'

/** A screen that shows a frame on its next refresh, and a chip with a fixed and a per-pixel cost. */
function play(p:Pace,seconds:number,chip:(t:number)=>{fixed:number;pixels:number},{hz=60,cpu=5,timer=true,slips=0}={}){
 const step=1000/hz;let changes=0,frames=0,low=0,soft=0
 for(let t=0;t<seconds*1000;){
  const c=chip(t/1000),gpu=c.fixed+c.pixels*p.share**2,ms=(Math.max(1,Math.ceil(Math.max(gpu+1.2,cpu)/step))+(slips&&frames%slips===slips-1?1:0))*step
  if(p.frame(ms,cpu,timer?gpu:0))changes++
  t+=ms;frames++;low=Math.max(low,p.level);if(p.level)soft+=ms/1000
 }
 return {changes,fps:frames/seconds,low,soft}
}
test('a chip that just misses the screen gives up a little sharpness and doubles its rate',()=>{
 for(const timer of [true,false]){
  const p=new Pace(3);play(p,8,()=>({fixed:5,pixels:13}),{timer})
  assert.ok(p.level>0&&p.level<=2,`${timer} ${p.level}`)
  assert.ok(play(p,20,()=>({fixed:5,pixels:13}),{timer}).fps>55)
 }
})
test('a fast chip and a high refresh rate keep every pixel',()=>{
 for(const hz of [50,60,120,144]){const p=new Pace(3),r=play(p,60,()=>({fixed:3,pixels:7}),{hz});assert.equal(p.level,0);assert.equal(r.changes,0)}
})
test('whatever else holds the frames back is no reason to blur the picture',()=>{
 const cases:[string,number,number,number,number][]=[
  // name, fixed and pixel cost of the chip, script, screen
  ['a slow processor and a light chip',2,4,28,60],['a slow processor and a busy chip',4,16,28,60],
  ['a battery saver at 30',4,14,5,30],['a battery saver at 30, light',2,6,5,30],['a 40 Hz screen',4,12,5,40],['nothing but fixed cost',17,.01,6,60]]
 for(const [name,fixed,pixels,cpu,hz] of cases)for(const timer of [true,false]){
  const p=new Pace(4),r=play(p,120,()=>({fixed,pixels}),{cpu,hz,timer})
  assert.equal(p.level,0,name);assert.ok(r.soft<=8&&r.changes<=6,`${name} ${timer} ${r.soft} ${r.changes}`)
 }
})
test('sharpness returns after a heavy scene',()=>{
 const p=new Pace(3);play(p,20,()=>({fixed:5,pixels:16}));assert.ok(p.level>0)
 play(p,40,()=>({fixed:3,pixels:6}));assert.equal(p.level,0)
 // Two or three late frames in a hundred happen in any browser.
 for(const slips of [50,33]){const q=new Pace(3);play(q,20,()=>({fixed:5,pixels:16}),{slips});assert.ok(q.level>0);play(q,50,()=>({fixed:3,pixels:6}),{slips});assert.equal(q.level,0,String(slips))}
 // A slow processor afterwards does not keep it soft either.
 const c=new Pace(3);play(c,20,()=>({fixed:5,pixels:16}));assert.ok(c.level>0);play(c,60,()=>({fixed:3,pixels:6}),{cpu:28});assert.equal(c.level,0)
 // A night of ups and downs must not teach it to stay soft.
 const n=new Pace(3);for(let i=0;i<20;i++){play(n,20,()=>({fixed:5,pixels:14}),{slips:50});play(n,30,()=>({fixed:3,pixels:6}),{slips:50})}
 assert.equal(n.level,0)
})
test('it settles instead of swinging to and fro',()=>{
 // The next level up would be late again.
 const p=new Pace(3),r=play(p,300,()=>({fixed:5,pixels:13.5}))
 assert.ok(r.changes<=12,'changes '+r.changes);assert.ok(r.fps>54)
})
test('it never goes below its floor, and a pause or a hitch counts for nothing',()=>{
 const p=new Pace(2);play(p,60,()=>({fixed:4,pixels:39}));assert.equal(p.level,2);assert.equal(p.share,LEVELS[2])
 p.reset();assert.equal(p.share,1)
 const q=new Pace(3);for(let i=0;i<400;i++)q.frame(i%8?16.7:900,5,8);assert.equal(q.level,0)
 q.frame(NaN,5,8);q.frame(-3,5,8);assert.equal(q.level,0)
})
