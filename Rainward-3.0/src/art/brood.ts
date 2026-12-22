/** The later levies of the assault. Each has a silhouette that reads against
 * the shield wall: small and ragged, wild and furred, a walking anvil, a
 * hooded stoop, and one thing the height of the gate. */
import {type Forge,type V,type C,type Ring,color,tint,TAU} from './mesh'
import {type Theme,grain,strap,leather,hide,bone,oldGold,iron,light,oak,ash,HAIR,HORN,WAR_CLOTH} from './livery'
import {patch,path,plaque,ray} from './trim'
import {lock,pelt} from './fibre'
import {pick} from './dress'

const {sin,cos,abs,max,min,PI}=Math
const black=color(0x2f3236,.68),worn=color(0x7e7c78,.7),rust=color(0x6a4331,.4),pit=color(0x181615,.2)
const hemp=color(0xa08a63),sack=color(0x6d5c3f,WAR_CLOTH),wool=color(0x8a7c64,HAIR),bear=color(0x4a3527,HAIR)
const horn=color(0x6e5a44,HORN),sinew=color(0xa28a6e,HORN)
const back=(a:number)=>max(0,-cos(a))

/** A strap laid diagonally over the chest. dir sets the shoulder it hangs from. */
function sling(g:Forge,dir:number,z:number,c:C,w=.052,low=.09){
  const at=(u:number,v:number,d=0):V=>{
    const x=dir*(.36*v-.185)+w*(u-.5)
    return [x,low+.39*v-.03*dir*(u-.5),z-.055*(2*v-1)**2-.34*x*x+d]
  }
  patch(g,2,g.near?9:4,at,(u,v)=>grain(c,u*7,v*6,.24))
  if(g.near){
    for(const u of [.04,.88])patch(g,1,9,(a,v)=>at(u+.07*a,v,.003),hide)
    g.box([dir*.02,low+.215,z+.004],[w*1.25,.034,.012],oldGold)
  }
  return at
}
/** Cloth wound round a limb. */
function wraps(g:Forge,low:number,high:number,r0:number,r1:number,count:number,c:C,d:C){
  const step=(high-low)/count
  for(let i=0;i<count;i++){
    const y=low+step*i,r=r0+(r1-r0)*i/count
    g.loft([[y,r,r+.005],[y+step*.5,r+.006,r+.011],[y+step*1.16,r+.001,r+.006]],i%3===1?d:c,g.near?11:5,false,
      ([x,h,z],a)=>[x,h+.016*sin(a+i*2.2),z])
  }
}

export function broodHelm(g:Forge,t:Theme){
  g.joint=2
  if(t.goblin)return scavengerCap(g,t)
  if(t.mauler)return bucket(g,t)
  if(t.bowman)return cowl(g,t)
  if(t.troll)return crags(g,t)
}

/** Fen folk wear whatever fits over the ears. */
function scavengerCap(g:Forge,t:Theme){
  const n=g.near?20:8
  g.dress(pick('head',0),()=>{
    // Stitched leather skullcap, its brim turned up and one flap gone.
    g.loft([[.185,.128,.158,-.006],[.215,.127,.152,-.01],[.267,.107,.124,-.02],[.307,.071,.081,-.034],[.33,.02,.025,-.045]],
      (a,j)=>grain(tint(t.dark,j===0?.7:1.5+.3*sin(6*a)),a,j,.3),n,'top',
      ([x,y,z],a,j)=>[x,y+(1-j/4)*(.018*cos(a)-.06*back(a)+.008*sin(5*a)),z])
    g.loft([[.18,.134,.164,-.006],[.194,.141,.172,-.006],[.219,.134,.161,-.006]],(a,j)=>grain(j===1?hide:strap,a,j,.24),n,false,
      ([x,y,z],a)=>[x,y+.018*cos(a)-.06*back(a)+.008*sin(5*a),z])
    if(g.near)for(let i=0;i<9;i++){
      const y=.226+.011*i
      g.beam([-.011,y,.139-1.05*(y-.226)],[.011,y+.004,.137-1.05*(y-.226)],.0026,hemp,3)
    }
  })
  g.dress(pick('head',1),()=>{
    // A cook's iron pot with the handle still on it.
    g.loft([[.18,.137,.152,-.008],[.187,.147,.162,-.008],[.202,.141,.156,-.008],[.27,.134,.149,-.012],[.309,.104,.117,-.014],[.321,.05,.056,-.014]],
      (a,j)=>grain(tint(j===1?worn:black,1.25+.4*sin(3*a+j)),a,j,.35),n,'top',
      ([x,y,z],a,j)=>[x+.004*sin(3*a),y+.02*cos(a)+.012*sin(a),z+.004*cos(5*a+j)])
    if(!g.near)return
    path(g,[[.139,.253,-.01],[.17,.262,-.02],[.196,.238,-.036],[.203,.19,-.046]],[.009,.007,.007,.009],worn,5)
    for(let i=0;i<8;i++){const a=i*TAU/8;g.ball([.146*sin(a),.196+.02*cos(a)+.012*sin(a),-.01+.161*cos(a)],[.007,.007,.006],rust,5,3)}
  })
  g.dress(pick('head',2),()=>{
    // Bare scalp, greased crest and finger bones.
    for(let i=0;i<(g.near?17:5);i++){
      const q=i/(g.near?16:4),z=.075-.2*q,y=.262+.033*sin(PI*q)-.05*q*q
      const h=.085+.03*sin(i*3.9),x=.012*sin(i*7.1)
      if(g.near)lock(g,[[x,y-.015,z],[x*1.3,y+h*.45,z-.012],[x*1.9,y+h*.85,z-.04],[x*2.4,y+h,z-.078]],[.012,.014,.01,.0005],tint(t.hair,1.3+.4*sin(i*2.7)),.6,4)
      else path(g,[[x,y-.01,z],[x*2,y+h,z-.05]],[.02,.002],t.hair,3)
    }
    if(g.near)for(const s of [-1,1])for(let i=0;i<2;i++)
      g.beam([s*.075,.24-.03*i,-.05-.03*i],[s*(.135+.01*i),.27-.02*i,-.085-.03*i],.006,bone,5,.004)
  })
  if(!g.near)return
  // Neck cloth knotted under the chin, a size too large.
  g.loft([[-.09,.105,.115,-.03],[-.055,.122,.132,-.022],[-.015,.113,.121,-.03]],(a,j)=>grain(tint(t.cloth,.7+.25*j),a,j,.3),n,false,
    ([x,y,z],a,j)=>[x,y+.016*sin(4*a+j)-.022*max(0,cos(a)),z])
}

