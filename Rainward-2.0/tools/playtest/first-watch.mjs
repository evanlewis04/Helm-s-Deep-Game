/**
 * A slow, intentionally simple infantry controller. It knows the current
 * objective marker, action prompt and HUD threats, never the enemy list or
 * future path. It rotates at the keyboard speed and reconsiders every .3 s.
 * This tests input affordances, not what a human will perceive.
 *   node --import tsx tools/playtest/first-watch.mjs [--baseline] [--full] [--assault=pikeman] [137 7 42]
 */
import {mod,point,round,save,args} from './harness.mjs'
const {Battle}=await mod('sim/battle'),{warnings}=await mod('ui/threats')
const {defaultMatch,neutral,cap,turn,dist,face,STEP}=await mod('sim/core')
const seeds=args.length?args.map(Number):[137,7,42]
const length=process.argv.includes('--full')?'full':'slice'
const assault=process.argv.find(s=>s.startsWith('--assault='))?.split('=')[1]
if(assault&&!['raider','pikeman','climber'].includes(assault))throw Error('Unknown assault kit')
const output=['first-watch',length==='full'?'full':'',assault].filter(Boolean).join('-')
function trial(side,seed){
  const b=new Battle({...defaultMatch,side,seed,length,assault}),p=b.player
  if(assault&&p.look!==assault)throw Error('Unable to deploy '+assault)
  const moments={},events=[]
  const seen=label=>{
    if(label in moments)return
    moments[label]=round(b.time,1)
    events.push({t:round(b.time,1),what:label,at:point(p),hp:Math.ceil(p.hp),renown:Math.floor(b.renown)})
  }
  const decisions=9
  let yaw=b.faceYaw,target=yaw,keys={},prior=b.phase+':0',lastPush=b.pushTotal,lastClimb=b.climbs
  let waiting=0,climbing=0,ticksAtMarker=0,firstLife=true,firstLifeRenown=0
  let lastHP=p.hp,peakAttach=0,landingTick=-1,hitsUnable=0,firstWarningLead=null,firstDamageAfterLanding=null
  const cueAt=new Map()
  for(let tick=0;tick<90/STEP&&!b.d.result&&!b.unlocked;tick++){
    const marker=b.d.objective(),range=dist(marker,p),elev=b.field.height(marker.x,marker.z)
    if(p.alive&&range<6.6&&Math.abs(p.y-elev)<2.3&&b.phase!=='rain')ticksAtMarker++
    if(!p.alive){yaw=b.faceYaw;target=yaw;keys={}}
    if(p.link){climbing++;seen('on ladder')}
    if(/rung|queue/i.test(b.usePrompt)&&!p.link)waiting++
    const prompt=b.usePrompt
    if(prompt&&/ladder|rung|hooks/i.test(prompt))seen('ladder prompt')
    if(b.phase+':'+b.d.index!==prior){
      prior=b.phase+':'+b.d.index
      seen(prior)
    }
    const alerts=warnings(b)
    if(alerts.length)seen('threat cue')
    // Retire a windup on interruption. A later swing from that same actor
    // must earn its own warning time. Keep pending arrows through release.
    for(const id of cueAt.keys()){
      const u=b.units[id]
      if(u?.alive&&!u.landed&&(u.action==='swing'||u.action==='shoot'&&u.target===p.id))continue
      if(!b.shots.some(s=>s.source.id===id&&s.target===p))cueAt.delete(id)
    }
    for(const a of alerts)if(!a.escort&&!cueAt.has(a.from.id))cueAt.set(a.from.id,b.tick)
    if(tick%decisions===0){
      keys={}
      if(p.alive&&!p.link){
        const toward=face(p,marker)
        target=toward
        const threat=alerts[0]
        const regroup=b.rallyAvailable&&(!prompt||/rejoin/i.test(prompt))&&(range>19||Math.abs(p.y-elev)>4)
        const raising=/raise|climb ladder|climb up|free rung|queue|lift the ladder/i.test(prompt)
        const repelling=/push ladder|repel|throw off|push the ladder/i.test(prompt)
        if(regroup&&b.phase!=='rain'){keys.secondary=true;seen('regroup pressed')}
        else if(b.phase!=='rain'&&(side==='ward'?repelling:raising)){keys.use=true;seen('interact')}
        else if(threat&&threat.left<.44){
          target=yaw+threat.angle
          keys.block=true
        }else if(range>1.25){
          keys.approach=true
          keys.sprint=range>7&&b.phase!=='rain'
          if(threat&&range<4.25)keys.attack=true
        }else if(b.phase!=='rain'){
          target=threat?yaw+threat.angle:side==='ward'?0:Math.PI
          keys.attack=true
          if(threat&&p.cool<=0)keys.ability=true
        }
      }
    }
    if(!p.link)yaw+=cap(turn(yaw,target),-2.14*STEP,2.14*STEP)
    const a=neutral(yaw,b.facePitch)
    if(keys.approach&&Math.abs(turn(yaw,target))<.46)a.forward=1
    if(keys.sprint)a.sprint=true
    if(keys.attack)a.attack=true
    if(keys.use)a.use=true
    if(keys.block)a.block=true
    if(keys.secondary&&tick%decisions===0)a.secondary=true
    if(keys.ability&&tick%decisions===0)a.ability=true
    const x=p.x,y=p.y,z=p.z,wasClimbing=!!p.link
    b.step(a)
    if(wasClimbing||p.link)peakAttach=Math.max(peakAttach,Math.hypot(p.x-x,p.y-y,p.z-z))
    if(b.climbs>lastClimb){lastClimb=b.climbs;landingTick=b.tick;seen('landing '+lastClimb)}
    if(b.pushTotal>lastPush){lastPush=b.pushTotal;seen('repel '+lastPush)}
    if(b.renown>0)seen('first renown')
    if(b.renown>=1)seen('first point')
    if(b.feedback>.9&&/parry/i.test(b.hitText))seen('parry')
    if(p.hp<lastHP){
      if(!('first damage' in moments)){
        firstWarningLead=cueAt.has(p.source)?Math.round((b.tick-cueAt.get(p.source))*STEP*1000):0
        if(landingTick>=0)firstDamageAfterLanding=Math.round((b.tick-landingTick)*STEP*1000)
      }
      if(wasClimbing||p.link)hitsUnable++
      seen('first damage')
    }
    lastHP=p.hp
    if(b.unlocked)seen('ready')
    if(!p.alive){seen('fallen');firstLife=false}
    if(firstLife)firstLifeRenown=b.renown
    if(b.deaths&&p.alive)seen('respawn')
  }
  return {
    side,seed,firstPoint:moments['first point']??null,firstAction:moments.interact??null,firstCue:moments['threat cue']??null,
    firstHit:moments['first damage']??null,firstFall:moments.fallen??null,firstLifeRenown:Math.floor(firstLifeRenown),
    ready:moments.ready??null,climbs:b.climbs,pushes:b.pushTotal,kills:b.kills,deaths:b.deaths,
    markerSeconds:round(ticksAtMarker*STEP,1),waitingSeconds:round(waiting*STEP,1),climbingSeconds:round(climbing*STEP,1),
    firstWarningLeadMs:firstWarningLead,firstDamageAfterLandingMs:firstDamageAfterLanding,damageTicksOnLadder:hitsUnable,maxClimbStep:round(peakAttach),
    progress:Math.floor(b.renown),at:point(p),objective:b.d.objective().label,events,
  }
}
const tests=[]
for(const seed of seeds)for(const side of assault?['ash']:['ward','ash']){
  const test=trial(side,seed)
  tests.push(test)
  console.log(side,seed,'action',test.firstAction,'ready',test.ready,'progress',test.progress,'first life',test.firstLifeRenown)
}
await save(output,{length,assault,method:'90 s maximum per side at 30 Hz. Nine ticks per decision. Walk toward marker within .46 rad, use contextual ladder interaction, turn to HUD warning and guard if under .44 s. F only if offered by distance and not competing with a context prompt. No route planner, debug spawning, invulnerability, hero selection, or hidden threat list. Uses simulation markers before DOM rendering. Ends at 100 renown or 90 s. Not a timing benchmark.',tests})
