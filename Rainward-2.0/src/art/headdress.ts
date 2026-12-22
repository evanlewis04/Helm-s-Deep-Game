import { Forge, color, cross, mul, tint, unit, vadd, vsub, TAU, type V, type C } from './mesh'
import { type Theme, oldGold, grain, enamel, HAIR } from './livery'
import { plaque, path, patch, ray, sweep, type XY } from './trim'

const { abs,sin,cos,PI,min,max }=Math
const amber=color(0xd5954a)
const cream=color(0xe6d4b2)

/** A tapered plait in the plane perpendicular to a curved centre-line. Two
 * cords exchange positions over a dark core. No repeated stacks of beads. */
function plait(g:Forge,spine:V[],radius:number,dye:C,band:C,turns=2.5){
  const n=spine.length-1
  const center=(f:number)=>{
    const p=min(n-.00001,max(0,f*n)),j=Math.floor(p)
    return vadd(spine[j],mul(vsub(spine[j+1],spine[j]),p-j))
  }
  path(g,spine,spine.map((_p,i)=>radius*(.712-.429*i/n)),tint(dye,.681),5,true)
  for(const d of [-1,1]){
    const arc:V[]=[],r:number[]=[],count=Math.ceil(turns*7)
    let x:V=[1,0,0]
    for(let j=0;j<=count;j++){
      const u=j/count,t=TAU*turns*u,dir=unit(vsub(center(u+.01),center(u-.01)))
      const z=unit(cross(x,dir));x=cross(dir,z)
      const v=radius*(.508-.312*u)
      arc.push(vadd(center(u),vadd(mul(x,v*d*cos(t)),mul(z,v*d*sin(t)))))
      r.push(v*1.116)
    }
    path(g,arc,r,tint(dye,d===1?1.112:.937),5)
  }
  g.beam(center(.837),center(.929),radius*.593,band,7,radius*.488)
  g.beam(center(.816),center(.841),radius*.603,tint(band,.636),7)
}

function sweptHair(g:Forge,t:Theme){
  const {hair,king,ranger}=t
  const ox=king?.085:.091
  g.ball([0,.143,-.028],[ox+.004,.115,.112],tint(hair,.796),18,9)
  g.loft([[.192,ox,.121],[.218,ox+.002,.124],[.24,.079,.111],[.258,.056,.078],[.263,.006,.009]],
    (a,j)=>grain(hair,a,j,.163),21,true,([x,y,z],a,h)=>{
      const root=(1-h/4)**1.56
      const wave=king?.014*sin(2.3*a+.5):ranger?.004*sin(5*a):0
      return [x,y+root*(wave-.167*((1-cos(a))*.5)**1.09),z-.006]
    })
  for(const s of [-1,1]){
    for(let i=0;i<7;i++){
      const u=i/6
      const y=king?.014*sin(2.5*u*s+.5):0
      const strand:V[]=[
        [s*(.009+.076*u),.196-.039*u+y,(ranger?.092:.107)-.067*u],
        [s*(.011+.079*u),.233-.046*u+y,.08-.074*u],
        [s*(.015+.072*u),.252-.068*u+y,.023-.06*u],
        [s*(.014+.063*u),.257-.054*u,-.049-.032*u],
        [s*(.013+.043*u),.226-.046*u,-.109]
      ]
      if(ranger){
        strand[3][1]+=.012+.026*u
        strand[4][1]+=.042+.029*u
        strand[4][0]*=.522
      }
      const dye=king&&i>=5?color(0xb48969,HAIR):tint(hair,1.116+.134*cos(i*4))
      path(g,strand,[.008,.012,.013,.013,.009],dye,5)
    }
    const x=s*.082
    path(g,[[x*.87,.172,.063],[x,.141,.042],[x*.992,.111,.037],[x*.987,.093,.034]],
      [.012,.012,.007,.0009],hair,5)
    path(g,[[x,.151,-.056],[x*1.13,.092,-.047],[x,.03,-.058],[x*.967,.004,-.079]],
      [.015,.026,.022,.002],hair,5)
  }
}

