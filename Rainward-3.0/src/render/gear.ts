import type {Mesh} from '@babylonjs/core/Meshes/mesh'
import {Stonework,mul,paint,type V,type Dye} from './masonry'
import {TAU,cap,dist,smooth} from '../sim/core'
import type {Battle} from '../sim/battle'
import type {Light} from './light'
import {KEEP} from '../sim/field'
import {bannerSight} from './clearance'

const brass=paint(1.79,1.19,.63),rim=paint(2.09,1.61,.94,.96)
const bronze=paint(1.39,.82,.47),oak=paint(.75,.66,.62),iron=paint(.53,.59,.69)
const ink=paint(.13,.092,.065),blue=paint(.22,.95,1.26)
type Point={x:number;y:number;z:number}
function show(meshes:Mesh[],on:boolean,x=0,y=0,z=0){
 for(const m of meshes){
   if(m.isEnabled()!==on)m.setEnabled(on)
   if(on)m.position.set(x,y,z)
 }
}

/** A tapered horn, hollow from the rolled lip down to the narrow bore.
 * The spine bends upward towards the gate. Every ring shares that tangent. */
function bronzeHorn(light:Light){
 const s=new Stonework(light,'Bronze horn')
 const cx=KEEP.x-1.97,cz=KEEP.z-1.12,base=8
 const centre=(t:number):V=>[cx,base+1.48-.23*Math.sin(t*Math.PI)+.78*t*t,cz+3.88*t-1.84]
 const radius=(t:number)=>.102+.23*t+.63*t**4
 const ring=(t:number,r:number,j:number):V=>{
   const a=j*TAU/28,[x,y,z]=centre(t)
   const angle=Math.atan2(-.23*Math.PI*Math.cos(t*Math.PI)+1.56*t,3.88)
   return [x+r*Math.cos(a),y+r*Math.sin(a)*Math.cos(angle),z-r*Math.sin(a)*Math.sin(angle)]
 }
 const sleeve=(t0:number,t1:number,r0:number,r1:number,dye:Dye,inside=false)=>{
   for(let j=0;j<28;j++){
     const a=ring(t0,r0,j),b=ring(t0,r0,j+1),c=ring(t1,r1,j+1),d=ring(t1,r1,j)
     const tint=mul(dye,.94+.083*Math.sin(2.6*j+43*t0)+(j%7===0?.081:0))
     if(inside)s.face('iron',b,a,d,c,tint)
     else s.face('iron',a,b,c,d,tint)
   }
 }
 for(let i=0;i<22;i++){
   const a=i/22,b=(i+1)/22
   sleeve(a,b,radius(a),radius(b),i%4===2?bronze:brass)
   sleeve(a,b,radius(a)-.044,radius(b)-.044,mul(bronze,.16+.65*a**3),true)
 }
 for(const f of [.016,.11,.29,.32,.54,.57,.71,.81,.855,.953]){
   sleeve(f-.008,f,radius(f-.008),radius(f)+.031,rim)
   sleeve(f,f+.014,radius(f)+.031,radius(f+.014)+.033,rim)
   sleeve(f+.014,f+.021,radius(f+.014)+.033,radius(f+.021),brass)
 }
 sleeve(.975,1,radius(.975),1.03,brass)
 sleeve(1,1.025,1.03,1.012,rim)
 sleeve(1.025,1.036,1.012,.908,rim)
 sleeve(1,1.036,radius(1)-.044,.908,bronze,true)
 for(let j=0;j<14;j++){
   const k=2*j
   s.beam('iron',ring(.583,radius(.583),k),ring(.79,radius(.79),k),.027,.031,brass)
   s.beam('iron',ring(.835,radius(.835)+.015,k),ring(.953,radius(.953),k),.043,.044,rim)
 }
 s.block(cx,base+.112,cz,1.58,.22,4.64,paint(1.04),143,.057)
 for(const k of [-1,1]){
   for(let j=0;j<8;j++){
     const z=cz+2.07-j*.586
     const h=.077
     s.pole('iron',[cx+k*.671,base+.237,z],[cx+k*.675,base+.257,z],h,bronze,7,.061)
   }
 }
 s.box('iron',cx,base+.24,cz,1.27,.066,4.29,brass)
 for(const t of [.21,.72]){
   const [,y,z]=centre(t)
   for(const sign of [-1,1]){
     s.beam('oak',[cx+sign*.52,base+.25,z],[cx+sign*.13,y-.08,z],.198,.19,oak)
     s.box('iron',cx+sign*.5,base+.39,z,.225,.203,.26,rim)
   }
   s.box('oak',cx,y-radius(t)-.084,z,1.17,.18,.24)
   for(const sign of [-1,1])s.box('iron',cx+.528*sign,y-radius(t)-.082,z,.19,.2,.26,brass)
 }
 light.clearance.add('Bronze horn',cx,base+1.32,cz,1.42,2.56,4,0)
 s.pole('oak',[cx+.66,base+.24,cz+1.89],[cx+.66,base+1.44,cz+1.89],.064,oak,8)
 s.cylinder('iron',cx+.66,base+1.32,cz+1.89,.09,.169,.221,8,iron)
 light.torch(cx+.66,base+1.66,cz+1.89,6.7,'torch')
 s.build()
}
function standard(light:Light){
 const s=new Stonework(light,'Field gear')
 s.cylinder('oak',0,0,0,.062,.042,3.5,8,oak)
 for(let i=0;i<5;i++)s.cylinder('iron',0,.27+i*.61,0,.077,.074,.087,8,i%2?brass:iron)
 s.box('iron',.49,3.31,0,1.23,.054,.055,brass)
 for(const x of [-.13,1.12])s.cylinder('iron',x,3.28,0,.069,.037,.1,8,rim)
 s.cylinder('iron',0,3.42,0,.061,.154,.16,8,brass)
 s.cylinder('iron',0,3.58,0,.154,.007,.31,8,rim)
 for(const h of [3.23,2.38,1.94])s.cylinder('iron',0,h,0,.077,.078,.059,8,rim)
 return s.build()
}
function stores(light:Light){
 const s=new Stonework(light,'Field gear')
 for(let i=0;i<3;i++){
   const x=i%2*.72,z=Math.floor(i/2)*.67
   s.cylinder('oak',x,0,z,.316,.354,.47,10,oak)
   s.cylinder('oak',x,.47,z,.354,.316,.48,10,oak)
   s.cylinder('iron',x,.94,z,.298,.298,.03,10,ink)
   for(const h of [.12,.44,.83])s.cylinder('iron',x,h,z,.359,.36,.072,10,h===.44?brass:iron)
   s.cylinder('iron',x,.96,z,.079,.059,.115,8,bronze)
 }
 return s.build()
}
function grate(light:Light){
 const s=new Stonework(light,'Tide gate',true)
 for(let j=0;j<15;j++){
   const x=25.03+.47*j
   s.box('iron',x,11.75,-.38,.127,6.93,.18,iron)
   s.cylinder('iron',x,7.97,-.38,.006,.137,.53,6,brass)
   s.box('iron',x,9.63,-.25,.238,.24,.13,j%2?brass:bronze,Math.PI/6)
 }
 for(let h=9;h<15.1;h+=.83)s.box('iron',28.34,h,-.38,6.94,.11,.203,h>11?iron:brass)
 return s.build()
}
export class FieldGear {
 standard:Mesh[];stores:Mesh[];grate:Mesh[]
 grateY=8;visibility=1;anchor:Point|null=null;cache:Point|null=null;side=false
 constructor(light:Light){
   bronzeHorn(light)
   this.standard=standard(light);this.stores=stores(light);this.grate=grate(light)
 }
 update(b:Battle,dt:number,eye:Point,dir:Point){
   const d=b.d,o=d.order,p=b.player
   this.grateY=cap(this.grateY+(d.barred?-1:1)*dt*7.4,0,8)
   show(this.grate,true,0,this.grateY,0)
   this.anchor=this.cache=null
   if(o?.task==='cache'){
     const pt={x:o.x+.33,z:o.z-.24,y:b.field.height(o.x+.33,o.z-.24)}
     this.cache=pt
   }
   if(o&&['post','rally','colours','counter','escort','ride','rescue'].includes(o.task)){
     if(d.carried){
       this.anchor={x:p.x-.32*Math.cos(p.yaw),z:p.z+.32*Math.sin(p.yaw),y:p.y+.13}
     }else{
       const q=b.field.nearest(o.x+.79,o.z-.44,b.field.height(o.x,o.z))
       this.anchor={...q,y:b.field.height(q.x,q.z)}
     }
     // Ione's standard belongs to Rohan, even when stolen or dropped.
     // Other posts change their colours as the sides fight over control.
     this.side=o.task==='colours'?false:d.used?!b.ward:d.ash>d.ward+.07
   }
   if(o?.route&&d.carrier?.alive){
     const c=d.carrier
     this.anchor={x:c.x-.32,z:c.z,y:c.y+(c.mounted?.86:0)}
     this.side=c.side==='ash'
   }
   if(this.anchor){
     const {x,y,z}=this.anchor
     const dx=x-eye.x,dy=y+2.46-eye.y,dz=z-eye.z
     const t=cap(dx*dir.x+dy*dir.y+dz*dir.z,0,12.72)
     const r=Math.hypot(dx-dir.x*t,dy-dir.y*t,dz-dir.z*t)
     const preserve=smooth((r-.61)/.64)
     const clear=d.carried?.45+.55*preserve:Math.min(preserve,bannerSight(this.anchor,eye,p,p.mounted))
     this.visibility=clear*smooth((Math.hypot(dx,dz)-.83)/.74)
     show(this.standard,this.visibility>.01,x,y,z)
     for(const mesh of this.standard)mesh.scaling.set(this.visibility,1,this.visibility)
   }else show(this.standard,false)
   if(this.cache)show(this.stores,true,this.cache.x,this.cache.y,this.cache.z)
   else show(this.stores,false)
 }
}

