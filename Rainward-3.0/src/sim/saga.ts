import {Random,type Mode,type Phase,type Pt,type Side,type Vec} from './core'
import {ARMS_CHEST,HEARTH_TABLE,SICKROOM} from './quarters'

/** What makes one night differ from the last: a chosen challenge, an omen
 * over both armies, three deeds to attempt and stores to raid or save.
 * All of it is drawn from the match seed in a stream of its own. */
export type Challenge='story'|'soldier'|'warlord'
export const challenges:Record<Challenge,{name:string;info:string;given:number;taken:number;foes:number;xp:number;
 /** How far each order or raid shakes the Hornburg. */
 sway:Record<Side,number>;
 /** Foes who may swing at the player at once, and seconds between their blows. */
 press:number;gap:number;
 /** How often a foe answers a blow in the right way. */
 wit:number;
 /** Ground given up by falling, and seconds in the ring before an order counts. */
 loss:number;stand:number;
 /** How hard the enemy presses at every marker, and how long foes rest between blows at the player. */
 tide:Record<Side,number>;pace:number;
 /** An order in which the player fell is not credited to him. */
 strict?:boolean;
 /** Share of the orders before dawn a Chronicle asks for. */
 quota:Record<Side,number>;
 /** What an order won without the player's help is worth in a siege for the keep. */
 idle:number;
 /** How long the player's own fallen take to return, beside the usual wait. */
 mates:Record<Side,number>}>={
 story:{name:'Story',info:'Softer blows, two attackers at once.',given:1.2,taken:.66,foes:1.35,xp:.8,sway:{ward:1.3,ash:1.3},press:2,gap:.5,wit:.5,loss:0,stand:1,tide:{ward:.94,ash:.94},pace:1.15,quota:{ward:.45,ash:.45},idle:.7,mates:{ward:.8,ash:.8}},
 soldier:{name:'Soldier',info:'A fair fight. Falling costs a little ground.',given:1,taken:1,foes:1,xp:1,sway:{ward:1.17,ash:1.17},press:3,gap:.35,wit:1,loss:.08,stand:1.5,tide:{ward:1,ash:1},pace:1,quota:{ward:.45,ash:.45},idle:.7,mates:{ward:1.25,ash:1}},
 warlord:{name:'Warlord',info:'Guard, parry and dodge or lose. 40% more experience.',given:.94,taken:2,foes:.65,xp:1.4,sway:{ward:.84,ash:.9},press:4,gap:.24,wit:1.35,loss:.2,stand:4,tide:{ward:1.6,ash:1.18},pace:.75,quota:{ward:.53,ash:.27},idle:0,strict:true,mates:{ward:2.9,ash:1}}
}
/** Handicaps for those who want them. They stack on any challenge, and each
 * adds to experience and score. The full share is paid on Warlord, where they
 * bite. An easier night pays less for the same load. */
export type Burden='heavy'|'thin'|'breath'|'iron'|'dark'|'one'|'plain'|'lives'
export const burdens:Record<Burden,{name:string;info:string;xp:number}>={
 heavy:{name:'Heavy hands',info:'Blows against you land 35% harder.',xp:.12},
 thin:{name:'Thin ranks',info:'Your fallen soldiers take half as long again to return.',xp:.12},
 breath:{name:'Short breath',info:'Breath returns a third slower, and drawing a bow costs more of it.',xp:.1},
 iron:{name:'Iron captains',info:'Enemy captains and trolls are 40% harder to bring down.',xp:.05},
 dark:{name:'No warnings',info:'Nothing marks or sounds an incoming blow.',xp:.1},
 one:{name:'One champion',info:'Once your champion falls, you fight on foot.',xp:.15},
 plain:{name:'Plain hands',info:'Champions fight without their upgrades or other weapons.',xp:.2},
 lives:{name:'Three lives',info:'Your third fall ends the night.',xp:.2}
}
export const LIVES=3
/** Keep the ones this version knows, each once and in their own order. */
export const loadOf=(raw:unknown):Burden[]=>Array.isArray(raw)?(Object.keys(burdens) as Burden[]).filter(k=>raw.includes(k)):[]
const paid:Record<Challenge,number>={story:.25,soldier:.5,warlord:1}
/** The most a load can add. */
export const HEAVIEST=.6
/** What a load is worth on this challenge, as a share. Bare hands are only a
 * loss to one with something to leave at home, so they pay by his upgrades. */
