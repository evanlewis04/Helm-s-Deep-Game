import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {Field,FUSE,GATE,KEEP} from '../src/sim/field'
import {defaultMatch,neutral,at,dist,soldier,STEP,type Phase,type Side,type Input,type Role} from '../src/sim/core'
import {animateAttack,hurt,startAttack,power,vaultPlan,updateFlight} from '../src/sim/combat'
import {Replay} from '../src/sim/replay'

/** Keep director, grid, input and combat live, isolating only the company under test. */
function duel(side:Side='ward',role:Role=soldier(side),phase:Phase='wall'){
 const b=new Battle({...defaultMatch,side,density:.5},phase,role)
 b.units.length=1
 b.place(b.player,26,-.8)
 b.player.shield=0;b.player.yaw=b.faceYaw=0
 b.crowd.prepare()
 return b
}
function step(b:Battle,n:number,controls:Partial<Input>={}){
 for(let i=0;i<n;i++)b.step({...neutral(b.faceYaw,b.facePitch),...controls})
}
test('a decision starts an AI swing, the windup survives locomotion, and contact deals damage',()=>{
 const b=duel(),p=b.player,u=b.create('raider',p.x,p.z+1.63)
 u.cd=u.shield=0;u.decision=0
 step(b,1)
 assert.equal(u.target,p.id);assert.equal(u.action,'swing')
 assert.equal(u.progress,0);assert.equal(p.hp,p.max)
 step(b,14);assert.equal(u.action,'swing');assert.equal(p.hp,p.max)
 step(b,11);assert.ok(u.landed&&p.hp<p.max)
 const left=p.hp;step(b,9);assert.equal(p.hp,left)
})
test('a last-second block parries and interrupts, a held guard mitigates, the rear stays open',()=>{
 const b=duel(),p=b.player,v=b.create('raider',p.x,p.z+1.6)
 v.cd=v.shield=0;v.decision=0
 step(b,16);step(b,7,{block:true})
 assert.equal(p.hp,p.max);assert.ok(v.stun>0);assert.equal(b.hitText,'Parry')
 p.shield=0;p.guard=.8
 hurt(b,p,v,40,1);const blocked=p.max-p.hp
 assert.ok(blocked>0&&blocked<5)
 p.shield=0;p.yaw=Math.PI
 const prev=p.hp
 hurt(b,p,v,40,1)
 assert.ok(prev-p.hp>24)
})
test('defeating an isolated opponent pays no renown, advancing a field objective does',()=>{
 const b=duel(),p=b.player
 b.renown=0
 const v=b.create('raider',p.x,p.z+1.6);v.shield=0
 hurt(b,v,p,1000,0)
 assert.equal(b.kills,1);assert.equal(b.renown,0)
 step(b,50);assert.ok(b.renown>1)
})
test('falling clears the hit flash and the hero returns to infantry',()=>{
 const b=duel('ward','tor');const p=b.player
 hurt(b,p,null,999,0)
 assert.equal(p.action,'fall');assert.equal(p.alive,false)
 step(b,14);assert.equal(p.hurt,0)
 step(b,112);assert.ok(p.alive);assert.equal(p.role,'warden');assert.equal(p.hp,p.max)
 assert.equal(b.deaths,1)
})
test('hero eligibility, side and late support are gated independently from debug spawns',()=>{
 const b=duel()
 assert.equal(b.select('serin'),false)
 b.earn(1000,'Objective');assert.ok(b.unlocked)
 assert.equal(b.select('vark'),false);assert.equal(b.select('vela'),false)
 b.player.link={index:0,value:.75,dir:1};assert.equal(b.select('serin'),false)
 b.player.link=null;assert.ok(b.select('serin'))
 assert.equal(b.swaps,1);assert.equal(b.renown,0);assert.equal(b.unlocked,false)
 const attacker=duel('ash')
 attacker.earn(1000,'Escort')
 assert.deepEqual(attacker.heroes,['vark','rusk','gorv']);assert.ok(attacker.select('vark'))
 const end=duel('ward','warden','dawn');end.earn(1000,'Escort');assert.ok(end.select('vela'))
})
test('assault ladders add distinct directed paths and remove paths immediately on collapse',()=>{
 const f=new Field()
 // Isolate ladder topology using a short approach. The long bridge detour remains possible.
 for(const l of f.ladders){
   const before=f.pathLength(l.foot,l.top,'ash'),guard=f.pathLength(l.foot,l.top,'ward')
   l.locked=true;f.invalidate(true)
   assert.ok(f.pathLength(l.foot,l.top,'ash')<15)
   assert.ok(f.pathLength(l.foot,l.top,'ward')>15)
   l.locked=false;f.invalidate(true);assert.equal(f.pathLength(l.foot,l.top,'ash'),before)
   assert.equal(f.pathLength(l.foot,l.top,'ward'),guard)
   assert.ok(before>16)
 }
})
test('hold to raise, climb and land once even if E is held past the top',()=>{
 const b=duel('ash'),l=b.field.ladders[1],p=b.player
 b.place(p,l.x,l.foot.z)
 let outside=0
 for(let i=0;i<172;i++){
   step(b,1,{use:true,yaw:Math.PI})
   if(p.link&&p.y<8.46){assert.ok(p.z>3.28||p.z<2.12);outside++}
 }
 assert.ok(outside>45)
 assert.ok(l.locked);assert.equal(b.climbs,1);assert.equal(p.link,null)
 assert.equal(p.y,8);assert.ok(p.z<2)
})
test('repelling a ladder keeps the defender on the wall and deposits climbers outside',()=>{
 const b=duel(),l=b.field.ladders[1],p=b.player
 b.place(p,l.x,1.3)
 l.locked=true;l.lift=1;b.field.invalidate()
 const u=b.create('raider',l.x,5)
 assert.ok(b.climb(u,l,1))
 step(b,46,{use:true});assert.equal(b.pushTotal,1);assert.ok(l.cooldown>0)
 assert.ok(!l.locked&&p.y===8&&u.link===null&&u.flight?.type==='drop')
 step(b,29);assert.equal(u.y,0);assert.ok(u.z>3)
})
test('intact stone blocks the spillway, a blast opens the same line, flanks stay solid',()=>{
 const f=new Field(),inner=at(13,-11),outer=at(13,11)
 assert.equal(f.clear(outer,inner),false)
 const old=f.pathLength(outer,inner,'ash')
 f.broken=true;f.rebuild()
 assert.ok(f.clear(outer,inner));assert.ok(f.pathLength(outer,inner,'ash')<old)
 assert.ok(!f.clear(at(20,9),at(20,-9)))
 assert.ok(!f.walkable(17.6,-2));assert.ok(f.walkable(13,-2))
})
test('the courier can be stopped in either rule set, only What If saves the wall',()=>{
 for(const mode of ['chronicle','free'] as const){
   const b=duel('ward','warden','fuse')
   b.m.mode=mode;step(b,1)
   const u=b.d.courier!;assert.ok(u)
   u.shield=0;hurt(b,u,b.player,900,0);step(b,1)
   assert.equal(b.d.intercept,true);assert.equal(b.d.ledger.length,1)
   assert.ok(Math.abs(b.d.timeToBlast-(mode==='chronicle'?13:4))<1e-7)
   step(b,403)
   assert.equal(b.phase,'breach');assert.equal(b.field.broken,mode==='chronicle')
   assert.equal(b.effects.filter(e=>e.kind==='blast').length,mode==='chronicle'?1:0)
   assert.equal(b.d.visited.filter(p=>p==='breach').length,1)
 }
})
test('courier reaches the spillway and the escort gains credit',()=>{
 const b=duel('ash','raider','fuse')
 b.m.mode='free';step(b,1)
 const u=b.d.courier!
 b.place(u,FUSE.x,FUSE.z+.55);step(b,2)
 assert.ok(b.d.ignition>0&&!b.d.intercept);assert.ok(b.renown>=34)
 step(b,148);assert.ok(b.field.broken);assert.equal(b.d.ledger[0].winner,'ash')
})
test('Kesh vault chains three heads and lands on a walkable surface, then enforces cooldown',()=>{
 const b=duel('ward','kesh'),p=b.player
 b.place(p,13,-16)
 for(let i=0;i<3;i++){const v=b.create('raider',13,-14+i*2);v.shield=0}
 const plan=vaultPlan(b,0);assert.equal(plan?.length,5)
 power(b,0);assert.equal(p.flight?.type,'leap')
 for(let i=0;i<45;i++)if(p.flight)updateFlight(b,p,STEP)
 assert.equal(p.flight,null);assert.ok(dist(p,plan!.at(-1)!)<.03);assert.ok(b.field.walkable(p.x,p.z))
 assert.ok(p.cool>0);power(b,Math.PI);assert.equal(p.flight,null)
})
test('F on stairs starts a shooting slide even while a regroup is offered',()=>{
 const b=duel('ward','kesh'),p=b.player
 b.place(p,-10,-7);b.offerRegroup()
 const u=b.create('raider',-10,-23);u.shield=0
 step(b,1,{secondary:true,yaw:Math.PI});assert.equal(p.flight?.type,'slide')
 for(let i=0;i<65;i++)if(p.flight)updateFlight(b,p,STEP,{...neutral(Math.PI,.43),attack:true})
 assert.equal(p.z,-22);assert.equal(p.y,0)
 assert.ok(b.shots.length>=2);assert.ok(p.dash>0)
})
test('Tor trades windup for stagger, distance reduces impact, a hero cannot erase an entire rank',()=>{
 const b=duel('ward','tor'),p=b.player
 const a=b.create('raider',24,-.8),v=b.create('raider',20,-.8)
 a.shield=v.shield=0;power(b,0)
 assert.equal(v.hp,v.max);assert.equal(a.hp,a.max)
 for(let i=0;i<16;i++)animateAttack(b,p,STEP)
 assert.ok(a.hp<v.hp&&a.hp>0&&v.hp<v.max)
 assert.ok(a.stun>1&&v.stun>.8&&p.cool>0)
})
test('rally and first light support allies, Vark actually moves through a line',()=>{
 for(const role of ['serin','vela'] as const){
   const b=duel('ward',role),p=b.player
   const ally=b.create('warden',25,-.8),foe=b.create('raider',24,-.8)
   ally.hp=10;foe.shield=0
   power(b,0)
   for(let i=0;i<15;i++)animateAttack(b,p,STEP)
   assert.ok(ally.hp>50&&ally.buff>0)
   assert.equal(foe.hp<foe.max,role==='vela')
 }
 const b=duel('ash','vark'),p=b.player
 b.place(p,14,-17);const u=b.create('warden',14,-13)
 u.shield=0;u.injury=-5;p.hp=102;power(b,0)
 for(let i=0;i<20;i++)if(p.flight)updateFlight(b,p,STEP)
 assert.ok(p.z> -10&&p.buff>0&&p.hp>102&&u.hp<u.max)
})
test('the horn raises the grating once and allows infantry to mount, dismount, or stay on foot',()=>{
 const b=duel('ward','warden','sortie'),p=b.player
 b.place(p,KEEP.x,KEEP.z)
 assert.ok(b.d.barred&&!b.field.open)
 step(b,1,{mount:true});assert.equal(p.mounted,false)
 step(b,60,{use:true});assert.ok(b.d.hornPrepared&&!b.field.open)
 step(b,198);assert.ok(b.field.open&&b.d.charge&&!b.d.barred)
 assert.equal(b.effects.filter(e=>e.kind==='horn').length,1)
 step(b,1,{mount:true});assert.equal(p.mounted,true)
 step(b,1,{mount:true});assert.equal(p.mounted,false)
 assert.ok(b.field.clear(at(-27,-2),GATE));assert.equal(p.role,'warden')
})
test('the fallen standard can be recovered or captured and is dropped after death',()=>{
 for(const side of ['ward','ash'] as const){
   const b=duel(side,soldier(side),'breach')
   b.d.bonus(side,1);step(b,1)
   assert.equal(b.d.order.task,'colours')
   const p=b.player,o=b.d.order
   b.place(p,o.x,o.z);step(b,46,{use:true})
   assert.ok(b.d.carried)
   if(side==='ash'){
     p.shield=0;hurt(b,p,null,1000,0);step(b,1)
     assert.ok(!b.d.carried&&!b.d.used)
   }else{
     b.place(p,o.x,o.z);step(b,1)
     assert.equal(b.d.ledger.length,2);assert.equal(b.d.ledger.at(-1)?.winner,side)
   }
 }
})
test('fresh seeded battles agree after steering, with no progression carried between them',()=>{
 const run=()=>{
   const b=new Battle({...defaultMatch,density:.5},'breach')
   const replay=new Replay()
   for(let i=0;i<188;i++)b.step(replay.command(b))
   return {state:b.state(),decisions:b.units.slice(7,10).map(u=>[u.x,u.z,u.target,u.hp])}
 }
 assert.deepEqual(run(),run())
 const b=new Battle({...defaultMatch})
 assert.equal(b.time,0);assert.equal(b.swaps,0);assert.equal(b.renown,0)
 assert.equal(b.d.ledger.length,0);assert.equal(b.d.result,null)
 assert.equal(b.d.gateHP,100);assert.equal(b.d.hornAt,-1)
 assert.ok(!b.field.open&&!b.field.broken&&b.field.ladders.every(l=>!l.locked))
})
