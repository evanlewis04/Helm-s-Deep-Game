import { color, tint, type C } from './mesh'
import type { Person } from './types'

// Tint.a carries either a metallic fraction, an emissive (>1) or a negative
// surface class. Keep a single class across each non-metallic patch.
// HIDE is the thick skin of the assault companies, whose tone varies from
// one soldier to the next. NAMED keeps a champion's own colouring. WET is an eye.
export const SKIN=-1,NAMED=-1.16,HIDE=-1.3,LEATHER=-2,TIMBER=-3,HAIR=-4,HORN=-5,WET=-5.25
/** Cloth of the assault. Dyed bolt by bolt in the vertex program. */
export const WAR_CLOTH=-.2
export const leather=color(0x563727,LEATHER), strap=color(0x321f1b,LEATHER), hide=color(0x76503a,LEATHER)
export const oak=color(0x5f3925,TIMBER),ash=color(0x855437,TIMBER),haft=color(0x482b1e,TIMBER)
export const mail=color(0x48484a,.48),iron=color(0x666870,.72),bright=color(0xc9d5d8,.72)
export const gold=color(0xd1aa65,.66),oldGold=color(0xa07e4e,.59),bone=color(0xd4be96,HORN)
export const enamel=color(0x15483a,.35),coal=color(0x24252b,.19)
export const light=color(0xffb43b,3),core=color(0xffebb2,4)

export function livery(who:Person){
  const pike=who==='pikeman',climber=who==='climber',rider=who==='rider'
  const goblin=who==='goblin',hillman=who==='hillman',mauler=who==='mauler',warlord=who==='gorv',bowman=who==='bowman',troll=who==='troll'
  const line=who==='raider'||pike||climber
  const assault=line||goblin||hillman||mauler||bowman||troll
  const hunter=who==='rusk'||bowman
  const foe=hunter||assault||warlord||who==='vark'||who==='runner'
  const veil=who==='vela',king=who==='serin',ranger=who==='kesh'||hunter,heavy=who==='tor'||who==='vark'
  const slender=king||veil||ranger||who==='runner'||goblin
  const bare=climber||goblin||hillman||troll,fast=hunter||climber||who==='runner'||goblin||hillman
  const hero=warlord||king||veil||ranger||heavy||rider
  const colors={
    warden:[0x285b46,0x142e25,0xb89a60,0x667576,0xbb8d72,0x45302a],
    raider:[0x4b2e27,0x2d2120,0x926e54,0x48494a,0x6c5b4e,0x201714],
    pikeman:[0x46221e,0x312421,0x826350,0x454649,0x625a52,0x271d19],
    climber:[0x7d3422,0x39261f,0x977253,0x4b4947,0x756251,0x201a18],
    serin:[0x244b42,0x202b2c,0xbaa47b,0x687779,0xc39478,0x4b2a1d],
    kesh:[0x40583b,0x20382e,0xb99762,0x60675a,0xa5785c,0x2f251e],
    tor:[0x793527,0x2e2d2b,0xc38749,0x636364,0xc08c6c,0x7c4024],
    vela:[0xaeb0a2,0x293c4a,0xdbbf8b,0x83918f,0xb98f78,0xbcbbae],
    rider:[0x195842,0x1e3229,0xd4ad60,0x899282,0xbd8d72,0x6a4630],
    vark:[0x74251d,0x331b19,0x986c4a,0x493e3c,0x58504c,0x1f1a18],
    rusk:[0x722f20,0x272a24,0xaf8856,0x525047,0x7c735c,0x2a241d],
    gorv:[0x7a2016,0x241b1a,0xa67a46,0x4a4d51,0x6c6955,0x76706a],
    runner:[0x8b3921,0x512119,0xbe8d4b,0x574b43,0x75604e,0x2b1b17],
    goblin:[0x4d4a2c,0x2c2a1f,0x8f7a4c,0x4d4b45,0x787447,0x1e1b15],
    hillman:[0x5a4a35,0x33291f,0x9a7b4b,0x4e4d4a,0xb08468,0x5a3a22],
    mauler:[0x3d2a26,0x241d1c,0x84654a,0x3f4042,0x665648,0x1c1513],
    bowman:[0x3f3b2c,0x26241c,0x8d7548,0x4a4844,0x6d6751,0x211c17],
    troll:[0x57402e,0x33261d,0x7a6248,0x434240,0x6f6a5e,0x2b241e]
  }[who]
  const weave=assault?WAR_CLOTH:.045
  const cloth=color(colors[0],weave),dark=color(colors[1],weave),trim=color(colors[2],.65),plate=color(colors[3],.73)
  const skin=color(colors[4],assault&&!hillman?HIDE:hillman?SKIN:foe?NAMED:SKIN),hair=color(colors[5],HAIR)
  const width=who==='vark'?1.27:who==='tor'?1.237:who==='raider'?1.271:pike?1.143:climber?1.115:mauler?1.33:warlord?1.36:hillman?1.12:slender?.935:rider?1.049:1
  return {who,warlord,goblin,hillman,mauler,bowman,troll,line,bare,fast,foe,hunter,pike,climber,rider,assault,veil,king,ranger,heavy,slender,hero,cloth,dark,trim,plate,
    skin,hair,width,shadow:tint(plate,.57),edge:tint(plate,1.3),
    lining:foe?color(0x391b18):ranger?color(0x884821):color(0x142e27)}
}
export type Theme=ReturnType<typeof livery>
export function grain(c:C,a:number,j:number,amplitude=.08){
  return tint(c,1+amplitude*(.55*Math.sin(31*a+j)+.29*Math.sin(j*41-a*5)+.21*Math.sin(3*a-j*11)))
}
