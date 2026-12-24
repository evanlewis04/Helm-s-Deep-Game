import { Forge } from './mesh'
import type { Look, Lod, Model } from './types'
import { horseMesh } from './horse'
import { personMesh } from './person'
import { bake } from './bake'
import { physique } from './physique'
import { tips, type Hero } from './armsmith'
export { pose, sizes } from './motion'
export { JOINTS } from './types'
export type { Look, Pose, Model, Lod } from './types'
export { isHero, outfit, redye } from './outfit'

export function buildModel(look:Look,lod:Lod,plain=false,shaded=true):Model {
  const g=new Forge(lod,plain)
  if(look==='horse')horseMesh(g)
  else personMesh(g,look)
  const model=g.done()
  physique(model,look)
  if(lod<2&&shaded)bake(model,look)
  return model
}

/** Read the active weapon's striking end after pose(). Coordinates precede
 * actor yaw, world translation and instance scale. Keep a previous sample
 * for a trail. The caller determines when the attack is active. Arm is the
 * weapon he chose, zero for his own. */
export function bladeTip(look:Look,variant:number,matrix:Float32Array,offset:number,
                         out:{x:number,y:number,z:number},arm=0):boolean {
  if(look==='horse'||look==='runner'||offset<0||offset+24*12>matrix.length)return false
  const m=matrix,b=offset+21*12
  const bow=m[b]*m[b]+m[b+4]*m[b+4]+m[b+8]*m[b+8]>.01
  let i=offset+15*12,x=0,y=.968,z=0
  const own=arm?tips[look as Hero]?.[arm]:undefined
  if(bow){i=b;y=own&&(look==='kesh'||look==='rusk')?own[1]:.804;z=-.11}
  else if(look==='kesh'||look==='rusk'||look==='bowman')return false
  else if(look==='serin'){x=.141;y=.968}
  else if(look==='raider'){x=.124;y=.901}
  else if(look==='pikeman')y=2.02
  else if(look==='rider')y=2.38
  else if(look==='climber'){x=.207;y=.768}
  else if(look==='goblin'){x=.05;y=.66}
  else if(look==='hillman'){x=.21;y=.72}
  else if(look==='mauler'){x=.2;y=.78}
  else if(look==='gorv'){x=.32;y=.86}
  else if(look==='troll'){x=.05;y=.98}
  else if(look==='vark'){
    if(Math.abs(variant)%3===1)i+=12
    x=.236;y=.676
  }else if(look==='tor'){x=.231;y=.828}
  else if(look==='vela'){y=1.106}
  if(own&&!bow){x=own[0];y=own[1]}
  if(!(m[i]*m[i]+m[i+4]*m[i+4]+m[i+8]*m[i+8]>.01))return false
  out.x=m[i]*x+m[i+1]*y+m[i+2]*z+m[i+3]
  out.y=m[i+4]*x+m[i+5]*y+m[i+6]*z+m[i+7]
  out.z=m[i+8]*x+m[i+9]*y+m[i+10]*z+m[i+11]
  return true
}
