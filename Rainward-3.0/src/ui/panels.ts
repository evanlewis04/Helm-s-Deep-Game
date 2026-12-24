import {portable} from '../asset'
import {inApp} from '../shell'
import {army,kits,phases,soldier,assaultKits,infantry,type Assault,type Duration,type Match,type Mode,type Options,type Preset,type Phase,type Role,type Side} from '../sim/core'
import {titles} from '../sim/director'
import {briefing,deploymentPortrait,type Eve} from './briefing'
import {points,portrait,standing,treeView,type TreeState} from './ascent'
import {gearView,type GearState} from './gear'
import {challenges} from '../sim/saga'
import {plans} from '../sim/night'
import type {Champion} from '../sim/ascent'
import {chip} from './chip'
import {actions,codeName,device,guide,keys,names,say,SLOTS,changed,type Action} from '../bindings'
import {silence} from '../audio/speech'
import {modeFor} from './saves'
import {burdenPage,dailyPage,falls,journalPage,loadLine,omenText,type DayPage} from './pages'
import {report,type Close} from './report'
import {blank,type Annals} from './annals'
import type {Battle} from '../sim/battle'
import type {Spawn} from '../sim/battle'
import {label as kbdName} from '../bindings'
import {abilityArt,clock,glyph,kbd,strokeWarning,bowWarning,shieldMark} from './glyph'
export type Panel='title'|'play'|'pause'|'help'|'options'|'heroes'|'result'|'tree'|'burdens'|'daily'|'journal'|'debug'|'keys'
const btn=(s:string,id:string,cls='')=>`<button class="action ${cls}" data-act="${id}">${s}</button>`
const header=(tag:string,title:string)=>`<div class="eyebrow">${tag}</div><h2>${title}</h2>`
const deedList=(b:Battle)=>b.deeds.length?`<ul class="deeds">${b.deeds.map(d=>`<li class="${d.done?'done':''}">${glyph(d.done?'check':'star')}<span>${d.text}</span><b>${d.done?'Done':Math.min(d.count,d.goal)+' / '+d.goal}</b></li>`).join('')}</ul>`:''
/** The night in one line: what was in the sky and how hard the fight was. */
const night=(b:Battle)=>b.m.saga?`<p class="night">${glyph('moon')}<b>${b.sign.name}</b> ${omenText(b.sign.info,b.m.again)} <span>${challenges[b.challenge].name}</span></p>`:''
/** What the night will be remembered for, newest last. */
const turning=(b:Battle)=>b.d.turns.length?`<ul class="turns">${b.d.turns.map(t=>`<li>${t}</li>`).join('')}</ul>`:''
const plot=(b:Battle)=>b.plan?`<p class="night">${glyph('flag')}<b>${b.ward?'The host’s plan':'Our plan'}: ${plans[b.plan].name}</b> ${plans[b.plan].info[b.m.side]}</p>`:''
/** What the player took on tonight, or that the battle is the day's. */
const burden=(b:Battle)=>(b.lent?`<p class="night">${glyph('sun')}<b>Battle of the day</b> The champions are lent. What you earn goes to your own.</p>`:'')+(b.m.burdens?.length?`<p class="night">${glyph('maul')}<b>Burdens</b> ${loadLine(b.m.burdens,b.bonus)}${b.lives>=0?` <span>${falls(b.lives)}</span>`:''}</p>`:'')
const quality:Record<Preset,string>={low:'Low',balanced:'Balanced',high:'High'}
const select=(name:string,items:[string,string][],current:string,id:string)=>`<label class="entry"><span>${name}</span><select id="${id}">${items.map(([key,label])=>`<option value="${key}" ${current===key?'selected':''}>${label}</option>`).join('')}</select></label>`
const slider=(label:string,id:string,n:number,max=100)=>`<label class="entry"><span>${label} <output for="${id}">${Math.round(n)}%</output></span><input id="${id}" type="range" min="0" max="${max}" value="${n}"></label>`
export class Panels {
 debugSide:Side='ward'
 eve:Eve={saga:true,unspent:0,book:{}}
 tree?:TreeState
 /** Past nights, the one opened in the journal, and the battle of the day on show. */
 annals:Annals=blank();entry=0;day:DayPage={date:'2026-01-01'}
 /** What the last night changed, for the page at its end. */
 close:Close={kept:false,best:0,record:false,ranks:[]}
 /** Set while the page shows its other face. */
 gear?:GearState
 /** The chip that draws the picture. */
 adapter=''
 /** The preset the game has chosen for it, and another it will choose next time. */
 suits='';coming?:Preset
 /** The key slot that waits for a new key, and the last thing that happened there. */
 waiting?:[Action,number];told=''
 constructor(public root:HTMLElement,public debug:boolean){}
 draw(panel:Panel,b:Battle,m:Match,o:Options,prev:Panel){
   this.root.className='panels '+panel+(panel==='tree'&&this.gear?.free?' gearing':'')
   let html=''
   if(panel==='title'){
     html=briefing(m,this.debug,this.eve)
   }else if(panel==='burdens'){
     html=burdenPage(m)
   }else if(panel==='daily'){
     html=dailyPage(this.annals,this.day)
   }else if(panel==='journal'){
     html=journalPage(this.annals,this.entry)
   }else if(panel==='pause'){
     const o=b.d.objective(),rank=b.champion&&b.choices?{points:b.choices}:null
     html=`<div class="sheet pause-sheet"><div class="pause-side">
       ${header(army(b.m.side)+' &nbsp; / &nbsp; '+clock(b.fought),'Battle paused')}
       <div class="pause-order">${glyph('flag')}<div><b>${o.label}</b><p>${say(o.hint)}</p></div></div>
       ${b.d.conquest?`<div class="pause-order resolve">${glyph('keep')}<div><b>Hornburg resolve ${Math.ceil(b.d.resolve)}%</b><p>Win orders, raid stores and fell captains to lower it. ${b.m.length==='slice'?'Rohan breaks at zero, once the wall is open.':'Each order won lets it fall further. The great hall is the last stand.'}</p></div></div>`:''}
       ${b.d.stand?`<div class="pause-order resolve">${glyph('keep')}<div><b>Host’s fury ${Math.ceil(b.d.resolve)}%</b><p>Win orders, save stores and fell captains to spend it.${b.terms.strict?' Each time you fall, some of it returns.':''} ${b.m.length==='slice'?'They break at zero, once the breach is fought.':'The last door stands at '+Math.round(b.d.door)+'%. A lost gate or high court weakens it.'}</p></div></div>`:''}
       ${b.d.tally||b.d.solo?`<div class="pause-order">${glyph('star')}<div><b>${b.d.solo?'Orders '+b.d.score+' / '+b.d.ledger.length:(b.d.raid?'Raids ':'Stands ')+b.d.raids+' / '+b.d.raidTarget}</b><p>${b.d.solo?'Only orders you help with count for you.':'Assist a winning order before dawn.'}${b.d.tally&&b.m.mode==='free'?' You must also win more orders than the enemy.':''} Complete its action or spend ${b.terms.stand===1?'a second':b.terms.stand+' seconds'} in the fight at the marker.${b.terms.strict?' An order in which you fall does not count, and every second fall costs you one already earned.':''}</p></div></div>`:''}
       ${b.deeds.length?'<h3>Tonight’s deeds</h3>'+deedList(b)+(b.m.again?'<p class="night">Fought before. Its deeds and omen pay nothing more.</p>':''):''}${b.d.turns.length?'<h3>How the night turned</h3>'+turning(b):''}${plot(b)}${burden(b)}${night(b)}
       </div><div class="pause-keys">
       ${btn('Resume','resume','primary')}${btn(`${glyph('rise')}Upgrades${rank?.points?`<b class="count">${rank.points}</b>`:''}`,'tree')}${btn('Controls','help')}${btn('Settings','options')}${btn('Restart battle','restart')}
       ${this.debug?btn('Dev picker · F2','debug'):''}${btn('Return to title','title','link')}
       </div></div>`
   }else if(panel==='help'){
     html=`<div class="sheet wide">
       ${header('Field guide','Controls')}
       <div class="help-grid">${guide().map(([a,z])=>`<div><kbd>${a}</kbd><span>${z}</span></div>`).join('')}</div>
       <div class="key-signs">
         <span><svg viewBox="0 0 40 17">${strokeWarning}</svg>Melee</span>
         <span><svg viewBox="0 0 40 30">${bowWarning}</svg>Arrow</span>
         <span><svg viewBox="0 0 40 17">${strokeWarning}</svg>Cover courier</span>
         <span><svg viewBox="0 0 90 23">${shieldMark}</svg>Guarded</span>
       </div>
       <div class="guide"><p>Face the warning and hold <em>${kbdName('K')}</em> with a melee weapon. Tap just before a swing lands to parry. For a gold warning, guard within four metres of the courier. To dodge an arrow, move sideways and press <em>${kbdName('Space')}</em>.</p>
       <p><b>Breath.</b> The thin bar under your health pays for blows, dodges and blocks. It returns when you stop for a moment, and at once from a parry or a kill. Spend it all and you strike slowly until it comes back.</p>
       <p><b>Enemies.</b> A raised shield turns quick cuts: use <em>${kbdName('C')}</em>, or step round it. Goblins and scouts hop back from heavy blows. Pikes thrust in a narrow line: step aside, then go in. Iron plate needs heavy blows. A blow marked with two red chevrons breaks a guard: dodge it, or parry on time. Fill the pale bar on a captain or troll and it loses its balance, open to blows worth half again.</p>
       <p>Gold marks the order. Violet marks stores, banners and lock-ups: hold <em>${kbdName('E')}</em> there to raid or save them. Both earn renown. When its bar is full, press <em>${kbdName('H')}</em> to lead a champion. Champions gain experience and rise in rank. Seven ranks bring an upgrade each, and some bring a weapon or new colours.</p></div>
       ${btn('Back','back','primary')}${btn('Change keys','keys','link')}
     </div>`
   }else if(panel==='keys'){
     html=this.keyPage()
   }else if(panel==='options'){
     html=`<div class="sheet settings">
       ${header('Local settings','Options')}
       <div class="opts-grid"><section><h3>Display</h3>
       ${select('Quality',[['auto','Automatic · '+this.suits],['low','Low · 720p cap'],['balanced','Balanced · 1080p cap'],['high','High · native to 4K']],o.auto?'auto':o.preset,'preset')}
       ${select('Resolution',[['yes','Automatic · smooth'],['no','Fixed · sharpest']],o.steady?'yes':'no','steady')}
       ${select('Edge smoothing',[['off','Off'],['fxaa','FXAA'],['msaa','4× MSAA']],o.aa,'aa')}
       ${select('Renderer',portable?[['webgl','WebGL 2 · Offline']]:[['auto','Recommended'],['webgl','WebGL 2'],['webgpu','WebGPU']],o.renderer,'renderer')}
       ${select('Window',inApp?[['yes','Full screen'],['no','In a window']]:[['yes','Full screen in battle'],['no','In the page']],o.fullscreen?'yes':'no','fullscreen')}
       ${select('View · '+kbdName('V'),[['standard','Shoulder'],['close','Close'],['wide','Wide']],o.distance,'distance')}
       ${select('Battle map',[['yes','Show'],['no','Hide']],o.map?'yes':'no','map')}
       ${select('Combat tips',[['yes','Show'],['no','Hide']],o.hints?'yes':'no','hints')}
       ${select('Big moments',[['yes','Show as scenes'],['no','Stay in play']],o.scenes?'yes':'no','scenes')}
       </section><section><h3>Sound</h3>
       ${slider('Master','volume',o.volume*100)}
       ${slider('Music','music',o.music*100)}
       ${slider('SFX','sfx',o.sfx*100)}
       ${select('Mute'+(device==='keys'?' · '+kbdName('U'):''),[['no','Off'],['yes','On']],o.mute?'yes':'no','mute')}
       ${silence()?`<div class="entry"><span>Spoken lines</span><small>${silence()}</small><input type="hidden" id="speech" value="no"></div>`:select('Spoken lines',[['no','Off'],['yes','Computer voice']],o.speech?'yes':'no','speech')}
       <h3>Camera</h3>
       ${select('View height · '+kbdName('X'),[['auto','Automatic'],['high','Raised'],['low','Level']],o.height,'height')}
       ${slider('Look speed','sensitivity',o.sensitivity*100,200)}
       ${slider('Shake','shake',o.shake*100)}
       ${select('Controller rumble',[['yes','On'],['no','Off']],o.rumble?'yes':'no','rumble')}
       </section></div>
       <p class="notice">Quality, edge smoothing and renderer changes reload the battlefield${prev==='pause'?'. This battle goes on where it stands':''}.${this.coming?' Automatic quality will use '+quality[this.coming]+' from your next visit.':''}</p>
       ${this.graphics()}
       ${btn('Apply','apply','primary')}${btn('Cancel','back','link')}
     </div>`
   }else if(panel==='heroes'){
     html=`<div class="sheet roster ${b.m.side}" style="--roles:${b.roster.length}">${header(b.heroCost+' renown earned',b.ward?'Choose a champion':'Lead the assault')}
       <div class="champions">
       ${b.roster.map((key,i)=>{
         const k=kits[key],s=standing(b.book,key as Champion),fell=b.gone.get(key)
         if(fell)return `<button class="champion gone" disabled><div class="portrait">${glyph(k.side,'behind')}${portrait(key)}</div>
           <div class="champ-copy"><small>${k.title}</small><strong>${k.name}</strong><p>Lost at ${fell}. Back tomorrow night.</p></div></button>`
         if(b.marked(key))return `<button class="champion gone" disabled><div class="portrait">${glyph(k.side,'behind')}${portrait(key)}</div>
           <div class="champ-copy"><small>${k.title}</small><strong>${k.name}</strong><p>Marked by the enemy. Free to choose once this hunt is over.</p></div></button>`
         return `<button class="champion" data-act="hero" data-val="${key}">
           <div class="portrait">${glyph(k.side,'behind')}${portrait(key)}${kbd(String(i+1))}<span class="rank-tag">${b.lent?'Lent for tonight':'Rank '+s.rank}${s.points&&!b.lent&&!b.has('plain')?`<b>${points(s.points)} to choose</b>`:''}</span></div>
           <div class="champ-copy"><small>${k.title}</small><strong>${k.name}</strong>
           <b>${glyph(abilityArt[key])} ${k.ability}</b><p>${say(k.abilityInfo)}</p></div>
         </button>`
       }).join('')}</div>
       <p>Deploy here. Return as a soldier on your next life. ${b.lent?'These champions are lent. What they earn goes to your own.':b.has('plain')?'Champions fight without upgrades tonight. They still earn experience.':'Experience and upgrades stay with the champion.'}${b.has('one')?' You can lead one champion tonight.':''}${b.ward&&b.phase!=='dawn'?' Ysra and Hildred arrive at first light.':''}</p>
       ${btn('Stay with the infantry','resume','link')}
     </div>`
   }else if(panel==='result'&&b.d.result){
     html=report(b,this.eve.book,this.eve.unspent,this.close,!!this.eve.again||b.lent,deedList(b),turning(b),night(b))
   }else if(panel==='tree'&&this.tree){
     html=this.gear?gearView(this.gear):treeView(this.tree)
   }else if(panel==='debug'&&this.debug){
     const match=prev==='title'?m:b.m
     const side=this.debugSide=match.side
     const initial=prev==='title'?(side==='ward'?soldier(side):match.assault??'raider'):b.player.look
     const options=(list:string[]):[string,string][]=>list.map(k=>[k,k[0].toUpperCase()+k.slice(1)])
     html=`<div class="sheet debug-panel">${header('Local developer tools','Field deployment')}
       <div class="deploy"><div class="deploy-form">
       ${select('Company',[['ward','Rohan'],['ash','Isengard']],side,'dbg-side')}
       ${select('Character',this.roles(side),initial,'dbg-role')}
       ${select('Phase',phases.map(p=>[p,titles[p]]),b.phase,'dbg-phase')}
       ${select('Spawn',options(['order','wall','field','gate','keep','courtyard','ford']),'order','dbg-spawn')}
       ${select('Rules',[['chronicle','Chronicle'],['free','What If'],['conquest','Conquest'],['stand','Last Stand']],match.mode,'dbg-mode')}
       ${select('Length',[['slice','Breach'],['short','Quick siege'],['full','Full battle']],match.length,'dbg-length')}
       ${select('Crowd size',[['0.5','Sparse · 50%'],['1','Standard · 100%'],['1.4','Dense · 140%'],['1.8','Stress · 180%']],String(match.density),'dbg-density')}
       <label class="entry"><span>Seed</span><input type="number" step="1" min="1" max="2147483647" id="dbg-seed" value="${match.seed}"></label>
       ${select('Controller',[['none','Player'],['match','Seeded replay'],['stress','Breach stress test']],'none','dbg-driver')}
       </div><div id="deploy-card">${deploymentPortrait(initial)}</div></div>
       <p>Deploy starts a fresh battle. F3 shows performance. F4 hides the HUD. F6 takes control of a replay.</p>
       <div class="deploy-actions">
       ${btn('Deploy','deploy','primary')}${btn('Inspect model','inspect')}${btn('Cancel','back','link')}</div>
     </div>`
   }
   this.root.innerHTML=html
   for(const el of this.root.querySelectorAll<HTMLInputElement>('input[type=range]')){
     el.oninput=()=>{this.root.querySelector<HTMLOutputElement>('output[for='+el.id+']')!.textContent=el.value+'%'}
   }
   const selectSide=this.root.querySelector<HTMLSelectElement>('#dbg-side')
   const selectRole=this.root.querySelector<HTMLSelectElement>('#dbg-role')
   if(selectRole)selectRole.onchange=()=>{
     this.root.querySelector<HTMLElement>('#deploy-card')!.innerHTML=deploymentPortrait(selectRole.value as Role|Assault)
     if(selectRole.value!=='rider')return
     const spawn=this.root.querySelector<HTMLSelectElement>('#dbg-spawn')!
     const phase=this.root.querySelector<HTMLSelectElement>('#dbg-phase')!
     if(spawn.value==='order')spawn.value='ford'
     if(phase.value==='rain')phase.value='dawn'
   }
   if(selectSide)selectSide.onchange=()=>{
     const r=this.root.querySelector<HTMLSelectElement>('#dbg-role')!
     r.innerHTML=this.roles(selectSide.value as Side).map(([id,name])=>`<option value="${id}">${name}</option>`).join('')
     r.dispatchEvent(new Event('change'))
   }
 }
 roles(s:Side):[string,string][]{
   const options:[string,string][]=Object.entries(kits).filter(([k,v])=>v.side===s&&k!=='rider').map(([k,v])=>[k,v.name])
   if(s==='ward')options.push(['rider',kits.rider.name])
   if(s==='ash')options.splice(1,0,...Object.entries(assaultKits).filter(([k])=>k!=='raider').map(([k,v])=>[k,v.name] as [string,string]))
   return options
 }
 private graphics(){
   const {name,shared}=chip(this.adapter)
   if(!name)return ''
   return `<p class="chip">Drawn by: ${name.replace(/[<>&]/g,'')}.${shared&&!inApp&&/Windows/.test(navigator.userAgent)?' If this computer also has a faster graphics chip, give it to the game in Windows Settings › System › Display › Graphics: add your browser, choose <em>High performance</em>, then restart the browser.':''}</p>`
 }
 private keyPage(){
   const cell=(a:Action,i:number)=>{
     const code=keys[a][i],now=this.waiting?.[0]===a&&this.waiting[1]===i
     return `<button data-act="rebind" data-val="${a}-${i}" class="${now?'on':''}" aria-label="${names[a]}, ${i?'second':'first'} key">${now?'Press a key':code?codeName(code):'–'}</button>`
   }
   return `<div class="sheet wide keys">${header('Field guide','Keys')}
     <div class="key-grid">${actions.map(a=>`<div><span>${names[a]}</span>${Array.from({length:SLOTS},(_,i)=>cell(a,i)).join('')}</div>`).join('')}</div>
     <p class="notice" aria-live="polite">${this.waiting?'Press a key or a mouse button. Esc leaves it as it was.':this.told||'Choose a key to change it. Esc always pauses, and the arrows always look around. A controller works as soon as you press a button on it.'}</p>
     ${btn('Done','help','primary')}${changed()?btn('Restore all keys','unbind','link'):''}</div>`
 }
 read(id:string){return this.root.querySelector<HTMLInputElement>('#'+id)!.value}
 config():Options{const kind=this.read('preset');return {auto:kind==='auto',preset:(kind==='auto'?'balanced':kind) as Preset,rumble:this.read('rumble')==='yes',fullscreen:this.read('fullscreen')==='yes',aa:this.read('aa') as Options['aa'],renderer:this.read('renderer') as Options['renderer'],distance:this.read('distance') as Options['distance'],height:this.read('height') as Options['height'],map:this.read('map')==='yes',steady:this.read('steady')==='yes',hints:this.read('hints')==='yes',sensitivity:Math.max(.05,+this.read('sensitivity')/100),volume:+this.read('volume')/100,music:+this.read('music')/100,sfx:+this.read('sfx')/100,mute:this.read('mute')==='yes',shake:+this.read('shake')/100,scenes:this.read('scenes')==='yes',speech:this.read('speech')==='yes'}}
 deployment(){
   const read=(id:string)=>this.read('dbg-'+id)
   const match:Match={side:read('side') as Side,mode:read('mode') as Mode,length:read('length') as Duration,seed:Math.abs(parseInt(read('seed'))|0)||137,density:+read('density')}
   if(match.side==='ward'&&match.mode==='conquest'||match.side==='ash'&&match.mode==='stand')match.mode=modeFor(match.side)
   const phase=read('driver')==='stress'?'breach':read('phase') as Phase
   if(match.length==='slice'&&phases.indexOf(phase)>3)match.length='short'
   const value=read('role')
   if(infantry(value)&&value!=='raider')match.assault=value
   return {match,phase,look:match.assault?'raider' as const:value as Role,spawn:read('spawn') as Spawn,driver:read('driver') as 'none'|'match'|'stress'}
 }
}

