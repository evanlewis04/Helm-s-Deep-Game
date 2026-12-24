import assert from 'node:assert/strict'
import test from 'node:test'
import {NullEngine} from '@babylonjs/core/Engines/nullEngine'
import {Scene} from '@babylonjs/core/scene'
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer'
import {buildModel} from '../src/art'
import {outward} from '../src/art/bake'
import {casters} from '../src/render/caster'
import * as S from '../src/render/shaders'

const faces=(t:ArrayLike<number>)=>Array.from({length:t.length/3},(_,i)=>[t[3*i],t[3*i+1],t[3*i+2]].join()).sort()
test('drawing the outside of a soldier first changes the order of his triangles and nothing else',()=>{
 for(const look of ['raider','warden','serin','troll'] as const)for(const lod of [0,1] as const){
  const m=buildModel(look,lod,false,true),t=outward(m,look)
  assert.deepEqual(faces(t),faces(m.indices),look)
  assert.notDeepEqual(Array.from(t),Array.from(m.indices),look)
 }
})
test('the walls cast the same triangles from fewer corners, in plots that miss none',()=>{
 const scene=new Scene(new NullEngine()),seen:{cast:number;plots:number}={cast:0,plots:0}
 const light={scene,casts:null,cast(){seen.cast++},plot(){seen.plots++}} as never
 // Two boards of different stuff that share an edge, far from a third.
 const a={p:[0,0,0,1,0,0,1,1,0,0,0,0,1,1,0,0,1,0],ind:[0,1,2,3,4,5]}
 const b={p:[1,0,0,2,0,0,2,1,0,40,0,0,41,0,0,41,1,0],ind:[0,1,2,3,4,5]}
 const corners=(p:ArrayLike<number>,t:ArrayLike<number>)=>Array.from({length:t.length/3},(_,i)=>[0,1,2].map(k=>[0,1,2].map(e=>p[3*t[3*i+k]+e]).join()).join(' ')).sort()
 const want=[...corners(a.p,a.ind),...corners(b.p,b.ind)].sort()
 for(const plot of [0,16]){
  seen.cast=seen.plots=0
  const list=casters(light,'Hornburg',[a,b],plot)
  assert.equal(list.length,plot?2:1);assert.equal(seen.cast,list.length);assert.equal(seen.plots,plot?2:0)
  const got=list.flatMap(m=>corners(m.getVerticesData(VertexBuffer.PositionKind)!,m.getIndices()!)).sort()
  assert.deepEqual(got,want)
 }
 assert.equal(casters(light,'Hornburg',[a])[0].getTotalVertices(),4)
})
test('only what can fade or has holes may throw a pixel away',()=>{
 // A discard makes the chip light a pixel before it knows whether it is hidden.
 const strip=(s:string,flag:string)=>s.replace(new RegExp(`#ifdef ${flag}\\b[\\s\\S]*?#endif`,'g'),'').replace(/\/\/.*/g,'')
 assert.match(S.stoneFrag,/discard/);assert.doesNotMatch(strip(S.stoneFrag,'FADE'),/discard/)
 assert.match(S.artFrag,/discard/);assert.doesNotMatch(strip(S.artFrag,'FADES'),/discard/)
 assert.doesNotMatch(S.massFrag,/discard/)
})
