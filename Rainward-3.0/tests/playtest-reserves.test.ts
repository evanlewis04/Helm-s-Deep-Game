import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {defaultMatch,dist,STEP,type Side} from '../src/sim/core'

test('guard every banner departure with and without a soldier to promote in place',()=>{
  for(const promote of [false,true]){
    let count=0
    for(const phase of ['wall','fuse','breach','retreat','sortie','dawn'] as const){
      for(const intact of phase==='breach'?[false,true]:[false]){
        for(const side of ['ward','ash'] as Side[]){
          const b=new Battle({...defaultMatch,length:'full',side,seed:137,mode:intact?'free':'chronicle'},phase)
          if(intact){b.field.broken=false;b.d.held=true;b.d.start('breach')}
          for(const o of b.d.list.filter(o=>o.route&&o.route.side!==side)){
            count++
            const p=b.player,owner=o.route!.side
            b.units.length=1
            b.place(p,o.x,o.z)
            const here=promote?b.create(owner==='ward'?'warden':'raider',o.x,o.z):null
            const u=b.standardBearer(o,owner)
            const label=[phase,intact,o.place,side,promote].join(' ')
            assert.ok(u.alive&&u.elite&&u.side===owner,label)
            if(here)assert.equal(u.id,here.id,label)
            const fresh=b.units.slice(promote?2:1)
            assert.ok(fresh.length>=3,label+' needs escorts, found '+fresh.length)
            for(const v of fresh){
              assert.ok(b.field.walkable(v.x,v.z),label)
              assert.ok(dist(p,v)>=12,label+' at '+dist(p,v))
              for(const w of fresh)if(w!==v)assert.ok(dist(v,w)>=1.23,label+' overlap')
            }
          }
        }
      }
    }
    assert.equal(count,12)
  }
})

test('reinforcements disperse even when the opposing player stands on the fallback point',()=>{
  // Force many simultaneous returns. This is a capacity check for reserve
  // placement and retries, not a measurement of ordinary casualty rates.
  for(const [phase,side,x,z,density] of [
    ['sortie','ash',27,-29,1.8],
    ['retreat','ash',28,-23,1],
    ['sortie','ward',27,40,1],
  ] as const){
    const b=new Battle({...defaultMatch,side,density,seed:137},phase),p=b.player
    b.place(p,x,z)
    const waiting=b.units.filter(u=>u.side!==p.side&&!u.elite&&['line','bridge','watch','bow'].includes(u.company))
    assert.ok(waiting.length>=30)
    for(const u of waiting){u.hp=0;u.dead=5;u.respawn=4}
    const arrived=new Set<number>()
    for(let i=0;i<5/STEP&&arrived.size<waiting.length;i++){
      b.step()
      const wave=waiting.filter(v=>v.alive&&!arrived.has(v.id))
      for(const v of wave){
        assert.ok(b.field.walkable(v.x,v.z))
        assert.ok(dist(p,v)>=12,'a fallback cannot spawn an enemy on the player')
        for(const u of wave){
          if(u.id===v.id||Math.abs(v.y-u.y)>=2.4)continue
          assert.ok(dist(v,u)>=1.23,'arrivals in a single tick need their own space')
        }
        arrived.add(v.id)
      }
    }
    assert.equal(arrived.size,waiting.length,'an overloaded reserve should retry as the company moves out')
  }
})
