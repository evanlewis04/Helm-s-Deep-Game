import {color,tint,type C,type V,type Forge} from './mesh'
import {type Theme,grain,leather,strap,hide,mail,iron,HAIR,LEATHER} from './livery'
import {patch,path,plaque} from './trim'
import {links} from './links'
import {lock,pelt} from './fibre'
const {sin,cos,abs,PI,sqrt,max}=Math
const ashSilver=color(0xbac6bd,.72),pin=color(0xcbad73,.67),bronze=color(0x886b43,.53)
const oil=color(0x463733,LEATHER),heath=color(0x435142),sable=color(0x65594c,HAIR)

// The marshal's part falls to the right. Wet locks cross the brow at
// different heights, gathering at the nape with one loose plait.
export function marshalHair(g:Forge,t:Theme){
 const h=t.hair
 g.joint=2
 const scalp=(a:number,k:number)=>.04*max(0,-cos(a))+.02*abs(sin(a))+.005*sin(a*8.4+k)
 g.loft([[.166,.089,.111,-.007],[.217,.094,.109,-.005],[.241,.081,.091,-.011],
  [.259,.061,.065,-.014],[.272,.028,.039,-.009],[.274,.006,.008,-.01]],
  (a,i)=>grain(tint(h,.82+.18*sin(13*a)),a,i,.23),g.near?26:9,true,
  ([x,y,z],a,i)=>[x,i===0?y+.043*max(0,cos(a))-scalp(a,i):y-.48*scalp(a,i),z+.003*cos(a*13)])
 // Nape and locks behind the ears.
 g.loft([[-.052,.096,.084,-.069],[.022,.099,.092,-.05],[.136,.101,.133,-.014],[.212,.088,.112,-.014]],
   (a,i)=>grain(tint(h,.73+.19*sin(13*a+i*.52)),a,i),g.near?19:8,false,
   ([x,y,z],a,k)=>[x+.005*sin(12*a),y+.009*sin(a*8)+.03*max(0,cos(a)),z+.004*cos(a*13+k)],1.06,PI*2-2.12)
 if(!g.near)return
 for(const s of [-1,1]){
   for(let i=0;i<10;i++){
     const u=i/9,w=.0125+.0033*cos(i*4.31),a=i*3.44+s
     const m=s<0?.011:0
     const pts:V[]=[
       [.012-.009*u,.25+.019*sin(PI*u),.073-.129*u],
       [s*.032+.008,.237+.024*sin(PI*u)-m+.004*sin(a),.107-.143*u],
       [s*(.062+.011*u),.194+.041*sin(PI*u*.94)-m+.004*cos(a),.091-.155*u],
       [s*(.083+.014*sin(i*.42)),.152+.067*u-m*.42,.051-.123*u],
       [s*(.091+.006*sin(a)),.102+.044*u,.032-.122*u],
       [s*(.083+.004*cos(a)),.048+.049*u,-.041-.087*u],
       [s*(.056+.024*u),-.006+.053*u,-.093-.052*u],
       [s*.011,-.067+.063*u,-.135-.043*u]
     ]
     const c=tint(h,.975+.23*cos(i*3.31)+.15*sin(i*.94))
     lock(g,pts,[.007,w*1.17,w,w,w*.83,w*.76,.007,.0003],c,.43,5,[0,1,0])
     if(i<7){
       const fine=pts.map(([x,y,z],j):V=>[x+s*.006,y+.004*cos(j+a),z+.009*Math.max(0,1-j/6)])
       lock(g,fine,[.002,.003,.0029,.0031,.0027,.0018,.001,.0001],tint(c,1.48),.34,4,[0,1,0])
     }
   }
   // Broken strands, partly stuck to the temple and catching the edge light.
   for(let i=0;i<4;i++){
     const dx=i*.006,z=.089-.01*i,tip=(s>0?.026:-.006)-i*.013
     lock(g,[[.028*s,.242,.084],[.063*s,.201-.007*i,.089],[s*(.064+dx),.166,z],
       [s*(.068+dx),.128,z-.005],[s*(.071+dx+.006*cos(i*3)),.094,z+.001],[s*(.078+dx+.004*cos(i*5)),.067,z-.003],
       [s*(.083+dx),tip+.017,z-.009],[s*(.068+dx),tip,z-.003]],
       [.001,.0022,.0028,.0025,.0029,.002,.0013,.0001],tint(h,1.11+.36*cos(4.3*i)),.45,4)
   }
 }
 // Wavy locks lie over the part and change direction near the temple.
 // Their irregular tips rest in front of the wet cheek rather than
 // running straight down the profile in a curtain.
 for(const s of [-1,1]){
   const left=s>0
   for(let i=0;i<18;i++){
     const a=i*7.368+.84*s,q=i/18,noise=sin(2.17*a),k=.005*noise
     const x=(left?.034:.046)+.025*q
     const line:V[]=[
       [.009+.008*k,.252-.02*q,.071-k],
       [s*(.018+.016*q),.227-.037*q+(left?.016:0),.118-.007*q+k],
       [s*(.041+.024*q),.206-.042*q+(left?.001:.011)+.004*cos(a),.111-.007*q+k],
       [s*(x+.023-.004*q),.164-.021*q,.085+.014*sin(a)-.038*q],
       [s*(.069+.017*q),.126-.035*q,.071+.013*sin(a)-.041*q],
       [s*(.062+.031*q)+k,.101-.056*q,.078+.013*sin(a)-.053*q],
       [s*(.075+.033*q),.065-.084*q+k,.077+.017*cos(a)-.077*q],
       [s*(.086+.028*q+k),.032-.104*q,.043+.013*sin(a)-.097*q]]
     if(i<3&&left){
       line[1]=[.018+.002*i,.234,.102]
       line[2]=[.024+.001*i,.213,.115+.0013*i]
       line[3]=[.033+.0021*i,.201-.0032*i,.118]
       line[4]=[.036+.0028*i,.182-.003*i,.112]
       line[5]=[.032+.003*i,.174-.003*i,.115]
       line[6]=[.024+.002*i,.169-.002*i,.123]
       line.length=7
     }
     const width=(i%4===3?.00301:.00103)*(1+.37*noise)
     const a1=line.map((_,j)=>j===line.length-1?.00007:j===0?.0004:width*(1+.14*cos(a+3*j)))
     lock(g,line,a1,tint(h,.987+.41*sin(a)+.38*cos(a*.319)),.53,i%3===0?4:3)
   }
 }
 // Overlapping locks bend with the head and gather at the moving tail.
 // Fine flyaways over the dark roots break the hard hairline.
 for(let i=0;i<24;i++){
   const a=2.39*i,s=i%2?1:-1,r=.005*cos(3*i),v=i/24
   lock(g,[[.013,.25+r,.067],[s*.032+.008,.237-.037*v,.112+r],[s*.062,.203-.039*v,.102+r],
     [s*(.078+.006*sin(a)),.161-.035*v,.073+r],[s*(.092+.006*cos(a)),.117-.04*v,.026+r],
     [s*.098,.047-.043*v,-.012+r]],
     [.001,.0018,.0014,.0017,.0011,.0001],tint(h,1.19+.52*sin(i*3.2)),.57,4,[0,1,0])
 }
 for(let i=0;i<=17;i++){
   const a=i/17*PI+PI*.5,dx=sin(a),dz=cos(a)
   const c=tint(h,1.19+.27*cos(i*4))
   lock(g,[[dx*.016,.265,-.038],[dx*.062,.249,-.036+.057*dz],[dx*.096,.198,-.027+.104*dz],
     [dx*.103,.127,-.024+.128*dz],[dx*.097,.044,-.046+.115*dz],[dx*.081,-.049,-.083+.096*dz],
     [dx*.076,-.108-.031*sin(i),-.124+.082*dz],[.098*dx,-.171-.035*cos(i),-.17+.073*dz]],
     [.009,.018,.023,.022,.024,.019,.011,.0004],c,.52,5,[cos(a),0,-sin(a)])
 }
 g.joint=20
 for(let i=0;i<3;i++){
   const chain:V[]=[],width:number[]=[]
   for(let j=0;j<=20;j++){
     const f=j/20,a=i*2.094+f*15,r=.018*(1-.61*f)
     chain.push([r*sin(a)+.046*f,-f*.342,-.142*f+r*cos(a)+.018*sin(f*5)])
     width.push(r*.87)
   }
   path(g,chain,width,tint(h,1.05+.27*i),5,true)
 }
 for(const f of [.076,.81,.86]){
   const x=.046*f,y=-.342*f,z=-.142*f+.018*sin(f*5)
   g.loft([[y-.008,.035-.016*f,.027-.01*f,z,x],[y+.006, .033-.015*f,.025-.008*f,z+.004,x]],f<.1?bronze:pin,9)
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
