/**
 * Instrumented, ordinary command replay. No changes to AI or match settings.
 * node --import tsx tools/playtest/campaign.mjs [--baseline] ward short chronicle match 137 1
 * Optional styles include soldier (stay on foot), idle, no-regroup (no F)
 * and late (bank renown until dawn). Tracker counts simulation input windows.
 */
import {mod,save,round,point,pct,args} from './harness.mjs'
import assert from 'node:assert/strict'
const {Battle}=await mod('sim/battle'),{Replay}=await mod('sim/replay'),{warnings}=await mod('ui/threats')
const {STEP,defaultMatch,hero,dist,sq,neutral}=await mod('sim/core')
const {phaseOrder}=await mod('sim/director')
const [side='ward',length='short',mode='chronicle',style='match',seed='137',density='1']=args
assert.ok(['ward','ash'].includes(side)&&['slice','short','full'].includes(length)&&['chronicle','free'].includes(mode))
assert.ok(['match','soldier','idle','no-regroup','late'].includes(style))
const m={...defaultMatch,side,length,mode,seed:Number(seed),density:Number(density)}
assert.ok(m.density>=.5&&m.density<=1.8)
const b=new Battle(m),p=b.player,r=new Replay('match')
const fronts=[],findings=[],roles=new Set(),advances=[],raises=new Set(),stands=new Map()
const dawn={arrival:null,roles:[],offers:null,firstPick:null,mounted:0,fastest:0}
const totals={alive:0,closeOverlap:0,jammed:0,climbing:0,climbContacts:0,duplicateHero:0,
  nearDouble:0,regroup:0,regroupMetres:0,threatTicks:0,protected:0,damaged:0,noTell:0,tell200:0,action200:0,guard200:0,
  focusOnCorpse:0,invalidPlayer:0,invalidAI:0,maxOrdinaryStep:0,aiMobilitySamples:0,aiStuck:0,
  returns:0,nearReturns:0,onPlayer:0,repeatedSpawn:0}
