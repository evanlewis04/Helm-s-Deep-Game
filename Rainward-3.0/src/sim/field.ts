import {at,cap,dist,sq,smooth, type Fighter,type Pt,type Side,type Vec} from './core'

import {bulkAt,furnished,roofOver} from './quarters'
import {onRoad,onUpper,roadEdge,roadY,upperZ,upper} from './roads'

// First four are the ordered assaults. A shorter approach lets the fifth
// crew crest the flank while the defender is pushing off the centre ladder.
export const LADDERS = [42,26,3,-12,22]
export const STAIRS = [37,-10]
export const FUSE = at(13,3.9)
export const BLAST_RADIUS=6, SAFE_RADIUS=8
export const blastPost=(defender:boolean)=>at(FUSE.x,defender?-15.45:14.7)
// The removable span reaches farther into the court than a radius from
// the grate. A fighter on the back edge must still receive a warning.
export const fallingSpan=(p:Vec)=>Math.abs(p.x-FUSE.x)<5&&p.z>-5.1&&p.z<3.1&&p.y>=7
export const clearOfBlast=(p:Vec)=>!fallingSpan(p)&&sq(p,FUSE)>=SAFE_RADIUS*SAFE_RADIUS
export const GATE = at(-27,3.8)
export const SIDE_ARCH = -23.64
export const FORD = at(-16,47)
export const KEEP = at(-28,-23)
/** Where a conquest is decided. */
export const HALL='The great hall'
export const RAMP = upper(-4)
export const TOP = 8
/** Grilles across the ways into the Hornburg. The garrison lifts them for its
 * own. The host is shut out until the siege has come that far. */
export interface Grille {name:string;x0:number;x1:number;z0:number;z1:number;opens:1|2|'postern'}
export const grilles:Grille[]=[
  {name:'East stair',x0:33.4,x1:40.6,z0:-7.6,z1:-5.6,opens:1},
  {name:'West stair',x0:-13.6,x1:-6.4,z0:-7.6,z1:-5.6,opens:1},
  {name:'Wall walk',x0:-18.9,x1:-17.1,z0:-5.4,z1:-3,opens:2},
  {name:'Upper ramp',x0:-18.7,x1:-16.7,z0:-33.8,z1:-24.2,opens:2},
  {name:'Side arch',x0:-24.8,x1:-22.4,z0:-.6,z1:1.4,opens:2},
  {name:'Goat stair',x0:-43.4,x1:-40,z0:.4,z1:2.4,opens:'postern'}
]
/** A narrow stair up the rock west of the causeway, to a postern that the
 * garrison trusts to be forgotten. It ends on the ledge beside the gate tower. */
export const GOAT={x0:-43,x1:-40.2,top:4,foot:20}
export const onGoat=(x:number,z:number,margin=0)=>x>=GOAT.x0-margin&&x<=GOAT.x1+margin&&z>=3&&z<=GOAT.foot
export const X0=-43, X1=47, Z0=-36, Z1=97
const W=X1-X0+1, H=Z1-Z0+1, SIZE=W*H
const ix=(x:number,z:number)=>(Math.round(z)-Z0)*W+Math.round(x)-X0
const cx=(i:number)=>i%W+X0, cz=(i:number)=>Math.floor(i/W)+Z0
export const stairX=(x:number)=>Math.abs(x-STAIRS[0])<=3||Math.abs(x-STAIRS[1])<=3
export const stair=(x:number,z:number)=>stairX(x)&&z<-5&&z>-21
export const gatePost=(x:number,z:number)=>
  z>-3.53&&z<4.2 && (x< -15.23&&x> -22.68 || x< -31.49&&x> -39.64 || x< -24.58&&x> -25.24&&z<3.05)
const stoneRings:[number,number,number][]=[[48.5,-5,5.22],[48,-31,5.98],[-43,-14,5.38],[-20,-40,5.76],[-39,-38,6.38],[28,-41,5.51],[7,-42,4.79],[-9,-42,5.21]]
export function bastion(x:number,z:number,margin=0){
  if(x<38&&x> -13&&z>-34)return false
  for(const [cx,cz,r] of stoneRings)if((x-cx)**2+(z-cz)**2<(r+margin)**2)return true
  return false
}
/** The coping protrudes past the sloped walk surface. Crossing it at the
 * shallow end used to strand a fighter inside the side of the stairs. */
