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
const hooks=matched?LADDERS.filter(x=>[-42,-26,-3,12].includes(x)):LADDERS
if(matched&&hooks.length!==4)throw Error('Matched comparison needs all four original hook locations')
const engine=new NullEngine({renderWidth:1920,renderHeight:1080})
const scene=new Scene(engine)
const distance=process.argv.includes('--wide')?'wide':process.argv.includes('--close')?'close':'standard'
const label=(matched?'-matched':'')+(distance==='standard'?'':'-'+distance)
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

const {bestAim}=await mod('sim/combat')
const {turn,dist,face}=await mod('sim/core')
const groups=[
 ['courtyard','wall',[[-26,16],[-4,28],[9,45],[-3,-15],[12,-15]]],
 ['passage','wall',[[23.02,-2.97],[23.01,.59],[24.54,.59],[24.48,2.88],[27,-1.08],[26.33,3.11],[31.29,3.12]]],
 ['stairs','wall',STAIRS.flatMap(x=>[[x+2.39,-20.53],[x-2.39,-5.15],[x,-9]])],
 ['ladder','wall',hooks.flatMap(x=>[[x,1.66],[x,.5],[x,5.5]])],
 ['breach','breach',[[-16.87,.8],[-9.14,-5.2],[-13,3.65],[-18.26,.09],[-7.58,-4.89]]],
 ['gate','retreat',[[27,0],[27,7],[25.49,1.4],[31.13,-1.2]]],
]
const stats=[],misses=[]
for(const [name,phase,points] of groups)for(const zoom of [true,false]){
 const row={name,zoom,tries:0,centred:0,occluded:0,missed:0,maxError:0}
 const b=prepare(phase)
 b.deployPlayer('order','kesh')
 const p=b.player,foe=b.create('raider',-26,20,'refuge')
 for(const [x,z] of points){
  b.place(p,x,z)
  for(let i=0;i<12;i++)for(const range of [2,3,4,6,9,14,22]){
   const q=i*Math.PI/6
   const gx=x+Math.sin(q)*range,gz=z+Math.cos(q)*range
   if(!b.field.walkable(gx,gz))continue
   b.place(foe,gx,gz)
   if(!b.field.sight(p,foe))continue
   const y=foe.y+1.08,v=makeView()
   b.faceYaw=face(p,foe)
   b.facePitch=Math.atan2(p.y+1.47-y,range)
   for(let k=0;k<14;k++){
    v.follow(b,STEP,1,zoom,false)
    b.faceYaw+=turn(b.faceYaw,face(v.eye,foe))
    b.facePitch=Math.atan2(v.eye.y-y,dist(v.eye,foe))
   }
   if(b.facePitch<-.94||b.facePitch>1.19)continue
   v.follow(b,STEP,1,zoom,false)
   const pix=v.project(gx,y,gz),err=Math.hypot(pix.x-v.width/2,pix.y-v.height/2)
   row.tries++
   if(err>4||pix.depth<.1)continue
   if(sight.hit(v.eye,gx,y,gz,b.field.broken)){row.occluded++;continue}
   row.centred++
   const pivot=v.aimPivot?.(b)
   if(bestAim(b,b.faceYaw,b.facePitch,pivot)!==foe){
    row.missed++
    const dx=foe.x-p.x,dz=foe.z-p.z
    const offset=dx*Math.cos(b.faceYaw)-dz*Math.sin(b.faceYaw)-(pivot?.offset??.57)
    row.maxError=Math.max(row.maxError,round(Math.abs(offset)))
    misses.push({name,zoom,range,p:point(p),foe:point(foe),eye:point(v.eye),arm:round(v.camDist),yaw:b.faceYaw,pitch:b.facePitch,offset:round(offset),err:round(err)})
   }
  }
 }
 stats.push(row)
}
console.table(stats)
console.log(misses.slice(0,2))
await save('aim'+label,{distance,stats,misses})
engine.dispose()
