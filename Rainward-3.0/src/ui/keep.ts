import {clock} from './glyph'
import {restore,type Book} from '../sim/ascent'
import {titles} from '../sim/director'
import {phases,kits,type Phase,type Role} from '../sim/core'
import {freeze,revive,SNAPSHOT} from '../sim/snapshot'
import type {Battle,Spawn} from '../sim/battle'

/** The battle that waits to be gone on with. One, and only one, is kept. */
const SLOT='rainward3Battle'
export interface Start {phase:Phase;role:Role;spawn:Spawn}
/** What the title says of it without reading the whole. */
export interface Waiting {name:string;order:string;fought:string;side:'ward'|'ash';at:number}
export interface Kept {battle:Battle;began:Book;chosen:number;start:Start}
/** The last battle could not be stored. */
export let refused=false
export function keep(b:Battle,began:Book,chosen:number,start:Start,now=Date.now()):boolean{
 if(b.d.result)return false
 const about:Waiting={name:titles[b.phase],order:b.d.objective().label,fought:clock(b.fought),side:b.m.side,at:now}
 try{
   // Two lines: the title reads the first and leaves the other alone.
   localStorage.setItem(SLOT,JSON.stringify({v:SNAPSHOT,about,began,chosen,start})+'\n'+JSON.stringify(freeze(b)))
   refused=false;return true
 }catch(e){
   // Better none than one from another part of the night.
   if(!(e instanceof DOMException))console.warn('The battle was not saved.',e)
   drop();refused=true;return false
 }
}
export function drop(){try{localStorage.removeItem(SLOT)}catch{}}
const raw=()=>{try{return localStorage.getItem(SLOT)??''}catch{return ''}}
function head(line:string){
 const h=JSON.parse(line)
 if(h?.v!==SNAPSHOT||!h.about||typeof h.about.name!=='string'||h.about.side!=='ward'&&h.about.side!=='ash')throw Error('Not a battle of this version')
 return h
}
export function waiting():Waiting|null{
 const text=raw(),i=text.indexOf('\n')
 if(i<0)return null
 try{
   const a=head(text.slice(0,i)).about,safe=(s:unknown)=>String(s).replace(/[<>&"]/g,'').slice(0,60)
   return {name:safe(a.name),order:safe(a.order),fought:safe(a.fought),side:a.side,at:Number(a.at)||0}
 }catch{return null}
}
/** The battle itself, tried out first. One that cannot be read is let go. */
export function fetch():Kept|null{
 const text=raw(),i=text.indexOf('\n')
 if(i<0){if(text)drop();return null}
 try{
   const h=head(text.slice(0,i)),battle=revive(text.slice(i+1))
   if(!battle)throw Error('It cannot be fought on')
   const s=h.start??{},role=Object.hasOwn(kits,String(s.role))?s.role as Role:battle.m.side==='ward'?'warden':'raider'
   return {battle,began:restore(h.began),chosen:Number(h.chosen)||0,
     start:{phase:phases.includes(s.phase)?s.phase:'rain',role,spawn:['order','wall','field','gate','keep','ford','courtyard'].includes(s.spawn)?s.spawn:'order'}}
 }catch(e){console.warn('The saved battle is gone.',e);drop();return null}
}
