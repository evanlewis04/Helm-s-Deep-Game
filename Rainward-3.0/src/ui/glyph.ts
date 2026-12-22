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
}
export const glyph=(name:string,cls='')=>`<svg aria-hidden="true" class="glyph ${cls}" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.5">${art[name]||art.sun}</svg>`
export const abilityArt:Record<string,string>={serin:'rally',kesh:'leap',tor:'quake',vark:'charge',rusk:'bow',vela:'sun',rider:'horse',warden:'bash',raider:'hook',runner:'fire'}
export const kbd=(name:string)=>`<kbd>${name}</kbd>`
// One source for the equipped icon, its label and the name on the R key.
const melee:Record<Person,[string,string]>={
 warden:['sword','Sword'],serin:['sword','Sword'],tor:['quake','War hammer'],
 raider:['sword','Cleaver'],climber:['hook','Hook blade'],pikeman:['pole','Pike'],
 vark:['axes','Twin axes'],rider:['pole','War lance'],runner:['fire','Lantern'],
 vela:['staff','Beacon staff'],kesh:['bow','Longbow'],rusk:['bow','Horn bow'],
 goblin:['sword','Scavenged blade'],hillman:['axes','Long axe'],mauler:['quake','Siege maul'],bowman:['bow','Short bow'],troll:['quake','Tree trunk']
}
export function weaponLabel(look:Person,aim:boolean){
 const [icon,label]=melee[look]
 if(look==='kesh'||look==='vela'||look==='rusk'||look==='bowman')return {icon,label,swap:'RMB · Focus'}
 return aim?{icon:'bow',label:'Longbow',swap:kbd('R')+' '+label}:{icon,label,swap:kbd('R')+' Bow'}
}
export const clock=(t:number)=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')

export const strokeWarning='<path d="M2 13 20 2 38 13 20 9Z"/>'
export const bowWarning='<path d="M20 1 30 16 22 13 22 21 25 24 25 28 20 26 15 28 15 24 18 21 18 13 10 16Z"/>'
export const shieldMark='<path d="M2 17 27 5 45 2 63 5 88 17 63 10 52 9 45 16 38 9 27 10Z"/>'
