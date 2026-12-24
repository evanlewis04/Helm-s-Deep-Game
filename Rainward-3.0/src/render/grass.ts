import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import {Random,TAU} from '../sim/core'
import type {Light} from './light'
import {grassFrag,grassVert} from './shaders'

/** Wind-blown grass for the slope. One static mesh is wrapped around the eye
 * in the vertex shader, which also samples the same ridge formula the riders
 * stand on. Blades part around the eight nearest fighters. */
export class Grass {
 constructor(light:Light){
   const count=light.options.preset==='high'?42000:light.options.preset==='balanced'?22000:0
   if(!count)return
   const rng=new Random(4471),p=new Float32Array(count*15),q=new Float32Array(count*20),ind=new Uint32Array(count*9)
   let x=0,z=0
   for(let i=0;i<count;i++){
     // Seven blades share a root, so the turf reads as tufts.
     if(i%7===0){x=rng.range(0,60);z=rng.range(0,60)}
     const bx=x+rng.range(-.17,.17),bz=z+rng.range(-.17,.17),seed=rng.next(),turn=rng.next()*TAU
     for(let k=0;k<5;k++){
       const v=i*5+k,side=k===4?0:k%2?1:-1,t=k===4?1:k<2?0:.52
       p.set([bx,seed,bz],v*3);q.set([side,t,.55+.75*seed,turn],v*4)
     }
     const a=i*5
     ind.set([a,a+1,a+2,a+2,a+1,a+3,a+2,a+3,a+4],i*9)
   }
   const m=new Mesh('Turf',light.scene)
   m.setVerticesData('position',p,false,3);m.setVerticesData('blade',q,false,4);m.setIndices(ind)
   m.alwaysSelectAsActiveMesh=true;m.isPickable=false
   const mat=new ShaderMaterial('Turf',light.scene,{vertexSource:grassVert,fragmentSource:grassFrag},{
     attributes:['position','blade'],uniforms:['viewProjection','weather','skyLight','center','eye','lamps','tones','contacts','broken'],
     samplers:['clouds','shadowMap','lightField']})
   mat.backFaceCulling=false;m.material=mat;light.materials.push(mat)
   light.turf=m
 }
}
