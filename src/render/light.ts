// Keep the WebGL post shaders in the entry so a saved file has no module fetches.
import '@babylonjs/core/Shaders/postprocess.vertex'
import '@babylonjs/core/Shaders/fxaa.vertex'
import '@babylonjs/core/Shaders/fxaa.fragment'
import '@babylonjs/core/Shaders/pass.fragment'
import {asset} from '../asset'
import {Clearance} from './clearance'
import {Scene} from '@babylonjs/core/scene'
import {Vector2,Vector3,Vector4} from '@babylonjs/core/Maths/math.vector'
import {Color4} from '@babylonjs/core/Maths/math.color'
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import {Texture} from '@babylonjs/core/Materials/Textures/texture'
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture'
import {RenderTargetTexture} from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import {Constants} from '@babylonjs/core/Engines/constants'
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder'
import type {Mesh} from '@babylonjs/core/Meshes/mesh'
import {Effect} from '@babylonjs/core/Materials/effect'
import {PostProcess} from '@babylonjs/core/PostProcesses/postProcess'
import {FxaaPostProcess} from '@babylonjs/core/PostProcesses/fxaaPostProcess'
import type {FreeCamera} from '@babylonjs/core/Cameras/freeCamera'
import {Random,cap,mix,smooth,type Options,type Vec} from '../sim/core'
import type {Battle} from '../sim/battle'
import * as S from './shaders'
export type Surface='rampart'|'flagstone'|'iron'|'shale'|'oak'|'earth'
export interface Torch extends Vec {power:number;phase:number;kind:'torch'|'ember'|'beacon'|'window';fragile?:boolean}
const params:Record<Surface,number[]>={
  rampart:[.86,1.03,.21,.03],flagstone:[.71,.87,.91,.028],iron:[1,.89,0,.79],
  shale:[1.27,1.2,.07,0],oak:[.77,.99,.09,.04],earth:[.89,1.04,.78,.014]
}
function cloudField(){
 const n=512,arr=new Float32Array(n*n),r=new Random(1403)
 let weight=.49
 for(let grid=5;grid<440;grid*=2){
   const src=Float32Array.from({length:grid*grid},()=>r.next())
   for(let j=0;j<n;j++){
     const v=j/n*grid,b=Math.floor(v),b1=(b+1)%grid,h=smooth(v-b)
     for(let i=0;i<n;i++){
       const u=i/n*grid,a=Math.floor(u),a1=(a+1)%grid,t=smooth(u-a)
       arr[j*n+i]+=weight*mix(mix(src[b*grid+a],src[b*grid+a1],t),mix(src[b1*grid+a],src[b1*grid+a1],t),h)
     }
   }
   weight*=.555
 }
 const tex=new Uint8Array(n*n*4)
 for(let i=0;i<arr.length;i++){
   const v=Math.floor(cap((arr[i]-.513)*1.47+.426)*255)
   tex[4*i]=tex[4*i+1]=tex[4*i+2]=v;tex[4*i+3]=255
 }
 return tex
}
export class Light {
 readonly clearance=new Clearance()
 readonly materials:ShaderMaterial[]=[]
 readonly surfaces=new Map<Surface,ShaderMaterial>()
 readonly assets=new Map<string,Texture>()
 readonly torches:Torch[]=[]
 readonly weather=new Vector4(0,0,0,0)
 readonly skyLight=new Vector4()
 readonly lamps=Array<number>(32).fill(0)
 readonly center=new Vector3()
 readonly sky:ShaderMaterial
 readonly shadow:RenderTargetTexture
 readonly casts:ShaderMaterial
 readonly castFigure:ShaderMaterial
 readonly figure:ShaderMaterial
 readonly grade:PostProcess
 readonly cloud:RawTexture
 eye=new Vector3();hurt=0;wound=0;exposure=1.14;flare=0;lastThunder=-100
 constructor(public scene:Scene,camera:FreeCamera,public options:Options){
   const q=options.preset
   const res=q==='low'?512:q==='high'?2048:1536
   this.skyLight.w=1/res
   const c=this.cloud=RawTexture.CreateRGBATexture(cloudField(),512,512,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE)
   c.wrapU=c.wrapV=Texture.WRAP_ADDRESSMODE
   const sky=CreateBox('Overcast',{size:480},scene)
   sky.infiniteDistance=false;sky.alwaysSelectAsActiveMesh=true;sky.isPickable=false
   this.sky=new ShaderMaterial('Cloud vault',scene,{vertexSource:S.skyVert,fragmentSource:S.skyFrag},{attributes:['position'],uniforms:['viewProjection','eye','weather'],samplers:['clouds']})
   sky.material=this.sky;this.sky.backFaceCulling=false;this.sky.disableDepthWrite=true
   this.sky.setTexture('clouds',c)
   this.shadow=new RenderTargetTexture('Sun shadow',res,scene,{generateMipMaps:false,doNotChangeAspectRatio:true,type:Constants.TEXTURETYPE_HALF_FLOAT,samplingMode:Texture.NEAREST_SAMPLINGMODE,generateDepthBuffer:true})
   this.shadow.wrapU=this.shadow.wrapV=Texture.CLAMP_ADDRESSMODE
   this.shadow.clearColor=new Color4(1,1,1,1)
   this.shadow.renderList=[];scene.customRenderTargets.push(this.shadow)
   this.casts=new ShaderMaterial('Cast stone',scene,{vertexSource:S.castSolid,fragmentSource:S.castFrag},{attributes:['position'],uniforms:['world','weather','center']})
   this.casts.backFaceCulling=false
   this.castFigure=this.fig(true)
   this.figure=this.fig(false)
   this.figure.setTexture('albedo',this.tex('iron')).setTexture('normalMap',this.tex('iron-n'))
   this.materials.push(this.figure)
   Effect.ShadersStore['rainwardGradePixelShader']=S.gradeFrag
   this.grade=new PostProcess('Storm exposure','rainwardGrade',['grade','pixel'],null,1,camera,Texture.BILINEAR_SAMPLINGMODE,scene.getEngine(),false,null,Constants.TEXTURETYPE_HALF_FLOAT)
   this.grade.onApply=fx=>{
     fx.setFloat4('grade',this.exposure,this.hurt,this.wound,0)
     fx.setFloat2('pixel',1/this.grade.width,1/this.grade.height)
   }
   if(options.aa==='msaa')this.grade.samples=4
   if(options.aa==='fxaa')new FxaaPostProcess('Final edge filter',1,camera)
 }
 private fig(shadow:boolean){
   const m=new ShaderMaterial(shadow?'Cast soldiers':'Coat of mail',this.scene,{vertexSource:shadow?S.castMan:S.artVert,fragmentSource:shadow?S.castFrag:S.artFrag},{
     attributes:['position','normal','part','tint'],uniforms:['viewProjection','weather','skyLight','center','eye','lamps','palette'],samplers:shadow?['jointsTex']:['jointsTex','albedo','normalMap','shadowMap']
   })
   m.backFaceCulling=false
   return m
 }
 bones(tex:RawTexture,width:number,height:number){
   for(const mat of [this.figure,this.castFigure])mat.setTexture('jointsTex',tex).setVector2('palette',new Vector2(1/width,1/height))
 }
 cast(mesh:Mesh,figure=false){
   this.shadow.renderList!.push(mesh)
   this.shadow.setMaterialForRendering(mesh,figure?this.castFigure:this.casts)
 }
 torch(x:number,y:number,z:number,power=22,kind:Torch['kind']='torch',fragile=false){
   this.torches.push({x,y,z,power,phase:x*23+z*.65,kind,fragile})
 }
 tex(name:string){
   let t=this.assets.get(name)
   if(t)return t
   t=new Texture(asset('/maps/'+name+'.webp'),this.scene,false,false,Texture.TRILINEAR_SAMPLINGMODE)
   t.anisotropicFilteringLevel=this.options.preset==='low'?2:8
   t.gammaSpace=false
   this.assets.set(name,t);return t
 }
 mat(type:Surface){
   let m=this.surfaces.get(type)
   if(m)return m
   m=new ShaderMaterial(type,this.scene,{vertexSource:S.stoneVert,fragmentSource:S.stoneFrag},{
     attributes:['position','normal','uv','tint'],uniforms:['world','viewProjection','weather','skyLight','eye','center','lamps','surface'],
     samplers:['albedo','normalMap','shadowMap']
   })
   m.setTexture('albedo',this.tex(type)).setTexture('normalMap',this.tex(type+'-n'))
   m.setVector4('surface',Vector4.FromArray(params[type]))
   m.backFaceCulling=false
   this.surfaces.set(type,m);this.materials.push(m)
   return m
 }
 update(b:Battle,eye:Vector3,time:number,menu=false){
   this.eye=eye
   const p=b.player,d=b.d
   const day=menu?.045:d.dawn
   for(let i=b.effects.length-1;i>=0;i--)if(b.effects[i].kind==='thunder'){this.lastThunder=b.effects[i].t;break}
   const t=b.time-this.lastThunder,flash=(t>=0&&t<.47?(.37+.63*Math.max(0,Math.cos(t*41)))*Math.exp(-4*t):0)
   const boom=cap((1.24-(b.time-d.blownAt))/1.24)**2
   this.flare=boom
   this.weather.set(time,day,flash,boom)
   // The signed pulse shares the exposure pass. A guarded chip should read
   // like the mint shield arc even though it still costs a little health.
   const guarded=b.protected&&b.attackAt===p.injury
   this.hurt=p.hurt*(guarded?-1.54:3.43)
   this.wound=menu?0:p.alive?cap((.34-p.hp/p.max)*2):.25
   this.exposure=.96+.052*day
   this.center.set(Math.round(eye.x*8)/8,Math.round((menu?6:p.y)*8)/8,Math.round(eye.z*8)/8)
   this.sky.setVector3('eye',eye).setVector4('weather',this.weather)
   let lights=this.torches.filter(l=>l.power>1&&(!b.field.broken||!l.fragile))
   const r=d.courier
   if(r&&r.alive)lights.push({x:r.x,y:r.y+2.4,z:r.z,power:42,kind:'torch',phase:2})
   if(boom>.01)lights.push({x:-13,y:5,z:1,power:1450*boom,phase:1,kind:'beacon'})
   const rank=(l:Torch)=>((l.x-eye.x)**2+(l.y-eye.y)**2+(l.z-eye.z)**2)/(l.power**.65)
   lights.sort((a,b)=>rank(a)-rank(b))
   for(let i=0;i<8;i++){
     const l=lights[i]
     this.lamps[i*4]=l.x;this.lamps[i*4+1]=l.y;this.lamps[i*4+2]=l.z
     this.lamps[i*4+3]=l.power*(.93+.053*Math.sin(time*14+l.phase)+.043*Math.cos(time*22+l.phase))*(1-day*.54)
   }
   for(const mat of this.materials)mat.setVector3('eye',eye).setVector4('weather',this.weather)
     .setVector4('skyLight',this.skyLight).setArray4('lamps',this.lamps).setVector3('center',this.center).setTexture('shadowMap',this.shadow)
   for(const mat of [this.castFigure,this.casts])mat.setVector4('weather',this.weather).setVector3('center',this.center)
 }
}
