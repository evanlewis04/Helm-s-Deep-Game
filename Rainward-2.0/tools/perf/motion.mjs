/**
 * Animated, deterministic comparisons in the production renderer.
 *   node tools/perf/motion.mjs shadows [capture|preview|time]
 *   node tools/perf/motion.mjs smoothing [capture|preview|time]
 *   node tools/perf/motion.mjs shoulder [capture|preview|time]
 * The timing pass uses 1 animation callback per fixed game tick and no
 * readback. Use bench.mjs, not these intervals, for live browser frame rate.
 */
import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {join} from 'node:path'

const [study='shadows',task='time',pick='all']=process.argv.slice(2)
const profile={
 facing:{keys:['both','outer'],sites:['breach','wall','ridge','contact','hook'],density:1.8},
 shadows:{keys:['full','proxy'],sites:['breach','wall','ridge'],density:1.8},
 smoothing:{keys:['off','fxaa','msaa'],sites:['field','wall'],density:1},
 shoulder:{keys:['wide','standard','close'],sites:['contact','hook'],density:1}
}[study]
assert.ok(profile&&['capture','preview','time'].includes(task))
const sequences={
 wall:{phase:'wall',role:'warden',lead:154,frames:120},
 breach:{phase:'breach',role:'warden',lead:24,frames:120},
 ridge:{phase:'dawn',role:'warden',lead:69,frames:120},
 field:{phase:'wall',role:'raider',lead:9,frames:150},
 contact:{phase:'wall',role:'warden',lead:113,frames:150},
 hook:{phase:'wall',role:'raider',lead:31,frames:150}
}
const root='work/motion/'+study,base='http://127.0.0.1:'+Number(process.env.PORT||4183)+'/'
const sites=pick==='all'?profile.sites:profile.sites.filter(k=>pick.split(',').includes(k))
assert.ok(sites.length)
mkdirSync(root,{recursive:true});mkdirSync('reports/studies',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,args:['--enable-gpu','--use-angle=d3d11','--force_high_performance_gpu','--disable-background-timer-throttling']})
const record={study,task,channel:browser.version(),profile,sites,scenes:[],errors:[]}
const summary=ns=>{
 if(!ns.length)return null
 const sorted=[...ns].sort((a,b)=>a-b),pct=f=>+sorted[Math.ceil(f*sorted.length)-1].toFixed(3)
 return {n:ns.length,mean:+(ns.reduce((a,b)=>a+b,0)/ns.length).toFixed(3),p50:pct(.5),p95:pct(.95),max:pct(1)}
}
const begin=({type,variant,seq,site})=>{
 const r=window.rainward,v=r.view
 r.freeze(true);r.replay(null);r.sound.active=false
 if(type==='shadows')v.army.shadowDetail(variant==='proxy')
 if(type==='facing')v.light.figure.backFaceCulling=variant==='outer'
 if(type==='shoulder')v.opts.distance=variant
 if(site==='hook')r.replay('film')
 r.jump(seq.phase,seq.role,'order')
 v.zoom=0;v.crowdBlend=0;v.glance=0;v.pitchDelta=0;v.lookDelta=0
 v.respawned=-1
 // The camera rotates during real command ticks. No actor, action,
 // objective, angle of view or animation time is edited after a frame.
 const pan=t=>.5-.5*Math.cos(Math.PI*t)
 const cmd=i=>{
   const t=Math.max(0,Math.min(1,(i-seq.lead)/seq.frames))
   if(site==='field')return {yaw:Math.PI-.752+1.382*pan(t),pitch:-.174-.043*Math.sin(t*3.14),forward:i<28?.85:0}
   if(site==='wall')return {yaw:-.63+1.456*pan(t),pitch:.183+.053*Math.sin(t*3.14)}
   if(site==='ridge')return {yaw:-.31+.776*pan(t),pitch:-.082+.153*t}
   if(site==='breach')return {yaw:-.16+.55*pan(t),pitch:.207,forward:i<42?.74:0,attack:i>38,block:i>62&&i<78}
   if(site==='contact')return {yaw:.567-.25*pan(t),pitch:.127,forward:i<24?.878:0,block:i>83&&i<147,attack:i>=147}
   return {}
 }
 for(let i=0;i<seq.lead;){
   const n=Math.min(i>seq.lead-9?1:4,seq.lead-i)
   r.advance(n,cmd(i+n));i+=n
 }
 const step=i=>{
   r.advance(1,cmd(seq.lead+i))
   if(r.b.tick!==seq.lead+i+1)throw Error('simulation stopped')
 }
 const stamp=()=>{
   const b=r.b,p=b.player
   return {state:[b.tick,b.phase,p.role,p.action,p.hp,p.x,p.y,p.z,p.yaw,b.faceYaw,b.facePitch,b.kills,b.crowd.full,b.crowd.medium],
     camera:[...v.eye.asArray(),...v.dir.asArray(),v.camera.fov],background:v.army.background,
     visible:v.army.visible,triangles:v.triangles,draws:v.drawCalls,near:v.army.near,mid:v.army.mid,
     proxy:v.army.proxies?[...v.army.proxies.values()].reduce((n,b)=>n+b.count,0):0}
 }
 window.motion={step,stamp}
 return stamp()
}
const compare=async frames=>{
 const gl=document.getElementById('field').getContext('webgl2'),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
 const {step,stamp}=window.motion
 const gpu=[],pending=[],cpu=[],draws=[],triangles=[],path=[]
 let disjoint=false
 const collect=()=>{
   if(!ext)return
   disjoint ||= !!gl.getParameter(ext.GPU_DISJOINT_EXT)
   while(pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){
     const q=pending.shift()
     gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
     gl.deleteQuery(q)
   }
 }
 for(let i=0;i<6;i++){window.rainward.advance(0);await new Promise(requestAnimationFrame)}
 for(let i=0;i<frames;i++){
   await new Promise(requestAnimationFrame)
   const q=ext?gl.createQuery():null
   if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
   const start=performance.now();step(i);cpu.push(performance.now()-start)
   if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(q)}
   const s=stamp()
   if(i%20===0||i===frames-1)path.push(s)
   triangles.push(s.triangles);draws.push(s.draws)
   collect()
 }
 for(let n=0;pending.length&&n<90;n++){await new Promise(requestAnimationFrame);collect()}
 if(disjoint||pending.length)gpu.length=0
 return {gpu,disjoint,pending:pending.length,draws,triangles,path,cpu}
}
const reference=new Map()
async function testOne(variant){
 const aa=study==='smoothing'?variant:'fxaa'
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
 try{
   page.on('pageerror',e=>record.errors.push(e.message.slice(0,360)))
   page.on('console',m=>{if(m.type()==='error')record.errors.push(m.text().slice(0,320))})
   const q=new URLSearchParams({debug:1,auto:1,manual:1,phase:'wall',role:'warden',renderer:'webgl',length:'short',mode:'chronicle',preset:'balanced',aa,density:profile.density,seed:137})
   await page.goto(base+'?'+q,{waitUntil:'domcontentloaded'})
   await page.waitForFunction(()=>window.rainward?.ready,undefined,{timeout:72000})
   await page.evaluate(()=>document.fonts.ready)
   const d=await page.context().newCDPSession(page)
   const config=await page.evaluate(()=>{
     const r=window.rainward
     return {...r.perf.snapshot().config,samples:r.view.light.grade.inputTexture?.samples,passes:r.view.camera._postProcesses.filter(Boolean).map(m=>m.name)}
   })
   assert.deepEqual([config.width,config.height,config.samples,config.aa],[1920,1080,aa==='msaa'?4:1,aa])
   assert.equal(config.passes.some(s=>s==='Final edge filter'),aa==='fxaa')
   for(const site of sites){
     const seq=sequences[site]
     const first=await page.evaluate(begin,{type:study,variant,seq,site})
     let result={site,variant,seq,config,first}
     if(task==='time'){
       const data=await page.evaluate(compare,seq.frames)
       result={...result,gpu:summary(data.gpu),cpu:summary(data.cpu),disjoint:data.disjoint,pending:data.pending,path:data.path,triangles:summary(data.triangles),draws:summary(data.draws)}
       if(variant==='proxy')assert.ok(data.path.some(v=>v.proxy>0))
       console.log(variant,site,'gpu',result.gpu?.p50,result.gpu?.p95,'cpu',result.cpu.p50,'tri M',(result.triangles.mean/1e6).toFixed(3))
     }else{
       const dir=join(root,task,site,variant);mkdirSync(dir,{recursive:true})
       const snap=async file=>{
         const result=await d.send('Page.captureScreenshot',{format:'jpeg',quality:98,fromSurface:true,optimizeForSpeed:true})
         writeFileSync(join(dir,file+'.jpg'),Buffer.from(result.data,'base64'))
       }
       await page.waitForTimeout(145)
       result.path=[]
       for(let i=0;i<seq.frames;i++){
         const s=await page.evaluate(i=>{window.motion.step(i);return window.motion.stamp()},i)
         if(i%20===0||i===seq.frames-1)result.path.push(s)
         if(task==='capture'||i%Math.ceil(seq.frames/6)===0)await snap(String(i).padStart(4,'0'))
       }
       console.log(task,variant,site,seq.frames,'ticks')
     }
     for(const [i,s] of result.path.entries()){
       const id=site+' '+i,ref=reference.get(id)
       if(!ref){reference.set(id,s);continue}
       assert.deepEqual(s.state,ref.state,id+' states differ')
       if(study!=='shoulder')assert.deepEqual(s.camera,ref.camera,id+' cameras differ')
     }
     record.scenes.push(result)
     assert.deepEqual(record.errors,[])
     writeFileSync(join(root,task+'.json'),JSON.stringify(record,null,2)+'\n')
   }
 }finally{await page.close()}
}
try{
 const variants=task==='time'?[...profile.keys,...profile.keys.slice().reverse()]:profile.keys
 for(const variant of variants)await testOne(variant)
 assert.deepEqual(record.errors,[])
 if(task!=='preview'&&pick==='all')writeFileSync('reports/studies/'+study+'-'+task+'.json',JSON.stringify(record,null,2)+'\n')
}finally{await browser.close()}
