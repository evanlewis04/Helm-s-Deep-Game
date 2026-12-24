/** One figure on the wall at night, drawn by the combat renderer with its own
 * gear, motion and light. It never touches the live fighter, advances a
 * battle, or spends renown. The model viewer and the gear page share it. */
import type {View} from '../render/view'
import {Battle} from '../sim/battle'
import {startAttack} from '../sim/combat'
import {assaultKits,cap,defaultMatch,infantry,kits,ranged,type Role,type Assault} from '../sim/core'
export type Look=Role|Assault
const eyeHeight:Record<Look,number>={serin:1.578,kesh:1.57,tor:1.317,vela:1.567,rider:1.726,warden:1.617,
  raider:1.579,pikeman:1.662,climber:1.5,runner:1.526,rusk:1.368,gorv:1.72,vark:1.74,
  goblin:1.21,hillman:1.7,mauler:1.78,bowman:1.43,troll:2.86}
/** Looks that march by the file. Each file mixes arms, paint, hide and helms. */
export const filed=new Set<Look>(['warden',...Object.keys(assaultKits) as Assault[]])
const {sin,cos,tan}=Math
/** Where the lens stands: 0 the face, 1 the armour, 2 the whole kit. */
export interface Shot{zoom:number;azimuth:number;tilt:number;size:number
 /** How far right of the middle he stands, as a share of half the width. */
 aside?:number
 /** How much higher in the picture he stands, in metres. */
 lift?:number
 /** How much further off the lens stands, for a weapon that comes towards it. */
 far?:number}
export class Stage{
 actor!:Battle
 look!:Look
 /** He strikes again and again. */
 loop=false
 timer=.54
 private lens={x:0,y:0,z:0,targetY:0,targetZ:0,yaw:0,radius:1,fov:.55}
 /** Back is how far he stands from the parapet, for a lens that needs the room. */
 cast(look:Look,back=0){
   const role=infantry(look)?'raider':look,side=kits[role].side
   const b=this.actor=new Battle({...defaultMatch,side,assault:role==='raider'?look as Assault:undefined},'wall',role,'wall')
   const p=b.player
   b.units.length=1
   b.place(p,10.8,-.83-back);p.shield=0;p.yaw=p.oldYaw=.02;p.speed=0;p.cd=0;p.act('idle')
   this.look=look
   return p
 }
 /** Turn him on the spot. The lens and the light stay where they are. */
 turn(yaw:number){const p=this.actor.player;p.yaw=p.oldYaw=yaw}
 draw(view:View,dt:number,shot:Shot){
   const b=this.actor,p=b.player
   b.time+=dt;b.tick=Math.floor(30*b.time)
   if(b.effects.length)b.effects.length=0
   p.timeAlive=b.time;p.active=true;p.cd=0
   if(p.action!=='idle'){
     p.actionTime+=dt*.71
     if(p.actionTime>=p.duration){p.act('idle');this.timer=.77}
   }else if(this.loop){
     this.timer-=dt
     if(this.timer<=0)startAttack(b,p,null,ranged(p.role)||p.look==='bowman',.02,.056)
   }
   const {zoom,tilt,size,azimuth}=shot,look=this.look,face=zoom===0,chest=zoom===1
   const h=eyeHeight[look],foe=p.side==='ash'
   const tall=look==='rider'||look==='pikeman'||look==='vela'
   const lens=this.lens,big=look==='troll'?1.92:look==='mauler'||look==='gorv'?1.12:look==='goblin'?.88:1
   lens.x=p.x;lens.z=p.z
   lens.targetZ=p.z+(face?(foe&&look!=='hillman'?.218:.087):chest?.12:.043)*big
   lens.targetY=p.y+(face?h:chest?h-.177*big:(tall?1.199:look==='tor'?.914:1.061*big))
   lens.radius=(face?1.274:chest?2.31:3.32)*big*cos(tilt)*(shot.far??1)
   lens.y=lens.targetY+(face?.091:.229)+lens.radius*tan(tilt)
   lens.yaw=azimuth
   lens.y-=shot.lift??0;lens.targetY-=shot.lift??0
   const crest=look==='pikeman'||look==='rider'||look==='vark'||look==='warden'
   const portrait=crest?.588:foe?.522:look==='tor'?.512:.454
   const kit=tall?.863:look==='vark'?.813:look==='gorv'?.93:look==='kesh'?.809:.772
   lens.fov=cap((face?portrait:chest?.529:kit)*size*Math.max(1,.94/view.aspect),.216,1.46)
   if(shot.aside){
     const s=shot.aside*view.aspect*tan(lens.fov/2)*lens.radius
     lens.x+=cos(azimuth)*s;lens.targetZ-=sin(azimuth)*s
   }
   view.render(b,dt,1,false,false,lens)
 }
}
/** Give the fort, the weather and the camera back to a battle, after a stage
 * showed them another. */
export function strike(view:View,b:Battle){
 view.respawned=-1;view.fort.doorY=b.field.open||b.d.gateBroken?8:0
 view.fort.gear.grateY=b.d.barred?0:8
 view.light.lastThunder=-100
}
