/** Pack recorded browser summaries into the offline inspection page.
 * Usage from Rainward: node tools/perf/report.mjs [reports-directory]
 * Sources are left byte-for-byte intact and linked beneath the charts.
 */
import {readFile,writeFile,readdir} from 'node:fs/promises'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {writePairs} from './pairs.mjs'
const here=dirname(fileURLToPath(import.meta.url))
const reports=process.argv[2]?resolve(process.argv[2]):resolve(here,'../../reports')
const files=await readdir(resolve(here,'../../dist/assets'))
const face=name=>{
  const found=files.find(f=>f.startsWith(name+'-normal-')&&f.endsWith('.woff2'))
  assert.ok(found,name+' missing from production build')
  return found
}
const data={}
const folders=await readdir(resolve(reports,'browser'))
const trials=['full','breach','dense']
if(folders.some(f=>f.startsWith('slice-')))trials.push('slice')
for(const team of ['ward','ash']){
  for(const trial of trials){
    const match=trial==='full'||trial==='slice'
    const name=trial+'-'+team
    const report=JSON.parse(await readFile(resolve(reports,'browser',name+'.json'),'utf8'))
    const r=report.runs[0]
    assert.ok(!r.error&&!r.issues.length,name+' needs review')
    assert.equal(r.endedBy,match?'result':'duration')
    assert.equal(report.warmup,match?0:3)
    const params=new URL(r.url).searchParams
    assert.equal(params.get('side'),team)
    assert.equal(params.get('seed'),'137')
    assert.equal(params.get('mode'),'chronicle')
    assert.equal(params.get('density'),trial==='dense'?'1.8':'1')
    assert.equal(params.get('replay'),match?'match':'stress')
    if(!match)assert.equal(report.seconds,45)
    assert.equal(report.launch.channel,trial==='slice'?'msedge':'chrome')
    if(match)assert.equal(params.get('length'),trial)
    const config=r.config
    assert.match(config.adapter,/RTX 3050 Laptop/)
    assert.deepEqual([config.backend,config.width,config.height,config.preset,config.aa],['WebGL 2',1920,1080,'balanced','fxaa'])
    assert.equal(r.total.counts.renderScale.min,1)
    assert.equal(r.total.counts.renderScale.max,1)
    assert.equal(r.browserViewport.dpr,1)
    assert.deepEqual(r.canvas,{width:1920,height:1080})
    assert.equal(r.pausedMs,0)
    assert.equal(r.audio,'running')
    if(trial==='full'){
      assert.deepEqual(r.visited,['rain','wall','fuse','breach','retreat','sortie','dawn'])
      assert.ok(r.end.result&&r.end.orders===78)
      assert.equal(r.warmupStats,null)
    }else if(trial==='slice'){
      assert.deepEqual(r.visited,['rain','wall','fuse','breach'])
      assert.ok(r.end.result&&r.end.orders===9&&r.end.swaps>0&&r.firstUnlock>0)
      assert.equal(r.initial.role,team==='ward'?'warden':'raider')
      assert.equal(r.warmupStats,null)
      assert.equal(r.end.breach,true)
    }else{
      assert.equal(r.start.phase,'breach')
      assert.equal(r.end.phase,'breach')
      assert.ok(Math.abs(r.end.time-r.start.time-45)<.2)
    }
    assert.equal(r.end.audio,'running')
    assert.equal(r.total.hidden,0)
    const readings=r.nvidia.values
    assert.ok(readings.length>10&&readings.every(v=>v.totalMiB===4096&&/3050 Laptop/.test(v.name)))
    const peak=Math.max(...readings.map(s=>s.usedMiB))
    const meanGPU=readings.reduce((sum,s)=>sum+s.utilizationPercent,0)/readings.length
    const oldName=({full:'full',slice:'sector',breach:'stress1',dense:'stress18'})[trial]+'-'+team
    const original=JSON.parse(await readFile(resolve(reports,'baseline',oldName+'.json'),'utf8'))
    const start=original.runs[0]
    assert.ok(!start.error&&!start.issues.length&&start.audio==='running')
    for(const run of [r,start]){
      assert.ok(run.total.onePercentLow?.fps>0)
      assert.equal(run.total.hidden,0)
      assert.equal(run.endedBy,match?'result':'duration')
    }
    assert.deepEqual(start.config,config)
    assert.deepEqual(original.viewport,report.viewport)
    assert.equal(original.launch.channel,report.launch.channel)
    assert.equal(original.warmup,report.warmup)
    assert.equal(start.browserVersion,r.browserVersion)
    const before=new URL(start.url).searchParams
    for(const k of ['seed','side','length','density','phase','mode','aa','preset','renderer','replay']){
      assert.equal(before.get(k),params.get(k),name+' / '+k)
    }
    const baseline={name:oldName,total:start.total,end:start.end,peak:start.nvidia.peakMiB}
    data[name]={name,baseline,config,firstUnlock:r.firstUnlock,peak,meanGPU:+meanGPU.toFixed(1),load:r.load,version:r.browserVersion,
      total:r.total,end:r.end,phases:r.phases,windows:r.windows,warm:r.warmupStats,slow:r.slowest[0]}
  }
}
const template=await readFile(resolve(here,'viewer.html'),'utf8')
writePairs(reports)
const html=template.replace('__CINZEL__',face('cinzel-latin-600')).replace('__BARLOW__',face('barlow-semi-condensed-latin-500')).replace('__RUNS__',()=>JSON.stringify(data).replaceAll('<','\\u003c'))
await writeFile(resolve(reports,'Performance.html'),html)
console.log('Created Performance.html with',Object.keys(data).length,'verified runs')
