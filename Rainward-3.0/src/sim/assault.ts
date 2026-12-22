import {cap,mix,smooth,sq,strideDelta,type Fighter} from './core'
import type {Battle} from './battle'
import type {Ladder} from './field'

/** The same four soldiers who bring a ladder up can be hit, join its line
 * and fight on the wall. No extra actors are created for this sequence. */
export function assignCrews(b:Battle){
 if(b.phase!=='wall'&&b.phase!=='rain')return
 const pool=b.units.filter(u=>!u.player&&u.role==='raider'&&u.company==='line')
 for(const l of b.field.ladders){
   l.readyAt=[6.6,.38,3.1,9.6,-.45][l.index]
   locateLadder(b,l)
   pool.sort((a,c)=>sq(a,l.foot)-sq(c,l.foot)||a.id-c.id)
   for(let slot=0;slot<4;slot++){
     const u=pool.shift()
     if(!u)break
     u.lane=l.index;u.crewSlot=slot;u.assault='climber';u.max=u.hp=74
     u.carrySide=slot%2?1:-1
     if(l.bearing>0)l.shouldered=true
     const {x,z}=carryPoint(l,.86*u.carrySide,station(slot))
     u.place(x,0,z,Math.PI+l.haulYaw);u.carry=l.bearing
     u.stride=u.priorStride=(l.index*.19+.27*(slot%2))%1
     if(!u.carry)u.crewSlot=-1
   }
 }
}
export function locateLadder(b:Battle,l:Ladder){
 const watch=b.phase==='rain'
 const seconds=watch?b.d.elapsed-b.d.rainTime:b.phase==='wall'?b.d.elapsed:100
 const left=l.readyAt-seconds
 l.haul=cap((left-.48)*3.03,0,20)
 l.bearing=smooth(left/.48)
 // The west crew wheels clear of the curved road. All four carriers and
 // the toe and head of the ladder share this moving coordinate frame.
 const bend=l.index===3?.014:0
 l.haulX=bend*l.haul*l.haul
 l.haulYaw=Math.atan(2*bend*l.haul)
}
function carryPoint(l:Ladder,lateral:number,along:number){
 const c=Math.cos(l.haulYaw),s=Math.sin(l.haulYaw)
 return {x:l.x+l.haulX+c*lateral+s*along,z:5+l.haul+c*along-s*lateral}
}
/** Front carriers lower the toe first. The back stays at shoulder height
 * until the remaining carriers lift the head overhead. A fallen ladder
 * being raised a second time starts flat on the ground. */
export function railAngle(l:Ladder){
 const start=l.raised===0&&l.shouldered?.201*(1-l.bearing):0
 return mix(Math.PI/2-start,-.199,smooth(l.lift))
}
export const heel=(l:Ladder)=>.094+l.bearing*(1.426+.021*Math.sin(l.haul*4.16))
export const tilt=(l:Ladder,t:number)=>l.locked?Math.sin(t*5.6+l.x)*(.003+l.pushing*.009):0
export const station=(slot:number)=>slot<2?1.26:7.14
/** Rung 8 accepts a lift from below. The last rung is within reach of
 * a defender with a fork. Use the same angles as the visible model. */
export function forkPoint(l:Ladder,time:number,lift:boolean){
 const h=.171+.425*(lift?8:21),a=railAngle(l),lean=tilt(l,time)
 return {...carryPoint(l,-h*Math.sin(lean),h*Math.cos(lean)*Math.sin(a)),y:heel(l)+h*Math.cos(lean)*Math.cos(a)}
}
export function bearLadder(u:Fighter,l:Ladder,dt:number){
 u.carry=l.bearing
 const rear=u.crewSlot>=2,rise=1-l.bearing
 const a=railAngle(l),height=heel(l)+station(u.crewSlot)*Math.cos(a)
 const {x,z}=carryPoint(l,(.86+.18*rise)*u.carrySide,station(u.crewSlot)*Math.sin(a))
 const travel=Math.hypot(z-u.z,x-u.x)
 u.x=x;u.z=z;u.yaw=Math.PI+l.haulYaw+u.carrySide*rise*Math.PI/2
 u.speed=mix(u.speed,cap(travel/dt/4.35),.55)
 u.stride=(u.stride+strideDelta(u,travel))%1
 u.actionTime+=dt
 // Rear pair release overhead. The pair at the toe support the oak until
 // it comes close to vertical, then join the queue as regular climbers.
 if(u.stun>0||l.locked||l.cooldown>0||(rear?height>1.86:l.lift>.74)){
   u.carry=0;u.crewSlot=-1;u.decision=0
 }
}
/** Reserve a rung in arrival order. The line is short and local. A player
 * who holds E can use the next safe gap without waiting for an AI decision. */
export function updateQueue(b:Battle,l:Ladder){
 const line=l.queue
 if(!l.locked){line.length=0;return}
 for(let i=line.length-1;i>=0;i--){
   const u=b.units[line[i]]
   if(!u?.alive||u.link||u.flight||u.y>2||u.stun>.15||sq(u,l.foot)>55
     ||!b.d.held&&b.phase!=='wall'&&b.phase!=='fuse')line.splice(i,1)
 }
}
export function linePosition(l:Ladder,index:number){
 return index<=0?l.foot:{x:l.x+(index%2?-.56:.56),z:5.45+Math.ceil(index/2)*1.04}
}
