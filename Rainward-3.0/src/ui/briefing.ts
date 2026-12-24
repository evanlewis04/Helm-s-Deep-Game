import {say} from '../bindings'
import type {Waiting} from './keep'
import {asset} from '../asset'
import {inApp} from '../shell'
import {army,kits,assaultKits,infantry,type Match,type Duration,type Side,type Assault,type Role} from '../sim/core'
import {challenges,omenOf,omens,type Challenge} from '../sim/saga'
import {plans,planOf} from '../sim/night'
import {worth} from '../sim/saga'
import type {Book,Champion} from '../sim/ascent'
import {durationLabel,list,number,omenText,percent} from './pages'
import type {Day} from './annals'
import {rules,unsaved,UNSAVED} from './saves'
import {glyph,kbd} from './glyph'

const durationTime:Record<Duration,string>={slice:'3–5 min',short:'6–9 min',full:'~30 min'}
const unit=(b:Match)=>b.side==='ward'?'warden':b.assault??'raider'
const loadout=(k:Assault|'warden')=>k==='warden'?kits.warden:assaultKits[k]
const companies:Assault[]=['raider','pikeman','climber']
const short:Partial<Record<Assault|'warden',string>>={warden:'Sword and shield',raider:'Shield',pikeman:'Pike',climber:'Climber'}
const option=(key:string,value:string,on:boolean,body:string)=>`<button class="pick${on?' on':''}" data-act="${key}" data-val="${value}" aria-pressed="${on}">${body}</button>`
const art=(key:string)=>`<img class="fighter-art" src="${asset('/portraits/'+key+'.webp')}" alt="">`
/** What the title shows beside the match itself. */
export interface Eve{saga:boolean;unspent:number;book:Book
 /** Burdens and the battle of the day wait until one battle has been fought. */
 seasoned?:boolean
 /** Champions whose upgrades came back with this version, until the tree is opened. */
 freed?:Champion[]
 /** Ranks came out differently, whoever's upgrades came back. */
 moved?:boolean
 /** The night was picked from the journal. */
 again?:boolean
 /** How today's battle has gone so far. */
 day?:Day
 /** A battle left in the middle. */
 waiting?:Waiting|null}
function mission(m:Match){
 const def=m.side==='ward'
 if(m.mode==='conquest')return m.length==='slice'?'Shield the firebrand and break the wall. Win orders and raid stores until Rohan’s resolve gives way.':
   'Win orders and raid Rohan’s stores to break its resolve. Take the Hornburg before dawn.'
 if(m.mode==='stand')return m.length==='slice'?'Win orders, save stores and fell captains until the host’s fury is spent. Break it before the breach is lost.':
   'Win orders, save stores and fell captains to spend the host’s fury. Break it before dawn ends, and never lose the last door.'
 if(m.length==='slice'){
   const solo=!!challenges[m.challenge??'soldier'].strict
   if(m.mode==='free')return (def?'Stop the firebrand to save the wall. Secure more orders than Isengard to win.':'Shield the firebrand to break the wall. Secure more orders than Rohan to win.')+(solo?' Only orders you help with count for you.':'')
   return 'Fight from the first arrow through the breach. The side that wins the most orders takes the sector.'+(solo?' Only orders you help with count for you.':'')
 }
 const terms=challenges[m.challenge??'soldier'],share=Math.round(terms.quota[m.side]*100)+'%'
 if(m.mode==='free')return 'The wall can stand. Either army can win on orders. Each victory at dawn counts twice.'+(terms.strict?' You must also help win '+share+' of the orders before first light.':'')
 return def?'Hold the wall, fall back to the Hornburg and ride out at dawn. Help win '+share+' of the orders before first light to claim the victory.':'Rohan holds the Hornburg at dawn. Help win '+share+' of the orders before then to claim a raid victory.'
}
const nightly=(m:Match,eve:Eve)=>`<div class="nightly">
     <button class="action" data-act="burdens">${glyph('maul')}<span>Burdens<small>${m.burdens?.length?m.burdens.length+(m.burdens.includes('plain')?' · up to +':' · +')+percent(worth(m.burdens,m.challenge??'soldier'))+' experience':'None'}</small></span></button>
     <button class="action" data-act="daily">${glyph('sun')}<span>Battle of the day<small>${eve.day?'Your best '+number(eve.day.score):'Not fought yet'}</small></span></button></div>`
