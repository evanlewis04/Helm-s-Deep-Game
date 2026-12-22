// Stance-space audit. Positions are transformed by the same rigid matrices
// as the mount. Report both hooves in contact and distance travelled by an
// attached hoof in that interval, plus rider-to-tack clearances.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import * as art from '../../src/art/index.ts'
import {strideDelta} from '../../src/sim/core.ts'
const old=process.argv.find(a=>a.startsWith('--old='))?.slice(6)
const target=process.argv.find(a=>a.startsWith('--out='))?.slice(6)
const baseline=old?await import(pathToFileURL(resolve(old)).href):null
const strict=process.argv.includes('--strict')
const verbose=process.argv.includes('--verbose')
const {abs,min,max,hypot}=Math
const q=x=>Math.round(x*1e4)/1e4
const summary=a=>a.length?{min:q(min(...a)),mean:q(a.reduce((s,x)=>s+x,0)/a.length),max:q(max(...a))}:null
const horse=new Float32Array(288),human=new Float32Array(288)
const at=(m,j,x=0,y=0,z=0)=>[0,4,8].map(i=>{
  const k=i+12*j
  return m[k]*x+m[k+1]*y+m[k+2]*z+m[k+3]
})
const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
const base={action:'ride',mounted:true,variant:0,aim:0,progress:0}
function trot(lib,player,speed,old){
  const strideM=old?player?4.9:4.75:1/strideDelta({mounted:true,player,speed},1)
  const n=240,step=strideM/n,seconds=strideM/(speed*(player?10:9))
  const last=[null,null,null,null],slip=[],support=[0,0,0,0]
  const heights=[]
  let plants=0
  for(let i=0;i<=n;i++){
    const t=i/n
    lib.pose('horse',{...base,time:t*seconds,stride:t%1,speed,style:player?0:11},horse)
    let down=0
    for(let j=0;j<4;j++){
      const id=6+4*j
      const heel=at(horse,id,0,-.163,-.019),toe=at(horse,id,0,-.163,.162)
      const sole=at(horse,id,0,-.163,.071)
      sole[2]+=i*step
      heights.push(min(heel[1],toe[1]))
      // Heel lift and hoof roll are legitimate while entering or leaving stance.
      if(max(abs(heel[1]),abs(toe[1]))<.018){
        if(last[j])slip.push(dist(last[j],sole)/step)
        last[j]=sole
        if(i<n)support[j]++
        down++
      }else last[j]=null
    }
    if(down&&i<n)plants++
  }
  return {player,speed,stride:q(strideM),support:q(plants/n),duty:support.map(x=>q(x/n)),
    planted:slip.length,slip:summary(slip),floor:summary(heights)}
}
function riding(){
  const boots=[],rein=[],clearance=[]
  for(const turn of [0,-1.37,1.37])for(const speed of [0,.362,.692,1])for(let i=0;i<48;i++){
    const p={...base,turn,speed,time:i/48,stride:i/48,style:0,charge:speed}
    art.pose('rider',p,human)
    art.pose('horse',p,horse)
    for(const s of [-1,1]){
      const shoe=at(human,s===1?11:14,0,-.105,.069),iron=at(horse,0,.398*s,-.369,.068)
      boots.push(dist(shoe,iron))
    }
    rein.push(dist(at(human,8),at(horse,22,0,1,0)))
    const ear=at(horse,2,.116,.223,-.074),poll=at(horse,2,0,.107,-.036)
    for(let j=-9;j<=30;j++){
      const tip=at(human,15,0,j*.08)
      clearance.push(min(dist(tip,poll)-.199,dist(tip,ear)-.089))
    }
  }
  return {boot:summary(boots),rein:summary(rein),pole:summary(clearance)}
}
function survey(lib,old=false){
  const cases=[]
  for(const player of [true,false])for(const speed of [.18,.31,.49,.65,.83,1])cases.push(trot(lib,player,speed,old))
  return {drift:summary(cases.filter(r=>r.slip).map(r=>r.slip.mean)),support:summary(cases.map(r=>r.support)),
    penetration:q(min(...cases.map(r=>r.floor.min))),cases}
}
const report={before:baseline&&survey(baseline,true),after:survey(art),tack:riding()}
if(target)writeFileSync(target,JSON.stringify(report,null,2))
for(const [label,s] of Object.entries(report))if(s){
  if(label==='tack')console.log(label,s)
  else {
    const {cases,...stats}=s
    console.log(label,stats)
    if(verbose)for(const x of cases.filter(q=>q.player))console.log(x.speed,'stride',x.stride,'coverage',x.support,
      'duty',x.duty,'slide',x.slip?.mean,'ground',x.floor.min)
  }
}
if(strict){
  const {after,tack}=report
  assert.ok(after.cases.every(x=>x.planted>60),'Require substantial support coverage')
  assert.ok(after.drift.mean<.081,'Hooves sliding while in support')
  assert.ok(after.penetration>-.025,'Hoof below ground')
  assert.ok(tack.boot.max<.033&&tack.rein.max<.055,'Stirrup or rein separation')
  assert.ok(tack.pole.min>.123,'Lance too close to the bridle')
}
