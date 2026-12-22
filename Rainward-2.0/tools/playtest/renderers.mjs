/** Check renderer changes and real back-buffer sizes on the production server.
 * node tools/playtest/renderers.mjs [chrome|edge] [webgl|webgpu|all]
 * No frame-rate inference from these manually advanced shots. */
import {chromium} from 'playwright-core'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const [name='chrome',api='all']=process.argv.slice(2)
assert.ok(['chrome','edge'].includes(name)&&['webgl','webgpu','all'].includes(api))
const origin='http://127.0.0.1:'+Number(process.env.PORT||4183)
const folder='work/renderers-'+name
mkdirSync(folder,{recursive:true})
const stages=[]
if(api!=='webgl'){
 execFileSync(process.execPath,['--import','tsx','tools/lighting/check.mjs','--browser-stages'],{windowsHide:true,stdio:'inherit'})
 stages.push(...JSON.parse(readFileSync('work/lighting/stages.json','utf8')))
 assert.equal(stages.length,42)
}
const channel=name==='chrome'?'chrome':'msedge'
const browser=await chromium.launch({channel,headless:true,chromiumSandbox:true,args:['--enable-gpu','--use-angle=d3d11','--force_high_performance_gpu','--disable-background-timer-throttling']})
const report={channel,version:browser.version(),tests:[],errors:[]}
try{
 for(const [renderer,preset,aa] of [['webgl','low','off'],['webgl','balanced','fxaa'],['webgl','high','msaa'],['webgl','high','fxaa'],['webgpu','high','fxaa'],['webgpu','balanced','msaa']]){
  if(api!=='all'&&renderer!==api)continue
  const key=[renderer,preset,aa].join('-')
  const result={key,frames:[],warnings:[]}
  report.tests.push(result)
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
  page.on('pageerror',e=>report.errors.push([key,e.message]))
  page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==origin)report.errors.push([key,r.url()])})
  page.on('console',m=>{
   if(m.type()==='error')report.errors.push([key,m.text().slice(0,460)])
   if(m.type()==='warning'&&result.warnings.length<4)result.warnings.push(m.text().slice(0,170))
  })
  const params=new URLSearchParams({debug:1,auto:1,manual:1,phase:'wall',role:'warden',length:'short',preset,renderer,aa,density:1,seed:137})
  await page.goto(origin+'/?'+params,{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>window.rainward?.ready,undefined,{timeout:90000})
  result.open=await page.evaluate(()=>{
    const light=window.rainward.view.light
    return {elapsedMs:Math.round(performance.now()),surfaces:[...light.surfaces.keys()],programsReady:light.prepared()}
  })
  assert.ok(result.open.surfaces.includes('shale')&&result.open.programsReady)
  await page.evaluate(()=>document.fonts.ready)
  if(renderer==='webgpu'&&!report.compilation){
    // Conversion to WGSL alone does not validate derivative uniformity.
    // Run the browser's device compiler against every material combination.
    report.compilation=await page.evaluate(async shaders=>{
      const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'})
      if(!adapter)throw Error('No device compiler available')
      const device=await adapter.requestDevice()
      const results=[]
      try{
        for(const source of shaders){
          device.pushErrorScope('validation')
          const module=device.createShaderModule(source)
          const info=await module.getCompilationInfo()
          const validation=await device.popErrorScope()
          results.push({label:source.label,validation:validation?.message,messages:[...info.messages].map(m=>({type:m.type,message:m.message,line:m.lineNum}))})
        }
      }finally{device.destroy()}
      return results
    },stages)
    const bad=report.compilation.filter(m=>m.validation||m.messages.some(e=>e.type==='error'))
    console.log(report.compilation.length,'modules submitted to the WebGPU compiler.',bad.length,'failed')
    for(const problem of bad)report.errors.push([problem.label,problem.validation||problem.messages[0].message])
  }
  for(const [phase,role,steps,angle,pitch] of [['wall','warden',275,.28,.14],['breach','raider',81,3.03,.12],['dawn','rider',118,-.14,-.085]]){
    const state=await page.evaluate(async({phase,role,steps,angle,pitch})=>{
     const r=window.rainward
     r.jump(phase,role,'order')
     r.freeze(true);r.camera(angle,pitch)
     const input={yaw:angle,pitch}
     r.advance(steps-8,input)
     for(let i=0;i<8;i++){
       r.advance(1,input)
       await new Promise(res=>requestAnimationFrame(res))
     }
     const e=r.view.engine,b=r.b,c=e.getRenderingCanvas()
     const config=r.perf.snapshot().config
     const ai=e._adapterInfo
     return {config,canvas:[c.width,c.height],samples:r.view.light.grade.samples,adapter:ai?[ai.vendor,ai.architecture,ai.device]:undefined,phase:b.phase,role:b.player.role,tick:b.tick,drawCalls:r.view.drawCalls,background:r.view.army.background,visible:r.view.army.visible,triangles:r.view.triangles}
    },{phase,role,steps,angle,pitch})
    result.frames.push(state)
    assert.equal(state.config.backend,renderer==='webgpu'?'WebGPU':'WebGL 2')
    assert.deepEqual(state.canvas,preset==='low'?[1280,720]:[1920,1080])
    assert.deepEqual([state.config.preset,state.config.aa,state.role,state.phase,state.tick],[preset,aa,role,phase,steps])
    assert.ok(state.visible>10&&state.triangles>15000)
    if(aa==='msaa')assert.equal(state.samples,4)
    await page.waitForTimeout(180)
    await page.screenshot({type:'jpeg',quality:94,path:folder+'/'+key+'-'+phase+'.jpg'})
  }
  console.log(channel,key,result.frames[0].canvas,result.frames.map(s=>s.visible),result.frames[0].samples,'samples')
  await page.close()
 }
 assert.deepEqual(report.errors,[])
}finally{
 writeFileSync('reports/studies/renderers-'+name+(api==='all'?'':'-'+api)+'.json',JSON.stringify(report,null,2)+'\n')
 await browser.close()
}
