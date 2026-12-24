import {cap,Random,type Options} from './sim/core'
import type {Battle} from './sim/battle'
import type {View} from './render/view'
import {Ensemble,decode,DIP,RATE,type Sting} from './audio/music'
import {quiet,read,type Scene} from './audio/score'
import {Voices} from './audio/voices'
import {Speech} from './audio/speech'
import {floorVoice} from './audio/surface'
import type {Warning} from './ui/threats'

/** The score leads. These trims set how far every other sound stands behind it. */
const MUSIC=1.12,CROWD=.48,FRONT=.88
const LOW=.34
/** Score and blows while a line is read aloud. */
const BEHIND={music:.6,sfx:.72}
/** The mixer. Score: orchestra, veil, master. Ordinary blows, steps and weather:
 * dry, squeeze, stage, master. Warnings, horns and the blast: front, stage, master. */
export class Sound {
 ctx?:AudioContext;master!:GainNode;dry!:GainNode;verb!:ConvolverNode;noise!:AudioBuffer
 front!:GainNode;stage!:GainNode;veil!:BiquadFilterNode
 rain!:GainNode;wind!:GainNode;drone!:GainNode;orchestra!:GainNode
 r=new Random(89124)
 active=false;now:Scene='title';last=0;back=0;hooves=0;clang=0
 private ambience=-1;private chant=0;private nextArrow=0;private fuse=-1;private blow=-1;private scuff=0
 private notice=0;private contact=0;private heard=new Map<number,number>()
 voices!:Voices
 readonly score=new Ensemble()
 /** Lines read aloud. They pass by the mixer, so the mixer makes room for them. */
 readonly speech=new Speech(()=>{const a=this.ctx;if(a)this.balance(a,.16)})
 private sheet?:AudioBuffer
 private loading?:Promise<void>
 private pending?:AudioContext
 private stream?:MediaStreamAudioDestinationNode
 private bus?:DynamicsCompressorNode
 private samples?:Float32Array[]
 private battle?:Battle
 private orders=0;private swaps=0;private ranked=-10;private beat=-1
 private timer=0
 private levels={music:1,sfx:1}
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
       const offline=new OfflineAudioContext(2,1,RATE)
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
     // A safety catch on the whole mix. The score passes it untouched.
     const comp=this.bus=a.createDynamicsCompressor()
     comp.threshold.value=-5;comp.knee.value=5;comp.ratio.value=14;comp.attack.value=.002;comp.release.value=.16
     this.master.connect(comp);comp.connect(a.destination)
     this.orchestra=a.createGain();this.veil=a.createBiquadFilter()
     this.veil.type='lowpass';this.veil.Q.value=.4;this.veil.frequency.value=20000
     this.orchestra.connect(this.veil);this.veil.connect(this.master)
     this.stage=a.createGain();this.stage.gain.value=0;this.stage.connect(this.master)
     // Fifty blows at once are squeezed to the weight of a few.
     this.dry=a.createGain()
     const squeeze=a.createDynamicsCompressor(),trim=a.createGain()
     squeeze.threshold.value=-26;squeeze.knee.value=8;squeeze.ratio.value=7;squeeze.attack.value=.003;squeeze.release.value=.17
     trim.gain.value=CROWD
     this.dry.connect(squeeze);squeeze.connect(trim);trim.connect(this.stage)
     this.front=a.createGain();this.front.connect(this.stage)
     this.verb=a.createConvolver()
     this.verb.buffer=this.buffer(a,0)
     const room=a.createGain();room.gain.value=.15
     this.dry.connect(room);room.connect(this.verb);this.verb.connect(squeeze)
     this.noise=this.buffer(a,2)
     this.voices=new Voices(a,this.dry,this.noise,this.front);this.voices.sheet=this.sheet
     this.samples=undefined
     this.pending=a
     // Browsers allow sound only after a gesture. Any click or key will do.
     for(const kind of ['pointerup','keydown'])document.addEventListener(kind,this.unlock,true)
   }catch{
     if(a)void a.close().catch(()=>{})
   }
 }
 private unlock=(e:Event)=>{
   if(!e.isTrusted)return
   for(const kind of ['pointerup','keydown'])document.removeEventListener(kind,this.unlock,true)
   this.init();this.focus()
 }
 init(){
   if(this.ctx){this.focus();return}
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
     this.focus()
     if(!this.timer)this.timer=window.setInterval(()=>{if(this.now!=='play')this.conduct()},180)
   }catch{this.ctx=undefined;void a.close().catch(()=>{})}
 }
 focus(){
   if(document.hidden)this.speech.stop()
   const a=this.ctx
   if(!a||a.state==='closed')return
   if(!document.hidden)void a.resume().catch(()=>{})
   else void a.suspend().catch(()=>{})
 }
 settings(o:Options,active:boolean){
   if(active)this.now='play'
   else if(this.now==='play')this.now='pause'
   this.active=active
   this.speech.settings(o);if(!active)this.speech.stop()
   this.levels={music:cap(o.music)*MUSIC,sfx:cap(o.sfx)}
   const a=this.ctx??this.pending
   if(!a)return
   this.fade(a,this.master.gain,o.mute?0:cap(o.volume)*1.07)
   this.balance(a);this.focus()
 }
 private fade(a:AudioContext,param:AudioParam,level:number,ease=.014){
   if(a.state==='running')param.setTargetAtTime(level,a.currentTime,ease)
   else param.setValueAtTime(level,a.currentTime)
 }
 private balance(a:AudioContext,ease?:number){
   const play=this.now==='play',away=this.now==='pause',back=this.speech.speaking?BEHIND:{music:1,sfx:1}
   // Behind a pause the orchestra moves to the far side of the wall.
   this.fade(a,this.orchestra.gain,this.levels.music*(away?LOW:1)*back.music,ease??(away||!play?.16:.05))
   this.fade(a,this.veil.frequency,away?1500:20000,.12)
   this.fade(a,this.dry.gain,this.levels.sfx*back.sfx,ease);this.fade(a,this.front.gain,this.levels.sfx*FRONT)
   this.fade(a,this.stage.gain,play?1:0,.03)
 }
 /** Tell the mixer which screen is up. title: the menu theme. play: the battle.
  * pause: score at a low level, no effects. result: victory or defeat. */
 scene(name:Scene,b?:Battle){
   if(b)this.battle=b
   this.now=name;this.active=name==='play'
   const a=this.ctx??this.pending
   if(!a)return
   this.balance(a);this.focus();this.conduct()
 }
 /** One short call over the score. The battle's own are found in conduct(). */
 sting(name:Sting){if(this.ctx&&this.now==='play')this.score.sting(this.ctx,name)}
 private conduct(){
   const a=this.ctx,b=this.battle
   if(!a||a.state!=='running')return
   this.beat=a.currentTime
   this.score.update(a,this.orchestra,this.now==='title'||!b?{...quiet,scene:'title'}:read(b,this.now))
   if(this.now!=='play'||!b)return
   let call:Sting|undefined
   const list=b.d.ledger
   if(list.length>this.orders&&!b.d.result)call=list[list.length-1].winner===b.m.side?'won':'lost'
   this.orders=list.length
   if(b.rankAt!==this.ranked){this.ranked=b.rankAt;if(b.rankAt>0)call='rank'}
   if(b.swaps!==this.swaps){this.swaps=b.swaps;if(b.swaps)call='champion'}
   if(call)this.score.sting(a,call)
 }
 /** Come into a battle that has gone on for a while. What is past stays unsaid. */
 join(b:Battle){this.orders=b.d.ledger.length;this.swaps=b.swaps;this.ranked=b.rankAt;this.last=b.fxId}
 newMatch(){
   this.speech.stop()
   this.orders=this.swaps=0;this.ranked=-10;this.beat=-1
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
   this.score.duck(this.ctx!,DIP,.3)
   const pan=Math.sin(w.angle)*.9
   if(w.arrow){
     this.voices.wash(4700,2300,.214,.7,.0,pan,3)
     this.voices.wash(3200,1500,.245,.42,.025,pan,2.02)
   }else{
     this.voices.play('buckle',.45,pan,.86)
     this.voices.wash(690,2280,Math.min(.31,w.left),.32,.013,pan,1.08)
     if(Math.abs(w.angle)>1.48)this.voices.play('buckle',.2,pan,.72,.064)
   }
 }
 update(b:Battle,v:View,warning?:Warning){
   const a=this.ctx
   if(this.active)this.speech.update(b)
   if(!a||!this.active||a.state!=='running')return
   const d=b.d,t=b.time,voice=this.voices
   const day=d.dawn
   if(warning)this.cue(t,warning)
   if(b!==this.battle)this.battle=b
   if(a.currentTime-this.beat>.07||a.currentTime<this.beat)this.conduct()
   const concussion=t-d.blownAt
   if(this.ambience<0||t>=this.ambience){
     // Weather is a thin bed under the strings, nothing more.
     const storm=.87+.13*Math.sin(.52*t)+.07*Math.cos(1.1*t)
     const still=concussion<1.7?.24:1,lull=b.phase==='rain'?1.5:1
     this.rain.gain.setTargetAtTime(.013*storm*still*lull*(1-day*.94),a.currentTime,.34)
     this.wind.gain.setTargetAtTime((.033-day*.013)*storm*still*lull,a.currentTime,.58)
     this.drone.gain.setTargetAtTime((b.phase==='rain'?0:.009)*still,a.currentTime,.66)
     this.ambience=t+.126
   }
   if(b.phase==='fuse'&&!d.held&&d.timeToBlast>0&&d.timeToBlast<1.38&&this.fuse<0){
     this.fuse=t;voice.level=4
     voice.play('hiss',.146,0,1.38/Math.max(.76,d.timeToBlast))
     voice.tone(56,32,d.timeToBlast,.101,0,0,'sine',.32)
   }
   // Blows on the last door, and the one that breaks it in.
   const knock=v.fort?.hall.knock(b,t)
   if(knock&&knock.id!==this.blow){
     const dx=-28-v.eye.x,dz=-36-v.eye.z,far=Math.hypot(dx,dz,11-v.eye.y),pan=cap((dx*v.right.x+dz*v.right.z)/Math.max(far,2),-1,1)
     const w=knock.force*cap(9/(far+.66),.06,1),down=knock.id===-2
     voice.level=down?3:1
     voice.play('oak',w*(down?.95:.42),pan,down?.62:this.r.range(.66,.78));voice.play('heavy',w*(down?.6:.22),pan,down?.5:.6,.03)
     this.thump(w*(down?1.1:.5),0,pan,down?84:96)
     if(down){voice.play('rockfall',w*.42,pan,1.24,.1);voice.play('oak',w*.5,pan,.81,.21)}
   }
   this.blow=knock?.id??-1
   voice.level=0
   // Now and then something far off. The drums belong to the score.
   if(a.currentTime>0&&t>this.back&&concussion>1.8){
     this.back=t+this.r.range(1.9,4.4)
     if(b.phase!=='rain')voice.wash(this.r.range(490,1240),211,.9,.03,0,this.r.range(-1,1))
   }
   if(t>this.chant&&concussion>3.08&&b.phase!=='rain'){
     this.chant=t+this.r.range(14,27)
     voice.play(this.r.next()<.43?'ranks':'answer',this.r.range(.035,.06),this.r.range(-.86,.86),this.r.range(.66,1.08))
   }
   if(d.charge&&t>this.hooves){
     this.hooves=t+this.r.range(.195,.31)
     // Hooves are heard from where the picture is taken.
     let n=0,drift=0;const ear=b.scene?v.eye:b.player
     for(const u of b.units){
       if(!u.alive||u.player||!u.mounted||u.speed<.19)continue
       const dx=u.x-ear.x,dz=u.z-ear.z
       if(dx*dx+dz*dz<900){n++;drift+=u.speed}
     }
     const force=cap((drift+Math.min(n,7)*.46)*.064)
     if(force>.01){
       voice.wash(145,67,.46,.13*force)
       for(let i=0;i<4;i++)voice.play('hoof',.026*force,this.r.range(-.97,.97),this.r.range(.61,1.05),i*.058+this.r.next()*.032)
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
         if(!ours&&(t<this.clang||dist>17))break
         if(!block&&ours&&f.target!==0&&t<this.contact)break
         if(ours){
           voice.level=2;this.contact=t+.049
           if(f.source===0||block)this.score.duck(a)
         }
         this.clang=t+(ours?.24:.16)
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
         if(horse)voice.play('hoof',w*(mud?.17:.23),pan,freq*(mud?.82:1))
         voice.play(surface,w*(horse?.12:.15),drift,freq*(horse?.82:1))
         if(!voice.sheet)voice.play('step',.19*w,drift,freq)
         if(t>this.scuff){
           this.scuff=t+.8;voice.level=0
           voice.play('sleeve',w*.045,-drift,this.r.range(.77,1.15),.016)
           if(this.r.next()<.4)voice.play('mail',w*.035,drift,this.r.range(.74,1.23),.041)
         }
         break
       }
       case 'rung':
         voice.play('rung',w*.22,pan,this.r.range(.836,1.17))
         voice.play('woodStep',w*.31,pan,this.r.range(1,1.28))
         voice.play('mail',w*.04,pan,.78,.029)
         break
       case 'splash':voice.wash(2666,230,.292,w*.315,0,pan);voice.play('mud',.188,pan,.84);break
       case 'brace':
         // A low growl under a blow that goes through a shield.
         if(dist>13||b.has('dark'))break
         voice.level=2
         voice.tone(96,58,.46,.26*w,.02,pan,'sawtooth',.1);voice.wash(330,120,.5,.12*w,.02,pan);break
       case 'mount':voice.play('bind',w*.31,pan,.69);voice.play('mail',w*.183,pan,.84,.077);break
       case 'roll':voice.play('sleeve',w*.31,pan,.7);voice.play(floorVoice(f),.17,pan,.72,.192);break
       case 'swing':{
         const heavy=b.player.role==='tor'
         voice.level=2
         voice.wash(heavy?571:1022,187,heavy?.42:.225,w*.248,0,pan)
         voice.play('mail',.03,pan,heavy?.53:.82)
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
         if(!ours&&(t<this.nextArrow||dist>20))break
         if(!ours)this.nextArrow=t+.3
         voice.level=ours?2:1
         if(ours)this.score.duck(a,.88,.12)
         voice.play('release',w*.47,pan,this.r.range(.93,1.1))
         voice.play('string',w*.177,pan,this.r.range(.92,1.132))
         voice.wash(3850,980,.29,w*.157,.019,pan,2.47)
         break
       }
       case 'shaft':{
         // Keep a quiet, centred tactile component downrange. The sound
         // at the contact itself remains panned and distance attenuated.
         voice.level=2
         const tone=this.r.range(.893,1.092),level=.23+.7*w
         const target=f.surface==='flesh'?'pierce':f.surface==='shield'?'catch':
           f.surface==='timber'?'woodStep':f.surface==='earth'?'mud':'skip'
         voice.play(target,level*(target==='mud'?.37:.63),pan,tone)
         if(target==='catch')voice.play('parry',level*.208,pan,.93*tone,.018)
         if(target==='pierce')voice.play('bind',.128+.063*w,0,1.46*tone,.01)
         this.score.duck(a,.84,.14)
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
         }else if(f.kind==='chime'&&(f.power===.32||f.t===b.rankAt)){
           // The score itself marks a lost order and a new rank.
         }else if(w>.08){
           // Plain notice, or the brighter four notes of a hero or a deed.
           const notes=f.power>1?[587.33,880,1174.66,1760]:[293.66,440,587.33]
           notes.forEach((n,i)=>voice.tone(n,n*1.002,f.power>1?1.1:1.3,.08*w/(1+.4*(i>2?1:0)),.075*i,pan,'sine',.02))
         }
         break
       }
       case 'blast':{
         voice.level=4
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
       case 'thunder':voice.wash(176,47,3.4,.4,.78,pan,1);voice.tone(68,26,2.8,.13,.85,.0,'sine',.27);break
       case 'horn':voice.level=4
         if(f.skill==='gorv'){
           // Gorvath's own horn: cracked, low and short, and the host answers.
           voice.play('warhorn',.36,pan*.4,.79,0,1.15);voice.play('warhorn',.17,pan*.4,1.19,.05,.8)
           voice.play('cry',.12,-.4,.5,.85);voice.play('answer',.13,.45,.7,1.05)
           this.thump(.4,.02,pan*.4,92);this.score.duck(a,DIP,.7);break
         }
         voice.play('warhorn',.34*f.power,pan*.32,1,0,3.1)
         voice.play('ranks',.1,-.38,.83,1.42);break
       case 'start':voice.play('ranks',.1,0,.9);break
       case 'roar':
         if(dist<26)voice.level=3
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