/** Three plates hammered round a stump. There is no face to appeal to. */
function bucket(g:Forge,t:Theme){
  const n=g.near?24:8
  const steel=(a:number,j:number)=>grain(tint(black,1.18+.3*cos(3*a+j)),a,j,.36)
  g.loft([[-.075,.13,.151,-.004],[-.06,.137,.158,-.004],[.06,.134,.157,-.004],[.17,.13,.151,-.007],[.262,.121,.139,-.012],[.284,.107,.123,-.013]],
    (a,j)=>j===1?grain(worn,a,j,.4):steel(a,j),n,'top',
    ([x,y,z],a,j)=>[x,y+(j<2?-.034*max(0,cos(a))+.024*abs(sin(a)):0),z+.02*max(0,cos(a))**7])
  // Sight and breath are cut, not fitted. The slits are deep and black.
  const face=(u:number,v:number,d=0):V=>{
    const a=(u-.5)*2.3
    return [(.135+d)*sin(a),v,(.156+d)*cos(a)-.005+.02*max(0,cos(a))**7]
  }
  for(const s of [-1,1])patch(g,g.near?8:2,1,(u,v)=>face(.5+s*(.045+.27*u),.139+.016*v+.024*u,.0035),color(0x060505,.05),s<0)
  g.dress(pick('extra',0),()=>{
    for(const s of [-1,1])path(g,[[s*.116,.216,-.03],[s*.19,.243,-.041],[s*.243,.31,-.024],[s*.239,.394,.022]],
      [.036,.031,.021,.002],tint(horn,.9),g.near?8:4)
  })
  g.dress(pick('extra',1),()=>{
    for(let i=0;i<5;i++){
      const z=.1-.055*i,h=.085+.03*sin(PI*i/4)
      g.loft([[.262,.012,.024,z],[.262+h*.55,.009,.019,z-.012],[.262+h,.001,.002,z-.035]],(a,j)=>grain(j===1?worn:black,a,j),g.near?6:3)
    }
  })
  if(!g.near)return
  for(const s of [-1,1])for(let i=0;i<9;i++){
    const u=.5+s*(.06+.05*(i%3)+.012*Math.floor(i/3)),y=.012+.029*Math.floor(i/3)
    g.ball(face(u,y,.001),[.0062,.0062,.004],color(0x050404,.05),6,3)
  }
  for(const y of [.103,.179])g.loft([[y,.138,.161,-.004],[y+.007,.142,.165,-.004],[y+.021,.137,.16,-.004]],(a,j)=>grain(j===1?worn:rust,a,j,.3),n,false,
    ([x,h,z],a)=>[x,h,z+.02*max(0,cos(a))**7])
  g.loft([[-.045,.008,.007,.171],[.12,.013,.01,.176],[.24,.012,.009,.157],[.291,.009,.006,.115]],(a,j)=>grain(worn,a,j),6)
  for(let i=0;i<16;i++){
    const a=i*TAU/16
    for(const y of [.114,.19])g.ball([.143*sin(a),y,.166*cos(a)-.004+.02*max(0,cos(a))**7],[.007,.007,.006],i%4?worn:rust,5,3)
  }
  // Axe scars, bright at the bottom of the cut.
  for(const [u,y,d] of [[.61,.21,.05],[.34,.06,-.06],[.7,.03,.045],[.29,.23,.03]])
    for(const k of [0,1])patch(g,1,3,(a,v)=>face(u+d*v+.006*(a-.5)*(1-v)+k*.006,y+.055*v,.002+.0005*k),k?pit:worn)
  // Mail and tarred hide close the gap at the collar.
  g.loft([[-.16,.16,.17,-.03],[-.095,.15,.163,-.02],[-.04,.131,.146,-.01]],(a,j)=>grain(j===1?iron:strap,a,j,.5),n,false,
    ([x,y,z],a)=>[x,y+.014*sin(7*a),z])
}

