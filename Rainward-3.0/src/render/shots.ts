import {cap,mix,smooth,type Scene,type Side} from '../sim/core'
import type {Battle} from '../sim/battle'
import type {Ending} from '../sim/stage'

type P=readonly [x:number,y:number,z:number]
/** One camera of a scene. It is used from a moment on, moves slowly from one
 * place to another, and looks from one point to another. */
export interface Shot{at:number;for:number;eye:readonly [P,P];aim:readonly [P,P];fov:number}
/** Seconds from the blast, seen from the side of the player's own army. */
export const wallShots:Record<Side,Shot[]>={
 ash:[
   {at:-9,for:1.2,eye:[[17,3.4,15],[16.4,3.2,13.6]],aim:[[13,2.6,3.6],[13,2.6,3.6]],fov:.82},
   {at:0,for:2.2,eye:[[5,5,20],[4.4,5.6,21.6]],aim:[[13,4.4,2],[13,4.8,2]],fov:.95},
   {at:2.2,for:1.9,eye:[[18,3.6,17],[17.4,3.4,14.6]],aim:[[13,1.6,0],[13,1.5,-2]],fov:.8}],
 ward:[
   {at:-9,for:1.2,eye:[[16.6,3.4,-17],[16.2,3.2,-15.6]],aim:[[13,2.8,-5],[13,2.8,-5]],fov:.82},
   {at:0,for:2.2,eye:[[20,6,-19],[20.8,6.4,-20.6]],aim:[[13,4.2,-3],[13,4.6,-3]],fov:.95},
   {at:2.2,for:1.9,eye:[[8,4,-20],[8.6,3.7,-18.2]],aim:[[13,1.6,-2],[13,1.5,-3]],fov:.8}]
}
/** Seconds from the fall of the last door. */
export const hallShots:Shot[]=[
 {at:0,for:2,eye:[[-25.4,12.7,-20.6],[-25.8,12.3,-22]],aim:[[-28,10.3,-35.8],[-28,10.2,-35.8]],fov:.88},
 {at:2,for:4.5,eye:[[-23.4,12.6,-18.6],[-24,12.2,-20.4]],aim:[[-28.4,10.4,-35.8],[-28.2,10.5,-35.8]],fov:.88}]
/** Seconds from the end of the night. */
export const endingShots:Record<Ending,Shot[]>={
 keep:[{at:0,for:5.5,eye:[[-17.4,5.2,40],[-18.6,7.6,36.5]],aim:[[-19,14,2],[-23,20,-10]],fov:.99}],
 gap:[{at:0,for:5.5,eye:[[8.4,4.2,20],[9.4,3.4,15]],aim:[[13,3.4,0],[13.2,3,-3]],fov:.92}],
 rout:[
   {at:0,for:2.5,eye:[[9,2.9,27],[8.4,3.2,29.4]],aim:[[14,4,4],[14,4,4]],fov:.92},
   {at:2.5,for:3,eye:[[10,13,-1],[10,13.6,-1]],aim:[[13,3,24],[11,4,34]],fov:.9}],
 riders:[{at:0,for:5.5,eye:[[-6,7,38],[-8,5.4,36]],aim:[[-14,9,80],[-14,14,90]],fov:.95}]
}
export function shotsOf(b:Battle,s:Scene):Shot[]{
 return s.kind==='wall'?wallShots[b.m.side]:s.kind==='hall'?hallShots:endingShots[b.stage.ending??'keep']
}
/** Where a scene is on its own clock. The wall counts from the blast. */
export function clockOf(b:Battle,s:Scene,time:number){
 if(s.kind!=='wall')return time-s.since
 return time-(b.phase==='fuse'?b.d.ignition:b.d.blownAt)
}
export interface Frame{eye:P;aim:P;fov:number}
const between=(a:P,b:P,t:number):P=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
/** The picture at this moment. Cameras cut from one to the next. They ease
 * into a slow move and never sweep. */
export function frameOf(b:Battle,s:Scene,time:number):Frame{
 const t=clockOf(b,s,time),list=shotsOf(b,s)
 let k=0
 while(k+1<list.length&&t>=list[k+1].at)k++
 const c=list[k],start=Math.max(c.at,s.kind==='wall'?-1.1:0),u=cap((t-start)/c.for),e=mix(u,smooth(u),.6)
 return {eye:between(c.eye[0],c.eye[1],e),aim:between(c.aim[0],c.aim[1],e),fov:c.fov}
}
