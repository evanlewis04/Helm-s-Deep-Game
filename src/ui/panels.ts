import {asset,portable} from '../asset'
import {army,kits,phases,soldier,type Duration,type Match,type Mode,type Options,type Phase,type Role,type Side} from '../sim/core'
import {titles} from '../sim/director'
import type {Battle} from '../sim/battle'
import type {Spawn} from '../sim/battle'
import {abilityArt,clock,glyph,kbd,strokeWarning,bowWarning,shieldMark} from './glyph'
export type Panel='title'|'play'|'pause'|'help'|'options'|'heroes'|'result'|'debug'
const labels:Record<Duration,string>={slice:'Breach',short:'Quick siege',full:'Full battle'}
const lengths:Record<Duration,string>={slice:'3–5 min',short:'6–8 min',full:'~30 min'}
const line=(s:string)=>`<div class="rule"><span></span>${s}<span></span></div>`
const pill=(name:string,key:string,val:string,on=false,content='')=>`<button class="pick ${on?'on':''}" data-act="${key}" data-val="${val}" aria-pressed="${on}">${name}${content}</button>`
const btn=(s:string,id:string,cls='')=>`<button class="action ${cls}" data-act="${id}">${s}</button>`
const header=(tag:string,title:string)=>`<div class="eyebrow">${tag}</div><h2>${title}</h2>`
const logos=`<div class="brand"><div class="sunline"><i></i><img src="${asset('/sun.svg')}" alt=""><i></i></div><h1>Rainward</h1><div class="subtitle">The Siege of Greywake</div></div>`
const hints=[
 ['W A S D','Move relative to the camera'],['Mouse / arrows','Look around'],['Shift','Sprint or gallop'],['Space','Dodge in your movement direction'],
 ['Left click / J','Strike or fire. Hold to chain attacks.'],['Right click / K','Guard, parry on timing, or zoom a bow'],['R','Switch between blade and bow'],
 ['E','Climb a ladder. Hold to raise, repel or interact.'],['Shift + E','Drop over the open parapet'],['Q','Use your fighter’s special ability'],
 ['H','Spend a full renown bar to become a hero'],['F','Rejoin on a new front or slide as Kesh on stairs'],['M','Mount or dismount after the horn'],['Esc / P','Pause, restart or adjust settings']
]
const select=(name:string,items:[string,string][],current:string,id:string)=>`<label class="entry"><span>${name}</span><select id="${id}">${items.map(([key,label])=>`<option value="${key}" ${current===key?'selected':''}>${label}</option>`).join('')}</select></label>`
const slider=(label:string,id:string,n:number,max=100)=>`<label class="entry"><span>${label}</span><input id="${id}" type="range" min="0" max="${max}" value="${n}"></label>`
export class Panels {
 debugSide:Side='ward'
 constructor(public root:HTMLElement,public debug:boolean){}
 draw(panel:Panel,b:Battle,m:Match,o:Options,prev:Panel){
   const def=m.side==='ward'
   this.root.className='panels '+panel
   let html=''
   if(panel==='title'){
     const side=(q:Side,tag:string)=>pill(`${glyph(q)}<span>${army(q)}<small>${tag}</small></span>`,'side',q,m.side===q)
     const mission=m.length==='slice'?'Fight from the first arrow to the battle for the breach. Most orders wins.':m.mode==='free'?'Either army can win. Control the field and decide the fate of the wall.':def?'The city stands at dawn. Save your company and hold the line.':'Help take 45% of orders before dawn to win your raid. The city will stand.'
     html=`<div class="title-left">
       ${logos}
       <div class="loadout">
         <div class="label">Choose your side</div>
         <div class="choice camps">${side('ward','Defend the fortress')}${side('ash','Storm the wall')}</div>
         <div class="label">Battle length</div>
         <div class="choice lengths">${(['slice','short','full'] as Duration[]).map(k=>pill(labels[k],'length',k,m.length===k,`<small>${lengths[k]}</small>`)).join('')}</div>
         <div class="choice modes">${pill('Chronicle','mode','chronicle',m.mode==='chronicle')}${pill('What If','mode','free',m.mode==='free')}</div>
         <p class="mission">${mission}</p>
         ${btn(`${glyph('sword')} Enter battle ${glyph('arrow')}`,'start','primary')}
         <div class="under">${btn(glyph('map')+' Controls','help','link')}${btn(glyph('settings')+' Settings','options','link')}${this.debug?btn('F2 · Dev','debug','link'):''}</div>
       </div>
     </div>
     <div class="title-stamp">${line('Greywake')}<div>First watch</div></div>`
   }else if(panel==='pause'){
     html=`<div class="sheet pause-sheet">
       ${header(army(b.m.side)+' &nbsp; / &nbsp; '+clock(b.time),'Battle paused')}
       <div class="pause-order">${glyph('flag')}<div><b>${b.d.objective().label}</b><p>${b.d.objective().hint}</p>
       ${b.d.raid?'<p>Raids '+b.d.raids+' / '+b.d.raidTarget+' · Assist a winning order before dawn. Complete its action or spend 1.5 seconds in the fight at the marker.</p>':''}</div></div>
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
       <p>Follow the gold diamond. Use the side passage when the gate is barred. Earn renown by helping allies and securing objectives. At 100, press <em>H</em>. Fallen heroes return as infantry.</p>
       ${btn('Back','back','primary')}
     </div>`
   }else if(panel==='options'){
     html=`<div class="sheet settings">
       ${header('Local settings','Options')}
       ${select('Quality',[['low','Low · 720p cap'],['balanced','Balanced · 1080p cap'],['high','High · native to 4K']],o.preset,'preset')}
       ${select('Edge smoothing',[['off','Off'],['fxaa','FXAA'],['msaa','4× MSAA']],o.aa,'aa')}
       ${select('Renderer',portable?[['webgl','WebGL 2 · Offline']]:[['auto','Recommended'],['webgl','WebGL 2'],['webgpu','WebGPU']],o.renderer,'renderer')}
       ${slider('Sound','volume',o.volume*100)}
       ${slider('Mouse speed','sensitivity',o.sensitivity*100,200)}
       ${slider('Camera shake','shake',o.shake*100)}
       ${select('Combat tips',[['yes','Show'],['no','Hide']],o.hints?'yes':'no','hints')}
       <p>Controls and sound update on apply. Graphics changes reload the battlefield${prev==='pause'?' and restart this battle':''}.</p>
       ${btn('Apply','apply','primary')}${btn('Cancel','back','link')}
     </div>`
   }else if(panel==='heroes'){
     html=`<div class="sheet roster">${header('100 renown earned','Choose a champion')}
       <div class="champions">
       ${b.heroes.map((key,i)=>{
         const k=kits[key]
         return `<button class="champion" data-act="hero" data-val="${key}">
           <div class="portrait"><img src="${asset('/portraits/'+key+'.webp')}" alt="" onerror="this.style.visibility='hidden'">${kbd(String(i+1))}</div>
           <div class="champ-copy"><small>${k.title}</small><strong>${k.name}</strong>
           <b>${glyph(abilityArt[key])} ${k.ability}</b><p>${k.abilityInfo}</p></div>
         </button>`
       }).join('')}</div>
       <p>Deploy here. Return as a soldier on your next life.${b.ward&&b.phase!=='dawn'?' Vela arrives at first light.':''}</p>
       ${btn('Stay with the infantry','resume','link')}
     </div>`
   }else if(panel==='result'&&b.d.result){
     const r=b.d.result
     html=`<div class="sheet report"><img class="sun" src="${asset('/sun.svg')}" alt="">
       ${header(r.win?'Victory':'Defeat',r.title)}<p>${r.detail}</p>
       <div class="tally">${[['Time',clock(b.time)],['Orders',b.d.score+' / '+b.d.ledger.length],['Heroes',b.swaps],['Defeated',b.kills],['Deaths',b.deaths]].map(x=>`<div><b>${x[1]}</b><span>${x[0]}</span></div>`).join('')}</div>
       <p>${b.d.held?'The spillway survived.':b.field.broken?'The wall was breached.':'The wall held.'} ${b.m.length!=='slice'?b.ward?b.d.saved+' of 9 escorted to safety. '+b.d.treated+' wounded recovered.':b.d.lost+' of 9 retreating guards stopped.':''}</p>
       ${btn('Fight again','restart','primary')}${btn('Change sides or battle','title','link')}
     </div>`
   }else if(panel==='debug'&&this.debug){
     const side=this.debugSide=b.m.side
     const options=(list:string[]):[string,string][]=>list.map(k=>[k,k[0].toUpperCase()+k.slice(1)])
     html=`<div class="sheet debug-panel">${header('Local developer tools','Field deployment')}
       ${select('Company',[['ward','Dawn Guard'],['ash','Ash Host']],side,'dbg-side')}
       ${select('Character',this.roles(side),b.player.role,'dbg-role')}
       ${select('Phase',phases.map(p=>[p,titles[p]]),b.phase,'dbg-phase')}
       ${select('Spawn',options(['order','wall','field','gate','keep','courtyard','ford']),'order','dbg-spawn')}
       ${select('Rules',[['chronicle','Chronicle'],['free','What If']],b.m.mode,'dbg-mode')}
       ${select('Length',[['slice','Breach'],['short','Quick siege'],['full','Full battle']],b.m.length,'dbg-length')}
       ${select('Crowd size',[['0.5','Sparse · 50%'],['1','Standard · 100%'],['1.4','Dense · 140%'],['1.8','Stress · 180%']],String(b.m.density),'dbg-density')}
       <label class="entry"><span>Seed</span><input type="number" step="1" min="1" max="2147483647" id="dbg-seed" value="${b.m.seed}"></label>
       ${select('Controller',[['none','Player'],['match','Seeded replay'],['stress','Breach stress test']],'none','dbg-driver')}
       <p>Deploy resets the test. F3 shows performance. F4 hides the HUD. F6 takes control of a replay.</p>
       ${btn('Deploy','deploy','primary')}${btn('Cancel','back','link')}
     </div>`
   }
   this.root.innerHTML=html
   const selectSide=this.root.querySelector<HTMLSelectElement>('#dbg-side')
   if(selectSide)selectSide.onchange=()=>{
     const r=this.root.querySelector<HTMLSelectElement>('#dbg-role')!
     r.innerHTML=this.roles(selectSide.value as Side).map(([id,name])=>`<option value="${id}">${name}</option>`).join('')
   }
 }
 roles(s:Side):[string,string][]{return Object.entries(kits).filter(([k,v])=>v.side===s).map(([k,v])=>[k,v.name])}
 read(id:string){return this.root.querySelector<HTMLInputElement>('#'+id)!.value}
 config():Options{return {preset:this.read('preset') as Options['preset'],aa:this.read('aa') as Options['aa'],renderer:this.read('renderer') as Options['renderer'],hints:this.read('hints')==='yes',sensitivity:Math.max(.05,+this.read('sensitivity')/100),volume:+this.read('volume')/100,shake:+this.read('shake')/100}}
 deployment(){
   const read=(id:string)=>this.read('dbg-'+id)
   const match:Match={side:read('side') as Side,mode:read('mode') as Mode,length:read('length') as Duration,seed:Math.abs(parseInt(read('seed'))|0)||137,density:+read('density')}
   const phase=read('driver')==='stress'?'breach':read('phase') as Phase
   if(match.length==='slice'&&phases.indexOf(phase)>3)match.length='short'
   return {match,phase,look:read('role') as Role,spawn:read('spawn') as Spawn,driver:read('driver') as 'none'|'match'|'stress'}
 }
}