/** Rain cowl, stiff with grease, over a cloth tied across the jaw. */
function cowl(g:Forge,t:Theme){
  const n=g.near?24:8
  const dye=(a:number,j:number)=>grain(tint(t.cloth,.72+.26*sin(9*a+j)-.16*back(a)),a,j,.24)
  g.loft([[-.1,.172,.176,-.034],[.03,.151,.165,-.028],[.13,.138,.162,-.02],[.21,.129,.165,-.014],[.275,.103,.146,-.022],[.318,.058,.1,-.05],[.33,.02,.045,-.09]],
    dye,n,false,([x,y,z],a,j)=>[x*(1+.03*sin(5*a+j)),y+.012*sin(4*a+j),z],.62,TAU-1.24)
  g.loft([[.196,.137,.186,-.01],[.222,.131,.182,-.01],[.287,.1,.151,-.02],[.326,.06,.107,-.046],[.342,.018,.05,-.088]],
    dye,n,'top',([x,y,z],a,j)=>[x,y+(1-j/4)*(.026*cos(a)-.05*abs(sin(a))),z+(j===0?.012*max(0,cos(a)):0)])
  // The cloth mask sits proud of the snout and hangs in a wet point.
  const mask=(u:number,v:number):V=>{
    const a=(u-.5)*2.5
    return [.114*sin(a)*(1-.16*(1-v)),-.055+.135*v-.05*(1-v)*cos(a)-.014*cos(2*a)*v,.158*cos(a)**.8+.02*sin(PI*v)-.022*(1-v)]
  }
  patch(g,g.near?18:6,g.near?6:2,mask,(u,v)=>grain(tint(t.dark,1.1+.35*sin(23*u+3*v)*(1-.5*v)-.25*v),u*9,v*3,.2))
  if(!g.near)return
  for(const s of [-1,1])path(g,[mask(.5+.48*s,.9),[s*.124,.08,.02],[s*.12,.09,-.09]],[.008,.009,.006],t.dark,5)
  for(let i=0;i<7;i++){
    const a=(i-3)*.21
    path(g,[[.14*sin(a),.225+.026*cos(a)-.05*abs(sin(a)),.19*cos(a)-.01],[.141*sin(a),.2+.02*cos(a),.196*cos(a)-.01]],[.0045,.001],i%2?bone:oldGold,4)
  }
  g.dress(pick('extra',0),()=>{
    for(let i=0;i<5;i++)lock(g,[[-.11,.23,-.03-.02*i],[-.16,.28+.02*i,-.09-.02*i],[-.18,.31+.03*i,-.18-.02*i]],[.004,.017,.001],i%2?ash:tint(bone,.5+.1*i),.2,4)
  })
}

/** Horn spurs along the crown and a torn iron ring. */
function crags(g:Forge,t:Theme){
  const count=g.near?13:4
  for(let i=0;i<count;i++){
    const q=i/(count-1),a=(i*2.399)%TAU
    const z=.09-.24*q,x=.062*sin(a)*(.5+.5*sin(PI*q)),y=.246+.03*sin(PI*q)-.07*q*q
    const h=.03+.036*abs(sin(i*2.1))
    g.loft([[y-.02,.02,.021,z,x],[y+h*.4,.015,.015,z-.006,x*1.2],[y+h,.003,.004,z-.022,x*1.45]],(b,j)=>grain(tint(horn,.62+.3*j),b+i,j,.3),g.near?7:4)
  }
  for(const s of [-1,1])path(g,[[s*.085,.186,.05],[s*.128,.222,.026],[s*.151,.279,.03],[s*.139,.324,.068]],[.031,.028,.017,.002],tint(horn,.85),g.near?8:4)
  if(!g.near)return
  const ring:V[]=[]
  for(let i=0;i<=11;i++){const a=i*TAU/12;ring.push([.024*sin(a),.075+.026*cos(a)-.02,.172+.012*cos(a)])}
  path(g,ring,.0055,oldGold,6)
}

export function broodChest(g:Forge,t:Theme){
  if(t.goblin)return jerkin(g,t)
  if(t.hillman)return furs(g,t)
  return hulk(g,t)
}
export function broodArm(g:Forge,t:Theme,j:number){
  const s=j?-1:1,n=g.near?14:6,flesh=(k:number)=>(a:number,h:number)=>grain(tint(t.skin,k+.12*cos(2*a+h)),a,h,.12)
  if(t.troll)return trunk(g,t,j)
  g.joint=3+j*3
  if(t.goblin){
    g.loft([[-.342,.052,.055],[-.24,.066,.072],[-.12,.073,.08],[-.02,.078,.082],[.055,.064,.068]],flesh(.86),n)
    g.loft([[-.105,.092,.099],[-.03,.1,.106],[.045,.085,.09],[.083,.043,.049]],(a,h)=>grain(tint(t.cloth,h===0?.55:.92),a,h,.28),n,true,
      ([x,y,z],a,h)=>[x,y+(h===0?.024*sin(5*a):0)-.02*max(0,s*sin(a)),z])
    if(!j)g.loft([[-.07,.108,.118],[-.055,.113,.122],[.02,.102,.111],[.082,.052,.061]],(a,h)=>grain(tint(h===1?worn:black,1.3),a,h,.4),n,true,
      ([x,y,z],a)=>[x,y-.03*max(0,sin(a)),z])
    g.joint++
    g.loft([[-.335,.038,.04],[-.2,.052,.056],[-.06,.062,.066],[.025,.055,.058]],flesh(.8),n)
    if(!g.far)wraps(g,-.31,-.13,.046,.063,g.near?6:2,sack,strap)
    return
  }
  // Bare, scarred and tattooed. A fleece cape covers the shoulder.
  g.loft([[-.342,.066,.069],[-.25,.083,.09],[-.13,.1,.105],[-.03,.104,.11],[.05,.08,.086]],flesh(.95),n)
  if(g.near)for(let i=0;i<3;i++)patch(g,9,1,(u,v)=>{
    const a=s*1.5+(u-.5)*2.6,r=.101-.012*i
    return [r*sin(a),-.13-.035*i+.012*sin(u*19)+.011*v,(r+.006)*cos(a)]
  },color(0x27313a,-1))
  g.loft([[-.212,.1,.107],[-.19,.105,.112],[-.17,.101,.107]],(a,h)=>h===1?oldGold:strap,n,false)
  g.loft([[-.075,.121,.134],[.015,.127,.137],[.079,.085,.099],[.101,.04,.05]],(a,h)=>grain(bear,a,h,.35),n,true,([x,y,z],a)=>[x,y-.03*max(0,s*sin(a)),z])
  if(g.near)pelt(g,(a,k)=>[(.119-.012*k)*sin(a),-.055+.055*k-.03*max(0,s*sin(a)),(.13-.012*k)*cos(a)],.085,bear,3,19)
  g.joint++
  g.loft([[-.33,.05,.052],[-.21,.066,.071],[-.07,.081,.086],[.025,.071,.075]],flesh(.93),n)
  g.loft([[-.27,.06,.064],[-.25,.066,.07],[-.13,.083,.087],[-.105,.081,.086]],(a,h)=>grain(h===0||h===3?hide:leather,a,h,.25),n,false)
  if(g.near)for(let i=0;i<5;i++){
    const y=-.24+.028*i
    path(g,[[-.02,y,.073+.003*i],[.02,y+.018,.074+.003*i]],.004,hemp,4)
  }
}

