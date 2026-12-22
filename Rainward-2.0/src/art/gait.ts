import { r } from './rig'
import type { Pose } from './types'
import {hoofStance,hoofStart} from '../hoof'

const {sin,cos,atan2,min,max,PI}=Math,T=2*PI
const sat=(n:number)=>max(0,min(1,n))
const ease=(n:number)=>{const u=sat(n);return u*u*(3-2*u)}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
// Mount and rider are separate batches. Reconstruct the barrel transform
// in either draw order so boots and rein hand can target the moving tack.
export const tack={
  pitch:0,cp:1,sp:0,roll:0,cr:1,sr:0,height:0,bank:0,
  x:0,y:0,z:0,
  point(x:number,y:number,z:number){
    const h=this.sr*x+this.cr*y
    this.x=this.cr*x-this.sr*y+.028*this.bank
    this.y=this.height+this.cp*h-this.sp*z
    this.z=this.sp*h+this.cp*z
  }
}
export function saddle(p:Pose) {
  const s=sat(p.speed),run=ease((s-.29)/.47),u=p.stride*T
  tack.bank=max(-1,min(1,(p.turn||0)/2.7))*s
  tack.height=1.252+.006*sin(p.time*2.04)+s*mix(.018*sin(2*u),.046*cos(u-.16)-.012,run)
  tack.pitch=s*mix(.021*sin(u*2),.069*sin(u-.7),run)
  tack.cp=cos(tack.pitch);tack.sp=sin(tack.pitch)
  tack.roll=-.093*tack.bank
  tack.cr=cos(tack.roll);tack.sr=sin(tack.roll)
  return tack.height+.417+.018*s*sin(u-.56)
}

/** The front and rear chains bend in opposite directions. A four-beat gallop
 * uses two hind contacts, then two fore contacts, followed by suspension. */
export function horse(p:Pose) {
  const s=sat(p.speed),run=ease((s-.29)/.47),motion=ease((s-.008)/.108),u=T*p.stride
  const stride=mix(1.44,p.style===0?4.9:4.75,run)
  const fall=p.action==='fall'?ease((p.progress-.078)/.724):0
  saddle(p)
  const {cp,sp,cr,sr,height:h,bank,pitch:tilt,roll}=tack
  const neck=.687+.079*run+.062*s*sin(u+.415)+.016*sin(p.time*2.44)
  const skull=.874-.265*run+.099*s*sin(u+.48)+.026*cos(p.time*2.29)
  r.bone(0,-1,.028*bank+.232*fall,mix(h,.354,fall),0,tilt*(1-fall),0,mix(roll,1.579,fall))
  r.bone(1,0,0,.081,.505,neck+.219*fall,.027*sin(p.time*1.7)+.098*bank)
  r.bone(2,1,0,.704,-.021,skull-neck,.036*cos(p.time*1.57)+.121*bank,.145*fall)
  for(let i=0;i<4;i++){
    const front=i<2,j=i%2,id=3+i*4,side=j===0?1:-1
    const x=side*(front?.166:.177),y=front?.018:.068,z=front?.513:-.561
    const first=front?.381:.439,second=front?.447:.465,third=front?.373:.385
    const stance=hoofStance(i,run,stride)
    const phase=(p.stride-hoofStart(i,run,stance)+1)%1
    const air=sat((phase-stance)/(1-stance))
    const wave=sin(PI*air),reach=sin(T*air),fold=sin(PI*sat((air-.021)/.699))
    // During stance the hoof travels exactly one stride opposite the root
    // per cycle. At lift-off and touchdown both velocities are continuous.
    const dz=motion*(stride*(.5*stance-phase+ease(air))-.072*run*reach*wave)
    const yFoot=.163+motion*(wave*(.164+.119*run)+(front?.117:.048)*fold)
    const zFoot=z+(front?.046:-.073)+dz+.039*side*(1-motion)
    const ankleH=cp*(yFoot-h)+sp*zFoot
    const ankleX=mix(cr*x+sr*ankleH,x,fall)
    const ankleY=mix(cr*ankleH-sr*x,-1.024+.062*side,fall)
    const ankleZ=mix(-sp*(yFoot-h)+cp*zFoot,z+(front?.166:-.131)+side*.226,fall)
    const direction=atan2(ankleZ-z,y-ankleY)
    const cannon=direction+motion*(front?-.96*fold:.521*wave)*(1-fall)
    const kneeY=ankleY+third*cos(cannon),kneeZ=ankleZ-third*sin(cannon)
    r.limb(id,0,x,y,z,ankleX,kneeY,kneeZ,0,.021,front?-1:1,first,second,front)
    const angle=atan2(ankleZ-r.Z,r.Y-ankleY)
    r.bone(id+2,0,r.X,r.Y,r.Z,-angle)
    r.bone(id+3,0,r.X,r.Y-third*cos(angle),r.Z+third*sin(angle),
      motion*(front?.979*fold:.628*wave)-tilt+.152*fall,0,-roll*(1-fall))
  }
  const sweep=sin(p.time*2.57)*.129+.043*sin(u)
  r.bone(19,0,0,.132,-.872,.318+.825*s+.12*s*sin(u),sweep,.193*fall)
  r.bone(20,19,0,-.456,0,-.176+.219*s*sin(u-.926),sweep*.71)
  for(let j=0;j<2;j++){
    const side=j===0?1:-1
    r.point(2,side*.115,-.048,.429,0)
    const loose=p.bow||p.action==='shoot'||p.action==='block'
    r.cord(21+j,0,r.X,r.Y,r.Z,loose?side*.071:-.281+.012*side,loose?.326:.364,.189)
  }
  r.bone(23,0,0,0,0)
}
