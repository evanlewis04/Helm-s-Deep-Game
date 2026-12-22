// A/B test of stationary footwork. Use the actual actor transform after
// posing and sample both heel and toe, in world space, through the yaw seam.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import * as art from '../../src/art/index.ts'
const dest=process.argv.find(a=>a.startsWith('--out='))?.slice(6)
const {abs,hypot,min,max,sin,cos,PI,atan2}=Math
const m=new Float32Array(art.JOINTS*12)
const round=x=>Math.round(1e4*x)/1e4
const stats=a=>({lo:round(min(...a)),mean:round(a.reduce((s,x)=>s+x,0)/a.length),hi:round(max(...a))})
function spin(role,turn,headingHook,slope=false){
  const riseX=slope?.104:0,riseZ=slope?-.187:0
  const frames=420
  const phase=turn>0?-.317:.294
  const sweep=2*PI*Math.sign(turn)
  const prev=[null,null]
  let metre=0,actual=0,coverage=0,intervals=0,highest=0,separation=2,kick=0
  for(let i=0;i<=frames;i++){
    const yaw=phase+sweep*i/frames,heading=atan2(sin(yaw),cos(yaw))
    const sn=sin(yaw),cs=cos(yaw)
    const p={action:'idle',stride:0,speed:0,time:sweep*i/(frames*turn),turn,
      heading:headingHook?heading:undefined,variant:0,style:0,mounted:false,progress:0,aim:0,
      slopeX:riseX*cs-riseZ*sn,slopeZ:riseX*sn+riseZ*cs}
    art.pose(role,p,m)
    let down=0
    for(let j=0;j<2;j++){
      const k=12*(11+3*j)
      const world=z=>{
        const x=m[k+3]-.105*m[k+1]+z*m[k+2]
        const y=m[k+7]-.105*m[k+5]+z*m[k+6]
        const d=m[k+11]-.105*m[k+9]+z*m[k+10]
        const X=cs*x+sn*d,Z=cs*d-sn*x
        return {x:X,y:y-riseX*X-riseZ*Z,z:Z}
      }
      const heel=world(-.058),toe=world(.184),f=world(.053)
      const planted=max(abs(heel.y),abs(toe.y))<.016
      const last=prev[j]
      if(last){
        const distance=hypot(f.x-last.f.x,f.z-last.f.z)
        kick=max(kick,hypot(distance,f.y-last.f.y))
        if(last.planted&&planted){
          metre+=hypot(f.x,f.z)*abs(sweep/frames)
          actual+=distance
          intervals++
        }
      }
      if(planted)down++
      highest=max(highest,f.y)
      prev[j]={f,planted}
    }
    if(down>0)coverage++
    const a=prev[0].f,b=prev[1].f
    separation=min(separation,hypot(a.x-b.x,a.z-b.z))
  }
  return {role,turn,slope,drift:metre?round(actual/metre):null,planted:intervals,
    coverage:round(coverage/(frames+1)),separation:round(separation),lift:round(highest),step:round(kick)}
}
function compare(flag){
  const cases=[]
  for(const role of ['warden','raider','tor','climber','kesh'])for(const t of [-3.2,1.54,5.81]){
    cases.push(spin(role,t,flag),spin(role,t,flag,true))
  }
  const pick=k=>stats(cases.map(p=>p[k]).filter(v=>v!==null))
  return {stats:{drift:pick('drift'),coverage:pick('coverage'),separation:pick('separation'),
    lift:pick('lift'),step:pick('step')},cases}
}
const report={before:compare(false),after:compare(true)}
if(dest)writeFileSync(dest,JSON.stringify(report,null,2))
for(const [label,result] of Object.entries(report))console.log(label,result.stats)
if(process.argv.includes('--strict')){
  const {stats,cases}=report.after
  assert.ok(cases.every(v=>v.planted>280),'Not enough intervals with a planted shoe')
  assert.ok(stats.drift.hi<.124&&stats.coverage.lo>.91,'Pivot foot skating')
  assert.ok(stats.separation.lo>.226,'Feet crossing during turn')
  assert.ok(stats.step.hi<.039,'Foot jumped at wrapped heading')
}
