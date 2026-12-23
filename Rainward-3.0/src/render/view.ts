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
import {cap,mix,turn,smooth as smoothCam,type AimPivot,type Options,type Vec} from '../sim/core'
import {Boom} from './boom'
import {obstruction,SIDE_ARCH} from '../sim/field'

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
type Inspection={x:number,y:number,z:number,targetY:number,targetZ:number,yaw:number,radius:number,fov:number}
export class View {
 scene:Scene;camera:FreeCamera;light:Light;fort:Fortress;army:Company;weather:Weather;instrument:SceneInstrumentation
 eye=new Vector3();dir=new Vector3();focus=new Vector3();right=new Vector3();up=new Vector3()
 boom?:Boom;glance=0;lookDelta=0;pitchDelta=0;atHook=0
 private framing=0;private framedArm=0
 followY=0;zoom=0;crowdBlend=0;shoulder=.58;camDist=4.35;respawned=-1;clock=0;scale=1
 width=1;height=1;aspect=1;drawCalls=0;triangles=0;backend:string;adapter:string
 constructor(public engine:Engine|WebGPUEngine,public canvas:HTMLCanvasElement,public opts:Options){
   this.backend=engine.isWebGPU?'WebGPU':'WebGL '+(engine as Engine).webGLVersion
   this.adapter=engine.isWebGPU?((engine as any)._adapterInfo?.description||(engine as any)._adapterInfo?.vendor||'WebGPU adapter'):(engine as Engine).getGlInfo().renderer
   engine.enableOfflineSupport=false
   const scene=this.scene=new Scene(engine)
   // Babylon would swallow the mouse button events the game listens for.
   scene.detachControl()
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
 releaseGlance(b:Battle){
   // Begin mouse/keyboard aiming at exactly the bearing the player sees.
   if(this.glance>0){
     b.faceYaw+=this.lookDelta;b.facePitch+=this.pitchDelta
     this.lookDelta=this.pitchDelta=0
   }
 }
 /** Capture the reticle ray at the character plane. Preserve its offset
  * and vertical correction through an input step even when a wall has
  * changed shoulders or raised the camera. A replay can store this input. */
 aimPivot(b:Battle):AimPivot|undefined{
   if(!b.aiming||this.respawned!==b.respawned||!b.player.alive)return
   const p=b.player,r=this.right
   const dx=this.eye.x-p.x,dz=this.eye.z-p.z
   const back=dx*r.z-dz*r.x
   const slope=this.dir.y/Math.max(.25,Math.hypot(this.dir.x,this.dir.z))
   return {offset:dx*r.x+dz*r.z,height:this.eye.y-p.y+back*slope,back}
 }
 private follow(b:Battle,dt:number,a:number,aim:boolean,menu:boolean){
   const p=b.player,c=this.camera
   const snap=this.respawned!==b.respawned
   this.respawned=b.respawned
   const factor=snap?1:1-Math.exp(-dt*13)
   this.zoom=mix(this.zoom,b.aiming&&aim?1:0,factor)
   const intended=this.opts.distance==='wide'?1:this.opts.distance==='close'?-1:0
   this.framing=mix(this.framing||0,intended,snap?1:1-Math.exp(-dt*5.61))
   const wide=Math.max(0,this.framing),close=Math.max(0,-this.framing)
   let near=0
   for(const u of b.units)if(!u.player&&u.alive&&Math.abs(u.y-p.y)<2&&(u.x-p.x)**2+(u.z-p.z)**2<27)near++
   const crowdTarget=b.aiming||p.link||p.flight||menu?0:cap((near-3)/11)
   this.crowdBlend=mix(this.crowdBlend,crowdTarget,snap?1:1-Math.exp(-dt*4))
   // Open the frame when the riders are in front. Looking back towards
   // the gate never whips the view through a half turn.
   const ridgeYaw=Math.atan2(-12-p.x,94-p.z)
   const delta=turn(b.faceYaw,ridgeYaw)
   const glance=!menu&&b.phase==='dawn'&&!b.d.freeLook&&p.alive?
     smoothCam((5.26-b.d.elapsed)/1.95)*smoothCam(b.d.elapsed/.92)*smoothCam((1.75-Math.abs(delta))/.88)*
     smoothCam((p.z-19)/7)*smoothCam((73-p.z)/8):0
   const previous=this.glance||0
   const ridgeView=this.glance=snap?glance:previous+cap(glance-previous,-dt*2.8,dt*2.6)
   const adjust=(v:number,target:number)=>snap?target:(v||0)+cap(target-(v||0),-dt*3.3,dt*3.3)
   this.lookDelta=adjust(this.lookDelta,glance*delta)
   this.pitchDelta=adjust(this.pitchDelta,glance*(-.125-b.facePitch))
   const angle=b.faceYaw+this.lookDelta
   const pitch=b.facePitch+this.pitchDelta+this.crowdBlend*.115*cap(1-b.facePitch)*(1-ridgeView)
   const sy=Math.sin(angle),cy=Math.cos(angle),sp=Math.sin(pitch),cp=Math.cos(pitch)
   this.dir.set(sy*cp,-sp,cy*cp);this.right.set(cy,0,-sy)
   this.up.set(sy*sp,cp,cy*sp)
   const x=mix(p.px,p.x,a),y=mix(p.py,p.y,a),z=mix(p.pz,p.z,a)
   // Follow one broad arc for a chain of vaults. The short individual
   // kicks and foot contacts play inside it, away from the camera pivot.
   const leap=p.flight?.type==='leap'?p.flight:null
   const fraction=leap?cap((leap.time-(1-a)/30)/leap.duration):0
   const vault=leap?smoothCam(fraction*4)*smoothCam((1-fraction)*4):0
   const ground=leap?mix(leap.points[0].y,leap.points.at(-1)!.y,fraction):y
   const slide=p.flight?.type==='slide'?smoothCam(p.flight.time/.19)*smoothCam((p.flight.duration-p.flight.time)/.23):0
   const h=mix(y,ground+vault*1.42,leap?.82:0)+(p.mounted?2.42:1.47)+(p.alive?0:.51)+this.crowdBlend*.24+ridgeView*1.94-slide*.273
   this.followY=Math.abs(h-this.followY)>3?h:mix(this.followY,h,factor)
   if(p.link)this.followY=Math.max(this.followY,h-.18)
   const opening=leap?smoothCam((7-Math.abs(z))/2.8)*smoothCam((2.28-Math.abs(x-SIDE_ARCH))/1.09):0
   // Show the fork on the sword side without steering the player's view.
   // Returning to guard, aiming or taking a rung gently releases the offset.
   this.atHook=mix(this.atHook||0,b.working&&p.alive&&!menu?1:0,snap?1:1-Math.exp(-dt*6.9))
   const off=(mix(.64+close*.052,.57,this.zoom)+.361*this.atHook)*(p.link?.45:1)*(1-opening*.91)*(1+slide*.36)
   const intersects=(x:number,y:number,z:number)=>obstruction(x,z,b.field.broken,b.field.open)>y-.245||this.light.clearance.blocked(x,y,z,b.field.broken)
   // A broad arc for a vault and a constant view up a ladder. The close
   // shoulder leaves the reticle clear between the head and sword arm.
   let back=p.mounted?5.58+.49*wide-1.09*close:p.link?4.78:3.45+.66*wide-1.11*close
   if(b.aiming&&!p.link)back=mix(3.47+.35*wide-.83*close,2.64,this.zoom)
   if(!p.alive)back+=1.8
   back+=this.crowdBlend*(.53+.14*wide-.17*close)+ridgeView*2.78+vault*(1.06+.84*close)
   if(opening)back=mix(back,2.31,opening)
   // Show his feet on the board and leave the lane to the target clear.
   // Shorten the boom when looking back up the flight of stairs.
   if(slide)back=mix(back,2.61+1.74*smoothCam((-cy-.15)*2.1),slide)
   if(p.flight?.type==='drop')back=3.45
   // Limit the requested framing only. A wall or shoulder obstruction
   // must still shorten the real arm immediately.
   const prior=this.framedArm||back
   this.framedArm=back=snap?back:prior+cap((back-prior)*(1-Math.exp(-dt*16)),-dt*12,dt*18)
   c.fov=mix(p.mounted?1.117:p.link?1.059:1.031+.028*wide-.034*close,.712,this.zoom)
   const boom=this.boom??=new Boom()
   const head=y+(p.mounted?2.52:leap?1.33:1.65)
   back=boom.resolve(b.field,this.light.clearance,this.focus,x,this.followY,z,angle,pitch,back,off,dt,snap||menu,head)
   this.camDist=snap||back<this.camDist?back:mix(this.camDist,back,Math.min(factor*.64,18*dt/(back-this.camDist+.001)))
   this.eye.copyFrom(this.focus).subtractInPlace(this.dir.scale(this.camDist))
   const k=this.opts.shake*.12*b.impact
   this.eye.x+=k*Math.sin(77*b.time);this.eye.y+=k*Math.sin(129*b.time)
   const age=b.time-b.d.blownAt
   if(age>=0&&age<1.19&&this.opts.shake){
     const d=Math.hypot(x-13,z-1),local=cap((49-d)/36)
     const t=Math.max(0,age+(a-1)/30)
     const impulse=this.opts.shake*local
     // Two short pressure pulses. Keep aim, control and the field of
     // view intact. The camera shake slider removes the entire effect.
     const push=impulse*(.32*Math.sin(Math.min(Math.PI,t*8.1))+.09*Math.sin(t*26)*Math.exp(-t*3.66))
     this.eye.subtractInPlace(this.dir.scale(push))
     this.eye.y+=impulse*(.146*Math.sin(t*19)*Math.exp(-t*3.59)+.039*Math.sin(t*59)*Math.exp(-t*2.71))
   }
   while(!menu&&this.camDist>0&&intersects(this.eye.x,this.eye.y,this.eye.z)){
     this.camDist=Math.max(0,this.camDist-.083)
     this.eye.copyFrom(this.focus).subtractInPlace(this.dir.scale(this.camDist))
   }
   this.army.playerCoverage=menu?1:smoothCam((this.camDist-.55)/1.36)
   if(menu){
     const t=this.clock*.044
     this.eye.set(-17.45-Math.sin(t)*.93,5.23+Math.sin(t*2)*.31,38.35+Math.cos(t)*1.22)
     this.focus.set(-14.2,11.27+Math.sin(t)*.26,2+Math.cos(t)*.42)
     this.focus.subtractToRef(this.eye,this.dir);this.dir.normalize();c.fov=.992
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
 render(b:Battle,dt:number,a:number,aim=false,menu=false,orbit?:Inspection){
   this.clock+=dt
   const time=menu?this.clock:b.time+a/30
   if(orbit){
     this.focus.set(orbit.x,orbit.targetY,orbit.targetZ)
     this.eye.set(orbit.x+orbit.radius*Math.sin(orbit.yaw),orbit.y,orbit.targetZ+orbit.radius*Math.cos(orbit.yaw))
     this.focus.subtractToRef(this.eye,this.dir);this.dir.normalize()
     this.right.set(this.dir.z,0,-this.dir.x).normalize()
     Vector3.CrossToRef(this.dir,this.right,this.up)
     this.camera.position.copyFrom(this.eye);this.camera.setTarget(this.focus)
     this.camera.fov=orbit.fov;this.army.playerCoverage=1
   }else this.follow(b,dt,a,aim,menu)
   this.fort.update(b,dt,this.eye,this.dir,time)
   this.light.update(b,this.eye,time,menu)
   this.army.update(b,this.eye,this.dir,time,a,this.camera.fov,this.aspect)
   this.weather.update(b,time,this.dir,this.eye,menu)
   this.scene.render()
   this.drawCalls=this.instrument.drawCallsCounter.current
   this.triangles=this.scene.getActiveIndices()/3
 }
}

