import assert from 'node:assert/strict'
import test from 'node:test'
import {JOINTS,pose,type Look,type Pose} from '../src/art'
import {Poise} from '../src/art/rig'
import {Bearings} from '../src/render/poses'
import {Battle} from '../src/sim/battle'
import {defaultMatch,infantry,kits,neutral,turn,type Input} from '../src/sim/core'
import {stature} from '../src/sim/ballistics'

const {hypot,max,abs,sin,cos,atan2,PI}=Math
const m=new Float32Array(JOINTS*12)
/** A point in one joint's own frame, in the actor's space. */
const at=(j:number,y=0)=>[0,4,8].map(k=>m[j*12+k+1]*y+m[j*12+k+3])
const gap=(a:number[],b:number[])=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
const size=(j:number)=>hypot(m[j*12],m[j*12+4],m[j*12+8])
/** Distance from the off hand to the haft, and how far along the haft it is. */
function haft(){
 const a=at(15),b=at(15,1),h=at(8),l=gap(a,b)
 const u=[0,1,2].map(i=>(b[i]-a[i])/l),v=[0,1,2].map(i=>h[i]-a[i])
 const along=u[0]*v[0]+u[1]*v[1]+u[2]*v[2]
 return {off:hypot(v[0]-u[0]*along,v[1]-u[1]*along,v[2]-u[2]*along),along:along/l}
}
const looks:Look[]=['warden','raider','serin','kesh','tor','vela','rider','vark','runner','rusk','gorv','pikeman','climber','goblin','hillman','mauler','bowman','troll']
const pairs=new Set<Look>(['tor','gorv','mauler','hillman','pikeman'])
const shields=new Set<Look>(['warden','raider','serin','rider'])
const wood:Partial<Record<Look,[number,number]>>={tor:[-.28,0],gorv:[-.38,0],mauler:[-.33,0],hillman:[-.33,0],pikeman:[.1,1]}
const beats:[Pose['action'],number][]=[['idle',1],['block',1],['swing',9],['hit',6],['cast',9],['leap',5]]

test('every weapon stays in the hands in all directions, actions and phases',()=>{
 let samples=0
 for(const look of looks)for(const [action,n] of [...beats,['idle',5]] as typeof beats)for(let d=0;d<8;d++)for(const speed of [0,.4,1])
 for(let i=0;i<n;i++)for(let variant=0;variant<(action==='swing'?3:1);variant++)for(const stride of [.12,.62]){
  if(!speed&&d)continue
  const v=n>1?i/(n-1):0,dodge=action==='idle'&&n>1
  pose(look,{time:2.3+i*.07,stride,speed,action,progress:v,variant,aim:0,mounted:false,style:d,travel:d*PI/4,evade:dodge?1-v:0,hops:1,heading:0,turn:0,hitSide:d&1?1:-1},m)
  samples++
  const note=`${look} ${action}${dodge?' dodge':''} ${v.toFixed(2)} direction ${d*45} speed ${speed} variant ${variant}`
  assert.ok(m.every(Number.isFinite),note)
  if(size(15)>.05)assert.ok(gap(at(5),at(15))<(look==='rider'?.32:.015),'weapon out of the right hand: '+note)
  if(shields.has(look)||look==='vark')assert.ok(gap(at(8),at(16))<.015,'shield out of the left hand: '+note)
  if(pairs.has(look)&&!(look==='gorv'&&action==='cast')){
   const h=haft(),[lo,hi]=wood[look]!
   assert.ok(h.off<.015,'off hand '+(100*h.off).toFixed(1)+' cm from the haft: '+note)
   assert.ok(h.along>=lo&&h.along<=hi,'off hand off the end of the wood: '+note)
  }
 }
 assert.ok(samples>20000)
})

