import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {Replay} from '../src/sim/replay'
import {at,defaultMatch,dist,neutral,type Match,type Side} from '../src/sim/core'
import {DEPOT,PARK,ramAt} from '../src/sim/job'
import {jobPitches} from '../src/sim/saga'

const night=(side:Side,x:Partial<Match>={}):Match=>({...defaultMatch,side,mode:side==='ash'?'conquest':'stand',saga:true,seed:1,...x})
/** A battle that has just reached the job. The player cannot fall. */
function ready(side:Side,x:Partial<Match>={}){
 const b=new Battle(night(side,x),'breach')
 for(let i=0;i<30*190&&!b.d.job.live;i++){b.player.hp=b.player.max;b.step(neutral())}
 assert.ok(b.d.job.live)
 return b
}
const open=(b:Battle)=>{
 const s=b.d.job.cages[0],p=b.player;b.place(p,s.x+Math.sin(s.yaw)*1.5,s.z+Math.cos(s.yaw)*1.5)
 for(let i=0;i<240&&s.state!=='done';i++){p.hp=p.max;p.stun=0;b.step({...neutral(),use:true})}
 assert.equal(s.state,'done')
}

test('the ram waits down the road on a night with the job, and stands at the gate otherwise',()=>{
 const b=new Battle(night('ash'))
 assert.equal(b.d.job.z,DEPOT);assert.ok(b.field.walkable(-30,7),'its place at the gate is open ground')
 for(const c of [new Battle(night('ash',{saga:false}),'wall'),new Battle(night('ash',{length:'slice'}),'wall'),new Battle(night('ash'),'retreat')]){
  assert.equal(c.d.job.on,false);assert.ok(!c.field.walkable(-30,7));assert.ok(!c.d.list.some(o=>o.task==='ram'))
 }
})
test('the sites of the job stand on open ground that can be reached',()=>{
 for(const side of ['ash','ward'] as const){
  const b=new Battle(night(side),'breach')
  for(const [kind,x,z] of jobPitches[side]){
   assert.ok(b.field.walkable(x,z),side+' '+kind)
   assert.ok(b.field.pathLength(at(x,z),side==='ash'?at(-9,40):at(-26,-8),side)<200,side+' '+kind)
   assert.ok(b.spoils.every(s=>s.x===x&&s.z===z||dist(s,at(x,z))>3),'nothing else in its place')
  }
 }
})
test('every lock-up has two men in it who come to no harm and come out to fight',()=>{
 const b=ready('ward'),held=b.units.filter(u=>u.company==='captive')
 assert.equal(held.length,2*b.spoils.filter(s=>s.kind==='cage').length)
 b.hit(held[0],null,999,0,false,true);assert.equal(held[0].hp,held[0].max)
 open(b)
 assert.equal(b.units.filter(u=>u.company==='band'&&u.alive).length,4)
})
test('the paths laid behind the loading curtain cover everybody, captives and all',()=>{
 for(const side of ['ash','ward'] as const)for(const phase of ['wall','fuse','breach','retreat','sortie','dawn'] as const)
  assert.doesNotThrow(()=>new Battle(night(side),phase).crowd.primeRoutes(),side+' '+phase)
})
test('freed captives crew the ram, and it does not move without them',()=>{
 const b=ready('ash'),j=b.d.job
 for(let i=0;i<30*20;i++){b.player.hp=b.player.max;b.step(neutral())}
 assert.equal(j.z,DEPOT);assert.equal(j.crew.length,0)
 open(b);assert.equal(j.crew.length,2);b.step(neutral());assert.equal(j.step,1)
 open(b);assert.equal(j.crew.length,4)
 for(let i=0;i<30*25;i++){b.player.hp=b.player.max;b.place(b.player,j.spot.x+2.3,j.z);b.step(neutral())}
 assert.ok(j.z<DEPOT-2,'it rolls')
})
test('nobody walks through the ram on the road, and the crew keeps beside it',()=>{
 const b=ready('ward'),j=b.d.job
 for(let i=0;i<30*30;i++){
  b.step(neutral())
  if(i%30)continue
  const q=j.spot
  for(const u of b.units)if(u.alive&&!u.link&&!u.flight&&u.company!=='crew'&&Math.abs(u.y-b.field.height(q.x,q.z))<1.5)assert.ok(dist(u,q)>.8,u.company)
 }
 for(const u of j.crew)assert.ok(b.field.walkable(u.x,u.z))
})
test('each side can win the job, and the gate is settled by it',()=>{
 for(const side of ['ash','ward'] as const){
  const b=ready(side),r=new Replay('match'),j=b.d.job,was=b.d.resolve
  for(let i=0;i<30*250&&!j.winner;i++)b.step(r.command(b))
  assert.equal(j.winner,side);assert.equal(b.d.ledger.at(-1)!.name,'The ram');assert.ok(b.d.ledger.at(-1)!.assisted)
  assert.ok(b.d.resolve<was-4,'worth more than one order')
  assert.equal(b.field.open,side==='ash');assert.equal(j.burnt,side==='ward')
  assert.ok(!b.units.some(u=>['crew','ramguard','picket','creeper'].includes(u.company)))
 }
})
test('left alone, the job is lost',()=>{
 for(const side of ['ash','ward'] as const){
  const b=ready(side),j=b.d.job
  for(let i=0;i<30*250&&!j.winner;i++){b.player.hp=b.player.max;b.step(neutral())}
  assert.equal(j.winner,side==='ash'?'ward':'ash')
 }
})
test('a fire once lit on the ram keeps what it has gained, and the wreck is gone before the ride-out',()=>{
 const b=ready('ward'),j=b.d.job,p=b.player
 while(b.units.some(u=>u.side==='ash'&&u.alive))for(const u of b.units)if(u.side==='ash'){u.hp=0;u.dead=.01;u.respawn=1e6}
 b.place(p,j.spot.x+2.2,j.z)
 for(let i=0;i<60;i++){p.stun=0;b.place(p,j.spot.x+2.2,j.z);b.step({...neutral(),use:true})}
 const lit=j.burn;assert.ok(lit>.2)
 for(let i=0;i<60;i++)b.step(neutral())
 assert.ok(j.burn>=lit)
 j.burn=1;b.step(neutral());assert.ok(j.burnt&&j.solid&&j.z>PARK)
 b.d.start('sortie');assert.ok(j.cleared&&!j.solid)
 assert.ok(dist(ramAt(PARK),at(-30.12,PARK))<.01)
})
