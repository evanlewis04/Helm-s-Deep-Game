import {cap} from './sim/core'
import type {Action,Device} from './bindings'

/** A controller, read once a frame. Buttons are those of the standard layout. */
export const layout:Partial<Record<Action,number>>={evade:0,secondary:1,use:2,bow:3,ability:4,heavy:5,block:6,attack:7,height:8,pause:9,sprint:10,view:11,heroes:12,mount:13,map:14,tree:15}
/** Sticks never rest at zero, and a long throw should turn much faster than a short one. */
export function stick(x:number,y:number,dead=.17,curve=1){
 const n=Math.hypot(x,y)
 if(!(n>dead))return {x:0,y:0}
 const k=cap((n-dead)/(.96-dead))**curve/n
 return {x:x*k,y:y*k}
}
export const brand=(id:string):Device=>/dualsense|dualshock|playstation|054c|^wireless controller/i.test(id)?'sony':'xbox'
export interface PadState {id:string;move:{x:number;y:number};look:{x:number;y:number};down:boolean[];pressed:number[];stirred:boolean}
export class Pad {
 private last:boolean[]=[];private index=-1;private raw:Gamepad|null=null
 /** Buttons still down from before the pages changed say nothing until let go. */
 private stale=new Set<number>()
 constructor(private source:()=>(Gamepad|null)[]=()=>typeof navigator.getGamepads==='function'?[...navigator.getGamepads()]:[]){}
 get here(){return this.index>=0}
 read():PadState|null{
   let list:(Gamepad|null)[]
   try{list=this.source()}catch{list=[]}
   const all=list.filter((g):g is Gamepad=>!!g&&g.connected!==false&&(g.mapping==='standard'||g.buttons.length>=16&&g.axes.length>=4))
   const busy=(g:Gamepad)=>g.buttons.some(b=>b.pressed||b.value>.4)||g.axes.slice(0,4).some(a=>Math.abs(a)>.5)
   // The one in use stays in use until another is touched.
   const g=all.find(g=>g.index===this.index&&(busy(g)||!all.some(busy)))??all.find(busy)??all[0]
   if(!g){this.index=-1;this.raw=null;this.last=[];return null}
   if(g.index!==this.index){this.index=g.index;this.last=[]}
   this.raw=g
   const down=g.buttons.map((b,i)=>i===6||i===7?b.value>.35||b.pressed&&!b.value:b.pressed)
   const pressed:number[]=[]
   down.forEach((d,i)=>{
     if(!d)this.stale.delete(i)
     else if(!this.last[i])pressed.push(i)
   })
   this.last=[...down]
   const [a=0,b=0,c=0,d=0]=g.axes
   return {id:g.id,move:stick(a,b,.2),look:stick(c,d,.14,1.9),down:down.map((d,i)=>d&&!this.stale.has(i)),pressed,stirred:busy(g)}
 }
 /** Whatever is down now must be let go before it counts again. */
 settle(){this.last.forEach((d,i)=>{if(d)this.stale.add(i)})}
 rumble(strong:number,weak:number,ms:number){
   try{(this.raw as any)?.vibrationActuator?.playEffect?.('dual-rumble',{duration:ms,strongMagnitude:cap(strong),weakMagnitude:cap(weak)})?.catch?.(()=>{})}catch{}
 }
}
/** Which of these places lies next in a direction. Straight ahead beats near. */
export function nextOf(from:{x:number;y:number},list:{x:number;y:number}[],dx:number,dy:number){
 let best=-1,cost=Infinity
 list.forEach((q,i)=>{
   const x=q.x-from.x,y=q.y-from.y,ahead=x*dx+y*dy,side=Math.abs(x*dy)+Math.abs(y*dx)
   if(ahead<4)return
   const c=ahead+side*2.4
   if(c<cost){cost=c;best=i}
 })
 return best
}
/** The arrows of a controller in a page: on to the next button or setting. */
export function steer(root:HTMLElement,dx:number,dy:number){
 const at=document.activeElement as HTMLElement|null,inside=!!at&&root.contains(at)
 if(inside&&dx&&(at instanceof HTMLSelectElement||at instanceof HTMLInputElement&&at.type==='range')){
   if(at instanceof HTMLSelectElement)at.selectedIndex=cap(at.selectedIndex+dx,0,at.options.length-1)
   else{at.value=String(+at.value+dx*5);at.dispatchEvent(new Event('input',{bubbles:true}))}
   at.dispatchEvent(new Event('change',{bubbles:true}));return
 }
 const all=[...root.querySelectorAll<HTMLElement>('button:not([disabled]),select,input:not([type=hidden])')].filter(e=>e.getClientRects().length)
 if(!all.length)return
 const mid=(e:HTMLElement)=>{const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}}
 const others=all.filter(e=>e!==at)
 const i=inside?nextOf(mid(at),others.map(mid),dx,dy):-1
 const to=inside?others[i]:root.querySelector<HTMLElement>('.action.primary')??all[0]
 to?.focus({preventScroll:true});to?.scrollIntoView({block:'nearest'})
}
