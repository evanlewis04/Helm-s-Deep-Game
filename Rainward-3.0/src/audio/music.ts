import {asset} from '../asset'
import {barline,direct,ahead,follow,type Moment} from './score'
import {guard,suite,type CueName} from './suite'

/** Opus is 48 kHz inside. Decoding at that rate skips a resampling pass. */
export const RATE=48000
export async function decode(c:BaseAudioContext,id:string){
 const response=await fetch(asset('/music/'+id+'.ogg'))
 if(!response.ok)throw Error('Could not load '+id)
 return c.decodeAudioData(await response.arrayBuffer())
}
export type Sting='won'|'lost'|'rank'|'champion'
const stings:readonly CueName[]=['turn','won','lost','rank','champion']
const weight:Record<Sting,number>={lost:1,won:1,rank:2,champion:3}
/** Depth of the slight dip under a player's own blow. Never more than 2 dB. */
export const DIP=.8

interface Part{s:AudioBufferSourceNode;g:GainNode}
interface Playing{cue:CueName;start:number;out:GainNode;parts:Part[];ends:number}

/** Plays the suite. Both layers of a cue share a start time and loop points,
 * and one cue hands to the next on a bar line under a single drum blow.
 * Only the current cue and the next one stay decoded. */
export class Ensemble{
 private shelf=new Map<CueName,{buffers?:AudioBuffer[];failed?:number}>()
 private now?:Playing
 private old:Playing[]=[]
 private decoder?:BaseAudioContext
 private bus?:GainNode
 private under?:GainNode
 private calls=new Set<AudioBufferSourceNode>()
 private spent:CueName|null=null
 private heat=0;private clock=-1
 private dipped=0
 private lastSting=-9;private lastWeight=0
 starts=0
 changes:{cue:CueName|null;at:number}[]=[]
 levels:[number,number]=[0,0]
 get cue(){return this.now?.cue??null}
 get voices(){return (this.now?.parts.length??0)+this.old.reduce((n,p)=>n+p.parts.length,0)}
 get downbeat(){return this.now?.start??-1}
 get held(){return [...this.shelf].filter(([,v])=>v.buffers).map(([k])=>k)}
 /** Seconds of stereo sound now in memory. */
 get resident(){let n=0;for(const {buffers} of this.shelf.values())for(const b of buffers??[])n+=b.duration;return n}
 /** The menu theme, the first cue and the short calls have been decoded. */
 ready=false
 /** Fetch and decode a cue in the background. Never throws. */
 load(cue:CueName):Promise<void>{
   const c=this.decoder,had=this.shelf.get(cue)
   if(!c||had&&(had.failed===undefined||performance.now()-had.failed<4000))return Promise.resolve()
   const slot:{buffers?:AudioBuffer[];failed?:number}={}
   this.shelf.set(cue,slot)
   return Promise.all(suite[cue].files.map(f=>decode(c,f))).then(list=>{slot.buffers=list})
     .catch(e=>{slot.failed=performance.now();console.warn('Music unavailable: '+cue,e)})
 }
 prepare(c:BaseAudioContext){
   this.decoder=c
   return Promise.all(['title' as CueName,...stings,'watch' as CueName].map(k=>this.load(k))).then(()=>{this.ready=true})
 }
 private wire(a:AudioContext,out:AudioNode){
   if(this.bus)return
   this.bus=a.createGain();this.under=a.createGain()
   this.under.connect(this.bus);this.bus.connect(out)
 }
 private free(p:Playing,at?:number){
   for(const {s,g} of p.parts){
     s.onended=()=>{s.disconnect();g.disconnect()}
     try{s.stop(at)}catch{}
   }
   if(at===undefined)p.out.disconnect()
 }
 /** A new battle. The old one's music gives way at once. */
 reset(){
   if(this.now)this.old.push(this.now)
   const t=this.bus?.context.currentTime??0
   for(const p of this.old){p.out.gain.cancelScheduledValues(t);p.out.gain.setTargetAtTime(0,t,.25);this.free(p,Math.max(t,p.start)+1.6)}
   this.now=undefined;this.old=[]
   this.spent=null;this.heat=0;this.clock=-1;this.lastSting=-9;this.changes=[];this.levels=[0,0]
 }
 /** A blow lands: lean back a little, never out of the way. */
 duck(a:AudioContext,amount=DIP,seconds=.16){
   if(!this.bus)return
   const t=a.currentTime
   if(t<this.dipped)return
   this.dipped=t+seconds+.12
   const g=this.bus.gain
   g.cancelScheduledValues(t);g.setTargetAtTime(Math.max(DIP,amount),t,.014);g.setTargetAtTime(1,t+seconds,.09)
 }
 private once(a:AudioContext,cue:CueName,at:number,level:number,rate=1,late=0){
   const buffer=this.shelf.get(cue)?.buffers?.[0]
   if(!buffer||!this.bus)return
   const s=a.createBufferSource(),g=a.createGain()
   s.buffer=buffer;s.playbackRate.value=rate;g.gain.value=level;s.connect(g);g.connect(this.bus)
   this.calls.add(s)
   s.onended=()=>{this.calls.delete(s);s.disconnect();g.disconnect()}
   s.start(at,late)
   return buffer.duration/rate
 }
 /** A short call over the score, on the next beat and in the cue's own key. */
 sting(a:AudioContext,name:Sting){
   const t=a.currentTime,p=this.now
   if(!this.bus||!p||p.cue==='ruin'||t-this.lastSting<(weight[name]>this.lastWeight?.5:4))return false
   const {bar,root}=suite[p.cue],beat=bar/(bar>3?8:6)
   const at=p.start>t?p.start:p.start+Math.ceil((t+.03-p.start)/beat)*beat
   const long=this.once(a,name,at,1,2**(root/12))
   if(!long)return false
   this.lastSting=t;this.lastWeight=weight[name]
   const g=this.under!.gain
   g.cancelScheduledValues(t);g.setTargetAtTime(.62,at,.07);g.setTargetAtTime(1,at+long*.55,.5)
   return true
 }
 private begin(a:AudioContext,cue:CueName,at:number,ease:number):Playing{
   const {seconds,loop}=suite[cue],buffers=this.shelf.get(cue)!.buffers!
   const out=a.createGain();out.connect(this.under!)
   if(ease>0){out.gain.setValueAtTime(0,a.currentTime);out.gain.setValueAtTime(0,at);out.gain.linearRampToValueAtTime(1,at+ease)}
   const parts=buffers.map(buffer=>{
     const s=a.createBufferSource(),g=a.createGain()
     s.buffer=buffer;g.gain.value=0;s.connect(g);g.connect(out)
     if(loop){s.loop=true;s.loopStart=guard;s.loopEnd=guard+seconds}
     s.start(at,loop?guard:0)
     return {s,g}
   })
   this.starts++;this.spent=cue;this.changes.push({cue,at})
   return {cue,start:at,out,parts,ends:loop?Infinity:at+seconds}
 }
 private leave(p:Playing,at:number,fade:number){
   const g=p.out.gain
   g.cancelScheduledValues(at);g.setValueAtTime(1,at);g.setTargetAtTime(0,at,fade)
   this.old.push(p);this.free(p,at+fade*7)
   setTimeout(()=>{this.old=this.old.filter(x=>x!==p);p.out.disconnect()},Math.max(0,(at-p.out.context.currentTime+fade*7+.3)*1000))
 }
 /** Steer the music toward the moment. Call it often, it is cheap. */
 update(a:AudioContext,out:AudioNode,m:Moment){
   this.wire(a,out)
   const t=a.currentTime,want=direct(m)
   // Pressure climbs in about a second and lets go over several.
   const dt=this.clock<0?1:Math.min(1,Math.max(0,t-this.clock));this.clock=t
   if(Number.isFinite(want.full))this.heat+=(want.full-this.heat)*(1-Math.exp(-dt/(want.full>this.heat?1.1:5)))
   const p=this.now
   if(want.cue===null){
     this.levels=[0,0]
     for(const k of ahead(m))void this.load(k)
     if(p){
       // The blast: every player stops together, mid-note, whoever was still leaving too.
       for(const q of [p,...this.old]){const g=q.out.gain;g.cancelScheduledValues(t);g.setTargetAtTime(0,t,.035);this.free(q,Math.max(t,q.start)+.4)}
       for(const s of this.calls)try{s.stop(t+.02)}catch{}
       this.now=undefined;this.spent=null;this.changes.push({cue:null,at:t})
     }
     return
   }
   let cue:CueName=want.cue
   // Something that plays once does not start over while its scene lasts.
   if(!suite[cue].loop&&follow[cue]&&(this.spent===cue&&(!p||p.cue===cue&&t>p.ends-1.2)||p?.cue===follow[cue]))cue=follow[cue]!
   const pending=p&&p.start>t+.02
   if(p?.cue!==cue&&!pending){
     void this.load(cue)
     if(this.shelf.get(cue)?.buffers){
       if(!p){this.now=this.begin(a,cue,t+.05,cue==='title'||cue==='watch'?.9:cue==='ruin'?.5:.02)}
       else if(want.join==='now'&&(!follow[p.cue]||m.scene==='result'&&p.cue==='ruin')){this.leave(p,t+.04,.32);this.now=this.begin(a,cue,t+.06,.05)}
       else if(p.ends<Infinity){
         // Written to run into the next cue. Meet it on the last bar and let the echo ring.
         const at=Math.max(t+.06,p.ends)
         if(suite[want.cue].loop&&at-t>5){this.leave(p,barline(t,p.start,p.cue),.5);this.now=this.begin(a,cue,barline(t,p.start,p.cue),.03)}
         else{this.old.push(p);this.free(p,at+3);setTimeout(()=>{this.old=this.old.filter(x=>x!==p)},(at-t+3.1)*1000);this.now=this.begin(a,cue,at,cue==='title'?1.5:.012)}
       }else{
         const at=barline(t,p.start,p.cue),lead=1.5
         this.leave(p,at,.42)
         this.now=this.begin(a,cue,at,.03)
         const wait=at-t
         this.once(a,'turn',Math.max(t,at-lead),.9,1,Math.max(0,lead-wait))
       }
       this.heat=want.full
     }
   }
   const q=this.now
   // Drop what is neither playing nor expected.
   const keep=new Set<CueName>([...stings,...ahead(m),want.cue,cue])
   if(q)keep.add(q.cue)
   for(const k of ahead(m))void this.load(k)
   for(const [k,v] of this.shelf)if(!keep.has(k)&&(v.buffers||v.failed!==undefined))this.shelf.delete(k)
   if(!q)return
   this.levels=[q.parts.length>1?1-.22*this.heat:1,q.parts.length>1?this.heat**.8:0]
   q.parts.forEach(({g},i)=>g.gain.setTargetAtTime(this.levels[i],t,q.start>t-.3?.01:.22))
 }
}
