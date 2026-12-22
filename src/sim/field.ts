import {at,cap,dist,sq,smooth, type Fighter,type Pt,type Side} from './core'

export const LADDERS = [-42,-26,-3,12]
export const STAIRS = [-37,10]
export const FUSE = at(-13,3.9)
export const GATE = at(27,3.8)
export const SIDE_ARCH = 23.64
export const FORD = at(16,47)
export const KEEP = at(28,-23)
export const RAMP = at(4,-29)
export const TOP = 8
export const X0=-47, X1=43, Z0=-36, Z1=97
const W=X1-X0+1, H=Z1-Z0+1, SIZE=W*H
const ix=(x:number,z:number)=>(Math.round(z)-Z0)*W+Math.round(x)-X0
const cx=(i:number)=>i%W+X0, cz=(i:number)=>Math.floor(i/W)+Z0
export const stairX=(x:number)=>Math.abs(x-STAIRS[0])<=3||Math.abs(x-STAIRS[1])<=3
export const stair=(x:number,z:number)=>stairX(x)&&z<-5&&z>-21
export const gatePost=(x:number,z:number)=>
  z>-3.53&&z<4.2 && (x>15.23&&x<22.68 || x>31.49&&x<39.64 || x>24.58&&x<25.24&&z<3.05)
const stoneRings:[number,number,number][]=[[-48.5,-5,5.22],[-48,-31,5.98],[43,-14,5.38],[20,-40,5.76],[39,-38,6.38],[-28,-41,5.51],[-7,-42,4.79],[9,-42,5.21]]
export function bastion(x:number,z:number,margin=0){
  if(x>-38&&x<13&&z>-34)return false
  for(const [cx,cz,r] of stoneRings)if((x-cx)**2+(z-cz)**2<(r+margin)**2)return true
  return false
}
/** The coping protrudes past the sloped walk surface. Crossing it at the
 * shallow end used to strand a fighter inside the side of the stairs. */
