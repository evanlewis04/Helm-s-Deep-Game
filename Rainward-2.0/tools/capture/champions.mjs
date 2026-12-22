/** Choreograph keyboard-sized steps and turns from the ordinary F2 start.
 * Recordings have no camera or simulation overrides. All statistics come
 * from the same 30 Hz game used for normal play. */
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Battle} from '../../src/sim/battle.ts'
import {neutral,defaultMatch,kits,face,dist,turn,cap,smooth} from '../../src/sim/core.ts'
import {warnings} from '../../src/ui/threats.ts'
import {vaultPlan} from '../../src/sim/combat.ts'

const runs=[
 ['marshal','serin','wall',183,222],
 ['vault','kesh','breach',0,210],
 ['quake','tor','breach',0,186],
 ['light','vela','dawn',0,210],
 ['lance','rider','dawn',0,192],
 ['rush','vark','breach',0,219],
 ['slide','kesh','wall',0,180],
]
const pick=process.argv[2]
const folder='work/champions'
mkdirSync(folder,{recursive:true})
const f=x=>+x.toFixed(2)
for(const [id,role,phase,start,length] of runs){
 if(pick&&!pick.split(',').includes(id))continue
 const match={...defaultMatch,side:kits[role].side,length:'short',mode:'chronicle',density:1,seed:137}
 const b=new Battle(match,phase,role),p=b.player,cmds=[],trace=[],actions=new Set(),perks=new Set(),path=[]
 const summary={id,role,phase,start,length,name:p.kit.name,ability:p.kit.ability,castAt:-1,vaults:0,parries:0,ripostes:0,contacts:0,helped:0,fastest:0}
 const initial=b.faceYaw
 let v=0,prior='',blockTo=-1
 const ride=id==='lance',slide=id==='slide'
 for(let i=0;i<start+length;i++){
   const t=i/30
   const a=neutral(b.faceYaw,b.facePitch)
   let pitch=.237,yaw=initial
   const steer=(x,z,stop=.28)=>{
     const d=dist(p,{x,z})
     if(d>stop){
       const dir=face(p,{x,z})-a.yaw
       a.forward=Math.round(Math.cos(dir)*1.07)
       a.right=Math.round(Math.sin(dir)*1.07)
     }
   }
   if(id==='marshal'){
     a.forward=i<19?1:0
     yaw=.39-.54*smooth((t-7.14)/1.58)+.269*smooth((t-10.27)/2.1)
     if(t>6.05&&t<9.6&&p.action==='idle'){
       const w=warnings(b).filter(v=>!v.arrow&&v.left<.218&&Math.abs(turn(b.faceYaw,face(p,v.from)))<1.57)
       if(w.length)blockTo=t+.244
     }
     a.block=t<blockTo&&!p.counter
     a.attack=!a.block&&(p.counter>0||t>10.93)
     a.ability=i===305
   }
   if(id==='vault'){
     a.forward=t<1.44?1:0
     if(t>1.08&&t<1.67&&!p.flight&&!p.cool&&vaultPlan(b,a.yaw)?.length===5)a.ability=true
     pitch=.093+smooth((t-1.43)/.756)*.281-.249*smooth((t-2.54)/.91)
     yaw=.192*smooth((t-2.38)/2.18)-.263*smooth((t-4.8)/2)
     a.right=t>3.34&&t<4.17?-1:0
     a.block=t>3.35&&t<6.28
     a.attack=t>3.96&&t<6.21
     if(t>5.44)a.forward=-1
   }
   if(id==='quake'){
     a.forward=t<2.13?1:0
     a.ability=i===71;a.attack=t>3.52
     pitch=.176+.21*smooth(t/3)
     yaw=-.29*smooth((t-1.04)/2.1)+.756*smooth((t-3.12)/3)
   }
   if(id==='light'){
     a.forward=t<1.29?1:0
     a.ability=i===82
     pitch=-.04+.203*smooth(t/1.9)
     yaw=initial+.373*smooth((t-3.5)/2.74)
     a.attack=t>3.75&&t<6.48
   }
   if(ride){
     a.forward=t<3.49?1:t<4.21?-1:t<5.78?1:0
     a.sprint=t<3.39
     a.ability=i===27
     yaw=initial+.42*smooth((t-1.91)/1.61)+2.53*smooth((t-3.19)/2.67)
     pitch=.081+.237*smooth((t-2.5)/2.7)
     a.attack=t>4.8
   }
   if(id==='rush'){
     a.forward=t<2.15?1:0
     yaw=initial+.241*smooth(t/3.32)-.571*smooth((t-4.49)/2.31)
     pitch=.201+.154*smooth(t/3.2)
     a.attack=t>2.11&&t<3.43||t>4.78
     a.ability=i>=117&&i<=142&&!p.stun&&p.action==='idle'&&!p.cool
   }
   if(slide){
     yaw=initial-2.324*smooth(t/1.49)-1.216*smooth((t-1.43)/1.32)
     pitch=.221+.225*smooth((t-1.41)/1.12)-.305*smooth((t-3.8)/1.6)
     if(t<2)steer(-37,-4.09)
     else if(t<3.3&&!p.flight)steer(-37,-8)
     a.secondary=t>2.38&&b.canSlide
     if(t>4.45)a.forward=1
   }
   v+=cap(cap(turn(b.faceYaw,yaw)*.185,-.092,.092)-v,-.012,.012)
   a.yaw=b.faceYaw+v
   a.pitch=b.facePitch+cap((pitch-b.facePitch)*.19,-.021,.021)
   const before=b.fxId,kills=b.kills
   b.step(a);cmds.push(a)
   if(i>=start){
     if(a.ability&&p.cool>0||a.secondary&&p.flight?.type==='slide')summary.castAt=f((i-start)/30)
     summary.vaults=Math.max(summary.vaults,p.flight?.points.filter(v=>v.target!==undefined).length||0)
     summary.fastest=Math.max(summary.fastest,f(p.gallop))
     if(p.action==='swing'&&p.riposte&&p.actionTime===0)summary.ripostes++
     for(const fx of b.effects){
       if(fx.id<=before)continue
       if(fx.kind==='parry'&&fx.target===0&&fx.power>=1)summary.parries++
       if(fx.kind==='strike'&&fx.source===0)summary.contacts++
       if(fx.skill===role)summary.helped=b.units.filter(u=>u!==p&&u.side===p.side&&u.buff>4.9).length
     }
     actions.add(p.action)
     if(p.precise)perks.add('precise')
     if(p.riposte)perks.add('riposte')
     if(p.chargeTime>0)perks.add('lance')
     if(p.flight)perks.add(p.flight.type)
     const label=[p.action,p.flight?.type,p.riposte,p.chargeTime>0].join('/')
     if(prior!==label||i%30===0||kills!==b.kills){
       trace.push({t:f((i-start)/30),x:f(p.x),z:f(p.z),y:f(p.y),hp:Math.ceil(p.hp),action:p.action,move:p.flight?.type||'',buff:f(p.buff),kills:b.kills,hits:b.hitText})
       prior=label
     }
     if((i-start)%15===0||i===start+length-1)path.push([b.tick,p.role,p.action,f(p.x),f(p.y),f(p.z),Math.ceil(p.hp),b.kills])
   }
 }
 Object.assign(summary,{actions:[...actions],perks:[...perks],kills:b.kills,hp:Math.ceil(p.hp),restored:f(b.rushRestored),startX:trace[0].x,endX:trace.at(-1).x,endZ:trace.at(-1).z})
 console.log(JSON.stringify(summary))
 writeFileSync(folder+'/'+id+'.json',JSON.stringify({match,summary,cmds,path,trace})+'\n')
 assert.ok(cmds.length===start+length)
}

