import {type Forge,type V,color,tint,TAU} from './mesh'
import {type Theme,grain,leather,strap,hide,bone,LEATHER} from './livery'
import {patch,path,plaque} from './trim'
import {lock} from './fibre'
const {sin,cos,abs,max,PI}=Math
const birch=color(0xa4794a,LEATHER),wrap=color(0x8b472a),seal=color(0x783921)
const feather=color(0xa2a794),felt=color(0x2f413c)
export function pathfinderHead(g:Forge,t:Theme){
 const n=g.near?22:8
 g.joint=2
 g.loft([[.127,.092,.109],[.189,.093,.119],[.227,.089,.101,-.016],[.263,.053,.067,-.018],[.27,.021,.035,-.028]],
  (a,h)=>grain(tint(t.hair,.77+.24*cos(15*a)),a,h,.26),n,true,([x,y,z],a,h)=>
    [x,y-max(0,.046-.026*h)*max(0,-cos(a))+.059*max(0,cos(a))*(h===0?1:0),z-.009])
 // Wrapped linen, overlapping the top of the ear and knotted on one side.
 g.loft([[.164,.095,.126],[.17,.097,.127],[.178,.096,.127],[.196,.096,.123],[.207,.093,.117]],
   (a,h)=>grain(h<2?t.dark:h===3?felt:t.cloth,a,h,.16),n,false,([x,y,z],a)=>
    [x,y+.007*sin(4*a+.25)-.053*max(0,-cos(a))-.009*abs(sin(a)),z])
 if(g.near){
   for(const s of [1,-1]){
     for(let k=0;k<17;k++){
       const j=k*.41
       const x=s*(.014+.0112*j),q=abs(x)
       lock(g,[[x,.189,.113-.67*q],[x,.235-.29*q,.086-.6*q],[x*.89,.267-.26*q,.016-.27*q],
         [x*.73,.261-.26*q,-.058],[x*.36,.231,-.117],[x*.08,.224,-.149]],
         [.004,.0056,.0064,.006,.004,.002],tint(t.hair,1.22+.37*sin(j*4.82)),.62,4)
     }
     for(let k=0;k<19;k++){
       const j=k*.32
       const x=(.076+.005*j+.004*sin(k*2.6))*s
       lock(g,[[x,.159,.04-j*.009],[x*1.029,.114,.042-j*.009],[x,.074,.037-j*.011],
         [x*1.054,.021,.04-j*.015],[x*1.08,-.036+.027*sin(j*5),.023-j*.023]],
         [.004,.0058,.0052,.0038,.0002],tint(t.hair,1.21+.28*sin(j)),.54,4)
     }
     // Escaped curls over the knot and a few damp strands against the ear.
     for(let j=0;j<21;j++){
       const a=j*2.76,q=j/21,x=(.004+.079*q)*s
       const shade=tint(t.hair,1.332+.441*cos(a)+.18*sin(a*3))
       lock(g,[[x,.181+.017*sin(a),.124-.031*q],[x*.936,.229-.013*q+.004*cos(a),.098-.038*q],
        [x*.866+.006*sin(a),.257-.022*q,.064-.029*q],[x*.683+.004*cos(a),.269-.024*q,.005],
        [x*.37,.264-.016*q,-.073],[x*.21,.217,-.155]],
        [.0001,.0021,.0028,.0032,.0016,.00016],shade,.496,3)
       if(j>6)continue
       const y=.101+.0072*sin(a),side=s*(.073+.0028*j)
       lock(g,[[x,.214,.12],[side,.155,.071-.006*j],[side+.004*sin(a),y,.061-.004*j],
          [side-.009*s,y-.048,.06-.002*j],[side+.016*s,y-.091,.036-.011*j],
          [side+.0031*s*cos(a),-.034+.048*sin(a),-.0071*j]],
          [.00062,.0033,.0028,.0019,.0026,.00004],shade,.64,3)
     }
   }
   // A weathered, pierced leaf pin. The upper thread follows the cloth.
   for(let i=0;i<16;i++){
     const a=i*.16-1.2
     path(g,[[.097*sin(a),.187+.007*sin(4*a),.127*cos(a)],[.097*sin(a+.097),.184+.007*sin(4*a+.31),.126*cos(a+.097)]],
       .0012,birch,3)
   }
   g.basis([.059,.188,.105],[.844,0,-.536],[0,1,0],[.536,0,.844],()=>{
     plaque(g,[[-.016,-.006],[.005,-.011],[.037,.011],[.011,.012]],.008,.005,t.trim)
     path(g,[[-.013,-.007,.012],[.006,.001,.014],[.029,.008,.012]],.0016,t.dark,4)
   })
 }
 // The loose tail has its own attachment under the knot. It can sweep
 // beside the quiver during a vault without borrowing the sliding board.
 g.beam([0,.218,-.11],[-.018,.225,-.154],.057,t.hair,n,.032)
 g.beam([-.016,.226,-.148],[-.02,.222,-.17],.038,birch,9,.033)
 g.joint=23
 const total=g.near?16:4
 for(let j=0;j<total;j++){
   const a=TAU*j/total,x=sin(a),z=cos(a)
   const points:V[]=[[x*.018,.018,z*.014],[x*.041-.01,-.039,z*.04-.046],
     [x*.044-.073,-.131,z*.038-.064],[x*.039-.083,-.217,z*.043-.048],
     [x*.023-.081,-.276,z*.024-.062],[x*.02-.104,-.322+.051*cos(j*7.1),-.074+z*.021]]
   const c=j===3?tint(t.hair,1.78):tint(t.hair,1.28+.32*sin(j*3.72))
   if(g.near)lock(g,points,[.015,.024,.022,.021,.013,.0005],c,.51,4)
   else path(g,[points[0],points[2],points[5]],[.027,.032,.004],c,4)
 }
 g.joint=2
}

