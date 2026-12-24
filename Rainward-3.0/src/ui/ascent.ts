import {asset} from '../asset'
import {kits,type Side} from '../sim/core'
import {above,branches,champions,open,PICKS,rankAt,reward,rival,spare,TOP_RANK,trees,type Book,type Branch,type Champion,type Perk,type Traits} from '../sim/ascent'
import {abilityArt,glyph,kbd} from './glyph'
import {faces} from './gear'

/** The upgrade tree as a page of HTML. It reads a book and never changes
 * one. The page around it owns the clicks and decides whose book it is. */
export interface TreeState{
 who:Champion
 /** One champion in battle. Every champion of the side elsewhere. */
 list:Champion[]
 book:Book
 /** Refunds wait until the battle is over. */
 refund:boolean
 /** A daily battle lends its champions. Nothing here can be changed. */
 lent?:boolean
 /** Plain hands: what is learned here counts for nothing, tonight or in the next battle. */
 bare?:''|'tonight'|'in your next battle'
 note?:string
 /** The step just learned, for a brief flare. */
 just?:string
}
export const companyOf=(side:Side)=>champions.filter(c=>kits[c].side===side)
export const portrait=(who:string)=>`<img src="${asset('/portraits/'+who+'.webp')}" alt="" onerror="this.parentElement.classList.add('bare');this.remove()">`
export const standing=(book:Book,who:Champion)=>({...rankAt(book[who]?.xp??0),points:spare(book[who])})
export const unspent=(book:Book,side:Side)=>companyOf(side).reduce((n,c)=>n+spare(book[c]),0)
export const points=(n:number)=>n+(n===1?' upgrade':' upgrades')
/** Experience into the present rank, as people read it. */
export const xpText=(r:{rank:number;into:number;need:number})=>r.rank>=TOP_RANK?'Highest rank':Math.floor(r.into)+' / '+r.need+' xp'

const weapon:Record<Champion,string>={vark:'axes',rusk:'bow',gorv:'quake',serin:'sword',kesh:'bow',tor:'quake',vela:'staff',rider:'pole'}
/** The first match names the step. Signature effects come before numbers. */
const marks:[keyof Traits,string][]=[['counter','answer'],['crush','maul'],['fury','rage'],['last','candle'],['gust','wind'],['renew','crown'],['haul','feast'],
 ['bolts','volley'],['pierce','pierce'],['burn','fire'],['parry','arms'],['leech','drop'],['finish','skull'],
 ['cleave','sweep'],['reach','long'],['haste','swift'],['armour','plate'],['regen','leaf'],['speed','boot'],['hp','heart'],
 ['cool','glass'],['span','ring'],['power','star'],['dread','banner'],['sway','flag'],['band','host'],['spoils','chest'],['hand','hand']]
