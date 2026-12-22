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
  const hunter=who==='rusk'
  const foe=hunter||assault||who==='vark'||who==='runner'
  const veil=who==='vela',king=who==='serin',ranger=who==='kesh'||hunter,heavy=who==='tor'||who==='vark'
  const slender=king||veil||ranger||who==='runner'
  const hero=king||veil||ranger||heavy||rider
  const colors={
    warden:[0x285b46,0x142e25,0xb89a60,0x667576,0xb67e5d,0x45302a],
    raider:[0x4b2e27,0x2d2120,0x926e54,0x48494a,0x744734,0x201714],
    pikeman:[0x46221e,0x312421,0x826350,0x454649,0x633e30,0x271d19],
    climber:[0x7d3422,0x39261f,0x977253,0x4b4947,0x89503b,0x201a18],
    serin:[0x244b42,0x202b2c,0xbaa47b,0x687779,0xb87c5e,0x542b20],
    kesh:[0x40583b,0x20382e,0xb99762,0x60675a,0x955c40,0x31251c],
    tor:[0x793527,0x2e2d2b,0xc38749,0x636364,0xba7952,0x813e24],
    vela:[0xc6cabe,0x293c4a,0xdbbf8b,0x83918f,0xa77357,0xbcbbae],
    rider:[0x195842,0x1e3229,0xd4ad60,0x899282,0xb07959,0x5c3725],
    vark:[0x74251d,0x331b19,0x986c4a,0x493e3c,0x673e32,0x2b211c],
    rusk:[0x722f20,0x272a24,0xaf8856,0x525047,0x808052,0x2a241d],
    runner:[0x8b3921,0x512119,0xbe8d4b,0x574b43,0x805037,0x2b1b17]
  }[who]
  const cloth=color(colors[0]),dark=color(colors[1]),trim=color(colors[2],.65),plate=color(colors[3],.73)
  const skin=color(colors[4],SKIN),hair=color(colors[5],HAIR)
  const width=who==='vark'?1.27:who==='tor'?1.237:who==='raider'?1.271:pike?1.143:climber?1.115:slender?.935:rider?1.049:1
  return {who,foe,hunter,pike,climber,rider,assault,veil,king,ranger,heavy,slender,hero,cloth,dark,trim,plate,
    skin,hair,width,shadow:tint(plate,.57),edge:tint(plate,1.3),
    lining:foe?color(0x391b18):ranger?color(0x884821):color(0x142e27)}
}
export type Theme=ReturnType<typeof livery>
export function grain(c:C,a:number,j:number,amplitude=.08){
  return tint(c,1+amplitude*(.55*Math.sin(31*a+j)+.29*Math.sin(j*41-a*5)+.21*Math.sin(3*a-j*11)))
}
