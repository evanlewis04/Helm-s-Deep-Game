import {cap,smooth,TAU} from '../sim/core'
import type {Battle} from '../sim/battle'
import type {Vector3} from '@babylonjs/core/Maths/math.vector'
import type {Weather} from './weather'
const {sin,cos,abs,exp,hypot,max,min}=Math
const hash=(n:number)=>{const u=sin(29.013*n+17.3)*9142.73;return u-Math.floor(u)}

/** Both faces of the culvert give warning. The rear cracks start later.
 * The glowing end passes along each segment before it turns to soot. */
export function ignition(w:Weather,b:Battle,time:number,dir:Vector3,eye:Vector3){
  const remaining=b.d.timeToBlast
  const phase=smooth((4.75-remaining)/4.75)
  const heat=.33+.67*phase
  const pulse=.5+.5*cos(time*(remaining>1.4?9:18))
  const z=eye.z>=-.8?3.58:-5.29,side=z>0?1:-1
  // The ring on the ground is for a man who has to get out of it.
  if(!w.sun.stage)w.fire.add(13,.108,3.9,9.74,0,0,0,0,9.74,10,0,[1.61,.149,.045,.453+.203*pulse])
  w.card(w.fire,13,1.36,3.93,1.51+phase,2+phase,1,.41,[3.7,1.52,.39,heat])
  w.card(w.fire,13,1.32,3.94,3.1,3.1,0,0,[1.1,.28,.046,heat])
  if(remaining>5.8)return
  // Seen from the court, the fire comes up behind the bars of the rear arch.
  if(side<0){
    w.fire.add(13,1.5,-4.32,2.3,0,0,0,1.9,0,0,0,[2.9,.86,.17,phase*(.72+.2*pulse)])
    w.fire.add(13,.95,-4.3,1.15,0,0,0,1.15,0,0,0,[5.6,2.5,.72,phase*phase*(.75+.25*pulse)])
    w.card(w.fire,13,1.05,-4.62,1.15,1.05+.5*phase,1,.77,[3.3,1.3,.32,phase*.8])
    w.fire.add(13,.09,-6.6,3.4,0,0,0,0,2.9,0,0,[1.61,.29,.06,phase*(.4+.15*pulse)])
  }
  const web=smooth((2.63-remaining-.27*(side===-1?1:0))/2.56)
  const detail=w.sun.options.preset!=='low'
  if(web>0)for(let i=0;i<(detail?7:4);i++){
    const xSlope=(i%2?1:-1)*(.33+1.12*(i%3)),a=hash(i+67)
    const y0=side>0?1.91:1.7
    const root=(u:number)=>{
      const x=13+(u*1.44+.35)*xSlope+.20*sin(19*u+5*i)*u+.113*sin(46*u+a)
      const y=y0+u*(4.19+1.72*a)+.162*sin(u*14+a)+.061*cos(23*u)
      const front=side===1
      const depth=front?(y<3.68&&abs(x-13)<2.36?3.83:y>6.58?3.32:3.038):y<3.76&&abs(x-13)<2.55?-5.44:-5.06
      return {x,y,z:depth+side*.014}
    }
    const progress=cap(web*(1.19-.28*a)-.083*a)
    let from=root(0)
    for(let k=1;k<=14;k++){
      const f=min(k/14,progress),p=root(f),head=cap(1-abs(progress-f)*4.5)
      w.smoke.line(from,p,.045,[.034,.016,.009,.96],dir,8)
      w.fire.line(from,p,.011+.013*head,[2.5+head*1.49,.593+head*.39,.087,(.22+.48*head+.17*pulse)*heat],dir,8)
      if(f===progress){
        w.card(w.fire,p.x,p.y,p.z,.32,.27,0,0,[1.93,.528,.068,.55])
        w.card(w.smoke,p.x,p.y+.074,p.z+side*.097,.413,.343,2,i,[.24,.177,.127,.43])
        break
      }
      from=p
    }
  }
  for(let i=0;i<(detail?59:27);i++){
    const q=time*(.78+.54*hash(i))+i*.143,t=q-Math.floor(q),a=2.4*i
    const r=t*(.31+hash(i+18)*1.81)
    const x=13+1.28*cos(a)*r,y=.44+1.83*phase+t*(1.07+hash(168+i)*3.64)-t*t*1.65
    const p={x,y,z:z+side*(.43+r)}
    w.fire.line(p,{x:x-.12*cos(a),y:y-.127,z:p.z-.078*side},.026,[4.4,1.5,.24,(1-t)*heat],dir,11)
    if(i%7===0)w.card(w.smoke,p.x,p.y,t*.82*side+p.z,.3+t,.62+t,2,a,[.23,.173,.112,.32*(1-t)])
  }
  // Small mortar jets along the crest are visible to a defender directly
  // above the arch. The coloured wash never obscures a descending player.
  for(let i=-4;i<=4;i++){
    const a=i*.81+.115*sin(i*9),t=(time*1.3+hash(i))%1
    w.card(w.smoke,13+a,8.22+t*.96,.56*cos(a*8),.56+t,.6+.99*t,2,i,
     [.38,.316,.253,phase*.57*(1-t)])
    w.fire.add(13+a,8.064,.56*cos(a*8),1.56,0,0,0,0,2.43,0,0,[2.69,.611,.097,web*(.47+.31*pulse)])
    if(web>.4)w.card(w.fire,13+a,8.44,.1,.32,.673*web,1,a,[3.3,1.36,.43,web*.72])
  }
}

