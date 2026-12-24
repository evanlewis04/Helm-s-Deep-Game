import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer'
import type {Vector3} from '@babylonjs/core/Maths/math.vector'
import {Random,TAU,cap,mix,smooth} from '../sim/core'
import type {Loot,Spoil} from '../sim/saga'
import type {Battle} from '../sim/battle'
import type {Light,Surface} from './light'
import type {Weather} from './weather'
import {Stonework,mul,paint,type Dye,type V} from './masonry'

const {sin,cos}=Math
const fract=(x:number)=>x-Math.floor(x)
const hash=(x:number)=>fract(sin(x*762.33+3.6)*9124.253)
const timber=paint(1.12,.95,.78),aged=paint(.78,.69,.6),dark=paint(.4,.34,.3,.8),pit=paint(.1,.08,.07,.5)
const iron=paint(.72,.76,.79),rim=paint(.86,.9,.92),brass=paint(1.74,1.18,.6),silver=paint(2,2.05,2.1),gold=paint(2.1,1.34,.5)
const leather=paint(.62,.4,.27),rope=paint(1.35,1.12,.8),shaft=paint(1.5,1.24,.92),straw=paint(1.95,1.5,.72)
const grain=paint(3.1,1.95,.62),burlap=paint(2.05,1.6,1.08),linen=paint(2.3,2.12,1.75),green=paint(.2,.62,.42),wax=paint(2.5,2.25,1.7,1.05)
const pane=paint(1.5,.62,.2)

/** Small pieces are cut from the middle of one plank of the oak sheet, with
 * the grain along the piece. The wall mapping laid seams across every board. */
class Joinery extends Stonework {
 private grain:V=[0,1,0];private cut=0
 next(axis:V=[0,1,0]){this.grain=axis;this.cut++}
 override face(mat:Surface,a:V,b:V,c:V,d:V|null,color?:Dye,scale=1,uv?:(v:V)=>[number,number]){
   if(mat==='oak'&&!uv){
     let g=this.grain
     const e:V=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],f:V=[c[0]-a[0],c[1]-a[1],c[2]-a[2]]
     const n:V=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]],size=Math.hypot(...n)||1
     if(Math.abs(n[0]*g[0]+n[1]*g[1]+n[2]*g[2])>size*.8)g=Math.abs(g[0])>.7?[0,0,1]:[1,0,0]
     const u:V=[(n[1]*g[2]-n[2]*g[1])/size,(n[2]*g[0]-n[0]*g[2])/size,(n[0]*g[1]-n[1]*g[0])/size]
     const on=(p:V)=>p[0]*u[0]+p[1]*u[1]+p[2]*u[2],all=(d?[a,b,c,d]:[a,b,c]).map(on)
     const lo=Math.min(...all),hi=Math.max(...all),k=Math.min(.29,.085/Math.max(.001,hi-lo)),mid=(lo+hi)/2
     const plank=(Math.floor(hash(this.cut*1.7)*9)+.5)/9,off=hash(this.cut*2.3)
     uv=p=>[plank+(on(p)-mid)*k,off+(p[0]*g[0]+p[1]*g[1]+p[2]*g[2])*.27]
   }
   super.face(mat,a,b,c,d,color,scale,uv)
 }
 override box(mat:Surface,x:number,y:number,z:number,w:number,h:number,d:number,color?:Dye,angle=0,scale=1){
   this.next(h>=w&&h>=d?[0,1,0]:w>=d?[cos(angle),0,-sin(angle)]:[sin(angle),0,cos(angle)])
   super.box(mat,x,y,z,w,h,d,color,angle,scale)
 }
 private aim(a:V,b:V){
   const v:V=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...v)||1
   this.next([v[0]/l,v[1]/l,v[2]/l])
 }
 override beam(mat:Surface,a:V,b:V,w:number,h=w,color?:Dye){this.aim(a,b);super.beam(mat,a,b,w,h,color)}
 override pole(mat:Surface,a:V,b:V,r:number,color:Dye,segments=7,top=r){this.aim(a,b);super.pole(mat,a,b,r,color,segments,top)}
}
type Draw=(s:Joinery)=>void
interface Bit {surface:Surface;p:Float32Array;n:Float32Array;uv:Float32Array;c:Float32Array;ind:Uint16Array}
interface Part {name:string;pivot:V;bits:Bit[]}
interface Kit {parts:Part[];lamp:V;tall:number}

// ---- small joinery, all in site coordinates with +z towards the visitor ----
/** Turned wood, staves and vessels. Each stave takes its own dye. */
function lathe(s:Joinery,mat:Surface,x:number,y:number,z:number,ring:[number,number][],n:number,dye:(i:number)=>Dye,close=true,whole=false){
 const at=(i:number,[r,h]:[number,number]):V=>[x+sin(i*TAU/n)*r,y+h,z+cos(i*TAU/n)*r]
 for(let i=0;i<n;i++){
   const c=dye(i)
   if(!whole||!i)s.next()
   for(let k=1;k<ring.length;k++)s.face(mat,at(i,ring[k-1]),at(i+1,ring[k-1]),at(i+1,ring[k]),at(i,ring[k]),c)
   if(close){const top=ring[ring.length-1];s.face(mat,at(i,top),at(i+1,top),[x,y+top[1],z],null,mul(c,.8))}
 }
}
function barrel(s:Joinery,x:number,z:number,r:number,h:number,seed:number,lid=false){
 lathe(s,'oak',x,-.02,z,[[r*.87,0],[r*.97,h*.27],[r,h*.52],[r*.96,h*.77],[r*.86,h]],13,i=>mul(aged,.8+.45*hash(i+seed)),lid)
 if(!lid)lathe(s,'oak',x,-.02,z,[[r*.8,h],[r*.8,h*.7]],13,()=>dark)
 for(const [t,k] of [[.09,.93],[.32,1.01],[.7,1],[.92,.92]])lathe(s,'iron',x,-.02+h*t,z,[[r*k,0],[r*k+.006,.018],[r*k,.038]],13,()=>iron,false)
}
/** One soft closed form: a sack, a loaf, a ham, a heap of grain. */
function lump(s:Joinery,mat:Surface,x:number,y:number,z:number,rx:number,h:number,rz:number,dye:Dye,seed:number,neck=0,sag=.5){
 const cols=10,rows=7,flat=h<Math.min(rx,rz)*1.2&&!neck
 s.grid(mat,cols,rows,(i,j)=>{
   const a=i*TAU/cols,v=1-j/rows,wave=1+.1*sin(a*3+seed)+.07*sin(a*2-seed*3+v*5)
   const swell=Math.max(v<.5?.09:.02,Math.pow(Math.max(0,sin(Math.PI*Math.pow(v,sag))),.55))
   const r=neck?mix(swell,v>.82?neck*(1+2.4*(v-.86)):swell,smooth((v-.62)/.2)):swell
   const fold=1-(neck?.16*smooth((v-.5)/.3)*(.5+.5*cos(a*5+seed)):0)
   return {p:[x+sin(a)*rx*r*wave*fold,y+h*v,z+cos(a)*rz*r*wave*fold],color:mul(dye,(.7+.36*v)*(.9+.14*sin(a*4+seed+v*6))),uv:flat?[sin(a)*rx*r*.29+seed,cos(a)*rz*r*.29]:[i/cols*.13+seed,v*.09]}
 },true)
}
/** A thin shaft with two crossed vanes. No end caps, the vanes hide them. */
function arrow(s:Joinery,a:V,b:V,seed:number){
 const c=mul(shaft,.75+.4*hash(seed)),r=.0065
 const o=(i:number):V=>[sin(i*TAU/3)*r,0,cos(i*TAU/3)*r]
 for(let i=0;i<3;i++){const p=o(i),q=o(i+1);s.face('oak',[a[0]+p[0],a[1],a[2]+p[2]],[a[0]+q[0],a[1],a[2]+q[2]],[b[0]+q[0],b[1],b[2]+q[2]],[b[0]+p[0],b[1],b[2]+p[2]],c)}
 const d=.14/Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),f:V=[mix(b[0],a[0],d),mix(b[1],a[1],d),mix(b[2],a[2],d)]
 const vane=seed%5===0?paint(.4,1.05,.66):seed%3===0?paint(1.1,.9,.6):paint(1.55,1.48,1.32),t=hash(seed+3)*3
 for(const k of [0,1]){
   const u=.021*cos(t+k*1.57),w=.021*sin(t+k*1.57)
   s.face('oak',[f[0]-u,f[1],f[2]-w],[f[0]+u,f[1],f[2]+w],[b[0]+u,b[1]-.01,b[2]+w],[b[0]-u,b[1]-.01,b[2]-w],vane)
 }
}
/** The same arrow lying in any direction. */
function laid(s:Joinery,a:V,b:V,seed:number){
 s.pole('oak',a,b,.007,mul(shaft,.75+.4*hash(seed)),3)
 const v:V=[mix(b[0],a[0],.17),mix(b[1],a[1],.17),mix(b[2],a[2],.17)],c=paint(2.3,2.2,1.95)
 s.face('oak',[v[0],v[1]-.018,v[2]],[b[0],b[1]-.018,b[2]],[b[0],b[1]+.022,b[2]],[v[0],v[1]+.022,v[2]],c)
}
function coin(s:Joinery,x:number,y:number,z:number,r:number,dye:Dye,tx=0,tz=0){
 const p=(i:number,h:number):V=>[x+sin(i*TAU/6)*r,y+h+sin(i*TAU/6)*r*tx+cos(i*TAU/6)*r*tz,z+cos(i*TAU/6)*r]
 s.face('iron',p(0,0),p(1,0),p(2,0),p(3,0),dye);s.face('iron',p(3,0),p(4,0),p(5,0),p(0,0),dye)
 for(let i=0;i<6;i++)s.face('iron',p(i,-.007),p(i+1,-.007),p(i+1,0),p(i,0),mul(dye,.6))
}
function cup(s:Joinery,x:number,y:number,z:number,k:number,dye:Dye){
 lathe(s,'iron',x,y,z,[[.045*k,0],[.04*k,.012*k],[.012*k,.03*k],[.011*k,.07*k],[.034*k,.092*k],[.05*k,.13*k],[.053*k,.175*k]],9,i=>mul(dye,.85+.3*(i%3===0?1:.4)),false)
 lathe(s,'iron',x,y,z,[[.048*k,.175*k],[.03*k,.11*k]],9,()=>mul(dye,.3))
}
function ringlet(s:Joinery,x:number,y:number,z:number,r:number,w:number,dye:Dye,along:'x'|'z'){
 const p=(i:number):V=>along==='x'?[x+sin(i*TAU/8)*r,y+cos(i*TAU/8)*r,z]:[x,y+cos(i*TAU/8)*r,z+sin(i*TAU/8)*r]
 for(let i=0;i<8;i++)s.beam('iron',p(i),p(i+1),w,w,dye)
}
const stud=(s:Joinery,x:number,y:number,z:number,k=.022)=>s.box('iron',x,y,z,k,k,k*.8,rim,0)
/** Boards of slightly different age, with real gaps between them. */
function boards(s:Joinery,x0:number,x1:number,y0:number,y1:number,z:number,n:number,thick:number,dye:Dye,seed:number,flat=false){
 for(let i=0;i<n;i++){
   const c=mul(dye,.78+.42*hash(i*3+seed)),k=(x1-x0)/n
   if(flat)s.box('oak',x0+k*(i+.5),z,(y0+y1)/2,k-.008,thick,y1-y0,c)
   else s.box('oak',(x0+x1)/2,y0+(y1-y0)/n*(i+.5),z,x1-x0,(y1-y0)/n-.007,thick,c)
 }
}

