import {asset,portable} from '../asset'
import {army,kits,phases,soldier,assaultKits,infantry,type Assault,type Duration,type Match,type Mode,type Options,type Phase,type Role,type Side} from '../sim/core'
import {titles} from '../sim/director'
import {briefing,deploymentPortrait} from './briefing'
import type {Battle} from '../sim/battle'
import type {Spawn} from '../sim/battle'
import {abilityArt,clock,glyph,kbd,strokeWarning,bowWarning,shieldMark} from './glyph'
export type Panel='title'|'play'|'pause'|'help'|'options'|'heroes'|'result'|'debug'
const btn=(s:string,id:string,cls='')=>`<button class="action ${cls}" data-act="${id}">${s}</button>`
const header=(tag:string,title:string)=>`<div class="eyebrow">${tag}</div><h2>${title}</h2>`
const hints=[
 ['W A S D','Move relative to the camera'],['Mouse / arrows','Look around · V changes distance'],['Shift','Sprint or gallop'],['Space','Dodge in your movement direction'],
 ['Left click / J','Strike or fire. Hold to chain attacks.'],['Right click / K','Guard, parry on timing, or zoom a bow'],['R','Switch between blade and bow'],
 ['E','Climb a ladder. Hold to raise, repel or interact.'],['Shift + E','Drop over the open parapet'],['Q','Use your fighter’s special ability'],
 ['T','Map · Gold order, white arrow, teal Rohan, red Isengard'],['H','Spend 100 renown to play a champion'],['F','Regroup, or slide facing downhill as Liswen'],['M','Mount or dismount after the horn'],['U','Mute or restore sound'],['Esc / P','Pause, restart or adjust settings']
]
const select=(name:string,items:[string,string][],current:string,id:string)=>`<label class="entry"><span>${name}</span><select id="${id}">${items.map(([key,label])=>`<option value="${key}" ${current===key?'selected':''}>${label}</option>`).join('')}</select></label>`
const slider=(label:string,id:string,n:number,max=100)=>`<label class="entry"><span>${label} <output for="${id}">${Math.round(n)}%</output></span><input id="${id}" type="range" min="0" max="${max}" value="${n}"></label>`
export class Panels {
 debugSide:Side='ward'
 constructor(public root:HTMLElement,public debug:boolean){}
 draw(panel:Panel,b:Battle,m:Match,o:Options,prev:Panel){
   this.root.className='panels '+panel
   let html=''
   if(panel==='title'){
     html=briefing(m,this.debug)
   }else if(panel==='pause'){
     html=`<div class="sheet pause-sheet">
       ${header(army(b.m.side)+' &nbsp; / &nbsp; '+clock(b.time),'Battle paused')}
       <div class="pause-order">${glyph('flag')}<div><b>${b.d.objective().label}</b><p>${b.d.objective().hint}</p>
       ${b.d.tally?'<p>'+(b.d.raid?'Raids ':'Stands ')+b.d.raids+' / '+b.d.raidTarget+' · Assist a winning order before dawn. Complete its action or spend 1.5 seconds in the fight at the marker.</p>':''}</div></div>
       ${btn('Resume','resume','primary')}${btn('Controls','help')}${btn('Settings','options')}${btn('Restart battle','restart')}
       ${this.debug?btn('Dev picker · F2','debug'):''}${btn('Return to title','title','link')}
       </div>`
   }else if(panel==='help'){
     html=`<div class="sheet wide">
       ${header('Field guide','Controls')}
       <div class="help-grid">${hints.map(([a,z])=>`<div>${kbd(a)}<span>${z}</span></div>`).join('')}</div>
       <div class="key-signs">
         <span><svg viewBox="0 0 40 17">${strokeWarning}</svg>Melee</span>
         <span><svg viewBox="0 0 40 30">${bowWarning}</svg>Arrow</span>
         <span><svg viewBox="0 0 40 17">${strokeWarning}</svg>Cover courier</span>
         <span><svg viewBox="0 0 90 23">${shieldMark}</svg>Guarded</span>
       </div>
       <p>Face the warning and hold <em>K</em> with a melee weapon. Tap just before a swing lands to parry. For a gold warning, guard within four metres of the courier. To dodge an arrow, move sideways and press <em>Space</em>.</p>
       <p>Follow the gold diamond. A teal arrow leads to the next turn when the way is blocked. Help allies and carry out orders to earn renown. At 100, press <em>H</em>. Fallen champions return as soldiers.</p>
       ${btn('Back','back','primary')}
     </div>`
   }else if(panel==='options'){
     html=`<div class="sheet settings">
       ${header('Local settings','Options')}
       <div class="opts-grid"><section><h3>Display</h3>
       ${select('Quality',[['low','Low · 720p cap'],['balanced','Balanced · 1080p cap'],['high','High · native to 4K']],o.preset,'preset')}
       ${select('Edge smoothing',[['off','Off'],['fxaa','FXAA'],['msaa','4× MSAA']],o.aa,'aa')}
       ${select('Renderer',portable?[['webgl','WebGL 2 · Offline']]:[['auto','Recommended'],['webgl','WebGL 2'],['webgpu','WebGPU']],o.renderer,'renderer')}
       ${select('View · V',[['standard','Shoulder'],['close','Close'],['wide','Wide']],o.distance,'distance')}
       ${select('Battle map',[['yes','Show'],['no','Hide']],o.map?'yes':'no','map')}
       ${select('Combat tips',[['yes','Show'],['no','Hide']],o.hints?'yes':'no','hints')}
       </section><section><h3>Sound</h3>
       ${slider('Master','volume',o.volume*100)}
       ${slider('Music','music',o.music*100)}
       ${slider('SFX','sfx',o.sfx*100)}
       ${select('Mute · U',[['no','Off'],['yes','On']],o.mute?'yes':'no','mute')}
       <h3>Camera</h3>
       ${slider('Mouse speed','sensitivity',o.sensitivity*100,200)}
       ${slider('Shake','shake',o.shake*100)}
       </section></div>
       <p>Quality, edge smoothing and renderer changes reload the battlefield${prev==='pause'?' and restart this battle':''}.</p>
       ${btn('Apply','apply','primary')}${btn('Cancel','back','link')}
     </div>`
   }else if(panel==='heroes'){
     html=`<div class="sheet roster" style="--roles:${b.heroes.length}">${header('100 renown earned',b.ward?'Choose a champion':'Lead the assault')}
       <div class="champions">
       ${b.heroes.map((key,i)=>{
         const k=kits[key]
         return `<button class="champion" data-act="hero" data-val="${key}">
           <div class="portrait"><img src="${asset('/portraits/'+key+'.webp')}" alt="" onerror="this.style.visibility='hidden'">${kbd(String(i+1))}</div>
           <div class="champ-copy"><small>${k.title}</small><strong>${k.name}</strong>
           <b>${glyph(abilityArt[key])} ${k.ability}</b><p>${k.abilityInfo}</p></div>
         </button>`
       }).join('')}</div>
       <p>Deploy here. Return as a soldier on your next life.${b.ward&&b.phase!=='dawn'?' Ysra and Hildred arrive at first light.':''}</p>
       ${btn('Stay with the infantry','resume','link')}
     </div>`
   }else if(panel==='result'&&b.d.result){
     const r=b.d.result
     html=`<div class="sheet report"><img class="sun" src="${asset('/sun.svg')}" alt="">
       ${header(r.preview?'Field deployment':r.win?'Victory':'Defeat',r.title)}<p>${r.detail}</p>
       <div class="tally">${[['Time',clock(b.time)],['Orders',b.d.score+' / '+b.d.ledger.length],['Heroes',b.swaps],['Defeated',b.kills],['Deaths',b.deaths]].map(x=>`<div><b>${x[1]}</b><span>${x[0]}</span></div>`).join('')}</div>
       <p>${b.d.held?'The spillway survived.':b.field.broken?'The wall was breached.':'The wall held.'} ${b.m.length!=='slice'?b.ward?b.d.saved+' of 9 escorted to safety. '+b.d.treated+' wounded recovered.':b.d.lost+' of 9 retreating guards stopped.':''}</p>
       ${btn('Fight again','restart','primary')}${btn('Change sides or battle','title','link')}
     </div>`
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
       ${select('Rules',[['chronicle','Chronicle'],['free','What If']],match.mode,'dbg-mode')}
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
 read(id:string){return this.root.querySelector<HTMLInputElement>('#'+id)!.value}
 config():Options{return {preset:this.read('preset') as Options['preset'],aa:this.read('aa') as Options['aa'],renderer:this.read('renderer') as Options['renderer'],distance:this.read('distance') as Options['distance'],map:this.read('map')==='yes',hints:this.read('hints')==='yes',sensitivity:Math.max(.05,+this.read('sensitivity')/100),volume:+this.read('volume')/100,music:+this.read('music')/100,sfx:+this.read('sfx')/100,mute:this.read('mute')==='yes',shake:+this.read('shake')/100}}
 deployment(){
   const read=(id:string)=>this.read('dbg-'+id)
   const match:Match={side:read('side') as Side,mode:read('mode') as Mode,length:read('length') as Duration,seed:Math.abs(parseInt(read('seed'))|0)||137,density:+read('density')}
   const phase=read('driver')==='stress'?'breach':read('phase') as Phase
   if(match.length==='slice'&&phases.indexOf(phase)>3)match.length='short'
   const value=read('role')
   if(infantry(value)&&value!=='raider')match.assault=value
   return {match,phase,look:match.assault?'raider' as const:value as Role,spawn:read('spawn') as Spawn,driver:read('driver') as 'none'|'match'|'stress'}
 }
}

