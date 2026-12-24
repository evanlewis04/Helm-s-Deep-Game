import type {Battle} from './battle'

/** One number for a night, so that two of them can be compared. It counts
 * what the player did, then weighs it by how hard the night was set. */
export interface Tallied{total:number;parts:[name:string,points:number][];weight:number}
/** A brisk win, in seconds, by length of battle. */
const par={slice:300,short:540,full:2100}
export function scoreOf(b:Battle):Tallied{
 const d=b.d,win=!!d.result?.win&&!d.result.preview,mine=b.m.side,long=b.m.length==='full'?.5:1
 const helped=d.ledger.filter(e=>e.winner===mine&&e.assisted).length
 // Only a siege that ends when it is won can be won quickly.
 const race=win&&(b.m.mode==='conquest'||b.m.mode==='stand')
 const parts:[string,number][]=[
   ['Victory',win?2000:0],
   ['Orders you helped win',Math.round(helped/Math.max(1,d.ledger.length)*2000)],
   ['Foes felled',Math.round(b.kills*4*long)],
   ['Captains and trolls',b.glory.captains*110],
   [b.ward?'Stores saved':'Raids',b.spoils.filter(s=>s.state==='done'&&s.by===mine).length*90],
   ['Deeds',b.deeds.filter(x=>x.done).length*200],
   ['Speed',race?Math.max(0,Math.round((par[b.m.length]-b.fought)*2*long)):0],
   ['Falls',b.deaths*-120]
 ]
 const weight=({story:.7,soldier:1,warlord:1.5} as const)[b.challenge]*(1+b.bonus)
 return {total:Math.max(0,Math.round(parts.reduce((n,p)=>n+p[1],0)*weight/10)*10),parts:parts.filter(p=>p[1]),weight}
}
