import { Forge, color, tint, type V, type C, type Ring, TAU } from './mesh'
import { patch, path } from './trim'
import { grain, type Theme, NAMED, HIDE, HORN, WET, oldGold, strap, bright } from './livery'
import {hunterHead} from './reedeye'
import {breachHelm} from './breachGuard'
import { ironCap } from './orcHelm'
import { broodHelm } from './brood'
import { gateCrown, gorvathFar, jawPlate, oldFace } from './gorvath'

const {min,max,sin,cos,abs,pow,sqrt,exp,PI}=Math
const clamp=(x:number)=>min(1,max(0,x))
const bump=(x:number,y:number)=>exp(-x*x-y*y)
const lerp=(a:number,b:number,x:number)=>a+(b-a)*x
const DRY=color(0x8d7a5a,HORN),TARTAR=color(0x4d3622,HORN)
const INK=color(0x120d0c,HORN),CREASE=color(0x2c211d,NAMED)
const GUM=color(0x4a2220,NAMED),SCAR=color(0x9c8b7d,NAMED)
// The line soldier's face is reshaped by his seed in the vertex program.
// Teeth, gums and eyes carry matching codes so they travel with the jaw.
const kin=(c:C,t:Theme):C=>t.assault?[c[0],c[1],c[2],c[3]===HORN?-4.9:c[3]===WET?-5.2:HIDE]:c
const flesh=(t:Theme)=>({dry:kin(DRY,t),tartar:kin(TARTAR,t),ink:kin(INK,t),crease:kin(CREASE,t),gum:kin(GUM,t),scar:kin(SCAR,t)})

