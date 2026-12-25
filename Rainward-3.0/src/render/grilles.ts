import type {Mesh} from '@babylonjs/core/Meshes/mesh'
import {cap} from '../sim/core'
import {GOAT,grilles,surface,type Grille} from '../sim/field'
import {WINCH} from '../sim/postern'
import type {Battle} from '../sim/battle'
import type {Light} from './light'
import {Stonework,paint,mul} from './masonry'

const iron=paint(.5,.55,.58),oak=paint(.72,.62,.53),dark=paint(.44,.4,.37),brass=paint(1.5,1.1,.6)
const stone=paint(.86,.88,.9),worn=paint(1.08,1.07,1.02),rock=paint(.62,.67,.7)
/** How high the bars stand, and how far a guard's approach lifts them. */
const TALL=3.05,NEAR=2.7

/** The grilles that keep the host to the ground it has won, the forgotten
 * stair, and the winch that holds the bar of the gate. */
export class Grilles {
 private bars:{g:Grille;meshes:Mesh[];up:number}[]=[]
 private drum:Mesh[]=[];private spin=0
 constructor(sun:Light){
   this.stair(sun)
   const frames=new Stonework(sun,'Grille frames',true)
   for(const g of grilles)this.bars.push({g,meshes:this.grille(sun,frames,g),up:0})
   frames.build()
   this.winch(sun)
 }
 private grille(sun:Light,f:Stonework,g:Grille){
   const s=new Stonework(sun,'Field gear',true)
   const x=-(g.x0+g.x1)/2,z=(g.z0+g.z1)/2,along=g.x1-g.x0>g.z1-g.z0
   const goat=g.opens==='postern',arch=g.name==='Side arch'
   const y=surface(-x,z,false),half=goat?1.45:arch?.96:g.name==='Wall walk'?.92:g.name==='Upper ramp'?3.86:2.86
   // u runs across the way, whichever way that is.
   const put=(to:Stonework,m:'oak'|'iron'|'flagstone',u:number,h:number,w:number,t:number,d:number,tint=iron)=>
     along?to.box(m,x+u,y+h,z,w,t,d,tint):to.box(m,x,y+h,z+u,d,t,w,tint)
   const n=Math.round(half*2/.34)
   for(let i=0;i<=n;i++){
     const u=-half+i*half*2/n
     put(s,'iron',u,TALL/2,.07,TALL,.07)
     along?s.pole('iron',[x+u,y,z],[x+u,y-.16,z],.05,iron,5,.008):s.pole('iron',[x,y,z+u],[x,y-.16,z+u],.05,iron,5,.008)
   }
   for(const h of [.34,1.18,2.02,2.86])put(s,'oak',0,h,half*2+.1,.15,.13,oak)
   for(let i=0;i<n;i+=2)for(const h of [1.18,2.02])put(s,'iron',-half+(i+.5)*half*2/n,h,.09,.09,.17,brass)
   const meshes=s.build()
   if(arch)return meshes
   // Two posts and a beam it slides behind. The bars rise above the beam.
   for(const k of [-1,1]){
     put(f,'oak',k*(half+.17),2.02,.3,4.04,.36,dark)
     for(const h of [.42,3.3])put(f,'iron',k*(half+.17),h,.36,.13,.42)
   }
   put(f,'oak',0,3.84,half*2+.9,.32,.42,oak);put(f,'oak',0,3.36,half*2+.3,.16,.36,dark)
   return meshes
 }
 private stair(sun:Light){
   const s=new Stonework(sun,'Goat stair',true),x=-(GOAT.x0+GOAT.x1)/2,w=GOAT.x1-GOAT.x0,rise=8/(GOAT.foot-GOAT.top)
   for(let i=0;i<32;i++){
     const z=GOAT.foot-(i+.5)*.5,h=(i+1)*.5*rise,sway=Math.sin(i*1.9)
     s.box('rampart',x,h/2-.3,z,w+.05,h+.52,.5,mul(stone,.9+.05*sway))
     // Treads that nobody has mended, each a little out of true.
     s.box('flagstone',x+.05*sway,h-.03,z,w-.06-.1*Math.abs(sway),.09,.49,mul(worn,.86+.13*Math.abs(Math.sin(i*2.7))),.012*sway)
   }
   // Rock on both sides of the cut, lower towards the road so the lamps reach it.
   for(let i=0;i<13;i++){
     const z=GOAT.foot-.4-i*1.3,h=(i*1.3+.6)*rise,k=Math.abs(Math.sin(i*3.1))
     s.cylinder('shale',x+w/2+.62+k*.3,-.6,z,1.05+.35*k,.52,h+1.25+k*.8,6,mul(rock,.85+.2*k),i*1.3)
     s.cylinder('shale',x-w/2-.55-k*.18,-.6,z+.4,.92+.3*k,.34,h+.72+k*.34,6,mul(rock,.8+.24*k),i*2.1)
   }
   s.box('rampart',x,3.6,3.5,w+.05,8.6,1.1,stone)
   s.build()
 }
 private winch(sun:Light){
   const x=-WINCH.x,z=WINCH.z-.05,y=8,f=new Stonework(sun,'Winch frame',true),s=new Stonework(sun,'Field gear',true)
   for(const k of [-1,1]){
     f.beam('oak',[x+k*.72,y,z-.42],[x+k*.72,y+1.32,z],.17,.17,oak);f.beam('oak',[x+k*.72,y,z+.42],[x+k*.72,y+1.32,z],.17,.17,oak)
     f.box('oak',x+k*.72,y+.09,z,.2,.18,1.16,dark);f.box('iron',x+k*.72,y+1.1,z,.24,.3,.3,iron)
   }
   // The chain goes off along the wall towards the gate.
   for(let i=0;i<13;i++)f.box('iron',x+.9+i*.27,y+1.12+i*.13,z+.1+i*.17,i%2?.36:.09,i%2?.09:.16,.09,iron,-.56)
   f.build()
   s.pole('oak',[x-.66,0,z*0],[x+.66,0,0],.27,oak,10)
   for(let i=-4;i<=4;i++)s.pole('iron',[x+i*.12-.03,0,0],[x+i*.12+.03,0,0],.32,iron,10)
   for(let j=0;j<4;j++){const a=j*Math.PI/4;for(const k of [-1,1])s.beam('oak',[x+k*.95,-Math.sin(a)*.72,-Math.cos(a)*.72],[x+k*.95,Math.sin(a)*.72,Math.cos(a)*.72],.08,.08,dark)}
   this.drum=s.build()
   for(const m of this.drum)m.position.set(0,y+1.1,z)
 }
 update(b:Battle,dt:number){
   for(const q of this.bars){
     const {g}=q,x=(g.x0+g.x1)/2,z=(g.z0+g.z1)/2
     let lift=b.field.shut(g)?0:1
     // Its own men are let through, unless there is an enemy to slam it on.
     if(!lift&&g.opens!=='postern'){
       let friend=false,foe=false
       for(const u of b.units){
         if(!u.alive||u.link||u.x<g.x0-NEAR||u.x>g.x1+NEAR||u.z<g.z0-NEAR||u.z>g.z1+NEAR||Math.abs(u.y-surface(x,z,false))>2.4)continue
         if(u.side==='ward')friend=true;else foe=true
       }
       if(friend&&!foe)lift=.82
     }
     q.up=lift>q.up?Math.min(lift,q.up+dt*1.7):Math.max(lift,q.up-dt*2.6)
     // Into the wall above an arch. In the open the bars are taken right away.
     const gone=q.up>.995&&lift===1
     for(const m of q.meshes){m.position.y=cap(q.up)*(TALL-.2);m.setEnabled(!gone)}
   }
   if(b.d.job.slip.done&&this.spin<26)this.spin+=dt*(2+(26-this.spin)*.5)
   else if(!b.d.job.slip.done)this.spin=0
   for(const m of this.drum)m.rotation.x=this.spin
 }
}
