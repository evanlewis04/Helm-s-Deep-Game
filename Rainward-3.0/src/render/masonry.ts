import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer'
import {roadX,roadScale,upperZ} from '../sim/roads'
import {Turn,type Light,type Surface} from './light'
import {casters} from './caster'
export type V=[number,number,number]
export type Dye=[number,number,number,number]
export const paint=(r=1,g=r,b=r,ao=1):Dye=>[r,g,b,ao]
export const mul=(c:Dye,s:number):Dye=>[c[0]*s,c[1]*s,c[2]*s,c[3]]
const dv=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const plus=(a:V,b:V):V=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const len=(v:V)=>Math.hypot(...v)
const unit=(v:V,s=1):V=>{const t=s/(len(v)||1);return [v[0]*t,v[1]*t,v[2]*t]}
const sizes:Record<Surface,number>={rampart:5.8,flagstone:5.6,earth:8.2,shale:11,leaf:11,iron:2.4,oak:3.7}
// Trim stands proud of the wall it is fixed to, and paving lies on its core.
const grain:Record<Surface,number>={iron:0,oak:.1,shale:.2,flagstone:.3,rampart:.4,earth:.5,leaf:.6}
class Block {
 p:number[]=[];n:number[]=[];uv:number[]=[];color:number[]=[];ind:number[]=[]
 constructor(public type:Surface){}
}
const white=paint()
/** Low draw count static architecture. Maps all dimensions in world metres. */
export class Stonework {
 batches=new Map<Surface,Block>()
 meshes:Mesh[]=[]
 // Authoring survey coordinates are preserved for the modular castle kit.
 // Bake the reflection and curved roads directly into the vertex buffers.
 // Character, weapon, banner and mounted rigs never go through this builder.
 profile:'straight'|'span'|'refuge'='straight'
 /** Which piece of a large batch a triangle belongs to, by survey position. */
 sector?:(x:number,z:number)=>number
 constructor(public light:Light,public label='Hornburg',private survey=false){}
 protected bend(p:V):V{
   if(this.profile==='straight')return p
   const [x,y,z]=p
   return this.profile==='span'?[-roadX(z)+(x-27)*roadScale(z),y,z]:[x,y,z+29+upperZ(-x)]
 }
 torch(x:number,y:number,z:number,power:number,kind:Parameters<Light['torch']>[4]='torch',fragile=false){
   const [a,,b]=this.bend([x,y,z])
   this.light.torch(this.survey?-a:a,y,b,power,kind,fragile)
 }
 bound(x:number,y:number,z:number,w:number,h:number,d:number,angle:number,round=false){
   const [a,,b]=this.bend([x,y,z])
   if(this.profile==='span'){
     const slope=this.bend([x,y,z+.5])[0]-this.bend([x,y,z-.5])[0]
     const k=Math.sqrt(1+slope*slope)
     angle+=Math.atan(slope)
     w*=roadScale(z)/k;d*=k
   }else if(this.profile==='refuge'){
     const slope=upperZ(-x-.5)-upperZ(-x+.5)
     const k=Math.sqrt(1+slope*slope)
     angle-=Math.atan(slope);w*=k;d/=k
   }
   this.light.clearance.add(this.label,this.survey?-a:a,y,b,w,h,d,this.survey?-angle:angle,round)
 }
 /** Terrain grids share vertices and agree on normals at internal edges.
  * The optional wrap joins the first and last columns of a mountain ring.
  * Counter-clockwise triangles are emitted in Babylon's left-handed space. */
 grid(mat:Surface,columns:number,rows:number,
   sample:(i:number,j:number)=>{p:V;color:Dye;uv:[number,number]},wrap=false){
   let g=this.batches.get(mat)
   if(!g){g=new Block(mat);this.batches.set(mat,g)}
   const start=g.p.length/3,n=columns+1
   const points:V[]=[]
   for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
     const {p,color,uv}=sample(i,j)
     points.push(p);g.p.push(...p);g.color.push(...color);g.uv.push(...uv)
   }
   for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
     const k=j*n+i,idx=k+start
     const a=i===0?wrap?columns-1:0:i-1,b=i===columns?wrap?1:i:i+1
     const normal=unit(cross(dv(points[j===rows?k:k+n],points[j===0?k:k-n]),dv(points[j*n+b],points[j*n+a])))
     g.n.push(...normal)
     if(i===columns||j===rows)continue
     if((i+j)%2)g.ind.push(idx,idx+1,idx+n,idx+n,idx+1,idx+n+1)
     else g.ind.push(idx,idx+1,idx+n+1,idx,idx+n+1,idx+n)
   }
 }
 face(mat:Surface,a:V,b:V,c:V,d:V|null,color:Dye=white,scale=1,uv?:(v:V)=>[number,number]){
   // Needles and hides are known by their codes and leave the rock's batch.
   if(mat==='shale'&&(Math.abs(color[3]-.083)<.001||Math.abs(color[3]-.137)<.001))mat='leaf'
   let block=this.batches.get(mat)
   if(!block){block=new Block(mat);this.batches.set(mat,block)}
   const i=block.p.length/3
   const aa=this.bend(a),bb=this.bend(b),cc=this.bend(c)
   const n=unit(cross(dv(bb,aa),dv(cc,aa)))
   const len=sizes[mat]*scale
   const flat=Math.abs(n[1])>.68,side=Math.abs(n[0])>Math.abs(n[2])
   for(const v of d?[a,b,c,d]:[a,b,c]){
     block.p.push(...this.bend(v));block.n.push(...n);block.color.push(color[0],color[1],color[2],this.label.startsWith('Ladder ')||this.label==='Bronze horn'?-color[3]:color[3])
     const u=flat?v[0]:side?v[2]:v[0],w=flat?v[2]:-v[1]
     if(uv){const t=uv(v);block.uv.push(t[0],t[1])}
     else block.uv.push(u/len,w/len)
   }
   block.ind.push(i,i+2,i+1)
   if(d)block.ind.push(i,i+3,i+2)
 }
 /** Individual stones use an inset from the existing flagstone sheet. The
  * dark sublayer is actual recessed mortar, so it breaks the wet highlight. */
 block(x:number,y:number,z:number,w:number,h:number,d:number,color:Dye,seed:number,edge=.026,split=false){
   const n=(j:number)=>{const a=Math.sin(seed*37.734+j*31.513)*12343.55;return a-Math.floor(a)}
   this.bound(x,y,z,w,h,d,0)
   const bevel=Math.min(edge,h*.28,w*.16,d*.16)
   const rw=w*.5,rd=d*.5,top=y+h*.5,bottom=y-h*.5
   const ch=(j:number)=>Math.min(.31*Math.min(w,d),bevel*(.41+n(j)*1.38+(n(22+j)>.84?2.55:0)))
   const a=ch(0),b=ch(1),c=ch(2),e=ch(3)
   const shape=[[-rw,-rd+a],[-rw,rd-b],[-rw+b,rd],[rw-c,rd],[rw,rd-c],[rw,-rd+e],[rw-e,-rd],[-rw+a,-rd]]
   const rim=(height:number,shrink:number,wear:number)=>shape.map(([i,k],j):V=>{
     const worn=shrink*(.64+.73*n(j+4))
     return [x+i*(1-worn/rw),height-wear*n(j+12),z+k*(1-worn/rd)]
   })
   const A=rim(bottom,0,0),B=rim(top-bevel,0,.48*bevel),C=rim(top,bevel,.15*bevel)
   // Side faces use the same patch as the top, corner by corner. Avoid
   // another set of mortar lines running through a single cut block.
   const row=Math.floor(n(73)*8),col=Math.floor(n(74)*7),u=col+.38-.42*(row%2)
   const pat=(p:V):[number,number]=>[(u+.55*(p[0]-x)/w)/7,(row+.5+.72*(p[2]-z)/d)/8]
   const bevelTint=mul(color,.91+n(36)*.14)
   const sideTint=mul(color,.86+.11*n(81))
   // Stone torn open by the blast shows its grain at full scale, not a
   // stretched patch of dressed paving.
   const rock:Surface=split?'shale':'flagstone',turn=n(75)>.5?1:-1,pu=n(76)*5,pv=n(77)*5
   const crown=(p:V):[number,number]=>[pu+p[0]*.41,pv+p[2]*.41*turn]
   for(let i=0;i<8;i++){
     const j=(i+1)%8
     const side=Math.abs(A[i][0]-A[j][0])<Math.abs(A[i][2]-A[j][2])
     if(split){
       const cleft=(p:V):[number,number]=>[pu+turn*(side?p[2]:p[0])*.41,pv+(p[1]+(p[0]-p[2])*.07)*.41]
       this.face(rock,A[i],A[j],B[j],B[i],mul(sideTint,1.9),1,cleft)
       this.face(rock,B[i],B[j],C[j],C[i],mul(bevelTint,2.1),1,cleft)
       this.face(rock,C[i],C[j],[x,top,z],null,mul(color,1.8),1,crown)
       continue
     }
     const wallUV=(p:V):[number,number]=>[(u+.55*(side?(p[2]-z)/d:(p[0]-x)/w))/7,(row+.5-.75*(p[1]-y)/h)/8]
     this.face('flagstone',A[i],A[j],B[j],B[i],sideTint,1,wallUV)
     this.face('flagstone',B[i],B[j],C[j],C[i],bevelTint,1,pat)
     this.face('flagstone',C[i],C[j],[x,top,z],null,color,1,pat)
   }
   if(h>.2)for(let i=1;i<7;i++)this.face(rock,A[0],A[i+1],A[i],null,mul(color,split?1.05:.55),1,split?crown:pat)
 }
 /** Faceted rails and poles. Unlike a rectangular beam the rim catches a
  * highlight when the pole turns, even though the faces share one draw. */
 pole(mat:Surface,a:V,b:V,r:number,color:Dye,segments=7,top=r){
   const dir=unit(dv(b,a)),right=unit(cross(dir,Math.abs(dir[1])>.95?[0,0,1]:[0,1,0])),up=cross(dir,right)
   const point=(p:V,i:number,d:number):V=>{
     const v=i*Math.PI*2/segments,c=Math.cos(v)*d,s=Math.sin(v)*d
     return [p[0]+c*right[0]+s*up[0],p[1]+c*right[1]+s*up[1],p[2]+c*right[2]+s*up[2]]
   }
   for(let i=0;i<segments;i++){
     const p=point(a,i,r),q=point(a,i+1,r),t=point(b,i+1,top),v=point(b,i,top)
     this.face(mat,p,q,t,v,color)
     this.face(mat,q,p,a,null,mul(color,.75));this.face(mat,v,t,b,null,color)
   }
 }
 box(mat:Surface,x:number,y:number,z:number,w:number,h:number,d:number,color:Dye=white,angle=0,scale=1){
   this.bound(x,y,z,w,h,d,angle)
   const s=Math.sin(angle),c=Math.cos(angle)
   const v=(i:number,j:number,k:number):V=>[x+(i*w*c+k*d*s)*.5,y+j*h*.5,z+(k*d*c-i*w*s)*.5]
   const a=v(-1,-1,-1),b=v(1,-1,-1),e=v(-1,-1,1),f=v(1,-1,1)
   const g=v(-1,1,-1),q=v(1,1,-1),r=v(-1,1,1),t=v(1,1,1)
   this.face(mat,e,f,t,r,color,scale);this.face(mat,b,a,g,q,color,scale)
   this.face(mat,a,e,r,g,color,scale);this.face(mat,f,b,q,t,color,scale)
   this.face(mat,g,r,t,q,color,scale);this.face(mat,e,a,b,f,mul(color,.74),scale)
 }
 cylinder(mat:Surface,x:number,y:number,z:number,r:number,top:number,h:number,sides=12,color:Dye=white,rot=0,leave?:(side:number)=>boolean){
   this.bound(x,y+h*.5,z,Math.max(r,top)*2,h,Math.max(r,top)*2,rot,true)
   for(let i=0;i<sides;i++){
     if(leave?.(i))continue
     const p=(j:number,a:number,b:number):V=>[x+Math.sin(j*6.2831853/sides+rot)*a,y+b,z+Math.cos(j*6.2831853/sides+rot)*a]
     const a=p(i,r,0),b=p(i+1,r,0),c=p(i+1,top,h),d=p(i,top,h)
     this.face(mat,a,b,c,d,color)
     this.face(mat,d,c,[x,y+h,z],null,color)
     this.face(mat,b,a,[x,y,z],null,color)
   }
 }
 beam(mat:Surface,a:V,b:V,w:number,h=w,color:Dye=white){
   const dir=unit(dv(b,a)),side=unit(cross(Math.abs(dir[1])>.95?[0,0,1]:[0,1,0],dir),w*.5),up=unit(cross(dir,side),h*.5)
   if(w>.15&&h>.15){
     const delta=dv(b,a),span=Math.hypot(delta[0],delta[2]),angle=Math.atan2(delta[0],delta[2])
     const pieces=Math.max(1,Math.ceil(Math.abs(delta[1])/.56))
     for(let part=0;part<pieces;part++){
       const t=(part+.5)/pieces
       this.bound(a[0]+t*delta[0],a[1]+t*delta[1],a[2]+t*delta[2],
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
     this.bound(x+(left+right)*.5,y+(lo+hi)*.5,z+(f+g)*.5,
       right-left,Math.max(.27,hi-lo),f-g,0)
     const cc=mul(color,.9+.15*Math.abs(Math.sin(i*37.35)))
     this.face('flagstone',p(a,r,f),p(a,k,f),p(b,k,f),p(b,r,f),cc)
     this.face('flagstone',p(b,r,g),p(b,k,g),p(a,k,g),p(a,r,g),cc)
     this.face('flagstone',p(a,r,g),p(a,r,f),p(b,r,f),p(b,r,g),cc)
     this.face('flagstone',p(a,k,f),p(a,k,g),p(b,k,g),p(b,k,f),cc)
   }
 }
 /** Cut a batch into pieces that can be culled one by one. The triangles keep
  * their order and the vertices their normals, so nothing shows at a joint. */
 private pieces(g:Block):Block[]{
   const cut=this.sector
   if(!cut)return [g]
   const out=new Map<number,{b:Block;at:Map<number,number>}>()
   for(let t=0;t<g.ind.length;t+=3){
     const first=g.ind[t]*3,key=cut(g.p[first],g.p[first+2])
     let part=out.get(key)
     if(!part)out.set(key,part={b:new Block(g.type),at:new Map()})
     for(let k=t;k<t+3;k++){
       const v=g.ind[k],b=part.b
       let i=part.at.get(v)
       if(i===undefined){
         part.at.set(v,i=b.p.length/3)
         b.p.push(g.p[v*3],g.p[v*3+1],g.p[v*3+2]);b.n.push(g.n[v*3],g.n[v*3+1],g.n[v*3+2])
         b.uv.push(g.uv[v*2],g.uv[v*2+1]);b.color.push(g.color[v*4],g.color[v*4+1],g.color[v*4+2],g.color[v*4+3])
       }
       b.ind.push(i)
     }
   }
   return [...out.values()].map(x=>x.b)
 }
 /** A mesh whose corners are rewritten as it falls has to cast them itself. */
 build(shadows=true,itself=false){
   const parts=shadows&&!itself?[...this.batches.values()].filter(g=>g.ind.length):[]
   for(const [kind,whole] of this.batches)for(const g of this.pieces(whole)){
     if(g.ind.length===0)continue
     const m=new Mesh(this.label+' · '+kind,this.light.scene)
     if(this.survey){
       for(let i=0;i<g.p.length;i+=3){g.p[i]=-g.p[i];g.n[i]=-g.n[i]}
       for(let i=0;i<g.ind.length;i+=3){const tmp=g.ind[i+1];g.ind[i+1]=g.ind[i+2];g.ind[i+2]=tmp}
     }
     m.setVerticesData(VertexBuffer.PositionKind,new Float32Array(g.p),false,3)
     m.setVerticesData(VertexBuffer.NormalKind,new Float32Array(g.n),false,3)
     m.setVerticesData(VertexBuffer.UVKind,new Float32Array(g.uv),false,2)
     m.setVerticesData('tint',new Float32Array(g.color),false,4)
     m.setIndices(g.p.length/3>=65535?new Uint32Array(g.ind):new Uint16Array(g.ind))
     m.material=this.light.mat(kind,/^(Ladder |Bronze horn)/.test(this.label));m.isPickable=false
     // The valley lies behind whatever stands in it.
     if(this.label==='Valley')this.light.order(m,kind==='shale'||kind==='leaf'?Turn.hills:Turn.ground)
     else this.light.order(m,Turn.stone+grain[kind])
     if(kind==='flagstone'||kind==='rampart'||kind==='shale'&&this.label==='The broken flank')
       if(/^(Hornburg|Upper Hornburg|Sealed spillway|The broken flank|Valley)$/.test(this.label))this.light.bulk(m)
     if(itself)this.light.cast(m)
     this.meshes.push(m)
   }
   if(parts.length)this.meshes.push(...casters(this.light,this.label,parts,['Hornburg','The broken flank','Bronze horn'].includes(this.label)?16:this.label==='Quarters'?40:0))
   this.batches.clear()
   return this.meshes
 }
}