export function pathfinderCoat(g:Forge,t:Theme){
 const n=g.near?18:8
 g.joint=0
 g.loft([[-.112,.19,.141],[-.053,.183,.147],[.146,.151,.132]],t.dark,n,false)
 g.joint=1
 // The thin jacket tapers at the waist. The leather on the drawing
 // shoulder is short. A doubled scarf falls diagonally over the left.
 g.loft([[.012,.177,.135],[.159,.159,.13],[.256,.173,.14],[.378,.21,.162],[.479,.212,.141],[.553,.113,.093]],
   (a,h)=>grain(h<2?felt:t.cloth,a,h,.177),n,true,([x,y,z],a,j)=>[x,y+.012*sin(a*7+j*.4),z+.005*sin(7*a)])
 for(const s of [-1,1]){
   const leaf=(u:number,v:number,d=0):V=>{
     const x=.021+.161*u+.014*v
     return [x*s,.146+.121*u+v*(.29-.071*u)+s*.018,.154+.025*v-2.2*x*x+.007*sin(PI*v)+d]
   }
   patch(g,g.near?10:4,5,leaf,(u,v)=>grain(tint(s===1?leather:t.dark,.84+.149*sin(25*u+.87*v)),u,v,.18),s===-1)
   if(g.near){
     for(const k of [0,.95])patch(g,10,1,(u,v)=>leaf(u,k+v*.041,.003),hide,s<0)
     for(let i=0;i<5;i++)patch(g,1,7,(u,v)=>leaf(.012*u+i*.161+.123,v,.003),strap,s<0)
   }
 }
 const harness=(u:number,v:number,d=0):V=>{
   const x=.164-.307*v+.049*(u-.5)
   return [x,.132+.333*v+.05*(u-.5),.204-.053*(1-v)**2-1.91*x*x+d]
 }
 patch(g,3,12,harness,(u,v)=>grain(u===0?hide:strap,u,v),false)
 if(g.near){
   for(const k of [.053,.884])patch(g,1,10,(u,v)=>harness(k+u*.055,v,.003),birch)
   for(let j=0;j<5;j++){
     const v=.22+.103*j
     patch(g,4,2,(u,k)=>harness(u,v+.047*k,.004+.014*sin(u*PI)),hide)
   }
 }
 for(let j=0;j<3;j++){
   const y=.016+.031*j
   g.loft([[y,.191,.15],[y+.026,.19,.155],[y+.038,.183,.153]],j===2?leather:j?wrap:strap,n,false,
     ([x,y,z],a)=>[x,y-.015*sin(a+j*.79),z])
 }
 // Bias-cut linen. Offset each turn of the wrap to make a falling
 // series of curved ridges across the throat and beneath the quiver.
 const knot=(a:number,v:number,d=0):V=>{
   const rad=.186-.071*v+.019*sin(PI*v),front=max(0,cos(a))
   const sinuous=.014*sin(4*a+.63*v)+.008*cos(7*a-1.3*v)
   const drop=.051*sin(a+.49*v)-.046*front**3
   const h=.394+.188*v+(1-v*.81)*drop+sinuous*(.29+.71*(1-v))
   const roll=.013*cos(a*4-2*v)+d
   return [(rad+roll)*sin(a),h,(rad+.017+roll)*cos(a)+.014]
 }
 if(!g.near){
   patch(g,11,4,(u,v)=>knot(TAU*u,v),(u,v)=>tint(wrap,.64+.34*cos(v*4*PI)))
   return
 }
 const turns=[.009,.204,.447,.631,.824,1]
 const shade=[.56,1.19,1.09,.919,.581]
 for(let k=0;k<turns.length-1;k++){
   const point=(u:number,v:number,d=0):V=>{
     const a=(u-.5)*TAU
     const t=turns[k]+(turns[k+1]-turns[k])*(1.14*v-.095)
     const pull=.026*sin(a*3+k*1.22)+.009*sin(7*a+2*k)
     const bend=.0065*cos(2*a+k)+.014*sin(PI*v)-.002*v
     return knot(a,t+pull,d+bend)
   }
   patch(g,38,4,point,(u,v)=>grain(tint(wrap,shade[Math.round(4*v)]*(.78+.136*cos(k*2.71)+.059*sin(17*u))),TAU*u,v*7,.136))
   if(k===0||k===3){
     for(const t of [.22,.37])patch(g,38,1,(u,v)=>point(u,t+v*.073,.00145),k===0?birch:seal)
     for(let i=0;i<30;i++){
       const u=.317+i*.0127
       path(g,[point(u,.424,.002),point(u+.0055,.591,.002)],.00113,k===3?birch:t.dark,3)
     }
   }
 }
 // Frayed scarf ends. The bow arm remains unencumbered.
 const tail=(u:number,v:number,d=0):V=>{
   const x=-.148+.034*v+(.044+.023*v)*(u-.5)
   return [x,.18+v*.268+.02*sin(7*u)*(1-v),.217-.005*cos(v*PI)-1.68*x*x+.009*sin(9*u+.71*v)+d]
 }
 patch(g,10,8,tail,(u,v)=>grain(tint(wrap,.72+.21*sin(9*u+.71*v)),u,v))
 for(const k of [.12,.189])patch(g,10,1,(u,v)=>tail(u,k+v*.022,.003),birch)
 g.beam([-.126,.438,.119],[-.133,.442,.205],.025,t.trim,10,.023)
 g.beam([-.133,.442,.202],[-.134,.444,.212],.017,seal,10,.014)
 g.ball([-.134,.444,.214],[.007,.007,.006],t.trim,7,3)
 for(let i=0;i<9;i++){
   const u=(i+.5)/9,[x,y,z]=tail(u,.023)
   lock(g,[[x,y,z],[x-.001,y-.013,z+.003],[x-.003,y-.024-.006*sin(i*3.61),z+.002]],
    [.0038,.0028,.00013],i%3?wrap:birch,.54,3)
 }
 // Sheath and field knife.
 g.frame([.197,-.114,.061],[.026,.369,-.148],()=>{
   g.loft([[0,.022,.019],[.025,.038,.023],[.219,.044,.026]],strap,7)
   g.loft([[.194,.046,.028],[.219,.046,.027]],birch,8)
   g.beam([-.056,.231,0],[.056,.231,0],.011,t.trim)
   g.beam([0,.221,0],[0,.34,0],.018,leather)
   g.ball([0,.342,0],[.021,.022,.022],bone,7,4)
 })
}

