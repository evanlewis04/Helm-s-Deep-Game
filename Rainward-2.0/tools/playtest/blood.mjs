/** Fixed controller comparison for the axe captain. This measures CPU play,
 * not hardware timing. Replace just the recovery rule for each trial. */
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {Battle} from '../../src/sim/battle.ts'
import {Replay} from '../../src/sim/replay.ts'
import {defaultMatch,STEP,RUSH_HEALTH} from '../../src/sim/core.ts'

const output='reports/studies/rush.json'
const full=process.argv.includes('--full'),path=full?'work/rush-long.json':output
const dataset=[]
mkdirSync('reports/studies',{recursive:true})
for(const [seed,style] of full?[[137,'match']]:[[137,'match'],[47,'match'],[137,'attack']]){
 for(const limit of full?[0,72]:[0,72,48]){
   const b=new Battle({...defaultMatch,seed,side:'ash',length:full?'full':'short',mode:'chronicle',density:1})
   const r=new Replay('match'),p=b.player,heal=b.heal.bind(b)
   const stats={seconds:0,low:0,mid:0,regen:0,aid:0,recovered:0,unused:0,blocked:0,damage:0,heroDefeats:0,died:0,lowest:288}
   const casts=[]
   let recovered=0,lastHP=0,hits=0,draining=false
   b.heal=(u,n)=>{
     if(u!==p||u.role!=='vark')return heal(u,n)
     const hp=u.hp
     heal(u,n)
     const gain=u.hp-hp
     if(draining)stats.recovered+=gain
     else if(n>1)stats.aid+=gain
     else stats.regen+=gain
     recovered+=gain
   }
   const original=b.recoverRush.bind(b)
   b.recoverRush=dealt=>{
     if(b.time>=b.rushUntil||!p.alive)return
     const n=Math.min(11,.18*dealt),hp=p.hp
     const max=limit>0?Math.min(n,Math.max(0,limit-b.rushRestored)):n
     draining=true
     if(limit===RUSH_HEALTH)original(dealt)
     else{
       b.heal(p,max)
       b.rushRestored+=p.hp-hp
     }
     draining=false
     const gain=p.hp-hp
     stats.unused+=max-gain;stats.blocked+=n-max
     hits++
     if(!casts.length||b.rushUntil!==casts.at(-1).end)casts.push({end:b.rushUntil,restore:0})
     casts.at(-1).restore+=gain
   }
   for(let i=0;i<(full?2350:680)/STEP&&!b.d.result;i++){
     const a=r.command(b)
     if(style==='attack'&&p.role==='vark')a.block=false
     lastHP=p.hp;recovered=0
     const hero=p.role==='vark'&&p.alive
     const before=b.kills
     b.step(a)
     if(!hero||p.role!=='vark')continue
     stats.seconds+=STEP;stats.heroDefeats+=b.kills-before
     if(p.hp<72)stats.low+=STEP
     if(p.hp<144)stats.mid+=STEP
     if(p.hp<=0)stats.died++
     if(p.alive)stats.lowest=Math.min(stats.lowest,p.hp)
     stats.damage+=Math.max(0,lastHP-p.hp+recovered)
   }
   assert.ok(b.d.result)
   const row={seed,style,limit,seconds:+b.time.toFixed(2),score:b.d.score,kills:b.kills,deaths:b.deaths,raids:b.d.raids,win:b.d.result.win,
     hero:Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,Math.round(v*100)/100])),
     hits,windows:casts.length,peakRestore:Math.round(Math.max(0,...casts.map(c=>c.restore)))}
   console.log(seed,style,limit,row.score,row.deaths,row.kills,row.raids,row.hero.mid,row.hero.lowest,row.hero.recovered,row.hero.damage,row.peakRestore)
   dataset.push(row)
   writeFileSync(path,JSON.stringify({description:'Fixed controller. Match uses its normal guard. Attack disables guarding only as the champion. Limit is healing available per activation. Zero is unlimited during the charge. All variants use actual damage. The 72 HP variant runs the production recovery code. mid and low are seconds below half and quarter life. Hero-only damage is estimated from the net loss plus healing actually received.',dataset},null,2)+'\n')
 }
}

