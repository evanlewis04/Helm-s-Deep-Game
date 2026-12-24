import {Forge} from './mesh'
import {livery} from './livery'
import {bake} from './bake'
import {held,smith,type Hero} from './armsmith'
import {redye} from './dyes'
import type {Look,Model} from './types'
export {redye}
export const isHero=(look:Look):look is Hero=>look in held

/** A weapon by itself, shaded and in the frame of the joints that hold it. */
function weapon(who:Hero,arm:number):Model{
 const g=new Forge(0),t=livery(who)
 g.crude=t.foe
 if(t.foe)g.batter=.0016
 smith(g,t,who,arm)
 const m=g.done()
 bake(m,who)
 return m
}
/** A champion or his horse in other gear, from the finished close model.
 * A champion with another weapon in his hand. His body is taken as it is
 * from the finished close model, so only the weapon has to be made. That is
 * a few milliseconds, where a whole champion takes hundreds. */
export function outfit(who:Look,arm:number,dye:number,own:Model):Model{
 if(!arm||!isHero(who))return {...own,colors:redye(who,dye,own.colors)}
 const w=weapon(who,arm),gone=new Set(held[who]),n=own.joints.length,at=new Int32Array(n)
 let kept=0
 for(let i=0;i<n;i++)at[i]=gone.has(own.joints[i])?-1:kept++
 const total=kept+w.joints.length
 const m:Model={positions:new Float32Array(3*total),normals:new Float32Array(3*total),colors:new Float32Array(4*total),joints:new Float32Array(total),indices:w.indices}
 for(let i=0;i<n;i++){
   const k=at[i]
   if(k<0)continue
   m.joints[k]=own.joints[i]
   for(let e=0;e<3;e++){m.positions[3*k+e]=own.positions[3*i+e];m.normals[3*k+e]=own.normals[3*i+e]}
   for(let e=0;e<4;e++)m.colors[4*k+e]=own.colors[4*i+e]
 }
 m.positions.set(w.positions,3*kept);m.normals.set(w.normals,3*kept);m.colors.set(w.colors,4*kept);m.joints.set(w.joints,kept)
 // The weapon first: it hides more of him than he does of it.
 const t:number[]=[]
 for(const i of w.indices)t.push(kept+i)
 for(let k=0;k<own.indices.length;k+=3)if(at[own.indices[k]]>=0)t.push(at[own.indices[k]],at[own.indices[k+1]],at[own.indices[k+2]])
 m.indices=total>65535?new Uint32Array(t):new Uint16Array(t)
 m.colors=redye(who,dye,m.colors)
 return m
}
