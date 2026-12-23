import {defaultMatch,defaults,type Match,type Mode,type Options,type Side} from '../sim/core'
import {challenges} from '../sim/saga'
import {restore,type Book} from '../sim/ascent'

/** What the browser keeps between nights. The readers accept anything and
 * return something playable. Storage itself may throw at any moment. */
const VERSION=2
export type Slot='Options'|'Match'|'Book'
export function read(slot:Slot):unknown{
 try{return JSON.parse(localStorage.getItem('rainward3'+slot)||'null')}catch{return null}
}
export function write(slot:Slot,value:object){
 try{localStorage.setItem('rainward3'+slot,JSON.stringify(slot==='Book'?value:{...value,version:VERSION}));return true}catch{return false}
}
const record=(raw:unknown)=>raw&&typeof raw==='object'?raw as Record<string,unknown>:{}
const allowed:Partial<Record<keyof Options,string[]>>={preset:['low','balanced','high'],aa:['fxaa','msaa','off'],
 renderer:['auto','webgl','webgpu'],distance:['standard','close','wide']}
/** Older versions stored music under the effects. Give those players the new
 * balance once and leave every other choice alone. */
export function readOptions(raw:unknown):{opts:Options;moved:boolean}{
 const saved=record(raw),opts={...defaults},old=!(Number(saved.version)>=VERSION)
 for(const key of Object.keys(defaults) as (keyof Options)[]){
   if(old&&(key==='volume'||key==='music'||key==='sfx'))continue
   const v=saved[key]
   if(typeof v!==typeof defaults[key]||typeof v==='number'&&!Number.isFinite(v))continue
   if(allowed[key]&&!allowed[key]!.includes(v as string))continue
   Object.assign(opts,{[key]:v})
 }
 return {opts,moved:old&&raw!=null}
}
export const rules:Record<Side,[mode:Mode,name:string][]>={
 ash:[['conquest','Conquest'],['chronicle','Chronicle']],
 ward:[['chronicle','Chronicle'],['free','What If']]
}
/** The nearest valid rules for a side. The first in its list is the default. */
export const modeFor=(side:Side,mode?:unknown):Mode=>rules[side].find(([m])=>m===mode)?.[0]??rules[side][0][0]
export function readMatch(raw:unknown):Match{
 const saved=record(raw),m:Match={...defaultMatch,length:'short',challenge:'soldier'}
 if(saved.side==='ward'||saved.side==='ash')m.side=saved.side
 if(['slice','short','full'].includes(saved.length as string))m.length=saved.length as Match['length']
 // Before this version Isengard could only raid. Offer its own night first.
 m.mode=modeFor(m.side,m.side==='ash'&&!(Number(saved.version)>=VERSION)?undefined:saved.mode)
 if(['raider','pikeman','climber'].includes(saved.assault as string))m.assault=saved.assault as Match['assault']
 if(Object.hasOwn(challenges,String(saved.challenge)))m.challenge=saved.challenge as Match['challenge']
 return m
}
export const matchChoices=({side,length,mode,assault,challenge}:Match)=>({side,length,mode,assault,challenge})
export const readBook=():Book=>restore(read('Book'))
/** A new night. Any whole number the generator can take. */
export const nightfall=(random=Math.random)=>1+Math.floor(random()*2147483646)
