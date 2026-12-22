import {cap,Random} from '../sim/core'

/** Height fields for the four near-surface materials, one per channel:
 * R twill cloth, G pebbled hide, B skin pores, A hammered and scored steel.
 * Everything wraps. Heights are centred near .5, so distant mips are neutral. */
export function fibreTile(){
 const n=512,r=new Random(90217),out=new Uint8Array(n*n*4)
 const put=(i:number,k:number,v:number)=>{out[i*4+k]=255*cap(v)}
 // Twill: every weft thread passes over two warps, offset by one each row.
 const threads=64,step=n/threads
 const slub=Float32Array.from({length:threads*2},()=>r.range(-.1,.1))
 const fuzz=Float32Array.from({length:n*n},()=>r.next()-.5)
 for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i++){
   const a=Math.floor(x/step),b=Math.floor(y/step),u=x/step-a-.5+.5/step,v=y/step-b-.5+.5/step
   const over=((a+b)&3)<2
   const h=over?Math.cos(u*2.7)*(.83+.17*Math.cos(v*2)):Math.cos(v*2.7)*(.83+.17*Math.cos(u*2))
   put(i,0,.13+.6*h+(over?slub[a]:slub[b+threads])+fuzz[i]*.17)
 }
 // Wrapped cellular distance. Returns first and second nearest feature.
 const cells=(count:number,jitter:number)=>{
   const px=Float32Array.from({length:count*count},()=>.5+r.range(-jitter,jitter)),py=Float32Array.from(px,()=>.5+r.range(-jitter,jitter))
   return (x:number,y:number):[number,number,number]=>{
     const u=x/n*count,v=y/n*count,a=Math.floor(u),b=Math.floor(v)
     let one=9,two=9,id=0
     for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
       const k=((b+j+count)%count)*count+(a+i+count)%count
       const d=Math.hypot(a+i+px[k]-u,b+j+py[k]-v)
       if(d<one){two=one;one=d;id=k}else if(d<two)two=d
     }
     return [one,two,id]
   }
 }
 const grain=cells(38,.42),crease=cells(7,.48),pore=cells(62,.45),patch=cells(17,.46),dent=cells(9,.49)
 const steel=new Float32Array(n*n)
 for(let k=0;k<620;k++){
   const a=k%5?r.range(-.5,.5):r.range(-1.7,1.7),dx=Math.cos(a),dy=Math.sin(a),x=r.int(n),y=r.int(n)
   const length=r.range(5,k%9?46:190),depth=r.range(.07,k%13?.23:.52)
   for(let j=0;j<length;j++){
     const h=depth*Math.sin(Math.PI*j/length),u=(Math.round(x+j*dx)+n*4)%n,v=(Math.round(y+j*dy)+n*4)%n
     steel[v*n+u]-=h
     steel[((v+1)%n)*n+u]+=h*.45
   }
 }
 for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i++){
   const [g1,g2,id]=grain(x,y),[c1,c2]=crease(x,y),[p1,p2]=pore(x,y),[q1,q2]=patch(x,y),[d1]=dent(x,y)
   const crack=cap((c2-c1)*9),bead=cap((g2-g1)*2.6)
   put(i,1,.1+.62*Math.sqrt(bead)*(.45+.55*crack)+.1*((id*7)%5/5-.5)+fuzz[i]*.07)
   put(i,2,.17+.42*cap((p2-p1)*2.2)+.2*cap((q2-q1)*5)-.21*Math.exp(-p1*p1*38)*(((x>>5)+(y>>5))%3?.4:1)+fuzz[i]*.09)
   put(i,3,.47+steel[i]+.19*(d1-.45)+fuzz[i]*.06)
 }
 return out
}
