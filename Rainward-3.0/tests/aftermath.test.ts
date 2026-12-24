import test from 'node:test'
import assert from 'node:assert/strict'
import {BODIES,CLEARING,SCORCHES,SHAFTS} from '../src/sim/aftermath'
import {Battle} from '../src/sim/battle'
import {Replay} from '../src/sim/replay'
import {soldier,sq,type Match} from '../src/sim/core'
import {Judge,guess,verdict} from '../src/render/quality'
const m:Match={side:'ward',mode:'chronicle',length:'full',seed:137,density:1,saga:true,book:{}}
const fight=(b:Battle,n:number,each=(_:number)=>{})=>{const p=new Replay('match');for(let i=0;i<n&&!b.d.result;i++){b.step(p.command(b));each(i)}}

test('the dead of a long fight lie where they fell, and there is an end to them',()=>{
 const b=new Battle(m,'breach',soldier('ward'));let most=0
 fight(b,3600,i=>{
   if(i%60)return
   const a=b.aftermath;most=Math.max(most,a.bodies.length)
   assert.ok(a.bodies.filter(v=>v.gone<0).length<=BODIES&&a.shafts.length<=SHAFTS&&a.scorches.length<=SCORCHES)
   for(const v of a.bodies)assert.ok(Number.isFinite(v.x+v.y+v.z+v.yaw)&&(v.gone<0||b.time-v.gone<=CLEARING+1))
   for(const v of a.bodies)if(v.gone<0)assert.ok(a.bodies.filter(o=>o.gone<0&&sq(o,v)<.4&&Math.abs(o.y-v.y)<1).length<=5,'no hill of men')
 })
 assert.ok(most>20,'a fight leaves its mark: '+most)
 assert.ok(b.aftermath.bodies.some(v=>b.time-v.t>25),'and not only for a moment')
})
test('nothing in the battle turns on what lies on the ground',()=>{
 const a=new Battle(m,'breach',soldier('ward')),b=new Battle(m,'breach',soldier('ward'))
 fight(a,1500);fight(b,1500,()=>{b.aftermath.bodies.length=b.aftermath.shafts.length=b.aftermath.scorches.length=0})
 assert.equal(JSON.stringify(b.state()),JSON.stringify(a.state()));assert.equal(b.rng.seed,a.rng.seed)
})
test('a blown wall takes what lay on it',()=>{
 const b=new Battle(m,'fuse',soldier('ward')),c=b.aftermath
 const lie=(x:number,z:number)=>({x,z,y:b.field.height(x,z),role:'warden',assault:'raider',side:'ward',id:9,yaw:0,variant:0,guise:0,player:false,mounted:false,slung:false,t:0,gone:-1,hitSide:0}) as any
 c.bodies.push(lie(13,0),lie(30,0));c.burn({x:13,y:8,z:0},1);c.burn({x:30,y:8,z:0},1)
 b.field.broken=true;b.field.rebuild();c.shift()
 assert.ok(c.bodies[0].gone>=-9&&c.bodies[0].gone!==-1);assert.equal(c.bodies[1].gone,-1);assert.deepEqual(c.scorches.map(s=>s.x),[30])
})
test('automatic quality knows common chips and distrusts notes about another',()=>{
 for(const [name,preset] of [['ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Laptop GPU (0x000025A2) Direct3D11 vs_5_0 ps_5_0, D3D11)','high'],['ANGLE (NVIDIA GeForce GTX 1060 6GB)','balanced'],
   ['ANGLE (Intel, Intel(R) UHD Graphics 620)','low'],['ANGLE (Intel, Intel(R) Iris(R) Xe Graphics)','balanced'],['Google SwiftShader','low'],['Apple M2','balanced'],['Apple M3 Max','high'],['',"balanced"]] as const)assert.equal(guess(name),preset,name)
 assert.equal(verdict({adapter:'A',preset:'low',top:'low'},'A').preset,'low');assert.equal(verdict({adapter:'A',preset:'low',top:'low'},'RTX 4070').preset,'high')
 for(const bad of [null,3,{adapter:'x',preset:'ultra',top:'high'},{adapter:'x',preset:'high',top:'low'}])assert.deepEqual(verdict(bad,'x'),{adapter:'x',preset:'balanced',top:'high'})
})
test('quality goes down for a lasting want and not for a bad moment, and does not swing',()=>{
 const run=(j:Judge,secs:number,ms:number,cpu:number,gpu:number,at:boolean,sharp:boolean)=>{let out=null as any;for(let t=0;t<secs*1000;t+=ms)out=j.frame(ms,cpu,gpu,at,sharp)??out;return out}
 const high=()=>new Judge({adapter:'x',preset:'high',top:'high'})
 assert.equal(run(high(),15,40,5,30,true,false),null,'a bad quarter of a minute')
 assert.equal(run(high(),60,40,5,30,false,false),null,'the resolution can still give way')
 assert.equal(run(high(),60,40,36,4,true,false),null,'a slow script is not the chip')
 const j=high();assert.deepEqual(run(j,40,40,5,30,true,false),{adapter:'x',preset:'balanced',top:'balanced'})
 assert.equal(run(j,400,16.7,4,2,false,true),null,'what failed once is not tried again')
 assert.equal(run(new Judge({adapter:'x',preset:'balanced',top:'high'}),150,16.7,4,2,false,true).preset,'high')
})
