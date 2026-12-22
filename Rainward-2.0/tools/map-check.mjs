/** Verify the offline map, then follow real links into the portable game.
 * node tools/map-check.mjs chrome
 * Optionally pass an image directory, viewer path and "map" to omit the game.
 */
import {chromium} from 'playwright-core'
import {mkdir,readFile} from 'node:fs/promises'
import {resolve,join,dirname} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const [driver='chrome',images='',file='Breach-replays.html',only='all']=process.argv.slice(2)
const channel=driver==='edge'?'msedge':driver
const link=pathToFileURL(resolve(file)).href
if(images)await mkdir(images,{recursive:true})
const browser=await chromium.launch({channel,headless:true,chromiumSandbox:true,args:['--enable-gpu','--use-angle=d3d11','--force_high_performance_gpu']})
const errors=[]
try{
  const page=await browser.newPage({viewport:{width:1410,height:1010},deviceScaleFactor:1})
  page.on('pageerror',e=>{errors.push(e.message.slice(0,180));console.error(errors.at(-1))})
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,120))})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,180));console.error(errors.at(-1))}})
  const visit=async()=>{
    await page.goto(link,{waitUntil:'load'})
    await page.waitForSelector('#ledger button',{timeout:8000})
    await page.evaluate(()=>document.fonts.ready)
  }
  const shot=async(key,fullPage=false)=>{
    if(!images)return
    await page.waitForTimeout(100)
    await page.screenshot({path:join(images,'replay-'+channel+'-'+key+'.jpg'),fullPage,type:'jpeg',quality:92})
  }
  await visit()
  await shot('desktop',true)
  for(const side of ['ward','ash']){
    await page.locator('#'+side).click()
    const raw=JSON.parse(await readFile(join(dirname(resolve(file)),'reports','campaign',side+'-slice-chronicle-match-137.json'),'utf8'))
    assert.equal(raw.ledger.length,9)
    assert.equal(await page.locator('#ledger button').count(),raw.ledger.length)
    assert.equal(await page.locator('#chapters button').count(),4)
    assert.ok((await page.locator('#events button').count())>=5)
    for(const phase of ['rain','wall','fuse','breach']){
      await page.locator('#chapters button[data-key="'+phase+'"]').click()
      const href=new URL(await page.locator('#play').evaluate(a=>a.href))
      assert.equal(href.searchParams.get('phase'),phase)
      assert.equal(href.searchParams.get('side'),side)
      assert.equal(href.searchParams.get('length'),'slice')
    }
    await page.locator('#events button').filter({hasText:'Swap to'}).first().click()
    assert.equal(await page.locator('#swaps').innerText(),'1')
    await page.locator('#rate').selectOption('8')
    const start=Number(await page.locator('#scrub').inputValue())
    await page.locator('#toggle').click()
    await page.waitForFunction(v=>Number(document.querySelector('#scrub').value)>v+1,start)
    await page.locator('#toggle').click()
    assert.match(await page.locator('#toggle').textContent(),/Play/)
    await page.locator('#scrub').press('End')
    assert.equal(await page.locator('#swaps').innerText(),String(raw.swaps))
    assert.equal(await page.locator('#orders').innerText(),raw.score+' / '+raw.orders+' won')
    assert.equal(await page.locator('#climbs').innerText(),String(side==='ward'?raw.pushes:raw.climbs))
    for(const a of await page.locator('#ledger button').all())await a.click()
    const selector=page.locator('#events button').filter({hasText:side==='ward'?/repelled|Multiple threats/i:/Shield the courier/i}).first()
    await selector.click()
    if(side==='ash')assert.match(await page.locator('#threat').textContent(),/Courier|directions/i)
    assert.equal(await page.locator('#zoom').getAttribute('aria-pressed'),'true')
    await page.evaluate(()=>window.scrollTo(0,0))
    await shot(side+'-close')
    console.log(driver,side,raw.score+'/'+raw.orders,raw.swaps+' swap(s)',await page.locator('#threat').textContent())
  }
  for(const [width,height] of [[1280,720],[1024,768],[812,720],[430,930],[360,800]]){
    await page.setViewportSize({width,height})
    await page.waitForTimeout(125)
    const screen=await page.evaluate(()=>{
      const el=id=>document.getElementById(id)
      return [document.documentElement.scrollWidth<=innerWidth+1,el('avatar').naturalWidth>0,el('field').width>=310,
        document.fonts.check('600 24px Cinzel'),document.fonts.check('500 16px Barlow'),
        [...document.querySelectorAll('img')].every(i=>i.complete&&i.naturalWidth>0)]
    })
    assert.ok(screen.every(Boolean),width+' '+JSON.stringify(screen))
    if(width===430||width===1280)await shot(width,true)
  }
  if(only!=='map'){
    await page.setViewportSize({width:1420,height:860})
    for(const side of ['ward','ash']){
      for(const action of ['watch','play']){
        await visit()
        await page.locator('#'+side).click()
        await page.locator('#chapters button[data-key="breach"]').click()
        await page.locator('#'+action).click()
        await page.waitForFunction(()=>window.rainward?.ready,undefined,{timeout:50000})
        const init=await page.evaluate(()=>[rainward.b.phase,rainward.b.player.side,rainward.b.player.role,rainward.panel])
        assert.deepEqual(init,[action==='watch'?'rain':'breach',side,side==='ward'?'warden':'raider','play'])
        if(action==='watch'){
          await page.keyboard.press('F6')
          assert.equal(await page.evaluate(()=>rainward.b.toast.text),'You have control')
        }else{
          await page.mouse.click(707,429)
        }
        await page.waitForFunction(()=>rainward.sound.ctx?.state==='running',undefined,{timeout:3400})
        const angle=await page.evaluate(()=>rainward.b.faceYaw)
        await page.keyboard.down('ArrowRight')
        await page.waitForFunction(start=>Math.abs(rainward.b.faceYaw-start)>.22,angle,{timeout:3000})
        await page.keyboard.up('ArrowRight')
        assert.equal(await page.evaluate(()=>rainward.panel),'play')
        await shot(side+'-'+action)
        console.log(driver,side,action,init[0],init[2],'camera responds and audio is running')
      }
    }
  }
  assert.deepEqual(errors,[])
  console.log('Passed offline map checks for '+channel)
}finally{await browser.close()}

