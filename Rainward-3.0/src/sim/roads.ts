import {at,cap,smooth} from './core'

/** Survey in metres. +z runs from the keep towards the ford. The gate apron
 * is level, and the first four metres of the slope run under the ram.
 * Ease into a curve, then leave on an inward tangent at field level. */
export const roadX=(z:number)=>{
  const t=cap((z-9)/28)
  return -27+18*t*t*(2-t)
}
export const roadY=(z:number)=>8*cap((37-z)/32)
// Broaden the deck through the bend. The clear perpendicular width between
// the two kerbs stays over eight metres even at maximum turn.
export const roadScale=(z:number)=>{
  const t=cap((z-9)/28)
  return 1+.24*t*(2-t)
}
export const roadHalf=(z:number)=>5*roadScale(z)
export const road=(z:number,lane=0)=>at(roadX(z)+lane*roadScale(z),z)
export const onRoad=(x:number,z:number,margin=0)=>z>=3&&z<=37&&Math.abs(x-roadX(z))<=roadHalf(z)+margin
export const roadEdge=(x:number,z:number,margin=0)=>
  z>4.35-margin&&z<37.39+margin&&Math.abs(Math.abs(x-roadX(z))-5.18*roadScale(z))<.482*roadScale(z)+margin

/** The second descent runs from the high court to the refuge road. Land
 * it nearer Stream Court, with a flat run-in at both ends. */
export const upperZ=(x:number)=>-29+3.45*smooth((x+18)/17.5)
export const upper=(x:number,lane=0)=>at(x,upperZ(x)+lane)
export const onUpper=(x:number,z:number,margin=0)=>x>=-19-margin&&x<=margin&&Math.abs(z-upperZ(x))<=4+margin
