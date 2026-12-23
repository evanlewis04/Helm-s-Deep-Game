// CPU checks for the procedural art library, independent of the scene renderer.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import { JOINTS, buildModel, pose, bladeTip, sizes } from '../../src/art/index.ts'
import {groupOf,surfaceOf,variationOf,visible} from '../../src/art/dress.ts'

const roles=['warden','raider','pikeman','climber','goblin','hillman','mauler','bowman','troll','serin','kesh','tor','vela','rider','vark','runner','rusk','gorv','horse']
const file=['warden','raider','pikeman','climber','goblin','hillman','mauler','bowman','troll']
const actions=['idle','swing','shoot','hit','fall','climb','ride','cast','slide','leap','block']
const stride=12*JOINTS
const offset=11
const a=new Float32Array(stride+offset*2),b=new Float32Array(a.length)
const rest={time:0,stride:0,speed:0,action:'idle',progress:0,variant:0,aim:0,mounted:false,style:0}
const checks=[]
const target=process.argv.find(a=>a.startsWith('--out='))?.slice(6)
const old=process.argv.find(a=>a.startsWith('--old='))?.slice(6)
const prior=old?await import(pathToFileURL(resolve(old)).href):null
const summary=(model,role,lod)=>({
  role,lod,vertices:model.joints.length,triangles:model.indices.length/3,
  bytes:Object.values(model).reduce((total,a)=>total+a.byteLength,0)
})
const geometry={before:[],after:[]}
let samples=0
for(const role of roles){
  const tris=[]
  for(const lod of [0,1,2]){
    const m=buildModel(role,lod)
    geometry.after.push(summary(m,role,lod))
    if(prior&&role!=='rusk'&&role!=='gorv'){
      geometry.before.push(summary(prior.buildModel(role,lod),role,lod))
    }
    const count=m.joints.length
    assert.ok(count>0)
    for(const [key,v] of Object.entries(m))assert.ok(v.every(Number.isFinite),role+' '+key)
    assert.equal(m.positions.length,count*3)
    assert.equal(m.normals.length,count*3)
    assert.equal(m.colors.length,count*4)
    assert.equal(m.indices.length%3,0)
    assert.ok(m.indices.every(i=>i<count))
    const alpha=k=>m.colors[4*m.indices[k]+3]
    // Dyed war cloth (-.2) shares its shading with every other cloth and metal.
    const code=k=>{const c=surfaceOf(alpha(k));return c>-.4?0:c}
    const tag=code,group=k=>groupOf(alpha(k))
    for(let j=0;j<m.indices.length;j+=3){
      assert.ok(tag(j)===tag(j+1)&&tag(j)===tag(j+2),role+' blended material classes')
      assert.ok(group(j)===group(j+1)&&group(j)===group(j+2),role+' mixed clothing groups')
      if(group(j)!==0)assert.ok(file.includes(role),'Accidental hero variant')
    }
    assert.ok(m.joints.every(j=>Number.isInteger(j)&&j>=0&&j<JOINTS))
    for(let i=0;i<m.normals.length;i+=3){
      const n=m.normals
      assert.ok(Math.abs(1-Math.hypot(n[i],n[i+1],n[i+2]))<.0001)
    }
    tris.push(m.indices.length/3)
    if(lod===0){
      pose(role,rest,a,offset)
      let floor=Infinity
      for(let i=0;i<count;i++){
        const j=m.joints[i]
        if(role==='horse'?![6,10,14,18].includes(j):![11,14].includes(j))continue
        const t=offset+12*j+4,v=3*i,p=m.positions
        floor=Math.min(floor,a[t]*p[v]+a[t+1]*p[v+1]+a[t+2]*p[v+2]+a[t+3])
      }
      assert.ok(Math.abs(floor)<.0026*(sizes[role]??1.05),role+' planted feet')
    }
  }
  assert.ok(tris[0]>tris[1]&&tris[1]>tris[2])
  assert.ok(tris[2]<=(role==='troll'?400:256),role+' far budget')
  checks.push({role,close:tris[0],mid:tris[1],far:tris[2]})
  for(const action of actions)for(let i=0;i<=24;i++)for(let variant=0;variant<3;variant++){
    const t=i/24
    const p={...rest,action,variant,progress:t,stride:t,speed:t,time:7*t,aim:(t-.5)*1.9,
      bow:variant===1,mounted:variant===2,style:variant===0?0:i+19,travel:t*Math.PI*2,
      evade:action==='idle'?t:0,hops:variant+1,turn:(t-.5)*8,hitSide:Math.sign(t-.5),charge:t}
    a.fill(-72);b.fill(-72)
    pose(role,p,a,offset)
    pose(role,p,b,offset)
    assert.ok(a.every((v,index)=>Number.isFinite(v)&&v===b[index]))
    for(let j=0;j<a.length;j++){
      const inside=j>=offset&&j<offset+stride
      assert.equal(a[j]!==-72,inside)
    }
    samples++
  }
}
console.table(checks)
for(let i=0;i<13;i++){
  assert.ok(!visible(1,i)||!visible(2,i),'Exclusive clothing groups overlapped')
  // Exercise the shader's wrapped seed. This includes the one actor seed
  // that crosses one before the panel test removes the integer component.
  const seed=((i*7%13)/10*.789+.067)%1
  for(let group=1;group<=8;group++){
    const f=(seed-.067)*group+.671
    assert.equal(visible(group,i),f-Math.floor(f)<.374,'CPU and shader clothing selections disagreed')
  }
}
// Alternatives. The shader works on the instance float, the tools on the actor
// number. Both must hand every soldier exactly one item from each set.
const sets=[[9,4,.382],[13,3,.555],[16,3,.729],[19,2,.236],[21,2,.414]]
const issued=new Map()
for(let id=0;id<260;id++)for(const mark of [0,2,4]){
  const who=Math.fround(variationOf(id)+mark)%2*10,tenths=Math.floor(who+.5)
  const extra=Math.max(0,Math.floor((who-tenths)*10+.5))
  assert.equal(tenths,id*7%13,'tenths')
  assert.equal(extra,Math.floor(id/13)%5,'hundredths')
  for(const [base,count,step] of sets){
    const f=(tenths+13*extra)*step+.01,slot=Math.floor(count*(f-Math.floor(f)))
    for(let k=0;k<count;k++)assert.equal(visible(base+k,id),k===slot,'CPU and shader choices disagreed')
    issued.set(base+slot,(issued.get(base+slot)??0)+1)
    if(id===0)assert.equal(slot,0,'The player keeps the original kit')
  }
}
assert.equal(issued.size,14,'Every alternative is issued to someone')
console.log(roles.length*3,'mesh streams and',samples,'deterministic CPU poses passed.')

