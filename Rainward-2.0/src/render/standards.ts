import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture'
import {Texture} from '@babylonjs/core/Materials/Textures/texture'
import {Matrix} from '@babylonjs/core/Maths/math.vector'
import {sheaf,tusks} from '../insignia'
import type {Light} from './light'

// A pair of scalar stitch masks. Keeping this in the same coordinates as
// the HUD devices also makes the single-file build independent of SVG loads.
function embroidery(light:Light){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=384
 const ctx=canvas.getContext('2d')!
 ctx.scale(8,8)
 ctx.fillStyle='#f00';ctx.fill(new Path2D(sheaf))
 ctx.globalCompositeOperation='lighter'
 ctx.fillStyle='#0f0';ctx.fill(new Path2D(tusks))
 const mask=ctx.getImageData(0,0,384,384).data
 const texture=RawTexture.CreateRGBATexture(new Uint8Array(mask.buffer),384,384,light.scene,true,false,Texture.TRILINEAR_SAMPLINGMODE)
 texture.wrapU=texture.wrapV=Texture.CLAMP_ADDRESSMODE;texture.gammaSpace=false
 return texture
}
const vertexSource=`
precision highp float;
attribute vec3 position;
attribute vec4 world0;attribute vec4 world1;attribute vec4 world2;attribute vec4 world3;
uniform mat4 viewProjection;
uniform vec4 weather;uniform vec3 eye;uniform mat4 lanterns;
varying vec3 point;varying vec4 banner;varying vec3 illumination;
void main(){
 float w=world0.w, h=world1.z, side=world1.w;
 vec3 along=vec3(world1.x,0.,world1.y);
 vec3 normal=vec3(-along.z,0.,along.x);
 float u=position.x,v=position.y;
 float gust=weather.x*(3.21+world3.x*.55)+world2.y;
 vec3 p=world0.xyz;
 if(position.z<.5){
   // Pin the upper seam to its brass rod. The free hem lags and twists,
   // with a slower travelling wave modulating the shorter ripples.
   float wave=gust-v*5.41-u*2.13;
   float fold=sin(u*15.7+wave*.43)*.072+sin(u*23.3+wave*1.13)*.035;
   float sail=.14+.135*sin(wave)+.107*sin(u*4.17+wave*.31);
   float loose=smoothstep(0.,.36,u);
   p+=along*(w*(u*.914+.071)+w*fold*v*.13*loose);
   p+=normal*w*(fold+v*sail)*smoothstep(0.,.22,v)*(.18+.82*loose);
   p.xz-=vec2(.165,.082)*h*v*v*loose*(1.+.61*sin(gust*.53));
   p.y-=h*v*(.953+.026*sin(wave)+.03*fold)-h*.045*v*sin(7.*u+wave);
 }else if(position.z<1.5){
   p+=along*w*(u*1.14-.07)+vec3(0.,(v-.5)*.048,0.);
 }else{
   float a=u*6.2831853;
   p.xz+=vec2(sin(a),cos(a))*.031*step(.001,world2.z);
   p.y+=world2.z*(.067-v);
 }
 vec3 power=vec3(.27,.36,.47)+weather.y*vec3(.8,.61,.43)+vec3(.58,.81,.99)*weather.z;
 for(int i=0;i<4;i++){
   vec3 d=lanterns[i].xyz-p;
   float r=dot(d,d);
   power+=vec3(1.,.413,.184)*lanterns[i].w/(1.+r)*.135*max(0.,1.-r*.012);
 }
 point=p;illumination=power;
 banner=vec4(u,v,side,position.z);
 gl_Position=viewProjection*vec4(p,1.);
}`
const fragmentSource=`
precision highp float;
varying vec3 point;varying vec4 banner;varying vec3 illumination;
uniform vec3 eye;uniform sampler2D stitch;uniform sampler2D clouds;uniform vec4 weather;
void main(){
 vec2 uv=banner.xy;
 vec3 n=normalize(cross(dFdx(point),dFdy(point)));
 vec3 v=eye-point;
 float d=length(v);
 float light=.76+.32*abs(dot(n,vec3(.53,.33,.781)));
 vec3 dye=vec3(.67,.37,.121);
 float weathered=texture2D(clouds,uv*vec2(.76,1.1)).r;
 vec2 crest=texture2D(stitch,(uv-vec2(.5,.386))*vec2(1.21,1.54)+.5).rg;
 if(banner.w<.5){
   float ash=step(.5,banner.z);
   float dist=abs(uv.x-.5);
   float trim=1.-step(.017,abs(dist-.448));
   trim+=.56*(1.-step(.005,abs(dist-.412)));
   trim+=.74*(1.-step(.008,abs(uv.y-.044)));
   float crestMask=mix(crest.r,crest.g,ash);
   float tear=max(0.,1.-abs(uv.x-.24)*41.)+max(0.,1.-abs(uv.x-.815)*80.);
   float hem=.77+.36*dist+.077*weathered-tear*.138;
   if(uv.y>hem)discard;
   vec3 silk=mix(vec3(.66,.395,.121),vec3(.61,.488,.361),ash);
   vec3 linen=mix(vec3(.014,.114,.075),vec3(.239,.026,.023),ash);
   float face=clamp(crestMask+trim*.84,0.,1.);
   dye=mix(linen,silk,face)*(.56+.69*weathered);
   light*=.68+.36*abs(dot(n,v/d))+.135*cos(uv.x*31.4-uv.y*1.68);
 }else if(banner.w>1.5){
   dye=mix(vec3(.1,.055,.032),vec3(.82,.5,.184),1.-step(.083,fract(uv.y*5.)));
 }
 vec3 sky=mix(vec3(.04,.073,.112),vec3(.284,.332,.417),weather.y);
 vec3 col=mix(dye*illumination*light,sky,1.-exp(-max(0.,d-6.)*.0158));
 gl_FragColor=vec4(col,1.);
}`

