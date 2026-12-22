import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {defaultMatch} from '../src/sim/core'

test('a stopped firebrand sends both armies to the east watch only when the wall survives',()=>{
 for(const side of ['ward','ash'] as const)for(const mode of ['free','chronicle'] as const){
   const b=new Battle({...defaultMatch,side,mode,length:'slice'},'fuse')
   b.step()
   b.removeCourier(b.d.courier!)
   for(let tick=0;tick<600&&b.phase==='fuse';tick++)b.step()
   assert.equal(b.phase,'breach')
   assert.equal(b.field.broken,mode==='chronicle')
   assert.equal(b.d.chapter,mode==='free'?'The east watch':'The broken wall')
   assert.equal(b.toast.text,b.d.chapter)
   assert.equal(b.d.order.task,mode==='free'?'ladder':'post')
 }
})

test('the final HUD tick never uses a fighter as its objective marker',()=>{
 for(const side of ['ward','ash'] as const)
 for(const mode of ['chronicle','free'] as const)
 for(const length of ['slice','full'] as const){
   const b=new Battle({...defaultMatch,mode,side,length},length==='slice'?'breach':'dawn')
   b.d.held=mode==='free'
   b.d.finish()
   for(const target of [-1,2]){
     b.player.target=target
     const o=b.d.objective()
     assert.ok(!('target' in o))
     assert.deepEqual(Object.keys(o).sort(),['hint','label','progress','status','tag','x','z'])
     assert.equal(o.label,b.d.result?.title)
     assert.equal(o.x,b.player.x)
     assert.equal(o.z,b.player.z)
     assert.equal(o.progress,1)
     assert.equal(o.tag,'Orders')
   }
 }
})
