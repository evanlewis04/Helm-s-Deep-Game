/** Compare both direct breach starts, before and after a true restart.
 * From the game directory run: node tools/replay-check.mjs chrome file
 * Substitute 'edge' or 'server' to test the other browser or local build.
 * An optional third argument is a scratch directory for uncropped JPEGs.
 */
import {readFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const [name='chrome',kind='file',folder]=process.argv.slice(2)
assert.ok(['chrome','edge'].includes(name)&&['file','server'].includes(kind))
const channel=name==='edge'?'msedge':'chrome'
const browser=await chromium.launch({channel,headless:true,chromiumSandbox:true,args:['--enable-gpu','--use-angle=d3d11','--force_high_performance_gpu']})
try{
 if(folder)await mkdir(folder,{recursive:true})
 const base=kind==='file'?pathToFileURL(resolve('Rainward-2.0.html')).href:'http://127.0.0.1:'+Number(process.env.PORT||4183)+'/'
 for(const side of ['ward','ash']){
   const log=[]
   const run=JSON.parse(await readFile('reports/browser/breach-'+side+'.json','utf8')).runs[0]
   const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
   const url=new URL(base)
   url.search=new URL(run.url).search
   url.searchParams.set('manual','1')
   page.on('pageerror',e=>log.push(e.message.slice(0,120)))
   page.on('console',m=>{if(m.type()==='error')log.push(m.text().slice(0,140))})
   page.on('request',r=>{if(/^(file|https?):/.test(r.url())&&!r.url().startsWith(base))log.push(r.url().slice(0,125))})
   await page.goto(url.href,{waitUntil:'domcontentloaded'})
   await page.waitForFunction(()=>window.rainward?.ready,undefined,{timeout:55000})
   const pre=await page.evaluate(()=>{
     const r=window.rainward
     r.freeze(true)
     return {tick:r.b.tick,hero:r.b.everHero,side:r.b.player.side,stress:r.b.stress,api:r.view.backend}
   })
   assert.deepEqual(pre,{tick:0,hero:false,side,stress:true,api:'WebGL 2'})
   const at=async ticks=>page.evaluate(ticks=>{
      const r=window.rainward,b=r.b
      const dt=ticks-b.tick
      if(dt>8)r.advance(dt-8)
      for(let i=0;i<Math.min(8,dt);i++)r.advance(1)
      if(!dt)r.advance(0)
      const p=b.player
      return {
        time:b.time,hp:p.hp,phase:b.phase,deaths:b.deaths,kills:b.kills,swaps:b.swaps,
        role:p.role,breach:b.field.broken,orders:b.d.ledger.length,renown:b.renown,
        pose:[p.x,p.y,p.z,p.yaw,p.action,p.cool],motion:b.units.map(u=>[u.id,u.x,u.y,u.z,u.hp,u.action,u.target])
      }
   },ticks)
   const frames=[0,42,135,220,354,659,900,Math.round(run.end.time*30)]
   const states=[]
   for(const tick of frames){
     const s=await at(tick)
     states.push(s)
     if(folder){
       await page.waitForTimeout(70)
       await page.screenshot({type:'jpeg',quality:93,path:join(folder,kind+'-'+name+'-'+side+'-'+String(tick).padStart(4,'0')+'.jpg')})
     }
   }
   await page.evaluate(()=>{const r=window.rainward;r.freeze(true);r.restart()})
   for(const [i,tick] of frames.entries())assert.deepEqual(await at(tick),states[i],side+' diverged after restart at tick '+tick)
   const last=states.at(-1)
   const keys=['time','hp','phase','deaths','kills','swaps','role','breach','orders']
   const diff=keys.filter(k=>last[k]!==run.end[k])
   // A later JS engine may round differently in a long simulation. A restart
   // in the same browser still has to agree for every unit at every sample.
   if(name==='chrome'&&browser.version()===run.browserVersion)assert.deepEqual(diff,[])
   assert.deepEqual(log,[])
   console.log(name,browser.version(),kind,side,frames.length,'matching checkpoints',last.time,'s',last.role,last.kills,'kills',last.hp.toFixed(2),'hp','different from report',diff)
   await page.close()
 }
}finally{await browser.close()}
