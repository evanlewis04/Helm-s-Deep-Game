import './ui/style.css'
import './ui/briefing.css'
import './ui/ascent.css'
import './ui/gear.css'
import './ui/saga.css'
import './ui/pages.css'
import './ui/stage.css'
import {portable} from './asset'
import {onSized,quit,sized} from './shell'
import {Battle,type Spawn} from './sim/battle'
import {Replay} from './sim/replay'
import {STEP,cap,phases,kits,assaultKits,infantry,soldier,type Assault,type Role,type Match,type Mode,type Side,type Phase,type Options,type Input} from './sim/core'
import {createView,nextHeight,type View} from './render/view'
import {Savour} from './render/savour'
import {Sound} from './sound'
import {Controls} from './input'
import {Armoury,roster} from './ui/armoury'
import {warnings} from './ui/threats'
import {Hud} from './ui/hud'
import {Panels,type Panel} from './ui/panels'
import {companyOf,focusTree,refusal,unspent,walkTree} from './ui/ascent'
import {bind,keys as bindings,label as keyLabel,load as loadKeys,names as actionNames,readKeys,reset as resetKeys,codeName,wording,type Action} from './bindings'
import {steer,type PadState} from './pad'
import {verdict,type Verdict} from './render/quality'
import * as waitingRoom from './ui/keep'
import {matchChoices,modeFor,nightfall,pardon,read,readBook,readMatch,readOptions,resettled,returned,seal,unseal,write} from './ui/saves'
import {readAnnals} from './ui/annals'
import {close,copyLine} from './ui/report'
import {focusGear,Turntable,walkGear,type GearState} from './ui/gear'
import {Stage,strike} from './ui/stage'
import {above,bring,champions,collect,entry,giveBack,learn,rankAt,trees,wardrobe,wear,type Book,type Champion} from './sim/ascent'
import {dailyMatch,today} from './sim/daily'
import {loadOf,omenOf,type Burden} from './sim/saga'
import {FrameMeter} from './perf'
const canvas=document.querySelector<HTMLCanvasElement>('#field')!
const load=document.getElementById('load')!,stage=document.getElementById('load-stage')!
const params=new URLSearchParams(location.search)
const local=portable||['127.0.0.1','localhost','[::1]'].includes(location.hostname)
const debug=local&&params.get('debug')==='1'
const auto=debug&&params.get('auto')==='1'
/** Whether battles are kept here. A debug page must not touch the player's own. */
const shelf=!debug||params.has('keep')
const meter=new FrameMeter()
const chosen=readOptions(read('Options'))
const opts:Options=chosen.opts
if(chosen.moved)write('Options',opts)
loadKeys(readKeys(read('Keys')))
let setup:Match={...readMatch(read('Match')),seed:nightfall()}
/** Champions' progress. The page owns it. A battle works on a copy, and
 * bank() brings the copy home. A blocked store still leaves this one. */
/** Champions whose upgrades came back with this version. Asked before the
 * book is written, and forgotten once the tree has been opened. */
let freed=returned(),moved=resettled()
let book:Book=readBook()
/** Past nights, and the seed of the one last taken from the journal to be fought again. */
let annals=readAnnals(read('Annals')),chosenNight=0
/** The player's own choices, put aside while a night from the journal is set up. */
let own:Match|null=null
/** Omens, deeds, raid sites and progress. Debug pages stay bare unless asked. */
const saga=!debug||params.get('saga')==='1'
/** Conquest is Isengard's and Last Stand is Rohan's, however a debug link or jump mixes them. */
function suit(m:Match){
 if(m.side==='ward'&&m.mode==='conquest')m.mode='chronicle'
 if(m.side==='ash'&&m.mode==='stand')m.mode='conquest'
 return m
}
function option<T extends string>(key:string,list:readonly T[],fallback:T){
 const v=params.get(key)
 return debug&&v&&list.includes(v as T)?v as T:fallback
}
if(debug){
 opts.preset=option('preset',['balanced','high','low'],opts.preset);opts.auto=params.get('preset')==='auto'
 opts.aa=option('aa',['off','fxaa','msaa'],opts.aa)
 // Comparisons need the same number of pixels every time.
 opts.steady=params.get('steady')==='on'
 opts.renderer=option('renderer',['auto','webgpu','webgl'],opts.renderer)
 setup={side:option('side',['ward','ash'],'ward'),mode:option('mode',['chronicle','free','conquest','stand'],'chronicle'),length:option('length',['slice','short','full'],'short'),seed:parseInt(params.get('seed')||'137')||137,density:cap(Number(params.get('density'))||1,.5,1.8)}
 setup.challenge=option('challenge',['story','soldier','warlord'] as const,'soldier')
 if(setup.side==='ash'||auto)setup.assault=option('assault',['raider','pikeman','climber'] as const,'raider')
}
if(portable)opts.renderer='webgl'
const initial=auto?option('phase',phases,'rain'):'rain'
if(auto&&setup.length==='slice'&&phases.indexOf(initial)>3)setup.length='short'
const replayMode=option('replay',['match','stress','film','none'],'none')
const look=auto?option('role',[...new Set([...Object.keys(kits),...Object.keys(assaultKits)])] as (Role|Assault)[],soldier(setup.side)):soldier(setup.side)
if(infantry(look)&&look!=='raider')setup.assault=look
const avatar=infantry(look)?'raider':look
if(auto)setup.side=kits[avatar].side
suit(setup)
const hud=new Hud(document.getElementById('hud')!)
const panels=new Panels(document.getElementById('menu')!,debug)
const sound=new Sound()
let panel:Panel='title',back:Panel='title'
let replay=auto&&replayMode!=='none'?new Replay(replayMode):null
// A graphics reload in the middle of a battle comes back to the same night.
// Better still, to the same moment of it, if the browser kept the battle.
let resumed:Match|null=null,held:waitingRoom.Kept|null=null
try{
 const word=sessionStorage.getItem('rainward3Resume')
 if(word==='saved'&&shelf)held=waitingRoom.fetch()
 const night=unseal(word)
 sessionStorage.removeItem('rainward3Resume')
 if(night&&!debug){resumed=night.match;if(night.chosen)chosenNight=resumed.seed}
}catch{}
/** Nights that have paid for a deed since the page was opened, finished or not. */
const paid=new Set<number>(resumed?.again?[resumed.seed]:[])
/** Fought before, so that its deeds and its omen pay nothing more. */
const known=(m:Match)=>!debug&&(paid.has(m.seed)||m.seed===chosenNight||annals.nights.some(n=>n.match.seed===m.seed)||!!m.daily&&(annals.paid===m.daily||annals.days.some(d=>d.date===m.daily)))
/** Debug pages and replays show no scenes unless a page asks for them. */
const staging=()=>opts.scenes&&(!debug||params.get('scenes')==='1')&&!replay
const savour=new Savour()
/** The key that closed a scene is still down when the result page opens. It
 * must not press the button that has the focus there. */
