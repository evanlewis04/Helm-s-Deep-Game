import {Random,army,at,cap,dist,hero,kits,mix,phases,soldier,sq,STEP,type Fighter,type Match,type Objective,type Outcome,type Phase,type Pt,type Role,type Side} from './core'
import {champions} from './ascent'
import {FORD,FUSE,blastPost,GATE,HALL,KEEP,LADDERS,SIDE_ARCH,BLAST_RADIUS,fallingSpan,clearOfBlast} from './field'
import {road,upper} from './roads'
import {lieutenants,preyIn,she,shuffled,tonight} from './night'
import {chatter,nobody,succession,type Line,type Speaker} from './lines'
import {wavePost} from './reserves'
import {Job} from './job'
import type {Battle} from './battle'

type Task='ladder'|'gate'|'post'|'rescue'|'cache'|'ride'|'horn'|'rally'|'colours'|'counter'|'escort'|'convoy'|'hunt'|'dig'|'ram'
export interface Order extends Pt {task:Task;ward:string;ash:string;place:string;seconds:number;lane:number;route?:{to:Pt;side:Side};
 /** Whose captain is marked, in a hunt. */
 prey?:Side
 /** A big job counts as several orders. */
 weight?:number}
const weigh=(list:Order[])=>list.reduce((n,o)=>n+(o.weight??1),0)
export interface RecordEntry {phase:Phase; time:number; name:string; winner:Side; present:number; assisted:boolean}
export const titles:Record<Phase,string>={
 rain:'A hush of steel',wall:'The Deeping Wall',fuse:'The lantern run',breach:'The broken wall',
 retreat:'To the Hornburg',sortie:'Open the gates',dawn:'First light'
}
/** Where the second charge lies, on the court side of the arch. */
const DIG=at(20,-1)
export const zones=['East spur','East ladder','Culvert watch','West watch','Flanking ladder']
export const phaseOrder=(length:Match['length'])=>length==='slice'?phases.slice(0,4):[...phases]

export function orders(phase:Phase,m:Match,intact:boolean,gateLost=false):Order[]{
 const full=m.length==='full',slice=m.length==='slice'
 const o:Order[]=[]
 const secs=full?32.5:slice?30:26.5
 const add=(task:Task,pt:Pt,place:string,ward:string,ash:string,seconds=secs,lane=-1)=>o.push({...pt,task,ward,ash,place,seconds,lane})
 const moving=(team:Side,from:Pt,to:Pt,place:string,ward:string,ash:string,seconds=34)=>{
   add('convoy',from,place,ward,ash,seconds)
   o[o.length-1].route={to,side:team}
 }
 const lad=(lane:number)=>add('ladder',at(LADDERS[lane],1),zones[lane],'Throw back the ladder','Take the parapet',secs,lane)
 const gate=()=>add('gate',GATE,'Hornburg gate','Silence the ram','Drive the ram')
 const cache=(p:Pt,s:string)=>add('cache',p,s,'Douse the pitch','Light the pitch',secs*.8)
 const aide=(p:Pt,s:string)=>add('rescue',p,s,'Recover the wounded','Cut off the guard',secs*.85)
 const fort=(p:Pt,s:string)=>add('post',p,s,'Hold the standard','Overrun the standard')
 const regroup=(p:Pt,s:string)=>add('rally',p,s,'Rally the company','Raise the tusk banner',secs*.75)
 if(phase==='wall'){
   lad(1);lad(2)
   if(full){
     lad(3)
     moving('ash',road(34.5),road(4.84),'Chain piers','Stop the ram crew','Escort the ram crew')
     gate();cache(at(-12,-2),'West watch');fort(at(3,-2),'Culvert watch')
     moving('ward',at(-11,-2.7),at(27,-2.7),'East ladder','Escort the relief bowmen','Break the relief column',37)
     aide(at(27,-2),'East ladder');lad(0);fort(at(37,-2),'East stair');lad(1)
     lad(2);regroup(at(-11,-2),'West watch');gate();fort(at(-13,-1),'West postern');lad(2)
   }else lad(0)
   lad(1)
 }
 if(phase==='fuse'&&full){
   cache(at(20,-1),'The spillway')
   moving('ward',at(37,-2),at(4,-2),'Culvert watch','Bring arrows west','Cut the supply line')
   lad(2);fort(at(1,-2),'Archers’ stand');cache(at(21,0),'Cinder store')
 }
 if(phase==='breach'){
   if(intact){
     lad(2);lad(3);gate()
     if(full)for(let i=0;i<3;i++){
       fort(at(-13,-2),'West postern')
       if(i!==1)moving('ash',road(35),road(4.7),'Chain piers','Turn back the vanguard','Lead the vanguard')
       gate();lad(3);lad(2)
     }
     fort(at(-13,-1),'West postern')
   }else{
     fort(at(13,0),'The breach')
     if(m.mode!=='free')add('colours',at(13,-6.9),'Fallen arch','Recover Ione’s colours','Steal the colours',full?35:25)
     else fort(at(13,-8),'Spillway')
     if(full){
       moving('ash',at(13,16),at(13,-17),'Stream court','Stop the spear column','Escort the spear column')
       cache(at(18,-13),'Sluice house');fort(at(13,0),'The breach');aide(at(7,-9),'Fallen arch')
       fort(at(-2,-12),'Cistern');fort(at(-9,-22),'West stair');regroup(at(7,-20),'Stream court')
       fort(at(13,-8),'Spillway');cache(at(13,1),'The breach');fort(at(22,-11),'East vault')
       aide(at(30,-16),'Bell store')
       moving('ward',at(32,-18),at(0,-28),'Refuge road','Guard the stretcher party','Hunt the guard escort')
       fort(at(19,-21),'East court');fort(at(13,-12),'Stream court')
     }
     aide(at(8,-15),'Stream court');fort(at(0,-23),'Low road')
   }
 }
 if(phase==='retreat'){
   if(intact){add('escort',at(-13,-2),'West postern','Cover the Hornburg guard','Cut off the Hornburg guard');aide(at(-23,-8),'Watch gate')}
   else {add('escort',upper(-1),'Refuge road','Cover the Hornburg guard','Cut off the Hornburg guard');fort(upper(-17),'Upper ramp')}
   if(full){
     if(!intact)moving('ward',upper(4),at(-26,-25),'The cloister','Guide the last patrol','Cut off the last patrol')
     regroup(at(-26,-19),'Linden court');fort(at(-26,-6),'Watch gate');gate()
     cache(road(7),'Ram wagon')
     moving('ash',road(21),at(-27,-12),'Watch gate','Stop their banner','Breach the high court',39)
     gate()
     aide(at(-26,-7),'Watch gate');fort(at(-27,-13),'Linden court');cache(upper(-18),'Upper ramp')
     fort(at(-20,-29),'The cloister')
     moving('ash',upper(-12),at(-30,-6),'Linden court','Block the flank attack','Outflank the guard',36)
     regroup(at(-29,-26),'Kingless hall');fort(at(-29,-12),'Linden court')
   }
   gate()
   add('counter',road(14),'The high span','Clear the causeway','Break the counterattack',full?36:27)
   add('post',at(-27,-10),'Keep approach','Hold the inner gate','Take the inner gate')
 }
 if(phase==='sortie'){
   add('horn',KEEP,'Signal court','Sound the bronze horn','Seize the bronze horn',full?m.mode==='conquest'?30:24:m.mode==='conquest'?26:17)
   if(full){fort(at(-27,-11),'Keep approach');fort(at(-26,-3),'Inner gate');gate()}
   add('ride',road(10),'The high span','Ride through the gate','Break the riders',full?26:20)
   if(full){
     moving('ward',at(-26,2.6),road(37),'Chain piers','Carry the sun standard','Bring down the standard')
     fort(road(20),'Middle span');aide(road(25),'Chain piers');regroup(road(30),'Foot of the bridge')}
   if(m.mode==='conquest'||m.mode==='stand')add('post',at(-27,-22),HALL,'Hold the last door','Break the last door',40)
   add('ride',road(36),'Chain piers','Lead the sortie','Check the advance',full?26:20)
 }
 if(phase==='dawn'){
   add('ride',at(-21,45),'Deeping-coomb','Meet the ridge riders','Divide the companies',full?28:18)
   if(full){fort(at(-8,48),'East ford')
     moving('ash',at(8,53),at(-16,43),'Banner ground','Turn their flank','Save the Isengard colours')
     cache(at(0,53),'Banner ground');fort(at(-10,55),'White stone')}
   add('post',at(-2,54),'White stone','Break the shield line','Regroup the shield line',full?26:20)
   add('post',FORD,'The ford','Secure the ford','Hold the ford',full?27:20)
 }
 if(m.saga)return drawn(phase,m,intact,gateLost,o,{add,moving,lad,gate,cache,aide,fort,regroup},secs)
 return o
}
type Add=(task:Task,pt:Pt,place:string,ward:string,ash:string,seconds?:number,lane?:number)=>void
/** The same phase on a real night. The fixed list gives its length and the
 * orders the siege cannot do without. Night.ts draws the rest. */
