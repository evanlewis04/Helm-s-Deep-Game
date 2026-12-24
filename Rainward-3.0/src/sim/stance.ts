import {cap,dist,face,hero,ranged,sq,turn,type Fighter} from './core'
import type {Battle} from './battle'

/** What separates a fight from a flurry: the player's stamina, an enemy's
 * posture, and an answer that suits each kind of soldier. All of it applies
 * to blows between the player and an enemy. Two soldiers who meet elsewhere
 * on the field trade blows as they always have. */
export const STAMINA=100
/** An exhausted fighter stays winded until this much has come back. */
export const RECOVERED=30
/** What the big blow adds. */
export const HEAVY=1.75
export const COST={heavy:28,dodge:20,block:7,crush:50}
/** A cut costs what the weapon weighs. Quicker hands do not pay more. */
export const effort=(p:Fighter)=>ranged(p.role)?0:19.5*p.kit.cycle
export const drawing=(p:Fighter,short=false)=>ranged(p.role)?short?8:3:10
const REST=.38,RETURN=30

export function spend(p:Fighter,n:number){
 if(p.mounted)return
 p.stamina=Math.max(0,p.stamina-n);p.rest=Math.max(p.rest,REST)
 if(p.stamina<=0)p.winded=true
}
export function refresh(p:Fighter,n:number){
 p.stamina=Math.min(STAMINA,p.stamina+n)
 if(p.stamina>=RECOVERED)p.winded=false
}
/** Breath comes back once he stops swinging, and slowly behind a shield. */
export function breathe(p:Fighter,dt:number,ease=1){
 if(!p.mounted&&!p.winded&&(p.action==='swing'||p.action==='shoot'||p.action==='cast'))p.rest=Math.max(p.rest,REST)
 p.rest=Math.max(0,p.rest-dt)
 if(p.rest>0&&!p.mounted)return
 refresh(p,dt*RETURN*ease*(p.guard>0?.34:1)*(p.mounted?1.6:1)/(1-(p.traits?.wind??0)))
}

/** Seconds a man reels once his posture breaks, and what a blow gains by it. */
export const REEL=2,OPENED=1.5
/** Blows with this much behind them go straight through a plain block. */
export const crushing=(u:Fighter)=>!u.player&&(u.heavy||u.look==='hillman'||u.look==='mauler'||u.look==='troll')
export const shielded=(u:Fighter)=>!u.mounted&&!u.bow&&(u.look==='warden'||u.look==='raider'||u.look==='serin')&&u.company!=='bow'
export const nimble=(u:Fighter)=>u.look==='climber'||u.look==='goblin'||u.side==='ward'&&u.company==='bow'
/** Captains and those who take their place. They fight duels. */
export const duellist=(u:Fighter)=>!u.player&&(hero(u.role)||u.company==='ione'||u.deputy)&&u.look!=='troll'
/** One guard or Uruk in five has done this before. */
export const veteran=(u:Fighter)=>!u.player&&!u.elite&&shielded(u)&&(u.id*29)%5===2

/** How much a fighter can take on the shield, the haft and the knees. */
export function steadiness(u:Fighter){
 if(u.look==='troll')return 170
 if(hero(u.role)||u.company==='ione')return 140
 if(u.deputy)return 110
 if(u.look==='mauler')return 90
 return veteran(u)?60:40
}
/** Enemies whose posture is worth a bar of its own. */
export const braced=(u:Fighter)=>steadiness(u)>=80