/** Caelan wears a folded, weathered circlet. The braid falls to the sword
 * shoulder, leaving the central sheaf on the cloak clear at the follow camera. */
function marshal(g:Forge,t:Theme){
  const {hair,trim}=t
  g.loft([[.158,.094,.124],[.164,.097,.128],[.18,.096,.129],[.185,.094,.126]],
    (a,h)=>grain(h===0||h===3?trim:enamel,a,h),28,false,([x,y,z],a)=>{
      const arc=.011*cos(a)-.023*cos(2*a)
      return [x,y+.011+arc,z]
    })
  for(const s of [-1,1]){
    const side:V[]=[]
    for(let j=0;j<=11;j++){
      const a=s*(.094+j*.155)
      side.push([.096*sin(a),.188+.011*cos(a)-.023*cos(2*a),.13*cos(a)])
    }
    path(g,side,.0035,trim,4)
    for(let j=0;j<3;j++){
      const a=s*(.224+j*.309),y=.192+.011*cos(a)-.023*cos(2*a)
      g.basis([.098*sin(a),y,.131*cos(a)],[cos(a),0,-sin(a)],[0,1,0],[sin(a),0,cos(a)],()=>{
        const leaf:XY[]=[[-s*.013,-.013],[s*.017,.01],[s*.022,.031],[-s*.003,.015]]
        plaque(g,s<0?leaf.reverse():leaf,.004,.005,trim)
      })
    }
    plait(g,[[s*.078,.191,.043],[s*.092,.194,-.016],[s*.079,.19,-.084],[s*.045,.172,-.128]],.014,hair,trim,1.75)
  }
  plaque(g,[[0,.149],[.016,.17],[.008,.193],[0,.209],[-.008,.193],[-.016,.17]],.14,.017,trim,.133)
  ray(g,(x,y)=>[x,y,.144],enamel,0,.173,.014,.008)
  g.ball([.016,.166,-.114],[.051,.041,.042],tint(hair,.886),8,5)
  plait(g,[[.022,.165,-.118],[.046,.131,-.153],[.067,.087,-.158],[.099,.041,-.159],
    [.12,-.013,-.161],[.126,-.074,-.169],[.122,-.142,-.18],[.127,-.183,-.179]],.036,hair,trim,3.63)
  path(g,[[.123,-.164,-.18],[.124,-.192,-.18],[.116,-.209,-.17]],[.016,.019,.002],hair)
}

function scout(g:Forge,t:Theme){
  const {hair,trim}=t
  // Side rows are braided into a single swept crest. Off-axis ties avoid a
  // ball-shaped topknot when the silhouette overlaps the arrow fletchings.
  g.ball([0,.256,-.067],[.059,.051,.074],hair,10,6)
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const x=s*(.019+.019*j)
      plait(g,[[x,.209-j*.008,.109-.012*j],[x,.245-j*.005,.063-.009*j],
        [x*.992,.268-j*.008,.011],[x*.908,.285-j*.008,-.048],
        [x*.626,.265-j*.006,-.122]],.015,tint(hair,1.19),j===0?amber:trim,2.03)
    }
  }
  g.beam([0,.266,-.11],[0,.286,-.139],.049,amber,10,.051)
  g.beam([0,.277,-.127],[0,.282,-.134],.052,oldGold,10)
  for(let j=-1;j<=1;j++){
    const x=j*.024
    plait(g,[[x,.275,-.133],[x*1.37,.292,-.17],[x*1.39,.257,-.202],
      [x*1.65,.216,-.212],[x*1.392,.158+.026*j,-.208],[x*.94,.109+.033*j,-.197]],
    .025,tint(hair,1+.139*j),j?trim:amber,2.761)
  }
  path(g,[[-.031,.286,-.129],[-.056,.273,-.151],[-.065,.224,-.155],[-.077,.142,-.164]],
    [.009,.014,.01,.0013],amber,4)
  const hoop:V[]=[]
  for(let j=0;j<=10;j++)hoop.push([-.091+.006*cos(j*PI/5),.083+.016*sin(j*PI/5),.006+.014*cos(j*PI/5)])
  path(g,hoop,.0031,trim,4)
}

