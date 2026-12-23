import {asset} from '../asset'
import {kits,type Side} from '../sim/core'
import {branches,champions,open,rankAt,spare,TOP_RANK,trees,type Book,type Branch,type Champion,type Perk,type Traits} from '../sim/ascent'
import {abilityArt,glyph,kbd} from './glyph'

/** The upgrade tree as a page of HTML. It reads a book and never changes
 * one. The page around it owns the clicks and decides whose book it is. */
export interface TreeState{
 who:Champion
 /** One champion in battle. Every champion of the side elsewhere. */
 list:Champion[]
 book:Book
 /** Refunds wait until the battle is over. */
 refund:boolean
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
const marks:[keyof Traits,string][]=[['bolts','volley'],['pierce','pierce'],['burn','fire'],['parry','arms'],['leech','drop'],['finish','skull'],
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
function step(who:Champion,p:Perk,state:TreeState,col:number){
 const now=open(who,state.book[who],p.id),before=trees[who].find(q=>q.branch===p.branch&&q.tier===p.tier-1)
 const word=now==='learned'?'Learned':now==='ready'?'Learn':now==='poor'?'Needs a rank':'After '+before!.name
 return `<li class="${now}${state.just===p.id?' just':''}">
   <button data-act="learn" data-val="${p.id}" data-cell="${col}-${p.tier}" aria-disabled="${now!=='ready'}">
     <span class="medal">${glyph(perkIcon(who,p))}</span>
     <span class="perk-name"><small>${numeral[p.tier-1]}</small>${p.name}</span>
     <span class="perk-info">${p.info}</span>
     <span class="perk-state">${now==='learned'?glyph('check'):now==='locked'?glyph('lock'):now==='ready'?glyph('rise'):''}${word}</span>
   </button></li>`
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
       <p class="purse${r.points?' some':''}">${r.points?`<b>${r.points}</b> ${r.points===1?'upgrade':'upgrades'} to choose`:r.rank>=TOP_RANK&&spent>=TOP_RANK?'Every upgrade learned':r.rank>=TOP_RANK?'':'Next upgrade at rank '+(r.rank+1)}</p>
       <p class="how">Each rank brings one upgrade. Lead ${k.name.split(' ')[0]} in battle to earn experience.</p></div>
     </aside>
     <div class="paths">${branches.map((branch,col)=>{
       const [name,kind,icon]=branchName(who,branch)
       return `<section class="path ${branch}"><header>${glyph(icon)}<div><h3>${name}</h3><small>${kind}</small></div></header>
         <ol>${trees[who].filter(p=>p.branch===branch).map(p=>step(who,p,state,col)).join('')}</ol></section>`
     }).join('')}</div>
   </div>
   <footer class="tree-foot"><p aria-live="polite">${state.note??`${kbd('Arrows')} Move &nbsp; ${kbd('Enter')} Learn`}</p>
     ${state.refund?`<button class="action link" data-act="refund" ${spent?'':'disabled'}>${glyph('again')}Refund upgrades</button>`:''}
     <button class="action" data-act="close-tree">Done ${kbd('B')}</button></footer>
 </div>`
}
/** Arrow keys walk the twelve steps. Returns whether the key was used. */
export function walkTree(root:HTMLElement,key:string){
 const move:{[key:string]:[number,number]}={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}
 const by=move[key]
 if(!by)return false
 const cell=(document.activeElement as HTMLElement|null)?.dataset?.cell
 const [col,tier]=cell?cell.split('-').map(Number):[0,1]
 const to=cell?[(col+by[0]+4)%4,Math.max(1,Math.min(3,tier+by[1]))]:[col,tier]
 root.querySelector<HTMLButtonElement>(`[data-cell="${to.join('-')}"]`)?.focus({preventScroll:true})
 return true
}
/** Start on something worth choosing, or on the step just taken. */
export function focusTree(root:HTMLElement,id?:string){
 const el=id&&root.querySelector<HTMLElement>(`[data-val="${id}"]`)||root.querySelector<HTMLElement>('.path .ready button')||root.querySelector<HTMLElement>('.path button')
 el?.focus({preventScroll:true})
}
