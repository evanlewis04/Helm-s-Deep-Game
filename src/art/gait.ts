import { r } from './rig'
import type { Pose } from './types'

const {sin,cos,atan2,min,max,PI}=Math,T=2*PI
const sat=(n:number)=>max(0,min(1,n))
const ease=(n:number)=>{const u=sat(n);return u*u*(3-2*u)}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
function back(p:Pose) {
  const s=sat(p.speed),run=ease((s-.29)/.47),u=p.stride*T
  return 1.252+.006*sin(p.time*2.04)+s*mix(.018*sin(2*u),.046*cos(u-.16),run)
}
export function saddle(p:Pose) {
  return back(p)+.417+.018*sat(p.speed)*sin(T*p.stride-.56)
}

/** The front and rear chains bend in opposite directions. A four-beat gallop
 * uses two hind contacts, then two fore contacts, followed by suspension. */
export function horse(p:Pose) {
  const s=sat(p.speed),run=ease((s-.29)/.47),motion=ease(s*2.97),u=T*p.stride
  const fall=p.action==='fall'?ease((p.progress-.078)/.724):0
  const h=back(p),tilt=s*mix(.021*sin(u*2),.069*sin(u-.7),run)
  const cp=cos(tilt),sp=sin(tilt)
  const neck=.687+.079*run+.062*s*sin(u+.415)+.016*sin(p.time*2.44)
  const skull=.874-.265*run+.099*s*sin(u+.48)+.026*cos(p.time*2.29)
  r.bone(0,-1,.232*fall,mix(h,.354,fall),0,tilt*(1-fall),0,fall*1.579)
  r.bone(1,0,0,.081,.505,neck+.219*fall,.027*sin(p.time*1.7))
  r.bone(2,1,0,.704,-.021,skull-neck,.036*cos(p.time*1.57),.145*fall)
  for(let i=0;i<4;i++){
    const front=i<2,j=i%2,id=3+i*4,side=j===0?1:-1
    const x=side*(front?.166:.177),y=front?.018:.068,z=front?.513:-.561
    const first=front?.381:.439,second=front?.447:.465,third=front?.373:.385
    const stance=mix(.462,.164,run)
    const centre=mix(front?(j?.702:.201):(j?.451:.951),front?(j?.549:.412):(j?.179:.068),run)
    const phase=(p.stride-centre+.5*stance+1)%1
    const on=sat(phase/stance),air=sat((phase-stance)/(1-stance))
    const wave=sin(PI*air),reach=sin(T*air),fold=sin(PI*sat((air-.021)/.699))
    const span=(.225+.176*run)*motion
    const dz=span*(1-2*on+2*ease(air))-(.082+.178*run)*reach*motion
    const yFoot=.163+motion*(wave*(.164+.119*run)+(front?.117:.048)*fold)
    const zFoot=z+(front?.046:-.073)+dz+.039*side*(1-motion)
    const ankleY=mix(cp*(yFoot-h)+sp*zFoot,-1.024+.062*side,fall)
    const ankleZ=mix(-sp*(yFoot-h)+cp*zFoot,z+(front?.166:-.131)+side*.226,fall)
    const direction=atan2(ankleZ-z,y-ankleY)
    const cannon=direction+motion*(front?-.96*fold:.521*wave)*(1-fall)
    const kneeY=ankleY+third*cos(cannon),kneeZ=ankleZ-third*sin(cannon)
    r.limb(id,0,x,y,z,x,kneeY,kneeZ,0,.021,front?-1:1,first,second,front)
    const angle=atan2(ankleZ-r.Z,r.Y-ankleY)
    r.bone(id+2,0,x,r.Y,r.Z,-angle)
    r.bone(id+3,0,x,r.Y-third*cos(angle),r.Z+third*sin(angle),
      motion*(front?.979*fold:.628*wave)-tilt+.152*fall)
  }
  const sweep=sin(p.time*2.57)*.129+.043*sin(u)
  r.bone(19,0,0,.132,-.872,.318+.825*s+.12*s*sin(u),sweep,.193*fall)
  r.bone(20,19,0,-.456,0,-.176+.219*s*sin(u-.926),sweep*.71)
  for(let j=0;j<2;j++){
    const side=j===0?1:-1
    r.point(2,side*.115,-.048,.429,0)
    r.cord(21+j,0,r.X,r.Y,r.Z,side*.214,.307,.192)
  }
  r.bone(23,0,0,0,0)
}