function jerkin(g:Forge,t:Theme){
  const n=g.near?18:8
  g.joint=0
  g.loft([[-.27,.206,.17],[-.13,.188,.155],[.02,.17,.14],[.14,.158,.132]],(a,h)=>grain(tint(t.cloth,.72+.1*h),a,h,.3),n,false,
    ([x,y,z],a,h)=>[x*(1+.05*sin(6*a)*(1-h/3)),y+(h===0?.045*sin(5*a)+.03*sin(11*a):0),z*(1+.05*cos(7*a)*(1-h/3))])
  g.joint=1
  g.loft([[.02,.166,.137],[.17,.164,.142],[.33,.19,.153],[.45,.195,.142],[.53,.128,.114],[.565,.09,.09]],(a,h)=>grain(tint(t.cloth,.95),a,h,.24),n)
  g.loft([[.055,.183,.155],[.2,.184,.163],[.37,.208,.17],[.485,.195,.15],[.535,.142,.124]],(a,h)=>grain(tint(h===0?strap:leather,1+.18*sin(4*a)),a,h,.32),n,false,
    ([x,y,z],a,h)=>[x,y+.02*sin(3*a)*(h===0?1:.2),z],.36,TAU-.72)
  g.loft([[.02,.186,.158],[.031,.192,.164],[.071,.187,.159]],strap,n,false)
  if(!g.near){sling(g,1,.185,hide);return loot(g,t)}
  // Scraps of someone else's harness, laced on where they fit.
  for(const [a,y,w] of [[.75,.31,.06],[-.86,.24,.052],[2.5,.33,.07],[-2.2,.36,.058]] as const)
    g.basis([.197*sin(a),y,.168*cos(a)],[cos(a),0,-sin(a)],[0,1,0],[sin(a),0,cos(a)],()=>{
      plaque(g,[[-w,-.045],[w*.8,-.06],[w,.03],[w*.2,.055],[-w*.9,.04]],.012,.01,tint(black,1.5),.12,rust)
      for(const s of [-1,1])g.ball([s*w*.6,0,.016],[.006,.006,.005],rust,5,3)
    })
  sling(g,1,.19,strap,.04)
  // Belt of pouches, a string of teeth, a stolen spoon.
  for(const [a,w] of [[.55,.05],[-.62,.042],[1.5,.047],[-1.62,.05]] as const)
    g.basis([.19*sin(a),.03,.163*cos(a)],[cos(a),0,-sin(a)],[0,1,0],[sin(a),0,cos(a)],()=>{
      g.loft([[-.075,w*.7,.018,.022],[-.04,w,.029,.024],[.012,w*.9,.022,.016]],(b,j)=>grain(j?leather:hide,b,j,.25),9)
      plaque(g,[[-w*.9,-.02],[w*.9,-.02],[w*.9,.018],[-w*.9,.018]],.045,.006,strap)
      g.ball([0,-.014,.051],[.006,.006,.005],bone,5,3)
    })
  for(let i=0;i<11;i++){
    const q=i/10-.5,x=.24*q,y=.44-.09*cos(PI*q),z=.166-.5*x*x
    path(g,[[x,y,z],[x*1.02,y-.017,z+.006],[x*1.04,y-.034-.008*sin(i*4),z+.002]],[.0055,.0065,.0008],i%4===1?rust:tint(bone,.8),5)
  }
  loot(g,t)
}
/** Two pack loads. Every one of them means to go home richer. */
function loot(g:Forge,t:Theme){
  g.joint=17
  g.dress(pick('back',0),()=>{
    g.loft([[-.36,.05,.045,-.085],[-.3,.12,.09,-.105],[-.17,.125,.095,-.105],[-.08,.066,.052,-.075],[-.055,.035,.03,-.07],[-.02,.06,.05,-.07]],
      (a,h)=>grain(tint(sack,1.1+.2*sin(5*a+h)),a,h,.28),g.near?14:6,true,([x,y,z],a,h)=>[x*(1+.06*sin(3*a+h)),y,z+.01*cos(4*a)])
    if(!g.near)return
    g.beam([0,-.067,-.07],[0,-.052,-.07],.039,hemp,8)
    // The pan, its long handle, and a rolled map of nowhere useful.
    g.basis([.1,-.23,-.165],[1,0,0],[0,.97,.22],[0,-.22,-.97],()=>{
      g.loft([[-.004,.082,.082],[.02,.092,.092],[.024,.088,.088]],(a,j)=>grain(j===1?worn:black,a,j,.4),13)
      g.beam([0,.012,.085],[0,.02,.25],.008,black,5,.012)
    })
  })
  g.dress(pick('back',1),()=>{
    for(let i=0;i<(g.near?5:3);i++)g.beam([-.17+.018*i,-.27+.03*sin(i*2),-.07-.022*(i%3)],[.15+.016*i,-.08+.03*cos(i*3),-.075-.02*((i+1)%3)],.014,i%2?oak:ash,g.near?6:3,.011)
    if(!g.near)return
    for(const u of [.3,.7])g.beam([-.17+.32*u-.006,-.27+.19*u-.012,-.092],[-.17+.32*u+.012,-.27+.19*u+.014,-.092],.044,hemp,8)
    g.beam([.03,-.21,-.12],[.03,-.33,-.12],.018,t.trim,7)
    g.ball([.03,-.35,-.12],[.026,.03,.026],light,7,5)
    for(let i=0;i<4;i++){const a=i*TAU/4;path(g,[[.03+.012*sin(a),-.31,-.12+.012*cos(a)],[.03+.034*sin(a),-.35,-.12+.034*cos(a)],[.03+.012*sin(a),-.392,-.12+.012*cos(a)]],.004,black,4)}
  })
}

