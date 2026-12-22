/** Repeatable gameplay views. A before pass saves normal shoulder-camera transforms,
 * then the other build reuses those exact transforms at the same battle tick.
 * Never edit the player, enemies, objective or animation state for these pictures. */
import { chromium } from 'playwright-core'
import { join } from 'node:path'
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
const [pass='test', only='all', mode='standard'] = process.argv.slice(2)
assert.ok(/^[a-z0-9_-]+$/i.test(pass))
const before=pass==='before', after=pass==='after'
const base='http://127.0.0.1:'+Number(process.env.PORT||(before?4174:4183))+'/'
const target=before||after?'evidence/'+pass:'work/'+pass
const file=before||after?'reports/studies/'+pass+'.json':join(target,'views.json')
const cameras=before||!existsSync('reports/studies/before.json')?{}:JSON.parse(readFileSync('reports/studies/before.json'))
const entries=existsSync(file)?JSON.parse(readFileSync(file)):{}
mkdirSync(target,{recursive:true})
const list=[
  // name, phase, role, fixed ticks, shoulder yaw, pitch, spawn, driver,
  // optional number of full forward ticks before holding block
  ['watch','rain','warden',118,.31,.26],
  ['advance','rain','raider',244,Math.PI-.24,-.17],
  ['host','wall','raider',48,Math.PI-.34,-.18],
  ['climb','wall','raider',215,null,null,'order','film'],
  ['crest','wall','raider',281,null,null,'order','film'],
  ['ladders','wall','warden',218,.41,.26],
  ['melee','wall','warden',307,.34,.19],
  ['contact','wall','warden',339,.18,.14,'order',null,21],
  ['steel','wall','warden',321,.38,.14,'order',null,19],
  ['captain','wall','warden',301,.21,.14,'order',null,19],
  ['pike','wall','warden',376,.21,.14,'order',null,19],
  ['blades','wall','warden',361,.53,.14,'order',null,26],
  ['west','wall','warden',387,-.03,.15],
  ['hooks','wall','warden',185,-.25,.20,'wall'],
  ['sally','wall','warden',342,1.04,.17,'wall'],
  ['walk','wall','warden',355,1.14,.21],
  ['gate','wall','raider',64,Math.PI,-.11,'gate'],
  ['approach','wall','raider',45,2.01,-.19,'field'],
  ['gatehouse','retreat','warden',40,-.13,-.13,'keep'],
  ['court','wall','warden',199,1.28,-.24,'courtyard'],
  ['spillway','fuse','raider',55,Math.PI,-.04,'field'],
  ['breach','breach','warden',85,0,.18],
  ['flank','breach','raider',86,Math.PI,-.18],
  ['ruin','breach','warden',74,.19,-.05,'courtyard'],
  ['swarm','breach','warden',163,0,.29],
  ['horn','sortie','warden',40,0,.03,'keep'],
  ['dawn','dawn','warden',52,-.14,-.085],
  ['charge','dawn','warden',185,-.13,-.065],
  ['dawn-host','dawn','raider',123,.18,-.1],
]
const cases=list.filter(([key])=>only==='all'||only.split(',').includes(key))
assert.ok(cases.length)
const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,
  args:['--enable-gpu','--use-angle=d3d11','--force_high_performance_gpu','--disable-background-timer-throttling']})
try{
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>{errors.push(String(e));console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,510));console.error(errors.at(-1))}})
  const q=new URLSearchParams({debug:1,auto:1,manual:1,phase:'wall',role:'warden',replay:'none',renderer:'webgl',length:'short',mode:'chronicle',preset:'balanced',aa:'fxaa',density:1,seed:137})
  await page.goto(base+'?'+q,{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>window.rainward?.ready,undefined,{timeout:65000})
  await page.evaluate(()=>document.fonts.ready)
  console.log(await page.evaluate(()=>window.rainward.perf.snapshot().config))
  for (const test of cases) {
    const [name,phase,role,tick,yaw,pitch,spawn='order',driver=null,walkTicks]=test
    const hold=cameras[name]&&mode!=='free'?cameras[name].camera:null
    if(after)assert.ok(hold,'missing reference camera for '+name)
    const shot=await page.evaluate(({name,phase,role,tick,yaw,pitch,spawn,driver,hold,walkTicks})=>{
      const r=window.rainward, v=r.view
      r.freeze(true);r.replay(driver);r.jump(phase,role,spawn)
      r.sound.active=false
      v.zoom=0;v.crowdBlend=0;v.camDist=4.11
      if(yaw!==null)r.camera(yaw,pitch)
      const input=yaw!==null?{yaw,pitch}:{}
      if(walkTicks){
        r.advance(walkTicks,{...input,forward:1})
        input.block=true
      }
      if(tick>12)r.advance(tick-12-(walkTicks||0),input)
      for(let i=0;i<Math.min(tick,12);i++)r.advance(1,input)
      const snap=()=>({eye:v.eye.asArray(),dir:v.dir.asArray(),up:v.up.asArray(),right:v.right.asArray(),fov:v.camera.fov})
      const natural=snap(), follow=v.follow
      if(hold){
        v.follow=function(...args){
          follow.apply(v,args)
          for(const k of ['eye','dir','right','up'])v[k].fromArray(hold[k])
          v.camera.fov=hold.fov;v.camera.position.copyFrom(v.eye)
          v.camera.setTarget(v.eye.add(v.dir))
        }
      }
      r.advance(0,input)
      const camera=snap()
      v.follow=follow
      const s=r.state()
      return {name,phase:s.phase,role:s.role,tick:r.b.tick,spawn,driver,walkTicks,camera,natural,position:s.position,
        action:s.action,hp:s.hp,yaw:s.yaw,pitch:s.pitch,seed:s.seed,config:r.perf.snapshot().config,
        fighters:s.active,reduced:s.squads,distant:s.background,near:v.army.near,ladder:r.b.field.ladders.map(l=>l.locked),
        closest:r.b.units.filter(u=>u.alive&&u.side!==r.b.player.side).map(u=>Math.hypot(u.x-r.b.player.x,u.y-r.b.player.y,u.z-r.b.player.z)).sort((a,b)=>a-b)[0]}
    },{name,phase,role,tick,yaw,pitch,spawn,driver,hold,walkTicks})
    if(hold)assert.deepEqual(shot.camera,hold)
    assert.equal(shot.tick,tick)
    assert.equal(shot.phase,phase)
    if(walkTicks)assert.ok(shot.closest<2.72,name+' is out of sword reach')
    assert.deepEqual([shot.config.width,shot.config.height,shot.config.backend],[1920,1080,'WebGL 2'])
    await page.waitForTimeout(145)
    await page.screenshot({type:'jpeg',quality:96,path:join(target,name+'.jpg'),animations:'disabled'})
    entries[name]=shot
    console.log(name,shot.hp,shot.action,shot.closest?.toFixed(1),shot.camera.eye.map(v=>v.toFixed(2)).join(','))
    writeFileSync(file,JSON.stringify(entries,null,2)+'\n')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