export const worth=(list:readonly Burden[]|undefined,on:Challenge,upgrades=7)=>
 Math.min(HEAVIEST,(list??[]).reduce((n,k)=>n+burdens[k].xp*(k==='plain'?Math.min(1,upgrades/7):1),0)*paid[on])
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
export type Loot='chest'|'arrows'|'stores'|'banner'|'cage'|'steel'|'feast'|'beds'
export type Region='wall'|'court'|'keep'|'field'|'job'
export interface Spoil extends Vec{id:number;kind:Loot;region:Region;yaw:number
 state:'waiting'|'ready'|'done';work:number;by?:Side;at:number}
export const loot:Record<Loot,{name:string;ash:string;ward:string;ashDone:string;wardDone:string}>={
 chest:{name:'War chest',ash:'Break open the war chest',ward:'Carry off the war chest',ashDone:'War chest plundered',wardDone:'War chest saved'},
 arrows:{name:'Arrow store',ash:'Burn the arrow store',ward:'Share out the arrows',ashDone:'Arrows burned · Rohan’s bows fall silent',wardDone:'Arrows shared · Bows bite deeper'},
 stores:{name:'Winter stores',ash:'Fire the winter stores',ward:'Open the winter stores',ashDone:'Stores ablaze',wardDone:'Stores opened · The company is fed'},
 banner:{name:'House banner',ash:'Tear down the banner',ward:'Raise the banner',ashDone:'Banner torn down',wardDone:'Banner raised'},
 cage:{name:'Lock-up',ash:'Free the captives',ward:'Let the locked-up men out',ashDone:'Captives freed · They fight for you',wardDone:'Lock-up opened · They fight for you'},
 // One in each house, every night. They are what there is to go inside for.
 steel:{name:'Armoury',ash:'Loot the armoury',ward:'Take up fresh steel',ashDone:'Armoury looted · You hit harder for a minute',wardDone:'Fresh steel · You hit harder for a minute'},
 feast:{name:'Mead hall',ash:'Sack the mead hall',ward:'Share the last hot meal',ashDone:'Mead hall sacked · Rohan loses heart',wardDone:'Fed and rested · Your wounds close for a minute'},
 beds:{name:'Healers’ house',ash:'Take the healers’ stores',ward:'Get the wounded on their feet',ashDone:'Healers’ stores taken · Rohan’s fallen return later',wardDone:'The wounded rise · They fight for you'}
}
export const regionOf:Record<Phase,Region[]>={rain:[],wall:['wall'],fuse:['wall'],breach:['wall','court'],
 retreat:['court','keep'],sortie:['keep'],dawn:['field']}
/** Surveyed spots clear of stairs, posts, the falling span and the ladders. */
export const pitches:Record<Exclude<Region,'job'>,[x:number,z:number,yaw:number][]>={
 wall:[[24.6,-4,0],[31,-4,0],[19.6,-4,0],[-1,-4,0],[-6,-4,0]],
 court:[[26,-12,.4],[30,-27,-.5],[6,-30,.2],[-3,-14,.7],[24.5,-30.5,-.3]],
 keep:[[-21,-9,-1.2],[-35,-15.5,1.2],[-36,-28,.9],[-23,-31,-.4],[-34,-6,1.4]],
 field:[[-31,50,.8],[4,46,-.6],[-3,64,2.6],[-27,62,2.2],[12,56,-1.4]]
}
/** One reason to go into each house. They never move, so a player who knows the
 * fortress knows where to find them. */
