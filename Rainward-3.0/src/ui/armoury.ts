/** The F2 model viewer uses the combat renderer, gear, motion and light.
 * It never repurposes the live fighter, advances a battle, or spends renown. */
import type {View} from '../render/view'
import {Battle} from '../sim/battle'
import {startAttack} from '../sim/combat'
import {army,assaultKits,cap,defaultMatch,infantry,kits,ranged,type Role,type Assault} from '../sim/core'
import {weaponLabel,glyph} from './glyph'
import './armoury.css'
type Look=Role|Assault
export const roster:Look[]=['serin','kesh','tor','vela','rider','warden','raider','pikeman','climber','goblin','hillman','mauler','bowman','troll','runner','rusk','gorv','vark']
const eyeHeight:Record<Look,number>={serin:1.578,kesh:1.57,tor:1.317,vela:1.567,rider:1.726,warden:1.617,
  raider:1.579,pikeman:1.662,climber:1.5,runner:1.526,rusk:1.368,gorv:1.72,vark:1.74,
  goblin:1.21,hillman:1.7,mauler:1.78,bowman:1.43,troll:2.86}
/** Looks that march by the file. Each file mixes arms, paint, hide and helms. */
const filed=new Set<Look>(['warden',...Object.keys(assaultKits) as Assault[]])
const {sin,cos}=Math
export class Armoury{
 private root=document.createElement('section')
 private actor!:Battle
 private look:Look
 private guise=0
 private zoom=0
 private azimuth=0
 private tilt=0
 private size=1
 private drag=-1
 private loop=false
 private paused=false
 private timer=.54
 private lens={x:0,y:0,z:0,targetY:0,targetZ:0,yaw:0,radius:1,fov:.55}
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
   const role=infantry(look)?'raider':look
   this.guise=0
   const side=kits[role].side
   const b=this.actor=new Battle({...defaultMatch,side,assault:role==='raider'?look as Assault:undefined},'wall',role,'wall')
   const p=b.player
   b.units.length=1
   b.place(p,10.8,-.83);p.shield=0;p.yaw=p.oldYaw=.02;p.speed=0;p.cd=0;p.act('idle')
   this.look=look
   this.el('#a-name').textContent=p.kit.name
   this.el('#a-side').textContent=army(side)+'   /   '+p.kit.title
   const weapon=weaponLabel(look,false)
   this.el('[data-arm="guise"]').hidden=!filed.has(look)
   this.el('#a-kit').innerHTML=glyph(weapon.icon)+weapon.label+' &nbsp; · &nbsp; '+p.kit.ability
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
   if(k==='guise'&&filed.has(this.look))this.actor.player.guise=this.guise=(this.guise+1)%65
   if(k==='reset')this.pose(this.zoom)
   if(['0','1','2'].includes(k))this.pose(+k)
   if(k==='attack'){
     this.loop=!this.loop
     this.pause(false)
     this.timer=.55
     if(this.loop&&this.zoom===0)this.pose(2)
     const button=this.el('[data-arm="attack"]')
     button.setAttribute('aria-pressed',String(this.loop))
     button.textContent=this.loop?'Stand ready':'Show attack'
   }
 }
 key(k:string){
   if(k==='Escape'||k==='F2')this.exit(true)
   else if(k==='F4')this.root.classList.toggle('clean')
   else if(k==='ArrowLeft')this.act('prev')
   else if(k==='ArrowRight')this.act('next')
   else if(k==='KeyV')this.act('guise')
   else if(k==='KeyJ')this.act('attack')
   else if(k==='KeyP')this.act('hold')
   else if(k==='KeyR')this.act('reset')
   else if(k==='KeyA'||k==='KeyD')this.azimuth+=k==='KeyD'?.28:-.28
   else if(k==='ArrowUp'||k==='ArrowDown')this.size=cap(this.size*(k==='ArrowUp'?.88:1.14),.54,1.61)
   else if(/^Digit[1-3]$/.test(k))this.pose(+k[5]-1)
 }
 draw(view:View,dt:number){
   const b=this.actor,p=b.player
   if(this.paused)dt=0
   b.time+=dt;b.tick=Math.floor(30*b.time)
   if(b.effects.length)b.effects.length=0
   p.timeAlive=b.time;p.active=true;p.cd=0
   if(p.action!=='idle'){
     p.actionTime+=dt*.71
     if(p.actionTime>=p.duration){p.act('idle');this.timer=.77}
   }else if(this.loop){
     this.timer-=dt
     if(this.timer<=0)startAttack(b,p,null,ranged(p.role)||p.look==='bowman',.02,.056)
   }
   const face=this.zoom===0,chest=this.zoom===1
   const h=eyeHeight[this.look],foe=p.side==='ash'
   const tall=this.look==='rider'||this.look==='pikeman'||this.look==='vela'
   const lens=this.lens,big=this.look==='troll'?1.92:this.look==='mauler'||this.look==='gorv'?1.12:this.look==='goblin'?.88:1
   lens.x=p.x;lens.z=p.z
   lens.targetZ=p.z+(face?(foe&&this.look!=='hillman'?.218:.087):chest?.12:.043)*big
   lens.targetY=p.y+(face?h:chest?h-.177*big:(tall?1.199:this.look==='tor'?.914:1.061*big))
   lens.radius=(face?1.274:chest?2.31:3.32)*big*cos(this.tilt)
   lens.y=lens.targetY+(face?.091:.229)+lens.radius*Math.tan(this.tilt)
   lens.yaw=this.azimuth
   const crest=this.look==='pikeman'||this.look==='rider'||this.look==='vark'||this.look==='warden'
   const portrait=crest?.588:foe?.522:this.look==='tor'?.512:.454
   const kit=tall?.863:this.look==='vark'?.813:this.look==='gorv'?.93:this.look==='kesh'?.809:.772
   lens.fov=cap((face?portrait:chest?.529:kit)*this.size*maxAspect(view.aspect),.216,1.46)
   view.render(b,dt,1,false,false,lens)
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
   if(choose&&(known||this.actor.m.side!==this.menu.querySelector<HTMLSelectElement>('#dbg-side')!.value)){select('side',this.actor.m.side);select('role',this.look)}
   this.menu.querySelector<HTMLElement>('[data-act=inspect]')?.focus({preventScroll:true})
 }
}
function maxAspect(aspect:number){return Math.max(1,.94/aspect)}
