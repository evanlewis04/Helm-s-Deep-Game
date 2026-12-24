import type {Role} from './core'

/** Champions keep what they learn. Experience earned while leading them
 * raises a rank, and the first seven ranks each bring an upgrade. There are
 * sixteen: four paths of three steps, and the last step of each is a fork.
 * Nobody can have them all, so two players' champions need not be alike.
 * Everything a path can change is a number in Traits, so the battle reads
 * one flat record and never asks which upgrade it came from. */
export type Champion=Exclude<Role,'warden'|'raider'|'runner'>
export const champions:Champion[]=['vark','rusk','gorv','serin','kesh','tor','vela','rider']
export const isChampion=(r:string):r is Champion=>(champions as string[]).includes(r)
export type Branch='arms'|'might'|'gift'|'raid'
export const branches:Branch[]=['arms','might','gift','raid']
export interface Traits{
 /** Weapon: damage, attack time, metres of reach, extra foes, stagger. */
 dmg:number;haste:number;reach:number;cleave:number;stagger:number
 /** Share of dealt damage returned, bonus on foes under 35% health, burn per second for 3 s. */
 leech:number;finish:number;burn:number
 /** Extra arrows a shot, and bodies an arrow passes through. */
 bolts:number;pierce:number
 /** Body: health, damage shrugged off, pace, health a second, dodge recovery, parry window. */
 hp:number;armour:number;speed:number;regen:number;wind:number;parry:number
 /** Special: cooldown, strength, radius or duration, and one signature effect. */
 cool:number;power:number;span:number;echo:number
 /** Raiding: action speed, richer spoils, shaken resolve, followers a raid, weight at the marker, ladder pace. */
 hand:number;spoils:number;dread:number;band:number;sway:number;climb:number
 /** Forks: damage for a while after a parry, heavier heavy blows, damage when
  * badly hurt, health left by one killing blow a life, breath for each foe
  * felled, a special readied by a captain's fall, and a raid that restores. */
 counter:number;crush:number;fury:number;last:number;gust:number;renew:number;haul:number
}
export const plain=():Traits=>({dmg:0,haste:0,reach:0,cleave:0,stagger:0,leech:0,finish:0,burn:0,bolts:0,pierce:0,
 hp:0,armour:0,speed:0,regen:0,wind:0,parry:0,cool:0,power:0,span:0,echo:0,hand:0,spoils:0,dread:0,band:0,sway:0,climb:0,
 counter:0,crush:0,fury:0,last:0,gust:0,renew:0,haul:0})
/** Steps one and two are single. Step three has two sides, and only one can be taken. */
export interface Perk{id:string;branch:Branch;tier:1|2|3;fork?:'a'|'b';name:string;info:string;fx:Partial<Traits>}
type Row=[name:string,info:string,fx:Partial<Traits>]
const grow=(who:Champion,plan:Record<Branch,[Row,Row,Row,Row]>):Perk[]=>branches.flatMap(branch=>
 plan[branch].map(([name,info,fx],i)=>i<2?{id:who+'.'+branch+(i+1),branch,tier:(i+1) as 1|2,name,info,fx}:
   {id:who+'.'+branch+(i<3?'3':'3b'),branch,tier:3 as const,fork:i<3?'a' as const:'b' as const,name,info,fx}))

