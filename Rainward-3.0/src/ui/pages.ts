import {army,kits,type Duration,type Match} from '../sim/core'
import {burdens,challenges,HEAVIEST,omenOf,omens,worth,type Burden} from '../sim/saga'
import {plans,planOf} from '../sim/night'
import {trees,wardrobe,type Champion} from '../sim/ascent'
import {dailyMatch,lentTo,today,untilNext} from '../sim/daily'
import {bestKey,streak,type Annals,type Night} from './annals'
import {perkIcon,portrait} from './ascent'
import {rules} from './saves'
import {clock,glyph} from './glyph'

/** The pages that open from the title: burdens, the battle of the day and
 * the journal. Each is a string of HTML. The page around them owns the clicks. */
const button=(act:string,text:string,cls='')=>`<button class="action ${cls}" data-act="${act}">${text}</button>`
const head=(tag:string,title:string)=>`<div class="eyebrow">${tag}</div><h2>${title}</h2>`
export const durationLabel:Record<Duration,string>={slice:'Breach',short:'Quick siege',full:'Full siege'}
export const number=(n:number)=>n.toLocaleString('en-US')
export const percent=(share:number)=>Math.round(share*1000)/10+'%'
export const rulesName=(m:Match)=>rules[m.side].find(r=>r[0]===m.mode)?.[1]??'Chronicle'
export const burdenIcon:Record<Burden,string>={heavy:'maul',thin:'host',breath:'wind',iron:'plate',dark:'blind',one:'crown',plain:'hand',lives:'heart'}
export const list=(words:string[])=>words.length<2?words.join(''):words.slice(0,-1).join(', ')+' and '+words.at(-1)
/** What an omen does. Its extra experience is not paid twice for the same night. */
export const omenText=(info:string,again?:boolean)=>again?info.replace(' 15% more experience.',''):info
/** Falls left under Three lives, in words. */
export const falls=(n:number)=>n>1?n+' lives left':n?'Last life':'No lives left'
/** What was taken on, and what it is worth, in one line. */
export const loadLine=(l:Burden[]|undefined,share:number)=>l?.length?l.map(k=>burdens[k].name).join(', ')+' · +'+percent(share)+' experience':''

export function burdenPage(m:Match){
 const load=m.burdens??[],n=load.length,on=m.challenge??'soldier',share=worth(load,on)
 return `<div class="sheet load-sheet">${head('Handicaps you choose','Burdens')}
   <p>Each one makes the night harder and pays for it: in full on Warlord, half on Soldier, a quarter on Story. They stay on until you take them off.</p>
   <div class="load" role="group" aria-label="Burdens">${(Object.keys(burdens) as Burden[]).map((k,i)=>{
     const held=load.includes(k)
     return `<button class="${held?'on':''}" data-act="burden" data-val="${k}" data-cell="${i%2}-${1+(i>>1)}" aria-pressed="${held}">
       ${glyph(burdenIcon[k])}<span><strong>${burdens[k].name}</strong>${burdens[k].info}</span><b>+${percent(worth([k],on))}</b></button>`
   }).join('')}</div>
   <p class="total" aria-live="polite">${n?`<b>${n} taken.</b> ${load.includes('plain')?'Up to ':''}${percent(share)} more experience and score on ${challenges[on].name}.${share===HEAVIEST?' That is the most a load can pay.':''}`:'<b>None taken.</b> The night is fought as it comes.'}</p>
   <div class="foot">${button('back','Done','primary')}<button class="action link" data-act="unburden" ${n?'':'disabled'}>Take all off</button></div>
 </div>`
}

