import { r, carry as flow } from './rig'
import { horse, saddle, tack } from './gait'
import { planFeet, plantFeet, rungDepth, rungHeight, rungPhase, rungSwing } from './steps'
import type { Look, Pose } from './types'

const {sin,cos,PI,sqrt,min,max,abs}=Math,T=PI*2
const clamp=(v:number)=>min(1,max(0,v))
const ease=(v:number)=>{const u=clamp(v);return u*u*(3-2*u)}
const blend=(a:number,b:number,t:number)=>a+(b-a)*t
export const sizes={warden:1,raider:1.083,pikeman:1.112,climber:1.031,serin:.988,kesh:.995,tor:.859,vela:.98,rider:1.047,vark:1.148,runner:1,rusk:.927,gorv:1.13,
  goblin:.8,hillman:1.05,mauler:1.2,bowman:.965,troll:1}
/** The later levies borrow a bearing. Their size and shoulders are their own. */
export const stances:Partial<Record<Look,Exclude<Look,'horse'>>>={goblin:'climber',hillman:'tor',mauler:'tor',gorv:'tor',bowman:'rusk',troll:'climber'}
const acts={idle:0,ride:0,climb:1,swing:2,shoot:3,block:4,hit:5,fall:6,leap:7,cast:8,slide:9}
/** Seconds to settle into each of those from whatever came before. */
const settle=[.18,.24,.13,.13,.13,.085,.15,.1,.15,.18]
const hidden=(id:number)=>r.hide(id)

function bowPose(draw:number,release:number,aim:number,unslung:number) {
  r.bone(21,8,0,0,0)
  r.point(21,0,0,-.14,0)
  const cx=r.X,cy=r.Y,cz=r.Z
  r.point(5,0,0,0,0)
  const x=blend(cx,r.X,draw),y=blend(cy,r.Y,draw),z=blend(cz,r.Z,draw)
  if(draw>0)r.bone(19,0,x,y,z,-aim)
  else r.bone(19,21,0,0,-.14)
  if(draw>.985&&release<=0){
    // Solve from the nock to the actual shelf after both elbows have been
    // limited by reach. This also keeps the shaft on a canted bow in a slide.
    r.point(21,.029,.065,.004,0)
    const dx=r.X-x,dy=r.Y-y,dz=r.Z-z
    r.bone(22,0,x,y,z,-Math.atan2(dy,sqrt(dx*dx+dz*dz)),Math.atan2(dx,dz))
  }else hidden(22)
  if(unslung<1){
    const k=max(.001,unslung)
    r.fit(21,k,k,k);r.fit(19,k,k,k)
  }
}

/** Keep the second fist on the wood. If the shoulder cannot reach the usual
 * place on the haft, slide along to the nearest place it can. */
function haft(grip:number,armBase:number,lo:number,hi:number){
  r.point(5,0,0,0,0)
  const x=r.X,y=r.Y,z=r.Z
  r.point(5,0,1,0,0)
  const a=r.X-x,b=r.Y-y,c=r.Z-z
  r.point(1,-armBase,.493,0,0)
  const u=x-r.X,v=y-r.Y,w=z-r.Z
  const along=a*u+b*v+c*w,free=along*along-u*u-v*v-w*w+.6425*.6425
  if(free<=0)return max(lo,min(hi,-along))
  const root=sqrt(free)
  return max(lo,min(hi,max(-along-root,min(-along+root,grip))))
}

/** No allocations in the per-actor loop. Positions are measured from the
 * pelvis; pose writes rigid affine rows directly to the skinning texture. */
