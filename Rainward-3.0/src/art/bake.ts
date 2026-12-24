import {JOINTS,type Look,type Model} from './types'
import {pose} from './motion'
import {groupOf,surfaceOf} from './dress'

/** Contact shading and edge wear, baked once into the vertex dyes.
 * Overlapping plates, straps and hoods darken what lies beneath them.
 * Convex metal is rubbed bright, while seams and folds collect dirt. */
const cell=.021,W=104,H=118,D=92
const grid=new Uint8Array(W*H*D),matrix=new Float32Array(JOINTS*12)
const rays:number[][]=[]
for(let i=0;i<26;i++){
 const y=1-(i+.5)/13,r=Math.sqrt(1-y*y),a=i*2.39996
 rays.push([r*Math.cos(a),y,r*Math.sin(a)])
}
const cellOf=(x:number,y:number,z:number)=>{
 const i=Math.floor(x/cell+W/2),j=Math.floor(y/cell+3),k=Math.floor(z/cell+D/2)
 return i<0||j<0||k<0||i>=W||j>=H||k>=D?-1:(j*D+k)*W+i
}
// Weapons, hands and shields swing clear of the body. They receive shading
// from themselves only, and never leave a stain on the chest behind them.
const loose=new Set([5,8,15,16,19,21,22])
export function bake(m:Model,look:Look){
 const {positions:p,normals:n,colors:c,joints:q,indices:t}=m,count=q.length
 const bend=new Float32Array(count),links=new Float32Array(count)
 for(let k=0;k<t.length;k+=3)for(let e=0;e<3;e++){
   const a=t[k+e],b=t[k+(e+1)%3]
   const x=p[3*a]-p[3*b],y=p[3*a+1]-p[3*b+1],z=p[3*a+2]-p[3*b+2],l=Math.hypot(x,y,z)
   if(l<1e-6)continue
   bend[a]+=(n[3*a]*x+n[3*a+1]*y+n[3*a+2]*z)/l;links[a]++
   bend[b]-=(n[3*b]*x+n[3*b+1]*y+n[3*b+2]*z)/l;links[b]++
 }
 pose(look,{time:0,stride:0,speed:0,action:'idle',progress:0,variant:0,aim:0,mounted:false,style:0},matrix)
 const w=new Float32Array(count*3),v=new Float32Array(count*3)
 for(let i=0;i<count;i++){
   const o=q[i]*12,x=p[3*i],y=p[3*i+1],z=p[3*i+2]
   const a=n[3*i],b=n[3*i+1],d=n[3*i+2]
   for(let r=0;r<3;r++){
     const e=o+r*4
     w[3*i+r]=matrix[e]*x+matrix[e+1]*y+matrix[e+2]*z+matrix[e+3]
     v[3*i+r]=matrix[e]*a+matrix[e+1]*b+matrix[e+2]*d
   }
 }
 grid.fill(0)
 for(let k=0;k<t.length;k+=3){
   const a=t[k]*3,b=t[k+1]*3,d=t[k+2]*3
   if(loose.has(q[t[k]])||groupOf(c[4*t[k]+3]))continue
   const span=Math.max(Math.hypot(w[a]-w[b],w[a+1]-w[b+1],w[a+2]-w[b+2]),Math.hypot(w[a]-w[d],w[a+1]-w[d+1],w[a+2]-w[d+2]))
   const steps=Math.min(14,Math.max(1,Math.ceil(span/cell)))
   for(let i=0;i<=steps;i++)for(let j=0;j<=steps-i;j++){
     const u=i/steps,s=j/steps,o=1-u-s
     const id=cellOf(w[a]*o+w[b]*u+w[d]*s,w[a+1]*o+w[b+1]*u+w[d+1]*s,w[a+2]*o+w[b+2]*u+w[d+2]*s)
     if(id>=0)grid[id]=1
   }
 }
 for(let i=0;i<count;i++){
   const code=surfaceOf(c[4*i+3])
   if(code>1&&code<5)continue
   let open=1
   if(!loose.has(q[i])){
     const nx=v[3*i],ny=v[3*i+1],nz=v[3*i+2]
     const x=w[3*i]+nx*.034,y=w[3*i+1]+ny*.034,z=w[3*i+2]+nz*.034
     let seen=0,hidden=0
     for(const [a,b,d] of rays){
       const facing=a*nx+b*ny+d*nz
       if(facing<.26)continue
       seen+=facing
       for(let s=0;s<5;s++){
         const l=.014+.031*s,id=cellOf(x+a*l,y+b*l,z+d*l)
         if(id>=0&&grid[id]){hidden+=facing*(1-s*.15);break}
       }
     }
     if(seen)open=1-.72*hidden/seen
   }
   const k=links[i]?bend[i]/links[i]:0,metal=code>.2&&code<=1
   const eye=code<-5.12
   let shade=eye?.72+.28*open:open*(1+Math.min(0,k)*(metal?1.5:1.1))
   // A face under a helm keeps enough light to read.
   if(code<=-.9&&code>-1.4)shade=.34+.66*shade
   if(metal)shade*=1+Math.min(.62,Math.max(0,k-.07)*1.9)
   for(let j=0;j<3;j++)c[4*i+j]=Math.min(1,c[4*i+j]*Math.max(.2,shade))
 }
}

/** Put the outer pieces of a figure first. He is lit twice over otherwise: the
 * head before the helm that hides it, the body before the coat and the shield.
 * Which corner belongs to which triangle, and so the picture, stay the same. */
export function outward(m:Model,look:Look){
 const {positions:p,joints:q,indices:t}=m,count=q.length
 pose(look,{time:0,stride:0,speed:0,action:'idle',progress:0,variant:0,aim:0,mounted:false,style:0},matrix)
 const w=new Float32Array(count*3),up=new Int32Array(count)
 for(let i=0;i<count;i++){
   up[i]=i
   for(let r=0;r<3;r++){const e=q[i]*12+r*4;w[3*i+r]=matrix[e]*p[3*i]+matrix[e+1]*p[3*i+1]+matrix[e+2]*p[3*i+2]+matrix[e+3]}
 }
 // Triangles that share corners form one piece, and a piece stays whole.
 const root=(a:number)=>{while(up[a]!==a)a=up[a]=up[up[a]];return a}
 for(let k=0;k<t.length;k+=3){const a=root(t[k]);up[root(t[k+1])]=a;up[root(t[k+2])]=a}
 const pieces=new Map<number,{at:number[];out:number;area:number}>()
 for(let k=0;k<t.length;k+=3){
   const id=root(t[k]),a=3*t[k],b=3*t[k+1],c=3*t[k+2]
   let g=pieces.get(id)
   if(!g)pieces.set(id,g={at:[],out:0,area:0})
   const ux=w[b]-w[a],uy=w[b+1]-w[a+1],uz=w[b+2]-w[a+2],vx=w[c]-w[a],vy=w[c+1]-w[a+1],vz=w[c+2]-w[a+2]
   // The triangles are wound for a left-handed world, hence the turned cross.
   const nx=uz*vy-uy*vz,ny=ux*vz-uz*vx,nz=uy*vx-ux*vy
   g.at.push(k);g.out+=w[a]*nx+(w[a+1]-1.05)*ny+w[a+2]*nz;g.area+=Math.hypot(nx,ny,nz)
 }
 const order=[...pieces.values()].sort((a,b)=>b.out/(b.area||1)-a.out/(a.area||1)),out=t.slice()
 let n=0
 for(const g of order)for(const k of g.at){out[n++]=t[k];out[n++]=t[k+1];out[n++]=t[k+2]}
 return out
}