export function railHeight(x:number,z:number,margin=0){
  if(z>-21.24-margin&&z< -4.92+margin){
    const span=Math.min(Math.abs(Math.abs(x-37)-3.13),Math.abs(Math.abs(x+10)-3.13))
    if(span<.34+margin)return 1.29+8*cap((z+21)/16)
  }
  if(x<.19+margin&&x> -19.17-margin&&Math.abs(Math.abs(z-upperZ(x))-4.22)<.373+margin)
    return 1.24+8*cap(-x/19)
  if(roadEdge(x,z,margin))return roadY(z)+1.32
  return -1
}
/** The road rises from the ford in a shallow saddle. Geometry, cavalry,
 * formations, cameras and path costs all sample this height function. */
export const ridge=(x:number,z:number)=>ridgePlan(-x,z)
// Terrain artists' original survey. Only the masonry builder uses it directly.
export function ridgePlan(x:number,z:number){
  if(z<=51)return 0
  const t=smooth((z-51)/47)
  const brow=15.86+1.43*Math.sin(x*.116)+.45*Math.sin(x*.246+1.54)
    +1.46*smooth((Math.abs(x-13)-8)/27)
  const swale=Math.sin(z*.116+x*.092)*.52+Math.sin(z*.221-x*.131)*.24
  // The steepest one-metre diagonal still fits the flow graph's .7 m step.
  return t*(brow+(1-t)*2*swale)
}
export function surface(x:number,z:number,broken:boolean){
  if(z>=3){
    if(onRoad(x,z))return roadY(z)
    if(onGoat(x,z))return TOP*cap((GOAT.foot-z)/(GOAT.foot-GOAT.top))
    return ridge(x,z)
  }
  if(x<=-19)return TOP
  if(z>=-5)return broken&&x>8&&x<18 ? 0:TOP
  if(z>=-21&&stairX(x))return TOP*cap((z+21)/16)
  if(onUpper(x,z))return TOP*cap(-x/19)
  return 0
}
export function obstruction(x:number,z:number,broken:boolean,open:boolean){
  if(gatePost(x,z)||bastion(x,z,.28))return 30
  if(z>-3.7&&z<4.4&&((x+18.43)**2+z*z<14.69||(x+35.96)**2+z*z<19.63))return 26
  const coping=railHeight(x,z,.19)
  if(coping>0)return coping
  if(z>-1.04&&z<2.91&&x< -24.51&&x> -33&&!open)return 15
  // Merlons, brackets and the spaces between them are in the camera's
  // clearance index. Only the continuous low curb belongs here.
  if(Math.abs(z-2.65)<.45&&x> -16.5&&(!broken||Math.abs(x-13)>5.1))return 8.45
  if(z<-36.12||x>46.95&&z<0||x< -42.8&&z<0||x< -37&&x>GOAT.x1&&z>0&&z<3)return 24
  if(broken&&z>-9.2&&z<7&&Math.abs(x-13)>3.28&&Math.abs(x-13)<5.11&&surface(x,z,broken)===0)return .36
  return surface(x,z,broken)+bulkAt(x,z)
}
/** Nothing is seen or shot through a roof. */
const underRoof=(x:number,z:number,y:number)=>{const h=roofOver(x,z);return !!h&&y>h.y+h.eave&&y<h.y+h.ridge}
export class Ladder {
  lift=0; locked=false; cooldown=0; last=-5; control=0; pushing=0; raised=0
  haul=0;haulX=0;haulYaw=0;bearing=0;readyAt=0;hands=0;playerAscent=-1;shouldered=false
  queue:number[]=[]
  constructor(public x:number,public index:number){}
  get foot(){return at(this.x,5)}
  get top(){return at(this.x,1.7)}
}
interface Flow {
 cost:Float32Array
 next:Int16Array
 queue:Uint16Array
 queued:Uint8Array
 head:number
 tail:number
 depth:number
}
// Indices and -1 fit the signed links. Fail loudly if a bigger battlefield
// needs wider links in the future.
if(SIZE>32768)throw Error('Flow map exceeds 16-bit cell indices')
export class Field {
  broken=false;open=false
  /** The ram stands at the gate and takes up the ground there. */
  parked=true
  /** How far in the host has been let: the wall, the lower court, the high court. */
  front:0|1|2=2
  /** The forgotten door beside the gate tower has been found. */
  postern=false
  ladders=LADDERS.map((x,i)=>new Ladder(x,i))
  version=0
  private flows=new Map<string,Flow>()
  // Geometry has only eight states. Bake their read-only cell masks at
  // first load (about 476 KiB total). Ladders and searches stay per battle.
  private static masks:{heights:Float32Array,links:Uint8Array}[]=[]
  private static bars=new Map<number,Uint8Array>()
  private bars!:Uint8Array
  private heights!:Float32Array
  private links!:Uint8Array
  private deltas=[-1,1,W,-W,-1+W,1+W,-1-W,1-W]
  constructor(broken=false,open=false,parked=true){
    if(!Field.masks.length)for(let mask=0;mask<8;mask++){
      this.open=!!(mask&1);this.broken=!!(mask&2);this.parked=!(mask&4)
      this.heights=new Float32Array(SIZE);this.links=new Uint8Array(SIZE)
      this.bakeTerrain()
      Field.masks.push({heights:this.heights,links:this.links})
    }
    this.broken=broken;this.open=open;this.parked=parked;this.rebuild()
  }
  height(x:number,z:number){return surface(x,z,this.broken)}
  walkable(x:number,z:number){
    if(x<X0||x>X1||z<Z0||z>Z1||gatePost(x,z)||bastion(x,z)||furnished(x,z))return false
    if(railHeight(x,z,.308)>0)return false
    if(z>-3.6&&z<3.6&&x< -31.75&&x>GOAT.x1)return false
    if(x< -28.99&&x> -30.97&&z> -26.47&&z< -21.69)return false
    if(this.parked&&x< -29.18&&x> -31.03&&z>4.95&&z<9.13)return false
    if(z>-1.02&&z<2.95&&x< -24.57&&x> -32&&!this.open)return false
    if(x< -16&&x> -22.5&&z>-3.3&&z<3)return false
    if(this.broken&&z> -5.3&&z<3.23&&Math.abs(x-13)>3.91&&Math.abs(x-13)<5.18)return false
    if(z>1.97&&z<3&&x> -17&&!(this.broken&&Math.abs(x-13)<3.91))return false
    return true
  }
  pass(x:number,z:number,y:number,limit=.66){
    return this.walkable(x,z)&&Math.abs(this.height(x,z)-y)<limit
  }
  /** The portcullis and the two fractured shoulders can replace a previously
   * legal footing between ticks. Resolve onto the closest surviving side,
   * leaving the current action, health, cooldowns and facing intact. */
  restoreFooting(u:Fighter){
    if(!u.alive||u.link||u.flight)return
    if(this.walkable(u.x,u.z)){
      u.y=this.height(u.x,u.z)
      return
    }
    let x=u.x,z=u.z
    if(!this.open&&x< -24.57&&x> -32&&z>-1.02&&z<2.95){
      z=z<.965?-1.22:3.15
    }else if(this.broken&&Math.abs(x-13)<5.19&&z> -5.31&&z<3.24){
      // A fighter already on the ground stays below the parapet. A fighter
      // on the outermost intact block steps away from its newly broken edge.
      x=13+(x>=13?1:-1)*(u.y>4?5.37:3.72)
    }
    const q=this.nearest(x,z,u.y)
    u.x=u.px=q.x;u.z=u.pz=q.z
    u.y=u.py=this.height(q.x,q.z)
    u.decision=0
  }
  shut(g:Grille){return g.opens==='postern'?!this.postern:this.front<g.opens}
  /** A grille that is down for this army stands here. */
  barred(x:number,z:number,side:Side){
    if(side==='ward'&&x>-40)return false
    for(const g of grilles)if(x>g.x0&&x<g.x1&&z>g.z0&&z<g.z1&&(side==='ash'||g.opens==='postern')&&this.shut(g))return true
    return false
  }
  private through(a:Pt,b:Pt,side:Side){
    if(this.front===2&&this.postern)return false
    const n=Math.ceil(dist(a,b)/.55)
    for(let i=1;i<=n;i++)if(this.barred(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,side))return true
    return false
  }
  move(u:Fighter,dx:number,dz:number){
    // Whoever is caught under a grille as it comes down may still step out.
    const free=this.front===2&&this.postern||this.barred(u.x,u.z,u.side)
    const pass=(x:number,z:number)=>this.pass(x,z,u.y)&&(free||!this.barred(x,z,u.side))
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.34))
    dx/=n;dz/=n
    for(let i=0;i<n;i++){
      const x=u.x+dx,z=u.z+dz
      if(pass(x,z)){u.x=x;u.z=z}
      else if(pass(x,u.z)){u.x=x}
      else if(pass(u.x,z)){u.z=z}
      u.y=this.height(u.x,u.z)
    }
  }
  clear(a:Pt,b:Pt){
    const n=Math.ceil(dist(a,b)/.55)
    let y=this.height(a.x,a.z)
    for(let i=1;i<=n;i++){
      const t=i/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
      if(!this.pass(x,z,y))return false
      y=this.height(x,z)
    }
    return true
  }
  contact(a:Fighter,b:Fighter){
    if(a.link||b.link)return this.sight(a,b)
    return this.clear(a,b)&&!this.through(a,b,'ash')
  }
  sight(a:{x:number;y:number;z:number},b:{x:number;y:number;z:number}){
    const n=Math.ceil(dist(a,b)/.6)
    for(let i=1;i<n;i++){
      const t=i/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
      const y=a.y+1.6+(b.y-a.y-.48)*t+Math.sin(t*Math.PI)*Math.min(3,n*.045)
      if(gatePost(x,z)||bastion(x,z)||railHeight(x,z)>y||underRoof(x,z,y)||this.height(x,z)+bulkAt(x,z)>y+.05||(!this.open&&x< -24.66&&x> -32&&z>-.85&&z<2.6&&y<14))return false
    }
    return true
  }
  nearest(x:number,z:number,y?:number){
    x=cap(x,X0,X1); z=cap(z,Z0,Z1)
    if(this.walkable(x,z)&&(y==null||Math.abs(this.height(x,z)-y)<1.5))return at(x,z)
    for(let r=1;r<=18;r++)for(let i=0;i<r*8;i++){
      const a=i*Math.PI/(r*4),xx=x+Math.sin(a)*r,zz=z+Math.cos(a)*r
      if(this.walkable(xx,zz)&&(y==null||Math.abs(this.height(xx,zz)-y)<1.5))return at(xx,zz)
    }
    return at(-27,-10)
  }
  invalidate(laddersOnly=false){
    // Only the Host path maps have edges leading up the ladders. Guard
    // maps are unchanged when one catches or is pushed away. New terrain
    // (a blast or the gate opening) still evicts every path through rebuild.
    if(laddersOnly){
      for(const key of this.flows.keys())if(key.endsWith(':1'))this.flows.delete(key)
    }else this.flows.clear()
    this.version++
  }
  rebuild(preview?:Field){
    this.invalidate()
    const m=Field.masks[+this.open+2*(+this.broken)+4*(+!this.parked)]
    this.heights=m.heights;this.links=m.links
    const key=this.front*2+Number(this.postern)
    let bars=Field.bars.get(key)
    if(!bars){
      // One bit for each army that cannot pass.
      bars=new Uint8Array(SIZE)
      for(let i=0;i<SIZE;i++)bars[i]=Number(this.barred(cx(i),cz(i),'ash'))+2*Number(this.barred(cx(i),cz(i),'ward'))
      Field.bars.set(key,bars)
    }
    this.bars=bars
    if(preview&&this.broken&&preview.heights===this.heights&&preview.front===this.front){
      // Never carry ladder edges across fields. Only ordinary ground
      // routes on exactly the same wall/gate layout can be transferred.
      for(const [key,f] of preview.flows)if(!key.endsWith(':1'))this.flows.set(key,f)
      preview.flows.clear()
    }
  }
  private bakeTerrain(){
    for(let i=0;i<SIZE;i++){
      const x=cx(i),z=cz(i)
      this.heights[i]=this.walkable(x,z)?this.height(x,z):-100
    }
    for(let i=0;i<SIZE;i++){
      let bits=0
      if(this.heights[i]>-1)for(let k=0;k<8;k++){
        const j=i+this.deltas[k]
        if(j<0||j>=SIZE||Math.abs(cx(i)-cx(j))>1||Math.abs(this.heights[i]-this.heights[j])>.7)continue
        if(k>=4){
          const side=cx(j)-cx(i)
          if(Math.abs(this.heights[i+side]-this.heights[i])>.7||Math.abs(this.heights[j-side]-this.heights[j])>.7)continue
        }
        bits|=1<<k
      }
      this.links[i]=bits
    }
  }
  private floorCell(p:Pt){
    const x=cap(Math.round(p.x),X0,X1),z=cap(Math.round(p.z),Z0,Z1),i=ix(x,z)
    const h=this.height(p.x,p.z)
    // Match the step used by move(). Near the sloping causeway a point
    // below its edge can round to the deck a metre above the soldier.
    if(Math.abs(this.heights[i]-h)<.66)return i
    let best=-1,b=Infinity
    for(let a=Math.max(X0,x-5);a<=Math.min(X1,x+5);a++)for(let c=Math.max(Z0,z-5);c<=Math.min(Z1,z+5);c++){
      let d=(p.x-a)**2+(p.z-c)**2
      const j=ix(a,c)
      if(this.heights[j]<-1)continue
      d+=Math.abs(this.heights[j]-h)*5
      if(d<b){b=d;best=j}
    }
    return best
  }
  private flow(dest:number,climb:boolean,start:number,side:Side):Flow{
    const key=dest+':'+(climb?1:side==='ash'?2:0),bar=side==='ash'?1:2
    let f=this.flows.get(key)
    if(!f){
      if(this.flows.size>72)this.flows.delete(this.flows.keys().next().value!)
      const cost=new Float32Array(SIZE),next=new Int16Array(SIZE)
      const queue=new Uint16Array(SIZE),queued=new Uint8Array(SIZE)
      cost.fill(1e6);next.fill(-1)
      cost[dest]=0;queue[0]=dest;queued[dest]=1
      f={cost,next,queue,queued,head:0,tail:1,depth:0}
      this.flows.set(key,f)
    }
    if(f.head===f.tail||f.cost[start]<=f.depth)return f
    const {cost,next,queue,queued}=f
    let {head,tail,depth}=f
    const improve=(i:number,j:number,d:number)=>{
      if(cost[j]<d+.001)return
      cost[j]=d;next[j]=i
      if(!queued[j]){queued[j]=1;queue[tail++%SIZE]=j}
    }
    // Preserve the queue and the original tie order between calls. After
    // d breadth rounds all paths of at most d edges have been considered.
    // Each step costs at least one, including a diagonal or ladder. A route
    // costing <=d and its predecessors cannot change on any later round.
    // Stop there until a more distant soldier needs this destination.
    while(head<tail&&cost[start]>depth){
      const end=tail
      while(head<end){
        const i=queue[head++%SIZE]
        queued[i]=0
        const bits=this.links[i]
        for(let k=0;k<8;k++)if(bits&(1<<k)&&!(this.bars[i+this.deltas[k]]&bar))improve(i,i+this.deltas[k],cost[i]+(k>=4?1.414:1))
        if(climb&&cz(i)===1)for(const l of this.ladders){
          if(l.locked&&l.x===cx(i))improve(i,ix(l.x,5),cost[i]+10)
        }
      }
      depth++
    }
    f.head=head;f.tail=tail;f.depth=depth
    return f
  }
  next(a:Pt,b:Pt,side:Side,canClimb=true):Pt {
    const d=sq(a,b)
    if(d<12*12&&this.clear(a,b)&&!this.through(a,b,side))return b
    const i=this.floorCell(a),j=this.floorCell(b)
    if(i<0||j<0)return b
    const f=this.flow(j,canClimb&&side==='ash',i,side)
    if(f.next[i]<0)return b
    let n=i
    for(let k=0;k<6;k++){
      const v=f.next[n]
      if(v<0)break
      if(Math.abs(cz(v)-cz(n))>1)return at(cx(n),cz(n))
      if(k>0&&(!this.clear(a,at(cx(v),cz(v)))||this.through(a,at(cx(v),cz(v)),side)))break
      n=v
    }
    return at(cx(n),cz(n))
  }
  /** Give a human a visible corner to aim for when their actual order lies
   * behind a wall. Follow the same directed route as the column, including
   * newly available ladder edges. Never suggest walking over the parapet. */
  guide(a:Pt,b:Pt,side:Side){
    if(this.clear(a,b)&&!this.through(a,b,side))return null
    const start=this.floorCell(a),end=this.floorCell(b)
    if(start<0||end<0)return null
    const {next,cost}=this.flow(end,side==='ash',start,side)
    if(cost[start]>1e5)return null
    let cell=start
    let hook=false
    for(let i=0;i<24;i++){
      const to=next[cell]
      if(to<0)break
      if(Math.abs(cz(to)-cz(cell))>1){hook=true;break}
      if(!this.clear(a,at(cx(to),cz(to))))break
      cell=to
    }
    if(cell===start&&!hook)return null
    const x=cx(cell),z=cz(cell)
    const stairs=z<=-4&&z>=-22&&stairX(x)
    const ramp=onUpper(x,z,2)
    const tag=hook?'Climb here':stairs?x<0?'West stair':'East stair':ramp?'Upper ramp':onGoat(x,z,1)?'Goat stair':
      this.broken&&Math.abs(x-13)<5.5&&Math.abs(z)<8?'Breach':
      x< -22&&x> -25&&Math.abs(z)<5?'Side passage':
      onRoad(x,z,.5)&&z>4?'Causeway':'Route'
    return {x,z,tag,hook}
  }
  pathLength(a:Pt,b:Pt,side:Side){
    const i=this.floorCell(a),j=this.floorCell(b)
    return i<0||j<0?Infinity:this.flow(j,side==='ash',i,side).cost[i]
  }
}
