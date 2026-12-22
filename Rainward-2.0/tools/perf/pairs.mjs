/** Human-readable companion to the offline performance explorer.
 * Input data first goes through the same pairing checks as the HTML. */
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const chart=[
 ['breach','stress1','Breach stress'],
 ['dense','stress18','Breach stress ×1.8'],
 ['slice','sector','Breach sector'],
 ['full','full','Full siege']
]
const thead=(labels,flush=1)=>['| '+labels.join(' | ')+' |','| '+labels.map((_,i)=>i<flush?'---':'---:').join(' | ')+' |']
const line=(...a)=>'| '+a.join(' | ')+' |'
const fixed=v=>Number(v).toFixed(2)
const delta=(a,b)=>(b-a>=0?'+':'−')+fixed(Math.abs(b-a))
const when=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const pct=n=>Number(n).toFixed(2)+'%'
function count(v){return Math.round(v.mean)+' / '+v.max}
export function writePairs(reports){
 const all=[],diff=[],counts=[],time=[]
 const version={}
 const load=path=>JSON.parse(readFileSync(resolve(reports,path),'utf8'))
 for(const [now,then,label] of chart)for(const s of ['ward','ash']){
   const name=label+' · '+(s==='ward'?'Rohan':'Isengard')
   const runs=[]
   for(const [build,folder,source] of [['Original','baseline',then],['2.0','browser',now]]){
     const file=folder+'/'+source+'-'+s+'.json'
     const report=load(file),r=report.runs[0],t=r.total,m=t.frameMs,c=t.counts,mem=r.nvidia
     const engine=report.launch.channel==='msedge'?'Edge':'Chrome'
     if(version[engine])assert.equal(version[engine],r.browserVersion)
     version[engine]=r.browserVersion
     assert.equal(r.audio,'running')
     assert.equal(c.renderScale.min,1)
     assert.equal(c.renderScale.max,1)
     assert.equal(r.canvas.width,1920)
     assert.equal(r.canvas.height,1080)
     const anchor='['+build+']('+file+')'
     runs.push(r)
     const length=now==='full'||now==='slice'?when(r.end.time):'45 s'
     all.push(line(name,anchor,length,fixed(t.fps),fixed(t.onePercentLow.fps),m.p50,m.p95,m.worst,t.slow.over34,t.slow.over100))
     counts.push(line(name,anchor,count(c.active),count(c.squads),count(c.background),fixed(c.triangles.mean/1e6),mem.values[0].usedMiB,mem.peakMiB))
     time.push(line(name,anchor,t.frames,(t.durationMs/1000).toFixed(2),pct(t.slow.over34*100/t.frames),t.simMs.p95,t.renderMs.p95))
   }
   const [a,b]=runs.map(v=>v.total)
   diff.push(line(name,delta(a.fps,b.fps),delta(a.onePercentLow.fps,b.onePercentLow.fps),delta(a.frameMs.p95,b.frameMs.p95),delta(a.frameMs.worst,b.frameMs.worst)))
 }
 const words=[
  '# Timed replays · Rainward 2.0',
  '',
  '[Results and limitations](Results.md) · [Explore phases and hitches](Performance.html) · [Run the comparison](../tools/perf/README.md)',
  '',
  'Both games used the same 4 GB NVIDIA GeForce RTX 3050 Laptop GPU and Windows driver 610.74. Full siege and stress runs used Chrome '+version.Chrome+'. Breach from the beginning used Edge '+version.Edge+'. The production game ran in a fresh headless profile at 1920 × 1080, DPR 1, Balanced, FXAA, WebGL 2 over D3D11. Audio was active. Each linked JSON contains a single trial with a local server. There was no image readback or capture during timing.',
  '',
  'The same seeded controller played both games. Seed 137, Chronicle, normal density unless marked ×1.8. Stress starts at the breach. Measurement begins three seconds later and lasts 45 seconds. Complete routes start as infantry at the opening watch with no warmup. Differences in AI, earned heroes and order resolution change individual actions and battle duration. The matched stills lock the camera separately.',
  '',
  '## Change from the original',
  '',
  'Positive FPS changes and negative time changes are improvements. Small changes in single runs may reflect host load.',
  '',
  ...thead(['Scenario','Average FPS','1% low FPS','p95 ms','Worst ms']),...diff,'',
  '## Frame pacing',
  '',
  'Lengths are simulation times rounded down to the second, except for the timed stress windows. Frame times are the real intervals between browser loop starts. The 1% low is 1,000 divided by the mean interval in ms of the slowest 1% of frames, rounding the sample count up. The histogram uses 0.1 ms bins. The final two columns count frames above each threshold. Follow a build link to see its raw data.',
  '',
  ...thead(['Scenario','Build','Length','FPS','1% low','Median ms','p95 ms','Worst ms','>34 ms','>100 ms'],2),...all,'',
  '## Who was in the fight',
  '',
  'Each count gives a frame-weighted mean and a peak. Full rate counts the player when alive plus nearby and priority fighters. The reduced group also fights, with fewer AI updates. Scenery counts visible distant formation members with no simulation. The peaks may occur in different frames. Triangles are the renderer’s mean in millions across the game’s draw passes. Memory values are whole-device usage sampled by nvidia-smi about every two seconds, including other processes. The first reading can already include loading. Peaks can miss short allocations.',
  '',
  ...thead(['Scenario','Build','Full rate','Reduced AI','Scenery','M triangles','First MiB','Peak MiB'],2),...counts,'',
  '## Timing scope',
  '',
  'CPU simulation and render submission can overlap other work. Their p95 times do not measure GPU execution. The time column gives the total measured interval, excluding any warmup. See the motion studies for isolated GPU query timings.',
  '',
  ...thead(['Scenario','Build','Frames','Time s','Over 34 ms','Simulation p95 ms','Render CPU p95 ms'],2),...time,''
 ]
 writeFileSync(resolve(reports,'Measurements.md'),words.join('\n'))
}
