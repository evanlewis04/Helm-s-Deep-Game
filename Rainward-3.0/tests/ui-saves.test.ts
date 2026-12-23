import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults} from '../src/sim/core'
import {matchChoices,modeFor,nightfall,read,readBook,readMatch,readOptions,write} from '../src/ui/saves'
import {champions,learn,entry,summit,trees,type Book} from '../src/sim/ascent'
import {perkIcon} from '../src/ui/ascent'
import {drawn} from '../src/ui/glyph'
import {loot} from '../src/sim/saga'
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
 const book:Book={};entry(book,'gorv').xp=400
 assert.ok(learn('gorv',book.gorv!,'gorv.raid1'))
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
 for(const k of Object.keys(loot))assert.ok(drawn(k),k)
})
