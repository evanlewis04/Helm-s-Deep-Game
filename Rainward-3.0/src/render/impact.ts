import type {Vector3} from '@babylonjs/core/Maths/math.vector'
import {TAU,cap,smooth,mix,type Effect,type Fighter,type Vec} from '../sim/core'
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

/** Gorvath's horn. A low wall of wet dust and mist rolls out over whatever
 * ground it meets, bright only where embers ride its crest. */
export function warHorn(field:Field,f:Effect,time:number,fire:Sprites,smoke:Sprites,dir:Vector3){
 const reach=f.radius??8,t=time/1.25
 if(t<0||t>=1)return
 const dash=1-(1-cap(time/.72))**2.4,fade=cap((1-t)*1.7),r=.5+(reach-.5)*dash
 const rx=dir.z/Math.max(.01,Math.hypot(dir.x,dir.z)),rz=-dir.x/Math.max(.01,Math.hypot(dir.x,dir.z))
 const reaches=(x:number,z:number)=>{
   const h=field.height(x,z)
   return Math.abs(h-f.y)<3.2&&field.walkable(x,z)&&field.sight(f,{x,y:h,z})?h:NaN
 }
 const n=Math.round(20+reach*5)
 for(let i=0;i<n;i++){
   const a=(i+.7*hash(i+f.id))*TAU/n,q=r*(.88+.17*hash(i*3+f.id)),x=f.x+sin(a)*q,z=f.z+cos(a)*q,h=reaches(x,z)
   if(h!==h)continue
   const grow=.3+.8*dash+.45*t,k=.55+.75*hash(i+40),thick=.35+.65*hash(i*5+f.id)
   // Two layers: a rolling front, and a paler wake that lies down behind it.
   // The cards stand clear of the paving, which would cut them off in a line.
   smoke.add(x,h+.4*grow*k,z,rx*grow*k,0,rz*grow*k,-sin(a)*.12,.44*grow*k,-cos(a)*.12,2,hash(i)*9+f.id,[.235,.2,.16,.88*fade*thick])
   if(i%2===0){
     const w=q*.78,xx=f.x+sin(a)*w,zz=f.z+cos(a)*w,hh=field.height(xx,zz)
     if(Math.abs(hh-h)<.8)smoke.add(xx,hh+.1,zz,.9*grow*cos(a),0,-.9*grow*sin(a),.8*grow*sin(a),.04,.8*grow*cos(a),2,hash(i+9)*7,[.2,.215,.23,.42*fade*thick])
   }
   if(i%2)smoke.add(x+sin(a)*.2,h+.06,z+cos(a)*.2,.8*cos(a),0,-.8*sin(a),.36*sin(a),.03,.36*cos(a),0,0,[.008,.008,.009,.42*fade])
   // Warm light under the lip of the wave, gone before the dust settles.
   fire.add(x,h+.16,z,rx*.8,0,rz*.8,0,.24,0,0,0,[1.7,.5,.1,.3*cap(1-time*1.5)])
 }
 for(let i=0;i<Math.round(40+reach*6);i++){
   const a=i*2.4+f.id,v=.72+.5*hash(i+3),q=r*v,x=f.x+sin(a)*q,z=f.z+cos(a)*q
   const y=f.y+.12+time*(.6+1.9*hash(i+8))-1.35*time*time+.25*hash(i+1)
   if(y<field.height(x,z)||!field.walkable(x,z))continue
   const l=.05+.16*(1-dash),w=cap(1-time*(.75+.4*hash(i)))
   if(w>0)fire.line({x:x-sin(a)*l,y:y-.02,z:z-cos(a)*l},{x,y,z},.011,[5.4,1.6,.2,w],dir)
 }
}
const flames:[number,number,number,number][]=[[.02,1.22,-.05,.36],[-.17,.86,.08,.31],[.15,.55,.05,.3],[.0,1.5,-.12,.24]]
/** Pitch and wet wool. Flame clings to the back and shoulders, and streams
 * out behind whoever is running from it. */
