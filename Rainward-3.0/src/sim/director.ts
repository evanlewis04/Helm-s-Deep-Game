import {army,at,cap,dist,hero,kits,mix,phases,soldier,sq,STEP,type Fighter,type Match,type Objective,type Outcome,type Phase,type Pt,type Role,type Side} from './core'
import {champions} from './ascent'
import {FORD,FUSE,blastPost,GATE,HALL,KEEP,LADDERS,SIDE_ARCH,BLAST_RADIUS,fallingSpan,clearOfBlast} from './field'
import {road,upper} from './roads'
import type {Battle} from './battle'

type Task='ladder'|'gate'|'post'|'rescue'|'cache'|'ride'|'horn'|'rally'|'colours'|'counter'|'escort'|'convoy'
export interface Order extends Pt {task:Task;ward:string;ash:string;place:string;seconds:number;lane:number;route?:{to:Pt;side:Side}}
export interface RecordEntry {phase:Phase; time:number; name:string; winner:Side; present:number; assisted:boolean}
export const titles:Record<Phase,string>={
 rain:'A hush of steel',wall:'The Deeping Wall',fuse:'The lantern run',breach:'The broken wall',
 retreat:'To the Hornburg',sortie:'Open the gates',dawn:'First light'
}
export const zones=['East spur','East ladder','Culvert watch','West watch','Flanking ladder']
export const phaseOrder=(length:Match['length'])=>length==='slice'?phases.slice(0,4):[...phases]

