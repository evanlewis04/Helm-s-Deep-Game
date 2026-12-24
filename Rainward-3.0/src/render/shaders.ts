import {dressVertex} from '../art/dress'
import {sampleField} from './irradiance'

/* All integrations are linear HDR until the display pass. The solid and
   character programs share world-space lamps, sky visibility and color. */
const lighting = `
uniform vec3 eye;
uniform vec4 weather;
uniform vec4 skyLight;
uniform vec3 center;
// What the hour alone decides is worked out once a frame, see Light.
uniform vec4 tones[6];
uniform vec4 lamps[8];
uniform vec4 reach[2];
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
vec3 lunar(){return tones[0].rgb;}
vec3 mistBase(){return tones[1].rgb;}
vec3 groundLight(){return tones[2].rgb;}
vec3 skylight(){return tones[3].rgb;}
vec3 toLight(vec3 v){
 return vec3(dot(tones[4].xyz,v),dot(tones[5].xyz,v),.5-dot(v,sunDir())/146.);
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
 // Toward the sun the air burns gold. Away from it, it is only blue.
 fog+=lunar()*(glow*(.126+day*(.225+.345*backlight))*illumination+day*.085*look*look*look+weather.z*.71);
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
 // World space is left-handed. Follow the winding on screen, or every
 // chisel mark and mortar joint would be lit from the wrong side.
 float r=inversesqrt(max(.0000000001,max(dot(t,t),dot(bt,bt))));
 if(dot(a,dx)<0.)r=-r;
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
 vec3 key=lunar()*(1.87+5.9*weather.y)+vec3(2.4,2.84,3.35)*weather.z;
 #ifndef SOLID
   key=mix(key,vec3(dot(key,vec3(.32,.5,.18)))*vec3(1.,1.03,1.07),.8*metal);
 #endif
 float wrap=material.y;
 // Skin carries red light past the terminator. Everything else is neutral.
 vec3 soft=wrap*vec3(1.75,.62,.38);
 vec3 scatter=max(vec3(0.),(dot(n,sun)+soft)/(1.+soft));
 rgb+=(diffuse*scatter/PI+spec(n,v,sun,f,r,nv,nl,.00073)*nl)*key*occ;
 vec3 ray=reflect(-v,n);
 vec3 probe=probeAt(p,ray,r,field,pool);
 #ifndef SOLID
   // Rain-dark iron returns a grey sky. A dark horizon band gives the form.
   float band=1.-.55*metal*(1.-smoothstep(.0,.34,abs(ray.y-.06)));
   probe=mix(probe,vec3(dot(probe,vec3(.3,.45,.25)))*vec3(1.05,1.02,.98),.62*metal)*band;
 #endif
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
 // Nothing outside this box lies within ten metres of any lamp.
 vec3 rim3=abs(p-reach[0].xyz)-reach[1].xyz;
 if(max(rim3.x,max(rim3.y,rim3.z))<0.)for(int j=0;j<8;j++){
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
     vec3 lam=max(vec3(0.),(dot(n,l)+soft)/(1.+soft));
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
varying vec3 bind;
varying vec2 status;
varying float coverage;
varying vec2 warpaint;
float sqr2(float x){return x*x;}
vec4 bone(float off){
 return texture2D(jointsTex,vec2((part*3.+off+.5)*palette.x,(world0.w+.5)*palette.y));
}
void skin(){
 vec4 a=bone(0.),b=bone(1.),c=bone(2.);
 // Tenths carry thirteen men. Hundredths tell five more apart from each.
 float who=mod(world2.w,2.)*10.,tenths=floor(who+.5);
 float extra=max(0.,floor((who-tenths)*10.+.5));
 float seed=fract(tenths*.0789+.067);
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
 // Every line soldier of the assault wears a different skull. Jaw width, chin,
 // nose and a crooked bite follow the seed. Helm and weapon stay put.
 float code=tint.a;
 if((part==2.||part==20.)&&(abs(code+1.3)<.05||abs(code+4.9)<.04||abs(code+5.2)<.02)){
   float a1=fract(seed*7.31+.13)-.5,a2=fract(seed*13.7+.31)-.5,a3=fract(seed*3.93+.62)-.5;
   float low=smoothstep(-.09,-.005,p.y)*(1.-smoothstep(.02,.125,p.y)),front=smoothstep(.02,.13,p.z);
   p.x*=1.+.25*a1*low+.05*a2;
   p.x+=.022*a2*low*front;
   p.z+=.03*a3*low*front+.028*a1*front*exp(-sqr2((p.y-.108)*34.)-sqr2(p.x*30.));
   p.y-=.03*(a3+.25)*low*front*(1.-smoothstep(-.01,.05,p.y));
   p.y+=.012*a2*sign(p.x)*front*smoothstep(.02,.05,abs(p.x))*smoothstep(.02,.08,p.y);
 }
 // No two in a file carry the same weight of arm and leg.
 if((part>2.5&&part<7.5&&part!=5.)||(part>8.5&&part<13.5&&part!=11.))p.xz*=1.+.15*(seed-.5);
 vec3 loc=vec3(dot(p,a),dot(p,b),dot(p,c));
 mat3 wt=mat3(world0.xyz,world1.xyz,world2.xyz);
 pos=wt*loc+world3.xyz;
 N=normalize(wt*vec3(dot(normal,a.xyz),dot(normal,b.xyz),dot(normal,c.xyz)));
 dye=tint;
 if(lid)dye.a=-1.;
 ${dressVertex}
 if(part==2. && dye.a>.55) dye.rgb*=dye.a>.885&&dye.a<1.01?mix(vec3(.97,.98,.96),vec3(1.12,1.,.86),seed):mix(vec3(.79,.88,1.09),vec3(1.11,.97,.83),seed);
 if((part==3.||part==6.)&&dye.a>.55)dye.rgb*=.86+.24*fract(seed*3.77+part*.79);
 // Fabric dyes vary by bolt, iron by alloy, exposed wood by age.
 if(part==18.||abs(dye.a+2.)<.43) dye.rgb*=mix(vec3(.72,.66,.62),vec3(1.06,1.08,1.13),fract(seed*9.875));
 if(abs(dye.a+3.)<.43) dye.rgb*=mix(vec3(.81,.67,.52),vec3(1.18,1.12,.95),seed);
 // Alter exposed skin and hair together across companies. Keep the
 // underlying sculpt, face paint, scar colour and teeth intact.
 if(abs(dye.a+1.)<.1) dye.rgb*=mix(vec3(.826,.751,.695),vec3(1.068,1.048,1.033),fract(seed*6.17+.13));
 if(dye.a<-1.22&&dye.a>-1.4){
   // Ash, pitch, clay, bog and sallow hides stand side by side in one rank.
   float k=fract(seed*5.31+.21+extra*.223)*8.;
   vec3 tone=k<1.?vec3(1.,1.04,1.12):k<2.?vec3(.55,.56,.63):k<3.?vec3(1.12,.82,.7):k<4.?vec3(.78,.85,.72):
     k<5.?vec3(1.08,1.02,.92):k<6.?vec3(.84,.7,.63):k<7.?vec3(.7,.79,.86):vec3(.94,.9,.68);
   dye.rgb=mix(vec3(dot(dye.rgb,vec3(.3,.59,.11))),dye.rgb,.62)*tone;
 }
 // Tents, sails, hides and looted cloaks: no two bolts were dyed together.
 if(dye.a>-.36&&dye.a<-.02){
   float k=fract(seed*8.13+extra*.387+.11)*6.;
   dye.rgb=mix(vec3(dot(dye.rgb,vec3(.3,.59,.11))),dye.rgb,.72);
   dye.rgb*=k<1.?vec3(1.):k<2.?vec3(.58,.66,.7):k<3.?vec3(1.3,1.24,1.):k<4.?vec3(.88,.82,.7):
     k<5.?vec3(1.3,.8,.68):vec3(.8,.87,1.06);
 }
 warpaint=vec2(0.);
 if(abs(tint.a+1.3)<.05)warpaint=vec2(part==2.||part==20.?1.:2.,fract(seed*3.71+extra*.29+.05));
 if(abs(dye.a+4.)<.41) dye.rgb*=mix(vec3(.716,.664,.613),vec3(1.113,1.029,.919),fract(seed*6.17+.13));
 coverage=world3.w;
 local=position;bind=normal;
 status=vec2(world1.w,world2.w);
}
`
export const artVert=artHeader+`
void main(){skin();gl_Position=viewProjection*vec4(pos,1.);}
`
/* The part of the player that something hides. The depth is compared from a
   little nearer the lens, so grass, wet stone and the rung under his hand do
   not count as cover. A shield pressed into the wall before him is not behind
   it either: only what stands nearer than the man himself can cover him. The
   place on the screen stays exact. */