function swallow(code:string){
 const stop=(e:KeyboardEvent)=>{
   if(e.code!==code||e.type==='keydown'&&!e.repeat)return
   e.preventDefault()
   if(e.type==='keyup')for(const t of ['keydown','keyup'] as const)document.removeEventListener(t,stop,true)
 }
 for(const t of ['keydown','keyup'] as const)document.addEventListener(t,stop,true)
}
/** A battle of the day keeps the book it was lent. Every other one gets the player's own. */
const dress=(m:Match):Match=>saga?{...m,saga:true,omen:omenOf(m.seed),book:m.daily?m.book:book,again:known(m),scenes:staging()}:{...m}
let b=held?held.battle:resumed?new Battle(dress(resumed)):new Battle(auto?dress(setup):{...setup},initial,avatar)
/** A battle is being fought and its book is the newest one. */
let live=auto||!!resumed||!!held,ranked=-10
/** The night already written down, and the champions as they were when it began. */
let noted:Battle|null=null,began=held?.began??structuredClone(book)
if(held)chosenNight=held.chosen
/** The battle's book when it was last brought home. */
let banked=structuredClone(b.book)
let treeFrom:Panel='title',treeWho:Champion='vark',treeList:Champion[]|undefined
let view:View,ready=false,acc=0,frames=0,last=0,hold=false,rendered=0,hudTick=0
/** The rules last chosen for each side. */
const rulesFor:Partial<Record<Side,Mode>>={[setup.side]:setup.mode}
let seedPhase:Phase=held?.start.phase??initial,seedRole:Role=held?.start.role??(resumed?soldier(resumed.side):avatar),seedSpawn:Spawn=held?.start.spawn??'order',lastPhase='',devRun=auto
let armoury:Armoury|undefined
/** The other face of the upgrade page, and the champion who stands beside it. */
let gearing=false,trying:GearState['trying'],figure:Stage|undefined
const table=new Turntable(panels.root)
/** Long weapons need the lens further back, or him lower in the picture. */
const framing:Partial<Record<Champion,{size:number;lift:number;far?:number}>>={rider:{size:1.45,lift:.2,far:1.5},vela:{size:1.6,lift:.48},vark:{size:1.6,lift:.44},tor:{size:1.46,lift:.38}}
const posing=()=>ready&&panel==='tree'&&gearing&&!live
/** Dress the champions as tonight's battle says, or else as the page's book does. */
function outfit(){
 const own=saga?book:{}
 if(live)view.army.outfit(b.has('plain')?{}:b.book,own,b.m.side)
 else view.army.outfit(own)
}
/** After the viewer or the gear page showed another battle. */
function struck(){strike(view,b);outfit();last=performance.now();rendered=0}
let busy=false,uiOff=false,bootTime=0,primed=0,painted=0
b.stress=!!replay&&replay.kind==='stress'
function bank(){
 if(!live||!b.m.saga||replay)return
 if(b.deeds.some(d=>d.done)){
   paid.add(b.m.seed)
   // A daily battle is the same one after a reload, so this has to be kept.
   if(b.m.daily&&!debug&&annals.paid!==b.m.daily){recall();annals.paid=b.m.daily;write('Annals',annals)}
 }
 // Lent champions stay behind. Only what they earned comes home.
 if(b.lent)collect(book,b.owed)
 else{bring(book,b.book,banked);banked=structuredClone(b.book)}
 write('Book',book)
 store()
}
/** Put the battle away where it stands. What it has earned was just brought
 * home, so that going back to it can never pay twice. */
let stored=0
function store(){
 if(!live||replay||devRun||!shelf||b.d.result||!b.m.saga)return false
 stored=b.time
 return waitingRoom.keep(b,began,chosenNight,{phase:seedPhase,role:seedRole,spawn:seedSpawn})
}
/** Another tab may have finished a night since. */
function recall(){const now=read('Annals');if(now)annals=readAnnals(now)}
/** The night is decided. It is written down here, once, before anything about
 * its end is shown, so that nothing is lost if the page closes too soon. */
function conclude(){
 if(!b.d.result||noted===b)return
 noted=b;bank()
 if(live&&!replay&&shelf)waitingRoom.drop()
 const own=live&&b.m.saga&&!replay,journal=own&&!debug&&!b.d.result.preview
 if(journal)recall()
 panels.close=close(b,journal?annals:null,own?began:book,book)
 if(journal){write('Annals',annals);panels.entry=0}
}
/** Leaving a battle for good. What was learned on foot goes to a champion. */
function leave(){
 if(!live||replay)return
 b.glory.settle();bank();if(shelf)waitingRoom.drop()
}
/** Leaving a battle that can be gone on with. If the browser will not keep it, it is left for good. */
function putAway(){if(live&&!replay){bank();if(!waitingRoom.waiting()||waitingRoom.refused||b.d.result||!shelf)leave()}}
/** Another battle begins and the one that waited is over. It pays what it owed. */
function forsake(){
 if(!shelf)return
 const w=waitingRoom.waiting()?waitingRoom.fetch():null
 if(w){
   const before=structuredClone(w.battle.book)
   w.battle.glory.settle()
   if(w.battle.lent)collect(book,w.battle.owed)
   else bring(book,w.battle.book,before)
   write('Book',book)
 }
 waitingRoom.drop()
}
/** Upgrades and gear may have changed while a battle waited. All it had earned
 * was already in the player's book, so it can simply take that up again. */
