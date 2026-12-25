import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {Replay} from '../src/sim/replay'
import {STEP,phases,soldier,type Match,type Phase,type Side} from '../src/sim/core'
import {freeze,revive,SNAPSHOT,thaw} from '../src/sim/snapshot'

const night=(side:Side,length:Match['length'],mode:Match['mode'],seed=137):Match=>({side,mode,length,seed,density:1,saga:true,challenge:'soldier',book:{},scenes:true})
const digest=(b:Battle)=>JSON.stringify(freeze(b))
/** Two battles fought by the same hand must stay the same to the last bit. */
function parallel(m:Match,phase:Phase,before:number,after:number){
 const a=new Battle(m,phase,soldier(m.side)),one=new Replay('match')
 for(let i=0;i<before&&!a.d.result;i++)a.step(one.command(a))
 const text=digest(a),c=revive(text)!
 assert.ok(c,'it can be read')
 const twin=digest(c),k=[...twin].findIndex((x,i)=>x!==text[i])
 assert.ok(twin===text,'read and written again it is the same: '+text.slice(k-60,k+30)+' / '+twin.slice(k-60,k+30))
 const two=structuredClone(Object.assign({},one)) as Replay;Object.setPrototypeOf(two,Replay.prototype)
 for(let i=0;i<after&&!a.d.result;i++){
   a.step(one.command(a));c.step(two.command(c))
   if(i%60===0)assert.equal(c.rng.seed,a.rng.seed,`the same dice at step ${i} after ${phase}`)
 }
 assert.equal(JSON.stringify(c.state()),JSON.stringify(a.state()))
 assert.deepEqual(c.units.map(u=>[u.x,u.y,u.z,u.hp,u.yaw]),a.units.map(u=>[u.x,u.y,u.z,u.hp,u.yaw]))
 return text.length
}
for(const [side,mode] of [['ward','chronicle'],['ward','stand'],['ash','conquest']] as const)
 for(const phase of phases)test(`a ${mode} night for ${side} goes on from ${phase} as if it had not stopped`,()=>{
   const size=parallel(night(side,'full',mode),phase,Math.round(9/STEP),Math.round(8/STEP))
   assert.ok(size<1_800_000,'it fits where browsers keep things: '+size)
 })
test('saved anywhere on the way, again and again, a battle ends the same',()=>{
 const m=night('ward','slice','chronicle',911),plain=new Battle(m),p=new Replay('match'),q=new Replay('match')
 let saved=new Battle(m)
 for(let i=0;i<4200&&!plain.d.result;i++){
   plain.step(p.command(plain));saved.step(q.command(saved))
   if(i%700===350)saved=thaw(JSON.parse(digest(saved)))
 }
 assert.equal(JSON.stringify(saved.state()),JSON.stringify(plain.state()))
})
test('a spoilt, foreign or finished battle is turned away and does no harm',()=>{
 const b=new Battle(night('ash','slice','conquest'),'wall');for(let i=0;i<90;i++)b.step()
 const good=digest(b),quiet=console.warn;console.warn=()=>{}
 try{
   for(const bad of ['','null','{}','[]','{"v":1}',good.slice(0,-40),good.replace('"v":'+SNAPSHOT,'"v":99'),good.replace('"stamina"','"breath"'),good.replace('"Fighter"','"Object"')])
     assert.equal(revive(bad),null,bad.slice(0,30))
   const torn=JSON.parse(good);torn.nodes=torn.nodes.slice(0,200);assert.equal(revive(JSON.stringify(torn)),null)
 }finally{console.warn=quiet}
 assert.ok(revive(good))
 assert.throws(()=>freeze({f(){}}),/function/)
 assert.throws(()=>freeze({d:new Date()}),/Date/)
})
