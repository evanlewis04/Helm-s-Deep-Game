import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector2,Vector3,Vector4} from '@babylonjs/core/Maths/math.vector'
import {Clearance} from '../src/render/clearance'
import {bakeLightField,nx,ny,nz,ox,oz} from '../src/render/irradiance'
import type {Battle} from '../src/sim/battle'
import type {Torch} from '../src/render/light'
import * as S from '../src/render/shaders'

// asset.ts checks the document URL. The tests exercise renderer math without
// constructing a scene, a canvas, or a GPU device.
Object.assign(globalThis,{location:new URL('file:///rainward.html')})
const {Light,cloudField}=await import('../src/render/light')

test('cloud and raindrop channels repeat deterministically with both damp and dry areas',()=>{
 const moisture=cloudField()
 assert.equal(moisture.length,4*512*512)
 assert.deepEqual(moisture,cloudField())
 const wet=moisture.filter((_,i)=>i%4===0).sort()
 assert.ok(wet[Math.floor(wet.length*.1)]/255<.3)
 assert.ok(wet[Math.floor(wet.length*.9)]/255>.62)
 assert.ok(new Set(moisture.filter((_,i)=>i%4===1)).size>100)
})

test('light field opens the spillway and removes its broken brazier while preserving other lamps',()=>{
 const world=new Clearance()
 world.add('Sealed spillway',-13,4,0,10,8,8,0)
 world.add('The broken flank',-9,2,0,1,4,2,0)
 world.add('Watch',14,4,6,8,8,8,0)
 const fires:Torch[]=[
   {x:-13,y:9,z:1,power:27,kind:'beacon',phase:0,fragile:true},
   {x:8,y:2,z:1,power:23,kind:'torch',phase:0}
 ]
 const grid=bakeLightField(world,fires)
 assert.equal(grid.length,4*nx*ny*nz)
 const at=(x:number,y:number,z:number)=>{
   const i=4*(x+ox+nx*(z+oz+y*nz))
   return [...grid.subarray(i,i+4)]
 }
 assert.deepEqual(at(40,0,30),[255,0,255,0])
 assert.ok(at(-13,3,0)[0]<at(-13,3,0)[2])
 assert.ok(at(-13,9,0)[1]>120&&at(-13,9,0)[3]===0)
 assert.ok(at(8,2,0)[1]>at(3,2,0)[1])
 assert.equal(at(8,2,0)[1],at(8,2,0)[3])
 assert.deepEqual(grid,bakeLightField(world,fires))
})

test('packed shadow depth stays within 1.13 mm and handles both clip intervals',()=>{
 assert.match(S.castSolid,/IS_NDC_HALF_ZRANGE/)
 assert.match(S.castMan,/IS_NDC_HALF_ZRANGE/)
 assert.match(S.castFrag,/bytes\.x-=bytes\.y\/255\./)
 let depthError=0
 for(let i=0;i<100001;i++){
   const d=i/100001
   const r=Math.floor(d*255),g=Math.round((d*255-r)*255)
   depthError=Math.max(depthError,Math.abs((r+g/255)/255-d)*146)
 }
 assert.ok(depthError<.00113)
})

test('moving the camera and sun keeps all three shadow maps on the texel grid',()=>{
 const tmp={center:new Vector3(),skyLight:new Vector4()}
 for(const size of [512,1536,2048])for(let i=0;i<1024;i++){
   tmp.skyLight.w=1/size
   Light.prototype['snapShadow'].call(tmp,Math.cos(i)*47,(i%32)/4,Math.sin(2*i)*92,i/1024)
   const n=new Vector3(tmp.skyLight.x,tmp.skyLight.y,tmp.skyLight.z)
   const x=Vector3.Cross(Vector3.Up(),n).normalize(),y=Vector3.Cross(n,x)
   for(const axis of [x,y]){
     const u=Vector3.Dot(tmp.center,axis)*size/68
     assert.ok(Math.abs(Math.round(u)-u)<1e-9)
   }
 }
})

