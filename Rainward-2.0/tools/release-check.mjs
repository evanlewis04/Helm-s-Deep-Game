/** Test the links, comparisons, audio/video decode and developer shortcut
 * from a release folder in an isolated, offline browser profile.
 * node tools/release-check.mjs [chrome|edge] [folder] [--media]
 * --media allows an early gallery run before the timing report exists.
 */
import {chromium} from 'playwright-core'
import {mkdirSync,existsSync,writeFileSync} from 'node:fs'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const [name='chrome',dir='.']=process.argv.slice(2).filter(a=>a!=='--media')
const mediaOnly=process.argv.includes('--media')
const channel=name==='edge'?'msedge':'chrome',origin=file=>pathToFileURL(resolve(dir,file)).href
const errors=[],shots='work/release-'+name
mkdirSync(shots,{recursive:true})
const browser=await chromium.launch({channel,headless:true,chromiumSandbox:true,args:['--enable-gpu','--use-angle=d3d11','--force_high_performance_gpu']})
const data={channel,version:browser.version(),mediaOnly,errors,pairs:[],videos:[],champions:[],sizes:[],debug:null}
try{
 const page=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1,offline:true})
 page.setDefaultTimeout(14500)
 page.on('pageerror',e=>errors.push(e.message.slice(0,220)))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,150))})
 const click=q=>page.locator(q).click()
 const sizes=async kind=>{
   for(const [width,height] of [[1366,768],[1024,640],[390,844],[320,680],[1920,1080]]){
     await page.setViewportSize({width,height})
     await page.evaluate(async()=>{
       await document.fonts.ready
       await Promise.all([...document.images].filter(im=>im.src).map(im=>im.decode()))
       await new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res)))
     })
     const layout=await page.evaluate(()=>{
       const sheet=document.documentElement
       const dead=[...document.querySelectorAll('a[href]')].filter(a=>a.href.startsWith('file:')).map(a=>a.href)
       const list=document.getElementById('rail')
       const bounds=list?.getBoundingClientRect(),active=list?.querySelector('[aria-current=true]')?.getBoundingClientRect()
       const inView=active&&Math.min(active.left-bounds.left,active.top-bounds.top,bounds.right-active.right,bounds.bottom-active.bottom)>=-1
       return {spill:sheet.scrollWidth-innerWidth,bottom:document.querySelector('.media')?.getBoundingClientRect().bottom,inView,links:[...new Set(dead)]}
     })
     for(const link of layout.links){
       if(mediaOnly&&link===origin('reports/Performance.html'))continue
       assert.ok(existsSync(fileURLToPath(link)),'Missing '+link)
     }
     delete layout.links;data.sizes.push({kind,width,height,...layout})
     assert.ok(layout.spill<=1,kind+' overflow at '+width)
     if(kind!=='performance')assert.ok(layout.inView,kind+' current item outside list at '+width)
     await page.screenshot({path:shots+'/'+kind+'-'+width+'.jpg',type:'jpeg',quality:90,fullPage:true})
   }
 }
 await page.goto(origin('Field-studies.html'))
 await page.waitForSelector('#rail button')
 await sizes('views')
 const groups=await page.evaluate(()=>JSON.parse(document.getElementById('data').textContent))
 for(const [i,v] of groups.views.entries()){
   await page.locator('#rail button').nth(i).click()
   await page.waitForFunction(id=>document.getElementById('new').src.endsWith('/'+id+'.jpg'),v.id)
   const dims=await page.evaluate(async()=>{
     const images=[document.getElementById('old'),document.getElementById('new')]
     for(const im of images)await im.decode()
     return images.map(e=>[e.naturalWidth,e.naturalHeight])
   })
   assert.deepEqual(dims,[[1920,1080],[1920,1080]])
   assert.equal(await page.locator('#numbers tr').count(),2)
   data.pairs.push(v.id)
 }
 for(const n of [100,0,50]){
   await click('[data-cut="'+n+'"]')
   assert.equal(await page.inputValue('#slider'),String(n))
 }
 await page.locator('#slider').press('ArrowRight')
 assert.equal(await page.inputValue('#slider'),'51')
 for(const section of ['videos','champions']){
 await click('#'+section)
 for(const [i,v] of groups[section].entries()){
   await page.locator('#rail button').nth(i).click()
   await page.waitForFunction(file=>document.getElementById('movie').src.endsWith('/'+file),v.video)
   const playback=await page.locator('#movie').evaluate(async el=>{
      el.muted=true
      await el.play()
      await new Promise(res=>el.requestVideoFrameCallback(res))
      el.currentTime=el.duration*.48
      await new Promise(res=>el.addEventListener('seeked',res,{once:true}))
      await new Promise(res=>el.requestVideoFrameCallback(res))
      el.pause()
      return {width:el.videoWidth,height:el.videoHeight,seconds:el.duration,error:el.error?.message}
   })
   assert.ok(playback.width>=960&&playback.height>=500&&playback.seconds>2&&!playback.error)
   if(section==='videos'){
     if(i===0){assert.ok(playback.seconds>=60&&playback.seconds<=90);await sizes('video')}
   }else{
     assert.ok(Math.abs(v.seconds-playback.seconds)<.04)
     assert.equal(await page.locator('#bindings .bind').count(),3)
     assert.equal(await page.locator('#fileOne').getAttribute('href'),v.play)
     assert.equal(await page.locator('#fileTwo').getAttribute('href'),v.video)
     assert.equal(await page.locator('#movie').evaluate(e=>e.loop&&e.muted),true)
     const play=new URL(v.play,origin('Field-studies.html'))
     assert.equal(play.searchParams.get('role'),v.avatar)
     assert.equal(play.searchParams.get('phase'),v.phase)
     assert.equal(play.searchParams.get('auto'),'1')
     assert.equal(play.searchParams.get('debug'),'1')
     assert.ok(existsSync(fileURLToPath(play)))
     if(v.id==='rush')await sizes('champions')
   }
   data[section].push({id:v.id,...playback})
 }
 }
 await click('#views')
 await page.waitForSelector('#still')
 assert.equal(await page.locator('#slider').inputValue(),'51')
 await click('#champions')
 await page.waitForSelector('#moves')
 assert.equal(await page.locator('#title').textContent(),groups.champions.at(-1).title)
 await page.keyboard.press('ArrowRight')
 await page.waitForURL(url=>url.hash==='#marshal')
 await page.waitForFunction(()=>document.getElementById('title').textContent==='Caelan')
 if(!mediaOnly){
 await page.goto(origin('reports/Performance.html'))
 await page.waitForSelector('#comparison tr')
 for(const side of ['ash','ward']){
   await click('#pair'+side)
   assert.equal(await page.locator('#comparison tr').count(),8)
   await click('#'+side)
   for(const id of ['#dense','#standard','#busy','#slowest'])await click(id)
   assert.equal(await page.locator('#phases tr').count(),7)
   assert.ok((await page.locator('#raw').getAttribute('href')).includes(side))
 }
 await sizes('performance')
 }
 await page.goto(origin('Developer.html'),{waitUntil:'domcontentloaded'})
 await page.waitForURL(url=>url.pathname.endsWith('Rainward-2.0.html')&&url.searchParams.get('debug')==='1')
 await page.waitForFunction(()=>window.rainward?.ready,undefined,{timeout:60000})
 await page.keyboard.press('F2')
 await page.waitForSelector('#dbg-role')
 await page.selectOption('#dbg-role','serin')
 await click('button[data-act="deploy"]')
 await page.waitForFunction(()=>window.rainward?.panel==='play'&&window.rainward.b.player.role==='serin')
 data.debug=await page.evaluate(()=>[rainward.view.backend,rainward.b.player.kit.name])
 assert.deepEqual(data.debug,['WebGL 2','Caelan'])
 // Follow each playable link with its real file URL. No injected state,
 // no input driver and no origin server.
 for(const v of groups.champions){
   await page.goto(new URL(v.play,origin('Field-studies.html')).href,{waitUntil:'domcontentloaded'})
   await page.waitForFunction(()=>window.rainward?.ready,undefined,{timeout:70000})
   await page.waitForFunction(()=>window.rainward.b.tick>=3)
   const state=await page.evaluate(()=>[rainward.panel,rainward.b.phase,rainward.b.player.role,rainward.b.player.kit.name,rainward.b.m.seed,rainward.view.backend])
   assert.deepEqual(state,['play',v.phase,v.avatar,v.title,137,'WebGL 2'])
   await page.keyboard.press('F2')
   await page.waitForSelector('#dbg-role')
   data.champions.find(e=>e.id===v.id).start=state
 }
 assert.deepEqual(errors,[])
 console.log(name,data.pairs.length,'pairs',data.videos.length,'movies',data.champions.length,'deployments',data.sizes.length,'layouts and F2 offline')
}finally{
 writeFileSync(shots+'/check.json',JSON.stringify(data,null,2)+'\n')
 await browser.close()
}
