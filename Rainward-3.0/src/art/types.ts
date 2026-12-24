import type {Poise} from './rig'
/** Rainward character assets. Local coordinates are metres, +Y up, +Z forward. */
export type Look='warden'|'raider'|'pikeman'|'climber'|'serin'|'kesh'|'tor'|'vela'|'rider'|'vark'|'runner'|'rusk'|'gorv'|
  'goblin'|'hillman'|'mauler'|'bowman'|'troll'|'horse'
export type Person=Exclude<Look,'horse'>
export type Lod=0|1|2
export const JOINTS=24
export interface Model {
  positions:Float32Array
  normals:Float32Array
  colors:Float32Array
  joints:Float32Array
  indices:Uint16Array|Uint32Array
}
export interface Pose {
  time:number
  stride:number
  speed:number
  action:'idle'|'climb'|'swing'|'shoot'|'block'|'hit'|'fall'|'ride'|'leap'|'cast'|'slide'
  progress:number
  variant:number
  aim:number
  mounted:boolean
  bow?:boolean
  slideDraw?:number
  /** Number of arcs in a multi-contact vault, including the landing arc. */
  hops?:number
  /** Stable actor number. Zero belongs to the player. */
  style?:number
  /** Movement direction in local radians, positive to the right. */
  travel?:number
  /** Time left on a dodge, normalized to 1 at onset, 0 when complete. */
  evade?:number
  /** Signed body yaw velocity, in radians per second. */
  turn?:number
  /** Absolute yaw for support-foot placement during turns in place. */
  heading?:number
  /** Direction of received force, from the wearer's left (−1) to right (+1). */
  hitSide?:number
  /** Lance lowered at full gallop. */
  charge?:number
  /** The paired-axe charge and the marshal's counter following a parry. */
  rush?:boolean
  riposte?:boolean
  /** The slow, committed blow. It goes further back and higher. */
  heavy?:boolean
  /** Which of four ways the dead man goes down. */
  fell?:number
  /** Horizontal ladder on the inner shoulder. Side is relative to the bearer. */
  carry?:number
  carrySide?:number
  /** A rail in the soldier's frame. The second grip follows its incline. */
  rail?:{hold:number,side:number,y:number,sine:number,cosine:number}
  /** End of the player's two-handed wall fork, relative to the feet. */
  fork?:{x:number,y:number,z:number,lift:boolean,progress:number}
  /** Height along the physical ladder and eased crest transition (0–1). */
  ladderY?:number
  over?:number
  /** Additional actor scale and local rise per metre under the soles. */
  scale?:number
  slopeX?:number
  slopeZ?:number
  /** Lean into a start, out of a stop and through a turn, in the soldier's
   * frame: ahead and to the right, roughly -1 to 1. */
  push?:number
  slip?:number
  /** Memory of the last pose, kept by the renderer to blend between actions. */
  poise?:Poise
}
