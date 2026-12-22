/** Capture the live Rainward renderer and HUD at every fixed 1/30 s command.
 * Re-run the same inputs on a real WebAudio clock for the audio stream. */
const {chromium}=require('playwright-core')
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict')
const shots=require('./shots.cjs')
const [location='work/gameplay',selector='all',mode='both']=process.argv.slice(2)
const w=1920,h=1080
const base='http://127.0.0.1:'+Number(process.env.PORT||4183)
const folder=path.join(path.resolve(location),'raw')
const list=shots.filter(s=>selector==='all'||selector.split(',').includes(s.key))
assert.ok(list.length&&['video','sound','both'].includes(mode),'Check take name and capture mode')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const stamp=()=>new Date().toISOString().slice(11,19)
const frame=n=>String(n).padStart(4,'0')+'.jpg'
const summary=()=>{let r=window.rainward,s=r.state();return [s.time,s.phase,s.role,s.hp,s.kills,s.deaths,s.position,s.swaps,s.action,s.mounted,s.renown,s.climbs,s.pushes,s.unlocked,r.panel,s.order,s.objective.label]}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,args:['--enable-gpu','--use-angle=d3d11','--force_high_performance_gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 try{
 for(const shot of list){
   const {phase,role,key:tag,skipSeconds:skip,pick,seed}=shot
   const dir=path.join(folder,tag)
   fs.mkdirSync(dir,{recursive:true})
   const tape=JSON.parse(fs.readFileSync(path.join(dir,'input.json')))
   const {commands,summary:expected}=tape
   assert.deepEqual([expected.phase,expected.pick,expected.seed,commands.length],[phase,pick,seed,shot.frames])
   assert.equal(commands.filter(x=>!x).length,60)
   // Use the same input entry point as every recorded replay. Each
   // neutral or pressed command field is supplied by the tape below.
   const url=base+'/?debug=1&auto=1&manual=1&replay=film&phase='+phase+'&role='+role+'&preset=balanced&aa=fxaa&length=short&renderer=webgl&density=1&seed='+seed
   const log=[],warnings=[],args={phase,role,skip:+skip,pick,total:shot.frames,seed}
   async function openPage(){
     const page=await b.newPage({viewport:{width:+w,height:+h},deviceScaleFactor:1})
     page.on('pageerror',e=>{console.error(String(e));log.push(e.message)})
     page.on('console',m=>{
       if(m.type()==='error')log.push(m.text().slice(0,280))
       if(m.type()==='warning'&&warnings.length<20)warnings.push(m.text().slice(0,280))
     })
     await page.goto(url,{waitUntil:'domcontentloaded'})
     await page.waitForFunction(()=>window.rainward?.ready,undefined,{timeout:65000})
     assert.equal(await page.evaluate(()=>window.rainward.view.engine.getRenderWidth(true)),w)
     await page.evaluate(async({phase,role,skip,pick,commands,picker})=>{
       const r=window.rainward
       r.jump(phase,role);r.freeze(true)
       r.sound.active=false
       const n=Math.round(skip*30)
       if(n>23)r.advance(n-23)
       for(let i=0;i<Math.min(n,23);i++)r.advance(1)
       r.advance(0)
       r.sound.last=skip>0?r.b.fxId:0
       window.pad=function tick(j){
         const t=window.rainward
         if(j===picker){
            if(!t.b.unlocked||t.b.player.flight||t.b.player.link||t.panel!=='play')throw Error('Choice unavailable at '+j)
            window.entered=j
            for(const name of ['keydown','keyup'])document.dispatchEvent(new KeyboardEvent(name,{key:'h',code:'KeyH',bubbles:true}))
            if(t.panel!=='heroes')throw Error('No hero picker')
         }
         if(t.panel==='heroes'&&j-window.entered>=60){
           const button=document.querySelector('[data-act="hero"][data-val="'+pick+'"]')
           if(!button)throw Error('Missing '+pick)
           button.click()
           if(t.b.player.role!==pick||t.panel!=='play')throw Error('Selection did not take')
         }
         if(t.panel==='heroes')return j===window.entered?'enter':'hold'
         if(!commands[j]||t.panel!=='play')throw Error('Failed on command '+j)
         t.advance(1,commands[j])
         return 'live'
       }
       await document.fonts.ready
     },{...args,commands,picker:expected.picker})
     await sleep(180)
     return page
   }
   const started=Date.now(),events=[],video=mode!=='sound',sound=mode!=='video'
   let initial,terminal,picker=-1
   if(video){
     const page=await openPage(),d=await page.context().newCDPSession(page)
     initial=await page.evaluate(summary)
     const shoot=async()=>Buffer.from((await d.send('Page.captureScreenshot',{format:'jpeg',quality:94,fromSurface:true,optimizeForSpeed:true})).data,'base64')
     await shoot()
     let last
     console.log(stamp(),tag,'START',initial.slice(0,5),args.total)
     for(let i=0;i<args.total;i++){
        const result=await page.evaluate(j=>window.pad(j),i)
        if(result==='enter'){
          picker=i
          await page.evaluate(()=>Promise.all(Array.from(document.querySelectorAll('.portrait img'),e=>e.decode())))
          await sleep(290)
        }
        if(result!=='hold')last=await shoot()
        const fn=path.join(dir,frame(i))
        fs.writeFileSync(fn,last)
        if(!(i%10)||result==='enter')events.push([i,...await page.evaluate(summary)])
        if(!((i+1)%90))console.log(stamp(),tag,i+1,'of',args.total)
     }
     terminal=await page.evaluate(summary)
     await page.close()
     const videoTime=(Date.now()-started)/1000
     fs.writeFileSync(path.join(dir,'picture.json'),JSON.stringify({url,args,tag,w,h,picker,videoTime,initial,terminal,events,log,warnings},null,1))
     assert.deepEqual([terminal[0],terminal[2],terminal[4],terminal[5],terminal[12],picker],[expected.seconds,pick,expected.kills,expected.deaths,expected.repels,expected.picker])
     console.log(stamp(),tag,'frames',args.total,'took',videoTime,'sec',terminal.slice(0,5),'hero panel',picker)
   }else{
     const dat=JSON.parse(fs.readFileSync(path.join(dir,'picture.json')))
     initial=dat.initial;terminal=dat.terminal
   }
   if(sound){
     const page=await openPage()
     assert.deepEqual(await page.evaluate(summary),initial)
     const {data,millis,maxLate}=await page.evaluate(async({total})=>{
       const r=window.rainward
       r.toggleSound()
       const s=r.sound
       await Promise.race([s.ctx.resume(),new Promise(rs=>setTimeout(rs,1500))])
       if(s.ctx.state!=='running')throw Error('Audio '+s.ctx.state)
       const chunks=[]
       const rec=new MediaRecorder(s.record.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:192000})
       rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
       const stop=new Promise(resolve=>rec.onstop=resolve)
       rec.start()
       const start=performance.now(),base=s.ctx.currentTime
       // Tick to the audio clock. A real-time context can run behind the
       // wall clock when a device starts or the host misses its timeslice.
       const until=async seconds=>{
         for(;;){
           const remaining=base+seconds-s.ctx.currentTime
           if(remaining<=0)return
           if(performance.now()-start>(total/30+10)*1000)throw Error('Audio clock stopped')
           await new Promise(res=>setTimeout(res,Math.max(1,Math.min(12,remaining*1000-1))))
         }
       }
       let maxLate=0
       for(let n=0;n<total;n++){
          await until(n/30)
          maxLate=Math.max(maxLate,(s.ctx.currentTime-base-n/30)*1000)
          window.pad(n)
       }
       await until(total/30+.20)
       const millis=performance.now()-start
       rec.stop();await stop
       const a=await new Blob(chunks,{type:'audio/webm'}).arrayBuffer()
       let final=''
       for(let p=0;p<a.byteLength;p+=16000)final+=String.fromCharCode(...new Uint8Array(a,p,Math.min(16000,a.byteLength-p)))
       return {data:btoa(final),millis,maxLate}
     },args)
     const end=await page.evaluate(summary)
     fs.writeFileSync(path.join(dir,'audio.webm'),Buffer.from(data,'base64'))
     fs.writeFileSync(path.join(dir,'sound.json'),JSON.stringify({end,millis,maxLate,log,warnings},null,1))
     assert.deepEqual(end,terminal,'Sound pass must match the exact end state of the picture run')
     console.log(stamp(),tag,'audio',millis.toFixed(0)+'ms','largest late command',maxLate.toFixed(1)+'ms','synced',data.length,'bytes',log)
     await page.close()
   }
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
