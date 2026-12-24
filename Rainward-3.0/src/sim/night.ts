import {Random,at,phases,type Match,type Phase,type Pt,type Side} from './core'
import {road,upper} from './roads'

/** What the host means to do tonight. It decides which orders come up most. */
export type Plan='ladders'|'iron'|'fire'
export const plans:Record<Plan,{name:string;info:Record<Side,string>}>={
 ladders:{name:'Ladders and hooks',info:{ward:'Expect ladders along the whole wall, and flanking columns behind it.',ash:'Ladders on every stretch of wall. Climb, hold, and turn their flank.'}},
 iron:{name:'Iron and ram',info:{ward:'The ram comes early. Keep the gate alive.',ash:'Break the gate. Bring the ram crews up the road.'}},
 fire:{name:'Fire and knives',info:{ward:'They want your pitch, your arrows and your wounded. Guard them.',ash:'Burn what they need, and leave nobody to carry the wounded.'}}
}
export const planOf=(seed:number):Plan=>(['ladders','iron','fire'] as Plan[])[new Random(seed*41+5077).int(3)]

/** Those who step up when a captain falls. Neither list is ever repeated in a night. */
export const lieutenants:Record<Side,string[]>={
 ward:['Cenred Oakhand','Thurlac Stonefold','Edlin Barrow','Osgar Longmeadow','Merrec Ashdown','Wilmar Fenwick'],
 ash:['Drazh Sootmane','Hurgat Splitshield','Mogrul Tarhand','Vraku Threefinger','Brulg Cinderjaw','Skarn Nailbiter']
}
const women=['Liswen','Ysra','Hildred','Captain Ione','Edlin Barrow']
export const she=(name:string)=>women.includes(name)
export function shuffled<T>(list:readonly T[],r:Random){
 const a=[...list]
 for(let i=a.length-1;i>0;i--){const j=r.int(i+1);[a[i],a[j]]=[a[j],a[i]]}
 return a
}

/** The builder's tools, so a drawn order is made exactly like a fixed one. */
export interface Kit{
 lad(lane:number):void;gate():void;cache(p:Pt,s:string):void;aide(p:Pt,s:string):void;fort(p:Pt,s:string):void;regroup(p:Pt,s:string):void
 moving(team:Side,from:Pt,to:Pt,place:string,ward:string,ash:string,seconds?:number):void
 hunt(p:Pt,s:string,prey:Side):void
 colours():void
}
export interface Ground{intact:boolean;gateLost:boolean}
type Made={place:string}
type Card=[kind:Plan|'any',make:()=>void]

/** How many hunts a night holds, and in which phases. */
export function huntPhases(m:Match):Phase[]{
 const r=new Random(m.seed*53+1201)
 if(m.length==='slice')return ['breach']
 if(m.length==='full')return ['wall','breach','retreat']
 return shuffled<Phase>(['breach','retreat'],r)
}
/** Whose captain is marked. Both armies have one at stake on most nights. */
export const preyIn=(m:Match,phase:Phase):Side=>{
 const n=huntPhases(m).indexOf(phase)
 return new Random(m.seed*61+77).int(2)===n%2?'ward':'ash'
}

/** Tonight's orders for one phase. The opening and closing orders of each
 * phase stay put, since the siege turns on them. Everything between is drawn
 * from places both armies can reach, leaning towards the host's plan. The
 * number of orders never changes, so a night's goals stay fair. */
