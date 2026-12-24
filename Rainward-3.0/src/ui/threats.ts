import type {Battle} from '../sim/battle'
import {STEP,cap,dist,face,sq,turn,type Fighter} from '../sim/core'
import {courierThreat,inSwing} from '../sim/combat'

export interface Warning {
 from:Fighter
 angle:number
 left:number
 progress:number
 arrow:boolean
 escort:boolean
}

// The bow animation and the arrow are separate simulation objects.
// Keep a single countdown running across the release, including flight.
const bowLead=.77
// After a hit, during a dodge, or just after deployment, a new blow may be
// over before damage is possible. Leave one simulation interval of margin.
function exposed(p:Fighter,left:number,tick=STEP){
 return p.shield<=left+tick&&p.evade<=left+tick+.06
}
export function warningArc(b:Battle,u:Fighter){
 const p=b.player
 if(b.scene||!u.alive||u.side===p.side||u.action!=='swing'||u.landed||sq(p,u)>=14)return false
 if(!exposed(p,u.duration*.6-u.actionTime,u.active?STEP:.1))return false
 if(u.target===0)return Math.abs(p.y-u.y)<=2.2&&b.field.contact(p,u)
 // Once its original target slips out of reach, an enemy's swing can
 // strike the player standing in that arc. Ignore swings safely occupied.
 if(!inSwing(b,u,p))return false
 const v=b.units[u.target],left=u.duration*.6-u.actionTime
 return !v||!inSwing(b,u,v)||v.shield>left||v.evade>left+.06||v.flight?.type==='leap'
}

export function warnings(b:Battle):Warning[]{
 const p=b.player
 if(!p.alive||b.scene||b.has('dark')||p.link&&p.link.value<.70||p.flight||b.phase==='rain')return []
 const candidates:Warning[]=[]
 function add(from:Fighter,left:number,arrow:boolean,progress:number,escort=false){
   candidates.push({from,left,arrow,progress:cap(progress),escort,angle:turn(b.faceYaw,face(p,from))})
 }
 if(!b.ward&&b.d.runnerLive){
   const cover=courierThreat(b)
   if(cover)add(cover.from,cover.left,cover.arrow,cover.arrow?1-cover.left/1.65:cover.progress,true)
 }
 for(const u of b.units){
   if(!u.alive||u.side===p.side||u.landed)continue
   if(u.action==='shoot'&&u.target===0){
     const flight=cap(dist(u,p)/(u.role==='vela'?66:54),.085,1.4)
     const left=u.duration*.8-u.actionTime+flight
     if(left<=bowLead&&exposed(p,left,u.active?STEP:.1)&&b.field.sight(u,p))add(u,left,true,1-left/bowLead)
   }else if(warningArc(b,u))add(u,u.duration*.6-u.actionTime,false,u.progress/.6)
 }
 for(const s of b.shots){
   if(s.target!==p||s.source.side===p.side||sq(p,s.to)>2.15*2.15||Math.abs(s.to.y-p.y)>=3)continue
   const left=s.duration-s.time
   if(left<=bowLead&&exposed(p,left)&&b.field.sight(s.from,p))add(s.source,left,true,1-left/bowLead)
 }
 // Resolve simultaneous hits in favour of melee. Whichever will land
 // first still leads, even when another opponent is standing closer.
 candidates.sort((a,c)=>a.left-c.left||Number(a.arrow)-Number(c.arrow)||a.from.id-c.from.id)
 const selected:Warning[]=[]
 for(const cue of candidates){
   if(selected.some(old=>Math.abs(turn(old.angle,cue.angle))<.7))continue
   selected.push(cue)
   if(selected.length===3)break
 }
 return selected
}
