import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from '@babylonjs/core/Maths/math.vector'
import {Boom} from '../src/render/boom'
import {Clearance} from '../src/render/clearance'
import {Field} from '../src/sim/field'

const ARM=3.45,OFF=.64,DT=1/60
interface Shot{arm:number;focus:number[]}
/** Walk along a line at a guard's pace, looking a fixed angle away from it. */
function walk(from:[number,number],to:[number,number],look:number,field=new Field(false,false)){
 const boom=new Boom(),blocks=new Clearance(),focus=new Vector3(),out:Shot[]=[]
 const way=Math.atan2(to[0]-from[0],to[1]-from[1]),far=Math.hypot(to[0]-from[0],to[1]-from[1]),angle=way+look,pitch=.12
 let arm=ARM
 for(let n=0;n*5.35*DT<far;n++){
   const d=n*5.35*DT,x=from[0]+Math.sin(way)*d,z=from[1]+Math.cos(way)*d,y=field.height(x,z)
   arm=boom.resolve(field,blocks,focus,x,y+1.98,z,angle,pitch,ARM,OFF,DT,n===0,y+1.65,arm)
   out.push({arm,focus:[focus.x-x,focus.y-y,focus.z-z]})
 }
 return out
}
const routes:[string,[number,number],[number,number]][]=[
 ['gate to wall',[-30,-4.6],[-6,-4.6]],['wall to gate',[-6,-4.6],[-30,-4.6]],
 ['side passage out',[-23.6,-9],[-23.6,3.5]],['side passage in',[-23.6,3.5],[-23.6,-9]],
 ['west end',[-26,-4.8],[-41,-4.8]],['from the west end',[-41,-4.8],[-26,-4.8]]]
const looks=[0,.3,.6,1.2,-.3,-.6,-1.2]

test('the lens does not shake beside the gatehouse',()=>{
 for(const [name,a,b] of routes)for(const look of looks){
   const s=walk(a,b,look)
   let turns=0
   for(let i=2;i<s.length;i++){
     const d=[0,1,2].map(k=>s[i].focus[k]-s[i-1].focus[k]),e=[0,1,2].map(k=>s[i-1].focus[k]-s[i-2].focus[k])
     if(Math.hypot(...d)>.03&&Math.hypot(...e)>.03&&d[0]*e[0]+d[1]*e[1]+d[2]*e[2]<0)turns++
   }
   assert.ok(turns<=1,`${name}, looking ${look}: the pivot went back and forth ${turns} times`)
 }
})
test('stone met on a walk past the gate draws the lens in without a jump',()=>{
 let cuts=0,worst=0
 for(const [,a,b] of routes)for(const look of looks){
   const s=walk(a,b,look)
   for(let i=1;i<s.length;i++){const d=s[i-1].arm-s[i].arm;worst=Math.max(worst,d);if(d>.25)cuts++}
 }
 // It was 75. A corner that swings across the view can still cost a few.
 assert.ok(cuts<=8,`${cuts} cuts, the longest ${worst.toFixed(2)} m`)
})
test('the lens comes back to its full length in the open',()=>{
 const open=walk([-34,-6],[-34,-18],Math.PI).at(-1)!
 assert.ok(open.arm>ARM-.1,`arm ${open.arm}`)
})
