import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {STEP,defaultMatch,kits,neutral,type Assault,type Role} from '../src/sim/core'
import {animateAttack,shootAt,startAttack,updateShots,bestAim} from '../src/sim/combat'
import {eyeLevel,shaftAt,stature} from '../src/sim/ballistics'

function range(role:Role='warden',sub:Assault='raider'){
 const side=kits[role].side
 const b=new Battle({...defaultMatch,side,density:.5,assault:sub},'wall',role)
 b.units.length=1
 const p=b.player
 b.place(p,13,6);p.bow=role!=='kesh'&&role!=='rusk';p.shield=0;p.yaw=0
 function add(d=14,role:Role=b.ward?'raider':'warden',sub:Assault='raider'){
   const v=b.create(role,13,6+d);v.assault=sub;v.yaw=Math.PI
   return v
 }
 function shot(v:typeof p,head=false){
   p.highAim=head;shootAt(b,p,v)
   for(let j=0;j<45&&b.shots.length;j++)updateShots(b,STEP)
   assert.equal(b.shots.length,0)
 }
 return {b,p,add,shot}
}
for(const role of ['warden','serin','kesh','tor','rider','raider','vark','runner','rusk'] as const){
 test(role+' bow kills standard infantry with one body or head hit from 1.8 to 69 m',()=>{
   for(const sub of (role==='raider'?['raider','climber','pikeman']:['raider']) as Assault[]){
     const {b,p,add,shot}=range(role,sub)
     p.mounted=role==='rider'
     for(const kind of (b.ward?['raider','pikeman','climber']:['raider']) as Assault[]){
       for(const d of [1.8,6,14,33,49,69])for(const head of [false,true]){
         b.units.length=1
         const v=add(d,undefined,kind)
         v.hp=v.max=200;v.shield=1;v.buff=1;v.elite=true
         v.guard=kind!=='raider'?1:0
         shot(v,head)
         assert.ok(!v.alive,`${sub} vs ${kind} ${d} m head=${head} ${b.hitText}`)
         assert.equal(b.hitText.includes('Headshot'),head)
       }
     }
   }
 })
}
test('only a board covering the impact can turn a shot, on either side',()=>{
 for(const role of ['warden','raider','kesh','rusk'] as const){
   for(const turn of [0,Math.PI/2,Math.PI])for(const head of [true,false]){
     const {b,add,shot}=range(role)
     const v=add();v.guard=.5;v.yaw+=turn
     shot(v,head)
     const blocked=!turn&&!head
     assert.equal(v.alive,blocked)
     if(blocked){assert.equal(v.hp,v.max);assert.equal(b.hitText,'Shield block')}
   }
 }
})
test('a real target above an idle board or carrying a ladder is vulnerable',()=>{
 const {p,add,shot}=range()
 for(let i=0;i<6;i++){
   const v=add(16)
   v.guard=1;v.crewSlot=i;v.carry=1
   shot(v);assert.ok(!v.alive)
 }
 const v=add(24);v.mounted=true;p.mounted=true
 shot(v);assert.ok(!v.alive)
})
test('a named captain, a named guard and a hero keep normal damage rules',()=>{
 for(const [source,target] of [['warden','rusk'],['warden','vark'],['raider','serin'],['raider','kesh'],['raider','warden']] as const){
   const {add,shot}=range(source)
   const v=add(18,target)
   if(target==='warden')v.company='ione'
   const hp=v.hp
   shot(v)
   assert.ok(v.hp>0&&v.hp<hp)
 }
})
test('an AI bow keeps the separate damage scale against either player',()=>{
 for(const role of ['raider','warden'] as const){
   const {b,p,add}=range(role)
   const v=add(20)
   shootAt(b,v,p);updateShots(b,.7)
   assert.ok(p.hp>p.max*.78&&p.hp<p.max)
 }
})
test('draw commits at release, flight is visible, a late sidestep dodges it',()=>{
 const {b,p,add}=range()
 const v=add(23)
 const input={...neutral(),attack:true,pivot:{height:1.47,offset:0,back:2.64}}
 startAttack(b,p,v,true,0)
 animateAttack(b,p,p.duration*.75,input)
 assert.equal(b.shots.length,0)
 animateAttack(b,p,p.duration*.09,input)
 assert.equal(b.shots.length,1)
 const s=b.shots[0],apex=shaftAt(s,.5)
 assert.ok(apex.y>(s.from.y+s.to.y)/2)
 updateShots(b,.17);assert.equal(v.hp,v.max)
 v.x+=1.55;updateShots(b,.4)
 assert.equal(v.hp,v.max);assert.equal(b.kills,0)
})
test('a nearer body or shield intercepts a shot before its intended target',()=>{
 for(const guard of [0,1]){
   const {b,add,shot}=range()
   const far=add(15),near=add(9)
   near.guard=guard
   shot(far)
   assert.equal(far.hp,far.max);assert.equal(near.alive,!!guard)
   assert.equal(b.kills,guard?0:1)
 }
})
test('a high arc clears the same guard and hits the exposed head',()=>{
 const {b,add,shot}=range()
 const far=add(25),near=add(9)
 near.guard=1;shot(far)
 assert.ok(!near.alive&&far.alive&&b.hitText.includes('Headshot'))
})
test('a free shot to one side misses, a solid wall stops even a locked shot',()=>{
 const {b,p,add,shot}=range('raider')
 const v=add(12);p.yaw=.3
 shootAt(b,p,null);updateShots(b,2)
 assert.equal(v.hp,v.max)
 b.place(p,13,8);b.place(v,13,-11)
 shot(v);assert.equal(v.hp,v.max)
 assert.ok(b.hitText.includes('Stone'))
})
test('the parapet supports a downward body shot and the valley an upward one',()=>{
 for(const role of ['raider','warden'] as const){
   const {b,p,add,shot}=range(role)
   const v=add(15)
   const upper=b.ward?p:v,lower=b.ward?v:p
   b.place(upper,13,1.91);b.place(lower,13,21)
   shot(v);assert.ok(!v.alive)
 }
})
test('a steady reticle above the shield selects the exposed head',()=>{
 const {b,p,add,shot}=range('kesh')
 const v=add();v.guard=.4;p.steady=.6
 const pitch=Math.atan2(1.47-eyeLevel(v)*stature(v),v.z-p.z)
 assert.equal(bestAim(b,0,pitch,{offset:0,height:1.47,back:2.64}),v)
 assert.ok(p.highAim&&p.precise)
 shot(v,true);assert.ok(!v.alive&&b.hitText.includes('Precision'))
})
