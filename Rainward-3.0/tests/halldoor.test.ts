import assert from 'node:assert/strict'
import test from 'node:test'
import {NullEngine} from '@babylonjs/core/Engines/nullEngine'
import {Scene} from '@babylonjs/core/scene'
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer'
import type {Mesh} from '@babylonjs/core/Meshes/mesh'
import {Battle} from '../src/sim/battle'
import {defaultMatch,type Match} from '../src/sim/core'
import {HALL} from '../src/sim/field'
import {Clearance} from '../src/render/clearance'

Object.assign(globalThis,{location:new URL('file:///rainward.html')})
const {Fortress}=await import('../src/render/fortress')
const {HallDoor,doorPose,gleam,lastBlow,swing}=await import('../src/render/halldoor')
const boxes:{group:string;x:number;y:number;z:number}[]=[]
const clearance=new Clearance(),add=clearance.add.bind(clearance)
clearance.add=(group,x,y,z,...rest)=>{const n=[...clearance.bins.values()].reduce((a,l)=>a+l.length,0);add(group,x,y,z,...rest)
 if([...clearance.bins.values()].reduce((a,l)=>a+l.length,0)>n&&Math.abs(x+28)<3&&Math.abs(z+36)<.7)boxes.push({group,x,y,z})}
const light=()=>({scene:new Scene(new NullEngine()),clearance,torches:[],materials:[],surfaces:new Map(),options:{preset:'balanced'},casts:null,
 torch(){},mat(){return null},order(){},bulk(){},cast(){},plot(){}}) as never
// The index is only watched while the door's own stone is laid.
const fort=new Fortress(light()),door=fort.hall
const corners=(m:Mesh)=>m.getVerticesData(VertexBuffer.PositionKind)!
/** The faces of some meshes that a level ray into a window can meet. */
const facing=(meshes:Mesh[],x0:number,x1:number,y0:number,y1:number)=>meshes.map(m=>{
 const p=corners(m),t=m.getIndices()!,out:number[]=[]
 for(let i=0;i<t.length;i+=3){
  const [a,b,c]=[t[i]*3,t[i+1]*3,t[i+2]*3]
  if(Math.max(p[a],p[b],p[c])>x0&&Math.min(p[a],p[b],p[c])<x1&&Math.max(p[a+1],p[b+1],p[c+1])>y0&&Math.min(p[a+1],p[b+1],p[c+1])<y1)out.push(a,b,c)
 }
 return {p,t:out}
})
type Faces=ReturnType<typeof facing>
/** Where a level ray to the far wall of the court first strikes. */
const strike=(faces:Faces,x:number,y:number,from:number)=>{
 let best=-Infinity
 for(const {p,t} of faces){
  for(let i=0;i<t.length;i+=3){
   const a=t[i],b=t[i+1],c=t[i+2]
   const ux=p[b]-p[a],uy=p[b+1]-p[a+1],vx=p[c]-p[a],vy=p[c+1]-p[a+1],k=ux*vy-uy*vx
   if(Math.abs(k)<1e-9)continue
   const u=((x-p[a])*vy-(y-p[a+1])*vx)/k,v=(ux*(y-p[a+1])-uy*(x-p[a]))/k
   if(u<0||v<0||u+v>1)continue
   const z=p[a+2]+u*(p[b+2]-p[a+2])+v*(p[c+2]-p[a+2])
   if(z<from&&z>best)best=z
  }
 }
 return best
}
const walls=door.meshes[0].getScene().meshes.filter(m=>/^(Hornburg|Upper Hornburg) · (?!shade)[a-z]+$/.test(m.name)) as Mesh[]
const stone=facing(walls,-31.4,-24.6,7.9,17),leaves=()=>facing(door.meshes,-33,-23,7,18)
const conquest=(x:Partial<Match>={})=>{
 const b=new Battle({...defaultMatch,mode:'conquest',side:'ash',saga:true,length:'short',density:.4,seed:91,...x} as Match,'sortie','raider')
 b.d.index=b.d.list.findIndex(o=>o.place===HALL);b.d.begin()
 return b
}
const pose=(strain:number,blow=0,age=-1)=>({strain,blow,age,beaten:false})
const arch=(x:number,y:number,r:number)=>Math.abs(x+28)<r&&y<13+Math.sqrt(Math.max(0,r*r-(x+28)**2))

