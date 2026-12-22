/** Local-only, fixed-step observations against the unmodified debug interface.
 * Reuse in art, map and route tests. Set options.offline to exercise the file. */
import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import {dirname} from 'node:path'
import assert from 'node:assert/strict'
export async function observe(opts={},fn){
 const {before=false,preset='balanced',aa='fxaa',renderer='webgl',side='ward',length='short',role=side==='ward'?'warden':'raider',phase='wall',replay='none',density=1,seed=137,mode='chronicle',width=1920,height=1080,manual=1,offline=false,edge=false,auto=1}=opts
 const browser=await chromium.launch({headless:true,chromiumSandbox:true,channel:edge?'msedge':'chrome',args:['--enable-gpu','--disable-background-timer-throttling','--use-angle=d3d11','--force_high_performance_gpu']})
 try{
   const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,offline})
   const page=await context.newPage()
   const errors=[]
   page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
   page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,480));errors.push(m.text().slice(0,400))}})
   const port=Number(process.env.PORT||(before?4183:4184))
   const base=offline?new URL('../Rainward-3.0.html',import.meta.url).href:'http://127.0.0.1:'+port+'/'
   const q=new URLSearchParams({debug:1,auto,side,length,role,phase,replay,density,mode,seed,renderer,preset,aa})
   if(manual)q.set('manual','1')
   const url=base+'?'+q
   await page.goto(url,{waitUntil:'domcontentloaded',timeout:80000})
   await page.waitForFunction(()=>window.rainward?.ready,undefined,{timeout:85000})
   const config=await page.evaluate(()=>rainward.perf.snapshot().config)
   if(renderer==='webgl')assert.match(config.adapter,/RTX 3050/)
   console.log(browser.version(),config.adapter,config.backend,config.width,config.height,preset)
   if(manual)await page.evaluate(()=>rainward.freeze())
   const photo=async file=>{
     mkdirSync(dirname(file),{recursive:true})
     await page.waitForTimeout(90)
     return page.screenshot({path:file,type:'jpeg',quality:96})
   }
   const result=await fn({browser,page,errors,config,url,photo})
   assert.deepEqual(errors,[])
   return result
 }finally{await browser.close()}
}

/** A camera in physical coordinates, independent of the shoulder boom. */
export async function setEye(page,eye,focus,fov=1.03,ortho=0){
 return page.evaluate(({eye,focus,fov,ortho})=>{
   const g=rainward,v=g.view,c=v.camera
   v.normalFollow??=v.follow
   c.mode=ortho?1:0
   if(ortho){
     c.orthoLeft=-ortho/2;c.orthoRight=ortho/2
     c.orthoBottom=-ortho/2/v.aspect;c.orthoTop=ortho/2/v.aspect
   }
   v.follow=eye?function(){
     v.eye.fromArray(eye);v.focus.fromArray(focus)
     v.focus.subtractToRef(v.eye,v.dir);v.dir.normalize()
     v.right.set(v.dir.z,0,-v.dir.x).normalize()
     const d=v.dir,r=v.right
     v.up.set(d.y*r.z,d.z*r.x-d.x*r.z,-d.y*r.x)
     c.fov=fov;c.position.copyFrom(v.eye);c.setTarget(v.eye.add(v.dir));v.army.playerCoverage=1
   }:v.normalFollow
   g.advance(0)
   return {eye:v.eye.asArray(),direction:v.dir.asArray(),up:v.up.asArray(),right:v.right.asArray(),fov:c.fov,ortho}
 },{eye,focus,fov,ortho})
}
