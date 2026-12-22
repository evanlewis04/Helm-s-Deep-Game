import type {Phase} from '../sim/core'

export const parts=['ground','march','signal','crown'] as const
export const cycle=96
export interface Cue {
 phase:Phase
 charge:boolean
 held:boolean
 pressure:number
 fuse:number
 after:number
 time:number
}
export type Levels=[number,number,number,number]
// Written to the same downbeat in 12/8. Long scenes trade between the
// distance call and its answer. Do not rewind a source on a chapter change.
export function orchestration(c:Cue):Levels{
 const p=Math.max(0,Math.min(1,c.pressure))
 const wave=.5+.5*Math.cos(c.time*Math.PI/29)
 const answer=.5+.5*Math.cos((c.time-7)*Math.PI/41)
 switch(c.phase){
   case 'rain':return [.43,0,0,0]
   case 'wall':return [.36+.15*wave,.59+.24*p+.14*wave,.14+answer*.37+.13*p,0]
   case 'fuse':
     if(!c.held&&c.fuse>=0&&c.fuse<.84)return [0,0,0,0]
     return [.36,.91,.71,0]
   case 'breach':
     if(!c.held&&c.after<2.24)return [0,0,0,0]
     if(!c.held&&c.after<5.4)return [.71,.07,.16,0]
     return [.37,.55+.24*wave,.38+.22*answer+.21*p,0]
   case 'retreat':return [.59,.27+.25*p+.22*wave,.44+.31*answer,.09]
   case 'sortie':return c.charge?[.34,.89,.48,.6]:[.56,.32+.19*wave,.42,.19]
   case 'dawn':return [.26,.64+.19*wave,.37+.2*answer,1.03]
 }
}