const note=(why,detail={})=>{
  if(findings.length<80)findings.push({t:round(b.time,2),why,phase:b.phase,order:b.d.index,player:point(p),...detail})
}
let seen=new Map(),prior='',priorRegroup=b.respawned,jam=0,focus=0,order=null
const life=new Map(),spawns=new Map(),closeReturns=[]
const stalls=new Map()
const limit=length==='slice'?460:length==='short'?750:2900
for(let i=0;i<limit/STEP&&!b.d.result;i++){
  const stage=b.phase+'/'+b.d.index
  if(stage!==prior){
    if(order)order.outcome=b.d.ledger.at(-1)?.winner??null
    const q=b.d.objective()
    order={stage,task:b.d.order?.task??b.phase,name:q.label,start:round(b.time,1),ticks:0,near:0,doing:0,hits:0,contact:0,regroups:0,stalled:0,crowding:0,role:p.role,
      at:point(p),marker:[round(q.x),round(b.field.height(q.x,q.z)),round(q.z)],minDistance:null,kills:0,deaths:0,attacking:0,awayFighting:0,nearReturns:0}
    fronts.push(order)
    prior=stage
  }
  const a=style==='idle'?neutral(b.faceYaw,b.facePitch):r.command(b)
  if(style==='soldier'){delete a.choose;a.mount=false}
  if(style==='no-regroup')a.secondary=false
  if(style==='late'){
    if(b.phase!=='dawn')delete a.choose
    else if(b.unlocked&&b.heroes.includes('rider'))a.choose='rider'
    if(b.phase==='dawn'&&p.role==='rider'&&!p.mounted&&b.mountReady)a.mount=true
  }
  if(b.phase==='dawn'){
    if(dawn.arrival==null){
      dawn.arrival={time:round(b.time),role:p.role,renown:round(b.renown),mounted:p.mounted,roster:[...b.heroes]}
      dawn.roles=b.units.filter(u=>u!==p&&u.alive&&hero(u.role)).map(u=>({role:u.role,mounted:u.mounted,company:u.company}))
    }
    if(b.unlocked&&p.alive&&!p.link&&!p.flight)dawn.offers??=round(b.time)
    if(p.mounted&&p.alive)dawn.mounted++
  }
  const q=b.d.objective(),range=dist(p,q)
  roles.add(p.role)
  order.ticks++
  if(p.alive){
    totals.alive++
    if(p.link)totals.climbing++
    const difference=Math.abs(p.y-b.field.height(q.x,q.z))
    if(range<7&&difference<3)order.near++
    if(difference<3)order.minDistance=Math.min(order.minDistance??Infinity,round(range))
    if(a.attack){order.attacking++;if(range>10||difference>3)order.awayFighting++}
    if(a.use)order.doing++
    if(!p.flight&&!p.link&&!b.field.walkable(p.x,p.z)){
      if(!totals.invalidPlayer)note('Grounded player in an invalid cell')
      totals.invalidPlayer++
    }
  }
  const alerts=warnings(b),cues=new Set(alerts.filter(c=>!c.escort).map(c=>c.from.id))
  if(alerts.length)totals.threatTicks++
  const shots=new Set(b.shots.filter(s=>s.target===p).map(s=>s.source.id))
  const notices=new Map()
  let clone=false,nearDouble=false,overlap=false,contact=false
  for(const u of b.units){
    if(u===p)continue
    if(u.side!==side&&(shots.has(u.id)||u.alive&&!u.landed&&(u.action==='swing'||u.action==='shoot'&&u.target===0))){
      const prior=seen.get(u.id)??{}
      if(cues.has(u.id)){
        prior.start??=b.tick
        const free=!p.flight&&!p.link&&!p.stun&&p.alive
        const canGuard=free&&!b.aiming&&(p.guard>0||p.action==='idle'||p.action==='ride'||p.action==='swing'&&p.landed&&p.progress>.72)
        if(canGuard)prior.guard??=b.tick
        if(canGuard||free&&!p.mounted&&p.dash===0)prior.action??=b.tick
      }
      notices.set(u.id,prior)
    }
    const returned=life.get(u.id)===false&&u.alive
    life.set(u.id,u.alive)
    if(!u.alive)continue
    const d2=sq(p,u)
    if(returned&&u.side!==p.side&&p.alive){
      totals.returns++
      if(d2<8*8&&Math.abs(u.y-p.y)<2.2){
        totals.nearReturns++;order.nearReturns++
        if(d2<1.5*1.5)totals.onPlayer++
        const key=[round(u.x,1),round(u.z,1)].join('/')
        if((spawns.get(key)??-Infinity)>b.tick-90)totals.repeatedSpawn++
        spawns.set(key,b.tick)
        if(closeReturns.length<18)closeReturns.push({stage,at:round(b.time,1),player:point(p),unit:u.id,role:u.role,company:u.company,spawn:point(u)})
      }
    }
    if(Math.abs(p.y-u.y)<1.35&&!u.flight&&!p.flight&&!u.link&&!p.link&&p.alive){
      if(d2<.55*.55)overlap=true
      if(d2<3.1*3.1&&p.side!==u.side)contact=true
    }
    if(p.alive&&hero(p.role)&&u.role===p.role){
      clone=true
      if(d2<8*8&&Math.abs(p.y-u.y)<2.2)nearDouble=true
    }
    if(u.link)raises.add(u.link.index)
    if(i%30===0&&!u.flight&&!u.link){
      totals.aiMobilitySamples++
      if(!b.field.walkable(u.x,u.z)){
        if(!totals.invalidAI)note('Grounded AI in an invalid cell',{unit:u.id,position:point(u)})
        totals.invalidAI++
      }
      let previous=stands.get(u.id)
      if(previous&&dist(previous,u)<.12&&u.speed>.18&&u.intent.x*u.intent.x+u.intent.z*u.intent.z>.42&&u.action==='idle'&&!u.fixed){
        previous.stuck++
        if(previous.stuck>=4){
          totals.aiStuck++
          const bin=[b.phase,u.company,Math.round(u.x/3)*3,Math.round(u.z/3)*3].join('/')
          const area=stalls.get(bin)??{bin,samples:0,far:0,max:0,at:point(u),goal:[round(u.goal.x),round(u.goal.z)],id:u.id}
          area.samples++
          if(dist(u.goal,u)>4)area.far++
          area.max=Math.max(area.max,previous.stuck)
          stalls.set(bin,area)
          if(previous.stuck===4&&totals.aiStuck<4)note('AI walking against collision for four seconds',{unit:u.id,position:point(u),goal:u.goal})
        }
      }else previous={x:u.x,z:u.z,stuck:0}
      stands.set(u.id,previous)
    }
  }
  if(clone)totals.duplicateHero++
  if(nearDouble)totals.nearDouble++
  if(overlap){totals.closeOverlap++;order.crowding++}
  if(contact)order.contact++
  seen=notices
  const x=p.x,y=p.y,z=p.z,wasClimbing=!!p.link,wasFlying=!!p.flight,alive=p.alive
  const previous=b.attackAt,oldHP=p.hp,previousKills=b.kills,previousDeaths=b.deaths,swaps=b.swaps
  b.step(a)
  if(b.phase==='dawn'){
    if(b.swaps>swaps)dawn.firstPick??={time:round(b.time),role:p.role,mounted:p.mounted}
    if(p.alive&&p.mounted&&priorRegroup===b.respawned&&!wasFlying&&!p.flight)dawn.fastest=Math.max(dawn.fastest,round(Math.hypot(p.x-x,p.z-z)/STEP))
  }
  order.kills+=b.kills-previousKills;order.deaths+=b.deaths-previousDeaths
  if(b.attackAt>previous){
    if(b.protected)totals.protected++
    else if(p.hp<oldHP&&p.injury===b.time){
      totals.damaged++;order.hits++
      if(wasClimbing||p.link)totals.climbContacts++
      const info=seen.get(p.source)
      if(info?.start==null)totals.noTell++
      if(b.tick-info?.start>=6)totals.tell200++
      if(b.tick-info?.action>=6)totals.action200++
      if(b.tick-info?.guard>=6)totals.guard200++
    }
  }
  if(priorRegroup!==b.respawned&&alive&&p.alive&&a.secondary){
    const moved=Math.hypot(p.x-x,p.y-y,p.z-z)
    totals.regroup++;order.regroups++;totals.regroupMetres+=moved
    if(moved>10)advances.push({t:round(b.time,1),stage,metres:round(moved),from:[round(x),round(y),round(z)],to:point(p)})
  }else if(priorRegroup===b.respawned&&p.alive&&alive&&!wasFlying&&!p.flight&&!wasClimbing&&!p.link){
    const delta=Math.hypot(p.x-x,p.y-y,p.z-z)
    totals.maxOrdinaryStep=Math.max(totals.maxOrdinaryStep,delta)
    const trying=Math.hypot(a.forward,a.right)>.7&&!a.use&&!a.attack&&!a.block&&range>4&&!p.stun
    jam=trying&&delta<.012?jam+1:0
    if(jam>=30){
      totals.jammed++;order.stalled++
      if(jam===30&&totals.jammed<180)note('A full second walking without moving',{marker:q.tag,distance:round(range)})
    }
  }else jam=0
  priorRegroup=b.respawned
  if(p.alive&&!p.link&&!p.flight&&b.focus&&!b.focus.alive){
    focus++
    if(focus>15)totals.focusOnCorpse++
  }else focus=0
}
if(order)order.outcome=b.d.ledger.at(-1)?.winner??null
assert.ok(b.d.result,'Did not reach result')
assert.deepEqual(b.d.visited,phaseOrder(length))
const end=b.state()
b.step(neutral())
assert.deepEqual(b.state(),end)
for(const order of fronts)for(const key of ['ticks','near','doing','contact','stalled','crowding','attacking','awayFighting'])order[key]=round(order[key]*STEP,1)
for(const order of fronts){order.seconds=order.ticks;delete order.ticks}
dawn.mounted=round(dawn.mounted*STEP)
totals.maxOrdinaryStep=round(totals.maxOrdinaryStep);totals.regroupMetres=round(totals.regroupMetres)
const summary={seconds:round(b.time),visited:b.d.visited,outcome:b.d.result,roleChanges:b.swaps,heroes:[...roles],orders:b.d.ledger.length,score:b.d.score,
  earned:round(b.earned),renown:round(b.renown),
  credit:b.d.ledger.filter(o=>o.assisted&&o.winner===side).length,raids:b.d.raids,raidTarget:b.d.raidTarget,assisted:b.d.ledger.filter(o=>o.assisted).length,
  breach:b.field.broken,horn:b.d.hornAt,firstUnlock:round(b.firstUnlock,1),deaths:b.deaths,kills:b.kills,ladderLanes:[...raises],climbs:b.climbs,pushes:b.pushTotal,
  overlapPct:pct(totals.closeOverlap,totals.alive),warningPct:pct(totals.tell200,totals.damaged),actionablePct:pct(totals.action200,totals.damaged),guardPct:pct(totals.guard200,totals.damaged),
  doubleWithin8mSeconds:round(totals.nearDouble*STEP),jamSeconds:round(totals.jammed*STEP),aiStuckPct:pct(totals.aiStuck,totals.aiMobilitySamples)}
console.log({m,style,...summary,totals})
await save(['trace',side,length,mode,style,seed,density.replace('.','_')].join('-'),{
  method:'Seeded command replay on CPU. Overlap is a nearby grounded actor within .55 m horizontally and 1.35 m vertically. Cue lead counts at least six ticks between this source’s first selected warning and unprotected damage. Actionable means the warning was present while either guard or dodge appeared possible by stance and cooldown. No screen, direction, current held inputs, or human reaction assumptions. AI mobility checked every 30 ticks, frames counted when a walking actor moved under .12 m for four seconds. Findings are diagnostics, not self-proving defects.',
  match:m,style,summary,totals,dawn,findings,advances,closeReturns,fronts,
  crowdedAreas:[...stalls.values()].sort((a,b)=>b.samples-a.samples).slice(0,8)
})
if(totals.invalidPlayer||totals.invalidAI)process.exitCode=1
