import {Mesh} from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer'
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture'
import {Constants} from '@babylonjs/core/Engines/constants'
import {Texture} from '@babylonjs/core/Materials/Textures/texture'
import {Vector3} from '@babylonjs/core/Maths/math.vector'
import type {Engine} from '@babylonjs/core/Engines/engine'
import {buildModel,pose,bladeTip,outfit,JOINTS,type Lod,type Look,type Pose} from '../art'
import {champions,type Book} from '../sim/ascent'
import {cap,Fighter,kits,mix,Random,smooth,type Vec} from '../sim/core'
import {stature} from '../sim/ballistics'
import {onRoad} from '../sim/roads'
import {ridge} from '../sim/field'
import {variationOf} from '../art/dress'
import {Bearings,Poses} from './poses'
import {Lever} from './lever'
import {Household} from './household'
import {forkPoint,heel,railAngle,station} from '../sim/assault'
import {warningArc} from '../ui/threats'
import type {Battle} from '../sim/battle'
import {SETTLED,type Body} from '../sim/aftermath'
import {Turn,type Light} from './light'
import {outward} from '../art/bake'
class Batch {
 readonly mesh:Mesh
 buf:Float32Array
 count=0
 private turn=0
 /** Whether one of them is fading, and needs the material that can. */
 private pale=false
 constructor(private light:Light,look:Look,private lod:Lod,private shadowOnly=false,plain=false,fallen?:Mesh){
   const m=this.mesh=new Mesh(look+(shadowOnly?' / shadow':' / '+lod+(plain?' / plain':'')+(fallen?' / fallen':'')),light.scene)
   // The fallen are the same figures in another place in the order.
   if(fallen){
     for(const kind of [VertexBuffer.PositionKind,VertexBuffer.NormalKind,'part','tint'])m.setVerticesBuffer(fallen.getVertexBuffer(kind)!,false)
     share(m,fallen)
   }else{
     const g=buildModel(look,lod,plain,!shadowOnly)
     m.setVerticesData(VertexBuffer.PositionKind,g.positions,false,3)
     m.setVerticesData(VertexBuffer.NormalKind,g.normals,false,3)
     m.setVerticesData('part',g.joints,false,1)
     m.setVerticesData('tint',g.colors,false,4)
     m.setIndices(shadowOnly?g.indices:outward(g,look))
   }
   m.material=lod===2?light.figure:light.whole;this.turn=fallen?Turn.fallen:lod===0?Turn.near:lod===1?Turn.mid:Turn.ranks;light.order(m,this.turn);m.isPickable=false;m.alwaysSelectAsActiveMesh=true
   this.buf=new Float32Array((fallen?96:lod===2?4000:512)*16)
   m.doNotSyncBoundingInfo=true
   m.thinInstanceSetBuffer('matrix',this.buf,16,false)
   m.thinInstanceCount=0;m.setEnabled(false)
   if(shadowOnly)m.layerMask=0
   else if(lod!==2&&!fallen)light.cast(m,true)
 }
 add(x:number,y:number,z:number,yaw:number,scale:number,row:number,flash:number,variation:number,coverage=1){
   const t=this.count++*16,m=this.buf,s=Math.sin(yaw)*scale,c=Math.cos(yaw)*scale
   m[t]=c;m[t+1]=0;m[t+2]=-s;m[t+3]=row
   m[t+4]=0;m[t+5]=scale;m[t+6]=0;m[t+7]=flash
   m[t+8]=s;m[t+9]=0;m[t+10]=c;m[t+11]=variation
   m[t+12]=x;m[t+13]=y;m[t+14]=z;m[t+15]=coverage
   if(coverage<.999)this.pale=true
 }
 clear(){this.count=0;this.pale=false}
 upload(eye:Vector3){
   const m=this.mesh,b=this.buf
   m.thinInstanceCount=this.count
   if(!this.count){if(m.isEnabled())m.setEnabled(false);return}
   m.setEnabled(true);m.thinInstanceBufferUpdated('matrix')
   if(this.shadowOnly)return
   if(this.lod<2){
     const coat=this.pale?this.light.figure:this.light.whole
     if(m.material!==coat)m.material=coat
   }
   // The men come nearest first, so the first of each kind places the kind.
   this.light.order(m,this.turn+Math.min(.99,Math.hypot(b[12]-eye.x,b[13]-eye.y,b[14]-eye.z)/128))
 }
}
/** The player's own figure, kept apart from the ranks. It is drawn after every
 * other solid thing, and its veil just before it. At that moment the depth
 * buffer holds all that can hide him and nothing of himself, so a plain depth
 * test finds his covered parts. His cloak, shield and blade never set it off,
 * and wherever he can be seen he is painted over it. */
