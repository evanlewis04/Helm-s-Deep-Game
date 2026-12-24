import {VertexBuffer} from '@babylonjs/core/Buffers/buffer'
import {BoundingInfo} from '@babylonjs/core/Culling/boundingInfo'
import {Vector3} from '@babylonjs/core/Maths/math.vector'
import type {Mesh} from '@babylonjs/core/Meshes/mesh'
import {Random,cap,mix,smooth,type Vec} from '../sim/core'
import type {Battle} from '../sim/battle'
import {archway,relief} from './gate'
import type {Light,Surface} from './light'
import {Stonework,mul,paint,type V} from './masonry'
import type {Weather} from './weather'
const {sin,cos,abs,exp,hypot,PI}=Math
const fract=(x:number)=>x-Math.floor(x)
const hash=(x:number)=>fract(sin(x*417.13+8.1)*7331.77)

const wood=paint(.864,.731,.649),dark=paint(.522,.493,.462),iron=paint(.591,.62,.64),gold=paint(1.63,1.178,.693)
const torn=paint(1.5,1.18,.86),char=paint(.23,.19,.17,.8),ember=paint(3,1.35,.4,3.1),green=paint(.34,.65,.53)
/** The middle of the door, its hinges and its sill. World positions, while the
 * masonry below is laid in survey positions, where x runs the other way. */
const X=-28,HINGE=3.28,FACE=-36,SILL=8
/** The room behind: the far wall, and the wall on the side of the round tower. */
const BACK=-41.2,WEST=31.3,EAST=26.1
export const HEARTH={x:-28.6,y:8.42,z:-39.7}

/** The great hall behind its door. It takes the place of the solid keep wall
 * there, and nothing of it is seen until the door gives way. */
