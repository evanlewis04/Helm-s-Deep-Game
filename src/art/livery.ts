import { color, tint, type C } from './mesh'
import type { Person } from './types'

export const leather=color(0x563727,.06), strap=color(0x321f1b), hide=color(0x76503a)
export const mail=color(0x48484a,.48),iron=color(0x666870,.72),bright=color(0xc9d5d8,.72)
export const gold=color(0xd8a55f,.71),oldGold=color(0xb1814b,.65),bone=color(0xead5a4)
export const enamel=color(0x163b47,.35),coal=color(0x24252b,.19)
export const light=color(0xffb43b,3),core=color(0xffebb2,4)

export function livery(who:Person){
  const foe=who==='raider'||who==='vark'||who==='runner'
  const veil=who==='vela',king=who==='serin',ranger=who==='kesh',heavy=who==='tor'||who==='vark'
  const slender=king||veil||ranger||who==='runner'
  const hero=king||veil||ranger||heavy
  const colors={
    warden:[0x1f6678,0x123743,0xc69555,0x858d93,0xb67e5d,0x45302a],
    raider:[0x913628,0x4d2020,0xb16e45,0x6a6161,0xb67a5b,0x332721],
    serin:[0x0f727d,0x103447,0xe3bb6b,0x9aabac,0xbc815b,0x302027],
    kesh:[0x245d62,0x1b3c43,0xda9d52,0x76817e,0x986042,0x201b1a],
    tor:[0x205064,0x20313d,0xdb9847,0x83909b,0xc28462,0x9a7759],
    vela:[0xc0c8c0,0x205e69,0xdfb865,0x899795,0xa77357,0xa29986],
    vark:[0xa62c21,0x521d1c,0xc28248,0x67595a,0xa4624b,0x291c1b],
    runner:[0xcd502d,0x72221e,0xc69755,0x776265,0x945b42,0x362522]
  }[who]
  const cloth=color(colors[0]),dark=color(colors[1]),trim=color(colors[2],.65),plate=color(colors[3],.73)
  const skin=color(colors[4]),hair=color(colors[5])
  const width=heavy?1.10:slender?.935:foe?1.035:1
  return {who,foe,veil,king,ranger,heavy,slender,hero,cloth,dark,trim,plate,
    skin,hair,width,shadow:tint(plate,.57),edge:tint(plate,1.3),
    lining:foe?color(0x401d1b):ranger?color(0x954323):color(0x172e39)}
}
export type Theme=ReturnType<typeof livery>
export function grain(c:C,a:number,j:number,amplitude=.08){
  return tint(c,1+amplitude*(.55*Math.sin(31*a+j)+.29*Math.sin(j*41-a*5)+.21*Math.sin(3*a-j*11)))
}
