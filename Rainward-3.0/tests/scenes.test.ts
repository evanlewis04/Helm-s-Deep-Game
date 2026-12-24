import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {Replay} from '../src/sim/replay'
import {hurt} from '../src/sim/combat'
import {defaultMatch,neutral,STEP,type Match,type Phase,type Side} from '../src/sim/core'
import {DOOR,DOOR_END,ENDING,LEAD,SKIP_AFTER,WALL} from '../src/sim/stage'
import {clockOf,endingShots,frameOf,hallShots,shotsOf,wallShots} from '../src/render/shots'
import {clearOfBlast,Field} from '../src/sim/field'
import {APART,Savour,SLOW} from '../src/render/savour'

const night=(side:Side,mode:Match['mode'],more:Partial<Match>={}):Match=>({...defaultMatch,side,mode,saga:true,scenes:true,seed:3,length:'short',...more})
const loud={...neutral(1,.4),forward:1,attack:true,heavy:true,evade:true,use:true,ability:true}
const until=(b:Battle,done:()=>boolean,limit=90,act=()=>neutral(b.faceYaw,b.facePitch))=>{
 const stop=b.time+limit
 while(!done()&&b.time<stop)b.step(act())
 assert.ok(done(),'reached within '+limit+' s, at '+b.phase)
}
/** To a lit fuse, with the player well out of the way. */
function lit(m:Match){
 const b=new Battle(m,'fuse')
 b.d.launchTime=b.time;b.d.courier=b.deployRunner();b.d.ignition=b.time+4
 return b
}
const away=(b:Battle)=>{const q=b.field.nearest(b.ward?-12:-8,b.ward?-12:30);b.player.place(q.x,b.field.height(q.x,q.z),q.z,0)}
const checks=(b:Battle)=>b.units.map(u=>[u.x,u.y,u.z,u.hp,u.yaw].join()).join('|')

