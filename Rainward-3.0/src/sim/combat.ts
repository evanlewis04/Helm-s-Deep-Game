import {at,cap,dist,face,hero,mix,quickdraw,ranged,sq,turn,type AimPivot,type Fighter,type Input,type Pt,type Vec,type Waypoint} from './core'
import type {Battle} from './battle'
import {RUSH_SECONDS} from './core'
import {SIDE_ARCH} from './field'
import {lance} from './riding'
import {drawing,effort,OPENED,REEL,RECOVERED,COST,answer,crushing,duellist,meet,refresh,spend,strain,unsettle,veteran,window} from './stance'
import {attackCone,crushTime,facing,impact,maxContacts,reach,stepSpeed,swingDamage,timing} from './weapon'

import {boss,breast,eyeLevel,lead,playerNock,stature,traceBow,type Arrow} from './ballistics'
export type {Arrow} from './ballistics'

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

export function bestAim(b:Battle,yaw:number,pitch:number,pivot?:AimPivot){
 const p=b.player,s=Math.sin(yaw),c=Math.cos(yaw)
 let closest:Fighter|null=null,min=1e3,precise=false,high=false
 const height=p.y+(pivot?.height??(p.mounted?2.42:1.47)),offset=pivot?.offset??.57
 const dirY=Math.tan(pitch),back=pivot?.back??2.65*Math.cos(pitch)
 for(const u of b.units){
   if(!u.alive||u.side===p.side)continue
   const a=u.x-p.x,d=u.z-p.z,forward=a*s+d*c,side=a*c-d*s-offset
   if(forward<.1||forward>72)continue
   const depth=forward+back
   const elev=u.y+breast(u)-.02-height+dirY*forward
   const diff=Math.hypot(side,elev*.86)
   const tolerance=.62+depth*.014+(u.company==='courier'?.29:0)
   if(diff>tolerance)continue
   const eye=u.y+eyeLevel(u)*stature(u)-height+dirY*forward
   const preciseAim=p.role==='kesh'&&p.steady>.39&&Math.hypot(side,eye)<.225+depth*.0083
   const score=(preciseAim?diff*.16:diff)/(depth+5)+.00034*depth-(u.company==='courier'?.07:0)
   if(score<min&&b.field.sight(p,u)){closest=u;min=score;precise=preciseAim;high=preciseAim||Math.abs(eye)<.189+.0017*depth}
 }
 p.precise=precise;p.highAim=high
 return closest
}
export function bestMelee(b:Battle,u:Fighter,yaw:number,range:number,cone=1.45){
 let best:Fighter|null=null,score=Infinity
 for(const v of b.units){
   if(!v.alive||v.side===u.side||Math.abs(v.y-u.y)>2.12)continue
   const d=sq(u,v)
   if(d>range*range)continue
   const a=Math.abs(turn(yaw,face(u,v)))
   if(a>cone&&(u.look==='pikeman'||d>1.35))continue
   const s=d+a*1.75
   if(s<score&&b.field.contact(u,v)){score=s;best=v}
 }
 return best
}

