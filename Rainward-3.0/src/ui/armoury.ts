/** The F2 model viewer uses the combat renderer, gear, motion and light. */
import type {View} from '../render/view'
import {army,cap} from '../sim/core'
import {isChampion,wardrobe} from '../sim/ascent'
import {weaponLabel,glyph} from './glyph'
import {Stage,filed,type Look} from './stage'
import './armoury.css'
export const roster:Look[]=['serin','kesh','tor','vela','rider','warden','raider','pikeman','climber','goblin','hillman','mauler','bowman','troll','runner','rusk','gorv','vark']
export class Armoury{
 private root=document.createElement('section')
 private stage=new Stage()
 private look:Look
 /** Weapon and colours, where he has a choice. */
 private arm=0;private dye=0
 private guise=0
 zoom=0;azimuth=0;tilt=0;size=1
 private drag=-1
 private paused=false
 constructor(private menu:HTMLElement,look:Look,private exit:(choose:boolean)=>void){
   this.look=look
   this.root.className='armoury'
   this.root.setAttribute('aria-label','Armoury')
   this.root.innerHTML=`
     <div class="a-stage" aria-label="Drag to rotate the character. Scroll to zoom."></div>
     <header>
       <div class="a-unit"><div class="eyebrow" id="a-side"></div><h2 id="a-name"></h2><div id="a-kit"></div></div>
       <button data-arm="exit">Back to picker <kbd>Esc</kbd></button>
     </header>
     <aside>
       <button data-arm="prev" aria-label="Previous character">‹</button>
       <button data-arm="next" aria-label="Next character">›</button>
     </aside>
     <footer>
       <div class="a-index" id="a-index"></div>
       <div class="a-bar">
         <button data-arm="0">Face</button>
         <button data-arm="1">Armour</button>
         <button data-arm="2">Full kit</button>
         <button data-arm="attack">Show attack</button>
         <button data-arm="hold" title="Freeze this pose">Pause motion</button>
         <button data-arm="guise" title="V">Next soldier</button>
         <button data-arm="weapon" title="G">Next weapon</button>
         <button data-arm="dye" title="C">Next colours</button>
         <button data-arm="reset">Reset view</button>
       </div>
       <div class="a-guide">Drag to turn &nbsp; · &nbsp; Scroll to zoom &nbsp; · &nbsp; F4 hides controls</div>
     </footer>`
   this.menu.classList.add('inspecting')
   this.menu.append(this.root)
   const stage=this.el('.a-stage')
   stage.onpointerdown=e=>{
     if(e.button!==0)return
     this.drag=e.pointerId
     stage.setPointerCapture(e.pointerId)
   }
   stage.onlostpointercapture=()=>this.drag=-1
   stage.onpointermove=e=>{
     if(this.drag!==e.pointerId)return
     this.azimuth+=e.movementX*.009
     this.tilt=cap(this.tilt+e.movementY*.005,-.58,.64)
   }
   stage.onwheel=e=>{
     e.preventDefault()
     this.size=cap(this.size*Math.exp(.0012*e.deltaY),.54,1.61)
   }
   this.root.onclick=e=>{
     const k=(e.target as Element).closest<HTMLButtonElement>('[data-arm]')?.dataset.arm
     if(k)this.act(k)
   }
   this.select(look)
   this.el('[data-arm="0"]').focus({preventScroll:true})
 }
 private el(selector:string){return this.root.querySelector<HTMLElement>(selector)!}
 get active(){return this.look}
 private select(look:Look){
   const p=this.stage.cast(look),side=p.side
   this.guise=this.arm=this.dye=0
   this.look=look
   this.el('#a-name').textContent=p.kit.name
   this.el('#a-side').textContent=army(side)+'   /   '+p.kit.title
   const weapon=weaponLabel(look,false)
   this.el('[data-arm="guise"]').hidden=!filed.has(look)
   this.el('#a-kit').innerHTML=glyph(weapon.icon)+'<span id="a-worn">'+weapon.label+'</span> &nbsp; · &nbsp; '+p.kit.ability
   for(const k of ['weapon','dye'])this.el('[data-arm="'+k+'"]').hidden=!isChampion(look)
   this.el('#a-index').textContent=String(roster.indexOf(look)+1).padStart(2,'0')+'   /   '+roster.length
   this.pose(this.zoom)
 }
 private pose(zoom:number){
   this.size=1;this.tilt=0;this.zoom=zoom
   this.azimuth=zoom===0?(this.look==='pikeman'||this.look==='vark'?-.236:this.look==='tor'?.177:.29):-.265
   for(let i=0;i<3;i++)this.el('[data-arm="'+i+'"]').setAttribute('aria-pressed',String(i===zoom))
 }
 private pause(value:boolean){
   this.paused=value
   const button=this.el('[data-arm="hold"]')
   button.setAttribute('aria-pressed',String(value))
   button.textContent=value?'Resume motion':'Pause motion'
 }
 private act(k:string){
   if(k==='hold')this.pause(!this.paused)
   if(k==='exit'){this.exit(true);return}
   if(k==='prev'||k==='next'){
     const i=(roster.indexOf(this.look)+roster.length+(k==='prev'?-1:1))%roster.length
     this.select(roster[i]);return
   }
   if(k==='guise'&&filed.has(this.look))this.stage.actor.player.guise=this.guise=(this.guise+1)%65
   if((k==='weapon'||k==='dye')&&isChampion(this.look)){
     const {arms,dyes}=wardrobe[this.look]
     if(k==='dye')this.dye=(this.dye+1)%dyes.length;else this.arm=(this.arm+1)%arms.length
     this.el('#a-worn').textContent=arms[this.arm].name+', '+dyes[this.dye].name
   }
   if(k==='reset')this.pose(this.zoom)
   if(['0','1','2'].includes(k))this.pose(+k)
   if(k==='attack'){
     const loop=this.stage.loop=!this.stage.loop
     this.pause(false)
     this.stage.timer=.55
     if(loop&&this.zoom===0)this.pose(2)
     const button=this.el('[data-arm="attack"]')
     button.setAttribute('aria-pressed',String(loop))
     button.textContent=loop?'Stand ready':'Show attack'
   }
 }
 key(k:string){
   if(k==='Escape'||k==='F2')this.exit(true)
   else if(k==='F4')this.root.classList.toggle('clean')
   else if(k==='ArrowLeft')this.act('prev')
   else if(k==='ArrowRight')this.act('next')
   else if(k==='KeyV')this.act('guise')
   else if(k==='KeyG')this.act('weapon')
   else if(k==='KeyC')this.act('dye')
   else if(k==='KeyJ')this.act('attack')
   else if(k==='KeyP')this.act('hold')
   else if(k==='KeyR')this.act('reset')
   else if(k==='KeyA'||k==='KeyD')this.azimuth+=k==='KeyD'?.28:-.28
   else if(k==='ArrowUp'||k==='ArrowDown')this.size=cap(this.size*(k==='ArrowUp'?.88:1.14),.54,1.61)
   else if(/^Digit[1-3]$/.test(k))this.pose(+k[5]-1)
 }
 draw(view:View,dt:number){
   if(isChampion(this.look))view.army.wear(this.look,this.arm,this.dye)
   this.stage.draw(view,this.paused?0:dt,this)
 }
 destroy(choose:boolean){
   this.root.remove()
   this.menu.classList.remove('inspecting')
   const select=(id:string,val:string)=>{
     const el=this.menu.querySelector<HTMLSelectElement>('#dbg-'+id)!
     if(el.value===val)return
     el.value=val;el.dispatchEvent(new Event('change'))
   }
   const known=[...this.menu.querySelectorAll<HTMLOptionElement>('#dbg-role option')].some(o=>o.value===this.look)
   if(choose&&(known||this.stage.actor.m.side!==this.menu.querySelector<HTMLSelectElement>('#dbg-side')!.value)){select('side',this.stage.actor.m.side);select('role',this.look)}
   this.menu.querySelector<HTMLElement>('[data-act=inspect]')?.focus({preventScroll:true})
 }
}
