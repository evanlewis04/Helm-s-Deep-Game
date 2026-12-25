import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {Replay} from '../src/sim/replay'
import {BOOK,champions,entry,learn,open,plain,rankAt,restore,rival,spare,step,summit,TOP_RANK,traitsOf,trees} from '../src/sim/ascent'
import {deedsFor,omenOf,omens,pitches} from '../src/sim/saga'
import {hurt} from '../src/sim/combat'
import {defaultMatch,face,kits,neutral,phases,quickdraw,type Match,type Role} from '../src/sim/core'
import {reach,swingDamage,timing} from '../src/sim/weapon'

const raid:Match={...defaultMatch,side:'ash',mode:'conquest',saga:true,seed:1}
/** Every first choice at once, more than a player can hold, to exercise each effect. */
const master=(who:Role)=>Object.fromEntries(champions.filter(c=>c===who).map(c=>[c,{xp:summit,perks:trees[c].filter(p=>p.fork!=='b').map(p=>p.id)}]))

test('Isengard can take the Hornburg, and only by fighting for it',()=>{
 const b=new Battle(raid),r=new Replay('match');r.choose='vark'
 while(!b.d.result&&b.time<700)b.step(r.command(b))
 assert.ok(b.d.result?.win);assert.equal(b.d.result?.winner,'ash')
 assert.equal(b.d.resolve,0);assert.ok(b.spoils.some(s=>s.by==='ash'),'a store was raided')
 assert.ok(b.gained>300&&b.rank.rank>=2)
 assert.ok(['sortie','dawn'].includes(b.phase),'it falls at its own hall')
})
test('a player who does nothing does not take it',()=>{
 const b=new Battle({...raid,seed:3})
 while(!b.d.result&&b.time<840)b.step(neutral(b.faceYaw))
 assert.equal(b.d.result?.win,false);assert.ok(b.d.resolve>30)
})
test('resolve cannot run out before the fight reaches the hall',()=>{
 for(const phase of phases.slice(1,5)){
  const b=new Battle(raid,phase);b.d.shake(500)
  assert.ok(b.d.resolve>0,phase);assert.equal(b.d.fallAt,-1)
 }
 const b=new Battle({...raid,mode:'chronicle'},'dawn');b.d.shake(500);assert.equal(b.d.resolve,100)
})
test('a champion takes several minutes of work, and less after a fall',()=>{
 const b=new Battle(raid,'wall')
 assert.ok(b.heroCost>=400)
 b.earn(200,'Objective');assert.ok(!b.unlocked)
 b.earn(1000,'Objective');assert.equal(b.renown,b.heroCost);assert.deepEqual(b.heroes,['vark','rusk','gorv'])
 const first=b.heroCost
 assert.ok(b.select('gorv'));assert.ok(b.heroCost<first)
})
test('every champion has sixteen upgrades that all change something real',()=>{
 for(const who of champions){
  const tree=trees[who]
  assert.equal(tree.length,16);assert.equal(new Set(tree.map(p=>p.id)).size,16);assert.equal(new Set(tree.map(p=>p.name)).size,16)
  for(const p of tree){
   assert.ok(Object.values(p.fx).some(v=>v>0),p.id)
   assert.ok(p.name.length<24&&p.info.length<110,p.id)
   assert.equal(!!p.fork,p.tier===3);assert.equal(rival(who,p)?.branch,p.fork&&p.branch)
  }
 }
 assert.equal(rankAt(summit).rank,TOP_RANK)
})
test('upgrades follow their path, cost a rank each and survive a damaged save',()=>{
 const book={},r=entry(book,'vark')
 assert.equal(open('vark',r,'vark.arms1'),'poor')
 r.xp=step(0)+step(1)
 assert.equal(open('vark',r,'vark.arms2'),'locked');assert.ok(!learn('vark',r,'vark.arms2'))
 assert.ok(learn('vark',r,'vark.arms1')&&learn('vark',r,'vark.arms2'));assert.equal(spare(r),0)
 assert.ok(!learn('vark',r,'vark.might1'))
 assert.deepEqual(restore({...JSON.parse(JSON.stringify(book)),version:BOOK}),book)
 for(const bad of [null,7,'x',[],{vark:{xp:'9'}},{vark:null}])assert.deepEqual(restore(bad),{})
 // More upgrades than the experience could buy, an unknown one and a skipped step.
 const odd=restore({version:BOOK,vark:{xp:step(0),perks:['vark.arms2','vark.arms1','vark.might1','none']}})
 assert.equal(odd.vark!.perks.length,1)
})
test('upgrades change the blade, the body and the special',()=>{
 for(const who of champions){
  const side=kits[who].side,base:Match={...defaultMatch,side}
  const a=new Battle(base,'dawn',who),b=new Battle({...base,book:master(who)},'dawn',who)
  const p=a.player,q=b.player,t=b.traits
  assert.deepEqual(a.traits,plain());assert.deepEqual(t,traitsOf(who,master(who)))
  assert.equal(q.max,p.max+t.hp);assert.equal(q.hp,q.max)
  assert.ok(swingDamage(q)>swingDamage(p)&&timing(q,false)<=timing(p,false)&&reach(q)>=reach(p))
  assert.ok(q.coolMax<=p.coolMax)
 }
 const b=new Battle({...raid,book:master('rusk')},'dawn','rusk')
 b.step({...neutral(Math.PI),ability:true})
 assert.ok(quickdraw(b.player)>5.8,'a longer Quickdraw')
 // Falling returns the player to plain infantry with no upgrades.
 b.player.shield=0;b.hit(b.player,null,1e5,0);b.player.dead=b.player.respawn;b.step()
 assert.equal(b.player.role,'raider');assert.equal(b.player.traits,null);assert.equal(b.player.max,kits.raider.hp)
 assert.equal(b.champion,'rusk')
})
test('a split volley looses three arrows and a bodkin passes through',()=>{
 const b=new Battle({...raid,omen:'clear',book:master('rusk')},'dawn','rusk'),p=b.player
 const foes=b.units.filter(u=>u.side==='ward'&&!u.mounted&&u.look==='warden').slice(0,2)
 b.units.splice(0,b.units.length,p,...foes);b.units.forEach((u,i)=>u.id=i)
 b.place(p,-13,60);b.place(foes[0],-13,54);b.place(foes[1],-13,51.5)
 for(const f of foes){f.shield=0;f.stun=99;f.yaw=f.oldYaw=Math.PI;f.hp=f.max=30;f.stride=0}
 let most=0
 for(let i=0;i<45&&foes.some(f=>f.alive);i++){b.step({...neutral(face(p,foes[0]),.22),attack:i<30});most=Math.max(most,b.shots.length);for(const f of foes){f.stun=99;f.yaw=Math.PI}}
 assert.ok(most>=3,'three shafts: '+most);assert.ok(foes.every(f=>!f.alive),'through the first and into the second')
})
test('the war horn staggers foes and calls soldiers who follow',()=>{
 const b=new Battle({...raid,book:master('gorv')},'dawn','gorv'),p=b.player
 const foe=b.units.find(u=>u.side==='ward'&&!u.mounted&&!u.elite)!
 b.place(foe,p.x+2,p.z-2,p.y);foe.shield=0
 b.step({...neutral(Math.PI),ability:true})
 for(let i=0;i<24;i++)b.step()
 const band=b.units.filter(u=>u.company==='band'&&u.alive)
 assert.equal(band.length,4);assert.ok(band.some(u=>u.look==='mauler'))
 assert.ok(foe.stun>0||!foe.alive);assert.ok(p.cool>8&&p.cool<=p.coolMax)
 assert.ok(b.effects.some(e=>e.kind==='horn'&&e.skill==='gorv'))
})
test('raid sites stand on open ground and pay when the work is finished',()=>{
 for(let seed=1;seed<=40;seed++){
  const b=new Battle({...raid,seed},seed%2?'wall':'breach')
  // Three in each of four regions, and four for the big job, which clears its own ground. Each house has one more.
  assert.equal(b.spoils.filter(s=>s.region==='job').length,4);assert.ok(b.spoils.length>=17&&b.spoils.length<=19)
  for(const s of b.spoils)assert.ok(b.field.walkable(s.x,s.z),s.region+' '+s.x+','+s.z)
 }
 assert.ok(Object.values(pitches).every(p=>p.length>=3))
 const b=new Battle(raid,'retreat'),p=b.player
 for(let i=0;i<12;i++)b.step()
 const s=b.spoils.find(x=>x.state==='ready')!;assert.ok(s)
 b.units.length=1;b.place(p,s.x+1.2,s.z,s.y);p.hp=20
 const was=b.d.resolve,xp=b.gained,renown=b.renown
 for(let i=0;i<120&&(s.state as string)!=='done';i++){b.step({...neutral(),use:true});if((s.state as string)!=='done')assert.equal(b.raiding,s)}
 assert.equal(s.state,'done');assert.equal(s.by,'ash')
 assert.ok(b.d.resolve<was&&b.gained>xp&&b.renown>renown&&p.hp>50)
})
test('omens and challenges are fair to both, and deeds suit the side',()=>{
 const seen=new Set(Array.from({length:200},(_,i)=>omenOf(i*7919+3)));assert.equal(seen.size,Object.keys(omens).length)
 const strike=(challenge:'story'|'warlord')=>{
  const b=new Battle({...raid,omen:'clear',challenge},'wall'),p=b.player,foe=b.units.find(u=>u.side==='ward'&&!u.elite)!
  p.shield=foe.shield=0;const a=p.hp,c=foe.hp
  hurt(b,p,foe,20,0);hurt(b,foe,p,20,0);return [a-p.hp,c-foe.hp]
 }
 const easy=strike('story'),hard=strike('warlord')
 assert.ok(easy[0]<hard[0]&&easy[1]>hard[1])
 for(let seed=0;seed<30;seed++)for(const side of ['ash','ward'] as const){
  const d=deedsFor(seed,side,'conquest','short');assert.equal(d.length,3);assert.equal(new Set(d.map(x=>x.id)).size,3)
  if(side==='ash')assert.ok(!d.some(x=>x.id==='ladder'))
  assert.ok(d.every(x=>!x.text.includes('#')))
 }
})
test('a plain match has no omens, sites or deeds',()=>{
 const b=new Battle({...defaultMatch});assert.equal(b.spoils.length+b.deeds.length,0);assert.equal(b.omen,'clear')
 assert.deepEqual(b.muster,{ward:1,ash:1})
})
test('the last door can be taken, and nothing talks over the fall',()=>{
 const b=new Battle({...raid,seed:22},'sortie'),r=new Replay('match');r.choose='vark'
 b.d.resolve=18
 while(b.d.fallAt<0&&b.time<220&&!b.d.result)b.step(r.command(b))
 assert.ok(b.d.fallAt>0,'it falls');assert.ok(b.d.tookHall);assert.equal(b.phase,'sortie')
 assert.equal(b.toast.text,'The Hornburg falls');assert.equal(b.d.objective().label,'The Hornburg falls')
 const when=b.time
 while(!b.d.result&&b.time<when+9){b.step();assert.equal(b.phase,'sortie');assert.notEqual(b.toast.text,'First light')}
 assert.ok(b.d.result?.win&&b.time-when>4.8);assert.match(b.d.result!.detail,/last door/)
})
test('every order won moves the bar, and an idle night cannot wear Rohan out',()=>{
 for(const length of ['short','full'] as const)for(const phase of ['wall','breach','retreat'] as const){
  const b=new Battle({...raid,length},phase);b.d.resolve={wall:100,breach:56,retreat:34}[phase]
  for(let i=0;i<b.d.list.length;i++){
   const was=b.d.resolve;b.d.participation=5;b.d.mark('ash','x');assert.ok(b.d.resolve<was,length+' '+phase+' '+i)
  }
 }
 const b=new Battle({...raid,length:'full'},'retreat');b.d.resolve=34
 const captain=b.units.find(u=>u.side==='ward'&&u.elite&&u.alive&&u.role!=='warden')!,other=b.units.find(u=>u.side==='ash'&&!u.player)!
 hurt(b,captain,other,1e5,0,false);assert.ok(34-b.d.resolve<.5)
})
test('the horn does not swell the host for good, and the culvert spares the wounded under any moon',()=>{
 const b=new Battle(raid,'dawn','gorv')
 for(let i=0;i<8;i++){b.glory.horn();for(let k=0;k<9;k++)b.step()}
 const called=b.units.filter(u=>u.company==='band'&&u.alive)
 assert.ok(called.length<=9);assert.ok(b.units.filter(u=>u.company==='reserve').length>=6)
 const c=new Battle({...raid,omen:'blood'},'wall');c.player.shield=0;c.player.hp=20
 hurt(c,c.player,null,19,0);assert.ok(c.player.alive)
})
test('experience from a night on foot is kept by a champion, once',()=>{
 const b=new Battle(raid,'wall');b.glory.gain(100)
 const pool=b.glory.pool;assert.ok(pool>0)
 b.glory.settle();b.glory.settle()
 assert.ok(b.heir);assert.equal(b.book[b.heir!]!.xp,pool);assert.equal(b.glory.pool,0)
})
test('the two court orders go to a champion who holds the marker, never to an idle one',()=>{
 for(const [phase,place] of [['retreat','Keep approach'],['sortie','Signal court']] as const)for(const holds of [true,false]){
  const b=new Battle({...raid,seed:21},phase,'vark')
  while(b.d.order?.place!==place&&b.time<300){b.player.hp=b.player.max;b.step(neutral())}
  const o=b.d.order!,n=b.d.ledger.length
  while(b.d.ledger.length===n&&b.time<400){
   const p=b.player;p.hp=p.max;b.lastEffort=b.time
   if(holds&&Math.hypot(p.x-o.x,p.z-o.z)>2)b.place(p,o.x,o.z)
   b.step(holds?{...neutral(),use:true}:neutral())
  }
  assert.equal(b.d.ledger.at(-1)!.winner,holds?'ash':'ward',place)
 }
})
test('Warlord braces against a champion who has learned a lot; other nights do not',()=>{
 const loss=(challenge:'soldier'|'warlord',book={})=>{const b=new Battle({...raid,challenge,book},'dawn','vark');b.d.resolve=90;b.d.shake(10);return 90-b.d.resolve}
 assert.ok(loss('warlord',master('vark'))<loss('warlord')*.8)
 assert.equal(loss('soldier',master('vark')),loss('soldier'))
})
test('once the Hornburg falls nothing talks over it',()=>{
 const b=new Battle(raid,'dawn','vark');b.d.resolve=1;b.d.shake(50)
 const said=b.toast.text;assert.equal(said,'The Hornburg falls')
 b.message('Captives freed');assert.equal(b.toast.text,said)
})