test('the shut door fills its arch and lets nothing through',()=>{
 door.settle(pose(0));const wood=leaves(),all=[...wood,...stone]
 for(let x=-31.2;x<-24.75;x+=.107)for(let y=8.05;y<16.3;y+=.13){
  const z=arch(x,y,3.26)?strike(wood,x,y,-34):strike(all,x,y,-34)
  assert.ok(z>-36.6,`${x.toFixed(2)} ${y.toFixed(2)} ${z}`)
 }
})
test('every state of the door is whole, and nothing leaves the hall or falls through its floor',()=>{
 const count=door.meshes.map(m=>m.getTotalVertices())
 for(const p of [...[0,.3,.7,1].flatMap(s=>[-1,0,1].map(b=>pose(s,b))),...Array.from({length:46},(_,i)=>pose(1,0,i*.09))]){
  door.settle(p)
  door.meshes.forEach((m,k)=>{
   const v=corners(m),n=m.getVerticesData(VertexBuffer.NormalKind)!
   assert.equal(v.length/3,count[k])
   for(let i=0;i<v.length;i+=3){
    assert.ok(Number.isFinite(v[i]+v[i+1]+v[i+2]+n[i]+n[i+1]+n[i+2]))
    assert.ok(v[i]>-33&&v[i]<-23&&v[i+1]>7.45&&v[i+1]<17&&v[i+2]>-41.2&&v[i+2]<-33.5,`${p.age} ${p.strain}: ${v[i]} ${v[i+1]} ${v[i+2]}`)
   }
  })
 }
})
test('once open the way in is clear, and the hall behind it is closed on all sides',()=>{
 door.settle(pose(1,0,9));const wood=leaves(),all=[...wood,...stone]
 for(let x=-29.9;x<-26.6;x+=.15)for(let y=8.75;y<13;y+=.2){
  assert.ok(strike(wood,x,y,-34)<-37,`${x} ${y}`)
  const wall=strike(stone,x,y,-36)
  assert.ok(wall<-38.5&&wall>-41.3,`${x} ${y} ${wall}`)
 }
 for(let x=-31.2;x<-24.75;x+=.107)for(let y=8.05;y<16.5;y+=.17)assert.ok(strike(all,x,y,-34)>-41.3)
 door.settle(pose(0));const shut=door.meshes.map(m=>Array.from(corners(m)))
 door.settle(pose(1,.6));door.settle(pose(1,0,2));door.settle(pose(0))
 assert.deepEqual(door.meshes.map(m=>Array.from(corners(m))),shut)
})
test('the camera index holds the walls of the hall and never the door',()=>{
 assert.deepEqual(boxes.filter(b=>b.group==='Hall door'),[])
 // Under the arch, between sill and springing, only the arch itself may be listed.
 assert.deepEqual(boxes.filter(b=>b.y>8.3&&b.y<13&&Math.abs(b.x+28)<2.8&&b.z<-35.4),[])
 const has=(x:number,y:number,z:number)=>[...clearance.bins.values()].some(l=>l.some(b=>!b.round&&Math.abs(x-b.x)<b.a-.2&&Math.abs(z-b.z)<b.b-.2&&y>b.y0&&y<b.y1))
 assert.ok(has(-32.5,12,-38)&&has(-24,12,-38)&&has(-28,12,-43));assert.ok(!has(-28.6,12,-37.2))
 for(const e of [[-26,11,-20],[-25.5,12.8,-23],[-23.5,12,-18],[-24.5,12,-16],[-27,10.5,-22]])for(const broken of [false,true])assert.ok(!clearance.blocked(e[0],e[1],e[2],broken))
})
test('the door does what the battle says and remembers nothing',()=>{
 const b=conquest(),seed=b.rng.seed
 assert.ok(b.d.storming);b.d.ash=0
 assert.equal(doorPose(b,b.time).strain,0)
 b.d.ash=.6
 const p=doorPose(b,b.time);assert.equal(p.strain,.6);assert.equal(p.age,-1)
 // Without a man of the host near the hall nobody beats on it.
 for(const u of b.units)if(u.side==='ash')u.z=40
 assert.equal(doorPose(b,b.time).beaten,false)
 Object.assign(b.player,{x:-27,z:-22,y:8});assert.ok(doorPose(b,b.time).beaten)
 assert.ok(swing(pose(1),1)>swing(pose(.4),1)&&swing(pose(.4),1)>swing(pose(0),1));assert.equal(gleam(pose(0)),0)
 b.d.mark('ash',HALL)
 assert.equal(b.d.hallAt,b.time);assert.equal(doorPose(b,b.time).age,0);assert.ok(Math.abs(doorPose(b,b.time+1.5).age-1.5)<1e-9)
 assert.equal(doorPose(conquest(),50).age,-1)
 assert.equal(b.rng.seed,seed)
 door.update(b,b.time+9);const open=Array.from(corners(door.meshes[0]))
 door.update(conquest(),3);assert.notDeepEqual(Array.from(corners(door.meshes[0])),open)
 door.update(b,b.time+9);assert.deepEqual(Array.from(corners(door.meshes[0])),open)
 for(const side of [-1,1]){
  let last=swing(pose(1,0,0),side)
  for(let t=0;t<4;t+=1/30){const s=swing(pose(1,0,t),side);assert.ok(Math.abs(s-last)<.3&&s<1.6);last=s}
  assert.ok(last>.9)
 }
 for(let t=0,n=-1;t<40;t+=.05){const x=lastBlow(t);assert.ok(x.age>=0&&x.age<2&&x.n>=n);n=x.n}
})
test('the rear arch of the culvert belongs to the span that falls and leaves no hole in it',()=>{
 const parts=fort.arch.filter(m=>!m.name.endsWith('shade')),span=facing(parts,8,18,0,8)
 assert.ok(parts.every(m=>m.name.startsWith('Sealed spillway')))
 // Rays from the court, so near means a lower z here: look from the far side.
 const near=(x:number,y:number)=>{let best=Infinity,z=9;while((z=strike(span,x,y,z))>-9)best=z;return best}
 let bars=0,dark=0
 for(let x=8.2;x<17.9;x+=.137)for(let y=.1;y<7.5;y+=.17){
  const z=near(x,y);assert.ok(z<-4&&z>-7,`${x} ${y} ${z}`)
  if(Math.hypot(x-13,y-1.18)<1.8&&y>1.3)z<-4.8?bars++:dark++
 }
 assert.ok(bars>20&&dark>bars)
})
test('two meshes carry the whole door',()=>{
 assert.equal(door.meshes.length,2);assert.ok(new HallDoor(light()).meshes.reduce((n,m)=>n+m.getTotalIndices()/3,0)<4000)
})