export const veilVert=artHeader+`
uniform vec3 eye;
void main(){
 skin();
 vec3 ray=pos-eye;
 float far=max(.001,length(ray));
 ray/=far;
 float past=dot(pos-vec3(world3.x,pos.y,world3.z),ray)+.1;
 vec4 nearer=viewProjection*vec4(pos-ray*min(max(.3,past),far*.5),1.);
 gl_Position=viewProjection*vec4(pos,1.);
 gl_Position.z=nearer.z/nearer.w*gl_Position.w;
}
`
export const veilFrag=`
precision highp float;
varying vec3 pos;varying vec3 N;varying float coverage;
uniform vec3 eye;
uniform vec4 weather;
uniform float veil;
void main(){
 float rim=1.-abs(dot(normalize(N),normalize(eye-pos)));
 vec3 c=mix(vec3(.112,.077,.037),vec3(.62,.42,.2),rim*rim*rim*.8);
 gl_FragColor=vec4(c*(1.+1.2*weather.y)*veil*coverage,1.);
}
`
export const artFrag=`
precision highp float;
varying vec3 pos;varying vec3 N;varying vec4 dye;varying vec3 local;varying vec3 bind;varying vec2 status;varying float coverage;varying vec2 warpaint;
uniform sampler2D albedo;
uniform sampler2D normalMap;
uniform float press;
#ifdef RAIN_RINGS
uniform sampler2D wear;
uniform sampler2D fibre;
#endif
`+lighting+`
#ifdef RAIN_RINGS
// One projected plane of the material height. xy is its slope, z the height.
vec3 slope(vec2 uv,vec4 kind,float level){
 const float e=1./512.;
 float h=dot(textureLod(fibre,uv,level),kind);
 return vec3(dot(textureLod(fibre,uv+vec2(e,0.),level),kind)-h,dot(textureLod(fibre,uv+vec2(0.,e),level),kind)-h,h);
}
#endif
void main(){
 vec3 rawN=normalize(N);
 vec2 uv=vec2(local.x+local.z*.6,local.y-local.z*.38)*1.2;
 mat3 basis=tangentFrame(rawN,pos,uv);
 vec4 patina=texture2D(albedo,uv),scratch=texture2D(normalMap,uv);
 // Crude assault iron occupies the last tenth of the metal range.
 float crude=step(.885,dye.a)*step(dye.a,1.01);
 float metal=mix(clamp(dye.a,0.,1.),clamp((dye.a-.9)*10.,0.,1.),crude);
 float armor=smoothstep(.21,.69,metal);
 // Negative tint codes are a material tag, never a metallic fraction.
 float skin=1.-step(.45,abs(dye.a+1.));
 float orc=skin*step(1.08,-dye.a);
 float leather=1.-step(.45,abs(dye.a+2.));
 float wood=1.-step(.45,abs(dye.a+3.));
 float hair=1.-step(.45,abs(dye.a+4.));
 float tooth=1.-step(.45,abs(dye.a+5.));
 float eyeball=step(5.12,-dye.a);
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
 base*=clamp(1.+(patinaValue-.164)*(1.72*armor+.35*leather+.6*wood),.55,1.4);
 // Hide and black iron must still read as faces and plates in the shade.
 base*=1.+.34*orc;
 base*=1.-wet*(.16*cloth+.26*wood+.15*leather+.04*skin+.14*hair);
 float dielect=.86-.24*skin+.07*orc-.25*leather-.14*wood-.27*hair-.36*tooth;
 float rough=mix(dielect-.09*wet*(1.-cloth)+.05*(wash-.45),
                 clamp(.2+.75*patina.a-.06*wet,.27,.62),armor);
 float occ=mix(.95,scratch.b,armor);
 vec2 relief=(scratch.rg-.5)*vec2(1.,-1.)*(.92*armor+.12*wood);
 vec3 n=normalize(rawN+basis*vec3(relief,0.));
 #ifdef RAIN_RINGS
   // Broad stains and chips, fixed to the part.
   vec4 trace=texture2D(wear,uv*1.63+vec2(dyeVariation*.61,.14*dyeVariation))-.5;
   float grime=trace.b,cut=trace.a*armor;
   base*=clamp(1.+(cloth*.34+skin*.1+orc*.3+leather*.42+hair*.25+armor*.6)*grime+cut*.8,.48,1.6);
   base+=vec3(.05,.03,.018)*armor*max(0.,-grime-.13);
   base+=vec3(.16,.165,.17)*max(0.,cut-.17);
   rough=clamp(rough+.05*armor-grime*.17*(1.-skin)-.2*cut,.22,.93);
   // Every soldier drew his plate from a different heap. Some of it is
   // blackened, some scoured pale, and rust eats outward from the seams.
   float age=fract(dyeVariation*3.7+.17);
   base*=mix(vec3(1.),mix(vec3(.92,.9,.88),vec3(1.95,1.78,1.55),fract(age*2.9)),crude);
   float rust=crude*smoothstep(.2-.34*age,.46-.34*age,.3*trace.r-1.1*grime+.1);
   base=mix(base,vec3(.105,.043,.019)*(1.+1.4*grime),rust*.78);
   metal*=1.-.75*rust;rough=clamp(rough+.24*rust,.22,.95);
   // Blood under the skin gathers unevenly. Thick hide mottles darker.
   base*=mix(vec3(1.),vec3(1.+.16*grime,1.-.22*grime,1.-.2*grime),skin*(1.-orc));
   base*=mix(vec3(1.),vec3(1.-.28*trace.r,1.+.1*trace.g,1.+.12*grime),orc);
   // Clay, soot, ochre and ox blood, drawn by hand before the march.
   if(warpaint.x>.5){
     float w=warpaint.y*9.,kind=floor(w),ragged=.5*trace.r+.35*trace.g,mark=0.;
     vec3 q=local;
     if(warpaint.x<1.5){
       float ax=abs(q.x);
       if(kind==1.)mark=1.-smoothstep(.016,.021,abs(q.y-.139)+.03*ragged);
       else if(kind==2.)mark=(1.-smoothstep(.0055,.009,abs(ax-.041-.11*max(0.,.11-q.y))+.02*ragged))*smoothstep(.012,.035,q.y);
       else if(kind==3.)mark=smoothstep(-.004,.004,q.x+.05*ragged);
       else if(kind==4.)mark=1.-smoothstep(.2,.32,abs(fract((q.y+ax*.62)*31.)-.5)+1.3*ragged+step(.128,q.y)+step(ax,.026));
       else if(kind==5.)mark=(1.-smoothstep(.008,.013,ax+.02*ragged))*smoothstep(.015,.03,q.y)+(1.-smoothstep(.012,.018,abs(q.y-.036)+.02*ragged));
       mark*=smoothstep(-.02,.03,q.z);
     }else{
       float ring=abs(fract(q.y*(kind<4.?17.:9.)+.2*sin(atan(q.x,q.z)*3.))-.5);
       if(kind>=1.&&kind<6.)mark=(1.-smoothstep(.15,.22,ring+1.2*ragged))*smoothstep(-.31,-.25,q.y)*(1.-smoothstep(-.12,-.06,q.y));
     }
     float hue=fract(w*3.17);
     vec3 pigment=hue<.36?vec3(.43,.39,.31):hue<.56?vec3(.36,.16,.035):hue<.78?vec3(.21,.022,.016):hue<.9?vec3(.012,.011,.012):vec3(.075,.098,.115);
     mark=clamp(mark,0.,1.)*(.62+.5*smoothstep(-.2,.16,trace.b-.4*trace.g));
     base=mix(base,pigment,clamp(mark,0.,.94));
     rough=mix(rough,.88,mark*.8);
   }
   // Weave, hide, pores or scored steel from the dominant planes of the
   // part itself, so the grain never slides or stretches in a swing.
   vec4 kind=vec4(cloth,leather+orc,(skin-orc)+.0001,armor);
   float scale=dot(kind,vec4(8.4,6.3,13.,2.7))+orc*5.+wood*3.+hair;
   // Every derivative is taken before the branch: WebGPU refuses them inside.
   vec3 lx=dFdx(local),ly=dFdy(local),px=dFdx(pos),py=dFdy(pos);
   float texels=max(length(lx),length(ly))*scale*512.;
   float level=max(0.,log2(texels)-.35);
   float visible=(1.-smoothstep(4.,9.,texels))*(1.-max(max(hair,eyeball),max(tooth,wood)));
   if(visible>.01){
     vec3 m=abs(bind);m*=m;m*=m;m/=m.x+m.y+m.z;
     vec3 g=vec3(0.);float h=0.;
     if(m.x>.06){vec3 q=slope(local.zy*scale,kind,level);g+=m.x*vec3(0.,q.y,q.x);h+=m.x*q.z;}
     if(m.y>.06){vec3 q=slope(local.xz*scale,kind,level);g+=m.y*vec3(q.x,0.,q.y);h+=m.y*q.z;}
     if(m.z>.06){vec3 q=slope(local.xy*scale,kind,level);g+=m.z*vec3(q.x,q.y,0.);h+=m.z*q.z;}
     g*=512.*scale*visible*(cloth*.00042+leather*.0007+(skin-orc)*.00016+orc*.00052+armor*.00034);
     vec3 r1=cross(py,n),r2=cross(n,px);
     float det=dot(px,r1);
     n=normalize(abs(det)*n-sign(det)*(dot(g,lx)*r1+dot(g,ly)*r2));
     float cavity=(h-.52)*visible;
     base*=clamp(1.+cavity*(cloth*.95+leather*1.05+(skin-orc)*.34+orc*1.15+armor*1.2),.4,1.5);
     rough=clamp(rough-cavity*(.22*leather+.2*orc+.1*skin+.35*armor),.2,.93);
   }
 #endif
 rough=mix(rough,.2,eyeball);
 vec3 c=lit(pos,rawN,n,base,filteredRoughness(n,rough),metal,occ,vec3(cloth+.55*hair,.3*skin,0.));
 if(dye.a>1.5)c+=dye.rgb*(dye.a-1.)*3.4;
 #ifdef FADES
 if(coverage<.999&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))>coverage)discard;
 #endif
 float edge=pow(max(0.,1.-abs(dot(n,normalize(eye-pos)))),2.5);
 if(statusCode>=40.)c+=vec3(1.,.113,.024)*(.029+.42*edge);
 // The player carries a faint light of his own, and more of it in a press.
 else if(statusCode>=20.)c+=vec3(.98,.76,.42)*(.0048+.04*edge+press*(.004+.26*edge*sqrt(edge))*(1.-.45*weather.y));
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
uniform sampler2D grit;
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
void main(){
 vec3 rawN=normalize(N);
 mat3 basis=tangentFrame(rawN,pos,st);
 vec2 uv=st;
 float d=length(eye-pos);
 float near=1.-smoothstep(5.,19.,d);
 #ifdef CLOSE_DETAIL
 // Slide the lookup along the eye ray by the height of the stone, then
 // correct once. Joints open and close as the camera walks past them.
 vec3 toEye=(eye-pos)/max(.01,d);
 vec2 lean=vec2(dot(toEye,basis[0]),dot(toEye,basis[1]))/max(.36,abs(dot(rawN,toEye)));
 lean*=surface.y*(1.-smoothstep(4.,15.,d))*step(.2,abs(dye.a));
 float raised=texture2D(normalMap,st).a-.62;
 #ifdef DEEP_RELIEF
 raised=.5*(raised+texture2D(normalMap,st+lean*raised).a-.62);
 #endif
 uv=st+lean*raised;
 #endif
 vec4 tex=texture2D(albedo,uv);
 vec4 bump=texture2D(normalMap,uv);
 vec2 sides=(bump.rg*2.-1.)*vec2(1.,-1.);
 float rain=1.-smoothstep(.25,.88,weather.y);
 float up=smoothstep(.64,.98,rawN.y);
 float wall=1.-smoothstep(.18,.64,abs(rawN.y));
 vec2 drain=vec2((pos.x+pos.z)*.43,-pos.y*.044);
 float streak=texture2D(clouds,drain).r;
 float flow=texture2D(clouds,drain*vec2(3.8,2.3)-vec2(0.,weather.x*.13)).r;
 vec4 fine=vec4(.5);
 #ifdef CLOSE_DETAIL
 // Hand-sized flakes and pores, turned off the axis of the courses.
 fine=texture2D(grit,mat2(.829,.559,-.559,.829)*st*SPAN);
 #endif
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
 sides.x+=track*.106*sign(edge-.92);
 #endif
 vec2 chips=mat2(.829,-.559,.559,.829)*((fine.rg-.5)*vec2(1.,-1.));
 sides+=chips*near*(1.-.5*surface.w);
 #ifdef SHALE
 // Exposed cliffs repeat the strata at fifty metres and again at ten, so
 // a ridge across the valley still breaks into ledges instead of facets.
 float cliff=smoothstep(45.,57.,max(abs(pos.x),max(-pos.z-9.,pos.z-73.)));
 vec4 ledge=texture2D(normalMap,st*.193+vec2(.31,.77));
 sides=mix(sides,sides*.72+(ledge.rg*2.-1.)*vec2(1.,-1.)*1.05,cliff);
 #endif
 #ifdef MASONRY
 // Growth keeps to damp joints, the shaded foot of a wall and flat tops.
 float foot=exp(-max(0.,pos.y-(pos.z<4.&&pos.x<-19.?8.:0.))*.62);
 float shade=.5-.5*dot(rawN,sunDir());
 float damp=texture2D(clouds,pos.xz*.043+pos.y*vec2(.061,.027)+.41).r;
 float moss=smoothstep(.60,.86,damp+.34*(.5-bump.a)+.15*foot*wall+.09*shade+.21*(fine.b-.5)-.08*up);
 moss*=1.-.6*smoothstep(.0,.6,abs(dye.a)-1.);
 #endif
 #ifdef EARTH
 // Turf binds the slope, so its relief is softer than the churned ford.
 sides*=mix(1.,.46,field);
 #endif
 vec3 tangentN=normalize(vec3(sides*surface.x,sqrt(max(.025,1.-dot(sides,sides)))));
 vec3 n=normalize(mix(basis*tangentN,rawN,.82*pool));
 #if defined(EARTH)&&defined(CLOSE_DETAIL)
 // Two crossing ripples drive the stream. Without them it was a flat mirror.
 // Long smooth waves, bent by the cloud map, keep the sheet reading as
 // water. Fine noise here turned every reflection into frost.
 float bend1=texture2D(clouds,pos.xz*.071+vec2(0.,weather.x*.011)).r*9.,bend2=texture2D(clouds,pos.zx*.16-vec2(weather.x*.017,0.)).r*7.;
 vec2 swell=vec2(.34,.94)*cos(dot(pos.xz,vec2(1.7,4.6))+weather.x*3.1+bend1)*.55
   +vec2(-.77,.64)*cos(dot(pos.xz,vec2(-6.9,5.8))+weather.x*4.3+bend2)*.34
   +vec2(.93,.37)*cos(dot(pos.xz,vec2(11.8,4.7))+weather.x*5.2+bend1+bend2)*.22;
 swell*=1.-smoothstep(11.,42.,d);
 n=normalize(mix(n,vec3(0.,1.,0.),.8*flood*pool)+vec3(swell.x,0.,swell.y)*(.15*flood+.035)*pool);
 #endif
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
 col*=.93+.158*patches;
 col*=1.+(fine.b-.5)*(.46*near+.12);
 float r=clamp(tex.a*1.12+(fine.b-.5)*-.16*near,.34,.88);
 r=clamp(mix(r,.266,.471*wet+.283*run)-.047*run,.247,.84);
 r=mix(r,.183,pool);
 #ifdef MASONRY
 // Centuries of run-off: black algae under the copings, pale lime below
 // open joints and a rust-brown wash where the ironwork drains.
 float seep=smoothstep(.55,.80,streak);
 float bloom=smoothstep(.62,.83,texture2D(clouds,drain*vec2(1.73,1.2)+.37).r);
 col*=mix(vec3(1.),vec3(.47,.53,.50),wall*seep*(.42+.4*fine.a));
 col=mix(col,vec3(.31,.30,.265),wall*bloom*(1.-seep)*.27*fine.a);
 col*=mix(vec3(1.),vec3(1.09,.99,.86),smoothstep(.48,.78,damp)*.7);
 col=mix(col,mix(vec3(.021,.031,.010),vec3(.085,.098,.030),fine.b*fine.b*1.7)*(.7+.6*patches),moss*.84);
 r=mix(r,.80,moss*.8);
 col*=mix(1.,.74,foot*wall*.8);
 #endif
 #ifdef EARTH
 col*=mix(vec3(1.),vec3(.594,.878,.411),grass);
 col*=mix(vec3(1.),vec3(.951,.764,.533),field*(1.-grass));
 col*=mix(vec3(1.),vec3(.641,.532,.434),road*.47+track*.51);
 // Beck water over black silt, with a broken line of scum at the bank.
 col*=mix(vec3(1.),vec3(.16,.25,.28),flood);
 col+=vec3(.12,.125,.115)*smoothstep(.62,.74,silt+.18*patches)*flood*(1.-flood)*3.;
 col*=.743+.398*silt;
 r=mix(r,.90,field*(.80+.18*grass));
 col*=1.+field*.45*(texture2D(clouds,pos.xz*.61+.2).r-.5);
 #endif
 #ifdef SHALE
 // Iron-rich seams in exposed rock. Retain the material of hand-sized
 // shale chips, roof tiles and slate, which share the same source sheet.
 float seam=sin(pos.y*3.36+pos.z*.29-pos.x*.38+streak*1.86+patches*7.34);
 float vein=smoothstep(.57,.97,seam);
 col*=mix(vec3(1.),mix(vec3(.64,.73,.77),vec3(1.13,1.05,.96),vein+.17*patches),cliff);
 col*=mix(1.,.52+.96*ledge.a*ledge.b,cliff);
 // Snow lies wherever a ledge is flat enough to hold it.
 float drift=smoothstep(27.,52.,pos.y+26.*(ledge.a-.5)+13.*(patches-.5))*smoothstep(.30,.62,n.y+.35*(ledge.a-.5));
 col=mix(col,vec3(.49,.55,.62),cliff*drift*.93);
 r=mix(r,.716,cliff*.84);
 #endif
 // WGSL requires the entire pixel quad at dFdx/dFdy. A per-fragment early
 // exit before this point also breaks automatic mip selection on WebGL.
 r=filteredRoughness(n,r);
 float ao=mix(bump.b,1.,.23*pool)*min(1.,abs(dye.a));
 #ifdef SHALE
 ao*=mix(1.,ledge.b,cliff);
 #endif
 vec3 c=lit(pos,rawN,n,col,r,surface.w,ao,vec3(0.,0.,pool));
 if(abs(dye.a)>1.1)c+=linearColor(dye.rgb)*.41*(abs(dye.a)-1.);
 // Fade ladder rails and the horn only inside the camera's near field.
 // Only what can fade carries a discard: it costs the early depth test.
 #ifdef FADE
 if(dye.a<0.&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))>smoothstep(1.29,2.64,d))discard;
 #endif
 gl_FragColor=vec4(c,1.);
}
`
/* Pine sprays and tent hides. They have meshes of their own, so that the rock
   needs neither their branch nor their discard, and they none of its maps. */
