/**
 * Play by keyboard from a terminal. Pause between groups and show the last
 * frame before pausing. There is no clock scaling or access to game objects.
 *
 * node tools/playtest/patrol.mjs ward [role phase spawn] [--file] [--edge] [--track] [--free] [--climber|--pike]
 * w+Shift:820 j:500 k:340 q:70 .:220
 * Enter "h" for an earned roster, "1" for the first card, "quit" to exit.
 * ArrowLeft / ArrowRight turn horizontally. Use . to let time pass.
 */
import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
import assert from 'node:assert/strict'
const [side='ward',role,phase='wall',spawn='order']=process.argv.slice(2).filter(k=>!k.startsWith('--'))
const offline=process.argv.includes('--file')
const track=process.argv.includes('--track'),mode=process.argv.includes('--free')?'free':'chronicle'
const unit=side==='ward'?'warden':process.argv.includes('--climber')?'climber':process.argv.includes('--pike')?'pikeman':'raider'
const root=offline?new URL('../../Rainward-3.0.html',import.meta.url):new URL('http://127.0.0.1:'+Number(process.env.PORT||4184)+'/')
const channel=process.argv.includes('--edge')?'msedge':'chrome'
assert.ok(side==='ward'||side==='ash')
const tag=[side,role||'soldier',role?phase:'breach',offline?'file':'http'].join('-')+(track?'-'+unit+'-'+mode:'')
assert.match(tag,/^[a-z-]+$/)
const folder='work/patrol/'+tag;mkdirSync(folder,{recursive:true})
const browser=await chromium.launch({channel,headless:true,chromiumSandbox:true,args:['--enable-gpu','--use-angle=d3d11','--force_high_performance_gpu','--disable-background-timer-throttling']})
const input=createInterface({input:process.stdin,terminal:false})
const queue=input[Symbol.asyncIterator]()
const history=[],errors=[]
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1,offline})
 page.setDefaultTimeout(14500)
 page.on('pageerror',e=>errors.push(e.message.slice(0,200)))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 const panel=name=>page.waitForFunction(t=>document.getElementById('menu').classList.contains(t),name)
 const key=k=>page.keyboard.press(k)
 const click=(act,val='')=>page.locator('button[data-act="'+act+'"]'+(val?'[data-val="'+val+'"]':'')).click()
 const until=ms=>page.waitForTimeout(ms)
 let group=0
 const inspect=async line=>{
   const file=folder+'/'+String(group++).padStart(3,'0')+'.jpg'
   const status=await page.evaluate(showRoute=>{
     const el=id=>document.getElementById(id)
     const msg=id=>el(id)&&!el(id).hidden?el(id).textContent?.trim():''
     if(el('menu').classList.contains('play')){
       const read=id=>el(id)&&!el(id).hidden
       const offset=id=>Math.round(el(id).getBoundingClientRect().left-innerWidth/2)
       const next=read('target')?msg('mark-name')+' x'+offset('target'):''
       const aim=el('reticle').classList.contains('locked')?'target locked':''
       const direction=msg('tell')?' warning x'+offset('tell'):''
       const route=showRoute?[next,aim,direction,read('death')?msg('death'):'',read('invoke')?'hero ready':'',msg('cd')].filter(Boolean).join(' '):''
       const details=showRoute?{chapter:msg('chapter'),clock:msg('game-time'),fighter:msg('name'),order:msg('order-name'),fraction:msg('fraction'),score:msg('score'),offer:read('invoke'),dead:read('death')}:undefined
       return {panel:'play',...details,hud:['game-time','name','hpnum','order-name','order-tip','score','points','prompt','credit','feedback','tell','toast'].map(msg).filter(Boolean).join('  ')+(route?'   '+route:'')}
     }
     return {panel:el('menu').className,hud:el('menu').innerText.replaceAll('\n',' ').slice(0,350),report:el('menu').querySelector('.report')?.innerText}
   },track)
   const shot=await page.screenshot({path:file,type:'jpeg',quality:93})
   if(status.panel==='play'){
     await key('p')
     await page.waitForFunction(()=>!document.getElementById('menu').classList.contains('play'))
     // A late result can arrive during screenshot capture, before Pause lands.
     if(await page.locator('#menu[class*="result"]').count())return inspect(line)
   }
   history.push({line,...status,file})
   writeFileSync(folder+'/patrol.json',JSON.stringify({channel,version:browser.version(),side,role,phase:role?phase:'rain',seed:137,mode,unit,offline,history,errors},null,2))
   if(track){
     // Smaller terminal preview of this screenshot, after pausing. Only
     // full-size originals are kept in the release evidence.
     const thumbnail=await page.evaluate(async source=>{
       const img=new Image()
       img.src='data:image/jpeg;base64,'+source
       await img.decode()
       const canvas=document.createElement('canvas')
       canvas.width=880;canvas.height=495
       const ctx=canvas.getContext('2d')
       ctx.imageSmoothingQuality='high'
       ctx.drawImage(img,0,0,880,495)
       return canvas.toDataURL('image/jpeg',.92).split(',')[1]
     },shot.toString('base64'))
     writeFileSync(folder+'/preview.jpg',Buffer.from(thumbnail,'base64'))
   }
   console.log(file,status.fraction||'',status.hud)
   if(errors.length)console.log(errors)
   return status.panel
 }
 await page.goto(root.href+(role?'?debug=1':''),{waitUntil:'domcontentloaded'})
 await page.locator('#load').waitFor({state:'hidden',timeout:65000});await panel('title')
 await click('side',side);await click('length','slice')
 if(track&&!role){
   await click('mode',mode)
   if(side==='ash')await click('assault',unit)
 }
 if(role){
   await key('F2');await panel('debug')
   for(const [id,val] of [['role',role],['phase',phase],['spawn',spawn]])await page.selectOption('#dbg-'+id,val)
   await click('deploy')
 }else await click('start')
 await panel('play');await until(240)
 let state=await inspect('start')
 for await(const raw of queue){
   const line=raw.trim()
   if(!line)continue
   if(line==='quit')break
   const commands=line.split(/\s+/)
   if(!commands.every(s=>/^(?:[wasdjkqehvfrmptu1-5]|Shift|Space|Arrow(?:Right|Left|Up|Down)|\.)(?:\+(?:[wasdjkqehvfrmptu]|Shift|Space|Arrow(?:Right|Left|Up|Down)))*(?::\d{1,5})?$/.test(s))){
     console.log('Use key+key:milliseconds .:milliseconds or quit');continue
   }
   if(state==='play'){await key('p');await panel('play')}
   const held=new Set()
   for(const command of commands){
     const [chord,ms='86']=command.split(':'),keys=chord==='.'?[]:chord.split('+')
     for(const k of held)if(!keys.includes(k)){await page.keyboard.up(k);held.delete(k)}
     for(const k of keys)if(!held.has(k)){await page.keyboard.down(k);held.add(k)}
     await until(Math.min(Number(ms),20000))
   }
   for(const k of held)await page.keyboard.up(k)
   state=await inspect(line)
   if(state.includes('result'))break
 }
 assert.deepEqual(errors,[])
}finally{input.close();await browser.close()}

