/** Fixed physical cameras in corresponding world space. Sim, AI, score, HUD,
 * weather, FX, animations and shadows run normally throughout each trial.
 * node tools/paired.mjs before|after [fuse,breach,retreat,dawn] [tag]
 */
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {writeFileSync,readFileSync,mkdirSync} from 'node:fs'
import {browserGPU,sampleNvidia} from './perf/hardware.mjs'
const [build,which='fuse,breach,retreat,dawn',tag=build]=process.argv.slice(2)
assert.ok(['before','after'].includes(build))
assert.match(tag,/^[a-z0-9-]+$/)
const folder='reports/'+tag
mkdirSync(folder,{recursive:true})
const sign=build==='before'?1:-1
const port=Number(process.env.PORT||(sign>0?4183:4184))
const tracks={
 fuse: {role:'raider',duration:33,from:[-15.3,3.9,17.6],to:[-10,2.7,9],target:[-13,4.5,1],end:[-13,1.6,-4]},
 breach: {role:'warden',duration:24,from:[-16,3.5,-10.4],to:[-10.6,2.65,-7.7],target:[-13,2.3,1],end:[-13,1.52,4]},
 retreat:{role:'warden',duration:24,from:[-2,4.5,-27],to:[16,10.7,-30.6],target:[11,5,-29],end:[29,9.2,-24]},
 dawn:{role:'warden',duration:24,from:[22,2.9,38.7],to:[12,3.6,45.7],target:[13,9.3,85],end:[19,1.7,55]},
}
const viewport={width:1920,height:1080}
const launch={headless:true,channel:'chrome',chromiumSandbox:true,args:['--enable-gpu','--disable-background-timer-throttling','--use-angle=d3d11','--force_high_performance_gpu']}
for(const phase of which.split(',')){
 const track=tracks[phase]
 assert.ok(track)
 const browser=await chromium.launch(launch)
 const stop=sampleNvidia(true)
 try{
  const page=await browser.newPage({viewport,deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message.slice(0,512)))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,512))})
  const q=new URLSearchParams({debug:1,auto:1,manual:1,replay:'match',side:track.role==='warden'?'ward':'ash',phase,role:track.role,mode:'chronicle',length:'short',seed:137,preset:'balanced',aa:'fxaa',renderer:'webgl',density:1})
  const url='http://127.0.0.1:'+port+'/?'+q
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>window.rainward?.ready,undefined,{timeout:90000})
  const config=await page.evaluate(()=>window.rainward.perf.snapshot().config)
  assert.match(config.adapter,/RTX 3050/)
  assert.deepEqual([config.width,config.height,config.backend,config.preset,config.aa],[1920,1080,'WebGL 2','balanced','fxaa'])
  await page.keyboard.press(build==='before'?'u':'y') // wake the mix. U now toggles mute
  await page.waitForFunction(()=>rainward.sound.ctx?.state==='running',undefined,{timeout:5000})
  if(build==='after')await page.waitForFunction(()=>rainward.sound.ready&&rainward.sound.ctx.currentTime>.14,null,{timeout:15000})
  const gpu=await browserGPU(browser)
  const result=await page.evaluate(({track,sign,phase})=>{
    const g=window.rainward,b=g.b,v=g.view, follow=v.follow
    const load=()=>({actors:b.units.length,allies:b.units.filter(u=>u.side===b.m.side&&u.alive).length,enemies:b.units.filter(u=>u.side!==b.m.side&&u.alive).length})
    const initial=load(), samples=[]
    const warmup=phase==='fuse'?2:1
    // Move the observer, never the player. The view basis is rebuilt from
    // forward and world up so text, gear and faces retain their handedness.
    v.follow=function(b,dt,a,...rest){
      follow.call(this,b,dt,a,...rest)
      const t=Math.min(1,Math.max(0,(b.time+a/30-warmup)/track.duration))
      const k=t*t*(3-2*t)
      const put=(p,u,w)=>p.set(sign*(u[0]+(w[0]-u[0])*k),u[1]+(w[1]-u[1])*k,u[2]+(w[2]-u[2])*k)
      put(v.eye,track.from,track.to);put(v.focus,track.target,track.end)
      v.focus.subtractToRef(v.eye,v.dir);v.dir.normalize()
      v.right.set(v.dir.z,0,-v.dir.x).normalize()
      const d=v.dir,r=v.right
      v.up.set(d.y*r.z,d.z*r.x-d.x*r.z,-d.y*r.x)
      v.camera.fov=1.031;v.camera.position.copyFrom(v.eye);v.camera.setTarget(v.eye.add(v.dir))
    }
    let started=false, sampleAt=warmup
    g.freeze(false)
    return new Promise((resolve,reject)=>{
      const start=performance.now()
      const poll=()=>{
        if(performance.now()-start>100000)return reject(Error('Observer stalled'))
        if(!started&&b.time>=warmup){started=true;g.perf.reset()}
        if(b.time>=sampleAt){
          samples.push({...load(),time:b.time,phase:b.phase,eye:v.eye.asArray(),active:b.crowd.full,reduced:b.crowd.medium,visible:v.army.visible})
          sampleAt++
        }
        if(b.time<warmup+track.duration)return requestAnimationFrame(poll)
        const snap=g.perf.snapshot(),h=g.perf.total.frame
        const n=Math.ceil(snap.total.frames/100)
        let left=n,sum=0
        for(const x of h.long.sort((a,b)=>b-a).slice(0,n)){sum+=x;left--}
        for(let i=h.bins.length-1;i>=0&&left;i--){const k=Math.min(left,h.bins[i]);sum+=i/10*k;left-=k}
        if(left)return reject(Error('Histogram mismatch'))
        snap.total.onePercentLow=+(1000*n/sum).toFixed(2)
        resolve({...snap,initial,final:load(),samples,warmup,phaseAtEnd:b.phase,visited:b.d.visited,blast:b.d.blownAt,gameTime:b.time,audio:g.sound.ctx.state,mix:{time:g.sound.ctx.currentTime,peak:g.sound.voices?.peak,starts:g.sound.score?.starts,played:g.sound.voices?.played}})
      }
      poll()
    })
  },{track,sign,phase})
  const record={date:new Date().toISOString(),build,phase,track,sign,url,launch,browser:browser.version(),viewport,gpu,...result,errors,nvidia:stop()}
  writeFileSync(folder+'/track-'+phase+'.json',JSON.stringify(record,null,2)+'\n')
  console.log(phase,result.total.fps,result.total.onePercentLow,result.total.frameMs.worst,result.initial,result.blast,result.phaseAtEnd,errors)
  assert.deepEqual(errors,[])
  assert.equal(result.audio,'running')
  assert.equal(result.total.hidden+result.pausedMs,0)
  assert.equal(result.total.counts.renderScale.min,1)
  if(phase==='fuse')assert.ok(result.blast>result.warmup&&result.blast<result.gameTime,'no live blast')
  if(build==='after'){
    const ref=JSON.parse(readFileSync('reports/before/track-'+phase+'.json'))
    for(const key of ['track','initial','viewport','config'])assert.deepEqual(record[key],ref[key],key)
  }
 }finally{stop();await browser.close()}
}
