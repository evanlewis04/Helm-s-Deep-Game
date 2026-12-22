/** A small spatial index of masonry and props, solely for the shoulder camera.
 * It is independent of the walk surface, which deliberately smooths stair treads.
 * Three sets let the spillway blocks disappear exactly when the partial ruins appear. */
type Box={x:number;y0:number;y1:number;z:number;a:number;b:number;cs:number;sn:number;round:boolean;state:number}
const cell=(x:number,z:number)=>(Math.floor(x*.25)+60)*256+Math.floor(z*.25)+60
export class Clearance {
 bins=new Map<number,Box[]>()
 add(group:string,x:number,y:number,z:number,w:number,h:number,d:number,yaw:number,round=false){
   if(w<.21&&d<.21||h<.27||y-h*.5>16||y+h*.5<.62||group==='Valley'||group.startsWith('Ladder')||group==='Tide gate'||group==='Field gear')return
   const a=w*.5+.2,b=d*.5+.2,cs=Math.cos(yaw),sn=Math.sin(yaw)
   const state=group==='The broken flank'?2:group==='Sealed spillway'?1:0
   const box:Box={x,y0:y-h*.5-.16,y1:y+h*.5+.16,z,a,b,cs,sn,round,state}
   const dx=Math.abs(cs)*a+Math.abs(sn)*b,dz=Math.abs(sn)*a+Math.abs(cs)*b
   for(let i=Math.floor((x-dx)*.25);i<=Math.floor((x+dx)*.25);i++)
     for(let j=Math.floor((z-dz)*.25);j<=Math.floor((z+dz)*.25);j++){
       const key=cell(i*4,j*4)
       let list=this.bins.get(key)
       if(!list){list=[];this.bins.set(key,list)}
       list.push(box)
     }
 }
 blocked(x:number,y:number,z:number,broken:boolean){
   const list=this.bins.get(cell(x,z))
   if(!list)return false
   for(let i=0;i<list.length;i++){
     const b=list[i]
     if(b.state!==0&&b.state!==(broken?2:1)||y<b.y0||y>b.y1)continue
     const dx=x-b.x,dz=z-b.z
     if(b.round?dx*dx+dz*dz<b.a*b.a:
       Math.abs(dx*b.cs-dz*b.sn)<b.a&&Math.abs(dx*b.sn+dz*b.cs)<b.b)return true
   }
   return false
 }
}

