import type { Lod, Model } from './types'
import { interval, surfaceOf } from './dress'

export type V=[number,number,number]
export type C=[number,number,number,number]
export type Ring=[number,number,number,number?,number?] // y, x radius, z radius, z centre, x centre
export const TAU=Math.PI*2
export const vadd=(a:V,b:V):V=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
export const vsub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const mul=(a:V,t:number):V=>[a[0]*t,a[1]*t,a[2]*t]
export const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const unit=(a:V):V=>mul(a,1/(Math.hypot(...a)||1))
export const color=(n:number,m=.045):C=>[(n>>16)/255,((n>>8)&255)/255,(n&255)/255,m]
export const tint=(c:C,f:number):C=>[Math.min(1,c[0]*f),Math.min(1,c[1]*f),Math.min(1,c[2]*f),c[3]]
const X:V=[1,0,0],Y:V=[0,1,0],Z:V=[0,0,1],O:V=[0,0,0]
type Surface=(p:V,angle:number,level:number)=>V
type Paint=C|((angle:number,level:number)=>C)

/**
 * A tiny loft builder for rigid-joint clothing, weapons and anatomy.
 * The position stream is in each joint's own space. Colors are sRGB + metallicity.
 * Internally use mathematical outward winding, reversed once for Babylon LH.
 */
