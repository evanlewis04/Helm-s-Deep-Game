import {type Theme,grain,leather,hide,strap,core,HAIR,TIMBER} from './livery'
import {type Forge,type V,tint,color,TAU} from './mesh'
import {lock} from './fibre'
import {patch,path,plaque,ray} from './trim'

const {sin,cos,PI,max}=Math
const pearl=color(0xbfbfaf),wool=color(0x9eaaab),ink=color(0x263943),basalt=color(0x45616e)
const bark=color(0x74624c,TIMBER),silver=color(0xb2bbb1,.71),gold=color(0xceab72,.6)
const blue=color(0x96d5ff,1.61),frost=color(0xd0eefc,2.72),snow=color(0xf3eddc,HAIR)

export function silverLocks(g:Forge,t:Theme){
  for(const s of [-1,1]){
    for(let i=0;i<26;i++){
      const a=i*4.517,q=i/25,x=.074+.021*q
      const p:V[]=[[s*.011,.199,.115-.009*q],[s*.044,.193+.017*q,.117-.035*q],
        [s*x,.153+.006*cos(a),.094-.024*q],[s*(x+.007*sin(a)),.071,.102-.013*q],
        [s*(x+.015),-.004,.143-.024*q],[s*(x+.022+.015*sin(a)),-.059,.189-.025*q],
        [s*(x+.029+.017*cos(a)),-.111+.022*cos(a),.216-.027*q],[s*(x+.037+.022*cos(a)),-.198+.057*sin(a),.193-.011*q]]
      lock(g,p,[.001,.0042,.005,.0066,.0072,.0054,.0038,.0001],tint(i%3?snow:t.hair,.89+.11*cos(a)),.38,4)
    }
    for(let j=0;j<5;j++){
      const d=j*.005,x=.081-d
      lock(g,[[s*(x-.008),.185+.26*d,.067+.57*d],[s*x,.14+.28*d,.079+.83*d],
       [s*(x+.014),.076+.37*d,.083+.77*d],[s*(x+.022),.022+.34*d,.107+.73*d],
       [s*(x+.037),-.018+.31*d,.161],[s*(x+.031),-.067-.009*j,.184]],
       [.0001,.0025,.0018,.0026,.0015,.00005],tint(snow,.82+.046*j),.46,4)
    }
  }
}