const HOUSED=200
const indoors:[kind:Loot,region:Region,at:Pt,yaw:number][]=[['feast','court',HEARTH_TABLE,.5],['steel','court',ARMS_CHEST,.3],['beds','keep',SICKROOM,.6]]
/** Such a place waits for whoever comes. It is not lost by leaving it alone. */
export const housed=(s:Spoil)=>s.id>=HOUSED
export function survey(seed:number,height:(x:number,z:number)=>number):Spoil[]{
 const r=new Random(seed*17+4021),out:Spoil[]=[]
 const deal=<T,>(list:readonly T[])=>{
   const a=[...list]
   for(let i=a.length-1;i>0;i--){const j=r.int(i+1);[a[i],a[j]]=[a[j],a[i]]}
   return a
 }
 for(const region of ['wall','court','keep','field'] as const){
   const kinds=deal(['chest','arrows','stores','banner','cage'] as Loot[])
   deal(pitches[region]).slice(0,3).forEach(([x,z,yaw],i)=>out.push({id:out.length,kind:kinds[i],region,x,z,y:height(x,z),yaw,
     state:'waiting',work:0,at:-1}))
 }
 for(const [kind,region,q,yaw] of indoors)out.push({id:HOUSED+out.length,kind,region,...q,y:height(q.x,q.z),yaw,state:'waiting',work:0,at:-1})
 return out
}

/** What the big job of the night needs: men behind bars and the arrows that
 * rule the road. Isengard's lie below the causeway, Rohan's behind the gate. */
export const jobPitches:Record<Side,[kind:Loot,x:number,z:number,yaw:number][]>={
 ash:[['cage',-3,45,.3],['cage',-15,44,-.35],['cage',-10,51,0],['arrows',-10.5,24,.2]],
 ward:[['cage',-21,-14.5,-1.2],['cage',-36,-18,1.2],['arrows',-21,-19.5,-1.2]]
}
export const jobSites=(side:Side,height:(x:number,z:number)=>number):Spoil[]=>jobPitches[side].map(([kind,x,z,yaw],i)=>
 ({id:100+i,kind,region:'job',x,z,y:height(x,z),yaw,state:'waiting',work:0,at:-1}))

/** Three small ambitions a night. Each pays out once, on the spot. */
export type Tally='fell'|'captain'|'raid'|'parry'|'gift'|'order'|'flawless'|'ladder'|'streak'|'break'
export interface Deed{id:Tally;text:string;goal:number;count:number;done:boolean}
export const DEED_XP=110
export function deedsFor(seed:number,side:Side,mode:Mode,length:'slice'|'short'|'full'):Deed[]{
 const r=new Random(seed*13+211),k=length==='full'?2:length==='slice'?.5:1
 const n=(v:number)=>Math.max(1,Math.round(v*k))
 const ash=side==='ash',big=length!=='slice'
 const pool:[Tally,string,number][]=[
   ['fell','Fell # foes yourself',n(32)],
   ['captain',ash?'Fell # captains of Rohan':'Fell # captains or trolls of Isengard',n(2)],
   ['raid',ash?'Raid # stores or banners':'Save # stores or banners',n(4)],
   ['parry','Parry # blows',n(5)],
   ['gift','Fell # foes with your special',n(8)],
   ['order','Win # orders in a row',big?4:3],
   ['streak','Fell # foes without falling',n(16)],
   ['break','Fell # foes while they reel',n(6)],
 ]
 if(!ash)pool.push(['ladder','Push down # ladders',n(2)])
 for(let i=pool.length-1;i>0;i--){const j=r.int(i+1);[pool[i],pool[j]]=[pool[j],pool[i]]}
 return pool.slice(0,3).map(([id,text,goal])=>({id,text:text.replace('#',String(goal)).replace('1 captains of','1 captain of').replace('1 captains or trolls','1 captain or troll').replace('1 ladders','1 ladder'),goal,count:0,done:false}))
}
