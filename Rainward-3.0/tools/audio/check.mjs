/** Check the actual Web Audio graph, user gesture, voice budget, menu
 * persistence, context suspension, loop phase and recovery. Run locally. */
import {observe} from '../observe.mjs'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
const offline=process.argv.includes('--file'),dev=process.argv.includes('--dev')
if(dev)process.env.PORT='4185'
const folder=dev?'work/mix':offline?'reports/after/offline':'reports/after/http'
mkdirSync(folder,{recursive:true})
const report={offline,checks:{},levels:{}}
await observe({auto:0,manual:0,offline,phase:'rain',width:1600,height:900},async({page,photo,config,browser})=>{
 report.browser=browser.version();report.config=config
 const key=k=>page.keyboard.press(k),wait=ms=>page.waitForTimeout(ms)
 const panel=name=>page.waitForFunction(n=>rainward.panel===n,name,{timeout:6500})
 const click=act=>page.locator('button[data-act="'+act+'"]').first().click()
 const running=()=>page.waitForFunction(()=>rainward.sound.ctx?.state==='running',null,{timeout:5500})
 const suspended=()=>page.waitForFunction(()=>rainward.sound.ctx.state==='suspended',null,{timeout:5500})
 const check=(key,pass,detail=true)=>{
   report.checks[key]=detail
   console.log(key,pass?'OK':'FAILED',JSON.stringify(detail).slice(0,210))
   assert.ok(pass,key+' '+JSON.stringify(detail))
 }
 const ready=async()=>{
   await page.waitForFunction(()=>window.rainward?.ready&&rainward.sound.ready,null,{timeout:64000})
   await panel('title')
 }
 const meter=async()=>{
   await page.evaluate(()=>{
     const s=rainward.sound
     window.probes=[s.bus,s.orchestra,s.dry].map(n=>{
       const el=s.ctx.createAnalyser();el.fftSize=8192
       n.connect(el)
       return el
     })
   })
 }
 const listen=async(id,ms=440)=>{
   await wait(ms)
   const data=await page.evaluate(()=>{
     const s=rainward.sound
     return {time:+s.ctx.currentTime.toFixed(3),score:s.score.levels,starts:s.score.starts,
       sources:s.score.voices,peak:s.voices.peak,voices:s.voices.count,phase:rainward.b.phase,
       rms:window.probes.map(el=>{
         const data=new Float32Array(el.fftSize)
         el.getFloatTimeDomainData(data)
         return +Math.sqrt(data.reduce((v,x)=>v+x*x,0)/data.length).toFixed(6)
       })}
   })
   report.levels[id]=data;console.log(id,'RMS',data.rms,data.time,data.phase)
   return data
 }
 await ready()
 await photo(folder+'/title.jpg')
 const idle=await page.evaluate(()=>{const s=rainward.sound;return [!!s.ctx,s.score.voices,s.voices.count,s.pending?.state,s.score.lengths,s.voices.sheet.duration]})
 check('gesture',!idle[0]&&!idle[1]&&!idle[2]&&idle[3]==='suspended',idle)
 check('loopLength',idle[4].every(n=>Math.abs(n-96)<.001)&&idle[5]>33.71,idle[4])
 await click('options');await panel('options')
 await photo(folder+'/settings.jpg')
 const settings=[['volume','72'],['music','53'],['sfx','88']]
 const set=async(id,v)=>page.locator('#'+id).fill(v)
 for(const [id,v] of settings)await set(id,v)
 await click('apply');await panel('title')
 await page.reload({waitUntil:'domcontentloaded'})
 await ready()
 await click('options');await panel('options')
 const saved=await Promise.all(settings.map(([key])=>page.locator('#'+key).inputValue()))
 check('sliderPersistence',settings.every(([,v],i)=>v===saved[i]),saved)
 await click('back');await panel('title')
 await click('start');await panel('play');await running();await meter()
 await page.waitForFunction(()=>rainward.sound.ctx.currentTime>1.3,null,{timeout:12000})
 const heard=await listen('watch',280)
 check('separatePaths',heard.rms.every(v=>v>.003)&&heard.starts===1&&heard.sources===4,heard)
 await key('u')
 const mute=await listen('muted')
 check('mute',mute.rms[0]<.00001&&mute.rms[1]>.001,mute.rms)
 await key('p');await panel('pause');await suspended()
 const time=()=>page.evaluate(()=>[rainward.sound.ctx.currentTime,rainward.b.time])
 const pause=await time();await wait(413);const later=await time()
 check('pause',pause.every((v,i)=>Math.abs(v-later[i])<.012),[pause,later])
 await click('options');await panel('options')
 check('muteSetting',(await page.locator('#mute').inputValue())==='yes')
 await page.locator('#mute').selectOption('no')
 await set('music','0')
 await click('apply');await click('resume');await panel('play');await running()
 const moving=async()=>page.waitForFunction(t=>rainward.sound.ctx.currentTime>t+.42,await page.evaluate(()=>rainward.sound.ctx.currentTime),{timeout:12000})
 await moving()
 const effects=await listen('effectsOnly',463)
 check('effectsOnly',effects.rms[1]<.00001&&effects.rms[0]>.003&&effects.starts===1,effects.rms)
 await key('p');await panel('pause');await click('options')
 await set('music','53');await set('sfx','0');await click('apply');await click('resume');await running()
 await moving()
 const music=await listen('musicOnly',431)
 check('musicOnly',music.rms[2]<.00001&&music.rms[0]>.002&&music.starts===1,music.rms)
 await key('p');await panel('pause');await click('options')
 await set('sfx','88');await click('apply');await click('resume');await running()
 // In headless Chromium all tabs can stay visible. Exercise a real secondary
 // tab and use the browser page lifecycle if it did not deliver a blur.
 const tab=await page.context().newPage()
 await tab.bringToFront();await wait(290)
 let method='second tab'
 if(await page.evaluate(()=>rainward.panel==='play')){
   method='second tab + Chromium lifecycle'
   const session=await page.context().newCDPSession(page)
   await session.send('Page.setWebLifecycleState',{state:'frozen'})
   await wait(375)
   await session.send('Page.setWebLifecycleState',{state:'active'})
   await session.detach()
 }
 await tab.close();await page.bringToFront();await wait(120)
 const focus=await page.evaluate(()=>[rainward.panel,rainward.sound.ctx.state,document.visibilityState])
 check('background',focus[0]==='pause'&&focus[1]==='suspended',{method,focus})
 await click('resume');await running()
 await page.waitForFunction(t=>rainward.sound.ctx.currentTime>t+.52,await page.evaluate(()=>rainward.sound.ctx.currentTime),{timeout:12000})
 const restored=await listen('resumed',163)
 check('resume',restored.rms.every(v=>v>.002)&&restored.starts===1,restored)
 await key('u');await wait(350)
 await page.reload({waitUntil:'domcontentloaded'});await ready()
 await click('options');await panel('options')
 check('mutePersistence',await page.locator('#mute').inputValue()==='yes')
 await page.locator('#mute').selectOption('no')
 await click('apply');await panel('title')
 await key('F2');await panel('debug');await photo(folder+'/picker.jpg')
 await key('F2');await panel('title')
 writeFileSync(folder+'/mixer.json',JSON.stringify(report,null,2)+'\n')
})