const pleat=(a:number,h:number)=>sin(9*a+1.8*h)*.009+sin(17*a-2.67*h)*.004+sin(4*a+.3*h)*.006
export function vestments(g:Forge,t:Theme){
  const n=g.near?30:9
  g.joint=0
  g.loft([[-.174,.203,.165],[.088,.18,.153],[.164,.161,.136]],
    (a,j)=>grain(t.dark,a,j,.29),n,false)
  g.joint=1
  g.loft([[.021,.17,.121],[.154,.147,.133],[.267,.174,.143],[.366,.204,.161],[.484,.223,.143],[.548,.116,.108]],
    (a,h)=>grain(tint(t.cloth,.82+12*pleat(a,h/6)),a,h,.17),n,true,
    ([x,y,z],a)=>[x+pleat(a,y)*sin(a),y,z+pleat(a,y)*cos(a)])
  for(const s of [-1,1]){
    const stole=(u:number,v:number,d=0):V=>{
      const x=.012+.091*u+.093*v,y=.032+.443*v+.025*u
      return [x*s,y,.158+.038*sin(PI*v*.73)-1.84*x*x+.011*sin(5*u+v)+d-.068*max(0,v-.65)*2.56]
    }
    patch(g,g.near?8:2,7,stole,(u,v)=>grain(tint(ink,.81+.273*sin(u*4.9+v)),u,v,.241),s<0)
    if(g.near)for(const i of [.037,.816,.926])patch(g,1,8,(u,v)=>stole(i+u*.035,v,.003),i===.816?basalt:gold,s<0)
    if(g.near)for(let j=1;j<7;j++){
      const v=j*.085+.141
      for(const i of [-1,1]){
        patch(g,2,2,(a,b)=>stole(.425+i*(.071+.188*a),v+.028*b+.034*a,.005),j%2?silver:basalt,i*s<0)
      }
    }
  }
  // A soft shoulder cape falls from the throat. Its pleats open towards the
  // hem and hang lower at the breast and back than over the arms.
  g.loft([[.318,.276,.226],[.33,.277,.227],[.372,.268,.217],[.42,.25,.203],[.463,.221,.183],
   [.499,.184,.161],[.532,.146,.14],[.561,.115,.121],[.585,.095,.105],[.603,.089,.097]],
    (a,j)=>grain(tint(j===0?gold:j>7?basalt:pearl,j?.86+.13*cos(15*a+.5*sin(3*a)):1),a,j,.05),
    n,false,([x,y,z],a,l)=>{
      const f=max(0,1-l/8),fold=.0135*f*cos(15*a+.5*sin(3*a))+.006*f*sin(7*a+l*.3)
      return [x+fold*sin(a),y-f*(.082*cos(a)**2-.026)+.008*f*cos(15*a),z+fold*cos(a)+.012*max(0,cos(a))]
    })
  g.loft([[.049,.18,.165],[.07,.193,.166],[.106,.181,.163],[.153,.163,.159]],
    (a,j)=>grain(j===1?ink:basalt,a,j,.24),n,false,([x,y,z],a,j)=>[x,y+.026*sin(a+j*.53),z])
  if(!g.near)return
  for(let j=0;j<3;j++){
    const pts:V[]=[]
    for(let i=0;i<=24;i++){
      const a=i*TAU/24
      pts.push([.187*sin(a),.07+.013*j+.023*sin(a+j*.4),.171*cos(a)])
    }
    path(g,pts,.006,j===1?basalt:t.trim,5)
  }
  for(const s of [-1,1]){
    const pts:V[]=[]
    for(let i=0;i<=16;i++){
      const u=i/16,x=.217*u
      pts.push([s*x,.318+.136*u**1.44,.257-.098*u*u])
    }
    path(g,pts,.004,gold,5)
    g.beam([.211*s,.456,.077],pts.at(-1)!, .023,gold,8,.027)
    g.ball(pts.at(-1)!,[.016,.016,.008],ink,8,4)
    for(let j=1;j<6;j++)g.ball(pts[3*j],[.008,.008,.008],j%2?silver:gold,6,3)
  }
  g.basis([0,.321,.249],[1,0,0],[0,1,0],[0,0,1],()=>{
    plaque(g,[[0,-.059],[.032,0],[0,.056],[-.032,0]],.016,.02,gold)
    ray(g,(x,y)=>[x,y,.023],ink,0,0,.041,.022)
    ray(g,(x,y)=>[x,y,.024],silver,0,0,.021,.006)
  })
  g.frame([.174,-.117,.063],[.047,.144,-.057],()=>{
    g.loft([[0,.056,.03],[.038,.061,.053],[.127,.043,.038],[.172,.027,.022]],leather,10)
    g.beam([0,.13,0],[0,.142,0],.042,gold,8)
    path(g,[[-.025,.141,.033],[0,.123,.051],[.026,.13,.038]],.005,hide)
  })
}

export function sleeves(g:Forge,t:Theme,j:number){
  const n=g.near?20:7,s=j?-1:1
  const folds=(x:number,y:number,z:number,a:number):V=>[x+pleat(a,y)*sin(a),y,z+pleat(a,y)*cos(a)]
  g.joint=3+j*3
  g.loft([[-.351,.075,.082],[-.263,.096,.103],[-.196,.107,.104],[-.064,.108,.116],[.038,.103,.127],[.087,.054,.065]],
    (a,j)=>grain(tint(t.cloth,.94+pleat(a,j/5)*13),a,j,.144),n,true,([x,y,z],a)=>folds(x,y,z,a))
  g.loft([[-.115,.132,.148],[-.103,.133,.147],[-.072,.136,.145],[.002,.121,.136],[.077,.066,.098]],
    (a,j)=>grain(j===0?basalt:j===1?gold:pearl,a,j,.145),n,true,([x,y,z],a)=>folds(x,y-.042*sin(a)*s+.031*cos(a),z,a))
  g.joint++
  g.loft([[-.311,.043,.046],[-.214,.067,.074],[.038,.077,.08]],ink,n)
  g.loft([[-.259,.121,.107],[-.241,.114,.109],[-.189,.108,.105],[-.147,.093,.101],[-.078,.096,.105],[.031,.081,.097]],
    (a,j)=>grain(j===0?gold:j===1?ink:j===2?wool:t.cloth,a,j,.19),n,false,
    ([x,y,z],a,j)=>folds(x,y+.074*cos(a)*(1-j/5),z,a))
  if(g.near){
    for(let i=0;i<3;i++)g.loft([[-.311+.021*i,.053,.054],[-.304+.021*i,.052,.053]],i===2?gold:silver,10,false)
    g.loft([[-.254,.11,.1],[-.193,.058,.061]],basalt,15,false,([x,y,z],a,j)=>[x,y+.074*cos(a)*(1-j/2),z])
  }
}