export function railHeight(x:number,z:number,margin=0){
  if(z>-21.24-margin&&z< -4.92+margin){
    const span=Math.min(Math.abs(Math.abs(x+37)-3.13),Math.abs(Math.abs(x-10)-3.13))
    if(span<.34+margin)return 1.29+8*cap((z+21)/16)
  }
  if(x>-.19-margin&&x<19.17+margin&&Math.abs(Math.abs(z+29)-4.22)<.373+margin)
    return 1.24+8*cap(x/19)
  return -1
}
export const ridge=(x:number,z:number)=>smooth((z-59)/39)*(16+1.8*Math.sin(x*.12))
export function surface(x:number,z:number,broken:boolean){
  if(z>=3){
    if(x>=22&&x<=32&&z<37)return TOP*cap((37-z)/32)
    return ridge(x,z)
  }
  if(x>=19)return TOP
  if(z>=-5)return broken&&x>-18&&x<-8 ? 0:TOP
  if(z>=-21&&stairX(x))return TOP*cap((z+21)/16)
  if(z>=-33&&z<=-25)return TOP*cap(x/19)
  return 0
}
export function obstruction(x:number,z:number,broken:boolean,open:boolean){
  if(gatePost(x,z)||bastion(x,z,.28))return 30
  if(z>-3.7&&z<4.4&&((x-18.43)**2+z*z<14.69||(x-35.96)**2+z*z<19.63))return 26
  if(z>4.3&&z<37&&Math.abs(Math.abs(x-27)-5.16)<.47)return surface(27,z,broken)+1.32
  const coping=railHeight(x,z,.19)
  if(coping>0)return coping
  if(z>-1.04&&z<2.91&&x>24.51&&x<33&&!open)return 15
  if(Math.abs(z-2.65)<.45&&x<16.5&&(!broken||Math.abs(x+13)>5.1))return 9.2
  if(z<-36.12||x<-46.95&&z<0||x>42.8&&z<0||x>37&&z>0&&z<3)return 24
  return surface(x,z,broken)
}
export class Ladder {
  lift=0; locked=false; cooldown=0; last=-5; control=0; pushing=0; raised=0
  constructor(public x:number,public index:number){}
  get foot(){return at(this.x,5)}
  get top(){return at(this.x,1.7)}
}
interface Flow {cost:Float32Array; next:Int32Array}
export class Field {
  broken=false;open=false
  ladders=LADDERS.map((x,i)=>new Ladder(x,i))
  version=0
  private flows=new Map<string,Flow>()
  private heights=new Float32Array(SIZE)
  private links=new Uint8Array(SIZE)
  private deltas=[1,-1,W,-W,1+W,-1+W,1-W,-1-W]
  private q=new Int32Array(SIZE*2)
  private queued=new Uint8Array(SIZE)
  constructor(){this.rebuild()}
  height(x:number,z:number){return surface(x,z,this.broken)}
  walkable(x:number,z:number){
    if(x<X0||x>X1||z<Z0||z>Z1||gatePost(x,z)||bastion(x,z))return false
    if(railHeight(x,z,.308)>0)return false
    if(z>-3.6&&z<3.6&&x>31.75)return false
    if(x>28.99&&x<30.97&&z> -26.47&&z< -21.69)return false
    if(x>29.18&&x<31.03&&z>4.95&&z<9.13)return false
    if(z>-1.02&&z<2.95&&x>24.57&&x<32&&!this.open)return false
    if(x>16&&x<22.5&&z>-3.3&&z<3)return false
    if(this.broken&&z> -5.3&&z<3.23&&Math.abs(x+13)>3.91&&Math.abs(x+13)<5.18)return false
    if(z>1.97&&z<3&&x<17&&!(this.broken&&Math.abs(x+13)<3.91))return false
    return true
  }
  pass(x:number,z:number,y:number,limit=.66){
    return this.walkable(x,z)&&Math.abs(this.height(x,z)-y)<limit
  }
  move(u:Fighter,dx:number,dz:number){
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.34))
    dx/=n;dz/=n
    for(let i=0;i<n;i++){
      const x=u.x+dx,z=u.z+dz
      if(this.pass(x,z,u.y)){u.x=x;u.z=z}
      else if(this.pass(x,u.z,u.y)){u.x=x}
      else if(this.pass(u.x,z,u.y)){u.z=z}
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
    return this.clear(a,b)
  }
  sight(a:{x:number;y:number;z:number},b:{x:number;y:number;z:number}){
    const n=Math.ceil(dist(a,b)/.6)
    for(let i=1;i<n;i++){
      const t=i/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t
      const y=a.y+1.6+(b.y-a.y-.48)*t+Math.sin(t*Math.PI)*Math.min(3,n*.045)
      if(gatePost(x,z)||bastion(x,z)||railHeight(x,z)>y||this.height(x,z)>y+.05||(!this.open&&x>24.66&&x<32&&z>-.85&&z<2.6&&y<14))return false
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
    return at(27,-10)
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
  rebuild(){
    this.invalidate()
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
    if(Math.abs(this.heights[i]-h)<1.5)return i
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
  private flow(dest:number,climb:boolean):Flow{
    const key=dest+':'+(+climb), cached=this.flows.get(key)
    if(cached)return cached
    if(this.flows.size>72)this.flows.delete(this.flows.keys().next().value!)
    const cost=new Float32Array(SIZE),next=new Int32Array(SIZE)
    cost.fill(1e6);next.fill(-1)
    const q=this.q,inQ=this.queued
    let head=0,tail=0
    cost[dest]=0; q[tail++]=dest;inQ[dest]=1
    const improve=(i:number,j:number,d:number)=>{
      if(cost[j]<d+.001)return
      cost[j]=d; next[j]=i
      if(!inQ[j]){inQ[j]=1;q[tail++%q.length]=j}
    }
    while(head<tail){
      const i=q[head++%q.length]
      inQ[i]=0
      const bits=this.links[i]
      for(let k=0;k<8;k++)if(bits&(1<<k))improve(i,i+this.deltas[k],cost[i]+(k>=4?1.414:1))
      if(climb&&cz(i)===1)for(const l of this.ladders){
        if(l.locked&&l.x===cx(i))improve(i,ix(l.x,5),cost[i]+10)
      }
    }
    const f={cost,next}
    this.flows.set(key,f)
    return f
  }
  next(a:Pt,b:Pt,side:Side):Pt {
    const d=sq(a,b)
    if(d<12*12&&this.clear(a,b))return b
    const i=this.floorCell(a),j=this.floorCell(b)
    if(i<0||j<0)return b
    const f=this.flow(j,side==='ash')
    if(f.next[i]<0)return b
    let n=i
    for(let k=0;k<6;k++){
      const v=f.next[n]
      if(v<0)break
      if(Math.abs(cz(v)-cz(n))>1)return at(cx(n),cz(n))
      if(k>0&&!this.clear(a,at(cx(v),cz(v))))break
      n=v
    }
    return at(cx(n),cz(n))
  }
  pathLength(a:Pt,b:Pt,side:Side){
    const i=this.floorCell(a),j=this.floorCell(b)
    return i<0||j<0?Infinity:this.flow(j,side==='ash').cost[i]
  }
}
