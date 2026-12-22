import {cap,Random,type Options} from './sim/core'
import type {Battle} from './sim/battle'
import type {View} from './render/view'
import {Ensemble,decode} from './audio/music'
import {Voices} from './audio/voices'
import {floorVoice} from './audio/surface'
import type {Warning} from './ui/threats'

export class Sound {
 ctx?:AudioContext;master!:GainNode;dry!:GainNode;verb!:ConvolverNode;noise!:AudioBuffer
 rain!:GainNode;wind!:GainNode;drone!:GainNode;orchestra!:GainNode
 r=new Random(89124)
 active=false;last=0;back=0;hooves=0;clang=0
 private ambience=-1;private chant=0;private nextArrow=0;private fuse=-1;private scuff=0
 private notice=0;private contact=0;private heard=new Map<number,number>()
 voices!:Voices
 readonly score=new Ensemble()
 private sheet?:AudioBuffer
 private loading?:Promise<void>
 private pending?:AudioContext
 private stream?:MediaStreamAudioDestinationNode
 private bus?:DynamicsCompressorNode
 private samples?:Float32Array[]
 get ready(){return !!this.voices?.sheet&&this.score.ready}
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
 // Only decode media and prepare a silent graph here. A trusted action
 // enables sources in init(). The portable page uses its own Blob URLs.
 prime(){
   if(!this.loading){
     try{
       const offline=new OfflineAudioContext(2,1,24000)
       this.loading=Promise.all([this.score.prepare(offline),decode(offline,'foley').then(sheet=>{
         this.sheet=sheet
         if(this.voices)this.voices.sheet=sheet
       })]).then(()=>{}).catch(e=>console.warn('Audio media unavailable',e))
     }catch{ /* retry on the first user gesture */ }
   }
   if(this.ctx||this.pending)return
   let a:AudioContext|undefined
   try{
     this.prepare()
     a=new AudioContext({latencyHint:'interactive'})
     if(a.state==='running')void a.suspend().catch(()=>{})
     this.master=a.createGain();this.master.gain.value=0
     const comp=this.bus=a.createDynamicsCompressor()
     comp.threshold.value=-15;comp.knee.value=14;comp.ratio.value=5;comp.attack.value=.004;comp.release.value=.194
     this.master.connect(comp);comp.connect(a.destination)
     this.dry=a.createGain();this.dry.connect(this.master)
     this.orchestra=a.createGain();this.orchestra.connect(this.master)
     this.verb=a.createConvolver()
     this.verb.buffer=this.buffer(a,0)
     const room=a.createGain();room.gain.value=.224
     this.dry.connect(room);room.connect(this.verb);this.verb.connect(this.master)
     this.noise=this.buffer(a,2)
     this.voices=new Voices(a,this.dry,this.noise);this.voices.sheet=this.sheet
     this.samples=undefined
     this.pending=a
   }catch{
     if(a)void a.close().catch(()=>{})
   }
 }
 init(){
   if(this.ctx){if(this.active)this.focus();return}
   this.prime()
   const a=this.pending
   if(!a)return
   this.pending=undefined
   try{
     this.ctx=a
     const bed=(freq:number,q:number,type:BiquadFilterType)=>{
       const g=a.createGain(),s=a.createBufferSource(),f=a.createBiquadFilter()
       s.buffer=this.noise;s.loop=true;f.type=type;f.frequency.value=freq;f.Q.value=q;g.gain.value=0
       s.connect(f);f.connect(g);g.connect(this.dry);s.start(0,this.r.next()*2)
       return g
     }
     this.rain=bed(3300,.44,'bandpass');this.wind=bed(340,.61,'lowpass');this.drone=bed(174,1.96,'bandpass')
     if(this.active)this.focus()
   }catch{this.ctx=undefined;void a.close().catch(()=>{})}
 }
 focus(){
   const a=this.ctx
   if(!a||a.state==='closed')return
   // Pausing freezes the score clock and all pending hoof/impact envelopes.
   if(this.active&&!document.hidden)void a.resume().catch(()=>{})
   else void a.suspend().catch(()=>{})
 }
 settings(o:Options,active:boolean){
   this.active=active
   const a=this.ctx??this.pending
   if(!a)return
   const t=a.currentTime
   for(const [param,level] of [[this.master.gain,o.mute?0:cap(o.volume)*1.07],[this.orchestra.gain,cap(o.music)],[this.dry.gain,cap(o.sfx)]] as const){
     if(a.state==='running')param.setTargetAtTime(level,t,.014)
     else param.setValueAtTime(level,t)
   }
   this.focus()
 }
 newMatch(){
   this.last=this.hooves=this.back=this.clang=this.notice=this.contact=this.nextArrow=this.scuff=0
   this.ambience=this.fuse=-1;this.chant=1.56;this.heard.clear()
   this.r=new Random(89124)
   this.score.reset()
   this.voices?.reset()
 }
 private thump(v:number,delay=0,pan=0,hz=125){
   this.voices.tone(hz,33,.44,.43*v,delay,pan)
   this.voices.wash(765,130,.29,.28*v,delay,pan)
 }
 private cue(t:number,w:Warning){
   if(t<this.notice||w.left>.46||w.left<.075)return
   const stamp=t+w.left
   if(Math.abs((this.heard.get(w.from.id)??-1)-stamp)<.24)return
   this.heard.set(w.from.id,stamp)
   this.notice=t+.197
   this.voices.level=3
   this.score.duck(this.ctx!,.46,.34)
   const pan=Math.sin(w.angle)*.9
   if(w.arrow){
     this.voices.wash(4700,2300,.214,.231,.0,pan,3)
     this.voices.wash(3200,1500,.245,.138,.025,pan,2.02)
   }else{
     this.voices.play('buckle',.149,pan,.86)
     this.voices.wash(690,2280,Math.min(.31,w.left),.106,.013,pan,1.08)
     if(Math.abs(w.angle)>1.48)this.voices.play('buckle',.067,pan,.72,.064)
   }
 }
 update(b:Battle,v:View,warning?:Warning){
   const a=this.ctx
   if(!a||!this.active||a.state!=='running')return
   const d=b.d,t=b.time,voice=this.voices
   const day=d.dawn
   if(warning)this.cue(t,warning)
   this.score.update(a,this.orchestra,b)
   const concussion=t-d.blownAt
   if(this.ambience<0||t>=this.ambience){
     const storm=.87+.13*Math.sin(.52*t)+.07*Math.cos(1.1*t)
     const quiet=concussion<1.7?.24:1
     this.rain.gain.setTargetAtTime(.074*storm*quiet*(1-day*.94),a.currentTime,.34)
     this.wind.gain.setTargetAtTime((.217-day*.063)*storm*quiet,a.currentTime,.58)
     this.drone.gain.setTargetAtTime((b.phase==='rain'?.03:.116+day*.04)*quiet,a.currentTime,.66)
     this.ambience=t+.126
   }
   if(b.phase==='fuse'&&!d.held&&d.timeToBlast>0&&d.timeToBlast<1.38&&this.fuse<0){
     this.fuse=t;voice.level=4
     voice.play('hiss',.146,0,1.38/Math.max(.76,d.timeToBlast))
     voice.tone(56,32,d.timeToBlast,.101,0,0,'sine',.32)
   }
   voice.level=0
   if(a.currentTime>0&&t>this.back&&concussion>1.8){
     this.back=t+this.r.range(.169,.44)
     if(b.phase!=='rain'){
       voice.wash(this.r.range(490,1440),211,.87,.031,0,this.r.range(-1,1))
       if(this.r.next()<.46)this.thump(.072,.035,this.r.range(-1,1),85)
     }else voice.wash(3900,1440,.056,.059,.008,this.r.range(-1,1))
   }
   if(t>this.chant&&concussion>3.08&&b.phase!=='rain'){
     this.chant=t+this.r.range(4.5,10.5)
     voice.play(this.r.next()<.43?'ranks':'answer',this.r.range(.047,.088),this.r.range(-.86,.86),this.r.range(.66,1.08))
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
       voice.wash(145,67,.46,.29*force)
       for(let i=0;i<4;i++)voice.play('hoof',.036*force,this.r.range(-.97,.97),this.r.range(.61,1.05),i*.058+this.r.next()*.032)
     }
   }
   for(const f of b.effects)if(f.id>this.last){
     this.last=f.id
     if(t-f.t>.38||a.currentTime===0&&f.kind!=='horn'&&f.kind!=='blast')continue
     const dx=f.x-v.eye.x,dz=f.z-v.eye.z,dy=f.y-v.eye.y,dist=Math.sqrt(dx*dx+dz*dz+dy*dy)
     const pan=cap((dx*v.right.x+dz*v.right.z)/Math.max(dist,2),-1,1)
     const w=f.power*cap(6/(dist+.66),.055,1)
     voice.level=1
     switch(f.kind){
       case 'strike':case 'parry':{
         // The player always gets the contact sound. Coalesce other cuts
         // landing on the same tick and leave room for a warning from behind.
         const ours=f.source===0||f.target===0,block=f.kind==='parry'
         if(!ours&&(t<this.clang||dist>31))break
         if(!block&&ours&&f.target!==0&&t<this.contact)break
         if(ours){
           voice.level=2;this.contact=t+.049
           this.score.duck(a,block?.52:.63,.24)
         }
         this.clang=t+(ours?.126:.047)
         const pitch=this.r.range(.88,1.064)
         if(block&&f.power>=1){
           voice.play('parry',w*(ours?.37:.146),pan,pitch)
           if(ours)voice.play('ring',w*.39,pan,pitch*1.13,.018)
           voice.play('bind',w*.27,pan,pitch*1.176,.009)
           if(f.target===0)voice.play('parry',.143,-pan*.58,1.31,.077)
         }else if(block){
           voice.play('bind',w*(ours?.718:.237),pan,pitch)
           if(ours)voice.play('catch',w*.34,pan,pitch*.83,.011)
           voice.play('buckle',w*.24,pan,pitch*.92,.035)
         }else{
           const slam=f.source===0&&(b.player.role==='tor'||b.player.charge>.43)
           const armour=b.units[f.target??-1]?.look
           const plated=armour!=='runner'&&armour!=='climber'&&armour!=='kesh'&&armour!=='rusk'&&armour!=='vela'&&armour!=='goblin'&&armour!=='hillman'&&armour!=='bowman'&&armour!=='troll'&&f.id%4!==1
           voice.play(slam?'heavy':voice.sheet&&plated?'shear':'cut',w*(ours?.47:.249),pan,pitch)
           if(ours&&plated&&!slam)voice.play('cut',w*.161,pan,pitch*.79,.006)
           if(!plated)voice.play('ring',w*(ours?.32:.124),pan,pitch*1.096,.024)
           if(slam)voice.play('cut',.28,pan,.78,.023)
           if(f.target===0)this.thump(.49,0,pan,160)
           if(ours)voice.wash(1223,262,.147,w*.134,.016,pan)
         }
         break
       }
       case 'foot':case 'hoof':{
         const surface=floorVoice(f),horse=f.kind==='hoof',mud=surface==='mud'
         const freq=this.r.range(.886,1.114)
         const drift=pan+(b.player.stride<.5?.13:-.13)
         voice.level=2
         if(horse)voice.play('hoof',w*(mud?.27:.38),pan,freq*(mud?.82:1))
         voice.play(surface,w*(horse?.17:.294),drift,freq*(horse?.82:1))
         if(!voice.sheet)voice.play('step',.19*w,drift,freq)
         if(t>this.scuff){
           this.scuff=t+.134;voice.level=1
           voice.play('sleeve',w*(horse?.059:.092),-drift,this.r.range(.77,1.15),.016)
           if(this.r.next()<.67)voice.play('mail',w*.069,drift,this.r.range(.74,1.23),.041)
         }
         break
       }
       case 'rung':
         voice.play('rung',w*.22,pan,this.r.range(.836,1.17))
         voice.play('woodStep',w*.31,pan,this.r.range(1,1.28))
         voice.play('mail',w*.074,pan,.78,.029)
         break
       case 'splash':voice.wash(2666,230,.292,w*.315,0,pan);voice.play('mud',.188,pan,.84);break
       case 'mount':voice.play('bind',w*.31,pan,.69);voice.play('mail',w*.183,pan,.84,.077);break
       case 'roll':voice.play('sleeve',w*.31,pan,.7);voice.play(floorVoice(f),.17,pan,.72,.192);break
       case 'swing':{
         const heavy=b.player.role==='tor'
         voice.level=2
         voice.wash(heavy?571:1022,187,heavy?.42:.225,w*.248,0,pan)
         voice.play('mail',.072,pan,heavy?.53:.82)
         break
       }
       case 'draw':{
         const ours=f.source===0
         if(!ours&&(t<this.nextArrow||dist>15))break
         voice.level=ours?2:0
         const pull=ours?b.player.flight?.type==='slide'?.286:cap(b.player.duration*.8,.31,.73):.49
         voice.play('tension',w*(ours?.11:.15),pan,.46/pull)
         break
       }
       case 'arrow':{
         const ours=f.source===0
         if(!ours&&(t<this.nextArrow||dist>31))break
         if(!ours)this.nextArrow=t+.112
         voice.level=ours?3:1
         if(ours)this.score.duck(a,.62,.19)
         voice.play('release',w*.47,pan,this.r.range(.93,1.1))
         voice.play('string',w*.177,pan,this.r.range(.92,1.132))
         voice.wash(3850,980,.29,w*.157,.019,pan,2.47)
         break
       }
       case 'shaft':{
         // Keep a quiet, centred tactile component downrange. The sound
         // at the contact itself remains panned and distance attenuated.
         voice.level=3
         const tone=this.r.range(.893,1.092),level=.23+.7*w
         const target=f.surface==='flesh'?'pierce':f.surface==='shield'?'catch':
           f.surface==='timber'?'woodStep':f.surface==='earth'?'mud':'skip'
         voice.play(target,level*(target==='mud'?.37:.63),pan,tone)
         if(target==='catch')voice.play('parry',level*.208,pan,.93*tone,.018)
         if(target==='pierce')voice.play('bind',.128+.063*w,0,1.46*tone,.01)
         this.score.duck(a,.53,.208)
         break
       }
       case 'light':voice.wash(1842,773,.47,.21*w,0,pan,2);voice.tone(622,323,.73,.097*w,.013,pan);break
       case 'fire':case 'heal':case 'chime':{
         if(f.skill){
           voice.level=2
           const start=f.skill==='vela'?293.66:146.83
           voice.tone(start,start,1.59,.149,.024,pan,'triangle',.09)
           voice.tone(start*1.5,start*1.51,1.22,.09,.058,-.32,'triangle',.11)
           voice.wash(396,978,.63,.17,0,pan)
         }else if(f.kind==='fire'){
           voice.play('hiss',w*.111,pan,1.19)
         }else if(w>.08){
           for(let i=0;i<3;i++)voice.tone([293.66,440,587.33][i], [294,441,589][i],1.5,.091*w,.086*i,pan,'sine',.035)
         }
         break
       }
       case 'blast':{
         voice.level=4
         this.score.duck(a,0,1.98)
         const level=.69+.31*w
         voice.play('boom',level*1.35,pan*.29)
         voice.play('rockfall',level*.66,pan*.49,1,.13)
         voice.tone(82,29,1.54,.52*level,.069)
         if(!voice.sheet)voice.wash(2123,40,3.38,1.37,0,0,.73)
         break
       }
       case 'ladder':case 'gate':{
         const ladder=f.kind==='ladder'
         voice.level=dist<12?2:1
         voice.play(ladder?'hook':'oak',w*(ladder?.71:.69),pan,this.r.range(.88,1.09))
         voice.play(ladder?'buckle':'heavy',w*.31,pan,this.r.range(.55,.84),ladder?.132:.039)
         if(ladder)voice.play('cry',w*.097,pan,.82,.247)
         break
       }
       case 'thunder':voice.wash(176,47,4.2,.92,.78,pan,1);voice.tone(68,26,3.28,.26,.85,.0,'sine',.27);break
       case 'horn':voice.level=4;voice.play('warhorn',.397*f.power,pan*.32)
         voice.play('ranks',.159,-.38,.83,1.42);break
       case 'start':voice.play('ranks',.173,0,.9)
         for(let j=0;j<3;j++)voice.play('drum',.43-j*.077,.23,.76,j*.49)
         break
       case 'roar':
         // One man's shout, dropped below any man's throat, over loose air.
         voice.play('cry',.5*f.power,pan,.36);voice.play('cry',.34*f.power,pan,.27,.06)
         voice.tone(82,41,1.1,.2*f.power,.03,pan,'sawtooth',.12)
         voice.wash(420,120,1.2,.2*f.power,.05,pan)
         break
       case 'knock':case 'fall':
         voice.play(f.skill==='climber'||f.skill==='raider'?'bind':'heavy',w*.54,pan,.853)
         this.thump(w*(f.skill==='tor'?1.21:.68),0,pan)
         voice.wash(1422,78,.87,w*.228,.016,pan)
         break
     }
   }
 }
}
