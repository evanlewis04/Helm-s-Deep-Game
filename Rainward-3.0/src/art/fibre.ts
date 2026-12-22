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

/** Fur grows in small clumps. Each clump fans into slim guard hairs that
 * leave the hide, bend under their own weight and pale towards the tip. */
export function pelt(g:Forge,base:(a:number,i:number)=>V,r:number,dye:C,rows=3,count=35,start=0,sweep=2*PI){
 const c:C=[dye[0],dye[1],dye[2],HAIR]
 for(let row=0;row<rows;row++)for(let i=0;i<count;i++){
   const phase=i*117.91+row*14.87,a=start+(i+.491*row+.241*sin(phase))*sweep/count
   const [x,y,z]=base(a,row),clump=1+.26*sin(phase*1.7),swirl=.34*sin(a*5+row)+.16*sin(phase)
   for(let k=0;k<(g.plain?3:6);k++){
     const q=phase*3.1+k*2.399,b=a+.052*sin(q)*(r/.07),sx=sin(b),sz=cos(b)
     const h=r*(.93+.33*sin(q*1.9))*clump,w=r*(.043+.019*cos(q*2.3))*(g.plain?1.8:1),lean=swirl+.27*cos(q)
     const at=(v:number,t:number,out:number):V=>[x+(sx-sin(a))*r*.9+sx*h*out+sz*(lean*h*v+t*w),y+.18*r*cos(q*1.3)-h*v,z+(sz-cos(a))*r*.9+sz*h*out-sx*(lean*h*v+t*w)]
     const ink=tint(c,1.05+.27*sin(phase)+.2*cos(q*3))
     const A=g.vertex(at(-.08,-1,.03),tint(ink,.38)),B=g.vertex(at(-.08,1,.03),tint(ink,.38))
     const C=g.vertex(at(.4,-1.1,.31),tint(ink,.86)),D=g.vertex(at(.4,1.1,.31),tint(ink,1.02))
     const E=g.vertex(at(.78,-.6,.41),tint(ink,1.22)),F=g.vertex(at(.78,.6,.41),tint(ink,1.32)),T=g.vertex(at(1.13,0,.35),tint(ink,1.5))
     g.face(C,D,B);g.face(C,B,A);g.face(E,F,D);g.face(E,D,C);g.face(T,F,E)
   }
 }
}
