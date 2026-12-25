// Keep the WebGL post shaders in the entry so a saved file has no module fetches.
import '@babylonjs/core/Shaders/postprocess.vertex'
import '@babylonjs/core/Shaders/fxaa.vertex'
import '@babylonjs/core/Shaders/fxaa.fragment'
import '@babylonjs/core/Shaders/pass.fragment'
import {wearTile} from './wear'
import {fibreTile} from './fibres'
import {asset} from '../asset'
import {Clearance} from './clearance'
import {bakeLightField,nx,ny,nz} from './irradiance'
import {Scene} from '@babylonjs/core/scene'
import {Vector2,Vector3,Vector4} from '@babylonjs/core/Maths/math.vector'
import {Color4} from '@babylonjs/core/Maths/math.color'
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import {Texture} from '@babylonjs/core/Materials/Textures/texture'
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture'
import {RenderTargetTexture} from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import {Constants} from '@babylonjs/core/Engines/constants'
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder'
import {Mesh} from '@babylonjs/core/Meshes/mesh'
import type {SubMesh} from '@babylonjs/core/Meshes/subMesh'
import type {AbstractMesh} from '@babylonjs/core/Meshes/abstractMesh'
import {RenderingGroup} from '@babylonjs/core/Rendering/renderingGroup'
import {Effect} from '@babylonjs/core/Materials/effect'
import {PostProcess} from '@babylonjs/core/PostProcesses/postProcess'
import {FxaaPostProcess} from '@babylonjs/core/PostProcesses/fxaaPostProcess'
import type {FreeCamera} from '@babylonjs/core/Cameras/freeCamera'
import {Random,cap,mix,smooth,type Options,type Vec} from '../sim/core'
import type {Battle} from '../sim/battle'
import * as S from './shaders'
export type Surface='rampart'|'flagstone'|'iron'|'shale'|'oak'|'earth'|'leaf'
/** Solid things are drawn from near to far, as far as a fixed order can say. What
 * is hidden when its turn comes is never lit, and lighting is the dear part. The
 * player's veil and then the player follow the world that may hide them. The
 * fallen come last: one lying across his boots is no reason to show the veil. */
