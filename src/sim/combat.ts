import {at,cap,dist,face,hero,mix,ranged,sq,turn,type Fighter,type Input,type Pt,type Vec} from './core'
import type {Battle} from './battle'

export interface Arrow {from:Vec;to:Vec;time:number;duration:number;source:Fighter;target:Fighter|null;damage:number;magic:boolean;high:boolean}

/** The shield can cover the lantern on the same stretch of ground. */
export function besideCourier(b:Battle){
 const p=b.player,c=b.d.courier
 return !!(c?.alive&&!b.ward&&b.d.ignition<0&&p.alive&&sq(p,c)<16&&Math.abs(p.y-c.y)<2&&b.field.contact(p,c))
}

/** One warning through the draw, release and flight of an incoming arrow.
 * Nearby swings also qualify. Pick the attack with the earliest contact.
 */
export function courierThreat(b:Battle){
 const c=b.d.courier
 if(!c||!besideCourier(b))return null
 let next:Fighter|null=null,left=Infinity,progress=0,arrow=false
 for(const s of b.shots){
   if(s.target!==c||s.duration-s.time>=left)continue
   next=s.source;left=s.duration-s.time;progress=1;arrow=true
 }
 for(const u of b.units){
   if(!u.alive||u.target!==c.id||u.landed)continue
   const bow=u.action==='shoot'
   if(!bow&&(u.action!=='swing'||sq(c,u)>14))continue
   const strike=u.duration*(bow?.8:.6)
   const time=strike-u.actionTime+(bow?cap(dist(u,c)/54,.085,1.4):0)
   if(time>=left)continue
   next=u;left=time;progress=cap(u.actionTime/strike);arrow=bow
 }
 return next?{from:next,left,progress,arrow}:null
}

export function bestAim(b:Battle,yaw:number,pitch:number){
 const p=b.player,s=Math.sin(yaw),c=Math.cos(yaw)
 let closest:Fighter|null=null,min=1e3
 const height=p.y+(p.mounted?2.52:1.5)
 for(const u of b.units){
   if(!u.alive||u.side===p.side)continue
   const a=u.x-p.x,d=u.z-p.z,forward=a*s+d*c,side=a*c-d*s-.57
   if(forward<.1||forward>72)continue
   const depth=forward+2.65*Math.cos(pitch)
   const elev=u.y+(u.mounted?2:1.08)-height+Math.tan(pitch)*forward
   const diff=Math.hypot(side,elev*.86)
   const tolerance=.57+depth*.025+(u.company==='courier'?.66:0)
   if(diff>tolerance)continue
   const score=diff/(depth+5)+.00034*depth-(u.company==='courier'?.07:0)
   if(score<min&&b.field.sight(p,u)){closest=u;min=score}
 }
 return closest
}
export function bestMelee(b:Battle,u:Fighter,yaw:number,range:number,cone=1.45){
 let best:Fighter|null=null,score=Infinity
 for(const v of b.units){
   if(!v.alive||v.side===u.side||Math.abs(v.y-u.y)>2.12)continue
   const d=sq(u,v)
   if(d>range*range)continue
   const a=Math.abs(turn(yaw,face(u,v)))
   if(a>cone&&d>1.35)continue
   const s=d+a*1.75
   if(s<score&&b.field.contact(u,v)){score=s;best=v}
 }
 return best
}