export function alight(u:Fighter,x:number,y:number,z:number,time:number,near:boolean,fire:Sprites,smoke:Sprites,rx:number,rz:number){
 const k=smooth(u.burning*1.6)*(u.look==='troll'?1.75:u.mounted?1.35:1),tall=u.look==='goblin'?.8:u.look==='troll'?1.55:u.mounted?1.4:1
 const vx=cap((u.x-u.px)*30,-6,6)*.055,vz=cap((u.z-u.pz)*30,-6,6)*.055,sn=sin(u.yaw),cs=cos(u.yaw)
 for(let i=0;i<(near?4:2);i++){
   const [a,b,c,size]=flames[i],f=.92+.16*sin(time*(11+i*2.3)+u.id*3+i),s=size*k*f,h=s*1.5
   const px=x+cs*a+sn*c,pz=z-sn*a+cs*c,py=y+b*tall
   fire.add(px-vx*h,py+h*.55,pz-vz*h,rx*s,0,rz*s,-vx*h*1.7,h,-vz*h*1.7,1,u.id*.37+i*.61,[3.3,1.15,.19,.88])
   if(i<2)fire.add(px-vx*h*.4,py+h*.2,pz-vz*h*.4,rx*s*.6,0,rz*s*.6,0,h*.62,0,1,u.id*.17+i*.9+.4,[4.4,1.9,.5,.8])
 }
 fire.add(x,y+1*tall,z,rx*.95*k,0,rz*.95*k,0,1.05*k,0,0,0,[1.1,.34,.06,.4])
 for(let i=0;i<(near?7:3);i++){
   const t=time*(.8+.5*hash(i+u.id))+hash(i*3+u.id),v=t-Math.floor(t),a=i*2.4+v*3
   fire.add(x+sin(a)*.24-vx*v*6,y+(.7+v*1.8)*tall,z+cos(a)*.24-vz*v*6,rx*.013,0,rz*.013,0,.024,0,0,0,[5.6,1.6,.17,(1-v)*.95])
 }
 for(let i=0;i<(near?3:1);i++){
   const t=time*.62+i/3+u.id*.31,v=t-Math.floor(t)
   smoke.add(x-vx*v*8-v*.4,y+(1.7+v*1.7)*tall,z-vz*v*8,rx*(.26+.5*v),0,rz*(.26+.5*v),0,.4+.5*v,0,2,i+u.id,[.05,.045,.043,.5*(1-v)*smooth(v*5)*cap(k)])
 }
}
/** A new rank. Motes climb about the champion for two breaths: gold for
 * Rohan, forge red for Isengard. The view ahead stays clear. */
export function ascend(p:Vec,time:number,ward:boolean,fire:Sprites,rx:number,rz:number,rich:boolean){
 const life=2.3,k=time/life
 if(k<0||k>=1)return
 const rise=smooth(time/.35),fade=1-smooth((k-.45)/.55)
 const ink:Ink=ward?[3.4,2.2,.8,1]:[4.6,1.05,.17,1],soft:Ink=ward?[1.5,1.02,.4,.22*rise*fade]:[1.6,.3,.05,.27*rise*fade]
 fire.add(p.x,p.y+1.35,p.z,rx*1.05,0,rz*1.05,0,2.3,0,0,0,soft)
 fire.add(p.x,p.y+1.6,p.z,rx*.42,0,rz*.42,0,2.7,0,0,0,soft)
 fire.add(p.x,p.y+.07,p.z,1.25*rise,0,0,0,0,1.25*rise,0,0,[ink[0]*.4,ink[1]*.4,ink[2]*.4,.62*fade])
 for(let i=0;i<(rich?84:40);i++){
   const v=time*(.55+.5*hash(i+2))-hash(i+7)*.85
   if(v<0||v>1.15)continue
   const a=i*2.4+v*(2.1+hash(i)),r=(.5+.42*hash(i+19))*(1-.34*v),s=.011+.013*hash(i+4)
   const x=p.x+sin(a)*r,z=p.z+cos(a)*r,y=p.y+.08+v*2.9
   fire.add(x,y,z,rx*s,0,rz*s,0,s*(2.2+3.5*(1-v)),0,0,0,[ink[0],ink[1],ink[2],cap(v*6)*cap((1.15-v)*2.4)*fade])
 }
}
