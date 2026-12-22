/** Short, instrumented diagnosis of an observed interruption.
 * Uses the camera from the original paired report. No result from this
 * instrument replaces an uninterrupted benchmark. */
import {observe} from '../observe.mjs'
import {sampleNvidia} from './hardware.mjs'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
const [phase='fuse',tag='probes',duration]=process.argv.slice(2)
const initial=JSON.parse(readFileSync('reports/after/track-'+phase+'.json'))
const {track,warmup,sign}=initial
mkdirSync('reports/'+tag,{recursive:true})
const start=performance.now()
const drops=[]
let last=start
const probe=setInterval(()=>{
 const now=performance.now()
 if(now-last>31)drops.push({at:now-start,late:now-last-8})
 last=now
},8)
try{
 await observe({phase,replay:'match',side:track.role==='raider'?'ash':'ward'},async({page,browser,config,url})=>{
   await page.keyboard.press('y')
   await page.waitForFunction(()=>rainward.sound.ready&&rainward.sound.ctx?.currentTime>.14,null,{timeout:15000})
   const stop=sampleNvidia(true)
   try{
     const base=performance.now()-start
     const stats=await page.evaluate(async({track,sign,phase,warmup,end})=>{
       const g=rainward,b=g.b,v=g.view,follow=v.follow,s=g.sound,a=s.ctx
       v.follow=function(b,dt,a,...rest){
         follow.call(this,b,dt,a,...rest)
         const t=Math.min(1,Math.max(0,(b.time+a/30-warmup)/track.duration)),k=t*t*(3-2*t)
         const put=(p,u,w)=>p.set(sign*(u[0]+(w[0]-u[0])*k),u[1]+(w[1]+(-u[1]))*k,u[2]+(w[2]-u[2])*k)
         put(v.eye,track.from,track.to);put(v.focus,track.target,track.end)
         v.focus.subtractToRef(v.eye,v.dir);v.dir.normalize()
         v.right.set(v.dir.z,0,-v.dir.x).normalize()
         const d=v.dir,r=v.right
         v.up.set(d.y*r.z,d.z*r.x-d.x*r.z,-d.y*r.x)
         v.camera.fov=1.031;v.camera.position.copyFrom(v.eye);v.camera.setTarget(v.eye.add(v.dir))
       }
       const events=[],observers=[],stalls=[],frames=[]
       const num=n=>Math.round(n*10)/10
       let origin=performance.now()
       for(const type of ['longtask','long-animation-frame']){
         if(!PerformanceObserver.supportedEntryTypes.includes(type))continue
         const obs=new PerformanceObserver(list=>{
           for(const e of list.getEntries()){
             if(e.startTime<origin)continue
             events.push({type,start:num(e.startTime-origin),duration:num(e.duration),blocking:e.blockingDuration,js:e.scripts?.map(x=>[x.invoker,x.duration,x.forcedStyleAndLayoutDuration,x.pauseDuration])})
           }
         })
         obs.observe({type,buffered:false});observers.push(obs)
       }
       let timer=performance.now()
       const ticker=setInterval(()=>{
         const now=performance.now()
         if(now-timer>30)stalls.push({start:num(timer-origin),duration:num(now-timer)})
         timer=now
       },8)
       let playTime=a.currentTime
       const old=g.perf.frame
       let prev=null
       g.perf.frame=function(t,z){
         if(prev){
           prev.ms=num(t-prev.t)
           prev.delta=num((a.currentTime-playTime)*1000)
           prev.other=num(prev.ms-prev.render-prev.sim)
           delete prev.t
           frames.push(prev)
         }
         playTime=a.currentTime
         const now=performance.now()
         prev={at:num(t-origin),clock:num(b.time),tick:b.tick,phase:b.phase,sim:num(z.simMs),render:num(z.renderMs),t,voices:s.voices.count,tri:Math.round(z.triangles/1000),actors:b.units.length,view:z.visible,ram:performance.memory?.usedJSHeapSize?Math.round(performance.memory.usedJSHeapSize/1048576):null}
         old.call(this,t,z)
       }
       g.freeze(false);g.perf.reset()
       origin=performance.now()
       while(b.time<end){
         await new Promise(requestAnimationFrame)
         if(performance.now()-origin>71000)throw Error('Stalled trial')
       }
       clearInterval(ticker)
       for(const o of observers)o.disconnect()
       g.perf.frame=old;g.freeze()
       const main=frames.filter(x=>x.tick>=warmup*30)
       const top=(arr,key='ms',n=10)=>arr.slice().sort((a,b)=>b[key]-a[key]).slice(0,n)
       const blast=b.d.blownAt
       const vicinity=blast>0?main.filter(x=>Math.abs(x.tick/30-blast)<1):[]
       return {events,stalls,count:main.length,worst:top(main),blast,atBlast:vicinity.slice(vicinity.findIndex(q=>q.phase==='breach'),vicinity.findIndex(q=>q.phase==='breach')+3),maxBlast:top(vicinity,'ms',4),
         blastEvents:s.voices.played.boom,tailEvents:s.voices.played.rockfall,slowCPU:top(main,'sim',3),slowSubmit:top(main,'render',3),
         elapsed:performance.now()-origin,failure:main.filter(q=>q.ms>50).length,probe:'Wall-time between actual frame starts. Estimated remainder includes waiting for the next frame. Heap is approximate. No GPU fence, VSync changes, screenshots or profilers.'}
     },{track,sign,phase,warmup,end:duration?+duration:phase==='fuse'?31:9})
     const nvidia=stop()
     console.log(phase,'max',stats.worst[0],'blast',stats.atBlast[0],stats.maxBlast[0]?.ms,'long',stats.events.length,stats.stalls.length,drops.filter(t=>t.at>base).length)
     const data={base,browser:browser.version(),url,config,track,phase,sign,warmup,...stats,nvidia,nodeLate:drops.filter(x=>x.at>base)}
     writeFileSync('reports/'+tag+'/'+phase+'.json',JSON.stringify(data,null,2)+'\n')
     if(phase==='fuse')assert.equal(stats.blastEvents,1)
   }finally{stop()}
 })
}finally{clearInterval(probe)}
