import type {Role} from './core'

/** Champions keep what they learn. Experience earned while leading them
 * buys one upgrade a rank, along four paths of three steps. Everything a
 * path can change is a number in Traits, so the battle reads one flat
 * record and never asks which upgrade it came from. */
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
}
export const plain=():Traits=>({dmg:0,haste:0,reach:0,cleave:0,stagger:0,leech:0,finish:0,burn:0,bolts:0,pierce:0,
 hp:0,armour:0,speed:0,regen:0,wind:0,parry:0,cool:0,power:0,span:0,echo:0,hand:0,spoils:0,dread:0,band:0,sway:0,climb:0})
export interface Perk{id:string;branch:Branch;tier:1|2|3;name:string;info:string;fx:Partial<Traits>}
type Row=[name:string,info:string,fx:Partial<Traits>]
const grow=(who:Champion,plan:Record<Branch,[Row,Row,Row]>):Perk[]=>branches.flatMap(branch=>
 plan[branch].map(([name,info,fx],i)=>({id:who+'.'+branch+(i+1),branch,tier:(i+1) as 1|2|3,name,info,fx})))

export const trees:Record<Champion,Perk[]>={
 vark:grow('vark',{
   arms:[['Whetted tusks','Axes deal 12% more damage.',{dmg:.12}],
     ['Reaping arc','Each swing can hit one more foe, 15 cm further out.',{cleave:1,reach:.15}],
     ['Headsman','35% more damage to foes below a third of their health.',{finish:.35}]],
   might:[['Scarred hide','55 more health.',{hp:55}],
     ['Wolf’s wind','8% faster on foot. Dodges recover 25% sooner.',{speed:.08,wind:.25}],
     ['Iron under skin','Take 16% less damage.',{armour:.16}]],
   gift:[['Hotter blood','Blood rush hits 30% harder and heals 30% more.',{power:.3}],
     ['Long rush','Blood rush lasts and carries 35% further.',{span:.35}],
     ['Never sated','Each foe felled during Blood rush cuts 1.5 seconds from its cooldown.',{echo:1}]],
   raid:[['Quick fingers','Raid and field actions finish 40% faster.',{hand:.4}],
     ['Pillager','Raids heal more and give 50% more experience.',{spoils:.5}],
     ['Terror of the Deep','Raids break 50% more resolve in Conquest. Two Uruks join you at each one.',{dread:.5,band:2}]]
 }),
 rusk:grow('rusk',{
   arms:[['Broadheads','14% more arrow damage to captains, champions and trolls.',{dmg:.14}],
     ['Bodkin points','Arrows pass through one foe into the next.',{pierce:1}],
     ['Split volley','Every shot looses two more arrows, one to each side.',{bolts:2}]],
   might:[['Marsh-bred','45 more health.',{hp:45}],
     ['Light step','10% faster on foot. Dodges recover 30% sooner.',{speed:.1,wind:.3}],
     ['Leech-weed','Recover 3 health every second.',{regen:3}]],
   gift:[['Practised pull','Quickdraw comes back 25% sooner.',{cool:.25}],
     ['Deep quiver','Quickdraw lasts 50% longer.',{span:.5}],
     ['Pitch arrows','Quickdraw arrows burst into fire. Foes near the one you hit catch light.',{echo:1}]],
   raid:[['Sapper’s knots','Raid and field actions finish 40% faster.',{hand:.4}],
     ['Scavenger','Raids heal more and give 50% more experience.',{spoils:.5}],
     ['Firebug','Raids break 50% more resolve in Conquest. Two goblins join you at each one.',{dread:.5,band:2}]]
 }),
 gorv:grow('gorv',{
   arms:[['Heavier head','The gate-cleaver deals 12% more damage.',{dmg:.12}],
     ['Wide sweep','Each swing can hit two more foes.',{cleave:2}],
     ['Wall-breaker','Swings are 12% faster and hit with far more stagger.',{haste:.12,stagger:3}]],
   might:[['Slabbed plate','70 more health.',{hp:70}],
     ['Unmoved','Take 14% less damage.',{armour:.14}],
     ['Red harvest','Recover 9% of the damage you deal.',{leech:.09}]],
   gift:[['Longer breath','The war horn comes back 20% sooner.',{cool:.2}],
     ['Deep bellow','The horn reaches 35% further. Its courage lasts longer.',{span:.35}],
     ['Call the breakers','A mauler answers the horn with the others.',{echo:1}]],
   raid:[['Warlord’s presence','You count for 50% more at the marker.',{sway:.5}],
     ['Tribute','Raids heal more and give 50% more experience.',{spoils:.5}],
     ['Banner-burner','Raids are 30% faster and break 60% more resolve in Conquest.',{hand:.3,dread:.6}]]
 }),
 serin:grow('serin',{
   arms:[['Keen edge','The sword deals 12% more damage.',{dmg:.12}],
     ['Quick wrists','Cuts are 12% faster.',{haste:.12}],
     ['Riposte master','Parry timing is much easier. 30% more damage to foes near death.',{parry:.14,finish:.3}]],
   might:[['Seasoned','50 more health.',{hp:50}],
     ['Marshal’s stride','8% faster on foot. Dodges recover 25% sooner.',{speed:.08,wind:.25}],
     ['Good steel','Take 15% less damage.',{armour:.15}]],
   gift:[['Clear voice','Rally heals 40% more.',{power:.4}],
     ['Second breath','Rally comes back 25% sooner.',{cool:.25}],
     ['To me!','Two guards answer each Rally.',{echo:1}]],
   raid:[['Steady hands','Field actions finish 40% faster.',{hand:.4}],
     ['Quartermaster','Saved stores heal more and give 50% more experience.',{spoils:.5}],
     ['Shieldwall','You count for 50% more at the marker. A guard joins you at each task.',{sway:.5,band:1}]]
 }),
 kesh:grow('kesh',{
   arms:[['Swallowtails','14% more arrow damage to captains, champions and trolls.',{dmg:.14}],
     ['Fletcher’s eye','Draws are 12% faster.',{haste:.12}],
     ['Needle shafts','Arrows pass through two foes.',{pierce:2}]],
   might:[['Trail-hardened','40 more health.',{hp:40}],
     ['Fleet','10% faster on foot. Dodges recover 30% sooner.',{speed:.1,wind:.3}],
     ['Herb lore','Recover 3 health every second.',{regen:3}]],
   gift:[['Hard heels','Vault strikes hit 45% harder.',{power:.45}],
     ['Featherweight','Vault comes back 30% sooner.',{cool:.3}],
     ['Skip and fell','Each foe felled in a vault cuts 2 seconds from its cooldown.',{echo:1}]],
   raid:[['Nimble','Climb, push and work 40% faster.',{hand:.4,climb:.4}],
     ['Forager','Saved stores heal more and give 50% more experience.',{spoils:.5}],
     ['Scouts of the fold','Two guards join you at each task.',{band:2}]]
 }),
 tor:grow('tor',{
   arms:[['Dense iron','The hammer deals 12% more damage.',{dmg:.12}],
     ['Long haft','Reach grows by 25 cm.',{reach:.25}],
     ['Anvil song','Swings are 14% faster and stagger harder.',{haste:.14,stagger:2}]],
   might:[['Barrel chest','65 more health.',{hp:65}],
     ['Forge-tempered','Take 16% less damage.',{armour:.16}],
     ['Second wind','Recover 4 health every second.',{regen:4}]],
   gift:[['Deeper blow','Quake hits 35% harder.',{power:.35}],
     ['Wider ring','Quake reaches 30% further.',{span:.3}],
     ['Aftershock','A second wave follows the first.',{echo:1}]],
   raid:[['Gatewright','Field actions and ladder pushes are 40% faster.',{hand:.4}],
     ['Pack mule','Saved stores heal more and give 50% more experience.',{spoils:.5}],
     ['Immovable','You count for 70% more at the marker.',{sway:.7}]]
 }),
 vela:grow('vela',{
   arms:[['Brighter lance','Bolts deal 14% more damage.',{dmg:.14}],
     ['Kindling','Bolts set foes alight.',{burn:9}],
     ['Quick embers','Casts are 14% faster.',{haste:.14}]],
   might:[['Resolute','45 more health.',{hp:45}],
     ['Warm hands','Recover 3 health every second.',{regen:3}],
     ['Halo','Take 15% less damage.',{armour:.15}]],
   gift:[['Full dawn','First light heals and hits 30% harder.',{power:.3}],
     ['Far horizon','First light reaches 30% further.',{span:.3}],
     ['Lingering light','Foes caught in First light burn.',{echo:1}]],
   raid:[['Beacon hands','Field actions finish 40% faster.',{hand:.4}],
     ['Provident','Saved stores heal more and give 50% more experience.',{spoils:.5}],
     ['Guiding star','You count for 50% more at the marker. A guard joins you at each task.',{sway:.5,band:1}]]
 }),
 rider:grow('rider',{
   arms:[['Tempered lance','The lance deals 12% more damage.',{dmg:.12}],
     ['Long ash','Reach grows by 25 cm.',{reach:.25}],
     ['Trample','Each thrust can hit two more foes.',{cleave:2}]],
   might:[['Barded','55 more health.',{hp:55}],
     ['Fresh horses','8% faster.',{speed:.08}],
     ['Ridgeborn','Take 15% less damage.',{armour:.15}]],
   gift:[['Couched true','Lance charge hits 30% harder.',{power:.3}],
     ['Wheel and return','Lance charge comes back 30% sooner.',{cool:.3}],
     ['Heart of the charge','Each foe struck in a charge restores 14 health.',{echo:1}]],
   raid:[['Saddlebags','Field actions finish 40% faster.',{hand:.4}],
     ['Outrider','Saved stores heal more and give 50% more experience.',{spoils:.5}],
     ['Red dawn','You count for 50% more at the marker.',{sway:.5}]]
 })
}
export const TOP_RANK=12
/** Experience to climb from one rank to the next. */
export const step=(rank:number)=>120+60*rank
export interface Rank{xp:number;perks:string[]}
export type Book=Partial<Record<Champion,Rank>>
export function rankAt(xp:number){
 let rank=0
 while(rank<TOP_RANK&&xp>=step(rank)){xp-=step(rank);rank++}
 return {rank,into:rank===TOP_RANK?1:xp,need:rank===TOP_RANK?1:step(rank)}
}
export const summit=Array.from({length:TOP_RANK},(_,i)=>step(i)).reduce((a,b)=>a+b)
export const entry=(book:Book,who:Champion):Rank=>book[who]??={xp:0,perks:[]}
export const spare=(r?:Rank)=>r?Math.max(0,rankAt(r.xp).rank-r.perks.length):0
export function open(who:Champion,r:Rank|undefined,id:string):'learned'|'ready'|'poor'|'locked'{
 const perk=trees[who].find(p=>p.id===id)
 if(!perk)return 'locked'
 if(r?.perks.includes(id))return 'learned'
 if(perk.tier>1&&!r?.perks.includes(who+'.'+perk.branch+(perk.tier-1)))return 'locked'
 return spare(r)>0?'ready':'poor'
}
export function learn(who:Champion,r:Rank,id:string){
 if(open(who,r,id)!=='ready')return false
 r.perks.push(id);return true
}
export function traitsOf(who:Role,book:Book):Traits{
 const sum=plain()
 if(!isChampion(who))return sum
 for(const id of book[who]?.perks??[]){
   const fx=trees[who].find(p=>p.id===id)?.fx
   if(fx)for(const k of Object.keys(fx) as (keyof Traits)[])sum[k]+=fx[k]!
 }
 return sum
}
/** Read a saved book. Drop anything this version does not know, and any
 * upgrade that the stored experience could not have bought. */
export function restore(raw:unknown):Book{
 const book:Book={}
 if(!raw||typeof raw!=='object')return book
 for(const who of champions){
   const saved=(raw as Record<string,unknown>)[who] as Partial<Rank>|undefined
   if(!saved||typeof saved.xp!=='number'||!Number.isFinite(saved.xp))continue
   const r=book[who]={xp:Math.max(0,Math.min(summit,saved.xp)),perks:[] as string[]}
   const wanted=Array.isArray(saved.perks)?saved.perks.filter(x=>typeof x==='string'):[]
   for(let again=true;again;){
     again=false
     for(const id of wanted)if(learn(who,r,id))again=true
   }
 }
 return book
}
