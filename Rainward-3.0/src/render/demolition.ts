import {VertexBuffer} from '@babylonjs/core/Buffers/buffer'
import type {Mesh} from '@babylonjs/core/Meshes/mesh'
import {Random,cap,smooth,type Vec} from '../sim/core'
import type {Light} from './light'
import {Stonework,paint,mul,type V} from './masonry'

interface Stone {
 x:number;y:number;z:number;vx:number;vy:number;vz:number
 axis:number;spin:number;lag:number;impact:number;rebound:number;size:number
}
const G=17.7
/** All spinning fragments share one masonry draw and the fortress shadow pass.
 * Evaluate directly from blast time so rewinding or stepping frames stays stable. */
export class Demolition {
 private pieces:Stone[]=[]
 private mesh:Mesh
 private local:Float32Array;private face:Float32Array
 private xyz:Float32Array;private normal:Float32Array
 private per:number
 constructor(sun:Light){
   const s=new Stonework(sun,'Field gear')
   const rng=new Random(37407)
   const preset=sun.options.preset
   // The replacement mesh starts with laid masonry on both wall faces.
   // The cores curl away from the sluice before the high coping stones fall.
   // No extra material, draw or collision rebuild during the collapse.
   const cols=8,rows=6,shells=2*cols*rows
   const n=shells+(preset==='low'?26:preset==='high'?138:80)
   for(let j=0;j<n;j++){
     const shell=j<shells,row=Math.floor(j/cols)%rows,side=j>=cols*rows?-1:1
     const x=shell?((j%cols)-3.5)*1.21+(row%2?.13:-.13):rng.range(-4.77,4.77)
     const y=shell?.21+row*1.348:rng.range(.39,8.01)
     const z=shell?-1+side*rng.range(3.42,3.67):rng.range(-4.41,2.65)
     const size=shell?.651:rng.range(.052,.346)
     const w=shell?.668:size*rng.range(.92,1.57),d=shell?rng.range(.412,.702):size*rng.range(.71,1.41)
     const h=shell?.761:size*rng.range(.56,1.08)
     const top:V[]=[],base:V[]=[],bevel:V[]=[]
     const dye=paint(rng.range(.68,1.18))
     for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
       const xx=a*w*rng.range(shell?.94:.74,1.12),zz=b*d*rng.range(.74,1.12)
       base.push([xx,-h,zz]);bevel.push([xx,h*rng.range(.31,.78),zz])
       top.push([xx*rng.range(.53,.91),h,zz*rng.range(.53,.91)])
     }
     s.face('rampart',base[0],base[1],base[2],base[3],mul(dye,.83))
     s.face('rampart',top[3],top[2],top[1],top[0],dye)
     for(let i=0;i<4;i++){
       const k=(i+1)%4
       s.face('rampart',base[k],base[i],bevel[i],bevel[k],dye)
       s.face('rampart',bevel[k],bevel[i],top[i],top[k],mul(dye,1.19))
     }
     const force=1.1-.083*Math.abs(x)-.055*y,sgn=x>0?1:-1
     const vy=shell?rng.range(2.3,11.8)*force+(row===5&&j%3===0?4:0):rng.range(5.8,18.6)
     const impact=(vy+Math.sqrt(vy*vy+2*G*y))/G
     const vx=shell?sgn*(rng.range(1.2,5.1)*force+Math.max(0,2.4-Math.abs(x))):rng.range(-7.4,7.4)+x*.46
     const vz=(z>-1?1:-1)*(shell?rng.range(2.45,9.51)*force:rng.range(4.8,16.9))
     const lag=shell?Math.hypot(y,x)*.031+rng.range(-.035,.043):rng.range(0,.157)
     this.pieces.push({x,y,z,vx,vy,vz,lag,spin:(shell?rng.range(1.23,5.14):rng.range(5.5,15.8))*(j%2?1:-1),axis:rng.range(.39,1.31),impact,rebound:shell?rng.range(.077,.176):rng.range(.14,.32),size})
   }
   const mesh=this.mesh=s.build(true,true)[0]
   this.local=new Float32Array(mesh.getVerticesData(VertexBuffer.PositionKind)!)
   this.face=new Float32Array(mesh.getVerticesData(VertexBuffer.NormalKind)!)
   this.xyz=new Float32Array(this.local.length);this.normal=new Float32Array(this.face.length)
   this.per=this.xyz.length/n
   mesh.setVerticesData(VertexBuffer.PositionKind,this.xyz,true,3)
   mesh.setVerticesData(VertexBuffer.NormalKind,this.normal,true,3)
   mesh.doNotSyncBoundingInfo=true;mesh.alwaysSelectAsActiveMesh=true;mesh.setEnabled(false)
 }
 update(age:number,eye:Vec,dir:Vec){
   const mesh=this.mesh
   if(age<0||age>4.7){if(mesh.isEnabled())mesh.setEnabled(false);return}
   mesh.setEnabled(true)
   const p=this.local,n=this.face,q=this.xyz,m=this.normal
   for(let j=0;j<this.pieces.length;j++){
     const a=this.pieces[j]
     const t=Math.max(0,age-a.lag),hit=a.impact
     const up=(G*hit-a.vy)*a.rebound
     const bounce=2*up/G,dt=cap(t-hit,0,bounce)
     const t2=Math.min(t,hit)+dt*.47
     let x=a.x+t2*a.vx,z=a.z+t2*a.vz
     let y=t<hit?a.y+a.vy*t-.5*G*t*t:up*dt-.5*G*dt*dt
     // Settle pieces by the shoulders while clearing the actual infantry
     // lane. Stones in the centre sink into the wash sooner.
     y+=a.size*.52-(a.size*2.19+.37)*smooth((age-(Math.abs(x)<3.65?1.13:2.15)-.003*j)/1.22)
     if(z>=-5.5&&z<=3.5)x=cap(x,-4.6,4.6)
     x=13-x
     // A large fragment passing between the shoulder and the actor can fill
     // the near plane. Shrink only in that short cone, leaving the burst intact.
     const dx=x-eye.x,dy=y-eye.y,dz=z-eye.z
     const forward=cap(dx*dir.x+dy*dir.y+dz*dir.z,0,3.7)
     const radius=Math.hypot(dx-forward*dir.x,dy-forward*dir.y,dz-forward*dir.z)
     const fade=smooth((radius-a.size-.85)/1.1)
     const rot=a.spin*t2,cy=Math.cos(rot),sy=Math.sin(rot),cx=Math.cos(rot*a.axis),sx=Math.sin(rot*a.axis)
     for(let i=j*this.per,end=i+this.per;i<end;i+=3){
       const pz=p[i+1]*sx+p[i+2]*cx,nz=n[i+1]*sx+n[i+2]*cx
       q[i]=x+(p[i]*cy+pz*sy)*fade;q[i+1]=y+(p[i+1]*cx-p[i+2]*sx)*fade;q[i+2]=z+(pz*cy-p[i]*sy)*fade
       m[i]=n[i]*cy+nz*sy;m[i+1]=n[i+1]*cx-n[i+2]*sx;m[i+2]=nz*cy-n[i]*sy
     }
   }
   mesh.getVertexBuffer(VertexBuffer.PositionKind)!.updateDirectly(q,0)
   mesh.getVertexBuffer(VertexBuffer.NormalKind)!.updateDirectly(m,0)
 }
}

