import assert from 'node:assert/strict'
import test from 'node:test'
import {Battle} from '../src/sim/battle'
import {at,defaultMatch,hero,kits,neutral,phases,type Match,type Role} from '../src/sim/core'
import {orders} from '../src/sim/director'
import {HALL} from '../src/sim/field'
import {huntPhases,lieutenants,planOf,preyIn} from '../src/sim/night'
import {nobody} from '../src/sim/lines'
import {modeFor,readMatch} from '../src/ui/saves'

const eve=(x:Partial<Match>={}):Match=>({...defaultMatch,length:'short',density:.5,saga:true,...x} as Match)
const list=(m:Match,held=false,gone=false)=>phases.flatMap(p=>orders(p,m,held&&p!=='wall',gone).map(o=>p+':'+o.task+':'+o.place))

test('every night draws its own orders, and the same seed draws the same ones',()=>{
 for(const [side,mode] of [['ward','chronicle'],['ward','stand'],['ash','conquest'],['ash','chronicle']] as const)for(const length of ['slice','short','full'] as const){
  const nights=Array.from({length:12},(_,i)=>list(eve({side,mode,length,seed:i*7919+3})).join())
  assert.ok(new Set(nights).size>=11,`${side} ${mode} ${length}`)
  assert.equal(nights[4],list(eve({side,mode,length,seed:4*7919+3})).join())
 }
 assert.equal(new Set(Array.from({length:30},(_,i)=>planOf(i*31+1))).size,3)
})
test('a drawn night is as long as the fixed one and keeps the orders the siege turns on',()=>{
 for(const length of ['slice','short','full'] as const)for(const held of [false,true])for(const lost of [false,true])for(let seed=1;seed<14;seed++){
  const m=eve({length,seed,mode:'stand'}),bare={...m,saga:false}
  for(const p of phases){
   const a=orders(p,m,held,lost),fixed=orders(p,bare,held,lost)
   // The big job counts for as many orders as it replaces.
   assert.equal(a.reduce((n,o)=>n+(o.weight??1),0),fixed.length,`${length} ${p} ${seed}`)
   assert.equal(a.filter(o=>o.task==='ram').length,+(p==='wall'&&length!=='slice'))
   for(const o of a)assert.ok(o.seconds>14&&o.ward&&o.ash&&o.place,JSON.stringify(o))
  }
  const retreat=orders('retreat',m,held,lost)
  assert.equal(retreat[0].task,'escort');assert.equal(retreat.at(-1)!.place,'Keep approach')
  assert.equal(retreat.some(o=>o.task==='counter'),!lost)
  const sortie=orders('sortie',m,held,lost)
  assert.equal(sortie[0].task,'horn');assert.equal(sortie.filter(o=>o.place===HALL).length,1)
 }
})
test('each night marks one, two or three captains',()=>{
 for(const [length,n] of [['slice',1],['short',2],['full',3]] as const)for(let seed=1;seed<10;seed++){
  const m=eve({length,seed}),all=phases.flatMap(p=>orders(p,m,false,false).filter(o=>o.task==='hunt').map(o=>[p,o.prey]))
  assert.equal(all.length,n);assert.deepEqual(new Set(all.map(e=>e[0])),new Set(huntPhases(m)))
  for(const [p,prey] of all)assert.equal(prey,preyIn(m,p as 'wall'))
 }
})
/** Run until the order is a hunt. */
function hunting(m:Match){
 const b=new Battle(m,huntPhases(m)[0])
 for(let i=0;i<9000&&!(b.d.order?.task==='hunt'&&b.d.quarry);i++){b.player.hp=b.player.max;b.step(neutral())}
 return b
}
test('a captain killed in the hunt is gone for the night and his post passes on',()=>{
 let seen=0
 for(let seed=1;seed<9&&seen<2;seed++){
  const b=hunting(eve({seed})),q=b.d.quarry
  if(!q||q.side!=='ash'||!q.namedPost)continue
  seen++
  const role=q.namedPost,name=kits[role].name,n=b.d.ledger.length
  q.shield=0;b.hit(q,b.player,9999,1,false)
  b.step(neutral())
  assert.ok(b.gone.has(role));assert.equal(b.d.ledger.length,n+1);assert.equal(b.d.ledger.at(-1)!.winner,'ward')
  assert.ok(b.d.turns.some(t=>t.startsWith(name+' fell at ')))
  for(let i=0;i<30*30;i++){b.player.hp=b.player.max;b.step(neutral())}
  assert.ok(!b.units.some(u=>u.namedPost===role&&u.alive),'he does not come back')
  assert.ok(b.units.some(u=>u.deputy&&lieutenants.ash.includes(u.deputy)),'somebody takes his post')
 }
 assert.equal(seen,2)
})
test('a hunted captain who is still standing when time runs out wins it for his own side',()=>{
 const b=hunting(eve({seed:3})),q=b.d.quarry!,n=b.d.ledger.length
 for(let i=0;i<30*60&&b.d.ledger.length===n;i++){q.hp=q.max;b.player.hp=b.player.max;b.step(neutral())}
 assert.equal(b.d.ledger.at(-1)!.winner,q.side);assert.equal(b.d.quarry===q,false)
})
test('a captain the player can see walks to the hunt instead of vanishing',()=>{
 let seen=0
 for(let seed=1;seed<9;seed++){
  const b=new Battle(eve({seed}),'breach'),p=b.player,u=b.units.find(v=>v.side==='ash'&&v.namedPost&&v.alive&&!v.mounted)
  if(!u)continue
  b.place(u,p.x+3,p.z);const from=at(u.x,u.z),q=b.markCaptain({...at(p.x-14,p.z),task:'hunt',place:'x',ward:'',ash:'',seconds:20,lane:-1} as never,'ash')
  if(q!==u)continue
  seen++;assert.deepEqual([u.x,u.z],[from.x,from.z])
 }
 assert.ok(seen>2)
})
test('a champion cannot be hunted while the player leads him, or taken once he is lost',()=>{
 for(let seed=1;seed<14;seed++){
  const m=eve({seed}),p=huntPhases(m)[0],b=new Battle(m,p,'serin'),u=b.markCaptain({...at(3,-2),task:'hunt',place:'x',ward:'',ash:'',seconds:20,lane:-1} as never,'ward')
  assert.notEqual(u.namedPost,'serin')
 }
 const b=new Battle(eve(),'breach')
 b.gone.set('tor','Fallen arch');b.renown=b.heroCost
 assert.ok(!b.heroes.includes('tor')&&b.roster.includes('tor'));assert.equal(b.select('tor'),false)
})
test('the lantern stopped leaves a second charge, and who wins it decides the wall',()=>{
 for(const winner of ['ward','ash'] as const){
  const b=new Battle(eve({seed:5}),'fuse')
  for(let i=0;i<30*70&&b.d.order?.task!=='dig';i++){
   b.player.hp=b.player.max
   if(b.d.courier?.alive&&b.d.runnerLive){b.d.courier.shield=0;b.hit(b.d.courier,b.player,9999,0,false)}
   b.step(neutral())
  }
  assert.equal(b.d.order?.task,'dig')
  const stopped=b.d.ledger.filter(e=>e.name==='Lantern stopped').length
  assert.equal(stopped,1)
  while(b.d.order?.task==='dig'){b.d[winner]=1.01;b.step(neutral())}
  assert.equal(b.d.held,winner==='ward')
  assert.ok(b.d.timeToBlast>=3.5&&(winner==='ward'||b.d.timeToBlast>8),'time to get clear')
  for(let i=0;i<30*14&&b.phase==='fuse';i++){b.player.shield=2;b.step(neutral())}
  assert.equal(b.phase,'breach');assert.equal(b.field.broken,winner==='ash')
  assert.equal(b.d.ledger.filter(e=>e.name==='Lantern stopped').length,1,'counted once')
 }
})
test('a banner in the last slot of a phase still ends the phase',()=>{
 const b=new Battle(eve({saga:false,length:'full'}),'breach'),d=b.d
 const i=d.list.findIndex(o=>o.route)
 assert.ok(i>=0)
 d.list=[d.list[i]];d.index=0;d.begin()
 for(let k=0;k<30*90&&b.phase==='breach';k++){b.player.hp=b.player.max;b.step(neutral())}
 assert.equal(b.phase,'retreat')
})
test('nobody dead, absent or from the other army speaks to the player',()=>{
 for(const side of ['ward','ash'] as const){
  const mine=new Set<string>(Object.values(kits).filter(k=>k.side===side).map(k=>k.name)),theirs=Object.entries(kits).filter(([r,k])=>k.side!==side&&hero(r as Role)).map(([,k])=>k.name)
  const b=new Battle(eve({side,mode:side==='ash'?'conquest':'stand',seed:9}),'wall')
  let last=b.voice
  for(let i=0;i<30*150&&!b.d.result;i++){
   for(const u of b.units)if(!u.player&&u.side===side&&(u.namedPost||u.deputy||u.company==='ione')&&u.alive){u.hp=0;u.dead=.001;u.respawn=1e6}
   b.player.hp=b.player.max
   b.step(neutral())
   if(b.voice&&b.voice!==last){last=b.voice;assert.ok(!theirs.includes(last.title),side+' heard '+last.title);assert.ok(!mine.has(last.title)||b.units.some(u=>u.alive&&u.kit.name===last!.title),last.title+' speaks from the dead')}
  }
 }
 assert.ok(nobody.ward&&nobody.ash)
})
test('Last Stand belongs to Rohan and Conquest to Isengard, whatever was saved',()=>{
 assert.equal(readMatch({side:'ward',mode:'stand',version:9}).mode,'stand')
 assert.equal(readMatch({side:'ash',mode:'stand',version:9}).mode,'conquest')
 assert.equal(modeFor('ward','conquest'),'chronicle')
})
test('Last Stand is won by breaking the host and lost with the last door',()=>{
 const won=new Battle(eve({mode:'stand'}),'dawn');won.d.resolve=1;won.d.shake(50)
 for(let i=0;i<30*7&&!won.d.result;i++)won.step(neutral())
 assert.ok(won.d.result?.win);assert.equal(won.d.result!.title,'The host is broken')
 const lost=new Battle(eve({mode:'stand',seed:4}),'sortie')
 for(let i=0;i<30*200&&!lost.d.result;i++){
  lost.player.hp=lost.player.max
  if(lost.d.order?.place===HALL)lost.d.ash=1.01
  lost.step(neutral())
 }
 assert.equal(lost.d.result?.win,false);assert.equal(lost.d.result!.title,'The Hornburg falls');assert.equal(lost.d.door,0)
})
test('a captain lost for the night does not return, even when nobody is left to follow him',()=>{
 const b=new Battle(eve({side:'ash',mode:'conquest',seed:5}),'breach');(b as unknown as {names:{ward:string[]}}).names.ward.length=0
 const u=b.units.find(v=>v.namedPost==='serin'&&v.alive)!
 u.shield=0;b.hit(u,b.player,9999,1,false)
 assert.ok(b.gone.has('serin'))
 for(let i=0;i<30*40;i++){b.player.hp=b.player.max;b.step(neutral());assert.ok(!b.units.some(v=>v.alive&&v.role==='serin'),'he stands again')}
})
test('the captain being hunted cannot be chosen until the hunt is over',()=>{
 let seen=0
 for(let seed=1;seed<12&&seen<2;seed++){
  const b=hunting(eve({seed})),q=b.d.quarry
  if(!q||q.side!=='ward'||!q.namedPost)continue
  seen++;b.renown=b.heroCost
  const role=q.namedPost;assert.ok(b.marked(role));assert.equal(b.select(role),false);assert.equal(q.role,role)
  assert.ok(b.heroes.some(r=>b.marked(r)===false))
 }
 assert.ok(seen>0)
})
test('a gate that falls with the last order is down before the retreat is drawn',()=>{
 const b=new Battle(eve({side:'ash',mode:'conquest',seed:2}),'breach'),d=b.d
 d.list=[{...at(-26,5),task:'gate',place:'Hornburg gate',ward:'x',ash:'y',seconds:20,lane:-1} as never];d.index=0;d.gateHP=12;b.field.open=false;d.gateBroken=false
 d.ash=1.2;d.elapsedOrder=20;b.step(neutral())
 assert.equal(d.phase,'retreat');assert.ok(d.gateBroken)
 assert.ok(d.turns.some(t=>t.startsWith('The gate was lost')))
})
test('the second charge starts with half its fuse already laid against a Rohan player',()=>{
 const b=new Battle(eve({seed:4,density:1}),'fuse')
 for(let i=0;i<9000&&b.d.order?.task!=='dig'&&b.phase==='fuse';i++){b.player.hp=b.player.max;b.step(neutral());const c=b.d.courier;if(c?.alive&&b.d.runnerLive){c.shield=0;b.hit(c,b.player,9999,1,false)}}
 assert.equal(b.d.order?.task,'dig');assert.ok(b.d.ash>=.5)
})
test('each side is asked for its own share on Warlord, and the title says which',()=>{
 for(const side of ['ward','ash'] as const){
  const b=new Battle(eve({side,mode:'chronicle',challenge:'warlord'}));b.d.start('wall')
  assert.ok(b.d.raidTarget>0)
 }
 assert.ok(new Battle(eve({side:'ash',mode:'chronicle',challenge:'warlord'}),'wall').d.raidTarget<new Battle(eve({side:'ward',mode:'chronicle',challenge:'warlord'}),'wall').d.raidTarget)
})
test('a captain in plain sight with no way to walk to the hunt is left where he stands',()=>{
 let seen=0
 for(let seed=1;seed<9;seed++){
  const b=new Battle(eve({seed}),'breach'),p=b.player,u=b.units.find(v=>v.side==='ash'&&v.namedPost&&v.alive&&!v.mounted)
  if(!u)continue
  for(const v of b.units)if(v!==u&&v.side==='ash'&&(v.namedPost||v.deputy))v.hp=0
  b.place(u,p.x+3,p.z);const from=[u.x,u.z],far=at(p.x>0?p.x-46:p.x+46,p.z)
  const q=b.markCaptain({...far,task:'hunt',place:'x',ward:'',ash:'',seconds:20,lane:-1} as never,'ash')
  seen++;assert.notEqual(q,u);assert.deepEqual([u.x,u.z],from)
 }
 assert.ok(seen>2)
})
test('a storming party has room to stand, clear of the player and on the right side of a shut gate',()=>{
 const party=(b:Battle,o:object)=>{
  const before=new Set(b.units.filter(u=>u.alive).map(u=>u.id));b.surge(o as never,12)
  return b.units.filter(u=>u.alive&&!before.has(u.id))
 }
 for(const density of [.5,1])for(let seed=1;seed<4;seed++){
  const m=eve({length:'slice',challenge:'warlord',density,seed}),wall=new Battle(m,'wall'),broken=new Battle(m,'breach')
  for(const [b,o] of [[wall,at(26,1)],[wall,at(-12,1)],[wall,{...at(-27,3.8),task:'gate'}],[broken,at(13,0)],[broken,at(13,-6.9)],[broken,at(0,-23)],[broken,at(-9,-22)]] as const){
   b.place(b.player,o.x+1,o.z===3.8?1.9:o.z);const men=party(b,{task:'post',...o}),p=b.player
   assert.ok(men.length>5,`${o.x} ${o.z}: ${men.length}`)
   for(const u of men){
    assert.ok(Math.abs(u.y-p.y)>=3||Math.hypot(u.x-p.x,u.z-p.z)>=9,'in the player’s lap')
    assert.ok(men.every(v=>v===u||Math.hypot(u.x-v.x,u.z-v.z)>1),'two men in one place')
    if('task' in o)assert.ok(u.z>4.5,'inside the shut gate')
   }
  }
 }
})
test('on Warlord a fall costs something in every mode, and on Soldier only ground',()=>{
 const fall=(x:Partial<Match>)=>{
  const b=new Battle(eve({challenge:'warlord',...x}),'wall'),d=b.d
  d.resolve=70;d.raids=3;for(let i=0;i<3;i++)d.ledger.push({name:'x'+i,phase:'wall',winner:b.m.side,assisted:true} as never)
  const was={resolve:d.resolve,raids:d.raids,score:d.score}
  b.deaths=1;d.fell('ash');const once={resolve:d.resolve,raids:d.raids,score:d.score};b.deaths=2;d.fell('ash')
  return {was,once,twice:{resolve:d.resolve,raids:d.raids,score:d.score},toll:d.toll}
 }
 const stand=fall({mode:'stand'});assert.ok(stand.once.resolve>stand.was.resolve&&stand.toll.heart&&!stand.toll.credit)
 const night=fall({mode:'chronicle'});assert.equal(night.once.raids,3);assert.equal(night.twice.raids,2);assert.ok(night.toll.credit)
 const breach=fall({mode:'chronicle',length:'slice'});assert.equal(breach.once.score,3);assert.equal(breach.twice.score,2);assert.ok(breach.toll.credit)
 const soldier=fall({mode:'stand',challenge:'soldier'});assert.deepEqual(soldier.twice,soldier.was);assert.ok(!soldier.toll.heart&&!soldier.toll.credit)
})
