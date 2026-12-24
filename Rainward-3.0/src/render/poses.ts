import {JOINTS,pose,type Look,type Lod,type Pose} from '../art'
import {Poise} from '../art/rig'
import {cap,smooth,turn,STEP,type Fighter} from '../sim/core'

const PITCH=JOINTS*12
const {sin,cos,exp,atan2,abs,min,hypot}=Math

/** How much of the way to go this frame, at a given rate per second. Everybody
 * drawn in a frame shares the same short list of rates. */
const steps=new Float64Array(64);let stepped=-1
function toward(rate:number,dt:number){
 if(dt!==stepped){stepped=dt;steps.fill(-1)}
 const k=steps[rate]
 return k>=0?k:steps[rate]=1-exp(-dt*rate)
}
/** One soldier as he is drawn. The simulation moves in thirtieths of a second
 * and may turn him about, or change his stride, within a single step. A body
 * has weight: this keeps a short memory of its facing, direction of travel and
 * pace, and gives pose() smooth inputs between the steps. Nothing here is read
 * back by the simulation. */
export class Bearing {
 readonly poise=new Poise()
 readonly pose:Pose={time:0,stride:0,speed:0,action:'idle',progress:0,variant:0,aim:0,mounted:false}
 time=-1;look:Look='warden';x=0;y=0;z=0;yaw=0
 private spin=0;private way=0;private pace=0;private aim=0;private step=0
 private vx=0;private vz=0;private sx=0;private sz=0;private gx=0;private gz=0;private bend=0
 update(u:Fighter,time:number,a:number,scale:number){
   const x=u.px+(u.x-u.px)*a,y=u.py+(u.y-u.py)*a,z=u.pz+(u.z-u.pz)*a
   const facing=u.oldYaw+turn(u.oldYaw,u.yaw)*a
   const stride=(u.priorStride+a*((u.stride-u.priorStride+1.5)%1-.5)+1)%1
   const dt=time-this.time,p=this.pose
   const course=u.yaw+atan2(u.dx,u.dz)
   const fresh=dt<0||dt>.3||this.look!==u.look||hypot(x-this.gx,z-this.gz)>2.5
   const loose=u.mounted||!!u.link||!!u.flight||u.crewSlot>=0||!u.alive
   this.gx=x;this.gz=z;this.time=time
   if(fresh){
     this.poise.forget();this.look=u.look
     this.x=x;this.y=y;this.z=z;this.yaw=facing;this.spin=this.vx=this.vz=this.bend=0
     this.way=course;this.pace=u.speed;this.aim=u.aim;this.step=stride
     this.sx=u.speed*sin(course);this.sz=u.speed*cos(course)
   }else if(dt>0){
     // Soldiers beyond the player's reach think every third step. Without
     // this their boots and bodies advance ten times a second.
     const near=u.active||u.player
     if(near||loose||!u.alive){this.x=x;this.y=y;this.z=z;this.step=stride}
     else{
       const k=toward(15,dt)
       this.x+=(x-this.x)*k;this.y+=(y-this.y)*k;this.z+=(z-this.z)*k
       this.step=(this.step+((stride-this.step+1.5)%1-.5)*k+1)%1
     }
     if(loose){this.yaw=facing;this.spin=0}
     else{
       // A critically damped turn, never past the mark. Aiming is quicker.
       const rate=u.action==='shoot'?48:u.player?u.action==='swing'?34:25:near?20:13
       const d=turn(facing,this.yaw),e=1-toward(rate,dt),q=(this.spin+rate*d)*dt
       this.spin=(this.spin-rate*q)*e;this.yaw=facing+(d+q)*e
     }
     const turned=turn(this.way,course),k=toward(u.player?17:12,dt)
     this.way+=cap(turned*k,-16*dt,16*dt)
     // The feet gather under him when he doubles back.
     const gather=.3+.7*abs(cos(turned*.5))
     this.pace+=(u.speed*(loose?1:gather)-this.pace)*toward(loose?30:gather<.8?24:u.speed>this.pace?13:19,dt)
     this.aim+=(u.aim-this.aim)*toward(30,dt)
     this.vx=this.pace*sin(this.way);this.vz=this.pace*cos(this.way)
     const lag=toward(8,dt)
     this.sx+=(this.vx-this.sx)*lag;this.sz+=(this.vz-this.sz)*lag
     this.bend+=(u.yawRate-this.bend)*toward(22,dt)
   }
   const s=sin(this.yaw),c=cos(this.yaw),ax=this.vx-this.sx,az=this.vz-this.sz
   const free=!u.link&&!u.flight&&u.alive&&u.crewSlot<0&&!fresh
   p.time=time+u.id*.231;p.style=u.id;p.travel=this.way-this.yaw;p.stride=this.step;p.speed=this.pace
   p.push=free?cap(ax*s+az*c,-1,1):0;p.slip=free?cap(ax*c-az*s,-1,1):0
   p.evade=u.evade>0?min(1,(u.evade+(1-a)*STEP)/.32):0
   p.action=u.action;p.progress=u.duration&&u.active?cap((u.actionTime-(1-a)*STEP)/u.duration):u.progress
   p.variant=u.variant;p.aim=this.aim;p.mounted=u.mounted;p.bow=u.bow||u.company==='bow'
   p.slideDraw=u.flight?.draw;p.hops=(u.flight?.points.length??2)-1
   p.heading=this.yaw;p.turn=this.bend;p.riposte=u.riposte;p.heavy=u.heavy;p.fell=u.action==='fall'&&!u.mounted?u.variant&3:0;p.rush=u.flight?.type==='rush';p.hitSide=u.hitSide
   p.carry=u.carry;p.carrySide=u.carrySide;p.charge=u.charge;p.scale=scale
   p.ladderY=u.link&&u.approach===0?y:undefined;p.over=u.link?smooth((u.link.value-.815)/.185):0
   p.slopeX=p.slopeZ=0;p.rail=p.fork=undefined
   p.poise=this.poise
   return this
 }
}
/** One per actor number, reused for every man who takes that number's place. */
export class Bearings {
 private men:Bearing[]=[]
 reset(){this.men.length=0}
 of(u:Fighter,time:number,alpha:number,scale:number){
   return (this.men[u.id]??=new Bearing()).update(u,time,alpha,scale)
 }
}

