import {color,tint,type C,type V,type Forge} from './mesh'
import {type Theme,grain,leather,strap,hide,mail,iron,HAIR,LEATHER} from './livery'
import {patch,path,plaque} from './trim'
import {links} from './links'
import {lock,pelt} from './fibre'
const {sin,cos,abs,PI,sqrt,max}=Math
const ashSilver=color(0xbac6bd,.72),pin=color(0xcbad73,.67),bronze=color(0x886b43,.53)
const oil=color(0x463733,LEATHER),heath=color(0x435142),sable=color(0x65594c,HAIR)

// Copper hair drawn back from a high brow into a bronze ring, with a plait
// at each temple. Loose lengths fall behind the ears and leave the face open.
const skullAt=(a:number,h:number,lift:number):V=>{
 // h runs from the ears (0) over the crown (1).
 const c=cos(h*PI/2),z=cos(a)
 return [(.0855+lift)*sin(a)*c,.146+(.124+lift)*sin(h*PI/2),(z>0?.112:.121)*z*c+lift*z-.006]
}
export function marshalHair(g:Forge,t:Theme){
 const h=t.hair,copper=tint(color(0x8c4a28,HAIR),1)
 g.joint=2
 const line=(a:number)=>{const k=abs(a)/1.5;return .335-.1*k*k-.42*max(0,k-.66)+.03*cos(a*9)*(1-k)}
 // Dark roots over the whole scalp. The hairline has two shallow temples.
 const rows=g.near?9:4
 g.loft(Array.from({length:rows+1},(_,i)=>[i/rows,1,1] as [number,number,number]),(a,i)=>grain(tint(h,.62+.13*sin(23*a)),a,i,.2),g.near?24:9,false,
  (_,a,i)=>{
    const b=a>PI?a-2*PI:a,front=abs(b)<1.5?line(b):line(1.5)-.75*(abs(b)-1.5)
    return skullAt(b,front+(1-front)*i/rows,.002+.003*(i>0?1:0))
  })
 if(!g.near){
   g.loft([[-.09,.085,.04,-.13],[.04,.098,.06,-.07],[.15,.094,.08,-.05]],(a,i)=>grain(tint(h,1.1),a,i,.3),8,false)
   return
 }
 const knot:V=[0,.216,-.128]
 // Overlapping combed lengths run from the hairline to the ring.
 for(let layer=0;layer<3;layer++)for(let i=0;i<46;i++){
   const e=(i+.5+.33*layer)/46*2-1,b=e*1.62,r=i*4.71+layer*2.3
   const start=skullAt(b,line(b)+.02*sin(r)-.02+layer*.05,.001),pts:V[]=[start]
   const lift=.004+.0035*layer+.003*sin(r*1.7)
   for(let k=1;k<6;k++){
     const u=k/6,p=skullAt(b*(1+.52*u)+.03*sin(r+u*5),line(b)+(.9-line(b)-.32*abs(e))*Math.pow(sin(u*PI*.62),1)*.86,lift+.006*sin(PI*u))
     const w=u*u*u
     pts.push([p[0]*(1-w)+knot[0]*w,p[1]*(1-w)+knot[1]*w,p[2]*(1-w)+knot[2]*w])
   }
   pts.push([.006*sin(r),knot[1]+.006*cos(r),knot[2]])
   const w=.0038+.0016*sin(r*2.9)
   lock(g,pts,[.0004,w,w*1.2,w*1.2,w,w*.9,.003],tint(i%5===layer?copper:h,1.18+.42*sin(r*1.31)),.5,4,[0,1,0])
 }
 // Lengths behind the ears and over the nape.
 for(let layer=0;layer<2;layer++)for(let i=0;i<30;i++){
   const e=(i+.5*layer)/29,b=1.52+e*(2*PI-3.04),r=i*3.87+layer*5,k=.5+.5*sin(r*1.9)
   const out=1+.05*layer,x=sin(b),z=cos(b),end=-.075-.055*k-.03*max(0,-z)
   lock(g,[[.079*x,.205-.01*k,.103*z-.018],[.0955*x*out,.15,.119*z-.018],[.101*x*out+.004*sin(r),.075,.117*z-.026],
     [.094*x*out,.01,.108*z-.04+.006*cos(r)],[.09*x*out+.008*sin(r*2),end*.55,.106*z-.052],
     [.098*x*out+.012*sin(r),end,.12*z-.05],[.103*x*out+.016*sin(r),end-.035,.127*z-.047]],
     [.004,.0098,.0115,.0105,.0095,.0065,.0002],tint(i%4?h:copper,1.02+.34*sin(r)),.5,5,[z,0,-x])
 }
 for(const s of [-1,1]){
   // Three-strand temple plait, caught under the ring.
   for(let c=0;c<3;c++){
     const pts:V[]=[]
     for(let k=0;k<=18;k++){
       const u=k/18,a=u*17+c*2.094,p=skullAt(s*(1.13+1.5*u),.2+.34*sin(PI*u*.8),.01)
       pts.push([p[0]+s*.0045*cos(a),p[1]+.007*sin(a),p[2]+.002*cos(2*a)])
     }
     pts.push(knot)
     path(g,pts,pts.map((_,k)=>.0062-.0014*k/18),tint(c?copper:h,1.12+.14*c),5)
   }
   // A few short strands worked loose by the wind.
   for(let i=0;i<7;i++){
     const r=i*2.77+s,q=i/7
     lock(g,[skullAt(s*(1.05+.4*q),line(1.05+.4*q)-.01,.003),[s*(.083+.006*q),.158-.02*q,.062-.05*q],[s*(.09+.008*sin(r)),.112-.03*q,.056-.05*q],
       [s*(.093+.012*sin(r*2)),.062-.02*q,.052-.05*q],[s*(.089+.018*sin(r)),.03-.03*q,.061-.05*q]],
       [.0006,.0019,.0021,.0016,.0001],tint(copper,1.15+.3*sin(r)),.6,3)
   }
 }
 g.beam([0,.212,-.12],[0,.222,-.152],.024,bronze,12,.021)
 for(const d of [0,1])g.beam([0,.213+.0075*d,-.123-.022*d],[0,.2145+.0075*d,-.128-.022*d],.0265,pin,12)
 g.joint=20
 // The bound tail follows the same moving joint as before.
 for(let i=0;i<22;i++){
   const a=i*2.399,r=.006+.013*(i/22),k=sin(a*3)
   lock(g,[[-.02+.4*r*sin(a),.139+.3*r*cos(a),-.012],[-.017+r*sin(a),.118+r*cos(a),-.052],[-.01+1.5*r*sin(a),.05+r*cos(a),-.08],
     [1.6*r*sin(a),-.05,-.094+r*cos(a)],[.012+1.5*r*sin(a),-.16-.03*k,-.107+r*cos(a)],[.024+1.7*r*sin(a),-.275-.045*k,-.125+r*cos(a)]],
     [.004,.0095,.0112,.0104,.0078,.0002],tint(i%3?h:copper,1.08+.36*k),.6,4)
 }
 g.joint=2
}

