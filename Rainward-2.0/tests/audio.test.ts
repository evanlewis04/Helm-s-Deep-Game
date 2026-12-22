import test from 'node:test'
import assert from 'node:assert/strict'
import {rate,synth,voiceKeys} from '../src/audio/bank'
import {phrase} from '../src/audio/score'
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
test('the lead leaves room for the watch and the opening of the relief is distinct',()=>{
 for(const phase of phases)for(let k=0;k<256;k++){
   const a=phrase(phase,k)
   assert.ok(a.step>.28&&a.step<=.61&&a.drive<1)
   assert.ok(a.root>=0&&a.root<300&&a.lead>=0&&a.lead<750)
   if(phase==='rain')assert.equal(a.drive+a.lead,0)
 }
 assert.ok(phrase('dawn',0).lead>phrase('wall',0).lead)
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
