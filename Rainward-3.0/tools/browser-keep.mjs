/**
 * Checks what a player keeps and holds: a battle put away in the middle, keys
 * of their own and a controller. Uses a fresh profile and no debug page.
 * node tools/browser-keep.mjs chrome         (or edge)
 * Add "offline" to check the single file instead of the local server.
 */
import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const name=process.argv[2]==='edge'?'edge':'chrome',base=process.argv.includes('offline')?pathToFileURL('Rainward-3.0.html').href:'http://127.0.0.1:'+Number(process.env.PORT||4184)+'/'
const browser=await chromium.launch({channel:name==='edge'?'msedge':'chrome',headless:true,chromiumSandbox:true,
 args:['--enable-gpu','--disable-background-timer-throttling',...(process.platform==='win32'?['--use-angle=d3d11','--force_high_performance_gpu']:[])]})
try{
 const context=await browser.newContext({viewport:{width:1366,height:768}}),page=await context.newPage(),problems=[]
 page.setDefaultTimeout(30000);page.setDefaultNavigationTimeout(90000)
 page.on('pageerror',x=>problems.push(String(x)))
 page.on('console',m=>{if(m.type()==='error')problems.push(m.text().slice(0,400))})
 // A controller that only this script holds. Nothing is plugged in at first.
 await page.addInitScript(()=>{
   const real=performance.now.bind(performance);let clock=0,at=0
   window.pace=1;performance.now=()=>{const n=real();clock+=(n-at)*window.pace;at=n;return clock}
   const pad={id:'Xbox Wireless Controller (STANDARD GAMEPAD)',index:0,connected:true,mapping:'standard',timestamp:0,axes:[0,0,0,0],
     buttons:Array.from({length:17},()=>({pressed:false,touched:false,value:0})),vibrationActuator:{playEffect(kind){window.shakes=(window.shakes||0)+1;return Promise.resolve(kind)}}}
   window.pad=pad;window.plugged=false
   navigator.getGamepads=()=>window.plugged?[pad,null,null,null]:[null,null,null,null]
 })
 const value=s=>page.locator(s).first().textContent(),key=k=>page.keyboard.press(k),wait=ms=>page.waitForTimeout(ms)
 const click=(act,val)=>page.locator('button[data-act="'+act+'"]'+(val?'[data-val="'+val+'"]':'')).first().click()
 const panel=tag=>page.waitForFunction(t=>document.getElementById('menu').classList.contains(t),tag)
 const loaded=()=>page.locator('#load').waitFor({state:'hidden',timeout:65000})
 const saved=slot=>page.evaluate(k=>JSON.parse(localStorage.getItem('rainward3'+k)||'null'),slot)
 const kept=()=>page.evaluate(()=>{const t=localStorage.getItem('rainward3Battle');return t&&{size:t.length,...JSON.parse(t.slice(0,t.indexOf('\n'))).about}})
 const sizes=[[1366,768],[1366,650],[1280,720],[1024,768]]
 const secs=t=>{const [m,s]=t.split(':').map(Number);return m*60+s}
 const scrolls=()=>page.evaluate(()=>[...document.querySelectorAll('.sheet,.report-body,.under')].map(e=>[e.className,e.scrollHeight-e.clientHeight,e.scrollWidth-e.clientWidth]).filter(x=>x[1]>1||x[2]>1))
 await page.goto(base);await loaded();await panel('title')
 console.log(name,browser.version())
 assert.ok((await saved('Quality')).preset,'the first start judges the graphics chip')
 // ---- Keys of one's own ----
 await click('help');await panel('help');await click('keys');await panel('keys')
 for(const [width,height] of sizes){await page.setViewportSize({width,height});await wait(80);assert.deepEqual(await scrolls(),[],'keys at '+width+'x'+height)}
 await page.setViewportSize({width:1366,height:768})
 await click('rebind','ability-0');await key('g')
 assert.deepEqual((await saved('Keys')).ability,['KeyG']);assert.match(await value('.notice'),/Special ability: G/)
 // A key that belongs to another action changes places.
 await click('rebind','use-0');await key('b')
 assert.deepEqual([(await saved('Keys')).use,(await saved('Keys')).tree],[['KeyB'],['KeyE']])
 // One that no page may lose is refused, and Escape gives up without leaving the page.
 await click('rebind','use-0');await key('Tab');assert.match(await value('.notice'),/cannot be used/)
 await key('Escape');assert.equal(await page.evaluate(()=>document.getElementById('menu').classList.contains('keys')),true)
 await click('rebind','view-0');await wait(60);await page.mouse.move(683,500);await page.mouse.down({button:'middle'});await page.mouse.up({button:'middle'})
 assert.deepEqual((await saved('Keys')).view,['Mouse1'])
 await key('Escape');await panel('help');await key('Escape');await panel('title')
 await page.reload();await loaded();await panel('title')
 await key('b');await wait(120);assert.equal(await page.evaluate(()=>document.getElementById('menu').classList.contains('tree')),false,'the old key is free')
 await key('e');await panel('tree');await key('Escape');await panel('title')
 // ---- A battle put away ----
 await click('side','ward');await click('mode','chronicle');await click('length','full')
 await click('start');await panel('play')
 await page.waitForFunction(()=>document.querySelector('#skills,#kit')?.textContent.includes('G'))
 await page.evaluate(()=>{pace=12});await page.keyboard.down('w');await wait(6000);await page.keyboard.up('w');await page.evaluate(()=>{pace=1})
 await key('p');await panel('pause')
 const at=await value('#game-time'),a=await kept(),look=()=>page.evaluate(()=>['points','score','door','hpnum','name','chapter','fraction'].map(k=>document.getElementById(k)?.textContent))
 const before=await look();assert.ok(a.size<2_500_000,'it is small enough: '+a.size)
 // The page dies here without a word, as when the power goes.
 await page.goto('about:blank');await page.goto(base);await loaded();await panel('title')
 assert.match(await value('.waits'),/Rohan/)
 for(const [width,height] of sizes){
   await page.setViewportSize({width,height});await wait(80)
   assert.deepEqual(await scrolls(),[],'title at '+width+'x'+height)
   const off=await page.evaluate(()=>[...document.querySelectorAll('.title-left button')].filter(e=>{const r=e.getBoundingClientRect();return r.bottom>innerHeight||r.top<0}).map(e=>e.dataset.act))
   assert.deepEqual(off,[],'title at '+width+'x'+height)
 }
 await page.setViewportSize({width:1366,height:768})
 await page.screenshot({path:process.env.SHOTS?process.env.SHOTS+'/title-waiting.jpg':undefined,type:'jpeg',quality:88})
 await click('carry-on');await panel('play');await wait(250);await key('p');await panel('pause')
 assert.ok(Math.abs(secs(await value('#game-time'))-secs(at))<=3,'the clock goes on from '+at+': '+await value('#game-time'))
 assert.deepEqual((await look()).slice(-3),before.slice(-3))
 console.log('Kept',Math.round(a.size/1024),'KB at',at,a.name,'/',before.join(' | '))
 // A page opened and closed in one breath gives the mouse back late. That is no reason to pause.
 await click('resume');await panel('play');await page.mouse.click(683,384);await page.waitForFunction(()=>document.pointerLockElement)
 await page.evaluate(()=>{for(let i=0;i<2;i++)document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyP',bubbles:true}))})
 await wait(300);await panel('play');await key('p');await panel('pause')
 // Back to the title and in again.
 await click('title');await panel('title');assert.equal(await page.locator('[data-act="carry-on"]').count(),1)
 await click('carry-on');await panel('play');await wait(200);await key('p');await panel('pause')
 // New graphics build the page anew, in the same moment of the same battle.
 const then=await value('#game-time')
 await click('options');await panel('options');assert.equal(await page.inputValue('#preset'),'auto')
 for(const [width,height] of sizes){await page.setViewportSize({width,height});await wait(80);assert.deepEqual(await scrolls(),[],'options at '+width+'x'+height)}
 await page.setViewportSize({width:1366,height:768})
 await page.locator('#aa').selectOption(await page.inputValue('#aa')==='off'?'fxaa':'off')
 await Promise.all([page.waitForEvent('load'),click('apply')]);await loaded();await panel('play');await wait(200);await key('p');await panel('pause')
 assert.ok(Math.abs(secs(await value('#game-time'))-secs(then))<=3);assert.equal((await saved('Options')).auto,true)
 // Full screen follows the choice, stays for a pause, comes back after a reload and leaves again.
 const full=on=>page.waitForFunction(on=>!!document.fullscreenElement===on,on)
 await click('options');await panel('options');assert.equal(await page.inputValue('#fullscreen'),'yes','full screen is the first choice')
 await page.locator('#fullscreen').selectOption('no');await click('apply');await panel('pause');await full(false)
 await click('resume');await panel('play');await wait(400);await full(false);await key('p');await panel('pause')
 await click('options');await panel('options');await page.locator('#fullscreen').selectOption('yes');await click('apply');await panel('pause');await full(false)
 await click('resume');await panel('play');await full(true);await key('p');await panel('pause');await full(true)
 await click('options');await panel('options');await page.locator('#aa').selectOption(await page.inputValue('#aa')==='off'?'fxaa':'off')
 await Promise.all([page.waitForEvent('load'),click('apply')]);await loaded();await panel('play');await page.mouse.click(683,384);await full(true);await key('p');await panel('pause')
 await click('options');await panel('options');await page.locator('#fullscreen').selectOption('no');await click('apply');await full(false);await panel('pause')
 console.log('Full screen passed')
 console.log('Put away, title, sudden end and new graphics passed')
 // ---- A controller ----
 const press=async(i,ms=90)=>{await page.evaluate(i=>{pad.buttons[i]={pressed:true,touched:true,value:1}},i);await wait(ms);await page.evaluate(i=>{pad.buttons[i]={pressed:false,touched:false,value:0}},i);await wait(90)}
 const lean=(...axes)=>page.evaluate(a=>{pad.axes=a},axes)
 await page.evaluate(()=>{plugged=true});await wait(80)
 await press(1);await panel('play')
 await page.waitForFunction(()=>document.getElementById('pause-key').textContent.includes('Menu'))
 await page.waitForFunction(()=>document.querySelector('#skills,#kit').textContent.includes('LB'))
 await page.screenshot({path:process.env.SHOTS?process.env.SHOTS+'/controller.jpg':undefined,type:'jpeg',quality:88})
 const north=()=>page.evaluate(()=>document.getElementById('compass')?.textContent+document.getElementById('compass')?.innerHTML.length)
 await lean(0,-1,.9,0);await wait(700);await lean(0,0,0,0);await press(3)
 await page.waitForFunction(()=>document.querySelector('.weapon').textContent.includes('Longbow'))
 await press(3);await press(7,300);await press(0)
 await press(9);await panel('pause');await press(9);await panel('play');await press(9);await panel('pause')
 // Walk the pause page with the stick and go in and out of the options.
 for(let i=0;i<12&&await page.evaluate(()=>document.activeElement?.dataset.act)!=='options';i++){await lean(0,1,0,0);await wait(60);await lean(0,0,0,0);await wait(60)}
 assert.equal(await page.evaluate(()=>document.activeElement?.dataset.act),'options')
 await press(0);await panel('options');await press(1);await panel('pause')
 // Pulled out in the middle of the fight, the battle waits.
 await press(1);await panel('play');await page.evaluate(()=>{plugged=false});await panel('pause')
 await key('p');await panel('play');await page.waitForFunction(()=>document.getElementById('pause-key').textContent.includes('Esc'));await key('p');await panel('pause')
 console.log('Controller in battle and in the pages passed. Shakes:',await page.evaluate(()=>window.shakes||0))
 // ---- Another battle ends the one that waits ----
 await click('title');await panel('title');await click('length','slice');await click('start');await panel('play');await wait(300)
 await key('p');await panel('pause');assert.ok(secs(await value('#game-time'))<5);assert.equal((await kept()).side,'ward')
 await click('title');await panel('title')
 // One that cannot be read is let go without a fuss.
 await page.evaluate(()=>{const t=localStorage.rainward3Battle;localStorage.rainward3Battle=t.slice(0,t.length>>1)})
 await page.reload();await loaded();await panel('title');await click('carry-on');await panel('title')
 await page.waitForFunction(()=>!document.querySelector('[data-act="carry-on"]'));assert.equal(await kept(),null)
 await click('help');await panel('help');await click('keys');await panel('keys');await click('unbind');assert.deepEqual((await saved('Keys')).ability,['KeyQ'])
 console.log('A new battle, a spoilt save and the first keys passed')
 assert.deepEqual(problems.filter(x=>!/pointer lock/i.test(x)),[])
}finally{await browser.close()}