function beacon(g:Forge,t:Theme){
  const {cloth,dark,trim}=t
  // The face aperture and outside panels share a swept elliptical opening.
  // Radial loops move from the jaw welt, up the stiff fold, then over the nape.
  const sections=[
    [.087,.139,.093,.109],[.101,.153,.097,.123],[.123,.177,.094,.127],
    [.133,.197,.091,.104],[.143,.207,.097,.043],[.139,.208,.091,-.051],
    [.128,.177,.088,-.134],[.103,.135,.048,-.177],[.067,.078,.027,-.194],[.001,.001,.013,-.21]
  ]
  const hood=(u:number,v:number,offset=0):V=>{
    const a=TAU*u,j=Math.min(8,Math.floor(v*9)),f=v*9-j
    const at=(k:number)=>sections[j][k]*(1-f)+sections[j+1][k]*f
    const c=cos(a),s=sin(a),q=max(0,-c)
    const base=(1-v)**1.6,top=max(0,c)
    const fold=(.004*sin(5*a-.44*v)+.007*cos(9*a+.371*v))*min(1,(1-v)*5)
    return [(at(0)+fold*(.49+1.67*q)+offset)*s,
      at(2)+(at(1)+offset)*c+.024*top**9*(1-v)+fold*c,
      at(3)+.038*base*top**4+.026*base*q-.058*base*s*s+fold*.754+offset]
  }
  patch(g,36,9,hood,(u,v)=>{
    const shade=.922+.092*cos(u*29+v)+.051*sin(17*u)+.08*cos(u*TAU)
    return grain(tint(v<=.1112?dark:cloth,shade),u,v,.061)
  })
  patch(g,28,2,(u,v)=>hood(u,.325*v,-.006),tint(dark,.769),true)
  patch(g,36,1,(u,v)=>hood(u,.162+.034*v,.003),trim)
  for(let i=0;i<8;i++){
    const a=(i+.5)/8
    patch(g,1,7,(u,v)=>hood(a+.004*(u-.5),.237+.704*v,.0015),tint(cloth,.743))
  }
  // The back panel has a lengthwise seam and a dark fork at the nape.
  const seam:V[]=[]
  for(let j=0;j<7;j++)seam.push(hood(0,.27+j*.114))
  path(g,seam,.0043,tint(cloth,.749),4)
  for(const s of [-1,1]){
    const edge:V[]=[]
    for(let j=0;j<=6;j++)edge.push(hood(s*.357,.956-j*.069,.003))
    path(g,edge,[.008,.007,.006,.006,.005,.004,.002],dark,4)
  }
  g.beam([0,.026,-.198],[0,.026,-.218],.019,trim,8)
  for(const s of [-1,1]){
    path(g,[[s*.053,.196,.116],[s*.076,.166,.085],[s*.086,.125,.081],
      [s*.082,.068,.097],[s*.069,.031,.112]],[.017,.014,.013,.007,.001],t.hair)
    path(g,[[s*.008,.196,.123],[s*.028,.203,.119],[s*.054,.22,.114],[s*.074,.239,.109]],
      [.004,.006,.006,.001],trim,5)
  }
  plaque(g,[[0,.165],[.013,.19],[0,.23],[-.013,.19]],.132,.014,trim)
  ray(g,(x,y)=>[x,y,.135],enamel,0,.19,.014,.007)
}

/** Durn's beard is dressed in three locks with ridged brass cuffs. The
 * separated silhouette and red field of the middle clasp survive at mid LOD. */