export const trees:Record<Champion,Perk[]>={
 vark:grow('vark',{
   arms:[['Whetted tusks','Axes deal 12% more damage.',{dmg:.12}],
     ['Reaping arc','Each swing can hit one more foe, 15 cm further out.',{cleave:1,reach:.15}],
     ['Headsman','35% more damage to foes below a third of their health.',{finish:.35}],
     ['Answering axe','For 1 second after a parry, deal 45% more damage.',{counter:.45}]],
   might:[['Scarred hide','55 more health.',{hp:55}],
     ['Wolf’s wind','8% faster on foot. Dodges and breath recover 25% sooner.',{speed:.08,wind:.25}],
     ['Iron under skin','Take 16% less damage.',{armour:.16}],
     ['Too mean to die','Once a life, a killing blow leaves you a quarter of your health.',{last:.25}]],
   gift:[['Hotter blood','Blood rush hits 30% harder and heals 30% more.',{power:.3}],
     ['Long rush','Blood rush lasts and carries 35% further.',{span:.35}],
     ['Never sated','Each foe felled during Blood rush cuts 1.5 seconds from its cooldown.',{echo:1}],
     ['Scent of rank','Felling a captain or troll readies Blood rush at once.',{renew:1}]],
   raid:[['Quick fingers','Raid and field actions finish 40% faster.',{hand:.4}],
     ['Pillager','Raids heal more and give 50% more experience.',{spoils:.5}],
     ['Terror of the Deep','Raids break 50% more resolve in Conquest. Two Uruks join you at each one.',{dread:.5,band:2}],
     ['Fed on the march','Each raid heals you fully and readies Blood rush.',{haul:1}]]
 }),
 rusk:grow('rusk',{
   arms:[['Broadheads','14% more arrow damage to captains, champions and trolls.',{dmg:.14}],
     ['Bodkin points','Arrows pass through one foe into the next.',{pierce:1}],
     ['Split volley','Every shot looses two more arrows, one to each side.',{bolts:2}],
     ['Heartseeker','45% more damage to captains and trolls below a third of their health.',{finish:.45}]],
   might:[['Marsh-bred','45 more health.',{hp:45}],
     ['Light step','10% faster on foot. Dodges and breath recover 30% sooner.',{speed:.1,wind:.3}],
     ['Leech-weed','Recover 3 health every second.',{regen:3}],
     ['Cornered eel','Below 40% health, deal 30% more damage.',{fury:.3}]],
   gift:[['Practised pull','Quickdraw comes back 25% sooner.',{cool:.25}],
     ['Deep quiver','Quickdraw lasts 50% longer.',{span:.5}],
     ['Pitch arrows','Quickdraw arrows burst into fire. Foes near the one you hit catch light.',{echo:1}],
     ['Head-taker','Felling a captain or troll readies Quickdraw at once.',{renew:1}]],
   raid:[['Sapper’s knots','Raid and field actions finish 40% faster.',{hand:.4}],
     ['Scavenger','Raids heal more and give 50% more experience.',{spoils:.5}],
     ['Firebug','Raids break 50% more resolve in Conquest. Two goblins join you at each one.',{dread:.5,band:2}],
     ['Fence','Raids give two thirds more experience and heal far more.',{spoils:1}]]
 }),
 gorv:grow('gorv',{
   arms:[['Heavier head','The gate-cleaver deals 12% more damage.',{dmg:.12}],
     ['Wide sweep','Each swing can hit two more foes.',{cleave:2}],
     ['Wall-breaker','Swings are 12% faster and hit with far more stagger.',{haste:.12,stagger:3}],
     ['Skull-splitter','Heavy blows hit 45% harder.',{crush:.45}]],
   might:[['Slabbed plate','70 more health.',{hp:70}],
     ['Unmoved','Take 14% less damage.',{armour:.14}],
     ['Red harvest','Recover 9% of the damage you deal.',{leech:.09}],
     ['Older than iron','Once a life, a killing blow leaves you a quarter of your health.',{last:.25}]],
   gift:[['Longer breath','The war horn comes back 20% sooner.',{cool:.2}],
     ['Deep bellow','The horn reaches 35% further. Its courage lasts longer.',{span:.35}],
     ['Call the breakers','A mauler answers the horn with the others.',{echo:1}],
     ['Rolling thunder','The horn comes back 25% sooner and hits 40% harder.',{cool:.25,power:.4}]],
   raid:[['Warlord’s presence','You count for 50% more at the marker.',{sway:.5}],
     ['Tribute','Raids heal more and give 50% more experience.',{spoils:.5}],
     ['Banner-burner','Raids are 30% faster and break 60% more resolve in Conquest.',{hand:.3,dread:.6}],
     ['Victor’s feast','Each raid heals you fully and readies the war horn.',{haul:1}]]
 }),
 serin:grow('serin',{
   arms:[['Keen edge','The sword deals 12% more damage.',{dmg:.12}],
     ['Quick wrists','Cuts are 12% faster.',{haste:.12}],
     ['Riposte master','Parry timing is much easier. 30% more damage to foes near death.',{parry:.14,finish:.3}],
     ['Marshal’s answer','For 3 seconds after a parry, deal 45% more damage.',{counter:.45}]],
   might:[['Seasoned','50 more health.',{hp:50}],
     ['Marshal’s stride','8% faster on foot. Dodges and breath recover 25% sooner.',{speed:.08,wind:.25}],
     ['Good steel','Take 15% less damage.',{armour:.15}],
     ['Not this night','Once a life, a killing blow leaves you a quarter of your health.',{last:.25}]],
   gift:[['Clear voice','Rally heals 40% more.',{power:.4}],
     ['Second breath','Rally comes back 25% sooner.',{cool:.25}],
     ['To me!','Two guards answer each Rally.',{echo:1}],
     ['Take heart','Felling a captain or troll readies Rally at once.',{renew:1}]],
   raid:[['Steady hands','Field actions finish 40% faster.',{hand:.4}],
     ['Quartermaster','Saved stores heal more and give 50% more experience.',{spoils:.5}],
     ['Shieldwall','You count for 50% more at the marker. A guard joins you at each task.',{sway:.5,band:1}],
     ['Hero’s portion','Each store saved or field action heals you fully and readies Rally.',{haul:1}]]
 }),
 kesh:grow('kesh',{
   arms:[['Swallowtails','14% more arrow damage to captains, champions and trolls.',{dmg:.14}],
     ['Fletcher’s eye','Draws are 12% faster.',{haste:.12}],
     ['Needle shafts','Arrows pass through two foes.',{pierce:2}],
     ['Clean shot','45% more damage to captains and trolls below a third of their health.',{finish:.45}]],
   might:[['Trail-hardened','40 more health.',{hp:40}],
     ['Fleet','10% faster on foot. Dodges and breath recover 30% sooner.',{speed:.1,wind:.3}],
     ['Herb lore','Recover 3 health every second.',{regen:3}],
     ['Second lungs','Each foe felled gives back far more breath. Dodges and breath recover sooner.',{gust:16,wind:.12}]],
   gift:[['Hard heels','Vault strikes hit 45% harder.',{power:.45}],
     ['Featherweight','Vault comes back 30% sooner.',{cool:.3}],
     ['Skip and fell','Each foe felled in a vault cuts 2 seconds from its cooldown.',{echo:1}],
     ['Breakneck','Vault strikes hit 35% harder and Vault comes back sooner.',{power:.35,cool:.12}]],
   raid:[['Nimble','Climb, push and work 40% faster.',{hand:.4,climb:.4}],
     ['Forager','Saved stores heal more and give 50% more experience.',{spoils:.5}],
     ['Scouts of the fold','Two guards join you at each task.',{band:2}],
     ['Lie of the land','You count for 60% more at the marker and work 30% faster.',{sway:.6,hand:.3}]]
 }),
 tor:grow('tor',{
   arms:[['Dense iron','The hammer deals 12% more damage.',{dmg:.12}],
     ['Long haft','Reach grows by 25 cm.',{reach:.25}],
     ['Anvil song','Swings are 14% faster and stagger harder.',{haste:.14,stagger:2}],
     ['Full swing','Heavy blows hit 45% harder.',{crush:.45}]],
   might:[['Barrel chest','65 more health.',{hp:65}],
     ['Forge-tempered','Take 16% less damage.',{armour:.16}],
     ['Second wind','Recover 4 health every second.',{regen:4}],
     ['Hot iron','Below 40% health, deal 30% more damage.',{fury:.3}]],
   gift:[['Deeper blow','Quake hits 35% harder.',{power:.35}],
     ['Wider ring','Quake reaches 30% further.',{span:.3}],
     ['Aftershock','A second wave follows the first.',{echo:1}],
     ['Bring them down','Felling a captain or troll readies Quake at once.',{renew:1}]],
   raid:[['Gatewright','Field actions and ladder pushes are 40% faster.',{hand:.4}],
     ['Pack mule','Saved stores heal more and give 50% more experience.',{spoils:.5}],
     ['Immovable','You count for 70% more at the marker.',{sway:.7}],
     ['Bread and ale','Each store saved or field action heals you fully and readies Quake.',{haul:1}]]
 }),
 vela:grow('vela',{
   arms:[['Brighter lance','Bolts deal 14% more damage.',{dmg:.14}],
     ['Kindling','Bolts set foes alight.',{burn:9}],
     ['Quick embers','Casts are 14% faster.',{haste:.14}],
     ['Merciful end','45% more damage to foes below a third of their health.',{finish:.45}]],
   might:[['Resolute','45 more health.',{hp:45}],
     ['Warm hands','Recover 3 health every second.',{regen:3}],
     ['Halo','Take 15% less damage.',{armour:.15}],
     ['Candle in the wind','Once a life, a killing blow leaves you a quarter of your health.',{last:.25}]],
   gift:[['Full dawn','First light heals and hits 30% harder.',{power:.3}],
     ['Far horizon','First light reaches 30% further.',{span:.3}],
     ['Lingering light','Foes caught in First light burn.',{echo:1}],
     ['Early sun','First light comes back 30% sooner.',{cool:.3}]],
   raid:[['Beacon hands','Field actions finish 40% faster.',{hand:.4}],
     ['Provident','Saved stores heal more and give 50% more experience.',{spoils:.5}],
     ['Guiding star','You count for 50% more at the marker. A guard joins you at each task.',{sway:.5,band:1}],
     ['Kept flame','Each store saved or field action heals you fully and readies First light.',{haul:1}]]
 }),
 rider:grow('rider',{
   arms:[['Tempered lance','The lance deals 12% more damage.',{dmg:.12}],
     ['Long ash','Reach grows by 25 cm.',{reach:.25}],
     ['Trample','Each thrust can hit two more foes.',{cleave:2}],
     ['Run them down','45% more damage to foes below a third of their health.',{finish:.45}]],
   might:[['Barded','55 more health.',{hp:55}],
     ['Fresh horses','8% faster.',{speed:.08}],
     ['Ridgeborn','Take 15% less damage.',{armour:.15}],
     ['Never unhorsed','Once a life, a killing blow leaves you a quarter of your health.',{last:.25}]],
   gift:[['Couched true','Lance charge hits 30% harder.',{power:.3}],
     ['Wheel and return','Lance charge comes back 30% sooner.',{cool:.3}],
     ['Heart of the charge','Each foe struck in a charge restores 14 health.',{echo:1}],
     ['Next captain','Felling a captain or troll readies Lance charge at once.',{renew:1}]],
   raid:[['Saddlebags','Field actions finish 40% faster.',{hand:.4}],
     ['Outrider','Saved stores heal more and give 50% more experience.',{spoils:.5}],
     ['Red dawn','You count for 50% more at the marker.',{sway:.5}],
     ['Household riders','Two guards join you at each task.',{band:2}]]
 })
}
/** Ranks go on after the last upgrade, for weapons and colours. */
export const TOP_RANK=10,PICKS=7
/** Experience to climb from one rank to the next. The first four come as
 * quickly as they ever did, within a night or two. */
