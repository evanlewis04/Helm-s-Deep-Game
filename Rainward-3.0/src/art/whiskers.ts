import {lock} from './fibre'
import {type Forge,type V,type C,tint,color} from './mesh'
import {type Theme,HAIR} from './livery'
import {patch} from './trim'
const {sin,cos,abs,PI}=Math
type Face=(x:number,y:number,d?:number)=>V

/** A shallow undercoat follows the jaw, with small curling fans on top.
 * Individual hairs terminate off the jaw line and have a broken contour. */
export function whiskers(g:Forge,t:Theme,f:Face){
 const {ranger,heavy,hair}=t
 const base=heavy?color(0x9b4b2a,HAIR):hair
 const blend=(q:number):C=>tint(base,.94+.26*sin(5.81*q)+.12*cos(3.16*q))
 for(const s of [-1,1]){
   // The muzzle sprouts in two directions. Keep the corners over the lip
   // and part lightly in the middle to leave some of the philtrum visible.
   const moustache=(u:number,v:number,d=0):V=>{
     const x=(heavy?.0006+.057*u:.0009+.034*u)*s
     const a=heavy?.033:.022
     const y=.0771+.0075*v-a*u**2.27+.00145*sin(6*u+s)-.0039*u*(1-v)
     const p=f(x,y,.0028+.0036*sin(PI*v)+.0022*u)
     if(heavy)p[2]=.132+.009*sin(3.97*u)+.003*cos(v*3)-.004*u*u
     p[2]+=d
     return p
   }
   patch(g,16,4,moustache,(u,v)=>tint(blend(u*11),.821+.34*v),s<0)
   for(let i=0;i<(heavy?34:23);i++){
     const k=i/(heavy?34:23),a=47.86*i+8*s,swirl=sin(a)
     const u=k*.92,z=.0064+.002*sin(a*8)
     const p=moustache(u,.857+.114*swirl,.0003)
     const m=moustache(u+.078,.763+.16*cos(a),z*.63)
     const q=moustache(u+.154,.306+.17*sin(a*2.7),z*.91)
     const b=moustache(u+.206+.031*swirl,-.031-.217*sin(a*5.11),z*.82)
     b[1]-=.0017+.004*k
     lock(g,[p,m,q,b],[.00025,.00186,.00146,.00006],tint(blend(a),heavy?1.42:1.48),.64,3,[0,1,0])
   }
   if(heavy)continue
   for(let i=0;i<(ranger?47:18);i++){
     const a=3.47*i+s*3.12,h=sin(17*a),q=i/(ranger?47:18)
     const x=s*(.003+.059*q),z=.119-.029*q*q-.026*q**6
     const y=.058+.031*q**2+.0034*h
     const end=ranger?-.014+.034*q*q+.006*sin(a)+.00411*h:.014+.018*q*q
     const root=f(x,y,.0015)
     const path:V[]=[root,[x+.003*h,y-.009,z+.0015*cos(a)],
      [x-.0025*h,y-.022,z+.0025+.002*sin(2*a)],
      [.9*x+.0042*cos(a),.022+.021*q*q+.005*h,z+.007+.0025*cos(a*8)],
      [.77*x+.003*h,end+.007,z+.007*cos(a)],[.744*x+.004*cos(1.4*a),end,z-.0031+.0041*h]]
     const size=.00378+.00167*cos(a+.7)
     if(i%2===1){
       for(const p of path)p[2]+=.005
     }
     lock(g,path,[.0003,size*.44,size*.79,size,size*.64,.00004],tint(blend(a),1.32+.19*h),.5,3)
   }
   if(!ranger)continue
   // Short stubble softens the line between the bound sideburn and jaw.
   for(let i=0;i<87;i++){
     const a=i*4.923+s*2.23,q=.5+.5*sin(17*a),x=(.025+.038*q)*s
     const y=.057+.032*q**2+.0077*cos(a)
     const r=.00075+.00042*cos(a*7)
     const root=f(x,y,.0017)
     const point=f(x-.0017*s+.001*sin(a),y-.0041-.002*q,.00236)
     const tawny=tint(hair,1.46+.42*sin(i))
     g.tri([root[0]-r,root[1],root[2]],point,[root[0]+r,root[1]+.00032,root[2]],tawny)
   }
 }
}