// The sculpt is built in millimetres. Its sections are independent of the
// human head: low projecting jaw, broad zygomatic shelf, deep sockets,
// sloping forehead and a long occipital crest. Width varies by section.
const sections=[
  [-17,19,95,23],[-13,43,122,31],[-4,62,135,49],
  [7,71,144,61],[20,79,146,73],[31,82,142,76],
  [44,84,139,81],[56,86,137,87],[68,86,134,94],
  [79,84,131,102],[88,85,125,111],[98,89,119,117],
  [110,96,116,121],[121,99,113,124],[127,98,111,125],
  [134,96,109,126],[142,94,110,127],[149,94,113,127],
  [157,95,121,126],[166,95,122,125],[177,96,115,123],
  [191,96,107,121],[208,92,96,113],[227,86,82,103],
  [244,73,65,91],[257,54,44,72],[266,31,19,51],[269,7,-9,23]
]
export function orcHead(g:Forge,t:Theme){
  g.joint=2
  if(g.far){
    const helm=t.climber||t.who==='runner'?t.hair:t.goblin||t.bowman?t.dark:t.troll?t.skin:t.plate
    g.loft([[-.063,.091,.10],[.049,.104,.144,.039],[.166,.113,.128,.014],[.268,.072,.084,-.025]],
      (a,j)=>j===1&&cos(a)>.15?t.skin:j===2?t.dark:helm,5)
    if(t.warlord)gorvathFar(g,'crown')
    return
  }
  if(t.mauler){broodHelm(g,t);return}
  const size=.001*(t.goblin?1.17:t.troll?1.06:1)
  g.basis([0,0,0],[size,0,0],[0,size,0],[0,0,size],()=>{
    sculpt(g,t)
  })
  if(!t.line&&t.assault)broodHelm(g,t)
  else if(t.hunter)hunterHead(g,t)
  else if(t.warlord)gateCrown(g,t)
  else if(t.who==='raider')breachHelm(g,t)
  else ironCap(g,t)
}
/** Later levies. Jaw and brow widths, snout, bite skew and the reach of the ear. */
const kindred={
  goblin:{jaw:.79,upper:.93,offset:3,muzzle:.85,seed:5,tip:213,rise:128,tusk:15,nose:27},
  bowman:{jaw:.85,upper:.955,offset:-4,muzzle:.9,seed:9,tip:158,rise:84,tusk:18,nose:5},
  gorv:{jaw:1.2,upper:1.04,offset:-5,muzzle:1.03,seed:15,tip:141,rise:44,tusk:64,nose:-4},
  troll:{jaw:1.36,upper:.93,offset:5,muzzle:1.13,seed:11,tip:128,rise:38,tusk:74,nose:-5}
}
function sculpt(g:Forge,t:Theme){
  const own=kindred[t.who as keyof typeof kindred] as typeof kindred.goblin|undefined
  const {skin,pike,climber,who}=t,chief=who==='vark',runner=who==='runner'
  const {dry,tartar,ink,crease,gum,scar}=flesh(t)
  const breaker=who==='raider',hunter=t.hunter
  const jaw=own?own.jaw:hunter?.81:pike?.876:chief?1.167:climber?.883:runner?.87:1.13
  const upper=own?own.upper:hunter?.981:chief?1.047:pike?.952:climber?.933:runner?.924:1
  const jawOffset=own?own.offset:hunter?-5:chief?-7:pike?5:climber?-3:runner?0:4
  const muzzle=own?own.muzzle:hunter?.879:chief?1.079:pike?.964:climber?.946:runner?.941:.958
  const seed=own?own.seed:hunter?13:chief?6:pike?2:climber?4:runner?8:1
  const skull=sections.map(([y,x,z,back])=>{
    const low=clamp((137-y)/84)
    return [y,x*lerp(upper,jaw,low),z*lerp(1,muzzle,low),back,jawOffset*low]
  })
  const plane=(x:number,y:number)=>{
    let j=1
    while(j<skull.length-1&&skull[j][0]<y)j++
    const a=skull[j-1],b=skull[j],t=clamp((y-a[0])/(b[0]-a[0]))
    const rx=lerp(a[1],b[1],t),front=lerp(a[2],b[2],t)
    const dx=x-lerp(a[4],b[4],t),q=min(1,abs(dx/rx)),s=x<0?-1:1,k=abs(x)
    const socket=bump((k-43)/23,(y-137-.185*(k-42))/13)
    const brow=bump((k-37)/42,(y-157-.28*(k-31))/12)
    const cheek=bump((k-59)/27,(y-107-.226*(k-45))/17)
    const hollow=bump((k-65)/15,(y-81)/19)
    const jowl=bump((k-57)/19,(y-36)/27)
    const sneer=bump((k-47)/22,(y-65+8.34*s)/10.21)
    const pit=bump((k-64-.174*(y-92))/12.6,(y-75)/18.4)
    const orbit=bump((k-46)/26,(y-122-.18*(k-38))/7.61)
    const groove=bump((k-42+.49*(y-78))/6.5,(y-79)/22)
    const cleft=bump(dx/7,(y-9)/14)
    const high=clamp((y-165)/80)
    // Rolls of thick hide across the snout and forehead, broken by pits.
    const snarl=bump(k/34,(y-128)/17)*sin(y*.52+k*.09)*2.3+bump(k/70,(y-181)/20)*sin(y*.43+.6*sin(x*.05))*2.1
    const weather=sin(1.87*k+.83*y+seed)*sin(.209*k+.313*y)*.9+1.1*sin(x*.13+seed)*sin(y*.11-seed*2)+snarl
    return front*sqrt(max(0,1-pow(q,lerp(2.84,2.06,high))))+
      (-17.5*socket+20.5*brow+17.4*cheek-(hunter?19:pike?17:breaker?14.5:12)*hollow+(breaker?7.5:8)*jowl-8.4*groove-4*cleft+
      (chief?8.2:5.6)*sneer-(climber?7.14:4.27)*pit+4.08*orbit+1.41*s*sin(.075*y+seed)+weather)*min(1,3.2*(1-q))
  }
  const f=(x:number,y:number,z=1.62):V=>[x,y,plane(x,y)+z]
  const rings:Ring[]=skull.map(([y,x,,b,k])=>[y,x,b,0,k])
  // Neck and trapezius slope backward to bury the head joint on turns.
  g.loft([[-133,94,99,-58],[-37,88,91,-47],[31,89,98,-21],[83,77,77,-28]],tint(skin,.69),g.near?14:6)
  // Halve the spacing so brow, cheek and nose fold are cut into the skin.
  const dense:Ring[]=[]
  rings.forEach((p,i)=>{
    const q=rings[i-1]
    if(q)dense.push(p.map((v,k)=>.5*((v??0)+(q[k]??0))) as Ring)
    dense.push(p)
  })
  const selected=g.plain?rings:g.near?dense:[1,4,6,8,10,12,15,18,20,23,25,27].map(i=>rings[i])
  g.loft(selected,(a,j)=>{
    const [y,w]=selected[j],x=w*sin(a),s=abs(x),fwd=max(0,cos(a))
    const socket=bump((s-42)/26,(y-137-.159*(s-39))/15)
    const cheek=bump((s-54)/27,(y-111)/14)
    const lip=bump(x/47,(y-58)/39)
    const bag=bump((s-49)/22,(y-127)/7)
    const groove=bump((s-42+.49*(y-78))/7.4,(y-79)/24)
    const warpaint=climber&&x>24&&x<66&&y>61&&y<203?.41:0
    const mottle=bump((x-58)/26,(y-117)/22)+bump((x+48)/44,(y-88)/61)+bump((x-59)/17,(y-39)/39)
    const patina=.5+.35*sin(.16*x+.046*y+seed)+.27*sin(.28*y+.187*x+4*seed)
    const vein=max(0,1-abs(sin(x*.085+1.9*sin(y*.047+seed)+.021*y))*7)*clamp((y-60)/50)
    const shade=.9+.34*fwd-.16*clamp((37-y)/26)-
      fwd*(.63*socket+.2*bag+.36*groove-.2*cheek+.12*lip+warpaint+.24*mottle*patina+.12*vein)
    const blood=lip*.118+cheek*.074+bag*.138+groove*.144
    const c=grain(skin,a+seed*.25,y*.13,.09)
    return tint([c[0]*(1+blood),c[1]*(1-.73*blood),c[2]*(1-.451*blood),skin[3]],shade)
  },g.plain?44:g.near?88:16,true,([x,y,z])=>{
    g.joint=y<49?20:2
    return [x,y,z<-.0001?z:plane(x,y)]
  })
  g.joint=2

  // Follows the jaw from the chin right round to the hinge.
  const along=(a:number,y:number,d:number):V=>{
    let j=1
    while(j<skull.length-1&&skull[j][0]<y)j++
    const p=skull[j-1],q=skull[j],k=clamp((y-p[0])/(q[0]-p[0])),rx=lerp(p[1],q[1],k),x=lerp(p[4],q[4],k)+rx*sin(a)
    return [x+d*sin(a),y,(cos(a)>0?plane(x,y):lerp(p[3],q[3],k)*cos(a))+d*max(.25,cos(a))]
  }
  if(t.warlord){jawPlate(g,along);g.joint=2;oldFace(g,f)}
  if(!g.near)return reduced(g,t,f,jaw,jawOffset)
  const eyelid=tint(skin,.73),rim=tint(skin,1.115)
  const eyeIris=color(chief?0xb0521e:pike?0xa3813c:climber?0x8f7440:0xa8762f,WET)
  for(const s of [-1,1]){
    const ex=s*(chief?42:40),ey=137+s*(pike?2:1.12)
    const opening=hunter?(s===1?.711:1.047):climber&&s===1?.591:chief?.857:runner?1.037:.938
    // Almond-shaped sclera and lids share one rim so the eye reads as set
    // beneath the brow, even in profile. The iris is off-centre and hooded.
    const eye=(u:number,v:number):V=>{
      const q=2*u-1,round=pow(max(0,1-q*q),.78)
      const x=ex+17.5*q,y=ey+5.6*q*s+(v*11.4-5.9)*round*opening
      return f(x,y,8.6+round*(3.9+2.17*sin(PI*v)))
    }
    patch(g,13,5,eye,(u,v)=>tint(color(0x7d6a50,WET),.64+.42*sin(PI*u)+.09*v))
    patch(g,14,8,(u,v)=>{
      const q=2*u-1,h=sqrt(max(0,1-q*q))
      return f(ex+6.1*q-2.6*s,ey+(-5.5+10.7*v)*opening*h+.5+1.12*q*s,15.6-1.9*q*q-.57*(v-.5)**2)
    },(u,v)=>{
      const x=2*u-1,y=v*2-1
      const r=Math.hypot(x,y*.85)
      if(hunter&&s===1)return tint(color(0xafa994,WET),.947+.18*sin(27*u+v)-.379*r)
      return r<.43?ink:tint(eyeIris,(r>.949?.641:1.12+.21*cos(23*u+v*21))*(1.04-.33*v))
    })
    g.ball(f(ex-2.6*s-1.7,ey+1.9,15.7),[.8,.6,.6],color(0xffd58c,1.577),5,3)
    for(const top of [false,true]){
      const line:V[]=[]
      for(let i=0;i<=8;i++){
        const [x,y,z]=eye(i/8,top?1:0)
        line.push([x,y,z+.65])
      }
      patch(g,10,3,(u,v)=>{
        const [x,y,z]=eye(u,top?1:0),d=y+v*(top?12:-9.5)
        return [x,d,lerp(z,plane(x,d)+.24,v)+.87*sin(PI*v)]
      },top?crease:eyelid,!top)
      path(g,line,top?1.81:.79,ink,4)
    }
    // Brow peaks above the inner canthus. Scalloped bottom edge overhangs
    // the recessed eye, and the temple tapers to the zygomatic arch.
    patch(g,13,6,(u,v)=>{
      const x=s*(4+81*u),q=sin(PI*u)
      const y=134+27*u+v*(27+4*q)+3.2*u*s+1.14*sin(20*u+s)
      return f(x,y,-2.5+q*(14.5+12.7*sin(PI*v))*(1-.59*v))
    },(u,v)=>grain(tint(skin,.508+.59*sin(2.35*v)-.19*u),u,v,.136),s<0)
    patch(g,9,2,(u,v)=>{
      const x=s*(21+49*u),y=119+4.5*sin(5.21*u)+9.5*u+v*3.5
      return f(x,y,2.1)
    },(u,v)=>tint(skin,.57+.52*v+.11*u),s<0)
    // Short tear-line folds radiate away from the lower lid.
    for(let k=0;k<2;k++){
      patch(g,6,1,(u,v)=>f(s*(55+23*u),132+2.8*k+(11*k-2)*u+1.4*v,2.14),
        tint(skin,.6+.08*k),s<0)
    }
    patch(g,9,3,(u,v)=>{
      const x=s*(28+31*u+7*v),y=94-45*u-3.1*sin(8*u)
      return f(x,y,2.1+1.4*sin(PI*v))
    },(u,v)=>tint(skin,.503+.349*v+.216*u),s<0)
    // Weathered lid, deeper malar fold and the irregular texture of old burns.
    for(let i=0;i<(pike?12:58);i++){
      const q=sin(i*3.795+seed+s),a=.5+.5*cos(i*18.547+s+seed)
      const x=(40+23*a+8*sin(i*1.28))*s,y=96+21*q+4*a
      if((s<0&&runner)||y>112&&abs(x)<49)continue
      const size=.48+1.07*a
      const col=tint(skin,.38+.46*cos(.57*i)**2)
      const one=f(x,y,2.69)
      g.tri(one,f(x+size*1.39,y+.76*a,2.7),f(x+size*.51,y+size*1.76,2.91),col)
      if(i%7===0)g.ball(f(x,y,1.64),[size*1.64,size*1.7,1.82],tint(skin,.711+.311*q),5,3)
    }
    for(let i=0;i<4;i++){
      patch(g,7,2,(u,v)=>{
        const x=s*(25+5*i+26*u),y=111-4.6*i+6*sin(PI*u)-21*u+1.9*v
        return f(x,y,2.1+sin(PI*v))
      },(u,v)=>tint(skin,.602+.512*v+.05*sin(u*8)),s<0)
    }
    // The courier's hood wraps the head, including the ear tips.
    if(runner)continue
    // Sharpened ears with torn margins, visible past the helmet's rear edge.
    const tip=(own?own.tip:hunter?163:pike?146:chief?137:climber?152:132)+(climber?9:pike?-14:chief?-6:10)*s
    const ear=(u:number,v:number):V=>{
      const x=s*(78+(tip-78)*u+6*v)
      const y=72+(own?own.rise:hunter?96:climber?74:pike?88:chief?60:66)*u+80*v*(1-u)+16*sin(PI*u)*v-
        16*clamp(1-abs(u-.58)*7)*v*(s===1?1:0)
      return [x,y,2-92*u-14*v-16*sin(PI*u)*sin(PI*v)]
    }
    patch(g,9,5,ear,(u,v)=>tint(skin,.43+.36*abs(2*v-1)+.189*u),s<0)
    patch(g,9,5,(u,v)=>{
      const p=ear(u,v)
      return [p[0],p[1],p[2]-5.63]
    },tint(skin,.69),s>0)
    const outer:V[]=[],inner:V[]=[]
    for(let i=0;i<=8;i++){outer.push(ear(i/8,1));inner.push(ear(i/8,0))}
    path(g,outer,[7,8,8,7,6,4,3,2,.31],skin,5)
    path(g,inner,[8,9,8,6,6,4,3,2,.31],eyelid,5)
    path(g,[ear(.031,.25),ear(.153,.51),ear(.337,.64),ear(.671,.54)],[4,6,4,1],eyelid,4)
    if(hunter||(chief||climber)&&s===-1){
      const p=ear(.247,.022),ring:V[]=[]
      for(let i=0;i<=10;i++){
        const a=TAU*i/10
        ring.push([p[0]+5*sin(a),p[1]-8+14*cos(a),p[2]+9*sin(a)])
      }
      path(g,ring,2.9,oldGold,5)
    }
  }
  // Broad, offset nasal plate. The lower alae turn down into two nostrils,
  // and the bridge widens into a frowning V between the brows.
  const bend=hunter?9:pike?-8:chief?6:climber?4:-3
  const nose=(p:V):V=>[p[0]+bend*clamp((159-p[1])/49),p[1]-(own?.4*max(0,own.nose)*bump(0,(p[1]-92)/19):0),
    p[2]+(own?own.nose*bump(0,(p[1]-100)/25):hunter?9*bump(0,(p[1]-117)/21):0)]
  g.loft([[82,9,7,132],[87,17,14,135],[94,29,18,138],[102,31,22,141],
    [111,27,24,137],[121,22,22,125],[142,16,18,115],[158,17,17,115],[170,23,17,108]],
    (a,h)=>grain(tint(skin,.606+.353*max(0,cos(a))+(h===4?.137:h<2?-.197:0)),a,h,.107),15,true,nose)
  for(const s of [-1,1]){
    if(own&&own.nose>10)continue
    g.ball([s*24+bend,98,133],[17,13.7,16.7],(a,j)=>grain(tint(skin,.783+.18*cos(a)),a,j),9,5)
    g.ball([s*21+bend,93,147],[10.21,5.13,6.3],ink,8,4)
    path(g,[[s*8+bend,91,146],[s*19+bend,99,155],[s*31+bend,101,150],[s*36+bend,95,139]],
      [1.7,3.2,3.6,1.7],tint(skin,.96),5)
    path(g,[f(s*4,151,4),f(s*11,168,3),f(s*16,177,-1),f(s*26,192,-2)],[2,5,4,.5],tint(skin,.761),5)
  }
  // Ground-in forehead creases. Never painted over the eye openings.
  for(let i=0;i<3;i++){
    patch(g,12,1,(u,v)=>f(113*(u-.5),178+9*i+4*abs(sin(5*u+i))+.93*v,1.43),tint(skin,.667))
  }

  // A helical scar sweeps down one cheek. Split rims are distinct from the
  // recessed dark tissue and catch the edge of a torch at a grazing angle.
  const scarSide=chief||pike?-1:1
  for(let k=0;k<(chief?3:1);k++){
    patch(g,9,3,(u,v)=>{
      const x=scarSide*(42+k*6.4+27.21*u+1.26*sin(u*13+k)+v*5.2)
      return f(x,122-u*(chief?69:58)-3.4*k,2.42+1.38*v)
    },(u,v)=>tint(v>.52?scar:crease,.79+.22*sin(PI*u)),scarSide<0)
  }
  if(breaker){
    for(let j=0;j<3;j++){
      const x=-38-j*9
      patch(g,3,8,(u,v)=>f(x+14*v+u*(4+3*sin(v*6))+1.96*sin(u*4+v*17),73+42*v+6*j,2.67),
        (u,v)=>grain(tint(scar,.63+.23*sin(u+v*12)),u,v,.31))
    }
    for(let i=0;i<31;i++){
      const x=(i%2?1:-1)*(46+21*cos(i*6.967)),y=79+21*sin(3.34*i)
      patch(g,2,1,(u,v)=>f(x+u*2.3,y+v*(2.9+cos(i*4.1)),2.45),tint(skin,.53+.25*sin(i)))
    }
  }
  if(chief||climber||runner){
    // Uneven streaks of dark pitch and white clay break at the eye socket.
    for(const side of [-1,1])for(let k=0;k<3;k++){
      const d=k*8+6
      const clay=climber&&side>0||chief&&k===0||runner&&side<0
      if(climber&&side<0&&k!==2)continue
      patch(g,4,11,(u,v)=>{
        const x=side*(d+15+v*(chief?18:28)+u*(5.1+3.1*Math.sin(v*7+k))+1.34*Math.sin(v*19+u*2))
        return f(x,119-(chief?81:66)*v+4.3*k-2.3*sin(v*7+k),2.64+1.04*sin(PI*u))
      },(u,v)=>grain(tint(clay?scar:crease,(clay?.9:.756)+.237*sin(v*15+u*4)),u*17,v*66,.29),side>0)
    }
  }
  if(pike||climber){
    for(let i=0;i<3;i++){
      const x=-58-4*i,y=109-13*i
      g.ball(f(x,y,.8),[2.9,3.9,2.87],i===1?crease:tint(skin,.688),5,3)
    }
  }
  // Jaw cant and interdental gaps vary with the face. Roots are buried in
  // the lips. Only two lower teeth project as tusks, with unequal wear.
  const gap=hunter?6.6:chief?11.2:pike?7.6:climber?8.4:runner?7.8:9.2
  const skew=hunter?-8.44:pike?7.41:chief?-6.25:climber?-4.69:5.12
  const width=54*jaw
  const mouth=(u:number,v:number,depth=0):V=>{
    const s=2*u-1,x=jawOffset+width*s,weight=pow(max(.0001,1-s*s),.678)
    const y=52-11.64*s*s+skew*s+2.71*sin(4*s+seed)+gap*weight*(2*v-1)+3.5*weight*v*s
    return f(x,y,5.25+depth+3*weight)
  }
  patch(g,22,4,(u,v)=>{
    g.joint=v<.5?20:2
    return mouth(u,v)
  },(_u,v)=>v===0||v===1?gum:tint(crease,.52))
  for(const top of [false,true]){
    g.joint=top?2:20
    patch(g,19,4,(u,v)=>{
      const [x,y,z]=mouth(u,top?1:0)
      const dy=y+(top?11:-14.2)*v*(.36+.64*sin(PI*u))
      return [x,dy,lerp(z+1.2,plane(x,dy)-2,v)+sin(PI*v)*(top?4.13:7.51)]
    },(u,v)=>grain(tint(v<.33?gum:skin,.556+.328*v),u,v,.11),!top)
    // Ragged gumline and the wet inside edge of the bite.
    patch(g,24,2,(u,v)=>{
      const [x,y,z]=mouth(.121+.753*u,top?1:0)
      return [x,y+(top?1:-1)*v*(4.2+1.52*cos(u*37+seed)),z+.77+1.8*sin(v*PI)]
    },(u,v)=>tint(gum,.814+.227*sin(28*u)+.351*v),!top)
    const teethCount=top?11:10
    for(let i=0;i<teethCount;i++){
      if((hunter&&i===3&&top)||(breaker&&(i===2&&top||i===6&&!top))||(pike&&i===4&&top)||(climber&&i===3&&!top)||(chief&&i===2&&top)||(runner&&i===7&&top))continue
      const u=.249+.509*i/(teethCount-1)
      const [x,y,z]=mouth(u,top?1:0)
      const a=sin((i+seed)*23.91+(top?4:0))
      const len=(top?gap*.98:gap*.8)*(1+.42*a)
      const r=(top?3.5:3.7)*jaw*(1+.25*a)
      const roots:Ring[]=[
        [y-3,r*.775,4.2,z-1.2,x],[y+2,r,5.1,z+1.5,x+a],
        [y+len-1,r*.7,4,z+3.4,x+1.9*a],[y+len+1.12,r*(a>.3?.16:.5),2.2,z+3.9,x+2.7*a]
      ]
      if(top)for(const p of roots)p[0]=2*y-p[0]
      const c=tint(dry,(breaker?.74:.8)+.23*a)
      g.loft(top?roots.reverse():roots,(q,j)=>{
        const h=top?3-j:j
        return grain(tint(h===0?tartar:c,.571+.183*h+.127*cos(q*3.61)+.16*cos(q*9+i)),q+i,j,.119)
      },7,true,([x,y,z],q,j)=>{
        // The incisors flare out from the root. Several tips have split.
        const k=top?3-j:j
        const chip=k===3&&i%3===1?2.27*max(0,cos(q*2+i)):0
        return [x+.61*a*k,y+(top?-1:1)*(.693*sin(3*q+i)-chip),z+.247*k]
      })
    }
  }
  g.joint=20
  for(const s of [-1,1]){
    const u=.5+.333*s
    const [x,y,z]=mouth(u,0)
    const short=(chief||pike?s===-1:s===1)
    const length=(own?own.tusk:hunter?17:chief?49:runner?19:pike?22:climber?25:26)*(short?t.warlord?.4:.6:1)
    const w=t.troll?11:t.warlord?8.8:hunter?5:chief?9.2:breaker?6.2:5.9
    g.loft([[y-7,w*.76,7,z-3.8,x],[y+1,w,9.27,z+1.76,x],
      [y+length*.34,w*.93,8,z+7.47,x+2*s],[y+length*.71,w*.583,5.72,z+11.55,x+5*s],
      [y+length,short?4.52:1.19,short?4:1.21,z+10.67,x+7.86*s]],
      (a,h)=>grain(tint(chief&&!short?(h===4?color(0x937357,HORN):color(0x3f3026,HORN)):h<2?tartar:dry,
        .677+.166*cos(a)+.073*h+.062*sin(6*a)),a,h,.161),9,true,
      ([x,y,z],a,h)=>[x+.57*sin(a*3+h*1.6),y+(h===4&&short?2.45*cos(3*a):.33*sin(4*a)),z])
    if(chief&&short){
      g.loft([[y+8,w*1.01,9.81,z+5.73,x+s*1.37],[y+10,w*1.027,9.89,z+6.38,x+s*1.64],
        [y+15,w,9.11,z+8.01,x+2.44*s],[y+16,w*.936,8.59,z+8.26,x+2.56*s]],
        (_a,h)=>h===1?oldGold:tint(oldGold,.62),9,false)
    }
  }
  for(let i=-1;i<=1;i++)patch(g,7,1,(u,v)=>f(31*(2*u-1)+jawOffset,11+3.8*i+2*sin(PI*u)+1.32*v,2.39),tint(skin,.77))
  if(chief){
    g.ball(f(0,14,4),[8.7,7.8,6.1],strap,7,4)
    path(g,[f(0,13,9),f(-7,4,12),f(0,-15,26),f(6,5,14),f(0,13,9)],2.8,oldGold,5)
  }
  g.joint=2
}

