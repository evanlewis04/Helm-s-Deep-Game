import { head } from './head'
import { livery } from './livery'
import { mantle } from './mantle'
import { arms, legs, cuirass } from './attire'
import { equipment } from './equipment'
import type { Forge } from './mesh'
import type { Person } from './types'

export function personMesh(g:Forge,look:Person){
  const t=livery(look)
  head(g,t)
  cuirass(g,t)
  mantle(g,t)
  for(let j=0;j<2;j++){arms(g,t,j);legs(g,t,j)}
  equipment(g,t)
}

