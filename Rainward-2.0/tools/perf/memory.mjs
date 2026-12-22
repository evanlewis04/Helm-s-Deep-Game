/** Follow-up for memory attribution. Never use these runs to measure FPS.
 * Start the original on 4174 and the release on 4183, with the recipe from
 * tools/perf/README.md. Reads recorded Chrome settings and dense replay URLs.
 * node tools/perf/memory.mjs work/memory.json
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { sampleNvidia } from './hardware.mjs'

const run = promisify(execFile)
const options = { windowsHide:true, timeout:65_000 }
const output = process.argv[2] ?? 'work/memory.json'
assert.match(output,/\.json$/)
const shots = process.argv.includes('--check') ? 2 : 21
const report = {
  format:'rainward-memory-v1',
  purpose:'Memory only. These runs include extra sampling and are excluded from frame times.',
  sampling:'The dedicated counter is for the GPU process of a fresh Chrome instance across Windows adapters. Other Chrome processes and shared memory are outside that counter. Device totals are separate, from nvidia-smi. Each sample records bytes or MiB as marked. Neither reading estimates the memory of game assets alone.',
  runs:[]
}
async function device(){
  const args = ['--query-gpu=name,memory.total,memory.used','--format=csv,noheader,nounits']
  const {stdout} = await run('nvidia-smi',args,options)
  const line = stdout.trim().split(/\r?\n/).find(l=>/3050 Laptop/.test(l))
  assert.ok(line,'Laptop GPU unavailable')
  const [,total,used] = line.split(',')
  assert.equal(+total,4096)
  assert.ok(+used>=0)
  return +used
}
async function graphicsId(browser){
  const client = await browser.newBrowserCDPSession()
  try{
    const {processInfo} = await client.send('SystemInfo.getProcessInfo')
    const id = processInfo.find(p=>p.type.toLowerCase()==='gpu')?.id
    assert.ok(Number.isSafeInteger(id)&&id>0,'Chrome GPU process not found')
    return id
  }finally{await client.detach()}
}
async function dedicatedMemory(id){
  // Use a counter scoped to the GPU process we just created. Do not enumerate
  // unrelated processes, store their identifiers or query browser profiles.
  const command = [
    "$ErrorActionPreference='Stop'",
    "$clock=[System.Diagnostics.Stopwatch]::StartNew()",
    "Get-Counter -Counter '\\GPU Process Memory(pid_"+id+"_*)\\Dedicated Usage' -SampleInterval 2 -MaxSamples "+shots+" | ForEach-Object {",
    " $matchesFound=@($_.CounterSamples | Where-Object { $_.InstanceName -like 'pid_"+id+"_*' -and $_.CookedValue -ge 0 })",
    " if(-not $matchesFound.Count){ throw 'No process samples' }",
    " $sum=[long](($matchesFound | Measure-Object -Property CookedValue -Sum).Sum)",
    " Write-Output ($clock.ElapsedMilliseconds.ToString()+','+$sum.ToString())",
    "}"
  ].join('\n')
  const {stdout} = await run('powershell.exe',['-NoLogo','-NoProfile','-NonInteractive','-Command',command],options)
  const samples = stdout.trim().split(/\r?\n/).map(line=>{
    assert.match(line,/^\d+,\d+$/)
    const [ms,bytes] = line.split(',').map(Number)
    return {ms,bytes}
  })
  assert.equal(samples.length,shots)
  assert.ok(samples.some(s=>s.bytes>0))
  return samples
}

const round = n=>Math.round(n*100)/100
async function trial(side,build){
  const source = (build==='original'?'baseline/stress18-':'browser/dense-')+side+'.json'
  const recipe = JSON.parse(await readFile('reports/'+source,'utf8'))
  const url = new URL(recipe.runs[0].url)
  assert.equal(url.hostname,'127.0.0.1')
  assert.equal(url.protocol,'http:')
  assert.equal(url.searchParams.get('density'),'1.8')
  assert.equal(url.searchParams.get('side'),side)
  assert.equal(url.searchParams.get('replay'),'stress')
  assert.equal(url.searchParams.get('phase'),'breach')
  assert.deepEqual(recipe.viewport,{width:1920,height:1080})
  assert.deepEqual(recipe.launch,{
    channel:'chrome',headless:true,chromiumSandbox:true,
    args:['--enable-gpu','--disable-background-timer-throttling','--use-angle=d3d11','--force_high_performance_gpu']
  })
  url.port = build==='original'?'4174':'4183'
  console.log('Measuring',build,side)
  const preLaunchMiB = await device()
  const browser = await chromium.launch(recipe.launch)
  const stop = sampleNvidia(true)
  const row = {side,build,source,preLaunchMiB}
  try{
    row.version = browser.version()
    assert.equal(row.version,recipe.runs[0].browserVersion)
    const page = await browser.newPage({viewport:recipe.viewport,deviceScaleFactor:1})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    const response=await page.goto(url.href,{waitUntil:'domcontentloaded'})
    assert.ok(response?.ok())
    await page.waitForFunction(()=>window.rainward?.ready===true,undefined,{timeout:90000})
    const start = await page.evaluate(async()=>{
      const game=window.rainward
      game.toggleSound()
      await game.sound.ctx.resume()
      return {config:game.perf.snapshot().config,audio:game.sound.ctx.state}
    })
    assert.equal(start.audio,'running')
    assert.deepEqual(start.config,recipe.runs[0].config)
    await page.waitForFunction(()=>window.rainward.state().time>=3)
    const id=await graphicsId(browser)
    const mark=async()=>await page.evaluate(()=>{
      const {phase,time}=window.rainward.state()
      return {phase,time}
    })
    row.from=await mark()
    row.dedicated=await dedicatedMemory(id)
    row.to=await mark()
    assert.equal(row.from.phase,'breach')
    assert.equal(row.to.phase,'breach')
    assert.ok(row.to.time>row.from.time)
    assert.equal(await graphicsId(browser),id)
    assert.deepEqual(errors,[])
    const values=row.dedicated.map(r=>r.bytes/1048576).sort((a,b)=>a-b)
    row.medianDedicatedMiB=round(values[Math.floor(values.length/2)])
    row.peakDedicatedMiB=round(values.at(-1))
  }finally{
    row.nvidia=stop()
    await browser.close()
  }
  assert.ok(row.nvidia.peakMiB)
  await delay(1800)
  row.postCloseMiB = await device()
  console.log('GPU process median / peak MiB',row.medianDedicatedMiB,row.peakDedicatedMiB,
    'Device before / peak / after',row.preLaunchMiB,row.nvidia.peakMiB,row.postCloseMiB)
  report.runs.push(row)
  await writeFile(output,JSON.stringify(report,null,2)+'\n')
}

await mkdir(dirname(output),{recursive:true})
if(shots===2){
  await trial('ward','release')
}else{
  // Reverse the within-pair order on the second repetition.
  for(const [side,build] of [
    ['ward','original'],['ward','release'],['ash','release'],['ash','original'],
    ['ward','release'],['ward','original'],['ash','original'],['ash','release']
  ])await trial(side,build)
}
