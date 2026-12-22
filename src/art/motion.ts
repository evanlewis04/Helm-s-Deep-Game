import { r } from './rig'
import { horse, saddle } from './gait'
import type { Look, Pose } from './types'

const {sin,cos,PI,sqrt,min,max,abs}=Math,T=PI*2
const clamp=(v:number)=>min(1,max(0,v))
const ease=(v:number)=>{const u=clamp(v);return u*u*(3-2*u)}
const blend=(a:number,b:number,t:number)=>a+(b-a)*t
const sizes={warden:1,raider:1.035,serin:.988,kesh:.995,tor:1.04,vela:.98,vark:1.12,runner:.985}
const hidden=(id:number)=>r.bone(id,0,0,.13,0,0,0,0,.00001)

/** Feet use a planted stance interval and a shorter swing with toe clearance.
 * stride is a full same-foot cycle, so pace follows distance, not frame rate. */
function step(j:number,bodyY:number,stride:number,s:number,run:number,fall:number,
              mounted:boolean,climb:boolean,slide:boolean,leap:number,lunge:number,
              lateral:number,forward:number,dodge:number,stanceWidth:number,advance:number){
  const side=j===0?1:-1,i=9+j*3
  const a=(stride+j*.5)%1,stance=.603-.244*run
  const air=clamp((a-stance)/(1-stance)),on=clamp(a/stance)
  const lift=sin(PI*air),drive=sin(T*air)
  const reach=.148+.219*s
  let z=blend(-.146*side,reach*(1-2*on+2*ease(air))-.145*max(0,drive)*run,ease(s*1.78))
  let x=side*(.16-.047*s),pitch=s*(.48*lift+.58*max(0,drive)-.17*max(0,-drive))
  let y=.105-bodyY+s*lift*(.132+.109*run)+max(0,.186*sin(pitch),-.078*sin(pitch))
  let pole=.17,footYaw=side*(.203-.131*s+.62*fall)
  if(mounted){
    x=side*(.394-.097*fall);y=-.674-.119*fall;z=.024;pitch=-.115;pole=.985-.71*fall
  }else if(climb){
    const f=.5+.5*cos(T*a)
    x=side*.159;z=.219-.126*lift;y=-.805+.386*f;pitch=.093+.23*lift;pole=.81
  }else if(slide){
    x=.11*side;z=j?.356:-.126;y=(j?.205:.28)-bodyY;pitch=j?-.051:.58;pole=side===1?1.2:.32
  }else if(fall>0){
    x+=side*.177*fall;z=blend(z,.023,fall);y=blend(y,-.793+side*.045,fall);pitch=.21*fall
  }else {
    // Keep lane changes as a shuffle. Rotating a wide running stride by 90
    // degrees would make the legs cross, or invert the knee on a backstep.
    const rest=-.146*side*(1-ease(s*1.78)),motion=z-rest
    x+=motion*lateral*.302+side*(.047*abs(lateral)*s+stanceWidth)
    z=rest+motion*forward*(.92+.08*forward)-side*.109*abs(lateral)*s
    pole+=lateral*.319*s
    footYaw+=lateral*(side*lateral>0?.593:.159)*s
    if(dodge>0){
      x+=dodge*(side*.061+.053*lateral*(side*lateral>0?1:-.35))
      z+=dodge*(-.192*side*forward+.026*side*lateral)
      pole+=dodge*side*.61
    }
    if(advance>=0){
      // Plant the trail foot while the lead heel clears the ground. The
      // centre of mass moves between those contacts during the strike.
      const q=1-s
      z+=j?.331*advance*q-lunge*q+.44*lunge*s:-.95*lunge
      if(j){
        const toe=sin(PI*advance)*q
        y+=.104*toe;pitch-=.23*toe
      }
    }else z+=lunge*(j?.477:-.781)
    if(j===0&&lunge>0){
      pitch+=lunge*.977
      y+=.121*lunge
    }
    if(leap>0){
      y+=leap*(j?.327:.473);z+=leap*(j?-.202:.178);pitch+=.39*leap
    }
    const reachZ=sqrt(max(.0001,.851*.851-y*y-(x-side*.099)**2))
    z=min(reachZ,max(-reachZ,z))
  }
  r.limb(i,0,side*.099,0,0,x,y,z,side*pole,.06,1,.431,.421)
  r.bone(i+2,0,r.X,r.Y,r.Z,pitch,footYaw,side*.16*fall)
}

