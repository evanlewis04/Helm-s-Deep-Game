/**
 * Navigation diagnostics in the real simulation. No GPU, AI or timers needed.
 * node --import tsx tools/playtest/routes.mjs [--baseline]
 */
import {mod,point,save,round} from './harness.mjs'
const {Battle}=await mod('sim/battle'),{defaultMatch,Fighter,dist,neutral,soldier}=await mod('sim/core')
const {Field,STAIRS,SIDE_ARCH,LADDERS,KEEP,FUSE,GATE,FORD}=await mod('sim/field')
const {updateFlight}=await mod('sim/combat')
const pathfinder=new Field()
const suites=[]
/** Check actual grounded movement, including the grid's direction changes and all raised ladders. */
function route(f,name,side,from,to){
  const u=new Fighter(1,soldier(side),side)
  const at=(x,z)=>u.place(x,f.height(x,z),z,0)
  at(from.x,from.z)
  const cost=f.pathLength(from,to,side)
  const steps=Math.min(1800,Math.round((cost+25)*10))
  let target=to,consecutive=0,climbs=0,walked=0
  function end(result){return {name,side,cost:round(cost),walked:round(walked),climbs,result,
    ...(result==='ok'?{}:{start:from,goal:to,last:point(u),aim:target})}}
  if(!f.walkable(from.x,from.z))return end('invalid start')
  if(!f.walkable(to.x,to.z))return end('invalid destination')
  if(cost>=1e6)return end('no route')
  for(let i=0;i<steps;i++){
    if(dist(u,to)<1.36&&Math.abs(u.y-f.height(to.x,to.z))<1.2)return end('ok')
    if(i%6===0||dist(u,target)<.18)target=f.next(u,to,side)
    const l=f.ladders.find(l=>side==='ash'&&l.locked&&u.y<1&&dist(u,l.foot)<1.15&&dist(target,l.foot)<1.2&&f.pathLength(l.top,to,side)<f.pathLength(u,to,side))
    if(l){at(l.top.x,l.top.z);climbs++;target=f.next(u,to,side)}
    const d=Math.max(.16,dist(u,target)),x=u.x,z=u.z
    f.move(u,(target.x-x)/d*.16,(target.z-z)/d*.16)
    const delta=Math.hypot(u.x-x,u.z-z)
    walked+=delta
    if(!f.walkable(u.x,u.z))return end('lost footing')
    consecutive=delta<1e-5?consecutive+1:0
    if(consecutive>36)return end('stuck')
  }
  return end('timeout')
}
function testPair(name,from,to){
  for(const side of ['ward','ash']){
    suites.push(route(pathfinder,name+' out',side,from,to))
    suites.push(route(pathfinder,name+' back',side,to,from))
  }
}
const pt=(x,z)=>({x,z})
for(const x of STAIRS){
  testPair('stair '+x,pt(x,-23),pt(x,-2))
  for(const s of [-1,1])testPair('rail '+x+' '+s,pt(x+s*4,-17),pt(x,-12))
}
testPair('side passage',pt(SIDE_ARCH,-5),pt(SIDE_ARCH,6))
testPair('closed gate',pt(27,-11),pt(27,15))
testPair('wall to keep',pt(-20,-1),KEEP)
testPair('keep bridge',KEEP,FORD)
for(const l of pathfinder.ladders)l.locked=true
pathfinder.invalidate(true)
for(const x of LADDERS)suites.push(route(pathfinder,'ladder '+x,'ash',pt(x,24),pt(x,-2)))
pathfinder.broken=true;pathfinder.rebuild()
testPair('breached culvert',pt(FUSE.x,13),pt(FUSE.x,-14))
testPair('lower road',pt(FUSE.x,-8),KEEP)
testPair('east stairs to breach',pt(11,-2),pt(-13,1))
testPair('west stairs to breach',pt(-35,-2),pt(-13,1))
pathfinder.open=true;pathfinder.rebuild()
testPair('opened gate',pt(27,-11),pt(27,15))
testPair('ride-out',KEEP,FORD)
testPair('riders',pt(13,92),FORD)

/** Overlay one transition on a grid of initially legal foot positions. No combat input. */
function terrain(kind){
  const gate=kind==='grate'
  const b=new Battle({...defaultMatch,side:'ward',length:'short',density:.5},gate?'retreat':'fuse')
  b.units.length=1
  const rows=[],f=b.field
  const capture=(x,z)=>{
    if(!f.walkable(x,z))return
    const u=b.create('warden',x,z)
    u.shield=3
    rows.push({u,start:point(u)})
  }
  if(gate){
    for(let i=0;i<=34;i++)for(let j=0;j<=28;j++)capture(24+i*.25,-2.5+j*.25)
  }else{
    for(let i=0;i<=48;i++)for(let j=0;j<=36;j++)capture(-19+i*.25,-5.5+j*.25)
    for(const x of [-18.09,-17.8,-16.95,-9.05,-8.1,-7.91])for(const z of [-5.2,-4,0,3.18])capture(x,z)
  }
  if(gate){
    b.d.index=b.d.list.length-1
    b.d.begin()
    if(f.open)throw Error('Expected the grate to close')
  }else{
    b.d.start('breach')
    if(!f.broken)throw Error('Expected a breach')
  }
  const bad=[]
  let launched=0,dead=0,relocated=0
  for(const {u,start} of rows){
    if(u.flight)launched++
    for(let j=0;u.flight&&j<100;j++)updateFlight(b,u,1/30)
    if(!u.alive){dead++;continue}
    if(Math.hypot(u.x-start[0],u.z-start[2])>.01)relocated++
    if(!f.walkable(u.x,u.z)||Math.abs(f.height(u.x,u.z)-u.y)>.35||u.flight){
      bad.push({start,end:point(u)})
    }
  }
  return {name:kind,starts:rows.length,launched,relocated,dead,invalid:bad.length,examples:bad.slice(0,6)}
}
/** Test a real player on each seam without AI, F, or a respawn masking the error. */
function sprint(gate,side){
  const b=new Battle({...defaultMatch,side,length:'short',density:.5},gate?'retreat':'fuse')
  b.units.length=1
  const p=b.player
  b.place(p,gate?27:-18.09,gate?.6:0)
  const start=point(p)
  if(gate){b.d.index=b.d.list.length-1;b.d.begin()}else b.d.start('breach')
  b.units.length=1
  for(let i=0;i<90;i++)b.step({...neutral(gate?Math.PI:0,.22),forward:1,sprint:true})
  return {name:gate?'grate':'blast',side,start,end:point(p),moved:round(Math.hypot(start[0]-p.x,start[2]-p.z)),walkable:b.field.walkable(p.x,p.z),deaths:b.deaths}
}
const grades=[terrain('grate'),terrain('blast')]
const sprints=['ward','ash'].flatMap(s=>[sprint(true,s),sprint(false,s)])
console.table(grades.map(({examples,...row})=>row))
console.table(sprints)
const failed=suites.filter(row=>row.result!=='ok')
console.log('Ordinary routes',suites.length,'failures',failed.length)
if(failed.length)console.table(failed)
await save('routes',{method:'Isolated fixed-pace field movement without crowd. Ladder edges cross after reaching an available foot. Grid samples use scripted terrain transitions, followed by any flight landing. Sprint probes use 90 player ticks from legal positions.',suites,grades,sprints})
if(failed.length||grades.some(v=>v.invalid)||sprints.some(v=>!v.walkable||v.deaths))process.exitCode=1
