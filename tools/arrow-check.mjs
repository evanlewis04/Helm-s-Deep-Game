/** Find a frontal arrow in the live breach. Replay it from the same full
 * simulation state twice, once with no input and once holding K.
 * Usage: node tools/arrow-check.mjs [chrome|msedge] [screenshot-directory]
 */
import {chromium} from 'playwright-core'
import {strict as assert} from 'node:assert'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const [channel='chrome',out]=process.argv.slice(2)
if(out)await mkdir(out,{recursive:true})
const port=Number(process.env.PORT||4173)
const browser=await chromium.launch({channel,headless:true,chromiumSandbox:true,args:['--enable-gpu','--use-angle=d3d11','--force_high_performance_gpu']})
try{
 const errors=[]
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
 page.on('pageerror',e=>errors.push(e.message.slice(0,200)))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 const snap=async suffix=>{
   if(!out)return
   await page.waitForTimeout(80)
   await page.screenshot({path:join(out,'arrow-'+suffix+'.jpg'),type:'jpeg',quality:94})
 }
 await page.goto('http://127.0.0.1:'+port+'/?debug=1&auto=1&manual=1&renderer=webgl&phase=breach&side=ash&seed=137&density=1&replay=stress&length=short&aa=fxaa&preset=balanced',{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>window.rainward?.ready,undefined,{timeout:60000})
 const pick=await page.evaluate(()=>{
   const r=window.rainward,b=r.b,p=b.player
   r.freeze(true)
   const options=[]
   for(let i=0;i<710;i++){
     r.advance(2)
     if(!p.alive||p.link||p.flight||b.aiming||p.shield>0||p.stun>0||p.evade>0||p.guard>0)continue
     if(p.action==='swing'&&p.progress<.7||p.action==='cast'||p.action==='hit')continue
     const label=document.querySelector('#tell').textContent
     if(!label.includes('Arrow')||!label.includes('Block'))continue
     if(!document.querySelector('#threats i.arrow:not([hidden])'))continue
     const shot=b.shots.find(s=>s.target===p&&s.duration-s.time>.075&&s.duration-s.time<.36)
     if(!shot)continue
     const a=Math.atan2(shot.source.x-p.x,shot.source.z-p.z)-b.faceYaw
     if(Math.cos(a)<.48||Math.hypot(shot.to.x-p.x,shot.to.z-p.z)>1.6)continue
     if(b.shots.filter(s=>s.target===p&&s.duration-s.time<=shot.duration-shot.time).length>1)continue
     options.push({tick:b.tick,id:shot.source.id,eta:shot.duration-shot.time,steps:Math.ceil((shot.duration-shot.time)*30),hp:p.hp,role:p.role,label})
     if(options.length>=4)break
   }
   return options
 })
 assert.ok(pick.length,'Need a frontal projectile which can be blocked')
 async function deploy(option){
   return page.evaluate(({tick,id})=>{
     const r=window.rainward
     r.replay('stress')
     r.freeze(true);r.restart();r.freeze(true)
     if(r.b.tick)throw Error('Expected a new battle')
     if(tick>24)r.advance(tick-24)
     for(let i=0;i<Math.min(tick,24);i++)r.advance(1)
     const b=r.b,p=b.player
     const arrow=b.shots.find(s=>s.source.id===id&&s.target===p)
     const shown=[...document.querySelectorAll('#threats i:not([hidden])')].map(i=>i.className)
     const label=document.getElementById('tell')
     if(!arrow||!shown.some(s=>s.includes('arrow'))||label.hidden||!label.textContent.includes('Arrow'))throw Error('Replay cue missing')
     r.replay(null)
     return {tick:b.tick,id,eta:arrow.duration-arrow.time,hp:p.hp,shown,label:label.textContent}
   },option)
 }
 async function advance(steps){
   return page.evaluate(steps=>{
     const r=window.rainward,b=r.b,p=b.player
     r.advance(steps)
     return {tick:b.tick,hp:p.hp,protected:b.protected,now:b.attackAt===b.time,attacker:p.source,guard:p.guard,
       tint:r.view.light.hurt,impact:document.getElementById('impact').className,label:document.getElementById('tell').textContent}
   },steps)
 }
 let result=null
 for(const opt of pick){
   const first=await deploy(opt)
   const plain=await advance(opt.steps)
   if(plain.attacker!==opt.id||!plain.now||plain.protected)continue
   await snap('exposed')
   const retry=await deploy(opt)
   assert.deepEqual(first,retry)
   await snap('warning')
   await page.keyboard.down('k')
   const raised=await advance(1)
   if(opt.steps>2)await snap('blocking')
   const guarded=await advance(opt.steps-1)
   await page.keyboard.up('k')
   if(!guarded.protected||!guarded.now||guarded.hp<=plain.hp)continue
   await snap('guarded')
   result={first,plain,raised,guarded}
   break
 }
 assert.ok(result,'Compare the same incoming shot with and without K')
 assert.equal(result.guarded.attacker,result.plain.attacker)
 assert.ok(result.plain.tint>0&&result.guarded.tint<0)
 assert.equal(result.guarded.impact,'guarded')
 assert.deepEqual(errors,[])
 if(out)await writeFile(join(out,'arrow-key.json'),JSON.stringify({channel,version:browser.version(),...result},null,2))
 console.log(JSON.stringify(result))
}finally{await browser.close()}