export class Forge {
  private pos:number[]=[]
  private norm:number[]=[]
  private idx:number[]=[]
  private col:number[]=[]
  private joints:number[]=[]
  private origin:V=O
  private xx:V=X
  private yy:V=Y
  private zz:V=Z
  private panel=0
  joint=0
  lod:Lod
  near:boolean
  far:boolean
  sides:number
  constructor(lod:Lod){
    this.lod=lod; this.near=lod===0; this.far=lod===2
    this.sides=[14,7,4][lod]
  }
  private dir(p:V):V {
    const [a,b,c]=p
    return [this.xx[0]*a+this.yy[0]*b+this.zz[0]*c,
      this.xx[1]*a+this.yy[1]*b+this.zz[1]*c,
      this.xx[2]*a+this.yy[2]*b+this.zz[2]*c]
  }
  basis(o:V,x:V,y:V,z:V,fn:()=>void){
    const org=this.origin,x0=this.xx,y0=this.yy,z0=this.zz
    this.origin=vadd(org,this.dir(o))
    const xx=this.dir(x),yy=this.dir(y),zz=this.dir(z)
    this.xx=xx; this.yy=yy; this.zz=zz
    fn()
    this.origin=org;this.xx=x0;this.yy=y0;this.zz=z0
  }
  frame(o:V,dir:V,fn:()=>void,ref?:V) {
    const y=unit(dir),x=unit(cross(y,ref??(Math.abs(y[2])>.96?Y:Z))),z=cross(x,y)
    this.basis(o,x,y,z,fn)
  }
  dress(group:number,fn:()=>void){
    const prior=this.panel
    this.panel=group*interval
    fn()
    this.panel=prior
  }
  vertex(p:V,c:C):number {
    const q=vadd(this.origin,this.dir(p)),k=this.joints.length
    this.pos.push(...q); this.norm.push(0,0,0)
    this.col.push(c[0],c[1],c[2],c[3]+this.panel);this.joints.push(this.joint)
    return k
  }
  face(a:number,b:number,c:number){
    const p=this.pos,n=this.norm,i=a*3,j=b*3,k=c*3
    const bx=p[j]-p[i],by=p[j+1]-p[i+1],bz=p[j+2]-p[i+2]
    const cx=p[k]-p[i],cy=p[k+1]-p[i+1],cz=p[k+2]-p[i+2]
    const nx=by*cz-bz*cy,ny=bz*cx-bx*cz,nz=bx*cy-by*cx
    this.idx.push(a,c,b)
    n[i]+=nx;n[i+1]+=ny;n[i+2]+=nz;n[j]+=nx;n[j+1]+=ny;n[j+2]+=nz
    n[k]+=nx;n[k+1]+=ny;n[k+2]+=nz
  }
  quad(a:V,b:V,c:V,d:V,t:C){
    const i=this.vertex(a,t),j=this.vertex(b,t),k=this.vertex(c,t),l=this.vertex(d,t)
    this.face(i,j,k);this.face(i,k,l)
  }
  tri(a:V,b:V,c:V,t:C){
    this.face(this.vertex(a,t),this.vertex(b,t),this.vertex(c,t))
  }
  loft(rings:Ring[],paint:Paint,n=this.sides,cap:boolean|'top'=true,deform?:Surface,start=0,sweep=TAU) {
    const loop=sweep>=TAU-.00001
    const count=loop?n:n+1
    let prev:number[]=[]
    for(let h=0;h<rings.length;h++){
      const ring=rings[h],[y,rx,rz,cz=0,cx=0]=ring, row:number[]=[],points:V[]=[]
      for(let i=0;i<count;i++){
        const a=start+sweep*i/n
        let p:V=[cx+Math.sin(a)*rx,y,cz+Math.cos(a)*rz]
        if(deform)p=deform(p,a,h)
        points.push(p)
        row.push(this.vertex(p,typeof paint==='function'?paint(a,h):paint))
      }
      if(h>0)for(let i=0;i<n;i++){
        const j=(i+1)%count
        this.face(prev[i],prev[j],row[j]); this.face(prev[i],row[j],row[i])
      }
      if(loop&&cap&&(h===0&&cap!=='top'||h===rings.length-1)){
        const t=typeof paint==='function'?paint(0,h):paint
        const a=points.map(p=>this.vertex(p,t))
        for(let i=1;i<n-1;i++){
          if(h===0)this.face(a[0],a[i+1],a[i])
          else this.face(a[0],a[i],a[i+1])
        }
      }
      prev=row
    }
  }
  ball(center:V,r:V,t:Paint,n=this.sides,m=Math.max(3,Math.round(n*.58))){
    const rings:Ring[]=[]
    for(let j=0;j<=m;j++){
      const a=(j/m-.5)*Math.PI,cs=Math.max(.002,Math.cos(a))
      rings.push([center[1]+Math.sin(a)*r[1],r[0]*cs,r[2]*cs,center[2],center[0]])
    }
    this.loft(rings,t,n,false)
  }
  beam(a:V,b:V,r:number,t:C,n=6,top=r){
    const d=vsub(b,a)
    this.frame(a,d,()=>this.loft([[0,r,r],[Math.hypot(...d),top,top]],t,n))
  }
  box(o:V,size:V,t:C){
    const [x,y,z]=size.map(k=>k*.5)
    const p=(a:number,b:number,c:number):V=>[o[0]+a*x,o[1]+b*y,o[2]+c*z]
    const A=p(-1,-1,1),B=p(1,-1,1),C=p(1,1,1),D=p(-1,1,1)
    const E=p(-1,-1,-1),F=p(1,-1,-1),G=p(1,1,-1),H=p(-1,1,-1)
    this.quad(A,B,C,D,t);this.quad(F,E,H,G,t)
    this.quad(B,F,G,C,t);this.quad(E,A,D,H,t)
    this.quad(D,C,G,H,t);this.quad(E,F,B,A,t)
  }
  /** Keep normals continuous across a hinge by building the adjoining
   * surfaces in one bind frame and moving the distal positions afterwards. */
  rebase(joint:number,x:number,y:number,z:number){
    for(let i=0;i<this.joints.length;i++)if(this.joints[i]===joint){
      this.pos[3*i]+=x;this.pos[3*i+1]+=y;this.pos[3*i+2]+=z
    }
  }
  /** A material code is categorical. Interpolating from hair (-4) to a
   * copper ferrule (+.6) would invent strips of skin, leather and wood.
   * Keep positions, smoothed normals and RGB, splitting only vertices on
   * a mixed-class triangle. The two matching corners own that triangle. */
  private materialSeams(){
    const {pos,norm,col,joints,idx}=this
    const copies=new Map<number,number>()
    const surface=(i:number)=>Math.min(0,surfaceOf(col[4*i+3]))
    const seam=(i:number,alpha:number)=>{
      const key=i*1024+Math.round((surfaceOf(alpha)+5)*100)
      let dst=copies.get(key)
      if(dst===undefined){
        dst=joints.length
        copies.set(key,dst)
        joints.push(joints[i])
        pos.push(pos[i*3],pos[i*3+1],pos[i*3+2])
        norm.push(norm[i*3],norm[i*3+1],norm[i*3+2])
        col.push(col[i*4],col[i*4+1],col[i*4+2],alpha)
      }
      return dst
    }
    for(let k=0;k<idx.length;k+=3){
      const a=surface(idx[k]),b=surface(idx[k+1]),c=surface(idx[k+2])
      if(a===b&&b===c)continue
      const lead=a===b||a===c?0:1
      const code=lead===0?a:b,alpha=col[4*idx[k+lead]+3]
      if(a!==code)idx[k]=seam(idx[k],alpha)
      if(b!==code)idx[k+1]=seam(idx[k+1],alpha)
      if(c!==code)idx[k+2]=seam(idx[k+2],alpha)
    }
  }
  done():Model {
    for(let i=0;i<this.norm.length;i+=3){
      const x=this.norm[i],y=this.norm[i+1],z=this.norm[i+2],w=Math.hypot(x,y,z)
      if(w<1e-14){this.norm[i]=0;this.norm[i+1]=1;this.norm[i+2]=0}
      else {this.norm[i]=x/w; this.norm[i+1]=y/w; this.norm[i+2]=z/w}
    }
    this.materialSeams()
    return {positions:new Float32Array(this.pos),normals:new Float32Array(this.norm),
      colors:new Float32Array(this.col),joints:new Float32Array(this.joints),
      indices:this.joints.length>65535?new Uint32Array(this.idx):new Uint16Array(this.idx)}
  }
}
