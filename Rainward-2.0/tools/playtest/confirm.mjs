/** Verify the last three playtest corrections on the production game.
 * node tools/playtest/confirm.mjs [--edge] [--file]
 * Real keys sampled by manual 30 Hz ticks, not a timing test.
 */
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
const args=process.argv.slice(2),file=args.includes('--file'),channel=args.includes('--edge')?'msedge':'chrome'
const suffix=channel+(file?'-file':'-server')
const folder='work/confirm-'+suffix
mkdirSync(folder,{recursive:true})
mkdirSync('reports/studies',{recursive:true})
const origin=file?new URL('../../Rainward-2.0.html',import.meta.url):new URL('http://127.0.0.1:'+Number(process.env.PORT||4183)+'/')
const browser=await chromium.launch({channel,headless:true,chromiumSandbox:true,args:['--enable-gpu','--force_high_performance_gpu','--use-angle=d3d11']})
const report={file,channel,version:browser.version(),method:'1080p manual simulation ticks. Keyboard F, W, K and R on the inspector. From a direct Breach deployment the match controller plays to the colours. The test then runs to the flag and holds use.',errors:[],swaps:[]}
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
 page.on('pageerror',e=>report.errors.push(e.message.slice(0,240)))
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,240))})
 await page.goto(origin.href+'?debug=1&auto=1&manual=1&length=slice&phase=fuse&role=vark&seed=137&renderer=webgl&preset=balanced&aa=fxaa',{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>window.rainward?.ready,undefined,{timeout:120000})
 const snap=async name=>{
   await page.waitForTimeout(125)
   await page.screenshot({path:folder+'/'+name+'.jpg',type:'jpeg',quality:94})
 }
 const jump=async(phase,role)=>page.evaluate(([phase,role])=>{
   const r=window.rainward
   r.freeze(true);r.jump(phase,role);r.freeze(true)
   return r.advance(1)
 },[phase,role])
 const step=async count=>page.evaluate(n=>{
   const r=window.rainward
   r.advance(n)
   const b=r.b,p=b.player,c=b.d.courier
   const weapon=document.querySelector('.weapon')
   return {tick:b.tick,weapon:weapon?.querySelector('strong')?.textContent,
     swap:weapon?.querySelector('span')?.textContent.trim(),yaw:b.faceYaw,guard:p.guard,hp:c?.hp,
     x:c&&c.x-p.x,z:c&&c.z-p.z,distance:c&&Math.hypot(c.x-p.x,c.z-p.z),name:p.kit.name}
 },count)
 const key=k=>page.keyboard.press(k)
 report.adapter=await page.evaluate(()=>window.rainward.view.adapter)
 await jump('fuse','vark')
 await step(43)
 await key('f')
 const start=await step(1)
 assert.ok(start.distance<4&&start.distance>1)
 await step(3)
 await snap('join')
 await page.keyboard.down('w')
 await page.keyboard.down('k')
 for(let k=0;k<8;k++)await step(9)
 const end=await step(9)
 await page.keyboard.up('k')
 await page.keyboard.up('w')
 assert.ok(end.distance<4&&end.guard>1)
 assert.equal(start.yaw,end.yaw)
 report.escort={start,end}
 await snap('guard')
 console.log('F / W+K',start.distance,end.distance,end.hp)
 for(const [role,expected] of [['tor','War hammer'],['runner','Lantern'],['pikeman','Pike'],['climber','Hook blade'],['vark','Twin axes']]){
   await jump('wall',role)
   const before=await step(3)
   assert.equal(before.weapon,expected)
   await key('r')
   const after=await step(3)
   assert.equal(after.weapon,'Longbow')
   assert.equal(after.swap,'R '+expected)
   if(['tor','runner'].includes(role))await snap('bow-'+role)
   await key('r')
   const back=await step(2)
   assert.equal(back.weapon,expected)
   report.swaps.push({role,before,after,back})
 }
 await page.evaluate(()=>window.rainward.replay('match'))
 await jump('breach','vark')
 const trial=await page.evaluate(()=>{
   const r=window.rainward
   const steps=[]
   const capture=()=>{
     const {b}=r,{d,player:p}=b
     return {tick:b.tick,phase:b.phase,order:d.order?.task,holding:d.carried,hp:p.hp,x:p.x,z:p.z,y:p.y,role:p.role,prompt:b.usePrompt,progress:d.use,
       target:[d.order?.x,d.order?.z],dead:p.dead,gate:d.gateHP}
   }
   for(let k=0;k<95&&r.b.phase==='breach'&&r.b.d.order?.task!=='colours';k++){
     if(k%5===0)steps.push(capture())
     r.advance(15)
   }
   const b=r.b,d=b.d,p=b.player
   steps.push(capture())
   r.replay(null)
   if(d.order?.task==='colours'){
     for(let k=0;k<320&&!d.carried&&d.order?.task==='colours';k++){
       const t=d.order,can=d.interactable()
       const q=b.field.next(p,t,p.side)
       const yaw=Math.atan2(q.x-p.x,q.z-p.z)
       r.advance(2,{yaw,pitch:.24,forward:can?0:1,sprint:!can,use:can})
       if(k%10===0)steps.push(capture())
     }
   }
   let found=null
   if(d.carried){
     r.advance(12,{yaw:0,pitch:.24,forward:1,sprint:true})
     const g=r.view.fort.gear
     found={tick:b.tick,carrier:p.kit.name,objective:d.objective().label,task:d.order.task,
       carrying:d.carried,isIsengardCloth:g.side,visible:g.visibility,anchor:g.anchor}
   }
   return {match:b.m,steps,found}
 })
 writeFileSync(folder+'/orders.json',JSON.stringify(trial,null,2)+'\n')
 const found=trial.found
 console.log('Ione',found||trial.steps.slice(-3))
 assert.ok(found?.carrying&&found.task==='colours')
 assert.ok(!found.isIsengardCloth&&found.visible>.01)
 report.colours=found
 await snap('recovered-colours')
 assert.deepEqual(report.errors,[])
 writeFileSync('reports/studies/confirm-'+suffix+'.json',JSON.stringify(report,null,2)+'\n')
 console.log('Passed the escort, five bow swaps and banner test in '+suffix)
}finally{await browser.close()}
