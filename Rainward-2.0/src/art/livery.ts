import { color, tint, type C } from './mesh'
import type { Person } from './types'

// Tint.a carries either a metallic fraction, an emissive (>1) or a negative
// surface class. Keep a single class across each non-metallic patch.
export const SKIN=-1,LEATHER=-2,TIMBER=-3,HAIR=-4,HORN=-5
export const leather=color(0x563727,LEATHER), strap=color(0x321f1b,LEATHER), hide=color(0x76503a,LEATHER)
export const oak=color(0x5f3925,TIMBER),ash=color(0x855437,TIMBER),haft=color(0x482b1e,TIMBER)
export const mail=color(0x48484a,.48),iron=color(0x666870,.72),bright=color(0xc9d5d8,.72)
export const gold=color(0xd1aa65,.66),oldGold=color(0xa07e4e,.59),bone=color(0xd4be96,HORN)
export const enamel=color(0x15483a,.35),coal=color(0x24252b,.19)
export const light=color(0xffb43b,3),core=color(0xffebb2,4)

export function livery(who:Person){
  const pike=who==='pikeman',climber=who==='climber',rider=who==='rider'
  const assault=who==='raider'||pike||climber
  const foe=assault||who==='vark'||who==='runner'
  const veil=who==='vela',king=who==='serin',ranger=who==='kesh',heavy=who==='tor'||who==='vark'
  const slender=king||veil||ranger||who==='runner'
  const hero=king||veil||ranger||heavy||rider
  const colors={
    warden:[0x1c654d,0x122f29,0xbc9e61,0x777f82,0xb67e5d,0x45302a],
    raider:[0x76291e,0x361c1a,0x978068,0x554f4f,0x817c60,0x211816],
    pikeman:[0x702521,0x322121,0x947252,0x565450,0x807467,0x281f18],
    climber:[0x8c3021,0x49201c,0x977253,0x504b48,0x827261,0x1e1b19],
    serin:[0x114637,0x112b2d,0xdabb72,0x839598,0xbd835f,0x7a3d24],
    kesh:[0x336249,0x1c403a,0xc8a360,0x707c72,0x986042,0x211d19],
    tor:[0x325744,0x252f2a,0xc38749,0x777c7c,0xba7952,0x694634],
    vela:[0xc4c9bc,0x285349,0xd9bc75,0x83918f,0xa77357,0xa29986],
    rider:[0x236348,0x163128,0xcca865,0x868b7e,0xb07959,0x5c3725],
    vark:[0x82251d,0x361b18,0xa8885d,0x5e5450,0x736958,0x34221d],
    runner:[0x9c3d21,0x59251e,0xba8c57,0x675857,0x887453,0x34241e]
  }[who]
  const cloth=color(colors[0]),dark=color(colors[1]),trim=color(colors[2],.65),plate=color(colors[3],.73)
  const skin=color(colors[4],SKIN),hair=color(colors[5],HAIR)
  const width=who==='vark'?1.27:who==='tor'?1.237:who==='raider'?1.225:pike?1.143:climber?1.115:slender?.935:rider?1.049:1
  return {who,foe,pike,climber,rider,assault,veil,king,ranger,heavy,slender,hero,cloth,dark,trim,plate,
    skin,hair,width,shadow:tint(plate,.57),edge:tint(plate,1.3),
    lining:foe?color(0x391b18):ranger?color(0x884821):color(0x142e27)}
}
export type Theme=ReturnType<typeof livery>
export function grain(c:C,a:number,j:number,amplitude=.08){
  return tint(c,1+amplitude*(.55*Math.sin(31*a+j)+.29*Math.sin(j*41-a*5)+.21*Math.sin(3*a-j*11)))
}
