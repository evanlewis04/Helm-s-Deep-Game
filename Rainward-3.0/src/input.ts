import {cap,neutral,type AimPivot,type Input,type Options} from './sim/core'
import type {Battle} from './sim/battle'
import {canonical,device,keys,setDevice,type Action} from './bindings'
import {Pad,brand,layout,type PadState} from './pad'
import {inApp} from './shell'
export class Controls {
 held=new Set<string>();edge=new Set<string>()
 cursor=false; dx=0;dy=0;drag=false;lastX=0;lastY=0
 active=false;locked=false;skipUnlock=false
 /** The controller, what it says this frame, and whether Run was clicked on. */
 readonly pad=new Pad();private state:PadState|null=null;private running=false;private felt=0;private nudged=0
 /** The menu of the right button stays shut until this moment. */
 private deaf=0
 /** Esc is down. Its release would let go of the mouse again, so the mouse waits for it. */
 private leaving=false
 /** How far the wheel has turned in one go, and when it last did. */
 private rolled=0;private rolledAt=0
 /** Set while the options wait for a key to put on an action. */
 capturing:((code:string)=>void)|null=null
 constructor(public canvas:HTMLCanvasElement,public opts:Options,/** code: what the key means to the pages. raw: the key itself. */
 public onKey:(code:string,raw:string)=>unknown){
   document.addEventListener('contextmenu',e=>{if(this.active||performance.now()<this.deaf)e.preventDefault()})
   document.addEventListener('keydown',e=>{
     if(this.capturing){e.preventDefault();if(!e.repeat)this.capturing(e.code);return}
     if(e.code==='Escape')this.leaving=true
     if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return
     setDevice('keys')
     if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement){if(e.code!=='Escape')return}
     if(this.active&&(['Space','Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Quote','Slash'].includes(e.code)||e.code.startsWith('Page')))e.preventDefault()
     if(this.active){this.held.add(e.code);this.edge.add(e.code)}
     // A menu that used the key keeps it from the page.
     if(this.onKey(canonical(e.code),e.code)===true)e.preventDefault()
   })
   document.addEventListener('keyup',e=>{
     this.held.delete(e.code)
     if(e.code==='Escape'&&this.leaving){this.leaving=false;if(this.active&&!this.locked)this.capture()}
   })
   document.addEventListener('mousedown',e=>{
     if(this.capturing){e.preventDefault();e.stopPropagation();this.deaf=performance.now()+700;this.capturing('Mouse'+e.button);return}
     setDevice('keys')
     if(!this.active||!this.locked&&e.target!==canvas)return
     if(!this.locked){this.leaving=false;this.capture();this.fill()}
     const code='Mouse'+e.button
     this.held.add(code)
     if(e.button>2)e.preventDefault()
     if(!keys.attack.includes(code)){
       this.edge.add(code)
       if(canonical(code)!==code)this.onKey(canonical(code),code)
     }else{
       // Shift is also Run. Only a fresh click from a standing start is a heavy
       // blow, so that nobody who runs in spends his breath by accident.
       const still=!this.on('forward')&&!this.on('left')&&!this.on('back')&&!this.on('right')
       if(this.on('sprint')&&still)this.edge.add('Heavy')
       this.edge.add(code)
     }
     if(e.button===1)this.drag=true
   },true)
   document.addEventListener('mouseup',e=>{
     this.held.delete('Mouse'+e.button)
     // The side buttons would leave the page.
     if(e.button>2&&(this.active||performance.now()<this.deaf))e.preventDefault()
     if(e.button===1)this.drag=false
   })
   document.addEventListener('mousemove',e=>{
     if(!this.active)return
     if(this.locked||this.drag||e.target===canvas){
       this.dx+=e.movementX;this.dy+=e.movementY
     }
   })
   document.addEventListener('wheel',e=>{
     if(!this.active||e.ctrlKey||!e.deltaY)return
     // One notch or one swipe is one wish. A touchpad sends dozens of small steps.
     if(e.timeStamp-this.rolledAt>220||this.rolled*e.deltaY<0)this.rolled=0
     this.rolledAt=e.timeStamp
     const before=Math.abs(this.rolled)
     this.rolled+=e.deltaY*(e.deltaMode?30:1)
     if(before<30&&Math.abs(this.rolled)>=30)this.onKey(e.deltaY<0?'Raise':'Lower','Wheel')
   },{passive:true})
   window.addEventListener('blur',()=>{
     this.clear();this.leaving=false
     if(this.active)this.onKey('Blur','Blur')
   })
   document.addEventListener('pointerlockchange',()=>{
     const locked=document.pointerLockElement===canvas
     if(this.active&&this.locked&&!locked)this.onKey('Unlock','Unlock')
     // A page let the mouse go and closed again before the browser had done so.
     else if(this.active&&!locked)this.capture()
     this.locked=locked;this.dx=this.dy=0
   })
 }
 capture(){
   if(this.leaving||document.pointerLockElement===this.canvas)return
   try{this.canvas.requestPointerLock()?.catch(()=>{})}catch{}
 }
 /** The whole screen, if the player wants it. It has to follow a click or a key,
  * and comes after the mouse is asked for, because it uses that click up. Escape
  * still opens the pause page then. Held down, it leaves the full screen.
  * The Windows app sees to its own window. */
 fill(){
   if(inApp||!this.opts.fullscreen||document.fullscreenElement||!document.fullscreenEnabled)return
   document.documentElement.requestFullscreen({navigationUI:'hide'})
     .then(()=>(navigator as {keyboard?:{lock?(keys:string[]):Promise<void>}}).keyboard?.lock?.(['Escape'])).catch(()=>{})
 }
 setActive(active:boolean,lock=true){
   this.clear();this.active=active
   if(active){
     this.canvas.focus({preventScroll:true})
     if(lock){this.capture();this.fill()}
   }
   else{
     // Let go on purpose. The news of it comes late, and must not pause the
     // battle if the page has closed by then.
     this.locked=false
     if(document.pointerLockElement===this.canvas)document.exitPointerLock()
   }
 }
 clear(){
   this.held.clear();this.edge.clear();this.drag=this.running=false;this.dx=this.dy=0;this.pad.settle();this.state=null
 }
 /** Held down now, by whatever key, button or trigger. */
 on(a:Action){return keys[a].some(c=>this.held.has(c))||this.active&&!!this.state?.down[layout[a]??-1]}
 private struck(a:Action){return keys[a].some(c=>this.edge.has(c))||this.edge.has('Pad:'+a)}
 /** Guarding, or drawing the lens in with a bow. */
 get guarding(){return this.on('block')}
 /** Once a frame, in play and in the pages. turn: what the pages do with it. */
 sense(page:(button:number,state:PadState)=>void){
   const had=device!=='keys',s=this.state=this.pad.read()
   if(!s){
     // Pulled out or out of power in the middle of a fight.
     if(had){setDevice('keys');if(this.active)this.onKey('Blur','Blur')}
     return
   }
   if(s.stirred)setDevice(brand(s.id))
   if(!this.active){
     // A stick held over walks on by itself, as a held arrow does.
     const {x,y}=s.move,far=Math.hypot(x,y)>.55,now=performance.now()
     if(!far)this.nudged=0
     else if(now>this.nudged){
       page(Math.abs(x)>Math.abs(y)?x<0?14:15:y<0?12:13,s)
       this.nudged=now+(this.nudged?150:360)
     }
     if(s.look.y)page(-1,s)
   }
   for(const i of s.pressed){
     if(!this.active){page(i,s);continue}
     const a=(Object.keys(layout) as Action[]).find(k=>layout[k]===i)
     if(a==='pause'){this.onKey('KeyP','Pad');break}
     const code=a&&({heroes:'KeyH',tree:'KeyB',map:'KeyT',view:'KeyV',height:'KeyX'} as Partial<Record<Action,string>>)[a]
     if(code)this.onKey(code,'Pad')
     else if(a){this.edge.add('Pad:'+a);if(a==='evade')this.onKey('Space','Pad')}
     if(a==='sprint')this.running=!this.running
     // A page has opened. The rest of the buttons were not meant for it.
     if(!this.active)break
   }
   if(this.active&&Math.hypot(s.move.x,s.move.y)<.3)this.running=false
 }
 /** A blow given or taken is felt in the hands. */
 feel(b:Battle){
   const now=Math.max(b.impact,b.feedback*.45)
   if(device!=='keys'&&this.opts.rumble&&this.opts.shake>0&&now>this.felt+.12)this.pad.rumble(b.impact*1.1,.25+now*.5,70+130*now)
   this.felt=now
 }
 look(b:Battle,dt:number,view?:{releaseGlance(b:Battle):void}){
   if(!this.active)return
   const slow=b.aiming&&this.guarding,eye=this.state?.look??{x:0,y:0},cut=(['attack','heavy','block','ability'] as Action[]).some(a=>this.on(a))
   const f=this.opts.sensitivity*(slow?.00148:.00285)
   const key=(c:string)=>+this.held.has(c)
   if(b.phase==='dawn'&&!b.d.freeLook&&b.d.elapsed<6&&(Math.abs(this.dx)+Math.abs(this.dy)>2||key('ArrowRight')||key('ArrowLeft')||key('ArrowDown')||key('ArrowUp')||eye.x||eye.y||cut)){
     view?.releaseGlance(b);b.d.freeLook=true
   }
   // A stick slows down over somebody it aims at. The bow is still the player's to point.
   const pace=this.opts.sensitivity*dt*(b.aiming?b.focus?.alive?.5:.72:1)*(slow?.6:1)
   b.faceYaw+=eye.x*3.3*pace+cap(this.dx*f,-1.5,1.5)+(key('ArrowRight')-key('ArrowLeft'))*dt*(slow?1.03:2.14)
   b.facePitch=cap(b.facePitch+eye.y*1.9*pace+cap(this.dy*f,-.78,.78)+(key('ArrowDown')-key('ArrowUp'))*dt*1.32,-.94,1.19)
   this.dx=this.dy=0
 }
 /** A scene is on. Keys and mouse go nowhere, and a key still held counts again after it. */
 idle(b:Battle):Input{this.edge.clear();this.dx=this.dy=0;return neutral(b.faceYaw,b.facePitch)}
 poll(b:Battle,pivot?:AimPivot):Input{
   const h=(s:Action)=>this.on(s),e=(s:Action)=>this.struck(s),move=this.state?.move??{x:0,y:0}
   const a=neutral(b.faceYaw,b.facePitch)
   a.pivot=pivot
   a.forward=cap(+h('forward')-+h('back')-move.y,-1,1);a.right=cap(+h('right')-+h('left')+move.x,-1,1)
   a.attack=h('attack')||e('attack')
   a.block=h('block')
   // With a bow, a horse or no breath it is an ordinary click.
   const p=b.player
   a.heavy=e('heavy')||this.edge.has('Heavy')&&!b.aiming&&!p.mounted&&!p.flight&&!p.winded
   a.evade=e('evade');a.sprint=h('sprint')||this.running
   a.ability=e('ability');a.use=h('use')||e('use');a.secondary=e('secondary');a.bow=e('bow');a.mount=e('mount')
   this.edge.clear()
   return a
 }
}

