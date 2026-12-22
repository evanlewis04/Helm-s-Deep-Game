import test from 'node:test'
import assert from 'node:assert/strict'
import {bannerSight} from '../src/render/clearance'

test('the tip of a banner clears a leaping or mounted fighter even if its pole is off axis',()=>{
 const standard={x:0,y:0,z:0}
 const eye={x:1.37,y:3.66,z:-1.86}
 assert.equal(bannerSight(standard,eye,{x:1.08,y:1.73,z:3},false),0)
 assert.equal(bannerSight(standard,eye,{x:1.08,y:.61,z:3},true),0)
 assert.equal(bannerSight(standard,eye,{x:1.08,y:1.73,z:-.52},false)>0,true)
 assert.equal(bannerSight({...standard,x:3},eye,{x:1.08,y:1.73,z:3},false),1)
 assert.equal(bannerSight({...standard,z:6},eye,{x:1.08,y:1.73,z:3},false),1)
})

test('standing clear of the banner restores it gradually',()=>{
 const eye={x:0,y:2.52,z:-2.88},p={x:0,y:.5,z:2.91}
 let last=0
 for(let x=.1;x<2;x+=.02){
   const alpha=bannerSight({x,y:0,z:0},eye,p,false)
   assert.ok(alpha>=last&&alpha-last<.05)
   last=alpha
 }
 assert.equal(last,1)
})
