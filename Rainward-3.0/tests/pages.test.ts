import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {Replay} from '../src/sim/replay'
import {above,champions,giveBack,learn,plain,restore,reward,rival,step,summit,trees,type Book,type Champion,type Rank} from '../src/sim/ascent'
import {burdens,HEAVIEST,worth,type Burden} from '../src/sim/saga'
import {dailyMatch,lentTo} from '../src/sim/daily'
import {defaultMatch,kits,type Match} from '../src/sim/core'
import {briefing} from '../src/ui/briefing'
import {brings,perkIcon,refusal,treeView,type TreeState} from '../src/ui/ascent'
import {drawn} from '../src/ui/glyph'
import {blank} from '../src/ui/annals'
import {burdenPage,dailyPage,dayName,falls,journalPage,loadLine,soon} from '../src/ui/pages'
import {close,gains,report} from '../src/ui/report'
import {freed,pardon,read,resettled,returned,seal,unsaved,unseal,write} from '../src/ui/saves'

const price=(n:number)=>Array.from({length:n},(_,i)=>step(i)).reduce((a,b)=>a+b,0)
const holding=(who:Champion,xp:number,...perks:string[]):Rank=>({xp,perks:perks.map(p=>who+'.'+p)})
const tree=(who:Champion,r?:Rank,more:Partial<TreeState>={}):TreeState=>({who,list:[who],book:r?{[who]:r}:{},refund:true,...more})
const count=(s:string,x:string|RegExp)=>s.split(x).length-1
/** Nothing half written may reach the page. */
const sound=(s:string)=>{assert.ok(!/undefined|NaN|\[object/.test(s),s.match(/.{40}(undefined|NaN|\[object).{20}/)?.[0]);return s}

test('the tree gives every step a cell of its own, and says what stands in the way',()=>{
 for(const who of champions){
  const s=sound(treeView(tree(who,holding(who,summit))))
  const cells=[...s.matchAll(/data-cell="(\d-\d)"/g)].map(m=>m[1])
  assert.equal(cells.length,16);assert.equal(new Set(cells).size,16);assert.ok(cells.includes('3-4'))
  assert.equal(count(s,'class="locked other"'),4)
 }
 const r=holding('vark',summit,'arms1','arms2','arms3'),s=treeView(tree('vark',r))
 assert.match(s,/Closed/);assert.match(s,/Seven upgrades · 4 left/)
 assert.match(refusal(tree('vark',r),'vark.arms3b'),/Give back Headsman/)
 assert.match(refusal(tree('vark',r,{refund:false}),'vark.arms3b'),/after the battle/)
 assert.match(refusal(tree('vark',r),'vark.gift2'),/step before Long rush/)
 assert.match(refusal(tree('vark',holding('vark',0)),'vark.arms1'),/Gain a rank/)
 const all=holding('vark',summit,'arms1','arms2','arms3','might1','might2','might3','raid1')
 assert.match(refusal(tree('vark',all),'vark.gift1'),/all seven/);assert.match(treeView(tree('vark',all)),/all chosen/)
 assert.match(treeView(tree('vark',holding('vark',price(2)))),/Rank 3 brings: an upgrade, Marsh hooks/)
 for(const who of champions)for(let n=1;n<=10;n++)assert.ok(brings(who,n).length&&reward(who,n).length)
})
test('one upgrade goes back at a time, from the top of its path',()=>{
 const r=holding('gorv',summit,'arms1','arms2','arms3b','might1')
 assert.equal(above('gorv',r,'gorv.arms1')!.id,'gorv.arms2')
 assert.ok(!giveBack('gorv',r,'gorv.arms1')&&!giveBack('gorv',r,'gorv.arms2')&&!giveBack('gorv',r,'gorv.gift1'))
 assert.equal(count(treeView(tree('gorv',r)),'data-act="giveback"'),2)
 assert.ok(giveBack('gorv',r,'gorv.arms3b'));assert.ok(learn('gorv',r,'gorv.arms3'))
 assert.ok(giveBack('gorv',r,'gorv.might1'));assert.deepEqual(r.perks,['gorv.arms1','gorv.arms2','gorv.arms3'])
 // Nothing is given back in battle, or from champions who are only lent.
 for(const more of [{refund:false},{refund:false,lent:true}])assert.equal(count(treeView(tree('gorv',r,more)),/data-act="(giveback|refund)"/),0)
 assert.match(treeView(tree('gorv',r,{refund:false,lent:true})),/Lent for tonight/)
 assert.match(treeView(tree('gorv',r,{bare:'tonight'})),/Champions fight without upgrades tonight/)
})
test('every new effect has a drawing of its own',()=>{
 const now=['counter','crush','fury','last','gust','renew','haul'] as const,icons=new Set<string>()
 for(const k of now){
  assert.ok(k in plain())
  for(const who of champions)for(const p of trees[who].filter(p=>p.fx[k])){
   const icon=perkIcon(who,p);assert.ok(drawn(icon));icons.add(icon)
   assert.notEqual(icon,perkIcon(who,rival(who,p)!),p.id)
  }
 }
 assert.equal(icons.size,now.length)
})
test('the burdens page says what each is worth on the challenge chosen',()=>{
 const m:Match={...defaultMatch,challenge:'soldier',burdens:['heavy','lives']},s=sound(burdenPage(m))
 assert.equal(count(s,'data-act="burden"'),8);assert.equal(count(s,'aria-pressed="true"'),2)
 assert.match(s,/2 taken/);assert.match(s,/16% more experience and score on Soldier/)
 assert.match(burdenPage({...m,challenge:'warlord'}),/32% more/);assert.match(burdenPage(defaultMatch),/None taken/)
 const full=Object.keys(burdens) as Burden[];assert.equal(worth(full,'warlord'),HEAVIEST)
 assert.match(burdenPage({...m,challenge:'warlord',burdens:full}),/the most a load can pay/)
 assert.equal(loadLine(['dark'],.05),'No warnings · +5% experience');assert.equal(loadLine([],0),'')
 assert.deepEqual([3,1,0].map(falls),['3 lives left','Last life','No lives left'])
})
test('the daily page names the night and everything that is lent',()=>{
 for(const date of ['2026-12-23','2026-12-24']){
  const m=dailyMatch(date),now=Date.parse(date+'T18:30:00Z')
  for(const who of lentTo(m)){
   const s=sound(dailyPage(blank(),{date,who},now))
   for(const id of m.book![who]!.perks)assert.ok(s.includes(trees[who].find(p=>p.id===id)!.info),id)
   for(const k of m.burdens!)assert.ok(s.includes(burdens[k].name))
   assert.match(s,/5 h 30 min/);assert.match(s,/None yet/)
  }
 }
 assert.equal(dayName('2026-12-23'),'23 December');assert.equal(soon(59e3),'1 min')
})
test('a finished night is closed once, with its best score and the ranks it brought',()=>{
 const m={...dailyMatch('2026-12-23')},b=new Battle(m),r=new Replay('match')
 while(!b.d.result&&b.time<700)b.step(r.command(b))
 const a=blank(),before:Book={serin:{xp:price(2),perks:[]}},after:Book={serin:{xp:price(4),perks:[]},tor:{xp:price(1),perks:[]}}
 assert.deepEqual(gains(before,after),[['serin',3],['serin',4],['tor',1]])
 const c=close(b,a,before,after,Date.UTC(2026,11,23,12));assert.ok(c.kept&&c.record&&c.better);assert.equal(c.best,0);assert.match(c.line!,/^Rainward daily/)
 assert.equal(a.nights.length,1);assert.equal(close(b,null,before,after).kept,false);assert.equal(a.nights.length,1)
 const again=close(b,a,after,after);assert.ok(!again.record&&!again.better&&again.best===c.day!.score);assert.equal(again.day!.tries,2)
 const page=sound(report(b,after,0,c,true,'','',''))
 assert.match(page,/Your best for this battle/);assert.match(page,/data-act="copy"/);assert.ok(!page.includes('data-act="swap"')&&!page.includes('data-act="fresh"'))
 // A night from the journal offers the same again or a new one. Any other offers a new one or the other side.
 const old=new Battle({...defaultMatch,saga:true});old.d.result=b.d.result;const plainEnd={...c,line:undefined,day:undefined,better:undefined}
 assert.match(report(old,{},0,plainEnd,true,'','',''),/Fight it again.*data-act="fresh"/s)
 const usual=report(old,{},0,plainEnd,false,'','','');assert.match(usual,/data-act="swap"/);assert.ok(!usual.includes('data-act="copy"'))
 assert.match(sound(journalPage(a,0)),/Battle of the day, 23 December/);assert.match(journalPage(a,99),/data-act="relive"/);assert.match(journalPage(blank(),0),/No nights yet/)
})
test('a night survives a reload with everything that was set, and nothing else does',()=>{
 const m:Match={...defaultMatch,side:'ash',mode:'conquest',length:'slice',challenge:'warlord',assault:'climber',burdens:['thin','lives'],seed:4711,book:{vark:{xp:9,perks:[]}}}
 const back=unseal(seal(m,true))!;assert.equal(back.chosen,true)
 const {book:_,...kept}=m;assert.deepEqual(back.match,kept)
 const d={...dailyMatch('2026-12-23'),again:true},same=unseal(seal(d))!;assert.deepEqual(same.match,d);assert.equal(same.chosen,false)
 for(const bad of [null,'','137','{','{"seed":0}','{"seed":1.5}','{"seed":4e9}','{"seed":5,"daily":"2026-99-99"}','{"seed":5,"daily":"<b>"}','[]'])assert.equal(unseal(bad),null,String(bad))
 assert.deepEqual(unseal('{"seed":5,"burdens":["x","heavy"],"mode":"stand","side":"ash"}')!.match.burdens,['heavy'])
})
test('champions whose upgrades came back are named until the tree is opened',()=>{
 const map=new Map<string,string>()
 ;(globalThis as any).localStorage={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>map.set(k,v)}
 const many=(who:Champion)=>({xp:5400,perks:trees[who].filter(p=>p.fork!=='b').map(p=>p.id)})
 map.set('rainward3Book',JSON.stringify({vark:many('vark'),serin:many('serin'),tor:{xp:400,perks:[]}}))
 assert.deepEqual(returned(),['vark','serin'])
 // The book is written in its new form and no longer knows. The note does.
 write('Book',restore(read('Book')));assert.deepEqual(freed(),[]);assert.deepEqual(returned(),['vark','serin'])
 const eve={saga:true,unspent:0,book:{}}
 const s=briefing({...defaultMatch},false,{...eve,freed:returned()});assert.match(s,/Grâsh and Caelan have theirs back/);assert.ok(kits.serin)
 pardon();assert.deepEqual(returned(),[]);assert.match(briefing({...defaultMatch},false,eve),/Win renown/)
 assert.ok(!resettled())
 // One who keeps his upgrades but stood higher on the old ladder is told so, without a name.
 map.set('rainward3Book',JSON.stringify({vark:{xp:120*12+60*66,perks:['vark.arms1']}}))
 assert.deepEqual(returned(),[]);assert.ok(resettled());assert.match(sound(briefing({...defaultMatch},false,{...eve,freed:[],moved:true})),/now holds seven upgrades/)
 pardon();assert.ok(!resettled());
 // Plain hands pay by the upgrades left at home, so the title only gives the most.
 const load=(...l:Burden[])=>briefing({...defaultMatch,burdens:l},false,{...eve,seasoned:true})
 assert.match(load('plain'),/up to \+/);assert.ok(!load('heavy').includes('up to +'))
 // Where nothing is kept, the page says so.
 ;(globalThis as any).localStorage.setItem=()=>{throw new Error('full')}
 assert.ok(!write('Match',{}));assert.ok(unsaved.has('Match'));assert.match(briefing({...defaultMatch},false,eve),/not keeping your progress/)
 unsaved.clear()
 // A newcomer is not met by burdens and dailies.
 assert.ok(!briefing({...defaultMatch},false,eve).includes('data-act="daily"'));assert.match(briefing({...defaultMatch},false,{...eve,seasoned:true}),/data-act="daily"/)
})