export function hurt(b:Battle,v:Fighter,u:Fighter|null,damage:number,kick:number,blockable=true){
 if(!v.alive||v.shield>0||v.evade>.06||v.flight?.type==='leap'||b.d.phase==='rain')return false
 const p=b.player
 // Route a protected hit through the shield holder's normal guard and parry rules.
 if(v.company==='courier'&&v===b.d.courier&&u&&blockable&&p.guard>0
    &&besideCourier(b)&&Math.abs(turn(p.yaw,face(p,u)))<1.63){
   b.earn(4,'Courier covered')
   if(!b.unlocked)b.message('Courier covered',.86)
   hurt(b,p,u,damage,kick,true)
   return true // the hostile swing has spent its contact on the shield
 }
 const against=u?face(v,u):0
 const canBlock=blockable&&u&&v.guard>0&&Math.abs(turn(v.yaw,against))<1.63
 if(v.player&&u){
   b.attackAt=b.time;b.attackFrom=against;b.protected=!!canBlock
 }
 if(canBlock){
   const perfect=v.guard<.34
   b.emit('parry',{x:v.x+Math.sin(against)*.55,y:v.y+1.22,z:v.z+Math.cos(against)*.55},perfect?1:.6)
   if(perfect&&dist(v,u!)<4){
     u!.stun=Math.max(u!.stun,.83);u!.act('hit',.45)
     if(u!.player&&b.hitTick!==b.tick){b.feedback=1;b.hitText='Deflected'}
     if(v.player){
       v.shield=Math.max(v.shield,.21);v.cd=Math.min(v.cd,.065)
       b.earn(4,'Counter');b.feedback=1;b.hitText='Parry'
     }
     return false
   }
   damage*=v.player?.12:.21;kick*=.22
 }
 if(v.player&&u&&!u.player)damage*=v.buff>0?.49:.74
 if(u?.buff)damage*=1.26
 const hp=v.hp
 damage=Math.max(0,damage)
 v.hp=Math.max(0,v.hp-damage)
 v.hurt=.22;v.injury=b.time;v.source=u?.id??-1
 if(u&&kick){
   v.vx-=Math.sin(against)*kick;v.vz-=Math.cos(against)*kick
   if(kick>=4&&!v.player){
     v.stun=Math.max(v.stun,Math.min(kick*.101,1.2))
     v.act('hit',.45)
   }
 }
 if(!canBlock)b.emit('strike',{x:v.x,y:v.y+(v.mounted?2:1.12),z:v.z},u?.player||v.player?1:.45)
 if(u?.player){
   b.reportStrike(hp-v.hp,v.hp<=0)
   if(v.company==='courier')b.earn(Math.min(9,damage*.11),'Intercept')
   if(u.role==='vark'&&u.buff>0)b.heal(u,Math.min(11,damage*.18))
 }
 if(v.player){v.shield=canBlock?.09:.31;b.impact=Math.max(b.impact,canBlock?.17:.43)}
 if(v.hp<=0){
   v.dead=.001;v.respawn=v.player?4:b.rng.range(4,9)
   v.link=null;v.flight=null;v.guard=0;v.act('fall',1.15)
   if(v.player){b.deaths++;b.emit('fall',v,1)}
   if(u?.player){
     b.kills++
     const ally=b.units.find(a=>a.alive&&a!==u&&a.side===u.side&&a.hp<a.max*.6&&sq(a,v)<16)
     if(ally)b.earn(6,'Ally saved')
   }
   if(v.company==='refuge'){
     b.d.lost++
     if(b.d.order?.task==='escort')b.d.bonus('ash',.025)
     if(u?.player&&!b.ward)b.earn(9,'Guard intercepted')
   }
   if(b.d.order?.task==='counter'&&u&&sq(v,b.d.order)<64){
      if(u.player&&b.d.counterKills++<8)b.d.bonus(u.side,.018)
      if(u.company==='sally')b.d.bonus('ward',.013)
      if(v.company==='sally')b.d.bonus('ash',.105)
   }
   if(u?.role==='kesh')b.count[0]++
   if(u?.role==='tor')b.count[1]++
 }
 return true
}
export function startAttack(b:Battle,u:Fighter,v:Fighter|null,shoot:boolean,yaw:number,pitch=0){
 if(u.cd>0||u.stun>0||u.link||u.action==='swing'||u.action==='shoot'||u.action==='cast'||u.evade>0)return
 const ai=!u.player
 const length=ai?(shoot?1.15:u.elite?.88:1.13):(shoot?(ranged(u.role)?u.kit.cycle:.86):ranged(u.role)?.48:u.kit.cycle)
 u.act(shoot?'shoot':'swing',length);u.variant=(u.variant+1)%3
 u.target=v?.id??-1
 u.yaw=v?face(u,v):yaw
 u.aim=shoot&&v?Math.atan2(v.y-u.y-.3,dist(u,v)):-pitch
 u.cd=length+(ai?b.rng.range(.48,1.28):.025)
 u.guard=0
 if(u.player&&!shoot&&v&&dist(u,v)>1.4){
   u.vx+=Math.sin(u.yaw)*3.45;u.vz+=Math.cos(u.yaw)*3.45
 }
}
/** Another person in the arc can still take a cut after its
 * original target leaves. Use this exact geometry to forecast that danger. */
