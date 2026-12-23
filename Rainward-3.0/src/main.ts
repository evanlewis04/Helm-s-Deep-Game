import './ui/style.css'
import './ui/briefing.css'
import './ui/ascent.css'
import './ui/saga.css'
import {portable} from './asset'
import {Battle,type Spawn} from './sim/battle'
import {Replay} from './sim/replay'
import {STEP,cap,phases,kits,assaultKits,infantry,soldier,type Assault,type Role,type Match,type Mode,type Side,type Phase,type Options,type Input} from './sim/core'
import {createView,type View} from './render/view'
import {Sound} from './sound'
import {Controls} from './input'
import {Armoury,roster} from './ui/armoury'
import {warnings} from './ui/threats'
import {Hud} from './ui/hud'
import {Panels,type Panel} from './ui/panels'
import {companyOf,focusTree,unspent,walkTree} from './ui/ascent'
import {matchChoices,modeFor,nightfall,read,readBook,readMatch,readOptions,write} from './ui/saves'
import {entry,learn,type Book,type Champion} from './sim/ascent'
import {omenOf} from './sim/saga'
import {FrameMeter} from './perf'
const canvas=document.querySelector<HTMLCanvasElement>('#field')!
const load=document.getElementById('load')!,stage=document.getElementById('load-stage')!
const params=new URLSearchParams(location.search)
const local=portable||['127.0.0.1','localhost','[::1]'].includes(location.hostname)
const debug=local&&params.get('debug')==='1'
const auto=debug&&params.get('auto')==='1'
const meter=new FrameMeter()
const chosen=readOptions(read('Options'))
const opts:Options=chosen.opts
if(chosen.moved)write('Options',opts)
let setup:Match={...readMatch(read('Match')),seed:nightfall()}
/** Champions' progress. The page owns it. A battle works on a copy, and
 * bank() brings the copy home. A blocked store still leaves this one. */
