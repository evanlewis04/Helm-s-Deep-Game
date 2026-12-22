import test from 'node:test'
import assert from 'node:assert/strict'
import {rate,synth,voiceKeys} from '../src/audio/bank'
import {orchestration,parts,cycle} from '../src/audio/score'
import {floorVoice} from '../src/audio/surface'
import {cuts} from '../src/audio/cuts'
import {road,roadY} from '../src/sim/roads'
import {hoofContacts,hoofStance,hoofStart} from '../src/hoof'
import {Battle} from '../src/sim/battle'
import {hurt} from '../src/sim/combat'
import {defaultMatch,phases} from '../src/sim/core'

test('impact instruments have a finite transient and decay without clip or loop clicks',()=>{
 const levels=new Map<string,number>()
 for(const key of voiceKeys){
   const data=synth(key)
   let square=0,peak=0,ring=0
   for(let i=0;i<data.length;i++){
     const v=data[i]
     square+=v*v;peak=Math.max(peak,Math.abs(v))
     if(i>.25*rate)ring+=v*v
   }
   assert.ok(Math.abs(data[0])<.00001&&Math.abs(data.at(-1)!)<.0003,key)
   assert.ok(square>1&&peak<.94&&peak>.82,key)
   levels.set(key,ring)
 }
 assert.ok(levels.get('parry')!>levels.get('bind')!*4)
 assert.deepEqual(synth('hoof'),synth('hoof'))
})
test('hoof contacts match the four support starts over a loop and separate at speed',()=>{
 for(const [speed,run,stride,steps] of [[.28,0,1.44,23],[1,1,4.9,11]]){
   const counts=[0,0,0,0]
   for(let j=0;j<steps;j++){
     const old=j/steps,now=(j+1)%steps/steps
     const mask=hoofContacts(old,now,speed)
     for(let k=0;k<4;k++)if(mask&1<<k){
       counts[k]++
       const phase=hoofStart(k,run,hoofStance(k,run,stride))
       assert.ok((now-phase+1)%1<1/steps+.001)
     }
   }
   assert.deepEqual(counts,[1,1,1,1])
 }
 assert.equal(hoofContacts(.17,.17,.99),0)
 assert.equal(hoofContacts(.12,.48,.01),0)
})
test('the same 96-second orchestration plays through the watch, a break at impact and the cavalry',()=>{
 assert.equal(cycle,96)
 assert.deepEqual(parts,['ground','march','signal','crown'])
 const c={phase:'rain' as const,held:false,charge:false,pressure:.36,fuse:-1,after:14,time:88}
 for(const phase of phases)for(let time=0;time<300;time++){
   const v=orchestration({...c,phase,time})
   assert.ok(v.every(x=>Number.isFinite(x)&&x>=0&&x<1.1))
 }
 assert.deepEqual(orchestration(c).slice(1),[0,0,0])
 assert.ok(orchestration({...c,phase:'wall'})[1]>.45)
 assert.ok(orchestration({...c,phase:'fuse',fuse:2})[1]>.87)
 assert.deepEqual(orchestration({...c,phase:'fuse',fuse:.55}),[0,0,0,0])
 assert.deepEqual(orchestration({...c,phase:'breach',after:.52}),[0,0,0,0])
 assert.ok(orchestration({...c,phase:'breach',after:.52,held:true})[0]>.1)
 assert.ok(orchestration({...c,phase:'breach',after:3})[1]<.1)
 assert.ok(orchestration({...c,phase:'dawn'})[3]>orchestration({...c,phase:'sortie',charge:true})[3])
})
test('footsteps follow the bent road, gate timbers, breach and valley',()=>{
 for(let z=4;z<37;z+=.24){
   assert.equal(floorVoice({...road(z,1.5),y:roadY(z)}),'stoneStep')
   assert.equal(floorVoice({x:26,y:0,z}),'mud')
 }
 for(const x of [-23.64,-27])assert.equal(floorVoice({x,y:8,z:0}),'woodStep')
 assert.equal(floorVoice({x:13,y:8,z:0}),'stoneStep')
 assert.equal(floorVoice({x:13,y:0,z:0}),'mud')
})
test('the foley sheet leaves a guard between all one-shots',()=>{
 let end=0
 for(const [offset,duration] of Object.values(cuts)){
   assert.ok(offset-end>.04);end=offset+duration
 }
 assert.ok(cuts.boom[1]>3&&cuts.rockfall[1]>cuts.boom[1])
})
test('a close riposte, ordinary shield catch and long-range arrow carry distinct feedback',()=>{
 const b=new Battle(defaultMatch,'breach')
 const p=b.player
 b.units.length=1
 p.place(1,0,-15,0)
 const foe=b.create('raider',1,-13.1)
 for(const [hold,far,expected] of [[.15,0,1],[.4,0,.6],[.13,1,.6]]){
   p.guard=hold;p.shield=0;foe.shield=0
   foe.place(1,0,far?14:-13.1,Math.PI)
   hurt(b,p,foe,32,0)
   const last=b.effects.at(-1)!
   assert.deepEqual([last.kind,last.source,last.target,last.power],['parry',foe.id,p.id,expected])
 }
})
