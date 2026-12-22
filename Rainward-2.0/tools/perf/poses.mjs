/** Measure the full character update, including all buffers and formations.
 * Two passes in each direction. Same 180 rendered frames, 90 game ticks and
 * 1080p view. This is CPU work submitted inside a frame, not a GPU timing. */
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,args:['--enable-gpu','--use-angle=d3d11','--force_high_performance_gpu','--disable-background-timer-throttling']})
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,320))})
 const q=new URLSearchParams({debug:1,auto:1,manual:1,phase:'wall',role:'warden',renderer:'webgl',length:'short',mode:'chronicle',preset:'balanced',aa:'fxaa',density:1.8,seed:137})
 await page.goto('http://127.0.0.1:'+Number(process.env.PORT||4183)+'/?'+q)
 await page.waitForFunction(()=>window.rainward?.ready,undefined,{timeout:60000})
 const config=await page.evaluate(()=>window.rainward.perf.snapshot().config)
 const tests=[]
 for(const [phase,at,yaw,pitch] of [['wall',115,.13,.25],['breach',38,.04,.13],['dawn',53,0,-.12]]){
   const row=await page.evaluate(async({phase,at,yaw,pitch})=>{
     const r=window.rainward,v=r.view,army=v.army,poses=army.poses,n=180
     const runs=[],average=a=>+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(4)
     const distribution=a=>{const sorted=[...a].sort((a,b)=>a-b);return {mean:average(a),median:+sorted[Math.floor(.5*a.length)].toFixed(3),p95:+sorted[Math.floor(.95*a.length)].toFixed(3)}}
     r.freeze(true);r.replay(null)
     const cmd={right:0,forward:0,yaw,pitch,attack:false,block:false,sprint:false,use:false,evade:false,ability:false,secondary:false,mount:false,bow:false}
     const update=army.update
     const prior=poses.enabled
     try{
       for(const mode of ['warm','every','sample','sample','every']){
         poses.enabled=mode!=='every'
         const times=[],solved=[],reused=[],bodies=[],scenery=[]
         r.jump(phase,'warden','order');v.crowdBlend=0;v.zoom=0
         r.camera(yaw,pitch);r.advance(at,cmd)
         const b=r.b
         army.update=function(...args){
           const start=performance.now()
           update.apply(this,args)
           times.push(performance.now()-start)
           bodies.push(army.near+army.mid+army.low)
           scenery.push(army.background)
           solved.push(poses.solved);reused.push(poses.reused)
         }
         for(let frame=0;frame<(mode==='warm'?60:n);frame++){
           await new Promise(resolve=>requestAnimationFrame(resolve))
           if(frame%2===0){
             cmd.yaw=yaw+.31*Math.sin(frame*.028)
             b.step(cmd)
           }
           v.render(b,1/60,(frame%2+1)*.5,false,false)
         }
         army.update=update
         cmd.yaw=yaw
         if(mode!=='warm')runs.push({mode,ms:distribution(times),solved:average(solved),reused:average(reused),inView:average(bodies),background:average(scenery),tick:b.tick,hp:b.player.hp,view:v.eye.asArray()})
       }
     }finally{army.update=update;poses.enabled=prior}
     return {phase,at,yaw,pitch,frames:n,runs}
   },{phase,at,yaw,pitch})
   const first=row.runs[0]
   for(const x of row.runs){
     assert.deepEqual([x.tick,x.hp,x.view,x.inView,x.background],[first.tick,first.hp,first.view,first.inView,first.background])
     if(x.mode==='sample')assert.ok(x.reused>0)
   }
   tests.push(row)
   console.log(phase,row.runs.map(s=>[s.mode,s.ms.mean,s.ms.p95,s.solved,s.reused]))
 }
 assert.deepEqual(errors,[])
 mkdirSync('reports/studies',{recursive:true})
 writeFileSync('reports/studies/poses.json',JSON.stringify({version:browser.version(),config,tests},null,2)+'\n')
}finally{await browser.close()}
