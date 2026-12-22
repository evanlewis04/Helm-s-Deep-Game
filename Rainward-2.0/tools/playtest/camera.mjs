/**
 * CPU camera probe. From the versioned game directory run
 *   node --import tsx tools/playtest/camera.mjs [--baseline] [--matched | --extended]
 * The geometry and camera are the game's. NullEngine never draws pixels.
 */
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js'
import {Scene} from '@babylonjs/core/scene.js'
import {Vector3} from '@babylonjs/core/Maths/math.vector.js'
import {mod,save,round,point} from './harness.mjs'
import {StoneSight} from './sight.mjs'
globalThis.location={protocol:'http:'}
const {View}=await mod('render/view'),{Fortress}=await mod('render/fortress'),{Clearance}=await mod('render/clearance')
const {Battle}=await mod('sim/battle'),{defaultMatch,defaults,neutral,STEP}=await mod('sim/core')
const {LADDERS,STAIRS,SIDE_ARCH,obstruction}=await mod('sim/field')
const matched=process.argv.includes('--matched')
const extended=process.argv.includes('--extended')
const hooks=matched?LADDERS.filter(x=>[-42,-26,-3,12].includes(x)):LADDERS
if(matched&&hooks.length!==4)throw Error('Matched comparison needs all four original hook locations')
const engine=new NullEngine({renderWidth:1920,renderHeight:1080})
const scene=new Scene(engine)
const distance=process.argv.includes('--wide')?'wide':process.argv.includes('--close')?'close':'standard'
const label=distance==='standard'?'':'-'+distance
const light={scene,options:{...defaults,distance},clearance:new Clearance(),cast(){},mat(){return null},torch(){}}
const fort=new Fortress(light)
const sight=new StoneSight(scene,fort)
const makeView=()=>Object.assign(Object.create(View.prototype),{
  light,fort,camera:{position:new Vector3(),setTarget(){}},opts:light.options,army:{},clock:0,
  eye:new Vector3(),dir:new Vector3(),focus:new Vector3(),right:new Vector3(),up:new Vector3(),
  zoom:0,followY:0,crowdBlend:0,shoulder:.58,camDist:4.11,respawned:-1,scale:1,width:1920,height:1080,
})
const prepare=(phase='wall',side='ward')=>{
  const b=new Battle({...defaultMatch,density:.5,side},phase)
  b.units.length=1
  b.crowd.prepare()
  return b
}
const results={}
function sample(kind,v,b,aim=false){
  const p=b.player
  const r=results[kind]??={count:0,inside:0,invalidFocus:0,clip:0,obscured:0,short:0,hidden:0,jumps:0,maxJump:0,minArm:20,examples:{}}
  const old=v.eye.clone(),first=v.respawned<0
  v.follow(b,STEP,1,aim,false)
  const hits=q=>obstruction(q.x,q.z,b.field.broken,b.field.open)>q.y-.245||light.clearance.blocked(q.x,q.y,q.z,b.field.broken)
  const example=()=>({player:point(p),eye:point(v.eye),focus:point(v.focus),yaw:round(b.faceYaw),pitch:round(b.facePitch),arm:round(v.camDist)})
  if(!Number.isFinite(v.eye.x+v.eye.y+v.eye.z+v.camDist))throw Error('Non-finite camera '+JSON.stringify(example()))
  if(hits(v.eye)){r.inside++;r.examples.inside??=example()}
  if(hits(v.focus)){r.invalidFocus++;r.examples.invalidFocus??=example()}
  const mesh=sight.nearPlane(v,b.field.broken)
  if(mesh){r.clip++;r.examples.clip??={...example(),mesh}}
  if(v.army.playerCoverage>.55){
    const torso=sight.hit(v.eye,p.x,p.y+(p.mounted?2:1.15),p.z,b.field.broken)
    if(torso&&sight.hit(v.eye,p.x,p.y+(p.mounted?2.52:1.68),p.z,b.field.broken)){
      r.obscured++;r.examples.obscured??={...example(),torso}
    }
  }
  if(v.camDist<1.5)r.short++
  if(v.army.playerCoverage<.05)r.hidden++
  if(!first){
    const delta=Vector3.Distance(old,v.eye)
    if(delta>1.5)r.jumps++
    if(delta>r.maxJump){r.maxJump=delta;r.examples.maxJump={...example(),previous:point(old)}}
  }
  r.minArm=Math.min(r.minArm,v.camDist)
  r.count++
}
function traverse(kind,b,path,yaw,pitch,ride=false){
  const v=makeView(),p=b.player
  p.mounted=ride
  for(const [x,z] of path){
    if(!b.field.walkable(x,z))throw Error(kind+' invalid test coordinate '+x+' '+z)
    p.place(x,b.field.height(x,z),z,yaw)
    b.faceYaw=yaw;b.facePitch=pitch
    sample(kind,v,b)
  }
}
function line(x1,z1,x2,z2){
  const n=Math.ceil(Math.hypot(x2-x1,z2-z1)/.16)
  return Array.from({length:n+1},(_,i)=>[x1+(x2-x1)*i/n,z1+(z2-z1)*i/n])
}
if(extended){
  const {challenge}=await import('./camera-extra.mjs')
  challenge({prepare,makeView,sample,neutral,STEP,STAIRS})
}else{
const wall=prepare(),breach=prepare('breach'),open=prepare('retreat')
for(const sign of [1,-1])for(const offset of [-.47,0,.47])for(const pitch of [-.16,.24,.56]){
  const x=SIDE_ARCH+offset,yaw=sign>0?0:Math.PI
  traverse('side arch',wall,line(x,-6*sign,x,6*sign),yaw,pitch)
  traverse('raised gate',open,line(27+offset*3,-7*sign,27+offset*3,9*sign),yaw,pitch,true)
  traverse('broken wall',breach,line(-13+offset*7.9,-8*sign,-13+offset*7.9,8*sign),yaw,pitch)
  for(const base of STAIRS){
    traverse('stairs',wall,line(base+offset*5,-13-10*sign,base+offset*5,-13+10*sign),yaw,pitch)
  }
}
// A steady horizontal turn at the keyboard-look limit.
for(const [b,kind,coords] of [
  [wall,'arch turn',[[23.64,-3.1],[23.4,0],[24.42,1.92],[27,3.23],[27,-1.28]]],
  [wall,'stair turn',[[12.45,-17],[7.56,-8],[-37,-13],[-37,-5],[-35,-21.3]]],
  [breach,'breach turn',[[-16.82,0],[-9.16,0],[-13,-5.26],[-13,3.41],[-18.4,-4.62]]],
  [wall,'ladder turn',hooks.map(x=>[x,1.66])],
])for(const [x,z] of coords)for(const pitch of [-.32,.11,.46,.78]){
  const v=makeView()
  b.player.place(x,b.field.height(x,z),z,0)
  for(let i=0;i<90;i++){
    b.faceYaw=i*STEP*2.14;b.facePitch=pitch
    sample(kind,v,b)
  }
}
for(const l of hooks)for(const reverse of [false,true])for(const pitch of [-.2,.1,.36])for(const turn of [-.85,0,.85]){
  const b=prepare('wall','ash'),v=makeView(),ladder=b.field.ladders.find(k=>k.x===l)
  ladder.bearing=0;ladder.locked=true;ladder.lift=1;b.field.invalidate(true)
  b.place(b.player,l,reverse?ladder.top.z:ladder.foot.z)
  b.faceYaw=Math.PI+turn;b.facePitch=pitch
  if(!b.climb(b.player,ladder,reverse?-1:1))throw Error('Failed to seed a ladder')
  for(let i=0;i<84;i++){
    b.step(neutral(b.faceYaw,b.facePitch))
    sample(reverse?'climb down':'climb up',v,b)
  }
}
for(const x of [-17.93,-16.82,-13,-9.16,-8.01])for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){
  const b=prepare('fuse'),v=makeView()
  b.place(b.player,x,.7)
  b.faceYaw=yaw;b.facePitch=.25
  sample('blast drop',v,b)
  b.d.start('breach')
  for(let i=0;i<48;i++){
    b.step(neutral(yaw,.25))
    sample('blast drop',v,b)
  }
}
}
engine.dispose()
for(const r of Object.values(results)){
  r.minArm=round(r.minArm);r.maxJump=round(r.maxJump)
}
console.table(Object.fromEntries(Object.entries(results).map(([k,{examples,...stats}])=>[k,stats])))
await save((extended?'camera-extended':matched?'camera-matched':'camera')+label,{distance,method:'CPU-only, 30 Hz, actual follow and fortress clearance, no pixels. Jumps >1.5 m per frame. Inside uses conservative gameplay proxy margins. Clip tests rays from the eye to centre and corners of the near plane against static masonry. Obscured means static triangles between eye and both head and chest of a non-faded actor. Neither test includes moving or fading props.',hooks:extended?[]:hooks,results})
if(Object.values(results).some(r=>r.inside))process.exitCode=1