/** Every site carries the same storm lantern on a smith's crook, so the eye
 * learns one signal. The glass is a separate part and only lights when ready. */
function lantern(part:(name:string,pivot:V,draw:Draw)=>void,x:number,z:number,h:number,crook=1){
 const hx=x+.17*crook,hy=h-.03
 if(crook)part('crook',[x,0,z],s=>{
   s.pole('iron',[x,-.08,z],[x,h-.08,z],.017,iron,6,.014)
   let p:V=[x,h-.08,z]
   for(let i=1;i<=6;i++){const a=i/6*Math.PI,q:V=[x+crook*(.085-.085*cos(a)),h-.08+.1*sin(a)+(i===6?.04:0),z];s.pole('iron',p,q,.013,iron,5);p=q}
   s.box('iron',x,.012,z,.13,.03,.13,iron,.5);ringlet(s,x,h*.55,z,.035,.012,iron,'x')
 })
 part('lamp',[hx,hy,z],s=>{
   ringlet(s,hx,hy-.045,z,.028,.008,iron,'x')
   lathe(s,'iron',hx,hy-.16,z,[[.088,0],[.05,.045],[.022,.06],[.02,.085]],8,()=>mul(iron,1.1))
   lathe(s,'iron',hx,hy-.375,z,[[.06,-.02],[.075,-.008],[.075,.014]],8,()=>brass)
   for(let i=0;i<6;i++){const a=i*TAU/6,dx=sin(a)*.064,dz=cos(a)*.064;s.beam('iron',[hx+dx,hy-.37,z+dz],[hx+dx,hy-.15,z+dz],.01,.01,iron)}
 })
 part('glass',[hx,hy,z],s=>lathe(s,'iron',hx,hy-.355,z,[[.05,0],[.058,.09],[.048,.19]],6,()=>pane))
 return [hx,hy-.27,z] as V
}

