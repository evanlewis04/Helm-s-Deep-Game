import {cap,Random} from './sim/core'
import type {Battle} from './sim/battle'
import type {View} from './render/view'
import {strikeBank,type Voice} from './audio/bank'
import {phrase} from './audio/score'
import type {Warning} from './ui/threats'
/** All sounds originate here. Short resonances, filtered noise and a synthetic
 *  impulse response let each part of the field have a distinct acoustic weight. */
export class Sound {
 ctx?:AudioContext;master!:GainNode;dry!:GainNode;verb!:ConvolverNode;noise!:AudioBuffer
 rain!:GainNode;wind!:GainNode;drone!:GainNode
 r=new Random(89124)
 active=true;last=0;back=0;hooves=0;clang=0
 private beat=0;private nextBeat=0;private chapter='';private ambience=-1
 private notice=0;private contact=0;private heard=new Map<number,number>()
 private kit!:Record<Voice,AudioBuffer>
 private strings!:PeriodicWave
 private mix!:GainNode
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
     this.mix=a.createGain();this.mix.connect(this.dry)
     this.kit=strikeBank(a)
     this.strings=a.createPeriodicWave(new Float32Array(13),new Float32Array([0,.82,.52,.31,.24,.107,.062,.074,.052,.071,.014,.023,.008]))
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
 newMatch(){
   this.last=this.hooves=this.back=this.nextBeat=this.beat=this.clang=this.notice=this.contact=0
   this.ambience=-1;this.chapter='';this.heard.clear()
   this.r=new Random(89124)
   const a=this.ctx
   if(a){
     const old=this.mix
     old.gain.setTargetAtTime(0,a.currentTime,.04)
     this.mix=a.createGain();this.mix.connect(this.dry)
     setTimeout(()=>old.disconnect(),325)
   }
 }
 private play(key:Voice,v:number,pan=0,rate=1,delay=0){
   const a=this.ctx
   if(!a||v<.003)return
   const s=a.createBufferSource(),g=a.createGain(),p=a.createStereoPanner()
   s.buffer=this.kit[key];s.playbackRate.value=rate
   g.gain.value=v;p.pan.value=cap(pan,-1,1)
   s.connect(g);g.connect(p);p.connect(this.mix);s.start(a.currentTime+delay)
 }
 private bow(hz:number,length:number,volume:number,pan:number,jitter:number){
   const a=this.ctx!
   const o=a.createOscillator(),g=a.createGain(),p=a.createStereoPanner()
   const d=a.currentTime,t=d+jitter
   o.setPeriodicWave(this.strings)
   o.frequency.setValueAtTime(hz*.982,t)
   o.frequency.exponentialRampToValueAtTime(hz,t+.16)
   o.frequency.linearRampToValueAtTime(hz*1.006,t+length)
   p.pan.value=pan
   g.gain.setValueAtTime(.00001,t);g.gain.linearRampToValueAtTime(volume,t+.19)
   g.gain.exponentialRampToValueAtTime(volume*.46,t+.53*length)
   g.gain.exponentialRampToValueAtTime(.0001,t+length)
   o.connect(g);g.connect(p);p.connect(this.mix);o.start(t);o.stop(t+length+.02)
 }
 private note(hz:number,to:number,length:number,v:number,delay=0,pan=0,type:OscillatorType='sine',onset=.006){
   const a=this.ctx
   if(!a||v<.00018)return
   const o=a.createOscillator(),g=a.createGain(),p=a.createStereoPanner()
   const t=a.currentTime+delay
   p.pan.value=cap(pan,-1,1)
   o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(Math.max(10,to),t+length)
   g.gain.setValueAtTime(.00001,t);g.gain.exponentialRampToValueAtTime(v,t+onset);g.gain.exponentialRampToValueAtTime(.00001,t+length)
   o.connect(g);g.connect(p);p.connect(this.mix);o.start(t);o.stop(t+length+.012)
 }
 private wash(hz:number,finish:number,length:number,v:number,delay=0,pan=0,q=.6){
   const a=this.ctx
   if(!a||v<.0002)return
   const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain(),p=a.createStereoPanner(),t=a.currentTime+delay
   s.buffer=this.noise;s.loop=true
   f.type='bandpass';f.Q.value=q;f.frequency.setValueAtTime(hz,t);f.frequency.exponentialRampToValueAtTime(finish,t+length)
   g.gain.setValueAtTime(.00001,t);g.gain.exponentialRampToValueAtTime(v,t+Math.min(.027,length*.22));g.gain.exponentialRampToValueAtTime(.00002,t+length)
   p.pan.value=cap(pan,-1,1);s.connect(f);f.connect(g);g.connect(p);p.connect(this.mix);s.start(t,this.r.next()*2);s.stop(t+length+.012)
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
 private music(b:Battle){
   const t=b.time,phase=b.phase
   if(phase!==this.chapter){
     this.chapter=phase;this.beat=0;this.nextBeat=t+.21
   }
   if(t<this.nextBeat)return
   const bar=phrase(phase,this.beat++)
   this.nextBeat=Math.max(t+.015,this.nextBeat+bar.step)
   const day=b.d.dawn,heat=cap((b.d.opposing-b.d.current)*1.24)
   const relief=b.d.charge&&phase!=='dawn'
   if(bar.root){
     this.bow(bar.root,bar.step*6.4,.038,-.54,.024)
     this.bow(bar.root*1.499,bar.step*5.76,.024,.48,.075)
     this.note(bar.root*.5,bar.root*.498,bar.step*5.78,.047,.02,0,'sine',.34)
   }
   if(bar.lead){
     this.bow(bar.lead,bar.length,.031+.014*day,.24,.006)
     this.bow(bar.lead*.994,bar.length*.91,.018,-.31,.047)
   }
   if(bar.drive){
     const level=(.108+heat*.055+(relief?.037:0))*bar.drive
     this.play('drum',level,-.32,.94)
     this.play('drum',level*.81,.47,1.19,.051)
   }
 }
 private cue(t:number,w:Warning){
   if(t<this.notice||w.left>.46||w.left<.075)return
   const stamp=t+w.left
   if(Math.abs((this.heard.get(w.from.id)??-1)-stamp)<.24)return
   this.heard.set(w.from.id,stamp)
   this.notice=t+.197
   const pan=Math.sin(w.angle)*.9
   if(w.arrow){
     this.wash(4700,2300,.214,.129,.0,pan,3)
     this.wash(3200,1500,.245,.079,.025,pan,2.02)
   }else{
     this.play('buckle',.116,pan,.86)
     this.wash(690,2280,Math.min(.31,w.left),.106,.013,pan,1.08)
     if(Math.abs(w.angle)>1.48)this.play('buckle',.067,pan,.72,.064)
   }
 }
 update(b:Battle,v:View,warning?:Warning){
   const a=this.ctx
   if(!a||!this.active)return
   const d=b.d,t=b.time
   const day=d.dawn
   if(warning)this.cue(t,warning)
   if(this.ambience<0||t>=this.ambience){
     this.rain.gain.setTargetAtTime(.104*(1-day*.94),a.currentTime,.32)
     this.wind.gain.setTargetAtTime(.246-day*.062,a.currentTime,.6)
     this.drone.gain.setTargetAtTime(b.phase==='rain'?.035:.143+day*.04,a.currentTime,.8)
     this.ambience=t+.123
   }
   this.music(b)
   if(t>this.back){
     this.back=t+this.r.range(.118,.38)
     if(b.phase!=='rain'){
       this.wash(this.r.range(490,1440),211,.88,.041,0,this.r.range(-1,1))
       if(this.r.next()<.54)this.thump(.102,.035,this.r.range(-1,1),85)
     }else this.wash(3900,1440,.056,.061,.008,this.r.range(-1,1))
   }
   if(d.charge&&t>this.hooves){
     this.hooves=t+this.r.range(.195,.31)
     let n=0,drift=0
     for(const u of b.units){
       if(!u.alive||u.player||!u.mounted||u.speed<.19)continue
       const dx=u.x-b.player.x,dz=u.z-b.player.z
       if(dx*dx+dz*dz<900){n++;drift+=u.speed}
     }
     const force=cap((drift+Math.min(n,7)*.46)*.064)
     if(force>.01){
       this.wash(145,67,.46,.29*force)
       for(let i=0;i<4;i++)this.play('hoof',.036*force,this.r.range(-.97,.97),this.r.range(.61,1.05),i*.058+this.r.next()*.032)
     }
   }
   for(const f of b.effects)if(f.id>this.last){
     this.last=f.id
     if(t-f.t>.38)continue
     const dx=f.x-v.eye.x,dz=f.z-v.eye.z,dy=f.y-v.eye.y,dist=Math.sqrt(dx*dx+dz*dz+dy*dy)
     const pan=cap((dx*v.right.x+dz*v.right.z)/Math.max(dist,2),-1,1)
     const w=f.power*cap(6/(dist+.66),.055,1)
     switch(f.kind){
       case 'strike':case 'parry':{
         // The player always gets the contact sound. Coalesce other cuts
         // landing on the same tick and leave room for a warning from behind.
         const ours=f.source===0||f.target===0,block=f.kind==='parry'
         if(!ours&&(t<this.clang||dist>31))break
         if(!block&&ours&&f.target!==0&&t<this.contact)break
         if(ours)this.contact=t+.049
         this.clang=t+(ours?.126:.047)
         const pitch=this.r.range(.88,1.064)
         if(block&&f.power>=1){
           this.play('parry',w*(ours?.51:.146),pan,pitch)
           this.play('bind',w*.27,pan,pitch*1.176,.009)
           if(f.target===0)this.play('parry',.143,-pan*.58,1.31,.077)
         }else if(block){
           this.play('bind',w*(ours?.94:.292),pan,pitch)
           this.play('buckle',w*.24,pan,pitch*.92,.035)
         }else{
           const slam=f.source===0&&(b.player.role==='tor'||b.player.charge>.43)
           this.play(slam?'heavy':'cut',w*(ours?.44:.263),pan,pitch)
           if(slam)this.play('cut',.28,pan,.78,.023)
           if(f.target===0)this.thump(.49,0,pan,160)
           if(ours)this.wash(1223,262,.147,w*.134,.016,pan)
         }
         break
       }
       case 'foot':case 'hoof':{
         const horse=f.kind==='hoof',mud=f.z>3&&(f.x<22||f.x>32||f.z>37)
         const freq=this.r.range(.873,1.12)*(mud?.77:1)
         this.play(horse?'hoof':'step',w*(horse?.36:.21),pan,freq)
         this.wash(mud?1468:2740,440,.118,w*(mud?.118:.058),.018,pan)
         if(!horse&&this.r.next()<.53)this.play('buckle',.047,pan,this.r.range(.58,.84),.052)
         break
       }
       case 'rung':this.play('rung',w*.31,pan,this.r.range(.836,1.17));this.play('buckle',w*.08,pan,.89,.013);break
       case 'splash':this.wash(2666,230,.292,w*.315,0,pan);this.play('step',.178,pan,.84);break
       case 'mount':this.play('bind',w*.31,pan,.69);this.play('buckle',w*.183,pan,.84,.077);break
       case 'roll':this.wash(764,260,.463,w*.29,0,pan);this.play('step',.12,pan,.72,.192);break
       case 'swing':{
         const heavy=b.player.role==='tor'
         this.wash(heavy?571:1022,187,heavy?.42:.225,w*.248,0,pan)
         this.play('buckle',.061,pan,heavy?.53:.82)
         break
       }
       case 'arrow':
         this.wash(3720,242,.29,w*.253,0,pan)
         if(f.source===0||dist<14)this.play('string',w*.237,pan,this.r.range(.86,1.07))
         break
       case 'light':this.wash(1842,773,.47,.21*w,0,pan,2);this.note(622,323,.73,.097*w,.013,pan);break
       case 'fire':case 'heal':case 'chime':{
         const skill=!!f.skill
         if(skill){
           this.bow(f.skill==='vela'?293.66:146.83,1.57,.12,pan,.014)
           this.bow(f.skill==='vela'?440:220,1.25,.08,-.37,.056)
           this.wash(396,978,.63,.17,0,pan)
         }else if(w>.08){
           for(let i=0;i<3;i++)this.note([293.66,440,587.33][i], [294,441,589][i],1.5,.091*w,.086*i,pan,'sine',.035)
         }
         break
       }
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
       case 'knock':case 'fall':
         this.play(f.skill==='climber'||f.skill==='raider'?'bind':'heavy',w*.54,pan,.853)
         this.thump(w*(f.skill==='tor'?1.21:.68),0,pan)
         this.wash(1422,78,.87,w*.228,.016,pan)
         break
     }
   }
 }
}