function orders(phase:Phase,m:Match,intact:boolean):Order[]{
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
   if(m.mode==='conquest')add('post',at(-27,-22),HALL,'Hold the last door','Break the last door',40)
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
 return o
}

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
 get stands(){return this.conquest&&this.phase!=='rain'&&this.fallAt<0&&!this.result&&this.resolve>0&&this.resolve<=this.spine+.01}
 /** The host is at the last door. */
 get storming(){return this.conquest&&this.order?.place===HALL}
 get tookHall(){return this.ledger.some(e=>e.name===HALL&&e.winner==='ash')}
 /** On Warlord the Hornburg braces itself against a champion who has learned a lot. */
 private get grit(){
   if(this.b.m.challenge!=='warlord')return 1
   return 1-.022*Math.max(0,...champions.filter(c=>kits[c].side===this.b.m.side).map(c=>this.b.book[c]?.perks.length??0))
 }
 shake(n:number){
   if(!this.conquest||this.fallAt>=0||this.result)return
   const now=Math.max(Math.min(this.resolve,this.spine),this.resolve-n*this.b.terms.sway*this.grit)
   if(now<this.resolve){this.shaken=this.resolve-now;this.shakenAt=this.b.time;this.resolve=now}
   if(this.resolve>0)return
   const b=this.b,slice=b.m.length==='slice'
   this.fallAt=b.time+5
   b.say('Grâsh',slice?'They are running! The outer works are ours!':this.tookHall?'The last door is down! The Hornburg is ours!':'Their line is broken! The Hornburg is ours!',5)
   b.message(slice?'Rohan breaks':'The Hornburg falls',4.4,'chapter')
   b.emit('horn',b.player,1.1);b.emit('gate',{...KEEP,y:9},1.4)
   for(const u of b.units)if(u.side==='ash'&&u.alive)u.buff=Math.max(u.buff,6)
 }
 private steady(n:number){if(this.conquest&&this.fallAt<0)this.resolve=Math.min(100,this.resolve+n)}
 /** A long Chronicle has a fixed ending, so the player's own result depends on
  * the pre-dawn orders they personally helped to win. Both armies need 45%. */
 get tally(){return this.b.m.mode==='chronicle'&&this.b.m.length!=='slice'&&this.raidTarget>0}
 get raid(){return this.tally&&!this.b.ward}
 private voiceIndex=0
 constructor(public b:Battle){}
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
 get score(){return this.ledger.filter(x=>x.winner===this.b.m.side).length}
 start(p:Phase,manual=false){
   const b=this.b,field=b.field
   if(!manual&&this.visited.includes(p))return
   if(!this.visited.length&&b.m.mode==='chronicle'&&b.m.length!=='slice'){
     // A direct deployment scores only the orders actually available to play.
     const route=phases.slice(phases.indexOf(p),phases.indexOf('dawn'))
     const count=route.reduce((n,key)=>n+orders(key,b.m,false).length+Number(key==='fuse'),0)
     this.raidTarget=Math.ceil(count*.45)
   }
   if(!this.visited.length&&this.conquest){
     const last=b.m.length==='slice'?'breach':'dawn'
     const route=phases.slice(phases.indexOf(p),phases.indexOf(last)+1)
     this.stake=100/Math.max(1,route.reduce((n,key)=>n+orders(key,b.m,false).length+Number(key==='fuse'),0))
   }
   this.phase=p;this.elapsed=0;this.visited.push(p);this.index=0;this.startTime=b.time;this.voiceIndex=0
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
   this.list=orders(p,b.m,this.held)
   this.begin()
   if(p==='rain'){b.ward?b.say('Captain Ione','Hold the Deeping Wall. Count the ladders, not the torches.',5):b.say('Grâsh','Close ranks. When the arrow falls, take your ladders to the wall.',5)}
   if(p==='wall'){
     b.ward?b.say('Caelan','An arrow! Shields to the teeth. They’re moving.',4):b.say('Grâsh','Push on! Climb before the hooks come loose!',4)
     b.emit('start',b.player,1)
   }
   if(p==='fuse'){
     this.launchTime=-1;this.ignition=-1
     b.say('Lookout',this.order?'Pitch pots on the wall! Clear them.':'A lantern under a red pennant. They’re coming for the sluice!',4)
   }
   if(p==='breach'){
     if(!this.held)this.blast()
     else b.say('Caelan','The sluice held. Turn every spear towards the gate!',5)
   }
   if(p==='retreat'){
     b.startRetreat()
     b.say(b.ward?'Durn':'Grâsh',b.ward?'The Hornburg guard is falling back. Get them to the high court.':'Take the road. No one reaches the high court.',5)
   }
   if(p==='sortie'){
     b.say('Caelan','The storm is lifting. How many saddles can we fill?',2.9)
     if(!manual)b.offerRegroup()
   }
   if(p==='dawn'){
     this.hornAt=Math.max(0,this.hornAt);this.barred=false;field.open=true;field.rebuild()
     b.reinforce();this.reinforced=true;b.emit('horn',{x:-16,z:83,y:14},.92)
     b.say('Ysra','The ridge is clear! Hildred, bring the Rohirrim down to the ford.',4.5)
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
   if(o?.route){
     this.carrier=b.standardBearer(o,o.route.side)
     this.convoyLength=Math.max(1,dist(o,o.route.to));this.convoyAt=b.time
     b.say(o.route.side==='ward'?'Hornburg guard':'Grâsh',o.route.side===b.m.side?'Keep our banner moving. Close ranks around the pole.':'The banner is moving. Cut off the bearer!',3.9)
   }
   if(o&&this.phase==='retreat'&&b.m.length==='full')b.flankingWave(o)
   if(o?.task==='colours'&&!this.fallen){
     this.fallen=true
     const flag=b.fallOfIone()
     o.x=flag.x;o.z=flag.z
   }
   if(o?.task==='counter'&&!this.countered){
     this.countered=true;b.counterAttack();b.offerRegroup()
     b.say(b.ward?'Caelan':'Grâsh',b.ward?'Out by the side arch! Durn, clear the bridge with me.':'A sortie from the side arch. Pin them against the gate!',4.6)
   }
   if(this.phase==='retreat'&&o?.place==='Keep approach'){
     this.barred=true
     if(b.field.open)this.closeGrate()
     b.emit('gate',{...GATE,y:9},1.3)
     b.say('Durn','Drop the second grate! Use the narrow arch on the east.',4.5)
     b.offerRegroup()
   }
   if(this.conquest&&(o?.task==='horn'||o?.place==='Keep approach'))b.pressCourt(o)
   if(this.conquest&&o?.place===HALL){
     b.stormHall()
     b.say('Grâsh','The last door! Everyone through the gate. Take their hall!',4.6)
   }
   if(this.order?.task==='ladder'){
     const l=this.b.field.ladders[this.order.lane]; l.cooldown=Math.min(1,l.cooldown)
   }
 }
 private closeGrate(){
   const {field,units}=this.b
   field.open=false;field.rebuild()
   for(const u of units)if(u.x< -24.57&&u.x> -32&&u.z>-1.02&&u.z<2.95)field.restoreFooting(u)
 }
 private blast(){
   const b=this.b
   this.blownAt=b.time;b.crowd.openBreach()
   for(const u of b.units)if(u.look==='troll'&&u.alive)b.emit('roar',u,1.3)
   b.emit('blast',{x:13,y:3,z:1},1)
   b.say('Durn','Water through the arch! Form up under the broken stones.',5)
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
   b.say('Durn',this.hornDenied?'They have the court. Give the signal from the tower!':'Unbar the oak! Let them hear what bronze remembers.',5)
   b.sortie()
 }
 private event(id:string,at:number,name:string,words:string,dur=4){
   if(this.elapsed>=at&&this.elapsed-at<STEP&&!this.b.eventLog.has(id)){
     this.b.eventLog.add(id);this.b.say(name,words,dur)
   }
 }
 private story(dt:number){
   const b=this.b
   if(this.phase==='rain'){
     this.event('reinforcements',this.short?5.12:9.2,b.ward?'Hornburg guard':'Grâsh',b.ward?'Second company, up the east stair. Take the gaps.':'Their second line is on the wall. Bring the hooks forward.',this.short?3.49:4.5)
     if(this.elapsed>this.rainTime-1.15&&!this.firstArrow){
       this.firstArrow=true
       b.looseArrow()
     }
     if(this.elapsed>=this.rainTime)this.start('wall')
     return
   }
   if(this.phase==='wall'){
     this.event('tally',12,'Liswen','Two hooks on the east stair. Watch your left!')
     this.event('answer',17,'Durn','I can hear their pikes scraping along the stone.')
     this.event('gatewarn',39,'Ione','Watch the bridge. That ram has a long reach.')
   }
   if(this.phase==='breach'&&b.m.mode!=='free'&&!this.fallen&&this.elapsed>10){
     this.event('colours',10,'Ione','I’ll hold the arch. Take the wounded up the steps!',4)
   }
   if(this.phase==='retreat'){
     this.event('guard',10,'Caelan','Keep the road open until the last shield is through.')
     if(this.elapsed>1)this.dawn=Math.max(this.dawn,.21*cap((this.index+this.elapsedOrder/(this.order?.seconds||20))/this.list.length))
   }
   if(this.phase==='sortie'){
     if(this.hornAt<0){
       this.event('horse',3,'Durn','Six in the yard. More along the west ridge.',2.75)
       this.event('reply',5.85,'Caelan','Wake the valley. I’ll take the road.',2.6)
     }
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
     b.say('Ione',this.held?'Lantern out. The wall will stand!':'Lantern out, but the second fuse is buried! Back from the sluice!',5)
     this.ignition=b.time+(this.held?4:this.short?13:24);b.offerRegroup()
   }else if(dist(u,FUSE)<1.7){
     this.mark('ash','Lantern delivered')
     if(!b.ward)b.earn(34,'Lantern delivered')
     this.ignition=b.time+4.75;b.offerRegroup()
     b.say('Grâsh','The flame is in. Clear the stones!',3.5)
     b.emit('fire',u,1)
   }
 }
 private gate(dt:number){
   const b=this.b
   if(b.field.open||this.barred||this.phase==='rain')return
   let block=0,push=0
   for(const u of b.units)if(u.alive&&sq(u,GATE)<30&&u.y>6){
     if(u.side==='ward')block+=u.player?3:1;else push+=u.player?3:1
   }
   this.ram+=dt*cap((push-block*.75)*.12,0,1)*(this.short?.12:.041)
   if(this.ram>=1){this.ram=0;this.lastRam=b.time;this.gateHP-=10;b.emit('gate',{...GATE,y:9},.8)}
   if(this.gateHP<=0){
     this.gateHP=0;this.gateBroken=true;b.field.open=true;b.field.rebuild()
     b.say('Lookout','The gate chains have snapped! Fight for the high court.',4.5)
     b.emit('gate',{...GATE,y:9},1.45)
   }
 }
 update(dt:number){
   if(this.result)return
   if(this.fallAt>=0){
     // Nobody fights on for a lost keep, and no new order is given.
     const p=this.b.player;p.shield=Math.max(p.shield,.2)
     for(const u of this.b.units)if(u.side==='ward')u.cd=Math.max(u.cd,.5)
     if(this.b.time>=this.fallAt)this.finish()
     return
   }
   this.elapsed+=dt;this.elapsedOrder+=dt;this.window=Math.max(0,this.window-dt)
   this.story(dt);this.gate(dt)
   if(this.phase==='rain')return
   if(this.phase==='fuse'&&!this.order){this.fuse(dt);return}
   const b=this.b,o=this.order
   if(!o)return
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
       if(this.phase==='wall'&&side==='ash'&&safe)this.gateHP=Math.max(0,this.gateHP-18)
       this.index++;this.begin()
       if(this.order&&dist(p,this.order)>18)b.offerRegroup()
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
   const storm=this.storming,horn=this.conquest&&o.task==='horn',court=horn||this.conquest&&o.place==='Keep approach',wide=storm||horn
   let w=0,a=0
   const x=o.x,z=o.z,y=b.field.height(x,z)
   const isL=o.task==='ladder'
   for(const u of b.units){
     if(!u.alive||u.link||Math.abs(u.y-y)>2.65||sq(u,o)>(wide?100:44))continue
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
     this.index++
     this.begin()
     if(!this.order&&this.phase!=='fuse'){
       if(b.m.length==='slice'&&this.phase==='breach'||this.phase==='dawn')this.finish()
       else this.start(phases[phases.indexOf(this.phase)+1])
     }else if(this.order&&(dist(p,this.order)>25||Math.abs(p.y-b.field.height(this.order.x,this.order.z))>4))b.offerRegroup()
   }
 }
 mark(winner:Side,name:string){
   const assisted=this.used||this.participation>=1.5
   this.ledger.push({time:this.b.time,phase:this.phase,name,winner,present:this.participation,assisted})
   if(this.tally&&this.phase!=='dawn'&&winner===this.b.m.side&&assisted)this.raids++
   const won=winner===this.b.m.side,glory=this.b.glory
   if(won){glory.gain(assisted?22:6);glory.tally('order')}else glory.lapse('order')
   if(winner==='ash')this.shake(this.stake*(assisted?1.25:.7)+(name===HALL?assisted?16:9:0));else this.steady(this.stake*.4)
   this.last=winner;this.window=2.8
   this.b.emit('chime',this.b.player,winner===this.b.m.side?.8:.32)
 }
 bonus(side:Side,amount:number){
   if(side==='ward')this.ward+=amount;else this.ash+=amount
 }
 interactable(){
   const b=this.b,p=b.player,o=this.order
   return o&&!this.used&&o.task!=='ladder'&&o.task!=='ride'&&o.task!=='escort'&&o.task!=='counter'&&!o.route&&dist(p,o)<3.5&&Math.abs(p.y-b.field.height(o.x,o.z))<2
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
   if(b.traits.band)b.glory.follow(b.traits.band,p.role==='rusk'?'goblin':undefined)
   this.bonus(p.side,.22);b.earn(24,'Field action');b.emit('chime',p,.8)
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
   if(this.fallAt>=0)return {x:p.x,z:p.z,label:b.m.length==='slice'?'Rohan breaks':'The Hornburg falls',hint:'Their will is spent. The host pours in.',tag:'Orders',status:this.score+' / '+this.ledger.length,progress:1}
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
   }else if(o.task==='counter'){
     hint=def?'Fight alongside Caelan and Durn on the span.':'Stop the counterattack on the span.'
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
   const entering=p.z>2.75&&target.z< -2.45
   const leaving=p.z< -2.6&&target.z>2.45
   const arch=!b.field.open&&p.x< -13&&p.y>1.2&&target.x< -19&&(entering||leaving)
   if(arch){
     target=at(SIDE_ARCH,entering?2.22:-2.31)
     hint=entering?'Use the lit passage to the left of the gate.':'Use the lit passage to the right of the gate.'
   }
   return {...target,label:act,hint,tag:arch?'Side passage':o.task==='horn'&&this.used?'Inner gate':this.carried?def?'Stream court':'Outer camp':o.place,status:(this.index+1)+' / '+this.list.length,progress:cap(this.current)}
 }
 verb(){
   const o=this.order,b=this.b
   if(!o)return ''
   if(o.task==='colours')return 'Lift the colours'
   if(o.task==='gate'&&!b.field.open)return b.ward?'Brace the gate':'Strike the chains'
   if(o.task==='horn'||o.task==='cache'||o.task==='rescue'||o.task==='rally')return b.ward?o.ward:o.ash
   return b.ward?'Reinforce the standard':this.ash>this.ward+.07?'Secure the tusk banner':'Plant the tusk banner'
 }
 finish(){
   if(this.result)return
   const b=this.b, l=this.ledger, slice=b.m.length==='slice'
   const weighted=l.reduce((sum,v)=>sum+(v.winner==='ash'?1:-1)*(v.phase==='dawn'?2:1),0)
   const fated=b.m.mode==='chronicle'&&!slice
   let winner:Side=fated?'ward':weighted>0?'ash':'ward'
   const tactical=fated&&(!b.ward||this.raidTarget>0)
   const raids=this.raids,target=this.raidTarget
   if(this.conquest){
     const win=this.resolve<=0,left=Math.ceil(this.resolve)
     this.result={winner:win?'ash':'ward',win,
       title:win?slice?'The wall is yours':'The Hornburg falls':slice?'Rohan holds the breach':'Dawn breaks the host',
       detail:win?slice?'Rohan’s will broke at the outer works. The road to the keep lies open.':(this.tookHall?'The last door is down':'The line broke in the open field')+' and Rohan’s will is spent. Isengard holds the Deep.':
         'Rohan held on with '+left+'% of its resolve. Win more orders, raid more stores and fell its captains to break it sooner.',
       duration:b.time,score:this.score}
     b.glory.gain(win?160:60);b.glory.settle();b.emit('horn',b.player,1.2)
     return
   }
   if(tactical&&target===0){
     this.result={winner,win:false,preview:true,title:'Dawn deployment complete',
       detail:'Rohan holds the ford. To earn a raid victory, deploy before the dawn relief arrives.',duration:b.time,score:this.score}
     b.emit('horn',b.player,1.2)
     return
   }
   const win=tactical?target>0&&raids>=target:winner===b.m.side
   const title=tactical?b.ward?(win?'Helm’s Deep stands':'Saved by the dawn'):(win?'Raiders’ victory':'The host scatters'):win?(slice?'Sector secured':b.ward?'Helm’s Deep stands':'Helm’s Deep falls'):(slice?'Sector lost':b.ward?'The Hornburg falls':'The ford holds')
   const detail=tactical?(b.ward?win?'The garrison held because you stood with it. ':'The riders saved the fortress, but the garrison needed more from you. ':'Rohan holds Helm’s Deep. ')+'You helped secure '+raids+' orders before daylight. You needed '+target+'.':slice?'The fight for the outer works is over. '+army(winner)+' won the sector.':army(winner)+' controls the field at first light.'
   this.result={winner,win,title,detail,duration:b.time,score:this.score}
   b.glory.gain(win?160:60);b.glory.settle()
   b.emit('horn',b.player,1.2)
 }
}

