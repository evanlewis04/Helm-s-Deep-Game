import {HEAVY} from './stance'
import {sq,turn,face,quickdraw,ranged,type Fighter} from './core'

/** A captain winds up long enough to be read. */
export const crushTime=1.42
/** Distances between body centres, in metres. The attack acquires a target
 * only when its step can cover the gap. Contact checks again at the blade's
 * actual strike frame, so retreating and sidestepping both work. */
export function reach(u:Fighter){
 const k=u.look
 const arm=k==='pikeman'?3.21:k==='tor'?2.07:k==='climber'?2.02:k==='goblin'?1.98:k==='hillman'||k==='mauler'?2.4:k==='gorv'?2.6:k==='rider'?2.81:
   k==='serin'?u.riposte?3.05:2.72:k==='vark'?2.56:k==='warden'||k==='raider'?2.54:2.11
 if(k==='troll')return 3.3
 return (u.player?arm+(u.traits?.reach??0):Math.min(arm,k==='pikeman'?3.09:2.32))+(u.mounted?.64:0)
}
export function stepSpeed(u:Fighter){
 if(u.mounted)return 0
 return u.look==='pikeman'?1.12:u.look==='tor'||u.look==='mauler'?1.65:u.look==='gorv'?2.4:u.look==='troll'?.6:u.role==='serin'&&u.counter>0?4.12:3.35
}
export function targetReach(u:Fighter){
 return reach(u)+stepSpeed(u)*.148
}
export function attackCone(u:Fighter){
 if(u.look==='pikeman')return u.player?.42:.39
 if(u.role==='tor'||u.role==='gorv')return u.player?1.89:1.39
 if(u.look==='climber'||u.look==='goblin')return u.player?1.26:1.02
 if(u.look==='mauler'||u.look==='troll')return 1.42
 return u.player?1.45:1.15
}
export function facing(u:Fighter,v:Fighter,yaw:number,cone:number){
 if(Math.abs(turn(yaw,face(u,v)))<=cone)return true
 // A fighter can elbow across a body at grappling distance. A two-handed
 // pike must still track its target even if the target slips past the point.
 return u.look!=='pikeman'&&sq(u,v)<1.35
}
export function timing(u:Fighter,shoot:boolean){
 if(u.player)return (u.winded&&!u.mounted?1.3:1)*(shoot?(quickdraw(u)>0?.394:ranged(u.role)?u.kit.cycle:.86):
   ranged(u.role)?.48:u.riposte?.39:u.kit.cycle)/(1+(u.traits?.haste??0))
 const slow={goblin:.88,hillman:1.3,mauler:1.46,troll:1.94,bowman:shoot?1.42:1.06}[u.look as 'troll']
 if(slow)return slow
 return shoot?1.15:u.look==='pikeman'?1.29:u.look==='climber'?.98:u.role==='tor'||u.role==='gorv'?1.19:u.elite?.89:1.13
}
export function swingDamage(u:Fighter){
 const blow={goblin:10.5,hillman:19.5,mauler:24,troll:36,bowman:9.5}[u.look as 'troll']
 if(!u.player)return u.heavy?38:u.deputy?20:u.elite?24:blow??(u.look==='pikeman'?21:u.look==='climber'?13.5:15.8)
 return (u.riposte?96:ranged(u.role)?34:u.kit.dmg)*(u.heavy?HEAVY*(1+(u.traits?.crush??0)):1)*(u.winded&&!u.mounted?.6:1)*(1+(u.traits?.dmg??0))
}
export function maxContacts(u:Fighter){
 if(u.look==='troll')return 4
 if(!u.player||u.look==='pikeman'||u.riposte)return 1
 return (u.traits?.cleave??0)+(u.heavy?2:0)+(u.role==='tor'||u.role==='gorv'||u.mounted?4:u.look==='climber'?2:u.variant===0?3:2)
}
export function impact(u:Fighter){
 if(u.look==='troll')return 6.2
 if(!u.player)return u.look==='pikeman'?2.78:u.look==='mauler'?4.15:u.look==='hillman'?2.4:1.35
 if(u.role==='tor'||u.role==='gorv')return (u.heavy?9.5:7.75)+(u.traits?.stagger??0)
 if(u.heavy)return 6.4
 if(u.riposte)return 7
 if(u.mounted)return 5.6
 return u.variant===0?3.45:1.9
}

