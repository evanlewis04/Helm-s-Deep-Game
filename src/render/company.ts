import {Mesh} from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer'
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture'
import {Constants} from '@babylonjs/core/Engines/constants'
import {Texture} from '@babylonjs/core/Materials/Textures/texture'
import {Vector3} from '@babylonjs/core/Maths/math.vector'
import {buildModel,pose,bladeTip,JOINTS,type Lod,type Look,type Pose} from '../art'
import {cap,dist,mix,Random,smooth,turn,type Fighter,type Vec} from '../sim/core'
import {ridge} from '../sim/field'
import {warningArc} from '../ui/threats'
import type {Battle} from '../sim/battle'
import type {Light} from './light'
class Batch {
 readonly mesh:Mesh
 buf:Float32Array
 count=0
 constructor(light:Light,look:Look,lod:Lod){
   const g=buildModel(look,lod)
   const m=this.mesh=new Mesh(look+' / '+lod,light.scene)
   m.setVerticesData(VertexBuffer.PositionKind,g.positions,false,3)
   m.setVerticesData(VertexBuffer.NormalKind,g.normals,false,3)
   m.setVerticesData('part',g.joints,false,1)
   m.setVerticesData('tint',g.colors,false,4)
   m.setIndices(g.indices)
   m.material=light.figure;m.isPickable=false;m.alwaysSelectAsActiveMesh=true
   this.buf=new Float32Array((lod===2?4000:512)*16)
   m.doNotSyncBoundingInfo=true
   m.thinInstanceSetBuffer('matrix',this.buf,16,false)
   m.thinInstanceCount=0;m.setEnabled(false)
   if(lod!==2)light.cast(m,true)
 }
 add(x:number,y:number,z:number,yaw:number,scale:number,row:number,flash:number,variation:number,coverage=1){
   const t=this.count++*16,m=this.buf,s=Math.sin(yaw)*scale,c=Math.cos(yaw)*scale
   m[t]=c;m[t+1]=0;m[t+2]=-s;m[t+3]=row
   m[t+4]=0;m[t+5]=scale;m[t+6]=0;m[t+7]=flash
   m[t+8]=s;m[t+9]=0;m[t+10]=c;m[t+11]=variation
   m[t+12]=x;m[t+13]=y;m[t+14]=z;m[t+15]=coverage
 }
 upload(){
   this.mesh.thinInstanceCount=this.count
   if(this.count){this.mesh.setEnabled(true);this.mesh.thinInstanceBufferUpdated('matrix')}
   else if(this.mesh.isEnabled())this.mesh.setEnabled(false)
 }
}
const ROWS=704,PITCH=JOINTS*12
export interface Star extends Vec {scale:number;fire:boolean}
interface TrailSample extends Vec {time:number}
export interface Trail {points:TrailSample[];player:boolean;danger:boolean}
interface Man {x:number;z:number;phase:number;torch:boolean;scale:number;jitter:number;column:number}
export class Company {
 batches=new Map<string,Batch>()
 readonly data=new Float32Array(ROWS*PITCH)
 readonly palette:RawTexture
 private samples=new Map<number,TrailSample[]>()
 private lastBattle:Battle|null=null
 private tip:Vec={x:0,y:0,z:0}
 traces:Trail[]=[];beacons:Vec[]=[]
 playerCoverage=1
 visible=0;background=0;near=0;mid=0;low=0
 pool:Man[]=[];poolKey='';stars:Star[]=[]
 dir=new Vector3();eye=new Vector3();cullWidth=1;cullHeight=1
 rows=0
 constructor(public light:Light){
   this.palette=RawTexture.CreateRGBATexture(this.data,PITCH/4,ROWS,light.scene,false,false,Texture.NEAREST_SAMPLINGMODE,Constants.TEXTURETYPE_FLOAT)
   this.palette.wrapU=this.palette.wrapV=Texture.CLAMP_ADDRESSMODE
   light.bones(this.palette,PITCH/4,ROWS)
   for(const look of ['raider','warden','horse','serin','tor','kesh','vela','vark','runner'] as Look[]){
     for(let k=0;k<3;k++)this.group(look,k as Lod)
   }
 }
 private group(look:Look,lod:Lod){
   const k=look+lod
   let batch=this.batches.get(k)
   if(!batch){batch=new Batch(this.light,look,lod);this.batches.set(k,batch)}
   return batch
 }
 private generate(b:Battle){
   this.poolKey=b.m.density+'_'+b.m.seed;this.pool=[]
   const rng=new Random(b.m.seed+215)
   const groups=Math.round(20*b.m.density)
   for(let c=0;c<groups;c++){
     const x=-42+(c%7)*13.75,z=32+Math.floor(c/7)*20
     for(let j=0;j<9;j++)for(let i=0;i<9;i++){
       this.pool.push({x:x+i*1.17+rng.range(-.34,.34),z:z+j*1.84+rng.range(-.58,.58),phase:rng.next(),column:c,
         torch:rng.next()<.26,scale:rng.range(.91,1.11),jitter:rng.range(-1,1)})
     }
   }
 }
 inView(x:number,y:number,z:number,r=1.32){
   const nx=x-this.eye.x,ny=y-this.eye.y,nz=z-this.eye.z
   const f=this.dir,depth=nx*f.x+ny*f.y+nz*f.z
   if(depth< -r)return false
   const s=Math.sqrt(Math.max(.01,1-f.y*f.y))
   const side=(nx*f.z-nz*f.x)/s,h=(ny-f.y*depth)/s
   return Math.abs(side)<=depth*this.cullWidth+r&&Math.abs(h)<=depth*this.cullHeight+r
 }
 private character(u:Fighter,b:Battle,time:number,alpha:number){
   if(!u.alive&&u.dead>4.5)return
   const x=mix(u.px,u.x,alpha),y=mix(u.py,u.y,alpha)-Math.max(0,u.dead-3)*1.1,z=mix(u.pz,u.z,alpha)
   const d=Math.hypot(x-this.eye.x,y+1-this.eye.y,z-this.eye.z)
   const inside=this.inView(x,y+(u.mounted?1.5:1),z,u.mounted?2.7:1.45)
   if(!inside&&d>18||!u.player&&d<.93)return
   let coverage=u.player?this.playerCoverage:1
   if(!u.player){
     const p=b.player,dx=p.x-this.eye.x,dz=p.z-this.eye.z
     const t=cap(((x-this.eye.x)*dx+(z-this.eye.z)*dz)/(dx*dx+dz*dz+.001))
     const lateral=Math.hypot(x-this.eye.x-t*dx,z-this.eye.z-t*dz)
     const zline=mix(this.eye.y,p.y+(p.mounted?1.85:1.05),t)-y
     const radius=(u.mounted?1.25:.93)+.26*(1-t)
     if(t<.999&&zline>-.45&&zline<(u.mounted?3.8:2.72)){
       coverage=smooth((lateral-.55*radius)/(.9*radius))
       if(coverage<.044)return
     }
   }
   if(u.arriving&&u.timeAlive<1)coverage*=smooth(u.timeAlive)
   if(u.dead>2.3)coverage*=1-smooth((u.dead-2.3)/1.21)
   if(coverage<=.015)return
   const quality=this.light.options.preset
   const lo=quality==='low',hi=quality==='high'
   const lod:Lod=u.player||d<(lo?5:hi?10.5:8.2)||u.elite&&d<13?0:d<(lo?19:hi?37:29)?1:2
   if(inside){
     this.visible++
     if(lod===0)this.near++;else if(lod===1)this.mid++;else this.low++
   }
   if(this.rows>=ROWS-2)return
   const model=this.group(u.role,lod)
   const t=lod===2?Math.floor(time*12)/12:time
   const progress=u.duration&&u.active?cap((u.actionTime-(1-alpha)/30)/u.duration):u.progress
   const stride=(u.priorStride+alpha*((u.stride-u.priorStride+1.5)%1-.5)+1)%1
   const p={
     time:t+u.id*.231,style:u.id,travel:Math.atan2(u.dx,u.dz),evade:u.evade/.32,stride,speed:u.speed,action:u.action,progress,
     variant:u.variant,aim:u.aim,mounted:u.mounted,bow:u.bow||u.company==='bow',hops:(u.flight?.points.length??2)-1
   }
   let row=this.rows++
   pose(u.role,p,this.data,row*PITCH)
   const yaw=u.oldYaw+turn(u.oldYaw,u.yaw)*alpha
   const scale=u.player||u.mounted?1:.949+(u.id*31%50)*.002
   const flash=u.hurt>0?(u.hurt/.22)**2*(u.source===0?b.focus===u?1:.46:.24):u.buff>0&&u.alive?-.55:0
   const danger=warningArc(b,u)
   const variation=((u.id*7)%13)/10+(u.player?2:danger?4:0)
   model.add(x,y,z,yaw,scale,row,flash,variation,coverage)
   // Trail samples come from the weapon joint in the submitted pose, including
   // each hero's handedness, camera interpolation and mounted reach.
   if(u.role==='vela'&&u.alive&&inside&&bladeTip(u.role,0,this.data,row*PITCH,this.tip)){
     const sn=Math.sin(yaw)*scale,cs=Math.cos(yaw)*scale
     this.beacons.push({x:x+this.tip.x*cs+this.tip.z*sn,y:y+this.tip.y*scale,z:z+this.tip.z*cs-this.tip.x*sn})
   }
   const swinging=u.action==='swing'||u.role==='tor'&&u.action==='cast'
   if(inside&&d<15&&lod!==2&&swinging&&progress>.28&&progress<.81&&u.alive&&coverage>.25
      &&bladeTip(u.role,u.variant,this.data,row*PITCH,this.tip)){
     let history=this.samples.get(u.id)
     if(!history){history=[];this.samples.set(u.id,history)}
     const sn=Math.sin(yaw)*scale,cs=Math.cos(yaw)*scale
     const point={x:x+this.tip.x*cs+this.tip.z*sn,y:y+this.tip.y*scale,z:z+this.tip.z*cs-this.tip.x*sn,time}
     const tail=history.at(-1)
     if(tail&&(time<tail.time||time-tail.time>.094||Math.hypot(point.x-tail.x,point.y-tail.y,point.z-tail.z)>2.2))history.length=0
     if(tail&&time===tail.time)history.pop()
     history.push(point)
     while(history.length>5||time-history[0].time>.086)history.shift()
     if(history.length>=2)this.traces.push({points:history,player:u.player,danger})
   }
   if(u.mounted){
     row=this.rows++
     pose('horse',p,this.data,row*PITCH)
     this.group('horse',lod).add(x,y,z,yaw,scale,row,flash*.55,variation,coverage)
   }
 }
 private formation(b:Battle,time:number){
   if(this.poolKey!==b.m.density+'_'+b.m.seed)this.generate(b)
   const host=this.group('raider',2),riders=this.group('warden',2),horse=this.group('horse',2)
   const d=b.d,day=d.phase==='dawn',retreat=d.phase==='retreat',late=d.phase==='sortie'||day
   const lunge=1-smooth((15-b.time)/14)
   const flow=d.phase==='rain'?0:smooth((b.time-d.rainTime)/18)
   const r0=this.rows
   for(let k=0;k<16;k++){
     const p:Pose={time:time+k*.2,stride:k/16,speed:flow*.53,action:'idle',progress:0,variant:k%3,aim:0,mounted:false}
     pose('raider',p,this.data,this.rows++*PITCH)
   }
   let ride0=this.rows
   if(day)for(let k=0;k<12;k++){
     const p:Pose={time:time+k*.13,stride:k/12,speed:smooth(d.elapsed-2.46),action:'ride',progress:0,variant:k%3,aim:0,mounted:true}
     pose('warden',p,this.data,this.rows++*PITCH)
     pose('horse',p,this.data,this.rows++*PITCH)
   }
   const capRows=this.light.options.preset==='low'?1200:3500
   for(let i=0;i<Math.min(capRows,this.pool.length);i++){
     const m=this.pool[i],wave=time*.48+m.column*3
     const signal=b.field.broken?-13:d.order?.x??-24
     const pull=flow*(5.5+3*Math.sin(wave*.48)+m.jitter)
     let x=m.x+Math.sin(wave)*.46+cap((signal-m.x)*.127,-4.8,4.8)*flow,z=m.z-pull
     if(b.field.broken)z-=smooth((b.time-d.blownAt)/16)*6.5
     if(late){
       const f=day?1:smooth((d.index*19+d.elapsedOrder)/42)
       x+=Math.sin(m.z)*.28+cap((18-x)*.17,-7,7)*f
       z+=f*8
       const split=smooth((d.dawn-.34)/.42)*smooth((z-53)/16)
       x+=split*(x<13?-1:1)*Math.max(0,33-Math.abs(x-13)*.53)
     }
     let yaw=Math.PI+cap((x-signal)*.015,-.63,.63)+m.jitter*.11
     if(day){
       const move=smooth(d.elapsed/14)
       x+=move*(x<16?-1:1)*13
       z+=move*14*m.phase;yaw+=move*(x<16?1.16:-1.16)
     }
     if(x>21&&x<33&&z<39)continue
     const y=ridge(x,z)
     if(!this.inView(x,y+1.1,z,1.53))continue
     const distance=Math.hypot(x-this.eye.x,y-this.eye.y,z-this.eye.z)
     const fade=smooth((distance-14-5*m.phase)/8)
     if(fade<.05)continue
     const offset=Math.floor(((time*.91+m.phase)%1)*16)
     host.add(x,y,z,yaw,m.scale,r0+offset,0,m.phase,fade)
     this.visible++;this.background++
     if(m.torch)this.stars.push({x:x+.37,y:y+m.scale*2.13+.095*Math.sin(time*7+m.jitter),z,scale:(.34+m.phase*.27)*fade*(1-.51*d.dawn),fire:true})
   }
   if(day){
     for(let j=0;j<180;j++){
       const x=-12+(j%30)*1.83+Math.sin(j)*.37
       const z=94+Math.floor(j/30)*2.78-41*smooth((d.elapsed-2.45-j%3*.68)/12.5)
       const y=ridge(x,z)
       if(!this.inView(x,y+1.5,z,2.6)||Math.hypot(x-this.eye.x,z-this.eye.z)<18)continue
       const index=ride0+2*Math.floor((time*1.91+j*.173)%1*12)
       const a=Math.PI+(x-13)*.011
       riders.add(x,y,z,a,1.045,index,0,.65)
       horse.add(x,y,z,a,1.045,index+1,0,.55)
       this.visible++;this.background++
     }
   }
 }
 update(b:Battle,eye:Vector3,dir:Vector3,time:number,alpha:number,fov:number,aspect:number){
   if(this.lastBattle!==b){this.lastBattle=b;this.samples.clear()}
   this.traces.length=0;this.beacons.length=0
   this.dir=dir;this.eye=eye;this.cullHeight=Math.tan(fov/2);this.cullWidth=this.cullHeight*aspect
   this.visible=this.near=this.mid=this.low=this.rows=this.background=0;this.stars.length=0
   for(const t of this.batches.values())t.count=0
   for(const u of b.units)this.character(u,b,time,alpha)
   const order=b.d.order
   if(order?.task==='rescue'&&!b.d.used&&this.rows<ROWS-43){
     // A wounded Bell Guard remains at the post until the field action resolves.
     const x=order.x-.56,z=order.z,y=b.field.height(x,z)
     if(this.inView(x,y+.42,z,1.6)){
       const row=this.rows++
       pose('warden',{time,stride:0,speed:0,action:'fall',progress:.76+.029*Math.sin(time*3),variant:1,aim:0,mounted:false},this.data,row*PITCH)
       this.group('warden',0).add(x,y+.12,z,.36,1,row,-.66,.5)
     }
   }
   this.formation(b,time)
   this.palette.update(this.data)
   for(const t of this.batches.values())t.upload()
 }
}