/** Lower panels run to mid-calf and open with each leg stride. A shorter
 * off-side hem leaves room to put a hand on the saddle. */
export function habit(g:Forge,t:Theme,j:number){
  const s=j?-1:1,n=g.near?22:7
  g.joint=9+3*j
  g.loft([[-.469,.141,.163],[-.411,.136,.159],[-.151,.119,.16],[.097,.101,.13]],
   (a,h)=>grain(tint(ink,.831+pleat(a,h*1.6)*14),a,h,.17),n,true,
   ([x,y,z],a,k)=>[x-s*.019+sin(a)*pleat(a,y),y-.039*cos(3*a)*(1-k/3),z+cos(a)*pleat(a,y)])
  g.loft([[-.459,.164,.187],[-.435,.156,.182],[-.382,.147,.176],[-.213,.129,.171],[.043,.106,.141]],
    (a,k)=>grain(tint(k===0?basalt:k===1?gold:t.cloth,.944+14*pleat(a,k/4)),a,k,.159),n,false,
    ([x,y,z],a,k)=>[x-.014*s+sin(a)*pleat(a,y),y+(.118*cos(a)-s*.103*sin(a)+.025*cos(3*a))*(1-k*.25),z+cos(a)*pleat(a,y)])
  g.joint++
  g.loft([[-.447,.053,.06],[-.072,.081,.094],[.031,.085,.101]],strap,n,false)
  g.loft([[-.316,.121,.126],[-.291,.126,.134],[-.268,.122,.129],[-.235,.122,.133],[-.117,.126,.146],[.069,.124,.141]],
    (a,h)=>grain(tint(h===1?wool:h===2?gold:h===3?basalt:ink,.893+12*pleat(a,h/4)),a,h,.25),n,false,
    ([x,y,z],a,h)=>[x+pleat(a,y)*sin(a)-s*.012,y+(.043*cos(a*3)+.017*j)*(1-h/5),z+pleat(a,y)*cos(a)])
  g.joint++
  g.loft([[-.105,.074,.134,.062],[-.075,.076,.139,.059],[-.038,.069,.127,.057],[.014,.059,.077],[.058,.054,.067]],(a,j)=>j>1?leather:strap,g.near?12:6)
  if(g.near)g.loft([[-.012,.064,.097,.031],[.013,.068,.086,.026]],hide,10,false)
}

export function crozier(g:Forge,t:Theme){
 const n=g.near?12:6
 const root=(y:number):V=>[.013*sin(13*y),y,.014*sin(7*y)]
 const heights=[-.861,-.76,-.47,-.28,-.12,0,.171,.316,.444,.592,.674,.753,.839]
 const radii=[.024,.019,.022,.021,.022,.024,.025,.022,.032,.023,.032,.041,.043]
 path(g,heights.map(root),radii,bark,n,true)
 g.beam(root(-.871),root(-.79),.029,silver,8,.023)
 for(let j=0;j<(g.near?6:3);j++){
   const a=j*2.399
   const q=(r:number,h:number,t:number):V=>[r*sin(a+t)-.005,h,r*cos(a+t)]
   path(g,[q(.017,.566,-.56),q(.031,.722,-.32),q(.063,.804,-.18),q(.119,.95,.37),q(.094,1.103,.96),q(.036,1.196,1.213),q(.027,1.27-.044*(j%3),1.27)],
     [.006,.027,.032,.023,.015,.011,.001],j%3===0?t.trim:color(j%2?0xa49378:0x746451,TIMBER),g.near?6:4)
 }
 if(g.near){
   for(let k=0;k<9;k++){
     const line=heights.map((h,j):V=>{
       const a=TAU*k/9+3*h,r=radii[j]*.918,p=root(h)
       return [p[0]+sin(a)*r,h,p[2]+cos(a)*r]
     })
     path(g,line,.004,k%3===0?hide:strap,4)
   }
   for(const y of [-.774,-.127,-.096,.173,.201,.647,.696,.751])g.beam(root(y),root(y+.019),y>.61?.043:.028,y===.751?silver:gold,8)
 }
 // Joint 23 turns inside the fixed branches when the beacon fires.
 g.joint=23
 g.loft([[-.144,.006,.006],[-.038,.064,.064],[.029,.059,.059],[.138,.006,.006]],
   (a,k)=>k===1?core:k===2?frost:blue,6)
 if(g.near)for(let k=0;k<3;k++){
   const a=k*TAU/3
   g.beam([sin(a)*.052,-.056,cos(a)*.052],[sin(a)*.039,.099,cos(a)*.039],.009,blue,5,.003)
 }
 g.joint=15
}
