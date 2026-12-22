// Stand-alone kinematic audit of the game’s poses. A contact interval is
// measured only if heel AND toe are close to the support plane. This avoids
// reporting legitimate heel roll as skating. Inputs are prescribed steady
// strides, not real browser play or frame-time measurements.
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import * as art from '../../src/art/index.ts'
import {strideDelta} from '../../src/sim/core.ts'
const old=process.argv.find(s=>s.startsWith('--old='))?.slice(6)
const baseline=old?await import(pathToFileURL(resolve(old)).href):null
const target=process.argv.find(a=>a.startsWith('--out='))?.slice(6)
const rest={speed:0,stride:0,time:0,style:0,progress:0,action:'idle',variant:0,aim:0,mounted:false}
const m=new Float32Array(288)
const {abs,sin,cos,hypot,min,max,PI}=Math
function point(j,x=0,y=0,z=0){
  const a=12*j
  return [0,4,8].map(k=>m[a+k]*x+m[a+k+1]*y+m[a+k+2]*z+m[a+k+3])
}
const round=(q)=>Math.round(1e4*q)/1e4
const stats=(a)=>a.length?{min:round(min(...a)),mean:round(a.reduce((s,v)=>s+v,0)/a.length),peak:round(max(...a))}
  :{min:null,mean:null,peak:null}

function strideAudit(module,look,speed,style,travel,slopeX=0,slopeZ=0){
  const N=240,player=style===0
  const distance=module===baseline?(player?2.63:2.26):1/strideDelta({player,mounted:false,speed},1)
  const scale=player?1:.949+(style*31%50)*.002
  const bodyDX=sin(travel)*distance,bodyDZ=cos(travel)*distance
  const previous=[null,null],minHeights=[],rates=[]
  let contactIntervals=0
  for(let i=0;i<=N;i++){
    const t=i/N
    module.pose(look,{...rest,speed,time:t*.654,stride:t%1,style,travel,scale,slopeX,slopeZ},m)
    let grounded=false
    for(let j=0;j<2;j++){
      const index=11+3*j
      const dy=(p)=>scale*(p[1]-slopeX*p[0]-slopeZ*p[2])
      const heel=dy(point(index,0,-.105,-.078)),toe=dy(point(index,0,-.105,.2))
      minHeights.push(min(heel,toe))
      if(max(abs(heel),abs(toe))>.023){
        previous[j]=null
        continue
      }
      grounded=true
      const [x,,z]=point(index,0,-.105,.061)
      const q=[x*scale+t*bodyDX,z*scale+t*bodyDZ]
      if(previous[j]){
        rates.push(hypot(q[0]-previous[j][0],q[1]-previous[j][1])*N/distance)
      }
      previous[j]=q
    }
    if(grounded)contactIntervals++
  }
  return {look,speed,style,travel:round(travel),slopeX,slopeZ,
    coverage:round(contactIntervals/(N+1)),slip:stats(rates),clearance:stats(minHeights)}
}

function rungAudit(module,look,style=0){
  const ys=[],left=[],right=[],feet=[],grips=[]
  const pitch=.199,base=.094+.171*cos(pitch),dy=.425*cos(pitch),dz=.425*sin(pitch)
  const scale=module===baseline&&style!==0?.949+(style*31%50)*.002:1
  for(let i=0;i<=480;i++){
    const y=.41+i*(6.9-.41)/480,c=.815*y/8.63,z=5.34-1.74*y/8.63
    module.pose(look,{...rest,style,scale,speed:.78,action:'climb',time:i/84,stride:c*10.2%1,ladderY:y,over:0},m)
    function gap(p,foot=false){
      const h=y+scale*p[1]-(foot?.058:0),depth=z-scale*p[2]
      const n=max(0,min(21,Math.round((h-base)/dy)))
      return hypot(h-base-n*dy,depth-5+.171*sin(pitch)+n*dz)
    }
    const r=gap(point(5)),l=gap(point(8)),f=gap(point(11,0,-.105,.09),true),g=gap(point(14,0,-.105,.09),true)
    ys.push(y);left.push(l);right.push(r);feet.push(min(f,g));grips.push(min(r,l))
  }
  const accuracy=(a)=>round(a.filter(d=>d<.035).length/a.length)
  return {look,style,samples:ys.length,hands:stats(grips),boots:stats(feet),
    handCoverage:accuracy(grips),footCoverage:accuracy(feet),left:accuracy(left),right:accuracy(right)}
}

function run(module){
  const walk=[],reverse=[],slope=[],ladder=[]
  for(const [look,style] of [['warden',0],['raider',0],['raider',37],['tor',0]]){
    for(const speed of [.29,.5,.73,1]){
      walk.push(strideAudit(module,look,speed,style,0))
    }
    for(const travel of [PI,PI*.5,-PI*.5]){
      reverse.push(strideAudit(module,look,.51,style,travel))
    }
    for(const gradient of [-.5,.5]){
      slope.push(strideAudit(module,look,.62,style,0,0,gradient))
    }
  }
  for(const [look,style] of [['raider',0],['warden',0],['raider',37],['tor',0]])ladder.push(rungAudit(module,look,style))
  if(module!==baseline){
    for(const style of [0,11,57,81])ladder.push(rungAudit(module,'climber',style))
  }
  const summary={walk:stats(walk.map(d=>d.slip.mean)),coverage:stats(walk.map(d=>d.coverage)),
    reverse:stats(reverse.map(d=>d.slip.mean)),slope:stats(slope.map(d=>d.coverage)),
    hand:stats(ladder.slice(0,4).map(d=>d.handCoverage)),foot:stats(ladder.slice(0,4).map(d=>d.footCoverage))}
  return {summary,walk,reverse,slope,ladder}
}

const report={settings:{samplesPerStride:240,flatTolerance:.023,rungTolerance:.035,
  slip:'Mean horizontal sole movement in metres per metre of body travel, over adjacent flat contact frames only.',
  coverage:'Fraction of samples with at least one flat-contact foot or one effector on a rung.'}}
if(baseline)report.before=run(baseline)
report.after=run(art)
if(target)writeFileSync(resolve(target),JSON.stringify(report,null,2)+'\n')
for(const key of ['before','after']){
  const data=report[key]
  if(data){
    console.log(key,data.summary)
    if(process.argv.includes('--verbose')){
      console.table([...data.walk,...data.reverse,...data.slope].map(d=>({
        look:d.look,speed:d.speed,style:d.style,travel:d.travel,slope:d.slopeZ,
        coverage:d.coverage,slip:d.slip.mean,low:d.clearance.min,high:d.clearance.peak})))
      console.table(data.ladder.map(d=>({look:d.look,style:d.style,hand:d.handCoverage,foot:d.footCoverage,
        left:d.left,right:d.right,maxHand:d.hands.peak,maxBoot:d.boots.peak})))
    }
  }
}
if(process.argv.includes('--strict')){
  const {walk,ladder}=report.after
  assert.ok(walk.every(d=>d.coverage>.4&&d.slip.mean<.179),'Excessive slip in forward gait')
  assert.ok(ladder.every(d=>d.handCoverage>.8&&d.footCoverage>.8),'Ladder contacts missed')
}