/** One opaque, double-sided mesh. Depth writes keep particles and lights
 * on the far side of the standard out of its silhouette. */
export class Standards {
 private instances=new Float32Array(160*16)
 private mesh:Mesh
 private shader:ShaderMaterial
 private flames=new Matrix()
 private used=0
 constructor(private sun:Light){
   const mesh=this.mesh=new Mesh('Woven standards',sun.scene)
   const vertices:number[]=[],triangles:number[]=[]
   const grid=(width:number,height:number,kind:number)=>{
     const n=vertices.length/3
     for(let j=0;j<=height;j++)for(let i=0;i<=width;i++){
       vertices.push(i/width,j/height,kind)
       if(i<width&&j<height){
         const k=n+j*(width+1)+i
         triangles.push(k,k+width+1,k+1,k+1,k+width+1,k+width+2)
       }
     }
   }
   grid(11,9,0);grid(1,1,1);grid(6,1,2)
   mesh.setVerticesData('position',new Float32Array(vertices),false,3)
   mesh.setIndices(triangles);mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true
   mesh.doNotSyncBoundingInfo=true
   mesh.thinInstanceSetBuffer('matrix',this.instances,16,false)
   const shader=this.shader=new ShaderMaterial('Thread and bronze',sun.scene,{vertexSource,fragmentSource},{
     attributes:['position'],uniforms:['viewProjection','weather','lanterns','eye'],samplers:['stitch','clouds']})
   shader.backFaceCulling=false
   shader.setTexture('stitch',embroidery(sun)).setTexture('clouds',sun.cloud)
   mesh.material=shader;mesh.thinInstanceCount=0;mesh.setEnabled(false)
 }
 add(x:number,y:number,z:number,w:number,h:number,host:boolean,yaw:number,phase:number,pole=0){
   if(w<.061||this.used>=160)return
   const t=this.used++*16,m=this.instances
   m[t]=x;m[t+1]=y;m[t+2]=z;m[t+3]=w
   m[t+4]=Math.cos(yaw);m[t+5]=Math.sin(yaw);m[t+6]=h;m[t+7]=host?1:0
   m[t+9]=phase;m[t+10]=pole;m[t+12]=Math.sin(phase*.36)
 }
 feed(){
   const m=this.mesh
   m.setEnabled(this.used>0)
   m.thinInstanceCount=this.used
   if(this.used){
     Matrix.FromArrayToRef(this.sun.lamps,0,this.flames)
     this.shader.setVector3('eye',this.sun.eye).setVector4('weather',this.sun.weather).setMatrix('lanterns',this.flames)
     m.thinInstanceBufferUpdated('matrix')
   }
   this.used=0
 }
}
