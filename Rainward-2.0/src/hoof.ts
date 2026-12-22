/** One stride is a complete cycle of all four legs. Share the exact contact
 * phases between the visible rig and the audible rhythm. */
export function hoofStance(i:number,run:number,stride:number){
 return Math.min(.56-.37*run,.865/stride)*(i<2?1:.956)
}
export function hoofStart(i:number,run:number,stance:number){
 const walk=i<2?(i%2?.702:.201):(i%2?.451:.951)
 const gallop=i<2?(i%2?.549:.412):(i%2?.179:.068)
 return walk+(gallop-walk)*run-.5*stance
}
export function hoofContacts(previous:number,next:number,speed:number){
 if(previous===next||speed<.08)return 0
 const s=Math.max(0,Math.min(1,(speed-.29)/.47)),run=s*s*(3-2*s)
 const stride=1.44+(4.9-1.44)*run,delta=(next-previous+1)%1
 let mask=0
 for(let i=0;i<4;i++){
   const start=hoofStart(i,run,hoofStance(i,run,stride))
   if((next-start+1)%1<delta)mask|=1<<i
 }
 return mask
}
