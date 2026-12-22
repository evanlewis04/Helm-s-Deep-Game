/**
 * Playwright checks for the running, local game. Uses a fresh profile.
 * node tools/browser-check.mjs chrome         (or edge)
 * Add "field" for Guard or "host" for Ash to earn and use a hero with real keyboard input.
 */
import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const browserName=process.argv[2]||'chrome'
assert.ok(['edge','chrome'].includes(browserName))
const base='http://127.0.0.1:'+Number(process.env.PORT||4184)+'/'
const browser=await chromium.launch({channel:browserName==='chrome'?'chrome':'msedge',headless:true,chromiumSandbox:true,
 args:['--enable-gpu','--disable-background-timer-throttling',...(process.platform==='win32'?['--use-angle=d3d11','--force_high_performance_gpu']:[])]})
try{
 mkdirSync('evidence/armoury',{recursive:true})
 const page=await browser.newPage({viewport:{width:1366,height:768},deviceScaleFactor:1})
 page.setDefaultTimeout(16000)
 const problems=[]
 page.on('pageerror',x=>problems.push(String(x)))
 page.on('console',m=>{if(m.type()==='error')problems.push(m.text().slice(0,400))})
 page.on('request',r=>{if(!r.url().startsWith(base)&&/^https?:/.test(r.url()))problems.push('Non-local asset '+r.url())})
 const value=selector=>page.locator(selector).textContent()
 const key=k=>page.keyboard.press(k)
 const click=(act,val)=>page.locator('button[data-act="'+act+'"]'+(val?'[data-val="'+val+'"]':'')).click()
 const panel=name=>page.waitForFunction(tag=>document.getElementById('menu').classList.contains(tag),name)
 const wait=ms=>page.waitForTimeout(ms)
 const open=async query=>{
   await page.goto(base+query,{waitUntil:'domcontentloaded'})
   await page.locator('#load').waitFor({state:'hidden',timeout:65000})
   await panel('title')
 }
 const state=()=>page.evaluate(()=>window.rainward.state())
 console.log(browserName,browser.version())
 // Normal play must ignore every debug-only URL field without the local switch.
 await open('?auto=1&role=tor&side=ash&density=1.8&phase=dawn&replay=match')
 assert.equal(await page.evaluate(()=>typeof window.rainward),'undefined')
 assert.equal(await page.locator('[data-act="debug"]').count(),0)
 await key('F2');await panel('title')
 await click('help');await panel('help')
 assert.match(await value('.help-grid'),/renown/)
 await click('back');await click('options');await panel('options')
 assert.equal(await page.inputValue('#preset'),'balanced')
 assert.equal(await page.inputValue('#aa'),'fxaa')
 await page.locator('#hints').selectOption('no')
 await click('apply');await panel('title')
 for(const side of ['ash','ward']){
   await click('side',side)
   await click('mode',side==='ward'?'chronicle':'free')
   await click('length','slice')
   await click('start');await panel('play')
   await wait(600)
   assert.equal(await value('#name'),side==='ward'?'Rohan guard':'Uruk shield')
   await key('h');await wait(160)
   assert.match(await value('#toast'),/100 renown/)
   await key('R');await wait(150);assert.match(await value('.weapon'),/Longbow/)
   await key('R');await wait(150);assert.doesNotMatch(await value('.weapon'),/Longbow/)
   await key('p');await panel('pause')
   const stamp=await value('#game-time')
   await wait(370)
   assert.equal(await value('#game-time'),stamp)
   await click('restart');await panel('play');await wait(240)
   assert.equal(await value('#points'),'0 / 100')
   assert.equal(await value('#door'),'Gate 100%')
   assert.equal(await value('#score'),'0 / 0 orders')
   assert.equal(await value('#hpnum'),side==='ward'?'130 / 130':'136 / 136')
   if(process.argv.includes('host')&&side==='ash'){
     // This part deliberately observes only the public HUD, without a debug hook.
     await page.keyboard.down('w');await wait(3220);await page.keyboard.up('w')
     await page.keyboard.down('e')
     await page.waitForFunction(()=>document.getElementById('chapter').textContent.startsWith('02'),undefined,{timeout:24000})
     const until=Date.now()+94000
     let land=false,raised=false,heading=false,fallen=false,ready=false,last='',ability=0,climbing=false,prior='',next=0
     const action=async mode=>{
       for(const k of ['w','e','j']){
         if(mode.includes(k))await page.keyboard.down(k)
         else await page.keyboard.up(k)
       }
     }
     while(Date.now()<until){
       const h=await page.evaluate(()=>({
         prompt:document.getElementById('prompt').hidden?'':document.getElementById('prompt').innerText,
         marker:document.getElementById('mark-name').textContent,hero:!document.getElementById('invoke').hidden,
         alive:document.getElementById('death').hidden,chapter:document.getElementById('chapter').innerText,
         order:document.getElementById('fraction').textContent,points:document.getElementById('points').textContent,
         time:document.getElementById('game-time').innerText
       }))
       if(process.env.SHOW_PATH&&(prior!==h.prompt||Date.now()>=next)){
         console.log(h.time,h.prompt||'—',h.marker,h.points,heading)
         prior=h.prompt;next=Date.now()+5200
       }
       if(h.hero){ready=true;break}
       if(!h.alive){await action('');fallen=true;climbing=false;await wait(240);continue}
       if(last!==h.order||fallen){
         if(last&&last!==h.order){await action('');await key('f');await wait(125)}
         console.log('Ash objective',h.time,h.order,h.points)
         heading=true;last=h.order;fallen=false;climbing=false;await action('w');await wait(100);continue
       }
       if(h.prompt.startsWith('Climbing')){
         climbing=true;heading=false;await action('')
       }else if(/Raise ladder|Climb ladder|free rung/.test(h.prompt)){
         raised=true;await action('e')
       }else if(/Climb down/.test(h.prompt)||climbing){
         if(climbing){land=true;climbing=false;await action('wj');await wait(235)}
         heading=false;await action('j')
       }else if(h.prompt.includes('Rejoin')||h.prompt.includes('Join the escort')){
         await key('f');heading=true
       }else if(h.prompt.startsWith('Hold E'))await action('e')
       else {
         const range=Number(h.marker.match(/(\d+) m/)?.[1]||0)
         // On a respawn the controller may still have a previous rung in view.
         // Walk the open distance to the next marker before engaging again.
         if(range>10)heading=true
         await action(heading?'w':'j')
       }
       if(!heading&&!climbing&&Date.now()>=ability){await key('q');ability=Date.now()+6200}
       await wait(230)
     }
     await action('')
     assert.ok(raised&&land,'Ash must raise or queue at the ladder and reach the wall')
     assert.ok(ready,'Ash must earn a hero on the wall')
     await key('h');await panel('heroes')
     assert.equal(await page.locator('[data-act="hero"]').count(),2)
     await click('hero','vark');await panel('play');await wait(220)
     assert.equal(await value('#name'),'Grâsh Blacktusk')
     console.log('Normal Ash swap',await value('#game-time'),await value('#name'))
   }
   if(process.argv.includes('field')&&side==='ward'){
     // Walk from the rain spawn to the first ladder, push and fight there.
     await page.keyboard.down('w');await wait(1020);await page.keyboard.up('w')
     await page.keyboard.down('e')
     await page.waitForFunction(()=>document.getElementById('chapter').textContent.startsWith('02'),undefined,{timeout:25000})
     let ready=false
     const until=Date.now()+64000
     while(Date.now()<until){
       const field=await page.evaluate(()=>({
         prompt:document.querySelector('#prompt').hidden?'':document.querySelector('#prompt').innerText,
         hero:!document.getElementById('invoke').hidden,
         alive:document.getElementById('death').hidden,
         chapter:document.querySelector('#chapter').textContent,
         order:document.querySelector('#fraction').textContent,
         points:document.querySelector('#points').textContent
       }))
       if(field.hero){ready=true;break}
       if(field.prompt?.includes('Rejoin'))await key('f')
       if(field.prompt?.includes('Push ladder')){
         await page.keyboard.up('j');await page.keyboard.down('e')
       }else{
         await page.keyboard.up('e');await page.keyboard.down('j')
         if(field.order.startsWith('1 '))await page.keyboard.down('w')
         else await page.keyboard.up('w')
       }
       await wait(380)
     }
     for(const k of ['e','j','w'])await page.keyboard.up(k)
     assert.ok(ready,'first wall defence did not earn the swap before the deadline')
     await key('h');await panel('heroes')
     assert.equal(await page.locator('[data-act="hero"]').count(),3)
     await click('hero','kesh');await panel('play');await wait(200)
     assert.equal(await value('#name'),'Liswen')
     console.log('Normal Guard swap',await value('#game-time'),await value('#name'))
   }
   await key('p');await panel('pause');await click('title');await panel('title')
 }
 console.log('Normal starts, progression, settings, help, pause, restart, isolated debug URL passed')
 await open('?debug=1')
 const pick=async(role,side,phase,spawn,density,driver='none',seed='281')=>{
   await key('F2');await panel('debug')
   for(const [id,choice] of Object.entries({side,role,phase,spawn,density,mode:'free',length:'short',driver})){
     await page.selectOption('#dbg-'+id,choice)
   }
   await page.locator('#dbg-seed').fill(seed)
   await click('deploy');await panel('play')
   return page.evaluate(()=>{
     const r=window.rainward;r.freeze(true);r.advance(0)
     const p=r.b.player
     return {...r.state(),look:p.look,density:r.b.m.density,side:r.b.m.side,mode:r.b.m.mode,walkable:r.b.field.walkable(p.x,p.z)}
   })
 }
 const units=[
   ['warden','ward','rain','order','1'],['serin','ward','sortie','keep','1'],
   ['kesh','ward','wall','wall','0.5'],['tor','ward','breach','courtyard','1.4'],
   ['vela','ward','dawn','ford','1'],['raider','ash','retreat','gate','1.8'],
   ['rusk','ash','breach','order','1'],['vark','ash','fuse','field','1'],['runner','ash','fuse','order','1'],
   ['rider','ward','dawn','ford','1'],['pikeman','ash','wall','field','1'],['climber','ash','wall','order','1']
 ]
 for(const [role,side,phase,spawn,density] of units){
   const s=await pick(role,side,phase,spawn,density)
   assert.deepEqual([s.look,s.side,s.phase,s.density,s.mode,s.seed],[role,side,phase,+density,'free',281])
   assert.equal(s.role,['pikeman','climber'].includes(role)?'raider':role)
   assert.equal(s.walkable,true,role+' spawn should be passable')
 }
 await key('F3');assert.equal(await page.locator('#rw-perf').count(),1)
 await key('F3');assert.equal(await page.locator('#rw-perf').count(),0)
 await key('F4');assert.equal(await page.locator('#hud').isVisible(),false)
 await key('F4');assert.equal(await page.locator('#hud').isVisible(),true)
 const stress=await pick('raider','ash','rain','order','1','stress','137')
 assert.equal(stress.phase,'breach')
 assert.equal(await page.evaluate(()=>window.rainward.b.stress),true)
 const repeat=()=>page.evaluate(()=>{
   const r=window.rainward
   r.jump('breach','raider')
   r.advance(400)
   const s=r.state()
   return [s.time,s.position,s.hp,s.kills,s.role,s.orders,s.swaps]
 })
 assert.deepEqual(await repeat(),await repeat())
 await key('F6');await wait(430)
 assert.equal(await page.evaluate(()=>window.rainward.b.stress),false)
 assert.match(await value('#toast'),/control/)
 console.log('All debug roles, spawn types, phases, density choices, overlays, seed and takeover passed')
 for(const [phase,role,index,desired] of [['breach','warden',1,'serin'],['breach','warden',2,'kesh'],['breach','warden',3,'tor'],['dawn','warden',4,'vela'],['dawn','warden',5,'rider'],['breach','raider',1,'vark'],['breach','raider',2,'rusk']]){
   const answer=await page.evaluate(([phase,role])=>{
     const r=window.rainward
     r.freeze(true);r.replay('film');r.jump(phase,role)
     for(let n=0;n<72&&!r.b.unlocked;n++)r.advance(15)
     return r.state()
   },[phase,role])
   assert.ok(answer.unlocked&&answer.renown>=100,role+' must earn the hero')
   await key('h');await panel('heroes')
   await page.evaluate(()=>Promise.all([...document.querySelectorAll('.portrait img')].map(img=>img.decode())))
   if(desired==='rider'||desired==='rusk'){
     await page.evaluate(()=>document.fonts.ready)
     await wait(140)
     await page.screenshot({path:'evidence/armoury/'+(desired==='rider'?'ward':'ash')+'-earned.jpg',type:'jpeg',quality:96})
   }
   await key(String(index));await panel('play')
   const after=await state()
   assert.deepEqual([after.role,after.swaps,after.renown,after.position],[desired,1,0,answer.position])
 }
 console.log('All earned hero buttons, portrait files and hotkeys passed')
 await page.evaluate(()=>{
   const g=rainward
   g.replay(null);g.jump('breach','rusk','field');g.advance(1)
 })
 await key('q')
 const fast=await page.evaluate(()=>rainward.advance(2))
 assert.ok(fast.cooldown>11.9&&fast.action==='idle'&&fast.aiming)
 await key('j')
 const shot=await page.evaluate(()=>{
   const s=rainward.advance(7)
   return {action:s.action,duration:rainward.b.player.duration,name:s.name}
 })
 assert.deepEqual(shot,{action:'shoot',duration:.394,name:'Rusk Reedeye'})
 await wait(120)
 await page.screenshot({path:'evidence/armoury/rusk-quickdraw.jpg',type:'jpeg',quality:96})
 const flight=await page.evaluate(()=>{rainward.advance(4);return rainward.b.effects.some(e=>e.kind==='arrow'&&e.source===0)||rainward.b.shots.some(e=>e.source.player)})
 assert.ok(flight)
 console.log('Rusk Q, J and physical release passed')
 await page.evaluate(()=>{const r=window.rainward;r.replay(null);r.freeze(false)})
 await key('p');await panel('pause');await click('title')
 await panel('title');await click('start');await panel('play')
 const clean=await state()
 assert.equal(clean.role,'warden')
 assert.equal(clean.renown,0);assert.equal(clean.swaps,0)
 assert.equal(clean.phase,'rain');assert.equal(clean.gate,100)
 assert.deepEqual(problems,[])
 console.log('Clean progression after leaving developer deployment. No page errors or non-local HTTP requests.')
}finally{await browser.close()}