test('small interpolation errors leave cloak dye and threat cues unchanged',()=>{
 assert.match(S.artFrag,/floor\(status\.y\*10\.\+\.5\)/)
 for(const state of [0,2,4])for(let step=0;step<=12;step++)for(const ulp of [-1,0,1]){
   const code=Math.fround(state+step/10+ulp*2**-20)
   const decoded=Math.floor(code*10+.5)
   assert.equal(decoded%20,step)
   assert.equal(Math.floor(decoded/20),state/2)
 }
})

test('capsules follow grounded fighters and lamps fade on ties, breakage and courier movement',()=>{
 const light={
   eye:new Vector3(0,1.2,0),flare:0,torches:[] as Torch[],scores:new Float32Array(9),
   nearest:[],lamps:new Array<number>(32).fill(0),shadowWeights:new Vector2(),
   blockerCosts:new Float32Array(9),contacts:new Array<number>(32).fill(0)
 }
 const hero={x:0,y:0,z:0,px:-.2,py:0,pz:-.1,alive:true}
 const scene={
   player:hero,field:{broken:false},time:0,d:{courier:null as typeof hero|null},
   units:[hero,{...hero,x:1,alive:false},{...hero,x:1,link:1},{...hero,x:1,flight:1},
     {...hero,x:3,px:3,mounted:true}]
 }
 const choose=(t=0)=>Light.prototype['pickLights'].call(light,scene as unknown as Battle,t,0,false)
 choose(1/60)
 assert.equal(light.contacts[0],-.1)
 assert.equal(light.contacts[2],-.05)
 assert.deepEqual([light.contacts[3],light.contacts[7]],[.314,.53])
 assert.ok(light.contacts.slice(8).every(x=>x===0))
 assert.ok(light.lamps.every(x=>x===0))
 for(const x of [1,2,3,4,5,6,7,8,-8])light.torches.push({x,y:1.2,z:0,phase:0,power:22,kind:'torch',fragile:x===1})
 choose()
 assert.ok(light.lamps[3]>20)
 assert.ok(light.lamps[31]<.0001)
 scene.field.broken=true
 choose()
 assert.equal(light.lamps[0],2)
 scene.d.courier={...hero}
 choose()
 assert.equal(light.lamps[1],2.4)
})

test('a late landscape program holds the loading veil even with textures and characters ready',()=>{
 const ready={isReady:()=>true}
 let rock=false,visited=0
 const scene={
   sky:ready,grade:ready,figure:{getEffect:()=>ready},
   assets:new Map([['shale',ready]]),
   surfaces:new Map([['shale',{isReady:()=>rock}],['earth',{isReady:()=>{visited++;return true}}]])
 }
 const probe=()=>Light.prototype.prepared.call(scene as unknown as InstanceType<typeof Light>)
 assert.equal(probe(),false)
 assert.equal(visited,1)
 rock=true
 assert.equal(probe(),true)
 scene.assets.set('shale',{isReady:()=>false})
 assert.equal(probe(),false)
})
test('landscape materials keep the entire pixel quad through the last normal derivative',()=>{
 const main=S.stoneFrag.slice(S.stoneFrag.lastIndexOf('void main(){'))
 const filter=main.indexOf('filteredRoughness(')
 assert.ok(filter>main.lastIndexOf('texture2D('))
 assert.ok(filter>main.indexOf('tangentFrame('))
 // Needles and hides have a shader of their own and need no early way out.
 assert.ok(S.leafFrag.includes('landscapeTint(')&&!main.includes('landscapeTint('))
 assert.doesNotMatch(main.slice(0,filter),/\b(?:discard|return)\b/)
 assert.ok(S.artFrag.includes('filteredRoughness(n,rough)'))
})

test('Babylon preprocesses the GLSL and the offline toolchain converts all 58 stages to WGSL',async()=>{
 const {stageCount}=await import(new URL('../tools/lighting/check.mjs',import.meta.url).href)
 assert.equal(stageCount,58)
})
