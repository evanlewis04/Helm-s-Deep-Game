import {LOUVRES} from '../sim/quarters'
import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import {Constants} from '@babylonjs/core/Engines/constants'
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector'
import {cap,mix,Random,smooth,TAU,type Fighter,type Vec} from '../sim/core'
import type {Battle} from '../sim/battle'
import {ignition,rupture} from './rupture'
import {Rain} from './rain'
import {Standards} from './standards'
import {alight,ascend,track,warHorn,wave} from './impact'
import {Downfall,Siege} from './siege'
import {ramYaw} from '../sim/job'
import {Spoils} from './spoils'
import {shaftAt} from '../sim/ballistics'
import {ridge} from '../sim/field'
import type {Company} from './company'
import type {Fortress} from './fortress'
import type {Light} from './light'
const vert=`
precision highp float;
attribute vec3 position;attribute vec4 tint;attribute vec4 params;
uniform mat4 viewProjection;uniform vec3 eye;
varying vec4 paint;varying vec4 q;
void main(){
 paint=tint;q=vec4(sign(params.x),params.yzw);
 gl_Position=viewProjection*vec4(position,1.);
 // A card of light or smoke is flat, and the stone behind a torch would cut it
 // off in a straight line. It is tested as if it stood a little nearer.
 float lead=(abs(params.x)-1.)*8.;
 if(lead>.001&&gl_Position.w>.1){
   vec3 v=eye-position;float d=max(.01,length(v));
   vec4 near=viewProjection*vec4(position+v*(min(lead,.5*d)/d),1.);
   if(near.w>.09)gl_Position.z=near.z/near.w*gl_Position.w;
 }
}
`
const frag=`
precision highp float;
varying vec4 paint;varying vec4 q;uniform sampler2D clouds;uniform vec4 weather;
void main(){
 vec2 uv=q.xy;float r=dot(uv,uv);float alpha=0.;vec3 col=paint.rgb;
 // Glows, smoke and dust are round and have ended here.
 if(r>=1.&&(q.z<.5||q.z>=1.5&&q.z<2.5||q.z>=8.5&&q.z<=9.5))discard;
 if(q.z<.5){
   alpha=pow(max(0.,1.-sqrt(r)),2.);
 }else if(q.z<1.5){
   float y=uv.y*.5+.5;
   vec2 u=vec2(uv.x*.089,y*.22)+vec2(q.w,-weather.x*.61);
   float a=textureLod(clouds,u,0.).r,b=textureLod(clouds,u*1.36+.55,0.).r;
   float x=uv.x+(a-.49)*(.54+.63*y)+y*y*.34;
   float edge=(1.-y)*.62+.131;
   float s=1.-abs(x)/edge-abs(y-.34)*.78+(b-.47)*1.15;
   float core=smoothstep(.32,.92,s-.14*y);
   col*=mix(vec3(1.,.36,.081),vec3(1.52,1.54,1.19),core);
   alpha=smoothstep(-.28,.36,s)*smoothstep(.02,.21,y)*(1.-smoothstep(.7,1.,y));
 }else if(q.z<2.5){
   vec2 p=uv*.249+vec2(q.w*.143+weather.x*.015,q.w*.13-weather.x*.047);
   float smoke=textureLod(clouds,p,0.).r+.38*textureLod(clouds,p*2.43,0.).r;
   alpha=clamp((1.-r)*1.3,0.,1.)*smoothstep(.28,.97,smoke);
 }else if(q.z<3.5){
   alpha=(1.-abs(uv.x))*(1.-uv.y*uv.y);
 }else if(q.z<4.5){
   alpha=smoothstep(.0,.1,1.-abs(uv.x))*smoothstep(.0,.08,1.-abs(uv.y));
 }else if(q.z<5.5){
   alpha=(1.-smoothstep(.057,.162,abs(sqrt(r)-.82)))*.91;
 }else if(q.z<6.5){
   // Project a scalloped crown upward from the water on impact.
   float y=uv.y*.5+.5;
   float crown=abs(uv.x)-(.14+.72*y);
   float spikes=cos(uv.x*25.+q.w*31.)*.19+.61;
   alpha=(1.-smoothstep(.0,.32,abs(crown)))*(1.-smoothstep(spikes-.27,spikes,y));
   alpha+=max(0.,1.-abs(uv.x))*(1.-smoothstep(.0,.27,y));
 }else if(q.z<7.5){
   vec2 p=uv*vec2(.127,.064)+vec2(q.w+weather.x*.004,q.w*.317);
   float haze=textureLod(clouds,p,0.).r;
   float v=smoothstep(0.,.25,1.-abs(uv.y));
   alpha=max(0.,1.-abs(uv.x))*(.36+.81*haze)*v*(.85+.15*uv.y);
 }else if(q.z<8.5){
   alpha=1.-smoothstep(.06,.92,abs(uv.x));
 }else if(q.z>10.5){
   // A flying spark: a white-hot head at the near end, a tail that thins and
   // reddens, and a breath of light about it.
   float y=uv.y*.5+.5,x=abs(uv.x);
   float slim=mix(.42,.1,smoothstep(.04,1.,y));
   float core=1.-smoothstep(slim*.35,slim,x);
   float length1=smoothstep(0.,.09,y)*pow(1.-y,1.5);
   col=mix(col*vec3(1.,.62,.4),col*vec3(1.25,1.45,2.2)+vec3(.5,.34,.16),core*(1.-smoothstep(0.,.55,y)));
   alpha=length1*(core+.2*(1.-x)*(1.-x));
 }else if(q.z>9.5){
   float dist=abs(sqrt(r)-.82);
   float heat=smoothstep(.01,.12,dist);
   float wedge=smoothstep(-.92,-.24,sin(19.*atan(uv.y,uv.x)));
   alpha=(1.-smoothstep(.011,.029,dist))*(.53+.47*wedge)+.23*(1.-heat);
 }else{
   // Dust has a denser rolling core and a thin backlit sunward edge.
   vec2 p=uv*.23+vec2(q.w*.371+weather.x*.019,q.w*.117-weather.x*.078);
   float low=textureLod(clouds,p,0.).r;
   float high=textureLod(clouds,p*2.38+vec2(.12,.317),0.).r;
   float density=1.-r+1.31*(low-.51)+.62*(high-.48);
   alpha=smoothstep(.03,.86,density)*(1.-smoothstep(.63,1.,r));
   float edge=1.-smoothstep(.22,.85,density);
   col*=.49+.61*low+.41*high+.57*edge+.26*uv.y;
 }
 gl_FragColor=vec4(col,clamp(alpha*paint.a,0.,1.));
}
`
type C=[number,number,number,number]
export class Sprites {
 p:Float32Array;c:Float32Array;q:Float32Array
 m:Mesh;count=0;shader:ShaderMaterial
 constructor(sun:Light,public max:number,add:boolean,order:number){
   this.p=new Float32Array(max*12);this.c=new Float32Array(max*16);this.q=new Float32Array(max*16)
   const indices=new Uint16Array(6*max)
   for(let i=0;i<max;i++){const k=i*4;indices.set([k,k+2,k+1,k,k+3,k+2],i*6)}
   this.m=new Mesh('Rain and fire '+order,sun.scene)
   const m=this.m
   m.setVerticesData('position',this.p,true,3);m.setVerticesData('tint',this.c,true,4);m.setVerticesData('params',this.q,true,4)
   m.setIndices(indices);m.alwaysSelectAsActiveMesh=true;m.isPickable=false;m.alphaIndex=order
   const mat=this.shader=new ShaderMaterial('Atmosphere '+order,sun.scene,{vertexSource:vert,fragmentSource:frag},{attributes:['position','tint','params'],uniforms:['viewProjection','weather','eye'],samplers:['clouds'],needAlphaBlending:true})
   mat.backFaceCulling=false;mat.alphaMode=add?Constants.ALPHA_ADD:Constants.ALPHA_COMBINE
   mat.disableDepthWrite=true;mat.setTexture('clouds',sun.cloud);m.material=mat
 }
 add(x:number,y:number,z:number,rx:number,ry:number,rz:number,ux:number,uy:number,uz:number,kind:number,seed:number,c:C){
   if(this.count>=this.max)return
   const i=this.count++*4
   // How much nearer than it is the card may be tested, by its kind and size.
   // Whatever lies on the ground or is as thin as a line stays where it is.
   const tall=Math.abs(uy),flat=tall<.5*Math.hypot(ux,uz)
   const lead=flat?0:kind<.5?Math.min(1.7,.9*Math.max(tall,Math.hypot(rx,rz))):kind<1.5?Math.min(.55,.5*tall):kind<2.5||kind>8.5&&kind<9.5?Math.min(1.5,.7*tall):0,edge=1+lead/8
   for(let j=0;j<4;j++){
     const s=j===1||j===2?1:-1,t=j<2?-1:1
     const a=(i+j)*3,b=(i+j)*4
     this.p[a]=x+rx*s+ux*t;this.p[a+1]=y+ry*s+uy*t;this.p[a+2]=z+rz*s+uz*t
     this.c[b]=c[0];this.c[b+1]=c[1];this.c[b+2]=c[2];this.c[b+3]=c[3]
     this.q[b]=s*edge;this.q[b+1]=t;this.q[b+2]=kind;this.q[b+3]=seed
   }
 }
 line(a:Vec,b:Vec,w:number,c:C,dir:Vector3,kind=3){
   const x=(b.x-a.x)/2,y=(b.y-a.y)/2,z=(b.z-a.z)/2
   const rx=dir.y*z-dir.z*y,ry=dir.z*x-dir.x*z,rz=dir.x*y-dir.y*x
   const s=w/Math.max(.000001,Math.hypot(rx,ry,rz))
   this.add(a.x+x,a.y+y,a.z+z,rx*s,ry*s,rz*s,x,y,z,kind,0,c)
 }
 feed(sun:Light){
   this.shader.setVector4('weather',sun.weather).setVector3('eye',sun.eye)
   this.m.setEnabled(this.count>0)
   this.m.subMeshes[0].indexCount=this.count*6
   if(this.count){
     this.m.getVertexBuffer('position')!.updateDirectly(this.p.subarray(0,this.count*12),0)
     this.m.getVertexBuffer('tint')!.updateDirectly(this.c.subarray(0,this.count*16),0)
     this.m.getVertexBuffer('params')!.updateDirectly(this.q.subarray(0,this.count*16),0)
   }
   this.count=0
 }
}
const fract=(x:number)=>x-Math.floor(x)
const hash=(x:number)=>fract(Math.sin(x*762.33+3.6)*9124.253)
/** How long the last spark of a blow lives. */
const SPARK=.62
/** Sparks off iron. Each flies its own arc, cools from white to a dull red,
 * and hops once where it meets the ground. Its tail is the way it came in the
 * last fortieth of a second, so quick ones draw out and slow ones do not. */
