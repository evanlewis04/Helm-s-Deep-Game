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

/** Insert a Catmull–Rom midpoint between controls. Reserve this for a few
 * near hair and fabric silhouettes where straight chords catch the rim. */
export function sweep(g:Forge,points:V[],widths:number[],c:C,n=5){
  const q:V[]=[],r:number[]=[]
  for(let i=0;i<points.length-1;i++){
    const a=points[i-1]??points[i],b=points[i],d=points[i+1],e=points[i+2]??d
    const p=(k:number)=>(9*(b[k]+d[k])-a[k]-e[k])/16
    q.push(b,[p(0),p(1),p(2)]);r.push(widths[i],.5*(widths[i]+widths[i+1]))
  }
  q.push(points.at(-1)!);r.push(widths.at(-1)!)
  path(g,q,r,c,n)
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

/** The tied sheaf and the assault columns' broken hooked prongs.
 * Coarse arms stay legible on a shield at sword distance. */
export function mark(g:Forge,f:Map2,c:C,foe=false,full=true,drape=false){
  // Split long strokes where they cross folds. A single broad triangle
  // chords through the fabric as a mantle flexes.
  const piece=(a:XY,b:XY,d:XY,e:XY,flip=false)=>{
    if(!drape){
      if(flip)g.quad(f(...a),f(...e),f(...d),f(...b),c)
      else g.quad(f(...a),f(...b),f(...d),f(...e),c)
      return
    }
    const span=(u:XY,v:XY)=>Math.max(1,Math.ceil(Math.abs(u[0]-v[0])*6+Math.abs(u[1]-v[1])*1.7))
    const n=Math.max(span(a,b),span(d,e)),m=Math.max(span(a,e),span(b,d))
    patch(g,n,m,(u,v)=>{
      const q=(i:number)=>((1-u)*a[i]+u*b[i])*(1-v)+((1-u)*e[i]+u*d[i])*v
      return f(q(0),q(1))
    },c,flip)
  }
  const stroke=(x:number,y:number,length:number,width:number,angle=0)=>{
    const dx=Math.sin(angle),dy=Math.cos(angle)
    piece([x+dy*width,y-dx*width],[x+dx*length,y+dy*length],
      [x-dy*width,y+dx*width],[x-dx*length,y-dy*length])
  }
  if(foe){
    for(const s of [-1,1]){
      const quad=(a:XY,b:XY,d:XY,e:XY)=>piece(a,b,d,e,s<0)
      quad([s*.061,-.926],[s*.634,-.109],[s*.469,.146],[s*.157,-.416])
      quad([s*.469,.146],[s*.634,-.109],[s*.774,.761],[s*.517,.591])
      if(full){
        const a=f(s*.517,.591),b=f(s*.774,.761),d=f(s*.294,.823)
        if(s>0)g.tri(a,b,d,c);else g.tri(a,d,b,c)
        stroke(s*.31,-.724,.166,.049,s*.496)
      }
    }
    stroke(0,.247,.499,.093,.07)
    return
  }
  for(let i=-2;i<=2;i++){
    const q=Math.abs(i),x=i*.327,y=.813-.183*q
    const a=Math.atan2(x,y+.346)
    stroke(x*.389,(y-.43)*.43,.444+.071*(2-q),.042,a)
    stroke(x,y,.316,.107,a)
    if(full){
      for(const s of [-1,1])stroke(x-.157*Math.sin(a)+.087*s,y-.173*Math.cos(a),.138,.05,a+s*.451)
    }
  }
  for(const s of [-1,1]){
    stroke(s*.147,-.657,.363,.079,-s*.374)
    stroke(s*.173,-.337,.203,.067,s*1.52)
  }
  stroke(0,-.676,.403,.081)
}
