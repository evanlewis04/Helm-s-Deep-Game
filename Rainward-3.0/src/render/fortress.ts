import {FieldGear} from './gear'
import {Grilles} from './grilles'
import {archway,gateCrown,gates} from './gate'
import {turret,highHouse,arcade,stairTread,causeway} from './hornburg'
import {valley} from './valley'
import {Grass} from './grass'
import {parapet,siegeLadder} from './deeping'
import {Demolition} from './demolition'
import {brokenMasonry} from './fracture'
import {HallDoor} from './halldoor'
import type {Mesh} from '@babylonjs/core/Meshes/mesh'
import {Random,TAU,cap,mix,smooth,type Vec} from '../sim/core'
import {LADDERS as hooks,STAIRS as steps,ridgePlan as ridge,surface} from '../sim/field'
const LADDERS=hooks.map(x=>-x),STAIRS=steps.map(x=>-x)
import {PARK,ramAt,ramYaw} from '../sim/job'
import {roadY} from '../sim/roads'
import {heel,railAngle,tilt} from '../sim/assault'
import type {Battle} from '../sim/battle'
import type {Light} from './light'
import {Stonework,paint,mul,type V,type Dye} from './masonry'

const brass=paint(1.83,1.31,.62),iron=paint(.65,.71,.73),cream=paint(1.39,1.32,1.15)
const foot=paint(.75,.79,.79),shadow=paint(.17,.21,.22,.64),teal=paint(.24,.84,.95),ember=paint(3,1.52,.5,3.3)
export interface Flag {x:number;y:number;z:number;w:number;h:number;attack:boolean;turn:number;yaw?:number}
export class Fortress {
 drains:Vec[]=[]
 rng=new Random(3613)
 arch:Mesh[]=[];ruin:Mesh[]=[];door:Mesh[]=[];ladders:Mesh[][]=[];flags:Flag[]=[]
 gear:FieldGear;hall:HallDoor;grilles:Grilles;ramHead:Mesh[]=[];ramFrame:Mesh[]=[];private sound:{m:Mesh;c:Float32Array}[]=[];private charred=false;private debris:Demolition; private wasBroken=false;doorY=0
 constructor(public sun:Light){
   valley(sun,this.flags);new Grass(sun)
   this.gear=new FieldGear(sun)
   const s=new Stonework(sun,'Hornburg',true)
   this.wall(s,-49,-18);this.wall(s,-8,19)
   for(const x of STAIRS)this.stairs(s,x)
   this.court(s);this.bridge(s);this.hold(s)
   s.build()
   const a=new Stonework(sun,'Sealed spillway',true)
   this.wall(a,-18,-8,true)
   this.spillway(a)
   this.arch=a.build()
   this.hall=new HallDoor(sun);this.grilles=new Grilles(sun)
   this.rubble();this.makeDoor();this.ladderKit();this.debris=new Demolition(sun)
   for(const f of this.flags){f.x=-f.x;if(f.yaw)f.yaw=-f.yaw}
   for(const d of this.drains)d.x=-d.x
 }
 private wall(s:Stonework,a:number,b:number,fragile=false){
   const width=b-a,x=(b+a)/2
   if(fragile)this.culvert(s,a,b);else s.box('rampart',x,3.56,-1,width,8.12,8,paint(1,1.01,1.03))
   parapet(s,a,b,fragile,this.drains)
   s.box('flagstone',x,6.97,3.04,width,.46,.46,cream)
   s.box('rampart',x,6.5,2.98,width,.55,.18,foot)
   s.box('flagstone',x,7.54,-5.02,width,.25,.3,foot)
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
     // One pier steps aside for the mouth of the culvert.
     s.box('rampart',fragile&&xx>a+5?xx+2.4:xx,3.75,-5.22,.89,7.9,1.12,foot)
     if(Math.abs(xx+26)>3.9)this.brazier(s,xx,8,-4.89,.68,fragile)
     if(!fragile&&(xx<-42||Math.abs(xx+6.75)<.5)){
       s.cylinder('oak',xx,8,-4.49,.071,.043,5.5,9,foot)
       s.cylinder('iron',xx,13.32,-4.49,.092,.005,.37,9,brass)
       this.flags.push({x:xx,y:13.22,z:-4.49,w:1.25,h:2.85,attack:false,turn:0})
     }
   }
   for(let xx=a+3;xx<b-1;xx+=8.6){
     if(!LADDERS.some(v=>Math.abs(xx-v)<1.5)){
       this.sconce(s,xx,5.5,3.42,fragile)
       s.box('iron',xx,7.18,3.43,.075,1.86,.065,brass)
     }
   }
 }
 /** The span over the culvert, with its mouth open to the court. The parts keep
  * the lines of one solid block, so the courses run on over the joints. */
 private culvert(s:Stonework,a:number,b:number){
   const tint=paint(1,1.01,1.03),c=-13,mouth=-4.15,face=-5
   const wall=(x0:number,x1:number,y0:number,y1:number,z0:number,z1:number)=>s.box('rampart',(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,x1-x0,y1-y0,z1-z0,tint)
   wall(a,b,-.5,7.62,mouth,3);wall(a,c-1.95,-.5,7.62,face,mouth);wall(c+1.95,b,-.5,7.62,face,mouth);wall(c-1.95,c+1.95,3.33,7.62,face,mouth)
   archway(s,c,1.18,1.95,3.33,face,mouth,tint)
   s.box('shale',c,1.6,mouth-.03,3.9,3.5,.05,shadow)
   s.box('shale',c,.01,-4.6,3.9,.05,.9,paint(.42,.5,.55))
   s.arch(c,1.18,-5.04,1.93,.58,.74,cream)
   for(const k of [-1,1]){
     s.box('flagstone',c+k*2.2,.59,-5.1,.56,1.18,.84,cream)
     s.box('flagstone',c+k*2.2,1.12,-5.12,.68,.18,.96,foot)
   }
   for(let i=-4;i<=4;i++){
     const x=i*.42,h=1.18+Math.sqrt(1.95**2-x*x)
     s.box('iron',c+x,h/2,-4.93,.1,h,.1,iron)
   }
   for(const y of [.72,1.62,2.42])s.box('iron',c,y,-4.93,2*Math.sqrt(1.95**2-Math.max(0,y-1.18)**2),.13,.13,iron)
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
     s.box('rampart',x,(h-.078)*.5,z,6,h-.078,.5,paint(.74))
     stairTread(s,x,h,z,6,false,i)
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
   s.profile='refuge'
   for(let i=0;i<38;i++){
     const h=(i+1)*8/38
     s.box('rampart',i*.5+.25,(h-.078)*.5,-29,.5,h-.078,8,paint(.76))
     stairTread(s,i*.5+.25,h,-29,8,true,i)
     for(const z of [-33.22,-24.78])s.box('rampart',i*.5+.25,h*.5+.47,z,.5,h+.89,.483,foot)
   }
   for(const z of [-33.23,-24.77]){
     for(let j=0;j<19;j++)s.beam('flagstone',[j,1+8*j/19,z],[j+1,1+8*(j+1)/19,z],.72,.28,cream)
     this.brazier(s,0,0,z,.93)
     this.brazier(s,19,8,z,.84)
   }
   s.profile='straight'
   for(let x=-48;x<=15;x+=5){
     s.box('rampart',x,6.2,-38,5.01,14,3)
     arcade(s,x)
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
     const y=this.sun.scene?surface(-x,z,false):0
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
   s.profile='span'
   for(let i=0;i<32;i++){
     const z=i+5,h=level(z),next=level(z+1)
     s.face('flagstone',[22,h,z],[22,next,z+1],[32,next,z+1],[32,h,z],paint(1.05))
     // Low stone vault under the road, fully closed even from the field.
     s.face('rampart',[22,h-.17,z],[32,h-.17,z],[32,next-.17,z+1],[22,next-.17,z+1],foot)
     for(const x of [21.8,32.2]){
       s.box('rampart',x,h/2-.02,z+.5,.46,h+1.25,1.02,foot)
       if(i%4===0){
         s.box('rampart',x,h/2+.12,z,.78,h+2,.82)
         this.brazier(s,x,h+.969,z,.61)
       }
     }
   }
   for(const x of [21.8,32.2]){
     for(let z=5;z<37;z++)s.beam('rampart',[x,level(z)+.45,z],[x,level(z+1)+.45,z+1],.52,.241,foot)
     for(let z=10;z<=30;z+=8)s.box('rampart',x,level(z)*.5,z,1.08,level(z)+1,1.46,foot)
   }
   causeway(s)
   s.profile='straight'
   for(const x of [18.43,35.96]){
     this.tower(s,x,0,x<27?3.14:3.78,x<27?21:24,true)
     this.sconce(s,x,11,4.05)
   }
   s.box('rampart',27,17.956,.21,11.67,4.831,6.4)
   s.box('flagstone',27,20.3,.22,13.49,.52,6.97,cream)
   s.box('flagstone',27,19.55,.22,13.49,.23,6.93,foot)
   gateCrown(s)
   for(const z of [-3.12,3.6]){
     s.arch(27,11.05,z,4.35,1.04,.69,cream)
     for(const x of [22.14,31.95]){
       s.box('flagstone',x,9.44,z,.68,3.37,.68,cream)
       this.brazier(s,x,8,z,.81)
     }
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
     s.torch(23.63,11.65,front,18,'window')
   }
   s.box('oak',24.91,11.43,0,.21,6.86,5.34,foot)
   s.box('flagstone',23.59,13.705,0,2.74,3.288,5.56)
   for(const x of [22.86,24.4])s.box('iron',x,8.018,0,.067,.026,7.91,brass)
   // Oak wear boards across both passages. Matched by floorVoice().
   for(const [a,b] of [[22.67,24.56],[25.25,31.52]]){
     for(let i=0;i<16;i++)s.box('oak',(a+b)*.5,7.966,-2.95+(i+.5)*.373,
       b-a,.114,.361,paint(.72+.07*Math.sin(i*17),.73+.05*Math.cos(i*13),.73))
     for(const x of [a+.17,b-.17])s.box('iron',x,8.025,.034,.074,.024,5.94,iron)
   }
   this.ram()
 }
 /** Built where it stands to swing. The whole of it can be rolled down the road. */
 private ram(){
   const s=new Stonework(this.sun,'Field gear',true)
   const x=30.12
   const timber=paint(.77,.68,.59),scar=paint(1.17,.92,.71),band=paint(.46,.48,.49)
   const y=(z:number)=>surface(-x,z,false)
   for(const z of [5.5,8.8]){
     for(const k of [-1,1]){
       const dx=.722*k
       s.pole('oak',[x+dx,y(z)+.13,z],[x+dx,y(z)+1.52,z],.117,timber,8,.107)
       s.beam('oak',[x+dx,y(z)+1.42,z],[x,y(z)+2.17,z],.17,.145,scar)
       s.beam('oak',[x+dx,y(z)+1.01,z],[x+dx,y(z)+(z>7?.54:.02),z+(z>7?-1:1)],.139,.131,timber)
       // Wheels, pins and blackened iron rims.
       const a=x+.799*k,h=y(z)+.359
       s.pole('iron',[a-k*.093,h,z],[a+k*.102,h,z],.374,band,12)
       s.pole('oak',[a+k*.09,h,z],[a+k*.127,h,z],.312,timber,12)
       s.pole('iron',[a+k*.1,h,z],[a+k*.174,h,z],.096,iron,8,.077)
       for(let j=0;j<3;j++){
         const d=j*Math.PI/3+.3
         s.beam('oak',[a+k*.13,h-.276*Math.sin(d),z-.276*Math.cos(d)],[a+k*.13,h+.276*Math.sin(d),z+.276*Math.cos(d)],.047,.038,scar)
       }
       for(const h of [.389,1.24,1.45])s.cylinder('iron',x+dx,y(z)+h,z,.127,.128,.105,8,band)
       s.pole('iron',[x+.13*k,y(z)+2.016,z],[x+.32*k,y(z)+1.02,z],.029,band,6)
     }
     s.beam('oak',[x-.829,y(z)+.68,z],[x+.829,y(z)+.68,z],.174,.178,timber)
   }
   for(const dx of [-.719,.719]){
     for(const h of [.361,1.391])s.beam('oak',[x+dx,y(5)+h,5],[x+dx,y(9.09)+h,9.09],.143,.164,timber)
     for(let j=0;j<4;j++){
       const a=j*.187
       s.beam('oak',[x+dx*a,y(5.2)+2.185-a*.641,5.2],[x+dx*a,y(9)+2.185-a*.641,9],.154,.13,j%2?timber:foot)
     }
   }
   const head=new Stonework(this.sun,'Field gear',true)
   const pos=(z:number):V=>[x,9.41-(z-4)*.213,z]
   head.pole('oak',pos(4.1),pos(10.25),.306,scar,12,.245)
   head.pole('iron',pos(3.36),pos(4.434),.338,band,12,.371)
   head.pole('iron',pos(3.86),pos(3.174),.379,iron,8,.141)
   for(let j=0;j<7;j++){
     const z=4.18+j*.99
     head.pole('iron',pos(z),pos(z+.117),.364-j*.013,j<2?iron:band,12)
   }
   for(const k of [-1,1])head.pole('iron',[x+k*.32,9.61,3.98],[x+k*.438,9.936,3.177],.093,iron,7,.017)
   this.ramHead=head.build();this.ramFrame=s.build()
 }
 /** Burnt black, or as good as new for the next battle. */
 private char(on:boolean){
   if(!this.sound.length)for(const m of [...this.ramFrame,...this.ramHead]){
     const c=m.getVerticesData('tint');if(c)this.sound.push({m,c:new Float32Array(c)})
   }
   for(const {m,c} of this.sound)m.setVerticesData('tint',on?c.map((v,i)=>i%4===3?v:v*.13):c,false,4)
   this.charred=on
 }
 private makeDoor(){
   const s=new Stonework(this.sun,'Tide gate',true)
   gates(s)
   this.door=s.build()
 }
 private tower(s:Stonework,x:number,z:number,r:number,h:number,spires=false,base=0){
   turret(s,x,z,r,h,spires,base,this.flags)
   this.brazier(s,x+.6*r,base+h,z+.56*r,.98)
 }
 private hold(s:Stonework){
   for(const [x,z,r,h] of [[-48.5,-5,4.38,18],[-48,-31,5.1,24],[43,-14,4.6,25],[-28,-41,5,26],[-7,-42,4,19],[9,-42,4.3,23]]){
     this.tower(s,x,z,r,h,true)
   }
   for(const [x,z,r,h] of [[20,-40,5,25],[39,-38,5.59,31],[-1,-52,5.13,26]]){
     this.tower(s,x,z,r,h,x!==39,7.51)
   }
   highHouse(s,this.flags)
   for(const x of [24,32])this.brazier(s,x,8,-34.88,1.22)
   for(const [x,z] of [[-45,24],[41,41],[-29,49],[-33,71],[38,63],[-12,81]]){
     s.cylinder('oak',x,ridge(x,z),z,.11,.07,6,7,foot)
     this.flags.push({x,y:ridge(x,z)+5.8,z,w:1.73,h:3.12,attack:true,turn:x})
     s.cylinder('iron',x,ridge(x,z)+1.66,z,.085,.216,.24,7,iron)
     s.torch(x,ridge(x,z)+2.12,z,9)
   }
 }
 private sconce(s:Stonework,x:number,y:number,z:number,fragile=false){
   const dz=z-.14
   s.box('iron',x,y-.71,dz-.29,.22,.93,.162,iron)
   for(const k of [-1,1])s.pole('iron',[x,y-.71+k*.31,dz-.224],[x,y-.71+k*.31,dz-.151],.063,brass,7,.034)
   s.beam('iron',[x,y-.58,dz-.25],[x,y-.58,dz+.225],.093,.096,iron)
   s.beam('iron',[x,y-1.13,dz-.25],[x,y-.58,dz+.193],.07,.092,iron)
   s.cylinder('oak',x,y-.79,dz+.235,.056,.071,.74,8,foot)
   s.cylinder('iron',x,y-.21,dz+.235,.09,.217,.29,8,iron)
   s.cylinder('iron',x,y+.04,dz+.235,.229,.236,.052,8,brass)
   for(let i=0;i<6;i++){
     const a=i*Math.PI/3,dx=Math.sin(a),v=Math.cos(a)
     s.pole('iron',[x+dx*.1,y-.128,dz+.235+v*.1],[x+.253*dx,y+.233,dz+.235+.253*v],.024,iron,5,.01)
   }
   s.cylinder('iron',x,y+.087,dz+.235,.17,.13,.082,8,ember)
   s.torch(x,y+.35,dz+.235,19,'torch',fragile)
 }
 private brazier(s:Stonework,x:number,y:number,z:number,k:number,fragile=false){
   s.cylinder('iron',x,y,z,.41*k,.24*k,.18*k,8,iron)
   s.cylinder('iron',x,y+.18*k,z,.13*k,.11*k,.96*k,8,brass)
   for(const dx of [-.24,.24])s.beam('iron',[x,y+.31*k,z],[x+dx*k,y+1.32*k,z],.07,.08,iron)
   s.cylinder('iron',x,y+1.07*k,z,.15*k,.43*k,.38*k,10,iron)
   s.cylinder('iron',x,y+1.42*k,z,.445*k,.438*k,.078*k,10,brass)
   s.cylinder('iron',x,y+1.51*k,z,.34*k,.36*k,.045*k,10,ember)
   s.torch(x,y+1.69*k,z,32*k,'beacon',fragile)
 }
 private ladderKit(){
   for(let k=0;k<LADDERS.length;k++){
     const s=new Stonework(this.sun,'Ladder '+(k+1))
     siegeLadder(s)
     this.ladders.push(s.build())
   }
 }
 private rubble(){
   const s=new Stonework(this.sun,'The broken flank',true)
   brokenMasonry(s)
   // Offset courses of broken facing adhere to the two surviving shoulders.
   // Their innermost edge stays outside the 7.82 m-wide playable lane.
   const rng=new Random(15912)
   for(const sign of [-1,1]){
     let y=-.29
     for(let row=0;y<7.87;row++){
       const h=Math.min(7.96-y,rng.range(.395,.726))
       let z=-5.02
       for(let j=0;z<2.95;j++){
         let length=Math.min(3.03-z,rng.range(.75,1.64))
         if(j===0&&row%2===1)length*=.6
         if(3.03-z-length<.29)length=3.03-z
         const lip=rng.range(.11,.52)+.33*(1-cap(y/3))
         const dim=rng.range(.76,1.03)*(row===0?.69:1)
         if(y<5.8||rng.next()>.21){
           s.block(-13+sign*(5.12-lip*.5),y+h*.5,z+length*.5,.24+lip,h-.009,length-.017,
             paint(dim*.94,dim*.96,dim,.73+lip*.29),rng.next()*351,rng.range(.045,.112),true)
         }
         z+=length
       }
       y+=h
     }
   }
   // Tiny gravel through the middle, weightier fallen blocks at the margins.
   for(let i=0;i<415;i++){
     const x=-13+(i%2?1:-1)*(1-rng.next()**2)*4.91,z=rng.range(-8.6,6.3)
     const edge=cap((Math.abs(x+13)-3.72)/1.13)
     const h=rng.range(.046,.237)*(1+edge*1.87)
     const d=rng.range(.56,1.04)
     if(edge>.5&&i%4===0)s.block(x,h*.05,z,h*1.67,h,h*1.19,paint(d,d,d*.97,.71),i*17,.071,true)
     else s.box('shale',x,-.041,z,h*1.82,h,h*1.23,paint(d,d,d,.72),rng.range(-1.44,1.3))
   }
   this.ruin=s.build();this.ruin.forEach(m=>m.setEnabled(false))
 }
 update(b:Battle,dt:number,eye:Vec,dir:Vec,time=b.time){
   this.debris.update(b.field.broken?Math.max(0,time-b.d.blownAt-1/30):-1,eye,dir)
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
   const job=b.d.job,moving=job.on&&!b.field.parked,fallen=oakOpen||job.burnt
   const at=ramAt(moving?job.z:PARK),lift=roadY(at.z)-roadY(PARK),yaw=moving?ramYaw(job.z):0
   const swing=moving&&!job.burnt?0:fallen?1.14:Math.sin(cycle*Math.PI)*1.05-drive*1.86,drop=fallen?-.85:-swing*.175
   const cs=Math.cos(yaw),sn=Math.sin(yaw),px=ramAt(PARK).x
   // Turn it about its own middle, though it was built about the origin.
   const lay=(m:Mesh,along:number,up:number)=>{
     m.setEnabled(!job.cleared);m.rotation.y=yaw
     m.position.set(at.x-px*cs-(PARK-along)*sn,lift+up,at.z+px*sn-(PARK-along)*cs)
   }
   for(const m of this.ramFrame)lay(m,0,0)
   for(const m of this.ramHead)lay(m,swing,drop)
   if(this.charred!==job.burnt)this.char(job.burnt)
   // The camera keeps out of it, wherever it is.
   this.sun.clearance.rover=job.cleared?null:{x:at.x,y0:roadY(at.z)-.2,y1:roadY(at.z)+2.6,z:at.z,a:1.14,b:2.5,cs,sn}
   for(const m of this.door)m.position.y=this.doorY
   this.hall.update(b,time);this.grilles.update(b,dt)
   for(const l of b.field.ladders)for(const m of this.ladders[l.index]){
     m.position.set(l.x+l.haulX,heel(l),5+l.haul)
     m.rotation.y=l.haulYaw
     m.rotation.x=railAngle(l)
     m.rotation.z=tilt(l,b.time)
     m.setEnabled(l.bearing>0||l.lift>.002||b.phase==='wall'||b.phase==='rain'||b.phase==='fuse')
   }
 }
}

