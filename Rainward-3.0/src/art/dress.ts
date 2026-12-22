/**
 * Optional panels for the rank and file. Whole panels collapse at the actor
 * origin when absent. The same seed and selector are used by both vertex
 * passes, including the shadow caster. Group zero is always visible.
 *
 * Preserve every material code (−5 through 4) in the low part of tint.a.
 * Values 5 to 7 on the ungrouped head store upper eyelid travel.
 * The high part selects one of several independent repeat patterns. With
 * the existing thirteen-value instance seed, groups 1 and 2 are disjoint.
 */
export const interval=16
export const dressVertex=`
 if(tint.a>8.){
   float panel=floor((tint.a+6.)*.0625);
   dye.a=tint.a-16.*panel;
   if(fract((seed-.067)*panel+.671)>=.374)pos=world3.xyz;
 }
`

export const groupOf=(alpha:number)=>alpha>8?Math.floor((alpha+6)/interval):0
export const surfaceOf=(alpha:number)=>alpha-interval*groupOf(alpha)

/** CPU counterpart for the orthographic inspection and portrait tools. */
export function visible(group:number,style:number){
  if(!group)return true
  const q=((style*7)%13)*.0789
  return (q*group+.671)%1<.374
}
