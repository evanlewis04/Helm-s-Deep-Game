import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import {Constants} from '@babylonjs/core/Engines/constants'
import {Vector3,Vector4} from '@babylonjs/core/Maths/math.vector'
import {cap,mix,Random,smooth,TAU,type Vec} from '../sim/core'
import type {Battle} from '../sim/battle'
import {ridge} from '../sim/field'
import type {Company} from './company'
import type {Fortress} from './fortress'
import type {Light} from './light'
const vert=`
precision highp float;
attribute vec3 position;attribute vec4 tint;attribute vec4 params;
uniform mat4 viewProjection;
varying vec4 paint;varying vec4 q;
void main(){paint=tint;q=params;gl_Position=viewProjection*vec4(position,1.);}
`
const frag=`
precision highp float;
varying vec4 paint;varying vec4 q;uniform sampler2D clouds;uniform vec4 weather;
void main(){
 vec2 uv=q.xy;float r=dot(uv,uv);float alpha=0.;vec3 col=paint.rgb;
 if(q.z<.5){
   alpha=pow(max(0.,1.-sqrt(r)),2.);
 }else if(q.z<1.5){
   float y=uv.y*.5+.5;
   vec2 u=vec2(uv.x*.089,y*.22)+vec2(q.w,-weather.x*.61);
   float a=textureLod(clouds,u,0.).r,b=textureLod(clouds,u*1.36+.55,0.).r;
   float x=uv.x+(a-.42)*.81+y*.33;
   float edge=(1.-y)*.76+.09;
   float s=1.-abs(x)/edge-abs(y-.39)*.92+(b-.42)*.76;
   col*=mix(vec3(1.25,.54,.22),vec3(1.86,1.8,1.24),smoothstep(.18,.87,s));
   alpha=smoothstep(-.31,.28,s)*smoothstep(.0,.235,y)*(1.-smoothstep(.72,1.,y));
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
 }else if(q.z>6.5){
   vec2 p=uv*vec2(.127,.064)+vec2(q.w+weather.x*.004,q.w*.317);
   float haze=textureLod(clouds,p,0.).r;
   float v=smoothstep(0.,.25,1.-abs(uv.y));
   alpha=max(0.,1.-abs(uv.x))*(.36+.81*haze)*v*(.85+.15*uv.y);
 }else{
   float sun=length(uv*vec2(.93,1.64)+vec2(.0,.16));
   float glyph=1.-smoothstep(.04,.084,abs(sun-.44));
   glyph=max(glyph,(1.-smoothstep(.047,.083,abs(uv.x)))*(1.-step(.79,abs(uv.y))));
   if(q.w<0.)glyph=1.-smoothstep(.07,.11,abs(abs(uv.x)-(.35+.21*uv.y)));
   glyph=max(glyph,step(.88,abs(uv.x)));
   float f=textureLod(clouds,uv*.77,0.).r;
   float fold=.79+.17*sin(uv.x*8.+uv.y*2.-weather.x*3.+q.w);
   col=mix(col,vec3(.95,.613,.24),glyph*.87)*fold*(.71+f*.5);
   alpha=1.-step(uv.y,-.98+abs(uv.x)*.24+f*.086);
 }
 gl_FragColor=vec4(col,clamp(alpha*paint.a,0.,1.));
}
`
type C=[number,number,number,number]
class Sprites {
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
   const mat=this.shader=new ShaderMaterial('Atmosphere '+order,sun.scene,{vertexSource:vert,fragmentSource:frag},{attributes:['position','tint','params'],uniforms:['viewProjection','weather'],samplers:['clouds'],needAlphaBlending:true})
   mat.backFaceCulling=false;mat.alphaMode=add?Constants.ALPHA_ADD:Constants.ALPHA_COMBINE
   mat.disableDepthWrite=true;mat.setTexture('clouds',sun.cloud);m.material=mat
 }
 add(x:number,y:number,z:number,rx:number,ry:number,rz:number,ux:number,uy:number,uz:number,kind:number,seed:number,c:C){
   if(this.count>=this.max)return
   const i=this.count++*4
   for(let j=0;j<4;j++){
     const s=j===1||j===2?1:-1,t=j<2?-1:1
     const a=(i+j)*3,b=(i+j)*4
     this.p[a]=x+rx*s+ux*t;this.p[a+1]=y+ry*s+uy*t;this.p[a+2]=z+rz*s+uz*t
     this.c[b]=c[0];this.c[b+1]=c[1];this.c[b+2]=c[2];this.c[b+3]=c[3]
     this.q[b]=s;this.q[b+1]=t;this.q[b+2]=kind;this.q[b+3]=seed
   }
 }
 line(a:Vec,b:Vec,w:number,c:C,dir:Vector3,kind=3){
   const x=(b.x-a.x)/2,y=(b.y-a.y)/2,z=(b.z-a.z)/2
   const rx=dir.y*z-dir.z*y,ry=dir.z*x-dir.x*z,rz=dir.x*y-dir.y*x
   const s=w/Math.max(.000001,Math.hypot(rx,ry,rz))
   this.add(a.x+x,a.y+y,a.z+z,rx*s,ry*s,rz*s,x,y,z,kind,0,c)
 }
 feed(sun:Light){
   this.shader.setVector4('weather',sun.weather)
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
export class Weather {
 smoke:Sprites;fire:Sprites;cloth:Sprites
 rx=1;rz=0
 constructor(public sun:Light,public fortress:Fortress,public army:Company){
   this.smoke=new Sprites(sun,1380,false,2)
   this.fire=new Sprites(sun,9400,true,3)
   this.cloth=new Sprites(sun,850,false,1)
 }
 card(batch:Sprites,x:number,y:number,z:number,w:number,h:number,kind:number,phase:number,c:C){
   batch.add(x,y,z,this.rx*w,0,this.rz*w,0,h,0,kind,phase,c)
 }
 heat(x:number,y:number,z:number,k:number,time:number,distant=false){
   const f=time*10+x*17+z*.18,fl=.96+Math.sin(f)*.088+Math.cos(f*1.3)*.07
   const dp=Math.hypot(this.army.eye.x-x,this.army.eye.z-z)
   const fade=cap(1-dp/190,.19,1)
   const h=k*.46*fl
   const scale=distant?1.07:.91
   this.card(this.fire,x,y+.1*k,z,.44*k*scale,h*scale,1,f*.001,[4.42,1.35,.27,fade])
   this.card(this.fire,x,y,z,1.71*k,1.88*k,0,0,[.91,.284,.038,.39*fl*fade])
   this.card(this.fire,x,y,z,.283*k,.45*k,0,0,[6.6,2.34,.4,.93*fade])
   if(distant)return
   for(let j=0;j<4;j++){
     const t=fract(time*.66+j*.25+x*.7),ox=Math.sin(t*8+z+j)
     this.card(this.fire,x+ox*.18*k-t*t*.51,y+t*1.71*k,z+.14*ox,.019*k,.061*k,0,0,[5.4,1.51,.12,(1-t)*.77])
   }
   this.card(this.smoke,x-.7,y+1.56*k,z,.92*k,1.67*k,2,x,[.119,.116,.124,.38])
 }
 private objectives(b:Battle,time:number,dir:Vector3,eye:Vector3){
   const d=b.d,o=d.order,gear=this.fortress.gear
   if(d.runnerLive&&d.ignition>=0&&!d.held){
     const t=b.time
     this.heat(-13,1.3,3.9,.98,time)
     this.fire.add(-13,.153,3.9,9.74,0,0,0,0,9.74,5,0,[1.72,.141,.047,.31+.18*Math.sin(t*9)])
   }
   if(gear.anchor){
     const {x,y,z}=gear.anchor
     const sway=Math.sin(time*2.51+x+z)
     // The far corner moves with the wind, the upper hem stays on its crossbar.
     const fade=gear.visibility*smooth((Math.hypot(x-eye.x,y+2.64-eye.y,z-eye.z)-1.67)/1.61)
     const fabric:C=gear.side?[.39,.039,.016,fade]:[.018,.137,.172,fade]
     this.cloth.add(x+.435,y+2.63,z+.12*sway,.504,0,.03,-.086,.69,-.123*sway,6,gear.side?-2:2,fabric)
     this.card(this.fire,x,y+3.63,z,.33,.33,0,0,[1.32,.75,.24,.47*fade])
   }
   if(gear.cache){
     const {x,y,z}=gear.cache
     if(d.used?!b.ward:b.ward)this.heat(x+.15,y+1.08,z+.21,.86,time)
     else if(!d.used)this.card(this.smoke,x+.15,y+1.04,z+.21,.67,.86,2,0,[.054,.032,.021,.65])
   }
   if(d.hornAt>=0&&b.time-d.hornAt<3.2&&d.phase==='sortie'){
     const k=cap((b.time-d.hornAt)/3.2)
     this.card(this.fire,29.97,10.4,-22.13,2.13,2.48,0,0,[3.3,1.23,.28,(1-k)*.58])
     for(let i=0;i<3;i++){
       const u=fract(k+i/3),size=.99+u*3.6
       this.fire.add(29.97,10.36+u*2,-22.09+u*6,size,0,0,0,size,0,5,i,[1.38,.83,.27,.41*(1-u)*(1-k)])
     }
   }
   if(!o||o.task==='ladder'||o.task==='gate'||o.task==='horn'&&d.hornAt>0)return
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
 update(b:Battle,time:number,dir:Vector3,eye:Vector3,menu=false){
   const c=this.army,dirLen=Math.max(.01,Math.hypot(dir.z,dir.x))
   this.rx=dir.z/dirLen;this.rz=-dir.x/dirLen
   if(!menu)this.objectives(b,time,dir,eye)
   for(const flag of this.fortress.flags){
     const {x,y,z,w,h,attack}=flag
     if(!c.inView(x,y,z,h+1)||Math.hypot(eye.x-x,eye.z-z)<3.2)continue
     const swing=Math.sin(time*2.25+x+z)
     this.cloth.add(x+w*.56,y-h*.5,z,w*.49,0,w*.21*swing,-.23*w,h*.5,.19*swing,6,attack?-1:1,attack?[.315,.035,.011,1]:[.012,.109,.145,1])
   }
   for(const u of b.units){
     if(!c.inView(u.x,u.y+1,u.z,2.45)||u.dead>3.8)continue
     const k=u.mounted?1.45:.9
     const y=b.field.height(u.x,u.z)
     if(!u.link&&Math.abs(y-u.y)<.5)this.smoke.add(u.x,y+.069,u.z,k,0,0,0,0,1.12*k,0,u.id,[.002,.003,.004,.86])
     if(u.company==='refuge'&&u.alive&&!u.fixed){
       const ink:C=[.37,1.61,1.77,.96]
       this.fire.line({x:u.x-.19,y:u.y+2.58,z:u.z},{x:u.x,y:u.y+2.35,z:u.z},.061,ink,dir)
       this.fire.line({x:u.x+.19,y:u.y+2.58,z:u.z},{x:u.x,y:u.y+2.35,z:u.z},.061,ink,dir)
     }
     if(u.company==='ione'&&u.alive&&(b.phase==='wall'||b.phase==='breach'||b.phase==='rain')){
       this.cloth.line({x:u.x+.32,y:u.y+.47,z:u.z},{x:u.x+.32,y:u.y+2.82,z:u.z},.047,[.41,.23,.065,1],dir,4)
       this.cloth.add(u.x+.69,u.y+2.41,u.z,.39,0,.05,-.087,.39,.06*Math.sin(time*2.6),6,1,[.016,.16,.21,1])
     }
     if(u.company==='courier'&&u.alive)this.heat(u.x,u.y+2.04,u.z,.97,time)

   }
   for(const s of c.beacons){
     const far=smooth((Math.hypot(s.x-eye.x,s.z-eye.z)-6)/36),r=.26+far*1.48
     this.card(this.fire,s.x,s.y,s.z,r,r,0,0,[1.37,1.83,2.78,.59])
     this.card(this.fire,s.x,s.y,s.z,r*.119,r*1.98,3,0,[2.82,2.22,1.54,.63])
     this.card(this.fire,s.x,s.y,s.z,r*1.04,r*.049,3,0,[2.82,2.12,1.4,.66])
   }
   for(const {points,player,danger} of c.traces){
     for(let i=1;i<points.length;i++){
       const a=points[i-1],z=points[i]
       const speed=Math.hypot(a.x-z.x,a.y-z.y,a.z-z.z)/Math.max(z.time-a.time,.001)
       const alpha=cap((speed-3)*.08)*i/points.length
       if(alpha<.05)continue
       const color:C=danger?[2.62,.55,.12,.72*alpha]:player?[2.14,1.73,1.04,.78*alpha]:[.95,1.1,1.28,.31*alpha]
       this.fire.line(a,z,(player||danger?.055:.032)*(.45+alpha),color,dir,4)
     }
   }
   for(const l of this.sun.torches){
     if(!c.inView(l.x,l.y,l.z,3)||b.field.broken&&l.fragile)continue
     if(Math.hypot(eye.x-l.x,eye.y-l.y,eye.z-l.z)<2.64)continue
     if(l.kind==='window')this.card(this.fire,l.x,l.y,l.z,1.2,1.64,0,0,[1,.415,.104,.47])
     else this.heat(l.x,l.y,l.z,l.kind==='beacon'?1.11:.81,time,l.kind==='ember')
   }
   for(const s of c.stars)this.heat(s.x,s.y,s.z,s.scale,time,true)
   for(const s of b.shots){
     const t=cap(s.time/s.duration)
     const pos=(t:number)=>({x:mix(s.from.x,s.to.x,t),y:mix(s.from.y,s.to.y,t)+Math.sin(t*Math.PI)*Math.min(s.duration*3.5,3),z:mix(s.from.z,s.to.z,t)})
     this.fire.line(pos(t),pos(Math.max(0,t-.034/s.duration)),s.magic?.115:.033,s.magic?[2.5,1.87,.75,.88]:[1.25,1.07,.68,.94],dir)
   }
   for(const f of b.effects){
     const t=b.time-f.t
     if(f.kind==='arrow'&&f.end&&t<.87&&f.power===1){
       const a=(n:number)=>({x:mix(f.x,f.end!.x,n),z:mix(f.z,f.end!.z,n),y:mix(f.y,f.end!.y,n)+Math.sin(Math.PI*n)*2.65})
       this.fire.line(a(t/.87),a(Math.max(0,t/.87-.14)),.058,[2.13,1.84,1.31,.92],dir)
     }
     if(f.kind==='blast'){
       const k=Math.exp(-t*4.25)
       if(t<1.2){
         this.card(this.fire,f.x,f.y+.28+t*4,f.z,6.6+t*3,5.6+t*5,0,0,[8.3,2.37,.42,k])
         // The pressure wave separates into pockets of flame rather than a solid screen.
         for(let j=0;j<7;j++){
           const u=hash(j+325),v=hash(137+j),x=f.x+Math.sin(j*2.37)*(1.91+t*2.38)
           const z=f.z+Math.cos(j*2.37)*(2.45+t*4)
           if(Math.hypot(eye.x-x,eye.z-z)<1.8)continue
           const r=(1.59+1.13*v)*(1+t*.42)
           this.card(this.fire,x,1.38+u*4+t*(2.1+v*5),z,r,r*1.51,1,j,[4.07,1.11,.22,Math.exp(-t*(3.5+v))])
         }
       }
       for(let j=0;j<41;j++){
         const a=j*2.39,r=(1+hash(j)*6.9)*smooth(t/.87)+t*.78
         const v=hash(j+325)
         const x=f.x+Math.sin(a)*r-t*.84,y=.78+v*6.18+t*(.72+v*.82),z=f.z+Math.cos(a)*r
         const size=1.17+v*2.33+Math.min(t,4)*.94
         const tint=.041+v*.096
         const fade=cap((Math.hypot(x-eye.x,z-eye.z,y-eye.y)-1.58)/3.2)*cap(1-t/6.4)
         this.card(this.smoke,x,y,z,size,size*1.23,2,j,[tint+k*.71,tint*.95+k*.21,tint+.004,fade*.64])
       }
       if(t<2.7)for(let j=0;j<184;j++){
         const v=hash(j+32),a=j*2.4,s=(4+hash(j)*11),r=s*(1-Math.exp(-t*1.4))
         const x=f.x+Math.sin(a)*r,y=.52+v*5+t*(4+v*11)-6*t*t,z=f.z+Math.cos(a)*r
         if(y<0)continue
         const alpha=cap(1-t*.62)*(j%5===0?1:.65)
         this.fire.line({x,y,z},{x:x-.32*Math.sin(a)*Math.exp(-t),y:y-.19*(1+v-t),z:z-.32*Math.cos(a)*Math.exp(-t)},.026+v*.033,[6.32,1.95,.19,alpha],dir)
       }
     }
     if((f.kind==='strike'||f.kind==='parry'||f.kind==='gate'||f.kind==='ladder')&&t<.44&&c.inView(f.x,f.y,f.z,2)){
       for(let j=0;j<(f.power>.7?10:4);j++){
         const a=j*2.41+f.id,r=t*(1+hash(j)*4.6)
         const x=f.x+Math.sin(a)*r,y=f.y+t*(.61+hash(j+f.id)*3.7)-7*t*t,z=f.z+Math.cos(a)*r
         this.fire.line({x,y,z},{x:x-.09*Math.sin(a),y:y-.079,z:z-.1*Math.cos(a)},.024,f.kind==='parry'?[2.4,3.9,5.6,1-t/.44]:[4.97,1.66,.19,1-t/.44],dir)
       }
       this.card(this.fire,f.x,f.y,f.z,.53,.59,0,0,[2.14,.95,.21,cap(1-t/.148)*(f.power>.68?.59:.28)])
     }
     if((f.kind==='heal'||f.kind==='knock')&&t<.77){
       const r=.39+9.4*t
       this.fire.add(f.x,f.y+.26,f.z,r,0,0,0,0,r,5,0,f.kind==='heal'?[.21,1.84,1.78,cap(.92-t*1.33)]:[2.36,.86,.21,cap(.95-t*1.66)])
     }
   }
   const day=b.d.dawn
   if(day>.38&&this.sun.options.preset!=='low'){
     const amount=smooth((day-.38)/.46)
     for(let j=0;j<6;j++){
       const x=-24+j*12.4+Math.sin(j*3.812)*6
       const z=79+hash(j+29)*21
       const w=2.7+hash(j+537)*4.67
       this.fire.add(x,14,z,w,0,0,-8.04,15.59,23.81,7,j,[1,.669,.29,.108*amount])
     }
   }
   const fog=this.sun.options.preset==='low'?14:40
   for(let i=0;i<fog;i++){
     const x=fract(hash(i)+time*.0047)*120-60,z=hash(i+984)*91+9,y=ridge(x,z)+1.33+hash(i+38)*3.67
     if(!c.inView(x,y,z,20))continue
     this.card(this.smoke,x,y,z,12+hash(i+290)*11,3.7,2,i,[.19+day*.41,.234+day*.26,.282+day*.15,.205])
   }
   if(b.field.broken)for(let j=0;j<16;j++){
     const t=fract(time*.127+j*.45),x=-13+Math.sin(j)*5.15-t*5
     this.card(this.smoke,x,.68+t*9,Math.cos(j*13)*5,2.44+t*4,2.77+t*3,2,j,[.206,.19,.157,(1-t)*.32])
   }
   const rain=1-smooth((day-.25)/.61)
   const max=this.sun.options.preset==='low'?820:this.sun.options.preset==='high'?2950:1830
   for(let i=0;i<max*rain;i++){
     const x=eye.x+fract(hash(i+44)-time*.149-eye.x/28)*28-14,
       z=eye.z+fract(hash(i+592)-time*.039-eye.z/28)*28-14,
       y=eye.y+fract(hash(i+1384)-time*(1.11+hash(i+11)*.25)-eye.y/16)*16-8
     if(!c.inView(x,y,z,.65)||y<b.field.height(x,z))continue
     const depth=(x-eye.x)*dir.x+(y-eye.y)*dir.y+(z-eye.z)*dir.z
     if(depth<.96)continue
     const w=cap(.002*depth,.006,.02),h=.166+hash(i+321)*.31
     this.fire.add(x,y,z,this.rx*w,0,this.rz*w,h*.18,h,h*.055,3,i,[.66,.79,.88,(.055+hash(i+912)*.196)*rain])
   }
   this.smoke.feed(this.sun);this.fire.feed(this.sun);this.cloth.feed(this.sun)
 }
}

