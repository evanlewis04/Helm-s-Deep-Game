import { Forge, type V, type C, TAU, tint, color } from './mesh'
import { grain, type Theme, oldGold, leather, hide, strap, iron, bone, SKIN } from './livery'
import { patch, path, plaque, ray } from './trim'

const {abs,cos,sin,max,PI}=Math
const rust=color(0x674331,.33),soot=color(0x282325,.11)
const flax=color(0x967755),sinew=color(0xa28a6e,SKIN)

export function warChest(g:Forge,t:Theme){
  const {who,width:w,climber,pike,plate,shadow,trim,edge,dark,cloth}=t
  const chief=who==='vark',n=g.near?18:8
  const leatherCoat=climber?leather:shadow
  const jacket=climber?tint(strap,1.31):tint(dark,.767)
  g.joint=0
  g.loft([[-.119,.208*w,.171],[-.044,.198*w,.165],[.147,.179*w,.141]],
    (a,h)=>grain(jacket,a,h,.193),n,false,([x,y,z],a,h)=>[x,y-.034*sin(7*a)*(1-h*.41),z])
  g.joint=1
  // Padded skin under four independent lames. Each is deeper towards the
  // centre, nicked unevenly along the free edge, dark below its neighbour.
  g.loft([[.001,.195*w,.152],[.132,.177*w,.134],[.332,.219*w,.168],[.461,.242*w,.152],
    [.506,.222*w,.139],[.551,.121,.106]],(a,h)=>grain(jacket,a,h,.161),n)
  g.loft([[.059,.214*w,.175],[.142,.197*w,.161]],strap,n,false)
  g.loft([[.473,.192*w,.167],[.534,.159*w,.156],[.572,.142,.139]],
    (a,h)=>grain(h===2?dark:cloth,a,h,.239),n,false,([x,y,z],a,h)=>
      [x,y-.028*cos(a)+.023*sin(4*a+h*.6),z+.016])
  if(!g.near){
    g.loft([[.138,.208*w,.165],[.359,.24*w,.193],[.47,.241*w,.162]],leatherCoat,n,false,
      ([x,y,z],a)=>[x,y+.041*sin(a)-.02*cos(4*a),z])
    // Preserve the staggered lames. At this distance the lit lower edge
    // makes each chest read as layered iron against the black undercoat.
    for(let j=0;j<3;j++){
      const y=.156+.093*j,x=(.217+j*.021)*w,z=.179+.013*j
      g.loft([[y,x,z],[y+.019,x,z],[y+.131,x-.014,z-.012]],
        (_a,i)=>climber?i===0?hide:leather:i===0?edge:i===1?plate:shadow,7,false,
        ([x,y,z],a)=>[x,y+.024*sin(a)+.013*cos(4*a),z+.015*max(0,cos(a))**4])
    }
    g.loft([[.441,.193*w,.184],[.481,.184*w,.181]],cloth,8,false,
      ([x,y,z],a)=>[x,y-.021*cos(a),z+.023])
    if(!climber)g.loft([[.396,.231*w,.217],[.476,.204*w,.181]],
      (_a,h)=>h?shadow:plate,8,false,([x,y,z],a)=>[x,y+.046*sin(a)**2+.027*sin(2*a),z])
    g.box([0,.1,.176],[.104,.067,.023],trim)
    patch(g,1,6,(u,v)=>[(.334*v-.164+.061*(u-.5))*(pike?-1:1),.115+.368*v-.037*u,.235-.073*(2*v-1)**2],
      climber?cloth:pike?strap:leather,pike)
    if(climber)coil(g,t)
    return
  }
  const posture=(a:number,q:number,h:number)=>.013*sin(3*a+.61*q)+.009*sin(6*a+.312*q)+
    .019*sin(a)*q+.032*abs(sin(a))-.012*cos(a)*(h+1)
  const rows=climber?3:4
  for(let i=0;i<rows;i++){
    const q=i/(rows-1),y=.159+q*.221,x=(.207+.048*q)*w,z=.169+.029*sin(q*2.23)
    g.loft([[y,x-.005,z-.005],[y+.008,x,z],[y+.032,x,z],[y+.127,x-.013,z-.014]],
      (a,h)=>{
        const c=climber?h===1?hide:leather:h===0?shadow:h===1?edge:h===3?shadow:plate
        return grain(tint(c,.817+.164*cos(a*5+q)),a,h+q,.239)
      },n,false,([x,y,z],a,h)=>[
        x+.004*sin(9*a+.27*i),y+posture(a,q,h)+.014*sin(8*a+3*i)*(1-h/3),
        z+.002*sin(11*a+.24*i)+.017*max(0,cos(a))**6
      ])
    for(const s of [-1,1]){
      const a=s*(.637+.082*i)
      g.ball([sin(a)*x,y+.025+posture(a,q,1),cos(a)*z+.006],[.007,.007,.007],i===0?rust:trim,5,3)
    }
  }
  // Overlapping diagonal gorget frames the jaw without hiding the teeth.
  if(!climber){
    g.loft([[.416,.207*w,.176],[.424,.212*w,.177],[.472,.207*w,.168],[.488,.184*w,.156]],
      (a,h)=>grain(h===1?tint(edge,.937):h===2?plate:shadow,a,h,.197),n,false,
      ([x,y,z],a,h)=>[x,y+.039*abs(sin(a))-.037*cos(a)+.029*sin(2*a),z+.033-.004*h])
    for(const s of [-1,1]){
      path(g,[[s*.018,.39,.221],[s*.129,.421+s*.022,.189],[s*.201,.47,.143]],
        [.006,.008,.003],pike?shadow:tint(trim,.76),5)
    }
  }
  g.loft([[.066,.215*w,.177],[.079,.218*w,.18],[.121,.213*w,.177],[.139,.208*w,.172]],
    (a,h)=>grain(h===0||h===3?hide:leather,a,h,.147),n,false,([x,y,z],a)=>[x,y+.021*sin(a),z])
  g.box([-.036,.101,.183],[.116,.078,.025],tint(trim,.747))
  g.box([-.036,.101,.196],[.087,.057,.012],strap)
  g.box([-.013,.104,.203],[.051,.013,.008],iron)
  for(const s of [-1,1]){
    for(let k=0;k<4;k++){
      const a=s*(.512+.272*k)
      g.ball([.217*w*sin(a),.098+.021*sin(a),.18*cos(a)],[.008,.008,.008],k%2?rust:oldGold,5,2)
    }
    // Diagonal back straps sit beneath the ragged mantle and remain on
    // bare-backed variants. The climber's rope is tied to this harness.
    patch(g,1,9,(u,v)=>[s*(.311*v-.155)+.056*(u-.5),.105+.361*v-.03*s*u,
      -.212+.071*(2*v-1)**2-(s===1?.012:0)],s===1?leather:strap,true)
  }
  const dir=pike?-1:1
  const baldrick=(u:number,v:number,d=0):V=>{
    const x=dir*(.372*v-.193)+.062*(u-.5)
    return [x,.111+.377*v-.026*dir*(u-.5),.23-.059*(2*v-1)**2-.311*x*x+d]
  }
  patch(g,2,9,baldrick,climber?tint(cloth,.7):tint(leather,.84))
  for(const side of [.061,.86])patch(g,1,9,(u,v)=>baldrick(side+.061*u,v,.003),hide)
  patch(g,1,2,(u,v)=>baldrick(u*1.35-.171,.742+.103*v,.005),tint(trim,.789))
  patch(g,1,1,(u,v)=>baldrick(u*.823+.087,.761+.065*v,.009),strap)
  for(let i=0;i<3;i++){
    const p=baldrick(.53,.231+.146*i,.003)
    g.ball(p,[.008,.008,.008],trim,5,3)
    if(!climber)path(g,[p,[p[0]-.014*dir,p[1]-.016,p[2]+.021],[p[0]-.024*dir,p[1]-.049,p[2]+.019]],
      [.006,.011,.001],tint(bone,.847-.07*i),5)
  }
  if(climber){
    coil(g,t)
  }else{
    // A narrow guard for the carrier's unprotected flank.
    g.basis([-.159*w,.053,.113],[.713,0,.701],[0,1,0],[-.701,0,.713],()=>{
      plaque(g,[[-.071,.063],[-.068,-.043],[.009,-.061],[.068,-.039],[.06,.047]],.047,.051,strap,.127,leather)
      g.box([0,.022,.059],[.107,.019,.012],leather)
      g.beam([0,.018,.06],[0,.018,.076],.011,trim,5)
    })
  }
  if(chief){
    for(const s of [-1,1]){
      path(g,[[s*.184,.47,.167],[s*.124,.419,.198],[s*.063,.383,.236],[0,.346,.249]],
        [.013,.012,.009,.008],strap,6)
      for(let i=0;i<5;i++){
        const u=i/4
        path(g,[[s*(.021+.116*u),.354+.082*u,.25-.057*u],[s*(.024+.128*u),.328+.083*u,.256-.057*u],
          [s*(.01+.12*u),.273+.103*u,.256-.066*u]],[.011,.014,.001],tint(bone,.72+.17*u),6)
      }
    }
  }
}

