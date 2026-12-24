import type {Book,Traits} from './ascent'
import type {Burden,Challenge,Omen} from './saga'

export type Side = 'ward' | 'ash'
/** Conquest is Isengard's own night. The Hornburg can fall to it. */
export type Mode = 'chronicle' | 'free' | 'conquest' | 'stand'
export type Duration = 'slice' | 'short' | 'full'
export type Role = 'warden'|'raider'|'serin'|'kesh'|'tor'|'vela'|'rider'|'vark'|'runner'|'rusk'|'gorv'
export type Assault = 'raider'|'pikeman'|'climber'|'goblin'|'hillman'|'mauler'|'bowman'|'troll'
export const phases = ['rain','wall','fuse','breach','retreat','sortie','dawn'] as const
export type Phase = typeof phases[number]
export const STEP = 1/30
export const RUSH_HEALTH=72
export const RUSH_SECONDS=5
export const TAU = Math.PI*2
export const cap = (n:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n))
export const mix = (a:number,b:number,t:number)=>a+(b-a)*t
export const smooth = (x:number)=>cap(x)**2*(3-2*cap(x))
export const turn = (a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
export const face = (a:Pt,b:Pt)=>Math.atan2(b.x-a.x,b.z-a.z)
export const sq = (a:Pt,b:Pt)=>(a.x-b.x)**2+(a.z-b.z)**2
export const dist = (a:Pt,b:Pt)=>Math.sqrt(sq(a,b))
export const at = (x:number,z:number)=>({x,z})
export interface Pt {x:number; z:number}
export interface Vec extends Pt {y:number}
export type Preset='low'|'balanced'|'high'
export type AA='fxaa'|'msaa'|'off'
export interface Match {
 side:Side; mode:Mode; length:Duration; seed:number; density:number
 assault?:Assault
 /** Omens, deeds and raid sites. The title screen turns it on. */
 saga?:boolean
 challenge?:Challenge
 omen?:Omen
 /** What the champions have learned so far. The battle works on a copy. */
 book?:Book
 /** Handicaps the player took on, for more experience and a higher score. */
 burdens?:Burden[]
 /** The date of a daily battle. Its champions are borrowed for the night. */
 daily?:string
 /** A night fought before. Its deeds and omen are known, so they teach nothing new. */
 again?:boolean
 /** Show the great moments of the night as short scenes. */
 scenes?:boolean
}
export const defaultMatch:Match = {side:'ward',mode:'chronicle',length:'short',seed:137,density:1}
export interface Options {
 preset:Preset; aa:AA; shake:number; sensitivity:number; volume:number; music:number; sfx:number; mute:boolean; hints:boolean; map:boolean; steady:boolean; renderer:'auto'|'webgl'|'webgpu'
 distance:'standard'|'close'|'wide'
 /** Automatic: raised in a crowd, level with a bow. The others hold with any weapon. */
 height:Height
 /** Short scenes at the great moments, and lines read aloud by the computer. */
 scenes:boolean; speech:boolean
 /** The preset is chosen by the game, and a controller may shake in the hand. */
 auto:boolean; rumble:boolean
 /** Battles take the whole screen. On one laptop Windows froze its whole desktop
  * for half a second at a time with a window, and never in full screen. */
 fullscreen:boolean
}
export type Height='auto'|'high'|'low'
export const defaults:Options = {preset:'balanced',aa:'fxaa',shake:0.55,sensitivity:1,volume:.8,music:.9,sfx:.5,mute:false,hints:true,map:true,steady:true,renderer:'auto',distance:'standard',height:'auto',scenes:true,speech:false,auto:true,rumble:true,fullscreen:true}
export type Action = 'idle'|'climb'|'swing'|'shoot'|'block'|'hit'|'fall'|'ride'|'leap'|'cast'|'slide'
export interface Kit { name:string; title:string; ability:string; abilityInfo:string; hp:number; dmg:number; range:number; speed:number; cycle:number; cool:number; side:Side; tag:string }
export const kits:Record<Role,Kit>={
 rider:{name:'Hildred',title:'Rohirrim captain',ability:'Lance charge',abilityInfo:'Gallop straight and press Q to lower the lance. Turn wide or brake to steer.',hp:236,dmg:58,range:3.58,speed:5.65,cycle:.69,cool:9,side:'ward',tag:'Warhorse · Lance charge'},
 warden:{name:'Rohan guard',title:'Shield infantry',ability:'Shield bash',abilityInfo:'Stagger foes in front of your shield.',hp:130,dmg:39,range:2.75,speed:5.35,cycle:.62,cool:6,side:'ward',tag:'Guard the wall'},
 raider:{name:'Uruk shield',title:'Assault infantry',ability:'Hook strike',abilityInfo:'Pull two guards close and break their guard.',hp:136,dmg:43,range:2.8,speed:5.4,cycle:.67,cool:6,side:'ash',tag:'Take the heights'},
 serin:{name:'Caelan',title:'Marshal',ability:'Rally',abilityInfo:'Heal and empower nearby allies. Parry, then strike to riposte.',hp:248,dmg:61,range:2.72,speed:6.65,cycle:.5,cool:14,side:'ward',tag:'Fast sword · Rally allies'},
 kesh:{name:'Liswen',title:'Pathfinder',ability:'Vault',abilityInfo:'Face a line of foes to vault. Face downhill and press F to slide. Aim and fire on the way.',hp:167,dmg:76,range:62,speed:6.35,cycle:.62,cool:7,side:'ward',tag:'Longbow · Vault · Slide'},
 tor:{name:'Durn Brassbound',title:'Gate knight',ability:'Quake',abilityInfo:'Break a circle of foes with a hammer blow.',hp:320,dmg:84,range:2.07,speed:4.85,cycle:.94,cool:11,side:'ward',tag:'Short reach · Heavy stagger'},
 vela:{name:'Ysra',title:'Beacon keeper',ability:'First light',abilityInfo:'Cast enemies away and heal the company.',hp:228,dmg:59,range:47,speed:5.9,cycle:.69,cool:12,side:'ward',tag:'Sun lance · Healing wave'},
 vark:{name:'Grâsh Blacktusk',title:'Break captain',ability:'Blood rush',abilityInfo:'Charge the line. Hits restore up to '+RUSH_HEALTH+' health over '+RUSH_SECONDS+' seconds.',hp:288,dmg:68,range:2.56,speed:6,cycle:.56,cool:10,side:'ash',tag:'Twin axes · Charge'},
 rusk:{name:'Rusk Reedeye',title:'Orc bowmaster',ability:'Quickdraw',abilityInfo:'Press Q for four seconds of faster draws. Aim and loose each arrow yourself. Flank raised shields.',hp:152,dmg:67,range:58,speed:6.21,cycle:.71,cool:12,side:'ash',tag:'Horn bow · Quickdraw'},
 gorv:{name:'Gorvath Ironhide',title:'Siege warlord',ability:'War horn',abilityInfo:'Stagger nearby guards, harden the host and call three Uruks to your side.',hp:350,dmg:86,range:2.3,speed:5.05,cycle:.92,cool:18,side:'ash',tag:'Gate-cleaver · Calls the host'},
 runner:{name:'Uruk firebrand',title:'Lantern bearer',ability:'Flare',abilityInfo:'Repel guards with a burning lantern.',hp:165,dmg:28,range:2.4,speed:5.65,cycle:.66,cool:9,side:'ash',tag:'Carry the flame'}
}
export const assaultKits:Record<Assault,Kit>={
 raider:kits.raider,
 pikeman:{...kits.raider,name:'Uruk pikeman',title:'Pike infantry',ability:'Brace',abilityInfo:'Drive a thrust along a narrow line.',tag:'Long pike · Break a charge',hp:122,dmg:48,range:3.23,speed:4.88,cycle:.81,cool:7},
 climber:{...kits.raider,name:'Uruk climber',title:'Ladder crew',ability:'Snare',abilityInfo:'Hook and stagger one foe at the landing.',tag:'Hook blade · Fast ascent',hp:114,dmg:36,range:2.18,speed:6.11,cycle:.52,cool:5},
 goblin:{...kits.raider,name:'Fen goblin',title:'Scavenger',ability:'Snare',abilityInfo:'Small, quick and never alone. Fights with whatever it found.',tag:'Quick · Climbs well',hp:84,dmg:29,range:2.05,speed:6.35,cycle:.46,cool:5},
 hillman:{...kits.raider,name:'Hill clansman',title:'Oathsworn of the high fells',ability:'Hew',abilityInfo:'A two-handed blow with the whole back behind it.',tag:'Long axe · No shield',hp:138,dmg:55,range:2.4,speed:5.5,cycle:.78,cool:7},
 mauler:{...kits.raider,name:'Uruk mauler',title:'Siege breaker',ability:'Hammer fall',abilityInfo:'Slow, sealed in iron, and hard to stop once swinging.',tag:'Bucket helm · Staggers guards',hp:196,dmg:66,range:2.35,speed:4.6,cycle:.96,cool:9},
 bowman:{...kits.raider,name:'Orc bowman',title:'Skirmisher',ability:'Volley',abilityInfo:'Shoots from the grass and does not climb.',tag:'Short bow · Keeps its distance',hp:92,dmg:41,range:46,speed:5.9,cycle:.8,cool:9},
 troll:{...kits.raider,name:'Hill troll',title:'Beast of the assault',ability:'Uproot',abilityInfo:'Waits beside the engines until the wall opens. Parry the club, or stay out from under it.',tag:'Sweeping club · Very hard to stagger',hp:520,dmg:92,range:3.2,speed:4.2,cycle:1.5,cool:12},
}
export const infantry=(k:string):k is Assault=>Object.hasOwn(assaultKits,k)
export const soldier = (side:Side):Role=>side==='ward'?'warden':'raider'
export const hero = (role:Role)=>!['warden','raider','runner'].includes(role)
export const ranged = (role:Role)=>role==='kesh'||role==='vela'||role==='rusk'
export const quickdraw=(u:Fighter)=>u.role==='rusk'&&u.player?Math.max(0,u.cool-(u.coolMax-4*(1+(u.traits?.span??0)))):0
export const army = (side:Side)=>side==='ward'?'Rohan':'Isengard'
export class Random {
 constructor(public seed:number){}
 next(){let t=this.seed=this.seed+0x6D2B79F5|0;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}
 range(a:number,b:number){return mix(a,b,this.next())}
 int(max:number){return Math.floor(this.next()*max)}
}
export interface AimPivot {offset:number; height:number; back:number}
export interface Input {
 pivot?:AimPivot
 right:number; forward:number; yaw:number; pitch:number; attack:boolean; block:boolean; sprint:boolean; use:boolean
 evade:boolean; ability:boolean; heavy?:boolean; secondary:boolean; mount:boolean; bow:boolean; choose?:Role
}
export function neutral(yaw=0,pitch=.23):Input {
 return {right:0,forward:0,yaw,pitch,attack:false,block:false,sprint:false,use:false,evade:false,ability:false,secondary:false,mount:false,bow:false}
}
export type FX = 'brace'|'draw'|'shaft'|'strike'|'parry'|'knock'|'heal'|'arrow'|'light'|'blast'|'ladder'|'splash'|'horn'|'start'|'chime'|'fire'|'mount'|'foot'|'hoof'|'rung'|'fall'|'thunder'|'swing'|'roll'|'gate'|'rock'|'voice'|'roar'
export interface Effect extends Vec {
 kind:FX; t:number; id:number; power:number; end?:Vec; side?:Side
 source?:number; target?:number; skill?:Role|Assault; facing?:number; radius?:number
 hooks?:Vec[];surface?:'shield'|'flesh'|'stone'|'timber'|'earth'
}
export interface Voice { time:number; title:string; text:string; until:number }
export interface Objective extends Pt {label:string; hint:string; tag:string; progress:number; status:string; target?:number}
export interface Outcome {win:boolean;winner:Side;title:string;detail:string;score:number;duration:number;preview?:boolean}
/** A great moment, shown from where it can be seen. It is a point on the ground
 * with a time to start and end. The battle holds the player safe and still. */
export type SceneKind='wall'|'hall'|'ending'
export interface Scene extends Pt {kind:SceneKind; since:number; until:number; winner:Side}
export interface Climb {index:number;value:number;dir:1|-1}
export interface Waypoint extends Vec {target?:number}
export interface Flight {points:Waypoint[]; time:number; duration:number; type:'leap'|'slide'|'drop'|'rush'; passed:number; draw?:number}
export class Fighter implements Vec {
 namedPost?:Role
 /** The Armoury can dress the player's model as another man of the file. */
 guise=0
 assault:Assault='raider'
 crewSlot=-1;carry=0;carrySide=1;approach=0;hitSide=0;yawRate=0
 surge=0;surgeLane=-1
 gallop=0;charge=0;chargeTime=0;steer=0
 /** Seconds left alight, damage a second, and who lit it. */
 burning=0;scorch=0;torch=-1
 /** Upgrades of the champion the player leads. Nobody else has any. */
 traits:Traits|null=null
 /** Where a sentry stands. */
 post:Pt|null=null
 counter=0;riposte=false;steady=0;precise=false;highAim=false
 hoofAt=-5;lastHorse=-1
 /** Breath for blows, dodges and blocks. Only the player's runs out. */
 stamina=100;rest=0;winded=false
 /** How shaken an enemy's stance is, and seconds left reeling once it breaks. */
 posture=0;poiseAt=-10;reel=0
 /** Until these moments he cannot be broken again, or staggered by light blows. */
 firmUntil=-10;rootedUntil=-10;hopAt=-10
 /** Until when he holds a place in the ring round the player. */
 waits=-10
 /** Seconds a soldier keeps his guard set, and blows left in a captain's run. */
 brace=0;combo=0
 heavy=false
 /** The player's guard went up again before he had settled. */
 flurry=false;guardEnd=-10;caught=false
 /** Named stand-in for a fallen captain. */
 deputy=''
 /** Thrown by the blow that felled him. */
 slung=false
 /** How far he has walked out of the picture, from 0 to 1. */
 away=0
 x=0; y=0; z=0; px=0; py=0; pz=0; yaw=0; oldYaw=0; priorStride=0;stride=0; speed=0
 hp=100;max=100;action:Action='idle';actionTime=0;duration=0;landed=false;variant=0;aim=0; dead=0;respawn=0
 guard=0;shield=0;hurt=0;stun=0;buff=0;evade=0;cd=0;cool=0;dash=0;injury=0;source=-1
 target=-1;decision=0;goal=at(0,0);intent=at(0,0);vx=0;vz=0;dx=0;dz=0;fixed=false;mounted=false;bow=false
 arriving=false;link:Climb|null=null;flight:Flight|null=null;elite=false;active=false;lane=0;company='line';timeAlive=0;nextHoof=0
 constructor(public id:number, public role:Role,public side:Side){}
 get look(){return this.role==='raider'?this.assault:this.role}
 get alive(){return this.hp>0}
 get player(){return this.id===0}
 get kit(){return this.role==='raider'?assaultKits[this.assault]:kits[this.role]}
 /** Seconds between uses of the special, after upgrades. */
 get coolMax(){return this.kit.cool*(1-(this.traits?.cool??0))}
 get progress(){return this.duration?cap(this.actionTime/this.duration):0}
 place(x:number,y:number,z:number,yaw:number){
   this.px=this.x=x;this.py=this.y=y;this.pz=this.z=z;this.oldYaw=this.yaw=yaw
   return this
 }
 act(a:Action,duration=0){if(a!=='swing')this.riposte=this.heavy=false;this.action=a;this.actionTime=0;this.duration=duration;this.landed=false}
}
/** Full heel-to-heel stride. Slower soldiers shorten their step. */
export function strideDelta(u:Fighter,metres:number){
 if(u.look==='troll')metres/=1.745
 return metres/(u.mounted?mix(1.44,u.player?4.9:4.75,smooth((u.speed-.29)/.47)):mix(1.17,u.player?2.55:2.27,smooth((u.speed-.22)/.74)))
}

