/** Close anatomy. One skin from crown to chin, including the nose and alae.
 * Coordinates in this section are millimetres. Paint the orbital hollow
 * and the planes of the cheek at the same samples used to displace them. */
import {type Forge,type C,type V,type Ring,color,tint,TAU} from './mesh'
import {type Theme,grain,SKIN,WET,gold} from './livery'
import {patch,path} from './trim'
const {cos,sin,sqrt,abs,max,min,PI,exp,pow}=Math
const sq=(n:number)=>n*n
const lobe=(x:number,y:number)=>exp(-x*x-y*y)
const skull=[
 [19,19,82,20],[23,31,95,26],[28,40,102,33],[36,49,108,39],[48,58,110,52],[56,61,111,66],
 [65,64,113,72],[73,66,114,76],[80,67,112,83],[85,68,111,88],[89,69,110,91],[92,70,110,95],
 [95,71,110,97],[98,72,110,98],[101,73,110,100],[104,74,110,102],[108,75,109,104],
 [113,77,109,106],[119,78,109,108],[124,79,109,111],[129,79,109,112],[133,79,108,113],
 [137,78,108,113],[141,78,108,113],[145,78,109,114],[149,79,110,115],[154,80,111,115],
 [161,81,112,115],[171,82,112,115],[183,83,109,114],[202,83,99,109],[221,76,88,98],
 [241,58,65,79],[252,36,41,53],[258,8,10,19]
]
const lim=(x:number)=>max(0,min(1,x))
const moist=color(0xb9aca0,WET)
const pupil=color(0x0c0a0a,WET)
const lash=color(0x32201b)
const rose=color(0x743d36,SKIN)
const light=color(0xfbf1dd,1.68)

