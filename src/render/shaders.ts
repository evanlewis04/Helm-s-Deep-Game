/* Linear HDR shading. Stone uses generated depth gradients, armaments use mesh-local
   patina and bump. Both share the same shadow basis, fog and area-light rig. */
const lighting = `
uniform vec3 eye;
uniform vec4 weather;
uniform vec4 skyLight;
uniform vec3 center;
uniform vec4 lamps[8];
uniform sampler2D shadowMap;
const float PI=3.14159265;
vec3 sunDir(){return normalize(vec3(-.36,.74-.5*weather.y,.65));}
vec3 lunar(){return mix(vec3(.52,.70,1.),vec3(1.,.64,.32),weather.y);}
vec3 mistBase(){return mix(vec3(.052,.084,.113),vec3(.49,.34,.217),weather.y);}
vec3 groundLight(){return mix(vec3(.077,.089,.105),vec3(.255,.212,.146),weather.y);}
vec3 skylight(){return mix(vec3(.216,.319,.479),vec3(.79,.81,.799),weather.y)+vec3(.8,.92,1.)*weather.z;}
vec3 toLight(vec3 v){
 vec3 n=sunDir(),x=normalize(cross(vec3(0.,1.,0.),n)),y=cross(n,x);
 return vec3(dot(x,v)/34.,dot(y,v)/34.,.5-dot(v,n)/146.);
}
float shadow(vec3 p,vec3 n,float nl){
 if(skyLight.w<.00001)return 1.;
 vec3 q=toLight(p-center+n*.038);
 vec2 uv=q.xy*.5+.5;
 float edge=smoothstep(.80,.995,max(abs(q.x),abs(q.y)));
 float bias=.00042+.00057*(1.-nl);
 vec2 t=vec2(skyLight.w*.65,skyLight.w*.22);
 float s=step(q.z-bias,texture2D(shadowMap,uv+t).r)+step(q.z-bias,texture2D(shadowMap,uv-t).r)
        +step(q.z-bias,texture2D(shadowMap,uv+vec2(-t.y,t.x)).r)+step(q.z-bias,texture2D(shadowMap,uv+vec2(t.y,-t.x)).r);
 return mix(.19+.2025*s,1.,edge);
}
vec3 haze(vec3 rgb,vec3 p,vec3 view,float d){
 float y=max(p.y,0.);
 float ground=exp(-y*.064);
 float a=1.-exp(-max(0.,d-3.)*(.0047+.0063*ground)*(1.-weather.y*.2));
 float glow=pow(max(0.,dot(view,normalize(vec3(-.15,.165,1.)))),10.);
 vec3 fog=mistBase()*(.91+.2*max(view.y,0.))+lunar()*(glow*(.105+weather.y*.36)+weather.z*.8);
 return mix(rgb,fog,clamp(a,0.,.983));
}
vec3 fres(vec3 f,float d){return f+(1.-f)*pow(1.-clamp(d,0.,1.),5.);}
vec3 spec(vec3 N,vec3 V,vec3 L,vec3 f,float r,float nv,float nl){
 vec3 h=normalize(V+L);
 float nh=clamp(dot(N,h),.0,1.);
 float vh=clamp(dot(V,h),.0,1.);
 float a=max(.012,r*r);float a2=a*a;
 float dd=nh*nh*(a2-1.)+1.;
 float D=a2/(PI*dd*dd+.000001);
 float k=(r+1.)*(r+1.)*.125;
 float G=.25/((nv*(1.-k)+k)*(nl*(1.-k)+k));
 return D*G*fres(f,vh);
}
vec3 lit(vec3 p,vec3 n,vec3 color,float r,float metal,float ao,float cloth){
 vec3 delta=eye-p;float d=max(.01,length(delta));vec3 v=delta/d;
 float nv=max(.035,dot(n,v));float up=clamp(.5+.5*n.y,.0,1.);
 vec3 sun=sunDir();float nl=max(.0,dot(n,sun));
 float occ=shadow(p,n,nl);
 vec3 base=pow(max(color,vec3(.001)),vec3(2.19));
 vec3 f=mix(vec3(.037),base,metal);
 vec3 diffuse=base*(1.-metal*.91);
 vec3 amb=mix(groundLight(),skylight(),up)*(.73+.27*occ);
 vec3 rgb=diffuse*amb*ao;
 vec3 key=lunar()*(1.6+2.65*weather.y)+vec3(2.55,3.1,3.55)*weather.z;
 rgb+=(diffuse/PI+spec(n,v,sun,f,r,nv,nl))*key*nl*occ;
 vec3 reflected=reflect(-v,n);
 vec3 probe=mix(groundLight()*.36,skylight(),smoothstep(-.1,.48,reflected.y));
 probe+=lunar()*pow(max(.0,dot(reflected,sun)),mix(130.,4.,r))*1.72;
 rgb+=probe*fres(f,nv)*(.87-.57*r)*ao*(.75+.25*occ);
 float rim=pow(1.-nv,3.)*(.3+.7*max(0.,dot(sun,-v)));
 rgb+=rim*lunar()*(.033+cloth*.125)*ao;
 for(int j=0;j<8;j++){
   vec4 lamp=lamps[j];vec3 off=lamp.xyz-p;
   float ds=dot(off,off);
   vec3 l=off*inversesqrt(max(.005,ds));
   float nd=max(0.,dot(n,l));
   float power=lamp.w/(1.+ds)*clamp(1.-ds/116.,0.,1.);
   vec3 warm=vec3(1.,.384,.114)*power*.78;
   vec3 hh=normalize(v+l);
   float gloss=pow(max(.0,dot(n,hh)),mix(155.,7.,r*r))*(1.22-r)*3.45;
   rgb+=warm*(diffuse*(nd+.116)*.445+fres(f,max(.0,dot(hh,v)))*gloss*nd)*(.52+.48*ao);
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
 if(part==18.) p.y+=smoothstep(.172,.394,-p.y)*((seed-.46)*.126+p.x*.23*(seed-.46));
 vec3 loc=vec3(dot(p,a),dot(p,b),dot(p,c));
 mat3 wt=mat3(world0.xyz,world1.xyz,world2.xyz);
 pos=wt*loc+world3.xyz;
 N=normalize(wt*vec3(dot(normal,a.xyz),dot(normal,b.xyz),dot(normal,c.xyz)));
 dye=tint;
 if(part==2. && tint.a>.55) dye.rgb*=mix(vec3(.79,.88,1.09),vec3(1.11,.97,.83),seed);
 if((part==3.||part==6.)&&tint.a>.55)dye.rgb*=.86+.24*fract(seed*3.77+part*.79);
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
`+lighting+`
void main(){
 vec3 n=normalize(N);
 vec2 uv=vec2(local.x+local.z*.6,local.y-local.z*.38)*1.2;
 vec4 patina=texture2D(albedo,uv);vec4 scratch=texture2D(normalMap,uv);
 float metal=clamp(dye.a,0.,1.);
 float armor=smoothstep(.21,.69,metal);
 vec3 cloth=dye.rgb*(.933+.12*mod(status.y,2.));
 vec3 col=mix(cloth,cloth*(.49+patina.rgb*1.26),.42+armor*.58);
 float rough=mix(.69,clamp(patina.a*.84,.16,.53),armor);
 float occ=clamp(.77+local.y*.25,.57,1.)*scratch.b;
 vec3 perturb=vec3(scratch.rg-.5,0.);
 n=normalize(n+perturb*(.14+.71*armor));
 vec3 c=lit(pos,n,col,rough,metal,occ,1.);
 if(dye.a>1.5)c+=dye.rgb*(dye.a-1.)*3.4;
 if(coverage<.999&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))>coverage)discard;
 float edge=pow(1.-abs(dot(n,normalize(eye-pos))),2.5);
 if(status.y>=4.)c+=vec3(1.,.113,.024)*(.029+.42*edge);
 else if(status.y>=2.)c+=vec3(.96,.75,.37)*(.018+.176*edge);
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
`+lighting+`
mat3 tangentFrame(vec3 n,vec3 p,vec2 uv){
 vec3 dx=dFdx(p),dy=dFdy(p);vec2 du=dFdx(uv),dv=dFdy(uv);
 vec3 a=cross(dy,n),b=cross(n,dx);
 vec3 t=a*du.x+b*dv.x,bt=a*du.y+b*dv.y;
 float r=inversesqrt(max(.0000000001,max(dot(t,t),dot(bt,bt))));
 return mat3(t*r,bt*r,n);
}
void main(){
 vec3 baseN=normalize(N);
 vec4 tex=texture2D(albedo,st);
 vec4 bump=texture2D(normalMap,st);
 vec2 sides=bump.rg*2.-1.;
 vec3 tangentN=normalize(vec3(sides*surface.x,sqrt(max(.025,1.-dot(sides,sides)))));
 float puddle=clamp((.51-bump.a)*3.8,0.,1.)*max(0.,baseN.y)*surface.z;
 vec3 n=normalize(mix(tangentFrame(baseN,pos,st)*tangentN,baseN,.67*puddle));
 vec3 col=tex.rgb*dye.rgb*(1.-puddle*.22);
 float r=clamp(mix(tex.a*surface.y,.097,puddle),.103,.97);
 float ao=bump.b*abs(dye.a);
 vec3 c=lit(pos,n,col,r,surface.w,ao,0.);
 if(abs(dye.a)>1.1)c+=col*(abs(dye.a)-1.);
 // Fade ladder rails and the horn only inside the camera's near field.
 if(dye.a<0.&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))>smoothstep(1.29,2.64,length(eye-pos)))discard;
 gl_FragColor=vec4(c,1.);
}
`
const depth=`
uniform vec4 weather;
uniform vec3 center;
varying float zLight;
void lightPass(vec3 w){
 vec3 v=w-center;
 vec3 n=normalize(vec3(-.36,.74-.5*weather.y,.65)),x=normalize(cross(vec3(0.,1.,0.),n)),y=cross(n,x);
 zLight=.5-dot(v,n)/146.;
 gl_Position=vec4(dot(x,v)/34.,dot(y,v)/34.,zLight*2.-1.,1.);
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
void main(){gl_FragColor=vec4(zLight,zLight,zLight,1.);}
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
varying vec3 ray;uniform vec4 weather;
uniform sampler2D clouds;
float cloud(vec2 uv){return texture2D(clouds,uv).r;}
void main(){
 vec3 d=normalize(ray);
 float h=clamp(d.y,.0,1.),sunrise=weather.y;
 vec3 zen=mix(vec3(.004,.013,.029),vec3(.103,.216,.349),sunrise);
 vec3 hor=mix(vec3(.071,.113,.159),vec3(.89,.53,.243),sunrise);
 vec3 sky=mix(hor,zen,pow(h,.44));
 vec2 u=d.xz/(.14+abs(d.y))*.106+vec2(weather.x*.0016,weather.x*.00081);
 float f=cloud(u)*.65+cloud(u*2.45)*.28+cloud(u*5.1)*.07;
 float g=cloud(u+vec2(.0027,.003))*.75+cloud(u*2.45+.004)*.25;
 vec3 dir=normalize(mix(vec3(-.36,.43,.89),vec3(-.18,.294,1.),smoothstep(.15,.77,sunrise)));
 float l=clamp(dot(dir,d),0.,1.);
 float oc=smoothstep(.315,.59,f);
 vec3 cloudcolor=mix(vec3(.019,.034,.045),vec3(.316,.248,.221),sunrise)*(1.+f*1.8+clamp((f-g)*6.,-.65,.68));
 sky=mix(sky,cloudcolor,oc*.85*smoothstep(.0,.18,h));
 vec3 beam=mix(vec3(.327,.519,.795),vec3(1.,.542,.217),sunrise);
 float aura=pow(l,9.)*.23+pow(l,57.)*.59+pow(l,270.)*.66;
 float core=smoothstep(.99909,.99933,l)*(5.5+sunrise*2.1);
 float rayangle=atan(d.y-dir.y,d.x-dir.x);
 float rays=pow(.5+.5*sin(rayangle*27.+cloud(u*.73)*5.),4.)*.08;
 aura+=rays*pow(l,26.)*sunrise;
 float wisps=clamp(1.3-oc,.195,1.);
 sky+=beam*(aura+core)*wisps*(.85+sunrise*1.45);
 sky+=weather.z*vec3(.78,.9,1.)*(.44+oc*.9);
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
 c+=min(blur*.023,vec3(.35));
 float v=dot(vUV-.5,vUV-.5);
 c*=grade.x*(1.-v*.74);
 c=film(max(vec3(.0),c-.001));
 c=mix(vec3(dot(c,vec3(.21,.71,.08))),c,1.043);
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
