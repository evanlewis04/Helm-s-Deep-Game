// Rigid geometry checks at the actual hit/release times. Scripted samples
// use the same character generators and joint matrices as the game.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import * as art from '../../src/art/index.ts'

const target=process.argv.find(a=>a.startsWith('--out='))?.slice(6)
const strict=process.argv.includes('--strict')
const verbose=process.argv.includes('--verbose')
const m=new Float32Array(art.JOINTS*12)
const base={time:1.2,stride:0,speed:0,action:'idle',progress:0,variant:0,aim:0,mounted:false,style:0}
const {hypot,max,min,abs}=Math
const round=x=>Math.round(x*1e4)*.0001
const stats=a=>({low:round(min(...a)),mean:round(a.reduce((s,x)=>s+x,0)/a.length),peak:round(max(...a))})
const data=new Map()
function point(j,x=0,y=0,z=0){
  const i=12*j
  return [0,4,8].map(k=>m[i+k]*x+m[i+k+1]*y+m[i+k+2]*z+m[i+k+3])
}
function bound(role,j,{slopeX:sx=0,slopeZ:sz=0},predicate=()=>true){
  if(!data.has(role)){
    const model=art.buildModel(role,0),verts=[]
    for(let i=0;i<m.length/12;i++)verts.push([])
    const a=model.positions
    for(let i=0;i<a.length;i+=3)verts[model.joints[i/3]].push([a[i],a[i+1],a[i+2]])
    data.set(role,verts)
  }
  let low=Infinity,high=-Infinity
  for(const [x,y,z] of data.get(role)[j])if(predicate(x,y,z)){
    const [a,b,c]=point(j,x,y,z),d=(b-a*sx-c*sz)/hypot(1,sx,sz)
    low=min(low,d);high=max(high,d)
  }
  return {low,high}
}
const report={}
for(const [key,role,action,progress] of [
  ['quake','tor','cast',.56],['firstLight','vela','cast',.42],['brace','pikeman','cast',.42],
  ['rally','serin','cast',.42],['riposte','serin','swing',.6],['rush','vark','swing',.6]
]){
  const lows=[],height=[],reach=[],cross=[]
  for(const speed of [0,.53,1])for(let i=0;i<16;i++){
    const p={...base,speed,stride:i/16,time:.331*i,action,progress,riposte:key==='riposte',rush:key==='rush'}
    art.pose(role,p,m)
    const a=bound(role,15,p)
    lows.push(a.low);height.push(a.high)
    const tip=point(15,0,role==='vark'?.571:role==='pikeman'?2.02:.88,0)
    reach.push(tip[2])
    if(key==='rush')cross.push(abs(tip[0]-point(16,0,.571,0)[0]))
    if(key==='brace')cross.push(abs(tip[0]))
  }
  report[key]={ground:stats(lows),height:stats(height),reach:stats(reach),...(cross.length?{spread:stats(cross)}:{})}
  if(verbose){
    const arc=[]
    for(let i=0;i<=20;i++){
      const p={...base,action,progress:i*.05,riposte:key==='riposte',rush:key==='rush'}
      art.pose(role,p,m)
      const a=bound(role,15,p)
      arc.push([i*.05,a.low,a.high,...point(15,0,.721,0)].map(t=>t.toFixed(2)).join(' '))
    }
    console.log(key+'  time/min/max/tip x,y,z\n'+arc.join('\n'))
  }
}
const board=[],forward=[],trailing=[]
for(const slopeZ of [0,-.2,-.38,-.54])for(const slopeX of [0,.08,-.11])for(let i=0;i<=16;i++){
  const p={...base,action:'slide',progress:i/16,slopeX,slopeZ}
  art.pose('kesh',p,m)
  board.push(bound('kesh',20,p).low)
  forward.push(bound('kesh',14,p).low)
  trailing.push(bound('kesh',11,p).low)
}
report.slide={board:stats(board),lead:stats(forward),trail:stats(trailing)}
const toe=[],free=[],radius=[]
for(const hops of [2,3,4])for(let i=1;i<hops;i++){
  const p={...base,action:'leap',hops,progress:i/hops,speed:1}
  art.pose('kesh',p,m)
  const j=i%2?14:11
  const [x,y,z]=point(j,0,-.105,.049)
  toe.push(abs(y));radius.push(hypot(x,z))
  free.push(bound('kesh',j===11?14:11,p).low)
}
report.vault={plant:stats(toe),distance:stats(radius),free:stats(free)}
let draw=[],hand=[],through=[]
for(const aim of [-.36,0,.26,.51])for(const speed of [0,1])for(let i=0;i<16;i++){
  const p={...base,action:'shoot',progress:.75,speed,aim,stride:i/16}
  art.pose('kesh',p,m)
  const [x,y,z]=point(19)
  const [a,b,c]=point(21)
  const [u,v,w]=point(5)
  const [s,t,r]=point(22,0,0,1)
  const da=a-x,db=b-y,dc=c-z
  const ex=s-x,ey=t-y,ez=r-z
  draw.push(hypot(da,db,dc));hand.push(hypot(u-x,v-y,w-z))
  through.push(hypot(da*ey-db*ex,db*ez-dc*ey,dc*ex-da*ez))
}
report.bow={draw:stats(draw),hand:stats(hand),rest:stats(through)}
// Sample the path of the shaft through the rest as well as the hand that
// holds the nock. Measure distance to the shaft segment in actual model
// units. The sliding shot tilts the bow across the line of travel.
for(const key of ['standing','saddle','sliding','orc','mountedOrc']){
  const gaps=[],release=[],nock=[],angles=[]
  const mounted=key==='saddle'||key==='mountedOrc',slide=key==='sliding',hunter=key==='orc'||key==='mountedOrc'
  for(const aim of [-.36,0,.26,.51])for(const speed of [0,1]){
    for(let i=0;i<48;i++){
      const u=i/47
      const p={...base,action:slide?'slide':'shoot',mounted,aim,speed,stride:u,
        progress:slide?.29*(.15+.69*u):.225+.564*u,slideDraw:slide?.15+.639*u:undefined}
      art.pose(hunter?'rusk':'kesh',p,m)
      const begin=point(22),end=point(22,0,0,.878),rest=point(21,.029,.065,.004)
      const delta=(a,b)=>a.map((v,j)=>v-b[j]),dot=(a,b)=>a.reduce((s,x,j)=>s+x*b[j],0)
      const arrow=delta(end,begin),toRest=delta(rest,begin)
      const area=dot(arrow,arrow)
      if(area<.05)continue
      const d=max(0,min(1,dot(toRest,arrow)/area))
      const distance=hypot(...toRest.map((x,j)=>x-arrow[j]*d))
      gaps.push(distance)
      nock.push(hypot(...delta(point(19),point(5))))
      if(u>.76){
        release.push(distance)
        angles.push(abs(Math.atan2(arrow[1],hypot(arrow[0],arrow[2]))-aim))
      }
    }
  }
  report[key]={samples:gaps.length,gap:stats(gaps),atRelease:stats(release),
    hand:stats(nock),pitchError:stats(angles)}
}
if(target)writeFileSync(target,JSON.stringify(report,null,2))
console.log(JSON.stringify(report,(_,v)=>typeof v==='number'?+v.toFixed(4):v))
if(strict){
  assert.ok(max(...board)<.022&&min(...board)>-.012,'Slide shield sole must follow the slope')
  assert.ok(min(...trailing)>.071&&min(...forward)>.071,'Boots stay above the shield')
  assert.ok(max(...toe)<.004&&max(...radius)<.083&&min(...free)>.274,'Vault lands on one boot')
  assert.ok(max(...hand)<.0005,'String anchored to the drawing hand')
  for(const key of ['standing','saddle','sliding','orc','mountedOrc']){
    const x=report[key]
    assert.ok(x.samples>256,'Draw duration too short')
    assert.ok(x.gap.peak<.002,'Arrow left the bow rest')
    assert.ok(x.hand.peak<.006,'Nock detached from the hand')
  }
  assert.ok(report.quake.ground.low>-.04&&report.quake.ground.peak<.06,'Quake reaches the ground')
  assert.ok(report.firstLight.ground.low>-.04&&report.firstLight.ground.peak<.065,'Beacon staff plants')
  assert.ok(report.rally.height.low>2.31,'Marshal raises blade above head')
  assert.ok(report.rush.spread.low>1.094,'Twin axe rush covers both flanks')
  assert.ok(report.brace.reach.low>2.75&&report.brace.spread.peak<.18,'Braced pike stays on the line')
}