export function hurt(b:Battle,v:Fighter,u:Fighter|null,damage:number,kick:number,blockable=true,directArrow=false,missile=false){
 if(v.player&&b.scene)return false
 // Only the weapon in hand can be a heavy blow, a riposte or a quick cut. What
 // is already in flight, on fire or in the ground is none of those.
 const swung=!!u&&blockable&&!directArrow&&!missile,heavy=swung&&u!.heavy,riposte=swung&&u!.riposte
 // A spawn timer, aura or melee parry cannot stand in for an actual board.
 if(!v.alive||v.company==='captive'||(!directArrow&&(v.shield>0||v.evade>.06||v.flight?.type==='leap'))||b.d.phase==='rain')return false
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
 v.hitSide=Math.sin(against-v.yaw)
 let guardBroken=false,guardLost=false
 const canBlock=blockable&&u&&v.guard>0&&Math.abs(turn(v.yaw,against))<1.63
 if(v.player&&u){
   b.attackAt=b.time;b.attackFrom=against;b.protected=!!canBlock
 }
 if(canBlock){
   const perfect=v.guard<window(v)&&dist(v,u!)<4&&!(u!.player&&(heavy||!duellist(v)))
   const clash=b.emit('parry',{x:v.x+Math.sin(against)*.55,y:v.y+(v.mounted?2:1.22),z:v.z+Math.cos(against)*.55},perfect?1:.6)
   clash.source=u!.id;clash.target=v.id
   if(perfect){
     // Read it before the recoil wipes it.
     const big=crushing(u!)
     u!.stun=Math.max(u!.stun,u!.player?.36:.83);u!.act('hit',u!.player?.36:.45)
     if(u!.player&&b.hitTick!==b.tick){b.feedback=1;b.hitText='Deflected'}
     if(v.player){
       if(b.time-b.parryAt>.4)refresh(v,18)
       b.parryAt=b.time;v.caught=true
       v.shield=Math.max(v.shield,.21);v.cd=Math.min(v.cd,.065)
       if(!unsettle(b,u!,big?52:35))b.pause(.05)
       b.earn(4,'Counter');b.glory.tally('parry');b.feedback=1;b.hitText='Parry'
       if(v.role==='serin'&&!v.mounted)v.counter=1
     }
     return false
   }
   if(v.player){
     // A crushing blow goes through a plain block, and so does any blow
     // against a man with no breath left to hold his arm up.
     const broken=(crushing(u!)||v.winded)&&b.time-b.brokenAt>2,beside=besideCourier(b)
     spend(v,(broken?COST.crush:strain(damage))*(beside?.5:1))
     if(broken){
       guardLost=true;b.brokenAt=b.time
       v.guard=0;v.stun=Math.max(v.stun,beside?.25:.5);v.act('hit',.5);v.guardEnd=b.time
       damage*=.6;kick*=.6;b.feedback=1;b.hitText='Guard broken';b.pause(.06)
     }else{damage*=.12;kick*=.22;v.caught=true}
   }else if(u!.player&&heavy){
     v.guard=v.brace=0;damage*=.7
     if(!unsettle(b,v,45)){v.stun=Math.max(v.stun,.85);v.act('hit',.5)}
     b.pause(.05);guardBroken=true
   }else{
     damage*=.21;kick*=.22
     // One who knows the work does not wait behind the board.
     if(u!.player&&(veteran(v)||duellist(v))&&v.stun<=0){v.guard=v.brace=0;v.cd=0;v.decision=0}
   }
 }
 // A marked captain is the player's to save or to fell.
 if(u&&!u.player){
   if(b.d.quarry===v)damage*=v.hp<v.max*.3?.1:.24
   else if(b.duel?.foe===v)damage*=.35
 }
 if(v.player&&u&&!u.player)damage*=v.buff>0?.49:.74
 if(u?.buff)damage*=1.26;else if(u?.player&&b.time<b.glory.sharpUntil)damage*=1.25
 if(u&&b.sign.blows!==1)damage*=b.sign.blows
 if(b.has('iron')&&v.side!==b.m.side&&(boss(v)||v.deputy))damage/=1.4
 if(v.player&&u)damage*=b.terms.taken*(b.has('heavy')?1.35:1)*(1-(v.traits?.armour??0))
 else if(u?.player){
   damage*=b.terms.given
   if(v.reel>0)damage*=OPENED
   // Quick cuts skate off sealed iron and a troll's hide.
   else if(swung&&!heavy&&!riposte&&!u.mounted){
     if(v.look==='mauler')damage*=.42
     else if(v.look==='troll')damage*=.6
   }
   if(u.traits?.finish&&v.hp<v.max*.35)damage*=1+u.traits.finish
   // Grash parries so often that three seconds would hardly ever run out.
   if(u.traits?.counter&&b.time-b.parryAt<(u.role==='vark'?1:3))damage*=1+u.traits.counter
   if(u.traits?.fury&&u.hp<u.max*.4)damage*=1+u.traits.fury
 }
 const hp=v.hp
 damage=Math.max(0,damage)
 v.hp=Math.max(0,v.hp-damage)
 const kept=v.player&&v.hp<=0&&!!v.traits?.last&&!b.spared
 if(kept){
   b.spared=true;v.hp=Math.max(1,Math.round(v.max*v.traits!.last))
   b.message('Not yet',1.8);b.emit('chime',v,1.2);b.impact=Math.max(b.impact,.5);b.pause(.1)
 }
 v.hurt=.22;v.injury=b.time;if(v.player&&u)b.injured=b.time
 v.source=u?.id??-1
 if(u&&kick){
   v.vx-=Math.sin(against)*kick;v.vz-=Math.cos(against)*kick
   if(v.look==='troll'){
     // Weight. Only a hammer, a lance or a parry makes it check its swing.
     v.vx*=.25;v.vz*=.25
     if(kick>=7){v.stun=Math.max(v.stun,.42);v.act('hit',.42)}
   }else if(kick>=4&&!v.player&&!(u.player&&!heavy&&!riposte&&blockable&&b.time<v.rootedUntil)){
     // Once shaken by a hammer he plants his feet. The next light swing only hurts.
     if(u.player&&blockable&&!u.mounted)v.rootedUntil=b.time+2.2
     v.stun=Math.max(v.stun,Math.min(kick*.101,1.2))
     v.act('hit',.45)
   }
 }
 if(!canBlock&&!directArrow){
   const strike=b.emit('strike',{x:v.x,y:v.y+(v.mounted?2:1.12),z:v.z},u?.player||v.player?1:.45)
   strike.source=u?.id;strike.target=v.id
 }
 if(u?.player){
   b.reportStrike(hp-v.hp,v.hp<=0)
   if(v.company==='courier')b.earn(Math.min(9,damage*.11),'Intercept')
   if(u.role==='vark')b.recoverRush(hp-v.hp)
   if(u.traits?.leech)b.heal(u,(hp-v.hp)*u.traits.leech)
 }
 if(v.player&&u&&!canBlock&&v.action==='swing'&&v.heavy&&!v.landed&&(crushing(u)||u.elite||u.look==='pikeman')){
   // Caught in the middle of the big one. Ordinary cuts only hurt.
   v.stun=Math.max(v.stun,.3);v.act('hit',.36);refresh(v,16)
 }
 if(u?.player&&v.hp>0){
   if(duellist(v)&&swung)meet(b,v)
   if(!guardBroken&&!canBlock)unsettle(b,v,riposte?40:heavy?45:!blockable&&!directArrow?34:directArrow?5:u.role==='tor'||u.role==='gorv'?14:u.mounted?20:5)
   if(heavy)b.pause(.04)
 }
 if(guardBroken&&v.hp>0){b.feedback=1;b.hitText=v.reel>0?'Off balance':'Guard broken'}
 else if(u?.player&&v.hp>0&&v.reel>REEL-.01)b.hitText=riposte?b.hitText+'  ·  Off balance':'Off balance'
 if(v.player){v.shield=kept?1.6:guardLost?.7:canBlock?.09:.31;b.impact=Math.max(b.impact,canBlock?.17:.43)}
 if(v.hp<=0){
   v.dead=.001;v.respawn=v.player?4:b.rng.range(4,9)*b.muster[v.side]*(v.side==='ward'&&b.d.storming?2:1)
   v.burning=0;b.glory.felled(v,u)
   if(v.look==='troll'){
     v.respawn=v.respawn*4+30;b.emit('roar',v,1.1);b.emit('knock',v,1.2);b.emit('fall',v,1);b.impact=Math.max(b.impact,.5)
     if(u?.player){b.earn(30,'Troll felled');b.message('Troll felled'+b.glory.again,2.4)}
   }
   v.link=null;v.flight=null;v.guard=0;v.act('fall',v.look==='troll'?1.7:1.15)
   v.slung=!!u?.player&&heavy&&v.look!=='troll'
   if(!v.player)v.variant=v.slung?0:(v.id*7+Math.floor(b.time*3))%4
   if(v.player){
     b.deaths++;b.emit('fall',v,1);b.duel=null
     if(u)b.d.fell(u.side)
   }
   if(u?.player){
     // One breath a swing, however many it fells.
     if(b.breathAt!==b.tick&&(!directArrow||u.traits?.gust)){b.breathAt=b.tick;refresh(u,(directArrow?0:10)+(u.traits?.gust??0))}
     if(heavy)b.pause(.05)
   }
   if(u?.player){
     if(!b.stage.over)b.kills++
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
export function startAttack(b:Battle,u:Fighter,v:Fighter|null,shoot:boolean,yaw:number,pitch=0,heavy=false){
 // Burned stores leave Rohan's bowmen nothing to shoot for a while.
 if(shoot&&!u.player&&u.side==='ward'&&b.time<b.glory.silentUntil)return
 if(u.cd>0||u.stun>0||u.link||u.action==='swing'||u.action==='shoot'||u.action==='cast'||u.evade>0)return
 const ai=!u.player
 u.riposte=u.role==='serin'&&u.counter>0&&!u.mounted&&!shoot
 if(shoot||u.riposte||u.mounted)heavy=false
 const length=heavy?ai?crushTime:timing(u,false)*(u.role==='tor'||u.role==='gorv'?1.36:1.58):timing(u,shoot)
 if(shoot&&u.role!=='vela'&&(u.player||sq(b.player,u)<18**2))b.emit('draw',u,u.player?1:.24).source=u.id
 if(u.look==='troll')b.emit('roar',u,.8)
 u.act(shoot?'shoot':'swing',length);u.variant=heavy?0:(u.variant+1)%3;u.heavy=heavy
 if(ai&&v?.player&&crushing(u))b.emit('brace',u,1)
 u.target=v?.id??-1
 u.yaw=v?face(u,v):yaw
 u.aim=shoot&&v?Math.atan2(v.y-u.y-.3,dist(u,v)):-pitch
 u.cd=length+(ai?b.rng.range(.48,1.28)*(v?.player?b.terms.pace:1):.025)
 u.guard=0
 if(u.player&&!u.mounted&&!shoot&&v&&dist(u,v)>1.4){
   const speed=stepSpeed(u)
   u.vx+=Math.sin(u.yaw)*speed;u.vz+=Math.cos(u.yaw)*speed
 }
 if(u.riposte)u.counter=0
 if(ai){
   // Two quick cuts from a captain, then a breath.
   if(v?.player&&veteran(u)&&heavy)u.cd+=1.2
   if(v?.player&&duellist(u)&&!shoot){
     meet(b,u);u.combo=heavy||u.combo?0:1
     if(u.combo)u.cd=length+.07
   }
   if(v?.player&&!shoot)b.lastBlow=b.time
   return
 }
 spend(u,shoot?drawing(u,b.has('breath')):heavy?COST.heavy:u.riposte||u.winded?0:effort(u))
 if(shoot)return
 const range=reach(u)+.5
 for(const e of b.units)if(e.alive&&e.side!==u.side&&sq(u,e)<range*range&&Math.abs(e.y-u.y)<2&&Math.abs(turn(u.yaw,face(u,e)))<1)answer(b,u,e,heavy)
}
/** Another person in the arc can still take a cut after its
 * original target leaves. Use this exact geometry to forecast that danger. */
export function inSwing(b:Battle,u:Fighter,v:Fighter){
 const r=reach(u)
 if(v.side===u.side||!v.alive||Math.abs(v.y-u.y)>2.2||sq(u,v)>r*r)return false
 if(!facing(u,v,u.yaw,attackCone(u)))return false
 return b.field.contact(u,v)
}
export function swing(b:Battle,u:Fighter){
 if(u.player)b.emit('swing',u,1)
 if(u.look==='troll'){
   // The club finishes in the ground whether or not anyone was under it.
   const x=u.x+Math.sin(u.yaw)*2.5,z=u.z+Math.cos(u.yaw)*2.5,near=dist(u,b.player)
   b.emit('rock',{x,y:b.field.height(x,z),z},.55)
   if(near<16)b.impact=Math.max(b.impact,.42*(1-near/16))
 }
 let hits=0
 const front=b.units[u.target]
 const connect=(v:Fighter)=>{
   if(!inSwing(b,u,v))return
   const dmg=swingDamage(u)*(u.player&&!u.riposte&&!u.heavy&&u.variant===0?1.18:1)*(hits===0?1:u.heavy?.6:.68)
   if(hurt(b,v,u,dmg,impact(u))){
     hits++
     if(u.riposte)b.hitText='Riposte · '+b.hitText
   }
 }
 if(front)connect(front)
 const limit=maxContacts(u)
 if(hits<limit)for(const v of b.units){
   if(u.stun>0)break // a parried blade cannot continue through a neighbour
   if(v!==front)connect(v)
   if(hits>=limit)break
 }
}
export function shootAt(b:Battle,u:Fighter,v:Fighter|null){
 const magic=u.role==='vela'
 const precision=!!v&&u.player&&u.role==='kesh'&&u.precise&&!u.flight
 const from=u.player&&!magic?playerNock(u,b.time):{x:u.x,y:u.y+(u.mounted?2.48:u.look==='tor'?1.21:u.look==='rusk'?1.34:1.42),z:u.z}
 const high=!!v&&u.player&&!magic&&!u.flight&&(u.highAim||precision)
 const length=u.player?72:57,t=u.traits
 const to=v?u.player&&!magic?lead(from,v,high):{x:v.x,y:v.y+breast(v),z:v.z}:
   {x:u.x+Math.sin(u.yaw)*length,y:from.y+Math.tan(u.aim)*length,z:u.z+Math.cos(u.yaw)*length}
 let damage=u.player?(ranged(u.role)?u.kit.dmg:37):u.elite?25:u.look==='bowman'?9.5:13
 if(v?.company==='courier'&&!u.player&&(b.ward||u.company!=='intercept'))damage*=.45
 if(precision)damage*=1.78
 if(!magic)damage*=b.sign.arrows
 if(t)damage*=1+t.dmg
 if(u.side==='ward'&&b.time<b.glory.fletchedUntil)damage*=1.25
 const pierce=magic?0:t?.pierce??0,burn=t?.burn||(t?.echo&&quickdraw(u)>0?12:0)
 const d=dist(from,to)
 let duration=cap(d/(magic?66:54),.085,1.4)
 // A shaft that passes through keeps its arc for eight more metres.
 if(pierce&&v){
   const k=1+8/Math.max(1,d),D=duration;duration*=k
   to.x=from.x+(to.x-from.x)*k;to.z=from.z+(to.z-from.z)*k
   to.y=from.y+k*(to.y-from.y)+5.3*duration*(D-duration)
 }
 b.shots.push({from,to,time:0,duration,source:u,target:v,damage,magic,precision,high,pierce,burn})
 // A split volley opens like a hand. Each shaft flies and lands by itself.
 for(let i=0;i<(t?.bolts??0);i++){
   const a=(i%2?-1:1)*(.055+.05*Math.floor(i/2)),s=Math.sin(a),c=Math.cos(a),x=to.x-from.x,z=to.z-from.z
   b.shots.push({from:{...from},to:{x:from.x+x*c+z*s,y:to.y,z:from.z+z*c-x*s},time:0,duration,source:u,target:null,
     damage:damage*.6,magic,high:false,pierce,burn})
 }
 b.emit(magic?'light':'arrow',from,b.phase==='rain'?1.21:u.player?.88:.27,to).source=u.id
}
export function animateAttack(b:Battle,u:Fighter,dt:number,input?:Input){
 u.actionTime+=dt
 const a=u.action,t=u.progress
 if(a!=='shoot'&&a!=='swing'&&a!=='cast'&&a!=='hit')return false
 if(a==='shoot'&&u.player&&input&&!u.landed){
   const v=bestAim(b,input.yaw,input.pitch,input.pivot)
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
   const s=b.shots[i],before=s.time;s.time+=dt
   if(s.source.player&&!s.magic){
     const h=traceBow(s,b.units,b.field,b.time,cap(before/s.duration),cap(s.time/s.duration))
     if(h){
       const v=h.u
       // Armour variants and temporary elite status on a standard-bearer
       // do not change the lethality of an unobstructed player arrow. Only a
       // drowned string does, and then the head is still the place to aim.
       if(v&&h.surface==='flesh'){
         const named=boss(v)
         const clean=b.sign.arrows<1&&!h.head?v.max*b.sign.arrows*(1+(s.source.traits?.dmg??0)):v.hp
         const plate=v.look==='mauler'&&!h.head&&s.source.player&&!ranged(s.source.role)
         const damage=plate?v.max*.34:named?s.damage:Math.max(s.damage,clean/b.terms.given+1)
         if(hurt(b,v,s.source,damage,s.precision?4.8:1.7,false,true)){
           const label=s.precision&&h.head?'Precision':h.head?'Headshot':plate?'Armour':named?'Captain':'Arrow'
           b.hitText=label+'  ·  '+b.hitText
         }
       }else if(h.surface==='shield'){
         b.feedback=1;b.hitText='Shield block'
       }else if(s.target&&b.feedback<.12){
         b.feedback=.83;b.hitText=h.surface==='timber'?'Gate':'Stone'
       }
       const f=b.emit('shaft',h,h.surface==='shield'?1.15:1,s.from)
       f.surface=h.surface;f.source=s.source.id;f.target=v?.id
       if(!v&&h.surface!=='flesh'&&h.surface!=='shield')b.aftermath.stick(h,s.from)
       if(v&&h.surface==='flesh'){
         if(s.burn)b.glory.kindle(v,s.burn,s.source)
         // Trace the same moment again without the man already struck.
         if(s.pierce){s.pierce--;(s.passed??=new Set()).add(v.id);s.damage*=.8;s.time=before;i++;continue}
       }
     }else if(s.time<s.duration)continue
     b.shots.splice(i,1)
     continue
   }
   if(s.time<s.duration)continue
   const v=s.target
   let struck=false
   if(v&&v.alive&&dist(v,s.to)<(s.source.player?3.35:2.15)&&Math.abs(s.to.y-v.y)<3&&b.field.sight(s.from,v)){
     struck=true
     if(hurt(b,v,s.source,s.damage,s.magic?5:s.precision?4.8:1.7,true,false,true)&&s.precision)b.hitText='Precision · '+b.hitText
     if(s.burn)b.glory.ignite(v,s.burn,3,s.source)
     if(s.magic)for(const other of b.units){
       if(other.alive&&other.side!==s.source.side&&other!==v&&sq(other,v)+(other.y-v.y)**2<9&&b.field.sight(v,other))
         hurt(b,other,s.source,s.damage*.42,4,true,false,true)
     }
   }
   if(!struck&&!s.magic){
     // It flew past him and into the ground a little further on.
     const n=Math.max(.01,dist(s.from,s.to)),drop=s.to.y-b.field.height(s.to.x,s.to.z)
     if(drop<2.2){
       const x=s.to.x+(s.to.x-s.from.x)/n*drop*1.4,z=s.to.z+(s.to.z-s.from.z)/n*drop*1.4
       if(b.field.walkable(x,z))b.aftermath.stick({x,y:b.field.height(x,z)+.05,z},{x:s.from.x,y:s.from.y+n*.35,z:s.from.z})
     }
   }
   b.shots.splice(i,1)
 }
}

export function vaultPlan(b:Battle,yaw:number){
 const p=b.player,visited=new Set<number>(),points:Waypoint[]=[{x:p.x,y:p.y,z:p.z}]
 let pos:Vec=p
 for(let i=0;i<3;i++){
   let chosen:Fighter|null=null,score=1e5
   for(const v of b.units){
     if(!v.alive||v.side===p.side||v.link||v.look==='troll'||Math.abs(v.y-pos.y)>1.2||visited.has(v.id))continue
     const d=dist(pos,v),a=Math.abs(turn(yaw,face(pos,v)))
     if(d<.25||d>(i===0?6:4.7)||a>(i===0?.58:.83)||!b.field.clear(pos,v))continue
     // A small adjustment of the camera can choose the line to follow.
     const cost=d+(i===0?6.2:3.3)*a
     if(cost<score){score=cost;chosen=v}
   }
   if(!chosen)break
   visited.add(chosen.id)
   points.push({x:chosen.x,y:chosen.y+1.72,z:chosen.z,target:chosen.id})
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
 if(p.cool>0||p.link||p.flight||p.stun>0||!p.alive)return
 const k=p.role
 if(k==='rider'){lance(b);return}
 if(k==='rusk'){
   // No auto-fire, speed changes apply to the next draw. Arrows in
   // flight retain their physical trajectory and shield tests.
   p.cool=p.coolMax;b.glory.giftUntil=b.time+quickdraw(p)
   b.message('Quickdraw · '+Math.round(quickdraw(p))+' seconds',1.18)
   return
 }
 if(p.mounted&&(k==='kesh'||k==='vark')){b.message('M to dismount for '+p.kit.ability,1.38);return}
 if(k==='raider'&&p.assault==='climber'&&!bestMelee(b,p,yaw,4.3,1)){
   b.message('Face a foe within hook reach',1.14);return
 }
 if(!ranged(k))p.bow=false
 if(k==='kesh'){
   const points=vaultPlan(b,yaw)
   if(!points){b.message('Face a nearby enemy to vault',1.3);return}
   p.flight={points,type:'leap',duration:.36*(points.length-1),time:0,passed:0}
   p.act('leap',p.flight.duration);p.mounted=false
 }else if(k==='vark'){
   p.guard=0;p.buff=RUSH_SECONDS*(1+b.traits.span);b.rushUntil=b.time+p.buff;b.rushRestored=0
   let end:Pt=p
   const far=8*(1+b.traits.span)
   for(let j=1;j<=Math.ceil(far);j++){
     const r=Math.min(j,far),q=at(p.x+Math.sin(yaw)*r,p.z+Math.cos(yaw)*r)
     if(!b.field.clear(p,q))break
     end=q
   }
   p.heavy=p.riposte=false
   p.flight={points:[{x:p.x,y:p.y,z:p.z},{x:end.x,y:b.field.height(end.x,end.z),z:end.z}],type:'rush',time:0,duration:.55,passed:0}
   p.act('swing',.55)
 }else{
   p.act('cast',k==='tor'?.84:k==='gorv'?1.18:k==='serin'||k==='vela'?.67:p.look==='pikeman'?.88:p.look==='climber'?.42:.53)
   if(!p.mounted)p.yaw=yaw
   p.guard=0
 }
 p.cool=p.coolMax;b.message(p.kit.ability,1)
 b.glory.giftUntil=b.time+(k==='vark'?p.buff:k==='gorv'||k==='serin'?8:k==='kesh'?p.duration+.1:p.duration+.5)
}
function discharge(b:Battle,p:Fighter,yaw:number){
   const k=p.role,t=b.traits,might=1+t.power,wide=1+t.span
   if(k==='gorv'){b.glory.horn();return}
   const rally=k==='serin'||k==='vela',aoe=k==='tor'||k==='vela'||k==='runner'
   const hook=p.look==='climber',pike=p.look==='pikeman'
   const reach=aoe?(k==='vela'?10:6.5)*wide:pike?4.22:k==='raider'?4.3:3.35
   const mark=hook?bestMelee(b,p,yaw,4.3,1):null
   const hooks:Vec[]|undefined=k==='raider'&&!pike?[]:undefined
   let helped=0,contacts=0
   const limit=k==='tor'?9:k==='runner'?6:hook?1:pike||k==='warden'?3:k==='raider'?2:Infinity
   // Sweep outward. A crowd beyond the first rank cannot absorb a strike
   // before the two opponents directly in front of the shield.
   const candidates=limit===Infinity?b.units:b.units.filter(u=>u.alive&&u.side!==p.side&&sq(p,u)<Math.max(45,reach*reach)).sort((u,v)=>sq(p,u)-sq(p,v))
   for(const u of candidates){
     if(contacts>=limit)break
     if(!u.alive||Math.abs(u.y-p.y)>3.5)continue
     const d=dist(u,p)
     if(u.side===p.side){
       if(rally&&d<13*wide&&(u===p||b.field.sight(p,u))){
         if(u!==p)helped++
         if(u!==p&&u.hp<u.max-15)b.earn(4,'Aid')
         b.heal(u,(k==='vela'?88:62)*might);u.buff=k==='serin'?8:5
         u.shield=Math.max(u.shield,k==='vela'?2.2:.65)
       }
     }else if(d<reach&&b.field.sight(p,u)){
       if(hook&&u!==mark)continue
       if(pike){
         const x=u.x-p.x,z=u.z-p.z,s=Math.sin(yaw),c=Math.cos(yaw)
         if(x*s+z*c<0||Math.abs(x*c-z*s)>.78)continue
       }
       if(!aoe&&Math.abs(turn(yaw,face(p,u)))>1.48)continue
       if(k==='serin')continue
       const falloff=cap((d-1.8)/4.7)
       const dmg=k==='tor'?(66-48*falloff)*might:k==='vela'?(37-19*falloff)*might:pike?u.mounted?103:52:hook?46:k==='raider'?40:31
       const impulse=pike?9:hook?-9:k==='raider'?-11:aoe?13-7*falloff:8
       if(hurt(b,u,p,dmg,impulse,false)){
         contacts++
         if(k==='vela'&&t.echo)b.glory.ignite(u,11,4,p)
         if(hooks)hooks.push({x:u.x,y:u.y+(u.mounted?1.9:1.17),z:u.z})
         if(!u.alive)continue
         if(pike&&u.mounted){u.gallop=0;u.charge=u.chargeTime=0}
         u.stun=Math.max(u.stun,k==='tor'?1.5-.5*falloff:hook?1.57:1.03);u.guard=0;u.act('hit',.46)
         if(u.look==='troll')u.stun=Math.min(u.stun,.62)
       }
     }
   }
   if(rally&&helped)b.message(p.kit.ability+'  ·  '+helped+(helped===1?' ally supported':' allies supported'),1.49)
   const wave=b.emit(rally?'heal':'knock',p,k==='tor'?1.35:k==='vela'?1.26:1.1)
   wave.source=p.id;wave.skill=p.look;wave.facing=yaw;wave.radius=k==='serin'?13*wide:reach
   if(t.echo&&k==='serin')b.glory.follow(2)
   if(t.echo&&k==='tor')b.glory.aftershock()
   if(hooks)wave.hooks=hooks
   b.impact=rally?.16:k==='tor'?.62:.36
}
export function updateFlight(b:Battle,u:Fighter,dt:number,input?:Input){
 const f=u.flight!
 f.time+=dt;u.actionTime=f.time
 const n=f.points.length-1,progress=cap(f.time/f.duration),x=progress*n
 const segment=Math.min(n-1,Math.floor(x)),t=x-segment
 const a=f.points[segment],c=f.points[segment+1]
 u.x=mix(a.x,c.x,t);u.z=mix(a.z,c.z,t)
 u.y=mix(a.y,c.y,f.type==='drop'?t*t:t)+(f.type==='leap'?Math.sin(t*Math.PI)*.81:0)
 if(f.type==='leap'&&Math.abs(u.x-SIDE_ARCH)<1.2&&Math.abs(u.z)<4.28){
   // A tuck through the postern keeps the head below its curved voussoirs.
   const room=Math.sqrt(Math.max(.01,1.135**2-(u.x-SIDE_ARCH)**2))
   const limit=Math.min(9.71,8.79+room)+Math.max(0,Math.abs(u.z)-3.31)
   u.y=Math.min(u.y,limit)
 }
 u.yaw=face(a,c);u.speed=1
 if(f.type==='slide'||f.type==='rush')u.y=b.field.height(u.x,u.z)
 if(f.type==='leap'&&segment>f.passed){
   const contact=f.points[segment],v=b.units[contact.target??-1]
   if(v?.alive&&v.side!==u.side&&!v.link&&Math.abs(v.y+1.72-contact.y)<.92&&sq(v,contact)<3.5&&b.field.sight(u,v)){
     hurt(b,v,u,54*(1+(u.traits?.power??0)),5,false)
     b.emit('knock',{x:v.x,y:v.y+1.54,z:v.z},.3)
   }
   f.passed=segment
 }
 if(f.type==='slide'){
   const phase=f.draw||0
   const yaw=input?.yaw??b.faceYaw,pitch=input?.pitch??b.facePitch
   b.faceYaw=yaw;b.facePitch=pitch
   const delta=turn(Math.PI,yaw),canAim=Math.abs(delta)<1.24
   u.yaw=Math.PI+cap(delta,-1.24,1.24)
   const target=b.focus=canAim?bestAim(b,yaw,pitch,input?.pivot):null
   u.aim=target?Math.atan2(target.y-u.y,dist(u,target)):-pitch
   // Each press commits a short draw. Holding repeats it. Idle slides
   // stay silent, and nothing fires behind the player's back.
   if(!phase&&canAim&&input?.attack&&f.duration-f.time>.267){
     b.emit('draw',u,.63).source=u.id
     f.draw=.001
   }
   if(f.draw){
     f.draw+=dt/.37
     if(phase<.8&&f.draw>=.8&&canAim){
       if(target)u.yaw=face(u,target)
       shootAt(b,u,target);f.passed++
     }
     if(f.draw>=1)f.draw=0
   }
 }
 if(f.type==='rush')for(const v of b.units){
   if(v.side!==u.side&&v.alive&&sq(v,u)<6&&Math.abs(v.y-u.y)<2&&b.time-v.injury>.42&&b.field.sight(u,v))hurt(b,v,u,48*(1+(u.traits?.power??0)),8,false)
 }
 if(progress===1){
   u.flight=null;u.act('idle')
   b.field.restoreFooting(u)
   b.emit('splash',u,.58)
 }
}
