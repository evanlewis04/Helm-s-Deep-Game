import {cap,mix,turn} from '../sim/core'
import {obstruction,type Field} from '../sim/field'
import type {Clearance} from './clearance'
import type {Vector3} from '@babylonjs/core/Maths/math.vector'

/** Follow the shoulder while it is clear. In a narrow passage the centre
 * line can keep the fighter in shot even if a right shoulder ray would
 * have to collapse all the way into first person. Distances in metres. */
export class Boom {
 private x=0;private y=0;private z=0
 private angle=0;private pitch=0
 private side=.64;private lift=0;private fresh=true
 private field!:Field;private blocks!:Clearance
 private blocked(x:number,y:number,z:number){
   const {broken,open}=this.field
   // The fine rubble at the lip is too small to merit individual proxies.
   if(y<8.69&&y>7.6&&x> -18&&z>-5.53&&z<-4.4&&(!broken||Math.abs(x-13)>4.94))return true
   return obstruction(x,z,broken,open)>y-.245||this.blocks.blocked(x,y,z,broken)
 }
 private reach(x:number,y:number,z:number,dx:number,dy:number,dz:number,length:number){
   if(this.blocked(x,y,z))return -1
   for(let t=.125;t<length+.12;t+=.136){
     if(this.blocked(x-dx*t,y-dy*t,z-dz*t))return Math.max(0,t-.206)
   }
   return length
 }
 private head=0;private priorHead=0
 private probe(x:number,y:number,z:number,angle:number,pitch:number,arm:number,offset:number,lift:number){
   const c=Math.cos(angle),s=Math.sin(angle),cp=Math.cos(pitch)
   const dx=s*cp,dy=-Math.sin(pitch),dz=c*cp
   const free=this.reach(x+c*offset,y+lift,z-s*offset,dx,dy,dz,arm)
   if(free<1.15)return free
   // An eye with clear space around it can still leave the player behind
   // an arch. Also trace from head height to the chosen end of the boom.
   const off=offset/free
   const hRay=this.reach(x,this.head,z,dx-c*off,dy+(this.head-y-lift)/free,dz+s*off,free)
   return Math.min(free,Math.max(1,hRay))
 }
 /** The arm a pivot allows, less what the move costs. The one in use has a start. */
 private worth(x:number,y:number,z:number,angle:number,pitch:number,arm:number,k:number,off:number,most:number){
   const [side,lift]=this.pivot(k,off),cost=Math.abs(off-side)*.68+lift*1.42-(k===this.choice?.4:0)
   if(arm-cost<=most)return -1
   return this.probe(x,y,z,angle,pitch,arm,side,lift)-cost
 }
 /** The places the lens may look from: over the shoulder, then more central
  * or a little higher. The first is where it belongs. */
 private pivot(k:number,off:number):[number,number]{
   return [k===0||k===3?off:k===1?off*.45:k===5?-.26:0,k===3||k===4?.34:k===6?.66:k===7?.94:0]
 }
 private choice=0;private chosen=0
 private sideRate=0;private liftRate=0;private armRate=0
 private vx=0;private vz=0;private spin=0
 /** Seconds since stone last held the arm in. */
 private clear=9
 /** now: the length of the arm in the last picture. Returns the next one.
  *
  * Stone that will be in the way half a second from now draws the arm in at a
  * walking pace, and a gap shorter than that does not let it out again. Only
  * stone between the lens and its pivot at this very moment may cut it short. */
 resolve(field:Field,blocks:Clearance,focus:Vector3,x:number,y:number,z:number,angle:number,pitch:number,arm:number,off:number,dt:number,reset:boolean,head:number,now:number){
   this.field=field;this.blocks=blocks
   this.head=head
   reset=reset||this.fresh||Math.abs(this.y-y)>2.5||Math.abs(this.x-x)+Math.abs(this.z-z)>2.5
   this.fresh=false
   const step=Math.max(dt,.0001),ease=reset?1:1-Math.exp(-dt*14)
   this.vx=reset?0:mix(this.vx,cap((x-this.x)/step,-12,12),ease)
   this.vz=reset?0:mix(this.vz,cap((z-this.z)/step,-12,12),ease)
   const spin=this.spin=reset?0:mix(this.spin,cap(turn(this.angle,angle)/step,-4,4),ease)
   const vy=reset?0:cap((y-this.y)/step,-15,15),vh=reset?0:cap((head-this.priorHead)/step,-16,16)
   const dp=reset?0:cap((pitch-this.pitch)/step,-3,3)
   // A turn of the view or a leap says little about half a second from now.
   const ahead=(sec:number,k:number,length:number)=>{
     const near=Math.min(sec,.16),[side,lift]=this.pivot(k,off)
     this.head=head+vh*near
     const free=this.probe(x+this.vx*sec,y+vy*near,z+this.vz*sec,angle+spin*Math.min(sec,.32),pitch+dp*near,length,side,lift)
     this.head=head
     return free
   }
   // Choose a pivot and stay with it. Trying the shoulder again in every
   // picture, and leaving it again in the next, shook the view beside a wall.
   this.chosen+=dt
   const held=Math.min(this.probe(x,y,z,angle,pitch,arm,...this.pivot(this.choice,off)),reset?arm:ahead(.25,this.choice,arm))
   if(reset||held<arm-.23||this.choice&&this.chosen>.35){
     let best=reset?0:this.choice,most=-9
     for(let k=0;k<8;k++){
       let value=this.worth(x,y,z,angle,pitch,arm,k,off,most)
       if(value<=most)continue
       // It must still be a good place in a moment.
       if(!reset)value=Math.min(value,value+ahead(.25,k,arm)-arm)
       if(value>most){most=value;best=k}
     }
     // Away from stone at once. Back towards it only after a while.
     if(best!==this.choice&&(reset||this.chosen>.35||most>held-arm+.5)){this.choice=best;this.chosen=0}
   }
   const [goalSide,goalLift]=this.pivot(this.choice,off)
   if(reset){this.side=goalSide;this.lift=goalLift;this.sideRate=this.liftRate=this.armRate=0;this.clear=9}
   else for(let left=Math.min(dt,.2);left>.0001;left-=1/60){
     // Springs without overshoot. They start and stop gently.
     const t=Math.min(left,1/60)
     this.sideRate+=((goalSide-this.side)*196-this.sideRate*28)*t;this.side+=this.sideRate*t
     this.liftRate+=((goalLift-this.lift)*196-this.liftRate*28)*t;this.lift+=this.liftRate*t
   }
   const c=Math.cos(angle),s=Math.sin(angle),cp=Math.cos(pitch)
   const reach=()=>this.reach(x+c*this.side,y+this.lift,z-s*this.side,s*cp,-Math.sin(pitch),c*cp,arm)
   let free=reach()
   // Halfway to its new place the lens may look through a corner that neither
   // end of the way would touch. Hurry it past instead of closing the arm.
   if(!reset&&free<now-.12){
     const {side,lift}=this;let best=free,at=0
     for(let i=1;i<=4&&best<now-.12;i++){
       this.side=mix(side,goalSide,i/4);this.lift=mix(lift,goalLift,i/4)
       const next=reach()
       if(next>best+.2){best=next;at=i/4}
     }
     this.side=mix(side,goalSide,at);this.lift=mix(lift,goalLift,at);free=best
   }
   // The shoulder is in the stone. Draw it in just far enough.
   for(let i=0;i<6&&free<0;i++){this.side*=.7;this.lift*=.7;this.sideRate=this.liftRate=0;free=reach()}
   focus.set(x+c*this.side,y+this.lift,z-s*this.side)
   if(free<0){
     // Rubble can appear around an airborne fighter on the blast tick.
     // Find a clear pivot even when the character's head is inside a block.
     for(let i=1;i<=5&&free<0;i++)for(let k=0;k<8;k++){
       const radius=.29*i
       const xx=x+Math.sin(angle+k*Math.PI*.25)*radius,zz=z+Math.cos(angle+k*Math.PI*.25)*radius
       free=this.probe(xx,y+.13,zz,angle,pitch,arm,0,0)
       if(free>=0){focus.set(xx,y+.13,zz);break}
     }
   }
   free=Math.max(0,free)
   let want=Math.min(free,Math.max(0,this.probe(x,y,z,angle,pitch,arm,this.side,this.lift)))
   if(!reset&&Math.abs(this.vx)+Math.abs(this.vz)+Math.abs(vy)+Math.abs(spin)+Math.abs(dp)>.12){
     // Another pivot may be open by then, and the lens will have moved to it.
     // A guess never brings it closer than a metre. It has to be open all the way: a pillar crossing the view shuts them in turn.
     let most=0,steps=10
     // He will stop at a wall, or turn. Nothing beyond it is worth a move.
     for(let j=1;j<=steps;j++)if(this.blocked(x+this.vx*j*.05,y,z+this.vz*j*.05))steps=j-1
     for(const k of new Set([this.choice,0,2,4])){
       let least=want
       for(let j=1;j<=steps&&least>most;j++){
         const sec=j*.05,debt=sec*5
         if(debt>=least)break
         least=Math.min(least,Math.max(1,ahead(sec,k,least))+debt)
       }
       most=Math.max(most,least)
       if(most>=want)break
     }
     want=most
   }
   this.x=x;this.y=y;this.z=z;this.angle=angle;this.pitch=pitch;this.priorHead=head
   const stone=want<arm-.05
   this.clear=stone?0:this.clear+dt
   if(reset){this.armRate=0;return want}
   // In the open the arm does as it is asked: aiming, mounting, changing view.
   if(!stone&&this.clear>1.2){
     this.armRate=0
     return want<now?want:mix(now,want,Math.min((1-Math.exp(-dt*13))*.64,18*dt/(want-now+.001)))
   }
   // Beside stone it moves like a hand on a rail. Out is slower than in.
   const pace=cap((want-now)*(want<now?14:4),-8,3.4+3*cap(1.6-now))
   this.armRate=mix(this.armRate,pace,1-Math.exp(-dt*(want<now?22:9)))
   const next=now+this.armRate*dt
   return cap(want>=now?Math.min(next,want):Math.max(next,want),0,free)
 }
}
