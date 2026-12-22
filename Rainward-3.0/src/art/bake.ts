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