// At the wall cutover the face can still occupy 25–50 pixels. Keep the
// brow shadow, socket, broken bite and jaw hinge. Teeth below one pixel
// merge into an irregular stained band and the ear keeps its sloping rim.
function reduced(g:Forge,t:Theme,f:(x:number,y:number,d?:number)=>V,jaw:number,offset:number){
  const {skin,pike,climber,who,hunter}=t,chief=who==='vark'
  const {dry,ink,crease}=flesh(t)
  const bend=hunter?9:pike?-8:chief?6:climber?4:-3
  g.loft([[82,19,11,131,bend],[102,34,24,139,bend],[128,19,22,121,bend*.5],[158,17,13,115]],
    (a,i)=>tint(skin,.648+.29*max(0,cos(a))+(i===1?.069:0)),7)
  const mouth=(u:number,v:number,d:number):V=>{
    const q=2*u-1
    return f(offset+q*55*jaw,49-6*q*q+q*(pike?7:chief?-6:5)+(v-.5)*(31-9*q*q),d)
  }
  patch(g,6,2,(u,v)=>{
    g.joint=v===0?20:2
    return mouth(u,v,7)
  },ink)
  g.joint=2
  for(let j=0;j<5;j++){
    const a=.25+.105*j,b=a+.083
    g.quad(mouth(a,.27+.13*(j%2),11),mouth(b,.33,11),mouth(b,.818,11),mouth(a,.792,11),
      tint(dry,.663+.176*(j%2)))
  }
  for(const s of [-1,1]){
    g.joint=2
    const eye=(u:number,v:number)=>f(s*(17+45*u),122+12*u+(21-8*u)*v,10)
    patch(g,4,1,eye,ink,s===-1)
    patch(g,2,1,(u,v)=>{const [x,y,z]=eye(.27+.33*u,.208+.596*v);return [x,y,z+4.3]},
      color(0xc8964a),s===-1)
    path(g,[f(8*s,151,3),f(37*s,158,6),f(76*s,175,1)],[11,14,7],tint(skin,.805),4)
    g.quad([bend+23*s-8,89,151],[bend+23*s+8,89,151],[bend+23*s+6,99,156],[bend+23*s-6,99,156],crease)
    if(who!=='runner'){
      const own=kindred[who as keyof typeof kindred] as typeof kindred.goblin|undefined
      const tip=(own?own.tip:hunter?163:pike?146:chief?137:climber?152:132)+(climber?9:pike?-14:chief?-6:10)*s
      const peak=own?72+own.rise:climber?166:pike?185:chief?145:154
      const a:V=[s*72,76,-6],b:V=[s*88,155,-5],c:V=[s*tip,peak,-92],d:V=[s*116,139,-48]
      g.tri(a,b,c,tint(skin,.69));g.tri(c,b,a,tint(skin,.51))
      path(g,[b,d,c],[12,9,1],skin,3)
    }
    g.joint=20
    const [x,y,z]=mouth(.5+.334*s,0,8)
    const long=(chief||pike?s===1:s===-1),h=(t.troll?92:chief?69:climber?43:54)*(long?1:.68)
    g.loft([[y-6,12,9,z,x],[y+15,11,10,z+6,x+4*s],[y+h,2,2,z+11,x+10*s]],
      chief&&long?crease:dry,4)
  }
  g.joint=2
}
