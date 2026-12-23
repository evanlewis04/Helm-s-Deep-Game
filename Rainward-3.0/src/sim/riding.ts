import {cap,face,smooth,sq,turn,type Fighter,type Input} from './core'
import type {Battle} from './battle'

export const LANCE_SPEED=7.4
const duration=1.55

export function saddle(p:Fighter,on:boolean){
 p.mounted=on;p.steer=p.yaw;p.gallop=0;p.charge=p.chargeTime=0
 p.vx=p.vz=0;p.guard=0;p.nextHoof=0
 if(on)p.bow=false
 p.act(on?'ride':'idle')
}

export function lance(b:Battle){
 const p=b.player
 if(!p.mounted){b.message(b.mountReady?'Press M to mount':'Find level ground for the horse',1.3);return}
 if(p.gallop<LANCE_SPEED){b.message('Hold W + Shift to build speed',1.28);return}
 if(Math.abs(turn(p.steer,b.faceYaw))>1.15){b.message('Look along the lance',1);return}
 const x=p.x+Math.sin(p.steer)*3.32,z=p.z+Math.cos(p.steer)*3.32
 if(!b.field.clear(p,{x,z})){b.message('Make room ahead of the lance',1.34);return}
 p.bow=false;p.guard=0;p.chargeTime=duration;p.cool=p.coolMax;b.glory.giftUntil=b.time+duration;p.nextHoof=0;p.act('ride')
 b.emit('start',p,.54);b.message('Lance down   ·   S to brake',1.3)
}

/** The reins aim a direction. At walking pace the mount can pivot, while
 * a full gallop requires a wide radius. The camera remains independently
 * steerable. Forward speed is in m/s, including a short, slow backstep. */
export function ride(b:Battle,i:Input,dt:number,busy:boolean){
 const p=b.player,elite=p.role==='rider'
 if(i.forward<-.2||i.block||p.stun>0)p.chargeTime=0
 p.chargeTime=Math.max(0,p.chargeTime-dt)
 const driving=p.chargeTime>0,run=smooth((Math.abs(p.gallop)-1.04)/10.4)
 const turnSpeed=driving?.72:5.3-(elite?3.52:3.94)*run
 const back=i.forward<-.21
 const moving=Math.hypot(i.forward,i.right)>.075
 const desired=i.yaw+Math.atan2(i.right,Math.abs(i.forward))
 const delta=turn(p.steer,desired)
 const bend=cap(delta,-dt*turnSpeed,dt*turnSpeed)
 if(moving||Math.abs(p.gallop)<.5||driving)p.steer+=bend
 let goal=moving?back?-2.67:i.sprint?(elite?14.2:12.7):8.12:0
 if(i.block||p.guard||b.aiming)goal*=.5
 if(busy&&!elite)goal*=.86
 if(!back)goal*=1-.67*smooth((Math.abs(delta)-.36)/1.58)
 if(elite&&goal>0)goal*=1+b.traits.speed
 if(driving)goal=15.36*(elite?1+b.traits.speed:1)
 const rate=goal<p.gallop?(back?26:i.block?22:16):driving?20:elite?12.1:10.63
 p.gallop+=cap(goal-p.gallop,-rate*dt,rate*dt)
 p.charge=driving?smooth((duration-p.chargeTime)/.17)*smooth(p.chargeTime/.21):Math.max(0,p.charge-dt*6)
 p.yaw=p.steer
 return {x:Math.sin(p.steer)*p.gallop,z:Math.cos(p.steer)*p.gallop}
}

export function mountedContact(b:Battle,p:Fighter,metres:number,dt:number){
 if(p.gallop>4&&metres<dt*p.gallop*.35){p.gallop*=.54;p.chargeTime=0}
 if(p.nextHoof>b.time||p.gallop<7.03||b.phase==='rain')return
 const driving=p.charge>.42
 let foe:Fighter|undefined,nearest=Infinity
 const reach=driving?3.24:2.07
 const sn=Math.sin(p.yaw),cs=Math.cos(p.yaw)
 for(const u of b.units){
   if(!u.alive||u.side===p.side||u.link||u.flight||u.shield>0||Math.abs(p.y-u.y)>1.58)continue
   if(u.lastHorse===p.id&&b.time-u.hoofAt<duration+.12)continue
   const d=sq(u,p)
   if(d>reach*reach||d>nearest)continue
   const dx=u.x-p.x,dz=u.z-p.z
   if(dx*sn+dz*cs<-.15||Math.abs(dx*cs-dz*sn)>(driving?1.19:.82))continue
   if(b.field.contact(p,u)){foe=u;nearest=d}
 }
 if(!foe)return
 const v=foe
 v.lastHorse=p.id;v.hoofAt=b.time
 const brace=v.look==='pikeman'&&v.stun===0&&(v.guard>0||v.action==='swing'&&!v.landed||v.action==='cast'&&v.progress<.76)&&
   Math.abs(turn(v.yaw,face(v,p)))<.77
 if(brace){
   p.gallop=2.06;p.chargeTime=0;p.charge=0;p.nextHoof=b.time+.78
   b.hit(p,v,28,2);b.emit('parry',p,1.12)
   if(p.player)b.message('Pike braced   ·   Flank the point',1.24)
   return
 }
 b.hit(v,p,driving?(p.player?105*(1+b.traits.power):59):p.player?43:28,driving?13:6.7)
 if(driving&&p.player&&b.traits.echo)b.heal(p,14)
 if(p.stun>0){p.gallop=2.3;p.chargeTime=0}
 else if(driving){
   p.gallop*=.94
   b.emit('knock',{x:v.x,y:v.y+.87,z:v.z},.39)
   if(p.player)b.impact=Math.max(b.impact,.34)
 }else p.gallop*=.63
 p.nextHoof=b.time+(driving?.106:.37)
}
