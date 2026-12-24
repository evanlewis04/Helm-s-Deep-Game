import {kits} from '../sim/core'
import {owns,wardrobe,type Book,type Champion} from '../sim/ascent'
import {patches} from '../art/dyes'
import {portrait,standing} from './ascent'
import {glyph,kbd} from './glyph'

/** The second face of the upgrade panel: what a champion carries and wears.
 * Like the tree it reads a book and never changes one. */
export interface GearState{
 who:Champion
 /** One champion in battle. Every champion of the side elsewhere. */
 list:Champion[]
 book:Book
 /** Whose colours are worn. A lent champion keeps the player's own. */
 dyes:Book
 /** Whether gear can be changed, and he stands beside the page to be seen. */
 free:boolean
 /** Why the weapon in the book is not the one in his hand tonight. */
 word?:string
 note?:string
 /** Something he may not have yet, shown on him all the same. */
 trying?:{arm?:number;dye?:number}
}
/** Upgrades and gear are two faces of one page. */
export const faces=(gear:boolean)=>`<div class="faces" role="group" aria-label="Page">${[['tree','Upgrades'],['gear','Gear']].map(([k,name])=>
 `<button data-act="face" data-val="${k}" aria-pressed="${gear===(k==='gear')}" class="${gear===(k==='gear')?'on':''}">${name}</button>`).join('')}${kbd('G')}</div>`

function item(state:GearState,kind:'arm'|'dye',i:number){
 const {who,free,trying}=state,r=(kind==='arm'?state.book:state.dyes)[who],own=owns(r,kind,i),on=(r?.[kind]??0)===i
 const thing=wardrobe[who][kind==='arm'?'arms':'dyes'][i],tried=trying?.[kind]===i
 const word=on?'Worn':!own?'Rank '+thing.rank:free?'Choose':''
 return `<li class="${on?'worn':own?'own':'locked'}${tried?' tried':''}">
   <button data-act="${kind}" data-val="${i}" aria-pressed="${on}" aria-disabled="${!free||!own}">
     ${kind==='dye'?`<span class="cloths">${patches(who,i).map(c=>`<i style="background:${c}"></i>`).join('')}</span>`:''}
     <span class="gear-name">${thing.name}</span>
     ${'info' in thing?`<span class="gear-info">${thing.info}</span>`:''}
     <span class="gear-state">${on?glyph('check'):own?'':glyph('lock')}${tried?'Shown · ':''}${kind==='arm'&&on?'Carried':word}</span>
   </button></li>`
}
export function gearView(state:GearState){
 const {who,list,free,dyes}=state,k=kits[who],{arms,dyes:sets}=wardrobe[who],r=standing(state.book,who)
 const tabs=list.length<2?'':`<div class="tree-tabs" role="tablist" aria-label="Champion">${list.map((c,i)=>
   `<button role="tab" class="tab${c===who?' on':''}" data-act="champion" data-val="${c}" aria-selected="${c===who}">
     <span class="face">${glyph(kits[c].side,'behind')}${portrait(c)}</span><span class="tab-name">${kits[c].name}<small>Rank ${standing(state.book,c).rank}</small></span><i>${i+1}</i></button>`).join('')}</div>`
 const worn=sets[dyes[who]?.dye??0].name
 return `<div class="sheet tree gear ${k.side}${tabs?' tabbed':''}${free?' free':''}">
   ${tabs}
   <div class="gear-body">
     <div class="gear-lists">
       <section><h3>Weapon</h3><ul class="gear-arms">${arms.map((_,i)=>item(state,'arm',i)).join('')}</ul></section>
       <section><h3>Colours</h3><ul class="gear-dyes">${sets.map((_,i)=>item(state,'dye',i)).join('')}</ul></section>
     </div>
     <div class="gear-figure">${free?'':`<div class="tree-art">${glyph(k.side,'behind')}${portrait(who)}</div>`}
       <div class="gear-who"><div class="eyebrow">${k.title}</div><h2>${k.name}</h2><p>${free?'Drag to turn':`Rank ${r.rank} &nbsp; · &nbsp; ${worn}`}</p></div></div>
   </div>
   <footer class="tree-foot">${faces(true)}<p aria-live="polite">${state.note??(state.word??(free?`${kbd('Arrows')} Move &nbsp; ${kbd('Enter')} Choose`:'Change gear between battles.'))}</p>
     <button class="action" data-act="close-tree">Done ${kbd('B')}</button></footer>
 </div>`
}
/** Arrow keys go to the nearest choice that way. Returns whether the key was used. */
export function walkGear(root:HTMLElement,key:string){
 const move:{[key:string]:[number,number]}={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]},by=move[key]
 if(!by)return false
 const all=[...root.querySelectorAll<HTMLElement>('.gear-lists button')],from=document.activeElement as HTMLElement
 if(!all.includes(from)){all[0]?.focus({preventScroll:true});return true}
 const spot=(e:HTMLElement)=>{const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}
 const [x,y]=spot(from)
 let best:HTMLElement|undefined,least=Infinity
 for(const e of all){
   if(e===from)continue
   const [a,b]=spot(e),on=(a-x)*by[0]+(b-y)*by[1],off=Math.abs((a-x)*by[1])+Math.abs((b-y)*by[0])
   if(on<8||by[0]&&off>on)continue
   if(on+off*2<least){least=on+off*2;best=e}
 }
 best?.focus({preventScroll:true})
 return true
}
/** Start on what was just chosen, or on the weapon he carries. */
export function focusGear(root:HTMLElement,kind?:string,val?:string){
 const el=kind&&root.querySelector<HTMLElement>(`[data-act="${kind}"][data-val="${val}"]`)||root.querySelector<HTMLElement>('.gear-arms .worn button')
 el?.focus({preventScroll:true})
}
/** How far he has turned. He goes round by himself until somebody drags him. */
export class Turntable{
 yaw=.35
 private rest=0
 private still=matchMedia('(prefers-reduced-motion:reduce)')
 constructor(private root:HTMLElement){
   let held=-1
   root.addEventListener('pointerdown',e=>{
     const on=(e.target as Element).closest('.free .gear-figure')
     if(!on||e.button)return
     held=e.pointerId;on.setPointerCapture(held);e.preventDefault()
   })
   root.addEventListener('pointermove',e=>{if(e.pointerId===held){this.yaw+=e.movementX*.011;this.rest=2.6}})
   root.addEventListener('lostpointercapture',()=>held=-1)
 }
 step(dt:number){
   this.rest=Math.max(0,this.rest-dt)
   if(!this.rest&&!this.still.matches)this.yaw+=dt*.42
   return this.yaw
 }
 /** Where on the page he has room, as a share of half its width from the middle. */
 aside(){
   const r=this.root.querySelector('.gear-figure')?.getBoundingClientRect()
   return r?(r.left+r.right)/innerWidth-1:0
 }
}
