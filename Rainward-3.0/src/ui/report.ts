import {asset} from '../asset'
import {kits} from '../sim/core'
import {champions,rankAt,type Book,type Champion} from '../sim/ascent'
import {scoreOf} from '../sim/score'
import {brings,points,standing,xpText} from './ascent'
import {unsaved,UNSAVED} from './saves'
import {bestKey,boast,enter,type Annals,type Day} from './annals'
import {dayName,loadLine,number} from './pages'
import {clock,glyph} from './glyph'
import {say} from '../bindings'
import type {Battle} from '../sim/battle'

/** What the end of a night changed, worked out once and shown on its page. */
export interface Close{
 /** Written in the journal. Debug pages and replays are not. */
 kept:boolean
 /** The best score for this side, rules and length before tonight, and whether it was beaten. */
 best:number;record:boolean
 day?:Day;better?:boolean
 /** One line to paste, for a battle of the day. */
 line?:string
 /** Ranks gained since the battle began. */
 ranks:[who:Champion,rank:number][]
}
export const gains=(before:Book,after:Book):Close['ranks']=>champions.flatMap(who=>{
 const from=rankAt(before[who]?.xp??0).rank,to=rankAt(after[who]?.xp??0).rank
 return Array.from({length:Math.max(0,to-from)},(_,i)=>[who,from+i+1] as [Champion,number])
})
/** Write a finished night into the annals, and say what it beat. */
export function close(b:Battle,annals:Annals|null,before:Book,after:Book,now=Date.now()):Close{
 const ranks=gains(before,after),best=annals?.best[bestKey(b.m)]??0
 if(!annals)return {kept:false,best,record:false,ranks}
 const {night,record,day,better}=enter(annals,b,now)
 return {kept:true,best,record,ranks,...(day?{day:{...day},better,line:boast(night)}:{})}
}
const btn=(s:string,id:string,cls='')=>`<button class="action ${cls}" data-act="${id}">${s}</button>`
/** again: this very night was chosen, as the battle of the day or from the journal. */
export function report(b:Battle,book:Book,unspent:number,c:Close,again:boolean,deeds:string,turning:string,sky:string){
 const r=b.d.result!,scored=b.m.saga&&!r.preview,who=b.champion??b.heir,rank=who?standing(book,who):null,daily=b.m.daily,s=scoreOf(b),load=b.m.burdens
 const best=!c.kept?'':daily?c.better?'Your best for this battle':'Best for this battle '+number(c.day!.score):c.record?'New best':'Best '+number(c.best)
 const tally:[string,string|number][]=[['Time',clock(b.fought)],['Orders',b.d.score+' / '+b.d.ledger.length],...(b.spoils.length?[[b.ward?'Saved':'Raided',b.spoils.filter(x=>x.state==='done'&&x.by===b.m.side).length] as [string,number]]:[]),['Heroes',b.swaps],['Defeated',b.kills],['Deaths',b.deaths]]
 return `<div class="sheet report ${r.win?'won':'lost'}${scored?' wide-report':''}">
   <div class="report-body"><section class="outcome"><img class="sun" src="${asset('/sun.svg')}" alt="">
     <div class="eyebrow">${r.preview?'Field deployment':daily?'Battle of the day · '+dayName(daily):r.win?'Victory':'Defeat'}</div><h2>${r.title}</h2><p>${r.detail}</p>
     ${scored?`<div class="score"><b>${number(s.total)}</b><span>points</span>${best?`<em class="${c.record||c.better?'new':''}">${best}</em>`:''}</div>
     <button class="action link" data-act="scored" aria-expanded="false">How this was scored</button>
     <table class="parts">${s.parts.map(([name,n])=>`<tr><td>${name}</td><td>${n<0?'−':''}${number(Math.abs(n))}</td></tr>`).join('')}
       <tr><td>${b.terms.name}${load?.length?' with '+load.length+(load.length>1?' burdens':' burden'):''}</td><td>× ${s.weight.toFixed(2)}</td></tr></table>`:''}
     <div class="tally">${tally.map(x=>`<div><b>${x[1]}</b><span>${x[0]}</span></div>`).join('')}</div>
     ${load?.length?`<p class="borne">${glyph('maul')}${loadLine(load,b.bonus)}</p>`:''}
     <p>${b.d.held?'The spillway survived.':b.field.broken?'The wall was breached.':'The wall held.'} ${b.m.length!=='slice'?b.ward?b.d.saved+' of 9 escorted to safety. '+b.d.treated+' wounded recovered.':b.d.lost+' of 9 retreating guards stopped.':''}</p></section>
   ${b.m.saga?`<section class="gained"><h3>${who?kits[who].name:'Champions'}</h3>
     ${who&&rank?`<div class="rank"><b>${rank.rank}</b><div><span>+${number(Math.round(b.gained))} experience${daily?', to your own champion':''}</span><div class="bar"><i style="width:${(100*rank.into/rank.need).toFixed(1)}%"></i></div><small>${b.heir?'Learned on foot · ':''}${xpText(rank)}${rank.points?` · <em>${points(rank.points)} to choose</em>`:''}</small></div></div>`:`<p>${say('Fill the renown bar and press H to lead a champion. Champions keep the experience they earn.')}</p>`}
     ${unsaved.size?`<p class="unsaved">${UNSAVED}</p>`:''}
     ${c.ranks.length?`<ul class="opened-up">${c.ranks.slice(-4).map(([w,n])=>`<li>${glyph('rise')}<span><b>${w===who?'':kits[w].name.split(' ')[0]+', '}${w===who?'Rank':'rank'} ${n}</b> brings ${brings(w,n)}</span></li>`).join('')}</ul>`:''}
     <h3>Deeds</h3>${deeds}${turning?`<h3>How the night turned</h3><div class="chronicle" tabindex="0">${turning}</div>`:''}${sky}</section>`:turning?`<section class="gained"><h3>How the night turned</h3><div class="chronicle" tabindex="0">${turning}</div></section>`:''}</div>
   <div class="foot">${btn(again?'Fight it again<small>The same night</small>':'Fight again'+(b.m.saga?'<small>A new night</small>':''),'again','primary')}
     ${c.line?btn('Copy result','copy','link'):''}${again&&!daily?btn(`${glyph('moon')}A new night`,'fresh','link'):''}${btn(`${glyph('rise')}Upgrades${unspent?`<b class="count">${unspent}</b>`:''}`,'tree','link')}${again?'':btn(`${glyph(b.ward?'ash':'ward')}Change sides`,'swap','link')}${btn('Title screen','title','link')}</div>
 </div>`
}
/** Put the line on the clipboard. Where the browser refuses, show it ready to copy by hand. */
export async function copyLine(root:HTMLElement,line:string){
 const el=root.querySelector<HTMLButtonElement>('[data-act="copy"]')
 try{await navigator.clipboard.writeText(line);if(el)el.textContent='Copied'}
 catch{
   if(!el?.isConnected)return
   const box=Object.assign(document.createElement('input'),{readOnly:true,value:line,className:'by-hand'})
   box.setAttribute('aria-label','Result to copy');el.replaceWith(box);box.focus();box.select()
 }
}
