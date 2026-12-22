/** Check the real DOM, game inputs and local portraits at several window sizes.
 * node tools/playtest/deploy.mjs <tag> [--file] [--edge] */
import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const arg=process.argv[2]||'local'
assert.ok(/^[a-z\d_-]+$/i.test(arg))
const offline=process.argv.includes('--file')
const origin=offline?new URL('../../Rainward-2.0.html',import.meta.url):new URL('http://127.0.0.1:'+Number(process.env.PORT||4183)+'/')
const folder='work/ui-'+arg;mkdirSync(folder,{recursive:true})
const channel=process.argv.includes('--edge')?'msedge':'chrome'
const browser=await chromium.launch({channel,headless:true,chromiumSandbox:true,args:['--enable-gpu','--disable-background-timer-throttling','--force_high_performance_gpu','--use-angle=d3d11']})
const report={channel,offline,version:browser.version(),results:[],errors:[],deploy:[]}
const sizes=[[1920,1080],[1366,768],[1280,720],[1024,640],[1600,900],[1024,768],[960,540]]
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
 page.setDefaultTimeout(14000)
 page.on('pageerror',e=>report.errors.push(e.message.slice(0,260)))
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,200))})
 await page.route('**/*',async route=>{
   const u=new URL(route.request().url())
   if(/^https?:/.test(u.protocol)&&origin.origin!==u.origin){report.errors.push('External '+u.origin);return route.abort()}
   return route.continue()
 })
 const key=k=>page.keyboard.press(k)
 const panel=t=>page.waitForFunction(t=>document.getElementById('menu').classList.contains(t),t)
 const click=(act,val='')=>page.locator(`button[data-act="${act}"]`+(val?`[data-val="${val}"]`:'')).click()
 const open=async(query='')=>{
   await page.goto(origin.href+query,{waitUntil:'domcontentloaded'})
   await page.locator('#load').waitFor({state:'hidden',timeout:75000})
   await panel('title')
 }
 const frame=async (name,at=sizes)=>{
   for(const [width,height] of at){
     await page.setViewportSize({width,height})
     await page.evaluate(async()=>{
       await document.fonts.ready
       await Promise.all([...document.querySelectorAll('#menu img')].map(i=>i.decode()))
       await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
     })
     const r=await page.evaluate(()=>{
        const abs=e=>e.getBoundingClientRect(),list=q=>[...document.querySelectorAll(q)].filter(e=>abs(e).height>0)
        const cut=list('#menu button,#menu select,#menu h1,#menu h2,#menu .troop,#menu input').filter(e=>
          abs(e).top<-.5||abs(e).bottom>innerHeight+.5||abs(e).left<0||abs(e).right>innerWidth+.5||
          e.scrollWidth>e.clientWidth+4).map(e=>e.id||e.dataset.val||e.dataset.act||e.className)
        const sheet=document.querySelector('#menu .sheet')||document.querySelector('#menu')
        const row=new Set(list('.champion').map(e=>abs(e).top)).size
        return {cut,scroll:Math.max(0,sheet.scrollHeight-sheet.clientHeight),row,portraits:list('img').map(e=>e.naturalWidth)}
     })
     report.results.push({name,width,height,...r})
     if((r.scroll>0||r.cut.length||r.row>1)&&height>=640)console.log('Check',name,width,height,r)
     if([[1920,1080],[1024,640],[1280,720]].some(([w,h])=>width===w&&h===height))
       await page.screenshot({type:'jpeg',quality:94,path:`${folder}/${name}-${width}.jpg`,animations:'disabled'})
   }
   await page.setViewportSize({width:1920,height:1080})
 }
 await open()
 await frame('rohan')
 await click('side','ash');await click('length','full')
 await click('assault','climber');await frame('assault')
 await click('help');await frame('help')
 await click('back');await click('options');await frame('options')
 await click('back')
 for(const [role,name] of [['climber','Uruk climber'],['pikeman','Uruk pikeman'],['raider','Uruk shield']]){
   await click('assault',role)
   await click('start');await panel('play')
   await page.waitForFunction(v=>document.querySelector('#name').textContent===v,name)
   await key('F2');await panel('play')
   if(role==='climber'){
     for(const v of ['Close','Wide','Shoulder']){
       await key('v')
       await page.waitForFunction(v=>document.getElementById('toast').textContent.includes(v+' view'),v)
     }
   }
   await key('p');await panel('pause')
   if(role==='climber')await frame('pause')
   await click('restart');await panel('play')
   await page.waitForFunction(v=>document.querySelector('#name').textContent===v,name)
   await key('p');await panel('pause');await click('title');await panel('title')
   report.deploy.push({from:'title',role,name})
 }
 await open('?debug=1')
 await click('side','ash');await click('assault','pikeman');await key('F2');await panel('debug')
 assert.equal(await page.inputValue('#dbg-role'),'pikeman')
 await frame('picker')
 for(const [side,role] of [['ash','climber'],['ash','pikeman'],['ward','rider']]){
   await page.selectOption('#dbg-side',side);await page.selectOption('#dbg-role',role)
   const name=await page.textContent('#deploy-card h3')
   await click('deploy');await panel('play')
   const st=await page.evaluate(()=>{const r=window.rainward;r.freeze();r.advance(0);return {look:r.b.player.look,name:r.b.player.kit.name,phase:r.b.phase,mounted:r.b.player.mounted}})
   assert.equal(st.name,name)
   assert.equal(st.look,role)
   if(role==='rider')assert.ok(st.mounted&&st.phase==='dawn')
   report.deploy.push({from:'debug',...st})
   await key('F2');await panel('debug')
 }
 await key('F2');await panel('pause')
 await click('resume');await panel('play')
 for(const [role,phase,n,tag] of [['warden','dawn',5,'relief'],['warden','breach',3,'guard'],['raider','breach',1,'host']]){
   const ready=await page.evaluate(([role,phase])=>{
     const r=window.rainward;r.freeze(true);r.replay('film');r.jump(phase,role)
     for(let j=0;j<90&&!r.b.unlocked;j++)r.advance(15)
     return {ready:r.b.unlocked,time:r.b.time}
   },[role,phase])
   assert.ok(ready.ready,tag+' must earn a hero')
   await key('h');await panel('heroes')
   assert.equal(await page.locator('.champion').count(),n)
   await frame(tag)
   await key(String(n));await panel('play')
   const after=await page.evaluate(()=>{const r=window.rainward;return {role:r.b.player.role,mounted:r.b.player.mounted,swaps:r.b.swaps}})
   assert.equal(after.swaps,1)
   if(n===5)assert.ok(after.role==='rider'&&after.mounted)
   report.deploy.push({from:'hero',...after,...ready})
 }
 console.log('Deployment',report.deploy)
 assert.deepEqual(report.errors,[])
 const failures=report.results.filter(r=>r.height>=640&&(r.row>1||r.scroll>0||r.cut.length>0))
 assert.deepEqual(failures,[],'usable at 1024 x 640 and above')
}finally{
 writeFileSync(folder+'/results.json',JSON.stringify(report,null,2))
 await browser.close()
}
