/** File-only tour, including the links, comparison and clip playback. */
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const base=new URL('../../Field-studies.html',import.meta.url).href
const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true})
const initial=process.argv.includes('--preview')
try{
  const out=initial?'work/book':'reports/verified/book'
  mkdirSync(out,{recursive:true})
  const page=await browser.newPage({viewport:{width:1560,height:994},offline:true})
  const report={version:browser.version(),desktop:[],clips:[],errors:[]}
  page.on('pageerror',e=>report.errors.push(e.message))
  page.on('requestfailed',r=>{if(!r.url().endsWith('.mp4'))report.errors.push(r.url().slice(-85))})
  page.on('request',r=>{if(!r.url().startsWith('file:'))report.errors.push('External request')})
  page.setDefaultTimeout(8500)
  const shot=async(name)=>{
    await page.evaluate(async()=>{
      await document.fonts.ready
      await Promise.all(Array.from(document.images).map(i=>i.decode()))
    })
    const info=await page.evaluate(()=>({
      page:location.hash,title:document.title,body:document.documentElement.scrollWidth,width:innerWidth,
      font:document.fonts.check('600 18px Cinzel'),loaded:document.querySelectorAll('#stage img').length
    }))
    assert.equal(info.width,info.body,'width overrun on '+name)
    assert.ok(info.font)
    if(!name.startsWith('mobile'))report.desktop.push(info)
    await page.screenshot({path:out+'/'+name+'.jpg',type:'jpeg',quality:92,fullPage:true})
  }
  const visit=async(hash)=>{
    await page.goto(base+'#'+hash)
    await page.waitForFunction(([chapter,entry])=>document.querySelector('nav a[aria-current]')?.hash.startsWith('#'+chapter+'/')&&
      document.querySelector('#list a[aria-current]')?.hash.startsWith('#'+chapter+'/'+entry+'/'),hash.split('/'))
  }
  await visit('fighters/serin/face')
  await shot('fighters')
  assert.equal(await page.locator('#list a').count(),12)
  const link=await page.locator('a.inspect').getAttribute('href')
  assert.equal(link,'Rainward-3.0.html?debug=1&inspect=serin')
  await page.keyboard.press('ArrowLeft')
  await page.waitForFunction(()=>document.getElementById('name').textContent.startsWith('Gr'))
  await page.locator('#views a[href$="/play"]').click()
  await page.locator('[data-mode=wipe]').click()
  await page.locator('#divider').focus()
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('#divider').inputValue(),'51')
  await shot('wipe')
  await page.locator('[data-mode=before]').click()
  assert.equal(await page.locator('#open a').first().getAttribute('href'),'evidence/before/vark-play.jpg')
  await page.locator('[data-mode=pair]').click()
  await page.locator('#views a[href$="/motion"]').click()
  await page.locator('input[aria-label="Movement frame"]').focus()
  await page.keyboard.press('ArrowRight')
  assert.match(await page.locator('#stage img').first().getAttribute('src'),/motion-4/)
  await shot('motion')
  await visit('map/descent')
  await shot('route')
  await visit('breach/approach/impact')
  await shot('impact')
  await visit('light/riders')
  await shot('dawn')
  await visit('fighters/rusk/quickdraw')
  await page.waitForSelector('#stage img[src*="quickdraw"]')
  await shot('rusk')
  if(!initial)for(const file of ['The-breach','Across-the-line','First-light']){
    await visit('films/'+file)
    await page.waitForSelector('video[src$="'+file+'.mp4"]')
    const q=await page.evaluate(async()=>{
      const m=document.querySelector('video')
      m.muted=true
      await m.play()
      m.currentTime=m.duration*.671
      await new Promise((resolve,reject)=>{m.onseeked=resolve;m.onerror=reject})
      await new Promise(resolve=>m.requestVideoFrameCallback(resolve))
      m.pause()
      return [m.videoWidth,m.videoHeight,m.duration,m.currentTime]
    })
    assert.deepEqual(q.slice(0,2),[1920,1080])
    assert.ok(q[2]>14&&q[3]>9)
    report.clips.push([file,...q])
  }
  await page.setViewportSize({width:390,height:844})
  await visit('fighters/vark/armour')
  await shot('mobile')
  if(!initial){
    const paths=await page.evaluate(()=>{
      const result=new Set()
      // Enumerate every media path from the table used to build this page.
      for(const [k] of fighters){
        result.add('public/portraits/'+k+'.webp')
        for(const view of closeNames)result.add('evidence/armoury/'+k+(view==='face'?'':'-'+view)+'.jpg')
        for(const suffix of ['close','body','play',...Array.from({length:7},(_,n)=>'motion-'+n)]){
          result.add(shotPath(k+'-'+suffix))
          if(k!=='rusk')result.add(shotPath(k+'-'+suffix,'before'))
        }
      }
      result.add('evidence/armoury/rusk-quickdraw.jpg')
      for(const [k] of [...atlas,...sky,...blast])if(k!=='approach'){
        result.add(shotPath(k));result.add(shotPath(k,'before'))
      }
      for(const [s] of front)for(const k of ['kesh','vark'])result.add(shotPath('approach/'+k+'-'+s))
      for(const [k,,,,poster] of films){
        result.add('evidence/'+k+'.mp4');result.add(shotPath(poster))
      }
      return [...result]
    })
    for(const path of paths)assert.ok(existsSync(fileURLToPath(new URL(path,base))),path)
    report.media=paths.length
  }
  if(!initial)for(const url of await page.locator('a[href]').evaluateAll(list=>list.map(a=>a.href))){
    assert.ok(existsSync(fileURLToPath(url)),url)
  }
  assert.deepEqual(report.errors,[])
  writeFileSync(out+'/report.json',JSON.stringify(report,null,2)+'\n')
  console.log(report.desktop.length,'desktop views, phone width, compare modes, slider, keyboard and',report.clips.length,'video seeks passed. Media paths:',report.media)
}finally{await browser.close()}
