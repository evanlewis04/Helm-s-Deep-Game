import {cuts,type Cut} from './cuts'
import {strikeBank,type Voice} from './bank'
import {cap} from '../sim/core'

export type Colour=Voice|Cut
export const voiceCap=28
const limits=[8,15,21,26,28]
type Slot={node:AudioScheduledSourceNode;level:number;output:StereoPannerNode}

/** One budget includes delayed sounds, filters, foley, and synthesis.
 * 0 atmosphere, 1 combat, 2 local action, 3 threats, 4 structural events.
 * Weather and the score live outside. Threats and structural events go to the
 * front, past the compressor that holds the crowd of ordinary blows down. */
export class Voices{
 private slots=new Set<Slot>()
 private kit:Record<Voice,AudioBuffer>
 sheet?:AudioBuffer
 played:Record<string,number>={}
 peak=0
 skipped=0
 stolen=0
 level=1
 constructor(readonly a:AudioContext,readonly out:AudioNode,readonly noise:AudioBuffer,readonly front:AudioNode=out){
   this.kit=strikeBank(a)
 }
 get count(){return this.slots.size}
 reset(){
   for(const s of this.slots)this.free(s,true)
   this.peak=this.skipped=this.stolen=0;this.played={}
 }
 private free(s:Slot,stop=false){
   if(!this.slots.delete(s))return
   s.node.onended=null
   if(stop)s.node.stop()
   s.node.disconnect();s.output.disconnect()
 }
 private budget(){
   if(this.slots.size<limits[this.level])return true
   if(this.level>1){
     let victim:Slot|undefined
     for(const s of this.slots)if(s.level<this.level&&(!victim||victim.level>s.level))victim=s
     if(victim){this.free(victim,true);this.stolen++;return true}
   }
   this.skipped++
   return false
 }
 private attach(s:AudioScheduledSourceNode,g:GainNode,pan:number,name:string){
   const p=this.a.createStereoPanner()
   p.pan.value=cap(pan,-1,1);g.connect(p);p.connect(this.level>2?this.front:this.out)
   const slot={node:s,level:this.level,output:p}
   this.slots.add(slot)
   s.onended=()=>this.free(slot)
   this.peak=Math.max(this.peak,this.count)
   this.played[name]=(this.played[name]??0)+1
 }
 /** hold ends a long cut early with a short release. */
 play(key:Colour,v:number,pan=0,rate=1,delay=0,hold=0){
   const a=this.a,cut=Object.hasOwn(cuts,key)?cuts[key as Cut]:undefined
   const buf=cut?this.sheet:this.kit[key as Voice]
   if(!buf||v<.003||!this.budget())return
   const s=a.createBufferSource(),g=a.createGain()
   s.buffer=buf;s.playbackRate.value=rate;g.gain.value=v;s.connect(g)
   if(hold)g.gain.setTargetAtTime(0,a.currentTime+delay+hold,hold*.22)
   this.attach(s,g,pan,key)
   if(cut)s.start(a.currentTime+delay,cut[0],hold?Math.min(cut[1],hold*2.1*rate):cut[1])
   else s.start(a.currentTime+delay)
 }
 tone(hz:number,to:number,length:number,v:number,delay=0,pan=0,type:OscillatorType='sine',onset=.006){
   if(v<.0002||!this.budget())return
   const a=this.a,o=a.createOscillator(),g=a.createGain(),t=a.currentTime+delay
   o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(Math.max(10,to),t+length)
   g.gain.setValueAtTime(.00001,t);g.gain.exponentialRampToValueAtTime(v,t+onset);g.gain.exponentialRampToValueAtTime(.00001,t+length)
   o.connect(g);this.attach(o,g,pan,'tone');o.start(t);o.stop(t+length+.012)
 }
 wash(hz:number,finish:number,length:number,v:number,delay=0,pan=0,q=.6){
   if(v<.0002||!this.budget())return
   const a=this.a,s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain(),t=a.currentTime+delay
   s.buffer=this.noise;s.loop=true
   f.type='bandpass';f.Q.value=q;f.frequency.setValueAtTime(hz,t);f.frequency.exponentialRampToValueAtTime(finish,t+length)
   g.gain.setValueAtTime(.00001,t);g.gain.exponentialRampToValueAtTime(v,t+Math.min(.027,length*.22));g.gain.exponentialRampToValueAtTime(.00002,t+length)
   s.connect(f);f.connect(g);this.attach(s,g,pan,'wash');s.start(t,(t*991)%2);s.stop(t+length+.012)
 }
}
