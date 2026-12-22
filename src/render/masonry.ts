import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer'
import type {Light,Surface} from './light'
export type V=[number,number,number]
export type Dye=[number,number,number,number]
export const paint=(r=1,g=r,b=r,ao=1):Dye=>[r,g,b,ao]
export const mul=(c:Dye,s:number):Dye=>[c[0]*s,c[1]*s,c[2]*s,c[3]]
const dv=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const plus=(a:V,b:V):V=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const len=(v:V)=>Math.hypot(...v)
const unit=(v:V,s=1):V=>{const t=s/(len(v)||1);return [v[0]*t,v[1]*t,v[2]*t]}
const sizes:Record<Surface,number>={rampart:5.8,flagstone:5.6,earth:8.2,shale:11,iron:2.4,oak:3.7}
class Block {
 p:number[]=[];n:number[]=[];uv:number[]=[];color:number[]=[];ind:number[]=[]
 constructor(public type:Surface){}
}
const white=paint()
/** Low draw count static architecture. Maps all dimensions in world metres. */
export class Stonework {
 batches=new Map<Surface,Block>()
 meshes:Mesh[]=[]
 constructor(public light:Light,public label='Greywake'){}
 face(mat:Surface,a:V,b:V,c:V,d:V|null,color:Dye=white,scale=1){
   let block=this.batches.get(mat)
   if(!block){block=new Block(mat);this.batches.set(mat,block)}
   const i=block.p.length/3
   const n=unit(cross(dv(b,a),dv(c,a)))
   const len=sizes[mat]*scale
   const flat=Math.abs(n[1])>.68,side=Math.abs(n[0])>Math.abs(n[2])
   for(const v of d?[a,b,c,d]:[a,b,c]){
     block.p.push(...v);block.n.push(...n);block.color.push(color[0],color[1],color[2],this.label.startsWith('Ladder ')||this.label==='Bronze horn'?-color[3]:color[3])
     const u=flat?v[0]:side?v[2]:v[0],w=flat?v[2]:-v[1]
     block.uv.push(u/len,w/len)
   }
   block.ind.push(i,i+2,i+1)
   if(d)block.ind.push(i,i+3,i+2)
 }
 box(mat:Surface,x:number,y:number,z:number,w:number,h:number,d:number,color:Dye=white,angle=0,scale=1){
   this.light.clearance.add(this.label,x,y,z,w,h,d,angle)
   const s=Math.sin(angle),c=Math.cos(angle)
   const v=(i:number,j:number,k:number):V=>[x+(i*w*c+k*d*s)*.5,y+j*h*.5,z+(k*d*c-i*w*s)*.5]
   const a=v(-1,-1,-1),b=v(1,-1,-1),e=v(-1,-1,1),f=v(1,-1,1)
   const g=v(-1,1,-1),q=v(1,1,-1),r=v(-1,1,1),t=v(1,1,1)
   this.face(mat,e,f,t,r,color,scale);this.face(mat,b,a,g,q,color,scale)
   this.face(mat,a,e,r,g,color,scale);this.face(mat,f,b,q,t,color,scale)
   this.face(mat,g,r,t,q,color,scale);this.face(mat,e,a,b,f,mul(color,.74),scale)
 }
 cylinder(mat:Surface,x:number,y:number,z:number,r:number,top:number,h:number,sides=12,color:Dye=white,rot=0){
   this.light.clearance.add(this.label,x,y+h*.5,z,Math.max(r,top)*2,h,Math.max(r,top)*2,rot,true)
   for(let i=0;i<sides;i++){
     const p=(j:number,a:number,b:number):V=>[x+Math.sin(j*6.2831853/sides+rot)*a,y+b,z+Math.cos(j*6.2831853/sides+rot)*a]
     const a=p(i,r,0),b=p(i+1,r,0),c=p(i+1,top,h),d=p(i,top,h)
     this.face(mat,a,b,c,d,color)
     this.face(mat,d,c,[x,y+h,z],null,color)
     this.face(mat,b,a,[x,y,z],null,color)
   }
 }
 beam(mat:Surface,a:V,b:V,w:number,h=w,color:Dye=white){
   const dir=unit(dv(b,a)),side=unit(cross(Math.abs(dir[1])>.95?[0,0,1]:[0,1,0],dir),w*.5),up=unit(cross(dir,side),h*.5)
   if(w>.25&&h>.2){
     const delta=dv(b,a),span=Math.hypot(delta[0],delta[2]),angle=Math.atan2(delta[0],delta[2])
     const pieces=Math.max(1,Math.ceil(Math.abs(delta[1])/.56))
     for(let part=0;part<pieces;part++){
       const t=(part+.5)/pieces
       this.light.clearance.add(this.label,a[0]+t*delta[0],a[1]+t*delta[1],a[2]+t*delta[2],
         w,h+Math.abs(delta[1])/pieces,span/pieces+Math.abs(dir[1])*h,angle)
     }
   }
   const off=[plus(side,up),dv(up,side),dv([0,0,0],plus(side,up)),dv(side,up)]
   const A=off.map(v=>plus(a,v)),B=off.map(v=>plus(b,v))
   for(let i=0;i<4;i++){const j=(i+1)%4;this.face(mat,A[i],A[j],B[j],B[i],color)}
   this.face(mat,...(A.reverse() as [V,V,V,V]),color);this.face(mat,...(B as [V,V,V,V]),color)
 }
 arch(x:number,y:number,z:number,r:number,width:number,depth:number,color:Dye=white,pieces=15){
   for(let i=0;i<pieces;i++){
     const a=i/pieces*Math.PI+.005,b=(i+1)/pieces*Math.PI-.005
     const p=(t:number,rad:number,d:number):V=>[x+Math.cos(t)*rad,y+Math.sin(t)*rad,z+d]
     const m=i===Math.floor(pieces/2)?1.22:1
     const k=r+width*m
     const f=depth*.5*m,g=-depth*.5
     // The stones are wedge prisms made from faces, outside the ordinary box path.
     // Each arch must stop the camera at the curve while keeping the doorway clear.
     const lo=Math.min(Math.sin(a),Math.sin(b))*r
     const hi=(a<Math.PI*.5&&b>Math.PI*.5?1:Math.max(Math.sin(a),Math.sin(b)))*k
     const left=Math.min(Math.cos(b)*k,Math.cos(b)*r)
     const right=Math.max(Math.cos(a)*k,Math.cos(a)*r)
     this.light.clearance.add(this.label,x+(left+right)*.5,y+(lo+hi)*.5,z+(f+g)*.5,
       right-left,Math.max(.27,hi-lo),f-g,0)
     const cc=mul(color,.9+.15*Math.abs(Math.sin(i*37.35)))
     this.face('flagstone',p(a,r,f),p(a,k,f),p(b,k,f),p(b,r,f),cc)
     this.face('flagstone',p(b,r,g),p(b,k,g),p(a,k,g),p(a,r,g),cc)
     this.face('flagstone',p(a,r,g),p(a,r,f),p(b,r,f),p(b,r,g),cc)
     this.face('flagstone',p(a,k,f),p(a,k,g),p(b,k,g),p(b,k,f),cc)
   }
 }
 build(shadows=true){
   for(const [kind,g] of this.batches){
     if(g.ind.length===0)continue
     const m=new Mesh(this.label+' · '+kind,this.light.scene)
     m.setVerticesData(VertexBuffer.PositionKind,new Float32Array(g.p),false,3)
     m.setVerticesData(VertexBuffer.NormalKind,new Float32Array(g.n),false,3)
     m.setVerticesData(VertexBuffer.UVKind,new Float32Array(g.uv),false,2)
     m.setVerticesData('tint',new Float32Array(g.color),false,4)
     m.setIndices(g.p.length/3>=65535?new Uint32Array(g.ind):new Uint16Array(g.ind))
     m.material=this.light.mat(kind);m.isPickable=false
     if(shadows)this.light.cast(m)
     this.meshes.push(m)
   }
   this.batches.clear()
   return this.meshes
 }
}

