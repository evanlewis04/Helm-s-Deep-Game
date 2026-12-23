/** Inspect, turn, animate and deploy the live player bodies. */
import {observe} from '../observe.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const offline=process.argv.includes('--file'),trial=process.argv.includes('--trial')
const root=offline?'evidence/armoury':'work/art/turn'
const roster=['serin','kesh','tor','vela','rider','warden','raider','pikeman','climber','goblin','hillman','mauler','bowman','troll','runner','rusk','gorv','vark']
if(!offline)process.env.PORT??='4185'
await observe({auto:0,manual:0,offline},async({page,photo,config})=>{
 page.setDefaultTimeout(5200)
 const result=[]
 const key=k=>page.keyboard.press(k)
 const press=k=>page.locator('[data-arm="'+k+'"]').click()
 const pick=k=>page.locator('[data-act="'+k+'"]').click()
 const wait=()=>page.waitForTimeout(145)
 const shot=name=>photo(root+'/'+name+'.jpg')
 const active=who=>page.waitForFunction(who=>rainward.inspecting===who&&rainward.view.army.lastBattle?.player.look===who,who)
 const cam=()=>page.evaluate(()=>[...rainward.view.eye.asArray(),rainward.view.camera.fov])
 await key('F2')
 await page.selectOption('#dbg-role','serin')
 await pick('inspect')
 await page.evaluate(()=>document.fonts.ready)
 for(const [i,who] of roster.entries()){
   if(i!==0)await key('ArrowRight')
   await active(who);await wait()
   const row=await page.evaluate(()=>{
     const p=rainward.view.army.lastBattle.player
     return {who:p.look,kit:p.kit.name,shown:document.querySelector('#a-name').textContent,side:p.side,mounted:p.mounted,isolated:p!==rainward.b.player}
   })
   assert.equal(row.kit,row.shown)
   assert.ok(row.isolated)
   console.log(row.who,row.kit,row.side,row.mounted)
   await shot(who)
   if(trial&&!['serin','kesh','tor','vela','raider','vark','rider','rusk','gorv'].includes(who))continue
   await press(1);await wait();await shot(who+'-armour')
   await key('3');await wait();await shot(who+'-kit')
   if(!trial||['serin','kesh','raider','rusk'].includes(who)){
     await press('attack')
     await page.waitForFunction(()=>{
        const p=rainward.view.army.lastBattle.player
        return p.action!=='idle'&&p.actionTime>=p.duration*.28&&p.actionTime<p.duration*.59
     })
     row.attack=await page.evaluate(()=>rainward.view.army.lastBattle.player.action)
     await shot(who+'-attack')
     await press('attack')
   }
   await key('1');result.push(row)
 }
 await wait()
 const before=await cam()
 await page.mouse.move(880,470)
 await page.mouse.down()
 await page.mouse.move(1020,515,{steps:5})
 await page.mouse.up()
 await page.mouse.wheel(0,-165);await wait()
 const after=await cam()
 assert.ok(Math.abs(after[0]-before[0])>.21&&after[3]<before[3])
 await press('reset');await wait()
 assert.deepEqual(await cam(),before)
 await key('p')
 const held=await page.evaluate(()=>rainward.view.army.lastBattle.time)
 await wait()
 assert.equal(await page.evaluate(()=>rainward.view.army.lastBattle.time),held)
 await press('hold');await wait()
 assert.ok(await page.evaluate(()=>rainward.view.army.lastBattle.time)>held)
 await key('F4');assert.equal(await page.locator('#a-name').isVisible(),false)
 await key('F4');assert.ok(await page.locator('#a-name').isVisible())
 await press('next');await active('serin')
 await key('ArrowLeft');await active('vark')
 await key('Escape')
 assert.equal(await page.inputValue('#dbg-role'),'vark')
 assert.equal(await page.inputValue('#dbg-side'),'ash')
 await page.selectOption('#dbg-phase','breach')
 await pick('deploy')
 await page.waitForFunction(()=>rainward.b.player.look==='vark'&&rainward.panel==='play'&&rainward.b.tick>=4)
 await key('F2')
 const tick=await page.evaluate(()=>rainward.b.tick)
 await pick('inspect');await active('vark')
 await key('ArrowRight');await active('serin')
 await press('exit')
 await pick('back')
 assert.deepEqual(await page.evaluate(()=>[rainward.panel,rainward.b.tick,rainward.b.player.look]),['pause',tick,'vark'])
 await key('Escape')
 await page.waitForFunction(t=>rainward.b.tick>t&&rainward.panel==='play',tick)
 console.log('Turn, zoom, reset, clean view, attack, deploy and pause/resume passed.')
 if(offline){
   const gallery=new URL('../../Armoury.html',import.meta.url).href
   await page.goto(gallery,{waitUntil:'domcontentloaded',timeout:50000})
   await page.waitForFunction(()=>window.rainward?.ready&&rainward.inspecting==='serin',null,{timeout:50000})
   assert.equal(await page.locator('#a-name').textContent(),'Caelan')
   console.log('Direct offline model viewer passed')
 }
 if(offline)writeFileSync('reports/after/armoury.json',JSON.stringify({config,result,dragRotate:true,scrollZoom:true,reset:true,hideControls:true,wrap:true,deploy:'vark',frozenTick:tick,resumed:true},null,2)+'\n')
})
