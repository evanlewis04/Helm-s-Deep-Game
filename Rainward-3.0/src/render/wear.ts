import {cap,mix,Random,smooth} from '../sim/core'

/** One tile, linear data. RG encode small-scale relief, B pooled dirt and
 * A chipped edges. All channels are centred on .5 so the last mip has
 * almost no effect on distant companies. ~1.33 MiB including the mips. */
export function wearTile(){
 const n=512,r=new Random(14467),field=new Float32Array(n*n),cuts=new Float32Array(n*n)
 const result=new Uint8Array(n*n*4)
 const at=(x:number,y:number)=>(x&511)+((y&511)<<9)
 let amp=.37
 for(let scale=32;scale>=1;scale/=2){
   const m=n/scale
   const raw=Float32Array.from({length:m*m},()=>r.next()*2-1)
   for(let y=0;y<n;y++){
     const b=Math.floor(y/scale),j=smooth(y/scale-b),v=b*m,w=((b+1)%m)*m
     for(let x=0;x<n;x++){
       const a=Math.floor(x/scale),i=smooth(x/scale-a),c=(a+1)%m
       field[y*n+x]+=amp*mix(mix(raw[v+a],raw[v+c],i),mix(raw[w+a],raw[w+c],i),j)
     }
   }
   amp*=.841
 }
 // Chipped filaments, with a high lip only on one side of each groove.
 for(let i=0;i<384;i++){
   const a=r.range(-1.9,1.7),dx=Math.cos(a),dy=Math.sin(a)
   const x=r.int(n),y=r.int(n),length=r.range(3,i%7?27:97),depth=r.range(.37,1)
   for(let j=0;j<length;j++){
     const u=Math.round(x+j*dx),v=Math.round(y+j*dy)
     const h=Math.sin(Math.PI*j/length)*depth*r.range(.69,1.17)
     cuts[at(u,v)]-=h;cuts[at(u-Math.round(dy),v+Math.round(dx))]+=h*.67
   }
 }
 for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i++){
   const dx=field[at(x+1,y)]-field[at(x-1,y)],dy=field[at(x,y+1)]-field[at(x,y-1)]
   const tooth=r.next()-.5
   result[i*4]=255*cap(.5+dx*.71+cuts[i]*.45+tooth*.16)
   result[i*4+1]=255*cap(.5+dy*.71+cuts[i]*.35-tooth*.16)
   result[i*4+2]=255*cap(.5+field[i]*.92+tooth*.16)
   result[i*4+3]=255*cap(.5+cuts[i]*.86+.073*((x+y+(y>>2))%4-1.5))
 }
 return result
}