test('the warlord lifts the horn to his mouth and puts it away',()=>{
 const look:Look='gorv',call=(action:Pose['action'],progress:number)=>pose(look,{time:1,stride:.2,speed:0,action,progress,variant:0,aim:0,mounted:false},m)
 call('idle',0);assert.ok(size(23)<.01)
 call('cast',.5);assert.ok(size(23)>.9)
 assert.ok(gap(at(23),at(8))<.001,'the horn is held in the left hand')
 // The mouthpiece meets the face, the bell opens ahead, the cleaver hangs low.
 const head=at(2),lips=at(23),bell=[0,4,8].map(k=>m[23*12+k+2])
 assert.ok(gap(head,lips)<.3,'mouthpiece '+gap(head,lips).toFixed(2)+' m from the head joint')
 assert.ok(bell[2]>.6*size(23))
 assert.ok(gap(at(5),at(15))<.001)
 assert.ok(at(15,.9)[1]<at(5)[1],'the cleaver points at the ground')
 call('cast',1);assert.ok(size(23)<.01)
})

type Beat=[number,Partial<Input>,'hit'?]
const scripts:Record<string,Beat[]>={
 starts:[[.5,{}],[.6,{forward:1}],[.5,{}]],
 turns:[[.6,{forward:1}],[.5,{right:1}],[.5,{forward:-1}],[.5,{right:-1}],[.4,{forward:1}],[.4,{forward:-1}]],
 guarded:[[.4,{}],[.4,{block:true}],[.5,{block:true,right:1}],[.5,{block:true,forward:-1}],[.5,{}]],
 cancel:[[.4,{forward:1}],[.25,{attack:true}],[.05,{evade:true,right:1}],[.6,{right:1}],[.5,{attack:true}],[.5,{block:true}]],
 struck:[[.3,{forward:1}],[.3,{attack:true}],[.6,{},'hit'],[.5,{block:true}],[.6,{},'hit']],
 switch:[[.4,{forward:1}],[.034,{bow:true}],[.7,{forward:1}],[1,{attack:true}],[.034,{bow:true}],[.7,{forward:1}]],
 heavy:[[.4,{}],[.034,{heavy:true}],[1.6,{}],[.4,{forward:1}],[.034,{heavy:true}],[.3,{forward:1}],[.05,{evade:true,right:1}],[.6,{}],[.034,{heavy:true}],[.4,{}],[.6,{},'hit']],
 saddle:[[.4,{}],[.034,{mount:true}],[.8,{forward:1}],[.6,{}],[.034,{mount:true}],[.6,{}]]
}
/** Plays input through the real battle and yields the drawn body at 60 Hz. */
function* play(look:Look,name:string){
 const role=infantry(look)?'raider':look
 const b=new Battle({...defaultMatch,side:kits[role as keyof typeof kits].side,density:.5,assault:role==='raider'?look:undefined} as ConstructorParameters<typeof Battle>[0],'wall',role as never,'field')
 const p=b.player,men=new Bearings()
 b.units.length=1;b.place(p,10,30);p.shield=99;p.yaw=p.oldYaw=0;p.cd=p.cool=0;b.faceYaw=0
 Object.defineProperty(b,'mountReady',{get:()=>true,configurable:true})
 const scale=stature(p)
 for(const [seconds,input,event] of scripts[name]){
  if(event){p.stun=.36;p.act('hit',.36);p.hitSide=.7;p.guard=0}
  for(let s=0;s<max(1,Math.round(seconds*30));s++){
   if(event&&p.stun<=0&&p.action==='hit')p.act('idle')
   const once=input.bow||input.mount||input.evade
   b.step({...neutral(0,.1),...(once&&s?{}:input)});p.hp=p.max
   for(const a of [.5,1]){
    const man=men.of(p,b.time+a/30,a,scale)
    pose(look,man.pose,m)
    yield {yaw:man.yaw,action:p.action,progress:man.pose.progress,mounted:p.mounted,bow:p.bow}
   }
  }
 }
}

