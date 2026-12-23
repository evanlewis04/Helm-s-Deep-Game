import {Random,type Mode,type Phase,type Side,type Vec} from './core'

/** What makes one night differ from the last: a chosen challenge, an omen
 * over both armies, three deeds to attempt and stores to raid or save.
 * All of it is drawn from the match seed in a stream of its own. */
export type Challenge='story'|'soldier'|'warlord'
export const challenges:Record<Challenge,{name:string;info:string;given:number;taken:number;foes:number;xp:number;
 /** How far each order or raid shakes the Hornburg. */
 sway:number}>={
 story:{name:'Story',info:'Softer blows and a quicker host.',given:1.2,taken:.66,foes:1.35,xp:.8,sway:1.3},
 soldier:{name:'Soldier',info:'A fair fight.',given:1,taken:1,foes:1,xp:1,sway:1.17},
 warlord:{name:'Warlord',info:'Harder blows. 40% more experience.',given:.94,taken:1.36,foes:.8,xp:1.4,sway:.82}
}
export type Omen='clear'|'blood'|'downpour'|'trolls'|'drums'|'oath'|'dry'|'haste'
export interface Sign{name:string;info:string;
 /** All blows, all arrows, and how soon each army's fallen return. */
 blows:number;arrows:number;ash:number;ward:number;trolls:number;fire:number;xp:number}
const sign=(name:string,info:string,fx:Partial<Sign>={}):Sign=>({name,info,blows:1,arrows:1,ash:1,ward:1,trolls:0,fire:1,xp:1,...fx})
export const omens:Record<Omen,Sign>={
 clear:sign('Quiet stars','No omen tonight. Skill alone decides.'),
 blood:sign('Blood moon','Every blow lands 18% harder. 15% more experience.',{blows:1.18,xp:1.15}),
 downpour:sign('Drowned strings','Wet bowstrings. Arrows do a third less harm. Aim for the head.',{arrows:.67}),
 trolls:sign('Troll moot','A second troll walks with the host.',{trolls:1}),
 drums:sign('Long drums','Isengard’s fallen are replaced 25% sooner.',{ash:.75}),
 oath:sign('Oath of the Mark','Rohan’s fallen are replaced 25% sooner.',{ward:.75}),
 dry:sign('Dry wind','Fire burns twice as fierce.',{fire:2}),
 haste:sign('Restless dawn','Both armies return sooner. The night is all fighting.',{ash:.8,ward:.8})
}
export const omenOf=(seed:number):Omen=>{
 const keys=Object.keys(omens) as Omen[]
 return keys[new Random(seed*31+977).int(keys.length)]
}

/** Stores, banners and prisoners. Isengard raids them, Rohan saves them. */
export type Loot='chest'|'arrows'|'stores'|'banner'|'cage'
export type Region='wall'|'court'|'keep'|'field'
export interface Spoil extends Vec{id:number;kind:Loot;region:Region;yaw:number
 state:'waiting'|'ready'|'done';work:number;by?:Side;at:number}
export const loot:Record<Loot,{name:string;ash:string;ward:string;ashDone:string;wardDone:string}>={
 chest:{name:'War chest',ash:'Break open the war chest',ward:'Carry off the war chest',ashDone:'War chest plundered',wardDone:'War chest saved'},
 arrows:{name:'Arrow store',ash:'Burn the arrow store',ward:'Share out the arrows',ashDone:'Arrows burned · Rohan’s bows fall silent',wardDone:'Arrows shared · Bows bite deeper'},
 stores:{name:'Winter stores',ash:'Fire the winter stores',ward:'Open the winter stores',ashDone:'Stores ablaze',wardDone:'Stores opened · The company is fed'},
 banner:{name:'House banner',ash:'Tear down the banner',ward:'Raise the banner',ashDone:'Banner torn down',wardDone:'Banner raised'},
 cage:{name:'Lock-up',ash:'Free the captives',ward:'Arm the lock-up guard',ashDone:'Captives freed · They fight for you',wardDone:'Guards armed · They follow you'}
}
export const regionOf:Record<Phase,Region[]>={rain:[],wall:['wall'],fuse:['wall'],breach:['wall','court'],
 retreat:['court','keep'],sortie:['keep'],dawn:['field']}
/** Surveyed spots clear of stairs, posts, the falling span and the ladders. */
export const pitches:Record<Region,[x:number,z:number,yaw:number][]>={
 wall:[[24.6,-4,0],[31,-4,0],[19.6,-4,0],[-1,-4,0],[-6,-4,0]],
 court:[[26,-12,.4],[30,-27,-.5],[6,-30,.2],[-3,-14,.7],[21,-29,-.3]],
 keep:[[-21,-9,-1.2],[-36,-12,1.2],[-36,-28,.9],[-23,-31,-.4],[-34,-6,1.4]],
 field:[[-31,50,.8],[4,46,-.6],[-3,64,2.6],[-27,62,2.2],[12,56,-1.4]]
}
export function survey(seed:number,height:(x:number,z:number)=>number):Spoil[]{
 const r=new Random(seed*17+4021),out:Spoil[]=[]
 const deal=<T,>(list:readonly T[])=>{
   const a=[...list]
   for(let i=a.length-1;i>0;i--){const j=r.int(i+1);[a[i],a[j]]=[a[j],a[i]]}
   return a
 }
 for(const region of ['wall','court','keep','field'] as Region[]){
   const kinds=deal(['chest','arrows','stores','banner','cage'] as Loot[])
   deal(pitches[region]).slice(0,3).forEach(([x,z,yaw],i)=>out.push({id:out.length,kind:kinds[i],region,x,z,y:height(x,z),yaw,
     state:'waiting',work:0,at:-1}))
 }
 return out
}

/** Three small ambitions a night. Each pays out once, on the spot. */
export type Tally='fell'|'captain'|'raid'|'parry'|'gift'|'order'|'flawless'|'ladder'|'streak'
export interface Deed{id:Tally;text:string;goal:number;count:number;done:boolean}
export const DEED_XP=110
export function deedsFor(seed:number,side:Side,mode:Mode,length:'slice'|'short'|'full'):Deed[]{
 const r=new Random(seed*13+211),k=length==='full'?2:length==='slice'?.5:1
 const n=(v:number)=>Math.max(1,Math.round(v*k))
 const ash=side==='ash',big=length!=='slice'
 const pool:[Tally,string,number][]=[
   ['fell','Fell # foes yourself',n(40)],
   ['captain',ash?'Fell # captains of Rohan':'Fell # captains or trolls of Isengard',n(2)],
   ['raid',ash?'Raid # stores or banners':'Save # stores or banners',n(4)],
   ['parry','Parry # blows',n(5)],
   ['gift','Fell # foes with your special',n(8)],
   ['order','Win # orders in a row',big?4:3],
   ['streak','Fell # foes without falling',n(20)],
 ]
 if(!ash)pool.push(['ladder','Push down # ladders',n(2)])
 for(let i=pool.length-1;i>0;i--){const j=r.int(i+1);[pool[i],pool[j]]=[pool[j],pool[i]]}
 return pool.slice(0,3).map(([id,text,goal])=>({id,text:text.replace('#',String(goal)).replace('1 captains of','1 captain of').replace('1 captains or trolls','1 captain or troll').replace('1 ladders','1 ladder'),goal,count:0,done:false}))
}