export function pose(who:Look,p:Pose,out:Float32Array,offset=0):void {
  r.out=out;r.start=offset
  if(who==='horse'){horse(p);return}
  const look=stances[who]??who,ogre=who==='mauler'||who==='troll'||who==='gorv'
  const a=p.action,t=p.time,v=clamp(p.progress),s=clamp(p.speed),u=p.stride*T
  const mounted=p.mounted||a==='ride',climb=a==='climb',slide=a==='slide',k=sizes[who]
  const courier=look==='runner',staff=look==='vela',maul=look==='tor',axes=look==='vark'
  const hunter=look==='rusk'
  const archer=look==='kesh'||hunter,warlord=who==='gorv'
  const bow=!staff&&(archer||p.bow||a==='shoot')
  const pike=look==='pikeman',climber=look==='climber',rider=look==='rider'
  const assault=look==='raider'||pike||climber
  const orc=assault||axes||courier||hunter||ogre
  const shield=look==='warden'||look==='raider'||look==='serin'||rider
  const line=look==='warden'||assault
  const lead=(look==='warden'||look==='raider')&&p.style===0
  const shoulder=(who==='troll'?.355:ogre?.298:maul?.248:hunter?.216:axes?.276:orc&&!courier?pike||climber?.248:.289:.216)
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
  const coat=dress?p.style!%13:0,helm=dress?(bits>>>19)%5:0
  const bare=coat===4||coat===5||coat===9,short=coat===1||coat===6||coat===11,sash=coat===2||coat===10
  const small=dress&&(bits&7)<3,tall=dress&&(bits&7)>5
  const carry=assault&&!mounted&&!climb&&!bow&&a!=='fall'?clamp(p.carry||0):0
  const rail=a==='idle'&&!mounted?p.rail:undefined
  const fork=a==='idle'&&!mounted?p.fork:undefined
  const press=fork?ease((fork.progress-(fork.lift?.06:.29))/(fork.lift?.66:.67)):0
  const inner=(p.carrySide??1)<0?-1:1
  const couched=rider&&mounted&&!bow?clamp(p.charge??ease((s-.526)/.43)):0
  const travel=mounted||climb||slide?0:p.travel||0
  const lateral=sin(travel),forward=cos(travel),push=p.push??0,slip=p.slip??0
  const retreat=clamp(p.evade||0)
  const dodge=mounted||a==='fall'||climb||slide?0:ease((1-retreat)/.283)*ease(retreat/.588)
  const fast=ease((s-.42)/.53),move=climb||mounted||slide||a==='leap'?0:s
  const hops=p.hops??1,span=v*hops
  const fall=a==='fall'?ease(v):0,arc=a==='leap'?sin(PI*span):0
  // The scout rolls through each contact. The others land and rebound flat.
  const leap=look==='kesh'?(sqrt(arc*arc+.019)-.1378)/.8716:abs(arc)
  // Each interior waypoint is a single-shoe spring, alternating left and
  // right. The final leg unfolds to a normal two-foot landing.
  const vault=a==='leap'&&look==='kesh'?ease(span/.491)*ease((hops-span)/.491):0
  const support=vault?cos(PI*span):0
  const load=vault*support*support
  const hit=a==='hit'?ease(v/.219)*(1-ease((v-.286)/.714)):0,block=a==='block'?1:0
  const force=hit*max(-1,min(1,p.hitSide??(p.variant%2===1?.87:-.69)))
  const bank=climb||slide||fall?0:max(-1,min(1,(p.turn??0)/(mounted?2.7:6.1)))*(.37+.63*s)
  const cast=a==='cast'?sin(PI*v):0
  const charge=staff&&a==='shoot'?ease(v/.46)*(1-ease((v-.819)/.181)):0
  const lance=charge*ease((v-.51)/.284)
  const bash=look==='warden'?cast*cast:0
  const hook=assault&&!pike?cast:0
  const brace=pike&&cast&&!mounted&&!bow
  const set=brace?ease(v/.213)*(1-ease((v-.228)/.192)):0
  const drive=brace?ease((v-.228)/.192)*(1-ease((v-.691)/.309)):0
  const rebound=brace?sin(PI*clamp((v-.42)/.249)):0
  // The warlord does not strike the ground. He calls the host.
  const horn=warlord&&a==='cast'?ease(v/.25)*(1-ease((v-.76)/.24)):0,quake=maul&&!warlord
  const breath=horn*ease((v-.24)/.09)*(1-ease((v-.68)/.1))
  const slam=quake&&cast?ease((v-.313)/.247)*(1-ease((v-.631)/.369)):0
  const hoist=quake&&cast?ease(v/.292)*(1-ease((v-.313)/.247)):0
  const rally=look==='serin'&&cast?ease(v/.421)*(1-ease((v-.642)/.358)):0
  const signal=staff&&cast?ease((v-.214)/.206)*(1-ease((v-.652)/.348)):0
  const lift=staff&&cast?ease(v/.214)*(1-ease((v-.214)/.206)):0
  const shot=bow&&a==='shoot',salvo=p.slideDraw??0
  const release=shot?ease((v-.799)/.114):slide?ease((salvo-.799)/.114):0
  const aiming=shot?ease(v/.221)*(1-ease((v-.814)/.186)):slide?.31+.69*ease(salvo/.19)*(1-ease((salvo-.833)/.167)):0
  // String contact and pull are separate. Catch the string as the bow
  // comes up, then extend the leading arm and bring the nock to the face.
  const draw=(shot?ease((v-.166)/.052):slide?ease((salvo-.066)/.073):0)*(1-release)
  const pull=shot?ease((v-.216)/.368):slide?ease((salvo-.146)/.569):0
  const variant=abs(p.variant)%3
  // The cutting and follow-through intervals overlap. At the damage frame
  // the tip is already travelling through the target, rather than pausing.
  const swing=a==='swing'?ease(v/.269)*(1-ease((v-.736)/.264)):0
  const cut=ease((v-.34)/.305),tail=ease((v-.557)/.214)
  const wind=swing*(1-cut),contact=swing*cut*(1-tail),follow=swing*tail
  // A heavy blow is drawn from the hips and carried through with the back.
  const heft=p.heavy&&a==='swing'&&!mounted&&!bow?1:0
  const rush=axes&&p.rush&&swing&&!mounted,riposte=look==='serin'&&p.riposte&&swing&&!mounted&&!bow
  const backhand=variant===1&&!maul&&!staff&&!bow&&!pike&&!rider&&!rush&&!riposte
  const thrust=(variant===2||pike||rider)&&!maul&&!staff&&!bow&&!riposte
  const reverse=backhand&&!axes
  const cavalry=mounted&&!axes&&!courier
  const longGrip=bow||staff
  const paired=(maul||pike)&&!bow&&!mounted&&!climb&&fall===0&&carry===0&&!fork&&!rail&&!(warlord&&a==='cast')
  const grip=maul?-.203:.477
  // Slung weapons travel in the hand as far as the belt or the shoulder.
  const slung=climb||bow&&!archer||!!fork||!!rail||carry>.5
  const spine=pike||rider||staff||maul
  const poise=p.poise
  const key=acts[a]+(mounted?16:0)+(bow?32:0)+(slung?64:0)+(rail?128:0)+(fork?256:0)+(carry>0?512:0)+(p.ladderY!==undefined?1024:0)+
    (a==='swing'?2048*(1+abs(p.variant)%3):0)+(p.rush?16384:0)+(p.riposte?32768:0)+(p.heavy&&a==='swing'?65536:0)
  let sling=slung?1:0
  if(poise){
    const old=poise.key,span=max(settle[acts[a]],((old^key)&16)?.34:0,((old^key)&32)?.2:0)
    const dt=flow.begin(poise,who,key,t,v,span,paired)
    if(poise.stow<0)poise.stow=sling
    const rate=dt/.38*(a==='swing'||a==='shoot'||a==='block'?2.3:climb?1.5:1)
    sling=poise.stow=slung?min(1,poise.stow+rate):max(0,poise.stow-rate)
  }else flow.begin(undefined,who,key,t,v,0,paired)
  const reach=ease(1-abs(2*sling-1)),inHand=sling<.5
  const side=bow||axes&&backhand?-1:1
  const phase=cos(u),idle=sin(t*2.67+p.variant)
  const ready=(dress?1:0)*(1-max(climb?1:0,aiming,swing,hit,block,cast,fall,dodge))*(1-.587*move)
  const walk=.02*move*cos((p.stride-.185)*2*T)*(1-.246*abs(lateral))
  const advance=brace?drive:a==='swing'?ease((v-.261)/.326)*(1-ease((v-.742)/.258)):-1
  const lunge=fork?(fork.lift?.062:.176)*press:mounted?0:((thrust?.31:.252)*contact+.171*follow-(thrust?.143:.086)*wind+.114*bash+.103*hook+.085*slam+
    .324*drive-.121*set-.037*rebound)*(1-.57*move)
  const crouch=orc?(hunter?.097:pike?.034:climber?.089:axes?.084:look==='raider'?.091:.068)*(1-.33*move):maul?.063*(1-.49*move):0
  const hunch=orc&&!mounted&&!climb?(climber?.298:pike?.18:axes?.238:look==='raider'?.277:.195)*(1-.61*aiming-.25*swing)*(1-fall):0
  const over=clamp(p.over||0),dismount=climb?sin(PI*over):0
  let weight=mounted?blend(saddle(p),.171,fall)+.148*sin(PI*fall):slide?.507:climb?.924-.146*dismount:
    blend(.927-crouch+.005*idle-.032*move-walk-(thrust?.113:.061)*wind-.071*follow-.065*block-.072*hit-.109*leap-.378*max(0,lunge)-
      .178*slam-.235*dodge-.013*ready*abs(bearing)-.162*set-.071*drive-.139*load,.17,fall)
  let lean=.055+(.068+.11*forward)*move+.073*Number(mounted)+(thrust?.297:.235)*contact+(cavalry?.369:.247)*follow-.278*hit-(reverse?.014:.159)*wind+
    .122*block+.147*leap+.071*Number(slide)-.037*fall+.008*idle+.368*slam+.141*bash+.117*lance+
    (.274+.194*forward)*dodge+.049*ready*build+hunch+(look==='kesh'&&!mounted&&!climb?.085*move*(1-aiming):0)
  let yaw=climb?.15*phase:fall?.085*fall:
    .122+.154*phase*move+.121*block+(.621+.272*pull)*aiming+.246*bash-.315*hook-.463*lance+
    .256*ready*bearing+.13*lateral*move+(.181*lateral-.176*forward)*dodge+
    (cavalry?(reverse?-.431:.668):reverse?-.97:maul?.412:.874)*wind*side-(cavalry?.393:maul?.389:.754)*contact*side-
    (cavalry?-.117:thrust?.497:reverse?-.337:maul?.521:1.082)*follow*side
  let roll=.023*move*sin(u)+.059*hit+(reverse?-.123:.117)*wind*side-(cavalry?.28:.093)*contact*side+
    (cavalry?-.389:reverse?-.115:.051)*follow*side+.161*Number(slide)+
    .053*ready*weapon-lateral*(.102*move+.306*dodge)+(mounted?.267*aiming:0)
  // Bearing. Each fighter stands, breathes and walks in a manner of their own.
  // It fades out under every attack so that reach and timing stay the same.
  const still=a==='idle'&&!mounted&&!rail&&!fork?(1-carry)*(1-dodge):0
  const calm=still*(1-ease(s/.3)),gait=still*move
  const slow=sin(t*.83+p.variant*2.1),glance=sin(t*.47)+.5*sin(t*.79+1.3)
  if(look==='serin'){lean-=.052*calm;yaw+=.045*slow*calm;roll+=.014*slow*calm;lean+=.02*gait}
  else if(look==='kesh'){
    // Back tension grows through the draw and leaves with the arrow.
    const held=shot&&!mounted?pull*(1-release):0,loose=shot&&!mounted?release*(1-ease((v-.86)/.14)):0
    lean-=.052*held-.035*loose;yaw+=.034*held-.05*loose;weight-=.014*held
    // Coil over the planted shoe, open the hips at the top of each arc.
    lean+=.17*load-.09*vault*leap;yaw+=.19*support*vault;roll-=.085*support*vault;weight-=.034*load
    if(slide){roll+=.045*sin(t*4.7)+.03*sin(t*8.3);lean+=.028*sin(t*6.1);weight+=.011*sin(t*13)}
weight-=.021*calm;yaw+=.085*glance*calm;lean+=.036*calm+.05*gait;roll*=1-.45*gait}
  else if(maul){
    // Short legs, a great deal of iron. The hips roll over each planted boot.
    roll+=.042*slow*calm+.074*sin(u)*gait;yaw+=.075*phase*gait
    weight-=.013*(.5+.5*sin(t*1.7))*calm+.026*abs(phase)*gait;lean+=.05*gait
  }else if(staff){
    lean+=(.058+.014*slow)*calm-.03*gait;roll+=.026*slow*calm;weight+=.6*walk*gait
  }else if(rider)lean-=.04*calm
  else if(orc){
    const heave=max(0,sin(t*2.05+p.variant)),big=axes?1.35:hunter?.6:1
    lean+=(.043*heave*heave+.018*slow)*calm*big+.055*gait*big
    yaw+=(.05*slow+.03*glance)*calm+.082*phase*gait*big
    roll+=(.021*slow)*calm+.047*sin(u)*gait*big
    weight-=.011*heave*calm+(hunter?.034:.016)*gait
  }
  if(maul&&!mounted){
    // The hammer is hauled up from the heels and lands with the whole body.
    lean+=-.13*wind+.012*contact+.14*follow;weight-=.03*wind+.004*contact+.058*follow
  }
  if(staff&&!mounted){lean-=.12*lift+.07*charge*(1-lance)-.1*lance;yaw-=.16*lift;roll+=.05*lift}
  if(axes&&!mounted&&!rush){roll-=.06*wind*side-.05*follow*side;weight-=.03*follow}
  if(pike&&paired){
    // The leading shoulder reaches forward on the thrust. A crossing sword
    // slash rotates the chest the opposite way and folds this elbow inward.
    yaw=yaw*(1-swing)-.437*wind+.754*contact+.528*follow
    roll=roll*(1-swing)-.082*wind+.116*contact+.071*follow
    if(brace){
      lean=lean*(1-set-drive)+.273*set+.574*drive-.072*rebound
      yaw=yaw*(1-set-drive)-.419*set+.811*drive
      roll=roll*(1-set-drive)-.094*set+.071*drive
    }
  }
  if(rider&&!bow){lean+=.142*couched;roll-=.081*couched}
  if(rally){lean-=.163*rally;yaw+=.267*rally;roll-=.119*rally}
  if(signal){lean+=.142*signal;yaw+=.307*signal;roll+=.079*signal}
  if(vault){
    lean+=.217*load+.083*vault
    yaw+=.266*vault*sin(PI*span)
    roll-=.171*vault*support
  }
  if(riposte){lean+=.24*wind-.357*follow;roll-=.211*wind+.207*follow}
  if(rush){
    lean+=.143*swing
    yaw=yaw*(1-swing)+.118*phase*swing+.251*wind-.388*contact+.233*follow
    roll=roll*(1-swing)+.127*wind-.167*contact+.102*follow
  }
  if(carry){
    // The oak bears on the shoulder cap. Soften the step underneath it
    // instead of driving a rigid rail up through the clavicle every stride.
    weight=blend(weight,1.424/k-.587+.007*cos(2*u)*move,carry)
    lean=blend(lean,.109+.027*move,carry)
    yaw=blend(yaw,.03*phase*move,carry)
    roll=blend(roll,.029*inner,carry)
  }
  if(rail){
    const squat=ease((1.117-rail.y)/.788)
    weight=blend(weight,.92-.517*squat,rail.hold)
    lean=blend(lean,.143+.688*squat,rail.hold)
    yaw*=1-rail.hold;roll*=1-rail.hold
  }
  if(fork){
    weight=fork.lift?.612+.29*press:.778+.053*press
    lean=fork.lift?.536-.473*press:.224+.389*press
    yaw=.376-.131*press
    roll=-.074+.091*press
  }
  if(climb){
    // Hunch over the rail when stepping onto the landing. Cresting orcs
    // should keep their forward weight even while the hands are letting go.
    lean=.319+.231*dismount-.172*over+(orc?.093+.118*over:0)
    yaw=.097*phase-.283*dismount
    roll=.039*phase+.119*dismount
  }
  if(staff&&!climb&&!mounted)lean-=(1-fall)*(.076+.063*move+.074*charge)
  if(heft){lean+=(.13*contact+.1*follow-.17*wind)*heft;yaw+=.2*wind*side;weight-=.055*(wind+contact)}
  if(horn){lean+=.05*horn-.2*breath;yaw=yaw*(1-.6*horn)+.1*horn;weight+=.02*breath}
  // Throw the weight ahead into a start, sit back on the heels to stop.
  lean+=.17*push*(mounted?.5:1);roll-=.15*slip*(mounted?.3:1)
  if(!mounted&&!climb&&!fall)weight-=.028*min(1,abs(push)+abs(slip))
  lean-=.084*hit*(1-abs(force))
  yaw+=.33*force-.143*bank
  roll+=.227*force-.138*bank
  const pivot=p.heading!==undefined&&!mounted&&move<.241&&!dodge&&!carry&&(a==='idle'||a==='block')?
    ease((abs(p.turn??0)-.173)/1.028)*(1-ease((move-.019)/.222)):0
  const transfer=pivot?.037*pivot*sin(4*p.heading!):0
  let shift=mounted?-1.122*fall+.067*bank:(.032*sin(u)*move-.023*block+.094*lateral*dodge-.048*force-.019*bank+transfer)*(1-carry)
  const spread=(orc?.05:maul?.043:0)*(1-.59*move)+.027*ready*build
  let bodyY=planFeet(p,k,weight,shift,move,fast,fall,mounted,climb,slide,leap,lunge,
    lateral,forward,dodge,spread,advance,pivot,vault,support)
  let ahead=mounted?-.04-.178*fall:(lunge+.061*forward*dodge)*k,rootY=mounted?bodyY:bodyY*k
  // On his back, half turned to either side, or on his face.
  const fell=mounted?0:p.fell??0,spin=[0,1,-1.15,.35][fell]*fall
  let topple=(fell===3?1.49:-1.527)*fall,heel=mounted?.325*sin(PI*fall):0
  if(poise){
    lean=flow.to(0,lean);yaw=flow.to(1,yaw);roll=flow.to(2,roll)
    rootY=flow.to(3,rootY);bodyY=mounted?rootY:rootY/k
    shift=flow.to(4,shift);ahead=flow.to(5,ahead);topple=flow.to(6,topple);heel=flow.to(7,heel)
  }
  r.bone(0,-1,shift,rootY,ahead,topple,spin,heel,k)
  r.bone(1,0,0,0,0,lean,yaw,roll)
  const nod=-.83*lean-.65*p.aim*max(aiming,charge)+.056*move-.095*Number(climb)-.18*hit+.091*ready*cloth-.164*rally+.091*signal+.1*horn-.2*breath-.08*push
  const gaze=-.84*yaw+.047*sin(t*1.3+p.variant)*(1-s)+(look==='kesh'?.17*glance*calm:0)+(orc?calm*(.09*glance+.13*ease((sin(t*.71+p.variant*1.9)-.86)/.09)):0)+.204*ready*weapon+.162*bank+.277*force
  const cock=-.63*roll+.23*fall+.158*force
  r.bone(2,1,0,orc?.563:.571,orc?.091:.023,flow.to(8,nod),flow.to(9,gaze),flow.to(10,cock))
  plantFeet(bodyY,rootY,k,slide,p)

  let mainPitch=0,mainTurn=0,mainTilt=0
  const wary=move*(1-forward)*.5*(1-dodge)*(a==='idle'||a==='block'?1:0)*(mounted?0:1)
  // Where the slung weapon sits, and how far up the haft the hand takes it.
  const slingX=maul?.03:spine?.071:.246,slingY=maul?-.06:spine?.071:.062,slingZ=spine?maul?-.2:-.183:.014
  const slingPitch=spine?-.282:4.161,slingTurn=spine?0:-.08,slingTilt=maul?-.62:spine?-.23:-.084
  const high=spine?(maul?.42:.56):0,slide1=high*reach
  for(let j=0;j<2;j++){
    const right=j===0,sign=right?1:-1,i=3+j*3
    const armSwing=sign*phase*move*(.31+.69*forward)
    const hand=sign===side
    let x=sign*(right?.342:.326),y=.143+.085*move+.087*armSwing+.01*idle,z=.263-.192*armSwing
    let pitch=.813-.153*armSwing,turn=.371*sign,tilt=-.321*sign,elbow=.382,poleY=-.71
    if(axes&&!mounted&&!climb&&!bow){
      if(right){x+=.073;y-=.09;z-=.071;pitch+=.519;turn+=.243;tilt-=.131}
      else {x-=.04;y+=.071;z+=.091;pitch-=.234;turn+=.051}
    }
    if(look==='raider'&&!mounted&&!climb){
      if(right){x+=.048;y-=.038;pitch+=.091;turn+=.097}
      else {x-=.022;z+=.02}
    }
    if(look==='serin'&&right&&!mounted&&!climb){
      // Low guard with the cutting edge away from the body.
      y-=.049;z-=.041;turn+=.137;pitch+=.265;tilt+=.062
    }
    if(mounted){x+=.117*sign;y+=.085;z+=.044;pitch=.411;tilt=-.54*sign}
    if(!right&&!axes){
      x=-.34-Number(mounted)*.084;y=.261+.043*move;z=.321-.083*armSwing
      pitch=-.1+.098*move;turn=-.657;tilt=.182
      if(!shield){x+=.049;y-=.079;z-=.016;turn=-.292}
    }
    if(courier&&right){x=.378;y=.394-.112*armSwing;z=.262;pitch=.153;tilt=-.197}
    if(staff&&right){x=mounted?.519:.341;y=mounted?.289:.147;z=mounted?.377:.28;pitch=.136;tilt=mounted?.036:-.178}
    if(maul&&right){
      if(mounted){x=.417;y=.27;z=.41;pitch=.84+.084*move;tilt=-.696}
      else if(warlord){
        // The cleaver prowls ahead of him, low, its weight on the left hand.
        x=.205+.022*phase*move;y=.075+.026*sin(2*u)*move;z=.43-.02*armSwing
        pitch=1.52+.05*sin(t*1.7)*(1-move);turn=.36+.05*phase*move;tilt=-.79
      }else{
        x=.185+.02*phase*move;y=.145+.022*sin(2*u)*move;z=.415
        pitch=1.02+.06*move;turn=.34+.04*phase*move;tilt=-.86
      }
    }
    if(maul&&!right&&mounted){x=-.217;y=.266;z=.339;pitch=.411;tilt=.24}
    if(bow&&right){x=.252;y=.101-.113*armSwing;z=.186-.154*armSwing;pitch=.803}
    if(climber&&!mounted&&!bow&&!climb){if(right){pitch+=.226;tilt-=.09;y-=.043}else{y-=.068;z+=.044;turn-=.26}}
    if(staff&&!right&&!mounted){x=-.253;y=.068-.103*armSwing;z=.172-.097*armSwing;pitch=1.083}
    if(bow&&!right){x=mounted?-.505:-.378;y=(mounted?.289:.186)+.025*armSwing;z=.292;pitch=.148;turn=-.168;tilt=mounted?-.077:.617}
    if(ready&&!bow&&!pike){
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
    if(climber&&!bow&&right){
      y-=.041;z+=.129;pitch+=.521;turn+=.203;tilt-=.113
      if(ogre){x+=.07;z+=.08}
    }
    if(wary&&!bow&&!rider&&!(maul||pike)){
      // Moving off the line, the point stays between him and the enemy.
      if(right){
        x-=.055*wary;y+=(courier?-.05:.075)*wary;z+=.075*wary
        if(!staff&&!courier){pitch+=.06*wary;turn-=.24*wary;tilt+=.13*wary}
      }else if(shield){x+=.085*wary;y+=.035*wary;z+=.09*wary;turn+=.24*wary}
      else if(axes){y+=.02*wary;z+=.05*wary;turn+=.17*wary}
      else {x-=.03*wary;y+=.09*wary;z+=.06*wary}
    }
    if(climb){
      const h=p.ladderY
      if(h!==undefined){
        const scale=k*(p.scale??1),start=1.633*scale
        const phase=rungPhase(h,start,j),air=rungSwing(phase)
        const contact=rungHeight(h,start,phase,air),lift=sin(PI*air)
        x=sign*(.204+.048*lift)/scale
        y=(contact+.016+.021*lift)/scale-bodyY
        z=(rungDepth(h,contact)-.026-.152*lift)/scale
        pitch=.151;turn=sign*.054*lift;tilt=sign*PI*.5;elbow=.84;poleY=-.365
        const letGo=ease((h-7.631)/.956)*ease((h-7.247)/.697)
        const land=max(letGo,ease(over*6.1))
        x=blend(x,sign*(.378+.058*dismount),land)
        y=blend(y,.111+.178*over+.076*sign*dismount,land)
        z=blend(z,.443-.244*over,land);tilt*=1-.817*land
      }else{
        x=sign*.241;y=.294+.161*sign*phase;z=.334
        pitch=.382;turn=sign*.13;tilt=sign*.399;elbow=.51
      }
    }else if(fall>0){
      x=blend(x,sign*.65,fall);y=blend(y,.128+.16*sign,fall);z=blend(z,-.067,fall)
      pitch*=1-fall;turn*=1-fall;tilt=blend(tilt,-sign*(mounted?2.517:1.885),fall)
    }else if(aiming>0){
      const swivel=mounted?-.363:0,cs=cos(swivel),ss=sin(swivel)
      const ca=cos(p.aim),sa=sin(p.aim),handX=mounted?-.041:.087,handZ=mounted?.196:.135
      if(right){
        // The string springs forward on release. The drawing hand stays
        // by the cheek and carries back a little before the next nock.
        const travel=.324*(1-pull)-.047*release
        x=blend(x,handX+ss*travel*ca,aiming)
        y=blend(y,.611+travel*sa,aiming);z=blend(z,handZ+cs*travel*ca,aiming)
        pitch=blend(pitch,-p.aim,aiming);turn=blend(turn,.235,aiming);tilt=blend(tilt,-.181,aiming)
        elbow+=1.334*aiming;poleY+=.533*aiming
      }else{
        const cant=mounted?-.271:slide?.518:.056,horizontal=.029*cos(cant)-.065*sin(cant)
        const vertical=.029*sin(cant)+.065*cos(cant),range=.536+.118*pull
        const forward=ca*range+vertical*sa
        x=blend(x,handX-horizontal*cs+forward*ss,aiming)
        y=blend(y,.611-vertical*ca+range*sa,aiming)
        z=blend(z,handZ+horizontal*ss+forward*cs,aiming)
        pitch=blend(pitch,-p.aim,aiming);turn=blend(turn,swivel,aiming);tilt=blend(tilt,cant,aiming)
      }
    }else if(rush){
      // Cross the haft guards under the chin, throw both edges out to the
      // flanks, then trail them through the end of the charge.
      x=x*(1-swing)+sign*(.135*wind+.509*contact+.551*follow)
      y=y*(1-swing)+(.581+.074*sign)*wind+(.331+.093*sign)*contact+(.192-.141*sign)*follow
      z=z*(1-swing)+(.468-.083*sign)*wind+(.558+.227*sign)*contact+(.179-.223*sign)*follow
      pitch=pitch*(1-swing)+.644*wind+(1.369+.341*sign)*contact+(1.728+.301*sign)*follow
      turn=turn*(1-swing)+sign*(-.883*wind+(1.081-.319*sign)*contact+(1.276+.379*sign)*follow)
      tilt=tilt*(1-swing)+sign*(.14*wind-.05*contact-.28*follow)
      elbow+=.484*wind
    }else if(riposte){
      if(right){
        x=x*(1-swing)+.482*wind+.185*contact-.056*follow
        y=y*(1-swing)+.052*wind+.391*contact+.901*follow
        z=z*(1-swing)+.173*wind+.951*contact+.601*follow
        pitch=pitch*(1-swing)+2.133*wind+1.649*contact+.583*follow
        turn=turn*(1-swing)+.627*wind-.171*contact-.737*follow
        tilt=tilt*(1-swing)-.111*wind+.027*contact+.365*follow
      }else{
        x=x*(1-swing)-.123*wind-.541*contact-.497*follow
        y=y*(1-swing)+.403*wind+.261*contact+.097*follow
        z=z*(1-swing)+.559*wind+.213*contact+.107*follow
        turn=turn*(1-swing)-.211*wind-1.324*contact-1.229*follow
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
      if(heft&&!thrust){y+=.075*wind;z-=.05*wind;pitch-=.24*wind}
      // The butt of a long staff passes under the arm, not through the ribs.
      if(staff){x+=.235*contact+.2*follow+.16*4*swing*(1-swing)*tail;turn-=.2*contact;z+=.09*4*swing*(1-swing)*tail}
      else if(who==='troll'){x+=.12*contact+.13*follow;turn-=.13*contact;z+=4*swing*(1-swing)*(.06+.16*tail)}
      if(maul){
        // Carry the haft around the shoulder, leaving the elbow a continuous
        // bending plane even at a full sprint or during a sidestep.
        const arc=wind*(1-wind)
        x+=.296*arc;z+=.736*arc;elbow+=.811*wind
        // The striking corner is 23 cm below the centre of the head when
        // the haft is level. Carry it through the ribs before dropping it.
        y+=.103*contact;pitch-=.058*contact
        // Out and around on the way up and on the way home, so the butt of
        // the haft never passes through his own ribs.
        const clear=4*swing*(1-swing)*(ogre?1.35:1)
        z+=clear*(.13*(1-cut)+.2*tail);y+=.05*clear*tail
        if(variant===1){
          x+=.195*wind-.173*follow
          y-=.473*wind-.251*follow
          pitch+=1.731*wind-.517*follow;turn+=.836*wind-.349*follow
        }else if(variant===2){
          x-=.12*wind-.356*follow
          y+=.13*wind+.101*follow
          pitch+=.53*wind-.156*follow
          turn-=.536*wind-1.127*follow
        }
      }
    }else if(swing>0){
      x+=sign*(.123*swing+.052*contact);y-=(reverse?.129:.022)*wind+.082*follow
      z+=(reverse?-.217:.058)*wind-.22*contact-.248*follow
      turn+=sign*(.327*swing+.237*follow);tilt+=sign*.181*wind
    }else if(block){
      if(!right&&shield){x=-.078;y=.351;z=.621;pitch=-.072;turn=-.14;tilt=.056}
      else if(maul){x=.115;y=.385;z=.485;pitch=.42;turn=.13;tilt=-1.13}
      else {x=sign*.217;y=orc?.36:.412;z=orc?.52:.432;pitch=.321;turn=-.056;tilt=sign*.962}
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
      if(right){x-=(ogre?-.12:.216)*hook;z+=.465*hook*(1-ease((v-.42)/.271));pitch+=.721*hook;turn-=.644*hook}
      else {x-=.133*hook;z-=.13*hook}
    }else if(cast>0){
      if(warlord){
        if(right){
          // The cleaver hangs from one fist, its edge resting outside the boot.
          x=blend(x,.415,horn);y=blend(y,.04,horn);z=blend(z,.21,horn)
          pitch=blend(pitch,2.32,horn);turn=blend(turn,.22,horn);tilt=blend(tilt,-.42,horn)
        }else{
          // From the hip to the mouth. The bell swings up and out ahead.
          const dip=ease(horn/.2)*(1-ease((horn-.2)/.6))
          x=blend(x,-.36,dip);y=blend(y,.1,dip);z=blend(z,-.02,dip)
          r.point(2,0,.072,.165,0)
          x=blend(x,r.X,horn);y=blend(y,r.Y,horn);z=blend(z,r.Z,horn)
          pitch=blend(pitch,-.42-.16*breath,horn);turn=blend(turn,-.12,horn);tilt=blend(tilt,.62,horn)
          elbow=blend(elbow,1.1,horn);poleY=blend(poleY,-.25,horn)
        }
      }else if(maul){
        const k=1-hoist-slam
        x=x*k+.203*hoist+.117*slam
        y=y*k+.962*hoist+(mounted?.193:.819-bodyY)*slam
        z=z*k+.337*hoist+.661*slam
        pitch=pitch*k-.483*hoist+2.493*slam;tilt*=k
        turn=turn*k+.317*hoist+.021*slam
        if(ogre){x+=.11*slam;z+=.95*hoist*slam+.8*k*slam}
      }else if(rally&&!bow){
        if(right){
          x=blend(x,.409,rally);y=blend(y,.996,rally);z=blend(z,.421,rally)
          pitch=blend(pitch,.102,rally);turn=blend(turn,-.172,rally);tilt=blend(tilt,-.154,rally)
        }else{
          x=blend(x,-.153,rally);y=blend(y,.383,rally);z=blend(z,.599,rally)
          pitch=blend(pitch,-.14,rally);turn=blend(turn,-.321,rally)
        }
      }else if(staff){
        if(right){
          x=blend(x,mounted?.516:.331,signal);y=blend(y+.417*lift,mounted?.534:.869-bodyY,signal)
          z=blend(z+.102*lift,.348,signal);pitch=blend(pitch,-.019,signal);tilt*=1-signal
        }else{
          x=blend(x-.2*lift,-.462,signal);y=blend(y+.31*lift,.689,signal);z=blend(z,.571,signal)
          pitch=blend(pitch,-.572,signal);turn=blend(turn,.236,signal);tilt=blend(tilt,.142,signal)
        }
      }else{x+=sign*.132*cast;y+=cast*(right?.705:.295);z+=.035*cast;pitch-=.382*cast;tilt-=sign*.297*cast}
    }else if(leap>0||vault>0){
      x+=sign*.315*leap;y+=.254*leap;tilt-=sign*.523*leap
      if(vault){
        x+=sign*.143*load
        y+=load*(right?-.084:.104)
        z+=vault*((right?.179:-.157)*support-.081*leap)
        if(!right)tilt+=.382*load+.21*vault
        if(right)pitch+=.357*load
      }
    }
    if(hit){
      x+=sign*.231*hit-.117*force;y+=(right?.236:.173)*hit+.109*force*sign
      // Heavy hafts are jarred up and out, clear of a broad chest.
      z-=(ogre&&maul?.02:.226)*hit;pitch-=.6*hit;tilt+=.387*force
    }
    if(dodge){
      x=blend(x,sign*(right?.244:.195),dodge)
      y=blend(y,.337,dodge)
      z=blend(z,right?.366:.521,dodge)
      // Tuck the arm, not the weapon. It rides outside the ducking head.
      if(right&&maul){x=blend(x,.185,dodge);y=blend(y,.215,dodge);z=blend(z,ogre?.53:.43,dodge)}
      else if(right&&staff){x=blend(x,.48,dodge);y=blend(y,.38,dodge);pitch=blend(pitch,.12,dodge);turn*=1-dodge;tilt*=1-dodge}
      else if(right&&!bow){x=blend(x,.318,dodge);y=blend(y,.215,dodge);pitch=blend(pitch,.74,dodge);turn=blend(turn,.16,dodge);tilt=blend(tilt,-.4,dodge)}
      if(!right&&bow)tilt=blend(tilt,1.121,dodge)
    }
    if(pike&&paired&&right){
      // Low rear hand, split head well above the line. Sweep the shaft
      // down outside the shoulder, set the point, thrust, then recover.
      const raise=block*.43+hit*.61
      const old=.483+.067*move+.072*weapon+.019*sin(u+.4)
      x=.318+.031*move+.014*idle-.119*force
      y=.105+.018*idle+.069*raise
      z=.299+.021*phase*move+.071*block
      pitch=old+.25*raise
      turn=-.594+.126*bearing-.448*raise
      tilt=0;elbow=.66;poleY=-.86
      if(dodge){x+=.13*dodge;y+=.13*dodge;z+=.12*dodge;turn+=.2*dodge;pitch+=.45*dodge}
      if(swing){
        x=x*(1-swing)+.449*wind+.262*contact+.281*follow
        y=y*(1-swing)+.196*wind+.296*contact+.196*follow
        z=z*(1-swing)-.266*wind+.418*contact+.307*follow
        pitch=pitch*(1-swing)+1.333*wind+1.661*contact+1.744*follow
        turn=turn*(1-swing)-.402*wind-.149*contact-.231*follow
        }else if(brace){
          // Plant the rear boot, turn the point to meet a horse's breast,
          // then brace through the contact instead of instantly recoiling.
          const rest=1-set-drive
          x=x*rest+.446*set+.262*drive
          y=y*rest+.091*set+.264*drive-.041*rebound
          z=z*rest-.222*set+.477*drive-.052*rebound
          pitch=pitch*rest+1.218*set+1.413*drive+.051*rebound
          turn=turn*rest-.381*set-.139*drive
      }
    }
    if(rider&&!bow&&!climb&&fall===0){
      if(right){
        // The mounted thrust stays outboard of the horse's cheek even
        // while turning. Lower the point before the stride reaches speed.
        x=(mounted?.493:.367)+.036*idle
        y=(mounted?.187:.156)+.013*phase
        z=mounted?.277:.228
        pitch=blend(.559+.056*move,1.832,couched)
        turn=blend(.214,.028,couched)
        tilt=0
        const leanIn=cast*max(.3,couched)
        if(swing){
          x=x*(1-swing)+(mounted?.484:.394)*wind+(mounted?.476:.131)*contact+.383*follow
          y=y*(1-swing)+.13*wind+(mounted?.22:.266)*contact+.166*follow
          z=z*(1-swing)-.079*wind+.613*contact+.337*follow
          pitch=pitch*(1-swing)+(mounted?1.428:1.222)*wind+(mounted?1.881:1.615)*contact+(mounted?1.965:1.726)*follow
          turn=turn*(1-swing)+.011*wind+(mounted?.019:-.048)*contact+.091*follow
        }else if(leanIn){
          x+=.024*leanIn;y+=.012*leanIn;z+=.232*leanIn
          pitch=blend(pitch,1.861,leanIn);turn=blend(turn,.031,leanIn)
        }
        y+=.187*hit;pitch-=.553*hit
      }
    }
    if(mounted&&!right&&!bow&&!block&&!axes&&fall===0){
      tack.point(-.281,.364,.189)
      x=(tack.x-shift)/k
      y=(tack.y-bodyY)/k
      z=(tack.z+.04)/k
      pitch=.043;turn=-1.379;tilt=.123
      elbow=.53;poleY=-.68
    }
    if(carry&&sign===inner){
      // The tapered rail is 18–20 cm across at the bearers. The heel
      // of the hand meets its underside, leaving the knuckles visible.
      x=blend(x,.253*sign/k,carry)
      y=blend(y,1.426/k-bodyY,carry)
      z=blend(z,.297/k,carry)
      pitch=blend(pitch,PI*.5,carry);turn*=1-carry;tilt*=1-carry
      elbow=.898;poleY=-.26
    }
    if(rail){
      // Turn under the oak and pick it up with both hands, a forearm
      // apart. One hand moves higher as the rail tilts into the wall.
      const along=.209*sign*rail.side
      x=blend(x,along*rail.sine*rail.side/k,rail.hold)
      y=blend(y,(rail.y+along*rail.cosine-.068)/k-bodyY,rail.hold)
      z=blend(z,.403/k,rail.hold)
      pitch=blend(pitch,.232,rail.hold);turn*=1-rail.hold
      tilt=blend(tilt,-rail.side*rail.sine*1.48,rail.hold)
      elbow=.881;poleY=-.747
    }
    if(fork){
      // Drive through the rear grip. The second hand is projected onto
      // the line between the solved rear wrist and the moving rung.
      x=.226-.094*press
      y=fork.lift?.162+.292*press:.181+.112*press
      z=.248+.122*press
      if(!right){r.point(5,0,0,0,0);x=r.X;y=r.Y;z=r.Z}
      const dx=(fork.x-shift)/k-x,dy=fork.y/k-bodyY-y,dz=fork.z/k-lunge-z
      const length=max(.0001,sqrt(dx*dx+dy*dy+dz*dz))
      if(!right){
        // Stop at the line's exit from the left arm's reach sphere.
        // This keeps the hand on the wood during a fully extended press.
        r.point(1,-shoulder*(1+.048*build),.493,0,0)
        const ex=x-r.X,ey=y-r.Y,ez=z-r.Z
        const proj=(ex*dx+ey*dy+ez*dz)/length
        const reach=sqrt(max(0,proj*proj+.624**2-ex*ex-ey*ey-ez*ez))-proj
        const spacing=min(min(.313,max(.138,reach))/length,.69)
        x+=spacing*dx;y+=spacing*dy;z+=spacing*dz
      }
      pitch=Math.atan2(sqrt(dx*dx+dz*dz),dy);turn=Math.atan2(dx,dz)
      tilt=0;elbow=.865;poleY=-.796
    }
    const armBase=shoulder*(1+.048*build)
    if(poise&&right){
      x=flow.to(16,x);y=flow.to(17,y);z=flow.to(18,z);pitch=flow.to(19,pitch,true);turn=flow.to(20,turn,true);tilt=flow.to(21,tilt,true)
      elbow=flow.to(22,elbow);poleY=flow.to(23,poleY)
    }
    if(right&&reach){
      // Over the shoulder for a long haft, down to the belt for a short one.
      const c1=cos(slingTilt)*high
      const tx=slingX-sin(slingTilt)*high,ty=slingY+c1*cos(slingPitch),tz=slingZ+c1*sin(slingPitch)
      x=blend(x,tx,reach);y=blend(y,ty,reach);z=blend(z,tz,reach)
      // A sword goes home point down, past the boot. It never crosses his face.
      pitch=blend(pitch,slingPitch,reach);turn=blend(turn,slingTurn,reach);tilt=blend(tilt,slingTilt,reach)
      elbow+=reach*(spine?.5:.3);poleY+=reach*(spine?1.1:.1)
    }
    if(right&&paired&&inHand){
      mainPitch=pitch;mainTurn=turn;mainTilt=tilt
      // Both hands must reach the same rigid haft. Project the front grip
      // into the intersection of the two shoulder reach spheres before IK.
      const l=grip*cos(tilt),dx=l*sin(turn)*sin(pitch)-grip*cos(turn)*sin(tilt)
      const dy=l*cos(pitch),dz=l*cos(turn)*sin(pitch)+grip*sin(turn)*sin(tilt)
      for(let h=0;h<4;h++){
        const rear=h%2===1
        r.point(1,rear?-armBase:armBase,.493,0,0)
        const vx=x-r.X+(rear?dx:0),vy=y-r.Y+(rear?dy:0),vz=z-r.Z+(rear?dz:0)
        const d2=vx*vx+vy*vy+vz*vz
        if(d2>.606*.606){
          const d=sqrt(d2),w=d-.606
          const t=w*w/((w+.035)*d)*(1-reach)
          x-=vx*t;y-=vy*t;z-=vz*t
        }
      }
    }else if(!right&&paired&&inHand){
      const g=haft(grip,armBase,maul?-.27:.2,maul?-.1:.8),join=ease(1-2*sling)
      r.point(5,0,g-slide1,0,0)
      x=blend(x,r.X,join);y=blend(y,r.Y,join);z=blend(z,r.Z,join)
      pitch=blend(pitch,mainPitch,join);turn=blend(turn,mainTurn,join);tilt=blend(tilt,mainTilt,join)
      if(pike){elbow=.377;poleY=-.884}
    }
    if(!right&&reach&&!archer){
      // The bow comes off the back, or the shield goes onto it.
      if(axes){
        x=blend(x,-slingX,reach);y=blend(y,slingY,reach);z=blend(z,slingZ,reach)
        pitch=blend(pitch,slingPitch,reach);turn=blend(turn,-slingTurn,reach);tilt=blend(tilt,-slingTilt,reach)
      }else{x=blend(x,-.36,reach);y=blend(y,.16,reach);z=blend(z,-.19,reach)}
      elbow+=.35*reach
    }
    if(poise&&!right){
      x=flow.to(24,x,false,true);y=flow.to(25,y,false,true);z=flow.to(26,z,false,true)
      pitch=flow.to(27,pitch,true,true);turn=flow.to(28,turn,true,true);tilt=flow.to(29,tilt,true,true)
      elbow=flow.to(30,elbow,false,true);poleY=flow.to(31,poleY,false,true)
    }
    r.point(1,sign*armBase,.493,0,0)
    r.limb(i,0,r.X,r.Y,r.Z,x,y,z,sign*elbow,poleY,-1,.312,.332,true,paired?0:.052)
    r.bone(i+2,0,r.X,r.Y,r.Z,pitch,turn,tilt)
  }
  const flap=sin(t*5.38+u)*(.021+.057*s)
  const trail=mounted?(.684+.281*s)*(1-fall):.18+(orc?.359:.502)*move*max(.286,forward)+.407*leap+.505*Number(slide)-.16*dodge
  // A shield or quiver strapped over the cloak keeps it from lifting.
  const strap=archer?1:shield?ease((sling-.36)/.4):0,held=.8*strap*(orc?.359:.502)*move*max(.286,forward)
  const anchor=sash?coat===2?-.093:.083:0,upper=short?.749:sash?.963:1
  r.bone(17,1,anchor,.531,orc&&!courier?-.184:-.121,flow.to(11,trail-held)+flap-.15*fall+.085*ready*cloth,
    -.107*yaw+(sash?anchor*1.134:0),.031*move*cos(u)-.323*lateral*move+(sash?-anchor*2.011:0))
  r.bone(18,17,0,-.471*upper,0,(archer?held:.3*held)+.033-.163*s+flap+(.069+.112*s)*sin(4.47*t-u),
    .019*sin(t*2)+.071*cloth,.074*cloth+.037*sin(t*4.12-u))
  if(archer||courier&&bow)hidden(15)
  else if(!inHand)r.bone(15,0,slingX,slingY,slingZ,slingPitch,slingTurn,slingTilt)
  else{
    const edge=maul?-1.31*swing-1.571*slam-.411*hoist:pike||rider?0:climber?.944-.653*wind+.393*contact:shield?reverse?-.44*wind-.68*follow:
      thrust?-.68*wind-.338*contact-.26*follow:.182*wind-1.35*contact-.733*follow:0
    r.bone(15,5,0,(rider&&!mounted?-.29:0)-slide1,0,0,flow.to(12,edge))
  }
  // The hips turn under the belt, so the horn has to know by how much.
  const hips=flow.to(13,fall||carry?0:lateral*move*(.24+.36*forward)*(1-dodge))
  // A call cut short lowers the horn with the hand.
  const grasp=warlord?clamp(flow.to(47,horn,false,true)):0,taken=ease((grasp-.12)/.6)
  if(warlord){if(grasp>.001)hidden(16);else r.bone(16,0,0,0,0)}
  else if(archer||carry>.5||rail)hidden(16)
  else if(sling>0&&!shield){
    // The second axe hangs at the other hip. No other left hand is armed.
    if(inHand)r.bone(16,8,0,0,0)
    else if(axes)r.bone(16,0,-slingX,slingY,slingZ,slingPitch,-slingTurn,-slingTilt)
    else hidden(16)
  }else{
    const board=ease((sling-.36)/.4)
    if(board<1)r.bone(16,8,0,0,0)
    if(board>0){
      if(board<1)r.keep(16)
      r.bone(16,17,-anchor-(fork?.16:0),-.313,-.054,0,PI+(fork?.279:0),fork?.19:0)
      if(board<1)r.ease(16,board)
    }
  }
  if(lead&&!orc&&!slide)r.bone(20,2,0,.258,-.033,.214*s+.087*sin(7.19*t+u),.061*sin(t*5.53)+.119*lateral*s,-.091+.06*sin(t*4.26))
  else if(rider)r.bone(20,2,0,.271,-.118,.115+.556*move+.432*couched+.096*sin(6.37*t+u),.19*bank,-.087+.13*sin(t*4.9+u)+.33*bank-.21*lateral*move)
  else if(look==='serin')r.bone(20,2,.027,.074,-.134,.048+.45*move+.16*sin(t*5.7+u)*s,.056+.34*bank-.18*wind,.12+.073*sin(t*3.9)+.38*lateral*move+.26*hit)
  else if(!slide&&!orc)hidden(20)
  if(bow&&!climb&&!fork)bowPose(draw,release,p.aim,archer||!poise?1:ease((sling-.4)/.24))
  else {hidden(19);hidden(21);hidden(22)}
  if(dress)r.fit(2,1+.047*cloth,1+.061*bearing,1+.045*build)
  if(look==='kesh')r.bone(23,2,-.02,.222,-.16,.12+.41*move+.46*leap+.25*Number(slide)+.053*sin(t*6.1+u),
    .052*sin(t*3.3)+.26*bank,-.071+.136*sin(t*4.3-u)*s-.39*lateral*move+.39*bank)
  else if(warlord){
    // The horn itself. It hangs unseen until the hand lifts it from the hip.
    // It starts exactly where the belt horn hung and settles into the fist.
    if(grasp>.001){
      r.swivel(0,hips);r.affine(23,0,-.298,.075,-.135,.9926,.05,-.1178,0,.9695,.2442,.1215,-.2399,.9623);r.swivel(0,-hips);r.keep(23)
      r.bone(23,8,0,0,0,0,0,-.62);r.ease(23,taken)
    }
    else hidden(23)
  }else if(staff)r.bone(23,15,0,1.018+.013*sin(5*t),0,.1*sin(3*t),t*1.31+8*(signal+charge),.13*sin(3.71*t))
  else if(helm===1||helm===2||orc&&lead){
    r.bone(23,2,0,orc?0:helm===1?.004:.018,0,.042*cloth,0,.041*build)
    const q=orc?1:helm===1?1.078:.913
    r.fit(23,q,1+.036*bearing,q)
  }else hidden(23)
  if(lead){
    r.fit(17,1.085,1,1)
    r.fit(18,1.085,1.133,1)
  }
  if(dress){
    r.fit(1,1+.051*build,1,1+.036*build)
    r.fit(3,1+.112*bearing,1,1+.091*build)
    r.fit(6,1-.107*cloth,1,1-.074*build)
    r.fit(16,(small?.733:tall?.858:1)+.054*weapon,(small?.691:tall?1.114:.947)+.063*weapon,1)
    if(bare){hidden(17);hidden(18)}
    else{
      const width=(sash?.478:short?.883:1)+.094*cloth
      r.fit(17,width,upper,1)
      r.fit(18,width,(short?.391:sash?.863:1)+.134*build,1)
    }
  }
  // The hips square up to the stride while the chest stays on the enemy.
  if(hips){r.swivel(0,hips);if(warlord&&grasp<=.001)r.swivel(16,hips)}
  if(orc){
    // Lower jaw rotates at the condyle, not the throat. Breathing closes
    // the bite slightly and an attack unseats the teeth during the windup.
    const gape=-.034+.012*idle+.034*calm*max(0,glance-.5)+.092*wind+(hunter?.057*draw:0)+.074*hit+(warlord?-.02*horn:.056*cast)+.041*move+.086*fall
    const y=.108,z=.003,c=cos(gape),h=sin(gape)
    r.bone(20,2,0,y-y*c+z*h,z-y*h-z*c,gape)
  }
}


