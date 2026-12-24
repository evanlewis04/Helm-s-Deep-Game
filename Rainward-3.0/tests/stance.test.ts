import assert from 'node:assert/strict'
import test from 'node:test'
import {Battle} from '../src/sim/battle'
import {hurt,startAttack} from '../src/sim/combat'
import {STEP,defaultMatch,dist,kits,neutral,type Role} from '../src/sim/core'
import {COST,RECOVERED,STAMINA,crushing,steadiness,window} from '../src/sim/stance'

/** The player alone on the grass, with whoever is asked for. */
function arena(role:Role='warden',challenge='soldier'){
 const side=kits[role].side
 const b=new Battle({...defaultMatch,side,density:.5,challenge} as ConstructorParameters<typeof Battle>[0],'wall',role,'field'),p=b.player
 b.units.length=1;b.place(p,13,22);p.shield=0;p.cd=0;p.yaw=p.oldYaw=b.faceYaw=0
 const foe=(kind:Role,z=1.9)=>{const v=b.create(kind,13,22+z);if(kind==='raider')v.assault='raider';v.shield=0;v.yaw=v.oldYaw=Math.PI;v.cd=9;return v}
 return {b,p,foe}
}
const keep=(b:Battle)=>{b.player.hp=b.player.max;for(const u of b.units)if(!u.player){u.hp=u.max;u.cd=9}}

