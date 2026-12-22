/** Cross-check the recorded evidence, not a new game run. No dependencies.
 * Run in the release directory with node tools/verify-evidence.mjs.
 * Maintainers use --write once the tests have generated all their reports.
 */
import {readFileSync,existsSync,readdirSync,statSync,writeFileSync,createReadStream} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {dirname,resolve} from 'node:path'

const write=process.argv.includes('--write')
const summary={purpose:'Cross-check of saved evidence. No gameplay or frame timings are simulated by this script.'}
const tree='reports/studies/'
const ledger=tree+'verification.json'
const text=f=>readFileSync(f,'utf8')
const json=f=>JSON.parse(text(f))
const read=k=>json(tree+k+'.json')
const need=f=>assert.ok(existsSync(f)&&statSync(f).size>0,'Missing '+f)
async function digest(file){
 const h=createHash('sha256')
 for await(const data of createReadStream(file))h.update(data)
 return h.digest('hex')
}
const unique=s=>[...new Set(s)]
const js=text('dist/index.html').match(/src="[^"]*?(index-[\w-]+\.js)"/)?.[1]
assert.ok(js)
need('dist/assets/'+js)
summary.build=js
summary.offlineSHA256=await digest('Rainward-2.0.html')
const before=read('before'),after=read('after')
assert.deepEqual(Object.keys(before).sort(),Object.keys(after).sort())
const views=Object.keys(before)
for(const k of views){
 const l=before[k],r=after[k]
 // A controller may choose a different heading as the crowd reacts. The
 // optical transform, time and deployment are locked in both captures.
 for(const a of ['name','phase','role','tick','spawn','driver','walkTicks','seed','camera'])assert.deepEqual(l[a],r[a],k+' '+a)
 for(const c of [l,r]){
   const {backend,width,height,preset,aa}=c.config
   assert.deepEqual([backend,width,height,preset,aa],['WebGL 2',1920,1080,'balanced','fxaa'])
   if(c.walkTicks)assert.ok(c.closest<2.72,k)
 }
 for(const side of ['before','after'])need('evidence/'+side+'/'+k+'.jpg')
}
summary.matchedViews=views.length
const film=read('gameplay')
assert.equal(await digest('Rainward-2.0-Gameplay.mp4'),film.sha256)
assert.equal(film.decode,'ok')
const [v,a]=film.streams
assert.deepEqual([v.width,v.height,v.nb_frames,v.avg_frame_rate,a.channels,a.codec_name],[1920,1080,'2280','30/1',2,'aac'])
summary.movie={seconds:+v.duration,frames:+v.nb_frames,sha256:film.sha256}
const kits={}
for(const id of ['marshal','vault','slide','quake','light','lance','rush']){
 const data=read('champions/'+id)
 assert.deepEqual(data.errors,[])
 need(tree+'champions/'+id+'.mp4')
 assert.deepEqual([data.encoded.width,data.encoded.height],[1920,1080])
 kits[id]={hero:data.title,phase:data.phase,frames:+data.encoded.nb_frames}
}
summary.demonstrations=kits
const camera=read('cameras').tests
const played=camera.filter(row=>!row.id.includes('matched'))
const sum=(rows,get)=>rows.reduce((total,row)=>total+get(row),0)
for(const v of played)for(const key of ['inside','invalidFocus','clip','obscured','jumps'])assert.equal(v.total[key],0)
summary.camera={count:sum(played,v=>v.total.count),centred:sum(played,v=>v.centred??0),misses:sum(played,v=>v.misses??0)}
assert.equal(summary.camera.misses,0)
const {camera:windowTest,sizes,manualHUD,menus}=read('window-checks')
assert.deepEqual(windowTest.layout,[])
assert.deepEqual(windowTest.issues,[])
for(const menu of menus){
 assert.deepEqual(menu.errors,[])
 assert.ok(menu.results.every(v=>v.cut.length===0&&!v.scroll))
}
summary.windowTests={ticks:sum(windowTest.routes,r=>r.ticks),routes:windowTest.routes.length,
 layoutCombinations:sizes.length*manualHUD.length,menuViews:sum(menus,m=>m.results.length)}
