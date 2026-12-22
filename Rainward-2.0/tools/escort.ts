/** Controlled comparison of the local Ash escort on a direct Quick phase start. */
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {Replay} from '../src/sim/replay'
import {defaultMatch,dist,neutral,STEP} from '../src/sim/core'
import {besideCourier,courierThreat} from '../src/sim/combat'
const rows=[]
const list=process.argv.slice(2).map(Number)
const sec=(n:number)=>+(STEP*n).toFixed(1)
for(const seed of list.length?list:[137,42,470,21,7]){
  for(const control of ['match','idle']){
    const b=new Battle({...defaultMatch,side:'ash',seed,length:'short'},'fuse')
    const inputs=new Replay()
    let covers=0,near=0,warnings=0,guard=0,contact=0,active=0
    const earn=b.earn.bind(b)
    b.earn=(n,t)=>{if(t==='Courier covered')covers++;earn(n,t)}
    while(b.time<55&&b.d.ignition<0){
      b.step(control==='idle'?neutral():inputs.command(b))
      if(!b.d.courier||b.d.ignition>=0)continue
      active++
      if(besideCourier(b))near++
      if(courierThreat(b))warnings++
      const p=b.player
      if(p.guard>0)guard++
      if(p.alive&&b.units.some(u=>u.side!==p.side&&u.alive&&Math.abs(p.y-u.y)<2.4&&dist(p,u)<7))contact++
    }
    assert.ok(b.d.ignition>=0,'The courier run must end')
    assert.ok(control!=='idle'||!covers)
    rows.push({seed,control,seconds:sec(active),withinCoverRange:sec(near),enemyWithin7m:sec(contact),
      warningSeconds:sec(warnings),guardSeconds:sec(guard),coveredHits:covers,
      hp:+(b.d.courier?.hp??0).toFixed(2),delivered:!b.d.intercept})
  }
}
console.log(JSON.stringify(rows,null,2))
