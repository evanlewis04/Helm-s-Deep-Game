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
 page.setDefaultTimeout(30000);page.setDefaultNavigationTimeout(90000)
 const problems=[]
 page.on('pageerror',x=>problems.push(String(x)))
 page.on('console',m=>{if(m.type()==='error')problems.push(m.text().slice(0,400))})
 page.on('response',r=>{if(r.status()>=400)problems.push(r.status()+' '+r.url())})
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
 const saved=slot=>page.evaluate(k=>JSON.parse(localStorage.getItem('rainward3'+k)||'null'),slot)
 console.log(browserName,browser.version())
 // A player from an older version: the old mix, a raid side with rules that
 // no longer exist, and a book with two upgrades to spend.
 await page.addInitScript(()=>{
   if(localStorage.getItem('checkSeeded'))return
   localStorage.setItem('checkSeeded','1')
   localStorage.setItem('rainward3Options',JSON.stringify({preset:'balanced',aa:'fxaa',volume:.7,music:.68,sfx:.9,mute:true,hints:true}))
   localStorage.setItem('rainward3Match',JSON.stringify({side:'ash',mode:'free',length:'slice',seed:137}))
   localStorage.setItem('rainward3Book',JSON.stringify({gorv:{xp:330,perks:[]},nobody:{xp:9,perks:['x']}}))
 })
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
 assert.deepEqual([await page.inputValue('#volume'),await page.inputValue('#music'),await page.inputValue('#sfx'),await page.inputValue('#mute')],['80','90','50','yes'])
 await page.locator('#hints').selectOption('no')
 await click('apply');await panel('title')
 assert.equal((await saved('Options')).hints,false)
 // The saved raid became a conquest. Each side offers only its own rules.
 const chosen=act=>page.locator('button.on[data-act="'+act+'"]').getAttribute('data-val')
 const pressed=()=>page.evaluate(()=>[...document.querySelectorAll('button.on')].map(x=>x.dataset.val))
 assert.deepEqual(await pressed(),['ash','slice','soldier','conquest','raider'])
 await click('side','ward');assert.equal(await chosen('mode'),'chronicle')
 await click('mode','free');await click('side','ash');assert.equal(await chosen('mode'),'conquest')
 await click('side','ward');assert.equal(await chosen('mode'),'free');await click('side','ash')
 await click('challenge','warlord');assert.match(await value('.label.split em'),/40% more/)
 assert.deepEqual([(await saved('Match')).mode,(await saved('Match')).challenge],['conquest','warlord'])
 await click('challenge','soldier')
 const signs=new Set()
 for(let i=0;i<24&&signs.size<3;i++){signs.add(await value('.omen strong'));await click('night')}
 assert.ok(signs.size>=3,'another night should bring other omens')
 // Champions: mouse, arrow keys, Enter, refund, and a book that outlives the page.
 await click('tree');await panel('tree')
 assert.equal(await page.locator('.tab').count(),3)
 await key('3');assert.match(await value('.tree-who h2'),/Gorvath/)
 assert.equal(await page.locator('.path .ready').count(),4)
 await click('learn','gorv.arms1')
 assert.deepEqual((await saved('Book')).gorv.perks,['gorv.arms1'])
 await key('ArrowDown');await key('Enter')
 assert.deepEqual((await saved('Book')).gorv.perks,['gorv.arms1','gorv.arms2'])
 await page.locator('[data-val="gorv.gift3"]').click({force:true});assert.match(await value('.tree-foot p'),/first/)
 assert.equal((await saved('Book')).gorv.perks.length,2)
 await click('refund');assert.deepEqual(await saved('Book'),{gorv:{xp:330,perks:[]}})
 await click('learn','gorv.might1');await key('Escape');await panel('title')
 await open('')
 assert.deepEqual((await saved('Book')).gorv.perks,['gorv.might1'])
 assert.equal(await value('.under .count'),'1')
 await key('b');await panel('tree');await key('b');await panel('title')
 console.log('Older saves, side rules, challenge, omens, upgrade tree and its book passed')
 for(const side of ['ash','ward']){
   await click('side',side)
   await click('mode',side==='ward'?'chronicle':'conquest')
   await click('length','slice')
   await click('start');await panel('play')
   await wait(600)
   assert.equal(await value('#name'),side==='ward'?'Rohan guard':'Uruk shield')
   await key('h');await page.waitForFunction(()=>/renown/.test(document.getElementById('toast').textContent))
   assert.match(await value('#toast'),/Earn \d+ renown/)
   assert.equal(await page.locator('#resolve').isVisible(),side==='ash')
   assert.equal(await page.locator('#deeds > div').count(),3)
   await key('b');await panel('tree');await key('Escape');await panel('play')
   const armed=bow=>page.waitForFunction(b=>document.querySelector('.weapon').textContent.includes('Longbow')===b,bow)
   await key('R');await armed(true);await key('R');await armed(false)
   await key('p');await panel('pause')
   const stamp=await value('#game-time')
   await wait(370)
   assert.equal(await value('#game-time'),stamp)
   assert.equal(await page.locator('.deeds li').count(),3)
   await click('restart');await panel('play');await wait(240)
   assert.match(await value('#points'),/^0 \/ [1-9]\d+$/)
   assert.equal(await value('#door'),'Gate 100%')
   assert.equal(await value('#score'),'0 / 0 orders')
   assert.equal(await value('#hpnum'),side==='ward'?'130 / 130':'136 / 136')
   if(process.argv.includes('host')&&side==='ash'){
     // This part deliberately observes only the public HUD, without a debug hook.
     await page.keyboard.down('w');await wait(3220);await page.keyboard.up('w')
     await page.keyboard.down('e')
     await page.waitForFunction(()=>document.getElementById('chapter').textContent.startsWith('02'),undefined,{timeout:24000})
     const until=Date.now()+230000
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
     assert.equal(await page.locator('[data-act="hero"]').count(),3)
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
     const until=Date.now()+230000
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
   ['rusk','ash','breach','order','1'],['vark','ash','fuse','field','1'],['gorv','ash','breach','order','1'],['runner','ash','fuse','order','1'],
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
 for(const [phase,role,index,desired] of [['breach','warden',1,'serin'],['breach','warden',2,'kesh'],['breach','warden',3,'tor'],['dawn','warden',4,'vela'],['dawn','warden',5,'rider'],['breach','raider',1,'vark'],['breach','raider',2,'rusk'],['breach','raider',3,'gorv']]){
   const answer=await page.evaluate(([phase,role])=>{
     const r=window.rainward
     r.freeze(true);r.replay('film');r.jump(phase,role)
     // The last tenth is earned in the field. The whole climb takes minutes.
     r.b.renown=r.b.heroCost*.9
     for(let n=0;n<140&&!r.b.unlocked;n++)r.advance(15)
     return {...r.state(),cost:r.b.heroCost}
   },[phase,role])
   assert.ok(answer.unlocked&&answer.renown>=answer.cost,role+' must earn the hero')
   await key('h');await panel('heroes')
   await page.evaluate(()=>Promise.all([...document.querySelectorAll('.portrait img')].map(img=>img.decode().catch(()=>console.warn('no portrait',img.src)))))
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
 // Resolve, raid marks, an upgrade in battle, the result and what follows it.
 await open('?debug=1&saga=1&side=ash&mode=conquest&seed=137')
 await click('start');await panel('play')
 assert.equal((await state()).seed,137)
 await page.evaluate(()=>{
   const r=rainward
   r.freeze(true);r.jump('breach','gorv')
   const b=r.b,p=b.player
   Object.assign(b.d,{resolve:41,shaken:6,shakenAt:b.time})
   Object.assign(b.spoils[0],{state:'ready',region:'court',y:p.y,x:p.x+Math.sin(b.faceYaw)*14+Math.cos(b.faceYaw)*4,z:p.z+Math.cos(b.faceYaw)*14-Math.sin(b.faceYaw)*4})
   b.book.gorv.xp+=1000
   r.advance(1)
 })
 assert.match(await value('#resolve-n'),/41%/)
 assert.equal(await page.locator('.site:not([hidden])').count()>0,true)
 assert.match(await value('#learn'),/Upgrade ready/)
 await key('b');await panel('tree')
 assert.equal(await page.locator('.tab').count(),0)
 await key('Enter')
 const taken=await page.evaluate(()=>[rainward.b.book.gorv.perks.length,JSON.parse(localStorage.rainward3Book).gorv.perks.length])
 assert.equal(taken[0],taken[1]);assert.ok(taken[0]>=1)
 await key('b');await panel('play')
 await page.evaluate(()=>{const r=rainward
   r.b.d.result={win:true,winner:'ash',title:'The Hornburg falls',detail:'',duration:1,score:1};r.freeze(false)})
 await panel('result');assert.equal(await page.locator('.report .deeds li').count(),3)
 await click('tree');await panel('tree');assert.equal(await page.locator('.tab').count(),3)
 await key('Escape');await panel('result')
 await click('again');await panel('play');assert.deepEqual([(await state()).phase,(await state()).result],['breach',null])
 await page.evaluate(()=>{const r=rainward;r.b.d.result={win:false,winner:'ward',title:'Dawn',detail:'',duration:1,score:0}})
 await panel('result');await click('swap');await panel('title')
 assert.equal(await chosen('side'),'ward')
 console.log('Resolve, raid marks, upgrades in battle, result and its exits passed')
 await open('?debug=1')
 await click('start');await panel('play')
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
