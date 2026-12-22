/** Rusk's leather shooting hood is cut away at the ears and on the draw
 * side. A ridge of tied feathers, sight plate and bone toggles distinguish
 * the lower, narrower silhouette from the other Isengard fighters. */
import {type Forge,type V,color,tint} from './mesh'
import {type Theme,grain,leather,strap,hide,bone,iron,HAIR,LEATHER} from './livery'
import {path,plaque,patch} from './trim'
import {lock} from './fibre'
import {links} from './links'
const {sin,cos,max}=Math
const bronze=color(0x976e42,.55),russet=color(0x712e1c,LEATHER)
const peat=color(0x3e3028,LEATHER),chalk=color(0xb4a886)
const tar=color(0x232523,.65),bristle=color(0x706f57,HAIR)
export function hunterHead(g:Forge,t:Theme){
  g.joint=2
  const n=g.near?23:9
  const rear=(a:number)=>max(0,-cos(a))
  // Leather folds sweep back to a single horn clasp at the nape.
  g.loft([[.148,.101,.129],[.191,.106,.137],[.226,.101,.122,-.013],
    [.267,.076,.094,-.024],[.283,.045,.072,-.043],[.281,.027,.049,-.061]],
    (a,j)=>grain(tint(peat,j===0?.55:j===2?1.43:1.08),a,j,.233),n,'top',
    ([x,y,z],a,j)=>[x+.005*sin(7*a),y+(.039*cos(a)-.087*rear(a)+.016*sin(a*3+.1))*(1-j/5),z])
  for(let k=0;k<2;k++){
    g.loft([[.169,.111,.142],[.175,.111,.146],[.194,.11,.145],[.202,.109,.141]],
      (a,j)=>grain(j===1?russet:k===1?strap:hide,a,j,.18),n,false,
      ([x,y,z],a)=>[x-.005*k,y+.028*k+.037*(k?1:-1)*sin(a)+.015*cos(a)-.092*rear(a),z-.003*k])
  }
  g.loft([[.259,.061,.06,-.052],[.292,.052,.057,-.051],[.314,.046,.043,-.053]],bronze,10)
  const count=g.near?23:6
  for(let j=0;j<count;j++){
    const a=j*2.39,x=.041*sin(a),z=.036*cos(a)
    const y=.378+.044*sin(7*a)+.011*cos(j)
    const pts:V[]=[[x*.7,.289,z-.051],[x,.331,z-.06],[x*1.37+.014,y,z-.113],
      [x*1.61+.041,y-.003,z-.21],[x*1.72+.055,y-.078,z-.292],[x*1.61+.064,y-.159+.02*cos(a),z-.317]]
    if(g.near)lock(g,pts,[.01,.012,.016,.021,.015,.0001],
      tint(j%6===0?t.cloth:j%3?t.hair:bristle,.89+.27*sin(j*4.4)),.36,4)
    else path(g,[pts[0],pts[2],pts[4],pts[5]],[.024,.032,.021,.001],t.hair,4)
  }
  if(!g.near)return
  for(let j=0;j<3;j++)g.beam([0,.278+.013*j,-.05],[0,.284+.013*j,-.05],.059-.005*j,j===1?strap:bronze,11)
  // Split edge stitching laid on the brow strap.
  for(let i=0;i<18;i++){
    const p=(a:number):V=>[.113*sin(a),.181-.037*sin(a)+.015*cos(a),.148*cos(a)]
    const a=i*.113-.964
    path(g,[p(a),p(a+.064)],.00144,i%4?chalk:bronze,3)
  }
  // Bandage the taller tips into an uneven crest. Short, finer locks
  // give the silhouette a broken edge over the much broader core.
  for(let j=0;j<29;j++){
    const a=j*2.399,x=.045*sin(a),z=.038*cos(a)
    const y=.379+.046*sin(7*a)+.008*cos(j)
    lock(g,[[x*.67,.292,z-.041],[x,.353,z-.058],
       [x*1.341+.024,y+.017,z-.117],[x*1.7+.043,y-.001,z-.181],
       [x*1.681+.059,y-.079,z-.269],[x*1.57+.083,y-.19+.034*cos(a),z-.319]],
       [.002,.004,.0038,.0052,.0037,.00011],tint(j%5?t.hair:bristle,1.17+.28*cos(3.42*a)),.56,3)
  }
  // A blind eye protected by a riveted cup. A crooked bar rises into
  // the headband. The sight slit leaves a glimpse of clouded iris.
  g.basis([.049,.139,.119],[.914,0,-.405],[0,1,0],[.405,0,.914],()=>{
    const lower:[number,number][]=[[-.038,-.008],[-.019,-.032],[.013,-.04],[.038,-.012],[.043,.003],[-.033,-.014]]
    const upper:[number,number][]=[[-.037,-.005],[.046,.014],[.046,.034],[-.015,.027],[-.034,.017]]
    plaque(g,lower,.018,.019,tar,.112,bronze)
    plaque(g,upper,.019,.021,tar,.11,bronze)
    for(const [x,y] of [[-.021,.009],[.031,.022],[.015,-.022],[-.01,-.022]])g.ball([x,y,.023],[.004,.004,.003],bronze,5,3)
    for(let i=0;i<3;i++){
      const x=-.028+i*.021
      path(g,[[x,.008+x*.23,.024],[x+.005,-.014+x*.23,.025]],.0023,iron,4)
    }
    path(g,[[.033,.022,.017],[.04,.051,-.013],[.059,.084,-.076]],[.007,.012,.007],leather,6)
  })
  for(const s of [-1,1]){
    for(let i=0;i<12;i++){
      const a=i*3.72+s,x=s*(.088+.011*sin(a)),z=-.052-.0034*i
      const y=.062+.034*sin(a*7)
      lock(g,[[x,.173,z],[x,.118,z-.006],[x+.015*s,y,z-.014],
        [x+.031*s,y-.064,z-.041],[x+.076*s,y-.164,z-.089]],
        [.003,.011,.012,.008,.0002],tint(bristle,.784+.25*sin(i)),.46,3)
    }
  }
}

