import {cap} from '../sim/core'

/** The share of the full width and height that is drawn at each level. */
export const LEVELS=[1,.92,.84,.76,.68] as const
/** A frame that comes later than this has missed its turn on a 50 or 60 Hz screen. */
const LATE=23
/** Drawing time that still leaves the browser room to put the frame on screen. */
const BUDGET=14.5
const middle=(a:number[])=>a.sort((x,y)=>x-y)[a.length>>1]??0
/** Gives up a little sharpness when the graphics chip cannot keep up with the
 * screen, and takes it back when it can. A frame that takes a millisecond too
 * long is shown one refresh later, so a small step often doubles the rate.
 * Every step down is a trial. If the frames come no faster, something else is
 * holding them back, such as the processor or a battery saver, and the
 * picture is sharp again a moment later. */
export class Pace {
 level=0
 private times:number[]=[];private gpus:number[]=[];private span=0;private busy=0
 private calm=0;private settle=0;private patience=6;private raised=Infinity
 /** The rate and level before the trial that is under way, if one is. */
 private before=0;private from=0
 /** No new trial for this long, in seconds, and how long after the next failure. */
 private doubt=0;private lesson=120
 constructor(public lowest:number){}
 get share(){return LEVELS[this.level]}
 /** Forget the last seconds. A menu, a loading hitch or another tab says nothing. */
 rest(){this.times.length=this.gpus.length=0;this.span=this.busy=0;this.settle=.6}
 /** The window or the options have changed. */
 limit(lowest:number){this.lowest=Math.max(0,lowest);this.level=Math.min(this.level,this.lowest);this.before=0;this.rest()}
 /** No battle now: sharp again. What a failed trial taught stays known. */
 reset(){this.level=this.calm=this.before=0;this.patience=6;this.raised=Infinity;this.rest()}
 /** One frame of play: its length, the script's part of it, and the drawing
  * time if one was measured (0 if not). True when the level has changed. */
 frame(ms:number,cpu:number,gpu=0){
   if(!(ms>0)||ms>250){this.rest();return false}
   const dt=ms/1000
   this.raised+=dt;this.doubt=Math.max(0,this.doubt-dt)
   if(this.settle>0){this.settle-=dt;return false}
   this.times.push(ms);if(gpu>0)this.gpus.push(gpu)
   this.span+=dt;this.busy+=cpu
   if(this.span<.75||this.times.length<12)return false
   const late=this.times.filter(t=>t>LATE).length/this.times.length,typical=middle(this.times)
   const cost=this.gpus.length>2?middle(this.gpus):0,script=this.busy/this.times.length,span=this.span
   this.times.length=this.gpus.length=0;this.span=this.busy=0
   // What a sharper picture would cost. An easy scene is late for other reasons.
   const next=this.level?cost*(LEVELS[this.level-1]/this.share)**2:cost,easy=cost>0&&next<BUDGET*.8
   const spent=cost>0&&cost<BUDGET*.86
   if(late>.2&&this.before){
     if(typical<this.before*.94)this.before=0
     // The chip is done in time, or has as few pixels as it may have, and
     // still nothing was gained.
     else if(spent||this.level>=this.lowest)return this.giveUp()
   }
   if(late>.2&&!easy){
     this.calm=0
     if(spent||this.doubt>0||this.level>=this.lowest||script>11&&script>=cost)return false
     // A step up that did not last makes the next one wait longer.
     if(this.raised<12)this.patience=Math.min(60,this.patience*2)
     else if(this.raised>40)this.patience=Math.max(6,this.patience/2)
     this.raised=Infinity
     if(!this.before){this.before=typical;this.from=this.level}
     // Go where the pixels ought to fit. Blind, go far enough to feel it.
     let to=this.level+(cost?1:2)
     while(cost&&to<this.lowest&&cost*(LEVELS[to]/this.share)**2>BUDGET)to++
     return this.to(to)
   }
   this.before=0
   if(!this.level)return false
   this.calm=late>.04&&!easy?Math.max(0,this.calm-span):this.calm+span
   if(this.calm<this.patience)return false
   // A chip with little to do slows itself down and seems dearer than it is.
   // After a long quiet while it is worth trying in any case.
   if(next>BUDGET*.86&&this.calm<this.patience*5)return false
   this.raised=0
   return this.to(this.level-1)
 }
 private giveUp(){
   this.before=0;this.doubt=this.lesson;this.lesson=Math.min(900,this.lesson*2)
   return this.to(this.from)
 }
 private to(level:number){
   const was=this.level
   this.level=cap(level,0,this.lowest);this.calm=0;this.settle=.5
   return this.level!==was
 }
}
/** Times whole frames on the graphics chip where the browser allows it. */
export class Stopwatch {
 private readonly timer:{TIME_ELAPSED_EXT:number;GPU_DISJOINT_EXT:number}|null
 private query:WebGLQuery|null=null;private open=false
 constructor(private gl:WebGL2RenderingContext|null){
   this.timer=gl?.getExtension('EXT_disjoint_timer_query_webgl2')??null
 }
 start(){
   if(!this.timer||this.query)return
   this.query=this.gl!.createQuery()
   if(!this.query)return
   this.gl!.beginQuery(this.timer.TIME_ELAPSED_EXT,this.query);this.open=true
 }
 stop(){if(this.open){this.gl!.endQuery(this.timer!.TIME_ELAPSED_EXT);this.open=false}}
 /** The last finished reading in milliseconds, once, or 0. */
 read(){
   const gl=this.gl,q=this.query
   if(!gl||!q||this.open||!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))return 0
   const broken=gl.getParameter(this.timer!.GPU_DISJOINT_EXT),ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
   gl.deleteQuery(q);this.query=null
   return broken?0:ms
 }
}
