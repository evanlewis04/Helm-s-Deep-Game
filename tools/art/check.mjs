// CPU checks for the procedural art library, independent of the scene renderer.
import assert from 'node:assert/strict'
import { JOINTS, buildModel, pose, bladeTip } from '../../src/art/index.ts'

const roles=['warden','raider','serin','kesh','tor','vela','vark','runner','horse']
const actions=['idle','swing','shoot','hit','fall','climb','ride','cast','slide','leap','block']
const stride=12*JOINTS
const offset=11
const a=new Float32Array(stride+offset*2),b=new Float32Array(a.length)
const rest={time:0,stride:0,speed:0,action:'idle',progress:0,variant:0,aim:0,mounted:false,style:0}
const checks=[]
let samples=0
for(const role of roles){
  const tris=[]
  for(const lod of [0,1,2]){
    const m=buildModel(role,lod)
    const count=m.joints.length
    assert.ok(count>0)
    for(const [key,v] of Object.entries(m))assert.ok(v.every(Number.isFinite),role+' '+key)
    assert.equal(m.positions.length,count*3)
    assert.equal(m.normals.length,count*3)
    assert.equal(m.colors.length,count*4)
    assert.equal(m.indices.length%3,0)
    assert.ok(m.indices.every(i=>i<count))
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
      assert.ok(Math.abs(floor)<.003,role+' planted feet')
    }
  }
  assert.ok(tris[0]>tris[1]&&tris[1]>tris[2])
  assert.ok(tris[2]<=256,role+' far budget')
  checks.push({role,close:tris[0],mid:tris[1],far:tris[2]})
  for(const action of actions)for(let i=0;i<=24;i++)for(let variant=0;variant<3;variant++){
    const t=i/24
    const p={...rest,action,variant,progress:t,stride:t,speed:t,time:7*t,aim:(t-.5)*1.9,
      bow:variant===1,mounted:variant===2,style:variant===0?0:i+19,travel:t*Math.PI*2,
      evade:action==='idle'?t:0,hops:variant+1}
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
console.log(roles.length*3,'mesh streams and',samples,'deterministic CPU poses passed.')

// Attack regressions use the same palette data consumed by the live trails.
// The bridle check samples a conservative envelope around the poll and ears.
const point=(m,j,x=0,y=0,z=0)=>{
  const i=offset+12*j
  return [0,4,8].map(k=>m[i+k]*x+m[i+k+1]*y+m[i+k+2]*z+m[i+k+3])
}
const distance=(u,v)=>Math.hypot(u[0]-v[0],u[1]-v[1],u[2]-v[2])
const tip={x:0,y:0,z:0}
let swings=0,gripGap=0,clearance=Infinity
for(const look of roles){
  for(let variant=0;variant<3;variant++)for(const mounted of [false,true]){
    if(mounted&&['horse','runner','vark','raider'].includes(look))continue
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
      if(mounted&&['serin','warden'].includes(look)){
        pose('horse',p,b,offset)
        const poll=point(b,2,0,.107,-.036),ear=point(b,2,.113,.23,-.087)
        for(let j=0;j<=12;j++){
          const blade=point(a,15,look==='serin'?.141*(j/12)**4:0,j*.08)
          clearance=Math.min(clearance,distance(blade,poll)-.199,distance(blade,ear)-.089)
        }
      }
      if(frame===36){
        assert.ok(tip.z>(mounted?1.1:1.49),look+' forward reach')
        assert.ok(tip.y>.87&&tip.y<1.86,look+' contact height')
      }
      swings++
    }
  }
}
assert.ok(gripGap<.005,'hammer offhand slipped')
assert.ok(clearance>0,'mounted sword struck the bridle')
console.log(swings,'attack samples passed. Maximum hammer grip gap',gripGap.toFixed(4),
  'm. Minimum mounted sword clearance from the bridle proxy',clearance.toFixed(3),'m.')
