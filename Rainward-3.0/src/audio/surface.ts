import {onRoad} from '../sim/roads'
import type {Vec} from '../sim/core'

export function floorVoice({x,y,z}:Vec){
 if(z>=-2.95&&z<3.02&&x< -22.67&&x> -31.52&&y>7.5)return 'woodStep'
 if(z>3.01&&!onRoad(x,z,.15))return 'mud'
 if(y<.22&&z> -5.4&&Math.abs(x-13)<4)return 'mud'
 return 'stoneStep'
}
