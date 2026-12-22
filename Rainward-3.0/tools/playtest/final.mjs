/** One full, uncapped simulation per faction. No rendering or FPS claim. */
import {Battle} from '../../src/sim/battle.ts'
import {Replay} from '../../src/sim/replay.ts'
import {defaultMatch,phases,STEP,soldier} from '../../src/sim/core.ts'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('reports/complete',{recursive:true})
for(const side of ['ward','ash']){
 const match={...defaultMatch,length:'full',density:1,mode:'chronicle',side,seed:137}
 const b=new Battle(match),driver=new Replay('match')
 b.crowd.primeRoutes()
 const log=[],roles=new Set()
 let last,peak=0,climbers=0,breakAt,rideAt,ridgeAt
 assert.equal(b.player.role,soldier(side))
 while(!b.d.result&&b.tick<Math.round(3600/STEP)){
   if(b.phase==='rain')b.crowd.prepareWatch()
   if(last!==b.phase){
     const rec={phase:b.phase,time:+b.time.toFixed(3),bodies:b.units.length,alive:b.units.filter(u=>u.alive).length,orders:b.d.ledger.length,score:b.d.score,swaps:b.swaps}
     log.push(rec);last=b.phase
     console.log(side,rec.phase,rec.time,rec.orders,'orders')
   }
   b.step(driver.command(b))
   peak=Math.max(peak,b.units.length)
   roles.add(b.player.role)
   if(b.field.broken)breakAt??=b.time
   if(b.d.charge)rideAt??=b.time
   if(b.phase==='dawn'&&b.units.some(u=>u.company==='rider'&&u.mounted))ridgeAt??=b.time
   if(b.tick%30===0){
     let linked=0
     for(const u of b.units){
       assert.ok(Number.isFinite(u.x+u.y+u.z+u.hp+u.yaw),'Invalid body '+u.id)
       if(u.link)linked++
     }
     climbers=Math.max(climbers,linked)
   }
 }
 const final=b.state()
 const report={match,method:'30 Hz fixed steps. Uncapped simulation, no graphics or audio.',log,peak,peakSimultaneousClimbers:climbers,roles:[...roles],breakAt,rideAt,ridgeAt,final,ledger:b.d.ledger}
 writeFileSync('reports/complete/'+side+'.json',JSON.stringify(report,null,2)+'\n')
 assert.deepEqual(b.d.visited,phases)
 assert.ok(b.d.result&&!b.d.result.preview&&b.swaps>0&&climbers>0)
 assert.ok(breakAt>0&&rideAt>breakAt&&ridgeAt>=rideAt)
 assert.ok(final.time>900&&final.time<3600)
 console.log(side,final.result.title,Math.round(final.time),'s,',final.orders,'orders,',final.swaps,'hero lives,',climbers,'climbing together.')
}
