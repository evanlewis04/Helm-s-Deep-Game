import type {Preset} from '../sim/core'

/** Automatic quality. The name of the chip gives a first guess, and what the
 * battles then cost corrects it. A preset is built into the scene, so a new
 * one is taken up the next time the page is loaded. The resolution, see Pace,
 * answers at once. */
export const order:Preset[]=['low','balanced','high']
export interface Verdict {adapter:string;preset:Preset;/** The best this chip may still try. */top:Preset}

/** What a chip of this name can be expected to draw. */
export function guess(adapter:string):Preset{
 const a=adapter.toLowerCase()
 if(/swiftshader|llvmpipe|software|basic render/.test(a))return 'low'
 if(/\b(rtx|quadro rtx)\b|\brx ?[5-9]\d{3}|\barc\b.{0,8}\b[ab][3-7]\d0|apple m\d+ (pro|max|ultra)/.test(a))return 'high'
 if(/\bgtx ?(10[6-8]|16)\d|radeon pro|apple m[2-9]|\brx ?(4[78]|5[78])0/.test(a))return 'balanced'
 if(/\bgtx|\bmx ?\d{3}|\brx\b|\bquadro|iris|arc|radeon|apple|geforce/.test(a))return 'balanced'
 if(/intel|hd graphics|uhd|adreno|mali|powervr|videocore/.test(a))return 'low'
 return 'balanced'
}
/** What was learned on another chip says nothing about this one. */
export function verdict(raw:unknown,adapter:string):Verdict{
 const v=(raw&&typeof raw==='object'?raw:{}) as Partial<Verdict>
 if(v.adapter===adapter&&order.includes(v.preset!)&&order.includes(v.top!)&&order.indexOf(v.preset!)<=order.indexOf(v.top!))return {adapter,preset:v.preset!,top:v.top!}
 return {adapter,preset:guess(adapter),top:'high'}
}
/** Watches the play and says when another preset would suit the chip better.
 * One bad moment is no reason: the resolution must have nothing left to give
 * for a good while, and to go up the chip must have been idle for minutes. */
export class Judge {
 private slow=0;private easy=0;private times:number[]=[];private gpus:number[]=[];private span=0
 constructor(public now:Verdict){}
 /** One frame of play. at: the resolution can go no lower. sharp: it is full.
  * The new verdict, or null while there is nothing to say. */
 frame(ms:number,cpu:number,gpu:number,at:boolean,sharp:boolean):Verdict|null{
   if(!(ms>0)||ms>250)return null
   this.span+=ms/1000;this.times.push(ms);if(gpu>0)this.gpus.push(gpu)
   if(this.span<2)return null
   const mid=(a:number[])=>a.sort((x,y)=>x-y)[a.length>>1]??0
   const typical=mid(this.times),cost=mid(this.gpus),span=this.span
   this.times.length=this.gpus.length=0;this.span=0
   // A slow script is not cured by a plainer picture.
   const late=typical>26&&cpu<typical*.6&&(!cost||cost>15)
   this.slow=at&&late?this.slow+span:Math.max(0,this.slow-span*.5)
   this.easy=sharp&&cost>0&&cost<5.2&&typical<20?this.easy+span:0
   const {adapter,preset,top}=this.now,i=order.indexOf(preset)
   if(this.slow>24&&i>0){this.slow=0;return this.now={adapter,preset:order[i-1],top:order[i-1]}}
   if(this.easy>120&&i<order.indexOf(top)){this.easy=0;return this.now={adapter,preset:order[i+1],top}}
   return null
 }
}
