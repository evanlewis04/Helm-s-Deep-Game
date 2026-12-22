/** Retain compact, matched timing data from private proof runs.
 * node tools/lighting/summarize.mjs v1 v2 v3
 * The first argument names the directory for the summary. */
import {readFile,writeFile,readdir} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const tags=process.argv.slice(2)
assert.ok(tags.length)
const grouped={},signatures={},progress={}
let hardware,build
for(const tag of tags){
 assert.match(tag,/^[A-Za-z0-9_-]+$/)
 const base=join('work/lighting',tag)
 for(const file of await readdir(base,{withFileTypes:true})){
   if(!file.isDirectory())continue
   const path=join(base,file.name,'bench.json')
   let run
   try{run=JSON.parse(await readFile(path,'utf8'))}
   catch(e){if(e.code==='ENOENT')continue;throw e}
   assert.deepEqual(run.errors,[])
   const {api,adapter,width,height}=run.config
   const current={api,adapter,width,height,browser:run.browser,seed:run.query.seed,aa:run.query.aa,density:run.query.density}
   hardware??=current;build??=run.source
   assert.deepEqual(current,hardware)
   assert.deepEqual(run.source,build)
   for(const [id,data] of Object.entries(run.routes)){
     signatures[id]??=data.signature
     assert.equal(signatures[id],data.signature,id+' route mismatch')
     const sample=data.progress.map(({draws,triangles,...state})=>state)
     progress[id]??=sample
     assert.deepEqual(progress[id],sample,id+' sample mismatch')
     assert.equal(data.disjoint,false,id+' timer was disjoint')
     assert.equal(data.remaining,0,id+' unresolved GPU queries')
     const route=(grouped[id]??={})
     const series=(route[file.name]??={frame:[],batch:[],gpu:[],draws:[],tris:[],runs:[]})
     series.frame.push(...data.frame);series.batch.push(...data.batchMs);series.gpu.push(...data.gpu)
     series.draws.push(...data.draws);series.tris.push(...data.tris)
     series.runs.push({tag,summary:data.summary})
   }
 }
}
function stats(x){
 if(!x.length)return null
 x.sort((a,b)=>a-b)
 const quantile=p=>+x[Math.ceil(x.length*p)-1].toFixed(3)
 return {n:x.length,mean:+(x.reduce((a,b)=>a+b,0)/x.length).toFixed(3),p50:quantile(.5),p95:quantile(.95),p99:quantile(.99),worst:quantile(1)}
}
assert.ok(hardware,'No benchmark files found')
for(const [id,route] of Object.entries(grouped)){
 console.log(id,signatures[id])
 const rows={}
 for(const [label,series] of Object.entries(route)){
   const {frame,batch,gpu,draws,tris}=series
   series.summary={frame:stats(frame),batch:stats(batch),gpu:stats(gpu),draws:stats(draws),tris:stats(tris)}
   const s=series.summary
   rows[label]={runs:series.runs.length,median:s.frame.p50,p95:s.frame.p95,batch:s.batch?.p50,
     gpu:s.gpu?.p50,draws:s.draws.mean,triangles:s.tris.mean}
   delete series.draws;delete series.tris
 }
 console.table(rows)
}
const results={hardware,build,signatures,progress,grouped}
await writeFile(join('work/lighting',tags[0],'timings.json'),JSON.stringify(results,null,2))
