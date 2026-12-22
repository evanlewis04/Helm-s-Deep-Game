/** Isolated rendering studies. Run node tools/lighting/build.mjs first.
 * node tools/lighting/proof.mjs scout v1 probe:balanced:0
 * node tools/lighting/proof.mjs bench v1 probe:balanced:0,planar:balanced:0,pom:balanced:0 court,climb
 * node tools/lighting/proof.mjs clip v1 probe:balanced:0,planar:balanced:0 court
 * Does not use the main launcher or write into the shipped distribution. */
import {createServer} from 'node:http'
import {resolve,join,extname,sep} from 'node:path'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const [command='scout',tag='v1',tests='probe:balanced:0',which='']=process.argv.slice(2)
assert.ok(['scout','clip','bench','real','depth'].includes(command))
assert.match(tag,/^[a-z0-9_-]+$/i)
const output=resolve('work/lighting',tag)
await mkdir(output,{recursive:true})
const dist=resolve('work/lighting',process.argv[6]==='parity'?'parity-dist':'dist')
const source=JSON.parse(await readFile(join(dist,'lighting-proof.json'),'utf8'))
const digest=x=>createHash('sha256').update(x).digest('hex')
const mime={'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.webp':'image/webp','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.wasm':'application/wasm','.json':'application/json'}
const server=createServer(async(req,res)=>{
 try{
   const u=new URL(req.url,'http://127.0.0.1/')
   const file=resolve(dist,u.pathname==='/'?'index.html':'.'+decodeURIComponent(u.pathname))
   if(!file.startsWith(dist+sep)||!['GET','HEAD'].includes(req.method))throw Error('Invalid path')
   const data=await readFile(file)
   res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Content-Length':data.length,'Cache-Control':'no-store'})
   res.end(req.method==='GET'?data:undefined)
 }catch{res.writeHead(404).end()}
})
const viewport={width:1920,height:1080}
const routes={
 court:{phase:'retreat',role:'warden',spawn:'courtyard',ticks:[1,40,70,89,118,145],first:22},
 wall:{phase:'wall',role:'warden',spawn:'order',ticks:[38,160,239,342,525],first:174},
 turn:{phase:'wall',role:'warden',spawn:'wall',ticks:[35,85,121],first:18},
 climb:{phase:'wall',role:'raider',spawn:'order',ticks:[35,82,110,142,171,225],first:61},
 rain:{phase:'rain',role:'warden',spawn:'order',ticks:[72,185],first:82},
 melee:{phase:'breach',role:'warden',spawn:'order',ticks:[43,117,221],first:85},
 dawn:{phase:'dawn',role:'warden',spawn:'order',ticks:[51,121,206],first:22},
 gate:{phase:'sortie',role:'warden',spawn:'gate',ticks:[3,33,86],first:12},
}
const choices=which?which.split(','):command==='scout'?Object.keys(routes):['court']
for(const key of choices)assert.ok(Object.hasOwn(routes,key))
// The rehearsal uses the public simulation's 30 Hz input step. It does
// not modify actor state or move the camera outside the shoulder rig.
function install(){
 window.lightingRoute=(key,data)=>{
   const r=window.rainward
   const scripted=['court','turn','gate'].includes(key)
   r.freeze(true);r.replay(scripted?null:'film');r.jump(data.phase,data.role,data.spawn)
   const view=r.view
   view.zoom=0;view.crowdBlend=0;view.camDist=4.11;view.followY=0
   const command=t=>{
     if(key==='court')return {forward:t<139?.67:0,yaw:3.58-.28*Math.cos(t*.038),pitch:.38+.074*Math.sin(t*.051)}
     if(key==='turn')return {forward:t<20?.6:0,yaw:.12+1.37*Math.sin(.023*t),pitch:.23+.13*Math.sin(.047*t)}
     if(key==='gate')return {forward:t<78?.85:0,yaw:.15*Math.sin(.03*t),pitch:.074+.15*Math.sin(.041*t)}
   }
   const step=target=>{
     if(!scripted&&target-r.b.tick>24)r.advance(target-r.b.tick-20)
     while(r.b.tick<target){
       const before=r.b.tick
       r.advance(1,command(before+1))
       if(before>=r.b.tick)throw Error('Simulation stopped at '+before+' in '+key)
     }
   }
   const state=()=>{
     const b=r.b,p=b.player
     return {tick:b.tick,phase:b.phase,position:[p.x,p.y,p.z],role:p.role,hp:p.hp,action:p.action,
       eye:view.eye.asArray(),direction:view.dir.asArray(),fov:view.camera.fov,swaps:b.swaps,
       draws:view.drawCalls,triangles:view.triangles,active:b.crowd.full,reduced:b.crowd.medium,
       background:view.army.background,visible:view.army.visible}
   }
   window.stepStudy=step;window.studyState=state
 }
}
const timing=async({first,total,id,data})=>{
 const r=window.rainward,v=r.view
 const canvas=document.querySelector('#field')
 const gl=v.engine.isWebGPU?null:canvas.getContext('webgl2')
 const ext=gl?.getExtension('EXT_disjoint_timer_query_webgl2')
 const progress=[],frame=[],gpu=[],cpu=[],draws=[],tris=[],queries=[]
 let disjoint=false
 function harvest(){
   if(!ext)return
   disjoint ||= !!gl.getParameter(ext.GPU_DISJOINT_EXT)
   while(queries.length&&gl.getQueryParameter(queries[0],gl.QUERY_RESULT_AVAILABLE)){
     const q=queries.shift()
     gpu.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
     gl.deleteQuery(q)
   }
 }
 window.stepStudy(first-1)
 for(let i=0;i<12;i++){r.advance(0);await new Promise(requestAnimationFrame)}
 let last=performance.now()
 for(let i=0;i<total;i++){
   await new Promise(requestAnimationFrame)
   const start=performance.now()
   if(i)frame.push(start-last)
   last=start
   let q
   if(ext){q=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,q)}
   window.stepStudy(first+i)
   if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);queries.push(q)}
   cpu.push(performance.now()-start)
   draws.push(v.drawCalls);tris.push(v.triangles)
   if(i===0||i===total-1||i%30===0)progress.push(window.studyState())
   harvest()
 }
 for(let i=0;i<50&&queries.length;i++){await new Promise(requestAnimationFrame);harvest()}
 if(disjoint||queries.length)gpu.length=0
 // A second pass submits groups of twelve simulation/render steps without
 // waiting for vsync between frames. Fence after the group to include
 // pending GPU work. This is a throughput diagnostic, never FPS.
 const batchMs=[]
 if(gl){
   const finish=async()=>{
     const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
     gl.flush()
     let attempts=0
     while(true){
       await new Promise(resolve=>setTimeout(resolve,1))
       const result=gl.clientWaitSync(fence,0,0)
       if(result===gl.ALREADY_SIGNALED||result===gl.CONDITION_SATISFIED)break
       if(result===gl.WAIT_FAILED||attempts++>400)throw Error('Study fence failed')
     }
     gl.deleteSync(fence)
   }
   window.lightingRoute(id,data)
   window.stepStudy(first-1)
   await finish()
   for(let i=0;i<total;i+=12){
     const start=performance.now()
     for(let n=0;n<12;n++)window.stepStudy(first+i+n)
     await finish()
     batchMs.push((performance.now()-start)/12)
   }
 }
 return {frame,cpu,gpu,batchMs,disjoint,remaining:queries.length,progress,draws,tris}
}
function summarize(values){
 if(!values.length)return null
 const sorted=[...values].sort((a,b)=>a-b)
 const mean=values.reduce((s,x)=>s+x,0)/values.length
 const pct=n=>+sorted[Math.ceil(n*values.length)-1].toFixed(3)
 return {n:values.length,mean:+mean.toFixed(3),p50:pct(.50),p95:pct(.95),p99:pct(.99),peak:pct(1)}
}
function round(x){return +x.toFixed(4)}
async function proof(browser,base,name){
 const [variant,preset='balanced',plane='0',renderer='webgl']=name.split(':')
 assert.ok(['probe','planar','pom','unshadowed','interpolated','volume','soft'].includes(variant))
 assert.ok(['low','balanced','high'].includes(preset)&&['0','8'].includes(plane))
 assert.ok(['webgl','webgpu'].includes(renderer))
 const key=[variant,preset,plane,renderer].join('-')
 const folder=join(output,key)
 await mkdir(folder,{recursive:true})
 const page=await browser.newPage({viewport,deviceScaleFactor:1})
 const errors=[]
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 page.on('console',m=>{if(m.type()==='error'){const t=m.text().slice(0,950);console.error(t);errors.push(t)}})
 const query={debug:1,auto:1,manual:1,phase:'wall',side:'ward',replay:'film',length:'short',mode:'chronicle',seed:137,
   density:1,preset,aa:'fxaa',renderer,lightingProof:variant,plane}
 try{
   await page.goto(base+'?'+new URLSearchParams(query).toString(),{waitUntil:'domcontentloaded'})
   await page.waitForFunction(()=>window.rainward?.ready,null,{timeout:60000})
   await page.evaluate(install)
   const cdp=await page.context().newCDPSession(page)
   const shoot=async()=>Buffer.from((await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:95,fromSurface:true,optimizeForSpeed:true})).data,'base64')
   const config=await page.evaluate(()=>{
     const v=window.rainward.view,l=v.light
     const tex=[...l.assets].map(([name,t])=>({name,hardwareSRGB:t.getInternalTexture()?._useSRGBBuffer,manualGamma:t.gammaSpace}))
     const targets=v.scene.customRenderTargets.map(t=>[t.name,t.getRenderWidth(),t.getRenderHeight(),t.renderList?.length])
     return {api:v.backend,adapter:v.adapter,width:v.engine.getRenderWidth(true),height:v.engine.getRenderHeight(true),
       tex,targets,shaderReady:[...l.materials].map(t=>[t.name,!!t.getEffect()?.isReady()])}
   })
   console.log(key,config.api,config.adapter,JSON.stringify(config.targets))
   if(renderer==='webgl')assert.match(config.api,/WebGL 2/)
   else assert.match(config.api,/WebGPU/)
   if(renderer==='webgl')assert.match(config.adapter,/RTX 3050/)
   if(preset!=='low')assert.deepEqual([config.width,config.height],[1920,1080])
   for(const t of config.tex)assert.equal(Boolean(t.hardwareSRGB||t.manualGamma),!t.name.endsWith('-n'),t.name+' color space')
   assert.equal(config.targets.some(t=>t[0]==='Planar study'),variant==='planar')
   const record={source,command,query,viewport,browser:browser.version(),config,routes:{},errors}
   for(const id of choices){
     const data=routes[id]
     await page.evaluate(([id,data])=>window.lightingRoute(id,data),[id,data])
     const first=data.first
     if(command==='bench'){
       const result=await page.evaluate(timing,{first,total:120,id,data})
       const summary=Object.fromEntries(['frame','cpu','gpu','batchMs','draws','tris'].map(key=>[key,summarize(result[key])]))
       const signature=digest(JSON.stringify(result.progress.map(({draws,triangles,...x})=>x)))
       record.routes[id]={signature,summary,...result}
       console.log(id,'paced p50/p95',summary.frame.p50,summary.frame.p95,'GPU',JSON.stringify(summary.gpu),'batch median',summary.batchMs?.p50,'draws',summary.draws.mean,'triangles',summary.tris.mean,signature.slice(0,9))
     }else if(command==='real'){
       const r=await page.evaluate(async()=>{
         const r=window.rainward
         r.freeze(false)
         await new Promise(resolve=>setTimeout(resolve,2000))
         r.perf.reset()
         await new Promise(resolve=>setTimeout(resolve,16000))
         const result=r.perf.snapshot().total
         r.freeze(true)
         return {result,stop:r.state()}
       })
       record.routes[id]=r
       console.log(id,'real',r.result.fps,r.result.frameMs,r.stop.phase)
     }else{
       const sequence=command==='clip'?Array.from({length:120},(_,i)=>first+i):
         command==='depth'?[data.ticks[Math.floor(data.ticks.length/2)]]:data.ticks
       if(command==='clip')await page.evaluate(first=>{
         window.stepStudy(first-1)
         for(let i=0;i<12;i++)window.rainward.advance(0)
       },first)
       const frames=[]
       for(const tick of sequence){
         const meta=await page.evaluate(t=>{
           window.stepStudy(t)
           return window.studyState()
         },tick)
         assert.equal(meta.tick,tick)
         if(tick===sequence[0])await shoot()
         const name=id+'-'+String(tick).padStart(4,'0')+'.jpg'
         await writeFile(join(folder,name),await shoot())
         if(command==='depth'){
           const map=await page.evaluate(async()=>{
             const target=window.rainward.view.light.shadow
             const bytes=await target.readPixels()
             let raw=''
             for(let start=0;start<bytes.length;start+=8192)raw+=String.fromCharCode(...bytes.subarray(start,start+8192))
             return btoa(raw)
           })
           await writeFile(join(folder,id+'.rgba'),Buffer.from(map,'base64'))
         }
         frames.push({...meta,file:name})
       }
       const signature=digest(JSON.stringify(frames.map(({draws,triangles,...x})=>x)))
       record.routes[id]={signature,frames}
       console.log(id,frames.length,'pictures',signature.slice(0,10),'from',frames[0].position.map(round),'to',frames.at(-1).position.map(round))
     }
     await writeFile(join(folder,command+'.json'),JSON.stringify(record,null,2))
   }
   assert.deepEqual(errors,[])
 }finally{await page.close()}
}
let browser
try{
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)})
 const base='http://127.0.0.1:'+server.address().port+'/'
 browser=await chromium.launch({headless:true,channel:'chrome',chromiumSandbox:true,
   args:['--enable-gpu','--use-angle=d3d11','--force_high_performance_gpu','--disable-background-timer-throttling']})
 for(const name of tests.split(','))await proof(browser,base,name)
}finally{await browser?.close();server.close()}