export function tonight(phase:Phase,m:Match,ground:Ground,count:number,o:Made[],k:Kit){
 const r=new Random(m.seed*(97+phases.indexOf(phase)*12)+3307),plan=planOf(m.seed),full=m.length==='full'
 const {lad,gate,cache,aide,fort,regroup,moving}=k
 const any='any' as const
 /** A banner on the move decides itself unless both armies have time to reach it. */
 const long=(cards:Card[])=>full?cards:[]
 /** Deal cards until the phase holds n orders. */
 const deal=(cards:Card[],n:number,next='')=>{
   let hand=[...cards],lead=true,misses=0
   while(o.length<n){
     if(!hand.length)hand=[...cards]
     const pool=lead&&hand.some(c=>c[0]===plan)?hand.filter(c=>c[0]===plan):hand
     const total=pool.reduce((s,c)=>s+(c[0]===plan?3:1),0)
     let draw=r.next()*total,card=pool[pool.length-1]
     for(const c of pool)if((draw-=c[0]===plan?3:1)<0){card=c;break}
     const before=o.at(-1)?.place,size=o.length
     card[1]()
     // Never the same ground twice in a row.
     if(o.length>size&&(o.at(-1)!.place===before||o.length===n&&o.at(-1)!.place===next)&&misses++<24){
       o.pop()
       // Nothing left in hand suits this spot. Shuffle the pack back in.
       if(misses%6===0)hand=[...cards]
       continue
     }
     hand.splice(hand.indexOf(card),1);lead=false;misses=0
   }
 }
 // Isengard's climbers seldom hold the far west end, so it is not asked of them.
 const west=(cards:Card[])=>m.side==='ward'?cards:[]
 const pick=(...cards:(()=>void)[])=>cards[r.int(cards.length)]()
 const hunted=huntPhases(m).includes(phase)
 /** Put the hunt somewhere past the opening, once the slots are known. */
 const mark=(from:number,to:number,...posts:[Pt,string][])=>{
   if(!hunted||to<=from)return
   const i=from+r.int(to-from),near=[o[i-1]?.place,o[i+1]?.place]
   const free=posts.filter(p=>!near.includes(p[1])),[p,s]=(free.length?free:posts)[r.int(free.length||posts.length)]
   k.hunt(p,s,preyIn(m,phase))
   o.splice(i,1,o.pop()!)
 }
 if(phase==='wall'){
   const first=[1,1,0,2][r.int(4)],last=[0,1,2].filter(l=>l!==first)[r.int(2)]
   lad(first)
   deal([
     ['ladders',()=>lad(0)],['ladders',()=>lad(1)],['ladders',()=>lad(2)],['ladders',()=>lad(3)],
     ['iron',gate],...west([['iron',()=>fort(at(-13,-1),'West postern')],['fire',()=>cache(at(-12,-2),'West watch')]]),
     ...long([['iron',()=>moving('ash',road(34.5),road(4.84),'Chain piers','Stop the ram crew','Escort the ram crew')],
       ['fire',()=>moving('ward',at(-11,-2.7),at(27,-2.7),'Parapet walk','Escort the relief bowmen','Break the relief column',37)]]),
     ['fire',()=>aide(at(27,-2),'East ladder')],
     ['fire',()=>cache(at(21,-1),'Cinder store')],
     [any,()=>fort(at(3,-2),'Culvert watch')],[any,()=>fort(at(37,-2),'East stair')],[any,()=>regroup(at(-11,-2),'West watch')]
   ],count-1,['East spur','East ladder','Culvert watch','West watch'][last])
   lad(last)
   if(full)mark(6,count-1,[at(3,-2),'Culvert watch'],[at(30,-2),'East stair'])
 }
 if(phase==='fuse')deal([
   ['fire',()=>cache(at(20,-1),'The spillway')],['fire',()=>cache(at(21,0),'Cinder store')],['fire',()=>aide(at(27,-2),'East ladder')],
   [any,()=>moving('ward',at(37,-2),at(4,-2),'Culvert watch','Bring arrows west','Cut the supply line')],
   ['ladders',()=>lad(2)],['ladders',()=>lad(1)],['iron',gate],[any,()=>fort(at(1,-2),'Archers’ stand')],[any,()=>fort(at(37,-2),'East stair')]
 ],count)
 if(phase==='breach'&&ground.intact){
   pick(()=>lad(2),()=>lad(3),()=>lad(1))
   deal([
     ['ladders',()=>lad(2)],['ladders',()=>lad(3)],['ladders',()=>lad(1)],['iron',gate],...west([['iron',()=>fort(at(-13,-1),'West postern')],['fire',()=>cache(at(-12,-2),'West watch')]]),
     ...(m.side==='ash'?[['fire',()=>cache(at(21,-1),'Cinder store')] as Card]:[]),
     ...long([['iron',()=>moving('ash',road(35),road(4.7),'Chain piers','Turn back the vanguard','Lead the vanguard')]]),
     ['fire',()=>aide(at(27,-2),'East ladder')],[any,()=>fort(at(3,-2),'Culvert watch')],[any,()=>regroup(at(-11,-2),'West watch')]
   ],count-1,'Hornburg gate')
   gate()
   mark(1,count-1,[at(-4,-2),'West watch'],[at(3,-2),'Culvert watch'],[at(33,-2),'East stair'])
 }else if(phase==='breach'){
   fort(at(13,0),'The breach')
   const late=r.int(2),colours=m.mode!=='free'
   if(colours&&!late)k.colours()
   const cards:Card[]=[
     ['ladders',()=>fort(at(-9,-22),'West stair')],['ladders',()=>fort(at(22,-11),'East vault')],['ladders',()=>fort(at(19,-21),'East court')],
     ['iron',()=>moving('ash',at(13,16),at(13,-17),'Stream court','Stop the spear column','Escort the spear column')],['iron',()=>fort(at(13,-8),'Spillway')],
     ['iron',()=>fort(at(13,-12),'Stream court')],
     ['fire',()=>cache(at(18,-13),'Sluice house')],['fire',()=>aide(at(30,-16),'Bell store')],['fire',()=>aide(at(7,-9),'Fallen arch')],['fire',()=>cache(at(13,1),'The breach')],
     ...long([['fire',()=>moving('ward',at(32,-18),at(0,-28),'Refuge road','Guard the stretcher party','Hunt the guard escort')]]),
     [any,()=>fort(at(-2,-12),'Cistern')],[any,()=>regroup(at(7,-20),'Stream court')],[any,()=>aide(at(8,-15),'Stream court')]
   ]
   if(colours&&late){deal(cards,2);k.colours()}
   deal(cards,count-1,'Low road')
   const first=o.findIndex(x=>x.place==='Fallen arch'&&(x as {task?:string}).task==='colours')
   pick(()=>fort(at(0,-23),'Low road'),()=>fort(at(-9,-22),'West stair'),()=>aide(at(-2,-13),'Cistern'))
   // The colours fall with Ione, so the hunt takes one of the other slots.
   const slot=full?5+r.int(count-7):[1,2].find(i=>i!==first)!
   mark(slot,slot+1,[at(8,-16),'Stream court'],[at(-2,-14),'Cistern'],[at(18,-14),'Sluice house'])
 }
 if(phase==='retreat'){
   const {intact,gateLost}=ground
   const inside:Card[]=[
     ['ladders',()=>fort(at(-20,-29),'The cloister')],['iron',()=>fort(at(-26,-6),'Watch gate')],
     ['fire',()=>aide(at(-26,-7),'Watch gate')],[any,()=>fort(at(-29,-12),'Linden court')],...long([[any,()=>regroup(at(-26,-19),'Linden court')],[any,()=>regroup(at(-29,-26),'Kingless hall')]])
   ]
   if(!intact)inside.push(['ladders',()=>fort(upper(-17),'Upper ramp')],...long([['fire',()=>cache(upper(-18),'Upper ramp')]]))
   if(!gateLost)inside.push(['iron',gate],...long([['iron',()=>cache(road(7),'Ram wagon')]]))
   if(full&&!intact)inside.push(['ladders',()=>moving('ash',upper(-12),at(-30,-6),'Linden court','Block the flank attack','Outflank the guard',36)],
     ['fire',()=>moving('ward',upper(4),at(-26,-25),'The cloister','Guide the last patrol','Cut off the last patrol')])
   if(full&&!gateLost)inside.push(['iron',()=>moving('ash',road(21),at(-27,-12),'Watch gate','Stop their banner','Breach the high court',39)])
   deal(inside,count-2,gateLost?'High court':'The high span')
   mark(full?4:1,count-2,[at(-27,-14),'Linden court'],[at(-21,-27),'The cloister'])
 }
 if(phase==='sortie'&&full)deal([
   ['ladders',()=>fort(at(-27,-11),'Keep approach')],['iron',gate],['iron',()=>fort(at(-26,-3),'Inner gate')],
   ['fire',()=>aide(at(-26,-9),'Watch gate')],[any,()=>regroup(at(-26,-18),'Linden court')]
 ],count,'The high span')
 if(phase==='dawn')deal([
   ['ladders',()=>moving('ash',at(8,53),at(-16,43),'Banner ground','Turn their flank','Save the Isengard colours')],
   ['iron',()=>fort(at(-8,48),'East ford')],['iron',()=>fort(at(-10,55),'White stone')],
   ['fire',()=>cache(at(0,53),'Banner ground')],[any,()=>fort(at(-2,54),'White stone')],[any,()=>regroup(at(-14,52),'East ford')]
 ],count,'The ford')
}
