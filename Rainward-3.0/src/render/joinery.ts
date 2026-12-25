import {TAU,cap,mix,smooth} from '../sim/core'
import type {Surface} from './light'
import {Stonework,mul,paint,type Dye,type V} from './masonry'

const {sin,cos}=Math
export const fract=(x:number)=>x-Math.floor(x)
export const hash=(x:number)=>fract(sin(x*762.33+3.6)*9124.253)
export const timber=paint(1.12,.95,.78),aged=paint(.78,.69,.6),dark=paint(.4,.34,.3,.8),pit=paint(.1,.08,.07,.5)
export const iron=paint(.72,.76,.79),rim=paint(.86,.9,.92),brass=paint(1.74,1.18,.6),silver=paint(2,2.05,2.1),gold=paint(2.1,1.34,.5)
export const leather=paint(.62,.4,.27),rope=paint(1.35,1.12,.8),shaft=paint(1.5,1.24,.92),straw=paint(1.95,1.5,.72)
export const grain=paint(3.1,1.95,.62),burlap=paint(2.05,1.6,1.08),linen=paint(2.3,2.12,1.75),green=paint(.2,.62,.42),wax=paint(2.5,2.25,1.7,1.05)
export const pane=paint(1.5,.62,.2)

/** Small pieces are cut from the middle of one plank of the oak sheet, with
 * the grain along the piece. The wall mapping laid seams across every board. */
export class Joinery extends Stonework {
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

/** Turned wood, staves and vessels. Each stave takes its own dye. */
export function lathe(s:Joinery,mat:Surface,x:number,y:number,z:number,ring:[number,number][],n:number,dye:(i:number)=>Dye,close=true,whole=false){
 const at=(i:number,[r,h]:[number,number]):V=>[x+sin(i*TAU/n)*r,y+h,z+cos(i*TAU/n)*r]
 for(let i=0;i<n;i++){
   const c=dye(i)
   if(!whole||!i)s.next()
   for(let k=1;k<ring.length;k++)s.face(mat,at(i,ring[k-1]),at(i+1,ring[k-1]),at(i+1,ring[k]),at(i,ring[k]),c)
   if(close){const top=ring[ring.length-1];s.face(mat,at(i,top),at(i+1,top),[x,y+top[1],z],null,mul(c,.8))}
 }
}
export function barrel(s:Joinery,x:number,z:number,r:number,h:number,seed:number,lid=false){
 lathe(s,'oak',x,-.02,z,[[r*.87,0],[r*.97,h*.27],[r,h*.52],[r*.96,h*.77],[r*.86,h]],13,i=>mul(aged,.8+.45*hash(i+seed)),lid)
 if(!lid)lathe(s,'oak',x,-.02,z,[[r*.8,h],[r*.8,h*.7]],13,()=>dark)
 for(const [t,k] of [[.09,.93],[.32,1.01],[.7,1],[.92,.92]])lathe(s,'iron',x,-.02+h*t,z,[[r*k,0],[r*k+.006,.018],[r*k,.038]],13,()=>iron,false)
}
/** One soft closed form: a sack, a loaf, a ham, a heap of grain. */
export function lump(s:Joinery,mat:Surface,x:number,y:number,z:number,rx:number,h:number,rz:number,dye:Dye,seed:number,neck=0,sag=.5){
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
export function arrow(s:Joinery,a:V,b:V,seed:number){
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
export function laid(s:Joinery,a:V,b:V,seed:number){
 s.pole('oak',a,b,.007,mul(shaft,.75+.4*hash(seed)),3)
 const v:V=[mix(b[0],a[0],.17),mix(b[1],a[1],.17),mix(b[2],a[2],.17)],c=paint(2.3,2.2,1.95)
 s.face('oak',[v[0],v[1]-.018,v[2]],[b[0],b[1]-.018,b[2]],[b[0],b[1]+.022,b[2]],[v[0],v[1]+.022,v[2]],c)
}
export function coin(s:Joinery,x:number,y:number,z:number,r:number,dye:Dye,tx=0,tz=0){
 const p=(i:number,h:number):V=>[x+sin(i*TAU/6)*r,y+h+sin(i*TAU/6)*r*tx+cos(i*TAU/6)*r*tz,z+cos(i*TAU/6)*r]
 s.face('iron',p(0,0),p(1,0),p(2,0),p(3,0),dye);s.face('iron',p(3,0),p(4,0),p(5,0),p(0,0),dye)
 for(let i=0;i<6;i++)s.face('iron',p(i,-.007),p(i+1,-.007),p(i+1,0),p(i,0),mul(dye,.6))
}
export function cup(s:Joinery,x:number,y:number,z:number,k:number,dye:Dye){
 lathe(s,'iron',x,y,z,[[.045*k,0],[.04*k,.012*k],[.012*k,.03*k],[.011*k,.07*k],[.034*k,.092*k],[.05*k,.13*k],[.053*k,.175*k]],9,i=>mul(dye,.85+.3*(i%3===0?1:.4)),false)
 lathe(s,'iron',x,y,z,[[.048*k,.175*k],[.03*k,.11*k]],9,()=>mul(dye,.3))
}
export function ringlet(s:Joinery,x:number,y:number,z:number,r:number,w:number,dye:Dye,along:'x'|'z'){
 const p=(i:number):V=>along==='x'?[x+sin(i*TAU/8)*r,y+cos(i*TAU/8)*r,z]:[x,y+cos(i*TAU/8)*r,z+sin(i*TAU/8)*r]
 for(let i=0;i<8;i++)s.beam('iron',p(i),p(i+1),w,w,dye)
}
export const stud=(s:Joinery,x:number,y:number,z:number,k=.022)=>s.box('iron',x,y,z,k,k,k*.8,rim,0)
/** Boards of slightly different age, with real gaps between them. */
export function boards(s:Joinery,x0:number,x1:number,y0:number,y1:number,z:number,n:number,thick:number,dye:Dye,seed:number,flat=false){
 for(let i=0;i<n;i++){
   const c=mul(dye,.78+.42*hash(i*3+seed)),k=(x1-x0)/n
   if(flat)s.box('oak',x0+k*(i+.5),z,(y0+y1)/2,k-.008,thick,y1-y0,c)
   else s.box('oak',(x0+x1)/2,y0+(y1-y0)/n*(i+.5),z,x1-x0,(y1-y0)/n-.007,thick,c)
 }
}