/** A date from the calendar at Greenwich, as people write it. */
export const dayName=(date:string)=>new Date(date+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',timeZone:'UTC'})
export const soon=(ms:number)=>{const n=Math.max(1,Math.ceil(ms/6e4));return n<60?n+' min':Math.floor(n/60)+' h '+n%60+' min'}
export interface DayPage{date:string;who?:Champion
 /** Its deeds have paid already, whether or not a try was finished. */
 paid?:boolean
 /** The day changed while the page was open. */
 fresh?:boolean}
export function dailyPage(a:Annals,s:DayPage,now=Date.now()){
 const m=dailyMatch(s.date),omen=omens[omenOf(m.seed)],plan=plans[planOf(m.seed)],company=lentTo(m),who=s.who&&company.includes(s.who)?s.who:company[0]
 const mine=m.book![who]!,arm=wardrobe[who].arms[mine.arm??0],past=a.days.find(d=>d.date===s.date),run=streak(a,today(now)),trial=challenges[m.challenge!]
 const term=(icon:string,name:string,text:string)=>`<li>${glyph(icon)}<div><b>${name}</b><p>${text}</p></div></li>`
 return `<div class="sheet daily-sheet ${m.side}">${head('Battle of the day',dayName(s.date))}
   <p>The same battle for everyone who plays today. Champions are lent for it. What they earn goes to your own.${past||s.paid?' Its deeds and its omen pay only the first time.':''}</p>
   <div class="halves"><section><h3>The night</h3><ul class="terms">
     ${term(m.side,army(m.side)+' · '+rulesName(m),durationLabel[m.length]+' · '+trial.name+'. '+trial.info)}
     ${term('moon',omen.name,omenText(omen.info,!!past||s.paid))}${term('flag',plan.name,plan.info[m.side])}
     ${m.burdens!.map(k=>term(burdenIcon[k],burdens[k].name,burdens[k].info)).join('')}</ul></section>
   <section class="lent"><h3>Lent to you</h3>
     <div class="faces" role="tablist" aria-label="Champions">${company.map((c,i)=>`<button role="tab" class="face${c===who?' on':''}" data-act="lent" data-val="${c}" data-cell="${i}-1" aria-selected="${c===who}" aria-label="${kits[c].name}" title="${kits[c].name}">${glyph(kits[c].side,'behind')}${portrait(c)}</button>`).join('')}</div>
     <h4>${kits[who].name}</h4>
     <ul class="terms slim">${term('sword',arm.name,arm.info)}${mine.perks.map(id=>trees[who].find(p=>p.id===id)!).map(p=>term(perkIcon(who,p),p.name,p.info)).join('')}</ul></section></div>
   <div class="tally">${[['Your best today',past?number(past.score):'None yet'],['Times fought',past?.tries??0],['Days in a row',run],['Next battle in',soon(untilNext(now))]].map(x=>`<div><b>${x[1]}</b><span>${x[0]}</span></div>`).join('')}</div>
   ${s.fresh?'<p class="new-day" role="status">A new day has begun. This is its battle.</p>':''}
   <div class="foot">${button('fight-day',past?'Fight it again':'Fight','primary')}${button('back','Back','link')}</div>
 </div>`
}

const when=(at:number)=>new Date(at).toLocaleDateString('en-GB',{day:'numeric',month:'short'})+', '+new Date(at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})
/** One night in full, beside the list. */
function night(n:Night,best:number){
 const m=n.match
 return `<section class="opened ${n.win?'won':'lost'}"><div class="eyebrow">${when(n.at)}</div><h3>${n.title}</h3>
   <p>${m.daily?'Battle of the day, '+dayName(m.daily)+' · ':''}${army(m.side)} · ${rulesName(m)} · ${durationLabel[m.length]} · ${challenges[m.challenge??'soldier'].name}</p>
   <div class="tally">${[['Score',number(n.score)],['Time',clock(n.time)],['Orders',n.orders+' / '+n.of],['Defeated',n.kills],['Captains',n.captains],['Deaths',n.deaths]].map(x=>`<div><b>${x[1]}</b><span>${x[0]}</span></div>`).join('')}</div>
   <p>${n.who?`${glyph('rise')}<b>${kits[n.who].name}</b> earned ${number(n.xp)} experience.`:'No champion was led.'}</p>
   <p>${glyph('moon')}<b>${omens[n.omen].name}</b> ${n.plan?plans[n.plan].name+'.':''}</p>
   ${m.burdens?.length?`<p>${glyph('maul')}${m.burdens.map(k=>burdens[k].name).join(', ')}</p>`:''}
   ${best?`<p>${glyph('star')}<b>${number(best)}</b> is your best for ${rulesName(m)} as ${army(m.side)}, ${durationLabel[m.length]}.</p>`:''}
   ${n.turns.length?`<div class="turned"><h4>How the night turned</h4><ul class="turns">${n.turns.map(t=>`<li>${t}</li>`).join('')}</ul></div>`:''}
   ${button('relive',`${glyph('again')}<span>Fight this night again<small>Its deeds and its omen pay only once</small></span>`)}</section>`
}
export function journalPage(a:Annals,open:number,now=Date.now()){
 const of=(r:Record<'ward'|'ash',number>)=>r.ward+r.ash,n=a.nights[open]??a.nights[0],at=n?a.nights.indexOf(n):0
 const totals:[string,string|number][]=[['Nights',a.fought],['Won',of(a.won)],['Lost',of(a.lost)],
   ['Foes felled',number(a.kills)],['Captains',number(a.captains)],['Dailies in a row',streak(a,today(now))]]
 return `<div class="sheet journal-sheet">${head('Every night you finish','Journal')}
   ${n?`<div class="tally">${totals.map(x=>`<div><b>${x[1]}</b><span>${x[0]}</span></div>`).join('')}</div>
   <div class="halves"><div class="nights" role="listbox" aria-label="Nights">${a.nights.map((x,i)=>`<button role="option" class="${x.match.side}${i===at?' on':''}" data-act="entry" data-val="${i}" data-cell="0-${i+1}" aria-selected="${i===at}">
     ${glyph(x.match.side)}<span><strong>${x.win?'Won':'Lost'}${x.match.daily?' · Daily':''}</strong>${when(x.at)} · ${rulesName(x.match)}</span><b>${number(x.score)}</b></button>`).join('')}</div>${night(n,a.best[bestKey(n.match)]??0)}</div>`:
   '<p>No nights yet. Finish a battle and it is written down here, with its score and how it turned.</p>'}
   <div class="foot">${button('back','Back',n?'link':'primary')}</div>
 </div>`
}
