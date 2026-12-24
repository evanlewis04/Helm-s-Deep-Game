import {cap,sq,type Fighter,type Role,type Assault,type Side,type Vec} from './core'
import type {Battle} from './battle'

/** What a fight leaves on the ground. The battle keeps the list, so that a
 * night put away in the middle comes back with its dead. Nothing in the battle
 * reads it: nobody trips over a body and no path goes round one. */
export interface Body extends Vec {
 role:Role;assault:Assault;side:Side;id:number;yaw:number;variant:number;guise:number;player:boolean;mounted:boolean;slung:boolean
 /** When he lay still, and since when he is being cleared away, or -1. */
 t:number;gone:number;hitSide:number
}
/** A spent arrow, from its head to its feathers. */
export interface Shaft extends Vec {dx:number;dy:number;dz:number;t:number}
/** Burnt ground: how wide, and when the fire went out. */
export interface Scorch extends Vec {r:number;t:number}
/** How long a man takes to come to rest, and to be gone once his time is up. */
export const SETTLED=2.2,CLEARING=3.5
export const BODIES=96,SHAFTS=140,SCORCHES=48
/** More than this in one heap would bury whoever fights on it. */
const HEAP=3

export class Aftermath{
 readonly bodies:Body[]=[];readonly shafts:Shaft[]=[];readonly scorches:Scorch[]=[]
 constructor(private b:Battle){}
 /** Called for each man lying down, with how long he had lain a tick ago. */
 rest(u:Fighter,before:number){
   // The player is watched to the end. Anybody else is a body once he lies still.
   const still=u.player?u.respawn:Math.min(SETTLED,u.respawn)
   if(before>=still||u.dead<still||u.action!=='fall'||u.away>0)return
   const b=this.b,y=b.field.height(u.x,u.z)
   // Whoever fell from a ladder or a wall lies at the foot of it by now.
   const a:Body={x:u.x,y:Math.abs(y-u.y)<3?u.y:y,z:u.z,role:u.role,assault:u.assault,side:u.side,id:u.id,yaw:u.yaw,variant:u.variant,guise:u.guise,player:u.player,
     mounted:u.mounted,slung:u.slung,hitSide:u.hitSide,t:b.time,gone:-1}
   const here=this.bodies.filter(v=>v.gone<0&&sq(v,a)<1.7&&Math.abs(v.y-a.y)<1)
   if(here.length&&here.reduce((n,v)=>n+(v.mounted?2:1),a.mounted?2:1)>HEAP)here[0].gone=b.time
   this.bodies.push(a)
   const lying=this.bodies.filter(v=>v.gone<0)
   if(lying.length>BODIES)lying[0].gone=b.time
 }
 /** An arrow that struck stone, timber or earth stays in it. */
 stick(at:Vec,from:Vec){
   const x=at.x-from.x,y=at.y-from.y,z=at.z-from.z,n=.66/(Math.hypot(x,y,z)||1)
   this.shafts.push({x:at.x,y:at.y,z:at.z,dx:-x*n,dy:-y*n,dz:-z*n,t:this.b.time})
   if(this.shafts.length>SHAFTS)this.shafts.shift()
 }
 burn(at:Vec,r:number){
   const near=this.scorches.find(s=>sq(s,at)<r*r*.3&&Math.abs(s.y-at.y)<1)
   if(near){near.r=Math.max(near.r,r);return}
   this.scorches.push({x:at.x,y:at.y,z:at.z,r,t:this.b.time})
   if(this.scorches.length>SCORCHES)this.scorches.shift()
 }
 /** The ground itself has gone: a blown wall takes what lay on it. */
 shift(){
   const f=this.b.field,sound=(v:Vec)=>Math.abs(f.height(v.x,v.z)-v.y)<1.2
   for(const v of this.bodies)if(!sound(v)){v.gone=this.b.time-CLEARING;v.y=f.height(v.x,v.z)}
   for(const list of [this.shafts,this.scorches])for(let i=list.length-1;i>=0;i--){
     const v=list[i],y=f.height(v.x,v.z)
     if(list===this.scorches?!sound(v):v.y>y+3&&f.broken&&Math.abs(v.x-13)<6&&v.z>-6&&v.z<4)list.splice(i,1)
   }
 }
 update(){
   if(this.b.tick%15)return
   while(this.bodies.length&&this.bodies.some(v=>v.gone>=0&&this.b.time-v.gone>CLEARING))
     this.bodies.splice(this.bodies.findIndex(v=>v.gone>=0&&this.b.time-v.gone>CLEARING),1)
 }
 /** How much of a body is still there, from 1 to 0. */
 left(v:Body,time:number){return v.gone<0?1:1-cap((time-v.gone)/CLEARING)}
}
