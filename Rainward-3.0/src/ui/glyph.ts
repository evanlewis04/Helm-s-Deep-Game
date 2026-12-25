import {label as named} from '../bindings'
import {device} from '../insignia'
import type {Person} from '../art/types'
const art:Record<string,string>={
 ward:device(false),
 ash:device(true),
 sword:'<path d="M10 37 34 9 42 6 40 14 15 40M6 25l17 17M8 36l4 4-6 5-3-3Zm9-7 17-16"/>',
 pole:'<path d="m7 39 24-24m-21 27 24-24M31 15l1-5 12-6-6 12-4 2zM23 19l7 7M6 38l5 5"/>',
 axes:'<path d="M10 42 36 10M38 42 12 10M17 5 5 15l-2-7L11 2ZM31 5l12 10 2-7-8-6ZM8 15l6 6M40 15l-6 6"/>',
 staff:'<path d="M9 43 33 16m-5 2-4-10 7 3 9-7-2 11 7 5-12 2M6 40l8 6"/><circle cx="33" cy="15" r="3"/>',
 bow:'<path d="M6 6q21 5 32 33L6 6M8 38 40 8m-10 1 10-1-1 10M8 33l8 8"/>',
 bash:'<path d="M15 10 29 4l14 6-3 19-11 13-11-13zM4 16h6M2 23h9M6 30h6M29 9v26"/>',
 charge:'<path d="M6 36 28 9l-3 13L43 9 22 39l3-14zM4 10h12L6 20"/>',
 quake:'<path d="M11 16 23 4l19 18-11 12zM20 25 4 41l3 3 17-16M25 37l-2 7M33 39l4 4M9 22H3"/>',
 leap:'<path d="M5 34C7-2 39-2 42 29L32 19M42 29l3-13M5 39h10m4 0h10m4 0h10"/><circle cx="24" cy="23" r="4"/>',
 rally:'<path d="M10 44V5q8-5 16 0T42 6v21q-7 5-16 0t-16 0M25 10v12m-6-6h12"/>',
 sun:'<circle cx="24" cy="24" r="11"/><path d="M24 1v12m0 22v12M1 24h12m22 0h12M8 8l8 8m16 16 8 8M8 40l8-8m16-16 8-8M24 16v16m-8-8h16"/>',
 route:'<path d="m10 32 14-14 14 14M10 21 24 7l14 14M24 18v24"/>',
 ladder:'<path d="M14 3v42M34 3v42M14 9h20M14 19h20M14 29h20M14 39h20"/>',
 flag:'<path d="M10 44V6q8-5 16 0T42 6l-6 9 6 10q-7 6-16 1t-16 0"/>',
 pause:'<path d="M17 10v28M31 10v28" stroke-width="5"/>',
 arrow:'<path d="M5 24h38L29 10M43 24 29 38M7 17l6 7-6 7"/>',
 settings:'<circle cx="24" cy="24" r="7"/><path d="m20 3-1 5-5 2-5-2-4 6 4 4-1 4-5 3 2 7h5l3 4-1 5 7 3 3-4h5l3 4 7-3-1-5 3-4h5l2-7-5-3-1-4 4-4-4-6-5 2-5-2-1-5z"/>',
 map:'<path d="M5 9 17 4l14 6 12-4v33l-12 5-14-6-12 4zM17 4v34M31 10v34"/>',
 fire:'<path d="M24 44C6 44 3 25 14 16l3 8c4-5-2-13 8-22 0 14 12 11 10 23l5-7c9 12-2 26-16 26Z"/><path d="M24 44c-7-3-9-11-1-18-1 7 8 8 1 18z"/>',
 heart:'<path d="M24 42 6 24C-3 11 14 1 24 13 34 1 51 11 42 24z"/>',
 horse:'<path d="M8 43q18-19 10-27l-7 3-6-4L16 4l9 4 9-3 8 9-5 9-8-1q-2 14 7 21M21 12l4 2"/>',
 hook:'<path d="M36 7 15 31c-7 10 4 15 10 7l5-10-10 5m16-26 5 8M27 5l9 2"/>',
 horn:'<path d="M5 9 13 6c1 11 8 16 18 16l12-7v26l-12-6C16 35 6 26 5 9ZM22 20l-4 12M31 22v13"/>',
 // Raid sites. The names match the loot kinds.
 chest:'<path d="M5 20q0-10 10-10h18q10 0 10 10v21H5zM5 23h15m8 0h15M20 18h8v10h-8zM13 10v13M35 10v13M13 28v13M35 28v13"/>',
 arrows:'<path d="M13 44V11m-6 6 6-9 6 9M35 44V11m-6 6 6-9 6 9M24 44V7m-6 6 6-9 6 9M8 31h32M8 36h32"/>',
 stores:'<path d="M13 5h22q8 19 0 38H13Q5 24 13 5ZM8 15h32M8 33h32M20 5q-3 19 0 38M28 5q3 19 0 38"/>',
 banner:'<path d="M7 7h34M24 2v5M12 7v33l5-6 7 10 7-10 5 6V7M24 14v13m-6-7h12"/>',
 cage:'<path d="M7 43V19Q7 5 24 5t17 14v24zM16 7v36M24 5v38M32 7v36M7 27h34"/>',
 steel:'<path d="M24 4 29 11v20H19V11zM12 31h24M24 31v11M20 44h8"/>',
 beds:'<path d="M18 5h12v13h13v12H30v13H18V30H5V18h13z"/>',
 // Upgrade paths and what their steps change.
 arms:'<path d="M7 5 36 36M41 5 12 36M29 41l12-12M19 41 7 29M36 36l7 7M12 36l-7 7M7 5l1 8M7 5l8 1M41 5l-1 8M41 5l-8 1"/>',
 might:'<path d="M14 5q10 9 20 0l9 9-6 8v17q-13 8-26 0V22l-6-8zM24 11v31M12 30q12 6 24 0"/>',
 raid:'<path d="M19 24h10l-3 21h-4zM15 24h18M24 20c-13-1-8-10 0-18 8 8 13 17 0 18z"/>',
 sweep:'<path d="M5 36Q10 8 43 9M5 36l1-12M5 36l11-6M17 41q5-17 26-19"/>',
 skull:'<path d="M9 23Q8 5 24 5t15 18l-5 8v10H14V31zM16 21h5v4h-5zM27 21h5v4h-5zM21 41v-6M27 41v-6"/>',
 swift:'<path d="M27 4 9 27h13l-4 17 21-26H26z"/>',
 long:'<path d="M6 24h36M34 15l9 9-9 9M6 14v20M15 20v8M24 20v8"/>',
 pierce:'<path d="M3 24h42M37 16l8 8-8 8M18 8q-8 16 0 32M28 8q8 16 0 32"/>',
 volley:'<path d="M6 24h36m-8-7 8 7-8 7M8 14 37 5m-9-2 9 2-5 7M8 34l29 9m-5-7 5 7-9 2"/>',
 plate:'<path d="M24 4 41 10v13q0 14-17 21Q7 37 7 23V10zM24 4v40M7 21h34"/>',
 boot:'<path d="M17 5h13v20l11 7q3 3 2 10H15zM15 34h13M5 13h6M2 22h9M5 31h6"/>',
 leaf:'<path d="M7 43Q14 24 31 15M12 35C3 14 22 7 42 5c1 23-8 34-24 32"/>',
 drop:'<path d="M24 4q15 18 15 26a15 14 0 0 1-30 0Q9 22 24 4ZM16 31q1 7 8 7"/>',
 glass:'<path d="M11 5h26M11 43h26M15 5q0 12 9 19 9-7 9-19M15 43q0-12 9-19 9 7 9 19M19 38h10"/>',
 star:'<path d="m24 4 6 13 14 2-10 10 3 15-13-8-13 8 3-15L4 19l14-2z"/>',
 ring:'<circle cx="24" cy="24" r="4"/><circle cx="24" cy="24" r="12"/><circle cx="24" cy="24" r="20"/>',
 hand:'<path d="M14 27V12q0-4 3-4t3 4v10V7q0-4 3-4t3 4v15V9q0-4 3-4t3 4v15-8q0-3 3-3t3 3v14q0 15-13 15-8 0-12-7L6 31q-1-5 3-5z"/>',
 host:'<circle cx="24" cy="13" r="6"/><circle cx="9" cy="19" r="4"/><circle cx="39" cy="19" r="4"/><path d="M13 43V33q0-9 11-9t11 9v10M4 40v-7q0-5 5-5M44 40v-7q0-5-5-5"/>',
 answer:'<path d="M9 41 31 19M31 19l3-9 8-4-3 9-8 4ZM8 31l10 10M5 45l6-6M8 20A15 15 0 0 1 24 7M8 20 4 12m4 8 8-4"/>',
 maul:'<path d="M9 5h30v15H9zM9 12H4M44 12h-5M21 20v17h6V20M5 44h38M12 37l-5-5M36 37l5-5"/>',
 rage:'<path d="M24 42 6 24C-3 11 14 1 24 13 34 1 51 11 42 24zM24 13l-6 8 11 5-7 8"/>',
 candle:'<path d="M17 23h14v20H17zM10 43h28M24 23v-5M24 18c-8-4-5-9 0-15 5 6 8 11 0 15ZM17 30q4 4 5-1"/>',
 wind:'<path d="M4 17h25q8 0 8-6t-6-6q-6 0-6 5M4 25h33q7 0 7 6t-6 6q-6 0-6-5M4 33h16q6 0 6 5t-5 5q-4 0-4-4"/>',
 crown:'<path d="M8 34 4 12l12 9 8-15 8 15 12-9-4 22zM8 42h32"/>',
 feast:'<path d="M12 5h24q2 20-12 21Q10 25 12 5ZM24 26v14M14 43h20M13 14h22M36 8q8 0 7 7t-10 6"/>',
 blind:'<path d="M4 24q20-24 40 0-20 24-40 0ZM8 42 40 6"/><circle cx="24" cy="24" r="6"/>',
 book:'<path d="M24 11Q15 4 4 8v31q11-4 20 3 9-7 20-3V8Q33 4 24 11zM24 11v31M10 16q5-1 9 1M10 24q5-1 9 1M29 17q4-2 9-1M29 25q4-2 9-1"/>',
 // Interface marks.
 lock:'<path d="M9 22h30v20H9zM15 22v-6q0-10 9-10t9 10v6M24 29v6"/>',
 check:'<path stroke-width="4" d="M8 26 20 38 41 11"/>',
 moon:'<path d="M37 31A19 19 0 1 1 21 6a15 15 0 0 0 16 25ZM36 6v9m-4-5h9"/>',
 again:'<path d="M40 24a16 16 0 1 1-5-12M36 3v10H26"/>',
 rise:'<path d="M9 25 24 9l15 16M9 40l15-16 15 16"/>',
 door:'<path d="M26 14V6H8v36h18v-8M18 24h22M32 16l8 8-8 8"/>',
 keep:'<path d="M9 43V18H5V6h7v5h7V6h10v5h7V6h7v12h-4v25zM19 43V32q0-6 5-6t5 6v11M9 18h30"/>',
}
/** Whether a name has a drawing. Unknown names fall back to the sun. */
export const drawn=(name:string)=>Object.hasOwn(art,name)
export const glyph=(name:string,cls='')=>`<svg aria-hidden="true" class="glyph ${cls}" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.5">${art[name]||art.sun}</svg>`
export const abilityArt:Record<string,string>={serin:'rally',kesh:'leap',tor:'quake',vark:'charge',gorv:'horn',rusk:'bow',vela:'sun',rider:'horse',warden:'bash',raider:'hook',runner:'fire'}
/** A key by the letter the game was written with, shown as the one the player uses. */
export const kbd=(name:string)=>`<kbd>${named(name)}</kbd>`
// One source for the equipped icon, its label and the name on the R key.
const melee:Record<Person,[string,string]>={
 warden:['sword','Sword'],serin:['sword','Sword'],tor:['quake','War hammer'],
 raider:['sword','Cleaver'],climber:['hook','Hook blade'],pikeman:['pole','Pike'],
 vark:['axes','Twin axes'],rider:['pole','War lance'],runner:['fire','Lantern'],
 vela:['staff','Beacon staff'],gorv:['quake','Gate-cleaver'],kesh:['bow','Longbow'],rusk:['bow','Horn bow'],
 goblin:['sword','Scavenged blade'],hillman:['axes','Long axe'],mauler:['quake','Siege maul'],bowman:['bow','Short bow'],troll:['quake','Tree trunk']
}
/** A champion's weapon goes by the name he chose it by. */
export function weaponLabel(look:Person,aim:boolean,own=''){
 const [icon,kind]=melee[look],label=own||kind
 if(look==='kesh'||look==='vela'||look==='rusk'||look==='bowman')return {icon,label,swap:named('RMB')+' · Focus'}
 return aim?{icon:'bow',label:'Longbow',swap:kbd('R')+' '+label}:{icon,label,swap:kbd('R')+' Bow'}
}
export const clock=(t:number)=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')

export const strokeWarning='<path d="M2 13 20 2 38 13 20 9Z"/>'
export const bowWarning='<path d="M20 1 30 16 22 13 22 21 25 24 25 28 20 26 15 28 15 24 18 21 18 13 10 16Z"/>'
export const shieldMark='<path d="M2 17 27 5 45 2 63 5 88 17 63 10 52 9 45 16 38 9 27 10Z"/>'
