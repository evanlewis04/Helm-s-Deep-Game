import type {Mesh} from '@babylonjs/core/Meshes/mesh'
import type {Vector3} from '@babylonjs/core/Maths/math.vector'
import {Random,TAU,cap,mix,smooth,type Vec} from '../sim/core'
import {STAIRS} from '../sim/field'
import type {Battle} from '../sim/battle'
import type {Light} from './light'
import type {Weather} from './weather'
import {Stonework,mul,paint,type V} from './masonry'
import {ground} from './valley'

const timber=paint(1.15,.94,.76),scorched=paint(.21,.18,.17,.8),iron=paint(.5,.52,.53),rope=paint(1.05,.93,.7),hide=paint(.52,.4,.3,.137)
const ember=paint(2.6,.9,.22,3.1)
/** World positions. They sit on the verge beyond the walkable field. */
export const ENGINES=[{x:50.6,z:49},{x:-47.6,z:56},{x:-48.2,z:33}]
const WRECK={x:51,z:18}
export const clearOfEngines=(x:number,z:number,r=5.4)=>![...ENGINES,WRECK].some(e=>Math.hypot(e.x-x,e.z-z)<r)
/** Upper faces of outer towers and rock. No soldier can stand on any of them. */
const TARGETS:V[]=[[48,14.6,.2],[-43,19.4,-9.5],[28,20.4,-36],[7,15.7,-37.9],[-9,18.8,-37.7],[48,19.1,-25.6],[-20,26,-35],[52,8.5,8],[-49,9,14]]
const PERIOD=6.4,FLIGHT=3.7
const fract=(x:number)=>x-Math.floor(x)
const hash=(x:number)=>fract(Math.sin(x*762.33+3.6)*9124.253)
const baseY=(e:{x:number;z:number})=>ground(-e.x,e.z)+.46