type Add=(name:string,pivot:V,draw:Draw)=>void
const build:Record<Loot,(part:Add)=>{lamp:V;tall:number}>={
 chest(part){
   const W=.54,D=.3,B=.07,H=.56
   part('body',[0,0,0],s=>{
     for(const x of [-.38,.38])s.box('oak',x,.03,0,.11,.1,.62,aged)
     s.box('oak',0,B+.02,0,W*2-.06,.04,D*2-.05,dark)
     for(const z of [-D,D])boards(s,-W,W,B,H,z,3,.046,timber,z*7+5)
     for(const x of [-W,W])for(let i=0;i<3;i++)s.box('oak',x*.957,B+(H-B)/3*(i+.5),0,.046,(H-B)/3-.007,D*2-.05,mul(timber,.72+.4*hash(i+x*9)))
     s.box('oak',0,.36,0,W*2-.1,.02,D*2-.07,pit)
     for(const z of [-1,1])for(const x of [-.505,-.23,.23,.505]){
       s.box('iron',x,(B+H)/2,z*(D+.027),.066,H-B+.012,.012,iron)
       for(const y of [.14,.31,.49])stud(s,x,y,z*(D+.036))
     }
     for(const x of [-1,1]){
       for(const z of [-.27,0,.27])s.box('iron',x*(W+.005),(B+H)/2,z,.014,H-B+.012,z?.07:.055,iron)
       for(const y of [B+.02,H-.02])s.box('iron',x*(W+.006),y,0,.016,.042,D*2+.06,iron)
       s.box('iron',x*(W+.018),.37,0,.02,.06,.16,brass);ringlet(s,x*(W+.045),.31,0,.062,.016,rim,'z')
     }
     for(const z of [-1,1])for(const y of [B+.02,H-.02])s.box('iron',0,y,z*(D+.024),W*2+.03,.042,.012,iron)
     s.box('iron',0,.445,D+.036,.2,.2,.014,brass);s.box('iron',0,.43,D+.045,.022,.055,.008,pit)
   })
   part('lid',[0,H,-D],s=>{
     const arc=(t:number,k=0):[number,number]=>[H+.006+(.215+k)*sin(t*Math.PI),-(D+.02+k)*cos(t*Math.PI)]
     for(let i=0;i<8;i++){
       s.next([1,0,0])
       const [y,z]=arc(i/8+.004),[yy,zz]=arc((i+1)/8-.004),c=mul(timber,.76+.44*hash(i+61))
       s.face('oak',[-W-.02,y,z],[-W-.02,yy,zz],[W+.02,yy,zz],[W+.02,y,z],c)
       s.face('oak',[-W-.02,yy-.03,zz*.93],[-W-.02,y-.03,z*.93],[W+.02,y-.03,z*.93],[W+.02,yy-.03,zz*.93],mul(dark,.9))
       for(const x of [-1,1]){
         const a:V=[x*(W+.018),H,0],b:V=[x*(W+.018),y,z],d:V=[x*(W+.018),yy,zz]
         x>0?s.face('oak',a,b,d,null,c):s.face('oak',a,d,b,null,c)
       }
       for(const x of [-.505,-.23,.23,.505]){
         const [p,q]=arc(i/8,.012),[pp,qq]=arc((i+1)/8,.012)
         s.face('iron',[x-.033,p,q],[x-.033,pp,qq],[x+.033,pp,qq],[x+.033,p,q],iron)
         for(const k of [-.033,.033]){const [e,f]=arc(i/8),[ee,ff]=arc((i+1)/8);s.face('iron',[x+k,p,q],[x+k,pp,qq],[x+k,ee,ff],[x+k,e,f],mul(iron,.7))}
         if(i%2)stud(s,x,(p+pp)/2+.004,(q+qq)/2+.003)
       }
     }
     for(const z of [-1,1])s.box('iron',0,H+.022,z*(D+.026),W*2+.06,.044,.014,iron)
     s.box('iron',0,H+.05,D+.045,.1,.12,.018,brass)
   })
   part('lock',[0,.47,.35],s=>{
     s.box('iron',0,.455,.357,.095,.1,.036,rim);s.box('iron',0,.447,.377,.016,.036,.006,pit)
     s.beam('iron',[-.03,.5,.357],[-.03,.545,.357],.014,.014,rim);s.beam('iron',[.03,.5,.357],[.03,.545,.357],.014,.014,rim);s.beam('iron',[-.036,.548,.357],[.036,.548,.357],.014,.014,rim)
   })
   part('hoard',[0,.3,0],s=>{
     const r=new Random(12)
     s.grid('iron',10,6,(i,j)=>{const u=i/5-1,v=j/3-1;return {p:[u*(W-.05),.4+.135*cap(1-u*u*.8-v*v*.7)+.018*sin(i*4+j*7),v*(D-.03)],color:mul(silver,.36+.12*sin(i*3+j*5)),uv:[u,v]}})
     for(let i=0;i<54;i++){
       const u=r.range(-.92,.92),v=r.range(-.85,.85)
       coin(s,u*(W-.06),.42+.135*cap(1-u*u*.8-v*v*.7)+r.range(0,.016),v*(D-.04),r.range(.019,.027),i%4===0?gold:silver,r.range(-.6,.6),r.range(-.6,.6))
     }
     cup(s,.17,.5,.03,1.05,gold);cup(s,-.24,.485,-.08,.92,silver);cup(s,.33,.46,-.12,.8,silver)
     lathe(s,'iron',-.1,.51,.1,[[.03,0],[.085,.014],[.115,.03],[.12,.036]],12,()=>silver,false)
     s.beam('iron',[-.42,.47,.12],[.0,.56,-.17],.03,.008,rim);s.beam('iron',[-.035,.51,-.2],[.02,.575,-.1],.02,.02,gold)
     s.box('oak',.32,.485,.12,.2,.035,.16,green,.4)
   })
   part('spill',[0,.0,.36],s=>{
     const r=new Random(97)
     lump(s,'iron',.05,-.015,.42,.21,.085,.13,mul(silver,.42),2,0,.75)
     for(let i=0;i<62;i++){
       const a=r.range(-1.1,1.1),d=.06+.52*r.next()**1.4,x=.04+sin(a)*d,z=.35+cos(a)*d*.86
       const pile=.055*cap(1-Math.hypot(x-.05,(z-.42)*1.5)*4.6)
       coin(s,x,.012+pile+r.range(0,.012),z,r.range(.02,.028),i%4===0?gold:silver,r.range(-.35,.35),r.range(-.35,.35))
     }
     lathe(s,'iron',-.34,.006,.55,[[.03,0],[.095,.016],[.13,.034],[.135,.04]],12,()=>silver,false)
     // A cup on its side, still rocking when the light finds it.
     for(const [a,b,c,d] of [[0,.02,.044,.04],[.02,.07,.012,.012],[.07,.1,.014,.05],[.1,.175,.05,.056]])s.pole('iron',[.3+a*.8,.053,.58+a*.6],[.3+b*.8,.053,.58+b*.6],c,gold,9,d)
     for(const [x,z,t] of [[-.2,.46,.4],[.47,.42,-.7]])s.box('oak',x,.012,z,.3,.022,.06,mul(timber,.8),t)
   })
   return {lamp:lantern(part,-.8,-.12,1.72),tall:1.8}
 },
 arrows(part){
   const r=new Random(431)
   part('rack',[0,0,-.3],s=>{
     for(const x of [-.6,.6]){
       for(const z of [-1,1])s.beam('oak',[x,-.04,-.3+z*.27],[x,1.16,-.3-z*.035],.07,.055,mul(timber,.8+.2*hash(x+z)))
       s.beam('oak',[x,.34,-.52],[x,.34,-.08],.055,.045,aged);s.box('iron',x,1.06,-.3,.082,.06,.13,iron)
     }
     for(const z of [-.41,-.19])s.beam('oak',[-.68,.63,z],[.68,.63,z],.036,.055,timber)
     s.beam('oak',[-.7,1.13,-.3],[.7,1.13,-.3],.06,.05,aged)
     s.box('oak',0,.13,-.3,1.16,.035,.3,aged);for(const z of [-.45,-.15])s.box('oak',0,.17,z,1.16,.1,.025,timber)
     for(let i=0;i<4;i++)s.beam('oak',[-.45+i*.3,.6,-.42],[-.45+i*.3,.6,-.18],.022,.022,aged)
   })
   const stand=(s:Joinery,odd:number)=>{for(let i=0;i<40;i++){
     const x=-.54+i%20*.0568+r.range(-.012,.012),z=i<20?-.35:-.25,lean=r.range(-.05,.05)
     if(i%2===odd)arrow(s,[x,.15,z+r.range(-.03,.03)],[x+lean,.94+r.range(-.03,.05),z+r.range(-.03,.03)],i+7)
   }}
   part('shafts',[0,.13,-.3],s=>stand(s,0));part('spare',[0,.13,-.3],s=>stand(s,1))
   const quiver=(s:Joinery,x:number,z:number,k:number,tilt:number)=>{
     const top:V=[x+tilt*.5,1.0,z],end:V=[x,.44,z+.03]
     s.pole('oak',end,top,.052,mul(leather,k),9,.072)
     for(const t of [.06,.5,.93]){const p=(u:number):V=>[mix(end[0],top[0],u),mix(end[1],top[1],u),mix(end[2],top[2],u)];s.pole('iron',p(t),p(t+.045),.06+.018*t,brass,9)}
     s.beam('oak',top,[x+tilt*.2,1.15,z-.05],.022,.008,leather)
     for(let j=0;j<8;j++)arrow(s,[top[0]+.036*sin(j*2.4),.9,top[2]+.036*cos(j*2.4)],[top[0]+.05*sin(j*2.4)+tilt*.2,1.21+.04*hash(j+x),top[2]+.045*cos(j*2.4)],j+Math.round(k*30))
   }
   part('quivers',[0,1.1,-.2],s=>{quiver(s,-.36,-.13,1,.1);quiver(s,.02,-.12,1.3,-.07);quiver(s,.41,-.13,.86,.12)})
   part('barrel',[.46,0,.36],s=>barrel(s,.46,.36,.215,.6,4))
   part('sheaf',[.46,.1,.36],s=>{for(let j=0;j<20;j++){const a=j*2.4,q=.032*Math.sqrt(j)*1.05;arrow(s,[.46+sin(a)*q*.8,.12,.36+cos(a)*q*.8],[.46+sin(a)*q*1.35,.96+.06*hash(j),.36+cos(a)*q*1.35],j+3)}})
   part('keg',[.02,0,.52],s=>barrel(s,.02,.52,.17,.45,19))
   part('odds',[.02,.1,.52],s=>{for(let j=0;j<13;j++){const a=j*2.4,q=.029*Math.sqrt(j);arrow(s,[.02+sin(a)*q*.8,.1,.52+cos(a)*q*.8],[.02+sin(a)*q*1.5,.86+.06*hash(j+9),.52+cos(a)*q*1.5],j+31)}})
   part('bundle',[-.48,0,.38],s=>{
     for(let j=0;j<13;j++){const a=j*2.4,q=.017*Math.sqrt(j);laid(s,[-.8+hash(j)*.03,.07+q*sin(a),.3+q*cos(a)],[-.1+hash(j)*.04,.07+q*sin(a),.44+q*cos(a)],j)}
     for(const t of [.25,.68]){const x=mix(-.8,-.1,t),z=mix(.3,.44,t);s.pole('oak',[x-.02,.07,z-.004],[x+.02,.07,z+.004],.073,leather,8)}
     for(let j=0;j<4;j++)laid(s,[-.72+j*.1,.015,.6-j*.05],[-.2+j*.16,.02,.72-j*.13],j+40)
   })
   return {lamp:lantern(part,-.82,-.1,1.72),tall:1.8}
 },
 stores(part){
   part('cart',[.0,.34,-.16],s=>{
     for(let i=0;i<7;i++)s.box('oak',-.52+i*.155,.42,-.16,.147,.035,.6,mul(timber,.7+.45*hash(i+3)))
     for(const z of [-.46,.14]){boards(s,-.6,.49,.45,.66,z,2,.03,timber,z*3+8);for(const x of [-.56,-.06,.45])s.box('oak',x,.53,z*1.0+(z>0?.028:-.028),.05,.33,.03,aged)}
     s.box('oak',-.61,.55,-.16,.03,.2,.58,aged)
     for(const z of [-.42,.1])s.beam('oak',[-.62,.385,z],[.86,.44,z],.055,.05,aged)
     s.beam('oak',[.8,.44,-.44],[.8,.44,.12],.035,.035,timber);s.beam('oak',[.55,.4,-.16],[.6,-.04,-.16],.05,.05,aged)
     s.pole('iron',[-.08,.33,-.6],[-.08,.33,.28],.022,iron,6)
   })
   const wheel=(s:Joinery,z:number)=>{
     const p=(a:number,q:number,d=0):V=>[-.08+sin(a)*q,.33+cos(a)*q,z+d]
     for(let i=0;i<12;i++){
       const a=i*TAU/12+.01,b=(i+1)*TAU/12-.01
       s.beam('oak',p(a,.302),p(b,.302),.052,.062,mul(aged,.75+.5*hash(i+z)));s.beam('iron',p(a,.338),p(b,.338),.06,.011,iron)
     }
     for(let i=0;i<8;i++)s.beam('oak',p(i*TAU/8,.05),p(i*TAU/8,.285),.032,.026,timber)
     s.pole('oak',p(0,0,-.055),p(0,0,.055),.062,timber,8);s.pole('iron',p(0,0,.05),p(0,0,.072),.036,rim,7,.02);s.pole('iron',p(0,0,-.072),p(0,0,-.05),.02,rim,7,.036)
   }
   part('wheels',[-.08,.33,-.16],s=>{wheel(s,-.52);wheel(s,.2)})
   part('sacks',[0,.44,-.16],s=>{
     lump(s,'shale',-.38,.43,-.17,.2,.42,.23,burlap,1,.22);lump(s,'shale',-.02,.43,-.24,.19,.4,.19,mul(burlap,.8),4,.24);lump(s,'shale',.29,.43,-.1,.17,.34,.2,mul(linen,.8),7,.25)
     for(const [x,y,z] of [[-.38,.755,-.17],[-.02,.74,-.24],[.29,.695,-.1]])ringlet(s,x,y,z,.001,.05,rope,'x')
   })
   part('gift',[.3,0,.5],s=>{lump(s,'shale',.3,-.02,.52,.21,.5,.19,mul(burlap,1.05),11,.22);s.pole('oak',[.3,.365,.52],[.3,.395,.52],.052,rope,8)})
   part('grain',[.3,0,.55],s=>{lump(s,'shale',.2,-.02,.52,.24,.2,.21,mul(burlap,.9),14,0,.62);lump(s,'shale',.32,-.02,.6,.26,.13,.22,grain,3,0,.75);lump(s,'shale',.2,.1,.52,.15,.09,.13,grain,5,0,.7)})
   part('crate',[-.42,0,.42],s=>{
     for(const [z,q] of [[.23,1],[.63,2]])boards(s,-.63,-.21,.02,.37,z,3,.024,timber,q*7)
     for(const x of [-.63,-.21])for(let i=0;i<3;i++)s.box('oak',x,.08+i*.117,.43,.024,.11,.4,mul(timber,.75+.4*hash(i+x)))
     for(const x of [-.625,-.215])for(const z of [.225,.635])s.box('oak',x,.195,z,.05,.39,.05,aged)
     s.beam('oak',[-.6,.05,.65],[-.24,.34,.65],.05,.016,aged);s.box('oak',-.42,.2,.43,.38,.02,.36,pit)
     for(let i=0;i<9;i++)lump(s,'oak',-.54+i%3*.12,.23,.31+Math.floor(i/3)*.12,.066,.115,.062,i%2?paint(1.7,.42,.22):paint(1.1,1.25,.35),i,0,.8)
   })
   part('cover',[-.42,.39,.22],s=>{for(let i=0;i<4;i++)s.box('oak',-.585+i*.11,.4,.43,.104,.022,.45,mul(timber,.75+.4*hash(i+20)));for(const z of [.31,.55])s.box('oak',-.42,.42,z,.42,.022,.05,aged)})
   part('gallows',[0,0,-.62],s=>{
     for(const x of [-.6,.6]){s.beam('oak',[x,-.05,-.62],[x*.97,1.84,-.62],.062,.062,mul(aged,.9));s.beam('oak',[x*.97,1.5,-.62],[x*.6,1.78,-.62],.04,.04,aged)}
     s.beam('oak',[-.7,1.8,-.62],[.7,1.8,-.62],.065,.06,timber)
   })
   part('hams',[0,1.78,-.6],s=>{
     for(const [x,k] of [[-.33,1],[-.06,.85],[.2,1.08]]){
       s.pole('oak',[x,1.8,-.59],[x,1.6,-.59],.007,rope,4);lump(s,'oak',x,1.62-.42*k,-.59,.1*k,.44*k,.085*k,paint(1.15,.42,.25),x*9+4,.24,.55)
       s.pole('oak',[x,1.6,-.59],[x,1.67,-.59],.016,linen,6)
     }
     for(let i=0;i<8;i++)lump(s,'oak',.44+(i%2-.5)*.045,1.67-i*.055,-.585+(i%3-1)*.02,.034,.06,.034,paint(2,1.25,.55),i,0,.8)
   })
   return {lamp:lantern(part,-.84,.0,1.6),tall:1.9}
 },
 banner(part){
   part('plinth',[0,0,0],s=>{
     s.block(0,.07,0,1.24,.22,1.18,paint(1.02),31,.035);s.block(0,.255,-.06,.8,.15,.78,paint(1.12,1.1,1.04),57,.03)
     const twist=(y0:number,y1:number,r:number)=>{for(let j=0;j<7;j++)lathe(s,'oak',0,0,-.12,[[r,mix(y0,y1,j/7)],[r*1.09,mix(y0,y1,(j+.5)/7)],[r,mix(y0,y1,(j+1)/7)]],8,i=>mul(timber,(i+j)%4===0?1.25:.78+.09*((i+j)%4)),false,true)}
     lathe(s,'flagstone',0,0,-.12,[[.21,.3],[.2,.4],[.13,.46]],8,()=>paint(1.05),false)
     twist(.44,.86,.098);twist(1.52,2.3,.088)
     lathe(s,'oak',0,0,-.12,[[.085,.84],[.085,1.56]],8,()=>aged,false)
     for(const y of [.86,1.5,2.28])lathe(s,'iron',0,y,-.12,[[.104,0],[.12,.022],[.104,.05]],10,()=>brass,false)
     // Little house for the family's token, open towards the visitor.
     s.box('oak',0,.93,.02,.34,.035,.24,timber);s.box('oak',0,1.14,-.07,.31,.42,.025,dark)
     for(const x of [-.15,.15])s.box('oak',x,1.13,.02,.028,.4,.19,timber)
     for(const k of [-1,1]){for(let i=0;i<3;i++)s.beam('oak',[k*(.0+i*.085),1.475-i*.055,-.1],[k*(.0+i*.085),1.475-i*.055,.17],.1,.018,mul(timber,.65+.2*i));s.beam('iron',[0,1.5,.172],[k*.235,1.345,.172],.024,.012,brass)}
     lathe(s,'iron',0,1.0,-.0,[[.045,0],[.03,.02],[.012,.05],[.012,.07]],8,()=>gold)
     for(let i=0;i<8;i++){const a=i*TAU/8;s.pole('iron',[sin(a)*.035,1.15+cos(a)*.035,.0],[sin(a)*.088,1.15+cos(a)*.088,.0],.014,gold,4,.004)}
     s.pole('iron',[0,1.15,-.018],[0,1.15,.024],.05,gold,10,.04)
     // Evergreen and rosehips bound about the foot.
     for(let i=0;i<44;i++){const a=i*TAU/44+hash(i)*.1,q=.2+.035*hash(i+5),y=.47+.05*sin(i*2.3),c=mul(green,.6+hash(i)*1.1),x=sin(a)*q,z=-.12+cos(a)*q,t=a+.8*(i%2?1:-1);s.face('oak',[x,y-.02,z],[x+sin(t)*.05,y+.035,z+cos(t)*.05],[x+sin(t)*.115,y+.02*hash(i+3),z+cos(t)*.115],[x+sin(t)*.06,y-.03,z+cos(t)*.06],c);if(i%6===0)s.box('oak',x+sin(a)*.04,y+.03,z+cos(a)*.04,.022,.022,.022,paint(2.1,.3,.16))}
     lathe(s,'iron',-.2,.33,.22,[[.03,0],[.075,.03],[.09,.06],[.094,.066]],10,()=>brass,false)
   })
   part('candles',[0,.3,.2],s=>{for(const [x,z,h] of CANDLES){lathe(s,'oak',x,.0,z,[[.026,.33-(Math.hypot(x,z)>.45?.15:0)],[.022,.33+h*.6],[.019,.33+h]],7,()=>wax);s.box('oak',x,.34+h,z,.005,.022,.005,pit)}})
   part('mast',[0,.75,-.27],s=>{
     s.pole('oak',[0,.62,-.27],[0,3.2,-.27],.037,mul(timber,.95),8,.03)
     for(const y of [.8,1.7,2.6])s.pole('oak',[0,y,-.27],[0,y+.07,-.27],.045,rope,8)
     lathe(s,'iron',0,3.18,-.27,[[.034,0],[.055,.03],[.03,.07],[.02,.1],[.05,.17],[.004,.36]],8,()=>brass)
     // The head of the mast carries a yard, and a small ring for the halyard.
     ringlet(s,0,3.02,-.21,.03,.01,brass,'z')
   })
   part('clamps',[0,1.7,-.2],s=>{for(const y of [.98,2.2]){s.box('iron',0,y,-.2,.13,.055,.27,iron);for(const x of [-.05,.05])stud(s,x,y,-.34)}})
   part('heap',[.1,0,.55],s=>{
     s.grid('shale',12,9,(i,j)=>{const u=i/6-1,v=j/4.5-1,q=cap(1-u*u*.75-v*v*.85),f=.5+.5*sin(u*8+3*sin(v*5)+1);return {p:[.12+u*.6+.05*sin(v*7),.004+q**.7*(.05+.13*f),.5+v*.36+.05*sin(u*6)],color:mul(j===1||j===8?paint(1.9,1.2,.5):green,.5+.8*f),uv:[u*.09,v*.08]}})
   })
   const lamp=lantern(part,.0,-.12,2.12,0)
   part('bracket',[0,1.95,-.12],s=>{s.beam('iron',[0,2.1,-.12],[0,2.1,.0],.022,.022,iron)})
   return {lamp,tall:4.8}
 },
 cage(part){
   const X=.64,Z=.52,H=1.72
   part('frame',[0,0,0],s=>{
     for(const x of [-X,X])for(const z of [-Z,Z]){s.box('oak',x,H/2,z,.1,H+.1,.1,mul(timber,.8+.3*hash(x+z*3)));for(const y of [.18,1.5])s.box('iron',x,y,z,.112,.06,.112,iron)}
     for(const y of [.06,H-.03]){for(const z of [-Z,Z])s.beam('oak',[-X,y,z],[X,y,z],.09,.1,aged);for(const x of [-X,X])s.beam('oak',[x,y,-Z],[x,y,Z],.09,.1,aged)}
     boards(s,-X,X,-Z,Z,.1,8,.03,aged,3,true);boards(s,-X+.04,X-.04,.14,H-.09,-Z,8,.034,timber,9)
     for(const x of [-X,X]){for(let i=0;i<5;i++)s.pole('iron',[x,.1,-.36+i*.18],[x,H-.06,-.36+i*.18],.0155,iron,6);s.box('iron',x,.86,0,.026,.05,Z*2-.06,iron)}
     for(let i=0;i<9;i++)s.beam('oak',[-.76+i*.19,H+.17,-.68],[-.76+i*.19,H+.055,.7],.182,.032,mul(timber,.62+.4*hash(i+44)))
     for(const z of [-.42,.45])s.beam('iron',[-.86,H+.145-(z+.68)*.083+.0,z],[.86,H+.145-(z+.68)*.083,z],.05,.02,iron)
     s.box('iron',0,H+.0,Z+.055,.3,.09,.016,iron)
     // Straw, a bench, a pail and the irons on the back wall.
     lump(s,'shale',-.08,.08,-.08,.5,.15,.36,mul(grain,.62),8,0,.8)
     for(let i=0;i<120;i++){const a=hash(i)*6.3,x=(hash(i+5)-.5)*1.08,z=(hash(i+9)-.5)*.86,q=.09+.11*hash(i+2),up=.125+.13*cap(1-((x+.08)/.5)**2-((z+.08)/.36)**2),y=up+.02*hash(i+7),t=up+.06*hash(i+1),e=cos(a)*.005,g=sin(a)*.005;s.face('oak',[x-e,y,z+g],[x+sin(a)*q-e,t,z+cos(a)*q+g],[x+sin(a)*q+e,t,z+cos(a)*q-g],[x+e,y,z-g],mul(straw,.7+.6*hash(i)))}
     s.box('oak',.0,.46,-.4,1.1,.04,.2,aged);for(const x of [-.45,.45])s.box('oak',x,.28,-.4,.05,.34,.16,aged)
     lathe(s,'oak',.4,.12,.12,[[.085,0],[.1,.1],[.115,.21]],10,i=>mul(aged,.8+.4*hash(i)),false);lathe(s,'iron',.4,.14,.12,[[.092,0],[.096,.02]],10,()=>iron,false);lathe(s,'iron',.4,.29,.12,[[.114,0],[.118,.022]],10,()=>iron,false)
     for(const x of [-.2,.16]){for(let i=0;i<6;i++)ringlet(s,x+.006*i*(i%2?1:-1),1.32-i*.052,-.485+(i%2)*.012,.026,.01,rim,i%2?'x':'z');ringlet(s,x,.975,-.47,.05,.015,rim,'x')}
   })
   const leaf=(s:Joinery,k:number)=>{
     const a=k*.585,b=k*.012,m=(a+b)/2
     for(const x of [a,b])s.box('oak',x+(x===a?-k*.022:k*.026),.88,Z+.02,.056,1.5,.052,timber)
     for(const y of [.155,.86,1.6])s.box('oak',m,y,Z+.02,.57,.07,.05,aged)
     for(let i=0;i<3;i++)s.pole('iron',[m+(i-1)*.13,.15,Z+.02],[m+(i-1)*.13,1.6,Z+.02],.0155,iron,6)
     for(const y of [.32,1.42]){s.box('iron',m+k*.07,y,Z+.051,.42,.045,.012,iron);for(const u of [-.12,.1,.24])stud(s,m+k*u,y,Z+.06)}
   }
   part('left',[-.6,0,Z],s=>leaf(s,-1));part('right',[.6,0,Z],s=>leaf(s,1))
   part('lock',[0,.86,Z+.08],s=>{
     s.box('iron',0,.86,Z+.062,.24,.05,.02,iron);s.box('iron',0,.775,Z+.09,.115,.12,.045,rim);s.box('iron',0,.765,Z+.115,.018,.04,.006,pit)
     for(const x of [-.036,.036])s.beam('iron',[x,.83,Z+.09],[x,.9,Z+.09],.016,.016,rim);s.beam('iron',[-.042,.9,Z+.09],[.042,.9,Z+.09],.016,.016,rim)
     for(let i=0;i<5;i++)ringlet(s,-.09-i*.04,.83-.02*sin(i),Z+.075,.024,.009,iron,i%2?'x':'z')
   })
   return {lamp:lantern(part,.62,.66,1.78,0),tall:1.9}
 }
}
const CANDLES:[number,number,number][]=[[-.27,.24,.1],[-.05,.27,.05],[.05,.23,.13],[.17,.26,.07],[.27,.2,.1],[-.38,.46,.07],[.32,.47,.09],[.44,.36,.05],[.12,.49,.04]]

