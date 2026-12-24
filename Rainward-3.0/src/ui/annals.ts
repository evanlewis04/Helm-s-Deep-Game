import {type Match,type Side} from '../sim/core'
import {omens,type Omen} from '../sim/saga'
import {plans,type Plan} from '../sim/night'
import {isChampion,type Champion} from '../sim/ascent'
import {dayNumber} from '../sim/daily'
import {scoreOf} from '../sim/score'
import type {Battle} from '../sim/battle'
import {readMatch} from './saves'

/** What is remembered of past nights: the last forty in detail, a running
 * count of all of them, and the best of each daily battle. Days in a row are
 * counted from that last list, so it is a long one. */
export const KEEP=40,DAYS=400
export interface Night{at:number;match:Match;omen:Omen;plan:Plan|null;who?:Champion
 win:boolean;title:string;score:number;time:number;kills:number;deaths:number;captains:number;orders:number;of:number;xp:number;turns:string[]}
export interface Day{date:string;score:number;win:boolean;tries:number}
export interface Annals{nights:Night[];fought:number;won:Record<Side,number>;lost:Record<Side,number>;kills:number;captains:number;best:Record<string,number>;days:Day[]
 /** The last daily battle that has paid for a deed, finished or not. */
 paid?:string}
/** Best scores are kept apart by side, rules and length, since a long night
 * always outscores a short one. */
export const bestKey=(m:Match)=>[m.side,m.mode,m.length].join(' ')
export const blank=():Annals=>({nights:[],fought:0,won:{ward:0,ash:0},lost:{ward:0,ash:0},kills:0,captains:0,best:{},days:[]})
const count=(v:unknown,top=1e9)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(top,Math.round(v))):0
const text=(v:unknown,n:number)=>typeof v==='string'?v.slice(0,n).replace(/[<>&"]/g,''):''
const DATE=/^\d{4}-\d\d-\d\d$/
const record=(v:unknown)=>v&&typeof v==='object'?v as Record<string,unknown>:{}
/** Accept anything and return something that can be shown and fought again. */
export function readAnnals(raw:unknown):Annals{
 const saved=record(raw),out=blank(),pair=(v:unknown):Record<Side,number>=>({ward:count(record(v).ward),ash:count(record(v).ash)})
 for(const v of Array.isArray(saved.nights)?saved.nights:[]){
   const n=record(v),m=record(n.match)
   if(typeof n.at!=='number'||!Number.isFinite(n.at)||!Object.hasOwn(omens,String(n.omen)))continue
   const match:Match={...readMatch({...m,version:2}),seed:Math.max(1,count(m.seed,2147483646)),density:1}
   if(match.side==='ward')delete match.assault
   if(typeof m.daily==='string'&&DATE.test(m.daily))match.daily=m.daily
   out.nights.push({at:n.at,match,omen:n.omen as Omen,plan:Object.hasOwn(plans,String(n.plan))?n.plan as Plan:null,
     ...(typeof n.who==='string'&&isChampion(n.who)?{who:n.who}:{}),win:n.win===true,title:text(n.title,60),score:count(n.score),time:count(n.time,1e5),
     kills:count(n.kills),deaths:count(n.deaths),captains:count(n.captains),orders:count(n.orders,99),of:count(n.of,99),xp:count(n.xp),
     turns:(Array.isArray(n.turns)?n.turns:[]).slice(0,12).map(t=>text(t,160)).filter(Boolean)})
   if(out.nights.length===KEEP)break
 }
 out.won=pair(saved.won);out.lost=pair(saved.lost);
 for(const side of ['ward','ash'])for(const mode of ['chronicle','free','conquest','stand'])for(const length of ['slice','short','full']){
   const k=[side,mode,length].join(' '),n=count(record(saved.best)[k]);if(n)out.best[k]=n
 }
 out.fought=Math.max(count(saved.fought),out.nights.length);out.kills=count(saved.kills);out.captains=count(saved.captains)
 for(const v of Array.isArray(saved.days)?saved.days:[]){
   const d=record(v)
   if(typeof d.date!=='string'||!DATE.test(d.date)||!Number.isFinite(dayNumber(d.date))||out.days.some(x=>x.date===d.date))continue
   out.days.push({date:d.date,score:count(d.score),win:d.win===true,tries:Math.max(1,count(d.tries,999))})
   if(out.days.length===DAYS)break
 }
 out.days.sort((a,b)=>a.date<b.date?1:-1)
 if(typeof saved.paid==='string'&&DATE.test(saved.paid))out.paid=saved.paid
 return out
}
/** Write a finished night at the head of the list. Returns what was beaten. */
export function enter(a:Annals,b:Battle,now=Date.now()){
 const r=b.d.result!,score=scoreOf(b).total,{side,mode,length,seed,density,assault,challenge,burdens,daily}=b.m
 const match:Match={side,mode,length,seed,density,challenge,...(assault?{assault}:{}),...(burdens?.length?{burdens}:{}),...(daily?{daily}:{})}
 const who=b.champion??b.heir??undefined
 const night:Night={at:now,match,omen:b.omen,plan:b.plan,...(who?{who}:{}),win:r.win,title:r.title,score,time:Math.round(b.fought),
   kills:b.kills,deaths:b.deaths,captains:b.glory.captains,orders:b.d.score,of:b.d.ledger.length,xp:Math.round(b.gained),turns:b.d.turns.slice(-12)}
 a.nights.unshift(night);a.nights.length=Math.min(a.nights.length,KEEP)
 a.fought++;a[r.win?'won':'lost'][side]++;a.kills+=b.kills;a.captains+=b.glory.captains
 const key=bestKey(match),record=score>(a.best[key]??0);if(record)a.best[key]=score
 let day:Day|undefined,better=false
 if(daily){
   day=a.days.find(d=>d.date===daily);better=!day||score>day.score
   if(!day)a.days.unshift(day={date:daily,score,win:r.win,tries:0})
   day.tries++;day.score=Math.max(day.score,score);day.win||=r.win
   a.days.sort((x,y)=>x.date<y.date?1:-1);a.days.length=Math.min(a.days.length,DAYS)
 }
 return {night,record,day,better}
}
/** Days in a row with a daily battle fought, up to today or yesterday. */
export function streak(a:Annals,date:string){
 const now=dayNumber(date),set=new Set(a.days.map(d=>dayNumber(d.date)))
 let day=set.has(now)?now:now-1,n=0
 while(set.has(day)){n++;day--}
 return n
}
/** One line to paste to a friend. It names nobody and links nowhere. */
export const boast=(n:Night)=>`Rainward daily ${n.match.daily} · ${n.match.side==='ash'?'Isengard':'Rohan'} · ${n.win?'Won':'Lost'} in ${Math.floor(n.time/60)}:${String(n.time%60).padStart(2,'0')} · ${n.score.toLocaleString('en-US')} points`