function frame(s:Stonework,e:{x:number;z:number}){
 const y=baseY(e),q=(a:number,b:number,c:number):V=>[-(e.x+a),y+b,e.z+c]
 for(const k of [-1.25,1.25]){
   s.beam('oak',q(k,.1,-3.3),q(k,.1,3.9),.34,.3,timber)
   for(const z of [-2.4,2.4])s.beam('oak',q(k,.1,z),q(k*.72,5.3,0),.28,.26,timber)
   s.beam('oak',q(k,2.3,-1.4),q(k,2.3,1.4),.2,.2,timber)
   s.pole('iron',q(k*.72-.16,5.3,0),q(k*.72+.16,5.3,0),.27,iron,9)
   for(const z of [-3,3.4]){s.pole('oak',q(k*1.18-.14,.1,z),q(k*1.18+.14,.1,z),.62,mul(timber,.8),12);s.pole('iron',q(k*1.18-.17,.1,z),q(k*1.18+.17,.1,z),.16,iron,8)}
 }
 for(const z of [-3.1,-1,1.2,3.7])s.beam('oak',q(-1.4,.16,z),q(1.4,.16,z),.26,.24,timber)
 s.pole('iron',q(-1.1,5.3,0),q(1.1,5.3,0),.13,iron,8)
 // Shot stacked beside the winch, one pot already alight.
 for(let i=0;i<6;i++)s.cylinder('shale',-(e.x+2.5+(i%3)*.72),y-.3+Math.floor(i/3)*.5,e.z+2.1+(i%2)*.4,.36,.28,.55,7,paint(.5),i)
 s.cylinder('iron',-(e.x-2.4),y-.4,e.z+2.6,.42,.5,.9,9,iron);s.cylinder('iron',-(e.x-2.4),y+.42,e.z+2.6,.42,.4,.1,9,ember)
 s.torch(-(e.x-2.4),y+.95,e.z+2.6,24,'beacon')
}
function arm(light:Light){
 // Origin at the axle. The long end lies back towards +Z before release.
 const s=new Stonework(light,'Field gear')
 s.pole('oak',[0,0,-1.9],[0,0,6.6],.23,timber,8,.12)
 for(const z of [-1.4,-.4,.5,1.8,3.2,4.7])s.pole('iron',[0,0,z],[0,0,z+.14],.235-.015*z,iron,8)
 s.box('oak',0,-1.05,-1.75,1.5,1.5,1.3,timber);for(const y of [-.5,-1.6])s.box('iron',0,y,-1.75,1.56,.12,1.36,iron)
 s.box('shale',0,-.25,-1.75,1.2,.3,1,paint(.5));s.pole('oak',[0,0,6.5],[0,-1.9,5.2],.03,rope,4)
 return s.build(false)
}
/** A siege tower that burned on the approach. */
function wreck(s:Stonework){
 const y=ground(-WRECK.x,WRECK.z)+.3,lean=.26
 const q=(a:number,b:number,c:number):V=>[-(WRECK.x+a+b*lean),y+b*.96,WRECK.z+c-b*.09]
 const rng=new Random(77)
 for(const a of [-1.6,1.6])for(const c of [-1.7,1.7])s.beam('oak',q(a,-.6,c),q(a*.9,rng.range(5.6,9.4),c*.9),.33,.31,scorched)
 for(const b of [.5,2.7,5]){
   for(const c of [-1.7,1.7])s.beam('oak',q(-1.7,b,c),q(1.7,b,c),.25,.24,scorched)
   for(const a of [-1.6,1.6])s.beam('oak',q(a,b,-1.8),q(a,b,1.8),.25,.24,scorched)
   for(let i=0;i<7;i++)if(rng.next()>.3)s.beam('oak',q(-1.5+i*.5,b+.14,-1.6),q(-1.5+i*.5,b+.14,rng.range(-.2,1.7)),.42,.07,mul(scorched,rng.range(.8,1.7)))
 }
 for(let i=0;i<13;i++){
   const a=rng.range(-1.6,1.4),b=rng.range(.4,4.8)
   s.beam('oak',q(a,b,-1.86),q(a+.05,b+rng.range(1,2.3),-1.86),.44,.07,mul(scorched,rng.range(.7,1.9)))
 }
 for(const k of [-1,1])s.pole('oak',q(1.9*k-.13,.15,.4),q(1.9*k+.13,.15,.4),.86,scorched,12)
 s.box('oak',-(WRECK.x+1.1),y+2.95,WRECK.z,1.1,.1,1.2,paint(2.2,.7,.2,2.6))
 for(const [b,p] of [[3.2,42],[5.5,30],[.5,18]] as const)s.torch(-(WRECK.x+b*lean+.4),y+b,WRECK.z-.4,p,'beacon')
}
function deadTree(s:Stonework,x:number,z:number,h:number,rng:Random){
 const y=ground(x,z)-.2,tint=mul(paint(.34,.31,.3),rng.range(.75,1.2))
 const limb=(p:V,d:V,len:number,r:number,n:number)=>{
   const q:V=[p[0]+d[0]*len,p[1]+d[1]*len,p[2]+d[2]*len]
   s.pole('oak',p,q,r,tint,n>1?6:4,r*.62)
   if(!n)return
   for(let i=0;i<(n>1?3:2);i++){
     const e:V=[d[0]+rng.range(-.85,.85),d[1]+rng.range(-.25,.35),d[2]+rng.range(-.85,.85)],m=Math.hypot(...e)
     limb(i===0?q:[mix(p[0],q[0],.72),mix(p[1],q[1],.72),mix(p[2],q[2],.72)],[e[0]/m,e[1]/m,e[2]/m],len*rng.range(.5,.8),r*.55,n-1)
   }
 }
 limb([x,y,z],[rng.range(-.12,.12),.98,rng.range(-.12,.12)],h*.42,h*.035,3)
}
/** Stores along the foot of the wall, spent arrows, wrecks and dead trees. */
export function litter(light:Light){
 const s=new Stonework(light,'Valley',true),rng=new Random(8801),low=light.options.preset==='low'
 for(const e of ENGINES)frame(s,e)
 wreck(s)
 for(const [x,z] of [[45.6,12],[-49.6,27],[45.2,44],[-48.6,64],[46.5,70],[-50,8.6],[44.8,83]])deadTree(s,x,z,rng.range(5,8.5),rng)
 // Shafts stand in the outer face where the last volley fell short.
 for(let i=0;i<(low?90:260);i++){
   const x=rng.range(-47,15);if(x<-18.4&&x>-7.6)continue
   const y=rng.range(1.2,7.4),out=rng.range(.34,.56),dx=rng.range(-.13,.13),dy=rng.range(.02,.27)
   const a:V=[x,y,2.98],b:V=[x+dx,y+dy,3.02+out]
   s.pole('oak',a,b,.011,paint(.78,.66,.5),4)
   for(const k of [-1,1])s.face('shale',[b[0],b[1],b[2]-.12],[b[0]+k*.034,b[1]+.012,b[2]-.045],b,null,k>0?paint(1.2,1.1,.92):paint(.62,.22,.16))
 }
 s.build(false)
 const c=new Stonework(light,'Hornburg',true)
 for(const [a,b] of [[-49,-18],[-8,19]])for(let x=a+3.8,i=0;x<b-1;x+=5.1,i++){
   if(STAIRS.some(v=>Math.abs(v+x)<4.4)||x>14)continue
   if(i%3===0){
     for(const y of [.62,1.42])c.box('oak',x,y,-5.24,2.5,.09,.11,timber)
     for(const k of [-1.2,1.2])c.box('oak',x+k,.8,-5.3,.12,1.6,.12,timber)
     for(let j=0;j<9;j++){const u=x-1.05+j*.26,top=rng.range(2.35,2.62);c.pole('oak',[u,.04,-5.62],[u+rng.range(-.05,.05),top,-5.2],.021,rope,5);c.pole('iron',[u,top,-5.2],[u,top+.31,-5.16],.045,iron,4,.002)}
   }else if(i%3===1){
     for(const [dx,y,k] of [[-.72,.36,.7],[.1,.33,.65],[-.34,1.0,.6],[.95,.29,.57]]){
       c.box('oak',x+dx,y,-5.4,k,k,k*.95,mul(paint(.94,.84,.72),rng.range(.75,1.1)),rng.range(-.13,.13),.34)
       for(const q of [-.44,.44])c.box('iron',x+dx+q*k,y,-5.4,.05,k+.03,k*.98,iron)
     }
   }else for(let j=0;j<4;j++){
     const u=x-1.1+j*.72
     c.pole('oak',[u,.5,-5.44],[u,.56,-5.32],.39,j%2?paint(.34,.62,.42):paint(.92,.73,.42),14)
     c.pole('iron',[u,.5,-5.47],[u,.5,-5.43],.405,iron,14,.4);c.pole('iron',[u,.5,-5.53],[u,.5,-5.42],.05,iron,7,.1)
   }
 }
 c.build()
}
/** Engines on the far bank, their burning shot, storm bolts and drifting ash.
 * Everything is a function of the clock. The simulation never sees any of it. */
