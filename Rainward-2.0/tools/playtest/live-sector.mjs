/**
 * Play from the title using only ordinary keys and the text and positions on
 * the public HUD. Real time, no debug flag, internal game objects or time skips.
 * node tools/playtest/live-sector.mjs ward [--edge] [--file] [--free]
 */
import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const team=process.argv[2],ward=team==='ward'
assert.ok(ward||team==='ash')
const flag=x=>process.argv.includes('--'+x)
const channel=flag('edge')?'msedge':'chrome',mode=flag('free')?'free':'chronicle'
const source=flag('file')?new URL('../../Rainward-2.0.html',import.meta.url):new URL('http://127.0.0.1:'+Number(process.env.PORT||4183)+'/')
const suffix=team+(flag('file')?'-file':'')+(flag('free')?'-free':'')+(flag('edge')?'-edge':'')
const folder='work/live-'+suffix,errors=[],events=[],observations=[]
mkdirSync(folder,{recursive:true});mkdirSync('reports/studies',{recursive:true})
const browser=await chromium.launch({channel,headless:true,chromiumSandbox:true,args:[
 '--enable-gpu','--disable-background-timer-throttling','--force_high_performance_gpu','--use-angle=d3d11'
]})
const report={team,mode,channel,version:browser.version(),offline:flag('file'),method:'Real-time Playwright keyboard on the ordinary Breach HUD. No debug API, no replay or time scaling. Screenshots and DOM reads incur overhead.',errors,events,chapters:[],heroes:[],actions:{},feedback:{},credits:[],toasts:[],result:''}
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
 page.setDefaultTimeout(16000)
 page.on('pageerror',e=>errors.push(String(e).slice(0,256)))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,256))})
 await page.route('**/*',r=>{
   const url=new URL(r.request().url())
   if(/^https?:/.test(url.protocol)&&url.origin!==source.origin){errors.push('External '+url.origin);return r.abort()}
   return r.continue()
 })
 const click=(act,val)=>page.locator('button[data-act="'+act+'"]'+(val?'[data-val="'+val+'"]':'')).click()
 const panel=name=>page.waitForFunction(t=>document.getElementById('menu').classList.contains(t),name)
 const key=k=>page.keyboard.press(k)
 const held=new Set()
 async function play(want=[]){
   for(const k of held)if(!want.includes(k)){held.delete(k);await page.keyboard.up(k)}
   for(const k of want)if(!held.has(k)){held.add(k);await page.keyboard.down(k);count(report.actions,k)}
 }
 function count(a,k){a[k]=(a[k]||0)+1}
 async function tap(k){await key(k);count(report.actions,k)}
 let lastStill=-30000,snap=0
 async function still(){
   await page.screenshot({type:'jpeg',quality:91,path:folder+'/'+String(snap++).padStart(3,'0')+'.jpg'})
   lastStill=Date.now()
 }
 await page.goto(source.href,{waitUntil:'domcontentloaded'})
 await page.locator('#load').waitFor({state:'hidden',timeout:75000})
 await panel('title')
 assert.equal(await page.locator('[data-act="debug"]').count(),0)
 await click('side',team);await click('mode',mode);await click('length','slice')
 await click('start');await panel('play')
 await page.waitForTimeout(150)
 const start=Date.now()
 // Restrict readings to visible HUD cues. The target and tell are zero-size
 // origins with an icon and label anchored on them.
 function observe(){
   const el=id=>document.getElementById(id),visible=id=>!!el(id)&&!el(id).hidden
   const read=id=>visible(id)?el(id).textContent.trim():''
   const x=id=>el(id).getBoundingClientRect().left-innerWidth/2
   const target=visible('target')
   return {panel:el('menu').className,chapter:read('chapter'),clock:read('game-time'),order:read('order-name'),fraction:read('fraction'),
     hint:read('order-tip'),hp:read('hpnum'),name:read('name'),points:read('points'),score:read('score'),dead:visible('death'),ready:visible('invoke'),
     prompt:read('prompt'),feedback:read('feedback'),toast:read('toast'),credit:read('credit'),tell:read('tell'),cd:read('cd'),
     aim:el('reticle').classList.contains('shoot'),lock:el('reticle').classList.contains('locked'),
     target:target?read('mark-name'):'',dx:target?Math.round(x('target')):0,tx:visible('tell')?Math.round(x('tell')):0}
 }
 let prev={},next=0,lastQ=0,lastF=0,lastSpace=0,lastR=0,entered=0
 while(Date.now()-start<420000){
   const now=Date.now(),ms=now-start,h=await page.evaluate(observe)
   assert.equal(errors.length,0,errors[0])
   if(h.panel.includes('result')){
     await play();await still()
     report.elapsedSeconds=Math.round(ms/100)/10
     report.result=await page.locator('#menu .report').innerText()
     console.log(team,report.elapsedSeconds,report.result)
     break
   }
   assert.ok(h.panel.includes('play'),'Unexpected panel '+h.panel)
   if(!prev.name){report.infantry=h.name;assert.equal(h.name,ward?'Rohan guard':'Uruk shield')}
   if(h.chapter!==prev.chapter||h.order!==prev.order||h.name!==prev.name||h.dead!==prev.dead){
     events.push([h.clock,h.chapter,h.order,h.dead?'Fallen':h.name,h.points,h.score])
     if(h.chapter!==prev.chapter){report.chapters.push(h.chapter);entered=now}
     if(h.name!==report.infantry&&!report.heroes.includes(h.name))report.heroes.push(h.name)
   }
   for(const [id,arr] of [['toast','toasts'],['credit','credits']])if(h[id]&&h[id]!==prev[id]&&!report[arr].includes(h[id]))report[arr].push(h[id])
   if(h.feedback&&h.feedback!==prev.feedback)count(report.feedback,h.feedback)
   if(now>next||prev.chapter!==h.chapter||h.ready){
     console.log(team,h.clock,h.name,h.order,h.prompt||h.target,h.points,h.score,h.hp)
     next=now+12500
   }
   if(h.ready&&!h.dead){
     await play()
     if(!report.firstUnlock){report.firstUnlock=h.clock;await still()}
     await tap('h');await panel('heroes')
     const card=page.locator('button[data-act="hero"]').first()
     await card.locator('img').evaluate(i=>i.decode())
     await page.waitForTimeout(340)
     if(!report.heroes.length)await still()
     await tap('1');await panel('play');await page.waitForTimeout(160)
     prev=h;continue
   }
   const want=[],tapKeys=[],range=Number(h.target.match(/(\d+)\s*m/)?.[1]||0)
   const near=range<5,face=(dx,tol)=>{if(Math.abs(dx)>tol)want.push(dx>0?'ArrowRight':'ArrowLeft')}
   const melee=h.lock&&!h.aim,courier=ward&&/Stop the lantern/i.test(h.order)
   const approaching=!!h.target&&range>2
   const rain=h.chapter.startsWith('01')
   if(h.dead||h.prompt.startsWith('Climbing')){
     // Wait for a new life or for feet on the parapet.
   }else if(rain){
     if(!ward&&ms<3220)want.push('w')
   }else if(/^F\s*·/.test(h.prompt)&&!/slide/i.test(h.prompt)&&now-lastF>1300){
     tapKeys.push('f');lastF=now
   }else if(/^(Hold E|Waiting for a free rung)/.test(h.prompt)&&!/Climb down/.test(h.prompt)){
     want.push('e')
   }else if(courier!==h.aim&&now-lastR>400){
     tapKeys.push('r');lastR=now
   }else if(courier){
     face(h.dx,85);want.push('j','k')
   }else{
     const danger=/Block|Parry|Shield|Cover/.test(h.tell),rear=/Dodge|Turn/.test(h.tell)
     const protect=!ward&&/Escort the lantern/.test(h.order)&&near
     const follow=approaching&&(!melee||range>4)&&!protect
     if(follow){
       face(h.dx+(range<7?72:30),125)
       if(Math.abs(h.dx)<595)want.push('w')
       if(range>7&&Math.abs(h.dx)<280)want.push('Shift')
     }else if(h.tell||melee){
       face(h.tx,165)
     }else if(now-entered>500&&now%3400<500)want.push(ward?'ArrowLeft':'ArrowRight')
     if(rear&&now-lastSpace>2300&&range>6){tapKeys.push('Space');lastSpace=now}
     if(danger||protect)want.push('k')
     else if(melee||near||rear)want.push('j')
     if(!h.cd&&(melee||danger||rear||near&&now-entered>2300)&&now-lastQ>800){tapKeys.push('q');lastQ=now}
   }
   await play(want)
   for(const k of tapKeys)await tap(k)
   observations.push({ms,...h,want,tapKeys})
   const milestone=(!prev.dead&&h.dead)||(!prev.prompt?.startsWith('Climbing')&&h.prompt.startsWith('Climbing'))||prev.chapter!==h.chapter
   if(now-lastStill>14500||milestone&&now-lastStill>1900)await still()
   prev=h
   await page.waitForTimeout(106)
 }
 assert.ok(report.result,'Did not reach the sector result')
 assert.equal(report.chapters.length,4)
 assert.ok(report.firstUnlock&&report.heroes.length,'No earned champion')
 assert.deepEqual(errors,[])
}finally{
 writeFileSync(folder+'/hud.json',JSON.stringify(observations))
 writeFileSync('reports/studies/live-'+suffix+'.json',JSON.stringify(report,null,2)+'\n')
 await browser.close()
}