function furs(g:Forge,t:Theme){
  const n=g.near?20:8
  g.joint=0
  g.loft([[-.25,.226,.182],[-.11,.212,.175],[.03,.19,.158],[.15,.18,.146]],(a,h)=>grain(tint(t.cloth,.66+.11*h),a,h,.22),n,false,
    ([x,y,z],a,h)=>[x,y+(h===0?.022*sin(9*a):0),z])
  g.joint=1
  g.loft([[.02,.19,.155],[.17,.187,.157],[.34,.222,.172],[.46,.225,.158],[.54,.145,.125],[.57,.1,.1]],
    (a,h)=>grain(tint(t.cloth,.86+.2*(abs(sin(6*a))>.72?1:0)),a,h,.2),n)
  // Hide vest, hair side out, laced over a wool tunic.
  g.loft([[.07,.207,.177],[.22,.205,.18],[.39,.24,.187],[.49,.215,.165],[.55,.15,.135]],(a,h)=>grain(tint(hide,.84+.12*h),a,h,.3),n,false,
    ([x,y,z],a,h)=>[x,y+(h===0?.03*sin(4*a):0),z],.27,TAU-.54)
  g.loft([[.0,.206,.176],[.013,.214,.183],[.082,.21,.178],[.095,.2,.17]],(a,h)=>grain(h===1?leather:strap,a,h),n,false)
  // The pelt stays a mantle even where the cloak has torn away.
  const ruff=(a:number,k:number):V=>[(.262-.028*k)*sin(a),.418+.042*k-.03*max(0,cos(a)),(.2-.012*k)*cos(a)-.012]
  g.loft([[.41,.25,.196,-.01],[.475,.245,.19,-.012],[.548,.17,.155,-.02],[.585,.115,.125,-.025]],(a,h)=>grain(bear,a,h,.35),n,false,([x,y,z],a)=>[x,y-.03*max(0,cos(a)),z])
  if(!g.near){g.ball([0,.05,.19],[.05,.05,.02],t.trim,6,4);return}
  pelt(g,ruff,.115,bear,4,34)
  for(let i=0;i<7;i++){
    const y=.13+.043*i,w=.036+.004*i
    path(g,[[-w,y,.176+.012*sin(i)],[0,y+.013,.188],[w,y+.004,.177]],.0042,hemp,4)
  }
  plaque(g,[[-.05,0],[0,-.05],[.05,0],[0,.05]].map(([x,y])=>[x,y+.047] as [number,number]),.196,.016,t.trim,.2)
  g.ball([0,.047,.202],[.014,.014,.009],color(0x7d2f1f,.35),8,4)
  // Neck ring of twisted bronze and a string of river stones.
  const torc:V[]=[]
  for(let i=0;i<=16;i++){const a=.35+(TAU-.7)*i/16;torc.push([.118*sin(a),.53-.024*cos(a),.125*cos(a)+.01])}
  path(g,torc,.0115,oldGold,7)
  for(const s of [-1,1])g.ball([s*.041,.507,.129],[.017,.017,.017],oldGold,8,5)
  g.joint=0
  for(const [x,l] of [[-.13,.19],[.155,.14]] as const){
    g.beam([x,.03,.15],[x*1.1,.03-l,.166],.024,leather,8,.013)
    g.beam([x,.03,.15],[x*.98,.083,.146],.014,horn,7,.018)
  }
}

