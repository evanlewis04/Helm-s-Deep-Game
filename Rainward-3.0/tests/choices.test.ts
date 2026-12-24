import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {Replay} from '../src/sim/replay'
import {ARM_RANKS,bring,champions,collect,DYE_RANKS,entry,learn,open,outgrown,owns,PICKS,rankAt,restore,reward,rival,spare,step,summit,TOP_RANK,traitsOf,trees,wardrobe,wear,type Book,type Champion} from '../src/sim/ascent'
import {burdens,challenges,HEAVIEST,loadOf,worth,type Burden} from '../src/sim/saga'
import {dailyMatch,lend,lentTo,seedOf,today,untilNext} from '../src/sim/daily'
import {scoreOf} from '../src/sim/score'
import {blank,boast,enter,KEEP,readAnnals,streak} from '../src/ui/annals'
import {readBook,readMatch,write,matchChoices,read} from '../src/ui/saves'
import {warnings} from '../src/ui/threats'
import {hurt} from '../src/sim/combat'
import {quickdraw} from '../src/sim/core'
import {defaultMatch,kits,neutral,type Match,type Role} from '../src/sim/core'
import {swingDamage,timing} from '../src/sim/weapon'

const raid:Match={...defaultMatch,side:'ash',mode:'conquest',saga:true,seed:1,omen:'clear'}
const price=(n:number)=>Array.from({length:n},(_,i)=>step(i)).reduce((a,b)=>a+b,0)
const holding=(who:Champion,...perks:string[]):Book=>({[who]:{xp:summit,perks:perks.map(p=>who+'.'+p)}})

