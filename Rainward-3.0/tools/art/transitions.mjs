/** Plays scripted input through the real battle and watches the drawn body at
 * 60 frames a second. A snap shows up as a hand, weapon or boot that crosses a
 * long way in one frame, or changes speed out of nowhere.
 * node --import tsx tools/art/transitions.mjs [--old=bundle.mjs] [--only=tor] [--out=file.json] [--worst] */
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import * as current from '../../src/art/index.ts'
import {Battle} from '../../src/sim/battle.ts'
import {defaultMatch,neutral,kits,infantry,smooth,turn,cap,mix} from '../../src/sim/core.ts'
import {stature} from '../../src/sim/ballistics.ts'
import {Bearings} from '../../src/render/poses.ts'
const opt=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3)
const old=opt('old')?await import(pathToFileURL(resolve(opt('old'))).href):null
const {hypot,max,PI}=Math
export const twoHands=['tor','gorv','mauler','hillman','pikeman']
const tips={tor:.7,gorv:.9,mauler:.8,hillman:.8,pikeman:1.9,vark:.6,serin:.9,warden:.9,raider:.85,climber:.7,goblin:.6,vela:1.1,rider:2.2,runner:.5}
/** Each beat is [seconds, input]. Yaw stays on the field unless a beat turns it. */
export const scripts={
 starts:[[.5,{}],[.7,{forward:1}],[.6,{}],[.7,{forward:1,sprint:true}],[.6,{}]],
 turns:[[.6,{forward:1}],[.5,{right:1}],[.5,{forward:-1}],[.5,{right:-1}],[.5,{forward:1}],[.4,{forward:-1}],[.4,{forward:1}]],
 guarded:[[.4,{}],[.5,{block:true}],[.5,{block:true,right:1}],[.5,{block:true,right:-1}],[.5,{block:true,forward:-1}],[.5,{block:true,forward:1}],[.5,{}]],
 strike:[[.4,{forward:1}],[1.3,{attack:true}],[1.2,{attack:true,right:1}],[1,{attack:true,forward:-1}],[.7,{}]],
 cancel:[[.4,{forward:1}],[.25,{attack:true}],[.05,{evade:true,right:1}],[.6,{right:1}],[.5,{attack:true}],[.5,{block:true}],[.05,{evade:true,forward:-1}],[.7,{}]],
 struck:[[.4,{forward:1}],[.3,{attack:true}],[.6,{},'hit'],[.5,{block:true}],[.6,{},'hit'],[.6,{forward:1}],[.6,{},'hit']],
 switch:[[.4,{forward:1}],[.034,{bow:true}],[.7,{forward:1}],[1.1,{attack:true}],[.6,{right:1}],[.034,{bow:true}],[.7,{forward:1}],[.5,{attack:true}],[.6,{}]],
 saddle:[[.4,{}],[.034,{mount:true}],[.8,{forward:1}],[.7,{}],[.034,{mount:true}],[.6,{}]],
 power:[[.4,{forward:1}],[.05,{ability:true}],[1.4,{}],[.4,{forward:1}]]
}
const joint=new Float32Array(288)
const at=(j,x=0,y=0,z=0)=>[0,4,8].map(k=>joint[j*12+k]*x+joint[j*12+k+1]*y+joint[j*12+k+2]*z+joint[j*12+k+3])
export function* play(look,name,legacy){
 const role=infantry(look)?'raider':look,side=kits[role].side
 const b=new Battle({...defaultMatch,side,density:.5,assault:role==='raider'?look:undefined},'wall',role,'field')
 const p=b.player,men=new Bearings()
 b.units.length=1;b.place(p,10,30);p.shield=99;p.yaw=p.oldYaw=0;p.cd=0;p.cool=0;b.faceYaw=0
 if(!Object.getOwnPropertyDescriptor(b,'mountReady'))Object.defineProperty(b,'mountReady',{get:()=>true,configurable:true})
 const scale=stature(p)
 for(const [seconds,input,event] of scripts[name]){
  if(event==='hit'){p.stun=.36;p.act('hit',.36);p.hitSide=.7;p.guard=0}
  const steps=max(1,Math.round(seconds*30))
  for(let s=0;s<steps;s++){
   if(event==='hit'&&p.stun<=0&&p.action==='hit')p.act('idle')
   const once=input.bow||input.mount||input.evade||input.ability
   b.step({...neutral(0,.1),...(once&&s?{}:input)});p.hp=p.max
   for(const a of [.5,1]){
    const time=b.time+a/30
    let yaw,q
    if(legacy){
     yaw=p.oldYaw+turn(p.oldYaw,p.yaw)*a
     q={time,style:p.id,travel:Math.atan2(p.dx,p.dz),evade:p.evade/.32,stride:(p.priorStride+a*((p.stride-p.priorStride+1.5)%1-.5)+1)%1,speed:p.speed,action:p.action,
      progress:p.duration&&p.active?cap((p.actionTime-(1-a)/30)/p.duration):p.progress,variant:p.variant,aim:p.aim,mounted:p.mounted,bow:p.bow||p.company==='bow',slideDraw:p.flight?.draw,hops:(p.flight?.points.length??2)-1,
      heading:yaw,turn:p.yawRate,riposte:p.riposte,rush:p.flight?.type==='rush',hitSide:p.hitSide,carry:p.carry,carrySide:p.carrySide,charge:p.charge,scale,slopeX:0,slopeZ:0,over:0}
    }else{const m=men.of(p,time,a,scale);yaw=m.yaw;q=m.pose}
    ;(legacy??current).pose(look,q,joint)
    yield {time,yaw,p,q,joint,x:mix(p.px,p.x,a),z:mix(p.pz,p.z,a)}
   }
  }
 }
}
const parts={right:[5],left:[8],tip:[15],boot:[11],other:[14],chest:[1,0,.45,0],head:[2,0,.14,0]}
export function measure(look,name,legacy){
 const out={},worst={};let prev,before,gap=0,yawStep=0
 for(const f of play(look,name,legacy)){
  const s=Math.sin(f.yaw),c=Math.cos(f.yaw),now={}
  for(const [k,[j,x=0,y=0,z=0]] of Object.entries(parts)){
   const q=at(j,x,k==='tip'?(tips[look]??0):y,z)
   now[k]=[q[0]*c+q[2]*s,q[1],q[2]*c-q[0]*s]
  }
  now.yaw=f.yaw
  if(prev){
   yawStep=max(yawStep,Math.abs(turn(prev.yaw,now.yaw)))
   for(const k in parts){
    const v=[0,1,2].map(i=>now[k][i]-prev[k][i]),l=hypot(...v)
    if(l>(out[k]??0)){out[k]=l;worst[k]=f.time.toFixed(2)+' '+f.p.action+' '+f.q.progress?.toFixed(2)}
    if(before){const w=[0,1,2].map(i=>v[i]-(prev[k][i]-before[k][i])),d=hypot(...w);out[k+'Kick']=max(out[k+'Kick']??0,d)}
   }
  }
  before=prev;prev=now
 }
 return {out,worst,yawStep}
}
if(process.argv[1]?.replace(/\\/g,'/').endsWith('transitions.mjs')){
 const looks=(opt('only')??'warden,raider,serin,tor,gorv,vela,rider,vark,pikeman,climber,kesh,rusk').split(','),rows={}
 for(const look of looks)for(const name of Object.keys(scripts)){
  if(name==='saddle'&&(kits[infantry(look)?'raider':look].side==='ash'||look==='runner'))continue
  if(name==='switch'&&['kesh','rusk','vela'].includes(look))continue
  const {out,worst,yawStep}=measure(look,name,old)
  const cm=k=>+(100*(out[k]??0)).toFixed(1)
  rows[look+' '+name]={right:cm('right'),left:cm('left'),tip:cm('tip'),boot:max(cm('boot'),cm('other')),chest:cm('chest'),head:cm('head'),
   handKick:max(cm('rightKick'),cm('leftKick')),bootKick:max(cm('bootKick'),cm('otherKick')),turn:+(yawStep*180/PI).toFixed(1)}
  if(process.argv.includes('--worst'))console.log(look,name,JSON.stringify(worst))
 }
 console.log('Largest movement between two frames at 60 Hz, centimetres. Kick is the largest change of speed, cm per frame. Turn in degrees.')
 console.table(rows)
 if(opt('out'))writeFileSync(opt('out'),JSON.stringify(rows,null,1)+'\n')
}