/** Wild hair, plaited beard, soot and ochre. Three ways of dressing the skull. */
export function hillHead(g:Forge,t:Theme){
  g.joint=2
  const n=g.near?20:8,red=tint(t.hair,1.3)
  if(g.near){
    for(let i=0;i<34;i++){
      const q=i/33,a=1.25+q*(TAU-2.5),x=sin(a),z=cos(a),w=.02*sin(i*5.3),y=.205+.02*sin(i*3.1)
      lock(g,[[x*.05,.27,z*.07-.01],[x*.092,y+.02,z*.115-.012],[x*(.108+w*.3),.1,z*.128-.022],[x*(.125+w),.0,z*.15-.036],[x*(.135-w),-.1+.05*sin(i*2.2),z*.18-.06],[x*(.13+w),-.2+.07*sin(i*4.1),z*.21-.075]],
        [.016,.026,.026,.022,.016,.0008],tint(red,.85+.35*sin(i*2.63)),.6,4)
    }
    // Beard: a dense fan over the jaw and two ringed plaits.
    for(const s of [-1,1]){
      for(let i=0;i<19;i++){
        const q=i/18,x=s*(.004+.064*q),z=.118-.05*q*q,k=.012*sin(i*4.7)
        lock(g,[[x,.062+.028*q,z-.012],[x*1.05,.036+.026*q,z+.012],[x*1.02+k*.4,.004+.022*q,z+.026],[x*.86+k,-.05+.045*q,z+.032],[x*.7+k*.6,-.105+.07*q+k,z+.022]],
          [.006,.014,.016,.012,.0005],tint(red,.86+.3*sin(i*3.3)),.52,4)
      }
      path(g,[[s*.028,.0,.148],[s*.034,-.05,.166],[s*.037,-.115,.17],[s*.036,-.17,.166],[s*.034,-.2,.163]],[.013,.0125,.011,.009,.001],tint(red,.95),6)
      for(const y of [-.07,-.14])g.beam([s*.036,y,.169],[s*.036,y-.013,.17],.0145,oldGold,8)
      path(g,[[s*.006,.083,.131],[s*.03,.078,.133],[s*.052,.06,.124],[s*.062,.036,.121]],[.007,.0095,.008,.001],tint(red,1.1),5)
    }
  }else if(!g.far)g.loft([[-.13,.02,.02,.15],[-.07,.05,.03,.145],[.02,.074,.045,.1],[.075,.078,.05,.075]],red,7)
  if(g.far)return
  g.dress(pick('head',0),()=>{
    // Wolf-skin hood: the brow, ears and upper teeth of the animal.
    g.loft([[-.04,.135,.13,-.055],[.12,.122,.135,-.026],[.205,.117,.147,-.006],[.262,.1,.128,-.014],[.303,.062,.083,-.03],[.317,.02,.028,-.04]],
      (a,h)=>grain(tint(wool,.62+.1*h),a,h,.4),n,'top',([x,y,z],a,h)=>[x,y+(h<3?.03*cos(a):0),z],h0(.8),TAU-2*h0(.8))
    g.loft([[.203,.118,.158],[.235,.108,.148],[.281,.074,.112,.0],[.309,.03,.05,-.02]],(a,h)=>grain(tint(wool,.58+.1*h),a,h,.4),n,'top')
    g.loft([[.213,.049,.03,.158],[.24,.052,.042,.155],[.268,.03,.04,.12]],tint(wool,.5),g.near?10:5)
    for(const s of [-1,1])g.loft([[.268,.031,.014,-.005,s*.067],[.315,.021,.011,-.012,s*.083],[.354,.002,.003,-.02,s*.091]],tint(wool,.72),g.near?7:4)
    if(!g.near)return
    pelt(g,(a,k)=>[(.118-.012*k)*sin(a),.2+.034*k,(.142-.013*k)*cos(a)-.006],.055,tint(wool,.8),3,26,.75,TAU-1.5)
    for(const s of [-1,1]){
      g.ball([s*.036,.243,.172],[.0085,.0065,.006],color(0x100c0a,HORN),7,4)
      for(let i=0;i<4;i++)path(g,[[s*(.012+.012*i),.215,.18-.007*i],[s*(.013+.012*i),.199-(i===2?.012:0),.183-.007*i]],[.0042,.0005],bone,4)
    }
    g.ball([0,.226,.195],[.015,.011,.012],color(0x15100e,HORN),7,4)
  })
  g.dress(pick('head',1),()=>{
    // Boiled leather and iron ribs, two stag tines.
    g.loft([[.17,.107,.139],[.2,.109,.138],[.25,.092,.114,-.006],[.286,.05,.066,-.016],[.296,.01,.014,-.02]],(a,h)=>grain(tint(leather,.9),a,h,.3),n,'top',
      ([x,y,z],a,h)=>[x,y-.05*back(a)*(1-h/4),z])
    g.loft([[.165,.111,.144],[.176,.114,.147],[.2,.111,.142]],(a,h)=>grain(h===1?worn:black,a,h),n,false,([x,y,z],a)=>[x,y-.05*back(a),z])
    for(const s of [-1,1]){
      path(g,[[s*.1,.213,.01],[s*.155,.262,-.02],[s*.187,.34,-.03],[s*.178,.43,.0]],[.017,.015,.011,.001],tint(bone,.62),g.near?7:4)
      if(g.near)for(const [a,b] of [[[s*.165,.283,-.024],[s*.222,.325,.034]],[[s*.186,.35,-.028],[s*.236,.4,-.055]]] as [V,V][])g.beam(a,b,.0105,tint(bone,.66),6,.001)
    }
    if(g.near)for(const a of [0,1.05,-1.05,2.1,-2.1,PI])path(g,[[.108*sin(a),.19-.05*back(a),.138*cos(a)],[.093*sin(a),.251-.02*back(a),.115*cos(a)],[.05*sin(a),.289,.066*cos(a)-.014]],[.009,.008,.006],black,5)
  })
  g.dress(pick('head',2),()=>{
    // No helm. A headband, hawk feathers, a topknot bound in wire.
    g.loft([[.183,.093,.125],[.194,.096,.127],[.211,.092,.122]],(a,h)=>grain(t.dark,a,h),n,false)
    path(g,[[0,.25,-.03],[0,.3,-.045],[.0,.32,-.1],[.01,.24,-.17],[.0,.1,-.2]],[.034,.03,.034,.028,.002],red,g.near?8:4)
    g.beam([0,.272,-.037],[0,.297,-.043],.033,oldGold,8)
    if(g.near)for(let i=0;i<3;i++)lock(g,[[-.093,.195,.0-.02*i],[-.112,.13,-.03-.025*i],[-.125,.04-.02*i,-.045-.03*i]],[.003,.015,.0008],i%2?bone:tint(ash,.6),.18,4)
  })
}
const h0=(a:number)=>a

