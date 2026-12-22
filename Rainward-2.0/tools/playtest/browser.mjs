/**
 * Run the built game in a fresh, isolated Chrome/Edge profile.
 *   node tools/playtest/browser.mjs [camera|live|all] [--file] [--edge]
 * The camera routes are manually stepped. The live routes use real-time
 * keyboard controls on the ordinary title screen, without a debug URL.
 */
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright-core'
import {save,args} from './harness.mjs'
const mode=args[0]||'all'
assert.ok(['all','camera','live'].includes(mode))
const file=process.argv.includes('--file'),edge=process.argv.includes('--edge')
const base=file?new URL('../../Rainward-2.0.html',import.meta.url):new URL('http://127.0.0.1:'+Number(process.env.PORT||4183)+'/')
const channel=edge?'msedge':'chrome',mark=channel+'-'+(file?'file':'http')+'-'+mode
const out=new URL('../../work/playtest/current/'+mark+'/',import.meta.url)
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel,headless:true,chromiumSandbox:true,args:['--enable-gpu','--disable-background-timer-throttling','--use-angle=d3d11','--force_high_performance_gpu']})
const viewport={width:1920,height:1080}
const report={browser:browser.version(),source:file?'Portable HTML':'loopback HTTP',viewport,shots:[],routes:[],issues:[],layout:[],live:[]}
async function open(debug){
  const page=await browser.newPage({viewport,deviceScaleFactor:1})
  page.on('pageerror',e=>report.issues.push('Script error '+e.message.slice(0,320)))
  page.on('console',m=>{if(m.type()==='error')report.issues.push('Console '+m.text().slice(0,320))})
  const url=new URL(base)
  if(debug)url.search='?debug=1&auto=1&manual=1&length=short&seed=137&density=1&replay=film&preset=balanced&aa=fxaa&renderer=webgl'
  await page.route('**/*',route=>{
    const u=new URL(route.request().url())
    if(/^https?:$/.test(u.protocol)&&u.origin!==base.origin){
      report.issues.push('External request '+u.origin);return route.abort()
    }
    return route.continue()
  })
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000})
  await page.locator('#load').waitFor({state:'hidden',timeout:85000})
  await page.evaluate(()=>document.fonts.ready)
  return page
}
async function snap(page,name){
  const path=fileURLToPath(new URL(name+'.jpg',out))
  await page.screenshot({type:'jpeg',quality:92,path})
  report.shots.push(name)
}
async function layout(page,label){
  const rows=await page.evaluate(()=>{
    const selectors=['#order','#front','#pause-key','#vitals','#kit','#credit','#invoke','#toast','#prompt','#caption','#hint','#danger-zone',
      '#mark-name','#tell','#feedback','#stun','#leap']
    const shown=selectors.map(selector=>{
      const e=document.querySelector(selector)
      if(!e||!e.innerText?.trim()||!e.getClientRects().length)return null
      let r=e.getBoundingClientRect()
      if(selector==='#tell'){
        // The HP bar is 4px high. Its label is a line box below the bar.
        const range=document.createRange()
        range.selectNodeContents(e);r=range.getBoundingClientRect()
      }
      return {selector,x:r.x,y:r.y,x2:r.right,y2:r.bottom,content:e.innerText.slice(0,100)}
    }).filter(Boolean)
    const found=[]
    for(const [i,r] of shown.entries()){
      if(r.x<-.5||r.y<-.5||r.x2>innerWidth+.5||r.y2>innerHeight+.5)found.push({edge:r.selector,content:r.content})
      for(const q of shown.slice(i+1)){
        const x=Math.min(r.x2,q.x2)-Math.max(r.x,q.x),y=Math.min(r.y2,q.y2)-Math.max(r.y,q.y)
        if(x>5&&y>5)found.push({pair:[r.selector,q.selector],pixels:[Math.round(x),Math.round(y)],lines:[r.content,q.content]})
      }
    }
    return {width:innerWidth,height:innerHeight,found}
  })
  if(rows.found.length)report.layout.push({label,...rows})
}
async function diagnostics(){
  const page=await open(true)
  const header=await page.evaluate(()=>({title:document.title,config:window.rainward.perf.snapshot().config}))
  report.config=header;console.log(header)
  assert.equal(header.config.backend,'WebGL 2')
  const routes=[
    {id:'hook',phase:'wall',role:'raider',driver:'film',ticks:300,shots:[1,77,125,164,205,280]},
    {id:'defend',phase:'wall',role:'warden',driver:'film',ticks:660,shots:[15,135,214,285,374,505,620]},
    {id:'stair',phase:'wall',role:'warden',x:-39.35,z:-22.7,yaw:0,pitch:.22,ticks:110,shots:[5,52,96]},
    {id:'slide',phase:'wall',role:'kesh',x:10,z:-6.38,yaw:Math.PI,pitch:.35,ticks:61,secondary:true,shots:[7,25,48]},
    {id:'vault',phase:'wall',role:'kesh',x:23.67,z:-7.8,yaw:0,pitch:.25,ticks:56,vault:true,shots:[5,12,19,28,38,48]},
    {id:'postern',phase:'sortie',role:'warden',x:23.64,z:-5.65,yaw:0,pitch:.14,ticks:72,shots:[9,32,58]},
    {id:'return',phase:'sortie',role:'raider',x:23.68,z:6.45,yaw:Math.PI,pitch:.15,ticks:74,shots:[8,39,60]},
    {id:'ride',phase:'dawn',role:'warden',x:27,z:-6.2,yaw:0,pitch:.21,ticks:76,mount:true,shots:[2,30,51]},
    {id:'rubble',phase:'breach',role:'warden',x:-16.57,z:-7.9,yaw:0,pitch:.16,ticks:95,shots:[8,27,61]},
    {id:'dawn',phase:'dawn',role:'warden',driver:'film',ticks:245,shots:[40,116,209]},
    {id:'look',phase:'dawn',role:'warden',x:21,z:43,yaw:.37,pitch:.19,ticks:97,mount:true,cancel:true,shots:[50,53,63,81]},
  ]
  for(const row of routes){
    await page.evaluate(row=>{
      const r=window.rainward
      r.freeze(true);r.replay(row.driver??null);r.jump(row.phase,row.role)
      const b=r.b
      if(row.vault){
        b.units.length=1
        for(const z of [-5.3,-3.2,-1]){
          const foe=b.create('raider',row.x,z,'refuge')
          foe.shield=0;foe.fixed=true
        }
        b.crowd.prepare()
      }
      if(row.x!=null){
        b.place(b.player,row.x,row.z)
        b.player.yaw=b.player.oldYaw=b.faceYaw=row.yaw
        b.facePitch=row.pitch
      }
      r.advance(0)
    },row)
    const history=[]
    let prev=0
    for(const limit of [...row.shots,row.ticks]){
      const part=await page.evaluate(({row,prev,limit})=>{
        const r=window.rainward,records=[]
        for(let i=prev+1;i<=limit;i++){
          if(row.cancel&&i===53){r.view.releaseGlance?.(r.b);r.b.d.freeLook=true}
          const input=row.driver?undefined:{forward:row.secondary||row.vault||row.cancel?0:1,sprint:!!row.mount,
            yaw:row.cancel?r.b.faceYaw:row.yaw,pitch:row.cancel?r.b.facePitch:row.pitch,
            mount:!!row.mount&&i===1,secondary:!!row.secondary&&i===1,ability:!!row.vault&&i===2}
          r.advance(1,input)
          const {b,view:v}=r,p=b.player,e=v.eye,q=n=>Math.round(n*1000)/1000
          records.push({tick:b.tick,arm:q(v.camDist),camera:[q(e.x),q(e.y),q(e.z)],player:[q(p.x),q(p.y),q(p.z)],role:p.role,
            hp:Math.ceil(p.hp),action:p.action,climbing:!!p.link,climbs:b.climbs,mounted:p.mounted,move:p.flight?.type,
            obstruction:v.light.clearance.blocked(e.x,e.y,e.z,b.field.broken),faded:v.army.playerCoverage<.05})
        }
        return records
      },{row,prev,limit})
      history.push(...part)
      if(row.shots.includes(limit)){
        const label=row.id+'-'+String(limit).padStart(3,'0')
        await layout(page,label);await snap(page,label)
      }
      prev=limit
    }
    const distance=(a,c)=>Math.hypot(...a.map((v,j)=>v-c[j]))
    const jumps=history.slice(1).map((v,j)=>({tick:v.tick,metres:distance(v.camera,history[j].camera)}))
    const max=jumps.sort((a,c)=>c.metres-a.metres)[0]
    const route={id:row.id,ticks:history.length,overlaps:history.filter(v=>v.obstruction).length,
      faded:history.filter(v=>v.faded).length,jumps:jumps.filter(v=>v.metres>1.5).length,maxJump:{tick:max.tick,metres:+max.metres.toFixed(2)},
      start:history[0].player,end:history.at(-1).player,climbs:history.at(-1).climbs,mounted:history.some(v=>v.mounted),
      sliding:history.some(v=>v.move==='slide'),vaulting:history.some(v=>v.move==='leap')}
    console.log(row.id,route)
    report.routes.push(route)
    if(route.overlaps)report.issues.push(row.id+' eye inside masonry')
    if(row.id==='hook'&&!route.climbs)report.issues.push('Climb replay missed landing')
    if(row.id==='slide'&&!route.sliding)report.issues.push('F slide not triggered')
    if(row.id==='vault'&&!route.vaulting)report.issues.push('Q vault not triggered')
    if(row.id==='ride'&&!route.mounted)report.issues.push('M did not mount')
  }
  for(const [width,height] of [[1366,768],[1280,720],[1152,648],[1024,640],[1024,576],[960,540],[800,500],[1920,1080]]){
    await page.setViewportSize({width,height})
    for(const [phase,role,ticks] of [['wall','warden',492],['wall','raider',174],['breach','warden',96],['dawn','warden',43],['dawn','tor',43],['dawn','vark',43]]){
      await page.evaluate(({phase,role,ticks})=>{
        const r=window.rainward
        r.freeze(true);r.replay('film');r.jump(phase,role)
        r.view.resize();r.advance(ticks-3);r.advance(1);r.advance(1);r.advance(1)
      },{phase,role,ticks})
      await layout(page,phase+'-'+role)
      if(width===1280||height===640||width===800||width===960)await snap(page,'hud-'+width+'-'+phase+'-'+role)
    }
  }
  const roster=await page.evaluate(()=>{
    const r=window.rainward
    r.replay('film');r.jump('dawn','warden')
    for(let j=0;j<100&&!r.b.unlocked&&!r.b.d.result;j++)r.advance(15)
    return {time:r.b.time,ready:r.b.unlocked,roles:r.b.heroes}
  })
  report.roster=roster
  if(roster.ready){
    await page.keyboard.press('h')
    await page.locator('#menu.heroes').waitFor({timeout:3000})
    const cards=page.locator('button[data-act="hero"]')
    const visible=await cards.evaluateAll(els=>els.map(e=>e.dataset.val))
    assert.deepEqual(visible,roster.roles)
    const failed=await page.evaluate(async()=>{
      const portraits=[...document.querySelectorAll('.portrait img')]
      await Promise.allSettled(portraits.map(el=>el.decode()))
      return portraits.filter(el=>!el.naturalWidth).map(el=>el.closest('button')?.dataset.val)
    })
    if(failed.length)report.issues.push('Missing portraits '+failed.join(', '))
    await snap(page,'dawn-roster')
    for(const [width,height] of [[1280,720],[1024,640]]){
      await page.setViewportSize({width,height})
      await snap(page,'dawn-roster-'+width)
      const overflow=await cards.evaluateAll(els=>els.flatMap(e=>{
        const r=e.getBoundingClientRect()
        return r.left<0||r.right>innerWidth||r.bottom>innerHeight?[e.dataset.val]:[]
      }))
      if(overflow.length)report.layout.push({label:'dawn roster',width,height,overflow})
    }
    await page.setViewportSize(viewport)
    const n=visible.indexOf('rider')
    if(n>=0){
      await page.keyboard.press('Digit'+(n+1))
      const selected=await page.evaluate(()=>window.rainward.state())
      if(selected.role!=='rider'||selected.renown!==0)report.issues.push('Late mounted roster pick failed')
      else{await page.evaluate(()=>window.rainward.advance(2));await snap(page,'mounted-pick')}
    }
  }
  await page.close()
}
async function live(){
  const page=await open(false)
  assert.equal(await page.evaluate(()=>typeof window.rainward),'undefined')
  const click=(act,val)=>page.locator('button[data-act="'+act+'"]'+(val?'[data-val="'+val+'"]':'')).click()
  await page.keyboard.press('F2')
  assert.equal(await page.locator('#menu.title').count(),1)
  await snap(page,'title')
  for(const side of ['ward','ash']){
    await click('side',side);await click('length','slice');await click('mode','chronicle');await click('start')
    await page.locator('#menu.play').waitFor({state:'attached'})
    const held=new Set()
    async function keys(word){
      for(const k of ['w','e','j','k']){
        if(word.includes(k)&&!held.has(k)){await page.keyboard.down(k);held.add(k)}
        else if(!word.includes(k)&&held.has(k)){await page.keyboard.up(k);held.delete(k)}
      }
    }
    const start=Date.now(),moments=[],saved=new Set()
    await page.waitForTimeout(120)
    const title=await page.locator('#name').innerText()
    await keys('w')
    await page.waitForTimeout(side==='ward'?910:2600)
    await keys('')
    let climbing=false,landed=false,prompt='',lastQ=-100,ready=false,armed=false,using=false,pushed=false
    while(Date.now()-start<85000){
      const s=await page.evaluate(()=>{
        const read=id=>document.getElementById(id),v=id=>read(id)&&!read(id).hidden
        return {time:read('game-time').innerText,chapter:read('chapter').innerText,prompt:v('prompt')?read('prompt').innerText:'',
          ready:v('invoke'),alive:!v('death'),threat:v('threats'),points:read('points').innerText,hp:read('hpnum').innerText,
          toast:v('toast')?read('toast').innerText:'',name:read('name').innerText}
      })
      if(s.prompt!==prompt||s.ready||s.threat&&!armed){
        if(moments.length<48)moments.push(s)
        if(s.threat)armed=true
        prompt=s.prompt
      }
      if(s.ready){ready=true;break}
      if(!s.alive){await keys('');climbing=false;await page.waitForTimeout(230);continue}
      if(/repelled|pushed|repulsed/i.test(s.toast))pushed=true
      if(/climbing/i.test(s.prompt)){
        climbing=true;await keys('')
      }else if(/raise|free rung|climb ladder|climb up|push ladder|repel|hook/i.test(s.prompt)){
        using=true;await keys('e')
      }else if(/rejoin|regroup/i.test(s.prompt)){
        await keys('');await page.keyboard.press('f')
      }else if(/^0?1\D/.test(s.chapter)){
        await keys('')
      }else{
        if(climbing){landed=true;climbing=false;await keys('wj');await page.waitForTimeout(155)}
        if(side==='ash'&&!landed)await keys('w')
        else{
          await keys('j')
          if(s.threat&&Date.now()-lastQ>6500){await page.keyboard.press('q');lastQ=Date.now()}
        }
      }
      const capture=climbing?'climb':s.threat?'warning':pushed?'repelled':using?'interaction':''
      if(capture&&!saved.has(capture)){
        saved.add(capture)
        await layout(page,side+'-'+capture)
        await snap(page,side+'-'+capture)
      }
      await page.waitForTimeout(170)
    }
    await keys('')
    const row={side,title,ready,landed,using,pushed,threatSeen:armed,realMs:Date.now()-start,moments}
    if(ready){
      await page.keyboard.press('h')
      await page.locator('#menu.heroes').waitFor({timeout:2500})
      row.choices=await page.locator('button[data-act="hero"]').evaluateAll(els=>els.map(e=>e.dataset.val))
      await snap(page,side+'-earned')
      const chosen=side==='ward'?'2':'1'
      await page.keyboard.press('Digit'+chosen);await page.waitForTimeout(320)
      row.deployed=await page.locator('#name').innerText()
      await snap(page,side+'-deployed')
      if(row.deployed===title)report.issues.push(side+' did not deploy earned role')
    }else{
      report.issues.push(side+' failed to earn a role within 85 s')
      await snap(page,side+'-failed')
    }
    report.live.push(row)
    console.log('Live',side,ready,landed,pushed,row.deployed,row.realMs)
    await page.keyboard.press('p');await page.locator('#menu.pause').waitFor({timeout:3000})
    await click('title');await page.locator('#menu.title').waitFor()
  }
  await page.close()
}
try{
  if(mode!=='live')await diagnostics()
  if(mode!=='camera')await live()
}catch(e){
  report.issues.push(String(e).slice(0,700));throw e
}finally{
  await save(mark,report)
  console.log('Potential HUD intersections',report.layout.length,'Issues',report.issues)
  await browser.close()
  if(report.issues.length)process.exitCode=1
}