assert.equal(sum(windowTest.routes,v=>v.overlaps+v.jumps),0)
const opening=['first-watch','first-watch-pikeman','first-watch-climber'].flatMap(k=>read(k).tests)
assert.ok(opening.every(r=>r.ready>0))
summary.newRecruits={total:opening.length,firstLife:opening.filter(r=>r.firstLifeRenown>=100).length,latest:Math.max(...opening.map(r=>r.ready))}
summary.commands={}
for(const side of ['ward','ash']){
 const p=read('patrol-'+side)
 assert.deepEqual(p.errors,[])
 for(const row of p.history)if(row.file)need(row.file)
 const runs=[read('live-'+side),read('live-'+side+'-file-free-edge')]
 if(side==='ward')runs.push(read('live-ward-file-free'))
 for(const r of runs){
   assert.deepEqual(r.errors,[])
   assert.equal(r.chapters.length,4)
   assert.ok(r.firstUnlock&&r.heroes.length&&r.result)
 }
 summary.commands[side]={decisions:p.summary.steps,stills:p.summary.screens,firstOffer:p.summary.firstOffer,
  continuous:runs.map(r=>({mode:r.mode,browser:r.channel,hero:r.heroes,first:r.firstUnlock,result:r.result.split('\n').filter(Boolean).slice(0,7)}))}
}
const traces=read('campaign-checks').runs
assert.equal(traces.length,4)
assert.equal(unique(traces.map(t=>t.match.side+'-'+t.match.mode)).length,4)
for(const t of traces){
 assert.deepEqual(t.summary.visited,['rain','wall','fuse','breach','retreat','sortie','dawn'])
 assert.equal(t.totals.jammed+t.totals.invalidAI+t.totals.invalidPlayer,0)
 if(t.match.mode==='chronicle'){
   const other=json('reports/campaign/'+t.match.side+'-full-chronicle-match-137.json')
   for(const k of ['seconds','orders','score','deaths','kills','raids'])assert.equal(other[k],t.summary[k],t.match.side+' '+k)
 }
}
summary.campaigns={routes:traces.length,hostileReturns:sum(traces,t=>t.totals.returns),withinEight:sum(traces,t=>t.totals.nearReturns),jams:sum(traces,t=>t.totals.jammed)}
summary.browser={}
for(const [name,tag] of [['chrome','chrome-file'],['edge','msedge-server']]){
 const browser=read('renderers-'+name)
 assert.deepEqual(browser.errors,[])
 assert.equal(browser.compilation.length,42)
 assert.equal(browser.tests.length,6)
 for(const t of browser.tests){
   assert.ok(t.open.programsReady,t.key)
   assert.deepEqual(t.frames.map(x=>x.phase),['wall','breach','dawn'])
 }
 const end=read('endings-'+tag),confirm=read('confirm-'+tag)
 assert.deepEqual(end.errors,[])
 assert.equal(end.runs.length,8)
 assert.ok(end.runs.every(x=>x.finisher&&x.panel&&x.marker===null))
 for(const row of end.runs)if(row.match.length==='slice')
   assert.ok(row.caption.endsWith(row.held?'The east watch':'The broken wall'))
 assert.ok(!end.restart.result)
 assert.deepEqual(confirm.errors,[])
 assert.ok(!confirm.colours.isIsengardCloth&&confirm.colours.carrying)
 assert.ok(confirm.escort.end.distance<4)
 assert.equal(confirm.swaps.length,5)
 summary.browser[name]={version:browser.version,comparisons:browser.tests.map(r=>r.key),modules:browser.compilation.length,
  forcedFinalFrames:end.runs.length,swaps:confirm.swaps.length,stolenColours:'Rohan',escortMetres:confirm.escort.end.distance}
}
const paths=read('paths')
const focused=[]
for(const side of ['ward','ash'])for(const density of [1,1.8]){
  const pair=paths.runs.filter(p=>p.side===side&&p.density===density)
  assert.equal(pair.length,6)
  assert.equal(unique(pair.map(p=>p.signature)).length,1)
  const time=method=>{
    const trials=pair.filter(p=>p.method===method)
    assert.deepEqual(trials.map(t=>t.repeat),[1,2,3])
    return trials.map(p=>p.opening.ms).sort((a,b)=>a-b)[1]
  }
  focused.push({side,density,exhaustiveMs:time('exhaustive'),stagedMs:time('staged')})
}
summary.blastStep=focused
const memory=read('memory').runs
assert.equal(memory.length,8)
summary.gpuProcess={}
for(const build of ['original','release']){
  const group=memory.filter(m=>m.build===build)
  assert.equal(group.length,4)
  for(const m of group){
    assert.equal(m.dedicated.length,21)
    const values=m.dedicated.map(s=>s.bytes/1048576).sort((a,b)=>a-b)
    assert.equal(m.peakDedicatedMiB,Math.round(values.at(-1)*100)/100)
    assert.equal(m.medianDedicatedMiB,Math.round(values[10]*100)/100)
    assert.ok(m.from.phase==='breach'&&m.to.phase==='breach'&&m.to.time>m.from.time)
  }
  summary.gpuProcess[build]={samples:group.length*21,peakMiB:Math.max(...group.map(m=>m.peakDedicatedMiB))}
}
summary.timing={}
for(const trial of ['breach','dense','slice','full'])for(const side of ['ward','ash']){
  const name=trial+'-'+side
  const now='reports/browser/'+name+'.json'
  const past='reports/baseline/'+({breach:'stress1',dense:'stress18',slice:'sector',full:'full'})[trial]+'-'+side+'.json'
  const a=json(past).runs[0],b=json(now).runs[0]
  assert.deepEqual(a.config,b.config)
  assert.equal(a.browserVersion,b.browserVersion)
  assert.deepEqual(b.issues,[])
  assert.equal(b.total.hidden,0)
  assert.equal(b.pausedMs,0)
  assert.equal(b.audio,'running')
  if(trial==='slice'||trial==='full'){
    assert.equal(b.endedBy,'result')
    assert.equal(b.end.orders,trial==='slice'?9:78)
  }else assert.equal(b.endedBy,'duration')
  summary.timing[name]={original:await digest(past),release:await digest(now),fps:b.total.fps,onePercentLow:b.total.onePercentLow.fps,worstMs:b.total.frameMs.worst}
}
const release=read('release-chrome')
assert.deepEqual(release.errors,[])
assert.equal(release.mediaOnly,false)
assert.equal(release.pairs.length,16)
assert.ok(release.pairs.every(k=>views.includes(k)))
assert.equal(release.videos.length,7)
assert.equal(release.videos[0].seconds,summary.movie.seconds)
assert.equal(release.champions.length,7)
assert.ok(release.champions.every(demo=>demo.start[0]==='play'&&demo.start[3]===kits[demo.id].hero))
assert.equal(release.sizes.length,20)
assert.ok(release.sizes.every(v=>v.spill<=1))
assert.deepEqual(release.debug,['WebGL 2','Caelan'])
summary.gallery={pairs:release.pairs.length,films:release.videos.length,deployments:release.champions.length,layouts:release.sizes.length}
const broken=[]
for(const dir of ['.','reports','reports/studies','tools/art','tools/capture','tools/perf','tools/playtest']){
 for(const entry of readdirSync(dir).filter(p=>p.endsWith('.md'))){
   const file=dir+'/'+entry
   for(const match of text(file).matchAll(/\[[^\]]*?\]\(([^)]+)\)/g)){
     const href=match[1].split(/[?#]/)[0]
     if(!href||href.includes('://'))continue
     const target=resolve(dirname(file),decodeURIComponent(href))
     if(write&&target===resolve(ledger))continue
     if(!existsSync(target))broken.push(file+' → '+href)
   }
 }
}
assert.deepEqual(broken,[])
for(const key of ['Results.md','Performance.html','Measurements.md'])need('reports/'+key)
for(const f of ['Field-studies.html','Breach-replays.html','Developer.html','Play.cmd','README.md','HANDOFF.md'])need(f)
if(write)writeFileSync(ledger,JSON.stringify(summary,null,2)+'\n')
else assert.deepEqual(json(ledger),summary)
console.log('Evidence checks passed.',summary.build,summary.matchedViews+' views',summary.movie.seconds+' s film',summary.campaigns)

