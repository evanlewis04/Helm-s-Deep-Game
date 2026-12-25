/** Reference from before the staged flow search. Always finish the full map.
 * Used exclusively to compare route decisions and simulation costs.
 */
import { X0, X1, Z0, Z1 } from '../../src/sim/field.ts'
const W=X1-X0+1, H=Z1-Z0+1, SIZE=W*H
const ix=(x,z)=>(Math.round(z)-Z0)*W+Math.round(x)-X0
const cx=i=>i%W+X0,cz=i=>Math.floor(i/W)+Z0

export function installFullSearch(field){
  field.q=new Int32Array(SIZE*2)
  field.queued=new Uint8Array(SIZE)
  field.flows.clear()
  field.flow=fullSearch
}
function fullSearch(dest,climb,start,side='ash'){
  const bar=side==='ash'?1:2
  const key=dest+':'+(climb?1:side==='ash'?2:0),cached=this.flows.get(key)
  if(cached)return cached
  if(this.flows.size>72)this.flows.delete(this.flows.keys().next().value)
  const cost=new Float32Array(SIZE),next=new Int32Array(SIZE)
  cost.fill(1e6);next.fill(-1)
  const q=this.q,inQ=this.queued
  let head=0,tail=0
  cost[dest]=0;q[tail++]=dest;inQ[dest]=1
  const improve=(i,j,d)=>{
    if(cost[j]<d+.001)return
    cost[j]=d;next[j]=i
    if(!inQ[j]){inQ[j]=1;q[tail++%q.length]=j}
  }
  while(head<tail){
    const i=q[head++%q.length]
    inQ[i]=0
    const bits=this.links[i]
    for(let k=0;k<8;k++)if(bits&(1<<k)&&!(this.bars[i+this.deltas[k]]&bar))improve(i,i+this.deltas[k],cost[i]+(k>=4?1.414:1))
    if(climb&&cz(i)===1)for(const l of this.ladders){
      if(l.locked&&l.x===cx(i))improve(i,ix(l.x,5),cost[i]+10)
    }
  }
  const f={cost,next}
  this.flows.set(key,f)
  return f
}