export class Siege {
 private arms:Mesh[][]
 constructor(private sun:Light){litter(sun);this.arms=ENGINES.map(()=>arm(sun))}
 private bolt(w:Weather,t:number,seed:number,dir:Vector3){
   const k=t<.09?1:t<.14?.25:t<.24?.8:cap((.42-t)*4)
   if(k<=0)return
   const a=mix(-1.15,1.15,hash(seed))+(hash(seed+5)>.75?Math.PI:0),r=178
   let p:Vec={x:Math.sin(a)*r,y:148,z:46+Math.cos(a)*r}
   const fork=(p:Vec,n:number,down:number,wide:number,id:number)=>{
     for(let i=0;i<n;i++){
       const q={x:p.x+(hash(id+i*3.1)-.5)*19,y:p.y-down*(.6+.8*hash(id+i)),z:p.z+(hash(id+i*7.7)-.5)*19}
       w.fire.line(p,q,wide*2.7,[.55,.75,1.25,.34*k],dir);w.fire.line(p,q,wide,[4.6,5.4,7.2,k],dir)
       if(wide>.3&&hash(id+i*1.7)>.62)fork(q,4,down*.8,wide*.45,id+i*13)
       p=q
     }
   }
   fork(p,11,11,.42,seed*17)
   w.fire.add(p.x,132,p.z,w.rx*62,0,w.rz*62,0,40,0,0,0,[.34,.47,.72,.5*k])
 }
 update(w:Weather,b:Battle,time:number,dir:Vector3,eye:Vector3,menu:boolean){
   const c=w.army,day=menu?0:b.d.dawn,storm=1-smooth((day-.05)/.2)
   const age=b.time-this.sun.lastThunder
   if(age>=0&&age<.42)this.bolt(w,age,Math.floor(this.sun.lastThunder*3)+1,dir)
   for(let e=0;e<ENGINES.length;e++){
     // Winch down slowly, then let the counterweight fall.
     const t=fract((time/PERIOD-e)/3)*PERIOD*3
     const swing=storm<.02?.2:t<.62?smooth(t/.62):1-smooth((t-2.6)/9)
     const {x,z}=ENGINES[e],y=baseY(ENGINES[e])+5.3
     for(const m of this.arms[e]){m.position.set(x,y,z);m.rotation.x=mix(.62,-1.92,swing)}
   }
   if(storm>.02)for(let k=Math.floor(time/PERIOD);k>=Math.max(0,Math.floor(time/PERIOD)-1);k--){
     const e=((k%3)+3)%3,t=time-k*PERIOD-.42,from=ENGINES[e],to=TARGETS[Math.floor(hash(k*1.31)*TARGETS.length)]
     if(t<0)continue
     const at=(u:number)=>({x:mix(from.x,to[0],u),y:mix(baseY(from)+11,to[1],u)+Math.sin(u*Math.PI)*(17+8*hash(k)),z:mix(from.z-3,to[2],u)})
     if(t<FLIGHT){
       const p=at(t/FLIGHT)
       if(c.inView(p.x,p.y,p.z,9)){
         w.heat(p.x,p.y-.4,p.z,1.5,time,true)
         w.card(w.fire,p.x,p.y,p.z,3.1,3.1,0,0,[1.6,.52,.1,.34])
         for(let j=1;j<11;j++){
           const u=t/FLIGHT-j*.013;if(u<0)break
           const q=at(u),s=1-j/11
           w.card(w.fire,q.x,q.y,q.z,.34*s+.16,.34*s+.16,0,0,[4.2,1.25,.16,.75*s])
           if(j%2)w.card(w.smoke,q.x,q.y+j*.07,q.z,.5+j*.16,.5+j*.16,2,j+k,[.07,.06,.06,.42*s])
         }
       }
     }else{
       const h=t-FLIGHT,[x,y,z]=to
       if(h>7||!c.inView(x,y,z,16))continue
       const burst=Math.exp(-5*h),burn=1-smooth((h-1.5)/4)
       w.card(w.fire,x,y,z,5+8*h*burst,5+8*h*burst,0,0,[3.4,1.25,.3,.95*burst])
       for(let j=0;j<5;j++)w.heat(x+(hash(j+k)-.5)*2.6,y+(hash(j*3+k)-.6)*1.8,z+.5,(1+hash(j)*.8)*burn+.01,time+j,true)
       if(h<1.7)for(let j=0;j<26;j++){
         const a=j*2.399,v=3+hash(j+k)*7,s:Vec={x:x+Math.sin(a)*v*h,y:y+(hash(j*2)*9)*h-6*h*h,z:z+.4+Math.abs(Math.cos(a))*v*h*.8}
         w.fire.line(s,{x:s.x-Math.sin(a)*.4,y:s.y+.5*h,z:s.z-.3},.045,[5.1,1.5,.18,1-h/1.7],dir)
       }
       for(let j=0;j<6;j++)w.card(w.smoke,x-h*.9*hash(j),y+1+h*1.6+j*.7,z+.7,1.4+h*.75+j*.2,1.4+h*.75,8.7,j+k*.3,[.13,.115,.105,.42*(1-h/7)])
     }
   }
   // Columns of smoke lean with the wind above the wreck.
   if(c.inView(WRECK.x,9,WRECK.z,13))for(let j=0;j<9;j++){
     const u=fract(time*.055+j/9)
     w.card(w.smoke,WRECK.x+1.2-u*8,5+u*19,WRECK.z,1.4+u*5,1.6+u*5,2,j,[.075+.24*day,.07+.19*day,.07+.17*day,.5*(1-u)*smooth(u*7)])
   }
   // Hot ash rides the updraught once the battle has reached the stone.
   const heat=menu?.45:b.field.broken?1:.34
   const n=Math.round((this.sun.options.preset==='low'?26:72)*heat)
   for(let i=0;i<n;i++){
     const wrap=(v:number,size:number)=>v-Math.floor(v/size)*size
     const rise=.35+hash(i)*.7
     const x=wrap(hash(i+31)*26-time*(1.1+hash(i+7))+Math.sin(time*.9+i)*.6-eye.x,26)-13
     const y=wrap(hash(i+67)*11+time*rise-eye.y,11)-4.5,z=wrap(hash(i+93)*26+Math.sin(time*.7+i*2)*.7-eye.z,26)-13
     const d=Math.hypot(x,z);if(d<1.6)continue
     const fade=smooth((13-d)/4)*smooth((d-1.6)/1.5)*cap((6-Math.abs(y-1))*.5)
     const blink=.45+.55*Math.sin(time*(5+hash(i)*6)+i)**2,size=.011+.012*hash(i+3)
     w.card(w.fire,eye.x+x,eye.y+y,eye.z+z,size,size*1.5,0,0,[5.2,1.45,.16,fade*blink*(1-.6*day)])
   }
 }
}
