import type {Battle} from '../sim/battle'
import {asset} from '../asset'
import {cycle,parts,orchestration,type Levels} from './score'

/** All layers use the same decoded sample rate, start time and loop points.
 * Decode at 24 kHz to keep the resident four-part score under 71 MiB. */
export async function decode(c:BaseAudioContext,id:string){
 const response=await fetch(asset('/music/'+id+'.ogg'))
 if(!response.ok)throw Error('Could not load '+id)
 return c.decodeAudioData(await response.arrayBuffer())
}
export class Ensemble{
 private buffers:AudioBuffer[]=[]
 private playing:{s:AudioBufferSourceNode;g:GainNode}[]=[]
 private stamp=-1
 private chapter=''
 private duckEnd=0
 private duckValue=1
 starts=0
 downbeat=-1
 levels:Levels=[0,0,0,0]
 get voices(){return this.playing.length}
 get lengths(){return this.buffers.map(v=>v.duration)}
 get ready(){return this.buffers.length===parts.length}
 async prepare(c:BaseAudioContext){
   const buffers=await Promise.all(parts.map(k=>decode(c,k)))
   if(buffers.some(buf=>Math.abs(buf.duration-cycle)>.025))throw Error('Inconsistent music loop length')
   this.buffers=buffers
 }
 reset(){
   for(const {s,g} of this.playing){s.stop();s.disconnect();g.disconnect()}
   this.playing=[];this.stamp=-1;this.chapter='';this.duckEnd=0;this.duckValue=1
   this.downbeat=-1;this.levels=[0,0,0,0]
 }
 duck(a:AudioContext,amount:number,seconds:number){
   const t=a.currentTime
   if(t<this.duckEnd&&this.duckValue<amount)return
   this.duckEnd=t+seconds;this.duckValue=amount;this.stamp=-1
 }
 update(a:AudioContext,out:GainNode,b:Battle){
   if(!this.ready)return
   const now=a.currentTime,d=b.d
   if(!this.playing.length){
     this.starts++
     this.downbeat=now+.045
     // Direct deployments begin on the pickup to a suitable section.
     // A live siege plays through with no seek, including across the blast.
     const offset=b.phase==='dawn'?71.3:b.phase==='fuse'?20.25:0
     this.playing=this.buffers.map(buffer=>{
       const s=a.createBufferSource(),g=a.createGain()
       s.buffer=buffer;s.loop=true;s.loopStart=0;s.loopEnd=cycle
       g.gain.value=0;s.connect(g);g.connect(out);s.start(this.downbeat,offset)
       return {s,g}
     })
   }
   if(this.stamp>now&&this.chapter===b.phase)return
   this.chapter=b.phase;this.stamp=now+.082
   const amount=now<this.duckEnd?this.duckValue:1
   const levels=orchestration({phase:b.phase,held:d.held,charge:d.charge,
      pressure:(d.opposing-d.current)*1.24,fuse:d.timeToBlast,after:b.time-d.blownAt,time:b.time})
   const cutoff=levels.every(v=>v===0)
   this.levels=levels
   this.playing.forEach(({g},i)=>{
     const target=levels[i]*amount*.346
     const response=cutoff?.089:target<g.gain.value&&amount<1?.022:
       b.phase==='breach'&&b.time-d.blownAt<7?.46:b.phase==='dawn'?.7:.88
     g.gain.setTargetAtTime(target,now,response)
   })
 }
}
