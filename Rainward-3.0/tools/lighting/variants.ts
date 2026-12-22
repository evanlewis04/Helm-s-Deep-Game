/** Development-only shader variants used in the offline compiler checks. */
import {RenderTargetTexture} from '@babylonjs/core/Materials/Textures/renderTargetTexture'
import {Vector2,Vector3} from '@babylonjs/core/Maths/math.vector'
import {Color4} from '@babylonjs/core/Maths/math.color'
import {Constants} from '@babylonjs/core/Engines/constants'
import {Texture} from '@babylonjs/core/Materials/Textures/texture'
import type {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import type {Light} from '../../src/render/light'
import {artFrag,artVert,stoneFrag,stoneVert} from '../../src/render/shaders'
const opt=new URLSearchParams(location.search)
const variant=opt.get('lightingProof')||'probe'
const plane=opt.get('plane')==='8'?8:0
const parallax=`
 vec2 gx=dFdx(st),gy=dFdy(st);
 vec3 toEye=normalize(eye-pos);
 float distanceToEye=length(eye-pos);
 if(distanceToEye<8.&&surface.w<.01&&surface.z>.1){
   vec2 delta=vec2(dot(toEye,basis[0]),dot(toEye,basis[1]));
   delta*=.0084*(1.-smoothstep(4.,8.,distanceToEye))/max(.24,dot(rawN,toEye));
   // Trace across ten height layers and interpolate the bracketed root.
   vec2 hit=st+.32*delta;
   float layer=.93;
   float oldGap=1.;
   for(int i=0;i<10;i++){
     float h=textureGrad(normalMap,hit,gx,gy).a;
     float gap=layer-h;
     if(gap<=0.){
       hit+=.1*delta*clamp(gap/(gap-oldGap),0.,1.);
       break;
     }
     oldGap=gap;
     layer-=.1;
     hit-=.1*delta;
   }
   uv=hit;
 }
`
export function studyStone(s:string,choice=variant){
 if(choice==='volume')return '#define VOLUME_MIST\n'+s
 if(choice==='soft')return s.replace('if(pool>.12&&along>0.)','if(false)')
 if(choice==='pom')return s.replace('vec2 uv=st;','vec2 uv=st;'+parallax)
 if(choice==='unshadowed')return s.replace('if(j<2&&d<13.&&rawN.y>.35)','if(false)')
 if(choice!=='planar')return s
 return s.replace('uniform vec4 surface;',`uniform vec4 surface;
uniform sampler2D mirrored;
uniform vec2 pixelSize;`).replace('return value;',`
 if(pool>.02&&abs(p.y-${plane}.)<.042){
   vec2 off=ray.xz*.0034;
   vec4 sampleLight=textureLod(mirrored,gl_FragCoord.xy*pixelSize+off,1.33);
   value=mix(value,sampleLight.rgb,pool*sampleLight.a*.96);
 }
 return value;`)
}
export function studyActor(s:string){
 if(variant==='volume')return '#define VOLUME_MIST\n'+s
 if(variant!=='interpolated')return s
 return s.replace('float dyeVariation=mod(statusCode,20.)*.1;','float dyeVariation=mod(status.y,2.);')
   .replace('statusCode>=40.','status.y>=4.').replace('statusCode>=20.','status.y>=2.')
}
let pass:ReflectedWorld|undefined
export function updateStudy(light:Light,broken:boolean){
 if(variant!=='planar')return
 if(!pass)pass=new ReflectedWorld(light)
 pass.update(light,broken)
}
class ReflectedWorld{
 readonly passes=new Map<ShaderMaterial,ShaderMaterial>()
 readonly eye=new Vector3()
 constructor(l:Light){
   const scene=l.scene,engine=scene.getEngine()
   const w=engine.getRenderWidth(true),h=engine.getRenderHeight(true)
   // Render the opaque world on the other side of the wet plane. Every
   // fighter, horse, attached weapon and the fortress use their own
   // animated vertices. Mirrored shaders do not sample the output target.
   const rt=new RenderTargetTexture('Planar study',{width:Math.floor(w/2),height:Math.floor(h/2)},scene,{
     generateMipMaps:true,type:Constants.TEXTURETYPE_HALF_FLOAT,doNotChangeAspectRatio:true,
     samplingMode:Texture.TRILINEAR_SAMPLINGMODE,generateDepthBuffer:true
   })
   rt.wrapU=rt.wrapV=Texture.CLAMP_ADDRESSMODE
   rt.clearColor=new Color4(0,0,0,0)
   rt.gammaSpace=false
   rt.renderList=[]
   const pixel=new Vector2(1/w,1/h)
   for(const m of l.materials){
     const isFigure=m===l.figure
     // Reflect world Y before projection. Keep unreflected positions in
     // the varying so every reflected surface samples the same lighting.
     const vertexSource=(isFigure?artVert:stoneVert).replace('viewProjection*vec4(pos,1.)',
       'viewProjection*vec4(pos.x,'+(plane*2)+'.-pos.y,pos.z,1.)')
     const fragmentSource=(isFigure?artFrag:stoneFrag).replace('void main(){',
       'void main(){if(pos.y<'+plane+'.024)discard;')
     const mirror=m.clone(m.name+' reflection')
     mirror.shaderPath={vertexSource,fragmentSource}
     this.passes.set(m,mirror)
     if(!isFigure)m.setTexture('mirrored',rt).setVector2('pixelSize',pixel)
     for(const mesh of scene.meshes){
       if(mesh.material!==m)continue
       rt.renderList.push(mesh)
       rt.setMaterialForRendering(mesh,mirror)
     }
   }
   scene.customRenderTargets.push(rt)
 }
 update(l:Light,broken:boolean){
   this.eye.set(l.eye.x,plane*2-l.eye.y,l.eye.z)
   for(const [original,m] of this.passes){
     m.setVector3('eye',this.eye).setVector3('center',l.center)
       .setVector4('weather',l.weather).setFloat('broken',broken?1:0)
       .setVector4('skyLight',l.skyLight).setArray4('lamps',l.lamps)
     if(original!==l.figure)m.setArray4('contacts',l.contacts).setVector2('shadowWeights',l.shadowWeights)
   }
 }
}
