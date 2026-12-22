import test from 'node:test'
import assert from 'node:assert/strict'
import {Field,X0,X1,Z1} from '../src/sim/field'
import {Fighter} from '../src/sim/core'

test('the entire relief ground beyond the last kerb is contiguous and rideable',()=>{
 const field=new Field(true,true)
 for(let z=38;z<=Z1;z+=.5)for(let x=X0;x<=X1;x+=.5){
   assert.ok(field.walkable(x,z))
   const h=field.height(x,z)
   if(x<X1&&z<Z1)for(const i of [0,1]){
     const other=field.height(x+(i?-.5:.5),z+.5)
     assert.ok(Math.abs(h-other)<.66)
   }
 }
 const u=new Fighter(91,'warden','ward')
 for(const [a,b,c,d] of [[-34,91,-2,54],[8,96,-21,44],[-21,39,15,91]]){
   u.place(a,field.height(a,b),b,0)
   for(let n=1;n<=219;n++){
     const x=a+(c-a)*n/219,z=b+(d-b)*n/219
     field.move(u,x-u.x,z-u.z)
     assert.ok(Math.hypot(x-u.x,z-u.z)<.001)
   }
 }
})
