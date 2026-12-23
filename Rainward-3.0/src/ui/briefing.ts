import {asset} from '../asset'
import {army,kits,assaultKits,infantry,type Match,type Duration,type Side,type Assault,type Role} from '../sim/core'
import {challenges,omenOf,omens,type Challenge} from '../sim/saga'
import type {Book} from '../sim/ascent'
import {rules} from './saves'
import {glyph,kbd} from './glyph'

const durationLabel:Record<Duration,string>={slice:'Breach',short:'Quick siege',full:'Full siege'}
const durationTime:Record<Duration,string>={slice:'3–5 min',short:'6–9 min',full:'~30 min'}
const unit=(b:Match)=>b.side==='ward'?'warden':b.assault??'raider'
const loadout=(k:Assault|'warden')=>k==='warden'?kits.warden:assaultKits[k]
const companies:Assault[]=['raider','pikeman','climber']
const short:Partial<Record<Assault|'warden',string>>={warden:'Sword and shield',raider:'Shield',pikeman:'Pike',climber:'Climber'}
const option=(key:string,value:string,on:boolean,body:string)=>`<button class="pick${on?' on':''}" data-act="${key}" data-val="${value}" aria-pressed="${on}">${body}</button>`
const art=(key:string)=>`<img class="fighter-art" src="${asset('/portraits/'+key+'.webp')}" alt="">`
/** What the title shows beside the match itself. */
export interface Eve{saga:boolean;unspent:number;book:Book}
function mission(m:Match){
 const def=m.side==='ward'
 if(m.mode==='conquest')return m.length==='slice'?'Shield the firebrand and break the wall. Win orders and raid stores until Rohan’s resolve gives way.':
   'Win orders and raid Rohan’s stores to break its resolve. Take the Hornburg before dawn.'
 if(m.length==='slice'){
   if(m.mode==='free')return def?'Stop the firebrand to save the wall. Secure more orders than Isengard to win.':'Shield the firebrand to break the wall. Secure more orders than Rohan to win.'
   return 'Fight from the first arrow through the breach. The side that wins the most orders takes the sector.'
 }
 if(m.mode==='free')return 'The wall can stand. Either army can win on orders. Each victory at dawn counts twice.'
 return def?'Hold the wall, fall back to the Hornburg and ride out at dawn. Help win 45% of the orders before first light to claim the victory.':'Rohan holds the Hornburg at dawn. Help win 45% of the orders before then to claim a raid victory.'
}
export function briefing(m:Match,debug:boolean,eve:Eve){
 const side=(value:Side,tag:string)=>option('side',value,m.side===value,`${glyph(value)}<span>${army(value)}<small>${tag}</small></span>`)
 const key=unit(m),k=loadout(key),ward=m.side==='ward'
 const omen=omens[omenOf(m.seed)],trial=m.challenge??'soldier'
 const battalion=ward?'Deeping Wall garrison':'Uruk-hai assault company'
 return `<div class="title-left">
     <header class="brand">
       <div class="sunline"><i></i><img src="${asset('/sun.svg')}" alt=""><i></i></div>
       <div class="subtitle">Rainward <span class="edition">3.0</span></div>
       <h1>Helm’s Deep</h1>
     </header>
     <div class="loadout">
       <div class="label">Choose your side</div>
       <div class="choice camps" role="group" aria-label="Army">
         ${side('ward','Defend the fortress')}${side('ash','Storm the wall')}
       </div>
       <div class="label">Battle length</div>
       <div class="choice lengths" role="group" aria-label="Battle length">
         ${(['slice','short','full'] as const).map(k=>option('length',k,m.length===k,`${durationLabel[k]}<small>${durationTime[k]}</small>`)).join('')}
       </div>
       <div class="label split">Challenge<em>${challenges[trial].info}</em></div>
       <div class="choice trials" role="group" aria-label="Challenge">
         ${(Object.keys(challenges) as Challenge[]).map(k=>option('challenge',k,trial===k,challenges[k].name)).join('')}
       </div>
       <div class="choice modes" role="group" aria-label="Battle rules">
         ${rules[m.side].map(([mode,name])=>option('mode',mode,m.mode===mode,mode==='conquest'?name+'<small>The Hornburg can fall</small>':name)).join('')}
       </div>
       <p class="mission" aria-live="polite">${mission(m)}</p>
       <button class="action primary" data-act="start">${glyph('sword')}Enter battle${glyph('arrow')}</button>
       <div class="under">
         <button class="action link" data-act="tree">${glyph('rise')}Champions${eve.unspent?`<b class="count" title="Upgrades to choose">${eve.unspent}</b>`:''}</button>
         <button class="action link" data-act="help">${glyph('map')}Controls</button>
         <button class="action link" data-act="options">${glyph('settings')}Settings</button>
         ${debug?'<button class="action link" data-act="debug">F2 · Deploy</button>':''}
       </div>
     </div>
    </div>
    <section class="company-card ${m.side}" aria-label="Starting infantry">
     ${eve.saga?`<div class="omen">${glyph('moon')}<div aria-live="polite"><small>Tonight’s omen</small><strong>${omen.name}</strong><p>${omen.info}</p></div>
       <button class="action" data-act="night">${glyph('again')}Another night</button></div>`:''}
     <div class="troop">
       <div class="bust">${art(key)}</div>
       <div class="company-copy">
         <h2>${battalion}</h2>
         <strong>${k.name}</strong>
         <span>${kbd('Q')} ${k.ability}</span>
         <p>${k.abilityInfo}</p>
       </div>
     </div>
     ${ward?'':`<div class="choice troops" role="group" aria-label="Infantry class">
       ${companies.map(q=>option('assault',q,q===key,short[q]!)).join('')}
     </div>`}
     <p class="earn">${glyph('rally')} Win renown in battle, then press ${kbd('H')} to lead a champion.</p>
   </section>`
}

export function deploymentPortrait(key:Role|Assault){
 const k=key==='warden'||!infantry(key)?kits[key]:assaultKits[key]
 return `<div class="role-image">${art(key)}</div>
   <div class="eyebrow">${k.title}</div><h3>${k.name}</h3>
   <div class="ability-label">${kbd('Q')}${k.ability}</div>
   <p>${k.abilityInfo}</p>`
}