/** Distinct flash, advancing pressure front, hot core, falling cinders,
 * and receding banks of dust. Geometry, input and hits stay live. */
export function rupture(w:Weather,t:number,dir:Vector3,eye:Vector3){
  const low=w.sun.options.preset==='low',rich=w.sun.options.preset==='high'
  const intensity=exp(-3.19*t)
  const side=eye.z>-.35?1:-1
  const ground=side>0?3.56:-5.46
  const xo=eye.x-13,zo=eye.z+1,range=hypot(xo,zo)
  // Keep the hot zone behind the leading fragments and approaching troops.
  if(t<1.36){
    const light=exp(-9.4*t)
    w.card(w.fire,13,2.13+3.2*t,ground-.981*side,6.8+3*t,5+4*t,0,0,[15.2,7.18,2.21,light])
    w.card(w.fire,13,3.3+4.1*t,-1,5+4*t,6.6+3*t,0,0,[6.31,2.08,.46,intensity])
    for(let j=0;j<(low?6:10);j++){
      const h=hash(j+51),f=hash(j+73),a=j*2.4
      const x=13+sin(a)*(1.57+t*1.12),z=ground+side*(-.341+.72*cos(a)+t*(2.11+f)),y=.75+2.78*h+t*(3.33+f*7.1)
      if(hypot(eye.x-x,eye.z-z)<2.13)continue
      const r=1.89+f*1.36+t*1.61
      w.card(w.fire,x,y,z,r,r*(1.13+min(1,t*3)*.74),1,j,[3.97,1.57,.38,exp(-t*(2.82+h*2.6))])
    }
    const r=1.1+21.7*t-5.9*t*t,k=cap(1-t/.878)
    if(k>0){
      w.fire.add(13,.158,-.47,r,0,0,0,0,r,5,0,[1.62,.924,.41,k*.53])
      for(let j=0;j<(low?13:28);j++){
        const a=TAU*j/(low?13:28),jitter=hash(j+57),d=r*(.79+.21*jitter)
        const x=13+sin(a)*d,y=.211+t*(.38+jitter),z=-.77+cos(a)*d
        if(abs(x-13)>4.75&&z>-5&&z<3)continue
        const alpha=k*min(1,hypot(x-eye.x,z-eye.z)*.29)
        w.card(w.smoke,x,y,z,1.41+1.46*t,.316+.82*jitter+.45*t,2,j,
          [.29+intensity*1.4,.294+intensity*.54,.315+intensity*.18,alpha*.766])
        w.card(w.fire,x,y,z,.29+t,.74*jitter+.19,6,j,[.714,.925,1.24,alpha*.48])
      }
    }
  }
  // Each windward plume lifts and splits. No large near-plane cards and
  // no low fog in the fighting lane after the first charge.
  const count=low?16:rich?39:26
  for(let j=0;j<count;j++){
    const h=hash(j+75),f=hash(177+j),sign=j%2?1:-1
    const age=t-.27*hash(j*13),lifted=j%3===0
    if(age<0)continue
    const open=smooth(age/1.41),edge=smooth((age-.61)/1.55)
    const x=13+sign*(1.12+h*2.27+(lifted?1.4:3.86)*open)-age*.79
    const z=-1+(j%4<2?1:-1)*(2.69+smooth(age/.91)*(2.1+f*2.34)+.293*age)
    const y=(lifted?4.69:1.36)+h*3.61+age*(lifted?2.11:1.187)+open*(lifted?2.21:1.01)
    const d=hypot(x-eye.x,z-eye.z,y-eye.y)
    if(d<2.56||!w.army.inView(x,y,z,7))continue
    const radius=1.13+f*1.36+min(age,3)*(lifted?1.38:.68)
    const fade=smooth((d-2.56)/4.06)*smooth((6.5-t)/3.7)*(lifted?1:.88-.51*edge)
    const hot=exp(-age*(lifted?2.1:2.89)),tint=.038+h*.116
    w.card(w.smoke,x,y,z,radius,radius*1.18,9,j,
      [tint+hot*.36,tint*.973+hot*.135,tint+.019,fade*.84])
    if(age<.893&&d>4.19)w.card(w.fire,x,y,z,radius*1.17,radius*1.13,9,j,
      [2.17,.558,.073,hot*.41])
  }
  if(t<3.6&&range<67){
    const n=low?88:rich?301:182
    for(let j=0;j<n;j++){
      const v=hash(j+32),a=j*2.4,age=t-.286*hash(j+313),s=4+hash(j)*12.38
      if(age<=0)continue
      const drag=exp(-age*1.58),r=s*(1-drag)
      const x=13+sin(a)*r,y=.31+v*4+age*(3.79+v*13.83)-6.91*age*age,z=-1+cos(a)*(r+2)
      if(y<0||!w.army.inView(x,y,z,.6))continue
      const alpha=cap(1-age*(j%7===0?.31:.633))*(j%5===0?1:.71)
      const dy=(3.79+v*13.83-13.82*age)*.017
      if(alpha>0)w.fire.line({x,y,z},{x:x-.449*sin(a)*drag,y:y-dy,z:z-.449*cos(a)*drag},
        .024+v*.034,[6.72,2.1+.77*v,.32,alpha],dir,11)
    }
  }
  if(t<4.83)for(let j=0;j<(low?5:14);j++){
    const age=t-.166*hash(j+91),sign=j%2?1:-1
    if(age<=0)continue
    const x=13+sign*(2.71+hash(j)*1.81),z=-1+cos(j*2.17)*5.51
    const heat=cap(1-age/4.26)*(.814+.184*sin(19*t+1.773*j))
    if(hypot(eye.x-x,eye.z-z)<1.62)continue
    w.card(w.fire,x,.32,z,1.61,.36,0,j,[3.4,1.14,.15,heat*.867])
    w.card(w.fire,x,.72,z,.712,.82,1,j,[2.46,.93,.224,heat*.879])
    if(j%2===1&&t>1){
      const p=(t*.68+j*.792)%1
      w.card(w.smoke,x-.71*p,.71+2.04*p,z,.76+.35*p,.92+p,2,j,[.19,.154,.112,heat*(1-p)*.52])
    }
  }
}
