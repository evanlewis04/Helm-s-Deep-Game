/** Rainward character assets. Local coordinates are metres, +Y up, +Z forward. */
export type Look='warden'|'raider'|'serin'|'kesh'|'tor'|'vela'|'vark'|'runner'|'horse'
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
  /** Number of arcs in a multi-contact vault, including the landing arc. */
  hops?:number
  /** Stable actor number. Zero belongs to the player. */
  style?:number
  /** Movement direction in local radians, positive to the right. */
  travel?:number
  /** Time left on a dodge, normalized to 1 at onset, 0 when complete. */
  evade?:number
}

