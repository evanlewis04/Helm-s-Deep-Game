import test from 'node:test'
import assert from 'node:assert/strict'
import {rate,synth,voiceKeys} from '../src/audio/bank'
import {existsSync,statSync,readdirSync} from 'node:fs'
import {ahead,barline,direct,follow,HUSH,quiet,read,RUIN_AT,type Moment} from '../src/audio/score'
import {suite,guard,type CueName} from '../src/audio/suite'
import {DIP,Ensemble} from '../src/audio/music'
import {loudness} from '../tools/audio/meter.mjs'
import {floorVoice} from '../src/audio/surface'
import {cuts} from '../src/audio/cuts'
import {road,roadY} from '../src/sim/roads'
import {hoofContacts,hoofStance,hoofStart} from '../src/hoof'
import {Battle} from '../src/sim/battle'
import {hurt} from '../src/sim/combat'
import {defaultMatch,phases} from '../src/sim/core'

test('impact instruments have a finite transient and decay without clip or loop clicks',()=>{
 const levels=new Map<string,number>()
 for(const key of voiceKeys){
   const data=synth(key)
   let square=0,peak=0,ring=0
   for(let i=0;i<data.length;i++){
     const v=data[i]
     square+=v*v;peak=Math.max(peak,Math.abs(v))
     if(i>.25*rate)ring+=v*v
   }
   assert.ok(Math.abs(data[0])<.00001&&Math.abs(data.at(-1)!)<.0003,key)
   assert.ok(square>1&&peak<.94&&peak>.82,key)
   levels.set(key,ring)
 }
 assert.ok(levels.get('parry')!>levels.get('bind')!*4)
 assert.deepEqual(synth('hoof'),synth('hoof'))
})
test('hoof contacts match the four support starts over a loop and separate at speed',()=>{
 for(const [speed,run,stride,steps] of [[.28,0,1.44,23],[1,1,4.9,11]]){
   const counts=[0,0,0,0]
   for(let j=0;j<steps;j++){
     const old=j/steps,now=(j+1)%steps/steps
     const mask=hoofContacts(old,now,speed)
     for(let k=0;k<4;k++)if(mask&1<<k){
       counts[k]++
       const phase=hoofStart(k,run,hoofStance(k,run,stride))
       assert.ok((now-phase+1)%1<1/steps+.001)
     }
   }
   assert.deepEqual(counts,[1,1,1,1])
 }
 assert.equal(hoofContacts(.17,.17,.99),0)
 assert.equal(hoofContacts(.12,.48,.01),0)
})
const cueNames=Object.keys(suite) as CueName[]
const moment=(m:Partial<Moment>={}):Moment=>({...quiet,scene:'play',...m})
const every=function*(){
 for(const side of ['ward','ash'] as const)for(const conquest of [false,true])for(const phase of phases)
   for(const held of [false,true])for(const running of [false,true])for(const charge of [false,true])
     for(const fuse of [-1,0,.3,2,20])for(const after of [0,1,3,12,40,1e4])for(const resolve of [0,20,60,100])
       for(const slipping of [0,1,2,5])yield moment({side,conquest,phase,held,running,charge,fuse,after,resolve,slipping,pressure:(slipping*.31)%1,closing:slipping===5})
}
test('the suite has a cue for every part of the night and fits its budget',()=>{
 assert.ok(cueNames.length>=18)
 let bytes=0
 for(const name of readdirSync('public/music'))bytes+=statSync('public/music/'+name).size
 assert.ok(bytes<15e6,(bytes/1e6).toFixed(2)+' MB')
 for(const [name,c] of Object.entries(suite)){
   assert.ok(c.files.length===1||c.files.length===2&&c.loop,name)
   for(const f of c.files)assert.ok(existsSync('public/music/'+f+'.ogg'),f)
   // A loop is a whole number of bars, or its bar lines drift from the second pass on.
   if(c.loop)assert.ok(Math.abs(c.seconds/c.bar-Math.round(c.seconds/c.bar))<.0002&&c.seconds>40,name)
 }
 assert.ok(guard>=.1)
})
test('any battle state gives a playable direction, and layers stay in range',()=>{
 for(const m of every()){
   const d=direct(m)
   if(d.cue===null){assert.equal(d.join,'cut');assert.deepEqual([d.low,d.full],[0,0]);continue}
   assert.ok(d.cue in suite)
   assert.ok(d.low>0&&d.low<=1&&d.full>=0&&d.full<=1)
   for(const next of ahead(m))assert.ok(next&&next in suite)
   // Two decoded cues besides the one playing is the most memory it may ask for.
   assert.ok(ahead(m).length<=2)
 }
})
test('the music changes through the night, and each army hears its own',()=>{
 const night=(side:'ward'|'ash',conquest:boolean)=>[
   moment({side,conquest}),moment({side,conquest,phase:'wall'}),moment({side,conquest,phase:'fuse',running:true}),
   moment({side,conquest,phase:'breach',after:5}),moment({side,conquest,phase:'breach',after:60}),
   moment({side,conquest,phase:'retreat'}),moment({side,conquest,phase:'sortie',resolve:60}),moment({side,conquest,phase:'dawn',resolve:40})].map(m=>direct(m).cue)
 assert.deepEqual(night('ward',false),['watch','shields','lantern','ruin','gap','hornburg','door','dawn'])
 assert.deepEqual(night('ash',false),['watch','iron','lantern','ruin','gap','hunt','door','dawn'])
 // Isengard's own night ends dark. Rohan's ends in the sun unless the keep is falling.
 assert.deepEqual(night('ash',true).slice(-2),['last','last'])
 assert.deepEqual(night('ward',true).slice(-2),['door','dawn'])
 assert.equal(direct(moment({conquest:true,phase:'dawn',resolve:10})).cue,'last')
 assert.equal(direct(moment({conquest:false,phase:'dawn',resolve:10})).cue,'dawn')
 // Before the bearer runs, the wall is still the wall.
 assert.equal(direct(moment({phase:'fuse'})).cue,'shields')
})
test('two orders lost in a row let the enemy tune in, one win sends it out',()=>{
 for(const [side,mine,theirs] of [['ward','shields','iron'],['ash','iron','shields']] as const){
   assert.equal(direct(moment({side,phase:'wall',slipping:1})).cue,mine)
   assert.deepEqual(ahead(moment({side,phase:'wall',slipping:1})),[theirs])
   assert.equal(direct(moment({side,phase:'wall',slipping:2})).cue,theirs)
 }
})
test('fighting pressure moves the full layer and never silences the calm one',()=>{
 for(const phase of ['wall','fuse','breach','retreat','sortie','dawn'] as const){
   const calm=direct(moment({phase,running:true})),hot=direct(moment({phase,running:true,pressure:1}))
   assert.ok(hot.full>calm.full+.1&&hot.full>.7,phase)
   assert.ok(hot.low>.7&&calm.low>hot.low,phase)
   assert.ok(calm.full>=.3,phase+' never turns small')
 }
 assert.ok(direct(moment({phase:'sortie',charge:true})).full>direct(moment({phase:'sortie'})).full+.4)
})
test('the blast silences everything unless the wall was held, then one voice returns',()=>{
 assert.equal(direct(moment({phase:'fuse',running:true,fuse:HUSH*.9})).cue,null)
 assert.equal(direct(moment({phase:'fuse',running:true,fuse:HUSH*.9,held:true})).cue,'lantern')
 assert.equal(direct(moment({phase:'breach',after:RUIN_AT*.9})).cue,null)
 assert.equal(direct(moment({phase:'breach',after:.5,held:true})).cue,'gap')
 assert.equal(direct(moment({phase:'breach',after:RUIN_AT+.1})).cue,'ruin')
 assert.equal(follow.ruin,'gap')
 // Both cues that follow the blast are asked for while the fuse still burns.
 assert.deepEqual(ahead(moment({phase:'fuse',running:true})),['ruin','gap'])
})
test('title, pause and result have music of their own',()=>{
 assert.equal(direct(quiet).cue,'title')
 assert.equal(direct(moment({scene:'pause',phase:'wall'})).cue,'shields')
 assert.equal(direct(moment({scene:'result',win:true,phase:'dawn'})).cue,'triumph')
 assert.equal(direct(moment({scene:'result',win:true,side:'ash',phase:'dawn'})).cue,'conquered')
 assert.equal(direct(moment({scene:'result',win:false,phase:'dawn'})).cue,'fallen')
 for(const k of ['triumph','conquered','fallen'] as const){assert.equal(follow[k],'title');assert.equal(suite[k].loop,false)}
})
test('cues meet on a bar line with time left to schedule it',()=>{
 for(const cue of cueNames)for(let i=0;i<200;i++){
   const start=3.7,now=start+i*.317,at=barline(now,start,cue),bars=(at-start)/suite[cue].bar
   assert.ok(at-now>=.139&&at-now<=suite[cue].bar+.141,cue)
   assert.ok(Math.abs(bars-Math.round(bars))<1e-6,cue)
 }
})
test('the mixer reads a live battle: pressure, lost orders and the last stand',()=>{
 const b=new Battle(defaultMatch,'wall')
 for(let i=0;i<300;i++)b.step({right:0,forward:0,yaw:0,pitch:.2,attack:false,block:false,sprint:false,use:false,evade:false,ability:false,secondary:false,mount:false,bow:false})
 const m=read(b)
 assert.equal(m.phase,'wall');assert.equal(m.win,null)
 assert.ok(m.pressure>=0&&m.pressure<=1&&m.after>90)
 const row=(winner:'ward'|'ash')=>b.d.ledger.push({phase:'wall',time:1,name:'x',winner,present:0,assisted:false})
 row('ward');row('ash');row('ash')
 assert.equal(read(b).slipping,2)
 row('ward');assert.equal(read(b).slipping,0)
 const far=read(b).pressure
 for(let i=0;i<6;i++)b.create('raider',b.player.x+1.5,b.player.z+i*.4).y=b.player.y
 assert.ok(read(b).pressure>far+.08)
})
test('a blow dips the score by no more than 2 dB, and the meter reads true',()=>{
 assert.ok(20*Math.log10(DIP)>=-2)
 // BS.1770: a 997 Hz sine at -20 dBFS in both channels reads -20 LUFS.
 const n=48000*5,x=Float32Array.from({length:n},(_,i)=>.1*Math.sin(i*2*Math.PI*997/48000))
 assert.ok(Math.abs(loudness(x,x,48000).integrated+20)<.2)
})
/** Just enough Web Audio to watch what the player schedules. */
function studio(missing:string[]=[]){
 const started:{file:string;at:number;offset:number;stopped?:number}[]=[]
 const param=(value:number)=>({value,cancelScheduledValues(){},setValueAtTime(v:number){this.value=v},setTargetAtTime(v:number){this.value=v},linearRampToValueAtTime(v:number){this.value=v}})
 const a={currentTime:0,
   createGain:()=>({gain:param(1),connect(){},disconnect(){},context:a}),
   createBufferSource:()=>{
     const log={file:'',at:0,offset:0} as (typeof started)[number]
     return {buffer:null as null|{file:string},playbackRate:param(1),connect(){},disconnect(){},
       start(at:number,offset=0){Object.assign(log,{file:this.buffer!.file,at,offset});started.push(log)},stop(at?:number){log.stopped=at??a.currentTime}}
   },
   decodeAudioData:async(b:{file:string})=>({file:b.file,duration:10})}
 const real=globalThis.fetch
 globalThis.fetch=(async(url:string)=>{
   const file=url.replace('/music/','').replace('.ogg','')
   return {ok:!missing.includes(file),arrayBuffer:async()=>({file})}
 }) as unknown as typeof fetch
 return {a,started,done(){globalThis.fetch=real}}
}
const settle=()=>new Promise(r=>setImmediate(r))
test('cues hand over on the bar, layers share a start, and old cues are dropped',async()=>{
 const {a,started,done}=studio(),e=new Ensemble(),out={connect(){}} as unknown as AudioNode,ctx=a as unknown as AudioContext
 const run=async(m:Partial<Moment>,seconds:number)=>{for(let t=0;t<seconds;t+=.1){a.currentTime+=.1;e.update(ctx,out,moment(m));await settle()}}
 try{
   await e.prepare(ctx);assert.ok(e.ready)
   await run({},3);assert.equal(e.cue,'watch')
   await run({phase:'wall'},5);assert.equal(e.cue,'shields')
   const watch=started.find(s=>s.file==='watch')!,low=started.find(s=>s.file==='shields.low')!,full=started.find(s=>s.file==='shields.full')!
   assert.equal(low.at,full.at);assert.equal(low.offset,guard)
   const bars=(low.at-watch.at)/suite.watch.bar
   assert.ok(Math.abs(bars-Math.round(bars))<1e-6)
   assert.ok(!e.held.includes('title')&&!e.held.includes('watch')&&e.held.includes('lantern'),'keeps only what plays and what is next')
   // The drum blow of the join is 1.5 s into its file and must land on the bar.
   const turn=started.find(s=>s.file==='turn')!
   assert.ok(Math.abs(turn.at-turn.offset+1.5-low.at)<1e-6)
   await run({phase:'fuse',running:true},4);assert.equal(e.cue,'lantern')
   await run({phase:'fuse',running:true,fuse:.3},.2);assert.equal(e.cue,null)
   for(const s of started)assert.ok(s.file.startsWith('watch')||s.stopped!==undefined&&s.stopped<a.currentTime+1||['title','turn'].includes(s.file),s.file+' still sounds')
   await run({phase:'breach',after:5},17);assert.equal(e.cue,'ruin')
   const ruin=started.find(s=>s.file==='ruin')!
   await run({phase:'breach',after:21},2);assert.equal(started.find(s=>s.file==='gap.low')!.at,ruin.at+suite.ruin.seconds)
 }finally{done()}
})
test('a missing cue leaves the last one playing and never throws',async()=>{
 const {a,done}=studio(['iron.full','ruin']),e=new Ensemble(),out={connect(){}} as unknown as AudioNode,ctx=a as unknown as AudioContext,warn=console.warn
 console.warn=()=>{}
 try{
   await e.prepare(ctx)
   for(const m of [{phase:'wall'},{phase:'wall',slipping:3}] as Partial<Moment>[])for(let i=0;i<60;i++){a.currentTime+=.1;e.update(ctx,out,moment(m));await settle()}
   assert.equal(e.cue,'shields')
   assert.equal(e.sting(ctx,'won'),true)
   assert.equal(e.sting(ctx,'lost'),false,'calls do not pile up')
   e.reset();e.update(ctx,out,moment({phase:'breach',after:4}))
 }finally{done();console.warn=warn}
})
test('footsteps follow the bent road, gate timbers, breach and valley',()=>{
 for(let z=4;z<37;z+=.24){
   assert.equal(floorVoice({...road(z,1.5),y:roadY(z)}),'stoneStep')
   assert.equal(floorVoice({x:26,y:0,z}),'mud')
 }
 for(const x of [-23.64,-27])assert.equal(floorVoice({x,y:8,z:0}),'woodStep')
 assert.equal(floorVoice({x:13,y:8,z:0}),'stoneStep')
 assert.equal(floorVoice({x:13,y:0,z:0}),'mud')
})
test('the foley sheet leaves a guard between all one-shots',()=>{
 let end=0
 for(const [offset,duration] of Object.values(cuts)){
   assert.ok(offset-end>.04);end=offset+duration
 }
 assert.ok(cuts.boom[1]>3&&cuts.rockfall[1]>cuts.boom[1])
})
test('a close riposte, ordinary shield catch and long-range arrow carry distinct feedback',()=>{
 const b=new Battle(defaultMatch,'breach')
 const p=b.player
 b.units.length=1
 p.place(1,0,-15,0)
 const foe=b.create('raider',1,-13.1)
 for(const [hold,far,expected] of [[.15,0,1],[.4,0,.6],[.13,1,.6]]){
   p.guard=hold;p.shield=0;foe.shield=0
   foe.place(1,0,far?14:-13.1,Math.PI)
   hurt(b,p,foe,32,0)
   const last=b.effects.at(-1)!
   assert.deepEqual([last.kind,last.source,last.target,last.power],['parry',foe.id,p.id,expected])
 }
})
