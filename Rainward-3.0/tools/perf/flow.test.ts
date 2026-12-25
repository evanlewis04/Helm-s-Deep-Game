/** Compare the actual query path to a full search, including reassignment
 * from different starting points, rear approaches and costly ladder edges.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Field, X0, X1, Z0, Z1 } from '../../src/sim/field.ts'
import { installFullSearch } from './full-search.mjs'

const W=X1-X0+1
function setup(n,full=false){
  const f=new Field()
  // Every stage of the siege, with its own grilles down.
  f.front=n%3 as 0|1|2
  f.broken=!!(n&1)
  f.open=!!(n&2)
  f.ladders.forEach((l,i)=>l.locked=!!(n&(4<<i)))
  f.rebuild()
  if(full)installFullSearch(f)
  return f
}

test('flow costs, tie breaks and every returned step agree with exhaustive search',()=>{
  let queries=0,steps=0,early=0,ladder=0
  for(const n of [0,1,2,3,4,8,16,32,64,84,120,124,125,126,127]){
    const f=setup(n),ref=setup(n,true)
    for(const [x,z] of [[-26,1],[-13,0],[12,-3],[27,-18],[27,6],[1,-28],[-37,-9],[18,49],[15,82]]){
      const end=f.floorCell({x,z})
      for(const [climb,side] of [[false,'ward'],[false,'ash'],[true,'ash']]){
        const expected=ref.flow(end,climb,0,side)
        // Query near cells first, so the same map is extended many times.
        const indices=[]
        for(let i=0;i<f.links.length;i+=37)if(f.links[i])indices.push(i)
        for(const l of f.ladders)indices.push(f.floorCell(l.foot),f.floorCell(l.top))
        indices.sort((a,b)=>expected.cost[a]-expected.cost[b])
        for(const index of indices){
          const got=f.flow(end,climb,index,side)
          if(got.head<got.tail)early++
          queries++
          let from=index,hops=0
          while(from>=0){
            if(got.cost[from]!==expected.cost[from]||got.next[from]!==expected.next[from])
              assert.fail(JSON.stringify({n,x,z,index,from,climb,got:[got.cost[from],got.next[from]],expected:[expected.cost[from],expected.next[from]]}))
            const to=got.next[from]
            if(to>=0&&Math.abs(to-from)>W+1)ladder++
            steps++
            if(++hops>f.links.length)assert.fail('cycle')
            from=to
          }
        }
      }
    }
  }
  assert.ok(early>1000&&ladder>0&&steps>queries)
  console.log({queries,steps,early,ladder})
})

test('interleaved route requests survive removal, gate, breach and eviction',()=>{
  const f=setup(124),ref=setup(124,true)
  let rng=2957
  const pick=(a,b)=>a+((rng=(Math.imul(rng,1664525)+1013904223)>>>0)%((b-a)+1))
  const point=()=>({x:pick(X0,X1),z:pick(Z0,Z1)})
  for(let i=0;i<500;i++){
    const a=point(),b=i%5===0?{x:-26,z:1}:point()
    const side=i%3?'ash':'ward'
    if(i===7||i===91||i===105||i===211){
      for(const g of [f,ref]){
        const l=g.ladders[1];l.locked=!l.locked
        g.invalidate(true)
      }
    }
    if(i===163||i===352){
      for(const g of [f,ref]){
        g.broken=true;g.open=i>200;g.rebuild()
      }
    }
    assert.deepEqual(f.next(a,b,side),ref.next(a,b,side))
    assert.deepEqual(f.guide(a,b,side),ref.guide(a,b,side))
    assert.equal(f.pathLength(a,b,side),ref.pathLength(a,b,side))
    assert.ok(f.flows.size<=73)
  }
})