export function hunterCoat(g:Forge,t:Theme){
  g.joint=0
  const n=g.near?22:8
  g.loft([[-.172,.221,.16],[.114,.184,.134]],t.dark,n,false)
  g.joint=1
  g.loft([[.013,.196,.162],[.149,.159,.139],[.354,.219,.162],[.472,.232,.172],[.546,.128,.12]],
    (a,j)=>grain(j%2?peat:t.dark,a,j,.264),n)
  // Overlapping gut-laced plates and a high, split shoulder.
  for(let k=0;k<4;k++){
    const y=.124+.079*k,w=.181+.023*k
    g.loft([[y,w,.173+.012*k],[y+.008,w+.004,.181+.012*k],[y+.117,w-.016,.156+.009*k]],
      (a,j)=>grain(j===0?t.trim:j===1?k%2?leather:peat:t.dark,a,j,.26),n,false,([x,y,z],a)=>
        [x,y+.035*sin(a-.21*k)-.021*cos(4*a),z+.009*sin(a*5)])
  }
  g.loft([[.401,.241,.205],[.426,.237,.225],[.477,.212,.193],[.544,.169,.149],[.577,.141,.132]],
    (a,j)=>grain(j===1?russet:j===2?strap:j===3?russet:peat,a,j,.24),n,false,
    ([x,y,z],a,j)=>[x,y+.034*sin(a+.46*j)-.039*cos(a*2),z+.033])
  g.loft([[.016,.219,.174],[.025,.218,.181],[.089,.212,.167],[.097,.203,.17]],
    (a,j)=>grain(j===1?strap:j===3?t.trim:leather,a,j),n,false)
  if(!g.near)return
  const pocket=(u:number,v:number,d=0):V=>{
    const x=.161-.277*v+.069*(u-.5)
    return [x,.083+.345*v+.05*(u-.5),.237-.04*(1-v)-1.76*x*x+d]
  }
  patch(g,5,14,pocket,strap)
  for(const u of [.043,.906])patch(g,1,14,(a,b)=>pocket(u+.033*a,b,.003),bronze)
  for(let j=0;j<5;j++){
    const v=.144+j*.139
    const p=pocket(.067,v,.013),q=pocket(.899,v,.013)
    path(g,[p,pocket(.471,v+.016,.022),q],[.004,.011,.005],bone,5,true)
  }
  const neck=(u:number,v:number,d=0):V=>{
    const a=(u-.5)*2.32
    return [(.231-.034*v+d)*sin(a),.399+.049*v+.024*sin(2*a)-.033*cos(a*3),(.232-.018*v+d)*cos(a)+.039]
  }
  patch(g,26,3,neck,tar)
  links(g,neck,tint(bronze,.857),27,3)
  for(let i=0;i<9;i++){
    const u=.062+.109*i
    const p=neck(u,.061,.006),q=neck(u,-.561,.013)
    path(g,[p,q,[q[0]*.988,q[1]-.022-.014*sin(i*5.13),q[2]+.009]],[.004,.009,.0004],i%3?bone:bronze,6,true)
  }
  for(let j=0;j<5;j++){
    const a=j*.33-.66
    const p=(w:number):V=>[w*sin(a),.059,.188*cos(a)]
    g.beam(p(.203),p(.235),.012,bronze,6,.01)
  }
}
export function hunterArm(g:Forge,t:Theme,j:number){
 const n=g.near?12:6
 g.joint=3+3*j
 g.loft([[-.351,.065,.079],[-.207,.08,.085],[-.086,.103,.098],[.046,.061,.078]],tint(t.skin,.775),n)
 if(j===0){
   g.loft([[-.155,.115,.138],[-.132,.116,.144],[.011,.105,.119],[.079,.07,.074]],(a,k)=>grain(k===0?bronze:k===1?t.shadow:peat,a,k),n)
   for(let i=0;i<(g.near?9:3);i++){
     const a=.011+i*(g.near?.34:1.18),x=sin(a),z=cos(a)
     path(g,[[.085*x,.003,.103*z],[.123*x,.089,.137*z],[.182*x,.086+.061*x,.126*z-.039]],
      [.028,.025,.001],i%3?tint(bristle,.746):t.cloth,4,true)
   }
 }else{
   for(let k=0;k<4;k++){
     const y=-.201+.053*k
     g.loft([[y,.095,.094],[y+.021,.104,.104],[y+.061,.092,.097]],k===3?t.dark:k===2?bronze:russet,n,false,
       ([x,y,z],a)=>[x,y+.031*sin(a+k),z])
   }
 }
 g.joint++
 g.loft([[-.32,.05,.06],[-.238,.062,.063],[-.091,.078,.078],[.047,.065,.075]],leather,n)
 if(g.near)for(let i=0;i<6;i++){
   const y=-.289+.046*i,r=.064+.015*sin(i*.472)
   g.loft([[y,r,r],[y+.016,r+.006,r+.009],[y+.057,r+.005,r+.002]],(a,k)=>grain(k===1?i%2?strap:bronze:peat,a,k),n,false,
     ([x,y,z],a)=>[x,y+.012*sin(2*a+i*.67),z])
 }
}