/** The troll. Hide like wet slate, irons it never agreed to. */
function hulk(g:Forge,t:Theme){
  const n=g.near?28:g.far?6:12
  const skin=(a:number,h:number)=>grain(tint(t.skin,.86+.12*sin(4*a+h)-.14*back(a)),a,h,.16)
  g.joint=0
  g.loft([[-.21,.243,.2],[-.08,.283,.238],[.06,.287,.262,.012],[.17,.272,.25,.016]],skin,n,false)
  g.joint=1
  const muscle=([x,y,z]:V,a:number,h:number):V=>{
    const f=max(0,cos(a)),chest=h===4||h===5?.03*f*abs(sin(2*a)):0,belly=h===1||h===2?.02*f**3:0
    return [x,y+.012*sin(5*a+h),z+chest+belly-.016*back(a)*(1-abs(sin(a)))*(h>1&&h<6?1:0)]
  }
  const body:Ring[]=[[-.05,.263,.236,.016],[.06,.292,.283,.034],[.17,.3,.29,.04],[.28,.31,.258,.018],[.38,.345,.243,-.012],[.47,.356,.232,-.036],[.55,.293,.203,-.06],[.63,.18,.16,-.05],[.66,.12,.13,-.03]]
  g.loft(g.far?[body[0],body[2],body[4],body[6],body[8]]:body,skin,n,true,muscle)
  g.joint=0
  if(g.far){g.loft([[-.36,.2,.17],[-.03,.29,.26]],t.cloth,5,false);return}
  // Loincloth cut from a tent, hung on a ship's cable.
  g.loft([[-.43,.2,.2,.02],[-.25,.255,.236,.014],[-.05,.293,.262,.01],[.0,.292,.265,.01]],(a,h)=>grain(tint(t.cloth,h===0?.5:.8+.14*sin(9*a)),a,h,.26),n,false,
    ([x,y,z],a,h)=>[x,y+(h===0?.075*sin(3*a+.6)+.04*sin(8*a):0),z])
  g.loft([[-.022,.302,.278,.01],[.006,.312,.288,.01],[.034,.303,.28,.01]],hemp,n,false,([x,y,z],a)=>[x+.004*sin(40*a),y+.02*sin(a),z])
  g.joint=1
  const plateAt=(a:number,y:number,r:number,fn:()=>void)=>g.basis([r*sin(a),y,r*.79*cos(a)],[cos(a),0,-sin(a)],[0,1,0],[sin(a),0,cos(a)],fn)
  // Harness: two bands of iron and a riveted breast scrap.
  for(const d of [-1,1])patch(g,2,g.near?13:6,(u,v)=>{
    const x=d*(.52*v-.27)+.07*(u-.5),y=.08+.43*v,b=.302+.02*v
    return [x,y,.29*Math.sqrt(max(.05,1-(x/b)**2*.94))+.05-.02*v-.045*v*v]
  },(u,v)=>grain(d>0?leather:strap,u*6,v*9,.3))
  if(!g.near)return
  plateAt(0,.33,.34,()=>{
    plaque(g,[[-.1,-.02],[-.05,-.11],[.06,-.1],[.11,.0],[.07,.1],[-.06,.095]],.03,.026,tint(black,1.4),.12,worn)
    for(let i=0;i<6;i++){const a=i*TAU/6;g.ball([.075*sin(a),.07*cos(a),.036],[.011,.011,.008],rust,6,3)}
  })
  // Slate-like callus down the spine and over both shoulders.
  for(let i=0;i<46;i++){
    const q=(i*.618)%1,s=i%2?1:-1,a=PI+s*(1.25*((i*.367)%1)),y=.12+.46*q
    const rx=.3+.06*sin(PI*q*.8),rz=.245-.02*q,w=.022+.02*abs(sin(i*2.3))
    g.basis([rx*sin(a),y,rz*cos(a)-.03*q],[cos(a),0,-sin(a)],[0,1,0],[sin(a),0,cos(a)],()=>
      g.loft([[-w,w*.75,.012,.004],[0,w,.024,.008],[w*1.1,w*.4,.01,.004]],(b,j)=>grain(tint(t.skin,.55+.2*j),b+i,j,.2),7))
  }
  // Old arrows. Nobody has pulled them out.
  for(const [a,y,l] of [[2.6,.42,.2],[-2.35,.3,.16],[3.35,.52,.23],[-.95,.47,.13],[1.32,.2,.12]] as const){
    const d:V=[sin(a+.2),.35,cos(a+.2)],o:V=[.3*sin(a),y,.23*cos(a)-.02]
    const tip:V=[o[0]+d[0]*l,o[1]+d[1]*l,o[2]+d[2]*l]
    g.beam(o,tip,.0046,ash,5)
    if(l>.15)for(let k=0;k<3;k++){const b=k*TAU/3;path(g,[tip,[tip[0]-d[0]*.035+.016*sin(b),tip[1]-d[1]*.035,tip[2]-d[2]*.035+.016*cos(b)],[tip[0]-d[0]*.06,tip[1]-d[1]*.06,tip[2]-d[2]*.06]],[.001,.004,.001],bone,3)}
  }
  // A collar and the length of chain that used to be fastened to a stake.
  g.loft([[.585,.2,.187,-.05],[.6,.212,.199,-.05],[.645,.207,.193,-.045],[.658,.192,.18,-.045]],(a,h)=>grain(h===1?worn:black,a,h,.35),n,false,([x,y,z],a)=>[x,y-.075*max(0,cos(a)),z+.02*max(0,cos(a))])
  chain(g,[[.05,.53,.18],[.11,.45,.24],[.15,.34,.27],[.16,.22,.31],[.15,.1,.32],[.17,-.03,.3]],.021)
  g.joint=0
  for(const s of [-1,1])for(let i=0;i<3;i++){
    // Trophies on the cable: helms too small to be worn.
    if(s>0&&i===1){
      g.basis([.24,-.1,.2],[.7,0,-.7],[0,1,0],[.7,0,.7],()=>{
        g.loft([[-.05,.055,.065],[-.02,.058,.068],[.04,.045,.052],[.066,.01,.012]],(a,h)=>grain(h===0?oldGold:worn,a,h,.3),12,'top')
        g.beam([0,.066,0],[0,.13,-.01],.004,hemp,4)
      })
    }else path(g,[[s*(.1+.075*i),.0,.27-.05*i],[s*(.105+.075*i),-.07,.29-.05*i],[s*(.1+.075*i),-.13-.02*i,.285-.05*i]],[.008,.018,.002],i%2?bone:horn,6)
  }
}
function chain(g:Forge,points:V[],r:number){
  let i=0
  for(let k=1;k<points.length;k++){
    const a=points[k-1],b=points[k],d=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),m=Math.max(1,Math.round(d/(r*1.55)))
    for(let j=0;j<m;j++,i++){
      const u=(j+.5)/m,o:V=[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u]
      g.frame(o,[b[0]-a[0],b[1]-a[1],b[2]-a[2]],()=>{
        const link:V[]=[]
        for(let q=0;q<=8;q++){const c=q*TAU/8;link.push(i%2?[r*.62*sin(c),r*1.12*cos(c),0]:[0,r*1.12*cos(c),r*.62*sin(c)])}
        path(g,link,r*.24,i%5?black:rust,5)
      })
    }
  }
}
function trunk(g:Forge,t:Theme,j:number){
  const s=j?-1:1,n=g.near?18:g.far?4:8
  const skin=(a:number,h:number)=>grain(tint(t.skin,.86+.14*cos(2*a+h)),a,h,.17)
  g.joint=3+j*3
  g.loft(g.far?[[-.34,.1,.1],[-.03,.15,.15],[.09,.09,.1]]:[[-.345,.093,.098],[-.24,.118,.13],[-.12,.128,.143],[-.01,.147,.155],[.07,.125,.135],[.115,.065,.075]],skin,n)
  if(!g.far&&!j){
    // One salvaged shoulder plate, the front of a cart boiler.
    g.loft([[-.09,.158,.17],[-.07,.168,.18],[.03,.163,.174],[.105,.115,.124],[.14,.04,.05]],(a,h)=>grain(tint(h===1?worn:black,1.25),a,h,.4),n,true,([x,y,z],a)=>[x,y-.07*max(0,sin(a))+.01*sin(5*a),z])
    if(g.near)for(let i=0;i<9;i++){const a=.1+i*.36;g.ball([.171*sin(a),-.055-.07*max(0,sin(a))+.01*sin(5*a),.183*cos(a)],[.012,.012,.009],rust,6,3)}
  }
  if(g.near&&j)for(let i=0;i<9;i++){
    const a=-.4-i*.29,y=.02+.05*sin(i*2.4),w=.02+.012*abs(sin(i*1.7))
    g.ball([.145*sin(a),y,.153*cos(a)],[w,w*.8,w],(b,h)=>grain(tint(t.skin,.6),b,h,.2),7,4)
  }
  g.joint++
  g.loft(g.far?[[-.35,.085,.085],[.03,.1,.105]]:[[-.35,.075,.08],[-.25,.098,.105],[-.12,.121,.13],[-.02,.115,.122],[.04,.092,.098]],skin,n)
  if(g.far)return
  g.loft([[-.325,.092,.096],[-.305,.102,.107],[-.245,.108,.113],[-.225,.101,.106]],(a,h)=>grain(h===1||h===2?worn:black,a,h,.4),n,false)
  if(g.near){
    g.box([0,-.277,.113],[.05,.05,.02],black)
    chain(g,[[s*.03,-.285,.125],[s*.045,-.38,.14],[s*.04,-.48,.13]],.018)
  }
}
export function trollFist(g:Forge,t:Theme,j:number){
  const s=j?-1:1,skin=tint(t.skin,.82)
  g.joint=5+j*3
  g.ball([s*.03,-.002,-.016],[.062,.092,.078],skin,g.near?11:5,g.near?7:3)
  if(!g.near)return
  for(let i=0;i<4;i++){
    const y=.056-.037*i
    path(g,[[s*.062,y,-.01],[s*.052,y,.055],[-s*.002,y,.074],[-s*.052,y,.044],[-s*.05,y,.004]],[.026,.027,.024,.021,.013],tint(t.skin,.9-.08*(i%2)),8,true)
    g.ball([-s*.056,y,.008],[.01,.012,.011],color(0x2f281f,HORN),6,3)
    g.ball([s*.063,y,.036],[.016,.019,.017],tint(t.skin,.68),6,4)
  }
  path(g,[[s*.02,.06,-.06],[-s*.035,.066,-.045],[-s*.066,.044,.0],[-s*.05,.02,.034]],[.032,.028,.024,.014],skin,8,true)
}
export function trollLeg(g:Forge,t:Theme,j:number){
  const s=j?-1:1,n=g.near?18:g.far?4:8
  const skin=(a:number,h:number)=>grain(tint(t.skin,.82+.13*cos(2*a+h)),a,h,.17)
  g.joint=9+j*3
  g.loft(g.far?[[-.46,.11,.115],[.04,.15,.165]]:[[-.47,.103,.11],[-.33,.128,.142],[-.17,.148,.165],[-.02,.152,.17],[.07,.13,.15]],skin,n)
  g.joint++
  g.loft(g.far?[[-.45,.09,.1],[.03,.12,.125]]:[[-.455,.08,.09],[-.36,.088,.1],[-.2,.12,.133,-.012],[-.08,.116,.126,-.006],[.03,.107,.114]],skin,n)
  if(!g.far){
    if(j)g.loft([[-.34,.1,.112],[-.325,.108,.12],[-.27,.114,.126],[-.25,.107,.118]],(a,h)=>grain(h===1?worn:black,a,h,.4),n,false)
    else wraps(g,-.36,-.2,.097,.122,g.near?6:2,sack,strap)
    if(g.near)for(let i=0;i<5;i++){const a=(i-2)*.36;g.ball([.103*sin(a),-.01+.035*cos(i*2.6),.104*cos(a)+.006],[.027,.032,.02],tint(t.skin,.63),7,4)}
  }
  g.joint++
  g.loft(g.far?[[-.105,.12,.17,.06],[.05,.09,.1]]:[[-.105,.121,.165,.06],[-.07,.126,.168,.057],[-.03,.111,.142,.04],[.03,.089,.1,.005],[.07,.082,.09]],skin,n)
  if(!g.near)return
  for(let i=0;i<4;i++){
    const x=s*(.085-.057*i),z=.21-.012*abs(i-1)
    g.ball([x,-.066,z],[.033,.038,.052],tint(t.skin,.82),9,6)
    g.loft([[-.075,.02,.012,z+.05,x],[-.05,.023,.016,z+.04,x],[-.034,.013,.012,z+.024,x]],color(0x2c251d,HORN),7)
  }
}
