/** Two-sided intersections with the actual static masonry, independent of
 * gameplay's camera proxies. Exclude fading props, particles and moving gear. */
import {Vector3} from '@babylonjs/core/Maths/math.vector.js'

const cell=(x,z)=>x*1024+z
const bucket=n=>Math.floor(n/3)
export class StoneSight {
  bins=new Map()
  stamp=0
  constructor(scene,fort){
    for(const mesh of scene.meshes){
      const name=mesh.name.split(' · ')[0]
      if(/^(Valley|Ladder|Bronze horn|Field gear|Tide gate)/.test(name))continue
      const state=fort.arch.includes(mesh)?1:fort.ruin.includes(mesh)?2:0
      const p=mesh.getVerticesData('position'),index=mesh.getIndices()
      if(!p||!index)continue
      const transform=mesh.computeWorldMatrix(true),a=new Vector3(),b=new Vector3(),c=new Vector3()
      const vertex=(i,q)=>Vector3.TransformCoordinatesFromFloatsToRef(p[i*3],p[i*3+1],p[i*3+2],transform,q)
      for(let i=0;i<index.length;i+=3){
        vertex(index[i],a);vertex(index[i+1],b);vertex(index[i+2],c)
        const y0=Math.min(a.y,b.y,c.y),y1=Math.max(a.y,b.y,c.y)
        if(y0>20||y1<0)continue
        const x0=bucket(Math.min(a.x,b.x,c.x)),x1=bucket(Math.max(a.x,b.x,c.x))
        const z0=bucket(Math.min(a.z,b.z,c.z)),z1=bucket(Math.max(a.z,b.z,c.z))
        const tri={mesh:mesh.name,stamp:0,state,y0,y1,x:a.x,y:a.y,z:a.z,
          ux:b.x-a.x,uy:b.y-a.y,uz:b.z-a.z,vx:c.x-a.x,vy:c.y-a.y,vz:c.z-a.z}
        for(let j=x0;j<=x1;j++)for(let k=z0;k<=z1;k++){
          const key=cell(j,k)
          if(!this.bins.has(key))this.bins.set(key,[])
          this.bins.get(key).push(tri)
        }
      }
    }
  }
  hit(origin,x,y,z,broken,edge=.012){
    const dx=x-origin.x,dy=y-origin.y,dz=z-origin.z
    const x0=bucket(Math.min(origin.x,x)),x1=bucket(Math.max(origin.x,x))
    const z0=bucket(Math.min(origin.z,z)),z1=bucket(Math.max(origin.z,z))
    const y0=Math.min(origin.y,y),y1=Math.max(origin.y,y),flag=broken?2:1
    const stamp=++this.stamp
    for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++){
      const bucket=this.bins.get(cell(i,j))
      if(!bucket)continue
      for(const t of bucket){
        if(t.stamp===stamp)continue
        t.stamp=stamp
        if(t.y0>y1||t.y1<y0||t.state&&t.state!==flag)continue
        const px=dy*t.vz-dz*t.vy,py=dz*t.vx-dx*t.vz,pz=dx*t.vy-dy*t.vx
        const det=t.ux*px+t.uy*py+t.uz*pz
        if(Math.abs(det)<1e-9)continue
        const ax=origin.x-t.x,ay=origin.y-t.y,az=origin.z-t.z
        const u=(ax*px+ay*py+az*pz)/det
        if(u<0||u>1)continue
        const qx=ay*t.uz-az*t.uy,qy=az*t.ux-ax*t.uz,qz=ax*t.uy-ay*t.ux
        const v=(dx*qx+dy*qy+dz*qz)/det
        if(v<0||u+v>1)continue
        const f=(t.vx*qx+t.vy*qy+t.vz*qz)/det
        if(f>edge&&f<1-edge)return t.mesh
      }
    }
    return null
  }
  nearPlane(view,broken){
    const tan=Math.tan(view.camera.fov*.5),size=view.camera.minZ??.067
    const up=view.up,right=view.right,dir=view.dir,o=view.eye,w=view.width/view.height
    for(const [a,b] of [[0,0],[-1,-1],[-1,1],[1,-1],[1,1]]){
      const corner=k=>o[k]+size*(dir[k]+(up[k]*a+right[k]*w*b)*tan)
      const mesh=this.hit(o,corner('x'),corner('y'),corner('z'),broken,.001)
      if(mesh)return mesh
    }
    return null
  }
}
