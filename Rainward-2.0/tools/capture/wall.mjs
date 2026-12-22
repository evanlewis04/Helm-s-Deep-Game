/** A 25 s live wall test. Movement and actions enter through the keyboard, with
 * screenshot overhead. Use the benchmark separately for performance numbers. */
import { chromium } from 'playwright-core'
import { mkdir,writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const [label='wall',team='ward',length='25']=process.argv.slice(2)
assert.ok(/^[a-zA-Z0-9_-]+$/.test(label)&&['ward','ash'].includes(team)&&+length>0&&+length<140)
const out='work/'+label+'/'+team
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,args:['--enable-gpu','--force_high_performance_gpu','--use-angle=d3d11','--disable-background-timer-throttling']})
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
 const errors=[],trace=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,320))})
 const url='http://127.0.0.1:'+Number(process.env.PORT||4183)+'/?debug=1&auto=1&manual=1&replay=none&side='+team+'&phase=wall&mode=chronicle&length=short&preset=balanced&aa=fxaa&renderer=webgl&density=1&seed=137'
 await page.goto(url,{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>window.rainward?.ready===true,undefined,{timeout:65000})
 await page.evaluate(()=>window.rainward.freeze(false))
 const start=Date.now()
 let frame=0,since=0,firstLanded=false,nextAbility=0,held=''
 const change=async keys=>{
   for(const k of held)if(!keys.includes(k))await page.keyboard.up(k)
   for(const k of keys)if(!held.includes(k))await page.keyboard.down(k)
   held=keys
 }
 while(Date.now()-start<1000*(26+2*Number(length))){
   const s=await page.evaluate(()=>{
     const r=window.rainward,p=r.b.player
     const text=id=>{const e=document.getElementById(id);return e.hidden?'':e.innerText}
     const enemies=r.b.units.filter(u=>u.side!==p.side&&u.alive&&Math.abs(u.y-p.y)<2).sort((a,b)=>Math.hypot(a.z-p.z,a.x-p.x)-Math.hypot(b.z-p.z,b.x-p.x))
     return {...r.state(),prompt:text('prompt'),tell:text('tell'),tip:text('order-tip'),contact:text('feedback'),nearest:enemies[0]?Math.hypot(p.x-enemies[0].x,p.z-enemies[0].z):null,
       enemy:enemies[0]?.look||enemies[0]?.role,blocked:r.b.protected,arm:r.view.camDist,eye:r.view.eye.asArray()}
   })
   const t=s.time
   if(t>=+length){trace.push(s);break}
   if(t>=since){
     const file=String(frame++).padStart(2,'0')+'.jpg'
     await page.screenshot({type:'jpeg',quality:92,path:out+'/'+file})
     since+=1
     console.log(file,t.toFixed(2),s.action,s.hp.toFixed(0),s.renown.toFixed(0),s.enemy,s.nearest?.toFixed(1),s.tell,s.prompt)
     s.file=file
   }
   const close=s.nearest!=null&&s.nearest<3.1
   let keys=''
   if(!s.hp||s.link)keys=''
   else if(team==='ward'&&t<.76)keys='w'
   else if(/Push ladder|Raise ladder|Climb ladder|free rung/.test(s.prompt))keys='e'
   else if(team==='ash'&&!s.climbs)keys='w'
   else if(!firstLanded&&team==='ash'){firstLanded=true;keys='wj'}
   else if(s.tell?.includes('Block'))keys='k'
   else if(close){
      keys='j'
      if(t>nextAbility&&s.cooldown<.01){await page.keyboard.press('q');nextAbility=t+7}
   }else if(team==='ward'&&t>7&&t<9.4)keys='d'
   else if(team==='ward'&&t>=9.4&&t<10.75)keys='a'
   else if(team==='ash')keys='j'
   else keys='k'
   if(s.prompt?.includes('Rejoin')&&t>15)await page.keyboard.press('f')
   await change(keys)
   trace.push({...s,keys})
   await page.waitForTimeout(90)
 }
 await change('')
 await writeFile(out+'/live.json',JSON.stringify({url,start,errors,elapsed:Date.now()-start,trace},null,1))
 assert.deepEqual(errors,[])
 assert.ok(trace.at(-1).time>=+length)
}finally{await browser.close()}