function rejoin(n:Battle){
 if(n.lent)return
 for(const who of champions)if(book[who])n.book[who]=structuredClone(book[who])
 n.refit()
}
/** Back into the battle that waits, at the moment it was left. */
function carryOn(){
 const w=waitingRoom.fetch()
 if(!w){show('title');return}
 began=w.began;chosenNight=w.chosen;replay=null
 if(w.battle.deeds.some(d=>d.done))paid.add(w.battle.m.seed)
 w.battle.m.scenes=staging();if(!w.battle.m.scenes&&w.battle.scene)w.battle.stage.close()
 rejoin(w.battle);enter(w.battle,w.start,false,true)
 b.message('The battle goes on',2.2)
}
const ledger=()=>live?b.book:book
/** The pages that belong to the title: its music, its camera and its way back. */
const titled=(p:Panel)=>p==='title'||p==='burdens'||p==='daily'||p==='journal'
/** This night was asked for by name, so the end of it offers the same one again. */
const again=(m:Match)=>!!m.daily||m.seed===chosenNight
const keepMatch=()=>{if(!debug&&setup.seed!==chosenNight)write('Match',matchChoices(setup))}
/** Another night, under the player's own choices. */
function newNight(){
 if(own){setup=own;own=null;rulesFor[setup.side]=setup.mode}
 setup.seed=nightfall()
}
const host=()=>live||treeFrom==='result'?b.m.side:setup.side
/** Draw the tree, or the gear, from whichever book is current. */
function drawTree(note?:string,just?:string,kind?:string){
 const alone=live&&treeFrom!=='heroes'&&b.champion
 panels.tree={who:treeWho,list:alone?[treeWho]:treeList??companyOf(host()),book:ledger(),refund:!live,lent:live&&b.lent,
   bare:live?b.has('plain')?'tonight':'':setup.burdens?.includes('plain')?'in your next battle':'',note,just}
 panels.gear=gearing?{who:treeWho,list:panels.tree.list,book:ledger(),dyes:b.lent?book:ledger(),free:!live,note,trying,
   word:live&&b.has('plain')?'Under tonight’s burden each champion carries his first weapon.':live&&b.lent?'These weapons are lent for tonight. The colours are yours.':undefined}:undefined
 panels.draw('tree',b,setup,opts,treeFrom)
 if(gearing)focusGear(panels.root,kind,just)
 else focusTree(panels.root,just)
}
/** only: the champions to show, from either army. Otherwise the side's own. */
function openTree(from:Panel,only?:Champion[]){
 treeFrom=from;treeList=only;gearing=false;trying=undefined
 // The book is written too. In its old form it would bring the note back.
 if(freed.length||moved){freed=[];moved=false;pardon();write('Book',book)}
 const company=only??companyOf(host())
 treeWho=live&&from!=='heroes'&&b.champion?b.champion:company.includes(treeWho)?treeWho:company[0]
 const led=b.champion??b.heir
 if(!live&&from==='result'&&led)treeWho=led
 show('tree')
}
/** Pages that open over another and go back to it. */
const aside=(p:Panel)=>p==='options'||p==='help'||p==='debug'||p==='keys'
function show(to:Panel,lock=true){
 const from=panel
 controls.capturing=null;panels.waiting=undefined
 if(to!=='keys')panels.told=''
 if(aside(to)){
   if(panel==='result'||titled(panel))back=panel
   else if(!aside(panel))back='pause'
 }else if(to!=='title'&&titled(to))back='title'
 panel=to
 controls.setActive(to==='play'&&!replay,lock)
 hud.base.hidden=to!=='play'||uiOff
 if(to==='pause')bank()
 if(to==='result'){bank();live=false}
 panels.eve={saga,book:ledger(),unspent:unspent(ledger(),to==='result'?b.m.side:setup.side),freed,moved,
   // Someone who comes with seasoned champions has fought before the journal was kept.
   seasoned:annals.fought>0||champions.some(c=>rankAt(book[c]?.xp??0).rank>1),
   again:to==='result'?again(b.m):setup.seed===chosenNight,day:annals.days.find(d=>d.date===today())}
 panels.annals=annals
 panels.eve.waiting=to==='title'&&!live&&shelf?waitingRoom.waiting():null
 if(to==='daily')panels.day={date:today(),paid:known(dailyMatch(today()))}
 if(to==='tree')drawTree()
 else panels.draw(to,b,setup,opts,back)
 // The keyboard stays where it was: on the button that opened the page just left.
 if(to!=='play'&&to!=='tree')panels.root.querySelector<HTMLButtonElement>(`[data-act="${to==='keys'?'rebind':to==='help'&&from==='keys'?'keys':to==='help'||to==='options'?'back':from}"]`)?.focus({preventScroll:true})
 sound.settings(opts,to==='play')
 // Menus keep the music of the screen they were opened from.
 const root=to==='tree'?treeFrom:aside(to)?back:to
 if(to!=='play'&&titled(root))sound.scene('title')
 else sound.scene(to==='play'?'play':root==='result'?'result':'pause',b)
 if(to==='play'){last=performance.now();hudTick=0}
}
function start(match:Match,phase:Phase='rain',role:Role=soldier(match.side),spawn:Spawn='order',test=false,lock=true){
 if(live)leave()
 else forsake()
 began=structuredClone(book)
 enter(new Battle(dress(match),phase,role,spawn),{phase,role,spawn},test,lock)
}
/** Set the stage for a battle, whether it begins or goes on. */
function enter(next:Battle,from:waitingRoom.Start,test:boolean,lock:boolean){
 b=next;banked=structuredClone(b.book);live=true;ranked=b.rankAt;stored=b.time
 b.crowd.primeRoutes()
 seedPhase=from.phase;seedRole=from.role;seedSpawn=from.spawn;devRun=test
 b.stress=replay?.kind==='stress'
 acc=0;last=performance.now();hudTick=0;view.respawned=-1;view.camDist=4.11;savour.reset()
 // Whatever the title did not have time to make is made now, never in play.
 outfit();view.army.sew(true)
 dressStage()
 sound.init();sound.newMatch();if(b.tick>9)sound.join(b)
 meter.reset();show('play',lock)
}
/** Doors and gates stand as this battle has them. */
function dressStage(){
 view.fort.doorY=b.field.open||b.d.gateBroken?8:0
 view.fort.gear.grateY=b.d.barred?0:8
 view.light.lastThunder=-100
}
/** The same night again. A new one is drawn for Fight again. */
function restart(){
 if(replay)replay=new Replay(replay.kind)
 start(b.m,seedPhase,seedRole,seedSpawn,devRun,!replay)
}
function menu(){
 putAway();live=false;replay=null;devRun=false
 if(!debug)newNight()
 b=new Battle({...setup,density:1})
 // A new quality is built with the page. Between battles nobody minds.
 if(upgrade&&!debug){location.reload();return}
 view.respawned=-1;view.fort.doorY=0;view.fort.gear.grateY=8;view.light.lastThunder=-100;acc=0;view.sharpen();outfit()
 show('title')
}
/** The preset that automatic quality has settled on, not yet in use. */
let upgrade=false
function judged(v:Verdict){
 panels.coming=v.preset!==opts.preset?v.preset:undefined
 upgrade=write('Quality',v)&&v.preset!==opts.preset
}
function choose(role:Role){
 if(b.select(role))show('play')
}
const perk=(id:string)=>trees[treeWho].find(p=>p.id===id)?.name
/** Answer in the line under the tree without drawing it again. */
function remark(text:string){
 const say=panels.root.querySelector('.tree-foot p')
 if(say)say.textContent=text
}
/** Draw one of the title's pages again and stay on the same button. */
function redraw(act:string,val:string){
 const box='.nights',top=panels.root.querySelector(box)?.scrollTop??0
 panels.draw(panel,b,setup,opts,back)
 const list=panels.root.querySelector(box);if(list)list.scrollTop=top
 const el=panels.root.querySelector<HTMLButtonElement>(`button[data-act="${act}"][data-val="${val}"]`)
 el?.focus({preventScroll:true});if(list)el?.scrollIntoView({block:'nearest'})
}
function action(act:string,val:string){
 if(!ready)return
 const selection=['side','mode','length','assault','challenge'].includes(act)
 if(selection){
   Object.assign(setup,{[act]:val})
   if(act==='side'){setup.mode=modeFor(setup.side,rulesFor[setup.side]);panels.eve.unspent=unspent(book,setup.side)}
   rulesFor[setup.side]=setup.mode;keepMatch()
   panels.draw('title',b,setup,opts,'title')
   panels.root.querySelector<HTMLButtonElement>(`button[data-act="${act}"].on`)?.focus({preventScroll:true})
 }else if(act==='start'){
   replay=null;setup.density=1
   if(setup.side==='ward')delete setup.assault
   keepMatch()
   start({...setup},'rain',soldier(setup.side),'order',false)
 }else if(act==='night'){
   newNight();panels.eve.again=false;panels.eve.unspent=unspent(book,setup.side);panels.draw('title',b,setup,opts,'title')
   panels.root.querySelector<HTMLButtonElement>('[data-act="night"]')?.focus({preventScroll:true})
 }else if(act==='title')menu()
 else if(act==='carry-on')carryOn()
 else if(act==='keys')show('keys')
 else if(act==='rebind'){
   const [a,i]=val.split('-') as [Action,string],slot=+i
   panels.waiting=[a,slot];panels.draw('keys',b,setup,opts,back)
   const done=(told:string)=>{
     controls.capturing=null;panels.waiting=undefined;panels.told=told;panels.draw('keys',b,setup,opts,back)
     panels.root.querySelector<HTMLButtonElement>(`[data-act="rebind"][data-val="${val}"]`)?.focus({preventScroll:true})
   }
   controls.capturing=code=>{
     if(code==='Escape'){done('');return}
     const r=bind(a,slot,code)
     if(!r.done){
       panels.root.querySelector('.notice')!.textContent=r.from?actionNames[r.from]+' has no other key. Give it one first.':codeName(code)+' cannot be used. Press another key, or Esc to stop.'
       return
     }
     const kept=write('Keys',bindings)
     // The click that chose a mouse button is not a click on the page.
     if(code.startsWith('Mouse'))addEventListener('click',e=>{e.stopPropagation();e.preventDefault()},{capture:true,once:true,signal:AbortSignal.timeout(400)})
     done(actionNames[a]+': '+codeName(code)+'.'+(r.from?' '+actionNames[r.from]+' now has '+(bindings[r.from].map(codeName).join(' and '))+'.':'')+(kept?'':' This browser will forget it when the page closes.'))
   }
 }else if(act==='unbind'){resetKeys();write('Keys',bindings);panels.told='All keys are as they were at first.';panels.draw('keys',b,setup,opts,back)}
 else if(act==='swap'){
   setup.side=b.m.side==='ward'?'ash':'ward';setup.mode=modeFor(setup.side,rulesFor[setup.side])
   keepMatch();menu()
 }else if(act==='again'||act==='fresh'){
   const same=debug||act==='again'&&again(b.m)
   if(!same)newNight()
   if(replay)replay=new Replay(replay.kind)
   start({...b.m,seed:same?b.m.seed:setup.seed},seedPhase,seedRole,seedSpawn,devRun,!replay)
 }else if(act==='burdens'||act==='daily'||act==='journal'){
   if(act==='journal')panels.entry=0
   show(act);panels.root.querySelector<HTMLButtonElement>('[data-cell].on,[data-cell]')?.focus({preventScroll:true})
 }else if(act==='burden'||act==='unburden'){
   const now=new Set(act==='burden'?setup.burdens:[])
   if(act==='burden'&&!now.delete(val as Burden))now.add(val as Burden)
   setup.burdens=loadOf([...now]);if(!now.size)delete setup.burdens
   keepMatch();redraw('burden',act==='burden'?val:'heavy')
 }else if(act==='lent'){panels.day.who=val as Champion;redraw(act,val)}
 else if(act==='entry'){panels.entry=+val;redraw(act,val)}
 else if(act==='fight-day'){
   // Left open over midnight, the page shows the new battle before it starts one.
   if(panels.day.date!==today()){
     show('daily');panels.day.fresh=true;panels.draw('daily',b,setup,opts,back)
     panels.root.querySelector<HTMLButtonElement>('[data-act="fight-day"]')?.focus({preventScroll:true});return
   }
   replay=null;const m=dailyMatch(panels.day.date);start(m,'rain',soldier(m.side),'order',false)
 }else if(act==='relive'){
   const m=annals.nights[panels.entry]?.match;if(!m)return
   replay=null
   if(m.daily){const d=dailyMatch(m.daily);start(d,'rain',soldier(d.side),'order',false);return}
   // Back to the title with that night set up, so that it can be looked over first.
   own??={...setup};setup={...m};rulesFor[setup.side]=setup.mode;chosenNight=m.seed;show('title')
   panels.root.querySelector<HTMLButtonElement>('[data-act="start"]')?.focus({preventScroll:true})
 }else if(act==='scored'){
   const open=panels.root.querySelector('.report')!.classList.toggle('scored')
   panels.root.querySelector('[data-act="scored"]')!.setAttribute('aria-expanded',String(open))
 }else if(act==='copy'&&panels.close.line)void copyLine(panels.root,panels.close.line)
 else if(act==='amend')openTree('title',freed.length?freed:undefined)
 else if(act==='tree'&&panel!=='tree')openTree(panel)
 else if(act==='close-tree')show(treeFrom)
 else if(act==='champion'){
   treeWho=val as Champion;trying=undefined;drawTree()
   panels.root.querySelector<HTMLButtonElement>('.tab.on')?.focus({preventScroll:true})
 }else if(act==='learn'){
   const own=ledger(),shut=live&&(b.lent||b.has('plain'))
   const done=!shut&&(live&&b.champion===treeWho?b.learn(val):learn(treeWho,entry(own,treeWho),val))
   if(done){if(live)bank();else write('Book',book)}
   if(done)drawTree('Learned '+perk(val)+'.',val)
   else remark(refusal(panels.tree!,val))
 }else if(act==='giveback'&&!live){
   const r=entry(book,treeWho),over=above(treeWho,r,val)
   if(giveBack(treeWho,r,val)){write('Book',book);drawTree('Gave back '+perk(val)+'.',val);panels.root.querySelector('.just')?.classList.remove('just')}
   else if(over)remark('Give back '+over.name+' first.')
 }else if(act==='face'){
   gearing=val==='gear';trying=undefined;drawTree()
   panels.root.querySelector<HTMLButtonElement>('.faces .on')?.focus({preventScroll:true})
 }else if(act==='arm'||act==='dye'){
   const i=+val,thing=wardrobe[treeWho][act==='arm'?'arms':'dyes'][i]
   if(live){drawTree('Change gear between battles.',val,act);return}
   if(wear(entry(book,treeWho),act,i)){
     trying={...trying,[act]:undefined};write('Book',book)
     drawTree(thing.name+' chosen.',val,act)
   }else{trying={...trying,[act]:i};drawTree(thing.name+' opens at rank '+thing.rank+'. This is how it looks.',val,act)}
 }else if(act==='refund'&&!live){
   entry(book,treeWho).perks=[];write('Book',book)
   drawTree('All upgrades given back. Experience and rank are kept.')
 }
 else if(act==='resume')show('play')
 else if(act==='apply'){
   const choices=panels.config()
   if(choices.auto)choices.preset=verdict(read('Quality'),view.adapter).preset
   const {auto:wasAuto}=opts
   const reload=choices.preset!==opts.preset||choices.aa!==opts.aa||choices.renderer!==opts.renderer
   const {preset,aa,renderer}=opts
   Object.assign(opts,choices)
   // The page comes back from what was stored. Without that there is no reload.
   let stuck=!write('Options',opts)
   if(reload&&!stuck&&back==='pause'&&!debug){
     bank()
     try{sessionStorage.setItem('rainward3Resume',store()?'saved':seal({...b.m,again:known(b.m)},again(b.m)))}catch{stuck=true}
   }
   // It counts for the battle under way, too.
   if(live){b.m.scenes=!!b.m.saga&&staging();if(!b.m.scenes)b.stage.close()}
   if(!reload){view.resize();rendered=0}
   sized(opts.fullscreen)
   if(!opts.fullscreen&&document.fullscreenElement)document.exitFullscreen().catch(()=>{})
   if(reload&&stuck){
     Object.assign(opts,{preset,aa,renderer,auto:wasAuto});write('Options',opts);view.resize();rendered=0
     show('options')
     panels.root.querySelector('.notice')!.textContent='This browser is not keeping settings, so quality, edge smoothing and renderer cannot be changed.';return
   }
   if(reload){
     const url=new URL(location.href)
     for(const k of ['preset','aa','renderer'])url.searchParams.delete(k)
     location.assign(url.href);return
   }
   if(!opts.auto)view.judge=undefined
   else if(!view.judge){const v=verdict(read('Quality'),view.adapter);view.watchFor(v)}
   show(back)
 }else if(act==='back')show(back)
 else if(act==='quit')quit()
 else if(act==='restart')restart()
 else if(act==='options'||act==='help'||act==='debug'&&debug)show(act)
 else if(act==='hero')choose(val as Role)
 else if(act==='inspect'&&debug&&panel==='debug'&&!armoury){
   armoury=new Armoury(panels.root,panels.read('dbg-role') as Role|Assault,choose=>{
     armoury?.destroy(choose);armoury=undefined
     struck()
   })
 }
 else if(act==='deploy'&&debug){
   const {match,phase,look,spawn,driver}=panels.deployment()
   replay=driver==='none'?null:new Replay(driver);hold=false
   start(match,phase,look,spawn,true,!replay)
 }
}
// Another tab has written the champions. Its book is the newest one, and a
// battle here adds only its own part to it.
addEventListener('storage',e=>{
 if(e.key!=='rainward3Book'||!e.newValue||debug)return
 book=readBook()
 if(ready&&!live&&(panel==='title'||panel==='tree'))show(panel)
})
const controls=new Controls(canvas,opts,pressed)
/** key: what it means here. raw: the key that was pressed, or Pad. */
function pressed(key:string,raw:string=key):unknown{
 if(!ready)return
 if(armoury){armoury.key(raw);return}
 if(debug&&key==='F3'){meter.toggle();return}
 if(debug&&key==='F2'){if(panel==='debug')show(back);else show('debug');return}
 if(debug&&key==='F6'&&replay&&panel==='play'){
   replay=null;b.stress=false;hold=false;last=performance.now();controls.setActive(true,true)
   b.message('You have control',1.4);return
 }
 if(debug&&key==='F4'){uiOff=!uiOff;hud.base.hidden=uiOff||panel!=='play';return}
 if(panel==='play'&&b.scene){
   // A scene hears two things: enough of this, and wait.
   if(key==='Space'||key==='Enter'){if(b.stage.skip()){controls.idle(b);if(raw!=='Pad')swallow(raw)}return true}
   if(!['Escape','KeyP','Blur','Unlock'].includes(key))return
 }
 if(panel==='tree'){
   if(key==='KeyB'||key==='Escape'||key==='KeyP'){show(treeFrom);return true}
   if(raw.startsWith('Digit')){
     const who=panels.tree?.list[+raw.slice(-1)-1]
     if(who&&panels.tree!.list.length>1)action('champion',who)
     return
   }
   if(raw==='KeyG'){action('face',gearing?'tree':'gear');return true}
   if(gearing)return walkGear(panels.root,key)
   if(key==='Backspace'){
     const id=(document.activeElement as HTMLElement|null)?.dataset?.val
     if(id&&trees[treeWho].some(p=>p.id===id))action('giveback',id)
     return true
   }
   return walkTree(panels.root,key)
 }
 if(panel!=='title'&&titled(panel)&&walkTree(panels.root,key)){
   // In a list the arrows open what they reach. Burdens are only taken with Enter.
   const at=document.activeElement as HTMLElement
   if(panel!=='burdens')action(at.dataset.act!,at.dataset.val!)
   return true
 }
 if(key==='KeyB'&&(panel==='heroes'||panel==='pause'||panel==='title'||panel==='result'||panel==='play'&&!replay)){openTree(panel);return}
 if(panel==='play'&&key==='KeyU'){
   opts.mute=!opts.mute
   sound.init();sound.settings(opts,true)
   write('Options',opts)
   b.message(opts.mute?'Muted  ·  '+keyLabel('U')+' to restore sound':'Sound on',1.6);return
 }
 if(panel==='play'&&key==='KeyT'){
   opts.map=!opts.map
   write('Options',opts)
   return
 }
 if(panel==='play'&&key==='KeyV'){
   opts.distance=opts.distance==='standard'?'close':opts.distance==='close'?'wide':'standard'
   b.message(opts.distance==='standard'?'Shoulder view':opts.distance==='close'?'Close view':'Wide view',1.15)
   write('Options',opts)
   return
 }
 if(panel==='play'&&(key==='KeyX'||key==='Raise'||key==='Lower')){
   const height=key==='Raise'?'high':key==='Lower'?'low':nextHeight(opts.height,view.natural)
   if(height===opts.height)return
   opts.height=height
   b.message(height==='auto'?'Automatic view':height==='high'?'Raised view':'Level view',1.15)
   write('Options',opts)
   return
 }
 if(key==='Escape'||key==='KeyP'||key==='Blur'||key==='Unlock'){
   if(panel==='play'&&(!replay||key==='KeyP'))show('pause')
   else if(key!=='Blur'&&key!=='Unlock'){
     if(panel==='heroes'||panel==='pause')show('play')
     else if(panel==='keys')show('help')
     else if(panel!=='result'&&panel!=='title')show(back)
   }
   return
 }
 if(panel==='title'&&key==='Enter'&&document.activeElement?.tagName!=='BUTTON')action(panels.eve.waiting?'carry-on':'start','')
 if(panel==='play'&&key==='KeyH'){
   if(b.unlocked&&!b.player.link&&!b.player.flight)show('heroes')
   else b.message(b.player.elite?'Already deployed as a hero':b.alone?'One champion a night. You fight on foot now.':b.unlocked?'Finish this move to choose a hero':'Earn '+b.heroCost+' renown on objectives',1.6)
 }else if(panel==='heroes'&&raw.startsWith('Digit')){
   // Each champion keeps his own key, even on a night when one is lost.
   const role=b.roster[+raw.slice(-1)-1]
   if(role&&b.heroes.includes(role))choose(role)
 }
}
/** The controller in a page: the arrows move, one button takes, one goes back. */
function paged(button:number,s:PadState){
 if(!ready||armoury)return
 const root=panels.root,arrow=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'][button-12]
 if(controls.capturing){if(button===1)controls.capturing('Escape');return}
 if(arrow){
   if(pressed(arrow,'Pad')!==true)steer(root,button===14?-1:button===15?1:0,button===12?-1:button===13?1:0)
 }else if(button===0){
   const at=document.activeElement as HTMLElement|null
   if(at&&root.contains(at)&&at.tagName==='BUTTON')at.click()
   else steer(root,0,0)
 }else if(button===1)pressed('Escape','Pad')
 else if(button===2&&panel==='tree')pressed('KeyG','KeyG')
 else if(button===3&&panel==='tree')pressed('Backspace','Backspace')
 else if((button===4||button===5)&&panel==='tree'&&panels.tree){
   const list=panels.tree.list,i=list.indexOf(treeWho)+(button===4?-1:1)
   if(list.length>1)action('champion',list[(i+list.length)%list.length])
 }else if(button===9){
   if(panel==='pause'||panel==='heroes')show('play')
   else if(panel==='title')action(panels.eve.waiting?'carry-on':'start','')
   else pressed('Escape','Pad')
 }
 else if(button<0)root.querySelector('.nights,.sheet')?.scrollBy(0,s.look.y*14)
}
panels.root.addEventListener('click',e=>{
 const el=(e.target as Element).closest<HTMLButtonElement>('button[data-act]')
 if(el)action(el.dataset.act!,el.dataset.val??'')
})
// The canvas is empty after a change of size. Draw at once, even in a menu.
window.addEventListener('resize',()=>{view?.resize();rendered=0})
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&panel==='play'&&!replay)show('pause',false)
 sound.focus()
})
// Phones and closing laptops give no other warning than this.
window.addEventListener('pagehide',putAway)
sized(opts.fullscreen)
onSized(full=>{
 opts.fullscreen=full;write('Options',opts)
 const choice=document.querySelector<HTMLSelectElement>('#fullscreen');if(choice)choice.value=full?'yes':'no'
})
// Back from the browser's own shelf, the title must know what waits.
window.addEventListener('pageshow',e=>{if(e.persisted&&ready&&live&&panel==='play')show('pause',false)})
// A graphics reload or automatic developer deployment may have skipped
// the regular Start click. Wait for trusted input to wake the audio clock.
function wake(e:Event){
 if(!e.isTrusted||!ready||panel!=='play'||sound.ctx?.state==='running')return
 if(!sound.ctx&&b.time>.38)sound.last=b.fxId
 sound.init();sound.settings(opts,true)
}
document.addEventListener('pointerdown',wake,true)
document.addEventListener('keydown',wake,true)
function markReady(){
 ready=true;load.style.display='none';hold=auto&&params.has('manual')
 if(auto||resumed||held){
   if(held){dressStage();view.army.sew(true)}
   show('play',false);sound.newMatch();if(held)sound.join(b)
 }
 else{
   show('title')
   const who=params.get('inspect') as Role|Assault
   if(debug&&roster.includes(who)){
     const side=infantry(who)?'ash':kits[who].side
     show('debug')
     const company=document.querySelector<HTMLSelectElement>('#dbg-side')!
     if(company.value!==side){company.value=side;company.dispatchEvent(new Event('change'))}
     const select=document.querySelector<HTMLSelectElement>('#dbg-role')!
     select.value=who;select.dispatchEvent(new Event('change'))
     action('inspect','')
   }
 }
 panels.adapter=view.adapter;panels.suits={low:'Low',balanced:'Balanced',high:'High'}[verdict(read('Quality'),view.adapter).preset]
 meter.ready({adapter:view.adapter,backend:view.backend,preset:opts.preset,aa:opts.aa,width:view.engine.getRenderWidth(true),height:view.engine.getRenderHeight(true)})
 if(debug&&params.has('perf'))meter.toggle(true)
}
function render(now:number,dt:number,alpha:number){
 const menu=(ready||!auto)&&(titled(panel)||aside(panel)&&titled(back)||panel==='tree'&&titled(treeFrom))
 view.render(b,dt,alpha,controls.guarding,menu)
 if(!ready&&(frames<Hud.rehearsals||frames===Hud.rehearsals+6||frames===Hud.rehearsals+12)){
   // Rasterize the HUD and real font faces under the loading veil before
   // starting the match clock. The browser can otherwise defer them to input.
   hud.update(b,view,true,frames<Hud.rehearsals)
 }
 if(panel==='play'){
   if(!uiOff&&(now>=hudTick||lastPhase!==b.phase)){
     hud.update(b,view,controls.locked||controls.pad.here||!!replay);hudTick=now+1000/55
   }
   sound.update(b,view,uiOff?(sound.ctx?warnings(b)[0]:undefined):hud.warning);lastPhase=b.phase
 }
 rendered++
}
// An inspector step runs between animation callbacks. Submit its WebGPU swap
// texture in the same task, before the browser advances the presentation surface.
function manualFrame(dt:number){
 const gpu=view.engine.isWebGPU
 if(gpu)view.engine.beginFrame()
 try{hudTick=0;render(performance.now(),dt,1)}
 finally{if(gpu)view.engine.endFrame()}
}
let lastOrder:unknown=null,worded=wording()
/** What the last frame cost the processor, in milliseconds. */
let script=0
function loop(){
 if(busy)return
 const now=performance.now(),gap=now-last,dt=cap(gap/1000,0,.18);last=now
 controls.sense(paged)
 // A page names the keys too. It is drawn again when a controller takes over.
 if(worded!==wording()){
   worded=wording()
   if((panel==='title'||panel==='help'||panel==='pause')&&!armoury){
     const at=document.activeElement as HTMLElement|null,on=at?.dataset.act
     panels.draw(panel,b,setup,opts,back)
     if(on)panels.root.querySelector<HTMLElement>(`[data-act="${on}"]${at!.dataset.val?`[data-val="${at!.dataset.val}"]`:''}`)?.focus({preventScroll:true})
   }
 }
 if(armoury){armoury.draw(view,dt);return}
 if(posing()){
   if(!figure){figure=new Stage();view.sharpen()}
   if(figure.look!==treeWho)figure.cast(treeWho,treeWho==='rider'?2.5:1)
   const r=book[treeWho]
   view.army.wear(treeWho,trying?.arm??r?.arm??0,trying?.dye??r?.dye??0)
   figure.turn(table.step(dt))
   figure.draw(view,dt,{zoom:2,azimuth:0,tilt:0,aside:table.aside(),size:1.36,lift:.56,...framing[treeWho]})
   return
 }
 if(figure){figure=undefined;struck()}
 const go=ready&&panel==='play'&&!hold
 // A picture from elsewhere says nothing about how hard the play is to draw.
 if(go&&!b.scene)view.keepPace(gap,script)
 else view.pace.rest()
 if(go){
   if(b.phase==='rain')b.crowd.prepareWatch()
   if(b.scene)controls.idle(b);else controls.look(b,dt,view)
   // A heavy hit holds the picture for an instant. No time is lost to the
   // battle itself, which simply starts its next step a little later.
   const held=opts.shake>0?Math.min(b.hold,dt):b.hold
   const speed=savour.pace(dt,b.glory.captains,staging()&&!b.scene&&!b.d.result&&b.d.fallAt<0)
   view.lean=opts.shake>0?savour.lean:0
   b.hold-=held;acc+=(dt-(opts.shake>0?held:0))*speed
   while(acc>=STEP){
     b.step(replay?replay.command(b):b.scene?controls.idle(b):controls.poll(b,view.aimPivot(b)));acc-=STEP
     if(b.d.result&&!b.scene)break
   }
   controls.feel(b)
   if(b.rankAt!==ranked){ranked=b.rankAt;bank()}
   // Between orders, and never more often than twice a minute.
   else if(b.time-stored>30&&(b.d.order!==lastOrder||b.time-stored>75))bank()
   lastOrder=b.d.order
   if(b.d.result)conclude()
 }
 const cpu=performance.now()
 const paused=!go
 if(!hold&&(!ready||panel==='play'||panel==='title'||rendered===0||frames%6===0)){
   render(now,go||panel==='title'?dt:0,cap(acc/STEP))
 }
 if(ready){
   meter.frame(now,{phase:b.phase,active:b.crowd.full,squads:b.crowd.medium,visible:view.army.visible,background:view.army.background,drawCalls:view.drawCalls,triangles:view.triangles,
     simMs:cpu-now,renderMs:performance.now()-cpu,renderScale:view.scale,paused})
   if(panel==='play'&&b.d.result&&!b.scene)show('result')
 }
 script=performance.now()-now
 frames++
 if(!ready&&frames>Hud.rehearsals+6){
   if(view.light.prepared()){
     // The first positive probe can occur after submitting a partial frame.
     // Require two more draws before handing the player a running clock.
     painted++
     primed=dt<.08?primed+1:0
     if(primed>=17&&document.fonts.status==='loaded'||painted>=3&&now-bootTime>9000)markReady()
   }else{
     painted=primed=0
     if(now-bootTime>12000)stage.textContent='Waiting for GPU shaders…'
   }
 }
}
async function boot(){
 stage.textContent='Raising the gatehouse…'
 const graphics=createView(canvas,opts,adapter=>verdict(read('Quality'),adapter))
 sound.prime();sound.settings(opts,false)
 b.crowd.primeRoutes()
 view=await graphics;view.onVerdict=judged
 if(opts.auto){const v=verdict(read('Quality'),view.adapter);if(!read('Quality'))write('Quality',v)}
 stage.textContent='Drawing the companies…'
 if(debug){
   Object.assign(window,{rainward:{
     get ready(){return ready},get inspecting(){return armoury?.active},get view(){return view},get b(){return b},get panel(){return panel},get sound(){return sound},
     perf:meter,state:()=>({...b.state(),panel,seed:b.m.seed,preset:opts.preset,aa:opts.aa,backend:view.backend,visible:view.army.visible,background:view.army.background}),
     freeze:(value=true)=>{hold=value;last=performance.now()},
     jump:(phase:Phase,role?:Role|Assault,spawn?:Spawn)=>{
       if(!phases.includes(phase))return
       const look=role??soldier(b.m.side)
       const assault=infantry(look)?look:b.m.assault
       const r=infantry(look)?'raider':look
       if(!Object.hasOwn(kits,r))return
       if(replay)replay=new Replay(replay.kind)
       start(suit({...b.m,side:kits[r].side,assault}),phase,r,spawn??'order',true,false)
     },
     advance:(steps=1,input?:Partial<Input>)=>{
       hold=true
       for(let k=0;k<cap(steps,0,65000)&&!(b.d.result&&!b.scene);k++){
         const i=replay?replay.command(b):controls.poll(b,view.aimPivot(b))
         b.step(Object.assign(i,input||{}))
       }
       manualFrame(cap(steps*STEP,.001,.1))
       return b.state()
     },
     camera:(yaw:number,pitch:number)=>{b.faceYaw=yaw;b.facePitch=pitch;view.respawned=-1;manualFrame(.12)},
     toggleSound:()=>{sound.init();sound.settings(opts,true)},
     replay:(mode:'match'|'film'|'stress'|null)=>{replay=mode?new Replay(mode):null;b.stress=mode==='stress';controls.setActive(!mode,false)},
     restart
   }})
 }
 outfit()
 last=bootTime=performance.now()
 view.engine.runRenderLoop(loop)
}
boot().catch(e=>{console.error(e);stage.textContent='Unable to start graphics. Enable hardware acceleration or try WebGL 2.'})