function coil(g:Forge,t:Theme){
  // Braided mooring rope over the bare shoulder, separate from the split
  // waist cloth. Its three turns follow one another over the back.
  g.joint=1
  const turns=g.near?3:1
  for(let i=0;i<turns;i++){
    const points:V[]=[],n=g.near?17:9
    for(let j=0;j<=n;j++){
      const a=TAU*j/n
      points.push([-.154-.016*i+.107*sin(a)+.043*cos(a),.292+.237*cos(a)+.012*i,-.194-.035*sin(a)-.039*cos(a)+.011*i])
    }
    path(g,points,g.near?.016:.035,i===1?tint(flax,.737):flax,g.near?6:4)
  }
  if(!g.near){
    path(g,[[-.125,.52,-.211],[-.178,.579,.013],[-.187,.477,.156],[-.092,.246,.236],[.081,-.038,.19]],
      .021,flax,4)
    return
  }
  for(const [x,y,z] of [[-.131,.517,-.232],[-.201,.082,-.157]]){
    g.beam([x-.047,y-.023,z],[x+.045,y+.021,z+.017],.025,strap,7)
  }
  path(g,[[-.125,.52,-.211],[-.143,.565,-.109],[-.189,.561,.016],[-.199,.489,.13],[-.161,.4,.176],
    [-.09,.25,.232],[.031,.068,.199],[.084,-.041,.193]],
    [.016,.019,.019,.017,.017,.016,.014,.009],flax,6)
  g.joint=0
  for(const s of [-1,1]){
    const x=.172+.019*s,z=-.107+.031*s
    path(g,[[x,.103,z],[x+.04,.008,z-.013],[x+.024,-.151,z-.013],[x+.037,-.196,z-.028],
      [x+.064,-.169,z-.048],[x+.058,-.078,z-.043]],[.012,.014,.014,.019,.013,.001],tint(iron,.861+.162*s),6)
  }
}

