import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {defaultMatch,phases} from '../src/sim/core'
import {Replay} from '../src/sim/replay'

for(const side of ['ward','ash'] as const){
 test(side+' direct deployments keep the same commands and contacts after path preparation',()=>{
   const match={...defaultMatch,side,seed:137}
   const snapshot=(b:Battle)=>({
      state:b.state(),random:b.rng,units:b.units.map(u=>[u.x,u.y,u.z,u.hp,u.yaw,u.target,u.action])
   })
   for(const phase of phases){
     const cold=new Battle(match,phase),warm=new Battle(match,phase)
     const a=new Replay(),z=new Replay()
     warm.crowd.primeRoutes()
     if(phase==='rain')for(let i=0;i<400;i++)warm.crowd.prepareWatch()
     assert.deepEqual(snapshot(warm),snapshot(cold),phase+' starts without side effects')
     for(let tick=0;tick<(phase==='rain'?380:phase==='breach'?120:14);tick++){
       const x=a.command(cold),y=z.command(warm)
       assert.deepEqual(x,y)
       cold.step(x);warm.step(y)
     }
     assert.deepEqual(snapshot(warm),snapshot(cold),phase+' units stay in sync')
   }
 })
}
