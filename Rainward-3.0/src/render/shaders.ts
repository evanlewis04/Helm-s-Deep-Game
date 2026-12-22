import {dressVertex} from '../art/dress'
import {sampleField} from './irradiance'

/* All integrations are linear HDR until the display pass. The solid and
   character programs share world-space lamps, sky visibility and color. */
const lighting = `
uniform vec3 eye;
uniform vec4 weather;
uniform vec4 skyLight;
uniform vec3 center;
uniform vec4 lamps[8];
uniform sampler2D shadowMap;
uniform sampler2D clouds;
`+sampleField+`
const float PI=3.14159265;
const vec3 flame=vec3(1.,.335,.073);
float saturate1(float x){return clamp(x,0.,1.);}
float sqr(float x){return x*x;}
float fifth(float x){return x*x*x*x*x;}
vec3 linearColor(vec3 x){
 x=max(vec3(0.),x);
 return mix(x/12.92,pow((x+.055)/1.055,vec3(2.4)),step(vec3(.04045),x));
}
vec3 readColor(vec3 x){
 #ifdef MANUAL_SRGB
   return linearColor(x);
 #else
   return x;
 #endif
}
vec3 sunDir(){return skyLight.xyz;}
vec3 lunar(){return mix(vec3(.371,.718,1.087),vec3(1.16,.618,.209),smoothstep(.16,.82,weather.y));}
vec3 mistBase(){return mix(vec3(.032,.077,.119),vec3(.313,.298,.302),weather.y);}
vec3 groundLight(){return mix(vec3(.068,.083,.097),vec3(.214,.186,.149),weather.y);}
vec3 skylight(){return mix(vec3(.182,.321,.453),vec3(.521,.672,.842),weather.y)+vec3(.73,.86,1.)*weather.z;}
vec3 toLight(vec3 v){
 vec3 n=sunDir(),x=normalize(cross(vec3(0.,1.,0.),n)),y=cross(n,x);
 return vec3(dot(x,v)/34.,dot(y,v)/34.,.5-dot(v,n)/146.);
}
float shadowDepth(vec2 pos){
 // One level only. Both the edge test and the mist loop can diverge
 // within a quad, where WebGPU forbids implicit texture derivatives.
 return dot(textureLod(shadowMap,pos,0.).rg,vec2(1.,1./255.));
}
float shadow(vec3 p,vec3 n){
 float facing=saturate1(dot(n,sunDir()));
 float size=68.*skyLight.w;
 #ifdef SOLID
   // Predict the receiver plane at each texel centre. A low dawn sun
   // otherwise requires a large offset and lifts shadows off the boots.
   vec3 q=toLight(p-center+n*(.003+.078*size));
   vec2 slope=toLight(n).xy*(34.*size/(146.*max(.12,facing)));
   float bias=(.003+.063*size)/146.;
 #else
   // Smooth actor normals differ from the actual triangle planes.
   vec3 q=toLight(p-center+n*size*(.22+.7*(1.-facing)));
   vec2 slope=vec2(0.);
   float bias=(.0037+size*(.18+.54*(1.-facing)))/146.;
 #endif
 vec2 uv=q.xy*.5+.5;
 float edge=smoothstep(.79,.985,max(abs(q.x),abs(q.y)));
 if(edge>=1.)return 1.;
 // Bilinear percentage-closer weights in the snapped light space.
 vec2 grid=uv/skyLight.w-.5;
 vec2 u=(floor(grid)+.5)*skyLight.w,t=vec2(skyLight.w,0.);
 vec2 f=fract(grid);
 vec2 test=vec2(q.z-bias-dot(f,slope))+vec2(0.,slope.x);
 vec2 a=step(test,vec2(shadowDepth(u),shadowDepth(u+t.xy)));
 vec2 b=step(test+slope.y,vec2(shadowDepth(u+t.yx),shadowDepth(u+t.xx)));
 vec2 h=mix(a,b,f.y);
 return mix(.135+.865*mix(h.x,h.y,f.x),1.,edge);
}
vec3 haze(vec3 rgb,vec3 p,vec3 view,float d){
 // Height-integrated exponential fog. The camera and the surface sample
 // the same density function so looking downhill does not erase the valley.
 float dy=(p.y-eye.y)*.087;
 float integral=abs(dy)<.01?1.-.5*dy:(1.-exp(-dy))/dy;
 float ground=exp(-.087*max(eye.y,0.))*integral;
 // A clearing under the dawn front preserves the riders against the
 // ridge. Keep cooler air between the more distant layers of rock.
 float day=weather.y;
 float farAir=smoothstep(49.,118.,d);
 float tau=max(0.,d-3.8)*(.00367+.00874*ground)*(1.-day*(.667-.39*farAir));
 tau+=farAir*(.065+.082*day);
 float a=1.-exp(-tau);
 float look=max(0.,dot(view,sunDir()));
 float glow=pow(look,13.);
 float illumination=1.;
 #ifdef VOLUME_MIST
 if(d>4.){
   // Six samples of the same shadow volume as the solids. Keep the
   // directional term small enough that an incoming blade stays legible.
   vec3 start=toLight(eye-center);
   vec3 delta=(toLight(eye+view*min(d,30.)-center)-start)/6.;
   float visibility=0.;
   for(int i=0;i<6;i++){
     vec3 ray=start+delta*(float(i)+.5);
     visibility+=smoothstep(ray.z-.0057,ray.z+.0031,shadowDepth(ray.xy*.5+.5));
   }
   illumination=.51+.49*visibility/6.;
 }
 #endif
 vec3 fog=mistBase()*(.9+.24*max(view.y,0.))*(.72+.28*illumination);
 float backlight=glow*glow*glow;
 fog+=lunar()*(glow*(.126+day*(.225+.345*backlight))*illumination+weather.z*.71);
 return mix(rgb,fog,min(a,.986));
}
vec3 fres(vec3 f,float d){return f+(1.-f)*fifth(1.-saturate1(d));}
// Keep highlights broad enough for one pixel on curved blades and wet
// normal maps. Preserve clean, low-variance glints on flat nearby plate.
float filteredRoughness(vec3 n,float r){
 vec3 a=dFdx(n),b=dFdy(n);
 float variance=.115*(dot(a,a)+dot(b,b));
 return sqrt(sqrt(sqr(sqr(r))+min(.075,variance)));
}
vec3 spec(vec3 N,vec3 V,vec3 L,vec3 f,float r,float nv,float nl,float radius){
 vec3 h=V+L;
 h*=inversesqrt(max(.00001,dot(h,h)));
 float nh=saturate1(dot(N,h));
 float vh=saturate1(dot(V,h));
 float a2=max(.001,sqr(sqr(r))+radius);
 float dd=nh*nh*(a2-1.)+1.;
 float D=a2/(PI*dd*dd+.000001);
 float k=sqr(r+1.)*.125;
 float G=.25/((nv*(1.-k)+k)*(nl*(1.-k)+k));
 return D*G*fres(f,vh);
}
mat3 tangentFrame(vec3 n,vec3 p,vec2 uv){
 vec3 dx=dFdx(p),dy=dFdy(p);vec2 du=dFdx(uv),dv=dFdy(uv);
 vec3 a=cross(dy,n),b=cross(n,dx);
 vec3 t=a*du.x+b*dv.x,bt=a*du.y+b*dv.y;
 float r=inversesqrt(max(.0000000001,max(dot(t,t),dot(bt,bt))));
 return mat3(t*r,bt*r,n);
}
#ifdef SOLID
uniform vec4 contacts[8];
uniform vec2 shadowWeights;
float lanternShadow(vec3 p,vec3 off){
 float along=1./max(.02,dot(off.xz,off.xz));
 float occ=0.;
 for(int i=0;i<8;i++){
   vec3 q=contacts[i].xyz-p;
   float radius=contacts[i].w;
   float t=clamp(dot(q.xz,off.xz)*along,0.,.97);
   vec2 delta=q.xz-off.xz*t;
   float h=off.y*t-q.y;
   float gap=sqr(max(0.,max(-h,h-1.64)));
   float pen=.055+.35*t;
   float cover=1.-smoothstep(sqr(max(0.,radius-pen)),sqr(radius+pen),dot(delta,delta)+gap);
   occ=max(occ,cover*(1.-smoothstep(.74,.98,t))*min(1.,radius*3.));
 }
 return 1.-.64*occ;
}
#endif
// Compact sky/ground reflection probe. Gate and parapet occupancy
// modulate the upper hemisphere, including on wet paving.
vec3 probeAt(vec3 p,vec3 ray,float r,vec2 field,float pool){
 float horizon=smoothstep(-.15,.52,ray.y);
 float peak=max(0.,dot(ray,sunDir()));
 vec3 sky=skylight();
 vec3 value=mix(groundLight()*.42,sky,horizon);
 value*=mix(.38,1.,field.x);
 value+=lunar()*pow(peak,mix(119.,6.,r))*1.71*field.x;
 value+=flame*.153*field.y*(1.-.44*weather.y);
 #ifdef SOLID
 if(pool>.02){
   vec2 reflection=fieldAt(p+ray*5.4);
   float facing=smoothstep(.02,.68,ray.y);
   value*=mix(1.,.24+.83*reflection.x,pool);
   value+=flame*reflection.y*(.727-.39*weather.y)*pool;
   value+=mistBase()*(1.-facing)*pool*.25;
 }
 #endif
 return value;
}
// material = cloth sheen, skin wrap, pooled water. Input albedo is linear.
vec3 lit(vec3 p,vec3 rawN,vec3 n,vec3 base,float rough,float metal,float ao,vec3 material){
 vec3 delta=eye-p;float d=max(.01,length(delta));vec3 v=delta/d;
 float r=clamp(rough,.17,.96);
 float nv=clamp(dot(n,v),.04,1.);
 float up=saturate1(.5+.5*n.y);
 vec3 sun=sunDir();float nl=max(.0,dot(n,sun));
 float occ=shadow(p,rawN);
 vec2 field=fieldAt(p+rawN*.57);
 float pool=material.z;
 vec3 f=mix(vec3(mix(.037,.021,pool)),base,metal);
 vec3 diffuse=base*(1.-metal*.93);
 vec3 amb=mix(groundLight(),skylight(),up)*(.766+.234*occ)*mix(.472,1.,field.x);
 amb+=flame*field.y*(.654-.339*weather.y)*(.71+.29*up);
 vec3 rgb=diffuse*amb*ao;
 vec3 key=lunar()*(1.87+3.44*weather.y)+vec3(2.4,2.84,3.35)*weather.z;
 float wrap=material.y;
 float scatter=max(0.,(dot(n,sun)+wrap)/(1.+wrap));
 rgb+=(diffuse*scatter/PI+spec(n,v,sun,f,r,nv,nl,.00073)*nl)*key*occ;
 vec3 ray=reflect(-v,n);
 vec3 probe=probeAt(p,ray,r,field,pool);
 rgb+=probe*fres(f,nv)*(.86-.56*r+.17*pool)*ao*(.69+.31*occ);
 float rim=pow(1.-nv,3.)*(.36+.64*max(0.,dot(sun,-v)));
 #ifdef SOLID
   // A thin film of water picks up a broad, grazing strip of sky,
   // interrupted by the material normal and covered walkways.
   rgb+=rim*lunar()*(.032+.118*pool)*field.x*ao;
 #else
   // Tint the wet silhouettes without lifting the space between helmets.
   float crown=saturate1(.47+.526*rawN.y+.36*dot(rawN,sun));
   rgb+=rim*lunar()*(.099+.114*material.x+.121*metal)*(.38+.62*crown)*(.561+.439*field.x)*ao;
   rgb+=diffuse*vec3(.054,.059,.066)*(.63+.37*up)*ao;
 #endif
 for(int j=0;j<8;j++){
   vec4 lamp=lamps[j];
   vec3 off=lamp.xyz-p;float ds=dot(off,off);
   if(ds<100.&&lamp.w>.001){
     float invLen=inversesqrt(max(.005,ds));
     vec3 l=off*invLen;
     float nd=max(0.,dot(n,l));
     float power=lamp.w/(1.+ds)*sqr(1.-ds/100.);
     #ifdef SOLID
       if(j<2&&d<13.&&rawN.y>.35){
         float weight=(j==0?shadowWeights.x:shadowWeights.y)*(1.-smoothstep(9.,13.,d));
         power*=mix(1.,lanternShadow(p,off),weight);
       }
     #endif
     vec3 warm=flame*power*.994;
     float lam=max(0.,(dot(n,l)+wrap)/(1.+wrap));
     // Closest point on a short vertical flame for elongated highlights.
     float along=dot(off.xz,ray.xz)/max(.045,dot(ray.xz,ray.xz));
     float extent=clamp(ray.y*along-off.y,-.34,.37);
     vec3 sl=normalize(l+vec3(0.,extent*min(invLen,1.9),0.));
     float shine=max(0.,dot(n,sl));
     vec3 reflected=spec(n,v,sl,f,r,nv,shine,.036/(.5+ds));
     rgb+=warm*(diffuse*(lam+.053)*.432+min(vec3(1.28),reflected)*shine*.84)*(.47+.53*ao);
     #ifdef SOLID
       // Only the low spots can resolve the hot centre of a lamp.
       // Project the reflected ray onto the same short flame used by the
       // broad highlight. It stretches and breaks over the ripple normals.
       if(pool>.12&&along>0.){
         vec3 gap=off+vec3(0.,extent,0.)-ray*along;
         float width=.017+.0010*ds;
         float core=sqr(width/(width+dot(gap,gap)));
         float water=pool*(.044+.741*fifth(1.-nv));
         rgb+=warm*core*water*(.16+.162*ds)*ao;
       }
     #endif
   }
 }
 return haze(rgb,p,-v,d);
}
`
const artHeader=`
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec4 tint;
attribute float part;
attribute vec4 world0;
attribute vec4 world1;
attribute vec4 world2;
attribute vec4 world3;
uniform sampler2D jointsTex;
uniform vec4 weather;
uniform vec2 palette;
uniform mat4 viewProjection;
varying vec3 pos;
varying vec3 N;
varying vec4 dye;
varying vec3 local;
varying vec2 status;
varying float coverage;
vec4 bone(float off){
 return texture2D(jointsTex,vec2((part*3.+off+.5)*palette.x,(world0.w+.5)*palette.y));
}
void skin(){
 vec4 a=bone(0.),b=bone(1.),c=bone(2.);
 float seed=fract(mod(world2.w,2.)*.789+.067);
 vec4 p=vec4(position,1.);
 // The solid upper lid hinges over the iris. Travel tapers at each corner.
 // This uses the existing joint and tint streams, with no per-face draw.
 bool lid=part==2. && tint.a>=5. && tint.a<7.;
 if(lid){
   float t=mod(weather.x+1.51*seed+.46,3.23+1.57*seed);
   float blink=smoothstep(0.,.068,t)*(1.-smoothstep(.094,.196,t));
   float travel=(tint.a-5.)*.01*blink;
   p.y-=travel;
   p.z+=travel*(.44-.21*blink);
 }
 if(part==18.) p.y+=smoothstep(.172,.394,-p.y)*((seed-.46)*.126+p.x*.23*(seed-.46));
 vec3 loc=vec3(dot(p,a),dot(p,b),dot(p,c));
 mat3 wt=mat3(world0.xyz,world1.xyz,world2.xyz);
 pos=wt*loc+world3.xyz;
 N=normalize(wt*vec3(dot(normal,a.xyz),dot(normal,b.xyz),dot(normal,c.xyz)));
 dye=tint;
 if(lid)dye.a=-1.;
 ${dressVertex}
 if(part==2. && dye.a>.55) dye.rgb*=mix(vec3(.79,.88,1.09),vec3(1.11,.97,.83),seed);
 if((part==3.||part==6.)&&dye.a>.55)dye.rgb*=.86+.24*fract(seed*3.77+part*.79);
 // Fabric dyes vary by bolt, iron by alloy, exposed wood by age.
 if(part==18.||abs(dye.a+2.)<.43) dye.rgb*=mix(vec3(.72,.66,.62),vec3(1.06,1.08,1.13),fract(seed*9.875));
 if(abs(dye.a+3.)<.43) dye.rgb*=mix(vec3(.81,.67,.52),vec3(1.18,1.12,.95),seed);
 // Alter exposed skin and hair together across companies. Keep the
 // underlying sculpt, face paint, scar colour and teeth intact.
 if(abs(dye.a+1.)<.41) dye.rgb*=mix(vec3(.826,.751,.695),vec3(1.068,1.048,1.033),fract(seed*6.17+.13));
 if(abs(dye.a+4.)<.41) dye.rgb*=mix(vec3(.716,.664,.613),vec3(1.113,1.029,.919),fract(seed*6.17+.13));
 coverage=world3.w;
 local=position;
 status=vec2(world1.w,world2.w);
}
`
export const artVert=artHeader+`
void main(){skin();gl_Position=viewProjection*vec4(pos,1.);}
`
export const artFrag=`
precision highp float;
varying vec3 pos;varying vec3 N;varying vec4 dye;varying vec3 local;varying vec2 status;varying float coverage;
uniform sampler2D albedo;
uniform sampler2D normalMap;
#ifdef RAIN_RINGS
uniform sampler2D wear;
#endif
`+lighting+`
void main(){
 vec3 rawN=normalize(N);
 vec2 uv=vec2(local.x+local.z*.6,local.y-local.z*.38)*1.2;
 mat3 basis=tangentFrame(rawN,pos,uv);
 vec4 patina=texture2D(albedo,uv),scratch=texture2D(normalMap,uv);
 float metal=clamp(dye.a,0.,1.);
 float armor=smoothstep(.21,.69,metal);
 // Negative tint codes are a material tag, never a metallic fraction.
 float skin=1.-step(.45,abs(dye.a+1.));
 float leather=1.-step(.45,abs(dye.a+2.));
 float wood=1.-step(.45,abs(dye.a+3.));
 float hair=1.-step(.45,abs(dye.a+4.));
 float tooth=1.-step(.45,abs(dye.a+5.));
 float cloth=(1.-armor)*step(-.4,dye.a);
 // The player is encoded as 2.0 and danger starts at 4.0. Perspective
 // interpolation can turn 2.0 into 1.9999999, flipping both the tint
 // and the edge cue within a single triangle. Decode the original tenths.
 float statusCode=floor(status.y*10.+.5);
 float dyeVariation=mod(statusCode,20.)*.1;
 float rainfall=1.-smoothstep(.3,.96,weather.y);
 float wash=texture2D(clouds,uv*vec2(2.8,.69)).r;
 float wet=rainfall*(.24+.46*wash+.29*max(0.,rawN.y));
 float patinaValue=dot(readColor(patina.rgb),vec3(.22,.66,.12));
 vec3 base=linearColor(dye.rgb)*(.90+.17*dyeVariation);
 base*=clamp(1.+(patinaValue-.164)*(.44+1.62*armor+.5*leather),.59,1.34);
 base*=1.-wet*(.19*cloth+.26*wood+.15*leather+.07*skin+.14*hair);
 base*=1.+(.2*skin+.055*tooth);
 float dielect=.76-.11*skin-.175*leather-.085*wood-.077*hair-.04*tooth;
 float rough=mix(dielect-.11*wet+.079*(wash-.45),
                 clamp(.15+.81*patina.a-.077*wet,.24,.61),armor);
 float occ=clamp(.84+local.y*.22,.60,1.)*scratch.b;
 float amplitude=.26+1.11*armor+.32*leather-.075*skin;
 vec2 relief=(scratch.rg-.5)*vec2(1.,-1.)*amplitude;
 #ifdef RAIN_RINGS
   // Detail sticks to a rigid part during a swing. Scale the grain to
   // pores and fibres on faces, forged pits and hammer scores on plate.
   vec2 texel=uv*vec2(1.63+skin*1.51+hair*2.19,1.62+skin*1.39-hair*.91);
   vec4 trace=texture2D(wear,texel+vec2(dyeVariation*.61,.14*dyeVariation))-.5;
   float grime=trace.b;
   float cut=trace.a*armor;
   float grain=cloth*.53+skin*.20+leather*.73+hair*.61+armor*.77+.11;
   base*=clamp(1.+grain*grime+cut*.85,.48,1.63);
   base*=vec3(1.,1.-.17*skin*abs(grime),1.-.24*skin*abs(grime));
   base+=vec3(.062,.047,.035)*armor*max(0.,-grime-.16);
   base+=vec3(.182,.19,.2)*max(0.,cut-.179);
   rough=clamp(rough+.067*armor+.027*cloth-grime*.19-.21*cut,.23,.89);
   relief+=trace.rg*vec2(.41,.43)*(.57+.48*armor+.19*leather-.29*skin);
   occ*=.935+.13*grime;
 #endif
 vec3 n=normalize(rawN+basis*vec3(relief,0.));
 vec3 c=lit(pos,rawN,n,base,filteredRoughness(n,rough),metal,occ,vec3(cloth+.44*hair,.19*skin,0.));
 if(dye.a>1.5)c+=dye.rgb*(dye.a-1.)*3.4;
 if(coverage<.999&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))>coverage)discard;
 float edge=pow(max(0.,1.-abs(dot(n,normalize(eye-pos)))),2.5);
 if(statusCode>=40.)c+=vec3(1.,.113,.024)*(.029+.42*edge);
 else if(statusCode>=20.)c+=vec3(.98,.81,.48)*(.0048+.065*edge);
 c+=vec3(1.,.227,.047)*max(0.,status.x)*.234;
 c+=vec3(.11,.61,.57)*max(0.,-status.x)*.021;
 gl_FragColor=vec4(c,1.);
}
`
export const stoneVert=`
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
attribute vec4 tint;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 pos;
varying vec3 N;
varying vec2 st;
varying vec4 dye;
void main(){
 pos=(world*vec4(position,1.)).xyz;
 N=normalize(mat3(world)*normal);dye=tint;st=uv;
 gl_Position=viewProjection*vec4(pos,1.);
}
`
export const stoneFrag=`
precision highp float;
varying vec3 pos;varying vec3 N;varying vec2 st;varying vec4 dye;
uniform sampler2D albedo;
uniform sampler2D normalMap;
uniform vec4 surface;
#define SOLID
`+lighting+`
#ifdef RAIN_RINGS
vec2 rings(vec2 uv,float time){
 // G encodes phase. BA stores the signed vector from the drop centre.
 vec3 q=textureLod(clouds,uv,0.).gba;
 vec2 delta=2.*q.yz-1.;
 float r=length(delta);
 float t=fract(time+q.x);
 float wave=(r-t)*31.;
 float envelope=(1.-smoothstep(.64,.98,r))*smoothstep(.04,.17,r)*(1.-t);
 envelope*=1.-smoothstep(.08,.39,abs(r-t));
 return delta*(sin(wave)*envelope/max(.11,r));
}
#endif
// These two materials use only explicit LODs. Finish computing the normal
// derivatives and mip selection of the shared rock surface before branching.
#ifdef SHALE
vec3 landscapeTint(vec3 rawN){
 vec3 toP=pos-eye;float dist=max(.01,length(toP));
 // Absorption by overlapping needles, with a little transmitted light.
 // A rough dielectric lobe on each triangular spray read as white facets.
 if(abs(dye.a-.083)<.001){
   float capLight=.41+.31*abs(rawN.y)+.22*abs(dot(rawN,sunDir()));
   float green=textureLod(clouds,pos.xz*.127+pos.y*.045,1.).r;
   vec3 light=skylight()*capLight+lunar()*(.051+.18*weather.y);
   vec3 tint=linearColor(dye.rgb)*(.179+.176*green)*light;
   return haze(tint,pos,toP/dist,dist);
 }
 // The camp shares the landscape batch. The fabric diffuses moonlight
 // on both sides and picks up a trace of warm light from the doorway.
 float nap=textureLod(clouds,st*1.957,1.).r;
 vec3 radiance=skylight()*(.27+.22*abs(rawN.y));
 radiance+=lunar()*(.18+.42*weather.y)*abs(dot(rawN,sunDir()));
 radiance+=flame*(.19-.129*weather.y);
 vec3 tint=linearColor(dye.rgb)*radiance*(.64+.37*nap);
 return haze(tint,pos,toP/dist,dist);
}
#endif
void main(){
 vec3 rawN=normalize(N);
 mat3 basis=tangentFrame(rawN,pos,st);
 vec2 uv=st;
 vec4 tex=texture2D(albedo,uv);
 vec4 bump=texture2D(normalMap,uv);
 vec2 sides=(bump.rg*2.-1.)*vec2(1.,-1.);
 float rain=1.-smoothstep(.25,.88,weather.y);
 float up=smoothstep(.64,.98,rawN.y);
 float wall=1.-smoothstep(.18,.64,abs(rawN.y));
 float d=length(eye-pos);
 vec2 drain=vec2((pos.x+pos.z)*.43,-pos.y*.044);
 float streak=texture2D(clouds,drain).r;
 float flow=texture2D(clouds,drain*vec2(3.8,2.3)-vec2(0.,weather.x*.13)).r;
 vec2 region=pos.xz*.059+pos.y*vec2(.021,.034);
 float patches=.79*texture2D(clouds,region).r+.21*texture2D(clouds,pos.zx*.023+.19).r;
 float moisture=.34+.36*patches+.16*up+.31*wall*streak;
 float run=wall*rain*smoothstep(.50,.77,streak)*smoothstep(.27,.79,flow);
 float wet=saturate1(moisture+.40*run)*(.53+.47*rain);
 // Low spots collect water. A metre-scale mask crosses adjacent stones
 // instead of tracing every dark mortar line on a regular grid.
 float pool=up*surface.z*smoothstep(.383,.61,patches+.59*(.5-bump.a)+.071*(.6-tex.a));
 pool*=mix(.76,1.,rain);
 #ifdef EARTH
 // The wheel tracks converge at the ford. Broken silt edges help the
 // eye follow the path back to the fixed bridge in either light.
 float silt=texture2D(clouds,pos.xz*.29+vec2(.36,.11)).r;
 float bend=clamp((pos.z-9.)/28.,0.,1.);
 float roadX=mix(-27.+18.*bend*bend*(2.-bend),-19.+4.*sin(.068*pos.z),smoothstep(37.,62.,pos.z));
 float edge=abs(pos.x-roadX+(silt-.5)*.316);
 float road=(1.-smoothstep(1.34,3.83,edge+silt*.47))*smoothstep(29.,38.,pos.z);
 float track=(1.-smoothstep(.081,.24,abs(edge-.921)))*road;
 float flood=1.-smoothstep(.61,1.82,abs(pos.x-13.+3.*sin((pos.z-3.)*.102)+(silt-.5)*1.19));
 flood*=1.-smoothstep(34.,57.,pos.z);
 float field=smoothstep(42.,68.,pos.z)*(1.-road*.88);
 pool=clamp(pool*(1.-.91*field)+track*.36+flood*.74,0.,1.);
 float grass=smoothstep(.34,.72,patches*.63+silt*.37)*field;
 vec4 grain=texture2D(normalMap,st*3.27+vec2(.23,.816));
 sides+=vec2(1.,-1.)*(grain.rg-.5)*(.68+.19*wet)*(1.-smoothstep(4.,26.,d));
 sides.x+=track*.106*sign(edge-.92);
 #endif
 vec3 tangentN=normalize(vec3(sides*surface.x,sqrt(max(.025,1.-dot(sides,sides)))));
 vec3 n=normalize(mix(basis*tangentN,rawN,.82*pool));
 #ifdef RAIN_RINGS
 if(d<15.&&pool>.018&&rain>.03){
   vec2 pulse=rings(pos.xz*.198,weather.x*1.51);
   pulse+=rings(pos.zx*.249+.33,weather.x*1.92)*.61;
   n.xz+=pulse*.083*pool*rain*(1.-smoothstep(7.,15.,d));
   n=normalize(n);
 }
 #endif
 n=normalize(n+basis*vec3((flow-.47)*.107*run,run*.042,0.));
 vec3 col=readColor(tex.rgb)*linearColor(dye.rgb);
 float porous=1.-surface.w;
 col*=1.-porous*(wet*.289+pool*.157+run*.091);
 col*=.955+.108*patches;
 float r=clamp(tex.a*surface.y,.34,.86);
 r=clamp(mix(r,.266,.471*wet+.283*run)-.047*run,.247,.84);
 r=mix(r,.183,pool);
 #ifdef EARTH
 col*=mix(vec3(1.),vec3(.594,.878,.411),grass);
 col*=mix(vec3(1.),vec3(.951,.764,.533),field*(1.-grass));
 col*=mix(vec3(1.),vec3(.641,.532,.434),road*.47+track*.51);
 col*=mix(vec3(1.),vec3(.31,.46,.56),flood);
 col*=.743+.398*silt;
 r=mix(r,.82,field*(.65+.33*grass));
 #endif
 #ifdef SHALE
 // Iron-rich seams in exposed rock. Retain the material of hand-sized
 // shale chips, roof tiles and slate, which share the same source sheet.
 float cliff=smoothstep(45.,57.,max(abs(pos.x),max(-pos.z-9.,pos.z-73.)));
 float seam=sin(pos.y*3.36+pos.z*.29-pos.x*.38+streak*1.86+patches*7.34);
 float vein=smoothstep(.57,.97,seam);
 col*=mix(vec3(1.),mix(vec3(.64,.73,.77),vec3(1.13,1.05,.96),vein+.17*patches),cliff);
 r=mix(r,.716,cliff*.84);
 #endif
 // WGSL requires the entire pixel quad at dFdx/dFdy. A per-fragment early
 // exit before this point also breaks automatic mip selection on WebGL.
 r=filteredRoughness(n,r);
 #ifdef SHALE
 if(abs(dye.a-.083)<.001||abs(dye.a-.137)<.001){
   gl_FragColor=vec4(landscapeTint(rawN),1.);
   return;
 }
 #endif
 float ao=mix(bump.b,1.,.23*pool)*min(1.,abs(dye.a));
 vec3 c=lit(pos,rawN,n,col,r,surface.w,ao,vec3(0.,0.,pool));
 if(abs(dye.a)>1.1)c+=linearColor(dye.rgb)*.41*(abs(dye.a)-1.);
 // Fade ladder rails and the horn only inside the camera's near field.
 if(dye.a<0.&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))>smoothstep(1.29,2.64,d))discard;
 gl_FragColor=vec4(c,1.);
}
`
const depth=`
uniform vec4 skyLight;
uniform vec3 center;
varying float zLight;
void lightPass(vec3 w){
 vec3 v=w-center;
 vec3 n=skyLight.xyz,x=normalize(cross(vec3(0.,1.,0.),n)),y=cross(n,x);
 zLight=.5-dot(v,n)/146.;
 // This projection is computed by hand. Keep the stored distance the
 // same on both APIs while using the backend's actual clip interval.
 #ifdef IS_NDC_HALF_ZRANGE
   float clipDepth=zLight;
 #else
   float clipDepth=zLight*2.-1.;
 #endif
 gl_Position=vec4(dot(x,v)/34.,dot(y,v)/34.,clipDepth,1.);
}
`
export const castMan=artHeader+depth+`
void main(){skin();lightPass(pos);}
`
export const castSolid=`
precision highp float;
attribute vec3 position;
uniform mat4 world;
`+depth+`
void main(){lightPass((world*vec4(position,1.)).xyz);}
`
export const castFrag=`
precision highp float;
varying float zLight;
void main(){
 vec2 bytes=fract(clamp(zLight,0.,.999999)*vec2(1.,255.));
 bytes.x-=bytes.y/255.;
 gl_FragColor=vec4(bytes,0.,1.);
}
`
export const skyVert=`
precision highp float;
attribute vec3 position;
uniform vec3 eye;
uniform mat4 viewProjection;
varying vec3 ray;
void main(){
 ray=position;
 gl_Position=viewProjection*vec4(position+eye,1.);
 gl_Position.z=gl_Position.w*.99999;
}
`
export const skyFrag=`
precision highp float;
varying vec3 ray;
uniform vec4 weather;
uniform vec4 skyLight;
uniform sampler2D clouds;
float cloud(vec2 uv){return texture2D(clouds,uv).r;}
float skyField(vec2 uv){
 return cloud(uv)*.56+cloud(uv*2.7+.15)*.28+cloud(uv*6.3)*.115+cloud(uv*14.1+.19)*.045;
}
void main(){
 vec3 d=normalize(ray),dir=skyLight.xyz;
 float h=max(d.y,0.),day=weather.y;
 float l=max(0.,dot(dir,d));
 float glow=pow(l,9.);
 vec3 zen=mix(vec3(.002,.009,.023),vec3(.046,.157,.31),day);
 vec3 hor=mix(vec3(.039,.091,.142),vec3(.663,.415,.245),day);
 vec3 sky=mix(hor,zen,pow(h,.48));
 vec2 uv=d.xz/(.17+abs(d.y))*.13+vec2(weather.x*.00175,weather.x*.00072);
 float f=skyField(uv);
 float g=skyField(uv+vec2(.0031,.0023));
 float clearance=smoothstep(.34,.947,day)*smoothstep(.864,.999,l);
 float den=smoothstep(.236,.596,f-.261*clearance);
 float lining=clamp((f-g)*7.,-.51,.72);
 vec3 storm=mix(vec3(.013,.029,.049),vec3(.145,.207,.297),day);
 vec3 cloudColor=storm*(.68+1.09*f+lining);
 vec3 lum=mix(vec3(.273,.59,.946),vec3(1.,.482,.136),smoothstep(.13,.842,day));
 float side=clamp(1.-1.55*f+.68*g,.13,.94);
 cloudColor+=lum*glow*(.108+.346*day)*side+lum*max(lining,0.)*(.23+.65*day)*glow;
 sky=mix(sky,cloudColor,den*.94*smoothstep(.0,.22,h));
 float halo=glow*.132+pow(l,56.)*.345+pow(l,299.)*.739;
 float disk=smoothstep(.99931-.00044*day,.99947-.00044*day,l)*(4.12+day*4.3);
 float veil=clamp(1.29-den*.924,.237,1.);
 sky+=lum*(halo*veil+disk*veil*veil)*(.77+day*1.34);
 // Low, windswept bands of warm light. A muted blue zenith remains
 // above the opening in the bank, so the horizon reads against it.
 float streak=cloud(uv*vec2(1.41,5.7)+vec2(.34,-weather.x*.00076));
 float dawn=smoothstep(.424,.89,day);
 float belt=1.-smoothstep(.052,.48,abs(h-.246));
 sky+=vec3(.59,.275,.06)*dawn*belt*(.241+.79*glow)*(.297+.703*streak);
 sky+=lum*day*glow*glow*.133;
 sky+=lum*pow(l,1850.)*1.65*(.483+day)*veil;
 sky+=weather.z*vec3(.78,.90,1.)*(.39+den*.97);
 gl_FragColor=vec4(sky,1.);
}
`
export const gradeFrag=`
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform vec4 grade;
uniform vec2 pixel;
vec3 film(vec3 x){
 return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
}
void main(){
 vec3 c=texture2D(textureSampler,vUV).rgb;
 vec3 blur=vec3(0.);
 for(int j=0;j<4;j++){
   float a=float(j)*1.5708+.41;
   vec2 dr=vec2(cos(a),sin(a))*pixel;
   blur+=max(texture2D(textureSampler,vUV+dr*2.7).rgb-.88,vec3(0.));
   blur+=max(texture2D(textureSampler,vUV+dr*6.5).rgb-1.1,vec3(0.))*.43;
 }
 c+=min(blur*.018,vec3(.35));
 float v=dot(vUV-.5,vUV-.5);
 c*=grade.x*(1.-v*.55);
 c=film(max(vec3(.0),c-.001));
 c=mix(vec3(dot(c,vec3(.21,.71,.08))),c,1.037);
 c=pow(max(vec3(.0),c),vec3(.454545));
 vec3 hitTint=grade.y<0.?vec3(.028,.39,.3):vec3(.47,.062,.013);
 c+=abs(grade.y)*hitTint*smoothstep(.038,.4,v);
 // The low-health vignette shares the existing composite. No transient
 // full-screen DOM gradient (or browser raster compilation) on first blood.
 float peripheral=smoothstep(.22,.49,length((vUV-.5)*vec2(.95,1.05)));
 c=mix(c,vec3(.58,.044,.019),grade.z*peripheral*.93);
 gl_FragColor=vec4(c,1.);
}
`
