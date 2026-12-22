/** Exercise a real K key down and release at the first suitable courier warning.
 * The seeded replay supplies all movement and facing until the handoff.
 * Usage: node tools/cover-check.mjs [chrome|msedge] [optional-screenshot-directory]
 */
import {chromium} from 'playwright-core'
import {strict as assert} from 'node:assert'
import {mkdir} from 'node:fs/promises'
import {join} from 'node:path'
const [channel='chrome',out]=process.argv.slice(2)
if(out)await mkdir(out,{recursive:true})
const port=Number(process.env.PORT||4173)
const browser=await chromium.launch({channel,headless:true,chromiumSandbox:true,args:['--enable-gpu','--use-angle=d3d11','--force_high_performance_gpu']})
try{
  const errors=[]
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
  page.on('pageerror',e=>errors.push(e.message.slice(0,200)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  const snap=async suffix=>{
    if(!out)return
    await page.waitForTimeout(100)
    await page.screenshot({path:join(out,'cover-'+suffix+'.jpg'),quality:94,type:'jpeg'})
  }
  await page.goto('http://127.0.0.1:'+port+'/?debug=1&manual=1&auto=1&phase=fuse&side=ash&length=short&seed=137&density=1&replay=match&aa=fxaa&preset=balanced&renderer=webgl',{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>window.rainward?.ready,undefined,{timeout:50000})
  const opportunity=await page.evaluate(()=>{
    const r=window.rainward
    r.freeze(true)
    r.jump('fuse','raider')
    r.freeze(true)
    const b=r.b
    for(let tick=0;tick<640;tick+=2){
      r.advance(2)
      const p=b.player,c=b.d.courier
      if(!c||!p.alive||!c.alive||p.shield>0||!p.guard)continue
      const arrow=b.shots.find(s=>s.target===c&&s.duration-s.time<.1)
      const cue=document.querySelector('#threats i.cover:not([hidden])')
      if(arrow&&cue&&document.querySelector('#tell').textContent==='Shielding'){
        const distance=Math.hypot(c.x-p.x,c.z-p.z)
        if(distance>3.65)continue
        return {tick:b.tick,hp:c.hp,distance,guard:p.guard,cue:cue.className,eta:arrow.duration-arrow.time,
          facing:b.faceYaw,header:document.querySelector('#tell').textContent,renderer:r.view.adapter}
      }
    }
    return null
  })
  assert.ok(opportunity,'Expected an incoming arrow while close enough to shield the courier')
  console.log('Handoff',opportunity)
  await snap('warning')
  await page.evaluate(()=>window.rainward.replay(null))
  await page.keyboard.down('k')
  const impact=await page.evaluate(eta=>{
    const r=window.rainward,b=r.b
    r.advance(Math.ceil(eta*30))
    return {tick:b.tick,guard:b.player.guard,protected:b.protected,attackAt:b.attackAt,
      time:b.time,hp:b.d.courier.hp,pulse:r.view.light.hurt,feedback:b.toast.text,cue:document.querySelector('#impact').className}
  },opportunity.eta)
  console.log('Intercept',impact)
  assert.equal(impact.hp,opportunity.hp)
  assert.ok(impact.protected&&impact.guard>0)
  assert.equal(impact.attackAt,impact.time)
  assert.ok(impact.cue.includes('guarded'))
  assert.ok(impact.pulse<0,'Shielded chip damage must use the cool edge flash')
  await snap('guarded')
  await page.keyboard.up('k')
  const released=await page.evaluate(()=>{const r=window.rainward;r.advance(1);return r.b.player.guard})
  assert.equal(released,0)
  const result=await page.evaluate(()=>{
    const r=window.rainward
    r.replay('match');r.jump('fuse','raider')
    r.advance(30*23)
    const courier=r.b.d.courier.hp
    r.advance(30*6)
    return {phase:r.b.phase,courier,broken:r.b.field.broken,stopped:r.b.d.intercept}
  })
  assert.ok(result.courier>0&&result.phase==='breach'&&result.broken&&!result.stopped)
  assert.deepEqual(errors,[])
  console.log('Protected to the spillway',result)
}finally{await browser.close()}
