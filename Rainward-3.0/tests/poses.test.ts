import assert from 'node:assert/strict'
import test from 'node:test'
import {JOINTS,pose,buildModel,type Pose} from '../src/art'
import {weaponLabel} from '../src/ui/glyph'
import {Fighter} from '../src/sim/core'
import {Poses,poseRate} from '../src/render/poses'

const man=()=>new Fighter(17,'raider','ash')
const idle=():Pose=>({time:0,stride:.3,speed:.5,action:'idle',progress:0,variant:0,aim:0,mounted:false})
const stride=JOINTS*12
test('the R hint names the actual melee kit on every switchable fighter',()=>{
 for(const who of ['tor','rider','vark','raider','climber','pikeman','serin','warden','runner'] as const){
   const {label}=weaponLabel(who,false)
   assert.equal(weaponLabel(who,true).swap,'<kbd>R</kbd> '+label)
   assert.equal(weaponLabel(who,true).icon,'bow')
 }
 assert.equal(weaponLabel('tor',false).label,'War hammer')
 assert.equal(weaponLabel('climber',false).label,'Hook blade')
 for(const who of ['kesh','vela','rusk'] as const)assert.equal(weaponLabel(who,true).swap,'RMB · Focus')
})
test('the developer firebrand can draw a visible bow and put the lantern away',()=>{
 const a=new Float32Array(stride)
 const shown=(bone:number)=>Math.hypot(a[bone*12],a[bone*12+4],a[bone*12+8])>.1
 for(const lod of [0,1,2] as const){
   const mesh=buildModel('runner',lod)
   assert.ok(mesh.joints.includes(21)&&mesh.joints.includes(15))
 }
 pose('runner',idle(),a)
 assert.ok(!shown(21)&&shown(15))
 pose('runner',{...idle(),action:'shoot',progress:.55,bow:true},a)
 assert.ok(shown(21)&&!shown(15))
})
test('near combatants, stairs in reach, heroes, and attacking the player keep full frequency',()=>{
 const f=man()
 // Nobody within thirty metres is slower than every second frame.
 assert.equal(poseRate(f,1,19,false),0)
 assert.equal(poseRate(f,1,29,false),30)
 assert.equal(poseRate(f,2,29.5,false),30)
 assert.equal(poseRate(f,2,40,false),16)
 assert.equal(poseRate(f,2,50,false),12)
 for(const patch of [{elite:true},{target:0},{carry:.5},{link:{index:1,dir:1,value:.34}}]){
   const u=Object.assign(man(),patch)
   assert.equal(poseRate(u,2,50,false),0)
 }
 assert.equal(poseRate(new Fighter(0,'warden','ward'),2,50,false),0)
})
test('distant poses allow row compaction while keeping impact, model and respawn changes immediate',()=>{
 const cache=new Poses(),a=new Float32Array(4*stride),f=man(),p=idle()
 const sample=(i:number)=>cache.write(f,p,2,60,false,3.0,a,i)
 f.timeAlive=4
 sample(0);sample(2)
 assert.deepEqual(a.slice(0,stride),a.slice(2*stride,3*stride))
 assert.equal(cache.reused,1)
 f.action=p.action='hit';sample(0)
 assert.equal(cache.solved,2)
 f.assault='climber';sample(1)
 assert.equal(cache.solved,3)
 f.timeAlive=0;sample(1)
 assert.equal(cache.solved,4)
 cache.reset(true);sample(2)
 assert.equal(cache.solved,1)
 assert.equal(cache.reused,0)
})
test('the horse and rider always share a phase and mounting invalidates the previous pose',()=>{
 const cache=new Poses(),a=new Float32Array(4*stride),f=man(),p=idle()
 cache.write(f,p,2,50,false,2,a,0)
 f.mounted=p.mounted=true
 f.action=p.action='ride'
 cache.write(f,p,2,50,false,2,a,0)
 cache.write(f,p,2,50,false,2,a,2)
 assert.deepEqual(a.slice(0,2*stride),a.slice(2*stride))
 assert.equal(cache.solved,3)
 assert.equal(cache.reused,2)
 const horse=new Float32Array(stride)
 pose('horse',p,horse)
 assert.deepEqual(a.slice(stride,2*stride),horse)
})
