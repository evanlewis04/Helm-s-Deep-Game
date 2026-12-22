const {sin,cos,sqrt}=Math
// Nested affine rows in a preallocated float texture. Rotation = Y * X * Z.
// Rigid pieces have no inverse bind matrices, all coordinates are joint-local.
class Rig {
  out=new Float32Array(0) as Float32Array
  X=0; Y=0; Z=0
  start=0
  /** Transform a joint-space point back into another rigid joint's local frame. */
  point(joint:number,x:number,y:number,z:number,frame:number) {
    const m=this.out,i=this.start+joint*12,j=this.start+frame*12
    const a=m[i]*x+m[i+1]*y+m[i+2]*z+m[i+3]-m[j+3]
    const b=m[i+4]*x+m[i+5]*y+m[i+6]*z+m[i+7]-m[j+7]
    const c=m[i+8]*x+m[i+9]*y+m[i+10]*z+m[i+11]-m[j+11]
    const s=1/(m[j]*m[j]+m[j+1]*m[j+1]+m[j+2]*m[j+2])
    this.X=(a*m[j]+b*m[j+4]+c*m[j+8])*s
    this.Y=(a*m[j+1]+b*m[j+5]+c*m[j+9])*s
    this.Z=(a*m[j+2]+b*m[j+6]+c*m[j+10])*s
  }
  /** Small per-soldier silhouette differences without an extra draw call. */
  fit(id:number,x:number,y:number,z:number) {
    const m=this.out,i=this.start+12*id
    for(let a=i;a<i+12;a+=4){m[a]*=x;m[a+1]*=y;m[a+2]*=z}
  }
  bone(id:number,parent:number,x:number,y:number,z:number,pitch=0,yaw=0,roll=0,scale=1){

    const a=cos(yaw)*scale,b=sin(yaw)*scale,c=cos(pitch),d=sin(pitch),e=cos(roll),f=sin(roll)
    const xx=a*e+b*d*f,xy=b*d*e-a*f,xz=b*c
    const yx=c*f*scale,yy=c*e*scale,yz=-d*scale
    const zx=a*d*f-b*e,zy=b*f+a*d*e,zz=a*c
    this.affine(id,parent,x,y,z,xx,xy,xz,yx,yy,yz,zx,zy,zz)
  }
  affine(id:number,parent:number,x:number,y:number,z:number,
         xx:number,xy:number,xz:number,yx:number,yy:number,yz:number,zx:number,zy:number,zz:number){
    const o=this.out,i=this.start+id*12
    if(parent<0){
      o[i]=xx; o[i+1]=xy; o[i+2]=xz; o[i+3]=x
      o[i+4]=yx; o[i+5]=yy; o[i+6]=yz; o[i+7]=y
      o[i+8]=zx; o[i+9]=zy; o[i+10]=zz; o[i+11]=z
    } else {
      const j=this.start+parent*12
      for(let k=0;k<12;k+=4){
        const l=o[j+k],m=o[j+k+1],n=o[j+k+2]
        o[i+k]=l*xx+m*yx+n*zx; o[i+k+1]=l*xy+m*yy+n*zy
        o[i+k+2]=l*xz+m*yz+n*zz; o[i+k+3]=l*x+m*y+n*z+o[j+k+3]
      }
    }
  }
  /** Analytic two-link IK. The pole fixes the bending plane; distal targets
   * are clamped before solving so an overreach cannot tear the wrists. */
  limb(id:number,base:number,x:number,y:number,z:number,tx:number,ty:number,tz:number,
       px:number,py:number,pz:number,a:number,b:number,arm=false,soft=0) {
    let u=tx-x,v=ty-y,w=tz-z
    let d=sqrt(u*u+v*v+w*w)
    if(d<.001){u=0;v=-1;w=0;d=1}
    u/=d;v/=d;w/=d
    const reach=a+b-.0006
    // A quadratic shoulder near maximum reach removes the visible elbow
    // snap when a target crosses the IK boundary. Feet stay locked.
    if(soft>0&&d>reach-soft&&d<reach+soft)d=reach-(reach+soft-d)**2/(4*soft)
    d=Math.max(Math.abs(a-b)+.008,Math.min(reach,d))
    const proj=u*px+v*py+w*pz
    px-=u*proj;py-=v*proj;pz-=w*proj
    let len=sqrt(px*px+py*py+pz*pz)
    if(len<.0001){
      if(Math.abs(v)<.9){px=-v*u;py=1-v*v;pz=-v*w}
      else {px=-w*u;py=-w*v;pz=1-w*w}
      len=sqrt(px*px+py*py+pz*pz)
    }
    px/=len;py/=len;pz/=len
    const along=(a*a-b*b+d*d)/(2*d),lift=sqrt(Math.max(0,a*a-along*along))
    const x1=x+u*along+px*lift,y1=y+v*along+py*lift,z1=z+w*along+pz*lift
    this.X=x+u*d;this.Y=y+v*d;this.Z=z+w*d
    const sign=arm?-1:1
    const xx=sign*(py*w-pz*v),yx=sign*(pz*u-px*w),zx=sign*(px*v-py*u)
    this.link(id,base,x,y,z,xx,yx,zx,(x-x1)/a,(y-y1)/a,(z-z1)/a)
    this.link(id+1,base,x1,y1,z1,xx,yx,zx,(x1-this.X)/b,(y1-this.Y)/b,(z1-this.Z)/b)
  }
  private link(id:number,base:number,x:number,y:number,z:number,xx:number,yx:number,zx:number,
               xy:number,yy:number,zy:number) {
    this.affine(id,base,x,y,z,xx,xy,yx*zy-zx*yy,yx,yy,zx*xy-xx*zy,zx,zy,xx*yy-yx*xy)
  }
  /** Stretch a unit-length +Y segment between two points. */
  cord(id:number,base:number,x:number,y:number,z:number,tx:number,ty:number,tz:number) {
    const a=tx-x,b=ty-y,c=tz-z
    const i=1/(sqrt(b*b+c*c)||1),j=1/(sqrt(a*a+b*b+c*c)||1)
    this.affine(id,base,x,y,z,0,a,(b*b+c*c)*i*j,c*i,b,-a*b*i*j,-b*i,c,-a*c*i*j)
  }
}
export const r=new Rig()