export function sparks(fire:Sprites,f:Vec&{id:number},t:number,n:number,pale:boolean,ground:number,eye:Vec,dir:Vector3){
 const d=Math.hypot(f.x-eye.x,f.y-eye.y,f.z-eye.z),width=Math.max(.017,d*.0021)
 for(let j=0;j<n;j++){
   const id=f.id*13+j,life=.2+(SPARK-.2)*hash(id+3)**1.6
   if(t>=life)continue
   const a=TAU*hash(id),speed=1.5+6.2*hash(id+7)**1.7,lift=.2+3.6*hash(id+11)
   const where=(s:number)=>{
     const r=speed*(1-Math.exp(-3.2*s))/3.2
     let y=f.y+lift*s-6.4*s*s
     if(y<ground+.03){y=ground+.03+(ground+.03-y)*.3}
     return {x:f.x+Math.sin(a)*r,y,z:f.z+Math.cos(a)*r}
   }
   const k=t/life,glow=(1-k)*(1-k*.4)
   fire.line(where(t),where(Math.max(0,t-.026-.012*hash(id+5))),width*(1-.45*k),
     pale?[4.4-1.4*k,4.1-2.5*k,4.6-4.2*k,glow]:[5.4-1.8*k,2.7-2*k,.8-.74*k,glow],dir,11)
 }
}
export class Weather {
 smoke:Sprites;fire:Sprites;cloth:Standards;rain:Rain;siege:Siege;spoils:Spoils;downfall:Downfall
 rx=1;rz=0
 private fixed=0;private near:Fighter[]=[]
 constructor(public sun:Light,public fortress:Fortress,public army:Company){
   this.smoke=new Sprites(sun,1700,false,2)
   this.fire=new Sprites(sun,9400,true,3)
   this.cloth=new Standards(sun)
   this.rain=new Rain(sun)
   this.siege=new Siege(sun)
   this.spoils=new Spoils(sun);this.downfall=new Downfall()
   this.fixed=sun.torches.length
 }
 /** A flame that comes and goes. It lights stone and men through the same
  * eight lamps as the braziers, and lasts until the next frame's list. */
 lamp(x:number,y:number,z:number,power:number){
   if(power>1.5)this.sun.torches.push({x,y,z,power,phase:x*23+z*.65,kind:'torch'})
 }
 card(batch:Sprites,x:number,y:number,z:number,w:number,h:number,kind:number,phase:number,c:C){
   batch.add(x,y,z,this.rx*w,0,this.rz*w,0,h,0,kind,phase,c)
 }
 heat(x:number,y:number,z:number,k:number,time:number,distant=false){
   const f=time*10+x*17+z*.18,fl=.96+Math.sin(f)*.088+Math.cos(f*1.3)*.07
   const dp=Math.hypot(this.army.eye.x-x,this.army.eye.z-z,this.army.eye.y-y)
   const near=smooth((dp-.38)/1.63)
   const fade=cap(1-dp/158,.15,1)*near
   const h=k*.49*fl
   const scale=distant?.85:.98
   const flick=.073*Math.cos(f*.49)
   this.card(this.fire,x-.033*k,y+.136*k,z,.419*k*scale,h*scale,1,(x-z)*.037,[3.2,1.155,.197,fade])
   this.card(this.fire,x,y,z,1.51*k,1.61*k,0,0,[.81,.258,.041,(distant?.27:.286)*fl*fade])
   this.card(this.fire,x,y-.085*k,z,.229*k,.355*k,0,0,[5.17,1.87,.44,.84*fade])
   if(distant)return
   this.card(this.fire,x+(.073+flick)*k,y+.115*k,z+.062*k,.33*k,h*.95,1,.89+z*.147,[2.09,.557,.076,.77*fade])
   for(let j=0;j<4;j++){
     const t=fract(time*.66+j*.25+x*.7),ox=Math.sin(t*8+z+j)
     this.card(this.fire,x+ox*.18*k-t*t*.51,y+t*1.71*k,z+.14*ox,.019*k,.047*k,0,0,[5.4,1.51,.12,(1-t)*.69*near])
   }
   this.card(this.smoke,x-.52+flick,y+1.39*k,z,.84*k,1.47*k,2,x,[.097,.079,.074,.34*near])
 }
 /** What earlier fighting left on the ground: burns, spent arrows, and the
  * dark patch under each of the fallen. */
 private remains(b:Battle,time:number,dir:Vector3,eye:Vector3){
   const c=this.army,f=b.field,day=b.d.dawn,{bodies,shafts,scorches}=b.aftermath,low=this.sun.options.preset==='low'
   const flat=(x:number,y:number,z:number,r:number,kind:number,seed:number,ink:C)=>{
     const dy=(a:number,o:number)=>cap((f.height(x+a,z+o)-f.height(x-a,z-o))*.5,-r*.7,r*.7)
     this.smoke.add(x,y,z,r,dy(r,0),0,0,dy(0,r),r,kind,seed,ink)
   }
   for(const s of scorches){
     if(!c.inView(s.x,s.y,s.z,s.r))continue
     flat(s.x,s.y+.066,s.z,s.r*1.5,2,s.x*1.3+s.z,[.006,.005,.005,.92])
     const heat=1-(time-s.t)/14
     if(heat>0)for(let j=0;j<5;j++){
       const a=j*2.4+s.x,r=s.r*(.2+.6*hash(j+s.z)),g=heat*(.6+.4*Math.sin(time*(2+j)+j*3))
       this.fire.add(s.x+Math.sin(a)*r,s.y+.09,s.z+Math.cos(a)*r,.13,0,0,0,0,.1,0,0,[3.2,.62,.06,.8*g])
     }
   }
   for(let i=bodies.length-1,n=0;i>=0&&n<(low?26:96);i--,n++){
     const v=bodies[i]
     if(!c.inView(v.x,v.y,v.z,2.4))continue
     const left=smooth(b.aftermath.left(v,time)*1.3),k=v.mounted?1.6:1
     flat(v.x,v.y+.072,v.z,.95*k,0,v.id,[.002,.003,.004,.8*left])
     // It spreads for a while after he has fallen, and rain and mud take it in.
     const spread=smooth((time-v.t+1)/5)
     if(!low)flat(v.x+.3*Math.sin(v.id),v.y+.069,v.z+.3*Math.cos(v.id),(.5+.55*spread)*k,2,v.id*.37,v.side==='ward'?[.017,.003,.0025,.72*left]:[.011,.006,.004,.72*left])
   }
   const wood=1+3.2*day
   for(let i=shafts.length-1;i>=0;i--){
     const s=shafts[i],d=Math.hypot(s.x-eye.x,s.y-eye.y,s.z-eye.z)
     if(d>(low?17:32)||d<.6||!c.inView(s.x,s.y,s.z,.8))continue
     const a=time-s.t,q=a<.6?.05*Math.sin(93*a)*Math.exp(-9*a):0,fade=1-smooth((d-(low?12:25))/6)
     const tail={x:s.x+s.dx,y:s.y+s.dy+q,z:s.z+s.dz},w=Math.max(.011,d*.0011)
     this.smoke.line(s,tail,w,[.105*wood,.07*wood,.04*wood,fade],dir,4)
     this.smoke.line({x:s.x+s.dx*.76,y:s.y+s.dy*.76+q,z:s.z+s.dz*.76},tail,w*2.6,[.2*wood,.19*wood,.165*wood,.9*fade],dir,8)
   }
 }
 private objectives(b:Battle,time:number,dir:Vector3,eye:Vector3){
   const d=b.d,o=d.order,gear=this.fortress.gear
   if(d.runnerLive&&d.ignition>=0&&!d.held){
     ignition(this,b,time,dir,eye)
   }
   if(gear.anchor&&gear.visibility>.01){
     const {x,y,z}=gear.anchor
     const fade=gear.visibility
     this.cloth.add(x,y+3.31,z,.998*fade,1.47,gear.side,0,1.126)
     this.card(this.fire,x,y+3.63,z,.26,.26,0,0,[1.24,.75,.24,.36*fade])
   }
   if(gear.cache){
     const {x,y,z}=gear.cache
     if(d.used?!b.ward:b.ward)this.heat(x+.15,y+1.08,z+.21,.86,time)
     else if(!d.used)this.card(this.smoke,x+.15,y+1.04,z+.21,.67,.86,2,0,[.054,.032,.021,.65])
   }
   if(d.hornAt>=0&&b.time-d.hornAt<3.2&&d.phase==='sortie'){
     const k=cap((b.time-d.hornAt)/3.2)
     this.card(this.fire,-29.97,10.4,-22.13,2.13,2.48,0,0,[3.3,1.23,.28,(1-k)*.58])
     for(let i=0;i<3;i++){
       const u=fract(k+i/3),size=.99+u*3.6
       this.fire.add(-29.97,10.36+u*2,-22.09+u*6,size,0,0,0,size,0,5,i,[1.38,.83,.27,.41*(1-u)*(1-k)])
     }
   }
   if(this.sun.stage||!o||o.task==='ladder'||o.task==='gate'||o.task==='ram'||o.task==='horn'&&d.hornAt>0)return
   const h=b.field.height(o.x,o.z)
   if(!this.army.inView(o.x,h+1,o.z,8))return
   const interact=d.carried||o.task==='colours'||o.task==='horn'
   const radius=interact?2.84:6.46
   const pulse=.8+Math.sin(time*3)*.14
   const tint:C=d.used&&!d.carried?(b.ward?[.32,1.14,1.24,.433]:[1.24,.39,.18,.43]):[1.45,.925,.354,.52*pulse]
   const n=48
   for(let k=0;k<n;k++){
     const start=k*TAU/n,end=(k+(k%4?.71:.89))*TAU/n
     const x=o.x+radius*Math.sin(start),z=o.z+radius*Math.cos(start)
     const xx=o.x+radius*Math.sin(end),zz=o.z+radius*Math.cos(end)
     const y=b.field.height(x,z),yy=b.field.height(xx,zz)
     if(Math.abs(y-yy)>.35||Math.abs(y-h)>2.15||!b.field.walkable(x,z))continue
     const width=k%4===0?.064:.038
     this.fire.add((x+xx)*.5,(y+yy)*.5+.093,(z+zz)*.5,width*Math.sin(start),0,width*Math.cos(start),(xx-x)*.5,(yy-y)*.5,(zz-z)*.5,3,0,tint)
   }
 }
 /** The ram on fire: from the first torch to the last coals. */
 private ram(b:Battle,time:number){
   const j=b.d.job,heat=j.burnt?cap(1.25-(b.time-j.endedAt)/75):j.burn*.7
   if(!j.on||j.cleared||heat<.02)return
   const q=j.spot,a=ramYaw(j.z),sn=Math.sin(a),cs=Math.cos(a),y=b.field.height(q.x,q.z)
   if(!this.army.inView(q.x,y+1,q.z,5))return
   for(let i=0;i<8;i++){
     const along=(i-3.5)*.66,side=(hash(i*3+1)-.5)*1.4,x=q.x+cs*side+sn*along,z=q.z-sn*side+cs*along
     const k=(1.15+hash(i)*.95)*heat*(.9+.1*Math.sin(time*5+i*2)),low=y-along*.24+.5+hash(i+4)*1.1
     if(k>.05)this.heat(x,low,z,k,time+i*.7,i>3)
     const u=fract(time*.16+hash(i+7))
     this.card(this.smoke,x-u*1.6,y+1.8+u*5,z,.6+u*1.6,.8+u*1.7,2,i,[.1,.09,.085,.42*(1-u)*smooth(u*6)*cap(heat*1.5)])
   }
   this.lamp(q.x,y+1.8,q.z,26*cap(heat)*(.9+.1*Math.sin(time*11)))
 }
 update(b:Battle,time:number,dir:Vector3,eye:Vector3,menu=false){
   this.sun.torches.length=this.fixed
   const c=this.army,dirLen=Math.max(.01,Math.hypot(dir.z,dir.x))
   this.rx=dir.z/dirLen;this.rz=-dir.x/dirLen
   if(!menu)this.objectives(b,time,dir,eye)
   for(const flag of this.fortress.flags){
     const {x,y,z,w,h,attack}=flag
     if(!c.inView(x,y,z,h+1)||Math.hypot(eye.x-x,eye.z-z)<3.2)continue
     const phase=flag.turn+z*.816
     this.cloth.add(x,y,z,w,h,attack,flag.yaw??Math.PI+.44*Math.sin(phase*17.81),phase)
   }
   for(let j=0;j<c.contactCount;j+=4){
     const a=c.contacts,x=a[j],y=a[j+1],z=a[j+2],r=a[j+3]
     const dy=ridge(x,z+r)-y
     this.smoke.add(x,y+.079,z,r,ridge(x+r,z)-y,0,0,dy,r,0,.2,[.003,.004,.006,.63])
   }
   for(const flag of c.pennants){
     this.cloth.add(flag.x,flag.y,flag.z,1.17,1.613,false,-.66,flag.x*.68,2.98)
   }
   for(const u of b.units){
     if(!c.inView(u.x,u.y+1,u.z,2.45)||u.dead>2.2)continue
     const k=u.mounted?1.45:.9
     const y=b.field.height(u.x,u.z)
     if(!u.link&&Math.abs(y-u.y)<.5){
       const dy=(x:number,z:number)=>cap((b.field.height(u.x+x,u.z+z)-b.field.height(u.x-x,u.z-z))*.5,-k*.76,k*.76)
       this.smoke.add(u.x,y+.077,u.z,k,dy(k,0),0,0,dy(0,k*1.12),1.12*k,0,u.id,[.002,.003,.004,.86])
     }
     if(u.mounted&&u.alive&&u.speed>.53&&u.z>37&&b.phase==='dawn'){
       // Galloping horses on the slope break up the ground mist. Keep
       // the wake below the saddle, with cooler spray in the flooded ford.
       const range=Math.hypot(eye.x-u.x,eye.z-u.z)
       const strength=smooth((u.speed-.53)/.39)*smooth((range-2.63)/6.5)
       if(strength>.01){
         const sn=Math.sin(u.yaw),cs=Math.cos(u.yaw)
         const age=fract(u.stride*2+u.id*.5),dry=smooth((u.z-47)/13)
         for(let j=0;j<(this.sun.options.preset==='low'?1:2);j++){
           const t=age+j,back=.83+1.84*t,off=.204*Math.sin(u.id*3.67)-.139*t
           const x=u.x-sn*back+cs*off,z=u.z-cs*back-sn*off
           const y=ridge(x,z)+.164+.296*t
           const fade=strength*(1-.493*t)*smooth(age*3.2+j)
           this.card(this.smoke,x,y,z,.624+.735*t,.43+.382*t,2,u.id*.173,
             [.542+.28*dry,.606+.018*dry,.683-.249*dry,.246*fade])
         }
       }
     }
     if(u.company==='rider'&&u.mounted&&u.alive&&(u.id%6===2||u.role==='rider')&&!u.player){
       const a=cap((time-b.time)*30)
       const x=mix(u.px,u.x,a)+.47*Math.cos(u.yaw)-.318*Math.sin(u.yaw)
       const z=mix(u.pz,u.z,a)-.47*Math.sin(u.yaw)-.318*Math.cos(u.yaw)
       const top=mix(u.py,u.y,a)+4.49+.091*Math.sin(u.stride*6.28)
       const dx=x-eye.x,dz=z-eye.z
       if(dx*dx+dz*dz>33||Math.abs(dx*this.rx+dz*this.rz)>1.74)
         this.cloth.add(x,top,z,1.025,1.382,false,-.611,3.752+u.id,2.901)
     }
     if(u.company==='refuge'&&u.alive&&!u.fixed){
       const ink:C=[.37,1.61,1.77,.96]
       this.fire.line({x:u.x-.19,y:u.y+2.58,z:u.z},{x:u.x,y:u.y+2.35,z:u.z},.061,ink,dir)
       this.fire.line({x:u.x+.19,y:u.y+2.58,z:u.z},{x:u.x,y:u.y+2.35,z:u.z},.061,ink,dir)
     }
     if(u.company==='ione'&&u.alive&&(b.phase==='wall'||b.phase==='breach'||b.phase==='rain')){
       const a=cap((time-b.time)*30)
       const x=mix(u.px,u.x,a)+.289*Math.cos(u.yaw)-.18*Math.sin(u.yaw)
       const z=mix(u.pz,u.z,a)-.289*Math.sin(u.yaw)-.18*Math.cos(u.yaw)
       const top=mix(u.py,u.y,a)+3.09+.038*Math.sin(u.stride*12.56)
       const depth=(x-eye.x)*dir.x+(top-eye.y)*dir.y+(z-eye.z)*dir.z
       const lateral=(x-eye.x)*this.rx+(z-eye.z)*this.rz
       if(depth>4.35||Math.abs(lateral)>1.28)
         this.cloth.add(x,top,z,.593,.937,false,.12,2.38,2.15)
     }
     if(u.company==='courier'&&u.alive)this.heat(u.x,u.y+2.04,u.z,.97,time)

   }
   this.remains(b,time,dir,eye)
   // Men on fire, the nearest first. The rest of the crowd hides the others.
   const lit=this.near;lit.length=0
   for(const u of b.units)if(u.burning>0&&u.alive&&c.inView(u.x,u.y+1,u.z,2))lit.push(u)
   if(lit.length){
     const far=(u:Fighter)=>(u.x-eye.x)**2+(u.z-eye.z)**2,a=cap((time-b.time)*30)
     lit.sort((p,q)=>far(p)-far(q))
     lit.slice(0,this.sun.options.preset==='low'?6:10).forEach((u,i)=>{
       const x=mix(u.px,u.x,a),y=mix(u.py,u.y,a),z=mix(u.pz,u.z,a)
       alight(u,x,y,z,time,i<4&&far(u)<400,this.fire,this.smoke,this.rx,this.rz)
       // One lamp for them all. Each more is paid for over half the screen.
       if(i<1)this.lamp(x,y+1.5,z,17*smooth(u.burning*1.6)*(.9+.12*Math.sin(time*17+u.id)))
     })
   }
   for(const s of c.beacons){
     const far=smooth((Math.hypot(s.x-eye.x,s.z-eye.z)-6)/36),r=.204+far*1.16
     this.card(this.fire,s.x,s.y,s.z,r,r,0,0,[1.37,1.83,2.78,.59])
     this.card(this.fire,s.x,s.y,s.z,r*.119,r*1.98,3,0,[2.82,2.22,1.54,.63])
     this.card(this.fire,s.x,s.y,s.z,r*1.04,r*.049,3,0,[2.82,2.12,1.4,.66])
   }
   for(const {points,player,danger} of c.traces){
     let was=0
     for(let i=1;i<points.length;i++){
       const a=points[i-1],z=points[i]
       const speed=Math.hypot(a.x-z.x,a.y-z.y,a.z-z.z)/Math.max(z.time-a.time,.001)
       const alpha=cap((speed-3)*.08)*i/points.length
       const old=was;was=alpha
       if(alpha<.05&&old<.05)continue
       const color:C=danger?[2.62,.55,.12,.72]:player?[2.14,1.73,1.04,.62]:[.95,1.1,1.28,.31]
       // A curve through the samples, thin and faint at the tail. Straight
       // bars between frames read as planks nailed to the air.
       const p=points[i-2]??a,q=points[i+1]??z,steps=5
       let from:Vec=a
       for(let k=1;k<=steps;k++){
         const s=k/steps,s2=s*s,s3=s2*s
         const c0=(-s3+2*s2-s)/2,c1=(3*s3-5*s2+2)/2,c2=(-3*s3+4*s2+s)/2,c3=(s3-s2)/2
         const to={x:c0*p.x+c1*a.x+c2*z.x+c3*q.x,y:c0*p.y+c1*a.y+c2*z.y+c3*q.y,z:c0*p.z+c1*a.z+c2*z.z+c3*q.z}
         const along=(i-1+s)/(points.length-1)
         // Swells from the tail and rounds off at the blade, at any frame rate.
         const lead=Math.min(1,(1-along)*4),glow=mix(old,alpha,s)*(.2+.8*lead*(2-lead))
         this.fire.line(from,to,(player||danger?.05:.03)*(.12+along)*(.2+glow*1.1),[color[0],color[1],color[2],color[3]*along*.72*glow],dir,8)
         from=to
       }
     }
   }
   // The hearths under the roofs, a thread of smoke that the wind lays over.
   for(const [i,[x,y,z]] of LOUVRES.entries())if(c.inView(x,y+3,z,5))for(let j=0;j<8;j++){
     const u=(time*.085+j/8+i*.31)%1
     this.card(this.smoke,x-u*u*4.5+.3*Math.sin(j*2+time*.3)*u,y+u*6.2,z+.5*Math.sin(j*3)*u,.35+u*1.5,.6+u*1.3,2,j+i*3,[.15,.15,.155,.36*(1-u)*smooth(u*7)])
   }
   for(let j=0;j<this.fixed;j++){
     const l=this.sun.torches[j]
     if(!c.inView(l.x,l.y,l.z,3)||b.field.broken&&l.fragile)continue
     if(Math.hypot(eye.x-l.x,eye.y-l.y,eye.z-l.z)<.37)continue
     if(l.kind==='window')this.card(this.fire,l.x,l.y,l.z,1.2,1.64,0,0,[1,.415,.104,.47])
     else if(l.kind==='candle')this.card(this.fire,l.x,l.y,l.z,.42,.42,0,0,[1.1,.5,.14,.5])
     else this.heat(l.x,l.y,l.z,l.kind==='beacon'?1.11:.81,time,l.kind==='ember')
   }
   for(const s of c.stars)this.heat(s.x,s.y,s.z,s.scale,time,true)
   for(const s of b.shots){
     const t=cap(s.time/s.duration)
     const tip=shaftAt(s,t),tail=shaftAt(s,Math.max(0,t-.021/s.duration))
     this.fire.line(tip,tail,s.magic?.059:s.source.player?.026:.017,s.magic?[1.48,1.19,.65,.85]:s.source.player?[1.87,1.34,.71,.97]:[1.23,.89,.55,.8],dir)
     if(s.source.player&&!s.magic)this.card(this.fire,tip.x,tip.y,tip.z,.049,.049,0,0,[2.6,2.1,1.4,.92])
   }
   for(const f of b.effects){
     const t=Math.max(0,time-f.t-1/30)
     if(f.kind==='foot'||f.kind==='splash'||f.kind==='hoof'){
       if(t<.3)track(b.field,f,t,this.fire,dir,b.d.dawn)
       continue
     }
     if(f.kind==='shaft'&&f.end&&t<1.6){
       const stick=f.surface!=='flesh'&&f.surface!=='shield'
       const scale=.66/(Math.hypot(f.x-f.end.x,f.y-f.end.y,f.z-f.end.z)||1)
       if(t<(stick?1.5:.115)){
         const tail={x:f.x+(f.end.x-f.x)*scale,y:f.y+(f.end.y-f.y)*scale+.066*Math.sin(93*t)*Math.exp(-16*t),z:f.z+(f.end.z-f.z)*scale}
         this.fire.line(f,tail,.018,[.63,.38,.17,.94],dir)
         this.card(this.fire,tail.x,tail.y,tail.z,.041,.087,3,t,[1,.91,.67,.9])
       }
       if(t<.19){
         const board=f.surface==='shield',flesh=f.surface==='flesh',k=1-t/.19
         for(let j=0;j<(board?10:flesh?5:7);j++){
           const a=j*2.4+f.id,r=t*(.6+hash(j+f.id)*1.86)
           const p={x:f.x+r*Math.cos(a),y:f.y+1.4*r-8*t*t,z:f.z+r*Math.sin(a)}
           this.fire.line(p,{x:p.x-.06*Math.cos(a),y:p.y-.05+.8*t,z:p.z-.06*Math.sin(a)},.02,board?[2.9,1.97,.83,k]:flesh?[.76,.119,.059,k]:[1.29,1.04,.79,k],dir,11)
         }
       }
       continue
     }
     if(f.kind==='arrow'&&f.end&&t<.87&&f.power===1){
       const a=(n:number)=>({x:mix(f.x,f.end!.x,n),z:mix(f.z,f.end!.z,n),y:mix(f.y,f.end!.y,n)+Math.sin(Math.PI*n)*2.65})
       this.fire.line(a(t/.87),a(Math.max(0,t/.87-.14)),.058,[2.13,1.84,1.31,.92],dir)
     }
     if(f.kind==='blast'){
       if(c.inView(13,5,0,29))rupture(this,t,dir,eye)
       continue
     }
     if((f.kind==='strike'||f.kind==='parry'||f.kind==='gate'||f.kind==='ladder')&&t<SPARK&&c.inView(f.x,f.y,f.z,2)){
       const great=f.power>.7,low=this.sun.options.preset==='low'
       sparks(this.fire,f,t,f.kind==='parry'?(great?22:12):great?(low?9:15):low?3:5,f.kind==='parry',b.field.height(f.x,f.z),eye,dir)
       this.card(this.fire,f.x,f.y,f.z,.53,.59,0,0,[2.14,.95,.21,cap(1-t/.148)*(f.power>.68?.59:.28)])
       if(f.kind==='strike'&&great&&t<.3)for(let j=0;j<6;j++){
         const a=j*2.4+f.id*1.7,r=t*(.8+2.3*hash(j+f.id*3)),p={x:f.x+Math.sin(a)*r,y:f.y+t*(.4+2*hash(j*5+f.id))-6*t*t,z:f.z+Math.cos(a)*r}
         this.smoke.line(p,{x:p.x-.05*Math.sin(a),y:p.y+.05-.2*t,z:p.z-.05*Math.cos(a)},.014,[.075,.007,.005,.8*(1-t/.3)],dir)
       }
     }
     if(f.kind==='light'&&f.power===2&&f.skill){
       const p=b.player,a=cap((time-b.time)*30)
       if(t<2.3&&!menu)ascend({x:mix(p.px,p.x,a),y:mix(p.py,p.y,a),z:mix(p.pz,p.z,a)},t,b.ward,this.fire,this.rx,this.rz,this.sun.options.preset!=='low')
       continue
     }
     if(f.skill==='gorv'){
       if(f.radius&&t<1.25)warHorn(b.field,f,t,this.fire,this.smoke,dir)
       continue
     }
     if(f.skill&&t<.88)wave(b.field,f,t,this.fire,this.smoke,dir)
     else if(f.kind==='heal'&&!f.skill&&t<.47){
       const r=.32+3.9*t
       this.fire.add(f.x,f.y+.13,f.z,r,0,0,0,0,r,5,0,[.24,.93,.632,cap(.57-t*1.23)])
     }
   }
   const day=b.d.dawn
   if(day>.38&&this.sun.options.preset!=='low'){
     const amount=smooth((day-.38)/.46)
     for(let j=0;j<6;j++){
       const x=24-j*12.4-Math.sin(j*3.812)*6
       const z=79+hash(j+29)*21
       const w=2.7+hash(j+537)*4.67
       this.fire.add(x,14,z,w,0,0,8.04,15.59,23.81,7,j,[1,.669,.29,.108*amount])
     }
   }
   const fog=this.sun.options.preset==='low'?14:40
   for(let i=0;i<fog;i++){
     const x=fract(hash(i)+time*.0047)*120-60,z=hash(i+984)*91+9,y=ridge(x,z)+1.33+hash(i+38)*3.67
     if(!c.inView(x,y,z,20))continue
     // Mist moves across the slopes but never fills the lens at close range.
     const separation=smooth((Math.hypot(x-eye.x,z-eye.z)-6)/22)
     if(separation>.04)this.card(this.smoke,x,y,z,12+hash(i+290)*11,3.7,2,i,[.19+day*.41,.234+day*.26,.282+day*.15,(.166-.077*day)*separation])
   }
   if(b.field.broken&&c.inView(13,4,0,18))for(let j=0;j<12;j++){
     const t=fract(time*.127+j*.45),x=13+(j%2?1:-1)*(4.92+Math.sin(j*4)*.98)-t*3.2
     this.card(this.smoke,x,1.36+t*9,Math.cos(j*13)*5,1.53+t*2.68,1.89+t*3,2,j,[.188,.178,.155,(1-t)*.241])
   }
   this.ram(b,time)
   this.siege.update(this,b,time,dir,eye,menu)
   this.spoils.update(this,b,time,dir,eye,menu)
   if(!menu){this.downfall.update(this,b,time);this.fortress.hall.smoke(this,b,time,dir,eye)}
   this.rain.update(b,c,this.fire,time,eye,dir,this.rx,this.rz,this.fortress.drains)
   this.smoke.feed(this.sun);this.fire.feed(this.sun);this.cloth.feed()
 }
}

