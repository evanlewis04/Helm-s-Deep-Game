import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults} from '../src/sim/core'
import {matchChoices,modeFor,nightfall,read,readBook,readMatch,readOptions,write} from '../src/ui/saves'
import {champions,learn,entry,summit,trees,type Book} from '../src/sim/ascent'
import {perkIcon} from '../src/ui/ascent'
import {drawn} from '../src/ui/glyph'
import {burdenIcon} from '../src/ui/pages'
import {loot} from '../src/sim/saga'
import {Battle} from '../src/sim/battle'
import * as shelfOf from '../src/ui/keep'
import {SNAPSHOT} from '../src/sim/snapshot'
function shelf(throws=false){
 const map=new Map<string,string>()
 ;(globalThis as any).localStorage={getItem:(k:string)=>{if(throws)throw Error('blocked');return map.get(k)??null},setItem:(k:string,v:string)=>{if(throws)throw Error('full');map.set(k,v)}}
 return map
}
test('an older mix moves to the new balance once and other choices stay',()=>{
 const old={...defaults,volume:.6,music:.68,sfx:.9,mute:true,preset:'high',sensitivity:1.4,map:false}
 const {opts,moved}=readOptions(old)
 assert.equal(moved,true)
 assert.deepEqual([opts.volume,opts.music,opts.sfx],[defaults.volume,defaults.music,defaults.sfx])
 assert.deepEqual([opts.mute,opts.preset,opts.sensitivity,opts.map],[true,'high',1.4,false])
 shelf();write('Options',{...opts,sfx:.9})
 const again=readOptions(read('Options'))
 assert.equal(again.moved,false);assert.equal(again.opts.sfx,.9)
 assert.deepEqual(readOptions(null),{opts:defaults,moved:false})
 assert.deepEqual(readOptions({version:2,preset:'ultra',music:'loud',shake:null}).opts,defaults)
})
test('the camera height is kept, and is automatic for whoever never chose',()=>{
 const {height:_,...old}=defaults
 assert.equal(readOptions({...old,version:2}).opts.height,'auto')
 assert.equal(readOptions({version:2,height:'low'}).opts.height,'low');assert.equal(readOptions({version:2,height:'up'}).opts.height,'auto')
})
test('saved battles become valid ones',()=>{
 assert.equal(readMatch(null).length,'short')
 assert.equal(readMatch({side:'ash',mode:'free'}).mode,'conquest')
 assert.equal(readMatch({side:'ash',mode:'chronicle'}).mode,'conquest')
 assert.equal(readMatch({side:'ash',mode:'chronicle',version:2}).mode,'chronicle')
 assert.equal(readMatch({side:'ash',mode:'free',version:2}).mode,'conquest')
 assert.equal(readMatch({side:'ward',mode:'free'}).mode,'free')
 assert.equal(readMatch({side:'ward',mode:'conquest'}).mode,'chronicle')
 assert.equal(readMatch({challenge:'warlord',length:'full',side:'ash',assault:'climber'}).challenge,'warlord')
 assert.equal(readMatch({challenge:'constructor'}).challenge,'soldier')
 assert.equal(modeFor('ash'),'conquest')
 shelf();write('Match',matchChoices(readMatch({side:'ash',mode:'chronicle',version:2,length:'full'})))
 assert.deepEqual(readMatch(read('Match')),{...readMatch(null),side:'ash',length:'full',mode:'chronicle'})
})
test('the book survives a round trip, and blocked storage never throws',()=>{
 shelf()
 const book:Book={};Object.assign(entry(book,'gorv'),{xp:summit,arm:2,dye:1})
 for(const id of ['raid1','raid2','raid3b'])assert.ok(learn('gorv',book.gorv!,'gorv.'+id))
 write('Book',book);assert.deepEqual(readBook(),book)
 shelf(true)
 assert.equal(write('Book',book),false);assert.deepEqual(readBook(),{})
})
test('nights differ and stay inside the seed range',()=>{
 assert.equal(nightfall(()=>0),1)
 assert.ok(nightfall(()=>.9999999999)<=2147483646)
 assert.ok(new Set(Array.from({length:50},()=>nightfall())).size>48)
})
test('every upgrade and raid site has a drawing of its own',()=>{
 assert.ok(summit>0)
 for(const who of champions)for(const p of trees[who])assert.ok(drawn(perkIcon(who,p)),p.id)
 for(const k of [...Object.keys(loot),...Object.values(burdenIcon)])assert.ok(drawn(k),k)
})
test('quality is automatic unless somebody chose otherwise',()=>{
 assert.equal(readOptions(null).opts.auto,true)
 assert.equal(readOptions({...defaults,auto:undefined,preset:'high'}).opts.auto,false,'an older choice stays')
 assert.equal(readOptions({...defaults,auto:undefined}).opts.auto,true)
 assert.equal(readOptions({...defaults,auto:false,rumble:false}).opts.auto,false)
})
test('a battle waits on the shelf, and only a whole one comes back',()=>{
 const map=shelf();(globalThis as any).localStorage.removeItem=(k:string)=>map.delete(k)
 const b=new Battle({side:'ash',mode:'conquest',length:'full',seed:5,density:1,saga:true,book:{vark:{xp:120,perks:[]}}},'wall');for(let i=0;i<300;i++)b.step()
 assert.equal(shelfOf.waiting(),null);assert.equal(shelfOf.fetch(),null)
 assert.equal(shelfOf.keep(b,{vark:{xp:100,perks:[]}},5,{phase:'wall',role:'raider',spawn:'order'},77),true)
 const w=shelfOf.waiting()!;assert.deepEqual([w.side,w.at],['ash',77]);assert.ok(w.name&&w.fought)
 const k=shelfOf.fetch()!;assert.deepEqual([k.battle.time,k.battle.rng.seed,k.began.vark!.xp,k.chosen,k.start.phase],[b.time,b.rng.seed,100,5,'wall'])
 // Somebody else's text in the first line does no harm on the title page.
 const text=map.get('rainward3Battle')!,quiet=console.warn;console.warn=()=>{}
 try{
   map.set('rainward3Battle',text.replace(w.name,'<img src=x>'));assert.ok(!/[<>]/.test(shelfOf.waiting()!.name))
   for(const bad of ['x','{}\n{}',text.slice(0,-9),text.replace(`{"v":${SNAPSHOT}`,'{"v":0')]){map.set('rainward3Battle',bad);assert.equal(shelfOf.fetch(),null);assert.equal(map.has('rainward3Battle'),false)}
 }finally{console.warn=quiet}
 b.d.result={} as any;assert.equal(shelfOf.keep(b,{},5,{phase:'wall',role:'raider',spawn:'order'}),false)
 b.d.result=null;shelf(true);const warn=console.warn;console.warn=()=>{}
 try{assert.equal(shelfOf.keep(b,{},5,{phase:'wall',role:'raider',spawn:'order'}),false);assert.equal(shelfOf.refused,true);assert.equal(shelfOf.waiting(),null)}finally{console.warn=warn}
})

test('battles take the whole screen until the player says otherwise',()=>{
 assert.equal(readOptions(null).opts.fullscreen,true)
 assert.equal(readOptions({version:2,volume:.4}).opts.fullscreen,true)
 assert.equal(readOptions({version:2,fullscreen:false}).opts.fullscreen,false)
})