export function briefing(m:Match,debug:boolean,eve:Eve){
 const side=(value:Side,tag:string)=>option('side',value,m.side===value,`${glyph(value)}<span>${army(value)}<small>${tag}</small></span>`)
 const key=unit(m),k=loadout(key),ward=m.side==='ward'
 const omen=omens[omenOf(m.seed)],plan=plans[planOf(m.seed)],trial=m.challenge??'soldier'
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
         ${rules[m.side].map(([mode,name])=>option('mode',mode,m.mode===mode,mode==='conquest'?name+'<small>The Hornburg can fall</small>':mode==='stand'?name+'<small>Break the host or lose</small>':name)).join('')}
       </div>
       <p class="mission" aria-live="polite">${mission(m)}</p>
       ${eve.waiting?`<div class="either"><button class="action primary" data-act="carry-on">${glyph('sword')}Resume battle</button><button class="action" data-act="start">New battle</button></div>
       <p class="waits">${eve.waiting.side==='ward'?'Rohan':'Isengard'} · ${eve.waiting.name} · ${eve.waiting.fought} fought. A new battle ends this one.</p>`:
       `<button class="action primary" data-act="start">${glyph('sword')}Enter battle${glyph('arrow')}</button>`}
       <div class="under">
         <button class="action link" data-act="tree">${glyph('rise')}Champions${eve.unspent?`<b class="count" title="Upgrades to choose">${eve.unspent}</b>`:''}</button>
         <button class="action link" data-act="journal">${glyph('book')}Journal</button>
         <button class="action link" data-act="help">${glyph('map')}Controls</button>
         <button class="action link" data-act="options">${glyph('settings')}Settings</button>
         ${inApp?`<button class="action link" data-act="quit">${glyph('door')}Quit</button>`:''}
         ${debug?'<button class="action link" data-act="debug">F2 · Deploy</button>':''}
       </div>
     </div>
    </div>
    <section class="company-card ${m.side}" aria-label="Starting infantry">
     ${eve.saga?`<div class="omen">${glyph('moon')}<div aria-live="polite"><small>${eve.again?'A night from your journal':'Tonight’s omen'}</small><strong>${omen.name}</strong><p>${omenText(omen.info,eve.again)}</p>
         <small class="plan">${ward?'The host’s plan':'Our plan'}</small><strong>${plan.name}</strong><p>${plan.info[m.side]}</p></div>
       <button class="action" data-act="night">${glyph('again')}Another night</button></div>`:''}${eve.saga&&eve.seasoned?nightly(m,eve):''}
     <div class="troop">
       <div class="bust">${art(key)}</div>
       <div class="company-copy">
         <h2>${battalion}</h2>
         <strong>${k.name}</strong>
         <span>${kbd('Q')} ${k.ability}</span>
         <p>${say(k.abilityInfo)}</p>
       </div>
     </div>
     ${ward?'':`<div class="choice troops" role="group" aria-label="Infantry class">
       ${companies.map(q=>option('assault',q,q===key,short[q]!)).join('')}
     </div>`}
     ${unsaved.size?`<p class="earn unsaved">${UNSAVED}</p>`:''}
     ${eve.moved&&!eve.freed?.length?'<div class="earn changed"><span>Ranks and upgrades have changed. A champion now holds seven upgrades.</span><button class="action" data-act="amend">Open</button></div>':
       eve.freed?.length?`<div class="earn changed"><span>Upgrades have changed. ${list(eve.freed.map(c=>kits[c].name.split(' ')[0]))} ${eve.freed.length>1?'have theirs':'has all of them'} back to choose again.</span><button class="action" data-act="amend">Open</button></div>`:
       unsaved.size?'':`<p class="earn">${glyph('rally')} Win renown in battle, then press ${kbd('H')} to lead a champion.</p>`}
   </section>`
}

export function deploymentPortrait(key:Role|Assault){
 const k=key==='warden'||!infantry(key)?kits[key]:assaultKits[key]
 return `<div class="role-image">${art(key)}</div>
   <div class="eyebrow">${k.title}</div><h3>${k.name}</h3>
   <div class="ability-label">${kbd('Q')}${k.ability}</div>
   <p>${say(k.abilityInfo)}</p>`
}