function drawn(phase:Phase,m:Match,intact:boolean,gateLost:boolean,o:Order[],k:{add:Add}&Omit<Parameters<typeof tonight>[5],'hunt'|'colours'>,secs:number){
 const full=m.length==='full',fixed=[...o],n=fixed.length
 if(phase==='rain'||!n)return o
 const kit={...k,
   hunt:(p:Pt,s:string,prey:Side)=>{
     k.add('hunt',p,s,prey==='ash'?'Bring down their captain':'Keep our captain alive',prey==='ash'?'Keep our captain alive':'Bring down their captain',full?38:m.length==='slice'?32:35)
     o[o.length-1].prey=prey
   },
   colours:()=>k.add('colours',at(13,-6.9),'Fallen arch','Recover Ione’s colours','Steal the colours',full?35:25)}
 const ground={intact,gateLost}
 const draw=(count:number)=>tonight(phase,m,ground,count,o,kit)
 o.length=0
 if(phase==='retreat'){
   const last=fixed.slice(-2)
   o.push(fixed[0]);draw(n)
   // With the gate already lost there is no bridge to sally onto.
   if(gateLost)k.add('post',at(-25,-17),'High court','Clear the high court','Hold the high court',secs);else{
     // Rohan needs time to get out there when the last fight was deep inside.
     if(o.at(-1)!.z< -9)last[0].seconds=36
     o.push(last[0])
   }
   o.push(last[1])
 }else if(phase==='sortie'){
   const hall=fixed.find(x=>x.place===HALL),rides=fixed.filter(x=>x.task==='ride')
   const road2=full?fixed.slice(5,9):[],r=new Random(m.seed*29+13)
   o.push(fixed[0])
   if(full){draw(4);o.push(rides[0],...shuffled(road2,r))}else o.push(rides[0])
   if(hall)o.push(hall)
   const last=full?3:r.int(4)
   if(last===0)k.fort(road(22),'Middle span');else if(last===1){k.regroup(road(30),'Foot of the bridge');o.at(-1)!.seconds=Math.max(o.at(-1)!.seconds,28)}else{rides[1].seconds=Math.max(rides[1].seconds,28);o.push(rides[1])}
 }else if(phase==='dawn'){
   fixed[0].seconds=Math.max(fixed[0].seconds,24)
   o.push(fixed[0]);draw(n-1);o.push(fixed[n-1])
 }else if(phase==='wall'&&m.length!=='slice'){
   // The night's big job takes the place of the orders in the middle.
   const weight=full?4:2
   draw(n-weight)
   k.add('ram',at(-9,36),'Causeway','Stop the ram','Break the gate',full?215:180)
   const job=o.pop()!;job.weight=weight;o.splice(full?4:1,0,job)
 }else draw(n)
 return o
}