test('every champion and soldier who holds attack runs out of breath within a dozen cuts',()=>{
 for(const role of ['warden','raider','serin','tor','vark','gorv'] as Role[]){
  const {b,p}=arena(role);let cuts=0,last=0
  for(let i=0;i<30*20&&!p.winded;i++){b.step({...neutral(),attack:true});for(const f of b.effects)if(f.kind==='swing'&&f.id>last){last=f.id;cuts++}}
  assert.ok(p.winded,role+' never tires');assert.ok(cuts<=13&&cuts>=4,role+' '+cuts)
 }
})
test('breath comes back with rest, even to someone who keeps swinging while winded',()=>{
 const {b,p}=arena();p.stamina=0;p.winded=true
 for(let i=0;i<30*8&&p.winded;i++)b.step({...neutral(),attack:true})
 assert.ok(!p.winded&&p.stamina>=RECOVERED-1)
 for(let i=0;i<30*5;i++)b.step(neutral())
 assert.equal(p.stamina,STAMINA)
})
test('a heavy blow costs breath, takes longer, and goes through a raised shield',()=>{
 const {b,p,foe}=arena(),v=foe('raider')
 v.max=v.hp=400;v.guard=.4;v.brace=2
 startAttack(b,p,v,false,0,0,true)
 assert.ok(p.heavy);const heavy=p.duration
 for(let i=0;i<40&&p.action==='swing';i++){v.cd=9;b.step(neutral())}
 assert.ok(v.hp<400-20,'it lands');assert.equal(v.guard,0)
 assert.ok(p.stamina<=STAMINA-COST.heavy+30)
 const q=arena();startAttack(q.b,q.p,q.foe('raider'),false,0);assert.ok(heavy>q.p.duration*1.4)
})
test('a quick cut on a raised shield does little and never stuns an ordinary attacker',()=>{
 const {b,p,foe}=arena(),v=foe('raider');v.max=v.hp=400;v.guard=.1
 hurt(b,v,p,40,1)
 assert.equal(p.stun,0);assert.ok(400-v.hp<12)
 const c=foe('vark');c.guard=.1;hurt(b,c,p,40,1);assert.ok(p.stun>.3,'a captain does turn it')
})
test('posture breaks once, opens him to harder blows, and cannot be chained',()=>{
 const {b,p,foe}=arena(),v=foe('vark');v.max=v.hp=5000
 p.heavy=true
 let n=0;while(v.reel<=0&&n++<9){v.guard=0;hurt(b,v,p,40,1)}
 assert.equal(n,Math.ceil(steadiness(v)/45))
 const before=v.hp;hurt(b,v,p,40,1);const open=before-v.hp
 v.reel=0;const then=v.hp;hurt(b,v,p,40,1);assert.ok(open>(then-v.hp)*1.4)
 for(let i=0;i<9;i++)hurt(b,v,p,40,1)
 assert.equal(v.reel,0,'he has found his feet for a while')
})
test('crushing blows break a held guard but not a parry, and not twice in a row',()=>{
 const {b,p,foe}=arena(),v=foe('raider');v.heavy=true
 assert.ok(crushing(v))
 p.guard=.6;hurt(b,p,v,30,2);assert.ok(p.stun>=.4&&b.hitText==='Guard broken');const left=p.stamina
 assert.ok(left<STAMINA);p.stun=0;p.shield=0;p.guard=.6;hurt(b,p,v,30,2);assert.equal(p.stun,0)
 p.shield=0;p.guard=.1;const hp=p.hp;hurt(b,p,v,30,2);assert.equal(p.hp,hp);assert.equal(b.hitText.startsWith('Parry')||b.hitText.includes('Off'),true)
})
test('beating on the guard key is no defence',()=>{
 const {b,p}=arena(),calm=window(p)
 for(let i=0;i<12;i++)b.step({...neutral(),block:i%3!==2})
 assert.ok(window(p)<calm*.6)
 for(let i=0;i<30;i++)b.step(neutral())
 b.step({...neutral(),block:true});assert.equal(window(p),calm)
})
test('only so many foes press the player at once, and nobody is left waiting for ever',()=>{
 for(const [challenge,limit] of [['story',2],['soldier',3],['warlord',4]] as const){
  const {b,p}=arena('warden',challenge)
  for(let i=0;i<12;i++){const a=i*.52,v=b.create('raider',13+Math.sin(a)*3,22+Math.cos(a)*3);v.shield=0}
  let most=0,sum=0,n=0;const struck=new Set<number>()
  for(let i=0;i<30*16;i++){
   p.hp=p.max;p.shield=0;for(const u of b.units)if(!u.player)u.hp=u.max
   b.step(neutral())
   const now=b.units.filter(u=>!u.player&&u.action==='swing'&&!u.landed&&u.target===0&&dist(u,p)<5)
   for(const u of now)struck.add(u.id)
   most=Math.max(most,now.length);sum+=now.length;n++
  }
  assert.ok(most<=limit,`${challenge}: ${most} at once`);assert.ok(sum/n>.25,`${challenge}: they do attack`)
  assert.ok(struck.size>=5,`${challenge}: ${struck.size} had a turn`)
 }
})
test('a duel keeps the ranks back and ends when they part',()=>{
 const {b,p,foe}=arena('serin'),v=foe('vark');v.max=v.hp=900
 hurt(b,v,p,20,1);assert.equal(b.duel?.foe,v)
 b.place(p,13,44);for(let i=0;i<30*4;i++){keep(b);v.fixed=true;b.step(neutral())}
 assert.equal(b.duel,null)
})
test('the player gets his breath back when he returns to the field',()=>{
 const {b,p}=arena();p.stamina=3;p.winded=true;b.deployPlayer('order','warden')
 assert.equal(p.stamina,STAMINA);assert.equal(p.winded,false)
})
test('a clean parry leaves the next one as easy, and pays more for a crushing blow',()=>{
 const {b,p,foe}=arena(),v=foe('raider')
 b.step({...neutral(),block:true});hurt(b,p,v,20,1)
 assert.equal(b.hitText,'Parry');const light=v.posture
 for(let i=0;i<2;i++)b.step(neutral())
 b.step({...neutral(),block:true})
 assert.ok(!p.flurry);assert.ok(window(p)>.3)
 const c=arena(),u=c.foe('gorv');c.b.step({...neutral(),block:true});u.cd=0
 startAttack(c.b,u,c.p,false,Math.PI,0,true);assert.ok(u.heavy);hurt(c.b,c.p,u,20,1)
 assert.ok(u.posture>light+10)
})
test('a bolt in flight is neither a quick cut nor the heavy blow thrown after it',()=>{
 const deal=(kind:Role,look:string|null,heavy:boolean)=>{
  const {b,p,foe}=arena('vela'),v=foe(kind);if(look)v.assault=look as never
  v.max=v.hp=900;p.heavy=heavy;hurt(b,v,p,60,5,true,false,true);return [900-v.hp,v.posture]
 }
 const plain=deal('raider',null,false)
 assert.deepEqual(deal('raider','mauler',false)[0],plain[0]);assert.deepEqual(deal('raider',null,true),plain)
})
test('a captain who is fighting somebody else holds no duel, and an arrow from afar starts none',()=>{
 const {b,p,foe}=arena(),v=foe('gorv',9);v.max=v.hp=4000
 hurt(b,v,p,10,1);assert.equal(b.duel,null)
 b.place(v,13,24);v.shield=0;hurt(b,v,p,10,1,true,true);assert.equal(b.duel,null)
 hurt(b,v,p,10,1);assert.equal(b.duel!.foe,v)
 b.place(v,13,30)
 for(let i=0;i<30*4&&b.duel;i++){keep(b);v.target=-1;v.fixed=true;v.decision=9;b.step(neutral())}
 assert.equal(b.duel,null)
})
test('only a few wait their turn, however many are near',()=>{
 for(const challenge of ['story','soldier','warlord']){
  const {b,p,foe}=arena('warden',challenge)
  for(let i=0;i<16;i++){const v=foe('raider');b.place(v,13+Math.sin(i*.39)*3.2,22+Math.cos(i*.39)*3.2)}
  let most=0
  for(let i=0;i<30*12;i++){p.hp=p.max;p.stun=0;b.step(neutral());most=Math.max(most,b.units.filter(u=>u.alive&&u.waits>b.time&&dist(u,p)<4.4).length)}
  assert.ok(most>0&&most<=b.terms.press+1,challenge+' '+most)
 }
})
test('two crushing blows never come at once',()=>{
 const {b,p,foe}=arena('warden','warlord')
 for(const [x,look] of [[-1.5,'hillman'],[0,null],[1.5,'mauler']] as const){const v=foe(look?'raider':'gorv');if(look)v.assault=look;b.place(v,13+x,23.4)}
 let both=0
 for(let i=0;i<30*60;i++){
  p.hp=p.max;p.stun=0;for(const u of b.units)u.hp=u.max
  b.step(neutral())
  if(b.units.filter(u=>!u.player&&u.target===0&&u.action==='swing'&&!u.landed&&crushing(u)).length>1)both++
 }
 assert.equal(both,0)
})
test('a heavy blow asked for in the middle of a cut follows it',()=>{
 for(const role of ['warden','tor','vark'] as Role[])for(let at=1;at<16;at+=3){
  const {b,p}=arena(role);let got=false
  for(let i=0;i<60&&!got;i++){b.step({...neutral(),attack:true,heavy:i===at});got=p.heavy}
  assert.ok(got,role+' '+at)
 }
})
test('two hillmen ready in the same instant still strike one after the other',()=>{
 let struck=0
 for(let n=0;n<40;n++){
  const {b,p,foe}=arena('warden','warlord'),pair=[-.8,.8].map(x=>{const v=foe('raider');v.assault='hillman';b.place(v,13+x,23.5);v.cd=v.decision=0;return v})
  b.time=n*.7
  for(let i=0;i<45;i++){
   p.hp=p.max;p.stun=0;b.step(neutral())
   const now=pair.filter(u=>u.action==='swing'&&!u.landed&&crushing(u)).length
   assert.ok(now<2);struck+=now
  }
 }
 assert.ok(struck>0)
})
test('one heavy press after a parry is one riposte and nothing more',()=>{
 const {b,p}=arena('serin');let blows=0,last=0
 p.counter=1
 for(let i=0;i<60;i++){b.step({...neutral(),heavy:i===0});for(const f of b.effects)if(f.kind==='swing'&&f.id>last){last=f.id;blows++}assert.ok(!p.heavy)}
 assert.equal(blows,1)
})
test('a heavy blow asked for without breath or from the saddle is forgotten, not saved up',()=>{
 const {b,p}=arena();p.winded=true;p.stamina=0
 for(let i=0;i<30*5;i++){b.step({...neutral(),attack:true,heavy:i===6});if(p.heavy)assert.fail('it came later')}
 const c=arena('serin');c.p.mounted=true
 for(let i=0;i<60;i++)c.b.step({...neutral(),attack:true,heavy:i===6})
 c.p.mounted=false
 for(let i=0;i<30;i++){c.b.step({...neutral(),attack:true});assert.ok(!c.p.heavy)}
})