test('hands, hafts and bodies never jump between two frames',()=>{
 // A full swing moves the fist about 25 cm in a frame and a blade about 60.
 const cast:[Look,string[]][]=[
  ['warden',Object.keys(scripts)],['serin',Object.keys(scripts)],['tor',Object.keys(scripts)],
  ['gorv',['turns','guarded','cancel','struck','switch','heavy']],['vark',['turns','cancel','switch','heavy']],['raider',['turns','cancel','switch','heavy']],
  ['pikeman',['starts','turns','cancel','struck','heavy']],['vela',['turns','cancel','saddle']]]
 for(const [look,names] of cast)for(const name of names){
  let last:number[][]|undefined,yaw=0
  for(const f of play(look,name)){
   const s=sin(f.yaw),c=cos(f.yaw),turned=(q:number[])=>[q[0]*c+q[2]*s,q[1],q[2]*c-q[0]*s]
   const now=[at(5),at(8),at(15,.8),at(1,.45),at(2,.14)].map(turned),note=`${look} ${name} ${f.action} ${f.progress.toFixed(2)}`
   if(last){
    const [right,left,tip,chest,head]=now.map((q,i)=>gap(q,last![i]))
    assert.ok(right<.38&&left<.38,`hand moved ${(100*max(right,left)).toFixed(0)} cm: ${note}`)
    assert.ok(tip<.75,`weapon moved ${(100*tip).toFixed(0)} cm: ${note}`)
    assert.ok(max(chest,head)<.26,`body moved ${(100*max(chest,head)).toFixed(0)} cm: ${note}`)
    assert.ok(abs(turn(yaw,f.yaw))<.4,`turned ${(abs(turn(yaw,f.yaw))*180/PI).toFixed(0)} degrees: ${note}`)
   }
   last=now;yaw=f.yaw
   // The grip holds in the middle of a blend as it does at either end.
   // Only in and out of the saddle, or with a bow, is the off hand on its way elsewhere.
   if(pairs.has(look)&&!f.mounted&&!f.bow&&name!=='switch'&&name!=='saddle'&&!(look==='gorv'&&f.action==='cast'))
    assert.ok(haft().off<.015,`off hand ${(100*haft().off).toFixed(1)} cm from the haft: ${note}`)
  }
 }
})

test('travel swings through the shortest arc and settles on the true course',()=>{
 const b=new Battle({...defaultMatch,density:.5},'wall','warden','field'),p=b.player,men=new Bearings()
 b.units.length=1;p.yaw=p.oldYaw=0;p.speed=.7
 const face=(a:number)=>{p.dx=sin(a);p.dz=cos(a)}
 face(PI-.2)
 let t=1;for(let i=0;i<60;i++)men.of(p,t+=1/60,1,1)
 face(-PI+.2);let seen=0
 for(let i=0;i<60;i++){
  const way=men.of(p,t+=1/60,1,1).pose.travel!
  // Four tenths of a radian the short way, never round through the front.
  seen=max(seen,abs(turn(PI,way)));assert.ok(cos(way)<-.9)
 }
 assert.ok(seen<=.21)
 assert.ok(abs(turn(atan2(p.dx,p.dz),men.of(p,t+=1/60,1,1).pose.travel!))<.01)
})

test('without a memory pose() is a pure function, and a settled memory agrees with it',()=>{
 const p:Pose={time:3,stride:.3,speed:.6,action:'swing',progress:.55,variant:1,aim:0,mounted:false,travel:1}
 for(const look of looks){
  const a=new Float32Array(288),b=new Float32Array(288),c=new Float32Array(288),poise=new Poise()
  pose(look,p,a);pose(look,{...p,action:'block',poise},b)
  for(let i=0;i<40;i++)pose(look,{...p,time:3+(i-39)/60,poise},c)
  pose(look,p,b);assert.deepEqual(a,b,look)
  for(let i=0;i<288;i++)assert.ok(abs(a[i]-c[i])<1e-3,`${look} joint ${i/12|0}: ${a[i]} ${c[i]}`)
 }
})
