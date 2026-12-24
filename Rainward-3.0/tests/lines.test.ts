import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {part,silence,Speech,type Talker} from '../src/audio/speech'
import {answers,mourned,rank,type Moment} from '../src/sim/answers'
import {Battle} from '../src/sim/battle'
import {defaultMatch,defaults,hero,kits,neutral,phases,type Match,type Role,type Side,type Voice} from '../src/sim/core'
import {chatter,retell,retold,succession} from '../src/sim/lines'
import {lieutenants} from '../src/sim/night'
import {Replay} from '../src/sim/replay'
import {loot} from '../src/sim/saga'

const eve=(x:Partial<Match>={}):Match=>({...defaultMatch,length:'short',density:.3,saga:true,...x} as Match)
const night=(side:Side,seed=9,x:Partial<Match>={})=>eve({side,mode:side==='ash'?'conquest':'stand',seed,...x})
const moments=Object.keys(answers) as Moment[],sides=['ward','ash'] as const
const rare:Moment[]=['door','duel','gate','away','kept']
/** Let time pass with nothing going on. */
const wait=(b:Battle,seconds:number,each=()=>{})=>{for(let i=0;i<seconds*30;i++){b.player.hp=b.player.max;b.step(neutral());each()}}
/** Skip ahead, as if nothing had happened for a while. */
const skip=(b:Battle,seconds:number)=>{b.tick+=seconds*30;b.step(neutral())}
/** A quiet battle in which the herald alone may speak, and only when asked. */
function still(side:Side,seed=9){
 const b=new Battle(night(side,seed),'wall');b.stress=true
 ;(b.herald as unknown as {watch():void}).watch=()=>{};b.d.hush(1e9)
 b.d.list.length=1;b.d.barred=true;wait(b,8);b.d.elapsedOrder=0
 return b
}