function bowPose(draw:number,release:number,aim:number,mounted:boolean) {
  r.bone(21,8,0,0,0)
  r.point(21,0,0,-.14,0)
  const cx=r.X,cy=r.Y,cz=r.Z
  r.point(5,0,0,0,0)
  const x=blend(cx,r.X,draw),y=blend(cy,r.Y,draw),z=blend(cz,r.Z,draw)
  if(draw>0)r.bone(19,0,x,y,z,-aim)
  else r.bone(19,21,0,0,-.14)
  if(draw>.1&&release<=0)r.bone(22,0,x,y,z,-aim,mounted?-.363:0)
  else hidden(22)
}

/** No allocations in the per-actor loop. Positions are measured from the
 * pelvis; pose writes rigid affine rows directly to the skinning texture. */
export function pose(look:Look,p:Pose,out:Float32Array,offset=0):void {
  r.out=out;r.start=offset
  if(look==='horse'){horse(p);return}
  const a=p.action,t=p.time,v=clamp(p.progress),s=clamp(p.speed),u=p.stride*T
  const mounted=p.mounted||a==='ride',climb=a==='climb',slide=a==='slide',k=sizes[look]
  const courier=look==='runner',staff=look==='vela',maul=look==='tor',axes=look==='vark'
  const bow=!courier&&!staff&&(look==='kesh'||p.bow||a==='shoot')
  const shield=look==='warden'||look==='raider'||look==='serin'
  const line=look==='warden'||look==='raider'
  const lead=line&&p.style===0
  const dress=line&&p.style!==undefined&&p.style!==0
  let bits=dress?Math.imul(p.style!,0x45d9f3b):0
  bits=Math.imul(bits^(bits>>>16),0x45d9f3b)
  bits^=bits>>>16
  const bearing=dress?((bits&255)/127.5-1):0
  const weapon=dress?(((bits>>>8)&255)/127.5-1):0
  const cloth=dress?(((bits>>>16)&255)/127.5-1):0
  const build=dress?(((bits>>>24)&255)/127.5-1):0
  // Stagger helmet, mantle and shield choices independently. A glance across
  // a rank should give the impression of several levies under one banner.
  const coat=dress?(bits>>>10)%7:0,helm=dress?(bits>>>19)%5:0
  const bare=coat===1||coat===2,short=coat===3||coat===4,sash=coat===5
  const small=dress&&(bits&7)<3,tall=dress&&(bits&7)>5
  const travel=mounted||climb||slide?0:p.travel||0
  const lateral=sin(travel),forward=cos(travel)
  const retreat=clamp(p.evade||0)
  const dodge=mounted||a==='fall'||climb||slide?0:ease((1-retreat)/.283)*ease(retreat/.588)
  const fast=ease((s-.42)/.53),move=climb||mounted||slide||a==='leap'?0:s
  const fall=a==='fall'?ease(v):0,leap=a==='leap'?abs(sin(PI*v*(p.hops??1))):0
  const hit=a==='hit'?sin(PI*v):0,block=a==='block'?1:0
  const cast=a==='cast'?sin(PI*v):0
  const charge=staff&&a==='shoot'?ease(v/.46)*(1-ease((v-.819)/.181)):0
  const lance=charge*ease((v-.51)/.284)
  const bash=look==='warden'?cast*cast:0
  const hook=look==='raider'?cast:0
  const slam=maul?cast*ease((v-.314)/.226):0
  const shot=bow&&a==='shoot',salvo=(v/.29)%1
  const release=shot?ease((v-.799)/.114):0
  const aiming=shot?ease(v/.31)*(1-ease((v-.814)/.186)):slide?.91+.09*ease(salvo*2):0
  const draw=shot?ease(v/.56)*(1-release):slide?ease(salvo/.68):0
  const variant=abs(p.variant)%3
  // The cutting and follow-through intervals overlap. At the damage frame
  // the tip is already travelling through the target, rather than pausing.
  const swing=a==='swing'?ease(v/.269)*(1-ease((v-.736)/.264)):0
  const cut=ease((v-.34)/.305),tail=ease((v-.557)/.214)
  const wind=swing*(1-cut),contact=swing*cut*(1-tail),follow=swing*tail
  const backhand=variant===1&&!maul&&!staff&&!bow
  const thrust=variant===2&&!maul&&!staff&&!bow
  const reverse=backhand&&!axes
  const cavalry=mounted&&!axes&&!courier
  const longGrip=bow||staff
  const paired=maul&&!bow&&!mounted&&!climb&&fall===0
  const side=bow||axes&&backhand?-1:1
  const phase=cos(u),idle=sin(t*2.67+p.variant)
  const ready=(dress?1:0)*(1-max(climb?1:0,aiming,swing,hit,block,cast,fall,dodge))*(1-.587*move)
  const walk=.02*move*cos((p.stride-.185)*2*T)*(1-.246*abs(lateral))
  const advance=a==='swing'?ease((v-.261)/.326)*(1-ease((v-.742)/.258)):-1
  const lunge=mounted?0:((thrust?.31:.252)*contact+.171*follow-(thrust?.143:.086)*wind+.114*bash+.103*hook+.085*slam)*(1-.57*move)
  const bodyY=mounted?blend(saddle(p),.171,fall)+.148*sin(PI*fall):slide?.507:climb?.936:
    blend(.927+.005*idle-.032*move-walk-(thrust?.113:.061)*wind-.071*follow-.065*block-.072*hit-.109*leap-.378*max(0,lunge)-.178*slam-.235*dodge-.013*ready*abs(bearing),.17,fall)
  const lean=.055+(.068+.11*forward)*move+.073*Number(mounted)+(thrust?.297:.235)*contact+(cavalry?.369:.247)*follow-.278*hit-(reverse?.014:.159)*wind+
    .122*block+.147*leap+.071*Number(slide)-.037*fall+.008*idle+.368*slam+.141*bash+.117*lance+
    (.274+.194*forward)*dodge+.049*ready*build
  const yaw=climb?.15*phase:fall?.085*fall:
    .122+.154*phase*move+.121*block+.893*aiming+.246*bash-.315*hook-.463*lance+
    .256*ready*bearing+.25*lateral*move+(.181*lateral-.176*forward)*dodge+
    (cavalry?(reverse?-.431:.668):reverse?-.97:maul?.412:.874)*wind*side-(cavalry?.393:maul?.389:.754)*contact*side-
    (cavalry?-.117:thrust?.497:reverse?-.337:maul?.521:1.082)*follow*side
  const roll=.023*move*sin(u)+.059*hit+(reverse?-.123:.117)*wind*side-(cavalry?.28:.093)*contact*side+
    (cavalry?-.389:reverse?-.115:.051)*follow*side+.161*Number(slide)+
    .053*ready*weapon-lateral*(.102*move+.306*dodge)+(mounted?.267*aiming:0)
  const shift=mounted?-1.122*fall:.032*sin(u)*move-.023*block+.094*lateral*dodge
  r.bone(0,-1,shift,mounted?bodyY:bodyY*k,mounted?-.04-.178*fall:(lunge+.061*forward*dodge)*k,-1.527*fall,0,mounted?.325*sin(PI*fall):0,k)
  r.bone(1,0,0,0,0,lean,yaw,roll)
  r.bone(2,1,0,.571,.023,-.83*lean-.65*p.aim*max(aiming,charge)+.056*move-.095*Number(climb)-.18*hit+.091*ready*cloth,
    -.84*yaw+.047*sin(t*1.3+p.variant)*(1-s)+.204*ready*weapon,-.63*roll+.23*fall)
  step(0,bodyY,p.stride,move,fast,fall,mounted,climb,slide,leap,lunge,lateral,forward,dodge,.033*ready*build,advance)
  step(1,bodyY,p.stride,move,fast,fall,mounted,climb,slide,leap,lunge,lateral,forward,dodge,.033*ready*build,advance)

  let mainPitch=0,mainTurn=0,mainTilt=0
  for(let j=0;j<2;j++){
    const right=j===0,sign=right?1:-1,i=3+j*3
    const armSwing=sign*phase*move*(.31+.69*forward)
    const hand=sign===side
    let x=sign*(right?.342:.326),y=.143+.085*move+.087*armSwing+.01*idle,z=.263-.192*armSwing
    let pitch=.813-.153*armSwing,turn=.371*sign,tilt=-.321*sign,elbow=.382,poleY=-.71
    if(mounted){x+=.117*sign;y+=.085;z+=.044;pitch=.411;tilt=-.54*sign}
    if(!right&&!axes){
      x=-.34-Number(mounted)*.084;y=.261+.043*move;z=.321-.083*armSwing
      pitch=-.1+.098*move;turn=-.657;tilt=.182
      if(!shield){x+=.049;y-=.079;z-=.016;turn=-.292}
    }
    if(courier&&right){x=.378;y=.394-.112*armSwing;z=.262;pitch=.153;tilt=-.197}
    if(staff&&right){x=mounted?.519:.341;y=mounted?.289:.147;z=mounted?.377:.28;pitch=.136;tilt=mounted?.036:-.178}
    if(maul&&right){x=mounted?.417:.026;y=.302;z=.41;pitch=.74;tilt=-.543}
    if(maul&&!right&&mounted){x=-.217;y=.266;z=.339;pitch=.411;tilt=.24}
    if(bow&&right){x=.246;y=.215-.113*armSwing;z=.297-.177*armSwing;pitch=.25}
    if(bow&&!right){x=mounted?-.505:-.378;y=(mounted?.289:.186)+.025*armSwing;z=.292;pitch=.148;turn=-.168;tilt=mounted?-.077:.617}
    if(ready&&!bow){
      if(right){
        y-=.101*weapon*ready
        pitch+=ready*(.24+weapon*1.024)
        tilt-=.137*ready*cloth
        x+=.067*ready*bearing
      }else{
        y+=.121*bearing*ready
        pitch+=.201*ready*weapon
        turn+=.361*ready*cloth
        tilt+=.251*ready*weapon
      }
    }
    if(climb){
      x=sign*.173;y=.65-.267*sign*phase;z=.344-.081*max(0,sin(u)*sign)
      pitch=1.465;turn=sign*.13;tilt=sign*1.31;elbow=.94
    }else if(fall>0){
      x=blend(x,sign*.65,fall);y=blend(y,.128+.16*sign,fall);z=blend(z,-.067,fall)
      pitch*=1-fall;turn*=1-fall;tilt=blend(tilt,-sign*(mounted?2.517:1.885),fall)
    }else if(aiming>0){
      if(right){
        const travel=.509*(1-draw)
        // Anchor the nock beside the cheek. The high outside elbow clears
        // the neck as the rider leans over the near side of the saddle.
        x=blend(x,mounted?-.041-.36*travel:.087,aiming)
        y=blend(y,.611+travel*sin(p.aim),aiming);z=blend(z,(mounted?.196:.135)+travel*cos(p.aim),aiming)
        pitch=blend(pitch,-p.aim,aiming);turn=blend(turn,.235,aiming);tilt=blend(tilt,-.181,aiming)
        elbow+=1.334*aiming;poleY+=.533*aiming
      }else{
        x=blend(x,mounted?-.291:.089,aiming)
        y=blend(y,.579+.689*sin(p.aim),aiming);z=blend(z,(mounted?.17:.129)+.703*cos(p.aim),aiming)
        pitch=blend(pitch,-p.aim,aiming);turn*=1-aiming;tilt=blend(tilt,mounted?-.271:slide?.518:.056,aiming)
      }
    }else if(swing>0&&hand&&cavalry){
      // Cut outside the poll and down through infantry height, carrying the
      // tip past the knee. Long weapons leave room for the butt of the haft.
      x=x*(1-swing)+side*((reverse?.419:thrust?.497:longGrip?.588:.52)*wind+
        (longGrip?.535:.455)*contact+(thrust?.563:.747)*follow)
      y=y*(1-swing)+(reverse?.754:thrust?.269:.807)*wind+.155*contact+(thrust?.171:.016)*follow
      z=z*(1-swing)+(reverse?.296:thrust?.087:-.089)*wind+.768*contact+(thrust?.637:.271)*follow
      pitch=pitch*(1-swing)+(reverse?.476:thrust?1.361:longGrip?-.538:-.793)*wind+
        (thrust?1.885:2.036)*contact+(thrust?2.12:2.59)*follow
      turn=turn*(1-swing)+side*((reverse?-.217:.009)*wind+.018*contact+(thrust?.217:longGrip?.274:.892)*follow)
      tilt=tilt*(1-swing)+side*((reverse?.202:thrust||longGrip?-.176:-.55)*wind-.019*contact-(thrust||longGrip?.044:.419)*follow)
      elbow+=.396*wind;poleY+=.337*wind
    }else if(swing>0&&hand){
      const wx=maul?.289:thrust?.464:reverse?-.178:.483,wy=thrust?.243:reverse?.507:.802,wz=thrust?-.083:reverse?.427:-.095
      const lift=thrust?1.156:reverse?.896:-.883,windYaw=reverse?-.782:thrust?.264:-.143
      x=x*(1-swing)+side*(wx*wind+(bow?.248:.049)*contact+(bow?.095:thrust?.182:reverse?.667:maul?-.103:-.226)*follow)
      y=y*(1-swing)+wy*wind+(thrust?.346:.404)*contact+(thrust?.365:reverse?.288:.12)*follow
      z=z*(1-swing)+wz*wind+.955*contact+(thrust?.771:reverse?.196:.497)*follow
      pitch=pitch*(1-swing)+lift*wind+(bow?1.694:1.622)*contact+(thrust?1.64:reverse?1.869:bow?2.302:2.269)*follow
      turn=turn*(1-swing)+(bow?.242*contact:0)+side*(windYaw*wind+(thrust?-.147:reverse?1.102:-.718)*follow)
      tilt=tilt*(1-swing)+side*((reverse?.61:maul?-.189:-.473)*wind+(bow?-.076:0)*contact+(reverse?-.435:thrust?.051:.328)*follow)
      elbow+=.436*wind;poleY+=.364*wind
      if(maul){
        // Carry the haft around the shoulder, leaving the elbow a continuous
        // bending plane even at a full sprint or during a sidestep.
        const arc=wind*(1-wind)
        x+=.296*arc;z+=.736*arc;elbow+=.811*wind
      }
    }else if(swing>0){
      x+=sign*(.123*swing+.052*contact);y-=(reverse?.129:.022)*wind+.082*follow
      z+=(reverse?-.217:.058)*wind-.22*contact-.248*follow
      turn+=sign*(.327*swing+.237*follow);tilt+=sign*.181*wind
    }else if(block){
      if(!right&&shield){x=-.078;y=.351;z=.621;pitch=-.072;turn=-.14;tilt=.056}
      else {x=sign*.217;y=.412;z=.432;pitch=.321;turn=-.056;tilt=sign*.962}
    }else if(charge>0){
      if(right){
        x=blend(x,mounted?.518:.386,charge);y+=.433*charge-.15*lance;z+=.415*lance
        pitch=blend(pitch,-.194,charge)+(1.765-p.aim)*lance
        turn*=1-charge;tilt*=1-charge
      }else{x-=.138*charge;y+=.26*charge;z+=.201*charge-.327*lance}
    }else if(bash>0){
      if(!right){x=blend(x,-.055,bash);y+=.086*bash;z+=.472*bash;turn*=1-bash}
      else{x+=.157*bash;z-=.142*bash;tilt-=.175*bash}
    }else if(hook>0){
      if(right){x-=.216*hook;z+=.465*hook*(1-ease((v-.42)/.271));pitch+=.721*hook;turn-=.644*hook}
      else {x-=.133*hook;z-=.13*hook}
    }else if(cast>0){
      if(maul){
        x+=.083*cast;y+=.641*cast-.834*slam;z+=.291*slam
        pitch-=1.15*cast-2.89*slam;tilt*=1-cast
      }else{x+=sign*.132*cast;y+=cast*(right?.705:.295);z+=.035*cast;pitch-=.382*cast;tilt-=sign*.297*cast}
    }else if(leap>0){
      x+=sign*.315*leap;y+=.254*leap;tilt-=sign*.523*leap
    }
    if(hit){x+=sign*.263*hit;y+=.212*hit;z-=.226*hit;pitch-=.6*hit}
    if(dodge){
      x=blend(x,sign*(right?.244:.195),dodge)
      y=blend(y,.337,dodge)
      z=blend(z,right?.366:.521,dodge)
      if(right&&!bow){pitch=blend(pitch,.352,dodge);tilt=blend(tilt,.722,dodge)}
      if(!right&&bow)tilt=blend(tilt,1.121,dodge)
    }
    if(right&&paired){
      mainPitch=pitch;mainTurn=turn;mainTilt=tilt
      // Both hands must reach the same rigid haft. Project the front grip
      // into the intersection of the two shoulder reach spheres before IK.
      const l=.203*cos(tilt),dx=l*sin(turn)*sin(pitch)-.203*cos(turn)*sin(tilt)
      const dy=l*cos(pitch),dz=l*cos(turn)*sin(pitch)+.203*sin(turn)*sin(tilt)
      for(let h=0;h<4;h++){
        const rear=h%2===1
        r.point(1,rear?-.238:.238,.493,0,0)
        const vx=x-r.X-(rear?dx:0),vy=y-r.Y-(rear?dy:0),vz=z-r.Z-(rear?dz:0)
        const d2=vx*vx+vy*vy+vz*vz
        if(d2>.606*.606){
          const d=sqrt(d2),w=d-.606
          const t=w*w/((w+.035)*d)
          x-=vx*t;y-=vy*t;z-=vz*t
        }
      }
    }else if(!right&&paired){
      r.point(5,0,-.203,0,0)
      x=r.X;y=r.Y;z=r.Z;pitch=mainPitch;turn=mainTurn;tilt=mainTilt
    }
    r.point(1,sign*(maul||axes?.238:.216)*(1+.048*build),.493,0,0)
    r.limb(i,0,r.X,r.Y,r.Z,x,y,z,sign*elbow,poleY,-1,.312,.332,true,paired?0:.052)
    r.bone(i+2,0,r.X,r.Y,r.Z,pitch,turn,tilt)
  }
  const flap=sin(t*5.38+u)*(.021+.057*s)
  const trail=mounted?(.684+.281*s)*(1-fall):.18+.565*move*max(.286,forward)+.407*leap+.505*Number(slide)+.231*dodge
  const anchor=sash?-.078:0,upper=short?.682:sash?.893:1
  r.bone(17,1,anchor,.531,-.121,trail+flap-.15*fall+.085*ready*cloth,
    -.107*yaw+(sash?-.111:0),.031*move*cos(u)-.323*lateral*move+(sash?-.103:0))
  r.bone(18,17,0,-.471*upper,0,.033-.067*s+flap+(.069+.112*s)*sin(4.47*t-u),
    .019*sin(t*2)+.071*cloth,.074*cloth+.037*sin(t*4.12-u))
  if(climb||bow){
    if(look!=='kesh')r.bone(15,0,.246,.062,.014,-2.122,-.08,-.084)
    else hidden(15)
    if(shield)r.bone(16,17,-anchor,-.313,-.054,0,PI,0)
    else hidden(16)
  }else{
    const edge=maul?-1.31*swing:shield?reverse?-.44*wind-.68*follow:
      thrust?-.68*wind-.338*contact-.26*follow:.182*wind-1.35*contact-.733*follow:0
    r.bone(15,5,0,0,0,0,edge)
    r.bone(16,8,0,0,0)
  }
  if(slide)r.bone(20,0,0,.178-bodyY,.117,PI*.5)
  else if(lead)r.bone(20,2,0,.258,-.033,.214*s+.087*sin(7.19*t+u),.061*sin(t*5.53)+.119*lateral*s,-.091+.06*sin(t*4.26))
  else hidden(20)
  if(bow&&!climb)bowPose(draw,release,p.aim,mounted)
  else {hidden(19);hidden(21);hidden(22)}
  if(helm===1||helm===2){
    r.bone(23,2,0,helm===1?.004:.018,0,.042*cloth,0,.041*build)
    const q=helm===1?1.078:.913
    r.fit(23,q,1+.036*bearing,q)
  }else hidden(23)
  if(lead){
    r.fit(17,1.085,1,1)
    r.fit(18,1.085,1.133,1)
  }
  if(dress){
    r.fit(1,1+.051*build,1,1+.036*build)
    r.fit(2,1+.047*cloth,1+.061*bearing,1+.045*build)
    r.fit(16,(small?.733:tall?.858:1)+.054*weapon,(small?.691:tall?1.114:.947)+.063*weapon,1)
    if(bare){hidden(17);hidden(18)}
    else{
      const width=(sash?.542:short?.899:1)+.09*cloth
      r.fit(17,width,upper,1)
      r.fit(18,width,(short?.391:sash?.863:1)+.134*build,1)
    }
  }
}


