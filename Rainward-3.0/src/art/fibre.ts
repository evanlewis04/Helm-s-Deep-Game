import {cross,mul,unit,tint,vadd,vsub,type Forge,type C,type V} from './mesh'
import {HAIR} from './livery'
const {sin,cos,PI}=Math

/** Flattened tapered locks. A parallel-transported cross section keeps the
 * light streak and the undercut on the same side around a bend. */
export function lock(g:Forge,points:V[],widths:number[],dye:C,thin=.44,sides=5,across:V=[1,0,0]){
 if(points.length>4&&sides>=4){
   const p:V[]=[],r:number[]=[]
   for(let i=0;i<points.length-1;i++){
     const a=points[i-1]??points[i],b=points[i],c=points[i+1],d=points[i+2]??c
     const q=(k:number)=>(9*(b[k]+c[k])-a[k]-d[k])/16
     p.push(b,[q(0),q(1),q(2)]);r.push(widths[i],.5*(widths[i]+widths[i+1]))
   }
   p.push(points.at(-1)!);r.push(widths.at(-1)!)
   points=p;widths=r
 }
 let prev:number[]=[]
 for(let i=0;i<points.length;i++){
   const p=points[i],d=unit(vsub(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)]))
   let front=unit(cross(across,d))
   if(!front.some(x=>Math.abs(x)>.01))front=unit(cross([0,0,1],d))
   across=cross(d,front)
   const row:number[]=[]
   for(let j=0;j<sides;j++){
     const a=j*2*PI/sides,w=widths[i]
     const q=vadd(p,vadd(mul(across,sin(a)*w),mul(front,cos(a)*w*thin)))
     const c=tint(dye,(.91+.26*Math.abs(sin(a*1.4+.6))-.17*(j===1?1:0))*(i===0?.68:1))
     row.push(g.vertex(q,c))
   }
   if(i)for(let j=0;j<sides;j++){
     const k=(j+1)%sides
     g.face(prev[j],prev[k],row[k]);g.face(prev[j],row[k],row[j])
   }
   prev=row
 }
}

/** Lay overlapping tufts on an ellipse. Each one has a lit ridge and a
 * dark root, with irregular edges on both the camera and shield side. */
export function pelt(g:Forge,base:(a:number,i:number)=>V,r:number,dye:C,rows=3,count=35,start=0,sweep=2*PI){
 for(let row=0;row<rows;row++)for(let i=0;i<count;i++){
   const phase=i*117.91+row*14.87,a=start+(i+.491*row+.241*sin(phase))*sweep/count
   const sx=sin(a),sz=cos(a),dx=cos(a),dz=-sin(a)
   const h=r*(.81+.31*sin(phase*3)+.21*cos(phase*4))
   const w=r*(.227+.105*cos(phase*5)),tilt=.3*sin(phase)+.13
   const [x,y,z]=base(a,row)
   const point=(v:number,t:number,d:number):V=>[x+sx*h*d+dx*(tilt*v*h+t*w),y-v*h,z+sz*h*d+dz*(tilt*v*h+t*w)]
   const c:C=[dye[0],dye[1],dye[2],HAIR]
   const ink=tint(c,1.01+.25*sin(phase+.2)+.13*cos(phase*1.87))
   const top=g.vertex(point(0,0,0),tint(ink,.52))
   const l=g.vertex(point(.46,-1,.27),tint(ink,.68)),m=g.vertex(point(.39,.17,.62),tint(ink,1.15))
   const q=g.vertex(point(.37,1,.29),tint(ink,.78)),tip=g.vertex(point(1,0,.61),tint(ink,1.19))
   g.face(top,l,m);g.face(top,m,q);g.face(l,tip,m);g.face(m,tip,q)
   g.face(top,q,l);g.face(q,tip,l)
 }
}
