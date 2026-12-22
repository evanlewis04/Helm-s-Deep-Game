/** Wall clock per simulation step, including replay commands. No graphics,
 * display or audio. node --import tsx tools/perf/paths.mjs work/paths.json
 */
import { Battle } from '../../src/sim/battle.ts'
import { Replay } from '../../src/sim/replay.ts'
import { defaultMatch, STEP } from '../../src/sim/core.ts'
import { installFullSearch } from './full-search.mjs'
import { writeFile, mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

const file=process.argv[2]||'work/paths.json'
const repeats=+(process.argv[3]||3)
assert.ok(Number.isSafeInteger(repeats)&&repeats>0&&repeats<=12)
const length=process.argv[4]||'slice'
assert.ok(['slice','full','short'].includes(length))
const round=n=>Math.round(n*100)/100
const samples=data=>{
  const sorted=data.slice().sort((a,b)=>a-b)
  const p=f=>round(sorted[Math.ceil(f*sorted.length)-1])
  return {ticks:sorted.length,ms:round(sorted.reduce((a,b)=>a+b,0)),p50:p(.5),p95:p(.95),p99:p(.99),p999:p(.999),max:p(1),
    over10:sorted.filter(x=>x>10).length,over25:sorted.filter(x=>x>25).length}
}
function play(side,density,full,repeat){
  const b=new Battle({...defaultMatch,side,mode:'chronicle',length,seed:137,density})
  const replay=new Replay('match')
  if(full)installFullSearch(b.field)
  const time=[],spikes=[],opening=[],hash=createHash('sha256')
  for(let i=0;!b.d.result&&i<2800/STEP;i++){
    const broken=b.field.broken,prior=b.phase,ord=b.d.index
    const start=performance.now()
    if(prior==='rain')b.crowd.prepareWatch()
    b.step(replay.command(b))
    const dt=performance.now()-start
    time.push(dt)
    const first=!broken&&b.field.broken
    if(first||dt>=10||prior!==b.phase||ord!==b.d.index){
      const event={tick:i,phase:b.phase,order:b.d.index,ms:round(dt)}
      if(first)opening.push(event)
      if(dt>=10||prior!==b.phase||ord!==b.d.index)spikes.push(event)
    }
    // Compare complete rosters at fixed intervals, outside timed regions.
    if(i%30===0||first)hash.update(JSON.stringify(b.units.map(u=>[u.id,u.x,u.y,u.z,u.yaw,u.role,u.hp,u.alive,u.mounted])))
  }
  assert.ok(b.d.result)
  hash.update(JSON.stringify([b.d.ledger,b.d.result]))
  const signature=hash.digest('hex')
  const totals=samples(time)
  assert.equal(opening.length,1)
  console.log(repeat,side,density,full?'exhaustive':'staged',signature.slice(0,10),'blast',opening[0].ms,'total',totals.ms,'max',totals.max,'>25',totals.over25)
  return {side,density,method:full?'exhaustive':'staged',repeat,signature,totals,opening:opening[0],spikes}
}
const runs=[]
const densities=length==='slice'?[1,1.8]:[1]
await mkdir(dirname(file),{recursive:true})
for(const density of densities)for(let rep=1;rep<=repeats;rep++)for(const side of ['ward','ash']){
  const prior=(side==='ward')===(rep%2===1)
  const a=play(side,density,prior,rep),b=play(side,density,!prior,rep)
  assert.equal(a.signature,b.signature)
  const witness=runs.find(r=>r.side===side&&r.density===density)
  if(witness)assert.equal(witness.signature,a.signature)
  runs.push(a,b)
  await writeFile(file,JSON.stringify({scope:'Node CPU simulation step with replay command, ms. No rendering, sound or display. Signature includes roster samples and final ledger.',node:process.version,seed:137,length,runs},null,2)+'\n')
}
