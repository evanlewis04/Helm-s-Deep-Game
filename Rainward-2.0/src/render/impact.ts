import type {Vector3} from '@babylonjs/core/Maths/math.vector'
import {TAU,cap,smooth,mix,type Effect,type Vec} from '../sim/core'
import type {Field} from '../sim/field'
import type {Sprites} from './weather'

const {sin,cos}=Math
const hash=(i:number)=>{const a=sin(1232.78*i+1.02)*6537.48;return a-Math.floor(a)}
type Ink=[number,number,number,number]

/** Ground the frontier of a cast on each walkable wedge. The reach and
 * facing are those of the combat query. Do not bridge a wall or a stairwell
 * with a horizontal glowing plane. */
export function wave(field:Field,f:Effect,time:number,fire:Sprites,smoke:Sprites,dir:Vector3){
 const type=f.skill,radius=f.radius
 if(!type||!radius)return
 const y=f.y,yaw=f.facing??0,sn=sin(yaw),cs=cos(yaw)
 const quake=type==='tor',sun=type==='vela',call=type==='serin',pike=type==='pikeman'
 const d=time/(call?.866:sun?.752:quake?.55:.407)
 if(d>=1||d<0)return
 const soft=cap(1-d*d),dash=1-(1-d)**2
 // The hook draws only a line to a body actually pulled by this skill.
 if(f.hooks){
   for(const target of f.hooks){
     const hand={x:f.x+.65*sn+.28*cs,y:y+1.09,z:f.z+.65*cs-.28*sn}
     let a=hand
     for(let j=1;j<=8;j++){
       const t=j/8*(1-.58*dash)
       const b={x:mix(hand.x,target.x,t),y:mix(hand.y,target.y,t)-.232*sin(Math.PI*t)*d,z:mix(hand.z,target.z,t)}
       fire.line(a,b,.023,[1.57,.926,.503,soft*.72],dir,4)
       a=b
     }
   }
   return
 }
 if(pike){
   const to=radius*(.65+.35*dash),start=radius*dash*.94
   const point=(t:number):Vec=>({x:f.x+t*sn,y:f.y+1.2,z:f.z+t*cs})
   const tail=point(start),head=point(to)
   if(field.sight(f,head)){
     fire.line(tail,head,.051,[1.85,1.45,.99,soft*.63],dir,4)
     for(const sign of [-1,1]){
       const x=head.x+cs*.78*sign,z=head.z-sn*.78*sign,h=field.height(x,z)
       if(Math.abs(h-y)<.86&&field.walkable(x,z))fire.add(x,h+.082,z,.03*cs,0,-.03*sn,.484*sn,0,.484*cs,3,0,[1.46,.812,.41,.42*soft])
     }
   }
   return
 }
 const angle=type==='warden'?1.48:Math.PI
 const color:Ink=sun?[1.8,1.59,.89,.58*soft]:call?[.47,1.039,.804,.54*soft]:
   quake?[1.57,.764,.314,.68*soft]:type==='runner'?[2.11,.426,.103,.77*soft]:[1.52,1.18,.72,.57*soft]
 const n=call||sun?84:quake?52:39
 const r=radius*(.074+.926*dash),width=(.057+.043*d)*(sun||quake?1.64:1)
 for(let i=0;i<n;i++){
   const a=yaw+angle*(i*2/n-1),b=a+2*angle/n
   const ripple=quake?1-.094*hash(i):1
   const x=f.x+sin(a)*r*ripple,z=f.z+cos(a)*r*ripple
   const nextR=quake?r*(1-.094*hash(i+1)):r
   const xx=f.x+sin(b)*nextR,zz=f.z+cos(b)*nextR
   const h=field.height(x,z),hh=field.height(xx,zz)
   if(Math.abs(h-y)>3.5||Math.abs(hh-h)>.69||!field.walkable(x,z))continue
   if(!field.sight(f,{x,y:h,z}))continue
   const w=width*(.66+.52*hash(i+482))
   fire.add(.5*(x+xx),.5*(h+hh)+.088,.5*(z+zz),sin(a)*w,0,cos(a)*w,
     .525*(xx-x),.525*(hh-h),.525*(zz-z),8,0,color)
   if((call||sun)&&i%3===0){
     const t=.092+hash(i)*.273
     fire.add(x,h+.09+t*.5,z,.049,0,.049,0,t*.54,0,3,0,[color[0],color[1],color[2],soft*.414])
   }
 }
 if(!quake)return
 // Clods, drops and chips roll out from the hammer blow.
 for(let i=0;i<39;i++){
   const a=i*2.41,r=.28+(1.22+3.21*hash(i))*dash,x=f.x+sin(a)*r,z=f.z+cos(a)*r
   const h=field.height(x,z)
   if(Math.abs(h-y)>.47||!field.walkable(x,z))continue
   const v=(1.46+4*hash(i+91))*time-7.75*time*time
   if(v<0)continue
   const w=.023+.047*hash(i+233)
   smoke.add(x,h+.04+v,z,w*cos(a),0,-w*sin(a),w*.76,w*.83,w*.23,4,0,[.067,.056,.043,.91*soft])
   if(i%3===0)smoke.add(x,h+.19,z,.44*cos(a),0,-.44*sin(a),0,.31,0,2,i,[.31,.254,.18,.37*soft])
 }
}

/** A short crown on the same heel contact as the footstep or gallop.
 * The road at the ford retains water after it has stopped raining. */
export function track(field:Field,f:Effect,t:number,fire:Sprites,dir:Vector3,day:number){
 const heavy=f.kind==='hoof'||f.kind==='splash'
 if(t>.284||t<=0||!field.walkable(f.x,f.z))return
 const ford=f.z>3&&f.z<53&&(f.x<22||f.x>32||f.z>37)
 const wet=ford?.75:1-day
 if(wet<.052)return
 const h=field.height(f.x,f.z)
 if(Math.abs(h-f.y)>.35)return
 const scale=f.kind==='splash'?.92:heavy?.54:.37
 for(let j=0;j<(heavy?7:4);j++){
   const a=TAU*hash(f.id+j*47),r=scale*(.23+3.17*t),v=(1.92+1.67*hash(f.id+j+23))*scale
   const y=h+t*(v-5.8*t)
   if(y<h)continue
   const b={x:f.x+r*sin(a),y:y+.056,z:f.z+r*cos(a)}
   const back={x:b.x-.033*sin(a),y:b.y-.042*(v-11.6*t),z:b.z-.033*cos(a)}
   fire.line(back,b,.013,[.56,.79,.97,wet*cap(1-t*3.4)*.78],dir)
 }
}
