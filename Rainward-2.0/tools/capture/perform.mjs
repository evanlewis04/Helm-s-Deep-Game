/** Play every champion tape with the unmodified game. The timing
 * benchmark uses a separate browser and never reads pixels. */
import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const [mode='preview',pick='marshal,vault,quake,light,lance,rush,slide']=process.argv.slice(2)
assert.ok(['preview','capture'].includes(mode))
const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,args:['--enable-gpu','--use-angle=d3d11','--force_high_performance_gpu','--disable-background-timer-throttling']})
const root='work/champions/',report='reports/studies/champions/'
mkdirSync(report,{recursive:true})
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
 const port=Number(process.env.PORT||4183)
 await page.goto('http://127.0.0.1:'+port+'/?debug=1&auto=1&manual=1&replay=film&phase=wall&length=short&seed=137&density=1&preset=balanced&renderer=webgl&aa=fxaa',{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>window.rainward?.ready,undefined,{timeout:72000})
 await page.evaluate(()=>document.fonts.ready)
 const client=await page.context().newCDPSession(page)
 for(const id of pick.split(',')){
   assert.match(id,/^[a-z]+$/)
   const tape=JSON.parse(readFileSync(root+id+'.json','utf8'))
   const {role,name,phase,start,length}=tape.summary
   const dir=root+mode+'/'+id
   mkdirSync(dir,{recursive:true})
   const head=await page.evaluate(({summary,cmds})=>{
     const r=window.rainward
     r.sound.active=false;r.replay('film');r.jump(summary.phase,summary.role,'order');r.freeze(true)
     window.orders=cmds
     r.advance(0)
     return {title:r.b.player.kit.name,role:r.b.player.role,phase:r.b.phase,config:r.perf.snapshot().config}
   },tape)
   assert.deepEqual([head.title,head.role,head.phase],[name,role,phase])
   await page.waitForTimeout(180)
   const path=[],vfx=[]
   for(let i=0;i<start+length;i++){
     const snapshot=await page.evaluate(i=>{
       const r=window.rainward,b=r.b,p=b.player,k=b.fxId
       r.advance(1,window.orders[i])
       const f=x=>+x.toFixed(2)
       const effects=b.effects.filter(u=>u.id>k&&u.source===0&&(u.kind==='strike'||u.skill))
       return {state:[b.tick,p.role,p.action,f(p.x),f(p.y),f(p.z),Math.ceil(p.hp),b.kills],
         hits:effects.filter(u=>u.kind==='strike').length,skills:effects.map(u=>u.skill).filter(Boolean)}
     },i)
     const j=i-start
     if(j<0)continue
     if(j%15===0||j===length-1)path.push(snapshot.state)
     if(snapshot.hits||snapshot.skills.length)vfx.push({index:j,hits:snapshot.hits,moves:snapshot.skills})
     if(mode==='capture'||j%Math.ceil(length/8)===0){
       const out=await client.send('Page.captureScreenshot',{format:'jpeg',quality:97,fromSurface:true,optimizeForSpeed:true})
       writeFileSync(dir+'/'+String(j).padStart(4,'0')+'.jpg',Buffer.from(out.data,'base64'))
     }
   }
   const contacts=vfx.reduce((n,it)=>n+it.hits,0)
   const result={method:'Single run from the listed developer deployment using fixed commands. 30 simulated ticks per second. No player or camera edits. No audio. Browser and CPU positions checked every 15 frames to centimetre precision. Health rounded up as on the HUD.',channel:browser.version(),...head,...tape.summary,match:tape.match,path,vfx,errors}
   writeFileSync(dir+'/check.json',JSON.stringify(result,null,2)+'\n')
   assert.deepEqual(errors,[])
   assert.deepEqual(path,tape.path,id+' drifted from its input simulation')
   assert.equal(contacts,tape.summary.contacts)
   assert.ok(tape.summary.castAt>=0&&tape.summary.hp>0)
   if(mode==='capture')writeFileSync(report+id+'.json',JSON.stringify(result,null,2)+'\n')
   console.log(id,mode,length+' frames,',contacts+' strike contacts,',path.length+' checks')
 }
}finally{await browser.close()}