export function pathfinderArm(g:Forge,t:Theme,j:number){
 const s=1-2*j,n=g.near?12:6
 g.joint=3+3*j
 g.loft([[-.329,.068,.07],[-.242,.071,.077],[-.141,.084,.086],[-.046,.09,.104],[.033,.048,.058]],
   (a,h)=>grain(h<3?felt:t.dark,a,h,.17),n)
 for(let i=0;i<(j?2:1);i++){
   const y=-.113+i*.029,r=.099+.007*i
   g.loft([[y,r,.12],[y+.016,r+.003,.124],[y+.113,r-.008,.091],[y+.142,.042,.051]],
     (a,k)=>grain(k===0?birch:k===1?t.dark:j?leather:t.cloth,a,k,.22),n,true,
     ([x,y,z],a)=>[x,y-.035*s*sin(a)+.018*cos(a*3),z])
 }
 if(g.near){
   for(let i=0;i<4;i++){
     const y=-.24+.025*i
     g.loft([[y,.082,.086],[y+.017,.081,.09]],i?leather:birch,10,false,
       ([x,y,z],a)=>[x,y+.041*sin(a+1.4*i),z])
   }
 }
 g.joint++
 g.loft([[-.316,.048,.054],[-.214,.059,.065],[-.094,.076,.078],[.039,.065,.062]],tint(t.skin,.766),n)
 if(!g.near)return
 const guard=(u:number,v:number,d=0):V=>{
   const a=s*PI/2+3.66*(u-.5),r=.064+.017*v+d
   return [r*sin(a),-.279+.218*v+.042*v*sin(u*PI),r*cos(a)]
 }
 patch(g,12,6,guard,(u,v)=>grain(j?strap:leather,u*8,v*12,.19))
 for(let k=0;k<5;k++){
   const i=.116+k*.179
   patch(g,1,6,(u,v)=>guard(i+.063*u,v,.002),j?hide:t.dark)
 }
 for(let k=0;k<3;k++){
   const v=k*.37+.071
   patch(g,10,2,(u,r)=>guard(u,.071*r+v+.022*cos(u*PI),.006),leather)
   g.ball(guard(.47,v+.036,.01),[.006,.006,.006],t.trim,5,3)
 }
}
