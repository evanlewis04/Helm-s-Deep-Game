import {defaultMatch,defaults,type Match,type Mode,type Options,type Side} from '../sim/core'
import {challenges,loadOf} from '../sim/saga'
import {BOOK,champions,lowered,outgrown,restore,type Book,type Champion} from '../sim/ascent'
import {dailyMatch,dayNumber} from '../sim/daily'

/** What the browser keeps between nights. The readers accept anything and
 * return something playable. Storage itself may throw at any moment. */
const VERSION=2
export type Slot='Options'|'Match'|'Book'|'Annals'|'Freed'|'Keys'|'Quality'
export function read(slot:Slot):unknown{
 try{return JSON.parse(localStorage.getItem('rainward3'+slot)||'null')}catch{return null}
}
/** What the browser last refused to keep. The pages say so while there is any. */
export const unsaved=new Set<Slot>()
export const UNSAVED='This browser is not keeping your progress. It will be lost when the page closes.'
export function write(slot:Slot,value:object){
 try{localStorage.setItem('rainward3'+slot,JSON.stringify({...value,version:slot==='Book'?BOOK:VERSION}));unsaved.delete(slot);return true}
 catch{unsaved.add(slot);return false}
}
const record=(raw:unknown)=>raw&&typeof raw==='object'?raw as Record<string,unknown>:{}
const allowed:Partial<Record<keyof Options,string[]>>={preset:['low','balanced','high'],aa:['fxaa','msaa','off'],
 renderer:['auto','webgl','webgpu'],distance:['standard','close','wide'],height:['auto','high','low']}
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
 // Whoever once chose a quality other than the first one meant it.
 if(raw!=null&&typeof saved.auto!=='boolean')opts.auto=opts.preset===defaults.preset
 return {opts,moved:old&&raw!=null}
}
export const rules:Record<Side,[mode:Mode,name:string][]>={
 ash:[['conquest','Conquest'],['chronicle','Chronicle']],
 ward:[['chronicle','Chronicle'],['stand','Last Stand'],['free','What If']]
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
 const load=loadOf(saved.burdens);if(load.length)m.burdens=load
 return m
}
export const matchChoices=({side,length,mode,assault,challenge,burdens}:Match)=>({side,length,mode,assault,challenge,burdens})
export const readBook=():Book=>restore(read('Book'))
/** Champions whose upgrades have all come back to be chosen again. Ask before the book is written. */
export const freed=()=>outgrown(read('Book'))
/** The same list, kept from the first time it is asked until pardon() is
 * called. The book itself forgets as soon as it is written in the new form. */
export function returned():Champion[]{
 const raw=read('Book'),now=outgrown(raw)
 if(now.length||lowered(raw).length)write('Freed',{who:now,moved:true})
 const kept=record(read('Freed')).who
 return Array.isArray(kept)?champions.filter(c=>kept.includes(c)):now
}
/** Somebody's rank or upgrades came out differently in the new book. */
export const resettled=()=>record(read('Freed')).moved===true
export const pardon=()=>write('Freed',{who:[]})
/** A whole night on one line, so that a reload can come back to it. The lent
 * champions of a daily battle are drawn again from its date. */
export const seal=(m:Match,chosen=false)=>JSON.stringify({...matchChoices(m),seed:m.seed,...(m.daily?{daily:m.daily}:{}),again:!!m.again,chosen})
export function unseal(line:string|null):{match:Match;chosen:boolean}|null{
 let raw:Record<string,unknown>
 try{raw=record(JSON.parse(line||'null'))}catch{return null}
 const seed=Number(raw.seed),again=raw.again===true?{again:true}:{}
 if(!Number.isInteger(seed)||seed<1||seed>2147483646)return null
 if(raw.daily!==undefined){
   const date=String(raw.daily)
   return /^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(dayNumber(date))?{match:{...dailyMatch(date),...again},chosen:false}:null
 }
 const match:Match={...readMatch({...raw,version:VERSION}),seed,...again}
 if(match.side==='ward')delete match.assault
 return {match,chosen:raw.chosen===true}
}
/** A new night. Any whole number the generator can take. */
export const nightfall=(random=Math.random)=>1+Math.floor(random()*2147483646)