export function boundBeard(g:Forge,t:Theme){
  for(let j=-1;j<=1;j++){
    const x=.039*j,k=abs(j),r=(.029-.003*k),c=tint(t.hair,.966+.112*j)
    const spine:V[]=[[x,.057,.09-.013*k],[x*1.26,.024,.113-.014*k],[x*1.39,-.008,.127-.013*k],
      [x*1.4,-.046,.147-.017*k],[x*1.212,-.098+.028*k,.171-.021*k],[x*.973,-.144+.05*k,.168-.025*k]]
    plait(g,spine,r,c,t.trim,1.987)
    const a=spine[3],b=spine[4]
    g.beam(a,vadd(a,mul(vsub(b,a),.14)),.023,t.trim,9)
    g.beam(vadd(a,mul(vsub(b,a),.14)),vadd(a,mul(vsub(b,a),.426)),.021,j?oldGold:color(0x923719,.251),9)
    g.beam(vadd(a,mul(vsub(b,a),.426)),vadd(a,mul(vsub(b,a),.544)),.022,t.trim,9)
  }
  for(const s of [-1,1]){
    path(g,[[s*.003,.083,.122],[s*.018,.078,.127],[s*.039,.068,.116],
      [s*.052,.046,.112],[s*.061,.023,.112],[s*.066,.013,.112]],
      [.003,.011,.012,.009,.006,.001],tint(t.hair,1.163),6)
  }
}

function plume(g:Forge,t:Theme,s:number){
  // A forked, wind-bent horsehair plume with a gilt socket over each temple.
  // Distinct from the levy comb and kept compact above the spear arm.
  const foot:V=[s*.084,.233,-.017]
  if(g.near){
    g.beam([s*.052,.206,-.012],[s*.107,.254,-.029],.027,t.trim,8,.022)
    g.beam([s*.074,.224,-.016],[s*.096,.242,-.026],.029,enamel,8,.025)
    path(g,[[s*.083,.212,.006],[s*.099,.245,-.016],[s*.12,.249,-.056]],
      [.008,.012,.001],t.trim,5)
  }
  const count=g.near?7:g.far?1:2
  for(let i=0;i<count;i++){
    const u=count===1?.5:i/(count-1),dy=.019*sin(6.28*u)-.032*u
    const c=g.near?i===0||i===6?amber:i===1||i===5?cream:t.cloth:cream
    const strand:V[]=[foot,[s*(.112+.023*u),.274+.014*u,-.04+.029*u],
      [s*(.122+.048*u),.337+dy,-.087+.041*u],
      [s*(.108+.083*u),.378+dy,-.168+.038*u],
      [s*(.11+.075*u),.371+dy,-.244+.041*u],
      [s*(.108+.071*u),.329+dy-.038*u,-.33+.056*u],
      [s*(.101+.041*u),.212+dy+.056*sin(i*1.55),-.362+.06*u]]
    if(g.near)sweep(g,strand,[.009,.015,.017,.017,.016,.012,.0008],c,5)
    else if(g.far)g.tri(foot,strand[3],strand[6],c)
    else path(g,[foot,strand[2],strand[3],strand[5],strand[6]],[.017,.032,.034,.024,.001],c,3)
  }
}

export function headDress(g:Forge,t:Theme){
  if(t.rider){
    for(const s of [-1,1])plume(g,t,s)
    return
  }
  if(g.far)return
  if(!g.near){
    if(t.king)path(g,[[0,.159,-.114],[.087,.079,-.161],[.13,-.151,-.182]],
      [.035,.032,.014],t.hair,4)
    if(t.ranger)path(g,[[0,.225,-.086],[0,.285,-.132],[0,.252,-.209],[0,.099,-.203]],
      [.046,.052,.047,.016],t.hair,5)
    if(t.who==='tor'){
      g.loft([[-.124,.02,.021,.151],[-.055,.057,.025,.148],[.068,.063,.033,.096]],
        (_a,h)=>h===1?t.trim:t.hair,6)
    }
    if(t.veil)g.loft([[-.063,.142,.133],[.134,.127,.151],[.241,.102,.122],[.323,.027,.036]],t.cloth,9,false,
      ([x,y,z],a)=>[x,y,z-.021-.017*cos(2*a)],.675,TAU-1.35)
    return
  }
  if(t.king||t.ranger||t.veil)sweptHair(g,t)
  if(t.king)marshal(g,t)
  if(t.ranger)scout(g,t)
  if(t.veil)beacon(g,t)
}
