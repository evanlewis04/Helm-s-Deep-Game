import {JOINTS,pose,type Look,type Lod,type Pose} from '../art'
import type {Fighter} from '../sim/core'

const PITCH=JOINTS*12

/** Only joint palettes are sampled at a reduced rate. Body translation,
 * direction, coverage, combat and hit detection are independent of this class.
 * A rider and horse must use the same sample or the rider floats. */
export function poseRate(f:Fighter,lod:Lod,d:number,high:boolean){
 if(lod===0||d<13||f.player||f.elite||f.link||f.flight||f.crewSlot>=0||f.carry>0||f.target===0)return 0
 const fast=f.mounted||f.action==='swing'||f.action==='hit'||f.action==='shoot'
 if(lod===1)return fast||d<19||high?30:24
 return d>48&&!fast?12:fast||high?24:16
}
interface Sample {
 data:Float32Array
 frame:number
 hz:number
 look:Look
 action:Pose['action']
 variant:number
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
   // Different actors refresh on different frames, even in formation.
   const frame=Math.floor(time*hz+(u.id*59%101)/101)
   const lines=p.mounted?2:1
   let slot=this.cache[u.id]
   if(!slot||slot.mounted!==p.mounted){
     slot=this.cache[u.id]={data:new Float32Array(PITCH*lines),hz:0,frame:-1,look,
       action:p.action,variant:p.variant,born:0,mounted:p.mounted,bow:!!p.bow}
   }
   if(slot.hz!==hz||slot.frame!==frame||slot.look!==look||slot.action!==p.action||
      slot.variant!==p.variant||slot.bow!==!!p.bow||u.timeAlive<slot.born){
     slot.hz=hz;slot.frame=frame;slot.look=look;slot.action=p.action
     slot.variant=p.variant;slot.bow=!!p.bow;slot.born=u.timeAlive
     this.solved+=lines
     pose(look,p,slot.data)
     if(p.mounted)pose('horse',p,slot.data,PITCH)
   }else this.reused+=lines
   data.set(slot.data,off)
 }
}