export function inSwing(b:Battle,u:Fighter,v:Fighter){
 const reach=(u.player?(ranged(u.role)?2.21:Math.min(u.kit.range,u.role==='tor'?2.87:2.71)):2.32)+(u.mounted?.71:0)
 const cone=u.player?(u.role==='tor'?2.1:1.48):1.15
 if(v.side===u.side||!v.alive||Math.abs(v.y-u.y)>2.2||sq(u,v)>reach*reach)return false
 if(Math.abs(turn(u.yaw,face(u,v)))>cone&&sq(u,v)>1.45)return false
 return b.field.contact(u,v)
}
export function swing(b:Battle,u:Fighter){
 if(u.player)b.emit('swing',u,1)
 let hits=0
 const front=b.units[u.target]
 const connect=(v:Fighter)=>{
   if(!inSwing(b,u,v))return
   const dmg=u.player?(ranged(u.role)?34:u.kit.dmg)*(u.variant===0?1.18:1)*(hits===0?1:.68):u.elite?24:15.8
   const push=u.player?(u.role==='tor'?6.2:u.mounted?5.6:u.variant===0?3.45:1.9):1.35
   if(hurt(b,v,u,dmg,push))hits++
 }
 if(front)connect(front)
 if(u.player||!hits)for(const v of b.units){
   if(v!==front)connect(v)
   if(hits>=(u.player?(u.role==='tor'||u.mounted?4:u.variant===0?3:2):1))break
 }
}
export function shootAt(b:Battle,u:Fighter,v:Fighter|null){
 const magic=u.role==='vela'
 const from={x:u.x,y:u.y+(u.mounted?2.48:1.42),z:u.z}
 const to=v?{x:v.x,y:v.y+(v.mounted?2:1.1),z:v.z}:{x:u.x+Math.sin(u.yaw)*57,y:from.y+Math.tan(u.aim)*57,z:u.z+Math.cos(u.yaw)*57}
 let damage=u.player?(ranged(u.role)?u.kit.dmg:37):u.elite?25:13
 if(v?.company==='courier'&&!u.player&&(b.ward||u.company!=='intercept'))damage*=.45
 const d=dist(from,to)
 b.shots.push({from,to,time:0,duration:cap(d/(magic?66:54),.085,1.4),source:u,target:v,damage,magic,high:false})
 b.emit(magic?'light':'arrow',from,b.phase==='rain'?1.21:u.player?.88:.27,to)
}
export function animateAttack(b:Battle,u:Fighter,dt:number,input?:Input){
 u.actionTime+=dt
 const a=u.action,t=u.progress
 if(a!=='shoot'&&a!=='swing'&&a!=='cast'&&a!=='hit')return false
 if(a==='shoot'&&u.player&&input&&!u.landed){
   const v=bestAim(b,input.yaw,input.pitch)
   u.target=v?.id??-1;u.yaw=v?face(u,v):input.yaw
   u.aim=v?Math.atan2(v.y-u.y-.3,dist(u,v)):-input.pitch
 }
 if(a==='shoot'&&!u.landed&&t>=.8){
   u.landed=true
   const v=b.units[u.target]
   shootAt(b,u,v&&v.alive?v:null)
 }
 if(a==='swing'&&!u.landed&&t>=.6){u.landed=true;swing(b,u)}
 if(a==='cast'&&!u.landed&&u.player&&t>=(u.role==='tor'?.56:.42)){
   u.landed=true;discharge(b,u,u.yaw)
 }
 // Raise the shield during recovery after contact. The attack cooldown remains.
 if(a==='swing'&&input?.block&&u.landed&&t>.72){u.act('idle');return false}
 if(t>=1){u.act('idle');return false}
 return true
}
export function updateShots(b:Battle,dt:number){
 for(let i=b.shots.length-1;i>=0;i--){
   const s=b.shots[i];s.time+=dt
   if(s.time<s.duration)continue
   const v=s.target
   if(v&&v.alive&&dist(v,s.to)<(s.source.player?3.35:2.15)&&Math.abs(s.to.y-v.y)<3&&b.field.sight(s.from,v)){
     hurt(b,v,s.source,s.damage,s.magic?5:1.7)
     if(s.magic)for(const other of b.units)if(other.alive&&other.side!==s.source.side&&other!==v&&sq(other,v)<9)hurt(b,other,s.source,s.damage*.42,4)
   }
   b.shots.splice(i,1)
 }
}