function brooch(g:Forge,centre:V){
 const [x,y,z]=centre
 g.basis([x,y,z],[.97,-.06,-.231],[.09,.989,.081],[.216,-.102,.967],()=>{
   const rim=(r:number,h:number,c:C)=>g.beam([0,0,h-.009],[0,0,h],r,c,14)
   rim(.043,0,bronze);rim(.037,.004,ashSilver);rim(.032,.008,oil)
   for(let k=0;k<6;k++){
     const a=k*PI/3,dx=sin(a),dy=cos(a)
     const pt=(v:number,u:number):[number,number]=>[dx*v+dy*u,dy*v-dx*u]
     plaque(g,[pt(.006,0),pt(.021,.008),pt(.039,0),pt(.021,-.008)],.012,.006,pin,.13,ashSilver)
   }
   g.ball([0,0,.014],[.011,.011,.008],color(0x2c8873,.41),10,4)
 })
}

export function marshalCoat(g:Forge,t:Theme){
 const n=g.near?20:9
 g.joint=0
 g.loft([[-.163,.215,.161],[-.021,.191,.145],[.136,.163,.124]],t.dark,n,false)
 g.joint=1
 g.loft([[.001,.179,.139],[.17,.16,.134],[.32,.202,.153],[.415,.218,.151],[.514,.197,.126],[.568,.116,.11]],
   (a,i)=>grain(i<2?t.dark:oil,a,i,.21),n,true,([x,y,z],a,k)=>[x,y+.006*sin(a*5+k),z+.01*max(0,cos(a))])
 // Quilted arming jacket below an open, weathered riding coat.
 for(const s of [-1,1]){
   const panel=(u:number,v:number,d=0):V=>{
     const a=(.057+.135*v+1.51*u)*s,r=.173+.042*sin(v*2.09)
     const fold=.004*cos(u*42-.5*v)
     return [sin(a)*(r+fold),.098+.411*v-.037*abs(u-.37),cos(a)*(.154+.029*sin(PI*v)+fold+d)]
   }
   patch(g,g.near?16:6,g.near?9:3,panel,(u,v)=>grain(tint(t.cloth,.85+.17*cos(u*42-.5*v)+.12*v),u*7,v*11,.18),s<0)
   if(g.near){
     patch(g,3,11,(u,v)=>panel(u*.146,v,.009),(u,v)=>grain(u===0?hide:oil,u,v),s<0)
     for(let j=1;j<7;j++)patch(g,2,2,(u,v)=>panel(.144+u*.033,j/8+v*.022,.008),bronze,s<0)
   }
 }
 // Split belt with the buckle offset from the sword hanger.
 for(const k of [0,1]){
   const y=.032+.063*k,r=.194-.006*k
   g.loft([[y,r,.158],[y+.008,r+.004,.161],[y+.048,r+.003,.161],[y+.055,r,.156]],
    (a,j)=>grain(j===0||j===3?hide:k?strap:leather,a,j,.15),n,false,
    ([x,y,z],a)=>[x,y-.025*sin(a)+.007*cos(a*2.2),z])
 }
 if(g.near){
   g.box([.016,.089,.164],[.079,.052,.011],bronze)
   g.box([.016,.089,.173],[.057,.033,.009],strap)
   g.box([.042,.089,.181],[.044,.006,.007],pin)
   for(let j=0;j<2;j++){
     const x=-.167+j*.059
     g.loft([[-.073,.04,.027,.101,x],[-.048,.045,.038,.106,x],[.053,.04,.036,.101,x],[.064,.035,.017,.099,x]],oil,8)
     g.box([x,.023,.144],[.068,.052,.016],leather)
     g.ball([x,.011,.153],[.006,.006,.003],bronze,6,3)
   }
 }
 const sling=(u:number,v:number,d=0):V=>{
   const x=-.142+.305*v+(u-.5)*.051
   const y=.091+.394*v-(u-.5)*.037
   return [x,y,.024+d+(.17+.022*sin(PI*v))*sqrt(max(.09,1-(x/.224)**2))]
 }
 patch(g,4,g.near?16:6,sling,(u,v)=>grain(u===0||u===1?hide:leather,u,v*12,.21))
 if(g.near){
   for(const edge of [.12,.84])for(let i=0;i<27;i++){
     patch(g,1,1,(u,v)=>sling(edge+u*.029,(i+.32+.54*v)/27,.0022),color(0xb39a74))
   }
   for(const i of [.23,.67,.72])patch(g,4,2,(u,v)=>sling(u*1.18-.09,i+.019*v,.004),bronze)
 }
 // Folded cowl and the thick, irregular sheepskin rim.
 const line=(a:number)=>.514-.031*max(0,cos(a))+.017*sin(a)
 const cowl=[[.368,.204,.199],[.382,.211,.212],[.399,.208,.208],[.411,.203,.192],
    [.433,.201,.207],[.446,.198,.202],[.46,.18,.188],[.482,.19,.186],
    [.509,.182,.163],[.531,.171,.147],[.55,.148,.142],[.572,.127,.128],[.581,.106,.106],
    [.535,.074,.081]]
 g.loft((g.near?cowl:cowl.filter((_,i)=>[0,1,4,8,11,13].includes(i))) as [number,number,number][],
   (a,k)=>grain(tint(heath,[.46,.88,.94,.52,.97,.81,.49,.88,.71,.51,.73,.88,.92,.46][k]),a,k,.141),
   g.near?32:9,false,([x,y,z],a,k)=>{
     const face=max(0,cos(a))
     return [x,y+.021*sin(a*2+k*.25)-.027*face+.027*(1-face),
       z+.008+.006*cos(a*5+k*.28)+.009*face]
   })
 g.loft([[-.072,.24,.166],[.018,.268,.176],[.073,.207,.16],[.089,.114,.118]],
  (a,i)=>grain(tint(sable,.47+.19*i),a,i,.38),n,false,
  ([x,y,z],a)=>[x,y+line(a),z-.017],.67,2*PI-1.37)
 if(g.near){
   pelt(g,(a,r)=>[sin(a)*(.218+.008*r),line(a)+.092-.022*r,cos(a)*(.156+.014*r)-.013],.071,sable,6,81,.563,2*PI-1.2)
   // On the exposed side the high neck of a mail shirt is visible
   // through a gap in the cowl, with short laced leather bindings.
   const neck=(u:number,v:number,h=0):V=>{
     const a=(u-.5)*2.62, r=.106-.019*v+h
     return [r*sin(a),.535+.047*v+.007*cos(3*a+.63*v),(.114-.019*v+h)*cos(a)+.006]
   }
   patch(g,21,3,neck,tint(mail,.53))
   links(g,neck,tint(iron,1.17),20,4)
   patch(g,23,1,(u,v)=>neck(u,.965+.23*v,.0027),leather)
   for(let i=0;i<19;i++)path(g,[neck(i*.05,1.16,.0031),neck(i*.05+.031,.993,.0038)],.0011,pin,3)
   // Two finishing seams on the cowl follow its curved edge exactly.
   for(const j of [2,7]){
     const [y,d,w]=cowl[j]
     const pt=(a:number,off=0):V=>{
       const face=max(0,cos(a))
       return [(d+.0016)*sin(a),y+.021*sin(a*2+j*.25)-.027*face+.027*(1-face)+off,
         w*cos(a)+.011+.006*cos(a*5+j*.28)+.009*face]
     }
     const seam:V[]=[]
     for(let i=0;i<=24;i++)seam.push(pt(-.96+i*.08))
     path(g,seam,j===7?.0026:.0019,j===7?tint(heath,.56):tint(heath,1.42),4)
     for(let i=-12;i<12;i++){
       const a=i*.067
       g.beam(pt(a,-.002),pt(a+.036,.002),.00081,j===7?hide:tint(pin,.68),3)
     }
   }
   brooch(g,[.116,.448,.203])
   path(g,[[.089,.459,.224],[.046,.406,.242],[-.023,.386,.241],[-.064,.391,.229],[-.125,.423,.194]],.004,bronze,4)
 }
}

