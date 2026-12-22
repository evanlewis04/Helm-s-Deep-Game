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
 private probe(x:number,y:number,z:number,angle:number,pitch:number,arm:number,offset:number,lift:number,check=true){
   const c=Math.cos(angle),s=Math.sin(angle),cp=Math.cos(pitch)
   const dx=s*cp,dy=-Math.sin(pitch),dz=c*cp
   const free=this.reach(x+c*offset,y+lift,z-s*offset,dx,dy,dz,arm)
   if(!check||free<1.15)return free
   // An eye with clear space around it can still leave the player behind
   // an arch. Also trace from head height to the chosen end of the boom.
   const off=offset/free
   const hRay=this.reach(x,this.head,z,dx-c*off,dy+(this.head-y-lift)/free,dz+s*off,free)
   return Math.min(free,Math.max(1,hRay))
 }
 resolve(field:Field,blocks:Clearance,focus:Vector3,x:number,y:number,z:number,angle:number,pitch:number,arm:number,off:number,dt:number,reset:boolean,head:number){
   this.field=field;this.blocks=blocks
   this.head=head
   reset=reset||this.fresh||Math.abs(this.y-y)>2.5||Math.abs(this.x-x)+Math.abs(this.z-z)>2.5
   this.fresh=false
   let side=reset?off:mix(this.side,off,1-Math.exp(-dt*8))
   let lift=reset?0:this.lift*Math.exp(-dt*5)
   let back=this.probe(x,y,z,angle,pitch,arm,side,lift)
   let price=back
   if(back<arm-.23){
     // Prefer a slightly higher or more central shot to an abrupt zoom.
     for(let k=0;k<7;k++){
       const dx=k===0?0:k===1?off*.45:k===2?off:k===5?-.26:0
       const h=k===2||k===3?.34:k===4?.66:k===6?.94:0
       const cost=Math.abs(this.side-dx)*.68+Math.abs(this.lift-h)*1.42
       if(arm-cost<=price)continue
       const candidate=this.probe(x,y,z,angle,pitch,arm,dx,h)
       if(candidate<0||candidate-cost<=price)continue
       price=candidate-cost;back=candidate;side=dx;lift=h
     }
   }
   // Forecast the same angular motion just far enough to ease into a
   // wall before it overtakes the eye. Never add lag to the aim vector.
   if(!reset&&dt>.0001&&back>1.1){
     const da=cap(turn(this.angle,angle)/dt,-4,4)
     const dp=cap((pitch-this.pitch)/dt,-3,3)
     const dx=cap((x-this.x)/dt,-12,12),dz=cap((z-this.z)/dt,-12,12)
     const dy=cap((y-this.y)/dt,-15,15)
     if(Math.abs(da)+Math.abs(dp)+Math.abs(dx)+Math.abs(dy)+Math.abs(dz)>.12){
       for(let j=1;j<=6;j++){
         const sec=j/30,debt=sec*16
         if(debt>=back)break
         this.head=head+cap((head-this.priorHead)/dt,-16,16)*sec
         const xx=x+dx*sec,yy=y+dy*sec,zz=z+dz*sec,a=angle+da*sec,p=pitch+dp*sec
         // Another shoulder may open up in time. Projecting only the
         // current offset would zoom even at a clear archway exit.
         let limit=this.probe(xx,yy,zz,a,p,back,side,lift)
         if(limit+debt<back)limit=Math.max(limit,this.probe(xx,yy,zz,a,p,back,0,0))
         if(limit+debt<back)limit=Math.max(limit,this.probe(xx,yy,zz,a,p,back,0,.34))
         if(limit+debt<back)limit=Math.max(limit,this.probe(xx,yy,zz,a,p,back,off,0))
         back=Math.min(back,Math.max(0,limit)+debt)
       }
       this.head=head
     }
   }
   const c=Math.cos(angle),s=Math.sin(angle)
   focus.set(x+c*side,y+lift,z-s*side)
   if(back<0){
     // Rubble can appear around an airborne fighter on the blast tick.
     // Find a clear pivot even when the character's head is inside a block.
     for(let i=1;i<=5&&back<0;i++)for(let k=0;k<8;k++){
       const radius=.29*i
       const xx=x+Math.sin(angle+k*Math.PI*.25)*radius,zz=z+Math.cos(angle+k*Math.PI*.25)*radius
       back=this.probe(xx,y+.13,zz,angle,pitch,arm,0,0)
       if(back>=0){focus.set(xx,y+.13,zz);break}
     }
   }
   this.lift=lift;this.side=side;this.priorHead=head
   this.x=x;this.y=y;this.z=z;this.angle=angle;this.pitch=pitch
   return Math.max(0,back)
 }
}