export function hallRoom(s:Stonework){
 // The keep wall in pieces round the opening. They keep the lines of the one
 // block they replace, so its courses run on over every joint.
 const wall=(x0:number,x1:number,y0:number,y1:number,z0:number,z1:number)=>
   s.box('rampart',(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,x1-x0,y1-y0,z1-z0)
 const l=24.7,front=-36.5
 wall(17.5,l,3.26,26.26,-47.5,front);wall(WEST,40.5,3.26,26.26,-47.5,front)
 wall(l,WEST,16.6,26.26,-47.5,front);wall(l,WEST,3.26,16.6,-47.5,BACK)
 archway(s,28,13,3.3,16.6,front,-37)
 s.box('flagstone',28,7.79,(BACK-37.155)/2,WEST-l,.42,-37.155-BACK,paint(1.13))
 // The foot of the round tower comes through this side. A splayed wall hides it.
 s.face('rampart',[l,8,-36.86],[25.2,8,-36.86],[25.2,16.6,-36.86],[l,16.6,-36.86])
 s.face('rampart',[25.2,8,-36.86],[EAST,8,-38.7],[EAST,16.6,-38.7],[25.2,16.6,-36.86])
 s.face('rampart',[EAST,8,-38.7],[EAST,8,BACK],[EAST,16.6,BACK],[EAST,16.6,-38.7])
 // Posts, beams and a hanging, and a long hearth in the middle of the floor.
 for(const x of [27.1,30.1]){
   s.box('oak',x,12.2,-39,.34,8.4,.34,wood)
   for(const y of [8.2,14.4])s.box('iron',x,y,-39,.46,.24,.46,gold)
   for(const k of [-1,1])s.beam('oak',[x,14.6,-39],[x+k*.95,15.8,-39],.2,.2,dark)
 }
 for(const z of [-37.7,-39,-40.5])s.box('oak',28.7,16.1,z,5.2,.42,.36,dark)
 s.box('oak',28.6,12.4,BACK+.07,2.1,4.4,.06,green)
 for(const y of [10.3,14.5])s.box('iron',28.6,y,BACK+.12,2.24,.14,.08,gold)
 for(const x of [27.55,29.65])s.box('iron',x,12.4,BACK+.12,.1,4.3,.08,gold)
 const {y,z}=HEARTH,x=-HEARTH.x
 for(const k of [-1,1]){
   s.box('flagstone',x,8.17,z+k*.62,2.3,.36,.22,paint(.9))
   s.box('flagstone',x+k*1.05,8.17,z,.22,.36,1.1,paint(.82))
 }
 s.box('iron',x,8.1,z,1.9,.16,1.06,ember)
 for(const [a,b] of [[-.8,.3],[-.5,-.35],[.1,.36],[.45,-.28]])
   s.pole('oak',[x+a,y-.12,z+b],[x+a+.75,y+.1,z-b*.5],.1,char,6)
}

/** Every loose piece of the door, in the state it has at the time of the clock. */
interface Piece {
 kind:'leaf'|'bar'|'plank'|'shard';side:number
 /** The point it turns on, and where a thrown piece comes to rest. */
 at:Vec;rest:Vec;yaw:number;spin:number;lift:number;lag:number
}
/** How the leaves stand: 0 shut, about 1.5 against the wall. */
export interface Pose {strain:number;blow:number;age:number;beaten:boolean}
const SHUT:Pose={strain:0,blow:0,age:-1,beaten:false}
/** Blows on the door come at uneven steps, from the clock and nothing else. */
const BEAT=1.23
export function lastBlow(time:number){
 let n=Math.floor(time/BEAT),t=(n+.5*hash(n))*BEAT
 if(t>time){n--;t=(n+.5*hash(n))*BEAT}
 return {n,age:time-t,force:.62+.38*hash(n+40)}
}
/** What the battle says about the door. No memory of earlier frames. */
export function doorPose(b:Battle,time:number,out:Pose={...SHUT}):Pose{
 const d=b.d
 out.strain=out.blow=0;out.age=-1;out.beaten=false
 if(d.hallAt>=0){out.strain=1;out.age=Math.max(0,time-d.hallAt);return out}
 if(!d.storming||d.ash<=0)return out
 out.strain=cap(d.ash)
 // Nobody beats on a door that no man of the host has reached.
 const o=d.order!
 for(const u of b.units)if(u.side==='ash'&&u.alive&&abs(u.y-SILL)<2.65&&(u.x-o.x)**2+(u.z-o.z)**2<100){
   const {age,force}=lastBlow(time)
   out.beaten=true;out.blow=force*(age<.05?age/.05:exp(-6*(age-.05))*cos(27*(age-.05)))*smooth(out.strain*7)
   break
 }
 return out
}
/** How far each leaf has turned inwards. The one by the tower stops short. */
export function swing(p:Pose,side:number){
 const slack=side<0?.74:1
 const bow=slack*(.018*p.strain+.085*p.strain**2+p.blow*(.008+.034*p.strain))
 if(p.age<0)return bow
 const t=p.age-(side<0?.2:.16),wide=side<0?.98:1.5
 if(t<0)return bow+.09*smooth(p.age/.09)
 const go=1-exp(-9.5*t)-9.5*t*exp(-9.5*t)
 return mix(bow+.09,wide,go)-(side<0?.09:.17)*exp(-3.1*t)*sin(9*t)**2*go
}
/** The hinges drag as well, so the split between the leaves widens. */
const part=(p:Pose,side:number)=>side*p.strain*(.062*p.strain+.03*Math.max(0,p.blow))
/** How much firelight finds its way through, and how open the way is. */
export const gleam=(p:Pose)=>p.age<0?smooth((p.strain-.1)/.75):1
const gape=(p:Pose)=>p.age<0?0:smooth((p.age-.12)/.55)
/** Nothing moves any more after this long. */
const STILL=4

/** Two leaves of planks and iron, the bar behind them and the splinters. All of
 * it is two meshes. A corner is only worked out again when its piece has moved,
 * so a shut door costs its two draws and nothing else. */
export class HallDoor {
 readonly pieces:Piece[]=[]
 readonly meshes:Mesh[]
 private readonly ends:number[][]=[]
 private readonly rest:Float32Array[];private readonly bent:Float32Array[]
 private readonly flat:Float32Array[];private readonly facing:Float32Array[]
 private readonly frame=new Float64Array(12)
 private readonly pose:Pose={...SHUT};private readonly heard:Pose={...SHUT}
 private key='';private turned=false
 constructor(sun:Light){
   const s=new Stonework(sun,'Hall door',true),kinds:Surface[]=['oak','iron']
   const rng=new Random(92311),blank={x:0,y:0,z:0}
   // Whatever is built inside belongs to the piece.
   const piece=(p:Partial<Piece>&Pick<Piece,'kind'|'at'>,build:()=>void)=>{
     build()
     this.pieces.push({side:0,rest:blank,yaw:0,spin:0,lift:0,lag:0,...p})
     this.ends.push(kinds.map(k=>(s.batches.get(k)?.p.length??0)/3))
   }
   const roof=(dx:number)=>5+Math.sqrt(3.274**2-dx*dx)
   const tint=(j:number)=>mul(wood,.91+.113*cos(j*13))
   // Planks that will be knocked out of a leaf, and how high they are cut.
   const cut=new Map([[2,3.1],[5,2.2],[10,1.7],[13,3.9]])
   const board=(j:number,y0:number,y1:number)=>{
     const dx=(j-7.5)*.411
     s.box('oak',28+dx,SILL+(y0+y1)/2,-35.976,.393,y1-y0,.141,tint(j))
   }
   // The boards behind reach a little under the voussoirs, so that no light
   // passes between the stepped heads of the planks and the arch.
   const lining=(j:number,y0:number,top:number,deep=.53)=>{
     const dx=(j-7.5)*.411,out=j===0?-.05:j===15?.05:0
     s.box('oak',28+dx+out/2,SILL+(y0+top)/2,-35.977-deep/2,.412+abs(out),top-y0,deep,mul(dark,.95+.05*cos(j*7)))
   }
   const heads=(j:number)=>5+Math.sqrt(3.45**2-Math.max(0,abs(j-7.5)*.411-.2)**2)
   const emblem=halves(sun)
   for(const side of [-1,1]){
     // Survey x grows away from the tower. The leaf beside it hangs there.
     piece({kind:'leaf',side,at:{x:X-side*HINGE,y:SILL,z:FACE}},()=>{
       for(let j=side<0?0:8;j<(side<0?8:16);j++){
         const dx=(j-7.5)*.411,low=cut.get(j)??0
         board(j,low,roof(dx));lining(j,low,heads(j))
       }
       for(let j=0;j<3;j++){
         const x=28+side*1.691,y=8.633+j*1.916
         s.box('iron',x,y,-35.811,3.16,.152,.133,iron)
         for(let i=0;i<4;i++)s.pole('iron',[x+i*.743-1.119,y,-35.746],[x+i*.743-1.119,y,-35.651],.072,gold,6,.039)
       }
       s.beam('oak',[28+side*.15,9,-35.717],[28+side*3.19,12.246,-35.717],.151,.132,dark)
       for(const [kind,a,b,c,dye] of emblem[side<0?0:1])s.face(kind,a,b,c,null,dye)
     })
   }
   for(const [j,top] of cut){
     const side=j<8?-1:1,x=28+(j-7.5)*.411
     piece({kind:'plank',side,at:{x:-x,y:SILL+top/2,z:-36.04},rest:{x:-28.6+(j-7.5)*.2+rng.range(-.2,.2),y:SILL+.14,z:rng.range(-39,-37.6)},
       yaw:rng.range(-1.3,1.3),spin:rng.range(1.5,2.4),lift:rng.range(1.4,2.6),lag:.14+.03*rng.next()},()=>{board(j,0,top);lining(j,0,top,.2)})
   }
   for(const side of [-1,1])piece({kind:'bar',side,at:{x:X-side*1.6,y:10.9,z:-36.66},rest:{x:X-side*1.75-.45,y:SILL+.17,z:side<0?-38.3:-37.8},
     yaw:side*.5,spin:0,lift:1.6,lag:.1},()=>{
     s.box('oak',28+side*1.62,10.9,-36.66,3.16,.36,.3,dark)
     for(const k of [.9,2.4])s.box('iron',28+side*k,10.9,-36.66,.12,.4,.34,iron)
     // The broken end shows pale wood.
     for(let i=0;i<4;i++)s.pole('oak',[28+side*.1,10.77+i*.085,-36.6-.05*(i%2)],[28-side*rng.range(.05,.3),10.75+i*.1,-36.63],.055,torn,4,.008)
   })
   for(let i=0;i<14;i++){
     const x=rng.range(-1.7,1.7),y=rng.range(8.8,12.4),long=rng.range(.35,1.05),out=i%5===0
     piece({kind:'shard',at:{x:X+x,y,z:-36.15},rest:{x:X-.3+x*1.25,y:SILL+.03,z:out?rng.range(-35.6,-34.2):rng.range(-40.6,-36.9)},
       yaw:rng.range(-3,3),spin:rng.range(-3,3),lift:rng.range(.8,3.6),lag:.12+.08*rng.next()},()=>{
       s.pole('oak',[28-x,y-long/2,-36.15],[28-x+rng.range(-.08,.08),y+long/2,-36.13],rng.range(.04,.085),i%3?wood:torn,4,.008)
     })
   }
   this.meshes=s.build(false)
   this.meshes.sort((a,b)=>kinds.findIndex(k=>a.name.endsWith(k))-kinds.findIndex(k=>b.name.endsWith(k)))
   const get=(kind:string)=>this.meshes.map(m=>new Float32Array(m.getVerticesData(kind)!))
   this.rest=get(VertexBuffer.PositionKind);this.flat=get(VertexBuffer.NormalKind)
   this.bent=get(VertexBuffer.PositionKind);this.facing=get(VertexBuffer.NormalKind)
   this.meshes.forEach((m,k)=>{
     m.setVerticesData(VertexBuffer.PositionKind,this.bent[k],true,3)
     m.setVerticesData(VertexBuffer.NormalKind,this.facing[k],true,3)
     // One box for the door and all it can throw.
     m.doNotSyncBoundingInfo=true
     m.setBoundingInfo(new BoundingInfo(new Vector3(-33,7.4,BACK),new Vector3(-23,17,-33.5)))
   })
   this.settle(this.pose)
 }
 /** Where a piece stands: three rows of a turn and a place. */
 private place(p:Piece,o:Pose,m:Float64Array){
   let yaw=0,pitch=0,roll=0,size=1,{x,y,z}=p.at
   if(p.kind==='leaf'){
     const a=swing(o,p.side)
     yaw=p.side*a;x-=part(o,p.side)
     if(o.age>=0&&p.side<0){
       // Its upper hinge tears out, so it leans back and drops at the free end.
       const t=smooth((o.age-.3)/.5)*(1-.16*exp(-2.6*o.age)*cos(11*o.age))
       pitch=-.15*t;roll=.078*t;y-=.03*t
     }
   }else{
     // Until it is struck loose a piece moves with the leaf it belongs to.
     const t=o.age-p.lag
     if(t<0){
       if(p.kind==='shard')size=0
       else if(p.kind==='bar'){const s=o.strain*o.strain;z-=.16*s+.06*o.blow*o.strain;yaw=p.side*(.05*s+.02*o.blow)}
       else{
         const a=swing(o,p.side),hx=X-p.side*HINGE,dx=x-hx,dz=z-FACE,loose=smooth((o.strain-.35)/.6)
         yaw=p.side*a
         const cy=cos(yaw),sy=sin(yaw)
         x=hx+dx*cy+dz*sy;z=FACE+dz*cy-dx*sy
         // Struck boards stand a hand's breadth behind their neighbours.
         z-=loose*(.09+.13*hash(p.at.x))+.05*o.blow*loose;x-=part(o,p.side)
         roll=(hash(p.at.x+2)>.5?1:-1)*loose*(.045+.05*hash(p.at.x+5));pitch=-loose*.02
       }
     }else{
       const go=1-exp(-4.4*t),fall=y+p.lift*t-8.2*t*t,h=p.rest.y-y
       // One low bounce when it meets the floor.
       const hit=(p.lift+Math.sqrt(p.lift*p.lift-32.8*h))/16.4,u=t-hit,up=p.lift*.38+.5
       x=mix(x,p.rest.x,go);z=mix(z,p.rest.z,go)
       y=u<0?fall:p.rest.y+Math.max(0,up*u-8.2*u*u)
       const turn=smooth(t/(hit+.25))
       yaw=p.yaw*turn
       if(p.kind==='bar')roll=p.side*.16*sin(turn*PI)
       else pitch=-PI/2*turn-p.spin*sin(turn*PI)*.5
     }
   }
   const cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch),cr=cos(roll),sr=sin(roll)
   // Roll in the plane of the piece first, then lean, then turn on the hinge.
   m[0]=(cy*cr+sy*sp*sr)*size;m[1]=(-cy*sr+sy*sp*cr)*size;m[2]=sy*cp*size
   m[3]=cp*sr*size;m[4]=cp*cr*size;m[5]=-sp*size
   m[6]=(-sy*cr+cy*sp*sr)*size;m[7]=(sy*sr+cy*sp*cr)*size;m[8]=cy*cp*size
   m[9]=x;m[10]=y;m[11]=z
 }
 /** Set every corner for one state of the door. A door that only strains keeps
  * the light it had: its leaves turn by a few degrees at most. */
 settle(o:Pose){
   const m=this.frame,from=[0,0],lit=o.age>=0,relight=lit||this.turned
   this.turned=lit
   this.pieces.forEach((p,i)=>{
     this.place(p,o,m)
     const {x,y,z}=p.at
     for(let k=0;k<this.meshes.length;k++){
       const a=this.rest[k],n=this.flat[k],q=this.bent[k],f=this.facing[k],end=this.ends[i][k]*3
       for(let j=from[k];j<end;j+=3){
         const dx=a[j]-x,dy=a[j+1]-y,dz=a[j+2]-z
         q[j]=m[9]+m[0]*dx+m[1]*dy+m[2]*dz;q[j+1]=m[10]+m[3]*dx+m[4]*dy+m[5]*dz;q[j+2]=m[11]+m[6]*dx+m[7]*dy+m[8]*dz
       }
       if(lit)for(let j=from[k];j<end;j+=3){
         const u=n[j],v=n[j+1],w=n[j+2]
         f[j]=m[0]*u+m[1]*v+m[2]*w;f[j+1]=m[3]*u+m[4]*v+m[5]*w;f[j+2]=m[6]*u+m[7]*v+m[8]*w
       }
       from[k]=end
     }
   })
   this.meshes.forEach((mesh,k)=>{
     mesh.getVertexBuffer(VertexBuffer.PositionKind)!.updateDirectly(this.bent[k],0)
     if(relight)mesh.getVertexBuffer(VertexBuffer.NormalKind)!.updateDirectly(lit?this.facing[k]:this.flat[k],0)
   })
 }
 /** The door as the battle has it now. The title shows it whole. */
 update(b:Battle,time:number){
   const p=doorPose(b,time,this.pose)
   // Steps too small to see are not worth moving the corners for.
   const key=p.age>=0?'o'+Math.min(STILL,p.age).toFixed(3):p.strain?p.strain.toFixed(2)+'/'+(p.blow*25).toFixed():''
   if(key===this.key)return
   this.key=key
   if(p.age>STILL)p.age=STILL
   this.settle(p)
 }
 /** The blow to be heard now, by number, or the one that breaks the door in. */
 knock(b:Battle,time:number){
   const p=doorPose(b,time,this.heard)
   if(p.age>=0)return p.age<.4?{id:-2,force:1}:null
   if(!p.beaten)return null
   const {n,age,force}=lastBlow(time)
   return age<.25?{id:n,force:force*smooth(p.strain*7)}:null
 }
 /** Firelight in the cracks, dust from the blows, and the burst. */
 smoke(w:Weather,b:Battle,time:number,dir:Vector3,eye:Vec){
   const p=doorPose(b,time,this.pose),glow=gleam(p)
   if(glow<=.004&&!p.blow)return
   const open=gape(p),low=w.sun.options.preset==='low',day=b.d.dawn,{x,y,z}=HEARTH
   const flick=.92+.06*sin(time*9.1)+.05*sin(time*14.7+1)
   // The fire lights the court only when there is a way out for it.
   w.lamp(x,y+1.5+.4*open,z+1.1,(13*glow+115*open)*flick)
   if(!w.army.inView(X,12,FACE,7))return
   w.heat(x-.35,y+.35,z,1.9*glow+.01,time,true);w.heat(x+.5,y+.25,z+.1,1.5*glow+.01,time+3,true)
   w.card(w.fire,x,y+1.2,z+.3,3.2,3.4,0,0,[1.3,.42,.07,.42*glow*(1-.4*day)*flick])
   // A warm haze close behind the boards. They hide it but for the cracks.
   if(open<1)w.fire.add(X,12,-37.05,3.1,0,0,0,4.4,0,0,0,[4.6,1.75,.36,.95*glow*(1-open)*flick])
   if(open>.3)for(let j=0;j<(low?2:4);j++){
     const u=fract(time*.11+j*.25)
     w.card(w.smoke,x+.6*sin(j*2.4),y+2.2+u*4.6,z+.6+u*1.9,.8+u*1.3,.9+u*1.2,2,j+time*.01,[.2,.115,.07,.34*open*sin(u*PI)])
   }
   const seam=this.seam(p)
   if(p.age<0||p.age<.5){
     // The edges of the split glow where the light grazes them.
     const a=.42*glow*glow*flick*(p.age<0?1:1-p.age*2)
     for(let j=0;j<7;j++){
       const y0=8.2+j*1.08,y1=y0+1.1
       w.fire.line({x:X+.02*sin(j*5),y:y0,z:seam+.02},{x:X-.02*sin(j*3),y:y1,z:seam+.02},.018+.03*glow,[3.4,1.2,.2,a*(.6+.4*hash(j))],dir,8)
     }
   }
   if(p.age<0){
     const {n,age,force}=lastBlow(time)
     if(!p.beaten||age>.9)return
     // Mortar dust shaken from the arch and the sill.
     const k=p.strain*force
     for(let j=0;j<(low?4:8);j++){
       const h=hash(n*7+j),a=(j+.5)/8*PI,at={x:X+3.2*cos(a),y:13+3.2*sin(a)}
       w.card(w.smoke,at.x,at.y-age*(.5+h)-1.6*age*age,-35.7,.22+age*.7,.26+age*.8,2,h*9,[.3,.28,.26,.5*k*smooth(1-age/.9)])
     }
     for(let j=0;j<(low?5:11);j++){
       const h=hash(n*3+j),g=hash(n+j*5),s={x:X+(g-.5)*2.2*age*4+(h-.5)*.8,y:10.4+h*2+(1.6-h)*age-6*age*age,z:seam+.2+age*(1+2*g)}
       if(s.y>8.05)w.fire.line(s,{x:s.x,y:s.y+.05,z:s.z-.07},.022,[4.6,1.7,.3,k*glow*(1-age/.9)],dir,11)
     }
     return
   }
   const t=p.age
   if(t<.45)w.card(w.fire,X,11.4,-36.9,4.4+4*t,4+3*t,0,0,[5.4,2.1,.5,exp(-7*t)*smooth(t*14)])
   if(t<3.4){
     // Dust rolls out over the threshold, red at first with the fire behind it.
     for(let j=0;j<(low?8:17);j++){
       const h=hash(j+11),g=hash(j+67),age=t-.12-.22*h
       if(age<=0)continue
       const out=1-exp(-2.1*age),side=(j%2?1:-1)*(.3+g*2.6)
       const at={x:X+side*(1+.6*out),y:8.45+h*h*4.2*(1-.4*out)+age*.3,z:-36.2+out*(2.2+3.8*g)}
       const d=hypot(at.x-eye.x,at.y-eye.y,at.z-eye.z),hot=exp(-age*2.3)
       if(d<1.8)continue
       w.card(w.smoke,at.x,at.y,at.z,.6+1.25*out+.35*g,.5+.95*out,9,j*.6,
         [.1+.34*hot+.2*day,.1+.13*hot+.17*day,.105+.02*hot+.13*day,.46*smooth((d-1.8)/3)*smooth(age*9)*smooth((3.2-age)/2.6)])
     }
     for(let j=0;j<(low?20:52);j++){
       const h=hash(j+5),g=hash(j+91),age=t-.12-.08*h
       if(age<=0||age>1.5)continue
       const v=3+7*g,s={x:X+(h-.5)*4.4*(1+age*1.4),y:9+g*4+(2.6*h)*age-7*age*age,z:-36+v*(1-exp(-1.6*age))/1.6}
       if(s.y<8.04)continue
       // Every third one is a chip of wood, not a spark.
       w.fire.line(s,{x:s.x-.05*(h-.5),y:s.y-.06+.2*age,z:s.z-.16},j%3?.027:.026,j%3?[5,1.9,.34,1-age/1.5]:[.62,.4,.24,.9*(1-age/1.5)],dir,j%3?11:3)
     }
   }
 }
 /** How far back the outer face of the split stands. */
 private seam(p:Pose){return -35.9-HINGE*sin(Math.min(.5,swing(p,1)))}
}

