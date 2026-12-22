/**
 * Optional panels for the rank and file. Whole panels collapse at the actor
 * origin when absent. The same seed and selector are used by both vertex
 * passes, including the shadow caster. Group zero is always visible.
 *
 * Preserve every material code (−5 through 4) in the low part of tint.a.
 * Values 5 to 7 on the ungrouped head store upper eyelid travel.
 * The high part selects one of several independent repeat patterns. With
 * the existing thirteen-value instance seed, groups 1 and 2 are disjoint.
 *
 * Groups 9 and up are choices. A set holds two to four alternatives, and
 * every soldier shows exactly one of them. The hundredths of the instance
 * variation widen the choice to sixty-five men before a kit repeats.
 */
const sets={arms:[9,4,.382],paint:[13,3,.555],head:[16,3,.729],extra:[19,2,.236],back:[21,2,.414]} as const
export type Choice=keyof typeof sets
export const pick=(set:Choice,slot:number)=>sets[set][0]+slot
/** Stable tenths and hundredths for an actor. The player is always 0. */
export const variationOf=(id:number)=>((id*7)%13)/10+(Math.floor(id/13)%5)*.01
export const interval=16
export const dressVertex=`
 if(tint.a>8.){
   float panel=floor((tint.a+6.)*.0625);
   dye.a=tint.a-16.*panel;
   if(panel<8.5){
     if(fract((seed-.067)*panel+.671)>=.374)pos=world3.xyz;
   }else{
     vec3 k=panel<12.5?vec3(9.,4.,.382):panel<15.5?vec3(13.,3.,.555):panel<18.5?vec3(16.,3.,.729):panel<20.5?vec3(19.,2.,.236):vec3(21.,2.,.414);
     if(floor(k.y*fract((tenths+13.*extra)*k.z+.01))!=panel-k.x)pos=world3.xyz;
   }
 }
`

export const groupOf=(alpha:number)=>alpha>8?Math.floor((alpha+6)/interval):0
export const surfaceOf=(alpha:number)=>alpha-interval*groupOf(alpha)

/** CPU counterpart for the orthographic inspection and portrait tools. */
export function visible(group:number,style:number){
  if(!group)return true
  if(group>8){
    const [base,count,step]=Object.values(sets).filter(s=>s[0]<=group).pop()!
    const n=(style*7)%13+13*(Math.floor(style/13)%5)
    return Math.floor(count*((n*step+.01)%1))===group-base
  }
  const q=((style*7)%13)*.0789
  return (q*group+.671)%1<.374
}
