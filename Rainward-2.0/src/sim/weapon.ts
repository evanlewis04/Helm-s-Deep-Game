import {sq,turn,face,type Fighter} from './core'

/** Distances between body centres, in metres. The attack acquires a target
 * only when its step can cover the gap. Contact checks again at the blade's
 * actual strike frame, so retreating and sidestepping both work. */
export function reach(u:Fighter){
 const k=u.look
 const arm=k==='pikeman'?3.21:k==='tor'?2.07:k==='climber'?2.02:k==='rider'?2.81:
   k==='serin'?u.riposte?3.05:2.72:k==='vark'?2.56:k==='warden'||k==='raider'?2.54:2.11
 return (u.player?arm:Math.min(arm,k==='pikeman'?3.09:2.32))+(u.mounted?.64:0)
}
export function stepSpeed(u:Fighter){
 if(u.mounted)return 0
 return u.look==='pikeman'?1.12:u.look==='tor'?1.65:u.role==='serin'&&u.counter>0?4.12:3.35
}
export function targetReach(u:Fighter){
 return reach(u)+stepSpeed(u)*.148
}
export function attackCone(u:Fighter){
 if(u.look==='pikeman')return u.player?.42:.39
 if(u.role==='tor')return u.player?1.89:1.39
 if(u.look==='climber')return u.player?1.26:1.02
 return u.player?1.45:1.15
}
export function facing(u:Fighter,v:Fighter,yaw:number,cone:number){
 if(Math.abs(turn(yaw,face(u,v)))<=cone)return true
 // A fighter can elbow across a body at grappling distance. A two-handed
 // pike must still track its target even if the target slips past the point.
 return u.look!=='pikeman'&&sq(u,v)<1.35
}
export function timing(u:Fighter,shoot:boolean){
 if(u.player)return shoot?(u.role==='kesh'||u.role==='vela'?u.kit.cycle:.86):
   u.role==='kesh'||u.role==='vela'?.48:u.riposte?.39:u.kit.cycle
 return shoot?1.15:u.look==='pikeman'?1.29:u.look==='climber'?.98:u.role==='tor'?1.19:u.elite?.89:1.13
}
export function swingDamage(u:Fighter){
 if(!u.player)return u.elite?24:u.look==='pikeman'?21:u.look==='climber'?13.5:15.8
 return u.riposte?96:u.role==='kesh'||u.role==='vela'?34:u.kit.dmg
}
export function maxContacts(u:Fighter){
 if(!u.player||u.look==='pikeman'||u.riposte)return 1
 return u.role==='tor'||u.mounted?4:u.look==='climber'?2:u.variant===0?3:2
}
export function impact(u:Fighter){
 if(!u.player)return u.look==='pikeman'?2.78:1.35
 if(u.role==='tor')return 7.75
 if(u.riposte)return 7
 if(u.mounted)return 5.6
 return u.variant===0?3.45:1.9
}

