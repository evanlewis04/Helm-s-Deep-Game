import {Mesh} from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer'
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture'
import {Constants} from '@babylonjs/core/Engines/constants'
import {Texture} from '@babylonjs/core/Materials/Textures/texture'
import {Vector3} from '@babylonjs/core/Maths/math.vector'
import {buildModel,pose,bladeTip,JOINTS,type Lod,type Look,type Pose} from '../art'
import {cap,dist,mix,Random,smooth,turn,type Fighter,type Vec} from '../sim/core'
import {stature} from '../sim/ballistics'
import {onRoad} from '../sim/roads'
import {ridge} from '../sim/field'
import {variationOf} from '../art/dress'
import {Poses} from './poses'
import {Lever} from './lever'
import {forkPoint,heel,railAngle,station} from '../sim/assault'
import {warningArc} from '../ui/threats'
import type {Battle} from '../sim/battle'
import type {Light} from './light'
class Batch {
 readonly mesh:Mesh
 buf:Float32Array
 count=0
 constructor(light:Light,look:Look,lod:Lod,shadowOnly=false,plain=false){
   const g=buildModel(look,lod,plain,!shadowOnly)
   const m=this.mesh=new Mesh(look+(shadowOnly?' / shadow':' / '+lod+(plain?' / plain':'')),light.scene)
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
   if(shadowOnly)m.layerMask=0
   else if(lod!==2)light.cast(m,true)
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
/** These stand in crowds. Only the few within reach need the finest mesh. */
const ranks=new Set<Look>(['warden','raider','climber','pikeman','goblin','hillman','mauler','bowman'])
const ROWS=752,PITCH=JOINTS*12
export interface Star extends Vec {scale:number;fire:boolean}
interface TrailSample extends Vec {time:number}
export interface Trail {points:TrailSample[];player:boolean;danger:boolean}
interface Man {x:number;z:number;splay:number;phase:number;torch:boolean;scale:number;jitter:number;column:number}
export class Company {
 batches=new Map<string,Batch>()
 readonly poses=new Poses()
 private proxies=new Map<Look,Batch>()
 private proxyShadows=false
 readonly data=new Float32Array(ROWS*PITCH)
 readonly palette:RawTexture
 private samples=new Map<number,TrailSample[]>()
 private lastBattle:Battle|null=null
 private tip:Vec={x:0,y:0,z:0}
 private fork:Lever
 traces:Trail[]=[];beacons:Vec[]=[]
 pennants:Vec[]=[]
 // A bounded strip of contact marks under the foremost ranks.
 contacts=new Float32Array(4*514);contactCount=0
 private ground(x:number,y:number,z:number,r:number){
   const n=this.contactCount
   if(n+4>this.contacts.length)return
   this.contacts[n]=x;this.contacts[n+1]=y;this.contacts[n+2]=z;this.contacts[n+3]=r
   this.contactCount=n+4
 }
 playerCoverage=1
 visible=0;background=0;near=0;mid=0;low=0
 pool:Man[]=[];poolKey='';stars:Star[]=[]
 dir=new Vector3();eye=new Vector3();cullWidth=1;cullHeight=1
 rows=0
 constructor(public light:Light){
   this.fork=new Lever(light)
   this.palette=RawTexture.CreateRGBATexture(this.data,PITCH/4,ROWS,light.scene,false,false,Texture.NEAREST_SAMPLINGMODE,Constants.TEXTURETYPE_FLOAT)
   this.palette.wrapU=this.palette.wrapV=Texture.CLAMP_ADDRESSMODE
   light.bones(this.palette,PITCH/4,ROWS)
   for(const look of ['raider','climber','pikeman','warden','horse','serin','tor','kesh','vela','rider','vark','runner','rusk','goblin','hillman','mauler','bowman','troll'] as Look[]){
     for(let k=0;k<3;k++)this.group(look,k as Lod)
     if(ranks.has(look))this.group(look,0,true)
   }
   this.shadowDetail(light.options.preset!=='high')
 }
 /** Set once on creation. The comparison harness also exercises the full
  * caster path in the same browser. The shadow target has an explicit
  * renderList, so it sees layerMask 0 meshes that the main camera ignores. */
 shadowDetail(reduced:boolean){
   if(reduced===this.proxyShadows)return
   const list=this.light.shadow.renderList!
   for(const look of ['warden','raider','climber','pikeman','goblin','hillman','mauler','bowman','troll','horse'] as const){
     let proxy=this.proxies.get(look)
     if(!proxy){
       proxy=new Batch(this.light,look,1,true)
       this.proxies.set(look,proxy)
     }
     const near=this.group(look,0).mesh,mid=this.group(look,1).mesh
     const plain=ranks.has(look)?this.group(look,0,true).mesh:null
     for(const mesh of [near,mid,plain,proxy.mesh]){
       if(!mesh)continue
       const i=list.indexOf(mesh)
       if(i>=0)list.splice(i,1)
     }
     if(reduced)this.light.cast(proxy.mesh,true)
     else{this.light.cast(near,true);this.light.cast(mid,true);if(plain)this.light.cast(plain,true)}
   }
   this.proxyShadows=reduced
 }
 private group(look:Look,lod:Lod,plain=false){
   const k=look+lod+(plain?'p':'')
   let batch=this.batches.get(k)
   if(!batch){batch=new Batch(this.light,look,lod,false,plain);this.batches.set(k,batch)}
   return batch
 }
 private generate(b:Battle){
   this.poolKey=b.m.density+'_'+b.m.seed;this.pool=[]
   const rng=new Random(b.m.seed+215)
   const groups=Math.round(20*b.m.density)
   for(let c=0;c<groups;c++){
     const x=-42+(c%7)*13.75,z=32+Math.floor(c/7)*20
     for(let j=0;j<9;j++)for(let i=0;i<9;i++){
       const a=-x-i*1.17-rng.range(-.34,.34),q=z+j*1.84+rng.range(-.58,.58)
       this.pool.push({x:a,z:q,splay:-Math.sin(q)*.28,phase:rng.next(),column:c,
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
   const x=mix(u.px,u.x,alpha),z=mix(u.pz,u.z,alpha)
   // The simulation has a smooth grade. A rigid board spans the high
   // corners of successive half-metre treads until it leaves the stairs.
   const lift=u.flight?.type==='slide'?.226*smooth((z+21.46)*2.4):0
   const y=mix(u.py,u.y,alpha)+lift-Math.max(0,u.dead-3)*1.1
   const d=Math.hypot(x-this.eye.x,y+1-this.eye.y,z-this.eye.z)
   const inside=this.inView(x,y+(u.mounted?1.5:u.look==='troll'?2:1),z,u.mounted?2.9:u.look==='pikeman'?3.1:u.look==='troll'?3.6:1.65)
   if(!inside&&d>18||!u.player&&d<.93)return
   let coverage=u.player?this.playerCoverage:1
   if(!u.player){
     const p=b.player,dx=p.x-this.eye.x,dz=p.z-this.eye.z
     const t=cap(((x-this.eye.x)*dx+(z-this.eye.z)*dz)/(dx*dx+dz*dz+.001))
     const lateral=Math.hypot(x-this.eye.x-t*dx,z-this.eye.z-t*dz)
     const zline=mix(this.eye.y,p.y+(p.mounted?1.85:1.05),t)-y
     const radius=(u.mounted?1.25:.89)+.38*(1-t)
     if(t<.999&&zline>-.45&&zline<(u.mounted?3.8:2.72)){
       coverage=smooth((lateral-.77*radius)/(.37*radius))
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
   // Keep space for the shared distant walk, canter and rescue palettes.
   if(this.rows>=ROWS-92)return
   const look=u.look,model=this.group(look,lod,lod===0&&!u.player&&d>(hi?5.2:3.9)&&ranks.has(look))
   const shade=this.proxyShadows&&lod!==2?this.proxies.get(look):undefined
   const t=time
   const progress=u.duration&&u.active?cap((u.actionTime-(1-alpha)/30)/u.duration):u.progress
   const stride=(u.priorStride+alpha*((u.stride-u.priorStride+1.5)%1-.5)+1)%1
   const yaw=u.oldYaw+turn(u.oldYaw,u.yaw)*alpha
   const scale=stature(u)
   let slopeX=0,slopeZ=0
   if(lod===0&&!u.link&&(!u.flight||u.flight.type==='slide')&&!u.mounted){
     const sn=Math.sin(yaw)*.2,cs=Math.cos(yaw)*.2,f=b.field
     const side=f.height(x+cs,z-sn)-f.height(x-cs,z+sn)
     const ahead=f.height(x+sn,z+cs)-f.height(x-sn,z-cs)
     if(Math.abs(side)<.27)slopeX=side*2.5
     if(Math.abs(ahead)<.27)slopeZ=ahead*2.5
   }
   const p:Pose={
     time:t+u.id*.231,style:u.id,travel:Math.atan2(u.dx,u.dz),evade:u.evade/.32,stride,speed:u.speed,action:u.action,progress,
     variant:u.variant,aim:u.aim,mounted:u.mounted,bow:u.bow||u.company==='bow',slideDraw:u.flight?.draw,hops:(u.flight?.points.length??2)-1,
     heading:yaw,turn:u.yawRate,riposte:u.riposte,rush:u.flight?.type==='rush',hitSide:u.hitSide,carry:u.carry,carrySide:u.carrySide,charge:u.charge,
     scale,slopeX,slopeZ,ladderY:u.link&&u.approach===0?y:undefined,over:u.link?smooth((u.link.value-.815)/.185):0
   }
   if(u.alive&&u.crewSlot>=0&&u.carry<1&&u.action==='idle'){
     const l=b.field.ladders[u.lane],a=railAngle(l),sine=Math.sin(a),cosine=Math.cos(a)
     p.rail={hold:1-u.carry,side:u.carrySide,y:heel(l)+station(u.crewSlot)*cosine-y,sine,cosine}
   }
   const end=u.player&&b.working&&u.alive&&u.action==='idle'&&coverage>.12?
     forkPoint(b.working,b.time,!b.ward):null
   if(end){
     const dx=end.x-x,dz=end.z-z,sn=Math.sin(yaw),cs=Math.cos(yaw)
     p.fork={x:dx*cs-dz*sn,y:end.y-y,z:dx*sn+dz*cs,lift:!b.ward,progress:b.useAmount}
   }
   let row=this.rows++
   this.poses.write(u,p,lod,d,hi,time,this.data,row)
   if(end)this.fork.place(this.data,row*PITCH,x,y,z,yaw,end)
   const flash=u.hurt>0?(u.hurt/.22)**2*(u.source===0?b.focus===u?1:.46:.24):u.buff>0&&u.alive?-.55:0
   const danger=warningArc(b,u)
   const variation=variationOf(u.player?u.guise:u.id)+(u.player?2:danger?4:0)
   if(inside||!shade||u.player)model.add(x,y,z,yaw,scale,row,flash,variation,coverage)
   if(shade)shade.add(x,y,z,yaw,scale,row,flash,variation,coverage)
   // Trail samples come from the weapon joint in the submitted pose, including
   // each hero's handedness, camera interpolation and mounted reach.
   if(u.role==='vela'&&u.alive&&inside&&!end&&bladeTip(u.role,0,this.data,row*PITCH,this.tip)){
     const sn=Math.sin(yaw)*scale,cs=Math.cos(yaw)*scale
     this.beacons.push({x:x+this.tip.x*cs+this.tip.z*sn,y:y+this.tip.y*scale,z:z+this.tip.z*cs-this.tip.x*sn})
   }
   const swinging=u.action==='swing'||u.role==='tor'&&u.action==='cast'
   if(inside&&d<15&&lod!==2&&swinging&&progress>.28&&progress<.81&&u.alive&&coverage>.25
      &&bladeTip(look,u.variant,this.data,row*PITCH,this.tip)){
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
     const proxy=this.proxyShadows&&lod!==2?this.proxies.get('horse'):undefined
     if(inside||!proxy||u.player)this.group('horse',lod).add(x,y,z,yaw,scale,row,flash*.55,variation,coverage)
     if(proxy)proxy.add(x,y,z,yaw,scale,row,flash*.55,variation,coverage)
   }
 }
 private formation(b:Battle,time:number){
   if(this.poolKey!==b.m.density+'_'+b.m.seed)this.generate(b)
   const hosts=(['raider','pikeman','goblin','raider','hillman'] as const).map(k=>this.group(k,2)),riders=this.group('warden',2),horse=this.group('horse',2)
   const d=b.d,day=d.phase==='dawn',late=d.phase==='sortie'||day
   const flow=d.phase==='rain'?0:smooth((b.time-d.rainTime)/18)
   const r0=this.rows
   for(const look of ['raider','pikeman','goblin','hillman'] as const)for(let k=0;k<12;k++){
     const p:Pose={time:time+k*.27,stride:k/12,speed:flow*.53,action:'idle',progress:0,variant:k%3,aim:0,mounted:false}
     pose(look,p,this.data,this.rows++*PITCH)
   }
   let ride0=this.rows
   if(day)for(let k=0;k<12;k++){
     const p:Pose={time:time+k*.13,stride:k/12,speed:smooth(d.elapsed-2.46)*(1-smooth((d.elapsed-13.5)/4.8)),action:'ride',progress:0,variant:k%3,aim:0,mounted:true}
     pose('warden',p,this.data,this.rows++*PITCH)
     pose('horse',p,this.data,this.rows++*PITCH)
   }
   const capRows=this.light.options.preset==='low'?1200:3500
   // One wave per column, one set of charge controls per frame. Keep
   // every individual seed and contact. Only the palette is shared.
   const signal=b.field.broken?13:d.order?.x??24
   const splitRate=smooth((d.dawn-.34)/.42),move=smooth(d.elapsed/14)
   const f=day?1:smooth((d.index*19+d.elapsedOrder)/42)
   const toward=b.field.broken?smooth((b.time-d.blownAt)/16)*6.5:0
   let column=-1,drift=0,pull=0
   for(let i=0;i<Math.min(capRows,this.pool.length);i++){
     const m=this.pool[i]
     if(m.column!==column){
       column=m.column
       const wave=time*.48+column*3
       drift=Math.sin(wave)*.46;pull=5.5+3*Math.sin(wave*.48)
     }
     let x=m.x-drift+cap((signal-m.x)*.127,-4.8,4.8)*flow,z=m.z-flow*(pull+m.jitter)-toward
     if(late){
       x+=m.splay+cap((-18-x)*.17,-7,7)*f
       z+=f*8
       const split=splitRate*smooth((z-53)/16)
       x+=split*(x< -13?-1:1)*Math.max(0,33-Math.abs(x+13)*.53)
     }
     let yaw=Math.PI+cap((x-signal)*.015,-.63,.63)+m.jitter*.11
     if(day){
       x+=move*(x< -16?-1:1)*13
       z+=move*14*m.phase;yaw+=move*(x< -16?1.16:-1.16)
     }
     if(onRoad(x,z,1.27))continue
     // All far ranks stand on the field, between y=0 and y=21.
     // Reject the column member only if even its full vertical segment
     // is behind us. The exact frustum still runs on all candidates.
     const dx=x-this.eye.x,dz=z-this.eye.z
     if(dx*this.dir.x+dz*this.dir.z+((this.dir.y>0?22.1:1.1)-this.eye.y)*this.dir.y< -1.54)continue
     const y=ridge(x,z)
     if(!this.inView(x,y+1.1,z,1.53))continue
     const dy=y-this.eye.y,distance=Math.sqrt(dx*dx+dy*dy+dz*dz)
     const fade=smooth((distance-20.5-6*m.phase)/2.94)
     if(fade<.05)continue
     const offset=Math.floor(((time*.91+m.phase)%1)*12)
     // Each column marches under one chief, and the chiefs do not mix.
     const tribe=m.column%5,march=[0,1,2,0,3][tribe]
     hosts[tribe].add(x,y-.044,z,yaw,m.scale,r0+march*12+offset,0,m.phase,fade)
     if(distance<38)this.ground(x,y,z,.806*m.scale)
     this.visible++;this.background++
     if(m.torch)this.stars.push({x:x+.37,y:y+m.scale*2.13+.095*Math.sin(time*7+m.jitter),z,scale:(.34+m.phase*.27)*fade*(1-.51*d.dawn),fire:true})
   }
   if(day){
     const speed=smooth((d.elapsed-2.17)/1.49)*(1-smooth((d.elapsed-13.8)/4.3))
     const phase=d.elapsed<2.2?0:Math.min(15.3,d.elapsed-2.2)
     for(let j=0;j<180;j++){
       const file=j%30,rank=Math.floor(j/30),seed=Math.sin(j*5.823)
       const rush=smooth((d.elapsed-2.45-j%3*.68-rank*.18)/12.5)
       const turnOut=smooth((d.elapsed-9.3-rank*.48)/9)
       const crest=12-file*1.81-seed*.43
       const x=crest-(file<15?-1:1)*turnOut*(9.177+4.21*seed)-rush*.38
       const z=94+rank*2.78+.648*seed-41*rush+turnOut*(5.67*seed)
       const y=ridge(x,z)
       if(!this.inView(x,y+1.5,z,3.9))continue
       const fade=smooth((Math.hypot(x-this.eye.x,z-this.eye.z)-21.5-2*seed)/3.4)
       if(fade<.061)continue
       const index=ride0+2*Math.floor((phase*1.84+j*.173)%1*12)
       const a=Math.PI+(x+13)*.011-(file<15?1:-1)*turnOut*.81
       riders.add(x,y-.116,z,a,1.045,index,0,.65,fade)
       horse.add(x,y-.116,z,a,1.045,index+1,0,.55,fade)
       if(j%13===2&&rank<5)this.pennants.push({x:x+.431,y:y+4.58+.084*speed*Math.sin(j+time*10),z:z+.21})
       if(z-this.eye.z<64)this.ground(x,y,z,1.13)
       this.visible++;this.background++
     }
   }
 }
 update(b:Battle,eye:Vector3,dir:Vector3,time:number,alpha:number,fov:number,aspect:number){
   this.fork.enable(false)
   this.poses.reset(this.lastBattle!==b)
   if(this.lastBattle!==b){this.lastBattle=b;this.samples.clear()}
   this.traces.length=0;this.beacons.length=this.contactCount=this.pennants.length=0
   this.dir=dir;this.eye=eye;this.cullHeight=Math.tan(fov/2);this.cullWidth=this.cullHeight*aspect
   this.visible=this.near=this.mid=this.low=this.rows=this.background=0;this.stars.length=0
   for(const t of this.batches.values())t.count=0
   for(const t of this.proxies.values())t.count=0
   for(const u of b.units)this.character(u,b,time,alpha)
   const order=b.d.order
   if(order?.task==='rescue'&&!b.d.used&&this.rows<ROWS-43){
     // A wounded Rohan guard remains at the post until the field action resolves.
     const x=order.x-.56,z=order.z,y=b.field.height(x,z)
     if(this.inView(x,y+.42,z,1.6)){
       const row=this.rows++
       pose('warden',{time,stride:0,speed:0,action:'fall',progress:.76+.029*Math.sin(time*3),variant:1,aim:0,mounted:false},this.data,row*PITCH)
       this.group('warden',0).add(x,y+.12,z,.36,1,row,-.66,.5)
       if(this.proxyShadows)this.proxies.get('warden')!.add(x,y+.12,z,.36,1,row,-.66,.5)
     }
   }
   this.formation(b,time)
   this.palette.update(this.data)
   for(const t of this.batches.values())t.upload()
   for(const t of this.proxies.values())t.upload()
 }
}
