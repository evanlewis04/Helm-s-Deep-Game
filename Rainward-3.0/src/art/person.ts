import {jobGear} from './assaultKit'
import { head } from './head'
import { orcHead } from './orc'
import { hillHead } from './brood'
import { livery } from './livery'
import { mantle } from './mantle'
import { arms, legs, cuirass } from './attire'
import { equipment } from './equipment'
import { companyKit } from './companies'
import type { Forge } from './mesh'
import type { Person } from './types'

export function personMesh(g:Forge,look:Person){
  const t=livery(look)
  g.crude=t.foe
  if(t.foe&&g.near)g.batter=.0016
  if(t.hillman){head(g,t);hillHead(g,t)}
  else if(t.foe)orcHead(g,t);else head(g,t)
  cuirass(g,t)
  mantle(g,t)
  for(let j=0;j<2;j++){arms(g,t,j);legs(g,t,j)}
  equipment(g,t)
  companyKit(g,t)
  jobGear(g,t)
}

