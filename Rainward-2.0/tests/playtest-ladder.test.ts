import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {defaultMatch,neutral,STEP} from '../src/sim/core'
import {warnings} from '../src/ui/threats'

const match={...defaultMatch,length:'slice' as const,seed:137,density:1}

test('a ladder travels with living troops and cannot raise itself on an empty field',()=>{
  const b=new Battle(match),l=b.field.ladders[1]
  const crew=b.units.filter(u=>u.crewSlot>=0&&u.lane===l.index)
  assert.ok(crew.length>=2&&l.haul>5)
  const distance=l.haul,start=crew.map(u=>u.z)
  for(let i=0;i<8/STEP;i++)b.step()
  assert.equal(b.phase,'rain')
  assert.ok(l.haul<distance-5)
  crew.forEach((u,i)=>{
    assert.ok(u.alive&&u.carry>0&&u.crewSlot>=0)
    assert.ok(Math.abs(start[i]-u.z-(distance-l.haul))<.05)
  })
  // Remove both carriers and nearby soldiers before the first hook catches.
  b.units.length=1
  for(let i=0;i<14/STEP;i++)b.step()
  assert.equal(b.phase,'wall')
  assert.ok(b.field.ladders.every(l=>!l.locked&&l.lift===0))
})

test('ordinary interaction steps onto the ladder, clears the prompt, and rewards each ascent only once per raise',()=>{
  const b=new Battle({...match,side:'ash'},'wall'),p=b.player
  b.units.length=1
  // Fight away from the marked ladder so area presence never adds passive points.
  const l=b.field.ladders[0]
  l.bearing=0;l.lift=1;l.locked=true;l.raised=1
  b.field.invalidate(true)
  b.place(p,l.x+.16,l.foot.z+2.61)
  const advance=(dir:1|-1)=>{
    const steps=b.climbs
    b.step({...neutral(Math.PI),use:true})
    assert.equal(p.link?.dir,dir)
    for(let i=0;p.link&&i<105;i++){
      const {x,y,z}=p
      b.step(neutral(Math.PI))
      assert.ok(Math.hypot(p.x-x,p.y-y,p.z-z)<.36,'unexpected one-tick snap onto a rung')
    }
    assert.equal(p.link,null);assert.equal(b.climbs,steps+1)
    assert.equal(b.usePrompt,'','the previous climb prompt cannot carry across a landing')
    assert.ok(b.field.walkable(p.x,p.z))
    if(dir===1)assert.ok(p.shield>.2,'allow a response after regaining control')
  }
  advance(1)
  const first=b.renown
  assert.ok(first>0&&first<100)
  advance(-1);assert.equal(b.renown,first)
  advance(1);assert.equal(b.renown,first)
  advance(-1)
  l.raised++
  advance(1)
  assert.ok(b.renown>first)
})

test('an incoming swing becomes legible at the crest while the last hand is on the ladder',()=>{
  const b=new Battle({...match,side:'ash'},'wall'),p=b.player
  b.units.length=1
  const l=b.field.ladders[1]
  l.bearing=0;l.lift=1;l.locked=true
  b.place(p,l.x,l.foot.z)
  assert.ok(b.climb(p,l,1))
  for(let i=0;p.link&&p.link.value<.95&&i<100;i++)b.step(neutral(Math.PI))
  assert.ok(p.link&&p.shield>.2)
  const guard=b.create('warden',l.x,.25)
  guard.act('swing',1.13);guard.target=p.id;guard.yaw=0
  assert.ok(warnings(b).some(signal=>signal.from===guard&&signal.left>.3))
  const hp=p.hp
  for(let i=0;i<8;i++)b.step(neutral(Math.PI))
  assert.ok(!p.link&&p.hp===hp)
})

test('between overlapping hooks, E pushes the nearest raised ladder',()=>{
  for(const otherRaised of [false,true]){
    const b=new Battle(match,'wall')
    b.units.length=1
    const farther=b.field.ladders[1],near=b.field.ladders[4]
    farther.bearing=near.bearing=0
    farther.lift=otherRaised?1:0;farther.locked=otherRaised
    near.lift=1;near.locked=true
    b.place(b.player,-23.4,1.35)
    b.step({...neutral(),use:true})
    assert.match(b.usePrompt,/push ladder/i)
    assert.equal(farther.pushing,0)
    assert.ok(near.pushing>0)
  }
})

test('holding E to descend reserves a turn until the ascending column clears',()=>{
  const b=new Battle({...match,side:'ash'},'wall'),p=b.player,l=b.field.ladders[1]
  b.units.length=1
  l.bearing=0;l.locked=true;l.lift=1
  b.place(p,l.x,1.6)
  const inbound=b.create('raider',l.x,5.2)
  assert.ok(b.climb(inbound,l,1))
  for(let i=0;i<26;i++)b.step(neutral(Math.PI))
  const held={...neutral(Math.PI),use:true}
  for(let i=0;i<11;i++)b.step(held)
  assert.ok(inbound.link&&inbound.link.value>.25)
  assert.ok(!p.link)
  assert.match(b.usePrompt,/wait/i)
  const next=b.create('raider',l.x,5.2)
  assert.ok(!b.climb(next,l,1),'a new arrival cannot jump the queue')
  for(let i=0;i<100&&!p.link;i++){
    b.step(held)
    assert.ok(!p.link||!inbound.link)
  }
  assert.equal(b.player.link?.dir,-1)
  assert.equal(b.usePrompt,'')
  for(let i=0;i<100&&b.player.link;i++){
    b.step(held)
    assert.ok(!next.link,'no counterflow during descent')
  }
  assert.equal(b.player.link,null)
  assert.equal(b.climbs,1)
  assert.equal(p.y,0)
})

test('the east hook keeps feeding the wall when a packed column blocks the first queued climber',()=>{
  const b=new Battle({...defaultMatch,side:'ash',mode:'free'},'retreat')
  b.d.held=true;b.field.broken=false;b.field.open=true;b.field.rebuild()
  b.units.length=1;b.place(b.player,-26,24)
  const hook=b.field.ladders[3],entered=new Set<number>()
  for(let i=0;i<31;i++)b.create('raider',hook.x+i%5-2,4.9+Math.floor(i/5)*1.14)
  for(let tick=0;tick<24/STEP;tick++){
    b.step(neutral())
    for(const u of b.units)if(u.link?.index===hook.index)entered.add(u.id)
  }
  assert.ok(entered.size>=10,'the front rank must not hold the whole column indefinitely')
})