const steps=[120,180,240,300,1200,1600,1800,1900,2000,2060]
export const step=(rank:number)=>steps[rank]??Infinity
/** What a champion carries: a weapon and colours out of the wardrobe, 0 for his own. */
export interface Rank{xp:number;perks:string[];arm?:number;dye?:number}
export type Book=Partial<Record<Champion,Rank>>
export function rankAt(xp:number){
 let rank=0
 while(rank<TOP_RANK&&xp>=step(rank)){xp-=step(rank);rank++}
 return {rank,into:rank===TOP_RANK?1:xp,need:rank===TOP_RANK?1:step(rank)}
}
export const summit=Array.from({length:TOP_RANK},(_,i)=>step(i)).reduce((a,b)=>a+b)
export const entry=(book:Book,who:Champion):Rank=>book[who]??={xp:0,perks:[]}
/** Upgrades still to choose. */
export const spare=(r?:Rank)=>r?Math.max(0,Math.min(PICKS,rankAt(r.xp).rank)-r.perks.length):0
/** The other side of a fork. */
export const rival=(who:Champion,p:Perk)=>p.fork?trees[who].find(q=>q.branch===p.branch&&q.fork&&q.fork!==p.fork):undefined
/** shut: the other side of the fork is taken. full: all seven are spent. */
export function open(who:Champion,r:Rank|undefined,id:string):'learned'|'ready'|'poor'|'locked'|'shut'|'full'{
 const perk=trees[who].find(p=>p.id===id)
 if(!perk)return 'locked'
 if(r?.perks.includes(id))return 'learned'
 const other=rival(who,perk)
 if(other&&r?.perks.includes(other.id))return 'shut'
 if(perk.tier>1&&!r?.perks.includes(who+'.'+perk.branch+(perk.tier-1)))return 'locked'
 if((r?.perks.length??0)>=PICKS)return 'full'
 return spare(r)>0?'ready':'poor'
}
export function learn(who:Champion,r:Rank,id:string){
 if(open(who,r,id)!=='ready')return false
 r.perks.push(id);return true
}
/** The learned step that stands on this one, if there is one. */
export const above=(who:Champion,r:Rank|undefined,id:string)=>{
 const p=trees[who].find(q=>q.id===id)
 return p&&trees[who].find(q=>q.branch===p.branch&&q.tier===p.tier+1&&r?.perks.includes(q.id))
}
/** Take one upgrade back, so that another can be tried in its place. */
export function giveBack(who:Champion,r:Rank,id:string){
 if(!r.perks.includes(id)||above(who,r,id))return false
 r.perks=r.perks.filter(q=>q!==id);return true
}
/** A weapon or a set of colours, and the rank that brings it. */
export interface Arm{name:string;info:string;rank:number;fx:Partial<Traits>}
export interface Dye{name:string;rank:number}
export const ARM_RANKS=[0,3,9],DYE_RANKS=[0,5,8,10]
const rack=(...list:[name:string,info:string,fx:Partial<Traits>][]):Arm[]=>list.map(([name,info,fx],i)=>({name,info,rank:ARM_RANKS[i],fx}))
const folds=(...list:string[]):Dye[]=>list.map((name,i)=>({name,rank:DYE_RANKS[i]}))
/** The first of each is what he came with. The others trade one thing for another. */
export const wardrobe:Record<Champion,{arms:Arm[];dyes:Dye[]}>={
 vark:{arms:rack(['Tusk axes','The pair he has always carried.',{}],
   ['Marsh hooks','Swings 12% faster, for 8% less damage.',{haste:.12,dmg:-.08}],
   ['Door-splitters','15% more damage, for swings 10% slower.',{dmg:.15,haste:-.1}]),dyes:folds('War red','Ash and bone','Fen green','Black and gold')},
 rusk:{arms:rack(['Reed bow','The bow he cut himself.',{}],
   ['Horn bow','Draws 12% faster, for 20% less damage to captains and trolls.',{haste:.12,dmg:-.2}],
   ['Great yew','Arrows pass through one more foe, for draws 14% slower.',{pierce:1,haste:-.14}]),dyes:folds('Rust','Bog grey','Night blue','Black and gold')},
 gorv:{arms:rack(['Gate-cleaver','It has opened four gates.',{}],
   ['Long cleaver','Reaches 30 cm further, for 7% less damage.',{reach:.3,dmg:-.07}],
   ['Siege head','14% more damage and more stagger, for swings 10% slower.',{dmg:.14,stagger:1.5,haste:-.1}]),dyes:folds('Old blood','Slate','Furnace','Black and gold')},
 serin:{arms:rack(['Marshal’s sword','Plain, and well kept.',{}],
   ['Riding sword','Reaches 25 cm further, for cuts 7% slower.',{reach:.25,haste:-.07}],
   ['Hall sword','Cuts 13% faster, for 8% less damage.',{haste:.13,dmg:-.08}]),dyes:folds('Green of the Mark','Winter white','Deep blue','White and gold')},
 kesh:{arms:rack(['Longbow','Her own height in yew.',{}],
   ['Short recurve','Draws 12% faster, for 20% less damage to captains and trolls.',{haste:.12,dmg:-.2}],
   ['Warden’s bow','Arrows pass through one more foe, for draws 14% slower.',{pierce:1,haste:-.14}]),dyes:folds('Moss','Bracken','Dusk blue','White and gold')},
 tor:{arms:rack(['Gate hammer','Short, heavy, and never late.',{}],
   ['Twin-faced hammer','Swings 12% faster, for 8% less damage.',{haste:.12,dmg:-.08}],
   ['Great maul','Reaches 20 cm further with 10% more damage, for swings 12% slower.',{reach:.2,dmg:.1,haste:-.12}]),dyes:folds('Brass and brick','Iron grey','Forest','White and gold')},
 vela:{arms:rack(['Beacon staff','The flame came with her.',{}],
   ['Ash crook','Casts 12% faster, for 8% less damage.',{haste:.12,dmg:-.08}],
   ['Sun lance','15% more damage, for casts 10% slower.',{dmg:.15,haste:-.1}]),dyes:folds('Beacon white','Ember','Evening blue','White and gold')},
 rider:{arms:rack(['Ash lance','Cut on the ridge.',{}],
   ['Boar spear','12% more damage, for 25 cm less reach.',{dmg:.12,reach:-.25}],
   ['Long lance','Reaches 35 cm further, for thrusts 8% slower.',{reach:.35,haste:-.08}]),dyes:folds('Green and gold','Chestnut','Storm blue','White and gold')}
}
/** Whether a rank has brought this weapon or these colours yet. */
export const owns=(r:Rank|undefined,kind:'arm'|'dye',i:number)=>{
 const need=(kind==='arm'?ARM_RANKS:DYE_RANKS)[i]
 return need!==undefined&&(!need||!!r&&rankAt(r.xp).rank>=need)
}
export function wear(r:Rank,kind:'arm'|'dye',i:number){
 if(!owns(r,kind,i))return false
 if(i)r[kind]=i;else delete r[kind]
 return true
}
/** What a rank brings, in a few words. */
export const reward=(who:Champion,rank:number):string[]=>[...rank>=1&&rank<=PICKS?['An upgrade']:[],
 ...wardrobe[who].arms.filter(a=>a.rank===rank&&rank).map(a=>a.name),...wardrobe[who].dyes.filter(d=>d.rank===rank&&rank).map(d=>d.name+' colours')]
