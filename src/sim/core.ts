export type Side = 'ward' | 'ash'
export type Mode = 'chronicle' | 'free'
export type Duration = 'slice' | 'short' | 'full'
export type Role = 'warden'|'raider'|'serin'|'kesh'|'tor'|'vela'|'vark'|'runner'
export const phases = ['rain','wall','fuse','breach','retreat','sortie','dawn'] as const
export type Phase = typeof phases[number]
export const STEP = 1/30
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
}
export const defaultMatch:Match = {side:'ward',mode:'chronicle',length:'short',seed:137,density:1}
export interface Options {
 preset:Preset; aa:AA; shake:number; sensitivity:number; volume:number; hints:boolean; renderer:'auto'|'webgl'|'webgpu'
}
export const defaults:Options = {preset:'balanced',aa:'fxaa',shake:0.55,sensitivity:1,volume:.67,hints:true,renderer:'auto'}
export type Action = 'idle'|'climb'|'swing'|'shoot'|'block'|'hit'|'fall'|'ride'|'leap'|'cast'|'slide'
export interface Kit { name:string; title:string; ability:string; abilityInfo:string; hp:number; dmg:number; range:number; speed:number; cycle:number; cool:number; side:Side; tag:string }
export const kits:Record<Role,Kit>={
 warden:{name:'Wall guard',title:'Shield infantry',ability:'Shield bash',abilityInfo:'Stagger foes in front of your shield.',hp:130,dmg:39,range:2.75,speed:5.35,cycle:.62,cool:6,side:'ward',tag:'Guard the wall'},
 raider:{name:'Ash levy',title:'Assault infantry',ability:'Hook strike',abilityInfo:'Pull an enemy close and break their guard.',hp:136,dmg:43,range:2.8,speed:5.4,cycle:.67,cool:6,side:'ash',tag:'Take the heights'},
 serin:{name:'Serin Vale',title:'Marshal',ability:'Rally',abilityInfo:'Heal allies nearby and empower your next attacks.',hp:248,dmg:61,range:3.35,speed:6.65,cycle:.5,cool:14,side:'ward',tag:'Fast sword · Rally allies'},
 kesh:{name:'Kesh',title:'Pathfinder',ability:'Vault',abilityInfo:'Spring across up to three enemies. Use F on stairs to slide and shoot.',hp:167,dmg:76,range:62,speed:6.35,cycle:.62,cool:7,side:'ward',tag:'Longbow · Vault · Slide'},
 tor:{name:'Tor Ansel',title:'Gate knight',ability:'Quake',abilityInfo:'Break a circle of foes with a hammer blow.',hp:320,dmg:84,range:3.6,speed:4.85,cycle:.94,cool:11,side:'ward',tag:'War hammer · Crowd control'},
 vela:{name:'Vela',title:'Beacon keeper',ability:'First light',abilityInfo:'Cast enemies away and heal the company.',hp:228,dmg:59,range:47,speed:5.9,cycle:.69,cool:12,side:'ward',tag:'Sun lance · Healing wave'},
 vark:{name:'Vark Redhand',title:'Break captain',ability:'Blood rush',abilityInfo:'Rush forward, cleave the line and regain health on hit.',hp:288,dmg:68,range:3.4,speed:6,cycle:.56,cool:10,side:'ash',tag:'Twin axes · Charge'},
 runner:{name:'Fire courier',title:'Lantern bearer',ability:'Flare',abilityInfo:'Repel guards with a burning lantern.',hp:165,dmg:28,range:2.4,speed:5.65,cycle:.66,cool:9,side:'ash',tag:'Carry the flame'}
}
export const soldier = (side:Side):Role=>side==='ward'?'warden':'raider'
export const hero = (role:Role)=>!['warden','raider','runner'].includes(role)
export const ranged = (role:Role)=>role==='kesh'||role==='vela'
export const army = (side:Side)=>side==='ward'?'Dawn Guard':'Ash Host'
export class Random {
 constructor(public seed:number){}
 next(){let t=this.seed=this.seed+0x6D2B79F5|0;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}
 range(a:number,b:number){return mix(a,b,this.next())}
 int(max:number){return Math.floor(this.next()*max)}
}
export interface Input {
 right:number; forward:number; yaw:number; pitch:number; attack:boolean; block:boolean; sprint:boolean; use:boolean
 evade:boolean; ability:boolean; secondary:boolean; mount:boolean; bow:boolean; choose?:Role
}
export function neutral(yaw=0,pitch=.23):Input {
 return {right:0,forward:0,yaw,pitch,attack:false,block:false,sprint:false,use:false,evade:false,ability:false,secondary:false,mount:false,bow:false}
}
export type FX = 'strike'|'parry'|'knock'|'heal'|'arrow'|'light'|'blast'|'ladder'|'splash'|'horn'|'start'|'chime'|'fire'|'mount'|'foot'|'fall'|'thunder'|'swing'|'roll'|'gate'|'rock'|'voice'
export interface Effect extends Vec {kind:FX; t:number; id:number; power:number; end?:Vec; side?:Side}
export interface Voice { time:number; title:string; text:string; until:number }
export interface Objective extends Pt {label:string; hint:string; tag:string; progress:number; status:string; target?:number}
export interface Outcome {win:boolean;winner:Side;title:string;detail:string;score:number;duration:number}
export interface Climb {index:number;value:number;dir:1|-1}
export interface Flight {points:Vec[]; time:number; duration:number; type:'leap'|'slide'|'drop'|'rush'; passed:number}
export class Fighter implements Vec {
 x=0; y=0; z=0; px=0; py=0; pz=0; yaw=0; oldYaw=0; priorStride=0;stride=0; speed=0
 hp=100;max=100;action:Action='idle';actionTime=0;duration=0;landed=false;variant=0;aim=0; dead=0;respawn=0
 guard=0;shield=0;hurt=0;stun=0;buff=0;evade=0;cd=0;cool=0;dash=0;injury=0;source=-1
 target=-1;decision=0;goal=at(0,0);intent=at(0,0);vx=0;vz=0;dx=0;dz=0;fixed=false;mounted=false;bow=false
 arriving=false;link:Climb|null=null;flight:Flight|null=null;elite=false;active=false;lane=0;company='line';timeAlive=0;nextHoof=0
 constructor(public id:number, public role:Role,public side:Side){}
 get alive(){return this.hp>0}
 get player(){return this.id===0}
 get kit(){return kits[this.role]}
 get progress(){return this.duration?cap(this.actionTime/this.duration):0}
 place(x:number,y:number,z:number,yaw:number){
   this.px=this.x=x;this.py=this.y=y;this.pz=this.z=z;this.oldYaw=this.yaw=yaw
   return this
 }
 act(a:Action,duration=0){this.action=a;this.actionTime=0;this.duration=duration;this.landed=false}
}

