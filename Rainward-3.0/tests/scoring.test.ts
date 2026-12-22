import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {defaultMatch} from '../src/sim/core'

test('Chronicle counts pre-dawn Ash orders with personal participation and ends at the guard victory',()=>{
 for(const assisted of [0,7,8]){
   const b=new Battle({...defaultMatch,side:'ash'})
   const d=b.d
   assert.equal(d.raidTarget,8)
   for(let i=0;i<17;i++){
     d.participation=i<assisted&&i%2===0?1.66:0
     d.used=i<assisted&&i%2===1
     d.mark('ash','Secured')
   }
   d.phase='dawn'
   d.participation=5
   for(let i=0;i<3;i++)d.mark('ash','Late')
   d.finish()
   assert.equal(d.score,20)
   assert.equal(d.raids,assisted)
   assert.equal(d.result?.winner,'ward')
   assert.equal(d.result?.win,assisted>=8)
 }
})
test('Rohan must also earn a long Chronicle victory, although the fortress always survives',()=>{
 for(const assisted of [0,7,8]){
   const b=new Battle(defaultMatch),d=b.d
   assert.equal(d.raidTarget,8)
   assert.ok(d.tally&&!d.raid)
   for(let i=0;i<17;i++){
     d.used=i<assisted
     d.mark('ward','Held')
   }
   d.used=true;d.mark('ash','Lost')
   d.phase='dawn';d.mark('ward','Late')
   d.finish()
   assert.equal(d.raids,assisted)
   assert.equal(d.result?.winner,'ward')
   assert.equal(d.result?.win,assisted>=8)
 }
 assert.equal(new Battle({...defaultMatch,length:'slice'}).d.tally,false)
 assert.equal(new Battle({...defaultMatch,mode:'free'}).d.tally,false)
})
test('the number of available attack orders determines the raid goal, with no quota in other modes',()=>{
 assert.equal(new Battle({...defaultMatch,side:'ash',length:'full'}).d.raidTarget,32)
 assert.equal(new Battle({...defaultMatch,side:'ash',length:'slice'}).d.raid,false)
 assert.equal(new Battle({...defaultMatch,side:'ash',mode:'free'}).d.raid,false)
 assert.equal(new Battle(defaultMatch).d.raid,false)
})
test('What If counts the last charge twice, resolves a tie in favour of the holder, and shows defeat on either side',()=>{
 for(const side of ['ash','ward'] as const){
   for(const last of ['ash','ward'] as const){
     const b=new Battle({...defaultMatch,side,mode:'free'})
     const d=b.d
     d.phase='wall';d.mark('ward','East tower')
     d.phase='dawn';d.mark(last,'Ford')
     d.finish()
     assert.equal(d.result?.winner,last)
     assert.equal(d.result?.win,last===side)
   }
 }
 const d=new Battle({...defaultMatch,side:'ash',mode:'free'}).d
 d.phase='wall';d.mark('ward','West tower');d.mark('ward','East tower')
 d.phase='dawn';d.mark('ash','Ford');d.finish()
 assert.equal(d.result?.winner,'ward')
})

