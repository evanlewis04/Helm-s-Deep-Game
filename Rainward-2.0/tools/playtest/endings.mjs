/** Draw the last gameplay HUD tick even if the normal HUD clock would skip
 * it. Verify the real result screen and that restart is still possible.
 *   node tools/playtest/endings.mjs [--file] [--edge]
 */
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
const args=process.argv.slice(2),file=args.includes('--file'),channel=args.includes('--edge')?'msedge':'chrome'
const tag=channel+(file?'-file':'-server')
const folder='work/endings-'+tag
mkdirSync(folder,{recursive:true})
mkdirSync('reports/studies',{recursive:true})
const origin=file?new URL('../../Rainward-2.0.html',import.meta.url):new URL('http://127.0.0.1:'+Number(process.env.PORT||4183)+'/')
const browser=await chromium.launch({channel,headless:true,chromiumSandbox:true,args:['--enable-gpu','--force_high_performance_gpu','--use-angle=d3d11']})
const report={file,channel,version:browser.version(),method:'Debug match replay. Fresh match for each configuration. Advance by simulation steps, draw the final HUD unconditionally, then verify the live result panel. Short campaigns begin in the dawn chapter. No timing data.',runs:[],errors:[]}
try{
 const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
 page.on('pageerror',e=>report.errors.push(e.stack?.slice(0,480)||e.message))
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,240))})
 await page.goto(origin.href+'?debug=1&auto=1&manual=1&length=slice&replay=match&seed=137&renderer=webgl&preset=balanced&aa=fxaa',{waitUntil:'domcontentloaded'})
 await page.waitForFunction(()=>window.rainward?.ready,undefined,{timeout:120000})
 for(const length of ['slice','short'])for(const mode of ['free','chronicle'])for(const side of ['ward','ash']){
   const row=await page.evaluate(({length,side,mode})=>{
     const r=window.rainward
     r.freeze(true)
     Object.assign(r.b.m,{length,side,mode})
     r.replay('match')
     r.jump(length==='slice'?'rain':'dawn',side==='ward'?'warden':'raider')
     r.freeze(true)
     const b=r.b
     // One synchronous call makes the last frame advance and draw inside
     // one task. The inspector always services the HUD on that frame.
     const s=r.advance(16000)
     const objective=b.d.objective()
     return {match:b.m,time:s.time,chapter:s.phase,wall:s.breach,hero:s.name,orders:s.orders,score:s.score,held:b.d.held,
       timeToHorn:b.d.hornAt,finisher:s.result,aiTarget:b.player.target,marker:objective.target??null,objective:objective.label,
       hud:document.querySelector('#order-name')?.textContent,caption:document.querySelector('#chapter')?.textContent,visited:s.visits}
   },{length,side,mode})
   assert.equal(row.match.side,side)
   assert.equal(row.match.mode,mode)
   assert.equal(row.match.length,length)
   assert.ok(row.finisher,'No outcome after '+row.time+' s')
   assert.equal(row.marker,null)
   assert.equal(row.objective,row.finisher.title)
   assert.equal(row.hud,row.finisher.title)
   await page.waitForFunction(()=>window.rainward.panel==='result',undefined,{timeout:15000})
   row.panel=await page.locator('#menu .report').innerText()
   assert.ok(row.panel.toLowerCase().includes(row.finisher.title.toLowerCase()))
   assert.ok(row.panel.includes(row.score+' / '+row.orders))
   if(length==='slice'){
     assert.deepEqual(row.visited,['rain','wall','fuse','breach'])
     assert.equal(row.wall,!row.held)
     assert.ok(row.caption.endsWith(row.held?'The east watch':'The broken wall'))
     if(mode==='chronicle')assert.ok(row.wall)
   }else assert.deepEqual(row.visited,['dawn'])
   await page.screenshot({path:folder+'/'+[length,mode,side].join('-')+'.jpg',type:'jpeg',quality:93})
   report.runs.push(row)
   console.log(tag,side,mode,length,row.time.toFixed(2),row.score+'/'+row.orders,row.finisher.title,row.held?'intact':'broken')
   assert.deepEqual(report.errors,[])
 }
 await page.locator('button[data-act="restart"]').click()
 await page.waitForFunction(()=>window.rainward.panel==='play')
 const reset=await page.evaluate(()=>({result:window.rainward.b.d.result,seconds:window.rainward.b.time,phase:window.rainward.b.phase}))
 assert.ok(!reset.result&&reset.phase==='dawn'&&reset.seconds<6)
 report.restart=reset
 assert.deepEqual(report.errors,[])
 console.log('Eight forced final HUD draws and restart passed')
}finally{
 writeFileSync('reports/studies/endings-'+tag+'.json',JSON.stringify(report,null,2)+'\n')
 await browser.close()
}
