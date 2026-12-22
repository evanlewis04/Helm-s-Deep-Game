import { Forge, tint, color, type V, type Ring, TAU } from './mesh'
import { grain, type Theme, oldGold, strap, leather, hide, bone } from './livery'
import { patch, plaque, path, ray, sweep } from './trim'

const {max,min,sin,cos,abs,PI}=Math

// Four constructions share the same neck joint but keep their silhouettes
// when they move to the middle-distance batches. Additional trim lives on a
// separately fitted joint, so a company doesn't need a draw per helmet.
export function ironCap(g:Forge,t:Theme){
  if(t.who==='runner')hood(g,t)
  else if(t.who==='vark'||t.climber)locks(g,t)
  else iron(g,t)
}

function iron(g:Forge,t:Theme){
  const {pike,plate,shadow,trim,edge}=t
  const c=pike?.014:0,n=g.near?21:9
  const rear=(a:number)=>max(0,-cos(a))
  const side=(a:number)=>abs(sin(a))
  const cut=(a:number)=>.012*cos(a*3+.3)-.054*rear(a)-.019*side(a)+.008*sin(a)
  const row:Ring[]=pike?[
    [.183,.109,.15],[.207,.107,.131],[.248,.092,.116,-.007],
    [.298,.048,.081,-.023],[.366,.005,.016,-.058]
  ]:[
    [.18,.119,.146],[.197,.12,.147],[.238,.108,.128,-.005],
    [.271,.082,.105,-.007],[.298,.039,.065,-.019],[.304,.005,.009,-.027]
  ]
  const dome=(p:V,a:number,h:number):V=>[
    p[0]*(1+.036*sin(5*a+h*.16)),p[1]+cut(a)*(1-h/(row.length-1)),p[2]+.008*cos(6*a)
  ]
  g.loft(g.near?row:[row[0],row[2],row.at(-1)!],(a,h)=>
    grain(tint(plate,.886+.133*cos(8*a)-.07*cos(3*a+h*.7)),a,h,.224),n,false,
    (p,a,h)=>dome(p,a,g.near?h:h===2?row.length-1:h*2))
  // Downturned neck lames stop at the bottom of each ear. Heavy infantry
  // have a short skirt, pikemen a swept nape to shed rain.
  g.loft([[.022,.117,.146,-.023],[.079,.108,.146,-.022],[.173,.104,.137,-.011]],
    (a,h)=>grain(h===0?tint(shadow,.83):h===1?plate:shadow,a,h,.141),g.near?13:5,false,
    ([x,y,z],a,h)=>[x,y+.036*(1+cos(a))*max(.16,1-.5*h),z],1.58,TAU-3.16)
  g.loft([[.168,.114,.145],[.179,.127-c,.157],[.198,.119-c,.151]],
    (a,h)=>grain(h===0?shadow:h===1?tint(edge,.817):plate,a,h,.226),n,false,
    ([x,y,z],a)=>[x,y+cut(a),z])
  if(!g.near){
    if(pike)g.beam([0,.22,.054],[0,.374,-.067],.036,trim,3,.004)
    else g.beam([0,.216,.083],[0,.303,-.074],.042,shadow,3,.031)
    g.joint=23
    if(pike)g.beam([0,.297,.014],[0,.385,-.121],.038,shadow,3,.007)
    else for(const s of [-1,1])g.beam([s*.091,.184,-.042],[s*.121,.3,-.167],.037,plate,3,.005)
    return
  }
  for(let i=0;i<14;i++){
    const a=TAU*(i+.5)/14
    const st=(i%3===1?.005:.0067)
    g.ball([(.124-c)*sin(a),.186+cut(a),.154*cos(a)],[st,st,st],i%3===1?shadow:trim,5,3)
  }
  // A wicked central seam bends into the broken visor, catching only a
  // sliver of torchlight on its raw edge.
  const points:V[]=pike?[[0,.193,.159],[0,.233,.127],[0,.303,.058],[0,.368,-.052],[0,.282,-.12],[0,.197,-.146]]:
    [[0,.189,.158],[0,.223,.148],[0,.272,.104],[0,.309,.017],[0,.315,-.066],[0,.275,-.119],[0,.194,-.151]]
  path(g,points,pike?[.014,.011,.014,.009,.011,.009]:[.019,.011,.013,.018,.012,.011,.014],pike?trim:tint(plate,.78),7)
  const brow=pike?shadow:plate
  plaque(g,[[-.029,.2],[0,.161],[.032,.198],[.024,.223],[0,.246],[-.018,.221]],.157,.019,brow,.117,edge)
  path(g,[[-.003,.176,.162],[0,.194,.165],[.001,.222,.16]],[.002,.006,.002],trim,5)
  for(const s of [-1,1]){
    const x=s*(pike?.093:.098)
    path(g,[[s*.03,.19,.15],[s*.084,.175,.121],[s*.103,.156,.076],[x,.103,.051],[x,.057,.044]],
      [.007,.009,.013,.009,.004],pike?leather:shadow,6)
    // Hinged cheek piece ends behind the mouth, leaving the jaw exposed.
    g.basis([x,.118,.046],[.45,0,-.893*s],[0,1,0],[.893*s,0,.45],()=>{
      const d=pike?.02:0
      plaque(g,[[-.027,.036],[-.034,.006],[-.016,-.064+d],[.022,-.034+d],[.029,.047]],.008,.015,
        pike?strap:plate,.13,pike?hide:tint(plate,1.168))
      g.beam([0,.023,.006],[0,.023,.018],.011,trim,7,.008)
      if(!pike)for(const y of [-.009,-.023])g.box([-.001,y,.012],[.023,.005,.003],shadow)
    })
    // Forging straps and nape rivets.
    const ridge:V[]=pike?[[s*.09,.162,.113],[s*.088,.231,.076],[s*.043,.295,.022],[s*.003,.366,-.063]]:
      [[s*.083,.168,.119],[s*.085,.228,.095],[s*.072,.27,.051],[s*.023,.302,.006]]
    path(g,ridge,[.007,.009,.008,.003],tint(plate,1.213),5)
    path(g,[[s*.093,.107,-.098],[s*.074,.071,-.133],[s*.044,.053,-.163]],
      [.005,.008,.006],strap,5)
    g.ball([s*.053,.057,-.158],[.008,.008,.008],trim,6,3)
  }
  g.joint=23
  if(pike){
    // Torn cloth tails behind the point break vertical spear lines.
    for(const s of [-1,1])path(g,[[s*.012,.298,.022],[s*.026,.371,-.074],[s*.034,.385,-.145],[s*.031,.322,-.228],[s*.015,.251,-.261]],
      [.008,.021,.024,.013,.001],s===1?strap:t.cloth,5,true)
  }else{
    // Salt-stained paired lugs rise behind the ears on selected helms.
    for(const s of [-1,1]){
      const top=s===1?.313:.291
      g.loft([[.155,.026,.042,-.022,.102*s],[.208,.031,.051,-.036,.107*s],
        [.248,.023,.041,-.073,.104*s],[top-.033,.013,.028,-.115,.107*s],[top,.003,.006,-.159,.122*s]],
        (a,h)=>grain(h===1?shadow:h===4?edge:plate,a,h,.21),7)
      path(g,[[s*.106,.178,.02],[s*.124,.212,.006],[s*.12,.245,-.032],[s*.115,top-.012,-.129]],
        [.006,.007,.004,.002],tint(trim,.73),5)
      g.ball([s*.138,.2,-.032],[.007,.011,.011],tint(trim,.81),6,3)
    }
    path(g,[[0,.202,.157],[.007,.257,.126],[.014,.299,.062],[.007,.345,-.06],[-.019,.305,-.172],[0,.244,-.214]],
      [.005,.014,.021,.024,.022,.001],t.dark,6)
  }
}