export function warSleeve(g:Forge,t:Theme,j:number){
  const s=j===0?1:-1,{climber,pike,plate,cloth,skin,edge,shadow,trim}=t
  const chief=t.who==='vark',bare=climber&&j===1
  const n=g.near?13:6,w=chief?1.127:climber?.94:1.032
  g.joint=3+3*j
  const muscle=climber||chief?tint(skin,.859):leather
  g.loft([[-.34,.073,.071],[-.243,.091*w,.099*w],[-.157,.106*w,.112*w],[-.047,.104*w,.107*w],[.04,.089,.089]],
    (a,h)=>grain(tint(muscle,.849+.198*cos(3*a+.113*h)),a,h,.143),n)
  if(!g.near){
    if(!bare)g.loft([[-.16,.111*w,.126*w],[-.034,.151*w,.162*w],[-.016,.151*w,.158*w],[.067,.119,.125],[.107,.051,.065]],
      (_a,h)=>climber?h===1?hide:leather:h===1?edge:h===2?plate:shadow,n,true,
      ([x,y,z],a)=>[x,y-.06*max(0,s*sin(a))+.022*cos(a),z])
    if(pike){
      for(const z of [-.061,.041])g.loft([[.013,.021,.065,z,s*.105],[.069,.023,.057,z-.036,s*.127],
        [.154-z*.25,.006,.007,z-.137,s*.158]],(_a,h)=>h?plate:edge,4)
    }else if(chief||t.who==='raider'&&j===0){
      for(const k of [-1,1])path(g,[[s*.081,.021,.085*k],[s*.122,.103,.085*k],
        [s*(chief?.227:.179),.193-.042*k,.085*k-.063]],[.046,.036,.002],k===1?trim:shadow,4)
    }
    if(bare)g.loft([[-.211,.106,.109],[-.159,.111,.115]],cloth,6,false)
    g.joint++
    g.loft([[-.328,.05,.057],[-.167,.083,.087],[.017,.089,.083]],bare?muscle:climber?leather:plate,n,false)
    g.loft([[-.259,.074,.074],[-.221,.075,.081]],strap,6,false)
    return
  }
  g.loft([[-.263,.094*w,.095*w],[-.253,.097*w,.098*w],[-.231,.096*w,.098*w]],
    (a,h)=>grain(h===1?strap:leather,a,h),n,false)
  if(bare){
    g.ball([.008*s,-.062,.02],[.099,.123,.111],(a,h)=>grain(muscle,a,h,.14),10,6)
    for(let i=0;i<3;i++){
      patch(g,7,1,(u,v)=>{
        const a=s*1.43+u-.46
        return [.103*sin(a),-.139+.074*u+.011*i+.004*v,.113*cos(a)]
      },i===1?strap:sinew)
    }
    g.loft([[-.205,.102*w,.108*w],[-.169,.111*w,.114*w]],cloth,n,false)
  }else{
    const sweep=([x,y,z]:V,a:number,h:number):V=>[
      x,y-.064*max(0,s*sin(a))+.024*cos(a)-.017*sin(a*5+h*.27),z]
    const material=climber?leather:plate
    const count=pike?3:climber?1:2
    for(let i=0;i<count;i++){
      const y=-.137+.048*i,r=(.113+.014*i)*w
      g.loft([[y,r,r+.014],[y+.017,r+.007,r+.017],[y+.079,r-.006,r+.001]],
        (a,h)=>grain(h===0?shadow:h===1?climber?hide:edge:tint(material,.762),a,h,.179),n,false,sweep)
    }
    g.loft([[-.02,.141*w,.158*w],[-.006,.149*w,.161*w],[.053,.124*w,.13*w],[.088,.093*w,.107*w],[.104,.037,.043]],
      (a,h)=>grain(h===1?climber?hide:edge:h===0?shadow:material,a,h,.219),n,true,sweep)
    // The forged shell overhangs the lower lames in profile. One assault
    // shoulder has large iron teeth, polearm infantry wear swept fins.
    if(pike){
      for(let i=-1;i<=1;i++){
        const z=.063*i
        g.loft([[.016,.018,.047,z,s*.11],[.06,.022,.048,z-.023,s*.126],
          [.122-.014*i,.009,.039,z-.058,s*.137],[.151-.012*i,.003,.006,z-.133,s*.158]],
          (a,h)=>grain(h===1?edge:h===3?trim:shadow,a,h,.174),5)
      }
    }else if(chief||t.who==='raider'&&j===0){
      const teeth=chief&&j===1?3:2
      for(let i=0;i<teeth;i++){
        const u=i/(teeth-1)-.5,z=.203*u,x=s*(.093-.019*abs(u))
        path(g,[[x,.008,z],[s*.119,.081,z],[s*(.166+.013*u),.129-.039*u,z-.011],
          [s*(chief?.192:.181),.131-.053*u+.018*j,z-.066]],[.038,.036,.021,.002],i%2?rust:shadow,7,true)
        g.beam([x,.02,z],[s*.119,.06,z],.041,tint(plate,.834),7)
      }
    }else{
      path(g,[[s*.124,-.069,.081],[s*.147,.011,.052],[s*.097,.081,.046],[s*.029,.094,.02]],
        [.009,.019,.017,.011],climber?hide:rust,6)
    }
    for(let i=0;i<5;i++){
      const a=PI*i/4
      g.ball([s*.147*w*sin(a),-.063*sin(a)+.023*cos(a),.161*w*cos(a)],
        [.008,.008,.008],i===2?rust:trim,5,3)
    }
  }
  g.joint++
  g.loft([[-.315,.05,.052],[-.228,.063,.071],[-.119,.083,.09],[-.053,.086,.091],[.018,.074,.079]],
    (a,h)=>grain(climber?muscle:strap,a,h,.179),n)
  const shell=climber||chief?leather:plate
  if(!climber||j===0){
    g.loft([[-.255,.065,.069],[-.233,.067,.072],[-.129,.086,.095],[-.068,.093,.101]],
      (a,h)=>grain(h===0||h===3?shadow:shell,a,h,.221),n,false,
      ([x,y,z],a)=>[x,y+.046*max(0,s*sin(a)),z])
    const arc=(u:number,v:number,d=0):V=>{
      const a=s*PI*.5+.823*(2*u-1),r=.073+.026*v+.009*(1-abs(2*u-1))+d
      return [r*sin(a),-.241+.188*v+.046*max(0,s*sin(a)),(r+.008)*cos(a)]
    }
    patch(g,6,3,arc,(u,v)=>grain(tint(shell,.77+.48*(1-abs(2*u-1))),u,v,.169))
    ray(g,(x,y)=>arc(.5+x,.46+y,.007),climber?flax:tint(bone,.762),0,.019,.401,.079,.289)
  }
  for(const h of [-.291,-.223,-.099]){
    const r=.061+.036*((h+.291)/.192)
    g.loft([[h,r,r+.007],[h+.017,r+.003,r+.009]],h===-.291?hide:strap,n,false,
      ([x,y,z],a)=>[x,y+.013*sin(a),z])
  }
  g.ball([s*.046,-.008,-.021],[.049,.074,.064],climber?leather:shadow,8,4)
}
