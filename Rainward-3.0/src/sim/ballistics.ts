import {cap,dist,hero,mix,type Fighter,type Vec} from './core'
import {obstruction,type Field} from './field'
import {pose,sizes} from '../art/motion'
import {JOINTS} from '../art/types'
import {TROLL} from './muster'

export interface Arrow {
 from:Vec;to:Vec;time:number;duration:number;source:Fighter;target:Fighter|null
 damage:number;magic:boolean;high:boolean;precision?:boolean
 /** Bodies it can still pass through, those it already has, and fire. */
 pierce?:number;passed?:Set<number>;burn?:number
}
export type StrikeSurface='shield'|'flesh'|'stone'|'timber'|'earth'
export interface Contact extends Vec {u?:Fighter;surface:StrikeSurface;head:boolean}
export const boss=(u:Fighter)=>hero(u.role)||u.look==='troll'||u.company==='ione'
export const eyeLevel=(u:Fighter)=>u.mounted?2.62:u.look==='tor'?1.42:u.look==='rusk'?1.401:u.look==='goblin'?1.3:u.look==='bowman'?1.52:u.look==='mauler'?1.9:u.look==='gorv'?1.82:u.look==='troll'?1.62:u.side==='ash'?1.74:1.66
/** Where a level thrust or an unaimed arrow lands. */
export const breast=(u:Fighter)=>u.mounted?2:u.look==='troll'?2.15:u.look==='goblin'?.9:1.1
export const stature=(u:Fighter)=>u.look==='troll'?TROLL:u.player||u.mounted||u.crewSlot>=0||u.link?1:.949+(u.id*31%50)*.002

// Release fixes the endpoint. Estimate the lead from the current gait without
// homing or bending the flight after somebody changes direction.
export function lead(from:Vec,u:Fighter,high:boolean){
 const y=u.y+(high?eyeLevel(u)*stature(u):breast(u))
 const speed=u.fixed||u.guard||u.stun?0:u.speed*(u.mounted?9:4.35)
 const k=speed/Math.max(.32,Math.hypot(u.intent.x,u.intent.z))
 const vx=u.intent.x*k,vz=u.intent.z*k
 const t=cap(dist(from,u)/54,.085,1.4)
 const time=cap(Math.hypot(u.x+t*vx-from.x,u.z+t*vz-from.z)/54,.085,1.4)
 return {x:u.x+vx*time,y,z:u.z+vz*time}
}
/** One trajectory for the renderer, geometry and body tests. */
export function shaftAt(s:Arrow,t:number):Vec{
 const arc=s.source.player&&!s.magic?5.3*s.duration*s.duration*t*(1-t):
   Math.sin(t*Math.PI)*Math.min(s.duration*3.5,3)
 return {x:mix(s.from.x,s.to.x,t),y:mix(s.from.y,s.to.y,t)+arc,z:mix(s.from.z,s.to.z,t)}
}
const joint=new Float32Array(JOINTS*12)
const X=16*12
/** Sample the nock at the last fully drawn pose, just before the string
 * recoils. Keep the launch independent of the display frame and actor LOD.
 * This also accounts for the differing heights of the bowmaster, gate
 * knight and horse, plus the bow's cant during a shield slide. */
export function playerNock(u:Fighter,time:number):Vec{
 const sliding=u.flight?.type==='slide',yaw=u.yaw,sn=Math.sin(yaw),cs=Math.cos(yaw)
 pose(u.look,{
   time,style:u.id,travel:Math.atan2(u.dx,u.dz),stride:u.stride,speed:u.speed,action:sliding?'slide':'shoot',
   progress:sliding?u.progress:.798,slideDraw:sliding?.798:0,variant:u.variant,aim:u.aim,mounted:u.mounted,
   bow:true,heading:yaw,turn:u.yawRate,hitSide:u.hitSide
 },joint)
 const j=19*12,x=joint[j+3],z=joint[j+11]
 return {x:u.x+cs*x+sn*z,y:u.y+joint[j+7],z:u.z+cs*z-sn*x}
}
/** Intersect the swept segment with joint 16 in its own coordinates. The
 * outline follows the model's heater, buckler or notched tower shield.
 * Pike bracing and an armour buff never create a disc in empty air. */