// Attack regressions use the same palette data consumed by the live trails.
// The bridle check samples a conservative envelope around the poll and ears.
const point=(m,j,x=0,y=0,z=0)=>{
  const i=offset+12*j
  return [0,4,8].map(k=>m[i+k]*x+m[i+k+1]*y+m[i+k+2]*z+m[i+k+3])
}
const distance=(u,v)=>Math.hypot(u[0]-v[0],u[1]-v[1],u[2]-v[2])
const tip={x:0,y:0,z:0}
let swings=0,gripGap=0,pikeGap=0,clearance=Infinity,lanceClearance=Infinity
for(const look of roles){
  for(let variant=0;variant<3;variant++)for(const mounted of [false,true]){
    if(mounted&&(look!=='warden'&&file.includes(look)||['horse','runner','vark'].includes(look)))continue
    for(const speed of [0,.83])for(let frame=0;frame<=60;frame++){
      const progress=frame/60
      const p={...rest,action:'swing',variant,mounted,progress,speed,
        stride:(.47*variant+.93*progress)%1,time:progress*.713,style:speed===0?0:11}
      pose(look,p,a,offset)
      const valid=bladeTip(look,variant,a,offset,tip)
      assert.equal(valid,!['horse','runner'].includes(look))
      if(!valid)continue
      assert.ok(Number.isFinite(tip.x+tip.y+tip.z))
      if(!mounted&&look==='tor'){
        gripGap=Math.max(gripGap,distance(point(a,5,0,-.203),point(a,8)))
      }
      if(!mounted&&look==='pikeman'){
        pikeGap=Math.max(pikeGap,distance(point(a,5,0,.477),point(a,8)))
      }
      if(mounted&&look==='rider'){
        pose('horse',p,b,offset)
        const poll=point(b,2,0,.107,-.036),ear=point(b,2,.113,.23,-.087)
        for(let j=-9;j<=30;j++){
          const shaft=point(a,15,0,j*.08)
          lanceClearance=Math.min(lanceClearance,distance(shaft,poll)-.199,distance(shaft,ear)-.089)
        }
      }
      if(mounted&&['serin','warden'].includes(look)){
        pose('horse',p,b,offset)
        const poll=point(b,2,0,.107,-.036),ear=point(b,2,.113,.23,-.087)
        for(let j=0;j<=12;j++){
          const blade=point(a,15,look==='serin'?.141*(j/12)**4:0,j*.08)
          clearance=Math.min(clearance,distance(blade,poll)-.199,distance(blade,ear)-.089)
        }
      }
      if(frame===36){
        assert.ok(tip.z>(mounted?1.1:look==='goblin'?1.15:1.49),look+' forward reach')
        if(look==='pikeman'||look==='rider')assert.ok(tip.z>2.5,look+' thrust was too shallow')
        assert.ok(tip.y>(look==='goblin'?.68:.87)&&tip.y<1.86,look+' contact height')
      }
      swings++
    }
  }
}
assert.ok(gripGap<.005,'hammer offhand slipped')
assert.ok(pikeGap<.005,'pike offhand slipped')
assert.ok(lanceClearance>0,'lance struck the bridle')
assert.ok(clearance>0,'mounted sword struck the bridle')
console.log(swings,'attack samples passed. Maximum hammer grip gap',gripGap.toFixed(4),
  'm. Minimum mounted sword clearance from the bridle proxy',clearance.toFixed(3),'m.')
console.log('Maximum pike grip gap',pikeGap.toFixed(4),'m. Minimum lance clearance from the bridle proxy',lanceClearance.toFixed(3),'m.')

let railGap=0
for(const carrySide of [-1,1])for(let i=0;i<60;i++){
  pose('climber',{...rest,time:i/6,style:i+37,stride:i/60,speed:.73,carry:1,carrySide},a,offset)
  const [x,y,z]=point(a,carrySide===1?5:8,.024*carrySide,-.002,-.014)
  assert.ok(y<1.484,'Rail must rest above the grip')
  for(const station of [1.26,7.14]){
    const radius=.104-.02*(station-z)/9.37
    const radial=Math.hypot(x-.23*carrySide,y-1.52)
    railGap=Math.max(railGap,Math.abs(radial-radius),Math.abs(z-.295))
  }
}
console.log('Maximum carrier palm centre offset from rail surface',railGap.toFixed(4),'m.')
assert.ok(railGap<.014,'carry grip slipped away from the rail')
if(target)writeFileSync(target,JSON.stringify({
  geometry,samples,swings,gripGap,pikeGap,clearance,lanceClearance,railGap
},null,2)+'\n')