export function perkIcon(who:Champion,p:Perk){
 if(p.fx.echo)return abilityArt[who]
 return marks.find(([k])=>p.fx[k])?.[1]??weapon[who]
}
export function branchName(who:Champion,branch:Branch):[name:string,kind:string,icon:string]{
 const ash=kits[who].side==='ash'
 return branch==='arms'?['Arms','Weapon',weapon[who]]:branch==='might'?['Might','Body','might']:
   branch==='gift'?[kits[who].ability,'Special',abilityArt[who]]:ash?['Raiding','Plunder and dread','raid']:['Duty','Orders and stores','keep']
}
const numeral=['I','II','III']
/** What a rank brings, to follow a colon. */
export const brings=(who:Champion,rank:number)=>reward(who,rank).join(', ').replace(/^A/,'a')
/** Why a step cannot be learned now, for whoever tries. */
export function refusal(s:TreeState,id:string){
 const {who,book}=s,p=trees[who].find(q=>q.id===id)!,now=open(who,book[who],id)
 if(s.lent)return 'These champions are lent as they are. Your own upgrades are safe.'
 if(s.bare==='tonight')return 'Champions fight without upgrades tonight.'
 return now==='learned'?p.name+' is already learned.':
   now==='shut'?(s.refund?'Give back '+rival(who,p)!.name+' to take this instead.':'Closed by '+rival(who,p)!.name+'. You can give that back after the battle.'):
   now==='full'?'You hold all seven. '+(s.refund?'Give one back to take this.':'You can give one back after the battle.'):
   now==='locked'?'Learn the step before '+p.name+' first.':'Gain a rank to learn '+p.name+'.'
}
function step(who:Champion,p:Perk,state:TreeState,col:number){
 const now=open(who,state.book[who],p.id),fixed=state.lent&&now!=='learned'
 const word=fixed?'':{learned:'Learned',ready:'Learn',poor:'Needs a rank',locked:'After step '+numeral[p.tier-2],shut:'Closed',full:'Seven held'}[now]
 const mark=fixed?'':{learned:'check',ready:'rise',poor:'',locked:'lock',shut:'lock',full:''}[now]
 // The two sides of the fork stand one above the other, so each has a row.
 return `<li class="${now}${p.fork==='b'?' other':''}${state.just===p.id?' just':''}">
   <button data-act="learn" data-val="${p.id}" data-cell="${col}-${p.tier+(p.fork==='b'?1:0)}" aria-disabled="${now!=='ready'}">
     <span class="medal">${glyph(perkIcon(who,p))}</span>
     <span class="perk-name"><small>${numeral[p.tier-1]}${word?` <i>${mark?glyph(mark):''}${word}</i>`:''}</small>${p.name}</span>
     <span class="perk-info">${p.info}</span>
   </button>${state.refund&&now==='learned'&&!above(who,state.book[who],p.id)?`<button class="undo" data-act="giveback" data-val="${p.id}" title="Give back ${p.name}" aria-label="Give back ${p.name}">${glyph('again')}</button>`:''}</li>`
}
export function treeView(state:TreeState){
 const {who,book,list}=state,k=kits[who],r=standing(book,who),spent=book[who]?.perks.length??0
 const tabs=list.length<2?'':`<div class="tree-tabs" role="tablist" aria-label="Champion">${list.map((c,i)=>{
   const s=standing(book,c)
   return `<button role="tab" class="tab${c===who?' on':''}" data-act="champion" data-val="${c}" aria-selected="${c===who}">
     <span class="face">${glyph(kits[c].side,'behind')}${portrait(c)}</span><span class="tab-name">${kits[c].name}<small>Rank ${s.rank}</small></span>${s.points?`<b title="${points(s.points)} to choose">${s.points}</b>`:''}<i>${i+1}</i></button>`
 }).join('')}</div>`
 return `<div class="sheet tree ${k.side}${tabs?' tabbed':''}">
   ${tabs}
   <div class="tree-body">
     <aside class="tree-hero">
       <div class="tree-art">${glyph(k.side,'behind')}${portrait(who)}</div>
       <div class="tree-who"><div class="eyebrow">${k.title}</div><h2>${k.name}</h2>
       <div class="rank"><b>${r.rank}</b><div><span>Rank</span><div class="bar"><i style="width:${(100*r.into/r.need).toFixed(1)}%"></i></div><small>${xpText(r)}</small></div></div>
       ${state.lent?`<p class="purse some">Lent for tonight</p><p>What you earn goes to your own ${k.name.split(' ')[0]}. Your own upgrades are safe.</p>`:
         `${r.points?`<p class="purse some"><b>${r.points}</b> ${r.points===1?'upgrade':'upgrades'} to choose</p>`:''}
         <p>Seven upgrades · ${PICKS-spent?PICKS-spent+' left':'all chosen'}</p>
         ${state.bare?`<p class="bare">Champions fight without upgrades ${state.bare}.</p>`:''}
         ${r.rank<TOP_RANK?`<p>Rank ${r.rank+1} brings: ${brings(who,r.rank+1)}</p>`:''}
         <p class="how">Step III is a choice of two. Lead ${k.name.split(' ')[0]} in battle to earn experience.</p>`}</div>
     </aside>
     <div class="paths">${branches.map((branch,col)=>{
       const [name,kind,icon]=branchName(who,branch)
       return `<section class="path ${branch}"><header>${glyph(icon)}<div><h3>${name}</h3><small>${kind}</small></div></header>
         <ol>${trees[who].filter(p=>p.branch===branch).map(p=>step(who,p,state,col)).join('')}</ol></section>`
     }).join('')}</div>
   </div>
   <footer class="tree-foot">${faces(false)}<p aria-live="polite">${state.note??(state.lent?`${kbd('Arrows')} Look around`:`${kbd('Arrows')} Move &nbsp; ${kbd('Enter')} Learn${state.refund&&spent?` &nbsp; ${kbd('Backspace')} Give back`:''}`)}</p>
     ${state.refund?`<button class="action link" data-act="refund" ${spent?'':'disabled'}>${glyph('again')}Give back all</button>`:''}
     <button class="action" data-act="close-tree">Done ${kbd('B')}</button></footer>
 </div>`
}
/** Arrow keys walk whatever is laid out in cells, column and row. Sideways
 * goes round, up and down stop at the ends. Returns whether the key was used. */
export function walkTree(root:HTMLElement,key:string){
 const move:{[key:string]:[number,number]}={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}
 const by=move[key]
 if(!by)return false
 const cells=[...root.querySelectorAll<HTMLElement>('[data-cell]')].map(el=>({el,at:el.dataset.cell!.split('-').map(Number)}))
 if(!cells.length)return false
 const on=cells.find(c=>c.el===document.activeElement),last=(i:number,of=cells)=>Math.max(...of.map(c=>c.at[i]))
 const cols=last(0)+1,col=on?(on.at[0]+by[0]+cols)%cols:0,rows=cells.filter(c=>c.at[0]===col)
 if(!on){(cells.find(c=>c.el.classList.contains('on'))??cells[0]).el.focus({preventScroll:true});return true}
 const row=Math.max(1,Math.min(last(1,rows),on.at[1]+by[1]))
 rows.find(c=>c.at[1]===row)?.el.focus({preventScroll:true})
 return true
}
/** Start on something worth choosing, or on the step just taken. */
export function focusTree(root:HTMLElement,id?:string){
 const el=id&&root.querySelector<HTMLElement>(`[data-val="${id}"]`)||root.querySelector<HTMLElement>('.path .ready button')||root.querySelector<HTMLElement>('.path button')
 el?.focus({preventScroll:true})
}
