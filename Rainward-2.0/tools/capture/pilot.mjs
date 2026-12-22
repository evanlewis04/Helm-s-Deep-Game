/** Generate a normal input stream from the 30 Hz simulation. The capture
 * plays these commands unchanged through the production build twice.
 * node --import tsx tools/capture/pilot.mjs [work/gameplay]
 */
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import shots from './shots.cjs'
import {Battle} from '../../src/sim/battle.ts'
import {cap,face,neutral,turn,dist,sq,at,defaultMatch} from '../../src/sim/core.ts'
import {bestMelee} from '../../src/sim/combat.ts'
import {warnings} from '../../src/ui/threats.ts'
const [take]=shots,folder=process.argv[2]||'work/gameplay'
const phase=process.argv[3]||take.phase,pick=process.argv[4]||take.pick,seed=+(process.argv[5]||take.seed)
const b=new Battle({...defaultMatch,seed},phase,take.role)
const p=b.player,commands=[],events=[],history=[]
let velocity=0,previous=0,previousFlash=0,previousOrder=-1,previousRepel=-1,lastStrike=-3
let turns=0,furthest=0,blocked=0,glance=0,rest=0,longest=0,next=-1,repelAt=-1,picker=-1
let intended=null,archery=null
const round=n=>+n.toFixed(2)
const track=(x,pitch,out)=>{
  // Smooth thumbstick tracking with a limited acceleration. Leave the
  // weapon and the target slightly right of the head on the shoulder view.
  const gain=.117
  const delta=turn(b.faceYaw,x)
  velocity+=cap(cap(delta*gain,-.079,.079)-velocity,-.0081,.0081)
  if(velocity*delta<0&&Math.abs(delta)<.18)velocity*=.69
  if(Math.abs(delta)<.03)velocity*=.74
  out.yaw=b.faceYaw+velocity
  out.pitch=b.facePitch+cap((pitch-b.facePitch)*.123,-.021,.021)
  if(Math.abs(velocity)>.062)turns++
  furthest=Math.max(furthest,Math.abs(velocity))
}
const move=(pt,out,stop,run=false)=>{
  const d=dist(p,pt)
  if(d<stop)return
  const a=face(p,pt)-out.yaw
  // Eight ordinary directions, allowing a short final step.
  out.forward=Math.round(Math.cos(a)*1.18)
  out.right=Math.round(Math.sin(a)*1.18)
  out.sprint=!!run&&d>3.4
}
function pilot(){
  const t=b.time,q=b.d.objective(),o=b.d.order,a=neutral(b.faceYaw,b.facePitch)
  if(!p.alive)return a
  if(b.phase==='rain'){
    track(.16+.37*Math.sin(t*.55),.135+.16*Math.cos(t*.68),a)
    if(t>1.2&&t<4)move(at(-26.8,-.66),a,.32)
    return a
  }
  assert.equal(b.phase,'wall')
  const span=dist(p,q)
  if(previousOrder!==b.d.index){previousOrder=b.d.index;repelAt=-1;next=t+.85;intended=null}
  if(previousRepel!==b.pushTotal){previousRepel=b.pushTotal;glance=t+.8;repelAt=t+9.5}
  const l=b.field.ladders[o.lane]
  const flank=b.field.ladders[4]
  const threat=warnings(b)[0]
  // Take the first main hook, cover the exposed right flank, then
  // move to the next marked landing before it is lost.
  const hurry=span>8
  const other=o.lane===1&&l.cooldown>1.85&&flank.locked&&t>glance
  const hook=other?flank:l
  const loc=at(hook.x-.44,-.56),range=dist(p,loc)
  const push=b.usePrompt.includes('Push ladder')
  const use=push&&hook.locked&&sq(p,hook.top)<8.23&&t>next&&(other||t>=repelAt)&&!hurry
  const enemy=bestMelee(b,p,b.faceYaw,5.8,2.3)
  const danger=threat&&!threat.arrow&&threat.left<.42
  const foe=danger?threat.from:enemy
  const urgent=foe&&sq(p,foe)<7.2
  // The next wave takes several seconds to raise a fallen ladder. Use
  // those gaps to move to a firing point and cover the adjacent landing.
  const canShoot=p.role==='serin'&&!hurry&&!foe&&l.cooldown>1.9&&span<4.6
  const post=at(l.x+(l.x<-20?1.19:-1.31),1.43)
  if(canShoot&&dist(p,post)>.36){
    track(face(p,at(l.x+(l.x<-20?4:-4),8)),.246,a)
    move(post,a,.35)
    return a
  }
  if(canShoot){
    if(!archery?.alive||!b.field.sight(p,archery)||dist(p,archery)>32){
      const bias=u=>Math.abs(dist(p,u)-16)+Math.abs(turn(b.faceYaw,face(p,u)))*13
      archery=b.units.filter(u=>u.alive&&u.side==='ash'&&u.z>9.4&&u.z<37&&dist(p,u)<32&&b.field.sight(p,u))
        .sort((a,b)=>bias(a)-bias(b))[0]
    }
    const target=archery||at(l.x+(l.x<-20?8:-8),19)
    const d=dist(p,target),dir=face(p,target)-Math.asin(.57/d)
    const pitch=Math.atan2(p.y+.39-(target.y||0),d)
    track(dir,pitch,a)
    if(!p.bow)a.bow=true
    else a.attack=!!archery&&Math.abs(turn(a.yaw,dir))<.038&&Math.abs(a.pitch-pitch)<.058
    return a
  }
  if(p.bow){a.bow=true;archery=null;return a}
  if(!intended?.alive||intended.link||sq(p,intended)>21||t>=lastStrike+.72||danger)intended=foe
  if(hurry||span>5&&Math.abs(q.x-p.x)>4.95){
    const path=at(q.x-.28,-.88)
    track(face(p,path)-.06,.13,a)
    move(path,a,.38,true)
  }else if(use&&(!urgent||b.useAmount>.04||b.pushTotal===0)){
    track(face(p,hook.top)-.115,.342,a)
    a.use=true
  }else if(intended){
    const v=intended,d=dist(p,v),dir=face(p,v),onRung=v.link&&v.link.value<.95
    const reach=p.kit.range
    track(dir-.125,.137+.046*Math.cos(t*1.14)+(onRung?.085:0),a)
    const angle=Math.abs(turn(a.yaw,dir))
    const block=danger&&threat.left<.238&&angle<1.45&&p.counter<=0
    if(block){a.block=true;blocked++}
    else if(!onRung&&angle<.96&&d<reach+.18){
      a.attack=true
      if(p.cd<=.04&&p.action!=='swing')lastStrike=t
      if(p.cool<=0&&p.counter<=0&&p.action==='idle'&&(d<2.8||p.role==='serin'))a.ability=true
    }
    if(!onRung&&angle<1.53&&d>reach*.69&&sq(q,v)<49)move(at(v.x,Math.min(v.z,.85)),a,reach*.59)
    if(d<1.18&&p.z> -2.3&&angle<1.23&&!a.block)a.forward=-1
  }else if(t<glance&&b.pushTotal>0){
    track(.26,.444,a)
  }else{
    const look=at(hook.x+.26,2.8)
    const pitch=hook.locked?.24:.322
    track(face(p,look)-.115+.12*Math.sin(t*1.75),pitch+.057*Math.sin(t*.91),a)
    if(range>.4)move(loc,a,.4)
    if(threat?.arrow&&Math.abs(threat.angle)<1.45&&threat.left<.29)a.block=true
    if(push&&hook.locked&&t>next&&range<.93)a.use=true
  }
  return a
}
for(let j=0;j<take.frames;j++){
 if(picker===-1&&b.unlocked&&!p.flight&&!p.link&&b.time-b.firstUnlock>.8&&pick!=='none'){
   picker=j;events.push([j,'H',round(b.time)])
 }
 if(picker>=0&&j-picker<60){commands.push(null);continue}
 if(picker>=0&&j-picker===60){assert.ok(b.select(pick));events.push([j,'select',p.kit.name])}
 const out=pilot()
 b.step(out);commands.push(out)
 if(b.feedback>previousFlash&&b.hitText)events.push([j,b.hitText,round(p.hp),b.kills])
 previousFlash=b.feedback
 if(b.pushTotal>previous){events.push([j,'repel',b.pushTotal]);previous=b.pushTotal}
 if(!out.attack&&!out.use&&!out.block&&!out.ability&&!out.right&&!out.forward)rest++
 else rest=0
 longest=Math.max(longest,rest)
 if(j%30===0){
   const row=[j/30,p.kit.name,round(p.x),round(p.z),round(b.faceYaw),round(b.facePitch),p.action,p.hp.toFixed(0),b.kills,Math.floor(b.renown),b.pushTotal,b.d.index+1,b.usePrompt]
   history.push(row);if(process.env.SHOW_PATH)console.log(row.join(' '))
 }
}
const summary={seed,phase,pick,picker,seconds:b.time,frames:commands.length,maxIdle:round(longest/30),maxYawRate:round(furthest*30),quickTurnsPct:round(turns*100/commands.length),parries:events.filter(e=>e[1]==='Parry').length,blocked,kills:b.kills,repels:b.pushTotal,deaths:b.deaths,orders:b.d.ledger.length,end:[p.role,round(p.hp),round(p.x),round(p.z)]}
const dest=join(folder,'raw',take.key)
mkdirSync(dest,{recursive:true})
writeFileSync(join(dest,'input.json'),JSON.stringify({summary,events,history,commands}))
console.log(summary)