/** Wear down an enemy's posture. Returns true on the blow that breaks it. */
export function unsettle(b:Battle,v:Fighter,n:number){
 if(v.player||!v.alive||v.reel>0||b.time<v.firmUntil)return false
 v.posture+=n;v.poiseAt=b.time
 if(v.posture<steadiness(v))return false
 v.posture=0;v.reel=REEL;v.firmUntil=b.time+REEL+3;v.guard=v.brace=0;v.heavy=false
 v.stun=Math.max(v.stun,v.look==='troll'?1.7:REEL-.25)
 v.cd=Math.max(v.cd,REEL);v.act('hit',.6)
 b.pause(.07)
 if(b.effects.at(-1)?.kind!=='parry'){
   const e=b.emit('parry',{x:v.x,y:v.y+1.5,z:v.z},1.25);e.source=0;e.target=v.id
 }
 return true
}
/** Left alone, he finds his feet again. */
export function steadyOn(b:Battle,u:Fighter,dt:number){
 u.reel=Math.max(0,u.reel-dt);u.brace=Math.max(0,u.brace-dt)
 if(u.posture>0&&b.time-u.poiseAt>2.4)u.posture=Math.max(0,u.posture-dt*steadiness(u)*.22)
}

/** The man in front sees the blow coming and answers in his own way. A
 * shield goes up against quick cuts, and light feet leave a heavy one. */
export function answer(b:Battle,p:Fighter,v:Fighter,heavy:boolean){
 if(v.player||!v.alive||v.stun>0||v.reel>0||v.link||v.flight||v.mounted||v.evade>0||v.action==='swing'||v.action==='shoot')return
 if(Math.abs(turn(v.yaw,face(v,p)))>1.3||dist(p,v)>4)return
 const wit=b.terms.wit
 if(!heavy&&shielded(v)&&v.brace<=0){
   const eager=duellist(v)?.55:veteran(v)?.65:.36
   if(b.rng.next()<eager*wit)raise(v,duellist(v)?.95:.75)
 }else if(heavy&&nimble(v)&&b.time-v.hopAt>4&&b.rng.next()<.6*wit){
   const a=face(p,v)
   v.hopAt=b.time;v.vx+=Math.sin(a)*8;v.vz+=Math.cos(a)*8;v.evade=.32;v.cd=Math.max(v.cd,.3);v.act('idle')
   b.emit('roll',v,.4)
 }
}
/** A set guard. It starts past the moment that would turn a blow aside. */
export function raise(v:Fighter,seconds:number){v.guard=.35;v.brace=seconds;v.act('block')}

/** The bout between the player and one captain. Others keep clear of it. */
export interface Duel{foe:Fighter;since:number;near:number}
export function meet(b:Battle,u:Fighter){
 if(!duellist(u)||!u.alive||b.d.phase==='rain'||dist(b.player,u)>6||Math.abs(b.player.y-u.y)>3)return
 if(b.duel?.foe===u){b.duel.near=b.time;return}
 if(b.duel&&dist(b.player,b.duel.foe)<7)return
 b.duel={foe:u,since:b.time,near:b.time}
 b.emit('start',u,.5)
}
export function updateDuel(b:Battle){
 const d=b.duel,p=b.player
 if(!d)return
 // It lasts while the two of them are at it. A captain who turns on somebody
 // else has left it, and the ranks close in again.
 if(d.foe.target===p.id&&sq(d.foe,p)<100&&Math.abs(d.foe.y-p.y)<3)d.near=b.time
 if(!d.foe.alive||!p.alive||b.time-d.near>3||d.foe.side===p.side)b.duel=null
}
/** A captain picks his next move against the player: two quick cuts, a
 * crushing blow, or a guard that punishes the impatient. */
export function captainMove(b:Battle,u:Fighter):'cut'|'crush'|'guard'{
 if(u.combo>0)return 'cut'
 const r=b.rng.next(),hurt=u.hp/u.max
 if(r<.3+.12*(1-hurt))return 'crush'
 return r<.56&&u.look!=='kesh'&&u.look!=='rusk'?'guard':'cut'
}
/** Seconds of guard time that turn a blow aside. A guard that has only just
 * come down has less of it, so beating on the key is no defence. */
export const window=(v:Fighter)=>(.34+(v.traits?.parry??0))*(v.player&&v.flurry?.42:1)
export const strain=(damage:number)=>COST.block+cap(damage*.42,0,16)