export function vaultPlan(b:Battle,yaw:number){
 const p=b.player,visited=new Set<number>(),points:Vec[]=[{x:p.x,y:p.y,z:p.z}]
 let pos:Vec=p
 for(let i=0;i<3;i++){
   let chosen:Fighter|null=null,score=1e5
   for(const v of b.units){
     if(!v.alive||v.side===p.side||v.link||Math.abs(v.y-pos.y)>1.2||visited.has(v.id))continue
     const d=dist(pos,v),a=Math.abs(turn(yaw,face(pos,v)))
     if(d>(i===0?6:4.7)||a>(i===0?1.6:1.73)||!b.field.clear(pos,v))continue
     if(d+a*1.65<score){score=d+a*1.65;chosen=v}
   }
   if(!chosen)break
   visited.add(chosen.id)
   points.push({x:chosen.x,y:chosen.y+1.72,z:chosen.z})
   pos=chosen
 }
 if(points.length<2)return null
 let dest={x:pos.x,z:pos.z,y:pos.y}
 for(let j=3;j>0;j-=.25){
   const q=at(pos.x+Math.sin(yaw)*j,pos.z+Math.cos(yaw)*j)
   if(b.field.clear(pos,q)){dest={...q,y:b.field.height(q.x,q.z)};break}
 }
 points.push(dest);return points
}
export function power(b:Battle,yaw:number){
 const p=b.player
 if(p.cool>0||p.link||p.flight||!p.alive)return
 const k=p.role
 if(k==='kesh'){
   const points=vaultPlan(b,yaw)
   if(!points){b.message('Face a nearby enemy to vault',1.3);return}
   p.flight={points,type:'leap',duration:.36*(points.length-1),time:0,passed:0}
   p.act('leap',p.flight.duration);p.mounted=false
 }else if(k==='vark'){
   p.buff=5
   let end:Pt=p
   for(let j=1;j<=8;j++){
     const q=at(p.x+Math.sin(yaw)*j,p.z+Math.cos(yaw)*j)
     if(!b.field.clear(p,q))break
     end=q
   }
   p.flight={points:[{x:p.x,y:p.y,z:p.z},{x:end.x,y:b.field.height(end.x,end.z),z:end.z}],type:'rush',time:0,duration:.55,passed:0}
   p.act('swing',.55)
 }else{
   p.act('cast',k==='tor'?.84:k==='serin'||k==='vela'?.67:.53);p.yaw=yaw
   p.guard=0
 }
 p.cool=p.kit.cool;b.message(p.kit.ability,1)
}
function discharge(b:Battle,p:Fighter,yaw:number){
   const k=p.role
   const rally=k==='serin'||k==='vela',aoe=k==='tor'||k==='vela'||k==='runner'
   for(const u of b.units){
     if(!u.alive||Math.abs(u.y-p.y)>3.5)continue
     const d=dist(u,p)
     if(u.side===p.side){
       if(rally&&d<13){
         if(u!==p&&u.hp<u.max-15)b.earn(4,'Aid')
         b.heal(u,k==='vela'?88:62);u.buff=k==='serin'?8:5
         u.shield=Math.max(u.shield,k==='vela'?2.2:.65)
       }
     }else if(d<(aoe?k==='vela'?10:6.5:k==='raider'?6:4.3)&&b.field.sight(p,u)){
       if(!aoe&&Math.abs(turn(yaw,face(p,u)))>1.48)continue
       if(k==='serin')continue
       const falloff=cap((d-1.8)/4.7)
       const dmg=k==='tor'?66-48*falloff:k==='vela'?37-19*falloff:k==='raider'?40:31
       const impulse=k==='raider'?-13:aoe?13-7*falloff:8
       if(hurt(b,u,p,dmg,impulse,false)&&u.alive){
         u.stun=Math.max(u.stun,k==='tor'?1.5-.5*falloff:1.03);u.guard=0;u.act('hit',.46)
       }
     }
   }
   b.emit(rally?'heal':'knock',p,k==='tor'?1.35:1.1);b.impact=rally?.16:k==='tor'?.62:.36
}
export function updateFlight(b:Battle,u:Fighter,dt:number){
 const f=u.flight!
 f.time+=dt;u.actionTime=f.time
 const n=f.points.length-1,progress=cap(f.time/f.duration),x=progress*n
 const segment=Math.min(n-1,Math.floor(x)),t=x-segment
 const a=f.points[segment],c=f.points[segment+1]
 u.x=mix(a.x,c.x,t);u.z=mix(a.z,c.z,t)
 u.y=mix(a.y,c.y,f.type==='drop'?t*t:t)+(f.type==='leap'?Math.sin(t*Math.PI)*.81:0)
 u.yaw=face(a,c);u.speed=1
 if(f.type==='slide'||f.type==='rush')u.y=b.field.height(u.x,u.z)
 if(f.type==='leap'&&segment>f.passed){
   const v=b.units.find(v=>v.side!==u.side&&v.alive&&sq(v,u)<3.5)
   if(v)hurt(b,v,u,54,5,false)
   b.emit('knock',u,.3);f.passed=segment
 }
 if(f.type==='slide'&&progress>=f.passed*.29){
   let near:Fighter|null=null,best=38*38
   for(const v of b.units)if(v.alive&&v.side!==u.side&&sq(u,v)<best&&b.field.sight(u,v)){near=v;best=sq(u,v)}
   if(near)shootAt(b,u,near)
   f.passed++
 }
 if(f.type==='rush')for(const v of b.units){
   if(v.side!==u.side&&v.alive&&sq(v,u)<6&&Math.abs(v.y-u.y)<2&&b.time-v.injury>.42&&b.field.sight(u,v))hurt(b,v,u,48,8,false)
 }
 if(progress===1){
   u.flight=null;u.act('idle');u.y=b.field.height(u.x,u.z)
   b.emit('splash',u,.58)
 }
}
