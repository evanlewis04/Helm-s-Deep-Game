import { type V, type C, Forge, vsub, vadd, mul, unit, cross, tint, TAU } from './mesh'

export type XY=[number,number]
export type Map2=(x:number,y:number)=>V

/** Extrude a convex counterclockwise outline along its local z axis. */
export function plaque(g:Forge,outline:XY[],z:number,thickness:number,c:C,bevel=.08,edge=tint(c,1.27)){
  let u=0,v=0
  for(const p of outline){u+=p[0];v+=p[1]}
  u/=outline.length;v/=outline.length
  for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length]
    const p:V=[a[0],a[1],z],q:V=[b[0],b[1],z]
    const r:V=[a[0],a[1],z-thickness],s:V=[b[0],b[1],z-thickness]
    const A:V=[a[0]*(1-bevel)+bevel*u,a[1]*(1-bevel)+bevel*v,z+thickness*.19]
    const B:V=[b[0]*(1-bevel)+bevel*u,b[1]*(1-bevel)+bevel*v,z+thickness*.19]
    g.quad(r,s,q,p,tint(c,.76))
    if(bevel)g.quad(p,q,B,A,edge)
    g.tri([u,v,A[2]],A,B,c)
    g.tri([u,v,r[2]],s,r,tint(c,.91))
  }
}

export function path(g:Forge,points:V[],radius:number|number[],c:C,n=5,cap=false){
  let prev:number[]=[],axis:V|undefined
  for(let i=0;i<points.length;i++){
    const p=points[i],d=unit(vsub(points[Math.min(points.length-1,i+1)],points[Math.max(0,i-1)]))
    if(!axis)axis=Math.abs(d[0])>.85?[0,1,0]:[1,0,0]
    const z=unit(cross(axis,d));axis=cross(d,z)
    const r=typeof radius==='number'?radius:radius[i]
    const row:number[]=[]
    for(let j=0;j<n;j++){
      const a=j*TAU/n
      const v=vadd(p,vadd(mul(axis,r*Math.sin(a)),mul(z,r*Math.cos(a))))
      row.push(g.vertex(v,c))
    }
    if(i)for(let j=0;j<n;j++){
      const k=(j+1)%n
      g.face(prev[j],prev[k],row[k]);g.face(prev[j],row[k],row[j])
    }
    if(cap&&(i===0||i===points.length-1))for(let j=1;j<n-1;j++){
      if(!i)g.face(row[0],row[j+1],row[j]);else g.face(row[0],row[j],row[j+1])
    }
    prev=row
  }
}

/** Tessellated two-parameter cloth / plate surface. Coordinates range from 0..1. */
export function patch(g:Forge,n:number,m:number,f:Map2,c:C|((u:number,v:number)=>C),reverse=false){
  let prev:number[]=[]
  for(let j=0;j<=m;j++){
    const row:number[]=[]
    for(let i=0;i<=n;i++){
      const u=i/n,v=j/m
      row.push(g.vertex(f(u,v),typeof c==='function'?c(u,v):c))
      if(!i||!j)continue
      if(reverse){
        g.face(prev[i-1],row[i],prev[i]);g.face(prev[i-1],row[i-1],row[i])
      }else{
        g.face(prev[i-1],prev[i],row[i]);g.face(prev[i-1],row[i],row[i-1])
      }
    }
    prev=row
  }
}

export function ray(g:Forge,f:Map2,c:C,x:number,y:number,length:number,width:number,angle=0) {
  const dx=Math.sin(angle),dy=Math.cos(angle)
  const a=f(x-dx*length,y-dy*length),b=f(x+dy*width,y-dx*width)
  const d=f(x-dy*width,y+dx*width),e=f(x+dx*length,y+dy*length)
  // Split across the short axis to keep the middle on a cambered surface.
  g.quad(b,e,d,a,c)
}

/** Greywake's two rising half-suns and the two angular tusks of the Ash Fleet. */
export function mark(g:Forge,f:Map2,c:C,foe=false,full=true){
  if(foe){
    for(const s of [-1,1]){
      const a=f(s*.08,-.86),b=f(s*.83,.17),d=f(s*.7,.77),e=f(s*.41,.06)
      if(s>0)g.quad(a,b,d,e,c);else g.quad(a,e,d,b,c)
      if(full)ray(g,f,c,s*.31,.62,.34,.104,-s*.077)
    }
    ray(g,f,c,0,.07,.41,.124)
    return
  }
  ray(g,f,c,0,-.03,1.21,.086)
  const n=full?12:8
  for(let i=0;i<n;i++){
    const a=TAU*(i+.5)/n,r=.57,l=full?.17:.2,w=full?.069:.093
    ray(g,f,c,Math.sin(a)*r,Math.cos(a)*r,l,w,a)
    const x=Math.sin(a)*.274,y=Math.cos(a)*.274
    const b=a+TAU/n
    const x2=Math.sin(b)*.274,y2=Math.cos(b)*.274
    if(Math.sign(x)===Math.sign(x2))g.tri(f(Math.sign(x)*.087,0),f(x2,y2),f(x,y),c)
  }
}