let book:Book=readBook()
/** Omens, deeds, raid sites and progress. Debug pages stay bare unless asked. */
const saga=!debug||params.get('saga')==='1'
function option<T extends string>(key:string,list:readonly T[],fallback:T){
 const v=params.get(key)
 return debug&&v&&list.includes(v as T)?v as T:fallback
}
if(debug){
 opts.preset=option('preset',['balanced','high','low'],opts.preset)
 opts.aa=option('aa',['off','fxaa','msaa'],opts.aa)
 opts.renderer=option('renderer',['auto','webgpu','webgl'],opts.renderer)
 setup={side:option('side',['ward','ash'],'ward'),mode:option('mode',['chronicle','free','conquest'],'chronicle'),length:option('length',['slice','short','full'],'short'),seed:parseInt(params.get('seed')||'137')||137,density:cap(Number(params.get('density'))||1,.5,1.8)}
 if(setup.side==='ward'&&setup.mode==='conquest')setup.mode='chronicle'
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
const hud=new Hud(document.getElementById('hud')!)
const panels=new Panels(document.getElementById('menu')!,debug)
const sound=new Sound()
let panel:Panel='title',back:Panel='title'
let replay=auto&&replayMode!=='none'?new Replay(replayMode):null
// A graphics reload in the middle of a battle comes back to the same night.
let resumed=false
try{
 const night=sessionStorage.getItem('rainward3Resume')
 sessionStorage.removeItem('rainward3Resume')
 if(night&&!debug){
   resumed=true;setup.seed=parseInt(night)||setup.seed
   if(setup.side==='ward')delete setup.assault
 }
}catch{}
const dress=(m:Match):Match=>saga?{...m,saga:true,omen:omenOf(m.seed),book}:{...m}
let b=new Battle(auto||resumed?dress(setup):{...setup},initial,avatar)
/** A battle is being fought and its book is the newest one. */
let live=auto||resumed,ranked=-10
let treeFrom:Panel='title',treeWho:Champion='vark'
let view:View,ready=false,acc=0,frames=0,last=0,hold=false,rendered=0,hudTick=0
/** The rules last chosen for each side. */
const rulesFor:Partial<Record<Side,Mode>>={[setup.side]:setup.mode}
let seedPhase:Phase=initial,seedRole:Role=avatar,seedSpawn:Spawn='order',lastPhase='',devRun=auto
let armoury:Armoury|undefined
let busy=false,uiOff=false,bootTime=0,primed=0,painted=0
b.stress=!!replay&&replay.kind==='stress'
function bank(){
 if(!live||!b.m.saga||replay)return
 book=structuredClone(b.book);write('Book',book)
}
/** Leaving a battle early. What was learned on foot goes to a champion. */
function leave(){if(live&&!replay)b.glory.settle();bank()}
const ledger=()=>live?b.book:book
const keepMatch=()=>{if(!debug)write('Match',matchChoices(setup))}
const host=()=>live||treeFrom==='result'?b.m.side:setup.side
/** Draw the tree from whichever book is current. */
function drawTree(note?:string,just?:string){
 const alone=live&&treeFrom!=='heroes'&&b.champion
 panels.tree={who:treeWho,list:alone?[treeWho]:companyOf(host()),book:ledger(),refund:!live,note,just}
 panels.draw('tree',b,setup,opts,treeFrom)
 focusTree(panels.root,just)
}
function openTree(from:Panel){
 treeFrom=from
 const company=companyOf(host())
 treeWho=live&&from!=='heroes'&&b.champion?b.champion:company.includes(treeWho)?treeWho:company[0]
 const led=b.champion??b.heir
 if(!live&&from==='result'&&led)treeWho=led
 show('tree')
}
function show(to:Panel,lock=true){
 if(to==='options'||to==='help'||to==='debug'){
   if(panel==='result'||panel==='title')back=panel
   else if(panel!=='options'&&panel!=='help')back='pause'
 }
 panel=to
 controls.setActive(to==='play'&&!replay,lock)
 hud.base.hidden=to!=='play'||uiOff
 if(to==='pause')bank()
 if(to==='result'){bank();live=false}
 panels.eve={saga,book:ledger(),unspent:unspent(ledger(),to==='result'?b.m.side:setup.side)}
 if(to==='tree')drawTree()
 else panels.draw(to,b,setup,opts,back)
 sound.settings(opts,to==='play')
 // Menus keep the music of the screen they were opened from.
 const root=to==='tree'?treeFrom:to==='options'||to==='help'||to==='debug'?back:to
 if(to!=='play'&&root==='title')sound.scene('title')
 else sound.scene(to==='play'?'play':root==='result'?'result':'pause',b)
 if(to==='play'){last=performance.now();hudTick=0}
}
function start(match:Match,phase:Phase='rain',role:Role=soldier(match.side),spawn:Spawn='order',test=false,lock=true){
 leave()
 b=new Battle(dress(match),phase,role,spawn);live=true;ranked=b.rankAt
 b.crowd.primeRoutes()
 seedPhase=phase;seedRole=role;seedSpawn=spawn;devRun=test
 b.stress=replay?.kind==='stress'
 acc=0;last=performance.now();hudTick=0;view.respawned=-1;view.camDist=4.11
 view.fort.doorY=b.field.open||b.d.gateBroken?8:0
 view.fort.gear.grateY=b.d.barred?0:8
 view.light.lastThunder=-100
 sound.init();sound.newMatch()
 meter.reset();show('play',lock)
}
/** The same night again. A new one is drawn for Fight again. */
function restart(){
 if(replay)replay=new Replay(replay.kind)
 start(b.m,seedPhase,seedRole,seedSpawn,devRun,!replay)
}
function menu(){
 leave();live=false;replay=null;devRun=false
 if(!debug)setup.seed=nightfall()
 b=new Battle({...setup,density:1})
 view.respawned=-1;view.fort.doorY=0;view.fort.gear.grateY=8;view.light.lastThunder=-100;acc=0
 show('title')
}
function choose(role:Role){
 if(b.select(role))show('play')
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
   setup.seed=nightfall();panels.draw('title',b,setup,opts,'title')
   panels.root.querySelector<HTMLButtonElement>('[data-act="night"]')?.focus({preventScroll:true})
 }else if(act==='title')menu()
 else if(act==='swap'){
   setup.side=setup.side==='ward'?'ash':'ward';setup.mode=modeFor(setup.side,rulesFor[setup.side])
   keepMatch();menu()
 }else if(act==='again'){
   if(!debug)setup.seed=nightfall()
   if(replay)replay=new Replay(replay.kind)
   start({...b.m,seed:debug?b.m.seed:setup.seed},seedPhase,seedRole,seedSpawn,devRun,!replay)
 }else if(act==='tree'&&panel!=='tree')openTree(panel)
 else if(act==='close-tree')show(treeFrom)
 else if(act==='champion'){
   treeWho=val as Champion;drawTree()
   panels.root.querySelector<HTMLButtonElement>('.tab.on')?.focus({preventScroll:true})
 }else if(act==='learn'){
   const own=ledger(),done=live&&b.champion===treeWho?b.learn(val):learn(treeWho,entry(own,treeWho),val)
   if(done){if(live)bank();else write('Book',book)}
   const el=panels.root.querySelector('[data-val="'+val+'"]')
   const name=el?.querySelector('.perk-name')?.lastChild?.textContent
   if(done)drawTree('Learned '+name+'.',val)
   else{
     const say=panels.root.querySelector('.tree-foot p')
     const why=el?.parentElement?.className
     if(say)say.textContent=why==='learned'?name+' is already learned.':why==='locked'?'Learn the step before '+name+' first.':'Gain a rank to learn '+name+'.'
   }
 }else if(act==='refund'&&!live){
   entry(book,treeWho).perks=[];write('Book',book)
   drawTree('Upgrades refunded. Experience and rank are kept.')
 }
 else if(act==='resume')show('play')
 else if(act==='apply'){
   const choices=panels.config()
   const reload=choices.preset!==opts.preset||choices.aa!==opts.aa||choices.renderer!==opts.renderer
   Object.assign(opts,choices)
   write('Options',opts)
   if(reload){
     const url=new URL(location.href)
     for(const k of ['preset','aa','renderer'])url.searchParams.delete(k)
     try{if(back==='pause'&&!debug)sessionStorage.setItem('rainward3Resume',String(b.m.seed))}catch{}
     location.assign(url.href);return
   }
   show(back)
 }else if(act==='back')show(back)
 else if(act==='restart')restart()
 else if(act==='options'||act==='help'||act==='debug'&&debug)show(act)
 else if(act==='hero')choose(val as Role)
 else if(act==='inspect'&&debug&&panel==='debug'&&!armoury){
   armoury=new Armoury(panels.root,panels.read('dbg-role') as Role|Assault,choose=>{
     armoury?.destroy(choose);armoury=undefined
     view.respawned=-1;view.fort.doorY=b.field.open||b.d.gateBroken?8:0
     view.fort.gear.grateY=b.d.barred?0:8
     view.light.lastThunder=-100;last=performance.now()
   })
 }
 else if(act==='deploy'&&debug){
   const {match,phase,look,spawn,driver}=panels.deployment()
   replay=driver==='none'?null:new Replay(driver);hold=false
   start(match,phase,look,spawn,true,!replay)
 }
}
const controls=new Controls(canvas,opts,(key)=>{
 if(!ready)return
 if(armoury){armoury.key(key);return}
 if(debug&&key==='F3'){meter.toggle();return}
 if(debug&&key==='F2'){if(panel==='debug')show(back);else show('debug');return}
 if(debug&&key==='F6'&&replay&&panel==='play'){
   replay=null;b.stress=false;hold=false;last=performance.now();controls.setActive(true,true)
   b.message('You have control',1.4);return
 }
 if(debug&&key==='F4'){uiOff=!uiOff;hud.base.hidden=uiOff||panel!=='play';return}
 if(panel==='tree'){
   if(key==='KeyB'||key==='Escape'||key==='KeyP'){show(treeFrom);return true}
   if(key.startsWith('Digit')){
     const who=panels.tree?.list[+key.slice(-1)-1]
     if(who&&panels.tree!.list.length>1)action('champion',who)
     return
   }
   return walkTree(panels.root,key)
 }
 if(key==='KeyB'&&(panel==='heroes'||panel==='pause'||panel==='title'||panel==='result'||panel==='play'&&!replay)){openTree(panel);return}
 if(panel==='play'&&key==='KeyU'){
   opts.mute=!opts.mute
   sound.init();sound.settings(opts,true)
   write('Options',opts)
   b.message(opts.mute?'Muted  ·  U to restore sound':'Sound on',1.6);return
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
 if(key==='Escape'||key==='KeyP'||key==='Blur'||key==='Unlock'){
   if(panel==='play'&&(!replay||key==='KeyP'))show('pause')
   else if(key!=='Blur'&&key!=='Unlock'){
     if(panel==='heroes'||panel==='pause')show('play')
     else if(panel!=='result'&&panel!=='title')show(back)
   }
   return
 }
 if(panel==='title'&&key==='Enter'&&document.activeElement?.tagName!=='BUTTON')action('start','')
 if(panel==='play'&&key==='KeyH'){
   if(b.unlocked&&!b.player.link&&!b.player.flight)show('heroes')
   else b.message(b.player.elite?'Already deployed as a hero':b.unlocked?'Finish this move to choose a hero':'Earn '+b.heroCost+' renown on objectives',1.6)
 }else if(panel==='heroes'&&key.startsWith('Digit')){
   const role=b.heroes[+key.slice(-1)-1]
   if(role)choose(role)
 }
})
panels.root.addEventListener('click',e=>{
 const el=(e.target as Element).closest<HTMLButtonElement>('button[data-act]')
 if(el)action(el.dataset.act!,el.dataset.val??'')
})
window.addEventListener('resize',()=>view?.resize())
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&panel==='play'&&!replay)show('pause',false)
 sound.focus()
})
window.addEventListener('pagehide',leave)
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
 if(auto||resumed){show('play',false);sound.newMatch()}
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
 meter.ready({adapter:view.adapter,backend:view.backend,preset:opts.preset,aa:opts.aa,width:view.engine.getRenderWidth(true),height:view.engine.getRenderHeight(true)})
 if(debug&&params.has('perf'))meter.toggle(true)
}
function render(now:number,dt:number,alpha:number){
 const menu=(ready||!auto)&&(panel==='title'||(panel==='options'||panel==='help'||panel==='debug')&&back==='title'||panel==='tree'&&treeFrom==='title')
 view.render(b,dt,alpha,controls.right||controls.held.has('KeyK'),menu)
 if(!ready&&(frames<2||frames===10||frames===16)){
   // Rasterize the HUD and real font faces under the loading veil before
   // starting the match clock. The browser can otherwise defer them to input.
   hud.update(b,view,true,frames<10)
 }
 if(panel==='play'){
   if(!uiOff&&(now>=hudTick||lastPhase!==b.phase)){
     hud.update(b,view,controls.locked||!!replay);hudTick=now+1000/55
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
function loop(){
 if(busy)return
 const now=performance.now(),dt=cap((now-last)/1000,0,.18);last=now
 if(armoury){armoury.draw(view,dt);return}
 const go=ready&&panel==='play'&&!hold
 if(go){
   if(b.phase==='rain')b.crowd.prepareWatch()
   controls.look(b,dt,view);acc+=dt
   while(acc>=STEP){
     b.step(replay?replay.command(b):controls.poll(b,view.aimPivot(b)));acc-=STEP
     if(b.d.result)break
   }
   if(b.rankAt!==ranked){ranked=b.rankAt;bank()}
 }
 const cpu=performance.now()
 const paused=!go
 if(!hold&&(!ready||panel==='play'||panel==='title'||rendered===0||frames%6===0)){
   render(now,go||panel==='title'?dt:0,cap(acc/STEP))
 }
 if(ready){
   meter.frame(now,{phase:b.phase,active:b.crowd.full,squads:b.crowd.medium,visible:view.army.visible,background:view.army.background,drawCalls:view.drawCalls,triangles:view.triangles,
     simMs:cpu-now,renderMs:performance.now()-cpu,renderScale:view.scale,paused})
   if(panel==='play'&&b.d.result)show('result')
 }
 frames++
 if(!ready&&frames>=6){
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
 const graphics=createView(canvas,opts)
 sound.prime();sound.settings(opts,false)
 b.crowd.primeRoutes()
 view=await graphics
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
       start({...b.m,side:kits[r].side,assault},phase,r,spawn??'order',true,false)
     },
     advance:(steps=1,input?:Partial<Input>)=>{
       hold=true
       for(let k=0;k<cap(steps,0,65000)&&!b.d.result;k++){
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
 last=bootTime=performance.now()
 view.engine.runRenderLoop(loop)
}
boot().catch(e=>{console.error(e);stage.textContent='Unable to start graphics. Enable hardware acceleration or try WebGL 2.'})