/** Everybody within 20 metres is solved on every frame, and on every second
 * frame out to 30, where the old 16 and 24 a second could be seen to step.
 * Further off the joint palettes are sampled at a lower rate still. Body translation, direction,
 * coverage, combat and hit detection are independent of this class.
 * A rider and horse must use the same sample or the rider floats. */
export function poseRate(f:Fighter,lod:Lod,d:number,high:boolean){
 if(lod===0||d<20||f.player||f.elite||f.link||f.flight||f.crewSlot>=0||f.carry>0||f.target===0)return 0
 const fast=f.mounted||f.action==='swing'||f.action==='hit'||f.action==='shoot'
 if(lod===1||d<30)return 30
 return d>48&&!fast?12:fast||high?24:16
}
interface Sample {
 data:Float32Array
 frame:number
 hz:number
 look:Look
 action:Pose['action']
 variant:number
 heavy:boolean
 born:number
 bow:boolean
 mounted:boolean
}
export class Poses{
 private cache:Sample[]=[]
 enabled=true
 solved=0
 reused=0
 reset(newMatch=false){
   this.solved=this.reused=0
   if(newMatch)this.cache.length=0
 }
 write(u:Fighter,p:Pose,lod:Lod,d:number,high:boolean,time:number,data:Float32Array,row:number){
   const hz=this.enabled?poseRate(u,lod,d,high):0,off=row*PITCH,look=u.look
   if(!hz){
     this.solved+=p.mounted?2:1
     pose(look,p,data,off)
     if(p.mounted)pose('horse',p,data,off+PITCH)
     const last=this.cache[u.id]
     if(last)last.hz=0
     return
   }
   // Past thirty metres a change of action reads as one, blended or not.
   if(d>30)p.poise=undefined
   // Different actors refresh on different frames, even in formation.
   const frame=Math.floor(time*hz+(u.id*59%101)/101)
   const lines=p.mounted?2:1
   let slot=this.cache[u.id]
   if(!slot||slot.mounted!==p.mounted){
     slot=this.cache[u.id]={data:new Float32Array(PITCH*lines),hz:0,frame:-1,look,
       action:p.action,variant:p.variant,heavy:!!p.heavy,born:0,mounted:p.mounted,bow:!!p.bow}
   }
   if(slot.hz!==hz||slot.frame!==frame||slot.look!==look||slot.action!==p.action||
      slot.variant!==p.variant||slot.heavy!==!!p.heavy||slot.bow!==!!p.bow||u.timeAlive<slot.born){
     slot.hz=hz;slot.frame=frame;slot.look=look;slot.action=p.action
     slot.variant=p.variant;slot.heavy=!!p.heavy;slot.bow=!!p.bow;slot.born=u.timeAlive
     this.solved+=lines
     pose(look,p,slot.data)
     if(p.mounted)pose('horse',p,slot.data,PITCH)
   }else this.reused+=lines
   data.set(slot.data,off)
 }
}
