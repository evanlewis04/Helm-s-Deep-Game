import {cap,kits,type Options,type Side,type Voice} from '../sim/core'
import {lieutenants,she} from '../sim/night'
import type {Battle} from '../sim/battle'

/** Reads the captains' lines aloud with the voices installed on this computer.
 * A voice that is not local sends the text to a server, so it is never used,
 * and no line is ever spoken without naming a local one. */
export type Talker=Pick<SpeechSynthesis,'getVoices'|'speak'|'cancel'|'speaking'|'pending'>
const talker=():Talker|undefined=>{try{return globalThis.speechSynthesis}catch{return undefined}}
const installed=(s?:Talker)=>{try{return (s?.getVoices()??[]).filter(v=>v.localService===true)}catch{return []}}
const english=(list:SpeechSynthesisVoice[])=>list.filter(v=>/^en\b/i.test(v.lang))
/** Why lines cannot be read aloud here, in words for the options page. Empty when they can. */
export function silence(s=talker()){
 const list=installed(s)
 return english(list).length?'':list.length?'No English voice on this computer':'This computer has no voice installed'
}
// Voices carry no mark for man or woman, only a name.
const WOMEN=/\b(zira|hazel|susan|heera|catherine|linda|eva|aria|jenny|michelle|sonia|libby|samantha|karen|moira|tessa|fiona|victoria|kate|serena|allison|ava|martha|nicky|vicki|kathy|female|woman)\b/i
const MEN=/\b(david|mark|george|james|richard|ravi|sean|guy|ryan|daniel|alex|fred|oliver|thomas|tom|aaron|arthur|gordon|lee|rishi|ralph|bruce|junior|male|man)\b/i
/** Everyone with a line, so that each keeps his own place in the choir. */
const choir:Record<Side,string[]>={
 ward:['Caelan','Durn Brassbound','Liswen','Hornburg guard','Captain Ione','Lookout','Ysra','Hildred',...lieutenants.ward],
 ash:['Grâsh Blacktusk','Gorvath Ironhide','Uruk sergeant','Rusk Reedeye','Ladder crew','Rear guard','Uruk pikeman','Fen goblin',...lieutenants.ash]
}
export interface Part{voice:SpeechSynthesisVoice;pitch:number;rate:number}
/** The same speaker always sounds the same. Isengard is lower and slower. */
export function part(who:string,side:Side,all:SpeechSynthesisVoice[]):Part|null{
 const list=english(all)
 if(!list.length)return null
 const seat=choir[side].indexOf(who),i=seat<0?choir[side].length+[...who].reduce((n,c)=>n+c.charCodeAt(0),0)%7:seat
 const woman=she(who),fit=list.filter(v=>woman?WOMEN.test(v.name):MEN.test(v.name)),pool=fit.length?fit:list
 // Neighbours in the choir differ in voice first, then in pitch. No two seats share both.
 const voice=pool[i%pool.length],spread=(i*.618+.31)%1,borrowed=!fit.length&&(woman?!WOMEN.test(voice.name):WOMEN.test(voice.name))
 if(who==='Fen goblin')return {voice,pitch:1.6,rate:1.12}
 if(woman)return {voice,pitch:(borrowed?1.35:.95)+spread*.2,rate:1+spread*.08}
 if(side==='ash')return {voice,pitch:(borrowed?.1:.3)+spread*.3,rate:.82+((i*.38)%1)*.1}
 return {voice,pitch:(borrowed?.55:.8)+spread*.3,rate:.96+((i*.38)%1)*.1}
}
export class Speech{
 private on=false;private volume=0
 private last:Voice|null=null
 /** Held until it ends. Some browsers drop an utterance nobody holds. */
 private line:SpeechSynthesisUtterance|null=null
 /** Told when somebody starts to speak and when he is done, so the rest can lean back. */
 constructor(private lean:(speaking:boolean)=>void=()=>{},private s=talker()){
   // The list is often empty until it has been asked for once.
   installed(s)
   try{globalThis.addEventListener?.('pagehide',()=>this.stop())}catch{}
 }
 get speaking(){return !!this.line}
 settings(o:Options){
   this.on=o.speech;this.volume=o.mute?0:cap(o.volume)*Math.min(1,cap(o.sfx)*1.6)
   if(!this.on||!this.volume)this.stop()
 }
 /** Read the caption when it changes. */
 update(b:Battle){
   const v=b.voice
   if(v===this.last){
     // An engine that never says it is done must not keep the score down.
     if(this.line&&v&&b.time>v.until+5)this.stop()
     return
   }
   this.last=v
   if(!v||!this.on||!this.volume||b.time>=v.until)return
   const s=this.s,role=part(v.title,b.m.side,installed(s))
   if(!s||!role)return
   this.stop()
   try{
     const u=new SpeechSynthesisUtterance(v.text)
     u.voice=role.voice;u.lang=role.voice.lang;u.pitch=role.pitch;u.rate=role.rate;u.volume=this.volume
     u.onend=u.onerror=()=>{if(this.line===u)this.done()}
     this.line=u;this.lean(true);s.speak(u)
   }catch{this.done()}
 }
 stop(){
   if(!this.line)return
   this.done()
   try{this.s?.cancel()}catch{}
 }
 private done(){this.line=null;this.lean(false)}
}
