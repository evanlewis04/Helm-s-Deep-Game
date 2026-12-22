/** Production media. One native 1080p shoulder + HUD for each of the 30
 * simulation ticks per second. The second pass drives the same controller
 * with the live AudioContext clock. Compare all player traces before muxing.
 * node tools/audio/studio.mjs [vark|kesh|rider] [sound|video|both] */
import {observe} from '../observe.mjs'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
const [role='vark',choice='both']=process.argv.slice(2)
const scene={
 vark:{id:'The-breach',start:584,length:550,phase:'fuse'},
 kesh:{id:'Across-the-line',start:287,length:455,phase:'fuse'},
 rider:{id:'First-light',start:0,length:528,phase:'dawn'}
}[role]
assert.ok(scene&&['sound','video','both'].includes(choice))
const {start,length,phase,id}=scene
const side=role==='vark'?'ash':'ward'
const source='work/reels/'+id
const name=i=>source+'/'+String(i).padStart(4,'0')+'.jpg'
mkdirSync(source,{recursive:true})
mkdirSync('reports/after',{recursive:true})
const build=createHash('sha256').update(readFileSync('Rainward-3.0.html')).digest('hex')
const resultPath='reports/after/'+id+'.json'
const report=existsSync(resultPath)?JSON.parse(readFileSync(resultPath)): {scene,role,build,side,seed:137,fps:30}
assert.equal(build,report.build)

async function pass(sound){
 await observe({phase,replay:'film',role,side,offline:true},async({page,browser,config,url})=>{
   report.browser=browser.version()
   report.config=config;report.query=new URL(url).search
   await page.waitForFunction(()=>rainward.sound.ready)
   await page.evaluate(async start=>{
     const r=rainward
     await document.fonts.ready
     if(start>30)r.advance(start-30)
     for(let i=0;i<Math.min(start,30);i++)r.advance(1)
     r.advance(0)
     window.tape=[]
     window.playTick=()=>{
       r.advance(1)
       const b=r.b,p=b.player
       window.tape.push([b.tick,b.phase,p.hp,p.action,p.x,p.z,p.yaw,b.kills,b.fxId,b.d.blownAt])
     }
   },start)
   if(sound){
     await page.keyboard.press('y')
     await page.waitForFunction(()=>rainward.sound.ctx?.currentTime>.31)
     const take=await page.evaluate(async length=>{
       const s=rainward.sound,c=s.ctx
       const rec=new MediaRecorder(s.record.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:192000})
       const chunks=[]
       rec.ondataavailable=e=>chunks.push(e.data)
       const done=new Promise((res,rej)=>{rec.onstop=res;rec.onerror=rej})
       const events=[],levels=[]
       const t0=c.currentTime,wall=performance.now()
       rec.start()
       const until=async t=>{
         while(t>c.currentTime-t0){
           if(performance.now()-wall>1000*(length/30+8))throw Error('Device clock stopped')
           await new Promise(resolve=>setTimeout(resolve,Math.min(12,Math.max(1,(t+t0-c.currentTime)*1000-2))))
         }
       }
       let maxLate=0,trigger=0,transient=''
       // Leave preroll for the microphone-free encoder; trim in the mux.
       const lead=.24
       for(let i=0;i<length;i++){
         const target=lead+i/30
         await until(target)
         maxLate=Math.max(maxLate,c.currentTime-t0-target)
         const before=rainward.b.fxId
         window.playTick()
         const b=rainward.b
         for(const e of b.effects)if(e.id>before&&['blast','horn','shaft','ladder','arrow','chime'].includes(e.kind)){
           events.push({kind:e.kind,atTick:b.tick,frame:i,t:c.currentTime-t0-lead,id:e.id,source:e.source})
         }
         if(!i&&s.voices.played.warhorn)events.push({kind:'horn',atTick:1,frame:0,t:0})
         const state=b.phase+' '+(s.score.levels.every(n=>n===0)?'drop':'music')
         if(transient!==state||i%30===0){
           levels.push({frame:i,state,gains:s.score.levels,voices:s.voices.count})
           transient=state
         }
         if(s.voices.played.boom&&!trigger)trigger=c.currentTime-t0-lead
       }
       await until(lead+length/30+.16)
       rec.stop();await done
       let a=new Uint8Array(await new Blob(chunks).arrayBuffer()),str=''
       for(let j=0;j<a.length;j+=8192)str+=String.fromCharCode(...a.subarray(j,j+8192))
       return {data:btoa(str),lead,maxLate,trigger,events,levels,starts:s.score.starts,peak:s.voices.peak,plays:s.voices.played,stolen:s.voices.stolen,skipped:s.voices.skipped}
     },length)
     const {data,...meta}=take
     writeFileSync(source+'/audio.webm',Buffer.from(data,'base64'))
     report.audio=meta
     console.log(id,'live sound',meta.maxLate,'max late',meta.trigger,'blast',meta.peak,'peak voices')
     assert.equal(meta.starts,1)
     if(phase==='fuse'){
       assert.equal(meta.plays.boom,1);assert.equal(meta.plays.rockfall,1)
       assert.ok(meta.levels.some(q=>q.state==='fuse drop')&&meta.levels.some(q=>q.state==='breach music'))
     }else assert.ok(meta.plays.warhorn)
   }else{
     const d=await page.context().newCDPSession(page)
     const shoot=async()=>Buffer.from((await d.send('Page.captureScreenshot',{format:'jpeg',quality:96,fromSurface:true,optimizeForSpeed:true})).data,'base64')
     await shoot()
     for(let i=0;i<length;i++){
       await page.evaluate(()=>window.playTick())
       writeFileSync(name(i),await shoot())
       if((i+1)%100===0)console.log(id,i+1,'of',length)
     }
     await d.detach()
     report.frames=length
   }
   const path=await page.evaluate(()=>window.tape)
   const brief=sound?'audioTrace':'videoTrace'
   writeFileSync(source+'/'+brief+'.json',JSON.stringify(path))
   report[brief]=createHash('sha256').update(JSON.stringify(path)).digest('hex')
   report.stamps=path.filter((_,i)=>i%30===0||i===path.length-1)
   report.frameFields=['tick','phase','health','action','x','z','yaw','kills','effectSerial','blastTime']
   if(report.audioTrace&&report.videoTrace){
     assert.equal(report.audioTrace,report.videoTrace,'Sound and picture trajectories differ')
     report.matched=length
   }
   writeFileSync(resultPath,JSON.stringify(report,null,2)+'\n')
 })
}
if(choice!=='video')await pass(true)
if(choice!=='sound')await pass(false)
