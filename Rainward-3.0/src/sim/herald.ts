import {dist,Random,type Fighter,type Role,type Voice} from './core'
import {FUSE,HALL} from './field'
import {she,shuffled} from './night'
import {answers,mourned,rank,type Answer,type Moment} from './answers'
import type {Loot} from './saga'
import type {Battle} from './battle'

/** How long an answer stays worth giving, the breath taken after another voice,
 * and the least time between two answers. Small matters wait longer. */
const LIFE=4,AFTER=1.5,APART=12,SMALL=24
const EVERY=6
const moments=Object.keys(answers) as Moment[]
const fill=(text:string,name:string,next='')=>{
 const f=she(name),word:Record<string,string>={name,next,he:f?'she':'he',him:f?'her':'him',his:f?'her':'his'}
 return text.replace(/\{(\w+)\}/g,(_,k:string)=>k==='He'?f?'She':'He':word[k])
}
interface Pending{kind:Moment;until:number;name:string;of:Fighter|null;only?:Loot|Role}

/** Lets the army answer what has just happened. It watches the battle and
 * speaks between the lines of the story, never over them. Nothing in the
 * battle listens to it, so a night plays out the same without it. */
export class Herald{
 /** The last answer given, and what it was about. */
 said:Voice|null=null;about:Moment|null=null
 private waiting:Pending|null=null
 private decks=new Map<Moment,Answer[]>()
 private deaths=0;private down=false;private since=0;private mark=20
 private swaps=0;private orders=0;private run=0;private weak=false;private creaked=false
 private prey:Fighter|null=null
 private known=new Set<string>();private stores=new Set<number>()
 constructor(private b:Battle){}
 /** Something worth a word. It is said when there is room, or not at all. */
 react(kind:Moment,of:Fighter|null=null,only?:Loot|Role){
   const b=this.b,w=this.waiting
   if(!b.m.saga||w&&b.time<=w.until&&rank[kind]<=rank[w.kind])return
   this.waiting={kind,until:b.time+LIFE,name:of?b.nameOf(of):'',of,only}
 }
 /** A captain of theirs will not be back tonight. */
 beat(v:Fighter){
   const b=this.b,d=b.duel
   this.react(d?.foe===v&&v.source===b.player.id&&b.time-d.since>7?'duel':'beaten',v)
 }
 /** One of our own is lost. This belongs to the story and does not wait. */
 mourn(v:Fighter,next:string|undefined,turn:number){
   const b=this.b,[followed,alone]=mourned[b.m.side][(b.m.seed+turn)%3]
   b.d.speak(b.ward?'serin':'vark',fill(next?followed:alone,b.nameOf(v),next),4)
 }
 update(){
   const b=this.b
   if(!b.m.saga||b.phase==='rain')return
   if(b.tick%EVERY===0)this.watch()
   const w=this.waiting
   if(!w||this.busy||this.said&&b.time<this.said.time+(rank[w.kind]<5?SMALL:APART))return
   this.waiting=null
   if(b.time>w.until)return
   let deck=this.decks.get(w.kind)
   if(!deck)this.decks.set(w.kind,deck=shuffled(answers[w.kind][b.m.side],new Random(b.m.seed*23+moments.indexOf(w.kind))))
   const i=deck.findIndex(l=>(!l[2]||l[2]===w.only)&&(l[0]!=='ione'||!b.d.fallen))
   if(i<0)return
   const [[who,text]]=deck.splice(i,1),words=fill(text,w.name)
   b.d.speak(who,words,Math.min(4.2,2.3+words.length*.03),w.of)
   this.said=b.voice;this.about=w.kind
   // It stands in for a call the army would have made by now.
   b.d.hush(b.d.short?15:27)
 }
 /** Someone else has the floor, or is about to. */
 private get busy(){
   const b=this.b,d=b.d,o=d.order
   if(b.voice&&b.time<b.voice.until+AFTER)return true
   if(b.scene||d.fallAt>=0||d.result)return true
   if(d.runnerLive&&(d.ignition>=0||!!d.courier&&dist(d.courier,FUSE)<12))return true
   // An order about to be settled brings news of its own.
   return !!o&&(Math.max(d.ward,d.ash)>.95||d.elapsedOrder>o.seconds*(o.route||o.task==='hunt'?1:1.235)-2)
 }
 private watch(){
   const b=this.b,d=b.d,p=b.player,side=b.m.side
   if(b.deaths!==this.deaths){
     this.deaths=b.deaths;this.down=true;this.since=b.kills;this.mark=20
     if(b.deaths%2)this.react('fall')
   }else if(this.down&&p.alive){
     // One fall is spoken of when it happens and the next on the way back.
     this.down=false
     if(b.deaths%2===0)this.react('back')
   }
   if(b.kills-this.since>=this.mark){this.mark+=35;this.react('streak')}
   if(b.swaps!==this.swaps){this.swaps=b.swaps;this.react('champion',p,p.role)}
   for(const list=d.ledger;this.orders<list.length;this.orders++){
     const won=list[this.orders].winner===side
     this.run=won?Math.max(0,this.run)+1:Math.min(0,this.run)-1
     if(this.run%3===0)this.react(won?'won':'lost')
   }
   const frail=d.gateHP>0&&d.gateHP<34&&!b.field.open&&!d.barred
   if(frail&&!this.weak){this.weak=true;this.react('gate')}else if(d.gateHP>55)this.weak=false
   if(!this.creaked&&d.siege&&d.order?.place===HALL&&d.ash>.5){this.creaked=true;this.react('door')}
   for(const s of b.spoils)if(s.state==='done'&&!this.stores.has(s.id)){this.stores.add(s.id);this.react(s.by===side?'store':'gone',null,s.kind)}
   if(d.quarry!==this.prey){
     const was=this.prey;this.prey=d.quarry
     if(d.quarry)this.known.add(b.nameOf(d.quarry))
     if(was?.alive)this.react(was.side===side?'kept':'away',was)
   }
   const foe=b.duel?.foe
   // A hunt has already named its captain. So has the first meeting.
   if(foe&&!this.known.has(b.nameOf(foe))){this.known.add(b.nameOf(foe));this.react('met',foe)}
 }
}