export function traitsOf(who:Role,book:Book):Traits{
 const sum=plain()
 if(!isChampion(who))return sum
 const add=(fx?:Partial<Traits>)=>{if(fx)for(const k of Object.keys(fx) as (keyof Traits)[])sum[k]+=fx[k]!}
 for(const id of book[who]?.perks??[])add(trees[who].find(p=>p.id===id)?.fx)
 add(wardrobe[who].arms[book[who]?.arm??0]?.fx)
 return sum
}
/** The version of a saved book. Before the third there were twelve upgrades
 * and twelve cheaper ranks, and every one could be had. */
export const BOOK=3
const oldRank=(xp:number)=>{let r=0;while(r<12&&xp>=120+60*r){xp-=120+60*r;r++}return r}
const priceOf=(rank:number)=>Array.from({length:rank},(_,i)=>step(i)).reduce((a,b)=>a+b,0)
/** Champions in an older book who had more than a champion can now hold. */
export const outgrown=(raw:unknown):Champion[]=>!raw||typeof raw!=='object'||Number((raw as {version?:unknown}).version)>=BOOK?[]:
 champions.filter(who=>{const p=((raw as Record<string,unknown>)[who] as Partial<Rank>|undefined)?.perks;return Array.isArray(p)&&p.length>PICKS})
