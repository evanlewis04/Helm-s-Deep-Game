/**
 * Seeded input playthrough with no time dilation in the simulation. Run from
 * Node, without a renderer. The reported wall time is CPU work, never FPS.
 * node --import tsx tools/campaign.ts ward short free soldier 137
 */
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {defaultMatch,dist,neutral,phases,STEP,type Side,type Mode,type Duration} from '../src/sim/core'
import {Replay} from '../src/sim/replay'
import {besideCourier,courierThreat} from '../src/sim/combat'
import {phaseOrder} from '../src/sim/director'
import {GATE} from '../src/sim/field'

const [side='ward',length='short',mode='chronicle',style='match',seed='137',density='1']=process.argv.slice(2)
if(!['ward','ash'].includes(side)||!['short','slice','full'].includes(length)||!['chronicle','free'].includes(mode)||!['match','soldier','idle'].includes(style))throw Error('Expected side, length, mode and controller')
const match={...defaultMatch,side:side as Side,length:length as Duration,mode:mode as Mode,seed:+seed,density:+density}
const b=new Battle(match),pad=new Replay()
const lane=new Set<number>(),crossed=new Set<number>(),riding=new Set<number>()
let mounted=false,carries=0,helped=false,gateFight=false,peak=0,everBroke=false
let previous='',prior=false
const lantern={seconds:0,near:0,threat:0,guard:0,covered:0,hp:0}
const earn=b.earn.bind(b)
b.earn=(n,t)=>{if(t==='Courier covered')lantern.covered++;earn(n,t)}
const fronts:Array<{order:string;task:string;start:number;player:string;duration:number;near:number;fighting:number;defended:number;enemy:number;acted:boolean;winner?:string}>=[]
const start=performance.now()
const rounds=match.length==='full'?2550:match.length==='short'?720:420
for(let i=0;i<rounds/STEP&&!b.d.result;i++){
  const a=style==='idle'?neutral(b.faceYaw,b.facePitch):pad.command(b)
  if(style==='soldier'){delete a.choose;a.mount=false}
  b.step(a)
  const p=b.player,d=b.d,o=d.order
  if(d.runnerLive&&d.courier){
    if(d.ignition<0){
      lantern.seconds+=STEP
      if(besideCourier(b))lantern.near+=STEP
      if(courierThreat(b))lantern.threat+=STEP
      if(p.guard>0)lantern.guard+=STEP
      lantern.hp=d.courier.hp
    }else if(d.intercept)lantern.hp=0
  }
  const now=b.phase+'-'+d.index
  if(now!==previous){
    const last=fronts.at(-1)
    if(last)last.winner=d.ledger.at(-1)?.winner
    if(!d.result)fronts.push({order:now+' '+d.objective().tag,task:o?.task??b.phase,start:+b.time.toFixed(1),player:p.role,duration:0,near:0,fighting:0,defended:0,enemy:0,acted:false})
    previous=now
  }
  const at=fronts.at(-1)!
  if(!d.result){
    at.duration+=STEP
    if(p.alive&&o&&dist(o,p)<8&&Math.abs(p.y-b.field.height(o.x,o.z))<3)at.near+=STEP
    if(d.used)at.acted=true
  }
  if(d.carried&&!prior)carries++
  prior=d.carried
  if(p.mounted)mounted=true
  if(d.held)helped=true
  if(b.field.broken)everBroke=true
  if(b.crowd.full>peak)peak=b.crowd.full
  if(i%15===0){
    let guards=0,foes=0,gateA=0,gateB=0,inRange=false
    for(const u of b.units){
      if(!u.alive)continue
      if(u.link&&u.link.value>.5)lane.add(u.link.index)
      if(u.side==='ash'&&u.y<.5&&u.z< -4&&Math.abs(u.x+13)<4.3)crossed.add(u.id)
      if(u.mounted&&u.z>37&&u.side==='ward')riding.add(u.id)
      if(u.side!==p.side&&Math.abs(u.y-p.y)<2.4&&dist(p,u)<7)inRange=true
      if(b.phase==='wall'&&dist(u,GATE)<6&&u.y>5)u.side==='ward'?gateA++:gateB++
      if(o&&dist(o,u)<7&&Math.abs(u.y-b.field.height(o.x,o.z))<2.65)u.side===p.side?guards++:foes++
      assert.ok(Number.isFinite(u.x+u.y+u.z+u.hp+u.yaw))
    }
    if(inRange)at.fighting+=.5
    if(guards)at.defended+=.5
    if(foes)at.enemy+=.5
    if(gateA&&gateB)gateFight=true
  }
}
const d=b.d
assert.ok(d.result,'The battle must finish within its backstops')
assert.deepEqual(d.visited,phaseOrder(match.length))
assert.equal(new Set(d.visited).size,d.visited.length)
assert.equal(b.player.side,match.side)
assert.ok(gateFight,'Both armies reach the gate during the wall fight')
if(style!=='match'){assert.equal(b.swaps,0);assert.ok(!mounted)}
if(mode==='chronicle'){assert.ok(everBroke&&d.fallen);assert.equal(d.held,false)}
if(length!=='slice'){
  assert.ok(d.hornAt>=0&&d.reinforced&&d.countered&&b.field.open)
  assert.ok(riding.size>0)
  if(match.mode==='chronicle')assert.equal(d.result.winner,'ward')
}
if(everBroke)assert.ok(crossed.size,'Host fighters must use the opening')
if(d.held)assert.ok(!everBroke&&d.intercept&&match.mode==='free')
const final=b.state();b.step(neutral());assert.deepEqual(final,b.state())
for(const f of fronts){
  f.duration=+f.duration.toFixed(1);f.near=+f.near.toFixed(1)
}
for(const k of ['seconds','near','threat','guard','hp'] as const)lantern[k]=+lantern[k].toFixed(2)
console.log(JSON.stringify({match,style,lantern,seconds:+b.time.toFixed(2),outcome:d.result,phases:d.visited,
  orders:d.ledger.length,score:d.score,raids:d.raids,raidTarget:d.raidTarget,peak,lanes:[...lane],gateFight,intercept:d.intercept,everBroke,crossed:crossed.size,
  grants:b.firstUnlock,swaps:b.swaps,deaths:b.deaths,climbs:b.climbs,pushes:b.pushTotal,carries,
  saved:d.saved,lost:d.lost,hornAt:d.hornAt,mounted,ridersAtFord:riding.size,kills:b.kills,
  ledger:d.ledger,measurements:fronts,cpuSeconds:+((performance.now()-start)/1000).toFixed(2)},null,2))