// ---- poses ----
interface Pose {x:number;y:number;z:number;rx:number;ry:number;rz:number;k:number;r:number;g:number;b:number;glow:number}
interface Site {s:Spoil;kit:Kit;gx:number;gz:number;last:{from:number[];pose?:number[];dye?:number[]}[];stamp:string;sink:number;fresh:boolean}
interface Batch {mesh:Mesh;p:Float32Array;n:Float32Array;c:Float32Array}
/** Set in the ground, or too heavy to jump at a blow. */
const FIRM=new Set(['frame','plinth','crook','rack','cart','wheels','gallows','bracket','candles','spill','hoard'])
const spring=(t:number)=>t<=0?0:t>=1?1:1-Math.exp(-5.2*t)*cos(t*9.5)*(1-t)
/** How fiercely a finished site still burns, 0 to 1. */
export const blazeAt=(s:Spoil,time:number)=>{
 if(s.state!=='done'||s.by!=='ash'||s.kind==='chest'||s.kind==='cage')return 0
 const t=time-s.at
 // It starts from the fire that the raider has already set.
 return mix(.4,1,smooth(t/1.4))*(1-smooth((t-27)/9))
}

export class Spoils {
 private kits=new Map<Loot,Kit>()
 private batches=new Map<Surface,Batch>()
 private sites:Site[]=[]
 private list?:Spoil[]
 private sign=''
 private pose:Pose={x:0,y:0,z:0,rx:0,ry:0,rz:0,k:1,r:1,g:1,b:1,glow:0}
 constructor(private sun:Light){
   // Carve everything while the loading veil is up. A new battle only copies.
   for(const kind of Object.keys(build) as Loot[])this.kits.set(kind,this.carve(kind))
   for(const surface of ['oak','iron','shale','flagstone'] as Surface[]){
     const mesh=new Mesh('Stores and banners · '+surface,sun.scene)
     mesh.material=sun.mat(surface);mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.doNotSyncBoundingInfo=true
     mesh.setEnabled(false);sun.cast(mesh)
     const none=new Float32Array(0)
     this.batches.set(surface,{mesh,p:none,n:none,c:none})
   }
 }
 private carve(kind:Loot):Kit{
   const parts:Part[]=[]
   const made=build[kind]((name,pivot,draw)=>{
     const s=new Joinery(this.sun,'Field gear');draw(s)
     const bits:Bit[]=[]
     for(const [surface,g] of s.batches)if(g.ind.length){
       for(let i=0;i<g.p.length;i++)g.p[i]-=pivot[i%3]
       bits.push({surface,p:new Float32Array(g.p),n:new Float32Array(g.n),uv:new Float32Array(g.uv),c:new Float32Array(g.color),ind:new Uint16Array(g.ind)})
     }
     parts.push({name,pivot,bits})
   })
   return {parts,...made}
 }
 /** A new Battle can arrive on any frame, with other goods or none at all. */
 private lay(b:Battle){
   this.sites=[]
   const sizes=new Map<Surface,[number,number]>()
   for(const s of b.spoils)for(const part of this.kits.get(s.kind)!.parts)for(const bit of part.bits){
     const n=sizes.get(bit.surface)??[0,0]
     n[0]+=bit.p.length/3;n[1]+=bit.ind.length;sizes.set(bit.surface,n)
   }
   const fill=new Map<Surface,{v:number;i:number;uv:Float32Array;ind:Uint32Array}>()
   for(const [surface,batch] of this.batches){
     const [v,i]=sizes.get(surface)??[0,0]
     batch.mesh.setEnabled(v>0)
     if(!v)continue
     batch.p=new Float32Array(v*3);batch.n=new Float32Array(v*3);batch.c=new Float32Array(v*4)
     fill.set(surface,{v:0,i:0,uv:new Float32Array(v*2),ind:new Uint32Array(i)})
   }
   for(const s of b.spoils){
     const kit=this.kits.get(s.kind)!,site:Site={s,kit,gx:0,gz:0,last:kit.parts.map(()=>({from:[]})),stamp:'',sink:0,fresh:true}
     const h=(x:number,z:number)=>cap(b.field.height(s.x+x,s.z+z)-s.y,-.6,.6)
     site.gx=(h(.8,0)-h(-.8,0))/1.6;site.gz=(h(0,.8)-h(0,-.8))/1.6
     // The edge of a stair or wall is not a slope to lie on.
     if(Math.abs(site.gx)>.3)site.gx=0
     if(Math.abs(site.gz)>.3)site.gz=0
     // A tall frame is set nearly level and dug in on the uphill side.
     if(s.kind==='cage'){site.sink=(Math.abs(site.gx)+Math.abs(site.gz))*.34;site.gx*=.4;site.gz*=.4}
     kit.parts.forEach((part,e)=>{
       for(const bit of part.bits){
         const f=fill.get(bit.surface)!
         site.last[e].from.push(f.v);f.uv.set(bit.uv,f.v*2)
         for(let i=0;i<bit.ind.length;i++)f.ind[f.i+i]=bit.ind[i]+f.v
         f.v+=bit.p.length/3;f.i+=bit.ind.length
       }
     })
     this.sites.push(site)
     this.set(site,b,b.time,false)
   }
   for(const [surface,f] of fill){
     const {mesh,p,n,c}=this.batches.get(surface)!
     mesh.setVerticesData(VertexBuffer.PositionKind,p,true,3);mesh.setVerticesData(VertexBuffer.NormalKind,n,true,3)
     mesh.setVerticesData(VertexBuffer.UVKind,f.uv,false,2);mesh.setVerticesData('tint',c,true,4)
     mesh.setIndices(f.v>=65535?f.ind:new Uint16Array(f.ind))
     mesh.freezeWorldMatrix()
   }
 }
 /** Where one part stands at this moment. Pure in the site and the clock. */
 private stand(site:Site,name:string,b:Battle,time:number){
   const p=this.pose,{s}=site
   p.x=p.y=p.z=p.rx=p.ry=p.rz=p.glow=0;p.k=p.r=p.g=p.b=1
   const done=s.state==='done',by=s.by??b.m.side,ash=done&&by==='ash',ward=done&&by==='ward'
   const t=done?Math.max(0,time-s.at):0,go=smooth(t/.85),snap=spring(t/1.15)
   const working=b.raiding===s&&!done,work=done?1:s.work
   const beat=fract(time*2.3),jolt=working?Math.exp(-beat*8):0
   const char=(k:number,ember=0)=>{p.r*=mix(1,.12,k);p.g*=mix(1,.105,k);p.b*=mix(1,.1,k);if(ember>0)p.glow=ember}
   if(name==='glass'){
     const lit=s.state==='ready'
     if(lit)p.glow=1.55+.16*sin(time*9+s.id)+.1*sin(time*23)
     else{p.r=.16;p.g=.3;p.b=.7}
   }
   if(name==='glass'||name==='lamp'){p.rz=.05*sin(time*1.7+s.id)+jolt*.2*sin(time*19);p.rx=.04*sin(time*2.1+s.id*2)}
   if(s.kind==='chest'){
     if(name==='lid'){p.rx=done?-1.92*snap:-.055*jolt;p.rz=ash?.05*go:0}
     if(name==='lock'){
       if(ash){const f=cap(t/.45);p.x=.27*f;p.y=-.425*f*f+.2*sin(f*Math.PI);p.z=.2*f;p.rx=-1.5*f;p.rz=2.3*f}
       else if(ward){p.x=.13*go;p.y=-.42*smooth(t/.4);p.z=.07*go;p.rx=-1.45*go}
       else p.rz=jolt*.3*sin(time*41)
     }
     if(name==='hoard'){if(ash){p.y=-.1*go}else if(ward){p.k=mix(1,.62,go);p.y=-.02*go}}
     if(name==='spill'){p.k=ash?smooth((t-.12)/.4):0;p.y=ash?.16*sin(cap((t-.12)/.5)*Math.PI):0}
   }else if(s.kind==='arrows'){
     const hot=ash?mix(.3,1,smooth(t/6)):by==='ash'&&working?work*.3:0,fire=blazeAt(s,time)
     const wood=name!=='lamp'&&name!=='glass'&&name!=='crook'
     if(wood)char(hot,ash&&(name==='rack'||name==='barrel'||name==='keg')?fire*.16:0)
     if(ash){
       if(name==='rack'){p.rz=-.13*smooth((t-3)/5);p.y=-.05*smooth((t-3)/5)}
       if(name==='shafts'||name==='spare'||name==='quivers'){p.rz=-.13*smooth((t-3)/5);p.k=mix(1,name==='spare'?.0:.55,smooth((t-2)/9));p.y=-.09*smooth((t-3)/6)}
       if(name==='sheaf'||name==='odds')p.k=mix(1,.42,smooth((t-1)/9))
       if(name==='barrel')p.rx=.0
     }
     if(ward&&(name==='spare'||name==='odds'||name==='bundle'))p.k=1-go
     if(ward&&name==='quivers')p.y=0
     if(!done&&working&&name!=='crook')p.rz+=jolt*.02*sin(time*37)
   }else if(s.kind==='stores'){
     const hot=ash?mix(.3,1,smooth(t/7)):by==='ash'&&working?work*.3:0,fire=blazeAt(s,time)
     if(name!=='lamp'&&name!=='glass'&&name!=='crook')char(hot,ash&&(name==='cart'||name==='crate'||name==='sacks')?fire*.15:0)
     if(name==='grain')p.k=ward?smooth((t-.1)/.5):0
     if(name==='gift')p.k=ward?1-smooth(t/.35):ash?mix(1,.66,smooth((t-3)/10)):1
     if(name==='cover'){if(ward){p.rx=-1.85*snap;p.y=-.02*go}else if(!done)p.rx=-.06*jolt;else p.k=1-smooth((t-6)/7)}
     if(name==='hams'){p.rz=.025*sin(time*1.4);if(ward)p.k=1-smooth((t-.15)/.4);if(ash)p.y=0,p.k=1-.3*smooth((t-5)/9)}
     if(name==='sacks'&&ash){p.k=mix(1,.7,smooth((t-3)/10));p.rz=-.1*smooth((t-6)/3)}
     if(name==='cart'&&ash){p.rz=-.13*smooth((t-6)/2.2);p.y=-.08*smooth((t-6)/2.2)}
     if(name==='wheels'&&ash)p.rx=.12*smooth((t-6)/2)
     if(name==='gallows'&&ash)p.rx=-.05*smooth((t-6)/6)
   }else if(s.kind==='banner'){
     const hot=ash?smooth((t-.4)/6):0
     if(name==='mast'){
       if(ash){
         // It comes away from the clamps, drops to its heel and lodges
         // against the post it stood behind.
         const f=cap(t/.95),drop=f*f*(1+.0*f),kick=t>.95?Math.exp(-(t-.95)*5)*Math.abs(sin((t-.95)*13))*.05:0
         p.x=.52*smooth(f*1.3);p.y=-.6*drop;p.z=.36*smooth(f);p.rz=(.37-kick)*drop;p.rx=-.17*drop;char(hot*.9,blazeAt(s,time)*.1)
       }else{
         p.y=mix(-.38,.0,smooth(work))+(ward?.55*snap:0)
         if(working&&by==='ash'){p.y=-.38;p.rz=.05*work*sin(time*6.1)+jolt*.03;p.rx=.03*work*sin(time*4.3)}
       }
     }
     if(name==='heap'){p.k=ash?smooth((t-.45)/.5):0;char(ash?smooth((t-1)/9):0,blazeAt(s,time)*.2)}
     if(name==='candles'&&ash){p.k=1;char(.35*go)}
     if(name==='clamps'&&ash)p.rz=.35*go
   }else if(s.kind==='cage'){
     if(name==='left')p.ry=done?-(ash?2.02:1.72)*snap:-.03*jolt
     if(name==='right')p.ry=done?(ash?1.78:1.95)*snap:.03*jolt
     if(name==='lock'){
       if(done){const f=cap(t/.42);p.x=.13*f;p.y=-.8*f*f;p.z=.24*f;p.rx=-1.5*f;p.ry=.8*f}
       else p.rz=jolt*.35*sin(time*43)
     }
   }
   return p
 }
 /** Write whatever has moved or changed colour since the last time. */
 private set(site:Site,b:Battle,time:number,send:boolean){
   const {s,kit}=site,working=b.raiding===s&&s.state!=='done'
   const jolt=working?Math.exp(-fract(time*2.3)*9):0,cy=cos(s.yaw),sy=sin(s.yaw)
   // The span fell and took it along.
   const lost=b.field.broken&&Math.abs(s.x-13)<5.4&&s.z>-5.4&&s.z<3.3&&s.y>6
   for(let e=0;e<kit.parts.length;e++){
     const part=kit.parts[e],last=site.last[e]
     const q=this.stand(site,part.name,b,time),k=lost?0:q.k
     // A blow shakes the goods and the hinges. Posts and plinths stand.
     const loose=jolt>0&&!FIRM.has(part.name),lean=loose?jolt*.012*sin(time*53):0,nudge=loose?jolt*.007*sin(time*47):0
     const pose=[q.x+nudge,q.y,q.z,q.rx,q.ry,q.rz+lean,k],dye=[q.r,q.g,q.b,q.glow]
     let moved=!last.pose,dyed=!last.pose
     if(!moved)for(let i=0;i<7;i++)if(Math.abs(pose[i]-last.pose![i])>.0004){moved=!!(k||last.pose![6]);break}
     if(!dyed)for(let i=0;i<4;i++)if(Math.abs(dye[i]-last.dye![i])>.006){dyed=true;break}
     if(!moved&&!dyed)continue
     if(moved)last.pose=pose
     if(dyed)last.dye=dye
     const cx=cos(q.rx),sx=sin(q.rx),cz=cos(pose[5]),sz=sin(pose[5]),c2=cos(q.ry),s2=sin(q.ry)
     // Rz * Rx * Ry, then the bearing of the whole site.
     const m00=cz*c2-sz*sx*s2,m01=-sz*cx,m02=cz*s2+sz*sx*c2
     const m10=sz*c2+cz*sx*s2,m11=cz*cx,m12=sz*s2-cz*sx*c2
     const m20=-cx*s2,m21=sx,m22=cx*c2
     const a00=cy*m00+sy*m20,a01=cy*m01+sy*m21,a02=cy*m02+sy*m22
     const a20=-sy*m00+cy*m20,a21=-sy*m01+cy*m21,a22=-sy*m02+cy*m22
     const ox=part.pivot[0]+pose[0],oy=part.pivot[1]+q.y-site.sink+s.y,oz=part.pivot[2]+q.z
     const tx=cy*ox+sy*oz,tz=-sy*ox+cy*oz,{gx,gz}=site,X=s.x,Z=s.z
     for(let d=0;d<part.bits.length;d++){
       const bit=part.bits[d],f=this.batches.get(bit.surface)!,start=last.from[d],n=bit.p.length/3
       const {p,n:nn,c}=f,{p:from,n:normal,c:tint}=bit
       if(moved){
         for(let i=0,o=start*3;i<n*3;i+=3,o+=3){
           const x=from[i]*k,y=from[i+1]*k,z=from[i+2]*k,u=normal[i],w=normal[i+1],v=normal[i+2]
           const px=a00*x+a01*y+a02*z+tx,pz=a20*x+a21*y+a22*z+tz
           p[o]=X+px;p[o+1]=m10*x+m11*y+m12*z+oy+gx*px+gz*pz;p[o+2]=Z+pz
           nn[o]=a00*u+a01*w+a02*v;nn[o+1]=m10*u+m11*w+m12*v;nn[o+2]=a20*u+a21*w+a22*v
         }
         if(send){
           f.mesh.getVertexBuffer(VertexBuffer.PositionKind)!.updateDirectly(p.subarray(start*3,(start+n)*3),start*3)
           f.mesh.getVertexBuffer(VertexBuffer.NormalKind)!.updateDirectly(nn.subarray(start*3,(start+n)*3),start*3)
         }
       }
       if(dyed){
         const {r,g,b:blue,glow}=q
         for(let i=0,o=start*4;i<n*4;i+=4,o+=4){c[o]=tint[i]*r;c[o+1]=tint[i+1]*g;c[o+2]=tint[i+2]*blue;c[o+3]=glow>0?1.1+glow:tint[i+3]}
         if(send)f.mesh.getVertexBuffer('tint')!.updateDirectly(c.subarray(start*4,(start+n)*4),start*4)
       }
     }
   }
 }
 update(w:Weather,b:Battle,time:number,dir:Vector3,eye:Vector3,menu:boolean){
   const sign=b.spoils.length+b.spoils.map(s=>s.kind+s.x).join()
   if(b.spoils!==this.list||sign!==this.sign){this.list=b.spoils;this.sign=sign;this.lay(b)}
   for(const site of this.sites){
     const {s}=site,age=s.state==='done'?time-s.at:0,range=Math.hypot(s.x-eye.x,s.z-eye.z)
     const working=b.raiding===s&&s.state!=='done'
     // Settled goods cost nothing. Something in motion is written again, and
     // a slow burn only a few times a second once the first rush is over.
     const burning=s.state==='done'&&s.by==='ash'&&age<38
     const beat=working||age>0&&age<2.4?Math.floor(time*70):burning?Math.floor(time*(age<9?10:4)):s.state==='ready'&&range<16?Math.floor(time*30):0
     const stamp=s.state+(s.by??'')+(b.field.broken?1:0)+beat+(working?'':s.work.toFixed(2))
     if(stamp!==site.stamp&&(range<70||site.fresh)){site.stamp=stamp;site.fresh=false;this.set(site,b,time,true)}
     if(!menu&&w.army.inView(s.x,s.y+1.3,s.z,3.4)&&!(b.field.broken&&Math.abs(s.x-13)<5.4&&s.z>-5.4&&s.z<3.3&&s.y>6))this.life(site,w,b,time,dir,eye,range,working)
     else if(site.kit.tall>3&&!menu)this.cloth(site,w,b,time,eye)
   }
 }
 private place(site:Site,x:number,y:number,z:number){
   const {s}=site,c=cos(s.yaw),n=sin(s.yaw),px=c*x+n*z,pz=-n*x+c*z
   return {x:s.x+px,y:s.y+y-site.sink+site.gx*px+site.gz*pz,z:s.z+pz}
 }
 private cloth(site:Site,w:Weather,b:Battle,time:number,eye:Vector3){
   const {s}=site
   if(s.kind!=='banner'||!w.army.inView(s.x,s.y+3,s.z,3))return
   const done=s.state==='done',ash=done&&(s.by??b.m.side)==='ash',ward=done&&!ash,t=time-s.at
   if(ash&&t>1.5)return
   const working=b.raiding===s&&!done,k=ash?1-smooth(t/1.4):1
   const m=this.stand(site,'mast',b,time),tip=2.42
   const top=this.place(site,m.x-sin(m.rz)*tip,.75+m.y+tip*cos(m.rz),-.27+m.z)
   const near=smooth((Math.hypot(top.x-eye.x,top.z-eye.z)-.7)/.9)
   w.cloth.add(top.x,top.y,top.z,(ward?1.5:1.24)*near,(ward?2.05:1.62)*k+.05,false,-s.yaw+(working?.12*sin(time*7):0),s.id*1.7+s.x)
 }
 /** Light, fire and rain about a site. Drawn in the shared particle batches. */
 private life(site:Site,w:Weather,b:Battle,time:number,dir:Vector3,eye:Vector3,range:number,working:boolean){
   const {s}=site,near=range<34
   const done=s.state==='done',by=s.by??b.m.side,t=done?time-s.at:0
   this.cloth(site,w,b,time,eye)
   if(near)w.smoke.add(s.x,s.y+.03,s.z,1.05,site.gx*1.05,0,0,site.gz*1.05,1.05,0,s.id,[.002,.003,.004,.62])
   const lamp=this.place(site,...site.kit.lamp),i=s.id*7.3
   if(s.state==='ready'){
     // One warm lantern, a slow glint and a few drifting motes. The halo
     // grows a little with distance so it carries through the rain.
     const far=smooth((range-5)/38),fl=.94+.07*sin(time*11+i)+.04*sin(time*27)
     const r=.3+far*.92
     // Paler than any brazier, so it still reads as a lamp across the court.
     w.card(w.fire,lamp.x,lamp.y,lamp.z,r*1.25,r*1.25,0,0,[1.42,.6+.3*far,.16+.3*far,.5*fl])
     w.card(w.fire,lamp.x,lamp.y,lamp.z,.055+far*.1,.085+far*.13,0,0,[5.4,2.7+1.3*far,.95+1.1*far,.9*fl])
     const g=Math.max(0,sin(time*1.55+i))**(12-6*far)*(1+.7*far)
     if(g>.02&&!working){
       w.card(w.fire,lamp.x,lamp.y,lamp.z,r*.06,r*1.7*g,3,0,[3.4,2.7,1.7,.66*Math.min(1,g)]);w.card(w.fire,lamp.x,lamp.y,lamp.z,r*1.5*g,r*.045,3,0,[3.4,2.6,1.6,.6*Math.min(1,g)])
     }
     if(near)for(let j=0;j<6;j++){
       const u=fract(time*.21+j/6+hash(j+i)),a=j*2.4+time*.35,q=.42+.3*hash(j+4)
       w.card(w.fire,s.x+sin(a)*q,s.y+.3+u*1.7,s.z+cos(a)*q,.011,.017,0,0,[3.6,2,.62,sin(u*Math.PI)*.8])
     }
     w.lamp(lamp.x,lamp.y,lamp.z,15*fl)
   }
   if(s.kind==='banner'&&range<26&&!(done&&by==='ash')&&(s.state!=='waiting'))for(const [x,z,h] of CANDLES){
     const p=this.place(site,x,.375+h,z),f=.9+.2*sin(time*13+x*40)
     w.card(w.fire,p.x,p.y,p.z,.017,.036*f,1,x*3+.2,[4.2,2.1,.6,.95]);w.card(w.fire,p.x,p.y,p.z,.1,.1,0,0,[1.6,.7,.2,.36*f])
   }
   if(working)this.toil(site,w,b,time,dir)
   if(done&&t<1.1)this.burst(site,w,time,t,dir,by==='ash')
   const fire=blazeAt(s,time)
   if(fire>.01)this.burn(site,w,time,fire,t,near)
   else if(done&&by==='ash'&&t>30&&t<150&&s.kind!=='chest'&&s.kind!=='cage'){
     // Cold char, one thread of smoke and the last few coals.
     const fade=1-smooth((t-90)/60)
     for(let j=0;j<4;j++){const u=fract(time*.11+j/4);w.card(w.smoke,s.x-u*1.1,s.y+.5+u*2.9,s.z,.22+u*.6,.4+u*.6,2,j+i,[.13,.12,.12,.34*(1-u)*smooth(u*6)*fade])}
     if(near)for(let j=0;j<7;j++)w.card(w.fire,s.x+(hash(j+i)-.5)*1.1,s.y+.06+.3*hash(j*3+i),s.z+(hash(j*5+i)-.5)*.9,.035,.026,0,0,[3.6,.75,.08,(.35+.3*sin(time*2+j*2))*fade])
   }
 }
 /** Blows on a lock, a torch at the straw, hands on a halyard. */
 private toil(site:Site,w:Weather,b:Battle,time:number,dir:Vector3){
   const {s}=site,beat=time*2.3,u=fract(beat),n=Math.floor(beat),ash=b.m.side==='ash',k=s.work
   const hit=this.place(site,...(s.kind==='chest'?[0,.5,.38]:s.kind==='cage'?[0,.84,.64]:s.kind==='banner'?[0,1.0,-.2]:s.kind==='arrows'?[.2,.6,.0]:[-.1,.6,.1]) as V)
   const metal=s.kind==='chest'||s.kind==='cage'
   if(ash||metal){
     const f=1-u
     if(metal&&u<.4)w.card(w.fire,hit.x,hit.y,hit.z,.24,.24,0,0,[3,1.6,.6,(1-u/.4)*.8])
     for(let j=0;j<(metal?13:6);j++){
       const a=j*2.4+n,v=.7+2.1*hash(j+n*3),d=u*.434*v,y=u*.434*(1.1+1.9*hash(j+n))-4.9*(u*.434)**2
       const p={x:hit.x+sin(a)*d,y:hit.y+y,z:hit.z+cos(a)*d}
       if(j%3===2)w.smoke.add(p.x,p.y,p.z,.03*cos(a+u*9),.01,.03*sin(a+u*9),0,.011,.006,4,0,[.19,.12,.07,f])
       else w.fire.line(p,{x:p.x-sin(a)*.07,y:p.y-.03+.08*u,z:p.z-cos(a)*.07},.015,[5.2,2.3,.55,f*f],dir,11)
     }
   }
   if(ash&&!metal){
     // The fire takes hold with the work, so the player can judge it by eye.
     const spots:V[]=s.kind==='arrows'?[[-.35,.25,-.2],[.45,.62,.36],[.1,.5,-.25]]:s.kind==='stores'?[[.2,.2,.45],[-.35,.55,-.1],[-.4,.35,.45]]:[[.0,.55,-.1],[.1,1.5,-.2],[-.05,2.3,-.25]]
     spots.forEach((v,j)=>{const q=smooth(k*3.2-j*.9);if(q>.02){const p=this.place(site,...v);w.heat(p.x,p.y+.1,p.z,.55*q,time+j)}})
     w.lamp(hit.x,hit.y+.5,hit.z,8+26*k)
     for(let j=0;j<Math.round(5+20*k);j++){
       const v=fract(time*(.5+hash(j)*.5)+hash(j+3)),a=j*2.4,q=.15+.42*hash(j+8)
       w.card(w.fire,s.x+sin(a+v*2)*q-v*.4,s.y+.35+v*2.2,s.z+cos(a+v*2)*q,.012,.021,0,0,[5.6,1.5,.15,(1-v)*.95])
     }
   }else if(!ash&&!metal)for(let j=0;j<Math.round(3+9*k);j++){
     const v=fract(time*.55+hash(j+3)),a=j*2.4
     w.card(w.fire,s.x+sin(a+v)*.6,s.y+.3+v*2.1,s.z+cos(a+v)*.6,.012,.02,0,0,[3.4,2.6,1.1,sin(v*Math.PI)*.8])
   }
 }
 private burst(site:Site,w:Weather,time:number,t:number,dir:Vector3,ash:boolean){
   const {s}=site,k=1-t/1.1,low=s.kind==='banner'
   const from=this.place(site,0,s.kind==='cage'?.9:.5,.3)
   for(let j=0;j<12;j++){
     const a=j*TAU/12+s.id,q=.3+(1-Math.exp(-t*3))*(.7+.5*hash(j))
     w.card(w.smoke,s.x+sin(a)*q,s.y+.14+t*.3,s.z+cos(a)*q,.3+t*.4,.17+t*.3,2,j,[.24,.21,.17,k*(low&&!ash?.2:.5)])
   }
   if(t<.8)for(let j=0;j<26;j++){
     const a=j*2.4,v=1+3*hash(j),y=t*(1.7+2.6*hash(j+5))-4.9*t*t
     const p={x:from.x+sin(a)*v*t,y:from.y+y,z:from.z+cos(a)*v*t}
     if(p.y<s.y)continue
     if(j%2&&ash)w.smoke.add(p.x,p.y,p.z,.045*cos(a+t*14),.02,.045*sin(a+t*14),0,.013,.009,4,0,[.2,.13,.075,1-t/.8])
     else w.fire.line(p,{x:p.x-sin(a)*.09,y:p.y-.04+.12*t,z:p.z-cos(a)*.09},.018,ash?[5.2,1.9,.35,1-t/.8]:[3.4,2.6,1.2,1-t/.8],dir,11)
   }
   w.card(w.fire,from.x,from.y+.2,from.z,.95,.95,0,0,ash?[2.4,.9,.2,Math.exp(-t*6)*.8]:[2,1.5,.7,Math.exp(-t*5)*.6])
 }
 private burn(site:Site,w:Weather,time:number,fire:number,t:number,near:boolean){
   const {s}=site
   const spots:[number,number,number,number][]=s.kind==='arrows'?[[-.35,.42,-.28,1],[.12,.55,-.26,1.12],[.47,.6,.34,.95],[.02,.42,.5,.72],[-.42,.12,.38,.6]]:
     s.kind==='stores'?[[-.4,.75,-.16,1.15],[.1,.72,-.18,1.1],[-.42,.4,.44,.8],[.3,.34,.5,.75],[.05,1.45,-.58,.7]]:
     [[.12,.2,.5,.95],[-.25,.15,.45,.7],[.12,.95,.0,.62],[-.1,1.65,-.1,.5]]
   spots.forEach(([x,y,z,k],j)=>{
     const grow=Math.max(j<3?.45:0,smooth(t*.7-j*.5))*fire*(.9+.12*sin(time*5+j*2))
     if(grow<.03)return
     const p=this.place(site,x,y,z);w.heat(p.x,p.y,p.z,k*(.35+.75*grow),time+j*.7,j>2||!near&&j>0)
   })
   if(!near&&fire<.05)return
   for(let j=0;j<6;j++){
     const u=fract(time*.17+j/6)
     w.card(w.smoke,s.x-u*u*2.6,s.y+1.3+u*5.4,s.z+.3*sin(j*3),.42+u*1.25,.6+u*1.2,2,j+s.id*.3,[.06+.03*u,.052+.035*u,.05+.04*u,.52*(1-u)*smooth(u*5)*fire])
   }
   for(let j=0;j<12;j++){
     const u=fract(time*(.32+.2*hash(j))+hash(j+2)),a=j*2.4+u*3
     w.card(w.fire,s.x+sin(a)*(.25+u*.5)-u*u*1.3,s.y+.7+u*3.9,s.z+cos(a)*(.25+u*.4),.014,.026,0,0,[5.6,1.6,.16,(1-u)*fire])
   }
   w.lamp(s.x,s.y+1.25,s.z,(46+6*sin(time*12+s.id))*fire)
 }
}
