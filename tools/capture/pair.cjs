/** Record the same six seconds in two portable builds. The comparison
 * deliberately fails on a gameplay discrepancy or browser error.
 * From Rainward: node tools/capture/pair.cjs earlier.html Rainward.html captures
 */
const {chromium}=require('playwright-core')
const {resolve,join}=require('node:path')
const {pathToFileURL}=require('node:url')
const {mkdir,writeFile,readFile}=require('node:fs/promises')
const {createHash}=require('node:crypto')
const assert=require('node:assert/strict')
const [oldPath,newPath,dest,first='387',count='180']=process.argv.slice(2)
assert.ok(oldPath&&newPath&&dest&&Number.isInteger(+first)&&Number.isInteger(+count))
const options={debug:1,auto:1,manual:1,side:'ash',phase:'breach',seed:137,density:1,length:'short',replay:'stress',aa:'fxaa',renderer:'webgl',preset:'balanced'}
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,args:['--enable-gpu','--use-angle=d3d11','--force_high_performance_gpu']})
 const data={version:browser.version(),options,firstTick:+first,pictures:+count,runs:[]}
 try{
  for(const [key,file] of [['before',oldPath],['after',newPath]]){
    const folder=resolve(dest,key)
    await mkdir(folder,{recursive:true})
    const url=pathToFileURL(resolve(file))
    url.search=new URLSearchParams(options).toString()
    const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message.slice(0,160)))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
    await page.goto(url.href,{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>window.rainward?.ready,undefined,{timeout:65000})
    const cdp=await page.context().newCDPSession(page)
    const shoot=async()=>Buffer.from((await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:95,fromSurface:true,optimizeForSpeed:true})).data,'base64')
    await page.evaluate(tick=>{
      const r=window.rainward
      r.freeze(true)
      const skip=tick-1
      if(skip>30)r.advance(skip-30)
      for(let i=0;i<Math.min(skip,30);i++)r.advance(1)
    },+first)
    await shoot()
    const run={key,portableSha256:digest(await readFile(file)),frames:[]}
    data.runs.push(run)
    for(let i=0;i<+count;i++){
      const meta=await page.evaluate(()=>{
         const r=window.rainward
         r.advance(1)
         const b=r.b,p=b.player
         const tell=document.getElementById('tell')
         const arrows=document.getElementById('threats')
         const symbols=arrows.hidden?[]:Array.from(arrows.querySelectorAll('i:not([hidden])'),e=>e.className.trim())
         // Positions, headings, action states and projectiles of both forces.
         const members=b.units.map(u=>[u.id,u.role,u.x,u.y,u.z,u.yaw,u.hp,u.action,u.actionTime,u.target])
         const missiles=b.shots.map(s=>[s.source.id,s.target?.id,s.time,s.duration])
         return {tick:b.tick,role:p.role,hp:p.hp,kills:b.kills,heading:b.faceYaw,
           symbols,label:tell.hidden?'':tell.textContent,state:JSON.stringify([members,missiles])}
      })
      meta.state=digest(meta.state)
      run.frames.push(meta)
      if(key==='after'){
        const ref=data.runs[0].frames[i]
        assert.equal(meta.state,ref.state,'Simulation diverged on tick '+meta.tick)
        assert.equal(meta.heading,ref.heading,'Camera diverged on tick '+meta.tick)
      }
      assert.equal(meta.tick,i+(+first))
      await writeFile(join(folder,String(i).padStart(4,'0')+'.jpg'),await shoot())
    }
    await page.close()
    console.log(key,run.frames.length,'frames',run.frames.filter(f=>f.symbols.some(s=>s.includes('arrow'))).length,'with a projectile cue')
    assert.deepEqual(errors,[])
  }
  await writeFile(join(resolve(dest),'cue-comparison.json'),JSON.stringify(data,null,1))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
