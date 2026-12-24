import {Random,kits,type Match,type Side} from './core'
import {ARM_RANKS,champions,learn,open,step,trees,type Book} from './ascent'
import {burdens,omenOf,type Burden} from './saga'
import {shuffled} from './night'

/** One battle a day, the same for everyone who plays that day. It comes from
 * the date alone, so nothing is fetched and nothing is sent. */
const DAY=86400000
/** The day everywhere, by the clock at Greenwich. */
export const today=(now=Date.now())=>new Date(now).toISOString().slice(0,10)
export const dayNumber=(date:string)=>Math.round(Date.parse(date+'T00:00:00Z')/DAY)
/** Milliseconds until the next one. */
export const untilNext=(now=Date.now())=>DAY-now%DAY
export const seedOf=(date:string)=>1+Math.floor(new Random(dayNumber(date)*7919+13).next()*2147483645)
const LENT=5
/** Everyone leads the same champions: five upgrades each, drawn for the day. */
export function lend(date:string):Book{
 const book:Book={}
 for(const [i,who] of champions.entries()){
   const r=new Random(seedOf(date)+i*977),mine={xp:Array.from({length:LENT},(_,k)=>step(k)).reduce((a,b)=>a+b),perks:[] as string[]}
   while(mine.perks.length<LENT){
     const ready=trees[who].filter(p=>open(who,mine,p.id)==='ready')
     learn(who,mine,ready[r.int(ready.length)].id)
   }
   const arm=r.int(ARM_RANKS.filter(n=>n<=LENT).length)
   book[who]=arm?{...mine,arm}:mine
 }
 return book
}
/** Handicaps that ask for care rather than change what a champion is. */
const drawn=(Object.keys(burdens) as Burden[]).filter(k=>k!=='plain'&&k!=='lives')
export function dailyMatch(date:string):Match{
 const seed=seedOf(date),n=dayNumber(date),r=new Random(seed*3+71),side:Side=n%2?'ash':'ward'
 const two=shuffled(drawn,r).slice(0,2)
 return {side,mode:side==='ash'?'conquest':'stand',length:'short',seed,density:1,saga:true,challenge:n%7===2?'warlord':'soldier',
   omen:omenOf(seed),burdens:drawn.filter(k=>two.includes(k)),daily:date,book:lend(date),...(side==='ash'?{assault:'raider' as const}:{})}
}
/** Who is lent for this side, for the page that offers the battle. */
export const lentTo=(m:Match)=>champions.filter(c=>kits[c].side===m.side)
