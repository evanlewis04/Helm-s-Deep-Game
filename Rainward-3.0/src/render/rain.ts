import {cap,Random,smooth,type Vec} from '../sim/core'
import {stair} from '../sim/field'
import {roofOver} from '../sim/quarters'
import type {Battle} from '../sim/battle'
import type {Company} from './company'
import type {Light} from './light'
import type {Sprites} from './weather'
import type {Vector3} from '@babylonjs/core/Maths/math.vector'

const wrap=(x:number,size:number)=>x-Math.floor(x/size)*size
const sheltered=(x:number,y:number,z:number)=>y<14.9&&x< -22&&x> -32.4&&z>-3.21&&z<3.44||under(x,y,z)
const under=(x:number,y:number,z:number)=>{const h=z<-20&&roofOver(x,z);return !!h&&y<h.y+h.ridge-.7}
/**
 * Rain is a tiled world volume. The wraps only occur beyond the fading
 * boundary so the streaks keep a stable direction as the player turns.
 * Impact splashes are sampled independently, on exposed walk surfaces.
 */
export class Rain {
 private drops:Float32Array
 private amount:number
 private density:number
 constructor(private sun:Light){
   this.density=sun.options.preset==='low'?.57:sun.options.preset==='high'?1.48:1
   this.amount=Math.round(3072*this.density)
   const seed=new Random(6143)
   const table=this.drops=new Float32Array(this.amount*8)
   for(let i=0;i<table.length;i+=8){
     table[i]=seed.range(-16,16);table[i+1]=seed.range(-10,10);table[i+2]=seed.range(-16,16)
     table[i+3]=seed.range(15.3,21.87);table[i+4]=seed.range(.108,.273);table[i+5]=seed.next()
     table[i+6]=seed.range(-.047,.055);table[i+7]=seed.range(-.048,.033)
   }
 }
 update(b:Battle,c:Company,fire:Sprites,time:number,eye:Vector3,dir:Vector3,rx:number,rz:number,drains:Vec[]){
   const amount=1-smooth((b.d.dawn-.25)/.61)
   if(amount<.005)return
   const table=this.drops,n=Math.ceil(this.amount*amount)*8
   const gust=Math.sin(time*.88)*.326+Math.cos(time*1.33)*.145
   const windX=4.03*time+gust,windZ=1.27*time-.53*gust
   const ex=eye.x,ey=eye.y,ez=eye.z,lamps=this.sun.lamps
   const intensity=amount*(1+this.sun.weather.z*.86)
   const lamp=(x:number,y:number,z:number)=>{
     let result=0
     for(let k=0;k<12;k+=4){
       const q=(lamps[k]-x)**2+(lamps[k+1]-y)**2+(lamps[k+2]-z)**2
       if(q<14)result+=.036*lamps[k+3]*(1-q/14)**2
     }
     return cap(result)
   }
   for(let i=0;i<n;i+=8){
     const x=wrap(table[i]-windX-ex+16,32)-16,z=wrap(table[i+2]-windZ-ez+16,32)-16
     const y=wrap(table[i+1]-time*table[i+3]-ey+10,20)-10
     const d=x*dir.x+y*dir.y+z*dir.z
     if(d<1.12||d>17.68)continue
     const xx=ex+x,zz=ez+z,yy=ey+y
     if(!c.inView(xx,yy,zz,.31)||sheltered(xx,yy,zz))continue
     const ground=b.field.height(xx,zz)
     if(yy<ground+.045)continue
     const h=Math.min(table[i+4],yy-ground)
     const mix=table[i+5],width=cap(d*.00118,.00267,.018)*(.81+mix*.4)
     const fade=cap((d-1.1)*.55)*cap((16-Math.max(Math.abs(x),Math.abs(z)))*.55)*cap(10-Math.abs(y))
     const power=(.05+.137*mix*mix)*fade*intensity
     const warm=lamp(xx,yy,zz)
     fire.add(xx,yy,zz,rx*width,0,rz*width,h*(.215+table[i+6]),h,h*(.063+table[i+7]),3,0,
       [.586+warm*1.65,.732+warm*.324,.883-warm*.23,power])
   }
   // Ring and crown impulses sit on the stone rather than facing the eye.
   // A second tile keeps the impact density high in the first few metres.
   const count=Math.round(246*this.density*amount)*8
   for(let i=0;i<count;i+=8){
     const t=time*(2.81+table[i+5]*.89)+table[i+3]
     const k=Math.floor(t),age=t-k
     const x=ex+wrap(table[i]+k*3.76-ex+7.8,15.6)-7.8
     const z=ez+wrap(table[i+2]-k*4.59-ez+7.8,15.6)-7.8
     const y=b.field.height(x,z)+.041
     if(sheltered(x,y,z)||!c.inView(x,y,z,.16)||stair(x,z)||!b.field.walkable(x,z))continue
     if(Math.abs(ey-y)>7.1||Math.abs(b.field.height(x+.14,z+.14)-y)>.12)continue
     const warm=lamp(x,y,z)
     const strength=(.16+.21*table[i+5])*amount
     if(age<.47){
       const h=.024+.033*Math.sin(age*6.62)
       fire.add(x,y+h,z,rx*.082,0,rz*.082,0,h,0,6,table[i],[.62+warm*1.46,.744+warm*.51,1,(1-age/.47)*strength])
     }
     const r=.028+.109*age
     const slope=cap(b.field.height(x,z+r)-y+.041,-r*.46,r*.46)
     fire.add(x,y,z,r,0,0,0,slope,r,5,0,[.52+warm*1.57,.72+warm*.49,.91,(1-age)*strength*.48])
   }
   for(const spout of drains){
     const {x,y,z}=spout
     if(b.field.broken&&x<18&&x>8)continue
     if(!c.inView(x,y-3.5,z,4.5)||Math.abs(x-ex)>25||Math.abs(z-ez)>24)continue
     for(let i=0;i<10;i++){
       const t=wrap(time*.736+i*.1+x*.23,1)
       const ox=x-.65*t*t+Math.sin(1.13*i)*.054
       const oz=z+.91*t-.41*t*t
       const h=.117+.17*t
       fire.add(ox,y-h-t*t*7.82,oz,rx*.019,0,rz*.019,.011,h,-.015,3,0,[.49,.651,.72,.24*amount*(1-t*.91)])
     }
   }
 }
}
