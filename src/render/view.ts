import {Engine} from '@babylonjs/core/Engines/engine'
import type {WebGPUEngine} from '@babylonjs/core/Engines/webgpuEngine'
import {Scene} from '@babylonjs/core/scene'
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera'
import {Color4} from '@babylonjs/core/Maths/math.color'
import {Vector3} from '@babylonjs/core/Maths/math.vector'
import {SceneInstrumentation} from '@babylonjs/core/Instrumentation/sceneInstrumentation'
import {Light} from './light'
import {Company} from './company'
import {Fortress} from './fortress'
import {Weather} from './weather'
import type {Battle} from '../sim/battle'
import {cap,mix,turn,smooth as smoothCam,type Options,type Vec} from '../sim/core'
import {obstruction} from '../sim/field'

export async function createView(canvas:HTMLCanvasElement,options:Options){
 let engine:Engine|WebGPUEngine|undefined
 if(options.renderer==='webgpu'){
   try{
     const {WebGPUEngine}=await import('@babylonjs/core/Engines/webgpuEngine')
     if(await WebGPUEngine.IsSupportedAsync){
       const gpu=new WebGPUEngine(canvas,{antialias:false,powerPreference:'high-performance',adaptToDeviceRatio:false,
         glslangOptions:{jsPath:'/gpu/glslang.js',wasmPath:'/gpu/glslang.wasm'},
         twgslOptions:{jsPath:'/gpu/twgsl.js',wasmPath:'/gpu/twgsl.wasm'}})
       await gpu.initAsync()
       engine=gpu
     }
   }catch(e){console.warn('WebGPU unavailable, starting WebGL 2',e)}
 }
 if(!engine)engine=new Engine(canvas,false,{powerPreference:'high-performance',preserveDrawingBuffer:false,stencil:false,antialias:false,adaptToDeviceRatio:false,audioEngine:false},false)
 return new View(engine,canvas,options)
}
export class View {
 scene:Scene;camera:FreeCamera;light:Light;fort:Fortress;army:Company;weather:Weather;instrument:SceneInstrumentation
 eye=new Vector3();dir=new Vector3();focus=new Vector3();right=new Vector3();up=new Vector3()
 followY=0;zoom=0;crowdBlend=0;shoulder=.58;camDist=4.35;respawned=-1;clock=0;scale=1
 width=1;height=1;aspect=1;drawCalls=0;triangles=0;backend:string;adapter:string
 constructor(public engine:Engine|WebGPUEngine,public canvas:HTMLCanvasElement,public opts:Options){
   this.backend=engine.isWebGPU?'WebGPU':'WebGL '+(engine as Engine).webGLVersion
   this.adapter=engine.isWebGPU?((engine as any)._adapterInfo?.description||(engine as any)._adapterInfo?.vendor||'WebGPU adapter'):(engine as Engine).getGlInfo().renderer
   engine.enableOfflineSupport=false
   const scene=this.scene=new Scene(engine)
   scene.skipPointerMovePicking=true;scene.skipPointerDownPicking=true;scene.skipPointerUpPicking=true;scene.autoClear=true
   scene.clearColor=new Color4(.061,.115,.15,1)
   scene.collisionsEnabled=false;scene.lightsEnabled=false;scene.fogEnabled=false;scene.constantlyUpdateMeshUnderPointer=false
   const cam=this.camera=new FreeCamera('Shoulder',new Vector3(0,11,-5),scene)
   cam.minZ=.067;cam.maxZ=490;cam.fov=1.06;cam.inputs.clear()
   scene.activeCamera=cam
   this.resize()
   this.light=new Light(scene,cam,opts)
   this.fort=new Fortress(this.light)
   this.army=new Company(this.light)
   this.weather=new Weather(this.light,this.fort,this.army)
   this.instrument=new SceneInstrumentation(scene)
 }
 resize(){
   this.width=Math.max(16,Math.floor(this.canvas.clientWidth));this.height=Math.max(16,Math.floor(this.canvas.clientHeight));this.aspect=this.width/this.height
   const max=this.opts.preset==='low'?1280*720:this.opts.preset==='high'?3840*2160:1920*1080
   this.scale=Math.min(1,Math.sqrt(max/(this.width*this.height)))
   this.engine.setSize(Math.round(this.width*this.scale),Math.round(this.height*this.scale),true)
 }
 private follow(b:Battle,dt:number,a:number,aim:boolean,menu:boolean){
   const p=b.player,c=this.camera
   const snap=this.respawned!==b.respawned
   this.respawned=b.respawned
   const factor=snap?1:1-Math.exp(-dt*13)
   this.zoom=mix(this.zoom,b.aiming&&aim?1:0,factor)
   let near=0
   for(const u of b.units)if(!u.player&&u.alive&&Math.abs(u.y-p.y)<2&&(u.x-p.x)**2+(u.z-p.z)**2<27)near++
   const crowdTarget=b.aiming||p.link||p.flight||menu?0:cap((near-3)/11)
   this.crowdBlend=mix(this.crowdBlend,crowdTarget,snap?1:1-Math.exp(-dt*4))
   // Give the far ridge headroom without freezing gameplay. Camera input
   // cancels the glance immediately and returns full shoulder aiming.
   const ridgeView=!menu&&b.phase==='dawn'&&!b.d.freeLook&&p.alive&&p.z>22&&p.z<67?
     smoothCam((5.26-b.d.elapsed)/1.95)*smoothCam(b.d.elapsed/.84):0
   const ridgeYaw=Math.atan2(12-p.x,94-p.z)
   const angle=b.faceYaw+turn(b.faceYaw,ridgeYaw)*ridgeView
   const pitch=mix(b.facePitch+this.crowdBlend*.115*cap(1-b.facePitch),-.125,ridgeView)
   const sy=Math.sin(angle),cy=Math.cos(angle),sp=Math.sin(pitch),cp=Math.cos(pitch)
   this.dir.set(sy*cp,-sp,cy*cp);this.right.set(cy,0,-sy)
   this.up.set(sy*sp,cp,cy*sp)
   const x=mix(p.px,p.x,a),y=mix(p.py,p.y,a),z=mix(p.pz,p.z,a)
   const h=y+(p.mounted?2.42:1.47)+(p.alive?0:.51)+this.crowdBlend*.24+ridgeView*1.94
   this.followY=Math.abs(h-this.followY)>3?h:mix(this.followY,h,factor)
   if(p.link)this.followY=Math.max(this.followY,h-.18)
   let off=mix(.64,.57,this.zoom)*(p.link?.45:1)
   const blocks=this.light.clearance
   if(obstruction(x+off*cy,z-off*sy,b.field.broken,b.field.open)>this.followY-.32||
     blocks.blocked(x+off*cy,this.followY,z-off*sy,b.field.broken))off=0
   this.focus.set(x+off*cy,this.followY,z-off*sy)
   const intersects=(x:number,y:number,z:number)=>obstruction(x,z,b.field.broken,b.field.open)>y-.245||blocks.blocked(x,y,z,b.field.broken)
   // A collision ray needs a clear origin. In particular, a side offset
   // on a stair or the step down from a wall can put the pivot in the coping.
   if(!menu&&intersects(this.focus.x,this.focus.y,this.focus.z)){
     let found=false
     for(let k=1;k<=4&&!found;k++){
       const lift=.385*k
       if(!intersects(x,this.followY+lift,z)){
         this.focus.set(x,this.followY+lift,z);break
       }
       for(let j=0;j<8;j++){
         const xx=x+Math.sin(angle+j*Math.PI*.25)*lift
         const zz=z+Math.cos(angle+j*Math.PI*.25)*lift
         if(intersects(xx,this.followY+.13,zz))continue
         this.focus.set(xx,this.followY+.13,zz);found=true;break
       }
     }
   }
   let back=p.mounted?5.76:p.link?4.78:4.11
   if(b.aiming)back=mix(3.62,2.64,this.zoom)
   if(!p.alive)back+=1.8
   back+=this.crowdBlend*.67+ridgeView*2.78
   c.fov=mix(p.mounted?1.117:1.059,.712,this.zoom)
   for(let t=.24;t<back;t+=.13){
     const xx=this.focus.x-this.dir.x*t,zz=this.focus.z-this.dir.z*t,yy=this.focus.y-this.dir.y*t
     if(intersects(xx,yy,zz)){
       back=Math.max(.17,t-.27);break
     }
   }
   this.camDist=back<this.camDist?back:mix(this.camDist,back,factor*.75)
   this.army.playerCoverage=menu?1:smoothCam((this.camDist-.55)/1.36)
   this.eye.copyFrom(this.focus).subtractInPlace(this.dir.scale(this.camDist))
   const k=this.opts.shake*.12*b.impact
   this.eye.x+=k*Math.sin(77*b.time);this.eye.y+=k*Math.sin(129*b.time)
   if(!menu&&intersects(this.eye.x,this.eye.y,this.eye.z)){
     this.eye.copyFrom(this.focus);this.army.playerCoverage=0;this.camDist=.12
   }
   if(menu){
     const t=this.clock*.044
     this.eye.set(-31+Math.sin(t)*1.1,10.21+Math.sin(t*2)*.09,-3.31)
     this.focus.set(5,9.7+Math.sin(t)*.71,5.39+Math.cos(t)*2)
     this.focus.subtractToRef(this.eye,this.dir);this.dir.normalize();c.fov=.974
     this.right.set(this.dir.z,0,-this.dir.x).normalize()
     Vector3.CrossToRef(this.dir,this.right,this.up)
   }
   c.position.copyFrom(this.eye)
   c.setTarget(this.eye.add(this.dir))
 }
 project(x:number,y:number,z:number){
   const xx=x-this.eye.x,yy=y-this.eye.y,zz=z-this.eye.z
   const d=(v:Vector3)=>xx*v.x+yy*v.y+zz*v.z
   const depth=d(this.dir),f=this.height/(2*Math.tan(this.camera.fov/2)*Math.max(.001,depth))
   return {x:this.width*.5+d(this.right)*f,y:this.height*.5-d(this.up)*f,depth,side:d(this.right)}
 }
 render(b:Battle,dt:number,a:number,aim=false,menu=false){
   this.clock+=dt
   const time=menu?this.clock:b.time+a/30
   this.follow(b,dt,a,aim,menu)
   this.fort.update(b,dt,this.eye,this.dir)
   this.light.update(b,this.eye,time,menu)
   this.army.update(b,this.eye,this.dir,time,a,this.camera.fov,this.aspect)
   this.weather.update(b,time,this.dir,this.eye,menu)
   this.scene.render()
   this.drawCalls=this.instrument.drawCallsCounter.current
   this.triangles=this.scene.getActiveIndices()/3
 }
}