class Own {
 readonly body:Mesh
 readonly veil:Mesh
 private buf=new Float32Array(16)
 constructor(private light:Light,readonly look:Look,from:Mesh,private cut?:Mesh){
   this.body=this.twin(light,look+' / player',from,Turn.player)
   this.body.material=light.figure
   this.veil=this.twin(light,look+' / hidden player',from,Turn.veil)
   this.veil.material=light.veil
   light.veiled??=this.veil
 }
 /** The same shape from the same buffers, with room for one man. */
 private twin(light:Light,name:string,from:Mesh,turn:number){
   const m=new Mesh(name,light.scene)
   for(const kind of [VertexBuffer.PositionKind,VertexBuffer.NormalKind,'part','tint'])m.setVerticesBuffer(from.getVertexBuffer(kind)!,false)
   share(m,from)
   m.isPickable=false;m.alwaysSelectAsActiveMesh=true;m.doNotSyncBoundingInfo=true
   m.thinInstanceSetBuffer('matrix',this.buf,16,false)
   m.setEnabled(false);light.order(m,turn)
   return m
 }
 place(x:number,y:number,z:number,yaw:number,scale:number,row:number,flash:number,variation:number,coverage:number,veiled:boolean){
   const m=this.buf,s=Math.sin(yaw)*scale,c=Math.cos(yaw)*scale
   m[0]=c;m[1]=0;m[2]=-s;m[3]=row;m[4]=0;m[5]=scale;m[6]=0;m[7]=flash
   m[8]=s;m[9]=0;m[10]=c;m[11]=variation;m[12]=x;m[13]=y;m[14]=z;m[15]=coverage
   const coat=coverage<.999?this.light.figure:this.light.whole
   if(this.body.material!==coat)this.body.material=coat
   this.body.setEnabled(true);this.body.thinInstanceBufferUpdated('matrix')
   this.veil.setEnabled(veiled)
   if(veiled)this.veil.thinInstanceBufferUpdated('matrix')
 }
 hide(){
   if(this.body.isEnabled())this.body.setEnabled(false)
   if(this.veil.isEnabled())this.veil.setEnabled(false)
 }
 /** Draw it once at no size, so that its buffers are on the card before play. */
 prime(){this.place(0,-60,0,0,0,0,0,0,1,true)}
 dispose(){
   if(this.light.veiled===this.veil)this.light.veiled=undefined
   for(const m of [this.body,this.veil,this.cut])if(m){this.light.forget(m);m.dispose()}
 }
}
/** The same triangles for another mesh. Babylon counts who uses the corners
 * but not who uses the triangles, so say so, or the first to go takes them. */
