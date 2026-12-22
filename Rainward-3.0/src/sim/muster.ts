import type {Assault,Fighter} from './core'

/** Who answers the horn. The choice reads only the actor number and the
 * match seed, so it never spends a draw from the battle's random stream. */
export type Call='line'|'bridge'|'wave'
const rolls:Record<Call,Assault[]>={
 // The wall is climbed by the light and the many. Two bowmen in a file of
 // twenty-four stay in the grass and shoot at the parapet.
 line:['raider','pikeman','goblin','climber','raider','hillman','pikeman','bowman','raider','climber','goblin','pikeman',
   'hillman','raider','climber','goblin','raider','pikeman','hillman','climber','raider','goblin','bowman','pikeman'],
 bridge:['raider','mauler','pikeman','hillman','goblin','raider','pikeman','mauler','raider','hillman'],
 wave:['raider','goblin','hillman','mauler','pikeman','goblin','raider','hillman','pikeman','raider','goblin','mauler','bowman','climber','raider']
}
export function enlist(u:Fighter,seed:number,call:Call){
 if(u.role!=='raider'||u.player)return
 const roll=rolls[call]
 u.assault=roll[Math.abs(Math.floor(u.id*7+seed*5))%roll.length]
 u.max=u.hp=Math.round(74*vigour(u))
}
/** Health beside a line Uruk. */
const stamina:Partial<Record<Assault,number>>={goblin:.7,hillman:1.12,mauler:1.75,bowman:.78,troll:7}
export const vigour=(u:Fighter)=>u.role==='raider'?stamina[u.assault]??1:1
export const archer=(u:Fighter)=>u.look==='bowman'
/** Too much iron, too much troll, or no reason to leave the grass. */
export const grounded=(u:Fighter)=>u.look==='troll'||u.look==='mauler'||u.look==='bowman'
export const TROLL=1.92