export function shieldContact(u:Fighter,a:Vec,b:Vec,time:number){
 const tower=u.look==='raider',heater=u.look==='warden'
 if(!tower&&!heater&&u.look!=='serin'&&u.look!=='rider'||u.carry>0||u.crewSlot>=0)return Infinity
 const scale=stature(u)
 pose(u.look,{
   time:time+u.id*.231,style:u.id,travel:Math.atan2(u.dx,u.dz),stride:u.stride,
   speed:u.speed,action:u.guard>0?'block':u.action,progress:u.progress,variant:u.variant,aim:u.aim,
   mounted:u.mounted,bow:u.bow||u.company==='bow',heading:u.yaw,turn:u.yawRate,hitSide:u.hitSide,scale
 },joint)
 const sn=Math.sin(u.yaw),cs=Math.cos(u.yaw)
 const local=(p:Vec)=>{
   const x=((p.x-u.x)*cs-(p.z-u.z)*sn)/scale-joint[X+3]
   const z=((p.x-u.x)*sn+(p.z-u.z)*cs)/scale-joint[X+11]
   const y=(p.y-u.y)/scale-joint[X+7]
   const inv=(i:number)=>{
     const rx=joint[X+i],ry=joint[X+i+4],rz=joint[X+i+8]
     return (x*rx+y*ry+z*rz)/Math.max(.0001,rx*rx+ry*ry+rz*rz)
   }
   return {x:inv(0),y:inv(1),z:inv(2)}
 }
 const p=local(a),q=local(b)
 if(Math.abs(p.z-q.z)<.00001)return Infinity
 const t=(p.z-(tower?.132:.127))/(p.z-q.z)
 if(t<0||t>1)return Infinity
 const x=Math.abs(mix(p.x,q.x,t)),y=mix(p.y,q.y,t)
 if(tower){
   const width=.33-.09*Math.max(0,-y-.13)
   if(x>width||y<-.535+x*.55||y>.438-.124*Math.max(0,1-Math.abs(x-.145)/.11))return Infinity
 }else if(heater){
   const width=.326*(1-.41*Math.max(0,-y/.42)**1.35)
   if((x/width)**2+(y/(y<0?.44:.29))**2>1)return Infinity
 }else if(x*x+y*y>.29**2)return Infinity
 return t
}
function body(u:Fighter,a:Vec,b:Vec){
 // A vertical cylinder clipped to the fighter's actual floor and head.
 const k=stature(u),r=k*(u.look==='troll'?.44:u.look==='mauler'||u.look==='gorv'?.41:u.look==='goblin'?.27:u.look==='raider'?.36:u.look==='climber'?.286:.317)
 const dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y
 const x=a.x-u.x,z=a.z-u.z,y=a.y-u.y
 const h=(u.mounted?2.83:Math.max(eyeLevel(u)+.19,1.82*sizes[u.look]))*k
 const foot=u.mounted?1.08:.065
 const A=dx*dx+dz*dz,B=x*dx+z*dz,C=x*x+z*z-r*r
 const disc=B*B-A*C
 if(disc<0||A<.000001&&C>0)return Infinity
 let near=A<.000001?0:Math.max(0,(-B-Math.sqrt(disc))/A)
 let far=A<.000001?1:Math.min(1,(-B+Math.sqrt(disc))/A)
 if(Math.abs(dy)<.000001){if(y<foot||y>h)return Infinity}
 else {
   const l=(foot-y)/dy,m=(h-y)/dy
   near=Math.max(near,Math.min(l,m));far=Math.min(far,Math.max(l,m))
 }
 return near<=far?near:Infinity
}
/** The first physical contact wins, including a different enemy or shield
 * crossing the line. Only player arrows run this extra sweep. */
export function traceBow(s:Arrow,units:Fighter[],field:Field,time:number,from:number,to:number):Contact|null{
 const n=Math.max(1,Math.ceil((to-from)*s.duration*30))
 let a=shaftAt(s,from)
 for(let part=1;part<=n;part++){
   const b=shaftAt(s,mix(from,to,part/n))
   let first=Infinity,who:Fighter|undefined,kind:StrikeSurface='flesh'
   const steps=Math.max(1,Math.ceil(dist(a,b)/.14))
   for(let j=1;j<=steps;j++){
     const t=j/steps,x=mix(a.x,b.x,t),y=mix(a.y,b.y,t),z=mix(a.z,b.z,t)
     if(obstruction(x,z,field.broken,field.open)>y){
       first=t
       kind=!field.open&&x< -24.5&&x> -32&&z>-1.1&&z<3?'timber':
         field.height(x,z)<.01&&y<.12&&z>3?'earth':'stone'
       break
     }
   }
   const minX=Math.min(a.x,b.x)-1.22,maxX=Math.max(a.x,b.x)+1.22
   const minZ=Math.min(a.z,b.z)-1.22,maxZ=Math.max(a.z,b.z)+1.22
   for(const u of units){
     if(!u.alive||u.side===s.source.side||s.passed?.has(u.id)||u.x<minX||u.x>maxX||u.z<minZ||u.z>maxZ||
       u.y>Math.max(a.y,b.y)||u.y+3.3<Math.min(a.y,b.y))continue
     const t=body(u,a,b)
     if(t<first){first=t;who=u;kind='flesh'}
     const board=shieldContact(u,a,b,time)
     if(board<first){first=board;who=u;kind='shield'}
   }
   if(first<=1){
     const y=mix(a.y,b.y,first)
     return {x:mix(a.x,b.x,first),y,z:mix(a.z,b.z,first),surface:kind,u:who,
       head:!!who&&kind==='flesh'&&y-who.y>(eyeLevel(who)-.17)*stature(who)}
   }
   a=b
 }
 return null
}
