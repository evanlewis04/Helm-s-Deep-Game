import {cap,neutral,type AimPivot,type Input,type Options} from './sim/core'
import type {Battle} from './sim/battle'
export class Controls {
 held=new Set<string>();edge=new Set<string>()
 left=false;right=false;cursor=false; dx=0;dy=0;drag=false;lastX=0;lastY=0
 active=false;locked=false;skipUnlock=false
 constructor(public canvas:HTMLCanvasElement,public opts:Options,public onKey:(code:string)=>unknown){
   document.addEventListener('contextmenu',e=>{if(this.active)e.preventDefault()})
   document.addEventListener('keydown',e=>{
     if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return
     if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement){if(e.code!=='Escape')return}
     if(this.active&&['Space','Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault()
     if(this.active){this.held.add(e.code);this.edge.add(e.code)}
     // A menu that used the key keeps it from the page.
     if(this.onKey(e.code)===true)e.preventDefault()
   })
   document.addEventListener('keyup',e=>this.held.delete(e.code))
   document.addEventListener('mousedown',e=>{
     if(!this.active||!this.locked&&e.target!==canvas)return
     if(!this.locked)this.capture()
     if(e.button===0){this.left=true;this.edge.add('Mouse0')}
     if(e.button===2)this.right=true
     if(e.button===1)this.drag=true
   })
   document.addEventListener('mouseup',e=>{
     if(e.button===0)this.left=false
     if(e.button===2)this.right=false
     if(e.button===1)this.drag=false
   })
   document.addEventListener('mousemove',e=>{
     if(!this.active)return
     if(this.locked||this.drag||e.target===canvas){
       this.dx+=e.movementX;this.dy+=e.movementY
     }
   })
   window.addEventListener('blur',()=>{
     this.clear()
     if(this.active)this.onKey('Blur')
   })
   document.addEventListener('pointerlockchange',()=>{
     const locked=document.pointerLockElement===canvas
     if(this.active&&this.locked&&!locked)this.onKey('Unlock')
     this.locked=locked;this.dx=this.dy=0
   })
 }
 capture(){
   if(document.pointerLockElement===this.canvas)return
   try{this.canvas.requestPointerLock()?.catch(()=>{})}catch{}
 }
 setActive(active:boolean,lock=true){
   this.clear();this.active=active
   if(active){
     this.canvas.focus({preventScroll:true})
     if(lock)this.capture()
   }
   else if(document.pointerLockElement===this.canvas)document.exitPointerLock()
 }
 clear(){
   this.held.clear();this.edge.clear();this.left=this.right=this.drag=false;this.dx=this.dy=0
 }
 look(b:Battle,dt:number,view?:{releaseGlance(b:Battle):void}){
   if(!this.active)return
   const slow=b.aiming&&(this.right||this.held.has('KeyK'))
   const f=this.opts.sensitivity*(slow?.00148:.00285)
   const key=(c:string)=>+this.held.has(c)
   if(b.phase==='dawn'&&!b.d.freeLook&&b.d.elapsed<6&&(Math.abs(this.dx)+Math.abs(this.dy)>2||key('ArrowRight')||key('ArrowLeft')||key('ArrowDown')||key('ArrowUp')||this.left||this.right||key('KeyJ')||key('KeyK')||key('KeyQ'))){
     view?.releaseGlance(b);b.d.freeLook=true
   }
   b.faceYaw+=cap(this.dx*f,-1.5,1.5)+(key('ArrowRight')-key('ArrowLeft'))*dt*(slow?1.03:2.14)
   b.facePitch=cap(b.facePitch+cap(this.dy*f,-.78,.78)+(key('ArrowDown')-key('ArrowUp'))*dt*1.32,-.94,1.19)
   this.dx=this.dy=0
 }
 poll(b:Battle,pivot?:AimPivot):Input{
   const h=(s:string)=>this.held.has(s),e=(s:string)=>this.edge.has(s)
   const a=neutral(b.faceYaw,b.facePitch)
   a.pivot=pivot
   a.forward=+h('KeyW')-+h('KeyS');a.right=+h('KeyD')-+h('KeyA')
   a.attack=this.left||e('Mouse0')||h('KeyJ')||e('KeyJ')
   a.block=this.right||h('KeyK')
   a.evade=e('Space');a.sprint=h('ShiftLeft')||h('ShiftRight')
   a.ability=e('KeyQ');a.use=h('KeyE')||e('KeyE');a.secondary=e('KeyF');a.bow=e('KeyR');a.mount=e('KeyM')
   this.edge.clear()
   return a
 }
}