test('every moment has enough to say, in short words that fit the caption',()=>{
 for(const kind of moments)for(const side of sides){
  const list=answers[kind][side]
  if(kind==='gone'&&side==='ash'){assert.equal(list.length,0);continue}
  // Lines kept for one store or champion come on top of those anyone may hear.
  assert.ok(list.filter(l=>!l[2]).length>=(rare.includes(kind)||kind==='gone'?3:4),kind+' '+side)
  for(const [who,text,only] of list){
   assert.ok(text.length<=76,text);assert.ok(/[.!?]$/.test(text)&&!text.includes('  ')&&!text.includes("'"),text)
   for(const word of text.match(/\{(.*?)\}/g)??[])assert.ok(['{name}','{he}','{He}','{him}','{his}'].includes(word),text)
   const role=kits[who as Role]
   assert.ok(role?role.side===side:who!=='ione'||side==='ward',text+' from '+who)
   if(only)assert.ok(only in loot||kits[only as Role]?.side===side,text)
  }
 }
 const all=moments.flatMap(k=>sides.flatMap(s=>answers[k][s].map(l=>l[1])))
 all.push(...phases.flatMap(p=>sides.flatMap(s=>chatter[p][s].map(l=>l[1]))),...Object.values(retold).flat(),...Object.keys(retold),...Object.values(mourned).flat(2))
 assert.equal(new Set(all).size,all.length,'a text is written twice')
 assert.deepEqual(new Set(Object.keys(rank)),new Set(moments))
})
test('whatever happens is answered by our own side, in words not used before that night',()=>{
 for(const side of sides){
  const b=still(side),theirs=Object.entries(kits).filter(([r,k])=>k.side!==side&&hero(r as Role)).map(([,k])=>k.name)
  const foe=b.units.find(u=>u.side!==side&&u.namedPost)!,own=b.units.find(u=>u.side===side&&u.namedPost)!
  const heard=new Set<string>()
  for(const kind of moments){
   if(!answers[kind][side].length)continue
   for(let i=0;i<3;i++){
    b.d.elapsedOrder=0;b.d.ward=b.d.ash=0
    b.herald.react(kind,kind==='kept'?own:kind==='champion'?b.player:foe)
    const was=b.voice;wait(b,.2);const v=b.voice!
    assert.notEqual(v,was,kind+' '+side);assert.equal(b.herald.about,kind)
    assert.ok(!heard.has(v.text),v.text);heard.add(v.text)
    assert.ok(!theirs.includes(v.title)&&!lieutenants[side==='ward'?'ash':'ward'].includes(v.title),v.title+' speaks to '+side)
    assert.ok(!/[{}]|undefined/.test(v.text),v.text)
    if(kind==='kept')assert.notEqual(v.title,b.nameOf(own),'he speaks of himself')
    skip(b,30)
   }
  }
 }
})
test('an answer waits its turn, goes stale, and gives way to a greater one',()=>{
 const b=still('ward'),h=b.herald
 b.say('Lookout','Story.',3);h.react('gate')
 wait(b,3.9);assert.equal(b.voice!.text,'Story.');wait(b,.8)
 // Said after a breath, since four seconds had not yet gone by.
 assert.equal(h.said,null,'too late to be worth saying')
 b.say('Lookout','Story.',2);const end=b.voice!.until;h.react('met',b.units.find(u=>u.namedPost==='vark')!);h.react('gate');h.react('streak')
 wait(b,4);assert.equal(h.about,'gate');assert.ok(h.said!.time>=end+1.5-1e-6)
 const first=h.said!;h.react('won');wait(b,4.5);assert.equal(h.said,first,'too soon after the last')
 skip(b,4);h.react('troll');wait(b,3.9);const next=h.said as Voice|null;assert.notEqual(next,first);assert.ok(next!.time-first.time>=12)
 skip(b,10);h.react('won');wait(b,1);assert.equal(h.said,next,'a small matter can wait');skip(b,14);h.react('won');wait(b,1);assert.equal(h.about,'won')
})
test('nobody answers under a lit fuse, in a scene, once the keep falls, or outside a saga',()=>{
 const quiet=(set:(b:Battle)=>void)=>{
  const b=still('ward');set(b);b.herald.react('gate')
  for(let i=0;i<60;i++)b.herald.update()
  return b.herald.said===null
 }
 assert.ok(!quiet(()=>{}))
 assert.ok(quiet(b=>{b.d.phase='fuse';b.d.index=9;b.d.launchTime=1;b.d.ignition=b.time+5}))
 assert.ok(quiet(b=>{b.scene={kind:'wall',x:0,z:0,since:b.time,until:b.time+5,winner:'ash'}}))
 assert.ok(quiet(b=>{b.d.fallAt=b.time+5}))
 assert.ok(quiet(b=>{b.d.ash=.97}))
 const bare=new Battle(eve({saga:false}),'wall');bare.herald.react('gate');wait(bare,8);assert.equal(bare.herald.said,null)
})
test('it notices a fall, a return, a run of kills, orders, stores, the gate, a champion and a bout',()=>{
 const said:Moment[]=[],b=new Battle(night('ward'),'wall')
 b.herald.react=((k:Moment)=>{said.push(k)}) as typeof b.herald.react
 const see=(kind:Moment,make:()=>void,time=.3)=>{said.length=0;make();wait(b,time);assert.ok(said.includes(kind),kind+' missed, heard '+said)}
 wait(b,1)
 see('gate',()=>{b.d.gateHP=30})
 see('streak',()=>{b.kills+=20})
 see('gone',()=>{const s=b.spoils[0];s.state='done';s.by='ash'})
 see('store',()=>{const s=b.spoils[1];s.state='done';s.by='ward'})
 see('champion',()=>{b.renown=b.heroCost;assert.ok(b.select('serin'))})
 see('won',()=>{for(let i=0;i<3;i++)b.d.mark('ward','x')})
 see('lost',()=>{for(let i=0;i<3;i++)b.d.mark('ash','x')})
 see('met',()=>{b.duel={foe:b.units.find(u=>u.namedPost==='vark')!,since:b.time,near:b.time}},.2)
 const kill=()=>{b.player.shield=b.player.evade=0;b.player.hp=1;b.hit(b.player,b.units.find(u=>u.side==='ash')!,9999,0,false,true);assert.ok(!b.player.alive)}
 const lie=(s:number)=>{for(let i=0;i<s*30;i++)b.step(neutral())}
 said.length=0;kill();lie(6);assert.ok(said.includes('fall')&&!said.includes('back'))
 said.length=0;kill();lie(6);assert.ok(said.includes('back')&&!said.includes('fall'))
 const troll=b.units.find(u=>u.look==='troll')!
 b.place(troll,b.player.x+4,b.player.z)
 see('troll',()=>{troll.shield=0;b.hit(troll,b.player,1e5,0,false)},.1)
})
test('a captain beaten and a captain lost are both spoken of, and the loss does not wait',()=>{
 for(const side of sides){
  const b=new Battle(night(side),'breach');wait(b,1)
  const foe=b.units.find(u=>u.side!==side&&u.namedPost&&u.alive)!,own=b.units.find(u=>u.side===side&&u.namedPost&&u.alive)!
  const kinds:Moment[]=[],react=b.herald.react.bind(b.herald)
  b.herald.react=(k,...rest)=>{kinds.push(k);react(k,...rest)}
  foe.shield=0;b.hit(foe,b.player,1e5,0,false);assert.ok(kinds.includes('beaten'))
  const name=b.nameOf(own);b.lose(own);assert.ok(b.voice!.text.includes(name));assert.equal(b.voice!.time,b.time)
 }
})
test('a night plays out the same whether or not anyone answers',()=>{
 for(const side of sides){
  const run=(mute:boolean)=>{
   const b=new Battle(night(side,21),'breach'),r=new Replay('match'),log:unknown[]=[];let spoken=0
   if(mute)b.herald.update=()=>{}
   for(let i=0;i<30*45&&!b.d.result;i++){
    const was=b.herald.said;b.step(r.command(b));if(b.herald.said!==was)spoken++
    if(i%30===0)log.push([b.kills,b.deaths,b.renown,b.d.resolve,b.d.ledger.length,b.rng.seed,...b.units.map(u=>u.x*3+u.z*5+u.hp)])
   }
   return {log,ledger:b.d.ledger,spoken}
  }
  const a=run(false),c=run(true)
  assert.ok(a.spoken>0);assert.equal(c.spoken,0);assert.deepEqual(a.log,c.log);assert.deepEqual(a.ledger,c.ledger)
 }
})
test('the lines heard every night are told in three ways, and the story still knows them',()=>{
 const code=['director','battle'].map(f=>readFileSync(new URL('../src/sim/'+f+'.ts',import.meta.url),'utf8')).join('')
 for(const [text,more] of Object.entries(retold)){
  assert.ok(code.includes("'"+text+"'"),'no longer said: '+text);assert.equal(more.length,2)
  assert.equal(new Set(Array.from({length:40},(_,i)=>retell(text,i*7919+1))).size,3)
  assert.equal(retell(text,77),retell(text,77))
 }
 assert.equal(retell('Something else.',5),'Something else.')
})