export function marshalArm(g:Forge,t:Theme,j:number){
 const s=1-2*j,n=g.near?13:6
 g.joint=3+3*j
 g.loft([[-.347,.064,.066],[-.195,.077,.079],[-.177,.081,.089],[-.026,.097,.103],[.036,.072,.073]],
   (a,k)=>grain(k<2?t.dark:mail,a,k,.25),n)
 // The sword shoulder is armoured. The shield shoulder takes a shorter,
 // soft cap that clears the raised buckler.
 for(let i=0;i<(g.near?3:1);i++){
   const y=g.near?-.132+.061*i:-.131,r=.102+.007*i
   const metal=j?oil:tint(t.plate,.73+i*.12)
   g.loft([[y,r,.117],[y+.011,r+.001,.12],[y+.065,r-.007,.106],[g.near?y+.102:.083,.066,.069]],
     (a,h)=>grain(h===0?t.edge:metal,a,i*5+h,.22),n,i===2||!g.near,
     ([x,y,z],a)=>[x,y-.045*max(0,s*sin(a))+.009*cos(3*a),z])
   if(g.near)for(const a of [.47,1.34,2.38])g.ball([s*r*sin(a),y+.025-.04*sin(a),.12*cos(a)],[.005,.005,.005],pin,5,3)
 }
 g.joint++
 g.loft([[-.32,.047,.054],[-.247,.061,.061],[-.135,.077,.077],[-.068,.081,.081],[.028,.066,.067]],oil,n,true)
 if(!g.near)return
 for(let i=0;i<6;i++){
   const a=i*.49+.17
   g.loft([[-.257,.064,.064],[-.209,.068,.072],[-.082,.088,.089],[-.057,.083,.087]],
     (q,h)=>grain(h===3?iron:t.plate,q,h,.23),4,false,
     ([x,y,z],q,h)=>[x,y+(h===3?.026*sin(a):0),z],s>0?a:-a-.398,.398)
 }
 for(const y of [-.258,-.115]){
   const r=.067+(y+.258)*.144
   g.loft([[y,r,r],[y+.023,r,r]],strap,n,false)
   g.box([r*s,y+.012,0],[.006,.026,.038],bronze)
 }
 g.ball([s*.04,.012,-.017],[.044,.065,.071],t.shadow,8,4)
}
