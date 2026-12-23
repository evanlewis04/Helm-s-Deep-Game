/** Check the actual Web Audio graph: user gesture, menu theme, the watch, voice
 * budget, saved settings, a quiet pause, the hush at the blast, the hand over
 * from cue to cue on the bar, and the result. Run locally.
 * node tools/audio/check.mjs [--dev] [--file]   PORT defaults to 4191 with --dev */
import {observe} from '../observe.mjs'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
const offline=process.argv.includes('--file'),dev=process.argv.includes('--dev')
if(dev)process.env.PORT??='4191'
const folder=dev?'work/mix':offline?'reports/after/offline':'reports/after/http'
mkdirSync(folder,{recursive:true})
const report={offline,checks:{},levels:{}}
await observe({auto:0,manual:0,offline,phase:'rain',width:1600,height:900},async({page,photo,config,browser})=>{
 report.browser=browser.version();report.config=config
 const key=k=>page.keyboard.press(k),wait=ms=>page.waitForTimeout(ms)
 const panel=name=>page.waitForFunction(n=>rainward.panel===n,name,{timeout:6500})
 const click=act=>page.locator('button[data-act="'+act+'"]').first().click()
 const running=()=>page.waitForFunction(()=>rainward.sound.ctx?.state==='running',null,{timeout:5500})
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
     window.probes=[s.bus,s.veil,s.stage].map(n=>{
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
       sources:s.score.voices,cue:s.score.cue,peak:s.voices.peak,voices:s.voices.count,phase:rainward.b.phase,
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
 const idle=await page.evaluate(()=>{const s=rainward.sound;return [!!s.ctx,s.score.voices,s.voices.count,s.pending?.state,s.score.held,s.voices.sheet.duration,s.score.resident]})
 check('gesture',!idle[0]&&!idle[1]&&!idle[2]&&idle[3]==='suspended',idle)
 check('shelf',['title','watch','turn','won','lost','rank','champion'].every(k=>idle[4].includes(k))&&idle[5]>33.71&&idle[6]<200,[idle[4],idle[6]])
 await click('options');await panel('options');await running();await meter()
 const theme=await listen('titleTheme',2600)
 check('titleTheme',theme.cue==='title'&&theme.rms[0]>.004&&theme.rms[2]<.00001,theme)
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
 await wait(2400)
 const heard=await listen('watch',280)
 check('separatePaths',heard.rms.every(v=>v>.003)&&heard.cue==='watch',heard)
 await key('u')
 const mute=await listen('muted')
 check('mute',mute.rms[0]<.0001&&mute.rms[1]>.001,mute.rms)
 await key('u');await wait(300);await key('p');await panel('pause');await wait(900)
 const time=()=>page.evaluate(()=>rainward.b.time)
 const pause=await time(),low=await listen('paused',413),later=await time()
 check('pause',pause===later&&low.rms[2]<.00001&&low.rms[1]>.0002&&low.cue==='watch',low)
 await key('Escape');await panel('play');await key('u');await wait(200);await key('p');await panel('pause')
 await click('options');await panel('options')
 check('muteSetting',(await page.locator('#mute').inputValue())==='yes')
 await page.locator('#mute').selectOption('no')
 await set('music','0')
 await click('apply');await click('resume');await panel('play');await running()
 const moving=async()=>page.waitForFunction(t=>rainward.sound.ctx.currentTime>t+.42,await page.evaluate(()=>rainward.sound.ctx.currentTime),{timeout:12000})
 await moving()
 const effects=await listen('effectsOnly',463)
 check('effectsOnly',effects.rms[1]<.00001&&effects.rms[0]>.0002,effects.rms)
 await key('p');await panel('pause');await click('options')
 await set('music','53');await set('sfx','0');await click('apply');await click('resume');await running()
 await moving()
 const music=await listen('musicOnly',2600)
 check('musicOnly',music.rms[2]<.00001&&music.rms[0]>.002,music.rms)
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
 check('background',focus[0]==='pause'&&focus[1]==='running',{method,focus})
 await click('resume');await running()
 await page.waitForFunction(t=>rainward.sound.ctx.currentTime>t+.52,await page.evaluate(()=>rainward.sound.ctx.currentTime),{timeout:12000})
 const restored=await listen('resumed',163)
 check('resume',restored.rms[1]>.002&&restored.cue==='watch',restored)
 await key('u');await wait(350)
 await page.reload({waitUntil:'domcontentloaded'});await ready()
 await click('options');await panel('options')
 check('mutePersistence',await page.locator('#mute').inputValue()==='yes')
 await page.locator('#mute').selectOption('no')
 await click('apply');await panel('title')
 // The rest of the night, jumping from phase to phase as the debug panel does.
 const cueIs=(want,ms=24000)=>page.waitForFunction(w=>rainward.sound.score.cue===w,want,{timeout:ms})
 const trail=[]
 await page.evaluate(()=>{rainward.freeze(false);rainward.jump('wall')});await key('y');await running();await meter();await cueIs('shields')
 await page.evaluate(()=>{const g=rainward;g.b.d.ledger.push(...[1,2].map(()=>({phase:'wall',time:1,name:'test',winner:'ash',present:0,assisted:false})))})
 await cueIs('iron')
 trail.push(...await page.evaluate(()=>rainward.sound.score.changes.map(c=>[c.cue,c.at])))
 const gap=trail.at(-1)[1]-trail.at(-2)[1]
 check('barline',Math.abs(gap/1.5-Math.round(gap/1.5))<.002,trail)
 await page.evaluate(()=>{const d=rainward.b.d;d.start('fuse');d.index=d.list.length;d.launchTime=-1})
 await cueIs('lantern')
 await page.evaluate(()=>rainward.b.d.start('breach'))
 await cueIs(null,6000);const hush=await listen('blast',650)
 check('blast',hush.rms[1]<.0002&&hush.rms[2]>.01,hush)
 await cueIs('ruin');const voice=await listen('oneVoice',2500)
 check('ruin',voice.rms[1]>.002,voice)
 await cueIs('gap',30000)
 for(const [phase,cue] of [['retreat','hornburg'],['sortie','door'],['dawn','dawn']]){await page.evaluate(p=>rainward.b.d.start(p),phase);await cueIs(cue)}
 check('night',true,await page.evaluate(()=>[rainward.sound.score.changes,rainward.sound.score.held,rainward.sound.score.resident]))
 await page.evaluate(()=>{rainward.b.d.result={win:true,winner:'ward',title:'Test',detail:'',score:1,duration:1}})
 await cueIs('triumph',9000);await panel('result')
 await photo(folder+'/result.jpg')
 await page.reload({waitUntil:'domcontentloaded'});await ready()
 await key('F2');await panel('debug');await photo(folder+'/picker.jpg')
 await key('F2');await panel('title')
 writeFileSync(folder+'/mixer.json',JSON.stringify(report,null,2)+'\n')
})