type Shape=[Surface,V,V,V,ReturnType<typeof paint>]
/** The bronze sheaf across both leaves, cut down the line where they meet. */
function halves(sun:Light):[Shape[],Shape[]]{
 const s=new Stonework(sun,'Hall door',true),out:[Shape[],Shape[]]=[[],[]]
 relief(s,28,14.541,-35.83,1.204)
 for(const [kind,g] of s.batches)for(let t=0;t<g.ind.length;t+=3){
   const at=(k:number):V=>{const i=g.ind[t+k]*3;return [g.p[i],g.p[i+1],g.p[i+2]]}
   const c=g.ind[t]*4,dye=paint(g.color[c],g.color[c+1],g.color[c+2],g.color[c+3])
   // The builder lists the last two corners the other way about.
   const tri=[at(0),at(2),at(1)]
   for(const side of [0,1]){
     const inside=(v:V)=>side?v[0]>=28:v[0]<=28,cut:V[]=[]
     for(let i=0;i<3;i++){
       const a=tri[i],b=tri[(i+1)%3]
       if(inside(a))cut.push(a)
       if(a[0]!==28&&b[0]!==28&&inside(a)!==inside(b)){const u=(28-a[0])/(b[0]-a[0]);cut.push([28,mix(a[1],b[1],u),mix(a[2],b[2],u)])}
     }
     for(let i=2;i<cut.length;i++)out[side].push([kind,cut[0],cut[i-1],cut[i],dye])
   }
 }
 return out
}