test('without scenes nothing of this runs',()=>{
 for(const side of ['ward','ash'] as const){
  const b=lit(night(side,'conquest',{scenes:false}));away(b)
  until(b,()=>b.d.blownAt>0)
  for(let k=0;k<60;k++){b.step();assert.equal(b.scene,null)}
  assert.equal(b.fought,b.time);assert.equal(b.stage.shown,null)
 }
})
test('up to the first scene the battle is the same battle',()=>{
 const on=lit(night('ward','free')),off=lit(night('ward','free',{scenes:false}))
 away(on);away(off)
 while(!on.scene){on.step();off.step();assert.equal(checks(on),checks(off))}
 assert.ok(Math.abs(on.d.timeToBlast-LEAD)<STEP*1.5)
})
test('the wall blows on the same tick, watched or not',()=>{
 for(const side of ['ward','ash'] as const){
  const at=[true,false].map(scenes=>{
   const b=lit(night(side,'conquest',{scenes}));away(b)
   until(b,()=>b.d.blownAt>0);return b.tick
  })
  assert.equal(at[0],at[1],side)
 }
})
test('a man too near the charge keeps his legs until it blows',()=>{
 const b=lit(night('ward','free'));const q=b.field.nearest(13,-1);b.player.place(q.x,b.field.height(q.x,q.z),q.z,0);assert.ok(!clearOfBlast(b.player))
 until(b,()=>b.d.timeToBlast<.5&&b.d.ignition>0);assert.equal(b.scene,null)
 const p=b.player,hp=p.hp
 until(b,()=>!!b.scene);assert.equal(b.scene!.kind,'wall');assert.equal(b.d.blownAt,b.time)
 assert.ok(p.hp<hp||p.link||p.flight||p.shield>0,'the blast found him')
 assert.ok(b.scene!.until-b.time<=WALL+1e-6)
})
test('the clock, the score and the player stand still',()=>{
 const b=lit(night('ash','conquest'));away(b)
 until(b,()=>!!b.scene)
 const {tick,d,player:p}=b,x=p.x,z=p.z,hp=p.hp,fought=b.fought,resolve=d.resolve,gained=b.gained,deaths=b.deaths
 b.rushUntil=b.time+10;b.glory.giftUntil=b.time+3;b.glory.silentUntil=b.time-1
 const rush=b.rushUntil-b.time
 const foe=b.units.find(u=>u.alive&&u.side!==p.side)!
 assert.equal(hurt(b,p,foe,500,0),false)
 let after=-1
 while(b.scene){
  b.step(loud);assert.equal(p.hp,Math.max(p.hp,hp))
  if(b.scene&&d.phase==='breach'&&after<0)after=d.elapsedOrder
  if(b.scene&&after>=0)assert.ok(d.elapsedOrder-after<STEP*1.5)
 }
 assert.ok(Math.abs((b.tick-tick)*STEP-(LEAD+WALL))<.12)
 assert.ok(Math.hypot(p.x-x,p.z-z)<1.5,'he stood where he was')
 assert.ok(b.fought-fought<.1);assert.equal(d.resolve,resolve);assert.equal(b.gained,gained);assert.equal(b.deaths,deaths)
 assert.ok(Math.abs(b.rushUntil-b.time-rush)<.1);assert.ok(Math.abs(b.glory.giftUntil-b.time-3)<.1);assert.ok(b.glory.silentUntil<b.time)
 assert.equal(d.phase,'breach')
})
test('a scene can be skipped, but not by a key meant for the battle',()=>{
 const b=lit(night('ward','conquest'));away(b)
 until(b,()=>!!b.scene);assert.equal(b.stage.skip(),false)
 until(b,()=>b.time-b.scene!.since>SKIP_AFTER);assert.ok(b.stage.skip());assert.equal(b.scene,null)
 // Skipped before the blast, it must not open again at the blast.
 until(b,()=>b.d.blownAt>0);b.step();assert.equal(b.scene,null)
 assert.ok(b.toast.until>b.time,'the title of the chapter comes after it')
})
/** The last door goes down on the next tick. */
function door(b:Battle){
 const d=b.d
 const old=d.update.bind(d);let done=false
 d.update=(dt:number)=>{old(dt);if(!done&&!d.result){done=true;d.participation=3;d.mark('ash','The great hall');if(d.breached)d.finish()}}
}
const ends:[string,()=>Battle,string,number][]=[
 ['the host has the keep',()=>{const b=new Battle(night('ash','conquest'),'dawn');b.d.shake(500);return b},'keep',ENDING],
 ['a Breach is won at the wall',()=>{const b=new Battle(night('ash','conquest',{length:'slice'}),'breach');b.d.shake(500);return b},'gap',ENDING],
 ['the host runs in the dark',()=>{const b=new Battle(night('ward','stand'),'sortie');b.d.ledger.push({time:0,phase:'sortie',name:'The great hall',winner:'ward',present:0,assisted:false});b.d.shake(500);return b},'rout',ENDING],
 ['the host runs at dawn',()=>{const b=new Battle(night('ward','stand'),'dawn');b.d.shake(500);return b},'riders',ENDING],
 ['the last door ends a Last Stand',()=>{const b=new Battle(night('ward','stand'),'retreat');door(b);return b},'keep',DOOR+DOOR_END],
 ['the last door ends a Conquest',()=>{const b=new Battle(night('ash','conquest'),'sortie');b.d.resolve=.1;door(b);return b},'keep',DOOR+DOOR_END]
]
for(const [name,make,ending,length] of ends)test('ending: '+name,()=>{
 const b=make()
 until(b,()=>!!b.scene,8)
 assert.ok(b.d.result,'the night is settled before the picture starts');assert.equal(b.stage.ending,ending)
 const result=JSON.stringify(b.d.result),all=()=>[b.kills,b.deaths,b.gained,b.renown,b.d.resolve,b.d.ledger.length,b.d.phase,b.fought.toFixed(3),JSON.stringify(b.deeds)].join()
 const was=all(),tick=b.tick,p=b.player,hp=p.hp
 while(b.scene){b.step(loud);assert.equal(all(),was);assert.ok(b.tick-tick<400,'it ends')}
 assert.ok(Math.abs((b.tick-tick)*STEP-length)<.12,String((b.tick-tick)*STEP))
 assert.equal(JSON.stringify(b.d.result),result);assert.ok(p.hp>=hp)
 const end=b.tick;b.step(loud);assert.equal(b.tick,end,'nothing moves after it');assert.ok(b.stage.shown)
 const again=make();until(again,()=>!!again.scene,8);until(again,()=>again.time-again.scene!.since>SKIP_AFTER,3);assert.ok(again.stage.skip())
 assert.ok(again.d.result&&!again.scene)
})
test('a last door that settles nothing leaves the night open, and its men go in',()=>{
 const b=new Battle(night('ash','conquest'),'sortie'),men=b.units.filter(u=>u.side==='ash'&&!u.player&&u.company==='line').slice(0,8)
 b.d.resolve=100;b.d.shake=()=>{}
 men.forEach((u,k)=>{const q=b.field.nearest(-31+k*.8,-27);u.place(q.x,b.field.height(q.x,q.z),q.z,Math.PI);u.link=null;u.flight=null;u.crewSlot=-1})
 door(b);until(b,()=>!!b.scene,2)
 assert.equal(b.scene!.kind,'hall');assert.equal(b.d.result,null)
 let inside=0
 while(b.scene){b.step();inside=Math.max(inside,men.filter(u=>u.away>0||!u.alive&&u.respawn>10).length)}
 assert.ok(inside>=3,inside+' went in');assert.equal(b.units.filter(u=>u.away>0).length,0)
 assert.equal(b.d.result,null);for(let k=0;k<30;k++)b.step();assert.equal(b.scene,null)
})
test('the last door opens on men going in, wherever the host was',()=>{
 for(const [side,mode] of [['ash','conquest'],['ward','stand']] as const){
  const b=new Battle(night(side,mode),'sortie');b.d.resolve=100;b.d.shake=()=>{};away(b)
  door(b);until(b,()=>!!b.scene,2)
  assert.match(b.voice!.text,/door is down/);assert.equal(b.voice!.time,b.scene!.since)
  const went=new Set<number>();while(b.scene){b.step();for(const u of b.units)if(u.away>0)went.add(u.id)}
  assert.ok(went.size>=10,side+' '+went.size)
 }
})
test('a Breach lost with the wall whole is not shown at a gap that is not there',()=>{
 const b=new Battle(night('ash','conquest',{length:'slice'}),'breach');b.field.broken=false;b.d.shake(500)
 until(b,()=>!!b.scene,8);assert.equal(b.stage.ending,'keep')
})
test('nothing old is shown or said over a later picture',()=>{
 const b=lit(night('ash','conquest'));away(b);until(b,()=>b.d.timeToBlast<LEAD+.2&&b.d.ignition>0);b.say('X','An old line.',30)
 until(b,()=>!!b.scene);assert.ok(b.voice!.until<=b.scene!.since)
 while(b.scene)b.step()
 const old=b.d.update.bind(b.d);b.d.update=(dt:number)=>{old(dt);b.d.spent=true;b.d.finish(true)}
 b.step();assert.ok(b.d.result);assert.equal(b.stage.shown,null)
})
test('a result set by hand, a trial of the dawn and a spent life show no scene',()=>{
 const b=new Battle(night('ash','chronicle'),'dawn')
 b.d.finish();assert.ok(b.d.result);b.step();assert.equal(b.scene,null)
 const c=new Battle(night('ward','conquest'),'retreat');const old=c.d.update.bind(c.d)
 c.d.update=(dt:number)=>{old(dt);c.d.finish(true)}
 c.step();assert.ok(c.d.result);assert.equal(c.scene,null)
})
test('no camera stands in a wall, and each has its own time',()=>{
 for(const list of [wallShots.ash,wallShots.ward,hallShots,...Object.values(endingShots)])for(const s of list){
  for(const [x,y,z] of s.eye)assert.ok(new Field().height(x,z)<y-.6,[x,y,z].join())
  assert.ok(s.fov>.6&&s.fov<1.1&&s.for>.5)
 }
 const b=lit(night('ash','free'));away(b);until(b,()=>!!b.scene)
 const s=b.scene!,seen=new Set<number>()
 while(b.scene){const f=frameOf(b,s,b.time),t=clockOf(b,s,b.time);assert.ok([...f.eye,...f.aim,f.fov].every(Number.isFinite));seen.add(shotsOf(b,s).filter(c=>t>=c.at).length);b.step()}
 assert.equal(seen.size,wallShots.ash.length)
})
test('a felled captain slows the world for a moment, and not again for a while',()=>{
 const s=new Savour(),dt=1/60;let slow=0,least=1
 for(let t=0;t<2;t+=dt){const v=s.pace(dt,1,true);least=Math.min(least,v);if(v<.99)slow+=dt}
 assert.ok(least<.35&&slow>.6&&slow<=SLOW+.02)
 assert.equal(s.pace(dt,2,true),1)
 for(let t=0;t<APART;t+=dt)s.pace(dt,2,true)
 s.pace(dt,3,true);s.pace(dt,3,true);assert.ok(s.pace(dt,3,true)<1);assert.equal(s.pace(dt,3,false),1);assert.equal(s.lean,0)
})