// Tangled locks are grouped into ropes at middle distance. The captain's
// left temple stays shaved to contrast the heavy jaw and the stained tusk.
function locks(g:Forge,t:Theme){
  const chief=t.who==='vark',{hair}=t
  g.loft([[.042,.113,.131,-.025],[.161,.106,.129,-.018],[.249,.079,.1,-.022],[.274,.026,.051,-.021]],
    (a,h)=>grain(tint(hair,.84+.56*sin(10*a)),a,h,.21),g.near?18:7,false,
    ([x,y,z],a,h)=>[x,y+.038*cos(a)*(1-h/3),z],chief?1.18:1.83,chief?3.45:2.76)
  const count=g.near?(chief?19:12):5
  for(let i=0;i<count;i++){
    const u=i/(count-1),s=2*u-1
    const x=s*(chief?.094:.079),y=.254-.07*s*s,z=.022-.044*s*s
    const end=chief?-.108-.067*cos(i*4.28):.003-.062*sin(i*2.911)
    const q=(chief?.184:.141)+.04*cos(i*1.813)
    const c=tint(hair,1.08+.25*sin(i*3.47)+.31*cos(i*1.6))
    if(!g.near){
      path(g,[[x,y,z],[x*1.261,.195,-.157],[x*1.73,end,-q]],[.041,.047,.011],c,4)
      continue
    }
    const p=[x*1.641+.018*sin(17*i),end,-q] as V
    const bend:V[]=[[x,y,z],[x*1.032,y+.018,-.052],[x*1.109,y-.003,-.108],
      [x*1.339,y-.057,-.148],[x*1.446,y-.127,-.154],
      [p[0]-.019,p[1]+.054,p[2]-.017],p]
    path(g,bend,[.021,.029,.025,.021,.019,.015,.002],c,5)
    if(i%4===3){
      const [a,b,d]=bend[5]
      g.beam([a+.004,b-.009,d+.003],[a,b+.013,d],.017,chief?oldGold:strap,6)
    }
  }
  if(chief){
    // Asymmetric swept crest with a single brass binding.
    for(let i=0;i<(g.near?7:4);i++){
      const u=i/(g.near?6:3),x=.072*u-.039,d=.013*cos(27*u)
      const tuft:V[]=[[x,.223+.01*sin(i*4),.068],[x*.89+.027,.307,.055],
        [x+.067,.349+d,-.025],[x*1.33+.101,.301+d,-.154],[x*1.183+.124,.18+.043*sin(i*2.65),-.223]]
      const c=tint(hair,1.24+.31*cos(i*2.73))
      if(g.near)sweep(g,tuft,[.017,.023,.027,.021,.002],c,5)
      else path(g,tuft,[.02,.024,.029,.022,.003],c,3)
    }
    if(g.near){
      g.beam([.035,.309,.046],[.057,.331,.018],.053,oldGold,10)
      g.beam([.041,.315,.039],[.045,.322,.033],.054,strap,10)
      for(const s of [-1,1])path(g,[[s*.072,.182,.09],[s*.1,.131,.026],[s*.115,.072,.01],[s*.121,.021,.037]],
        [.011,.016,.014,.001],hair,6)
    }
  }else{
    g.joint=23
    g.loft([[.167,.106,.126],[.186,.106,.125],[.209,.099,.105]],
      (a,h)=>grain(h===2?strap:t.cloth,a,h,.18),g.near?18:8,false,
      ([x,y,z],a)=>[x,y+.011*sin(a)+.016*cos(a)+.008*cos(7*a),z])
    if(g.near){
      path(g,[[.089,.189,-.062],[.106,.201,-.148],[.12,.119,-.183],[.152,-.033,-.17]],
        [.011,.025,.019,.002],t.cloth,6)
      g.beam([.087,.175,.052],[.102,.176,.061],.019,oldGold,7)
      ray(g,(x,y)=>[x,y,.129],bone,0,.207,.012,.005)
    }
  }
}

