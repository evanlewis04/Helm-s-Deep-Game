import type {Battle} from '../sim/battle'
import type {Pt} from '../sim/core'
import {grilles,GATE,FUSE,SAFE_RADIUS,KEEP,STAIRS,TOP,X0,X1,Z0,Z1} from '../sim/field'
import {road,upper} from '../sim/roads'

// The keep is at the bottom. At yaw zero an advance toward the field is up.
// All pins and the terrain share one world transform. The base is redrawn
// only when a new gap opens. Pins are the actual active companies at 9 Hz.
const W=128,H=166,S=1.08
export function chart(x:number,z:number){
 return {x:W/2+(x-(X0+X1)/2)*S,y:H/2-(z-(Z0+Z1)/2)*S}
}
const here=(p:Pt)=>chart(p.x,p.z)
type Brush=CanvasRenderingContext2D
function trace(g:Brush,pts:Pt[],width:number,color:string){
 g.beginPath()
 for(const p of pts){const v=here(p);g.lineTo(v.x,v.y)}
 g.strokeStyle=color;g.lineWidth=width;g.stroke()
}
function mark(g:Brush,p:Pt,r:number,ink:string){
 const v=here(p)
 g.fillStyle=ink;g.beginPath();g.arc(v.x,v.y,r,0,Math.PI*2);g.fill()
}
function base(g:Brush,b:Battle){
 const f=b.field
 g.clearRect(0,0,W,H)
 g.fillStyle='rgba(7,15,21,.78)';g.fillRect(0,0,W,H)
 const a=chart(X0,Z1)
 g.fillStyle='#b0b9b526';g.fillRect(a.x,a.y,(X1-X0)*S,(Z1-Z0)*S)
 // Trace the ridge and the shape of the defenders' walk from the height field.
 for(let z=Z0;z<=Z1;z+=1)for(let x=X0;x<=X1;x+=1){
   const v=chart(x,z),h=f.height(x,z)
   if(h<.1)continue
   g.fillStyle=z<=3?'#b2b5a752':h>TOP? (h>13?'#92a5a93f':'#92a5a925'):'#95988814'
   g.fillRect(v.x-.54,v.y-.54,1.12,1.12)
 }
 const main=Array.from({length:35},(_,i)=>road(3+i))
 const inner=Array.from({length:20},(_,i)=>upper(-19+i))
 for(const pts of [main,inner]){
   trace(g,pts,11,'#ccb88b');trace(g,pts,8.7,'#706449')
 }
 for(const x of STAIRS){
   for(let i=0;i<=16;i+=2)trace(g,[{x:x-2.8,z:-5-i},{x:x+2.8,z:-5-i}],1.18,'#aba592')
 }
 const wall=(left:number,right:number)=>trace(g,[{x:left,z:1.8},{x:right,z:1.8}],2.25,'#ccc6ad')
 wall(-42,-31);wall(-22,f.broken?8:47)
 if(f.broken)wall(18,47)
 for(const x of [-36,-18,46])mark(g,{x,z:0},4.2,'#bcb59a')
 if(!f.open)trace(g,[{x:-31,z:1.8},{x:-25,z:1.8}],2.65,'#cb8157')
 const k=here(KEEP)
 // Ground the host has not been let into yet lies in shadow.
 if(f.front<2){
   g.fillStyle='#050b10a8'
   const dim=(x0:number,x1:number,z0:number,z1:number)=>{const a=chart(x0,z1);g.fillRect(a.x,a.y,(x1-x0)*S,(z1-z0)*S)}
   dim(X0,-18,Z0,-1)
   if(!f.front)dim(-18,X1,Z0,-5.5)
 }
 for(const q of grilles)if(q.opens!=='postern'&&f.shut(q)||q.opens==='postern'&&f.postern){
   const along=q.x1-q.x0>q.z1-q.z0,x=(q.x0+q.x1)/2,z=(q.z0+q.z1)/2
   trace(g,along?[{x:q.x0,z},{x:q.x1,z}]:[{x,z:q.z0},{x,z:q.z1}],2.2,f.shut(q)?'#cb8157':'#c3f6de')
 }
 g.fillStyle='#d7cbae';g.fillRect(k.x-3.1,k.y-3.1,6.2,6.2)
 if(f.open)mark(g,GATE,2.6,'#c3f6de')
 if(f.broken)mark(g,FUSE,3.3,'#ffc67e')
 g.lineWidth=.65;g.strokeStyle='#cfb98899'
 g.strokeRect(2.5,2.5,W-5,H-5)
 for(const x of [7,W-7])for(let y=18;y<H;y+=16){
   g.fillStyle='#c9c0a55c';g.fillRect(x-1,y,2,.8)
 }
}
export class BattleMap {
 private backing=document.createElement('canvas')
 private stamp=''
 private next=0
 private last?:Battle
 private ctx:Brush
 constructor(public el:HTMLCanvasElement){
   for(const c of [el,this.backing]){
     c.width=W*2;c.height=H*2;c.getContext('2d')!.scale(2,2)
   }
   this.ctx=el.getContext('2d')!
 }
 paint(b:Battle,o:Pt,via:Pt|null){
   const f=b.field,p=b.player,key=+f.broken+'/'+(+f.open)+'/'+f.front+'/'+(+f.postern)
   if(this.last===b&&this.stamp===key&&b.time<this.next)return
   if(this.stamp!==key){
     base(this.backing.getContext('2d')!,b)
     this.stamp=key
   }
   this.last=b;this.next=b.time+.106
   const g=this.ctx
   g.clearRect(0,0,W,H)
   g.drawImage(this.backing,0,0,W,H)
   const gold='#ffe395'
   for(const l of f.ladders){
     if(!l.locked&&l.lift<.1)continue
     const {x,y}=here(l.foot)
     g.strokeStyle=l.locked?'#ffdc88':'#b18e6c';g.lineWidth=1
     g.strokeRect(x-1.5,y-3,3,6)
   }
   for(const u of b.units){
     if(!u.alive||u.player)continue
     const {x,y}=here(u),r=u.elite?1.65:1.08
     g.fillStyle=u.side==='ward'?'#89dedf':'#f08464';g.fillRect(x-r,y-r,2*r,2*r)
   }
   if(b.d.runnerLive&&b.d.ignition>=0){
     const point=here(FUSE)
     mark(g,FUSE,SAFE_RADIUS*S,'#fc52293f')
     g.beginPath();g.arc(point.x,point.y,SAFE_RADIUS*S,0,Math.PI*2)
     g.lineWidth=1.46;g.strokeStyle='#ff7b59';g.stroke()
   }
   for(const s of b.spoils)if(s.state==='ready'){
     mark(g,s,3.1,'#1c1230');mark(g,s,2.2,'#cfb0ff')
   }
   if(via){
     trace(g,[p,via],1.18,'#fff2acbe')
     mark(g,via,3,'#56371b');mark(g,via,1.92,gold)
   }
   const goal=here(o)
   g.save();g.translate(goal.x,goal.y);g.rotate(Math.PI/4)
   g.strokeStyle='#5d421a';g.lineWidth=2.9;g.strokeRect(-3.3,-3.3,6.6,6.6)
   g.strokeStyle=gold;g.lineWidth=1.6;g.strokeRect(-3.3,-3.3,6.6,6.6)
   g.restore()
   if(p.alive){
     const now=here(p)
     g.save();g.translate(now.x,now.y);g.rotate(b.faceYaw)
     g.beginPath();g.moveTo(0,0);g.arc(0,0,18,-2.12,-1.02);g.closePath()
     g.fillStyle='#ffffed32';g.fill()
     g.beginPath();g.moveTo(0,-6);g.lineTo(4.35,4.35);g.lineTo(0,2.61);g.lineTo(-4.35,4.35);g.closePath()
     g.lineWidth=1.9;g.strokeStyle='#0b151c';g.stroke()
     g.fillStyle='#fffef0';g.fill()
     g.restore()
   }
 }
}
