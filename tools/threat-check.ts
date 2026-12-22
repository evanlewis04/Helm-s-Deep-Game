/** Count simulated cue opportunities in the crowded breach.
 * This is an instrumented input replay, independent of DOM paint timing.
 * Usage from Rainward: node --import tsx tools/threat-check.ts
 */
import {Battle} from '../src/sim/battle'
import {face,sq,turn,defaultMatch,type Side} from '../src/sim/core'
import {Replay} from '../src/sim/replay'
import {warnings} from '../src/ui/threats'
import {setTimeout as pause} from 'node:timers/promises'
import assert from 'node:assert/strict'

function former(b:Battle) {
 const p=b.player,seen:number[]=[],ids:number[]=[]
 if(!p.alive||p.link||p.flight)return ids
 const attacks=b.units.filter(u=>u.alive&&u.side!==p.side&&u.action==='swing'&&u.target===0&&!u.landed&&sq(p,u)<14&&b.field.contact(p,u))
 attacks.sort((a,c)=>(a.duration*.6-a.actionTime)-(c.duration*.6-c.actionTime)+.02*(sq(p,a)-sq(p,c)))
 for(const attacker of attacks){
   const a=turn(b.faceYaw,face(p,attacker))
   if(seen.some(old=>Math.abs(turn(old,a))<.7))continue
   seen.push(a);ids.push(attacker.id)
   if(seen.length===3)break
 }
 return ids
}
interface Seen {before:number|null;after:number|null}
function hits(){
 return {all:0,melee:0,arrows:0,other:0,before:0,after:0,before200:0,after200:0,arrow200:0,melee200:0}
}
async function trial(side:Side,seed:number,density:number){
 const b=new Battle({...defaultMatch,side,seed,density},'breach')
 b.stress=true
 const replay=new Replay('stress'),p=b.player
 const stats=hits(),times:number[]=[]
 let tracked=new Map<number,Seen>(),maxShown=0,events=0,multi=0,busy=0
 for(let i=0;i<48*30;i++){
   if(process.env.QUIET_MS&&i%45===0)await pause(Math.min(500,Number(process.env.QUIET_MS)))
   const earlier=former(b),now=warnings(b)
   maxShown=Math.max(maxShown,now.length)
   if(now.length)busy++
   if(now.length>1)multi++
   assert.ok(now.length<=3)
   for(let j=0;j<now.length;j++){
     const cue=now[j]
     assert.ok(cue.progress>=0&&cue.progress<=1&&Number.isFinite(cue.left))
     for(const other of now.slice(j+1))assert.ok(Math.abs(turn(cue.angle,other.angle))>=.7)
   }
   const incoming=new Set(b.shots.filter(s=>s.target===p).map(s=>s.source.id))
   const direct=new Set<number>()
   const next=new Map<number,Seen>()
   // Retain the first selected tick for this individual windup and
   // its arrow. Stop tracking after contact or an interrupted attack.
   for(const u of b.units){
     const pending=u.alive&&!u.landed&&(u.action==='swing'||u.action==='shoot'&&u.target===0)
     if(u.side===p.side||!pending&&!incoming.has(u.id))continue
     if(pending&&u.action==='swing'&&u.target===0)direct.add(u.id)
     const old=tracked.get(u.id)
     next.set(u.id,{
       before:old?.before??(earlier.includes(u.id)?i:null),
       after:old?.after??(now.some(c=>c.from===u)?i:null)
     })
   }
   tracked=next
   const old=b.attackAt
   b.step(replay.command(b))
   if(b.attackAt<=old||b.protected||p.injury!==b.time)continue
   const source=p.source
   const arrow=incoming.has(source)
   const type=arrow?'arrows':direct.has(source)?'melee':'other'
   stats.all++;stats[type]++
   const record=tracked.get(source)
   const lead=(tick?:number|null)=>tick==null?0:i+1-tick
   const before=lead(record?.before),after=lead(record?.after)
   if(before>0)stats.before++
   if(before>=6)stats.before200++
   if(after>0){stats.after++;times.push(after)}
   if(after>=6){
     stats.after200++
     if(arrow)stats.arrow200++
     else if(type==='melee')stats.melee200++
   }
   if(++events>800)throw Error('Check duplicate hits')
 }
 const median=times.toSorted((a,c)=>a-c)[Math.floor(times.length/2)]
 return {side,seed,density,ticks:b.tick,stats,medianLeadMs:median?Math.round(1000*median/30):0,
   maxShown,ticksWithCue:busy,ticksWithMultiple:multi,deaths:b.deaths,kills:b.kills,role:p.role}
}
const trials=[]
for(const density of [1,1.8])for(const seed of [137,7,42])for(const side of ['ward','ash'] as const){
 trials.push(await trial(side,seed,density))
}
function sum(group:typeof trials){
 const sums=hits()
 for(const row of group)for(const key of Object.keys(sums) as (keyof typeof sums)[])sums[key]+=row.stats[key]
 return sums
}
const guard=sum(trials.filter(t=>t.side==='ward')),ash=sum(trials.filter(t=>t.side==='ash'))
const total=sum(trials)
assert.ok(total.after200>=total.before200&&total.arrow200>0)
console.log(JSON.stringify({
 method:'48s direct breach starts at 30 simulation steps per second. One stress controller. For unblocked damage from an opponent, count whether that same attacker was selected in the HUD at least once before contact, and at least six ticks before contact (200 ms). The earlier selector only warned about direct swings. Movement may still dodge a warned strike. Other includes swings aimed at allies. These counts ignore same-angle warnings from other attackers and do not measure display timing, perception or response.',
 guard,ash,total,trials
},null,2))

