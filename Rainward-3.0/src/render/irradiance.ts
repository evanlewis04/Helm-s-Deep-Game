import type {Clearance} from './clearance'
import type {Torch} from './light'
import {cap} from '../sim/core'
import {shutIn} from '../sim/quarters'

// A 1 m volume over both courts, the wall and the causeway. RG = sky
// visibility and warm bounce while intact, BA = the same after the breach.
// Baking both fields once avoids reading geometry back during the blast.
// Each layer is a row of XZ samples, packed into one filterable 2D texture.
export const nx=128, nz=96, ny=20, ox=64, oz=54
const layer=nx*nz
const size=layer*ny
const index=(x:number,y:number,z:number)=>x+z*nx+y*layer
export function bakeLightField(solids:Clearance, torches:Torch[]){
 const texels=new Uint8Array(size*4)
 const occupied=new Uint8Array(size), warmth=new Float32Array(size)
 // Reuse the camera's masonry hulls without the clearance margin.
 const seen=new Set([...solids.bins.values()].flat())
 for(let state=0;state<2;state++){
   occupied.fill(0);warmth.fill(0)
   for(const b of seen){
     if(b.state&&b.state!==1+state)continue
     const a=b.a-.2,d=b.b-.2
     const w=Math.abs(b.cs)*a+Math.abs(b.sn)*d
     const h=Math.abs(b.cs)*d+Math.abs(b.sn)*a
     const x0=Math.max(0,Math.ceil(b.x+ox-w-.5)),x1=Math.min(nx-1,Math.floor(b.x+ox+w-.5))
     const z0=Math.max(0,Math.ceil(b.z+oz-h-.5)),z1=Math.min(nz-1,Math.floor(b.z+oz+h-.5))
     const y0=Math.max(0,Math.ceil(b.y0-.34)),y1=Math.min(ny-1,Math.floor(b.y1-.66))
     for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
       const dx=x+.5-ox-b.x,dz=z+.5-oz-b.z
       if(b.round?dx*dx+dz*dz>a*a:
         Math.abs(dx*b.cs-dz*b.sn)>a||Math.abs(dx*b.sn+dz*b.cs)>d)continue
       for(let y=y0;y<=y1;y++)occupied[index(x,y,z)]=1
     }
   }
   // Small-radius surface light injection. Test the intervening masonry
   // with three coarse samples; indirect light can still spill around edges.
   for(const l of torches){
     if(l.power<=1||l.fragile&&state)continue
     const tx=l.x+ox,tz=l.z+oz,ty=l.y
     const radius=7
     const x0=Math.max(0,Math.floor(tx-radius)),x1=Math.min(nx-1,Math.floor(tx+radius))
     const z0=Math.max(0,Math.floor(tz-radius)),z1=Math.min(nz-1,Math.floor(tz+radius))
     const y0=Math.max(0,Math.floor(ty-radius)),y1=Math.min(ny-1,Math.floor(ty+radius))
     for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
       const dx=tx-x-.5,dy=ty-y-.5,dz=tz-z-.5
       const s=dx*dx+dy*dy+dz*dz
       if(s>=radius*radius)continue
       let transmission=1
       for(let k=1;k<=3;k++){
         const u=.25*k
         const sx=Math.floor(x+.5+dx*u),sy=Math.floor(y+.5+dy*u),sz=Math.floor(z+.5+dz*u)
         if(sx<0||sx>=nx||sy<0||sy>=ny||sz<0||sz>=nz)break
         const i=index(sx,sy,sz)
         if(occupied[i])transmission*=.39
       }
       warmth[index(x,y,z)]+=transmission*l.power*(1-s/(radius*radius))**2/(6+s)
     }
   }
   for(let y=0;y<ny;y++)for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
     const i=index(x,y,z),o=4*i+2*state
     let shade=0
     if(x>=3&&x<nx-3&&z>=3&&z<nz-3){
       shade=.05*occupied[i]
       for(let k=1;k<=3;k++){
         if(y+k>=ny)break
         const a=i+k*layer,zs=k*nx,weight=k===1?.10:k===2?.047:.029
         shade+=weight*(1.28*occupied[a]+occupied[a+k]+occupied[a-k]+occupied[a+zs]+occupied[a-zs])
       }
       shade+=.076*(occupied[i+1]+occupied[i-1]+occupied[i+nx]+occupied[i-nx])
     }
     shade=Math.max(shade,.83*shutIn(x+.5-ox,y+.5,z+.5-oz))
     texels[o]=Math.round(255*cap(1-shade,.17,1))
     texels[o+1]=Math.round(255*warmth[i]/(1.67+warmth[i]))
   }
 }
 return texels
}

export const sampleField=`
uniform sampler2D lightField;
uniform float broken;
vec2 fieldAt(vec3 p){
 vec3 g=p+vec3(${ox}.,-.5,${oz}.);
 float edge=min(min(g.x,${nx}.-g.x),min(g.z,${nz}.-g.z));
 float fade=smoothstep(.05,3.,min(edge,${ny-1}.-g.y));
 // The valley and the far wards stand outside the volume altogether.
 if(fade<=0.)return vec2(1.,0.);
 g.y=clamp(g.y,0.,${ny-2}.999);
 g.z=clamp(g.z,.5,${nz-1}.5);
 vec2 u=vec2(g.x/${nx}.,(g.z/${nz}.+floor(g.y))/${ny}.);
 // Puddle reflection rays only consult this grid on wet fragments.
 // Use the sole mip explicitly so this divergent branch is WGSL-safe.
 vec4 q=mix(textureLod(lightField,u,0.),textureLod(lightField,u+vec2(0.,1./${ny}.),0.),fract(g.y));
 return mix(vec2(1.,0.),mix(q.rg,q.ba,broken),fade);
}
`