function share(m:Mesh,from:Mesh){
 const index=from.geometry!.getIndexBuffer()!
 index.references++
 m.geometry!.setIndexBuffer(index,from.getTotalVertices(),from.getTotalIndices())
}
/** How a body stands in the way of the lens: half its breadth, and its height. */
const breadth=(u:Fighter)=>u.look==='troll'?1.36:u.mounted?1.25:.89
const height=(u:Fighter)=>u.look==='troll'?3.7:u.mounted?3.8:2.72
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
 private bearings=new Bearings()
 private proxies=new Map<Look,Batch>()
 private proxyShadows=false
 private own=new Map<string,Own>()
 /** What each champion wears while the player leads him: weapon and colours. */
 private worn=new Map<Look,[arm:number,dye:number]>()
 /** Outfits still to be made, and those the card has not seen yet. */
 private sewing:Look[]=[];private fresh:Own[]=[]
 /** How far the lens has drawn back from a press of bodies, and how plainly
  * the hidden part of the player shows. The view sets both on each frame. */
 crowd=0;outline=0
 private warm=30
 readonly data=new Float32Array(ROWS*PITCH)
 readonly palette:RawTexture
 private samples=new Map<number,TrailSample[]>()
 private lastBattle:Battle|null=null
 private made=new Uint8Array(48);private line:Fighter[]=[];private known:Fighter[]=[];private away:number[]=[]
 private tip:Vec={x:0,y:0,z:0}
 private fork:Lever
 private household=new Household()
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
   for(const look of ['raider','climber','pikeman','warden','horse','serin','tor','kesh','vela','rider','vark','runner','rusk','gorv','goblin','hillman','mauler','bowman','troll'] as Look[]){
     for(let k=0;k<3;k++){this.group(look,k as Lod);if(k||!ranks.has(look))this.group(look,k as Lod,false,true)}
     if(ranks.has(look)){this.group(look,0,true);this.group(look,0,true,true)}
   }
   const raider=this.group('raider',0).mesh
   light.fitted.push([light.whole,raider],[light.figure,raider])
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
   for(const own of this.own.values())this.shade(own)
 }
 /** The player throws a shadow himself only where no proxy does it for him. */
 private shade(own:Own){
   const list=this.light.shadow.renderList!,i=list.indexOf(own.body)
   const wanted=!this.proxyShadows||!this.proxies.has(own.look)
   if(wanted&&i<0)this.light.cast(own.body,true)
   else if(!wanted&&i>=0)list.splice(i,1)
 }
 private self(look:Look){
   const [arm,dye]=this.worn.get(look)??[0,0],key=arm||dye?look+arm+dye:look
   let own=this.own.get(key)
   if(!own){
     const from=this.group(look,0).mesh,cut=arm||dye?this.tailor(look,arm,dye,from):undefined
     own=new Own(this.light,look,cut??from,cut)
     this.own.set(key,own);this.shade(own);this.fresh.push(own)
   }
   return own
 }
 /** The mesh of one outfit. It is never drawn itself. New colours alone need
  * only their own buffer, and the shape stays the one the ranks use. */
 private tailor(look:Look,arm:number,dye:number,from:Mesh){
   const m=new Mesh(look+' / outfit '+arm+dye,this.light.scene),get=(kind:string)=>from.getVerticesData(kind) as Float32Array
   const P=VertexBuffer.PositionKind,N=VertexBuffer.NormalKind
   const own={positions:get(P),normals:get(N),joints:get('part'),colors:get('tint'),indices:from.getIndices() as Uint16Array},g=outfit(look,arm,dye,own)
   if(arm){
     m.setVerticesData(P,g.positions,false,3);m.setVerticesData(N,g.normals,false,3)
     m.setVerticesData('part',g.joints,false,1);m.setVerticesData('tint',g.colors,false,4)
     m.setIndices(g.indices)
   }else{
     for(const kind of [P,N,'part'])m.setVerticesBuffer(from.getVertexBuffer(kind)!,false)
     m.setVerticesData('tint',g.colors,false,4);share(m,from)
   }
   m.setEnabled(false);m.isPickable=false
   return m
 }
 /** Dress one champion. Only the player's own figure ever shows it. */
 wear(look:Look,arm:number,dye:number){
   const [a,d]=this.worn.get(look)??[0,0]
   if(a!==arm||d!==dye){this.worn.set(look,[arm,dye]);this.sewing.push(look)}
   if(look==='rider')this.wear('horse',0,dye)
 }
 /** Dress every champion of a side as these books say, and forget the rest.
  * In a battle of lent champions the weapons are lent and the colours his own. */
 outfit(arms:Book,dyes:Book=arms,side?:string){
   for(const who of champions)if(!side||kits[who].side===side)this.wear(who,arms[who]?.arm??0,dyes[who]?.dye??0)
 }
 /** Make whatever is still missing. A page may let this run over many frames,
  * one outfit in each. A battle waits for all, so that none is made in play. */
 sew(all=false){
   do{
     const look=this.sewing.pop()
     if(!look)break
     this.self(look)
   }while(all)
   if(this.sewing.length)return
   for(const [key,own] of this.own){
     const [arm,dye]=this.worn.get(own.look)??[0,0]
     if(key!==own.look&&key!==own.look+arm+dye){own.dispose();this.own.delete(key)}
   }
 }
 private group(look:Look,lod:Lod,plain=false,fallen=false):Batch{
   const k=look+lod+(plain?'p':'')+(fallen?'f':'')
   let batch=this.batches.get(k)
   if(!batch){batch=new Batch(this.light,look,lod,false,plain,fallen?this.group(look,lod,plain).mesh:undefined);this.batches.set(k,batch)}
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
 /** Whether the shadow of a body outside the picture can fall inside it. The
  * body is swept down the light as far as the lowest ground. Every visible
  * point it darkens lies in that swept tube, so a tube wholly beyond one side
  * of the view shows nothing. */
 private shadeSeen(x:number,y:number,z:number,r:number){
   const n=this.light.skyLight,f=this.dir,t=(y+r+11)/Math.max(.05,n.y)
   const s=Math.sqrt(Math.max(.01,1-f.y*f.y)),w=this.cullWidth,v=this.cullHeight
   const nx=x-this.eye.x,ny=y-this.eye.y,nz=z-this.eye.z
   const a=nx*f.x+ny*f.y+nz*f.z,b=a-t*(n.x*f.x+n.y*f.y+n.z*f.z)
   r+=.4
   if(a< -r&&b< -r)return false
   const p=(nx*f.z-nz*f.x)/s,q=p-t*(n.x*f.z-n.z*f.x)/s,m=r*Math.sqrt(1+w*w)
   if(p>a*w+m&&q>b*w+m||p< -a*w-m&&q< -b*w-m)return false
   const g=(ny-f.y*a)/s,h=(ny-t*n.y-f.y*b)/s,k=r*Math.sqrt(1+v*v)
   return !(g>a*v+k&&h>b*v+k||g< -a*v-k&&h< -b*v-k)
 }
 private character(u:Fighter,b:Battle,time:number,alpha:number){
   // Once he lies still the battle has him on its list of the fallen.
   if(!u.alive&&!u.player&&u.dead>=SETTLED)return
   const scale=stature(u),man=this.bearings.of(u,time,alpha,scale),{x,z}=man
   // The simulation has a smooth grade. A rigid board spans the high
   // corners of successive half-metre treads until it leaves the stairs.
   const lift=u.flight?.type==='slide'?.226*smooth((z+21.46)*2.4):0
   const y=man.y+lift
   const d=Math.hypot(x-this.eye.x,y+1-this.eye.y,z-this.eye.z)
   const mid=y+(u.mounted?1.5:u.look==='troll'?2:1),reach=u.mounted?2.9:u.look==='pikeman'?3.1:u.look==='troll'?3.6:1.65
   const inside=this.inView(x,mid,z,reach)
   if(!inside&&(d>18||!u.player&&!this.shadeSeen(x,mid,z,reach))||!u.player&&d<.93)return
   let coverage=u.player?this.playerCoverage:1
   if(!u.player){
     const p=b.player,ex=x-this.eye.x,ez=z-this.eye.z,dx=p.x-this.eye.x,dz=p.z-this.eye.z
     const t=cap((ex*dx+ez*dz)/(dx*dx+dz*dz+.001))
     const lateral=Math.hypot(ex-t*dx,ez-t*dz)
     const zline=mix(this.eye.y,p.y+(p.mounted?1.85:1.05),t)-y
     // In a press the lane to the player opens wider. Every edge is soft, or
     // a soldier who circles him would blink on and off.
     const radius=(breadth(u)+.38*(1-t))*(1+.26*this.crowd),tall=height(u)
     const within=this.light.stage?0:smooth((1-t)*Math.hypot(dx,dz)/.34)*smooth((zline+.63)/.36)*smooth((tall-zline)/.36)
     coverage=1-within*(1-smooth((lateral-.77*radius)/(.37*radius)))
     // A body right at the lens fades before it can fill the frame.
     const lens=Math.hypot(ex,ez,this.eye.y-y-cap(this.eye.y-y,.3,tall-.85))-breadth(u)+.89
     coverage*=smooth((lens-1.18)/1.04)
   }
   // Those who fade for the lens alone keep their shadow on the ground.
   const faded=!u.player&&coverage<.044
   if(faded&&(!this.proxyShadows||!this.proxies.has(u.look)))return
   if(u.arriving&&u.timeAlive<1)coverage*=smooth(u.timeAlive)
   if(u.away>0)coverage*=1-smooth(u.away*1.3-.3)
   if(coverage<=.015&&!faded)return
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
   const yaw=man.yaw,p=man.pose,progress=p.progress
   if(lod===0&&!u.link&&(!u.flight||u.flight.type==='slide')&&!u.mounted){
     const sn=Math.sin(yaw)*.2,cs=Math.cos(yaw)*.2,f=b.field
     const side=f.height(x+cs,z-sn)-f.height(x-cs,z+sn)
     const ahead=f.height(x+sn,z+cs)-f.height(x-sn,z-cs)
     if(Math.abs(side)<.27)p.slopeX=side*2.5
     if(Math.abs(ahead)<.27)p.slopeZ=ahead*2.5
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
   // Locked-up men were disarmed: joints 15 and 16 are the weapon and the shield.
   if(u.company==='captive')this.data.fill(0,row*PITCH+15*12,row*PITCH+17*12)
   if(end)this.fork.place(this.data,row*PITCH,x,y,z,yaw,end)
   const flash=u.hurt>0?(u.hurt/.22)**2*(u.source===0?b.focus===u?1:.46:.24):u.buff>0&&u.alive?-.55:0
   const danger=!b.has('dark')&&warningArc(b,u)
   const variation=variationOf(u.player?u.guise:u.id)+(u.player?2:danger?4:0)
   const veiled=u.player&&(this.outline>.01&&u.alive||this.warm>0)
   if(u.player)this.self(look).place(x,y,z,yaw,scale,row,flash,variation,coverage,veiled)
   else if(!faded&&(inside||!shade))model.add(x,y,z,yaw,scale,row,flash,variation,coverage)
   if(shade)shade.add(x,y,z,yaw,scale,row,flash,variation,coverage)
   // Trail samples come from the weapon joint in the submitted pose, including
   // each hero's handedness, camera interpolation and mounted reach.
   // Her light hangs at one height on every staff.
   if(u.role==='vela'&&u.alive&&inside&&!end&&bladeTip(u.role,0,this.data,row*PITCH,this.tip)){
     const sn=Math.sin(yaw)*scale,cs=Math.cos(yaw)*scale
     this.beacons.push({x:x+this.tip.x*cs+this.tip.z*sn,y:y+this.tip.y*scale,z:z+this.tip.z*cs-this.tip.x*sn})
   }
   const swinging=u.action==='swing'||u.role==='tor'&&u.action==='cast'
   if(inside&&d<15&&lod!==2&&swinging&&progress>.28&&progress<.81&&u.alive&&coverage>.25
      &&bladeTip(look,u.variant,this.data,row*PITCH,this.tip,u.player?this.worn.get(look)?.[0]:0)){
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
     if(u.player)this.self('horse').place(x,y,z,yaw,scale,row,flash*.55,variation,coverage,veiled)
     else if(!faded&&(inside||!proxy))this.group('horse',lod).add(x,y,z,yaw,scale,row,flash*.55,variation,coverage)
     if(proxy)proxy.add(x,y,z,yaw,scale,row,flash*.55,variation,coverage)
   }
 }
 /** The fallen lie as they fell. Each is solved once and only copied after
  * that, so a hundred of them cost less than a few who still stand. */
 private lying=new WeakMap<Body,{man:Fighter;data:Float32Array}>()
 private lay(v:Body){
   let had=this.lying.get(v)
   if(!had){
     const man=new Fighter(v.player?1:v.id,v.role,v.side);man.assault=v.assault;man.mounted=v.mounted
     const data=new Float32Array(PITCH*(v.mounted?2:1))
     const p:Pose={time:v.id*.231,stride:0,speed:0,action:'fall',progress:1,variant:v.variant,aim:0,mounted:v.mounted,style:v.id,hitSide:v.hitSide,fell:v.mounted?0:v.variant&3,scale:stature(man)}
     pose(man.look,p,data,0)
     if(v.mounted)pose('horse',p,data,PITCH)
     this.lying.set(v,had={man,data})
   }
   return had
 }
 private fallen(b:Battle,time:number){
   const quality=this.light.options.preset,most=quality==='low'?26:quality==='high'?96:62,list=b.aftermath.bodies
   for(let i=list.length-1,n=0;i>=0&&n<most;i--,n++){
     const v=list[i],x=v.x,z=v.z,far=Math.hypot(x-this.eye.x,v.y+.4-this.eye.y,z-this.eye.z)
     if(far<.93||this.rows>ROWS-94||!this.inView(x,v.y+.5,z,v.mounted?2.9:v.assault==='troll'&&v.role==='raider'?3.6:1.9))continue
     // The oldest thin out as newer ones come, instead of going all at once.
     const left=b.aftermath.left(v,time),there=smooth(left*1.4)*cap((most-n)/5)
     if(there<.02)continue
     const {man,data}=this.lay(v),look=man.look,lod:Lod=far<(quality==='low'?4:7)?0:far<(quality==='low'?14:24)?1:2
     const y=v.y-(1-smooth(left*1.2))*.34,scale=stature(man),dye=variationOf(v.player?v.guise:v.id),row=this.rows
     this.rows+=v.mounted?2:1
     this.data.set(data,row*PITCH);this.visible++
     this.group(look,lod,lod===0&&ranks.has(look),true).add(x,y,z,v.yaw,scale,row,0,dye,there)
     if(v.mounted)this.group('horse',lod,false,true).add(x,y,z,v.yaw,scale,row+1,0,dye,there)
   }
 }
 private formation(b:Battle,time:number){
   if(this.poolKey!==b.m.density+'_'+b.m.seed)this.generate(b)
   const hosts=(['raider','pikeman','goblin','raider','hillman'] as const).map(k=>this.group(k,2)),riders=this.group('warden',2),horse=this.group('horse',2)
   const d=b.d,day=d.phase==='dawn',late=d.phase==='sortie'||day
   const flow=d.phase==='rain'?0:smooth((b.time-d.rainTime)/18)
   // The night's last picture has the riders come over the crest once more.
   const s=b.stage.shown,shown=s?.kind==='ending'?time-s.since:-1
   const ridden=shown>=0&&b.stage.ending==='riders'?shown*1.2+5:d.elapsed
   const r0=this.rows
   // A step of the march is worked out when the first man in view takes it.
   const tribes=['raider','pikeman','goblin','hillman'] as const,made=this.made.fill(0)
   this.rows+=48
   let ride0=this.rows
   if(day)for(let k=0;k<12;k++){
     const p:Pose={time:time+k*.13,stride:k/12,speed:smooth(ridden-2.46)*(1-smooth((ridden-13.5)/4.8)),action:'ride',progress:0,variant:k%3,aim:0,mounted:true}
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
   // A beaten host turns and runs, company by company.
   const flight=b.stage.ending==='rout'?shown:-1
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
     if(flight>0){
       const t=flight-m.phase*.7-(m.column*7%5)*.16
       yaw+=(Math.PI-.3*m.jitter)*smooth(t/.5);if(t>.3)z+=(t-.3)*(3.7+m.phase)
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
     const offset=Math.floor(((time*(flight>0?1.35:.91)+m.phase)%1)*12)
     // Each column marches under one chief, and the chiefs do not mix.
     const tribe=m.column%5,march=[0,1,2,0,3][tribe]
     const step=march*12+offset
     if(!made[step]){
       made[step]=1
       pose(tribes[march],{time:time+offset*.27,stride:offset/12,speed:flight>.6?.95:flow*.53,action:'idle',progress:0,variant:offset%3,aim:0,mounted:false},this.data,(r0+step)*PITCH)
     }
     hosts[tribe].add(x,y-.044,z,yaw,m.scale,r0+step,0,m.phase,fade)
     if(distance<38)this.ground(x,y,z,.806*m.scale)
     this.visible++;this.background++
     if(m.torch)this.stars.push({x:x+.37,y:y+m.scale*2.13+.095*Math.sin(time*7+m.jitter),z,scale:(.34+m.phase*.27)*fade*(1-.51*d.dawn),fire:true})
   }
   if(day){
     const speed=smooth((ridden-2.17)/1.49)*(1-smooth((ridden-13.8)/4.3))
     const phase=ridden<2.2?0:Math.min(15.3,ridden-2.2)
     for(let j=0;j<180;j++){
       const file=j%30,rank=Math.floor(j/30),seed=Math.sin(j*5.823)
       const rush=smooth((ridden-2.45-j%3*.68-rank*.18)/12.5)
       const turnOut=smooth((ridden-9.3-rank*.48)/9)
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
   if(this.lastBattle!==b){this.lastBattle=b;this.samples.clear();this.bearings.reset()}
   this.traces.length=0;this.beacons.length=this.contactCount=this.pennants.length=0
   this.dir=dir;this.eye=eye;this.cullHeight=Math.tan(fov/2);this.cullWidth=this.cullHeight*aspect
   this.visible=this.near=this.mid=this.low=this.rows=this.background=0;this.stars.length=0
   for(const t of this.batches.values())t.clear()
   for(const t of this.proxies.values())t.clear()
   for(const own of this.own.values())own.hide()
   if(this.sewing.length)this.sew()
   for(const own of this.fresh)own.prime()
   this.fresh.length=0
   // The first frames under the loading veil draw it at no strength, so that
   // its pipeline is ready before the first battle.
   if(this.warm>0)this.warm--
   this.light.veil.setFloat('veil',b.player.alive?this.outline:0)
   for(const m of [this.light.figure,this.light.whole])m.setFloat('press',b.player.alive?this.crowd:0)
   // Nearest first. Whoever stands behind another is then never lit. The
   // order hardly changes from one frame to the next, so sorting is cheap.
   const away=this.away
   let same=this.line.length===b.units.length
   for(let i=0;i<b.units.length;i++){
     const u=b.units[i]
     away[u.id]=(u.x-eye.x)**2+(u.y+1-eye.y)**2+(u.z-eye.z)**2
     if(same&&this.known[i]!==u)same=false
   }
   if(!same){this.known=b.units.slice();this.line=b.units.slice()}
   this.line.sort((p,q)=>away[p.id]-away[q.id])
   for(const u of this.line)this.character(u,b,time,alpha)
   this.fallen(b,time)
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
   for(const [s,left,seed] of this.household.seen(b)){
     const y=b.field.height(s.x,s.z)+(s.lift??0),d=Math.hypot(s.x-this.eye.x,y+1-this.eye.y,s.z-this.eye.z)
     if(d>58||this.rows>=ROWS-92||!this.inView(s.x,y+1,s.z,s.look==='horse'?2:1.4))continue
     // Someone at rest gives way to a lens that has come too near.
     const near=left*(s.look==='horse'?1:smooth((d-1)/1))
     if(near<.03)continue
     const row=this.rows++,t=time+seed*1.7
     pose(s.look,{time:t,stride:0,speed:0,action:s.action,progress:s.beat?t*s.beat%1:s.hold??0,variant:seed%3,aim:0,mounted:s.look==='horse',style:seed},this.data,row*PITCH)
     if(s.bare||s.shieldless)this.data.fill(0,row*PITCH+(s.bare?15:16)*12,row*PITCH+17*12)
     this.group(s.look,d<4?0:d<19?1:2).add(s.x,y,s.z,s.yaw,1,row,0,variationOf(seed),near)
     if(this.proxyShadows&&d<19)this.proxies.get(s.look)?.add(s.x,y,s.z,s.yaw,1,row,0,variationOf(seed),near)
     this.ground(s.x,y,s.z,s.look==='horse'?1.1:.8)
   }
   this.formation(b,time)
   // Nobody reads past the last row in use, so only those rows are sent.
   const rows=this.palette.getInternalTexture()
   if(rows&&this.rows)(this.light.scene.getEngine() as Engine).updateTextureData(rows,this.data.subarray(0,this.rows*PITCH),0,0,PITCH/4,this.rows)
   for(const t of this.batches.values())t.upload(eye)
   for(const t of this.proxies.values())t.upload(eye)
 }
}