test('seven upgrades is the most, and one side of a fork shuts the other',()=>{
 for(const who of champions){
  const r=entry({},who);r.xp=summit
  for(let i=0;i<40;i++)for(const p of trees[who])learn(who,r,p.id)
  assert.equal(r.perks.length,PICKS);assert.equal(spare(r),0)
  for(const p of trees[who])assert.ok(!(p.fork&&r.perks.includes(p.id)&&r.perks.includes(rival(who,p)!.id)))
  assert.ok(trees[who].filter(p=>!r.perks.includes(p.id)).every(p=>['full','locked','shut'].includes(open(who,r,p.id))))
 }
 const r={xp:summit,perks:['vark.arms1','vark.arms2','vark.arms3b']}
 assert.equal(open('vark',r,'vark.arms3'),'shut');assert.ok(!learn('vark',r,'vark.arms3'))
 assert.equal(rankAt(price(PICKS)).rank,PICKS);assert.equal(spare({xp:summit,perks:[]}),PICKS)
})
test('an older book loses nothing: experience stays and too many upgrades come back',()=>{
 const twelve=['arms1','arms2','arms3','might1','might2','might3','gift1','gift2','gift3','raid1','raid2','raid3']
 const old={vark:{xp:5400,perks:twelve.map(p=>'vark.'+p)},gorv:{xp:690,perks:['gorv.arms1','gorv.arms2','gorv.might1']}}
 assert.deepEqual(outgrown(old),['vark'])
 const now=restore(old)
 assert.deepEqual(now.vark!.perks,[]);assert.equal(spare(now.vark),PICKS)
 assert.deepEqual(now.gorv,old.gorv)
 // Every rank that could be reached keeps what it had bought, once and for all.
 for(let rank=0,xp=0;rank<=12;xp+=120+60*rank++){
  const perks=twelve.slice(0,Math.min(rank,PICKS)).map(p=>'tor.'+p),lifted=restore({tor:{xp,perks}}).tor!
  assert.deepEqual([...lifted.perks].sort(),[...perks].sort(),'old rank '+rank);assert.ok(lifted.xp>=xp||xp>summit)
  assert.deepEqual(restore({version:3,tor:lifted}).tor,lifted)
 }
 // Once written in the new form it is taken at its word.
 const again=restore({...now,version:3});assert.deepEqual(again,now)
 assert.deepEqual(outgrown({...old,version:3}),[])
})
test('weapons and colours come with rank, and a weapon trades one thing for another',()=>{
 assert.ok([...ARM_RANKS,...DYE_RANKS].every(n=>n<=TOP_RANK))
 for(const who of champions){
  const {arms,dyes}=wardrobe[who]
  assert.deepEqual([arms.length,dyes.length],[ARM_RANKS.length,DYE_RANKS.length])
  for(const a of arms.slice(1)){
   const v=Object.values(a.fx);assert.ok(v.some(n=>n>0)&&v.some(n=>n<0),a.name)
   assert.ok(a.name.length<24&&a.info.length<100)
  }
  const r=entry({},who);r.xp=price(3)
  assert.ok(wear(r,'arm',1)&&!wear(r,'arm',2)&&!wear(r,'dye',1)&&!wear(r,'arm',9));assert.equal(r.arm,1)
  assert.equal(traitsOf(who,{[who]:r}).haste,arms[1].fx.haste??0)
  assert.ok(wear(r,'arm',0));assert.equal('arm' in r,false)
  for(let n=1;n<=TOP_RANK;n++)assert.ok(reward(who,n).length,who+' '+n)
  assert.ok(owns(undefined,'arm',0)&&!owns(undefined,'dye',1))
 }
 assert.deepEqual(restore({version:3,vark:{xp:price(3),perks:[],arm:1,dye:3}}),{vark:{xp:price(3),perks:[],arm:1}})
 const p=new Battle({...raid,book:{vark:{xp:summit,perks:[],arm:1}}},'dawn','vark').player,q=new Battle(raid,'dawn','vark').player
 assert.ok(timing(p,false)<timing(q,false)&&swingDamage(p)<swingDamage(q))
})
const duel=(book:Book,who:Champion)=>{
 const b=new Battle({...raid,side:kits[who].side,mode:kits[who].side==='ash'?'conquest':'stand',book},'dawn',who),p=b.player
 const foe=b.units.find(u=>u.side!==p.side&&!u.mounted&&!u.elite&&u.alive)!
 for(const u of [p,foe]){u.shield=0;u.guard=0;u.stun=0;u.reel=0}
 foe.max=foe.hp=1000;foe.look==='troll'
 return {b,p,foe}
}
const deal=(d:ReturnType<typeof duel>)=>{const hp=d.foe.hp;d.foe.shield=0;d.foe.guard=0;d.foe.reel=0;hurt(d.b,d.foe,d.p,50,0);return hp-d.foe.hp}
test('the new forks do what they say',()=>{
 let d=duel(holding('vark','arms1','arms2','arms3b'),'vark');const plain=deal(d)
 d.b.parryAt=d.b.time;assert.ok(Math.abs(deal(d)/plain-1.45)<.01);d.b.parryAt=d.b.time-1.1;assert.ok(Math.abs(deal(d)/plain-1)<.01)
 d=duel(holding('rusk','might1','might2','might3b'),'rusk');const calm=deal(d);d.p.hp=d.p.max*.3;assert.ok(Math.abs(deal(d)/calm-1.3)<.01)
 // One killing blow a life is survived, and only one.
 d=duel(holding('vark','might1','might2','might3b'),'vark')
 hurt(d.b,d.p,d.foe,1e5,0);assert.equal(d.p.hp,Math.round(d.p.max*.25));assert.ok(d.p.shield>1)
 d.p.shield=0;hurt(d.b,d.p,d.foe,1e5,0);assert.ok(!d.p.alive)
 // A captain's fall readies the special.
 d=duel(holding('serin','gift1','gift2','gift3b'),'serin');d.p.cool=9
 const chief=d.b.units.find(u=>u.side==='ash'&&u.namedPost)!;chief.shield=0;chief.guard=0;chief.hp=1
 hurt(d.b,chief,d.p,50,0,false);assert.ok(!chief.alive);assert.equal(d.p.cool,0);assert.equal(d.b.glory.captains,1)
 // A raid restores.
 d=duel(holding('gorv','raid1','raid2','raid3b'),'gorv');d.p.hp=20;d.p.cool=9;d.b.glory.reap();assert.equal(d.p.hp,d.p.max);assert.equal(d.p.cool,0)
 d=duel(holding('tor','arms1','arms2','arms3b'),'tor');const light=swingDamage(d.p);d.p.heavy=true
 const base=duel(holding('tor','arms1','arms2'),'tor').p;const soft=swingDamage(base);base.heavy=true
 assert.ok(Math.abs(swingDamage(d.p)/light/(swingDamage(base)/soft)-1.45)<.01)
})
test('a fall gives back what the upgrade says, and the message says so',()=>{
 // Second lungs counts for arrows, which bring no breath without it.
 const shot=(...perks:string[])=>{const d=duel(holding('kesh',...perks),'kesh');d.p.stamina=10;d.foe.hp=1;hurt(d.b,d.foe,d.p,500,0,true,true);assert.ok(!d.foe.alive);return d.p.stamina-10}
 assert.equal(shot('might1','might2'),0);assert.ok(shot('might1','might2','might3b')>10)
 const fell=(who:Champion,cool:number)=>{
  const d=duel(holding(who,'gift1','gift2','gift3b'),who),b=d.b;d.p.cool=cool
  const chief=b.units.find(u=>u.side!==d.p.side&&u.namedPost&&u.look!=='troll')!;chief.shield=0;chief.guard=0;chief.hp=1
  hurt(b,chief,d.p,500,0,false);assert.ok(!chief.alive);return d
 }
 let d=fell('serin',9);assert.match(d.b.toast.text,/felled   ·   .+ ready$/)
 // Quick hands start over. They are not cut short.
 const max=d.p.coolMax;assert.ok(max>0)
 const r=new Battle({...raid,book:holding('rusk','gift1','gift2','gift3b')},'dawn','rusk').player
 r.cool=r.coolMax-1;assert.ok(quickdraw(r)>0)
 d=fell('rusk',r.cool);assert.ok(quickdraw(d.p)>quickdraw(r));assert.match(d.b.toast.text,/renewed$/)
 d=fell('rusk',1);assert.equal(d.p.cool,0);assert.match(d.b.toast.text,/ready$/)
})
test('a battle brings home its own part and leaves the rest of the book alone',()=>{
 const before:Book={vark:{xp:500,perks:[]}},now:Book={vark:{xp:550,perks:['vark.might1']},rusk:{xp:30,perks:[]}}
 // Another tab has earned and learned in the meantime.
 const book:Book={vark:{xp:900,perks:['vark.arms1'],arm:1},gorv:{xp:70,perks:[]}}
 bring(book,now,before)
 assert.deepEqual(book,{vark:{xp:950,perks:['vark.arms1','vark.might1'],arm:1},gorv:{xp:70,perks:[]},rusk:{xp:30,perks:[]}})
 bring(book,now,structuredClone(now));assert.equal(book.vark!.xp,950)
 bring(book,{vark:{xp:summit*2,perks:[]}},{});assert.equal(book.vark!.xp,summit)
})
test('days in a row are counted past two months, and a paid daily stays paid',()=>{
 const a=blank(),b=new Battle({...raid},'dawn');b.d.finish()
 for(let i=0;i<70;i++){b.m.daily=today(Date.UTC(2026,0,1)+i*864e5);enter(a,b,1)}
 const last=today(Date.UTC(2026,0,70));assert.equal(streak(a,last),70)
 a.paid=last;assert.equal(readAnnals(JSON.parse(JSON.stringify(a))).paid,last);assert.equal(streak(readAnnals(a),last),70)
 assert.equal(readAnnals({paid:'<b>'}).paid,undefined)
})
test('burdens weigh what they say and nothing else',()=>{
 assert.deepEqual(loadOf(['lives','x','heavy','heavy',3]),['heavy','lives']);assert.deepEqual(loadOf('heavy'),[])
 assert.ok(Math.abs(worth(['heavy','lives'],'warlord')-.32)<1e-9);assert.ok(Math.abs(worth(['heavy','lives'],'soldier')-.16)<1e-9);assert.equal(worth(undefined,'warlord'),0)
 assert.equal(worth(Object.keys(burdens) as Burden[],'warlord'),HEAVIEST);assert.equal(worth(['plain'],'warlord',0),0);assert.ok(Math.abs(worth(['plain'],'warlord',7)-.2)<1e-9)
 for(const k of Object.keys(burdens) as Burden[])assert.ok(burdens[k].info.length<70&&burdens[k].xp>0)
 const hit=(m:Match)=>{const b=new Battle(m,'dawn'),p=b.player,foe=b.units.find(u=>u.side!==p.side&&u.alive)!;p.shield=0;const hp=p.hp;hurt(b,p,foe,20,0,false);return hp-p.hp}
 assert.ok(Math.abs(hit({...raid,burdens:['heavy']})/hit(raid)-1.35)<.001)
 assert.equal(new Battle({...raid,burdens:['thin']}).muster.ash,new Battle(raid).muster.ash*1.5)
 assert.equal(new Battle({...raid,burdens:['thin']}).muster.ward,new Battle(raid).muster.ward)
 const bare=new Battle({...raid,burdens:['plain'],book:{vark:{xp:summit,perks:['vark.might1'],arm:2}}},'dawn','vark')
 assert.equal(bare.player.max,kits.vark.hp);assert.equal(bare.traits.dmg,0)
 const quiet=new Battle({...raid,burdens:['dark']},'dawn'),p=quiet.player,foe=quiet.units.find(u=>u.side==='ward'&&u.alive&&!u.mounted)!
 const loud=new Battle(raid,'dawn')
 for(const b of [quiet,loud]){const q=b.player,f=b.units[foe.id];b.place(f,q.x+1.2,q.z,q.y);q.shield=0;f.target=0;f.act('swing',1);f.actionTime=.2;f.yaw=Math.atan2(q.x-f.x,q.z-f.z)}
 assert.equal(warnings(quiet).length,0);assert.ok(warnings(loud).length>0);void p
 // One champion a night.
 const b=new Battle({...raid,burdens:['one']},'wall');b.earn(2000,'Objective');assert.ok(b.select('vark'))
 b.player.shield=0;b.hit(b.player,null,1e5,0);b.player.dead=b.player.respawn;b.step()
 assert.equal(b.player.role,'raider');b.earn(2000,'Objective');assert.equal(b.renown,0);assert.ok(!b.unlocked)
})
test('a night fought before teaches no deed or omen twice',()=>{
 const paid=(again:boolean)=>{const b=new Battle({...raid,omen:'blood',again},'wall');b.earn(2000,'Objective');b.select('vark');const n=b.gained;const d=b.deeds[0];b.glory.tally(d.id,d.goal);assert.ok(d.done);return b.gained-n}
 assert.ok(paid(false)>100);assert.equal(paid(true),0)
})
test('the third fall ends a night of three lives, and not a night already won',()=>{
 const fall=(b:Battle)=>{b.player.shield=0;b.hit(b.player,null,1e5,0);b.player.dead=b.player.respawn;b.step()}
 const b=new Battle({...raid,burdens:['lives']},'wall');assert.equal(b.lives,3)
 fall(b);fall(b);assert.equal(b.d.result,null);assert.equal(b.lives,1);fall(b)
 assert.equal(b.d.result!.win,false);assert.equal(b.d.result!.winner,'ward')
 const c=new Battle({...raid,burdens:['lives']},'sortie');c.deaths=2;c.d.ledger.push({phase:'sortie',time:1,name:'The great hall',winner:'ash',present:9,assisted:true})
 c.player.shield=0;c.hit(c.player,null,1e5,0);c.d.shake(500);assert.ok(c.d.fallAt>0)
 for(let i=0;i<300&&!c.d.result;i++)c.step()
 assert.equal(c.d.result!.win,true)
})
test('the daily battle is the same for everyone and pays the player’s own champion',()=>{
 const sides=new Set<string>(),seeds=new Set<number>()
 for(let i=0;i<40;i++){
  const date=today(Date.UTC(2026,11,1)+i*864e5),m=dailyMatch(date)
  assert.deepEqual(dailyMatch(date),m);sides.add(m.side);seeds.add(m.seed)
  assert.equal(m.burdens!.length,2);assert.ok(m.seed>=1&&m.seed<=2147483646)
  for(const who of lentTo(m)){const r=m.book![who]!;assert.equal(r.perks.length,5);assert.equal(spare(r),0);assert.deepEqual(restore({...m.book,version:3})[who],r)}
 }
 assert.deepEqual([sides.size,seeds.size],[2,40]);assert.ok(untilNext(Date.UTC(2026,0,1,23))===36e5)
 assert.notDeepEqual(lend('2026-12-23').vark,lend('2026-12-25').vark)
 const b=new Battle(dailyMatch('2026-12-23'),'wall'),who=b.heroes[0] as Champion
 b.earn(2000,'Objective');b.select(who);const xp=b.book[who]!.xp
 b.glory.gain(100);assert.equal(b.book[who]!.xp,xp);assert.ok(b.owed[who]!>100);assert.equal(b.choices,0)
 const own:Book={},n=b.owed[who]!;collect(own,b.owed);assert.equal(own[who]!.xp,n);collect(own,b.owed);assert.equal(own[who]!.xp,n)
})
test('a night is scored, written down and can be fought again',()=>{
 const m=dailyMatch('2026-12-23'),b=new Battle(m),r=new Replay('match')
 while(!b.d.result&&b.time<700)b.step(r.command(b))
 const s=scoreOf(b);assert.ok(s.total>0&&s.parts.length>2)
 const a=blank(),first=enter(a,b,Date.UTC(2026,11,23,12))
 assert.ok(first.record&&first.better);assert.equal(first.night.score,s.total)
 assert.equal(enter(a,b,Date.UTC(2026,11,23,13)).day!.tries,2)
 assert.equal(streak(a,'2026-12-23'),1);assert.equal(streak(a,'2026-12-24'),1);assert.equal(streak(a,'2026-12-25'),0)
 const back=readAnnals(JSON.parse(JSON.stringify(a)));assert.deepEqual(back,a)
 assert.equal(back.nights[0].match.seed,m.seed);assert.equal(back.nights[0].match.daily,'2026-12-23')
 assert.match(boast(first.night),/^Rainward daily 2026-12-23 · Isengard|Rohan · (Won|Lost)/)
 for(let i=0;i<50;i++)enter(a,b,i);assert.equal(a.nights.length,KEEP);assert.equal(a.fought,52)
 for(const bad of [null,3,'x',[],{nights:'no',days:[{date:'2026-99-99'}]},{nights:[{at:1,omen:'x'}]}])assert.deepEqual(readAnnals(bad),blank())
})
test('burdens and gear survive the browser’s store',()=>{
 const map=new Map<string,string>()
 ;(globalThis as any).localStorage={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>map.set(k,v)}
 write('Match',matchChoices({...readMatch(null),burdens:['heavy','dark']}));assert.deepEqual(readMatch(read('Match')).burdens,['heavy','dark'])
 const book:Book={gorv:{xp:summit,perks:['gorv.arms1'],arm:2,dye:3}}
 write('Book',book);assert.deepEqual(readBook(),book)
 assert.ok(challenges.soldier);const role:Role='gorv';assert.ok(kits[role])
})