/** How much of an order's worth of fury a fall gives back in Last Stand on Warlord. */
const HEART=.4
/** Climbers who come over with each order of a Breach on Warlord. */
const SURGE=11
export class Director {
 phase:Phase='rain'; elapsed=0; index=0; list:Order[]=[]; ledger:RecordEntry[]=[]
 elapsedOrder=0;ward=0;ash=0;participation=0;use=0;used=false;captured=false
 visited:Phase[]=[];last:'ward'|'ash'|null=null;window=0; gateHP=100;ram=0; gateBroken=false
 carrier:Fighter|null=null;convoyLength=0;convoyArrived=false;convoyAt=0
 courier:Fighter|null=null;launchTime=-1;ignition=-1;intercept=false;blownAt=-100;held=false
 firstArrow=false;hornAt=-1;fallen=false;reinforced=false;saved=0;lost=0;treated=0
 carried=false;delivered=false;barred=false;hornDenied=false;hornPrepared=false;freeLook=false;counterKills=0;countered=false
 lastRam=-100;fieldFx=-100;scroll:Pt|null=null
 result:Outcome|null=null;dawn=0;startTime=0
 raidTarget=0;raids=0
 /** Conquest. Rohan's will to hold the Hornburg, 100 to 0. At zero, in the
  * high court or later, the fortress falls. */
 resolve=100;shaken=0;shakenAt=-10
 get conquest(){return this.b.m.mode==='conquest'&&!this.b.ward}
 /** Rohan's own night to win or lose. The bar is the host's fury instead. */
 get stand(){return this.b.m.mode==='stand'&&this.b.ward}
 /** Either side's all-or-nothing rules. */
 get siege(){return this.conquest||this.stand}
 /** What is left of the last door, 100 to 0. Losing ground on the way weakens it. */
 get door(){
   if(this.breached)return 0
   const left=100-(this.gateBroken?20:0)-(this.courtLost?20:0)
   return this.order?.place===HALL?Math.ceil(left*(1-cap(this.ash))):left
 }
 private courtLost=false
 /** The host is through the last door. */
 breached=false
 /** Captains marked for death, how the night turned, and what follows from it. */
 quarry:Fighter|null=null;private met=false;private seek=0
 turns:string[]=[]
 escorts=6
 private banter=new Map<string,Line[]>();private quiet=0
 /** One order's worth of resolve. A clean sweep breaks them with some to spare. */
 private stake=5
 /** The moment the Hornburg comes down, once nobody is left to hold it. */
 fallAt=-1
 /** Rohan always has something left until the fight reaches its own hall. */
 private get spine(){
   if(this.b.m.length==='slice')return this.phase==='breach'?0:35+30*Math.max(0,1-(this.ledger.length+1)/6)
   // The Hornburg falls at its own last door, not somewhere on the road to it.
   if(this.phase==='sortie'&&!this.ledger.some(e=>e.name===HALL))return 8
   const floor={rain:100,wall:62,fuse:56,breach:34,retreat:12,sortie:0,dawn:0},i=phases.indexOf(this.phase)
   if(i<1||i>4)return floor[this.phase]
   // Each order settled lets a little more give way, so none is for nothing.
   const n=this.list.length+Number(this.phase==='fuse'),done=this.ledger.filter(e=>e.phase===this.phase).length
   return mix(floor[phases[i-1]],floor[this.phase],Math.min(1,(done+1)/(n+1)))
 }
 /** The bar has nothing left to give before the next order is settled. */
 get stands(){return this.siege&&this.phase!=='rain'&&this.fallAt<0&&!this.result&&this.resolve>0&&this.resolve<=this.spine+.01}
 /** The host is at the last door. */
 get storming(){return this.siege&&this.order?.place===HALL}
 /** When the last door was broken in, or -1 while it stands. */
 hallAt=-1
 get tookHall(){return this.ledger.some(e=>e.name===HALL&&e.winner==='ash')}
 /** On Warlord the Hornburg braces itself against a champion who has learned a lot. */
 private get grit(){
   if(this.b.m.challenge!=='warlord'||this.b.has('plain'))return 1
   return 1-.022*Math.max(0,...champions.filter(c=>kits[c].side===this.b.m.side).map(c=>this.b.book[c]?.perks.length??0))
 }
 /** A Breach has few orders. On Warlord each has to weigh more to be enough. */
 private get haste(){return this.b.m.length==='slice'&&this.b.m.challenge==='warlord'?1.6:1}
 shake(n:number){
   if(!this.siege||this.fallAt>=0||this.result||this.b.scene)return
   const now=Math.max(Math.min(this.resolve,this.spine),this.resolve-n*this.b.terms.sway[this.b.m.side]*this.haste*this.grit)
   if(now<this.resolve){this.shaken=this.resolve-now;this.shakenAt=this.b.time;this.resolve=now}
   if(this.resolve>0)return
   const b=this.b,slice=b.m.length==='slice'
   this.fallAt=b.time+5
   if(this.stand){
     this.speak('serin','They are running! Look at them go! We held!',5)
     b.message('The host is broken',4.4,'chapter')
   }else{
   this.speak('vark',slice?'They are running! The outer works are ours!':this.tookHall?'The last door is down! The Hornburg is ours!':'Their line is broken! The Hornburg is ours!',5)
   b.message(slice?'Rohan breaks':'The Hornburg falls',4.4,'chapter')
   b.emit('gate',{...KEEP,y:9},1.4)
   }
   b.emit('horn',b.player,1.1)
   for(const u of b.units)if(u.side===b.m.side&&u.alive)u.buff=Math.max(u.buff,6)
 }
 private steady(n:number){if(this.siege&&this.fallAt<0)this.resolve=Math.min(100,this.resolve+n)}
 /** A long Chronicle has a fixed ending, so the player's own result depends on
  * the pre-dawn orders they personally helped to win. Both armies need 45%. */
 get tally(){return this.raidTarget>0}
 /** In a Breach on Warlord, only orders the player had a hand in are his. */
 get solo(){return !!this.b.terms.strict&&!!this.b.m.saga&&this.b.m.length==='slice'&&!this.siege}
 private counts(e:RecordEntry){return !this.solo||e.winner!==this.b.m.side||e.assisted}
 get raid(){return this.tally&&!this.b.ward}
 /** The long piece of work in the middle of the night. */
 readonly job:Job
 constructor(public b:Battle){this.job=new Job(b)}
 /** The orders a phase would hold as the night stands now. */
 preview(p:Phase){return orders(p,this.b.m,this.held,this.gateBroken)}
 get order(){return this.list[this.index]}
 get current(){return this.b.m.side==='ward'?this.ward:this.ash}
 get opposing(){return this.b.m.side==='ward'?this.ash:this.ward}
 get charge(){return this.phase==='dawn'||this.phase==='sortie'&&this.hornAt>=0}
 get short(){return this.b.m.length!=='full'}
 get chapter(){return this.phase==='breach'&&this.held?'The west watch':titles[this.phase]}
 get rainTime(){return this.short?10:21}
 get runnerLive(){return this.phase==='fuse'&&!this.order&&this.launchTime>=0}
 get timeToBlast(){return this.ignition<0?-1:Math.max(0,this.ignition-this.b.time)}
 get opening(){return this.phase==='breach'&&!this.held&&this.b.time-this.blownAt<6}
 get score(){return this.ledger.filter(x=>x.winner===this.b.m.side&&this.counts(x)).length}
 start(p:Phase,manual=false){
   const b=this.b,field=b.field
   if(!manual&&this.visited.includes(p))return
   if(!this.visited.length&&(b.m.mode==='chronicle'||b.m.mode==='free'&&b.m.saga&&b.terms.strict)&&b.m.length!=='slice'){
     // A direct deployment scores only the orders actually available to play.
     const route=phases.slice(phases.indexOf(p),phases.indexOf('dawn'))
     const count=route.reduce((n,key)=>n+weigh(orders(key,b.m,false))+Number(key==='fuse'),0)
     this.raidTarget=Math.ceil(count*(b.m.saga?b.terms.quota[b.m.side]:.45))
   }
   if(!this.visited.length&&this.siege){
     const last=b.m.length==='slice'?'breach':'dawn'
     const route=phases.slice(phases.indexOf(p),phases.indexOf(last)+1)
     this.stake=100/Math.max(1,route.reduce((n,key)=>n+weigh(orders(key,b.m,false))+Number(key==='fuse'),0))
   }
   if(p==='sortie'||p==='dawn')this.job.clear()
   this.phase=p;this.elapsed=0;this.visited.push(p);this.index=0;this.startTime=b.time;this.quiet=b.time+13
   if(manual){
     this.held=false;field.broken=['breach','retreat','sortie','dawn'].includes(p)
     field.open=p==='dawn'||p==='retreat';this.gateHP=field.open?0:100;this.gateBroken=field.open
     this.dawn=p==='dawn'?.78:p==='sortie'?.28:0
     for(const l of field.ladders){
       l.locked=p!=='rain'&&p!=='wall'
       l.lift=l.locked?1:0
     }
     field.rebuild()
   }
   if(p==='sortie'){
     this.barred=true
     if(field.open)this.closeGrate()
   }
   this.list=orders(p,b.m,this.held,this.gateBroken&&!manual)
   this.begin()
   if(p==='rain'){b.ward?this.speak('ione','Hold the Deeping Wall. Count the ladders, not the torches.',5):this.speak('vark','Close ranks. When the arrow falls, take your ladders to the wall.',5)}
   if(p==='wall'){
     b.ward?this.speak('serin','An arrow! Shields to the teeth. They’re moving.',4):this.speak('vark','Push on! Climb before the hooks come loose!',4)
     b.emit('start',b.player,1)
   }
   if(p==='fuse'){
     this.launchTime=-1;this.ignition=-1
     if(b.ward)b.say('Lookout',this.order?'A lantern is lit behind their lines. Settle the wall before it comes!':'A lantern under a red pennant. They’re coming for the sluice!',4)
   else if(this.order)this.speak('vark','The lantern is lit. Keep them busy on the wall until it comes up.',4)
   if(b.m.saga){
     // What happened on the ladders decides how many can be spared for the lantern.
     const won=this.ledger.filter(e=>e.phase==='wall'),share=won.filter(e=>e.winner==='ash').length/Math.max(1,won.length)
     if(won.length){
       this.escorts=share>=.6?9:share<=.3?3:6
       if(this.escorts!==6)this.turn(share>=.6?'The parapet was taken. The lantern came with a strong escort.':'The attack on the wall was thrown back. The lantern had few guards.')
     }
   }
   }
   if(p==='breach'){
     if(!this.held){this.blast();this.surge()}
     else if(b.ward)this.speak('serin','The sluice held. Turn every spear towards the gate!',5)
     else this.speak('vark','The wall stands. Then we take the gate!',5)
   }
   if(p==='retreat'){
     b.startRetreat()
     if(b.ward)this.speak(this.gateBroken?'serin':this.held?'serin':'tor',this.gateBroken&&b.m.saga?'They are inside the gate. Hold the court!':this.held?'The gate is failing. Bring the wall guard in before they are cut off!':'The Hornburg guard is falling back. Get them to the high court.',5)
   else this.speak('vark',this.gateBroken&&b.m.saga?'The gate is down! Into the court!':this.held?'The wall can keep its stones. The gate is ours!':'Take the road. No one reaches the high court.',5)
   if(b.m.saga&&!manual)this.turn(this.gateBroken?'The gate was lost before the retreat. The fight moved into the court.':'The gate held until the retreat.')
   }
   if(p==='sortie'){
     if(b.ward)this.speak('serin','The storm is lifting. How many saddles can we fill?',2.9)
   else this.speak('vark','They want that horn. Get to it first!',2.9)
   const court=this.ledger.filter(e=>e.phase==='retreat').at(-1)
   this.courtLost=court?.winner==='ash'
     if(!manual)b.offerRegroup()
   }
   if(p==='dawn'){
     this.hornAt=Math.max(0,this.hornAt);this.barred=false;field.open=true;field.rebuild()
     b.reinforce();this.reinforced=true;b.emit('horn',{x:-16,z:83,y:14},.92)
     b.ward?this.speak('vela','The ridge is clear! Hildred, bring the Rohirrim down to the ford.',4.5):this.speak('rusk','Riders on the ridge. Shoot the horses first.',4.5)
   }
   if(p!=='rain'&&!manual)b.message(this.chapter,2.8,'chapter')
 }
 begin(){
   this.ward=0;this.ash=0;this.elapsedOrder=0;this.participation=0;this.use=0;this.used=false;this.captured=false
   this.carried=this.delivered=false;this.scroll=null;this.convoyArrived=false
   if(this.carrier){
     const u=this.carrier
     u.elite=false;u.company='line';u.max=u.side==='ash'?74:86
     u.hp=Math.min(u.hp,u.max);u.intent=at(0,0);u.fixed=false
     this.carrier=null
   }
   for(const u of this.b.units)u.decision=0
   const o=this.order,b=this.b
   // The gate fell while the list was running. There is no bridge to sally onto.
   if(o?.task==='counter'&&b.m.saga&&b.field.open&&!this.countered)
     Object.assign(o,at(-25,-17),{task:'post',place:'High court',ward:'Clear the high court',ash:'Hold the high court'})
   if(o?.task==='gate'&&b.m.saga&&b.field.open){o.ward='Seal the gate road';o.ash='Force the high road'}
   if(o?.task==='gate'&&this.job.burnt&&!b.field.open){o.ward='Hold the gate road';o.ash='Storm the gate road'}
   if(o?.task==='ram')this.job.begin()
   if(o?.route){
     this.carrier=b.standardBearer(o,o.route.side)
     this.convoyLength=Math.max(1,dist(o,o.route.to));this.convoyAt=b.time
     const words=o.route.side===b.m.side?'Keep our banner moving. Close ranks around the pole.':'Their banner is moving. Cut off the bearer!'
     b.ward?b.say('Hornburg guard',words,3.9):this.speak('vark',words,3.9)
   }
   // When the wall is about to go up they wait for the dust, and come after it.
   if(this.phase!=='breach'||this.held||this.index)this.surge()
   if(o&&this.phase==='retreat'&&(b.m.length==='full'||b.m.saga&&['The cloister','Kingless hall','Linden court'].includes(o.place)))b.flankingWave(o)
   if(o?.task==='colours'&&!this.fallen){
     this.fallen=true
     const flag=b.fallOfIone()
     o.x=flag.x;o.z=flag.z
   }
   if(o?.task==='counter'&&!this.countered){
     this.countered=true;b.counterAttack();b.offerRegroup()
     this.speak(b.ward?'serin':'vark',b.ward?this.posted('serin')&&this.posted('tor')?'Out by the side arch! Durn, clear the bridge with me.':'Out by the side arch! Clear the bridge with me.':'A sortie from the side arch. Pin them against the gate!',4.6)
   }
   if(this.phase==='retreat'&&o?.place==='Keep approach'){
     this.barred=true
     if(b.field.open)this.closeGrate()
     b.emit('gate',{...GATE,y:9},1.3)
     b.ward?this.speak('tor','Drop the second grate! Use the narrow arch on the east.',4.5):b.say('Uruk sergeant','Second grate coming down! Take the side arch on the left.',4.5)
     b.offerRegroup()
   }
   if(this.conquest&&(o?.task==='horn'||o?.place==='Keep approach'))b.pressCourt(o)
   if(this.siege&&o?.place===HALL){
     b.stormHall()
     if(this.conquest)this.speak('gorv','The last door! Everyone through the gate. Take their hall!',4.6)
     else{b.say('Hornburg guard','Last door! Put your backs to it!',4.6);this.ash=(this.gateBroken?.12:0)+(this.courtLost?.12:0)}
   }
   this.quarry=null;this.met=false;this.seek=0;this.given=0;this.fellHere=false
   if(o?.task==='hunt')this.hunt(o)
   if(this.order?.task==='ladder'){
     const l=this.b.field.ladders[this.order.lane]; l.cooldown=Math.min(1,l.cooldown)
   }
 }
 private closeGrate(){
   const {field,units}=this.b
   field.open=false;field.rebuild()
   for(const u of units)if(u.x< -24.57&&u.x> -32&&u.z>-1.02&&u.z<2.95)field.restoreFooting(u)
 }
 private surge(){
   const o=this.order,b=this.b
   if(o&&b.ward&&b.m.saga&&b.terms.strict&&b.m.length==='slice'&&!o.route&&o.task!=='hunt'&&o.task!=='dig')b.surge(o,SURGE)
 }
 private blast(){
   const b=this.b
   this.blownAt=b.time;b.crowd.openBreach();b.aftermath.shift()
   for(const [x,z,r] of [[13,3.6,4.6],[11.4,-3.4,3.4],[14.8,-1.2,3.2],[13,8.4,3]])b.aftermath.burn({x,y:b.field.height(x,z),z},r)
   for(const u of b.units)if(u.look==='troll'&&u.alive)b.emit('roar',u,1.3)
   b.emit('blast',{x:13,y:3,z:1},1)
   b.ward?this.speak('tor','Water through the arch! Form up under the broken stones.',5):this.speak('vark','The wall is open! Through the gap, all of you!',5)
   for(const u of b.units)if(u.alive){
     if(fallingSpan(u)){
       b.drop(u,{x:cap(u.x,10.65,15.35),z:-6.7});u.shield=Math.max(u.shield,1.8)
     }else if(dist(u,FUSE)<BLAST_RADIUS){
       b.hit(u,null,u.player?Math.min(u.hp-1,26):100,1)
     }
     if(Math.abs(u.x-FUSE.x)<5.19&&u.z>-5.31&&u.z<3.24)b.field.restoreFooting(u)
   }
   b.breachWave()
   b.offerRegroup()
 }
 private sound(){
   const b=this.b
   this.hornAt=b.time;this.barred=false;b.field.open=true;b.field.rebuild()
   b.emit('horn',{...KEEP,y:10},1);b.emit('gate',{...GATE,y:10},1)
   if(this.order?.task==='horn'&&!this.hornDenied&&this.hornPrepared)this.bonus('ward',.86)
   if(b.ward)this.speak('tor',this.hornDenied?'They have the court. Give the signal from the tower!':'Unbar the oak! Let them hear what bronze remembers.',5)
   else this.speak('vark',this.hornDenied?'The horn is ours. Fewer of them will come.':'That horn! Pikes to the gate, before they ride!',5)
   b.sortie()
 }
 private posted(key:Role){return this.b.units.find(u=>u.namedPost===key&&u.role===key&&u.alive&&!u.player&&u!==this.quarry)}
 /** A line for the player's own army, from whoever is on the field to say
  * it. The dead keep quiet, and nobody shouts orders at himself or speaks
  * of himself by name. */
 speak(who:Speaker,words:string,dur=4,about:Fighter|null=null){
   const b=this.b,side=b.m.side
   const able=(key:Speaker)=>key==='ione'?b.units.find(u=>u.company==='ione'&&u.alive):this.posted(key as Role)
   const known=who==='ione'||succession.ward.includes(who)||succession.ash.includes(who)||who==='vela'||who==='rider'
   if(!known){b.say(who,words,dur);return}
   for(const key of [who,...succession[side]]){
     const u=able(key)
     if(u&&u!==about&&u.side===side){b.say(key==='ione'?'Captain Ione':kits[key as Role].name,words,dur);return}
   }
   const stand=b.units.find(u=>u.alive&&u.deputy&&u.side===side&&u!==this.quarry&&u!==about)
   b.say(stand?.deputy||nobody[side],words,dur)
 }
 /** No chatter for a while. Something better has just been said. */
 hush(seconds:number){this.quiet=Math.max(this.quiet,this.b.time+seconds)}
 /** Calls between the story's own lines, in an order the seed decides. */
 private chat(){
   const b=this.b
   if(this.fallAt>=0||b.time<this.quiet||this.runnerLive&&this.ignition>=0||b.voice&&b.time<b.voice.until+5)return
   let left=this.banter.get(this.phase)
   if(!left)this.banter.set(this.phase,left=shuffled(chatter[this.phase][b.m.side],new Random(b.m.seed*19+phases.indexOf(this.phase)*7+5)))
   const i=left.findIndex(l=>(!l[2]||l[2]===(this.held?'stands':'down'))&&(l[0]!=='ione'||!this.fallen))
   if(i<0){this.quiet=1e9;return}
   const [who,words]=left.splice(i,1)[0]
   this.speak(who,words,4);this.quiet=b.time+(this.short?15:27)
 }
 /** News that waits its turn behind a chapter title. */
 private later:string[]=[]
 /** Something the rest of the night will remember. */
 turn(text:string,say=true){
   if(!this.b.m.saga||this.turns.includes(text))return
   this.turns.push(text)
   if(say&&this.phase!=='rain')this.later.push(text)
 }
 /** Mark one captain. He comes to the marker and both armies know it. */
 private hunt(o:Order){
   const b=this.b,u=b.markCaptain(o,o.prey!)
   this.quarry=u;o.x=u.x;o.z=u.z;this.quiet=Math.max(this.quiet,b.time+6)
   const name=b.nameOf(u),mine=u.side===b.m.side,him=she(name)?'her':'him'
   o.ward=o.prey==='ash'?'Bring down '+name:'Keep '+name+' alive'
   o.ash=o.prey==='ward'?'Bring down '+name:'Keep '+name+' alive'
   if(mine)this.speak(b.ward?'serin':'vark',b.ward?'They are after '+name+'. Get to '+him+'!':'They want '+name+'. Get in front of '+him+'!',4)
   else this.speak(b.ward?'serin':'vark',b.ward?'That is '+name+'. Bring '+him+' down before '+(she(name)?'she':'he')+' gets away!':'There is '+name+'. I want '+him+' down!',4)
   if(dist(b.player,o)>18)b.offerRegroup()
 }
 private chase(dt:number,o:Order,u:Fighter){
   const b=this.b,p=b.player
   // The clock waits for the player to get there, but not for long.
   if(!this.met){
     this.seek+=dt
     if(dist(p,u)<20||this.seek>8)this.met=true;else this.elapsedOrder=0
   }
   const time=cap(this.elapsedOrder/o.seconds),wound=cap(1-u.hp/u.max)
   const keep=Math.min(.99,time),fell=u.alive?Math.min(.99,wound):1
   this.ward=u.side==='ward'?keep:fell;this.ash=u.side==='ash'?keep:fell
   if(u.alive){o.x=u.x;o.z=u.z}
   if(b.contributing&&dist(p,u)<9&&Math.abs(p.y-u.y)<3){
     this.participation+=dt;b.earn(2.8*dt,u.side===p.side?'Protect':'Hunt')
   }else if(b.advancing&&dist(p,u)<34)b.earn(.9*dt,'Advance')
   if(b.stress||u.alive&&time<1)return
   const winner:Side=u.alive?u.side:u.side==='ward'?'ash':'ward',name=b.nameOf(u)
   if(!u.alive&&u.source===p.id)this.participation=Math.max(this.participation,3)
   this.mark(winner,o.place)
   b.release(u)
   if(u.alive)this.turn(name+' escaped the hunt at '+o.place+'.')
   if(this.participation>1.5&&winner===b.m.side)b.earn(26,u.alive?'Captain saved':'Captain hunted')
   if(this.fallAt<0)this.advance()
 }
 /** Settle on the next order, or the next phase. */
 advance(){
   const b=this.b,p=b.player
   this.index++
   this.begin()
   if(!this.order&&this.phase!=='fuse'){
     if(b.m.length==='slice'&&this.phase==='breach'||this.phase==='dawn')this.finish()
     else this.start(phases[phases.indexOf(this.phase)+1])
   }else if(this.order&&(dist(p,this.order)>25||Math.abs(p.y-b.field.height(this.order.x,this.order.z))>4))b.offerRegroup()
 }
 private story(dt:number){
   const b=this.b
   if(this.phase==='rain'){
     const at=this.short?5.12:9.2,dur=this.short?3.49:4.5
     if(this.elapsed>=at&&this.elapsed-at<STEP&&!b.eventLog.has('reinforcements')){
       b.eventLog.add('reinforcements')
       b.ward?b.say('Hornburg guard','Second company, up the east stair. Take the gaps.',dur):this.speak('vark','Their second line is on the wall. Bring the hooks forward.',dur)
     }
     if(this.elapsed>this.rainTime-1.15&&!this.firstArrow){
       this.firstArrow=true
       b.looseArrow()
     }
     if(this.elapsed>=this.rainTime)this.start('wall')
     return
   }
   this.chat()
   if(this.phase==='retreat'){
     if(this.elapsed>1)this.dawn=Math.max(this.dawn,.21*cap((this.index+this.elapsedOrder/(this.order?.seconds||20))/this.list.length))
   }
   if(this.phase==='sortie'){
     this.dawn=Math.max(this.dawn,.21+.55*cap((this.index+this.elapsedOrder/(this.order?.seconds||20))/this.list.length))
   }
   if(this.phase==='dawn')this.dawn=Math.min(1,Math.max(.76,this.dawn)+dt*.012)
 }
 private fuse(dt:number){
   const b=this.b
   if(this.launchTime<0){
     this.launchTime=b.time
     this.courier=b.deployRunner()
     b.emit('fire',this.courier,1);b.offerRegroup()
     b.message(b.ward?'Stop the lantern':'Escort the lantern',3,'chapter')
     return
   }
   const elapsed=b.time-this.launchTime
   const u=this.courier!
   if(this.ignition>=0){
     if(b.time>=this.ignition){
       if(u.alive)b.removeCourier(u)
       this.start('breach')
     }else if(!this.held)b.crowd.prepareBlast()
     return
   }
   const near=dist(b.player,u)<10&&b.player.alive
   if(near&&!b.ward&&b.contributing){this.participation+=dt;b.earn(1.9*dt,'Escort')}
   if(b.ward&&b.contributing&&dist(b.player,FUSE)<14)b.earn(1.2*dt,'Intercept')
   if(!u.alive||elapsed>51){
     this.intercept=true;this.held=b.m.mode==='free'
     if(b.ward&&!u.alive&&u.source===b.player.id)this.participation=Math.max(this.participation,1.5)
     this.mark('ward','Lantern stopped')
     if(b.ward)b.earn(32,'Courier stopped')
     if(b.m.saga&&!this.held){
       // The wall is not lost yet. Both armies go for the charge that is left.
       if(u.alive)b.removeCourier(u)
       b.ward?this.speak('ione','Lantern out, but there is a second charge under the arch. Haul it up by the chain!',5):this.speak('vark','The bearer is down. The second charge is still in there. Guard it!',5)
       this.turn('The lantern was stopped at the sluice.',false)
       this.list.push({...DIG,task:'dig',place:'The spillway',ward:'Haul up the second charge',ash:'Guard the second charge',seconds:this.short?26:32,lane:-1})
       this.begin()
       // For the garrison this has to be a fight: the match is already burning.
       const hard=b.ward&&b.m.challenge!=='story'
       if(b.ward)this.ash=hard?.5:.25
       b.rushArch(this.order,hard?14:8);b.offerRegroup()
       return
     }
     b.ward?this.speak('ione',this.held?'Lantern out. The wall will stand!':'Lantern out, but the second fuse is buried! Back from the sluice!',5):this.speak('vark',this.held?'The lantern is out. Pull back to the road!':'The lantern is out, but the second fuse is burning. Back from the sluice!',5)
     this.ignition=b.time+(this.held?4:this.short?13:24);b.offerRegroup()
   }else if(dist(u,FUSE)<1.7){
     this.mark('ash','Lantern delivered')
     if(!b.ward)b.earn(34,'Lantern delivered')
     this.ignition=b.time+4.75;b.offerRegroup()
     b.ward?this.speak('tor','The flame is in the arch! Get off the stones!',3.5):this.speak('vark','The flame is in. Clear the stones!',3.5)
     this.turn('The lantern reached the sluice. The wall fell.',false)
     b.emit('fire',u,1)
   }
 }
 private gate(dt:number){
   const b=this.b
   if(b.field.open||this.barred||this.phase==='rain'||this.job.on)return
   let block=0,push=0
   for(const u of b.units)if(u.alive&&sq(u,GATE)<30&&u.y>6){
     if(u.side==='ward')block+=u.player?3:1;else push+=u.player?3:1
   }
   this.ram+=dt*cap((push-block*.75)*.12,0,1)*(this.short?.12:.041)*(b.m.saga?.34:1)
   if(this.ram>=1){this.ram=0;this.lastRam=b.time;this.gateHP-=10;b.emit('gate',{...GATE,y:9},.8)}
   this.settleGate()
 }
 /** Down it comes, before anything else is decided on the strength of it. */
 settleGate(){
   const b=this.b
   if(this.gateHP<=0&&!b.field.open&&!this.barred){
     this.gateHP=0;this.gateBroken=true;b.field.open=true;b.field.rebuild()
     b.ward?b.say('Lookout','The gate chains have snapped! Fight for the high court.',4.5):this.speak('gorv','The chains are gone! Through the gate!',4.5)
     b.emit('gate',{...GATE,y:9},1.45)
   }
 }
 update(dt:number){
   if(this.result)return
   // The clock and the score stand still in a scene. A lit fuse does not.
   if(this.b.scene){if(this.phase==='fuse'&&!this.order&&this.ignition>=0)this.fuse(dt);return}
   if(this.fallAt>=0){
     // Nobody fights on for a lost keep, and no new order is given.
     const p=this.b.player;p.shield=Math.max(p.shield,.2)
     for(const u of this.b.units)if(u.side!==this.b.m.side)u.cd=Math.max(u.cd,.5)
     if(this.b.time>=this.fallAt)this.finish()
     return
   }
   this.elapsed+=dt;this.elapsedOrder+=dt;this.window=Math.max(0,this.window-dt)
   if(this.later.length&&(this.b.time>=this.b.toast.until||this.b.toast.kind!=='chapter'&&this.b.toast.kind!=='turn'))this.b.message(this.later.shift()!,3.2,'turn')
   this.story(dt);this.gate(dt)
   if(this.phase==='rain')return
   if(this.phase==='fuse'&&!this.order){this.fuse(dt);return}
   const b=this.b,o=this.order
   if(!o)return
   if(o.task==='hunt'&&this.quarry){this.chase(dt,o,this.quarry);return}
   if(o.task==='ram'){this.job.update(dt);return}
   if(o.route&&this.carrier){
     const carrier=this.carrier,side=o.route.side
     const remain=dist(carrier,o.route.to)
     const safe=carrier.alive&&remain<2.28&&Math.abs(carrier.y-b.field.height(o.route.to.x,o.route.to.z))<1.5
     this.convoyArrived=safe
     // Use rounded positions for group navigation, exact positions for contact.
     o.x=carrier.x;o.z=carrier.z
     const progress=cap(1-remain/this.convoyLength,0,.992)
     const denial=cap(1-carrier.hp/carrier.max)
     this.ward=side==='ward'?progress:denial
     this.ash=side==='ash'?progress:denial
     const p=b.player
     if(b.contributing&&dist(p,carrier)<8.44&&Math.abs(p.y-carrier.y)<3.2){
       this.participation+=dt;b.earn(2.81*dt,b.m.side===side?'Protect':'Intercept')
     }else if(b.advancing&&dist(p,carrier)<36)b.earn(.97*dt,'Advance')
     if(!this.b.stress&&(!carrier.alive||safe||this.elapsedOrder>=o.seconds)){
       const winner=safe?side:side==='ward'?'ash':'ward'
       this.mark(winner,safe?'Banner through':'Column broken')
       if(this.fallAt>=0)return
       if(this.participation>1.5&&winner===b.m.side)b.earn(26,'Column secured')
       if((this.phase==='wall'||b.m.saga&&this.phase==='breach'&&o.place==='Chain piers')&&side==='ash'&&safe){this.gateHP=Math.max(0,this.gateHP-(b.m.saga?30:18));if(b.m.saga)this.settleGate()}
       this.advance()
     }
     return
   }
   if(o.task==='colours'&&this.carried){
     const player=b.player
     if(!player.alive){
       const pt=b.field.nearest(player.x,player.z)
       this.carried=false;this.used=false;o.x=pt.x;o.z=pt.z
       b.message('Colours dropped',1.7)
     }else if(dist(player,o)<3&&Math.abs(player.y-b.field.height(o.x,o.z))<1.9){
       this.delivered=true;this.carried=false
       this.bonus(player.side,1);b.emit('heal',player,.9);b.earn(22,'Colours secured')
       b.message(b.ward?'Colours recovered':'Colours captured',2.5)
     }
   }
   // The guards stand shoulder to shoulder before the hall, so the fight for
   // it is won at the edge of their ring.
   const storm=this.conquest&&this.storming,horn=this.conquest&&o.task==='horn',court=horn||this.conquest&&o.place==='Keep approach',wide=this.storming||horn
   let w=0,a=0
   const x=o.x,z=o.z,y=b.field.height(x,z)
   const isL=o.task==='ladder'
   for(const u of b.units){
     if(!u.alive||u.link||u.company==='captive'||Math.abs(u.y-y)>2.65||sq(u,o)>(wide?100:44))continue
     const weight=u.player&&b.contributing?3.6*(1+b.traits.sway):1
     if(u.side==='ward')w+=storm?.25:horn?.05:court?.14:weight;else a+=weight
   }
   const p=b.player,inRange=p.alive&&sq(p,o)<(wide?110:55)&&Math.abs(p.y-y)<2.9
   const base=isL&&b.field.ladders[o.lane].locked?.12:0
   const force=cap((w-a)*.065-base,-.28,.28)
   const pressure=dt/o.seconds*(this.b.m.length==='full'?.90:.94)
   // A flank with nobody physically present cannot win from a passive tick.
   // The time limit settles an unattended engagement using accumulated pressure.
   const rate=(n:number,weight:number)=>n>0?.678+weight+Math.min(n*.024,.223):0
   const secured=this.used&&inRange&&this.elapsedOrder>8&&b.m.length==='full'&&o.task!=='horn'
   // The guards wait behind the last door. They win it back only once the
   // host has had time to cross the court.
   if(this.elapsedOrder>(storm?17:court?8:0))this.ward+=pressure*rate(w,force)*(secured&&!a&&b.ward?1.81:1)
   this.ash+=pressure*rate(a,.02-force)*(secured&&!w&&!b.ward?1.81:1)
   // Beyond the gate the garrison is far from its friends already.
   const outside=b.ward&&b.terms.tide.ward>1&&o.z>2&&(this.phase==='retreat'||this.charge||this.phase==='sortie')
   if(b.terms.tide[b.m.side]!==1&&!outside){
     const extra=b.terms.tide[b.m.side]-1
     if(b.ward)this.ash+=pressure*rate(a,.02-force)*extra;else this.ward+=(this.elapsedOrder>(storm?17:court?8:0)?1:0)*pressure*rate(w,force)*extra
   }
   // The court is the champion's to take. The host will not take it without him.
   if(court&&this.participation<1.5)this.ash=Math.min(this.ash,this.ward*.98)
   if(inRange&&b.contributing){
     this.participation+=dt;b.earn(dt*(o.task==='ride'?2.9:2.25),'Objective')
   }else if(b.contributing&&b.advancing&&dist(p,o)<32)b.earn(.85*dt,'Advance')
   if(this.phase==='sortie'&&o.task==='horn'&&this.hornAt<0&&
     (this.elapsedOrder>o.seconds*.89||this.hornPrepared&&this.elapsedOrder>=8.46))this.sound()
   if(b.stress)return
   if(Math.max(this.ward,this.ash)>=1||this.elapsedOrder>o.seconds*1.235){
     const winner=this.ward===this.ash?(b.field.open?'ash':'ward'):this.ward>this.ash?'ward':'ash'
     this.mark(winner,o.place)
     if(this.fallAt>=0)return
     if(this.participation>2&&b.m.side===winner)b.earn(14,'Standard taken')
     if(o.task==='horn'&&this.hornAt<0)this.sound()
     if(o.task==='counter'&&winner==='ward'){
       b.emit('gate',{...GATE,y:9},.68)
       for(const u of b.units)if(u.company==='refuge'&&u.alive)u.shield=8
     }
     // Whoever wins the gate leaves a mark on it. This, more than the ram's
     // steady work, decides whether it is standing when the retreat begins.
     if(o.task==='gate'&&b.m.saga&&!b.field.open&&!this.barred){
       this.gateHP=cap(this.gateHP+(winner==='ward'?22:this.job.burnt?-20:b.plan==='iron'?-52:-40),0,100)
       b.emit('gate',{...GATE,y:9},.9);this.settleGate()
     }
     if(o.task==='colours'&&b.m.saga){
       b.muster[winner]*=.8
       this.turn(winner==='ward'?'Ione’s colours came home. Rohan’s fallen return sooner.':'Ione’s colours were stolen. Isengard’s fallen return sooner.')
     }
     if(o.task==='dig'){
       this.held=winner==='ward';this.ignition=b.time+(this.held?4:10);b.offerRegroup()
       this.turn(this.held?'The second charge was hauled up. The wall stands.':'The second charge was lit. The wall fell late.',false)
       b.message(this.held?'The charge is out. The wall stands.':'The second charge is lit. Get clear.',3.6,'turn')
       if(!this.held)b.emit('fire',{...FUSE,y:3},1.2)
     }
     if(this.breached){this.finish();return}
     this.advance()
   }
 }
 mark(winner:Side,name:string){
   const weight=this.order?.task==='ram'?this.order.weight??1:1
   const assisted=!(this.b.terms.strict&&this.b.m.saga&&this.fellHere)&&(this.used||this.participation>=this.b.terms.stand)
   this.ledger.push({time:this.b.time,phase:this.phase,name,winner,present:this.participation,assisted})
   if(this.tally&&this.phase!=='dawn'&&winner===this.b.m.side&&assisted)this.raids+=weight
   const won=winner===this.b.m.side,glory=this.b.glory
   if(won){glory.gain(assisted?22:6);glory.tally('order')}else glory.lapse('order')
   if(name===HALL&&winner==='ash')this.hallAt=this.b.time
   if(this.stand&&name===HALL){
     if(winner==='ash')this.breached=true
     this.turn(winner==='ash'?'The last door fell.':'The last door held.')
   }
   if(winner===(this.stand?'ward':'ash'))this.shake(this.stake*weight*(assisted?1.25:this.b.terms.idle)+(name===HALL?assisted?16:9:0));else this.steady(this.stake*weight*.4)
   this.last=winner;this.window=2.8
   this.b.emit('chime',this.b.player,winner===this.b.m.side?.8:.32)
 }
 private given=0;private fellHere=false
 /** What the player's last fall cost, for the screen he is looking at. */
 toll={ground:false,credit:false,heart:false}
 /** The player fell. Ground is lost, and the order must be earned again. */
 fell(to:Side){
   const b=this.b,terms=b.terms
   this.toll={ground:false,credit:false,heart:false}
   if(!this.order||this.fallAt>=0||this.result)return
   this.fellHere=true
   if(terms.loss)this.participation=0
   const n=Math.min(terms.loss,.4-this.given)
   if(n>0&&!this.order.route&&this.order.task!=='hunt'&&this.order.task!=='ram'){this.given+=n;this.bonus(to,n);this.toll.ground=true}
   if(!terms.strict)return
   // In Last Stand the host takes heart at the sight of it.
   if(this.stand){const before=this.resolve;this.steady(this.stake*HEART);this.toll.heart=this.resolve>before;return}
   if(b.deaths%2)return
   if(this.tally&&this.raids>0){this.raids--;this.toll.credit=true}
   const last=this.solo?this.ledger.filter(e=>e.winner===b.m.side&&e.assisted).at(-1):null
   if(last){last.assisted=false;this.toll.credit=true}
 }
 bonus(side:Side,amount:number){
   if(this.b.scene)return
   if(side==='ward')this.ward+=amount;else this.ash+=amount
 }
 interactable(){
   const b=this.b,p=b.player,o=this.order
   return o&&!this.used&&o.task!=='ladder'&&o.task!=='ride'&&o.task!=='escort'&&o.task!=='counter'&&o.task!=='hunt'&&o.task!=='ram'&&!o.route&&dist(p,o)<3.5&&Math.abs(p.y-b.field.height(o.x,o.z))<2
 }
 interact(dt:number){
   if(!this.interactable())return
   this.use+=dt*(1+this.b.traits.hand)/(this.order.task==='horn'?1.75:1.4)
   if(this.use<1)return
   this.use=0;this.used=true
   const b=this.b,p=b.player,o=this.order
   this.fieldFx=b.time
   if(o.task==='colours'){
     this.carried=true;this.scroll=at(o.x,o.z)
     const dest=b.ward?at(3,-20):at(13,9.5)
     o.x=dest.x;o.z=dest.z
     b.emit('chime',p,.9);b.earn(10,'Standard bearer')
     b.rallyAvailable=false
     b.message(b.ward?'Carry the colours to Stream Court':'Get the colours out through the breach',2.5)
     for(const u of b.units)u.decision=0
     return
   }
   b.glory.reap()
   this.bonus(p.side,.22);b.earn(24,'Field action');b.emit('chime',p,.8)
   if(o.task==='dig'){this.bonus(p.side,.2);b.emit(b.ward?'splash':'fire',p,.8)}
   if(o.task==='horn'&&this.hornAt<0){
     if(b.ward){
       this.hornPrepared=true
       if(this.elapsedOrder>=8.46)this.sound()
       else b.message('Horn ready  ·  Move to the gate',2.4)
     }
     else{this.hornDenied=true;this.bonus('ash',.21);b.message('Signal delayed  ·  fewer riders',2.6)}
   }
   if(o.task==='gate'&&!b.field.open){this.gateHP=cap(this.gateHP+(b.ward?27:-32),0,100);b.emit('gate',p,1)}
   if(o.task==='cache'){
     b.emit(b.ward?'splash':'fire',p,.9)
     for(const v of b.units)if(v.alive&&v.side!==p.side&&Math.abs(v.y-p.y)<2.6&&sq(v,o)<35){
       v.stun=.67
       if(!b.ward)b.hit(v,p,28*b.sign.fire,5)
     }
   }
   if(o.task==='rescue'&&b.ward){
     this.treated++;b.emit('heal',{...o,y:p.y},.7)
     const v=b.create('warden',o.x,o.z,'line',1)
     v.buff=7;v.shield=2.2
   }
   if(o.task==='rally'){
     for(let j=0;j<4;j++){
       const a=b.field.nearest(o.x+Math.cos(j*1.57)*3,o.z+Math.sin(j*1.57)*3,p.y)
       const soldier=b.create(b.ward?'warden':'raider',a.x,a.z,'reserve',j)
       soldier.buff=7
     }
   }
   b.heal(p,42)
   for(const u of b.units)if(u.alive&&u.side===p.side&&sq(u,p)<64){b.heal(u,22);u.buff=5}
 }
 objective():Objective{
   const b=this.b,def=b.ward,p=b.player,o=this.order
   // A summary names a position only. A fighter's AI target can be -1
   // (no opponent), which is never a valid objective marker.
   if(this.result)return {x:p.x,z:p.z,label:this.result.title,hint:this.result.detail,tag:'Orders',status:this.score+' / '+this.ledger.length,progress:1}
   if(this.fallAt>=0)return {x:p.x,z:p.z,label:this.stand?'The host is broken':b.m.length==='slice'?'Rohan breaks':'The Hornburg falls',hint:this.stand?'Their fury is spent. They are running for the hills.':'Their will is spent. The host pours in.',tag:'Orders',status:this.score+' / '+this.ledger.length,progress:1}
   if(this.phase==='rain')return {x:LADDERS[1],z:def?1:9,label:def?'Take your post':'Form the assault line',hint:def?'Look over the wall. Watch the torch line.':'Move up with the lanterns. Wait for the signal.',tag:'East ladder',status:'First watch',progress:this.elapsed/this.rainTime}
   if(this.runnerLive){
     const u=this.courier!
     if(this.ignition>=0)return {x:this.held?-12:FUSE.x,z:this.held?1:blastPost(def).z,label:this.held?'Turn to the gate':'Clear the spillway',hint:this.held?'The wall stands. Hold the west watch.':fallingSpan(p)?'Leave the cracked span. Run along the wall!':clearOfBlast(p)?'You’re clear. Hold for the blast.':'Back away from the red marker. Get 8 m clear!',tag:this.held?'West watch':def?'Stream court':'Regroup here',status:Math.ceil(this.timeToBlast)+' s',progress:cap(1-this.timeToBlast/(this.held?4:this.intercept?this.short?13:24:4.75))}
     return {x:u.x,z:u.z,label:def?'Stop the lantern':'Escort the lantern',hint:def?(b.aiming?'Focus with RMB. Shoot the lantern bearer.':'Press R for a bow. Shoot the lantern bearer.'):dist(b.player,u)<4?'Face attackers. Hold K or RMB to shield the courier.':'Get within 4 m of the courier to block attacks.',tag:'Courier',target:u.id,status:Math.ceil(u.hp)+' HP',progress:cap(1-dist(u,FUSE)/65)}
   }
   if(!o)return {...FUSE,label:'Watch the arch',hint:'The fire courier is coming.',tag:'Spillway',progress:0,status:''}
   if(o.route&&this.carrier){
     const protect=o.route.side===b.m.side
     return {x:this.carrier.x,z:this.carrier.z,label:def?o.ward:o.ash,
       hint:protect?'Keep enemies off our bearer until the banner reaches '+o.place+'.':'Attack the banner bearer before the column reaches '+o.place+'.',
       tag:protect?'Protect':'Intercept',target:this.carrier.id,status:Math.ceil(this.carrier.hp)+' HP',progress:cap(this.current)}
   }
   if(o.task==='hunt'&&this.quarry){
     const u=this.quarry,mine=u.side===b.m.side,left=Math.max(0,Math.ceil(o.seconds-this.elapsedOrder)),them=she(b.nameOf(u))
     // Far off, he is a place to go to. Close by, he is a man to look at.
     return {x:u.x,z:u.z,label:def?o.ward:o.ash,target:dist(p,u)<16&&Math.abs(p.y-u.y)<4?u.id:undefined,tag:mine?'Protect':'Hunt',progress:cap(this.current),status:left+' s',
       hint:mine?'Hold them off. If '+(them?'she':'he')+' falls, '+(them?'she':'he')+' is gone for the night.':'Fell '+(them?'her':'him')+' before time runs out and '+(them?'she':'he')+' is gone for the night.'}
   }
   if(o.task==='ram'){
     const j=this.job
     return this.byArch({...j.target(),label:j.steps[j.step],hint:j.hint(),tag:j.step?'The ram':'Lock-up',status:Math.floor(j.left/60)+':'+String(j.left%60).padStart(2,'0'),progress:cap(this.current)})
   }
   let target:Pt=o
   let act=def?o.ward:o.ash
   let hint=def?'Keep enemies away from the banner.':'Fight inside the banner ring to take ground.'
   if(o.task==='ladder'){
     const ladder=b.field.ladders[o.lane]
     const fieldSide=p.z>=3&&p.y<4.5
     const holding=!p.link&&p.y>5.35&&sq(p,o)<=44
     if(!def&&fieldSide&&!p.link)target=ladder.foot
     if(def){
       hint=!holding?(b.rallyAvailable?'Press F to regroup or follow the route to the hooks.':'Follow the marker to the threatened landing.'):
         ladder.locked?'Hold E at the hooks. Push the ladder for 34 renown.':'Hold the landing for renown. Watch both flanks.'
     }else if(p.link){
       hint=p.link.dir===1?'Face the guards. Block as your boots land.':'Move clear when you reach the field.'
     }else if(holding){
       act='Hold the parapet'
       hint='Stay by the marked hooks. Block, then strike back.'
     }else{
       hint=!fieldSide?'Follow the route to the marked hooks.':ladder.locked?(ladder.playerAscent===ladder.raised?'Hold E to climb. Take the landing.':'Hold E at the foot to climb and earn 30 renown.'):ladder.cooldown>0?'The ladder fell. Defend the crew or try the next one.':'Get to the marked ladder. Hold E to help raise it.'
     }
   }else if(o.task==='colours'){
     if(this.carried){act=def?'Carry the colours home':'Escape with the colours'
       hint=def?'Sprint to the company in Stream Court.':'Sprint out through the broken wall.'}
     else hint='Hold E to lift the banner. Carry it to your company.'
   }else if(o.task==='escort'){
     hint=(def?'Protect the moving guards.':'Intercept the retreating guards.')+'  '+this.saved+' safe · '+this.lost+' lost'
   }else if(o.task==='dig'){
     hint=this.used?def?'Keep them off the chain until it is up.':'Hold the chain until it is lit.':def?'Hold E at the arch. Dig it out and the wall stands.':'Hold E at the arch. Hold it and the wall still falls.'
   }else if(o.task==='counter'){
     hint=def?'Fight alongside the captains on the span.':'Stop the counterattack on the span.'
   }else if(o.task==='gate'&&b.field.open){
     act=def?'Seal the gate road':'Force the high road'
     hint=this.used?'Hold the gate road.':'Hold E to '+this.verb().toLowerCase()+'.'
   }else if(o.task==='horn'&&this.used){
     hint=def?'The horn is ready. Face the gate.':'Their reserve signal is in the tower. Pull back to the gate.'
     target=at(-27,-4)
     act=def?'Form up at the gate':'Block the sortie'
   }else if(o.task==='ride')hint=def?'M to mount or dismount. Break through to the standard.':'Stop the mounted column. Guard the standard.'
   else if(!this.used)hint='Hold E at the marker to '+this.verb().toLowerCase()+'.'
   else hint='Order carried out. Keep control of this ground.'
   return this.byArch({...target,label:act,hint,tag:o.task==='horn'&&this.used?'Inner gate':this.carried?def?'Stream court':'Outer camp':o.place,status:(this.index+1)+' / '+this.list.length,progress:cap(this.current)})
 }
 /** While the gate is shut, the way through is the passage beside it. */
 private byArch(o:Objective):Objective{
   const p=this.b.player,entering=p.z>2.75&&o.z< -2.45,leaving=p.z< -2.6&&o.z>2.45
   if(this.b.field.open||p.x>= -13||p.y<=1.2||o.x>= -19||!entering&&!leaving)return o
   return {...o,...at(SIDE_ARCH,entering?2.22:-2.31),tag:'Side passage',
     hint:entering?'Use the lit passage to the left of the gate.':'Use the lit passage to the right of the gate.'}
 }
 verb(){
   const o=this.order,b=this.b
   if(!o)return ''
   if(o.task==='colours')return 'Lift the colours'
   if(o.task==='dig')return b.ward?'Haul up the charge':'Set the charge'
   if(o.task==='gate'&&!b.field.open)return b.ward?'Brace the gate':'Strike the chains'
   if(o.task==='horn'||o.task==='cache'||o.task==='rescue'||o.task==='rally')return b.ward?o.ward:o.ash
   return b.ward?'Reinforce the standard':this.ash>this.ward+.07?'Secure the tusk banner':'Plant the tusk banner'
 }
 spent=false
 /** spent: the player has no lives left, whatever the field says. */
 finish(spent=false){
   if(this.result)return
   this.spent=spent
   const b=this.b, l=this.ledger, slice=b.m.length==='slice'
   const weighted=l.reduce((sum,v)=>sum+(this.counts(v)?1:0)*(v.winner==='ash'?1:-1)*(v.phase==='dawn'?2:1),0)
   const fated=b.m.mode==='chronicle'&&!slice
   let winner:Side=fated?'ward':weighted>0?'ash':'ward'
   const tactical=fated&&(!b.ward||this.raidTarget>0)
   const raids=this.raids,target=this.raidTarget
   if(spent){
     this.result={winner:b.ward?'ash':'ward',win:false,title:'Your last life is spent',
       detail:'You took three lives into the night and fell three times. The others fight on without you.',duration:b.fought,score:this.score}
     b.glory.settle();b.emit('horn',b.player,1.2)
     return
   }
   if(this.conquest){
     const win=this.resolve<=0,left=Math.ceil(this.resolve)
     this.result={winner:win?'ash':'ward',win,
       title:win?slice?'The wall is yours':'The Hornburg falls':slice?'Rohan holds the breach':'Dawn breaks the host',
       detail:win?slice?'Rohan’s will broke at the outer works. The road to the keep lies open.':(this.tookHall?'The last door is down':'The line broke in the open field')+' and Rohan’s will is spent. Isengard holds the Deep.':
         'Rohan held on with '+left+'% of its resolve. Win more orders, raid more stores and fell its captains to break it sooner.',
       duration:b.fought,score:this.score}
     b.glory.gain(win?160:60);b.glory.settle();b.emit('horn',b.player,1.2)
     return
   }
   if(this.stand){
     const win=this.resolve<=0,left=Math.ceil(this.resolve)
     this.result={winner:win?'ward':'ash',win,
       title:win?'The host is broken':this.breached?'The Hornburg falls':slice?'The outer works are lost':'Saved by the riders',
       detail:win?'Their fury is spent and they run for the hills. The garrison held Helm’s Deep alone.':
         this.breached?'The last door gave way with '+left+'% of their fury left. Hold the gate and the high court to keep it strong.':
         slice?'The host pressed on with '+left+'% of its fury left.':
         'The door held, but '+left+'% of their fury was left when the sun rose. Break it before dawn ends to win outright.',
       duration:b.fought,score:this.score}
     b.glory.gain(win?160:60);b.glory.settle();b.emit('horn',b.player,1.2)
     return
   }
   if(tactical&&target===0){
     this.result={winner,win:false,preview:true,title:'Dawn deployment complete',
       detail:'Rohan holds the ford. To earn a raid victory, deploy before the dawn relief arrives.',duration:b.fought,score:this.score}
     b.emit('horn',b.player,1.2)
     return
   }
   // What If on Warlord asks for both: the field, and a hand in taking it.
   const shared=!fated&&target>0
   const win=tactical?target>0&&raids>=target:winner===b.m.side&&(!shared||raids>=target)
   const title=tactical?b.ward?(win?'Helm’s Deep stands':'Saved by the dawn'):(win?'Raiders’ victory':'The host scatters'):shared&&!win&&winner===b.m.side?'Won without you':win?(slice?'Sector secured':b.ward?'Helm’s Deep stands':'Helm’s Deep falls'):(slice?'Sector lost':b.ward?'The Hornburg falls':'The ford holds')
   const detail=tactical?(b.ward?win?'The garrison held because you stood with it. ':'The riders saved the fortress, but the garrison needed more from you. ':'Rohan holds Helm’s Deep. ')+'You helped secure '+raids+' orders before daylight. You needed '+target+'.':slice?'The fight for the outer works is over. '+army(winner)+' won the sector.'+(this.solo?' Only the orders you helped with counted for you.':''):army(winner)+' controls the field at first light.'+(shared?' You helped secure '+raids+' orders before daylight. You needed '+target+'.':'')
   this.result={winner,win,title,detail,duration:b.fought,score:this.score}
   b.glory.gain(win?160:60);b.glory.settle()
   b.emit('horn',b.player,1.2)
 }
}