export const leafFrag=`
precision highp float;
varying vec3 pos;varying vec3 N;varying vec2 st;varying vec4 dye;
#define SOLID
`+lighting+`
vec3 landscapeTint(vec3 rawN){
 vec3 toP=pos-eye;float dist=max(.01,length(toP));
 // Absorption by overlapping needles, with a little transmitted light.
 // A rough dielectric lobe on each triangular spray read as white facets.
 if(abs(dye.a-.083)<.001){
   // Break each flat spray into bunches of needles.
   vec2 comb=vec2(pos.x*.83+pos.z*.71,pos.y*1.15);
   float needles=textureLod(clouds,comb*1.31,0.).r+.62*textureLod(clouds,comb.yx*3.7+.31,0.).r;
   if(needles<.615&&dist<95.)discard;
   float capLight=.41+.31*abs(rawN.y)+.22*abs(dot(rawN,sunDir()));
   float green=textureLod(clouds,pos.xz*.127+pos.y*.045,1.).r;
   vec3 light=skylight()*capLight+lunar()*(.051+.18*weather.y);
   vec3 tint=linearColor(dye.rgb)*(.11+.30*green)*(.55+.75*(needles-.4))*light;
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
void main(){gl_FragColor=vec4(landscapeTint(normalize(N)),1.);}
`
/* The depth of the great walls, laid down before anything is lit. */
export const massVert=`
precision highp float;
attribute vec3 position;
uniform mat4 world;
uniform mat4 viewProjection;
void main(){
 vec3 pos=(world*vec4(position,1.)).xyz;
 gl_Position=viewProjection*vec4(pos,1.);
}
`
export const massFrag=`
precision highp float;
void main(){gl_FragColor=vec4(0.);}
`
/* Turf. The root wraps around the eye in a 60 m tile. */
export const grassVert=`
precision highp float;
attribute vec3 position;attribute vec4 blade;
uniform mat4 viewProjection;uniform vec3 eye;uniform vec4 weather;uniform vec4 contacts[8];
uniform sampler2D clouds;
varying vec3 pos;varying vec3 N;varying vec3 look;
float slope(vec2 p){
 float x=-p.x,z=p.y,t=smoothstep(0.,1.,(z-51.)/47.);
 float brow=15.86+1.43*sin(x*.116)+.45*sin(x*.246+1.54)+1.46*smoothstep(0.,1.,(abs(x-13.)-8.)/27.);
 float swale=sin(z*.116+x*.092)*.52+sin(z*.221-x*.131)*.24;
 return t*(brow+(1.-t)*2.*swale);
}
void main(){
 vec2 at=eye.xz+mod(position.xz-eye.xz+30.,60.)-30.;
 float d=length(at-eye.xz);
 // No grass grows here, see grow below. Spare the texture reads and the feet.
 if(d+position.y*5.>=30.||at.y<=4.4||abs(at.x)>=47.){
   pos=N=look=vec3(0.);gl_Position=vec4(2.,2.,2.,1.);return;
 }
 float cover=textureLod(clouds,at*.029+.13,0.).r,silt=textureLod(clouds,at*.17+.4,0.).r;
 float bend=clamp((at.y-9.)/28.,0.,1.);
 float road=mix(-27.+18.*bend*bend*(2.-bend),-19.+4.*sin(.068*at.y),smoothstep(37.,62.,at.y));
 float wide=mix(7.4,2.4,smoothstep(34.,48.,at.y));
 float grow=smoothstep(.37,.58,cover*.62+silt*.38+.25*smoothstep(40.,66.,at.y)-.06*smoothstep(26.,4.,at.y));
 grow*=smoothstep(wide,wide+2.6,abs(at.x-road))*smoothstep(4.4,6.5,at.y)*(1.-smoothstep(44.5,47.,abs(at.x)));
 grow*=smoothstep(1.2,2.7,abs(at.x-13.+3.*sin((at.y-3.)*.102))+smoothstep(42.,56.,at.y)*4.);
 grow*=1.-smoothstep(19.,30.,d+position.y*5.);
 float h=blade.z*(.20+.24*cover+.17*smoothstep(48.,70.,at.y))*grow,t=blade.y;
 vec2 side=vec2(cos(blade.w),sin(blade.w));
 vec2 wind=vec2(-.83,-.42)*(.34+.5*textureLod(clouds,at*.021+weather.x*vec2(.047,.021),0.).r+.16*sin(weather.x*(3.1+position.y*2.)+at.x*1.7+at.y));
 vec2 press=vec2(0.);
 for(int i=0;i<8;i++){
   vec2 q=at-contacts[i].xz;float r=dot(q,q);
   press+=q*step(.01,contacts[i].w)*max(0.,1.-r*1.5)*2.4;
 }
 vec2 off=vec2(-side.y,side.x)*(.22+.5*position.y)+wind+press;
 float w=(.0125+d*.0019)*(1.-t*.55)*step(.001,grow);
 pos=vec3(at.x,slope(at)-.05,at.y);
 pos.xz+=side*w*blade.x+off*h*t*t;
 pos.y+=h*t*(1.-.23*dot(off,off)*t)*(1.-.62*min(1.,dot(press,press)));
 N=normalize(vec3(-side.y,1.35,side.x));
 look=vec3(t,position.y,cover);
 gl_Position=viewProjection*vec4(pos,1.);
 if(grow<.02)gl_Position=vec4(2.,2.,2.,1.);
}
`
export const grassFrag=`
precision highp float;
varying vec3 pos;varying vec3 N;varying vec3 look;
`+lighting+`
void main(){
 vec3 delta=pos-eye;float d=max(.01,length(delta));vec3 v=delta/d;
 vec3 n=normalize(N);
 vec3 base=mix(vec3(.046,.066,.021),vec3(.142,.172,.066),look.x*.75+.25*look.y);
 base=mix(base,vec3(.225,.192,.108),smoothstep(.62,.95,look.y+.25*look.z)*look.x);
 float sunlit=shadow(pos,vec3(0.,1.,0.));
 vec2 field=fieldAt(pos+vec3(0.,.3,0.));
 float thin=pow(max(0.,dot(v,sunDir())),4.);
 vec3 light=mix(groundLight(),skylight(),.72)*mix(.5,1.,field.x)*(.35+.65*look.x);
 light+=lunar()*(.30+1.05*weather.y)*sunlit*(.35+.4*max(0.,dot(n,sunDir()))+1.3*thin*look.x);
 light+=flame*field.y*.5+vec3(.8,.95,1.1)*weather.z*.5;
 for(int i=0;i<5;i++){
   vec3 off=lamps[i].xyz-pos;float r=dot(off,off);
   light+=flame*lamps[i].w/(1.+r)*sqr(max(0.,1.-r/100.))*.42;
 }
 vec3 c=base*light+lunar()*.028*look.x*look.x*(1.-weather.y)*sunlit;
 gl_FragColor=vec4(haze(c,pos,v,d),1.);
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
 vec3 zen=mix(vec3(.002,.009,.023),vec3(.030,.128,.31),day);
 vec3 hor=mix(vec3(.039,.091,.142),vec3(.86,.395,.165),day);
 vec3 sky=mix(hor,zen,pow(h,.48));
 vec2 uv=d.xz/(.17+abs(d.y))*.13+vec2(weather.x*.00175,weather.x*.00072);
 float f=skyField(uv);
 float g=skyField(uv+vec2(.0031,.0023));
 float clearance=smoothstep(.34,.947,day)*smoothstep(.864,.999,l);
 float den=smoothstep(.236,.596,f-.261*clearance);
 float lining=clamp((f-g)*7.,-.51,.72);
 vec3 storm=mix(vec3(.013,.029,.049),vec3(.112,.160,.262),day);
 vec3 cloudColor=storm*(.68+1.09*f+lining);
 vec3 lum=mix(vec3(.273,.59,.946),vec3(1.,.482,.136),smoothstep(.13,.842,day));
 float side=clamp(1.-1.55*f+.68*g,.13,.94);
 cloudColor+=lum*glow*(.108+.346*day)*side+lum*max(lining,0.)*(.23+.65*day)*glow;
 sky=mix(sky,cloudColor,den*.94*smoothstep(.0,.22,h));
 float halo=glow*.132+pow(l,56.)*.345+pow(l,299.)*.739;
 float disk=smoothstep(.99931-.00044*day,.99947-.00044*day,l)*(4.12+day*4.3);
 float veil=clamp(1.29-den*.924,.237,1.);
 // Old seas darken the moon. They wash out as the sun replaces it.
 vec2 face=vec2(dot(d,normalize(cross(vec3(0.,1.,0.),dir))),d.y-dir.y)*27.;
 disk*=mix(.56+.80*smoothstep(.28,.66,cloud(face*.21+.37)),1.,smoothstep(.1,.3,day));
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
/* Soft light around flames, the moon and wet glints. The scene is reduced
   to a quarter, softened at an eighth, and added back by the grade. */
export const brightFrag=`
precision highp float;
varying vec2 vUV;uniform sampler2D textureSampler;uniform vec2 pixel;
void main(){
 vec3 sum=vec3(0.);float total=0.;
 for(int i=0;i<4;i++){
   vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*pixel;
   vec3 c=min(texture2D(textureSampler,vUV+o).rgb,vec3(12.));
   float top=max(c.r,max(c.g,c.b)),w=1./(1.+top);
   sum+=c*smoothstep(.55,1.9,top)*w;total+=w;
 }
 gl_FragColor=vec4(sum/total,1.);
}
`
export const softFrag=`
precision highp float;
varying vec2 vUV;uniform sampler2D textureSampler;uniform vec2 pixel;
void main(){
 vec3 c=texture2D(textureSampler,vUV).rgb*.204;
 c+=(texture2D(textureSampler,vUV+pixel*1.407).rgb+texture2D(textureSampler,vUV-pixel*1.407).rgb)*.304;
 c+=(texture2D(textureSampler,vUV+pixel*3.294).rgb+texture2D(textureSampler,vUV-pixel*3.294).rgb)*.094;
 gl_FragColor=vec4(c,1.);
}
`
export const gradeFrag=`
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform sampler2D world;
uniform sampler2D glint;
uniform vec4 grade;
vec3 film(vec3 x){
 return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
}
void main(){
 vec3 c=texture2D(world,vUV).rgb;
 vec3 wide=texture2D(textureSampler,vUV).rgb,close=texture2D(glint,vUV).rgb;
 c+=min(wide*.21+close*.055,vec3(.9));
 float v=dot(vUV-.5,vUV-.5);
 c*=grade.x*(1.-v*.55);
 c=film(max(vec3(.0),c-.001));
 float tone=dot(c,vec3(.21,.71,.08));
 // Morning has air and distance to lose itself in. It keeps firmer darks and
 // more colour, so that the sun reads as sun and the shade as shade.
 c=mix(c,c*c*(3.-2.*c),.30*grade.w);
 c=mix(vec3(tone),c,1.075+.17*grade.w);
 // Cold shadows and warm lights, a quiet version of a night grade.
 c*=mix(vec3(.93,1.,1.075),vec3(1.035,1.,.955),smoothstep(.02,.45,tone));
 c=pow(max(vec3(.0),c),vec3(.454545));
 vec3 hitTint=grade.y<0.?vec3(.028,.39,.3):vec3(.47,.062,.013);
 c+=abs(grade.y)*hitTint*smoothstep(.038,.4,v);
 // The low-health vignette shares the existing composite. No transient
 // full-screen DOM gradient (or browser raster compilation) on first blood.
 float peripheral=smoothstep(.22,.49,length((vUV-.5)*vec2(.95,1.05)));
 c=mix(c,vec3(.58,.044,.019),grade.z*peripheral*.93);
 // One step of dither keeps the fog and sky from banding.
 c+=(fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5)/255.;
 gl_FragColor=vec4(c,1.);
}
`