export function likeness(g:Forge,t:Theme){
 const {skin,hair,king,veil,heavy,ranger,rider}=t
 const female=king||veil||rider
 const w=veil?.914:king?.968:rider?.989:heavy?1.121:ranger?1.031:1
 const jaw=heavy?.115:veil?-.077:ranger?.058:king?.052:rider?-.098:0
 const cheek=veil?7.5:heavy?7.2:ranger?9.4:rider?6.3:king?8.9:6.8
 const width=(y:number)=>w*(1+jaw*exp(-sq((y-65)/36)))
 const nx=heavy?1.19:ranger?1.045:rider?.86:veil?.948:king?.912:1
 const lift=veil?-2.1:ranger?-1.2:heavy?-1.7:0
 const eyeC=heavy?34.1:rider?33.5:king?33.2:ranger?32.8:33.3
 const bridge=heavy?19:veil?18.3:rider?11.7:king?16.4:14.9
 const tip=veil?96:heavy?102:king?100:rider?102:99
 const shade=(x:number,y:number)=>{
   const k=abs(x),b=k-eyeC*w,s=x<0?-1:1
   const a=lobe(b/19.9,(y-139-lift-s*.86)/10.8)
   const bag=lobe(b/19.1,(y-128-lift-.102*b)/5.9)
   const brow=lobe(b/27,(y-155-.18*b)/9.4)
   const bone=lobe((k-47*w)/23,(y-114-.22*b)/15.7)
   const hollow=lobe((k-53*w)/16,(y-85-.475*b)/16.6)
   const line=lobe((k-24+(y-84)*.438)/(veil?3.55:5.44),(y-81)/19.4)
   const phil=lobe(x/3.8,(y-81)/7.7)
   const philSide=lobe((k-4)/2.8,(y-81)/7.4)
   const chin=lobe(x/22,(y-40)/11.6)
   const chinFold=lobe(x/19,(y-55)/4.9)
   const browPinch=lobe((k-8.7)/3.6,(y-153)/11.6)
   const corner=lobe((k-24.3*w)/5.2,(y-66)/6.5)
   const sill=lobe((k-16*nx)/3,(y-tip+2)/6.7)
   const skew=ranger?1.7:heavy?-2.14:king?.85:veil?1.35:0
   const upper=lobe((x-skew*sin(y*.091))/(10.6*nx),(y-120)/26)
   const lower=lobe((x-.75*skew)/(14.1*nx),(y-tip)/9.5)
   const flare=lobe((k-12.1*nx)/(5.38*nx),(y-tip+1.3)/6.15)
   const septum=lobe((x-.38*skew)/4.7,(y-tip+5)/6.71)
   const flareLine=lobe((k-9*nx)/3.6,(y-tip+4.6)/2.51)
   const lip=lobe(x/20.4,(y-68)/12.1)
   const noseSide=lobe((k-10.4*nx)/6.7,(y-117)/16.6)
   const under=lobe(x/(15.6*nx),(y-tip+6.3)/4.4)
   const throat=lobe(x/39,(y-31)/9.4)
   const eyeCorner=lobe((k-17*w)/7.5,(y-135-lift)/8.2)
   const temple=lobe((k-64*w)/9.2,(y-139)/19)
   const forehead=lobe((k-22*w)/27,(y-171)/16)
   const broken=noseSide*(.81+s*.16)+.51*temple
   const depth=-7.4*a-(veil?3.16:1.4)*bag+(heavy?7.6:king?8.1:veil?5.2:5.4)*brow+cheek*bone-
     (veil?9.4:ranger?7.2:king?6.6:4.4)*hollow-(veil?5.4:heavy?2.9:king?3.7:2.9)*line-1.45*phil+1.09*philSide+
     (king?4.3:heavy?6.2:3.8)*chin-1.84*chinFold-1.6*browPinch-2.7*corner+
     (bridge+1.6)*upper+(heavy?21.86:rider?16.13:19.15)*lower+10.3*flare+5.27*septum-1.71*broken-1.52*under-2.12*flareLine-1.67*sill+2.82*lip
   const heat=.11*bone+.16*lower+.15*flare+.2*bag+.17*lip+.1*line+.1*eyeCorner
   const occ=1-.44*a-.2*bag-.223*corner-.22*hollow-(veil?.27:.19)*line-.283*flareLine-
     .132*broken-.215*under-.117*eyeCorner-.105*throat+.056*forehead-
      .147*sill-.103*phil-.113*browPinch+.108*upper+.093*bone+.081*chin-.112*chinFold
   return {depth,heat,occ}
 }
 const plane=(x:number,y:number)=>{
   x*=1000;y*=1000
   let i=1
   while(i<skull.length-1&&y>skull[i][0])i++
   const a=skull[i-1],b=skull[i],q=lim((y-a[0])/(b[0]-a[0]))
   const rad=(a[1]+q*(b[1]-a[1]))*width(y)
   const v=lim(abs(x)/rad)
   return .001*((a[2]+q*(b[2]-a[2]))*sqrt(max(0,1-pow(v,heavy?2.79:2.54)))+
     shade(x,y).depth*lim((1-v)*5.2))
 }
 const f=(x:number,y:number,extra=.0016):V=>[x,y,plane(x,y)+extra]
 const rings:Ring[]=skull.map(([y,x,,z])=>[y*.001,x*width(y)*.001,z*.001,0])
 g.loft([[-.114,.069,.071,-.011],[-.021,.058,.061,-.007],[.071,.055,.074,-.003]],tint(skin,.75),13)
 // More intervals across the bridge and the inner orbits. Keep the rear
 // hemisphere coarse underneath the helm, hood or hair.
 const arc=(a:number)=>{
   const b=a>PI?a-TAU:a,q=abs(b)/(PI*.75)
   return Math.sign(b)*(q>1?PI*(.5+1.5*(q-1)):.735*q+(PI/2-.735)*q*q*q)
 }
 g.loft(rings,(a,i)=>{
   const angle=arc(a),y=skull[i][0],x=rings[i][1]*1000*sin(angle)
   const u=max(0,cos(angle)),s=shade(x,y)
   const neck=.613+.386*u-.154*lim((54-y)/26)
   const base=tint(grain(skin,a,i,veil?.034:.028),neck*(.84+.16*s.occ+u*.84*(s.occ-1)))
   const warmth=u*s.heat
   return [base[0]*(1+.23*warmth),base[1]*(1-.55*warmth),base[2]*(1-.41*warmth),SKIN]
 },t.hero?76:48,true,([,y],a,i)=>{
   const angle=arc(a),x=rings[i][1]*sin(angle),rear=cos(angle)
   const shrink=1-max(0,y-.183)*3.35
   return [x*shrink,y-.011*(1-shrink),(rear<0?rear*rings[i][2]:plane(x,y))*shrink]
 })
 const lid=tint(skin,.874),shadow=tint(skin,.54),rim=tint(skin,1.058)
 // A recessed pair of curved nostrils. The bridge is part of the face.
 for(const s of [-1,1]){
   patch(g,11,3,(u,v)=>{
     const x=(.0048+u*.0099)*s*nx,h=sin(u*PI)
     const y=tip*.001-.0061+.0006*u+.0017*h+(.0026*v-.0015)*h
     return f(x,y,.00162)
   },(u,v)=>tint(rose,.35+.37*v+.13*cos(2*PI*u)),s<0)
 }
 const iris=color(heavy?0x836038:king?0x5c6d5c:ranger?0x786746:veil?0x526d7a:rider?0x507878:0x574133,WET)
 for(const side of [-1,1]){
   const far=side*w,ex=eyeC*.001*far,ey=.1375+lift*.001+(king&&side<0?.0011:0)
   const pitch=heavy?.00278:ranger?.00235:veil?-.00168:king?.0015:.0012
   const dx=heavy?.0148:ranger?.0157:king?.0154:.0152
   const half=veil?.00379:heavy?.00421:ranger?.00417:king?.00395:.0041
   const eye=(u:number,v:number):V=>{
     const s=2*u-1,h=pow(max(0,1-s*s),.763)
     const x=ex+s*dx,y=ey+pitch*s*side+half*h*(2*v-.858-.14*s*side)
     const dome=.0034+.00374*h-.00057*sq(2*v-1)
     return f(x,y,dome)
   }
   patch(g,16,5,eye,(u,v)=>tint(moist,.44+.2*sin(PI*u)+.06*(1-v)))
   // The iris follows the curvature of the eye and is clipped by both
   // lids. Light hazel fibres surround a deep pupil and a dark outer ring.
   const mid=ex-side*.00151,r=.00592
   const lens=(u:number,v:number):V=>{
     const x=(u*2-1)*r
     const k=.5+(mid+x-ex)/dx*.5
     const a=eye(k,0),b=eye(k,1)
     const corners=sqrt(max(0,1-sq(x/r)))
     const lo=max(a[1],ey+.00075-r*corners),hi=min(b[1],ey+.00075+r*corners)
     const y=lo+max(0,hi-lo)*v
     return f(mid+x,y,.00786-.00055*sq(x/r)-.0004*sq((y-ey)/r))
   }
   patch(g,16,10,lens,(u,v)=>{
     const [x,y]=lens(u,v),rx=(x-mid)/r,ry=(y-ey-.0008)/r
     const d=Math.hypot(rx,ry),a=Math.atan2(ry,rx)
     if(d<.452)return pupil
     return tint(iris,(d>.816?.429:1.067+.22*sin(15*a)+.117*cos(9*a))*(.801-ry*.234))
   })
   g.ball(f(mid-.00167,ey+.00204,.00806),[.00076,.00055,.00041],light,5,3)
   g.ball(f(mid+.00124,ey-.00167,.00802),[.00029,.00022,.0002],moist,4,3)
   const eyeLine=(u:number,v:number,top:boolean):V=>{
     const q=u*2-1,h=1-q*q
     const [x,y,z]=eye(u,top?1:0)
     const next=y+(top?1:-1)*v*(.0031+.00616*h)
     const depth=z+.00092+.00152*h+.00157*sin(PI*v)
     return [x,next,depth+(plane(x,next)+.00028-depth)*v*v]
   }
   for(const top of [true,false]){
     patch(g,16,4,(u,v)=>eyeLine(u,v,top),(u,v)=>{
        const shade=top?.692+.276*sin(3*v)-.093*sq(2*u-1):.749+.281*sin(PI*v)
        const c=tint(skin,shade)
        // Alpha between 5 and 7 carries lid travel in centimetres into
        // the character vertex shader, including the moving lash edge.
        return top?[c[0],c[1],c[2],5+half*202*pow(max(0,4*u*(1-u)),.763)*(1-v)]:c
     },!top)
     patch(g,16,2,(u,v)=>{
       const [x,y,z]=eyeLine(u,0,top)
       return [x,y+(top?.00116:-.00072)*(1.2*v-.231)*(1-.83*sq(u*2-1)),z+.00039]
     },(u,v)=>top?[lash[0],lash[1],lash[2],5+half*202*pow(max(0,4*u*(1-u)),.763)]:tint(rose,1.19+.192*v),!top)
   }
   const tear=eye(side===1?.066:.934,.5)
   g.ball(tear,[.00148,.00103,.00106],tint(rose,1.31),5,3)
   patch(g,10,2,(u,v)=>{
     const xu=ex+far*(.032*u-.011),y=ey-.0101+u*u*.0046-.0024*sin(PI*u)+v*.00084*sin(PI*u)
     return f(xu,y,.00097)
   },(u,v)=>tint(skin,.71-.089*sin(u*PI)-.054*v-(veil?.043:0)),side<0)
   // Broken rather than ruled brows. Short hairs angle away from the
   // socket and taper past a low ridge at the outer corner.
   const brow=(u:number,v:number):V=>{
     const x=far*(.0109+.0495*u)
     const prof=veil?.0045:rider?.0063:king?.0071:heavy?.0068:.0062
     const h=veil?.0056:king?.0082:female?.0062:.0078
     const y=.1469+prof*sin(u*2.43)+.0016*u+v*h*(1-.51*u)*(.67+.21*sin(4*u))+(king&&side<0?.00168:0)-.0013*sin(6.893*u)*side
     return f(x,y,.00193)
   }
   const base=tint(hair,veil?.59:king?.891:.957)
   patch(g,15,2,brow,(u,v)=>tint(base,.913+.161*v+.144*cos(u*39)),side<0)
   if(t.hero)for(let i=0;i<33;i++){
     const u=i/34+.006*sin(i*5.77)
     const [x,y,z]=brow(u,-.031+.158*sin(i*3.62))
     const [a,b,d]=brow(u+.056+.067*u,1.34+.263*cos(i*2.71))
     const h=tint(base,1.101+.31*sin(i*1.6))
     g.tri([x-.00046,y,z+.00035],[x+.0009,y+.00014,z+.00049],[a,b,d+.00133],h)
   }
   if(!king&&!ranger)continue
   g.ball([far*.079,.119,-.004],[.016,.032,.017],lid,8,5)
   g.ball([far*.087,.119,.002],[.009,.019,.011],shadow,6,4)
   path(g,[[far*.081,.141,.013],[far*.09,.149,.007],[far*.097,.132,.005],[far*.092,.117,.008],[far*.087,.101,.008]],.003,rim,4)
   g.ball([far*.089,.095,.003],[.0057,.006,.0057],gold,6,4)
   if(king)path(g,[[far*.089,.094,.004],[far*.093,.066,.004],[far*.093,.055,.004]],[.0015,.006,.0004],gold,5,true)
 }
 const lip:C=[skin[0]*.82,skin[1]*(king?.7:.66),skin[2]*(king?.72:.7),SKIN]
 const seam=(s:number)=>.0677-(veil?.00352:rider?.00071:.00169)*s*s+.0007*cos(PI*2*s)+.00076*s
 const span=(king?.0239:rider?.0256:veil?.024:.0262)*w
 for(const top of [true,false]){
   patch(g,20,4,(u,v)=>{
     const s=2*u-1,h=1-s*s
     const d=(top?.00485+.00246*sin(abs(s)*5):-.00743)*h
     return f(s*span,seam(s)+d*v,.00096+h*(.0014+.0019*sin(v*PI))*(1-.74*v))
   },(u,v)=>tint(lip,(top?.946:1.08)+.119*sin(PI*v)+.058*cos(u*18)),!top)
 }
 patch(g,17,2,(u,v)=>{
   const s=u*2-1
   return f(span*s,seam(s)+.00057*(2*v-1),.00165+.00133*(1-s*s))
 },tint(rose,.715))
 return {w,plane,f,lid}
}