/** Champions who keep what they learned, but stood higher on the old ladder. */
export const lowered=(raw:unknown):Champion[]=>!raw||typeof raw!=='object'||Number((raw as {version?:unknown}).version)>=BOOK?[]:
 champions.filter(who=>{const xp=((raw as Record<string,unknown>)[who] as Partial<Rank>|undefined)?.xp;return typeof xp==='number'&&oldRank(xp)>PICKS&&!outgrown(raw).includes(who)})
/** Read a saved book. Drop anything this version does not know, and any
 * upgrade that the stored experience could not have bought. A champion from
 * an older book keeps every upgrade he could have had, up to the seven. If
 * he had more, all of them come back to be chosen again. */
export function restore(raw:unknown):Book{
 const book:Book={}
 if(!raw||typeof raw!=='object')return book
 const old=!(Number((raw as {version?:unknown}).version)>=BOOK),freed=outgrown(raw)
 for(const who of champions){
   const saved=(raw as Record<string,unknown>)[who] as Partial<Rank>|undefined
   if(!saved||typeof saved.xp!=='number'||!Number.isFinite(saved.xp))continue
   const xp=old?Math.max(saved.xp,priceOf(Math.min(PICKS,oldRank(saved.xp)))):saved.xp
   const r=book[who]={xp:Math.max(0,Math.min(summit,xp)),perks:[]} as Rank
   const wanted=Array.isArray(saved.perks)&&!freed.includes(who)?saved.perks.filter(x=>typeof x==='string'):[]
   for(let again=true;again;){
     again=false
     for(const id of wanted)if(learn(who,r,id))again=true
   }
   for(const kind of ['arm','dye'] as const){const i=saved[kind];if(typeof i==='number'&&Number.isInteger(i)&&i>0)wear(r,kind,i)}
 }
 return book
}
/** Bring home what a battle has changed since the last time: experience and
 * new upgrades, never the whole book. Another tab may have written its own. */
export function bring(book:Book,now:Book,before:Book){
 for(const who of champions){
   const r=now[who],old=before[who]
   if(!r)continue
   const n=r.xp-(old?.xp??0),fresh=r.perks.filter(id=>!old?.perks.includes(id))
   if(!(n>0)&&!fresh.length)continue
   const own=entry(book,who);own.xp=Math.min(summit,own.xp+Math.max(0,n))
   for(const id of fresh)learn(who,own,id)
 }
}
/** Pay what a daily battle earned to the player's own book, once. */
export function collect(book:Book,owed:Partial<Record<Champion,number>>){
 for(const who of champions){
   const n=owed[who]
   if(!n)continue
   const r=entry(book,who);r.xp=Math.min(summit,r.xp+n);delete owed[who]
 }
}
