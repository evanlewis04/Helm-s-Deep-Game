/** Isolate the first second of the live fuse and the opening on the same
 * camera. Trace the test browser's graphics pipeline only, to local work/.
 * The resulting timing is diagnostic, never used for a release FPS score. */
import {observe} from '../observe.mjs'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {once} from 'node:events'
const [tag='lit',port='4184',which='fuse',start='16.5',stop='29.5']=process.argv.slice(2)
process.env.PORT=port
const folder='work/trace'
mkdirSync(folder,{recursive:true})
const {track,sign,warmup}=JSON.parse(readFileSync('reports/after/track-'+which+'.json'))
const name=folder+'/'+tag
await observe({phase:which,side:track.role==='warden'?'ward':'ash',replay:'match'},async({page,browser})=>{
 await page.keyboard.press('y')
 await page.waitForFunction(()=>rainward.sound.ready&&rainward.sound.ctx?.currentTime>.14,null,{timeout:15000})
 const cdp=await browser.newBrowserCDPSession()
 const categories='gpu,cc,toplevel,viz,devtools.timeline,blink.user_timing,disabled-by-default-gpu.service'
 await page.evaluate(({track,sign,warmup,skip})=>{
  const g=rainward,b=g.b,v=g.view,follow=v.follow
  v.follow=function(b,dt,a,...rest){
    follow.call(this,b,dt,a,...rest)
    const t=Math.min(1,Math.max(0,(b.time+a/30-warmup)/track.duration)),k=t*t*(3-2*t)
    const put=(p,u,w)=>p.set(sign*(u[0]+(w[0]-u[0])*k),u[1]+(w[1]-u[1])*k,u[2]+(w[2]-u[2])*k)
    put(v.eye,track.from,track.to);put(v.focus,track.target,track.end)
    v.focus.subtractToRef(v.eye,v.dir);v.dir.normalize()
    v.right.set(v.dir.z,0,-v.dir.x).normalize()
    const d=v.dir,r=v.right
    v.up.set(d.y*r.z,d.z*r.x-d.x*r.z,-d.y*r.x)
    v.camera.fov=1.031;v.camera.position.copyFrom(v.eye);v.camera.setTarget(v.eye.add(v.dir))
  }
  if(skip>1)g.advance(Math.round((skip-1)*30))
  for(let i=0;i<30&&i<skip*30;i++)g.advance(1)
  g.perf.reset()
  g.freeze(false)
 },{track,sign,warmup,skip:+start})
 if(+start>0)await page.waitForFunction(t=>rainward.b.time>=t,+start+3)
 const data=[]
 await cdp.send('Tracing.start',{categories,transferMode:'ReturnAsStream',options:'record-as-much-as-possible'})
 const frames=await page.evaluate(async stop=>{
   const g=rainward,b=g.b,measurements=[]
   while(b.time<stop){
     await new Promise(requestAnimationFrame)
     const s=g.perf.previous
     performance.mark('siege-'+measurements.length)
     measurements.push({tick:b.tick,time:+b.time.toFixed(3),at:g.perf.last,sim:+s.simMs.toFixed(2),render:+s.renderMs.toFixed(2),voices:g.sound.voices.count,tri:g.view.triangles,lit:b.d.ignition,blast:b.d.blownAt})
   }
   g.freeze()
   return measurements
 },+stop)
 const done=once(cdp,'Tracing.tracingComplete')
 await cdp.send('Tracing.end')
 const [{stream,dataLossOccurred}]=await done
 if(dataLossOccurred)console.warn('trace truncated')
 for(;;){
   const {data:chunk,eof,base64Encoded}=await cdp.send('IO.read',{handle:stream,size:4194304})
   data.push(Buffer.from(chunk,base64Encoded?'base64':'utf8'))
   if(eof)break
 }
 await cdp.send('IO.close',{handle:stream})
 await cdp.detach()
 const raw=Buffer.concat(data)
 writeFileSync(name+'-trace.json',raw)
 const rows=JSON.parse(raw.toString()).traceEvents
 const threads={},thread=q=>q.pid+':'+q.tid
 for(const q of rows)if(q.name==='thread_name')threads[thread(q)]=q.args.name
 const markers=rows.filter(q=>q.name?.startsWith('siege-')).sort((a,b)=>a.ts-b.ts)
 for(let i=0;i<frames.length;i++){
   const f=frames[i],next=frames[i+1]
   f.mark=markers[i]?.ts
   f.ms=next?+(next.at-f.at).toFixed(2):0
 }
 const events=rows.filter(q=>q.ph==='X'&&q.dur>4250).map(q=>({at:q.ts,fn:q.name,d:+(q.dur/1000).toFixed(2),cpu:q.tdur&&+(q.tdur/1000).toFixed(2),thread:threads[thread(q)]||thread(q),origin:q.args?.src_func||q.args?.source_function,src:q.args?.src_file}))
 const worst=frames.slice().sort((a,b)=>b.ms-a.ms).slice(0,10)
 const gaps=worst.map(f=>({t:f.time,ms:f.ms,render:f.render,sim:f.sim,events:events.filter(q=>q.at<=f.mark+f.ms*1000&&q.at+q.d*1000>=f.mark-3000).sort((a,b)=>b.d-a.d).slice(0,15)}))
 writeFileSync(name+'-inspect.json',JSON.stringify({frames,events,gaps},null,1))
 console.log(tag,'MB',raw.length/1000000,'markers',markers.length,'frames',frames.length,'slowest',gaps.map(q=>[q.t,q.ms]))
 for(const q of gaps.slice(0,4))console.log(q.t,q.ms,'render',q.render,q.events.slice(0,7).map(r=>[r.thread,r.fn,r.d,r.cpu,r.origin].join('/')).join(' '))
})
