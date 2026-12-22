/**
 * Deterministic range, contact and steering probes. Run with
 *   node --import tsx tools/playtest/arsenal.mjs [--baseline]
 * Stationary targets isolate attack logic. Use campaign.mjs to measure actual
 * crowds, contact and survival. Neither script writes to the game.
 */
import {mod,point,round,save} from './harness.mjs'
import assert from 'node:assert/strict'
const {Battle}=await mod('sim/battle')
const {defaultMatch,neutral,kits,turn,dist,assaultKits}=await mod('sim/core')
const roles=['warden','raider','serin','tor','vark','kesh','vela']
if(assaultKits)roles.push('pikeman','climber')
if(kits.rider)roles.push('rider')
const go=(b,inputs={},n=1)=>{for(let i=0;i<n;i++)b.step({...neutral(0,.04),...inputs})}
function scene(name='warden',mounted=false){
  const type=kits[name]?name:'raider',side=kits[type].side
  const m={...defaultMatch,side,density:.5,seed:137}
  if(type==='raider')m.assault=name
  const b=new Battle(m,mounted?'dawn':'wall'),p=b.player
  b.units.length=1
  b.deployPlayer('order',type)
  b.place(p,-13,19)
  p.shield=0;p.mounted=mounted
  p.yaw=p.oldYaw=p.steer=b.faceYaw=0
  const dummy=(x,z,unit=side==='ward'?'raider':'warden')=>{
    // Refuge columns can stand completely still and receive damage.
    const u=b.create(unit,p.x+x,p.z+z,'refuge')
    u.fixed=true;u.shield=0;u.hp=u.max=300;u.injury=-10;u.yaw=Math.PI
    return u
  }
  return {b,p,dummy}
}
function range(name,mounted=false){
  let focused=0,connect=0,damage=0,stun=0,firstContact=0,range
  for(let tenth=16;tenth<=52;tenth++){
    const d=tenth/10,{b,p,dummy}=scene(name,mounted),v=dummy(0,d)
    range=p.kit.range
    go(b,{attack:true})
    if(b.focus===v)focused=d
    for(let i=0;i<38&&v.hp===v.max;i++)go(b)
    if(v.hp<v.max){
      connect=d
      if(d===2){
        damage=round(v.max-v.hp);stun=round(v.stun)
        firstContact=round(b.time)
      }
    }
  }
  return {name,mounted,range,focused,connect,gap:round(focused-connect),damage,stun,firstContact}
}
function cast(name){
  const {b,p,dummy}=scene(name,name==='rider')
  const targets=[[0,2.5],[1.9,.3],[0,4.8],[0,-2],[0,9]].map(([x,z])=>dummy(x,z))
  const ally=dummy(-3,0,p.side==='ward'?'warden':'raider')
  p.hp-=70;ally.hp-=120
  const old=p.hp,allyHP=ally.hp
  let contact=null,stun=0
  go(b,{ability:true})
  const pose=p.action,cooldown=round(p.cool),flight=p.flight?.type??null
  for(let i=0;i<=60;i++){
    for(const v of targets){
      if(v.hp<v.max)contact??=round(b.time)
      stun=Math.max(stun,v.stun)
    }
    go(b)
  }
  return {name,ability:p.kit.ability,pose,flight,cooldown,contact,stun:round(stun),
    damage:targets.map(v=>round(v.max-v.hp)),self:round(p.hp-old),ally:round(ally.hp-allyHP),distance:round(p.z-19)}
}
function vault(wall){
  const {b,p,dummy}=scene('kesh')
  if(wall)b.place(p,-29,1.8)
  const yaw=wall?Math.PI/2:0
  const targets=wall?[dummy(3,1.28),dummy(3,0)]:[dummy(0,3),dummy(0,4),dummy(0,5)]
  go(b,{ability:true,yaw})
  const plan=p.flight?.points
  go(b,{yaw},60)
  assert.ok(!p.flight&&b.field.walkable(p.x,p.z))
  return {wall,plan,at:point(p),targets:targets.map(u=>point(u)),damage:targets.map(u=>round(u.max-u.hp))}
}
function parried(key){
  const {b,p,dummy}=scene('serin'),enemy=dummy(0,1.8)
  enemy.guard=.1
  go(b,{attack:true})
  for(let t=0;t<30&&p.stun===0;t++)go(b)
  assert.ok(p.stun>0,'Expected a parry')
  const start=point(p),stun=round(p.stun)
  go(b,{[key]:true},3)
  return {key,stun,stillStunned:p.stun>0,action:p.action,cooldown:round(p.cool),evade:round(p.evade),travel:round(p.z-start[2])}
}
function turnRide(name){
  const {b,p}=scene(name,true)
  const charge={sprint:true,forward:1}
  go(b,charge,42)
  const straight=point(p),start=p.yaw
  go(b,{...charge,yaw:Math.PI})
  const turnDeg=round(Math.abs(turn(start,p.yaw))*180/Math.PI),response=round(p.z-straight[2],2)
  go(b,{...charge,yaw:Math.PI},14)
  const retreat=round(p.z-straight[2])
  const mark=point(p)
  go(b,{},12)
  return {name,straight,turnDeg,response,retreat,coast:round(Math.hypot(p.x-mark[0],p.z-mark[2]))}
}
function charge(name,running){
  const {b,p,dummy}=scene(name,true)
  const held={forward:1,sprint:true}
  if(running)go(b,held,39)
  const enemies=[[0,4],[0,6.5],[0,9],[-1.65,5],[1.65,5]].map(([x,z])=>dummy(x,z))
  const at={x:p.x,z:p.z}
  go(b,{...held,ability:true})
  const cooldown=round(p.cool),cast=p.action
  let peak=0
  for(let t=0;t<42;t++){go(b,held);peak=Math.max(peak,p.charge??0)}
  return {name,running,cast,cooldown,peak:round(peak),damage:enemies.map(u=>round(u.max-u.hp)),distance:round(dist(at,p))}
}
const melee=roles.filter(name=>!['kesh','vela'].includes(name))
const cavalry=roles.filter(name=>['warden','rider','vark'].includes(name))
const ranges=[...melee.map(name=>range(name)),...cavalry.map(name=>range(name,true))]
const casts=roles.map(cast)
const vaults=[vault(false),vault(true)]
const parries=['forward','ability','attack','evade','block'].map(parried)
const steering=cavalry.map(turnRide),charges=cavalry.flatMap(name=>[charge(name,false),charge(name,true)])
for(const t of [ranges,casts,parries,steering,charges])console.table(t)
console.log('Vault damage',vaults.map(v=>v.damage))
await save('arsenal',{method:'Local simulation at 30 Hz with fixed, unshielded 300 HP targets. Isolated diagnostic cases. Range is kit data, focused and connect are furthest samples on a 0.1 m grid from 1.6 to 5.2 m with a stationary player pressing attack once. Damage and stun sampled at 2 m. Q fan is 2.5 m ahead, 1.9 m to one side, 4.8 m ahead, 2 m behind, 9 m ahead. Parry checks three ticks of each input after perfect block. Turn after 1.4s sprint measures one tick, then 0.5s total and 0.4s with no input. Mounted Q targets centre 4, 6.5 and 9 m and 1.65 m either side at 5 m. No real-world timing.',roles,ranges,casts,vaults,parries,steering,charges})

