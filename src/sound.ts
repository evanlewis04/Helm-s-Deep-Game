import {cap,Random} from './sim/core'
import type {Battle} from './sim/battle'
import type {View} from './render/view'
/** All sounds originate here. Short resonances, filtered noise and a synthetic
 *  impulse response let each part of the field have a distinct acoustic weight. */
export class Sound {
 ctx?:AudioContext;master!:GainNode;dry!:GainNode;verb!:ConvolverNode;noise!:AudioBuffer
 rain!:GainNode;wind!:GainNode;drone!:GainNode
 r=new Random(89124)
 active=true;last=0;back=0;hooves=0;chord=0;voice=0;clang=0
 private pending?:AudioContext
 private stream?:MediaStreamAudioDestinationNode
 private bus?:DynamicsCompressorNode
 private samples?:Float32Array[]
 get record(){
   if(!this.ctx||!this.bus)return
   if(!this.stream){
     this.stream=this.ctx.createMediaStreamDestination();this.bus.connect(this.stream)
   }
   return this.stream
 }
 // Bake the impulse and rain without touching playback.
 prepare(){
   if(this.samples)return
   const impulse=()=>{
     const f=new Float32Array(127200)
     for(let i=0;i<f.length;i++){
       const u=1-i/f.length
       f[i]=(this.r.next()*2-1)*(u*u*u*u)*(i>1600?1:.08)
     }
     return f
   }
   const noise=()=>{
     const ch=new Float32Array(192000)
     for(let i=0;i<ch.length;i++)ch[i]=this.r.next()*2-1
     return ch
   }
   this.samples=[impulse(),impulse(),noise(),noise()]
 }
 private buffer(a:AudioContext,offset:number){
   const samples=this.samples!,len=samples[offset].length
   const out=a.createBuffer(2,Math.round(len*a.sampleRate/48000),a.sampleRate)
   for(let c=0;c<2;c++){
     const dest=out.getChannelData(c),src=samples[offset+c]
     if(dest.length===len)dest.set(src)
     else for(let j=0;j<dest.length;j++)dest[j]=src[Math.floor(j*len/dest.length)]
   }
   return out
 }
 // Prepare the silent graph behind the loading curtain. On the tested laptop
 // a cold context and convolution setup can block the render loop for 400 ms.
 // No sources start until init() is called by an interaction.
 prime(){
   if(this.ctx||this.pending)return
   let a:AudioContext|undefined
   try{
     this.prepare()
     a=new AudioContext({latencyHint:'interactive'})
     if(a.state==='running')void a.suspend().catch(()=>{})
     this.master=a.createGain();this.master.gain.value=.63
     const comp=this.bus=a.createDynamicsCompressor()
     comp.threshold.value=-17;comp.knee.value=17;comp.ratio.value=4;comp.attack.value=.004;comp.release.value=.23
     this.master.connect(comp);comp.connect(a.destination)
     this.dry=a.createGain();this.dry.connect(this.master)
     this.verb=a.createConvolver()
     this.verb.buffer=this.buffer(a,0)
     const room=a.createGain();room.gain.value=.26
     this.dry.connect(room);room.connect(this.verb);this.verb.connect(this.master)
     this.noise=this.buffer(a,2)
     this.samples=undefined
     this.pending=a
   }catch{
     // Some browser policies require a gesture even for a dormant context.
     // Leave the prepared samples available for a retry on first interaction.
     if(a)void a.close().catch(()=>{})
   }
 }
 init(){
   if(this.ctx){if(this.ctx.state!=='running')void this.ctx.resume().catch(()=>{});return}
   this.prime()
   const a=this.pending
   if(!a)return
   this.pending=undefined
   try{
     this.ctx=a
     const bed=(freq:number,q:number,type:BiquadFilterType)=>{
       const g=a.createGain(),s=a.createBufferSource(),f=a.createBiquadFilter()
       s.buffer=this.noise;s.loop=true;f.type=type;f.frequency.value=freq;f.Q.value=q;g.gain.value=0
       s.connect(f);f.connect(g);g.connect(this.master);s.start(0,this.r.next()*2)
       return g
     }
     this.rain=bed(3300,.44,'bandpass');this.wind=bed(370,.6,'lowpass');this.drone=bed(141,1.9,'bandpass')
     void a.resume().catch(()=>{})
   }catch{this.ctx=undefined;void a.close().catch(()=>{})}
 }
 volume(v:number,active=true){
   this.active=active
   if(this.ctx)this.master.gain.setTargetAtTime(v*(active?.79:.11),this.ctx.currentTime,.1)
 }
 newMatch(){this.last=this.hooves=this.back=this.chord=this.clang=0}
 private note(hz:number,to:number,length:number,v:number,delay=0,pan=0,type:OscillatorType='sine',onset=.006){
   const a=this.ctx
   if(!a||v<.00018)return
   const o=a.createOscillator(),g=a.createGain(),p=a.createStereoPanner()
   const t=a.currentTime+delay
   p.pan.value=cap(pan,-1,1)
   o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(Math.max(10,to),t+length)
   g.gain.setValueAtTime(.00001,t);g.gain.exponentialRampToValueAtTime(v,t+onset);g.gain.exponentialRampToValueAtTime(.00001,t+length)
   o.connect(g);g.connect(p);p.connect(this.dry);o.start(t);o.stop(t+length+.012)
 }
 private wash(hz:number,finish:number,length:number,v:number,delay=0,pan=0,q=.6){
   const a=this.ctx
   if(!a||v<.0002)return
   const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain(),p=a.createStereoPanner(),t=a.currentTime+delay
   s.buffer=this.noise;s.loop=true
   f.type='bandpass';f.Q.value=q;f.frequency.setValueAtTime(hz,t);f.frequency.exponentialRampToValueAtTime(finish,t+length)
   g.gain.setValueAtTime(.00001,t);g.gain.exponentialRampToValueAtTime(v,t+Math.min(.027,length*.22));g.gain.exponentialRampToValueAtTime(.00002,t+length)
   p.pan.value=cap(pan,-1,1);s.connect(f);f.connect(g);g.connect(p);p.connect(this.dry);s.start(t,this.r.next()*2);s.stop(t+length+.012)
 }
 private thump(v:number,delay=0,pan=0,hz=125){
   this.note(hz,33,.44,.43*v,delay,pan);this.wash(765,130,.29,.28*v,delay,pan)
 }
 private horn(v:number){
   for(const [i,d] of [0,1.28,1.97].entries()){
     const hz=[98,146.83,130.81][i],len=[1.83,1.1,4.8][i]
     for(let n=1;n<=7;n++){
       this.note(hz*n*.976,hz*n*1.01,len,v*.182/n,d,-.23,'triangle',Math.min(.25,len*.28))
       this.note(hz*n*.995,hz*n*.991,len*.91,v*.115/n,d+.12,.36,'sine',.31)
     }
     this.wash(260,470,len,v*.111,d,.0,1.2)
   }
 }
 click(){this.note(706,610,.165,.089);this.note(1422,1336,.199,.027,.036)}
 update(b:Battle,v:View){
   const a=this.ctx
   if(!a||!this.active)return
   const d=b.d,t=b.time
   const day=d.dawn
   this.rain.gain.setTargetAtTime(.116*(1-day*.93),a.currentTime,.32)
   this.wind.gain.setTargetAtTime(.246-day*.062,a.currentTime,.6)
   this.drone.gain.setTargetAtTime(b.phase==='rain'?.035:.18+day*.05,a.currentTime,.8)
   if(t>this.back){
     this.back=t+this.r.range(.118,.38)
     if(b.phase!=='rain'){
       this.wash(this.r.range(490,1440),211,.88,.041,0,this.r.range(-1,1))
       if(this.r.next()<.54)this.thump(.102,.035,this.r.range(-1,1),85)
     }else this.wash(3900,1440,.056,.061,.008,this.r.range(-1,1))
   }
   if(d.charge&&t>this.hooves){
     this.hooves=t+.425
     for(let i=0;i<5;i++)this.thump(.16+.14*day,i*.078,this.r.range(-.9,.9),165)
   }
   if(t>this.chord&&b.phase!=='rain'){
     this.chord=t+this.r.range(5.4,8.4)
     const notes=day<.6?[49,73.42,98,103.83,146.83]:[65.41,98,130.81,164.81,196]
     for(let i=0;i<notes.length;i++)this.note(notes[i]*.997,notes[i]*1.003,8.42,.045/(1+i*.62),i*.36,i*.31-.64,'triangle',1.62+i*.17)
   }
   for(const f of b.effects)if(f.id>this.last){
     this.last=f.id
     if(t-f.t>.38)continue
     const dx=f.x-v.eye.x,dz=f.z-v.eye.z,dy=f.y-v.eye.y,dist=Math.sqrt(dx*dx+dz*dz+dy*dy)
     const pan=cap((dx*v.right.x+dz*v.right.z)/Math.max(dist,2),-1,1)
     const w=f.power*cap(6/(dist+.66),.055,1)
     switch(f.kind){
       case 'strike':case 'parry':
         if(t<this.clang&&dist>6)break
         this.clang=t+.076
         this.thump(w*.57,0,pan,186)
         const base=this.r.range(737,1188)*(f.kind==='parry'?1.42:1)
         for(const [j,x] of [1,1.592,2.137,3.981].entries())this.note(base*x,base*x*.96,.57-j*.063,w*.127/(j+1),0,pan)
         this.wash(3580,880,.197,w*.34,0,pan)
         break
       case 'foot':this.wash(482,217,.151,w*.2,0,pan);this.wash(2390,823,.105,w*.08,.039,pan);break
       case 'mount':this.thump(w*.52,0,pan,181);this.thump(w*.37,.077,pan,197);break
       case 'roll':case 'swing':case 'arrow':this.wash(f.kind==='arrow'?3720:790,211,.29,w*.28,0,pan);break
       case 'fire':case 'light':case 'heal':case 'chime':
         for(let i=0;i<3;i++)this.note([392,587.33,783.99][i], [394,588,784][i],1.5,.093*w,.086*i,pan,'sine',.035)
         break
       case 'blast':
         this.wash(2123,40,3.38,1.37,0,0,.73);this.note(127,21,2.7,.84)
         for(let j=0;j<15;j++)this.thump(this.r.range(.14,.94),j*.113,this.r.range(-1,1),this.r.range(85,184))
         break
       case 'ladder':case 'gate':
         this.thump(w*1.63);this.thump(w,.164,pan,245);this.wash(773,121,.7,w*.53,0,pan)
         this.note(338,212,.68,w*.14,0,pan,'triangle');break
       case 'thunder':this.wash(176,47,4.2,.92,.78,pan,1);this.note(68,26,3.28,.26,.85,.0,'sine',.27);break
       case 'horn':this.horn(f.power);break
       case 'start':for(let j=0;j<4;j++)this.thump(.74,j*.47,0,103);break
       case 'knock':case 'fall':this.thump(w*1.38,0,pan);this.wash(1422,78,1.1,w*.39);break
     }
   }
 }
}
