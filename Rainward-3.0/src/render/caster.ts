import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {VertexBuffer} from '@babylonjs/core/Buffers/buffer'
import type {Light} from './light'

/** The depth pass reads positions and nothing else, so it needs neither the
 * split corners nor the split materials of the lit masonry. Corners in one
 * place become one vertex and all materials one mesh. A long wall is cut in
 * square plots, or its far end would be drawn whenever its near end is. */
export function casters(light:Light,label:string,parts:{p:number[];ind:number[]}[],plot=0):Mesh[]{
 const plots=new Map<string,{at:Map<string,number>;p:number[];ind:number[]}>()
 for(const {p,ind} of parts)for(let k=0;k<ind.length;k+=3){
   let name=''
   if(plot){
     const x=(p[3*ind[k]]+p[3*ind[k+1]]+p[3*ind[k+2]])/3,z=(p[3*ind[k]+2]+p[3*ind[k+1]+2]+p[3*ind[k+2]+2])/3
     name=Math.floor(x/plot)+','+Math.floor(z/plot)
   }
   let g=plots.get(name)
   if(!g){g={at:new Map(),p:[],ind:[]};plots.set(name,g)}
   for(let e=0;e<3;e++){
     // Compare what the buffer will hold, not the double it was made from.
     const i=3*ind[k+e],x=Math.fround(p[i]),y=Math.fround(p[i+1]),z=Math.fround(p[i+2]),key=x+','+y+','+z
     let n=g.at.get(key)
     if(n===undefined){n=g.p.length/3;g.at.set(key,n);g.p.push(x,y,z)}
     g.ind.push(n)
   }
 }
 return [...plots.values()].map(g=>{
   const m=new Mesh(label+' · shade',light.scene)
   m.setVerticesData(VertexBuffer.PositionKind,new Float32Array(g.p),false,3)
   m.setIndices(g.p.length/3>65535?new Uint32Array(g.ind):new Uint16Array(g.ind))
   m.material=light.casts;m.layerMask=0;m.isPickable=false
   light.cast(m)
   if(plot)light.plot(m,g.p)
   return m
 })
}
