import {cap,smooth} from '../sim/core'
import type {Battle} from '../sim/battle'
import type {Look,Pose} from '../art'

/** Those who have work indoors or a moment's rest, and the horses in their
 * stalls. They take no part in the battle: the men are gone to the wall
 * before the enemy is among them, and do not come back that night. */
export interface Soul{look:Look;x:number;z:number;yaw:number;action:Pose['action']
 /** Where in the action he stays, or how many times a second he repeats it. */
 hold?:number;beat?:number;lift?:number
 /** Bare hands. */
 bare?:boolean;shieldless?:boolean}
const men:Soul[]=[
 {look:'warden',x:11.2,z:-30.7,yaw:2.9,action:'idle',bare:true},{look:'warden',x:13.1,z:-30.8,yaw:3.5,action:'idle',bare:true},
 {look:'warden',x:14.2,z:-32.6,yaw:-1.7,action:'idle',bare:true},{look:'warden',x:20.8,z:-33.0,yaw:-2.2,action:'idle',bare:true},
 {look:'warden',x:30.1,z:-32.7,yaw:1.75,action:'swing',beat:.62,shieldless:true},{look:'warden',x:29.0,z:-34.2,yaw:3.1,action:'idle',bare:true},
 {look:'warden',x:-39.9,z:-26.9,yaw:-1.6,action:'idle',bare:true},{look:'warden',x:-38.1,z:-28.9,yaw:-2.5,action:'idle',bare:true},
 {look:'warden',x:4.3,z:-32.3,yaw:-2.1,action:'idle',bare:true},{look:'warden',x:2.6,z:-31.4,yaw:3.3,action:'idle',bare:true},
 {look:'warden',x:27.3,z:-19.2,yaw:-2.1,action:'idle',bare:true},{look:'warden',x:21.6,z:-26.6,yaw:1.5,action:'idle',bare:true}
]
const beasts:Soul[]=[{look:'horse',x:45.4,z:-11,yaw:-Math.PI/2,action:'ride'},{look:'horse',x:45.4,z:-19,yaw:-Math.PI/2+.12,action:'ride'}]

export class Household{
 private last?:Battle
 private gone:number[]=[];
 /** Everyone who is to be seen, with how solidly. */
 *seen(b:Battle):Generator<[Soul,number,number]>{
   if(b!==this.last){this.last=b;this.gone=men.map(()=>-1)}
   for(const [i,s] of beasts.entries())yield [s,1,i]
   // Whoever comes with the host finds the houses empty.
   if(!b.ward)return
   for(const [i,s] of men.entries()){
     if(this.gone[i]<0){
       const y=b.field.height(s.x,s.z)
       for(const u of b.units)if(u.side==='ash'&&u.alive&&Math.abs(u.y-y)<3&&(u.x-s.x)**2+(u.z-s.z)**2<196){this.gone[i]=b.time;break}
     }
     const left=this.gone[i]<0?1:1-smooth(cap((b.time-this.gone[i])/.9))
     if(left>.02)yield [s,left,i+7]
   }
 }
}
