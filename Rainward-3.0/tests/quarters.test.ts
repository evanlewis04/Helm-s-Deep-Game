import assert from 'node:assert/strict'
import test from 'node:test'
import {Battle} from '../src/sim/battle'
import {at,defaultMatch,neutral} from '../src/sim/core'
import {Field,obstruction} from '../src/sim/field'
import {pitches} from '../src/sim/saga'
import {ARMS_CHEST,HEARTH_TABLE,HOUSES,PROPS,SICKROOM,furnished,houseAt,roofOver,shutIn} from '../src/sim/quarters'

const f=new Field(true,true)
const eye=(x:number,z:number)=>({x,y:0,z})
test('every house can be entered by each of its doors, and by nothing else',()=>{
 const court=at(14,-24),high=at(-30,-14)
 for(const h of HOUSES){
   for(const [x,z] of h.doors){
     assert.ok(f.walkable(x,z),h.name+' door '+x+','+z)
     assert.ok(f.pathLength(at(x,z),h.y?high:court,'ward')<1e5,h.name)
   }
   const [x,z]=h.doors[0],end=z===h.z1
   // A step to either side of the doorway is wall.
   for(const k of [-1,1])assert.ok(end?furnished(x+k*2,z):furnished(x,z+k*2),h.name)
 }
})
test('the reason to go in stands indoors on open floor, within reach of a door',()=>{
 for(const q of [HEARTH_TABLE,ARMS_CHEST,SICKROOM]){
   assert.ok(houseAt(q));assert.ok(f.walkable(q.x,q.z))
   assert.ok(f.pathLength(q,at(-26,-15),'ward')<1e5)
 }
})
test('raid sites in the courts keep clear of what now stands there',()=>{
 for(const [x,z] of [...pitches.court,...pitches.keep])assert.ok(!furnished(x,z)&&!roofOver(x,z),x+','+z)
})
test('walls and heavy things stop an arrow, and a low table does not',()=>{
 assert.ok(!f.sight(eye(15,-24),eye(9,-32)))
 assert.ok(f.sight(eye(15,-24),eye(15,-31)))
 const table=PROPS.find(p=>p.kind==='table')!
 assert.ok(obstruction(table.x,table.z,true,true)>.7)
 assert.ok(shutIn(15,1,-33)>.9&&shutIn(15,1,-20)===0)
})

const visit=(side:'ward'|'ash',kind:string,phase:'breach'|'sortie'='breach')=>{
 const b=new Battle({...defaultMatch,side,length:'short',mode:'chronicle',seed:7,saga:true},phase),p=b.player
 for(let i=0;i<12;i++)b.step()
 const s=b.spoils.find(s=>s.kind===kind)!
 assert.equal(s.state,'ready')
 b.units.length=1;b.place(p,s.x+.6,s.z+1,s.y);p.hp=30
 for(let i=0;i<150&&(s.state as string)!=='done';i++)b.step({...neutral(),use:true})
 assert.equal(s.state,'done');assert.equal(s.by,side)
 return b
}
test('each house gives what it promises, to either side',()=>{
 for(const side of ['ward','ash'] as const){
   const steel=visit(side,'steel');assert.ok(steel.glory.sharpUntil>steel.time+50)
   const fed=visit(side,'feast');assert.ok(fed.player.hp>fed.player.max*.9)
   if(side==='ward')assert.ok(fed.glory.fedUntil>fed.time+50)
   const beds=visit(side,'beds','sortie');assert.ok(beds.player.hp>beds.player.max*.9)
 }
})