/** The browser's reader, without the sound. */
function reader(list:[name:string,lang:string,local:boolean][]){
 const said:any[]=[]
 const s={speaking:false,pending:false,cancelled:0,said,getVoices:()=>list.map(([name,lang,localService])=>({name,lang,localService,default:false,voiceURI:name})),
  speak(u:any){said.push(u);s.speaking=true},cancel(){s.cancelled++;const u=said.at(-1);if(s.speaking){s.speaking=false;u?.onerror?.({error:'interrupted'})}}}
 ;(globalThis as any).SpeechSynthesisUtterance=class{constructor(public text:string){}}
 return s as typeof s&Talker
}
const windows:[string,string,boolean][]=[['Google US English','en-US',false],['Microsoft David - English (United States)','en-US',true],['Microsoft Zira - English (United States)','en-US',true],['Microsoft Mark - English (United States)','en-US',true],['Microsoft Hedda - German','de-DE',true]]
test('only voices on this computer read, and the options page says when there are none',()=>{
 assert.equal(silence(reader(windows)),'')
 assert.equal(silence(reader([['Google US English','en-US',false]])),'This computer has no voice installed')
 assert.equal(silence(reader([['Microsoft Hedda - German','de-DE',true]])),'No English voice on this computer')
 assert.equal(silence(undefined),'This computer has no voice installed')
 const s=reader([['Google US English','en-US',false],['Unknown','en-GB',undefined as never]]),speech=new Speech(()=>{},s),b=new Battle(night('ward'))
 speech.settings({...defaults,speech:true});speech.update(b);assert.equal(s.said.length,0);assert.equal(speech.speaking,false)
})
test('each speaker keeps a voice of his own, women sound like women and Isengard is lower and slower',()=>{
 const all=reader(windows).getVoices().filter(v=>v.localService),who:Record<Side,string[]>={ward:['Caelan','Durn Brassbound','Liswen','Hornburg guard','Captain Ione','Lookout','Ysra','Hildred',...lieutenants.ward],ash:['Grâsh Blacktusk','Gorvath Ironhide','Rusk Reedeye','Uruk sergeant','Ladder crew','Rear guard','Uruk pikeman',...lieutenants.ash]}
 for(const list of [all,all.slice(0,1),all.slice(1,2)]){
  const parts=sides.map(s=>who[s].map(w=>part(w,s,list)!)),keys=parts.flat().map(p=>p.voice.name+p.pitch.toFixed(3)+p.rate.toFixed(3))
  assert.equal(new Set(keys).size,keys.length,'two speakers sound alike')
  const men=who.ward.map((w,i)=>[w,parts[0][i]] as const).filter(([w])=>!['Liswen','Captain Ione','Ysra','Hildred','Edlin Barrow'].includes(w)).map(([,p])=>p)
  assert.ok(Math.max(...parts[1].map(p=>p.pitch))<Math.min(...men.map(p=>p.pitch))+.1)
  assert.ok(Math.max(...parts[1].map(p=>p.rate))<Math.min(...parts[0].map(p=>p.rate)))
  assert.deepEqual(part('Liswen','ward',list),part('Liswen','ward',list))
 }
 assert.match(part('Liswen','ward',all)!.voice.name,/Zira/);assert.doesNotMatch(part('Caelan','ward',all)!.voice.name,/Zira/)
 assert.ok(part('Liswen','ward',all.slice(0,1))!.pitch>part('Caelan','ward',all.slice(0,1))!.pitch+.15)
 assert.equal(part('Caelan','ward',all.filter(v=>v.lang==='de-DE')),null)
})
test('it reads each caption once, stops when told, and follows the volume',()=>{
 const s=reader(windows),lean:boolean[]=[],speech=new Speech(x=>lean.push(x),s),b=new Battle(night('ward'))
 speech.settings(defaults);speech.update(b);assert.equal(s.said.length,0,'off until asked for')
 speech.settings({...defaults,speech:true});b.say('Caelan','One.',4)
 for(let i=0;i<5;i++)speech.update(b)
 assert.deepEqual(s.said.map(u=>u.text),['One.']);assert.equal(s.said[0].voice.localService,true);assert.ok(s.said[0].volume>.3&&s.said[0].volume<=defaults.volume);assert.deepEqual(lean,[true])
 b.say('Lookout','Two.',4);speech.update(b);assert.equal(s.cancelled,1);assert.equal(s.said.length,2);assert.ok(speech.speaking)
 s.speaking=false;s.said[1].onend();assert.ok(!speech.speaking);assert.equal(lean.at(-1),false);assert.equal(s.cancelled,1)
 b.say('Lookout','Three.',4);speech.update(b);speech.stop();assert.equal(s.cancelled,2);speech.update(b);assert.equal(s.said.length,3,'not read again after a pause')
 speech.settings({...defaults,speech:true,mute:true});b.say('Lookout','Four.',4);speech.update(b);assert.equal(s.said.length,3)
 speech.settings({...defaults,speech:true,volume:.5});const full=s.said[0].volume;b.say('Lookout','Five.',4);speech.update(b);assert.ok(s.said[3].volume<full)
 speech.settings({...defaults,speech:true,sfx:0});assert.ok(!speech.speaking,'silent effects silence it at once')
 // An engine that never reports the end.
 speech.settings({...defaults,speech:true});b.say('Lookout','Six.',1);speech.update(b);b.time+=9;speech.update(b);assert.ok(!speech.speaking)
})
test('a browser without a reader, or with a broken one, plays on',()=>{
 const b=new Battle(night('ash')),on={...defaults,speech:true}
 for(const s of [undefined,{getVoices(){throw Error('no')},speak(){},cancel(){}},{...reader(windows),speak(){throw Error('no')},cancel(){throw Error('no')}}]){
  const speech=new Speech(()=>{},s as unknown as Talker);speech.settings(on);b.say('Uruk sergeant','Up!',3)
  speech.update(b);speech.stop();assert.ok(!speech.speaking)
 }
})