function hood(g:Forge,t:Theme){
  const n=g.near?21:8
  g.loft([[-.034,.151,.169,-.021],[.096,.138,.155,-.018],[.192,.119,.144,-.011],[.258,.096,.112,-.024]],
    (a,h)=>grain(tint(t.dark,.92+.15*sin(13*a)),a,h,.17),n,false,
    ([x,y,z],a)=>[x,y+.017*sin(a*5),z],.82,TAU-1.64)
  g.loft([[.15,.135,.179],[.172,.139,.183],[.219,.124,.159],[.265,.095,.111],[.299,.034,.062,-.032]],
    (a,h)=>grain(tint(t.cloth,h===0?.45:.7+.214*abs(sin(13*a-h*.25))),a,h,.21),n,true,
    ([x,y,z],a,h)=>[x+.009*sin(5*a),y+.016*cos(a)+.007*sin(4*a),z-.004-.007*h])
  g.loft([[.153,.146,.188],[.169,.144,.188],[.192,.139,.181]],
    (a,h)=>grain(h===0?leather:strap,a,h),n,false,
    ([x,y,z],a,h)=>[x+.004*sin(5*a),y+.016*cos(a)+.007*sin(4*a),z-.004*h])
  if(!g.near)return
  for(const s of [-1,1]){
    sweep(g,[[s*.113,-.029,.088],[s*.107,.058,.116],[s*.091,.135,.131],[s*.102,.18,.118]],
      [.028,.032,.019,.011],tint(t.cloth,.723),6)
    path(g,[[s*.054,.171,.17],[s*.115,.15,.099],[s*.121,.09,.089],[s*.119,-.019,.111]],
      [.004,.009,.013,.006],leather,5)
    path(g,[[s*.126,.159,.092],[s*.138,.139,.01],[s*.129,.109,-.065],[s*.096,.063,-.105]],
      [.008,.006,.007,.002],t.trim,5)
    for(let i=0;i<4;i++){
      const a=s*(.333+.352*i)
      g.ball([.146*sin(a),.179+.015*cos(a)+.006*sin(a*4),.186*cos(a)],
        [.006,.007,.008],oldGold,5,3)
    }
  }
  sweep(g,[[0,.171,.183],[0,.214,.164],[0,.262,.122],[0,.309,-.016],[0,.245,-.149],[0,.089,-.189]],
    [.007,.006,.009,.01,.006,.012],t.dark,5)
  // Firebrand's stamped copper clasp and pale split flame.
  plaque(g,[[0,.153],[.031,.193],[.023,.222],[0,.244],[-.023,.222],[-.031,.193]],.191,.024,t.trim,.116)
  ray(g,(x,y)=>[x,y,.196],t.dark,0,.198,.038,.019)
  for(const s of [-1,1])ray(g,(x,y)=>[x,y,.197],bone,s*.007,.201,.019,.005,s*.376)
}