export const Turn={mass:-1,near:0,mid:1,stone:2,ranks:3,ground:4,hills:5,sky:6,veil:7,player:8,fallen:9} as const
export interface Torch extends Vec {power:number;phase:number;kind:'torch'|'ember'|'beacon'|'window'|'candle';fragile?:boolean}
const params:Record<Surface,number[]>={
  // Slope, relief depth in tile widths, pooled water, metal.
  rampart:[.98,.0125,.21,0],flagstone:[.92,.0085,.95,0],iron:[.75,.003,0,.78],
  shale:[1.02,.010,.06,0],oak:[.95,.0045,.09,0],earth:[.98,.0085,.68,0],leaf:[0,0,0,0]
}
// Repeats of the shared close-up sheet inside one tile of each material.
const span:Record<Surface,string>={rampart:'4.3',flagstone:'4.1',iron:'2.1',shale:'7.7',oak:'1.3',earth:'5.9',leaf:'1.'}
export function cloudField(){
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
 // R is the periodic cloud/moisture field. Pack the raindrop start
 // times and signed offsets into the remaining channels of the same map.
 for(let j=0;j<n;j+=32)for(let i=0;i<n;i+=32){
   const u=i+16+r.range(-3.2,3.2),v=j+16+r.range(-3.2,3.2)
   const phase=r.int(255),scale=r.range(8.7,12.5)
   for(let y=j;y<j+32;y++)for(let x=i;x<i+32;x++){
     const k=y*n+x
     tex[k*4]=Math.floor(cap((arr[k]-.513)*1.47+.426)*255)
     tex[k*4+1]=phase
     tex[k*4+2]=Math.round(255*cap(.5+(x-u)*.5/scale))
     tex[k*4+3]=Math.round(255*cap(.5+(y-v)*.5/scale))
   }
 }
 return tex
}
export class Light {
 readonly clearance=new Clearance()
 readonly materials:ShaderMaterial[]=[]
 readonly surfaces=new Map<string,ShaderMaterial>()
 readonly assets=new Map<string,Texture>()
 readonly torches:Torch[]=[]
 readonly weather=new Vector4(0,0,0,0)
 readonly skyLight=new Vector4()
 readonly lamps=Array<number>(32).fill(0)
 readonly reach=Array<number>(8).fill(0)
 readonly tones=Array<number>(24).fill(0)
 readonly shadowWeights=new Vector2()
 readonly contacts=Array<number>(32).fill(0)
 private readonly scores=new Float32Array(9)
 private readonly nearest:Torch[]=[]
 private readonly blockerCosts=new Float32Array(9)
 private field?:RawTexture
 private readonly defines:string[]
 readonly center=new Vector3()
 readonly sky:ShaderMaterial
 readonly shadow:RenderTargetTexture
 readonly casts:ShaderMaterial
 readonly castFigure:ShaderMaterial
 readonly mass:ShaderMaterial
 /** Soldiers, with and without the dither they fade in. Only a material that
  * can throw a pixel away has to light it before its depth is known. */
 readonly figure:ShaderMaterial;readonly whole:ShaderMaterial
 /** One mesh for each soldiers' material, for the readiness probe. */
 readonly fitted:[ShaderMaterial,Mesh][]=[]
 readonly veil:ShaderMaterial
 /** A mesh that wears the veil, for the readiness probe. */
 veiled?:Mesh
 private readonly turns=new Map<AbstractMesh,number>()
 readonly grade:PostProcess
 readonly glow:PostProcess[]=[]
 turf?:Mesh
 readonly cloud:RawTexture
 eye=new Vector3();hurt=0;wound=0;exposure=1.14;flare=0;lastThunder=-100
 constructor(public scene:Scene,camera:FreeCamera,public options:Options){
   const q=options.preset
   this.defines=[]
   if(q==='high')this.defines.push('#define VOLUME_MIST')
   if(q==='high')this.defines.push('#define DEEP_RELIEF')
   if(q!=='low')this.defines.push('#define RAIN_RINGS','#define CLOSE_DETAIL')
   if(!scene.getEngine().getCaps().supportSRGBBuffers)this.defines.push('#define MANUAL_SRGB')
   const res=q==='low'?512:q==='high'?2048:1536
   this.skyLight.w=1/res
   const c=this.cloud=RawTexture.CreateRGBATexture(cloudField(),512,512,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE)
   c.gammaSpace=false
   c.wrapU=c.wrapV=Texture.WRAP_ADDRESSMODE
   const sky=CreateBox('Overcast',{size:480},scene)
   this.order(sky,Turn.sky)
   sky.infiniteDistance=false;sky.alwaysSelectAsActiveMesh=true;sky.isPickable=false
   this.sky=new ShaderMaterial('Cloud vault',scene,{vertexSource:S.skyVert,fragmentSource:S.skyFrag},{attributes:['position'],uniforms:['viewProjection','eye','weather','skyLight'],samplers:['clouds']})
   sky.material=this.sky;this.sky.backFaceCulling=false;this.sky.disableDepthWrite=true
   this.sky.setTexture('clouds',c)
   // Store two base-255 digits in R/G for a uniform ~2.25 mm depth
   // increment instead of ~7 cm at mid-depth with single-channel half float.
   this.shadow=new RenderTargetTexture('Sun shadow',res,scene,{generateMipMaps:false,doNotChangeAspectRatio:true,type:Constants.TEXTURETYPE_UNSIGNED_BYTE,samplingMode:Texture.NEAREST_SAMPLINGMODE,generateDepthBuffer:true})
   this.shadow.gammaSpace=false
   this.shadow.wrapU=this.shadow.wrapV=Texture.CLAMP_ADDRESSMODE
   this.shadow.clearColor=new Color4(1,1,1,1)
   this.shadow.renderList=[];scene.customRenderTargets.push(this.shadow)
   this.casts=new ShaderMaterial('Cast stone',scene,{vertexSource:S.castSolid,fragmentSource:S.castFrag},{attributes:['position'],uniforms:['world','skyLight','center']})
   this.casts.backFaceCulling=false
   // Depth alone, and a hair behind the true face, so that the face itself
   // always passes and only what lies behind it is spared.
   this.mass=new ShaderMaterial('Mass',scene,{vertexSource:S.massVert,fragmentSource:S.massFrag},{attributes:['position'],uniforms:['world','viewProjection']})
   this.mass.backFaceCulling=false;this.mass.disableColorWrite=true
   this.mass.zOffset=.25;this.mass.zOffsetUnits=8
   this.castFigure=this.fig(true)
   this.figure=this.fig(false,'#define FADES');this.whole=this.fig(false)
   const men=[this.figure,this.whole]
   for(const m of men)m.setTexture('albedo',this.tex('iron')).setTexture('normalMap',this.tex('iron-n'))
   if(q!=='low'){
     const wear=RawTexture.CreateRGBATexture(wearTile(),512,512,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE)
     wear.gammaSpace=false;wear.wrapU=wear.wrapV=Texture.WRAP_ADDRESSMODE
     for(const m of men)m.setTexture('wear',wear)
     const fibre=RawTexture.CreateRGBATexture(fibreTile(),512,512,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE)
     fibre.gammaSpace=false;fibre.wrapU=fibre.wrapV=Texture.WRAP_ADDRESSMODE
     for(const m of men)m.setTexture('fibre',fibre)
   }
   this.materials.push(...men)
   // Passes only behind what is already drawn, and leaves no depth of its own.
   this.veil=new ShaderMaterial('Hidden player',scene,{vertexSource:S.veilVert,fragmentSource:S.veilFrag},{
     attributes:['position','normal','part','tint'],uniforms:['viewProjection','weather','eye','palette','veil'],samplers:['jointsTex']
   })
   this.veil.depthFunction=Constants.GREATER;this.veil.disableDepthWrite=true;this.veil.setFloat('veil',0)
   // Limbs overlap within the figure. The brightest layer wins at each pixel
   // instead of adding up, so the veil stays one even shape. It is sorted with
   // the solid meshes, where nobody else sets or clears a blend. Bind and
   // unbind always come in pairs, a skipped draw reaches neither.
   const engine=scene.getEngine()
   this.veil.onBindObservable.add(()=>engine.setAlphaMode(Constants.ALPHA_MAX,true))
   this.veil.onUnBindObservable.add(()=>engine.setAlphaMode(Constants.ALPHA_DISABLE,true))
   // The picture is the same in any order, but whatever is hidden when its
   // turn comes is never lit. So those who stand nearest go first, then the
   // fortress, the open ground, the cliffs round it all and the sky.
   const turn=(s:SubMesh)=>this.turns.get(s.getMesh())??Turn.stone
   scene.setRenderingOrder(0,(a,b)=>turn(a)-turn(b)||RenderingGroup.PainterSortCompare(a,b))
   Effect.ShadersStore['rainwardGradePixelShader']=S.gradeFrag
   Effect.ShadersStore['rainwardBrightPixelShader']=S.brightFrag
   Effect.ShadersStore['rainwardSoftPixelShader']=S.softFrag
   // Each pass owns the image it reads. The first therefore holds the world.
   const pass=(name:string,shader:string,size:number,dx:number,dy:number)=>{
     const p=new PostProcess(name,shader,['pixel'],null,size,camera,Texture.BILINEAR_SAMPLINGMODE,scene.getEngine(),false,null,Constants.TEXTURETYPE_HALF_FLOAT)
     p.onApply=fx=>{fx.setFloat2('pixel',dx/p.width,dy/p.height)}
     this.glow.push(p)
   }
   pass('Bright light','rainwardBright',1,1,1);pass('Reduce light','rainwardSoft',.25,.6,.6)
   pass('Soften across','rainwardSoft',.125,1.5,0);pass('Soften down','rainwardSoft',.125,0,1.5)
   this.grade=new PostProcess('Storm exposure','rainwardGrade',['grade'],['world','glint'],.125,camera,Texture.BILINEAR_SAMPLINGMODE,scene.getEngine(),false,null,Constants.TEXTURETYPE_HALF_FLOAT)
   this.grade.onApply=fx=>{
     fx.setFloat4('grade',this.exposure,this.hurt,this.wound,smooth((this.weather.y-.2)/.55))
     fx.setTextureFromPostProcess('world',this.glow[0]);fx.setTextureFromPostProcess('glint',this.glow[1])
   }
   if(options.aa==='msaa')this.glow[0].samples=4
   if(options.aa==='fxaa')new FxaaPostProcess('Final edge filter',1,camera)
 }
 private fig(shadow:boolean,...kind:string[]){
   const m=new ShaderMaterial(shadow?'Cast soldiers':'Coat of mail'+kind.join('').replace(/#define/g,''),this.scene,{vertexSource:shadow?S.castMan:S.artVert,fragmentSource:shadow?S.castFrag:S.artFrag},{
     attributes:['position','normal','part','tint'],uniforms:['viewProjection','weather','skyLight','center','eye','lamps','tones','reach','palette','broken','press'],
     samplers:shadow?['jointsTex']:['jointsTex','albedo','normalMap','shadowMap','lightField','clouds','wear','fibre'],defines:[...this.defines,...kind]
   })
   // The loft builder emits LH winding. Leave thin panels double-sided in
   // the shadow map, and avoid shading the inside of each overlapping rank.
   m.backFaceCulling=!shadow
   return m
 }
 bones(tex:RawTexture,width:number,height:number){
   for(const mat of [this.figure,this.whole,this.castFigure,this.veil])mat.setTexture('jointsTex',tex).setVector2('palette',new Vector2(1/width,1/height))
 }
 private readonly plots:{mesh:Mesh;x:number;y:number;z:number;w:number;h:number;d:number}[]=[]
 /** Note where a still caster stands, so that the shadow map can leave it out. */
 plot(mesh:Mesh,p:ArrayLike<number>){
   const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
   for(let i=0;i<p.length;i++){lo[i%3]=Math.min(lo[i%3],p[i]);hi[i%3]=Math.max(hi[i%3],p[i])}
   this.plots.push({mesh,x:(lo[0]+hi[0])/2,y:(lo[1]+hi[1])/2,z:(lo[2]+hi[2])/2,w:(hi[0]-lo[0])/2,h:(hi[1]-lo[1])/2,d:(hi[2]-lo[2])/2})
 }
 private readonly sides=new Float64Array(16)
 private light0=new Float64Array(5)
 /** Set the picture that shadows are wanted for. Call it after update(). */
 aim(dir:Vector3,fov:number,aspect:number){
   const s=Math.sqrt(Math.max(1e-6,1-dir.y*dir.y)),rx=dir.z/s,rz=-dir.x/s
   const ux=-dir.y*dir.x/s,uy=s,uz=-dir.y*dir.z/s
   const h=Math.tan(fov/2),w=h*aspect,a=this.sides,p=1/Math.hypot(1,w),q=1/Math.hypot(1,h),e=this.eye
   for(let k=0;k<4;k++){
     const m=k&1?-1:1,o=k*4
     if(k<2){a[o]=(dir.x*w+m*rx)*p;a[o+1]=dir.y*w*p;a[o+2]=(dir.z*w+m*rz)*p}
     else{a[o]=(dir.x*h+m*ux)*q;a[o+1]=(dir.y*h+m*uy)*q;a[o+2]=(dir.z*h+m*uz)*q}
     a[o+3]=-(a[o]*e.x+a[o+1]*e.y+a[o+2]*e.z)
   }
   const {x,y,z}=this.skyLight,l=Math.hypot(x,z),b=this.light0
   b[0]=z/l;b[1]=-x/l;b[2]=-y*x/l;b[3]=l;b[4]=-y*z/l
   for(const o of this.plots)o.mesh.isVisible=this.shades(o.x,o.y,o.z,o.w,o.h,o.d)
 }
 /** Can the shadow of a box fall anywhere in the picture? The box is swept
  * down the light to the lowest ground there is. A side of the view that has
  * the whole sweep behind it settles it, and so does the edge of the map. */
 shades(x:number,y:number,z:number,w:number,h:number,d:number){
   const c=this.center,b=this.light0,n=this.skyLight,{abs,max}=Math,dx=x-c.x,dy=y-c.y,dz=z-c.z
   if(abs(b[0]*dx+b[1]*dz)>34.2+abs(b[0])*w+abs(b[1])*d)return false
   if(abs(b[2]*dx+b[3]*dy+b[4]*dz)>34.2+abs(b[2])*w+b[3]*h+abs(b[4])*d)return false
   const far=max(0,y+h+11)/max(.05,n.y),a=this.sides
   for(let o=0;o<16;o+=4){
     const fall=-(a[o]*n.x+a[o+1]*n.y+a[o+2]*n.z)*far
     if(a[o]*x+a[o+1]*y+a[o+2]*z+a[o+3]+abs(a[o])*w+abs(a[o+1])*h+abs(a[o+2])*d+max(0,fall)<-.4)return false
   }
   return true
 }
 cast(mesh:Mesh,figure=false){
   this.shadow.renderList!.push(mesh)
   this.shadow.setMaterialForRendering(mesh,figure?this.castFigure:this.casts)
 }
 /** Lay down the depth of a wall before anything is lit. The shape follows the
  * wall: it is its child and shares its buffers. */
 bulk(mesh:Mesh){
   const m=new Mesh(mesh.name+' / mass',this.scene)
   mesh.geometry!.applyToMesh(m)
   m.parent=mesh;m.material=this.mass;m.isPickable=false
   this.order(m,Turn.mass)
 }
 /** The place of a solid mesh in the drawing order, see Turn. */
 order(mesh:AbstractMesh,turn:number){this.turns.set(mesh,turn)}
 /** A mesh is about to go: it has no turn and casts nothing. */
 forget(mesh:Mesh){
   const list=this.shadow.renderList!,i=list.indexOf(mesh)
   if(i>=0)list.splice(i,1)
   this.turns.delete(mesh)
 }
 torch(x:number,y:number,z:number,power=22,kind:Torch['kind']='torch',fragile=false){
   this.torches.push({x,y,z,power,phase:x*23+z*.65,kind,fragile})
 }
 tex(name:string){
   let t=this.assets.get(name)
   if(t)return t
   // Color is authored in sRGB, roughness in alpha remains linear.
   // Packed slope/AO/height maps must never pass through the sRGB transform.
   const srgb=!name.endsWith('-n')
   t=new Texture(asset('/maps/'+name+'.webp'),this.scene,{noMipmap:false,invertY:false,
     samplingMode:Texture.TRILINEAR_SAMPLINGMODE,gammaSpace:srgb,useSRGBBuffer:srgb})
   t.anisotropicFilteringLevel=this.options.preset==='low'?2:this.options.preset==='balanced'&&!srgb?4:8
   this.assets.set(name,t);return t
 }
 /** `fade` is for what thins out before the lens: the ladders and the horn. */
 mat(type:Surface,fade=false){
   const key=type+(fade?' / fading':''),leaf=type==='leaf'
   let m=this.surfaces.get(key)
   if(m)return m
   m=new ShaderMaterial(key,this.scene,{vertexSource:S.stoneVert,fragmentSource:leaf?S.leafFrag:S.stoneFrag},{
     attributes:['position','normal','uv','tint'],uniforms:['world','viewProjection','weather','skyLight','eye','center','lamps','tones','reach','surface','broken','contacts','shadowWeights'],
     samplers:leaf?['clouds']:['albedo','normalMap','grit','shadowMap','lightField','clouds'],
     defines:[...this.defines,...(fade?['#define FADE']:[]),'#define SPAN '+span[type],...(type==='earth'?['#define EARTH']:type==='shale'?['#define SHALE']:
       type==='rampart'||type==='flagstone'?['#define MASONRY']:[])]
   })
   if(this.options.preset!=='low'&&!leaf)m.setTexture('grit',this.tex('grit-n'))
   if(!leaf)m.setTexture('albedo',this.tex(type)).setTexture('normalMap',this.tex(type+'-n'))
   m.setVector4('surface',Vector4.FromArray(params[type]))
   m.backFaceCulling=false
   this.surfaces.set(key,m);this.materials.push(m)
   return m
 }
 // Texture readiness alone does not mean the compiled surface is drawable.
 // Check each specialised effect, including batches outside the first camera.
 // Probe all of them each frame so async compilation can run in parallel.
 prepared(){
   let complete=true
   for(const image of this.assets.values())if(!image.isReady())complete=false
   for(const material of this.surfaces.values())if(!material.isReady())complete=false
   if(!this.sky.isReady()||this.mass&&!this.mass.isReady())complete=false
   for(const [m,mesh] of this.fitted??[]){
     // Nobody wears it yet, and Babylon has another program for nobody. Ask
     // for the one that draws men.
     const n=mesh.forcedInstanceCount
     mesh.forcedInstanceCount=1
     if(!m.isReady(mesh,true,mesh.subMeshes[0]))complete=false
     mesh.forcedInstanceCount=n
   }
   if(this.veiled&&!this.veil.isReady(this.veiled,true,this.veiled.subMeshes[0]))complete=false
   for(const p of this.glow??[])if(!p.isReady())complete=false
   // Nobody need wear a material yet for it to be ready.
   const dressed=this.fitted?.length||this.figure.getEffect()?.isReady()
   return complete&&!!dressed&&this.grade.isReady()
 }
 private snapShadow(x:number,y:number,z:number,day:number){
   // A fixed-size orthographic frustum must step in *light-space*
   // texels. World-space rounding still lets diagonal edges crawl.
   const d=smooth((day-.14)/.70)
   // The moon and the eastern light follow the reflected field. Lift
   // the sun above the relief column as the riders cross the skyline.
   const sx=mix(.324,.158,d),sy=mix(.321,.339,d)+.084*smooth((day-.715)/.285),sz=mix(.897,1,d)
   const mag=Math.hypot(sx,sy,sz),h=Math.hypot(sx,sz)
   const nx=sx/mag,ny=sy/mag,nz=sz/mag
   this.skyLight.set(nx,ny,nz,this.skyLight.w)
   const ax=sz/h,az=-sx/h
   const bx=ny*az,by=nz*ax-nx*az,bz=-ny*ax
   const texel=68*this.skyLight.w
   const da=ax*x+az*z,db=bx*x+by*y+bz*z
   const a=Math.round(da/texel)*texel-da,b=Math.round(db/texel)*texel-db
   this.center.set(x+a*ax+b*bx,y+b*by,z+a*az+b*bz)
 }
 /** What the hour alone decides: moon or sun, mist, bounce, sky, and the two
  * axes of the shadow map. The shaders read these where they worked them out. */
 private shade(day:number,flash:number){
   const t=this.tones,n=this.skyLight,h=Math.hypot(n.x,n.z)*34,m=smooth((day-.16)/.66)
   const put=(k:number,x:number,y:number,z:number)=>{t[k]=x;t[k+1]=y;t[k+2]=z}
   put(0,mix(.371,1.5,m),mix(.718,.86,m),mix(1.087,.37,m))
   put(4,mix(.032,.158,day),mix(.077,.192,day),mix(.119,.258,day))
   put(8,mix(.101,.214,day),mix(.123,.186,day),mix(.147,.149,day))
   put(12,mix(.182,.47,day)+.73*flash,mix(.321,.68,day)+.86*flash,mix(.453,.98,day)+flash)
   put(16,n.z/h,0,-n.x/h)
   put(20,-n.y*n.x/h,(n.z*n.z+n.x*n.x)/h,-n.y*n.z/h)
 }
 /** The middle of the scene on show. Lamps and shadows gather there instead of round the player. */
 stage:Vec|null=null
 private pickLights(b:Battle,time:number,day:number,menu:boolean){
   const p=this.stage??b.player,eye=this.eye
   const x=mix(eye.x,p.x,menu?0:.70),y=mix(eye.y,p.y+1.2,menu?0:.70),z=mix(eye.z,p.z,menu?0:.70)
   const cost=this.scores,chosen=this.nearest
   cost.fill(Infinity);chosen.length=0
   const consider=(l:Torch)=>{
     if(l.power<=1||b.field.broken&&l.fragile)return
     const dx=l.x-x,dy=l.y-y,dz=l.z-z
     const rank=(dx*dx+dy*dy+dz*dz)/(l.power**.65)
     if(rank>=cost[8])return
     let k=8
     while(k>0&&cost[k-1]>rank){cost[k]=cost[k-1];chosen[k]=chosen[k-1];k--}
     cost[k]=rank;chosen[k]=l
   }
   for(const l of this.torches)consider(l)
   const r=b.d.courier
   if(r?.alive)consider({x:r.x,y:r.y+2.4,z:r.z,power:42,kind:'torch',phase:2})
   const d=b.d,age=time-d.blownAt
   if(d.runnerLive&&d.ignition>=0&&!d.held){
     const heat=1-smooth((d.timeToBlast-.3)/4.2)
     consider({x:13,y:1.47+heat*.68,z:4.27,power:32+107*heat,phase:2,kind:'torch'})
     if(heat>.18)consider({x:13,y:1+heat,z:-5.5,power:54*heat,phase:1,kind:'torch'})
   }else if(this.flare>.006){
     const front=eye.z>-.65
     consider({x:13,y:2.471+age*3.2,z:front?4.28:-6.46,power:1210*this.flare,phase:1,kind:'beacon'})
     consider({x:13,y:3.044+age*1.9,z:front?-3.75:2.53,power:826*this.flare,phase:2,kind:'beacon'})
   }else if(b.field.broken&&age<4.4){
     for(const s of [-1,1])consider({x:13+s*3.611,y:.79,z:s*2.78,power:27*cap((4.4-age)/3.6),phase:s,kind:'torch'})
   }
   const fadeShadow=(i:number)=>chosen[i]?smooth((1-cost[i]/(cost[2]+.0001))*5):0
   this.shadowWeights.set(fadeShadow(0),fadeShadow(1))
   for(let i=0;i<8;i++){
     const l=chosen[i]
     if(!l){this.lamps[i*4+3]=0;continue}
     // When the eighth and ninth lamps trade ranks neither has any
     // direct contribution. The cached diffuse pool remains in place.
     const fade=smooth((1-cost[i]/(cost[8]+.0001))*3.5)
     this.lamps[i*4]=l.x;this.lamps[i*4+1]=l.y;this.lamps[i*4+2]=l.z
     this.lamps[i*4+3]=l.power*fade*(.95+.049*Math.sin(time*14+l.phase)+.038*Math.cos(time*22+l.phase))*(1-day*.54)
   }
   // Capsule proxies for the two closest lanterns. Fixed upper bound,
   // no extra geometry pass, and no swapping in dead or climbing units.
   const c=this.contacts,dist=this.blockerCosts
   const alpha=menu?1:cap(30*(time-b.time))
   dist.fill(64);c.fill(0)
   for(const u of b.units){
     if(!u.alive||u.link||u.flight)continue
     const ux=mix(u.px,u.x,alpha),uy=mix(u.py,u.y,alpha),uz=mix(u.pz,u.z,alpha)
     const d=(ux-x)**2+(uy+1-y)**2+(uz-z)**2
     if(d>=dist[8])continue
     let k=8
     while(k>0&&dist[k-1]>d){
       dist[k]=dist[k-1]
       if(k<8)for(let j=0;j<4;j++)c[k*4+j]=c[(k-1)*4+j]
       k--
     }
     dist[k]=d
     if(k<8){c[k*4]=ux;c[k*4+1]=uy;c[k*4+2]=uz;c[k*4+3]=u.mounted?.53:.314}
   }
   for(let i=0;i<8;i++)c[i*4+3]*=smooth((dist[8]-dist[i])/Math.max(.75,dist[8]*.31))
 }
 /** The box round every place within ten metres of a burning lamp. */
 private enclose(){
   const l=this.lamps,r=this.reach
   for(let a=0;a<3;a++){
     let lo=Infinity,hi=-Infinity
     for(let i=0;i<32;i+=4)if(l[i+3]>.001){lo=Math.min(lo,l[i+a]);hi=Math.max(hi,l[i+a])}
     r[a]=lo<=hi?(lo+hi)/2:0;r[a+4]=lo<=hi?(hi-lo)/2+10.01:-1
   }
 }
 update(b:Battle,eye:Vector3,time:number,menu=false){
   this.eye=eye
   if(!this.field){
     this.field=RawTexture.CreateRGBATexture(bakeLightField(this.clearance,this.torches),nx,nz*ny,this.scene,false,false,Texture.BILINEAR_SAMPLINGMODE)
     this.field.gammaSpace=false
     this.field.wrapU=this.field.wrapV=Texture.CLAMP_ADDRESSMODE
     for(const mat of this.materials)mat.setTexture('lightField',this.field).setTexture('clouds',this.cloud)
   }
   const p=b.player,d=b.d
   const day=menu?.045:d.dawn
   for(let i=b.effects.length-1;i>=0;i--)if(b.effects[i].kind==='thunder'){this.lastThunder=b.effects[i].t;break}
   const t=b.time-this.lastThunder,flash=(t>=0&&t<.47?(.37+.63*Math.max(0,Math.cos(t*41)))*Math.exp(-4*t):0)
   const age=Math.max(0,time-1/30-d.blownAt)
   const boom=age>1.94?0:Math.exp(-3.83*age)+.234*Math.exp(-45*(age-.34)**2)
   this.flare=boom
   this.weather.set(time,day,flash,boom)
   // The signed pulse shares the exposure pass. A guarded chip should read
   // like the mint shield arc even though it still costs a little health.
   const guarded=b.protected&&b.attackAt===p.injury
   this.hurt=this.stage?0:p.hurt*(guarded?-1.54:3.43)
   this.wound=menu||this.stage?0:p.alive?cap((.34-p.hp/p.max)*2):.25
   this.exposure=1.078+.07*day-.026*boom
   const s=this.stage
   if(s)this.snapShadow(mix(eye.x,s.x,.5),s.y,mix(eye.z,s.z,.5),day)
   else this.snapShadow(eye.x,menu?6:p.y,eye.z,day)
   this.shade(day,flash)
   this.sky.setVector3('eye',eye).setVector4('weather',this.weather).setVector4('skyLight',this.skyLight)
   this.pickLights(b,time,day,menu);this.enclose()
   this.turf?.setEnabled(eye.z>-19&&eye.z<118)
   for(const mat of this.materials){
     mat.setVector3('eye',eye).setVector4('weather',this.weather).setFloat('broken',b.field.broken?1:0)
       .setVector4('skyLight',this.skyLight).setArray4('lamps',this.lamps).setArray4('tones',this.tones).setArray4('reach',this.reach).setVector3('center',this.center).setTexture('shadowMap',this.shadow)
     if(mat!==this.figure&&mat!==this.whole)mat.setArray4('contacts',this.contacts).setVector2('shadowWeights',this.shadowWeights)
   }
   this.veil.setVector3('eye',eye).setVector4('weather',this.weather)
   for(const mat of [this.castFigure,this.casts])mat.setVector4('skyLight',this.skyLight).setVector3('center',this.center)
 }
}
