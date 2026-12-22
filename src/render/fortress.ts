import {FieldGear} from './gear'
import {Demolition} from './demolition'
import type {Mesh} from '@babylonjs/core/Meshes/mesh'
import {Random,TAU,cap,mix,smooth,type Vec} from '../sim/core'
import {LADDERS,STAIRS,ridge,surface} from '../sim/field'
import type {Battle} from '../sim/battle'
import type {Light} from './light'
import {Stonework,paint,mul,type V,type Dye} from './masonry'

const brass=paint(1.83,1.31,.62),iron=paint(.65,.71,.73),cream=paint(1.39,1.32,1.15)
const foot=paint(.75,.79,.79),shadow=paint(.17,.21,.22,.64),teal=paint(.24,.84,.95),ember=paint(3,1.52,.5,3.3)
export interface Flag {x:number;y:number;z:number;w:number;h:number;attack:boolean;turn:number}
export class Fortress {
 rng=new Random(3613)
 arch:Mesh[]=[];ruin:Mesh[]=[];door:Mesh[]=[];ladders:Mesh[][]=[];flags:Flag[]=[]
 gear:FieldGear;ramHead:Mesh[]=[];private debris:Demolition; private wasBroken=false;doorY=0
 constructor(public sun:Light){
   this.land()
   this.gear=new FieldGear(sun)
   const s=new Stonework(sun)
   this.wall(s,-49,-18);this.wall(s,-8,19)
   for(const x of STAIRS)this.stairs(s,x)
   this.court(s);this.bridge(s);this.hold(s)
   s.build()
   const a=new Stonework(sun,'Sealed spillway')
   this.wall(a,-18,-8,true)
   this.spillway(a)
   this.arch=a.build()
   this.rubble();this.makeDoor();this.ladderKit();this.debris=new Demolition(sun)
 }
 private land(){
   const s=new Stonework(this.sun,'Valley')
   s.box('earth',0,-1.03,3,290,2,112)
   s.box('flagstone',-14,-.32,-20,71,.64,34,paint(.9,.91,.93))
   s.box('earth',0,-1.042,-58,320,2,25)
   const height=(x:number,z:number)=>ridge(x,z)-.026
   for(let z=59;z<125;z+=2)for(let x=-144;x<147;x+=3){
     const q=(a:number,b:number):V=>[a,height(a,b),b]
     s.face('earth',q(x,z),q(x,z+2),q(x+3,z+2),q(x+3,z),paint(.99,1,.92))
   }
   for(let k=0;k<4;k++){
     const N=224
     const rows:V[][]=[]
     for(let i=0;i<N;i++){
       const a=i*TAU/N,sn=Math.sin(a),cs=Math.cos(a)
       const channel=cs>0?Math.min(1,Math.abs(sn)*1.7):1
       const max=64+k*39+(cs>0?56:1)*(1.-channel)
       const h=(32+k*19+13*Math.sin(a*6+k)*Math.sin(a*4+k)+18*Math.sin(a*11.4+k)+this.rng.range(-4,6))*(.25+.75*channel)
       const row:V[]=[]
       for(let j=0;j<9;j++){
         const t=j/8
         const d=max+this.rng.range(-2.5,2.5)+t*(35+k*9)
         row.push([sn*d-3+this.rng.range(-1.1,1.1),-7+t*h+this.rng.range(-1.8,1.8),cs*d+(cs>0?12:0)])
       }
       rows.push(row)
     }
     for(let i=0;i<N;i++)for(let j=0;j<8;j++){
       const a=rows[i],b=rows[(i+1)%N],y=(a[j][1]+b[j+1][1])*.5
       let tint=paint(.57+k*.1,.62+k*.1,.69+k*.1)
       if(y>64+j*1.1)tint=paint(1.4,1.54,1.62)
       s.face('shale',a[j],a[j+1],b[j],null,mul(tint,this.rng.range(.82,1.13)))
       s.face('shale',a[j+1],b[j+1],b[j],null,mul(tint,this.rng.range(.85,1.14)))
     }
   }
   const trees=this.sun.options.preset==='low'?144:377
   for(let i=0;i<trees;i++){
     const x=this.rng.range(47,81)*(i%2===0?-1:1),z=this.rng.range(-46,112)
     const y=ridge(x,z)-1,h=this.rng.range(3,13)
     if(Math.abs(x)<52&&z<11)continue
     s.cylinder('oak',x,y,z,h*.024,.08,h,5,foot)
     const dark=paint(.22,.396,.358)
     for(let n=0;n<3;n++)s.cylinder('shale',x,y+h*(.18+.17*n),z,h*(.198-.031*n),.03,h*.55,7,dark)
   }
   for(let i=0;i<426;i++){
     const x=this.rng.range(-52,52),z=this.rng.range(3,97),r=this.rng.range(.025,.21)
     if(x>21&&x<33&&z<39)continue
     s.cylinder('shale',x,ridge(x,z)-r*.39,z,r,r*.63,r*.88,5,foot,i)
   }
   for(let i=0;i<57;i++){
     const x=this.rng.range(-52,45),z=this.rng.range(68,103)
     const y=ridge(x,z)-.2
     if(x>1&&x<32)continue
     if(i%2)s.cylinder('oak',x,y,z,3,.1,3.5,8,paint(.72,.48,.39))
     else this.sun.torch(x,y+1.4,z,1,'ember')
     if(i%4===0)s.cylinder('oak',x,y,z,.09,.06,6.1,6,foot)
     if(i%4===0)this.flags.push({x,y:y+5.7,z,w:1.55,h:3.22,attack:true,turn:i})
   }
   s.build(false)
 }
 private wall(s:Stonework,a:number,b:number,fragile=false){
   const width=b-a,x=(b+a)/2
   s.box('rampart',x,3.56,-1,width,8.12,8,paint(1,1.01,1.03))
   s.box('flagstone',x,7.8,-1,width,.4,8.02)
   s.box('flagstone',x,6.97,3.04,width,.46,.46,cream)
   s.box('rampart',x,6.5,2.98,width,.55,.18,foot)
   s.box('flagstone',x,7.54,-5.02,width,.25,.3,foot)
   s.box('flagstone',x,8.23,2.59,width,.46,.94,paint(1.12))
   for(let xx=a+.4;xx<b-.05;xx+=2){
     if(LADDERS.some(v=>Math.abs(v-xx-.42)<1.44))continue
     const w=Math.min(1.15,b-xx)
     s.box('rampart',xx+w/2,8.73,2.6,w,.68,.81)
     s.box('flagstone',xx+w/2,9.12,2.6,w+.11,.18,.94,cream)
   }
   for(let xx=a+.78;xx<b;xx+=3.1){
     s.box('flagstone',xx,6.41,3.16,.48,.82,.45,paint(.91))
     s.box('flagstone',xx,6.11,3.1,.29,.62,.28,cream)
   }
   for(let xx=a+1.25;xx<b;xx+=5.1){
     if(!fragile&&!LADDERS.some(v=>Math.abs(v-xx)<1.5)){
       s.box('rampart',xx,2.7,3.14,.97,6.7,.89)
       s.box('flagstone',xx,5.75,3.24,1.21,.4,1.05,cream)
       s.box('flagstone',xx,.68,3.34,1.38,1.79,1.48,foot)
     }
     if(STAIRS.some(s=>Math.abs(s-xx)<3.8))continue
     s.box('rampart',xx,3.75,-5.22,.89,7.9,1.12,foot)
     this.brazier(s,xx,8,-4.89,.68,fragile)
     if(!fragile&&xx<-42){
       s.cylinder('iron',xx,8,-4.49,.049,.043,5.5,6,brass)
       this.flags.push({x:xx,y:13.22,z:-4.49,w:1.25,h:2.85,attack:false,turn:0})
     }
   }
   for(let xx=a+3;xx<b-1;xx+=8.6){
     if(!LADDERS.some(v=>Math.abs(xx-v)<1.5)){
       this.sconce(s,xx,5.5,3.42,fragile)
       s.box('iron',xx,7.18,3.43,.075,1.86,.065,brass)
     }
   }
   for(let i=0;i<width*2.4;i++){
     const x=this.rng.range(a,b),z=this.rng.next()<.5?this.rng.range(1,2.16):this.rng.range(-4.95,-3.93)
     const g=this.rng.range(.026,.18)
     s.box('shale',x,8.02,z,g,g*.55,g*1.2,paint(this.rng.range(.6,1.2)),i)
   }
 }
 private spillway(s:Stonework){
   s.arch(-13,1.18,3.36,1.93,.58,.85,cream)
   s.box('shale',-13,1.02,3.14,3.86,2.17,.12,shadow)
   for(let i=-7;i<=7;i++){
     const x=i*.263,h=1.18+Math.sqrt(1.93**2-x**2)
     s.box('iron',x-13,h/2,3.22,.11,h,.16,iron)
     s.box('shale',x-13,h/2,3.1,.27,h,.1,shadow)
   }
   for(const x of [-15.19,-10.81]){
     s.box('flagstone',x,.6,3.27,.54,1.2,1.15,cream)
     this.sconce(s,x,2.9,3.93,true)
   }
   s.box('iron',-13,1.14,3.36,4.22,.2,.18,brass)
 }
 private stairs(s:Stonework,x:number){
   for(let i=0;i<32;i++){
     const z=-21+i*.5+.25,h=(i+1)*.25
     s.box('flagstone',x,h*.5,z,6,h,.5,paint(1.13))
     if(i%4===0)for(const k of [-3.13,3.13])s.box('rampart',x+k,h/2+.65,z+.75,.28,h+1.3,2,foot)
   }
   for(const k of [-3.13,3.13]){
     s.beam('flagstone',[x+k,1,-21],[x+k,9,-5],.53,.36,cream)
     this.brazier(s,x+k,0,-21,1)
   }
 }
 private court(s:Stonework){
   s.box('rampart',31,3.61,-17.08,24,8,40.15)
   s.box('flagstone',31,7.79,-17.08,24,.42,40.15,paint(1.13))
   for(let i=0;i<38;i++){
     const h=(i+1)*8/38
     s.box('flagstone',i*.5+.25,h*.5,-29,.5,h,8,paint(1.09))
     for(const z of [-33.22,-24.78])s.box('rampart',i*.5+.25,h*.5+.47,z,.5,h+.89,.483,foot)
   }
   for(const z of [-33.23,-24.77]){
     s.beam('flagstone',[.1,1,z],[19,9,z],.72,.28,cream)
     this.brazier(s,0,0,z,.93)
     this.brazier(s,19,8,z,.84)
   }
   for(let x=-48;x<=15;x+=5){
     s.box('rampart',x,6.2,-38,5.01,14,3)
     s.arch(x,4.35,-36.45,1.72,.47,.52,foot)
     for(const dx of [-1.92,1.92])s.box('flagstone',x+dx,2.14,-36.43,.49,4.43,.61,foot)
     if(x%2===0)this.brazier(s,x,0,-35.86,.98)
   }
   for(const x of [-49.4,45.5])for(let i=0;i<8;i++){
     const z=-34+i*5
     s.box('rampart',x,6.4,z,4.6,15,5.05)
     s.box('rampart',x,14.23,z,5.2,.8,5.05,foot)
   }
   for(let z=-22;z<-7;z+=4.8){
     s.box('rampart',18.77,3.87,z,1.1,8.43,1.12,foot)
     this.brazier(s,19.3,8,z,.79)
   }
   for(const [x,z] of [[-42,-14],[-23,-33],[35,-22],[38,-8],[-30,-33],[-2,-33],[-2,-7]]){
     const y=this.sun.scene?surface(x,z,false):0
     for(let j=0;j<4;j++){
       const xx=x+this.rng.range(-1.1,1.1),zz=z+this.rng.range(-1.2,1.2)
       const h=this.rng.range(.84,1.2)
       s.cylinder('oak',xx,y,zz,.49,.45,h,12,paint(.75,.77,.87))
       for(const yy of [.14,h-.21])s.cylinder('iron',xx,y+yy,zz,.51,.49,.07,12,iron)
     }
     this.brazier(s,x+1.6,y,z,1.05)
   }
 }
 private bridge(s:Stonework){
   const level=(z:number)=>8*cap((37-z)/32)
   s.box('flagstone',27,7.8,4,10,.4,2.02)
   s.face('flagstone',[22,8,5],[22,0,37],[32,0,37],[32,8,5],paint(1.05))
   for(let i=0;i<32;i++){
     const z=i+5,h=level(z)
     for(const x of [21.8,32.2]){
       s.box('rampart',x,h/2-.02,z+.5,.46,h+1.25,1.02,foot)
       if(i%4===0){
         s.box('rampart',x,h/2+.12,z,.78,h+2,.82)
         this.brazier(s,x,h+.74,z,.61)
       }
     }
   }
   for(const x of [21.8,32.2]){
     s.beam('flagstone',[x,8.78,5],[x,.76,37],.66,.29,cream)
     for(let z=10;z<=30;z+=8)s.box('rampart',x,level(z)*.5,z,1.08,level(z)+1,1.46,foot)
   }
   for(const x of [18.43,35.96]){
     this.tower(s,x,0,x<27?3.14:3.78,x<27?21:24,true)
     this.sconce(s,x,11,4.05)
   }
   s.box('rampart',27,17.57,.21,11.67,5.61,6.4)
   s.box('flagstone',27,20.3,.22,13.49,.52,6.97,cream)
   s.box('flagstone',27,19.55,.22,13.49,.23,6.93,foot)
   for(let i=-4;i<=4;i++)s.box('rampart',27+i*1.24,20.97,3.13,.77,1.02,.78)
   for(const z of [-3.12,3.6]){
     s.arch(27,11.05,z,4.35,1.04,.69,cream)
     for(const x of [22.14,31.95]){
       s.box('flagstone',x,9.44,z,.68,3.37,.68,cream)
       this.brazier(s,x,8,z,.81)
     }
   }
   for(const x of [24.6,27,29.4]){
     s.box('shale',x,17.3,3.434,.34,2.22,.1,shadow)
     s.box('iron',x,17.17,3.51,.11,1.78,.067,ember)
     this.sun.torch(x,17,3.77,1,'window')
   }
   for(let x=23;x<=31;x+=2)this.brazier(s,x,20.55,2.5,.9)
   // The short side arch has its own reveal, jambs and guiding lamps.
   // The passable strip from x=22.68 to 24.58 is free of tower geometry.
   for(const z of [-2.65,2.72]){
     s.arch(23.63,10.53,z,1.135,.268,.54,cream,11)
     for(const x of [22.35,24.90]){
       s.box('flagstone',x,9.29,z,.29,2.62,.58,cream)
       s.box('iron',x,10.46,z,.46,.142,.64,brass)
     }
     const front=z+Math.sign(z)*.35
     s.cylinder('iron',23.63,11.72,front,.141,.141,.35,8,paint(3.51,1.66,.42,4.1))
     this.sun.torch(23.63,11.65,front,18,'window')
   }
   s.box('oak',24.91,11.43,0,.21,6.86,5.34,foot)
   s.box('flagstone',23.59,13.48,0,2.74,3.04,5.56)
   for(const x of [22.86,24.4])s.box('iron',x,8.018,0,.067,.026,7.91,brass)
   this.ram(s)
 }
 private ram(s:Stonework){
   const x=30.12
   for(const z of [5.5,8.8]){
     const y=surface(x,z,false)
     for(const dx of [-.77,.77]){
       s.box('oak',x+dx,y+.72,z,.16,1.44,.23)
       s.beam('oak',[x+dx,y+1.31,z],[x,y+2.12,z],.17)
       s.box('iron',x+dx,y+.27,z,.25,.52,.58,iron)
     }
   }
   const head=new Stonework(this.sun,'Field gear')
   head.beam('oak',[x,9.36,4.1],[x,8.04,10.2],.58,.54)
   head.beam('iron',[x,9.31,4.21],[x,9.46,3.57],.67,.61,iron)
   for(let j=0;j<5;j++){
     const z=4.29+j*1.33
     head.beam('iron',[x,9.31-j*.29,z],[x,9.28-j*.29,z+.12],.637,.628,brass)
   }
   this.ramHead=head.build()
 }
 private makeDoor(){
   const s=new Stonework(this.sun,'Tide gate')
   for(let i=0;i<16;i++){
     const x=25.17+i*.433
     s.box('oak',x,11.52,1.04,.42,7.15,.77,paint(.84,.79,.69))
     for(let j=0;j<5;j++)s.cylinder('iron',x,8.72+j*1.42,1.562,.045,.061,.13,6,brass)
   }
   for(let j=0;j<5;j++){
     const y=8.67+j*1.42
     s.box('iron',28.35,y,1.04,6.99,.19,1.01,j%2?iron:brass)
   }
   for(const x of [25.34,28.38,31.45])s.box('iron',x,11.52,1.04,.19,7.23,1.09,iron)
   this.door=s.build()
 }
 private tower(s:Stonework,x:number,z:number,r:number,h:number,spires=false,base=0){
   const n=16
   s.cylinder('rampart',x,base-1,z,r*1.16,r,h+1,n,paint(.91,.93,.95))
   const ring=(y:number,rad:number,ht:number,color=cream)=>s.cylinder('flagstone',x,y+base,z,rad,rad+.053,ht,n,color)
   ring(h-1.98,r*1.08,.25);ring(h-1.55,r*1.1,1.31,foot);ring(h-.23,r*1.2,.41)
   ring(h*.39,r*1.134,.27,foot)
   for(let j=0;j<n;j++){
     const a=j*TAU/n,sn=Math.sin(a),cs=Math.cos(a)
     const u=x+sn*r*1.05,v=z+cs*r*1.05
     if(j%2===0)s.box('rampart',u,base+h+.69,v,r*.41,1.3,r*.31,paint(),a)
     s.box('flagstone',x+sn*r*1.063,base+h-1.67,z+cs*r*1.063,r*.185,1.37,.59,paint(.92),a)
     if(j%2===0){
       s.box('shale',u,base+h-4.63,v,.43,2.16,.18,shadow,a)
       if((j+x)%4<2){
         s.box('iron',u+.12*sn,base+h-4.61,v+.12*cs,.14,1.91,.102,ember,a)
         this.sun.torch(u+.2*sn,base+h-4.6,v+.2*cs,1,'window')
       }
     }
   }
   if(spires){
     s.cylinder('rampart',x,base+h,z,r*.68,r*.66,2.41,12)
     s.cylinder('shale',x,base+h+2.42,z,r*.92,r*.42,3.5,12,paint(.55,.61,.63))
     s.cylinder('iron',x,base+h+5.87,z,r*.44,.07,r*1.51,12,paint(.65,.85,.85))
     s.cylinder('iron',x,base+h+5.84,z,r*.461,r*.461,.22,12,brass)
   }
   s.cylinder('iron',x,base+h,z,.077,.055,spires?15:6,6,brass)
   this.flags.push({x,y:base+h+(spires?14.86:5.8),z,w:r*.7,h:r*.95,attack:false,turn:x})
   this.brazier(s,x+.6*r,base+h,z+.56*r,.98)
 }
 private hold(s:Stonework){
   for(const [x,z,r,h] of [[-48.5,-5,4.38,18],[-48,-31,5.1,24],[43,-14,4.6,25],[-28,-41,5,26],[-7,-42,4,19],[9,-42,4.3,23]]){
     this.tower(s,x,z,r,h,true)
   }
   for(const [x,z,r,h] of [[20,-40,5,25],[39,-38,5.59,31],[28,-51,7.65,40],[6,-55,5.13,34],[42,-54,4.38,35]]){
     this.tower(s,x,z,r,h,true,7.51)
   }
   s.box('rampart',29,14.76,-42,23,23,11)
   s.box('flagstone',29,25.81,-42,24,.68,11.63,cream)
   s.arch(28,13,-36.39,3.3,.85,1.15,cream)
   s.box('oak',28,11.23,-36.4,6.65,6.86,.88,foot)
   for(const x of [24,32]){
     s.box('flagstone',x,10.4,-36.1,.93,5.4,1.27,cream);this.brazier(s,x,8,-34.88,1.22)
   }
   for(let i=0;i<6;i++){
     const x=23+i*2.2
     s.box('iron',x,21,-36.37,.81,4.74,.25,ember)
     s.arch(x,23.19,-36.35,.43,.35,.56)
   }
   for(const [x,z] of [[-47,24],[39,44],[-29,49],[-33,71],[17,69],[9,80]]){
     s.cylinder('oak',x,ridge(x,z),z,.11,.07,6,7,foot)
     this.flags.push({x,y:ridge(x,z)+5.8,z,w:1.73,h:3.12,attack:true,turn:x})
     this.sun.torch(x+.35,ridge(x,z)+2.1,z,13)
   }
 }
 private sconce(s:Stonework,x:number,y:number,z:number,fragile=false){
   s.beam('iron',[x,y-.89,z-.39],[x,y-.13,z+.11],.11,.11,iron)
   s.cylinder('iron',x,y-.21,z+.11,.09,.217,.29,8,brass)
   this.sun.torch(x,y+.23,z+.11,22,'torch',fragile)
 }
 private brazier(s:Stonework,x:number,y:number,z:number,k:number,fragile=false){
   s.cylinder('iron',x,y,z,.41*k,.24*k,.18*k,8,iron)
   s.cylinder('iron',x,y+.18*k,z,.13*k,.11*k,.96*k,8,brass)
   for(const dx of [-.24,.24])s.beam('iron',[x,y+.31*k,z],[x+dx*k,y+1.32*k,z],.07,.08,iron)
   s.cylinder('iron',x,y+1.07*k,z,.15*k,.43*k,.38*k,10,iron)
   s.cylinder('iron',x,y+1.42*k,z,.445*k,.438*k,.078*k,10,brass)
   s.cylinder('iron',x,y+1.51*k,z,.34*k,.36*k,.045*k,10,ember)
   this.sun.torch(x,y+1.69*k,z,32*k,'beacon',fragile)
 }
 private ladderKit(){
   for(let k=0;k<4;k++){
     const s=new Stonework(this.sun,'Ladder '+(k+1))
     for(const x of [-.63,.63]){
       s.box('oak',x,4.83,0,.142,9.66,.168,paint(1.35,1.28,1.1))
       for(const y of [.32,3.77,7.86,9.33])s.box('iron',x,y,0,.164,.22,.19,brass)
       s.beam('iron',[x,9.39,0],[x,9.12,-.57],.17,.14,iron)
     }
     for(let j=0;j<22;j++){
       const y=.17+j*.425
       s.box('oak',0,y,0,1.33,.113,.14,paint(1.22))
       if(j%2===0)for(const dx of [-.62,.62])s.box('oak',dx,y,0,.23,.16,.232,cream)
     }
     this.ladders.push(s.build())
   }
 }
 private rubble(){
   const s=new Stonework(this.sun,'The broken flank')
   for(const sign of [-1,1]){
     const edge=-13+5*sign
     for(let i=0;i<111;i++){
       const y=this.rng.range(0,7.79),x=edge-sign*this.rng.range(-.22,.63)
       s.box('rampart',x,y,this.rng.range(-4.7,2.99),this.rng.range(.42,1.49),this.rng.range(.4,1.18),this.rng.range(.51,1.37),paint(this.rng.range(.54,1.1)),this.rng.range(-.68,.68))
     }
   }
   for(let i=0;i<352;i++){
     const x=this.rng.range(-18,-8),z=this.rng.range(-8,6)
     const h=this.rng.range(.067,.49)*(.52+Math.abs(x+13)*.135)
     s.box('flagstone',x,.021,z,h*1.8,h,h*1.19,paint(this.rng.range(.53,1.07)),this.rng.range(-1.44,1.3))
   }
   this.ruin=s.build();this.ruin.forEach(m=>m.setEnabled(false))
 }
 update(b:Battle,dt:number,eye:Vec,dir:Vec){
   this.debris.update(b.field.broken?b.time-b.d.blownAt:-1,eye,dir)
   if(b.field.broken!==this.wasBroken){
     this.wasBroken=b.field.broken
     for(const m of this.arch)m.setEnabled(!this.wasBroken)
     for(const m of this.ruin)m.setEnabled(this.wasBroken)
   }
   this.gear.update(b,dt,eye,dir)
   const oakOpen=b.d.gateBroken||b.field.open
   this.doorY=cap(this.doorY+(oakOpen?1:-1)*dt*5.5,0,8)
   const cycle=b.d.ram,recover=cap((b.time-b.d.lastRam)/.92)
   const drive=oakOpen?0:smooth((cycle-.917)/.083)+1-smooth(recover)
   for(const ram of this.ramHead){
     ram.position.z=oakOpen?1.14:Math.sin(cycle*Math.PI)*1.05-drive*1.86
     ram.position.y=oakOpen?-.85:-ram.position.z*.175
   }
   for(const m of this.door)m.position.y=this.doorY
   for(const l of b.field.ladders)for(const m of this.ladders[l.index]){
     m.position.set(l.x,.03,5)
     m.rotation.x=mix(1.541,-.199,smooth(l.lift))
     m.setEnabled(l.lift>.002)
   }
 }
}

