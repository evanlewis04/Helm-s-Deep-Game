import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {Replay} from '../src/sim/replay'
import {at,defaultMatch,dist,face,neutral,type Match,type Phase,type Side} from '../src/sim/core'
import {Field,FUSE,GATE,KEEP,grilles} from '../src/sim/field'
import {DOOR,FOOT,WINCH} from '../src/sim/postern'
import {stages} from '../src/sim/director'
import {freeze,thaw} from '../src/sim/snapshot'

const night=(side:Side,x:Partial<Match>={}):Match=>({...defaultMatch,side,mode:side==='ash'?'conquest':'stand',saga:true,seed:1,...x})
const ground=(front:0|1|2,postern=false)=>{const f=new Field(front>0);f.front=front;f.postern=postern;f.rebuild();return f}
/** Isengard with the ram at the gate and the player sent up the stair. */
function sneaking(x:Partial<Match>={}){
 const b=new Battle(night('ash',x),'breach'),j=b.d.job
 for(let i=0;i<30*190&&!j.live;i++){b.player.hp=b.player.max;b.step(neutral())}
 for(let i=0;i<30*120&&!j.slip.live;i++){
  j.z=Math.min(j.z,7.3);b.player.hp=b.player.max;b.step(neutral())
  if(!j.crew.length&&i>30){const s=j.cages[0];if(s){b.place(b.player,s.x+Math.sin(s.yaw)*1.5,s.z+Math.cos(s.yaw)*1.5);for(let k=0;k<200&&s.state!=='done';k++){b.player.stun=0;b.step({...neutral(),use:true})}}}
 }
 assert.ok(j.slip.live);return b
}
const lift=(b:Battle)=>{b.place(b.player,DOOR.x,DOOR.z+.3);for(let i=0;i<60&&!b.field.postern;i++)b.step({...neutral(),use:true});assert.ok(b.field.postern);b.step(neutral())}

test('the host is let into each part of the Hornburg only when the siege has come that far',()=>{
 const top=at(26,0),court=at(13,-15)
 assert.ok(ground(0).pathLength(top,court,'ash')>1e5,'the stairs are shut from the wall')
 assert.ok(ground(0).pathLength(top,court,'ward')<200,'but not to the garrison')
 const lower=ground(1)
 assert.ok(lower.pathLength(at(13,12),court,'ash')<60);assert.ok(lower.pathLength(court,KEEP,'ash')>1e5)
 assert.ok(lower.pathLength(court,KEEP,'ward')<200)
 assert.ok(ground(2).pathLength(court,KEEP,'ash')<200)
})
test('nobody of the host can push through a grille, and a guard can',()=>{
 for(const side of ['ash','ward'] as const){
  const b=new Battle(night(side),'wall'),p=b.player
  b.units.length=1;b.place(p,37,-4.4)
  for(let i=0;i<120;i++)b.field.move(p,0,-.05)
  assert.equal(p.z< -8,side==='ward',side)
 }
 const f=ground(0)
 for(const g of grilles){const x=(g.x0+g.x1)/2,z=(g.z0+g.z1)/2;assert.ok(f.barred(x,z,'ash'),g.name)}
})
test('the stages come in order, each on its own ground',()=>{
 const b=new Battle(night('ash')),r=new Replay('match'),seen:number[]=[],front:number[]=[]
 while(b.time<900&&!b.d.result){b.step(r.command(b));if(seen.at(-1)!==b.d.stage){seen.push(b.d.stage);front.push(b.field.front)}}
 assert.deepEqual(seen.slice(0,6),[0,1,2,3,4,5]);assert.deepEqual(front.slice(0,5),[0,0,1,1,2]);assert.equal(stages.length,7)
 assert.ok(b.field.broken)
})
test('direct starts open the ground they need',()=>{
 for(const [p,front] of [['wall',0],['fuse',0],['breach',1],['retreat',2],['sortie',2],['dawn',2]] as [Phase,number][])
  assert.equal(new Battle(night('ash'),p).field.front,front,p)
})
test('the goat stair leads to the winch once the grille is lifted, and not before',()=>{
 assert.ok(ground(1).pathLength(FOOT,DOOR,'ash')<40);assert.ok(ground(1).pathLength(FOOT,WINCH,'ash')>1e5)
 assert.ok(ground(1,true).pathLength(FOOT,WINCH,'ash')<80)
 // It is no way out for a garrison that has forgotten it.
 assert.ok(ground(1).barred(DOOR.x,1.4,'ward'))
 assert.ok(dist(WINCH,GATE)<12&&dist(DOOR,FUSE)>40)
})
test('a careful raider gets to the winch unseen, and the bar comes down',()=>{
 const b=sneaking(),j=b.d.job,s=j.slip,p=b.player
 assert.equal(s.pickets.length,4);assert.ok(b.d.gateHP>=70)
 lift(b);assert.equal(s.raised,false)
 // Each one is taken from behind.
 for(const u of s.pickets){
  for(let i=0;i<60&&u.alive;i++){b.place(p,u.x-Math.sin(u.yaw)*1.3,u.z-Math.cos(u.yaw)*1.3);p.yaw=face(p,u);p.px=p.x;p.pz=p.z;b.step({...neutral(p.yaw),use:true})}
  assert.ok(!u.alive&&!s.raised)
 }
 b.place(p,WINCH.x-.4,WINCH.z-1.3)
 for(let i=0;i<120&&!s.done;i++){p.stun=0;b.step({...neutral(),use:true})}
 assert.ok(s.done&&s.clean&&!s.live);assert.ok(b.d.gateHP<=25);assert.equal(j.step===2||j.step===3,true)
})
test('one who walks into plain sight is seen, and may still fight his way through',()=>{
 const b=sneaking(),s=b.d.job.slip,p=b.player
 lift(b)
 const u=s.pickets[0]
 for(let i=0;i<150&&!s.raised;i++){p.hp=p.max;b.place(p,u.x+Math.sin(u.yaw)*3,u.z+Math.cos(u.yaw)*3);b.step(neutral())}
 assert.ok(s.raised);assert.ok(s.pickets.length>4,'more of them come')
 for(let i=0;i<30*20&&!s.done;i++){p.hp=p.max;p.stun=0;b.place(p,WINCH.x-.4,WINCH.z-1.3);b.step({...neutral(),use:true})}
 assert.ok(s.done&&!s.clean);assert.equal(b.d.gateHP<=40,true)
})
test('left to others the winch is cut late',()=>{
 const b=sneaking(),s=b.d.job.slip
 for(let i=0;i<30*80&&!s.done;i++){b.player.hp=b.player.max;b.place(b.player,-9,45);b.step(neutral())}
 assert.ok(s.done&&!s.clean);assert.ok(b.d.gateHP<=60)
})
test('a night saved on the stair goes on as it was',()=>{
 const b=sneaking();lift(b)
 const c=thaw(JSON.parse(JSON.stringify(freeze(b))))
 for(let i=0;i<90;i++){b.step(neutral());c.step(neutral())}
 assert.equal(c.field.postern,true);assert.equal(c.d.job.slip.alert,b.d.job.slip.alert)
 assert.deepEqual(c.units.map(u=>[u.x,u.z,u.hp]),b.units.map(u=>[u.x,u.z,u.hp]))
})
test('raiders come up the stair against Rohan, and are worth stopping',()=>{
 const b=new Battle(night('ward'),'breach'),j=b.d.job
 for(let i=0;i<30*260&&!b.field.postern;i++){b.player.hp=b.player.max;b.step(neutral())}
 assert.ok(j.live);assert.ok(b.units.some(u=>u.company==='creeper'&&u.alive))
})
