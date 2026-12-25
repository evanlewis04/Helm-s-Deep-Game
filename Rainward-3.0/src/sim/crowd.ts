import {at,cap,dist,face,mix,ranged,sq,turn,type Fighter,type Pt} from './core'
import {ramYaw} from './job'
import {WINCH} from './postern'
import {onRoad,road,upper,roadX,roadScale} from './roads'
import {Field,FUSE,GATE,HALL,KEEP,LADDERS,RAMP} from './field'
import {animateAttack,startAttack} from './combat'
import {strideDelta} from './core'
import {linePosition} from './assault'
import {guardPost} from './reserves'
import {mountedContact} from './riding'
import {archer,grounded} from './muster'
import {captainMove,crushing,duellist,raise,veteran} from './stance'
import type {Battle} from './battle'

const room=(u:Pt)=>Math.floor((u.x+66)/5)+32*Math.floor((u.z+50)/5)
const nearby=[0,1,-1,31,32,33,-31,-32,-33]
// Seven files of infantry, or five mounted. Keep the ram side clear on
// the top apron. Use independent ranks: id%5 and id%10 previously packed
// whole companies onto the same few cells during a counterattack.
function file(u:Fighter){
 const n=u.mounted?5:7
 return ((u.id%n)-(n-1)*.5)*(u.mounted?1.55:1.046)
}
const rankOf=(u:Fighter)=>Math.floor(u.id/(u.mounted?5:7))
const apron=(z:number,lane:number)=>z<10.53?Math.max(-1.72,lane*.79+.86):lane
function rankPost(u:Fighter,centre:number,sign:number,depth=11){
 const row=rankOf(u)%depth
 const z=cap(centre+sign*row*(u.mounted?1.74:1.14),-23,53)
 return road(z,apron(z,file(u)))
}
export class Crowd {
 bins:Fighter[][]=Array.from({length:32*34},()=>[])
 full=0;medium=0
 /** Foes in the middle of a blow at the player. */
 pressing=0;crushing=0;private ring=0
 constructor(public b:Battle){}
 // Keep the flow graph in sync with the ladder queue. After the blast
 // the player can still climb, but the companies take the breach or road.
 route(u:Fighter,goal:Pt){
   const b=this.b
   const dz=goal.z-u.z
   // Beyond the last kerb there is no wall, gate, ladder or hole. All of
   // the ridge is traversable, including the diagonal approach. Ride the
   // direct line instead of flooding a new grid per file on each dawn order.
   if(b.phase==='dawn'&&u.z>=38&&goal.z>=38&&goal.z<=97&&goal.x>=-43&&goal.x<=47)return goal
   // The wagon sits on the west shoulder of the apron. Finish the
   // sideways manoeuvre before turning uphill past its square end.
   if(u.x< -28.87&&u.x> -32.2&&u.y>5.3&&u.z>9.1&&u.z<14.7&&goal.z<9.9){
     const around=at(-28.15,9.95)
     if(b.field.clear(u,around))return around
   }
   if(Math.abs(dz)>5.7&&onRoad(u.x,u.z,.18)&&
       (onRoad(goal.x,goal.z,1)||goal.z>=37||goal.z<3&&(b.field.open||Math.abs(goal.x+27)<4.5))){
     const z=u.z+Math.sign(dz)*Math.min(5.3,Math.abs(dz))
     if(z>4&&z<36.8){
       const current=(u.x-roadX(u.z))/roadScale(u.z)
       const target=apron(z,file(u)),lane=current+cap(target-current,-1.62,1.62)
       const q=road(z,lane)
       if(b.field.clear(u,q))return q
     }
   }
   // Get the vanguard all the way through before wheeling toward a
   // lateral objective. Otherwise files scrape the broken shoulders.
   if(b.field.broken&&u.y<.9&&u.z> -12&&u.z<14&&Math.abs(u.x-FUSE.x)<12&&
      Math.abs(dz)>4.6&&u.z*goal.z<=0){
     const z=cap(u.z+Math.sign(dz)*5.5,Math.min(u.z,goal.z),Math.max(u.z,goal.z))
     const x=FUSE.x+file(u)*.96
     if(b.field.clear(u,{x,z}))return at(x,z)
   }
   const climb=!u.mounted&&!['bearer','crew','ramguard'].includes(u.company)&&!b.field.broken&&!grounded(u)
   return b.field.next(u,goal,u.side,climb)
 }
 private blastMap?:Field
 private previewIndex=0
 // The countdown covers at least 142 ticks. Expand just two searches per
 // tick, without changing the field, decisions, ladder state, or RNG.
 prepareBlast(){
   const b=this.b
   if(this.blastMap?.open!==b.field.open||this.blastMap.parked!==b.field.parked){
     this.blastMap=new Field(true,b.field.open,b.field.parked)
     this.blastMap.front=1;this.blastMap.rebuild()
     this.previewIndex=0
   }
   const end=Math.min(b.units.length,this.previewIndex+2)
   while(this.previewIndex<end){
     const u=b.units[this.previewIndex++]
     if(u.player||!u.alive||u.link||u.flight)continue
     const goal=this.breachPost(u,at(FUSE.x,0))
     this.blastMap.next(u,goal,u.side,false)
   }
 }
 openBreach(){
   this.b.field.broken=true;this.b.field.front=1;this.b.field.rebuild(this.blastMap)
   this.blastMap=undefined
 }
 private waiting=1
 // Spread likely opening paths over the quiet watch. The first attack starts
 // every company moving together. Priming must never make a choice for the AI.
 prepareWatch(){
   const b=this.b
   if(b.phase!=='rain'||this.waiting>=b.units.length)return
   const u=b.units[this.waiting++]
   if(u.alive&&!u.link&&!u.flight)this.route(u,this.destination(u))
 }
 // Prepare the navigation cache for direct phase deployments while the
 // loading view is up. Do not run AI, move units or advance the random stream.
 primeRoutes(){
   const b=this.b
   if(b.phase==='rain')return
   for(const u of b.units){
     if(u.player||!u.alive||u.link||u.flight)continue
     this.route(u,this.destination(u))
   }
 }
 prepare(){
   for(const cell of this.bins)cell.length=0
   this.full=this.medium=this.pressing=this.crushing=this.ring=0
   // In a scene the men in the picture think as fast as those round the player do.
   const p=this.b.player,c=this.b.scene??p
   for(const u of this.b.units)if(u.alive&&u.target===0&&u.action==='swing'&&!u.landed&&u.side!==p.side){this.pressing++;if(crushing(u))this.crushing++}
   for(const u of this.b.units)if(u.alive&&u.waits>this.b.time&&u.side!==p.side&&sq(u,p)<20)this.ring++
   for(const u of this.b.units)if(u.alive){
     const close=sq(u,c)<(u.active?25*25:22*22)
     u.active=u.player||close||u.elite||!!u.link||u.crewSlot>=0||u.company==='courier'
     if(u.active)this.full++;else this.medium++
     if(!u.link&&!u.flight)this.bins[room(u)]?.push(u)
   }
 }
 separate(u:Fighter,dt:number){
   if(u.flight||u.link||u.fixed)return
   let ax=0,az=0
   const base=room(u)
   const lantern=u.company==='courier'&&!this.b.ward
   const ram=u.company==='crew'?null:this.b.d.job.shove(u)
   if(ram)this.b.field.move(u,cap(ram.x*dt*9,-.3,.3),cap(ram.z*dt*9,-.3,.3))
   for(const dd of nearby)for(const v of this.bins[base+dd]){
     if(u===v||Math.abs(v.y-u.y)>1.3)continue
     const dx=u.x-v.x,dz=u.z-v.z,q=dx*dx+dz*dz
     const vast=u.look==='troll'||v.look==='troll'
     const gap=vast?1.72:(u.mounted||v.mounted?1.61:u.player||v.player?1.37:u.side===v.side?.99:1.21)
     if(q>gap*gap||q<1e-7)continue
     const d=Math.sqrt(q),f=(gap-d)/d*(vast?u.look==='troll'?.05:1.9:lantern?.13:v.player?2.35:u.player?.19:u.company==='bearer'?.06:v.company==='bearer'?1.7:u.surge>0?.43:v.surge>0?1.28:.96)
     ax+=dx*f;az+=dz*f
   }
   const force=Math.min(.81,dt*10.3)
   if(ax||az)this.b.field.move(u,ax*force,az*force)
 }
 destination(u:Fighter):Pt{
   const b=this.b,d=b.d,o=d.order,ward=u.side==='ward',p=d.phase
   const lane=u.lane,div=u.id%10,off=(u.id%5)-2
   if(u.company==='refuge')return KEEP
   if((u.company==='sentry'||u.company==='quarry')&&u.post)return u.post
   if(u.company==='captive')return u
   if(u.company==='crew')return d.job.post(u)
   if(u.company==='ramguard')return d.job.rally(u)
   if(u.company==='picket')return d.job.slip.post(u)
   if(u.company==='creeper')return WINCH
   // The causeway fights round the ram, and goes in after it.
   if(d.job.on&&u.company==='bridge'&&(p==='wall'||p==='fuse'||p==='breach')){
     if(o?.task==='ram')return rankPost(u,ward?cap(d.job.z-7,GATE.z+.9,20):Math.max(5.1,d.job.z-6),ward?-1:1,ward?4:5)
     if(b.field.open)return at(-27+off*1.35,(ward?-15:-12)+(u.id%3)*(ward?-1.4:1.4))
   }
   // Followers keep a loose half ring behind their champion's shoulders.
   if(u.company==='band'&&d.job.slip.live&&!d.job.slip.raised)return rankPost(u,13,1,4)
   if(u.company==='band'&&b.player.alive&&!b.player.link&&!b.player.flight&&sq(u,b.player)<45*45){
     const a=b.player.yaw+Math.PI+(u.id%7-3)*.5
     return b.field.nearest(b.player.x+Math.sin(a)*2.7,b.player.z+Math.cos(a)*2.7,b.player.y)
   }
   if(u.look==='troll'&&!b.field.broken&&!b.field.open)return p==='rain'||p==='wall'||p==='fuse'||p==='breach'?at(19+(u.id%2)*4,32):road(17)
   // Skirmishers and iron stay on the grass until the wall is open.
   if(!ward&&grounded(u)&&u.company==='line'&&u.y<3&&!b.field.broken&&!b.field.open&&!d.charge)
     return at(cap(LADDERS[lane]+((u.id*7)%9-4)*1.45,-8,43),14.5+(u.id%4)*1.9)
   // The horn actually releases a mounted vanguard. Ranks behind it
   // contest the standard instead of all stopping under the gate arch.
   if(p==='sortie'&&d.charge&&ward&&u.company==='column'&&u.mounted){
     const z=cap((o?.z??10)+7,14,40)
     return road(z,file(u))
   }
   if(o?.route){
     if(d.carrier===u)return o.route.to
     if(div<8||u.company==='reserve'||u.company==='flank'){
       const x=Math.round(o.x/2)*2,z=Math.round(o.z/2)*2
       return b.field.nearest(x,z,o===d.order?b.field.height(o.x,o.z):undefined)
     }
   }
   if(u.company==='flank'&&o&&o.task!=='counter'&&o.task!=='gate'&&p!=='sortie')return o
   if(u.company==='courier')return FUSE
   if(o?.task==='horn'&&u.company==='sally'&&u.role==='tor')return KEEP
   if(o?.task==='counter'&&u.company==='sally')return road(14,-off)
   if(u.company==='ione'&&p==='breach'&&!d.fallen)return at(14.2,-6.8)
   if(o?.task==='colours'&&d.carried&&u.id%4===0)return at(Math.round(b.player.x/4)*4,Math.round(b.player.z/4)*4)
   if(u.company==='rider'&&p==='dawn')return at(-16-off*2,46+(u.id%3)*2)
   if(d.charge){
     if(!ward&&d.phase==='sortie'&&o&&o.z<3&&!b.field.open)return GATE
     if(d.siege&&o?.place===HALL)return div<8||u.company==='reserve'||u.company==='flank'?o:ward?guardPost(u):rankPost(u,5.1,1,6)
     if(!o)return at(-20,47)
     if(d.phase==='sortie'){
       if(!ward&&u.id%4===0&&o.z<12)return rankPost(u,18,1,7)
       // A moving line. Lead ranks contest the marker, reserves feed in
       // behind them. Keep the horn court open while the riders wheel.
       if(o.z<3)return ward?rankPost(u,Math.max(-17,o.z),-1,6):rankPost(u,6,1,9)
       return rankPost(u,o.z+(ward?1:-1),ward?-1:1,ward?7:10)
     }
     return at(o.x+(u.id%9-4)*1.32,o.z+(ward?-1:1)*(u.id%4)*1.56)
   }
   if(p==='sortie'&&o?.task==='horn'&&!ward&&onRoad(u.x,u.z,.45))return rankPost(u,5.24,1,14)
   if(o?.task==='counter')return rankPost(u,ward?14.3:13.7,ward?-1:1,ward?7:14)
   if(u.company==='bridge'||(!ward&&div===9)){
     if(p==='retreat'&&b.field.open&&!ward)return at(-27,-13)
     return ward?road(GATE.z+.7,-off):rankPost(u,5.1,1,5)
   }
   if(d.runnerLive){
     const r=d.courier
     if(r?.alive&&(!ward||u.company==='intercept')){
       // The assault stays on the wall. Only the escort breaks formation.
       if((b.ward?div<7:u.company==='escort')||u.company==='intercept')return at(FUSE.x-off,Math.round(r.z/6)*6+(ward?-3:2))
     }
     if(ward&&u.y<3)return at(FUSE.x-off,5)
     if(ward&&u.y>=6)return at(FUSE.x-off*2,1)
   }
   if((p==='wall'||p==='fuse'||p==='rain')&&!u.mounted){
     if(p==='wall'&&d.index===0&&u.company==='relief'&&u.id%3!==0)
       return at(37-(u.id%5)*1.2,-2.7+(u.id%2))
     if(p==='wall'&&u.surge>0&&u.surgeLane===4)
       return at(LADDERS[1]-(u.id%2?.46:-.23),.54-(u.id%3)*1.1)
     const post=o?.task==='ladder'&&div<2&&Math.abs(o.lane-lane)<2?o.lane:lane
     if(o&&o.task!=='ladder'&&o.task!=='ram'&&div<6){
       if(o.task==='gate')return GATE
       if(ward||u.y>5||b.field.ladders.some(l=>l.locked))return o
     }
     const l=b.field.ladders[post]
     if(ward){
       const column=((u.id*7)%13-6)*.85
       const rank=(u.id*3)%5
       if(u.company==='bow'||u.role==='kesh')return at(l.x-column,-3.6)
       if(rank>2)return at(l.x-column,-2.5)
       return at(l.x-column*.76,1-rank*.91)
     }
     if(u.y<3.5&&u.z>=3){
       if(l.cooldown>4){
         const other=b.field.ladders[(post+1)%4]
         if(other.locked)return other.foot
       }
       return linePosition(l,l.queue.indexOf(u.id))
     }
     if(u.y>5&&u.z<2.2){
       // Once over the top, a company near the order leaves its own ladder for it.
       if(o&&div<(b.m.saga&&sq(u,o)<441?6:3))return at(o.x+off,-2.4)
       return at(l.x+off,-2)
     }
     if(o&&o.task!=='ram')return o
     return at(l.x,-2)
   }
   if(p==='retreat'){
     if(d.barred&&!ward&&div<4&&u.z>1&&onRoad(u.x,u.z,.48))return rankPost(u,4.6,1,12)
     if(o&&o.task==='gate'&&(ward||u.z>=3&&onRoad(u.x,u.z,.48)))return ward?rankPost(u,b.field.open?4.55:-1.63,-1,5):rankPost(u,4.5,1,10)
     if(!ward&&u.z>2.9&&onRoad(u.x,u.z,.48)&&!b.field.open)return rankPost(u,5.22,1,12)
     if(div<7&&o)return o
     if(!ward)return upper(-19)
     return div<7?KEEP:guardPost(u)
   }
   // The court holds what it has while the gate is fought for.
   if(p==='breach')return this.breachPost(u,o?.task==='ram'?null:o)
   return o??at(FUSE.x,0)
 }
 private breachPost(u:Fighter,o?:Pt|null){
     const ward=u.side==='ward',div=u.id%10,off=(u.id%5)-2
     if(!ward&&u.z>=5&&onRoad(u.x,u.z)&&u.y>1)return rankPost(u,5.1,1,6)
     if(ward&&div>7)return at(FUSE.x-off*2,-9-3*(u.id%4))
     if(ward&&div===7&&u.y>6)return at(-13,-2)
     if(o&&o.z>=-6&&Math.abs(o.x-FUSE.x)<4){
       const rank=rankOf(u)%(ward?6:10)
       return at(FUSE.x+file(u),o.z+(ward?-1:1)*(rank*1.27-1.2))
     }
     if(!ward&&u.z>6)return at(FUSE.x+file(u),-2.9)
     if(o&&div<7){
       const lane=(u.id*7)%9-4
       return at(o.x+lane*1.23,o.z+(ward?-1:1)*(div%3)*1.87)
     }
     return o??at(FUSE.x,-8)
 }
 decide(u:Fighter){
   const b=this.b,field=b.field,slow=!u.active
   u.decision=(slow?.49:.135)+b.rng.next()*(slow?.21:.075)
   const ward=u.side==='ward',opening=b.d.phase==='rain'
   if(opening){
     u.intent.x=u.intent.z=0
     if(u.company==='relief'){
       const q=at(31-Math.floor((u.id%8)/2)*1.54,-3.22+(u.id%2)*1.4)
       const pos=u.z< -4.56?at(u.x,-3.86):q
       const d=dist(pos,u)
       if(d>.51){u.intent.x=(pos.x-u.x)/d*.86;u.intent.z=(pos.z-u.z)/d*.86}
     }else if(u.company==='watch'){
       const q=at(29-u.id%8*3,-2)
       if(dist(u,q)>.35){u.intent.x=Math.sign(q.x-u.x)*.6;u.intent.z=cap(q.z-u.z,-.5,.5)}
     }
     return
   }
   if(b.scene&&b.stage.direct(u))return
   const goal=this.destination(u)
   u.goal=goal
   // The first climbers fan out to attack the adjacent hook. Do not all
   // freeze on the same friendly shield at the lip of the ladder.
   if(u.surge>0&&u.surgeLane===4&&b.phase==='wall'&&dist(u,goal)>1.05&&field.clear(u,goal)){
     const d=dist(u,goal),p=b.player
     if(!p.alive||!b.ward||sq(p,u)>3.72||Math.abs(u.y-p.y)>1.5){
       u.intent.x=(goal.x-u.x)/d*1.17;u.intent.z=(goal.z-u.z)/d*1.17;u.target=-1
       return
     }
   }
   if(u.company==='rider'&&b.d.phase==='dawn'&&b.d.elapsed<2.52+(u.id%5)*.09){
     u.intent.x=u.intent.z=0;u.target=-1;u.yaw=Math.PI
     return
   }
   if(u.company==='courier'){
     u.intent.x=cap((goal.x-u.x)*.5,-1,1);u.intent.z=goal.z<u.z-.85?-1:0
     u.fixed=b.d.ignition>=0;u.target=-1
     return
   }
   if(u.company==='bearer'&&b.d.order?.route){
     const q=this.route(u,goal),d=dist(q,u)
     if(d>.12){u.intent.x=(q.x-u.x)/d;u.intent.z=(q.z-u.z)/d}
     else u.intent.x=u.intent.z=0
     u.decision=.115;u.target=-1;return
   }
   if(u.company==='crew'){
     const q=this.route(u,goal),d=dist(q,u),there=dist(u,goal)<.5
     u.target=-1;u.decision=.12
     u.intent.x=there?0:(q.x-u.x)/Math.max(d,.5);u.intent.z=there?0:(q.z-u.z)/Math.max(d,.5)
     if(there)u.yaw+=turn(u.yaw,Math.PI+ramYaw(b.d.job.z))*.5
     return
   }
   const slip=b.d.job.slip,unseen=ward&&slip.hidden
   if(u.company==='picket'&&slip.live&&!slip.raised){
     const q=this.route(u,goal),d=dist(q,u),there=dist(u,goal)<.6
     u.target=-1;u.decision=.12
     u.intent.x=there?0:(q.x-u.x)/Math.max(d,.5);u.intent.z=there?0:(q.z-u.z)/Math.max(d,.5)
     if(there)u.yaw+=turn(u.yaw,slip.look(u))*.35
     return
   }
   if(u.company==='refuge'&&dist(u,KEEP)<5){b.safe(u);return}
   if(u.mounted&&u.company==='column'&&b.phase==='sortie'&&b.d.charge&&
      u.z<goal.z-2.4&&(u.z<2||u.gallop>5.1||u.nextHoof<=b.time)){
     const q=this.route(u,goal),d=dist(u,q)
     if(d>.25){
       u.intent.x=(q.x-u.x)/d;u.intent.z=(q.z-u.z)/d
       u.target=-1;u.decision=.119
       return
     }
   }
   let nearest:Fighter|null=null
   const arch=ranged(u.role)||u.company==='bow'||u.bow||archer(u)
   const reach=arch?u.elite?34:26:u.active?6.5:5.4
   const hunter=u.company==='intercept'&&!b.ward&&b.d.runnerLive&&b.d.ignition<0
   const retreat=u.company==='refuge'
   let minScore=reach*reach
   const covers=b.d.phase==='retreat'||b.d.phase==='breach'||b.d.charge
   const running=dist(u,goal)>11&&covers
   const barred=u.side!==b.player.side&&!arch&&u.surge<=0&&u.company!=='intercept'&&!b.d.carried&&!this.turnFor(u)
   // A few may wait their turn. Anybody else gets on with the battle.
   let waiting=false
   if(barred&&b.player.alive&&sq(u,b.player)<20){
     const place=u.waits>b.time
     waiting=place||this.ring<b.terms.press+1
     if(waiting&&!place)this.ring++
   }
   // A place is kept between decisions, which come further apart than a tick.
   u.waits=waiting?b.time+.75:-10
   for(const v of b.units){
     if(v.side===u.side||!v.alive||v.company==='captive'||unseen&&v.player)continue
     const q=sq(u,v)
     if(q>reach*reach||(!arch&&Math.abs(v.y-u.y)>1.7)||retreat||running&&q>9&&!arch)continue
     if(v.link&&v.link.value<.8&&!arch)continue
     if(barred&&v.player&&!waiting)continue
     if(hunter&&v.company!=='courier'&&!v.player&&q>4.1)continue
     let rank=q
     if(v.player)rank=(u.surge>0?rank*.38:rank*1.07+.23)+(barred?5:0)
     if(v.company==='courier'||v.company==='bearer')rank*=.24
     if(v.company==='crew')rank*=.5
     if(hunter&&v.company==='courier')rank*=arch?.015:.2
     if(rank<minScore&&(arch&&q>9.92?field.sight(u,v):field.contact(u,v))){nearest=v;minScore=rank}
   }
   u.target=nearest?.id??-1
   if(nearest){
     const d=dist(u,nearest)
     const a=face(u,nearest)
     const range=arch&&d>3.15?reach:(u.mounted?2.5:u.look==='pikeman'?2.65:u.look==='troll'?2.75:u.look==='climber'||u.look==='goblin'||u.role==='tor'?1.61:1.86)+u.id%4*.06
     if(d<=range){
       u.intent.x=u.intent.z=0
       if(nearest.player&&!arch){
         if(barred){this.circle(u,nearest,d,a);return}
         if(u.cd<=0&&u.guard<=0&&duellist(u)&&!u.mounted){
           const move=captainMove(b,u),crush=move==='crush'&&!this.crushing
           if(move==='guard'){raise(u,1.05);u.cd=.35}
           else{startAttack(b,u,nearest,false,a,0,crush);if(crush)this.crushing++}
           return
         }
       }
       if(u.cd<=0&&u.guard<=0)startAttack(b,u,nearest,arch&&d>3.15,a,0,
         // An old hand among the guards puts his whole back into one in three.
         nearest.player&&veteran(u)&&!this.crushing&&b.rng.next()<.34)
       if(nearest.player&&u.action==='swing'&&!u.landed&&crushing(u))this.crushing++
       else if(u.cd>.31&&!arch&&u.look!=='troll'&&u.action==='idle'&&b.rng.next()<.22)u.guard=.02
       return
     }
     if(d<7&&field.clear(u,nearest)){
       if(d>3.1&&u.id%3===1&&this.assaulting(nearest,u.side)>4){
         // Wait in a second rank, leaving a lane for fighters already in range.
         let e=(u.id%2?1:-1)*.64
         const dx=Math.cos(a),dz=-Math.sin(a)
         // A second rank yields toward the open side, never into a rail.
         if(!field.pass(u.x+dx*e*1.8,u.z+dz*e*1.8,u.y)){
           e=-e
           if(!field.pass(u.x+dx*e*1.8,u.z+dz*e*1.8,u.y))e=0
         }
         u.intent.x=dx*e;u.intent.z=dz*e
         return
       }
       u.intent.x=Math.sin(a);u.intent.z=Math.cos(a)
       return
     }
   }
   // The two marksmen wait on the east rise for a clear line down the road.
   if(hunter&&arch){u.intent.x=u.intent.z=0;return}
   if(!ward&&!grounded(u)&&u.z>=3&&u.z<12&&u.y<1&&!covers){
     const l=field.ladders.find(l=>l.locked&&l.queue.includes(u.id))??
       field.ladders.find(l=>l.locked&&sq(u,l.foot)<15&&l.queue.length<7)
     if(l){
       if(!l.queue.includes(u.id))l.queue.push(u.id)
       const rank=l.queue.indexOf(u.id)
       // A packed second rank can pin its leader just outside arm's
       // reach. The reserved approach walks the last couple of metres.
       if(rank===0&&sq(u,l.foot)<7.1&&b.climb(u,l,1))return
       const pt=linePosition(l,rank),gap=dist(u,pt)
       u.intent.x=gap<.22?0:(pt.x-u.x)/gap
       u.intent.z=gap<.22?0:(pt.z-u.z)/gap
       if(gap<.22)u.yaw=Math.PI
       return
     }
   }
   const near=dist(u,goal)<(u.company==='refuge'?1.2:ward?1.28:onRoad(u.x,u.z,0)?1.22:.78)
   const q=near?goal:this.route(u,goal)
   const d=dist(u,q)
   if(d<.16||near){
     u.intent.x=u.intent.z=0
     if(ward&&b.phase==='retreat'&&u.id%10>=7&&u.company!=='refuge'&&sq(u,KEEP)<52)
       u.yaw+=turn(u.yaw,face(u,GATE))*.36
     return
   }
   if(covers&&u.target<0&&onRoad(u.x,u.z)&&dist(u,goal)<3.45){
     // Once a friendly file has formed, face the objective and hold
     // behind it. Resume moving as soon as the fighter in front leaves.
     for(const dd of nearby)for(const v of this.bins[room(u)+dd]){
       if(u===v||u.side!==v.side||v.speed>.22||v.action==='fall'||Math.abs(v.y-u.y)>1)continue
       const dx=v.x-u.x,dz=v.z-u.z,squared=dx*dx+dz*dz
       if(squared>(u.mounted||v.mounted?2.75:1.54)||squared<.1)continue
       if((dx*(q.x-u.x)+dz*(q.z-u.z))/d<.78*Math.sqrt(squared))continue
       u.intent.x=u.intent.z=0
       u.yaw+=turn(u.yaw,face(u,goal))*.28
       return
     }
   }
   const drift=d>2?(u.id%5-2)*.046:0
   u.intent.x=(q.x-u.x)/d+(q.z-u.z)/d*drift
   u.intent.z=(q.z-u.z)/d-(q.x-u.x)/d*drift
 }
 /** Room for one more blow at the player. A captain's bout keeps the others out. */
 private turnFor(u:Fighter){
   const b=this.b,t=b.terms
   // Never two crushing blows at once. Only one can be answered.
   if(this.crushing>0&&crushing(u))return false
   if(duellist(u)&&b.duel?.foe===u)return true
   const most=b.duel?Math.max(0,t.press-3):t.press
   return this.pressing<most&&b.time-b.lastBlow>=t.gap
 }
 /** Wait just out of reach, stepping round to an open side. */
 private circle(u:Fighter,v:Fighter,d:number,a:number){
   const field=this.b.field,ring=(this.b.duel?3.6:2.7)+(u.id%3)*.3
   const way=u.id%2?1:-1,back=cap((ring-d)*.9,-.6,.8)
   let x=Math.cos(a)*way*.42-Math.sin(a)*back,z=-Math.sin(a)*way*.42-Math.cos(a)*back
   if(!field.pass(u.x+x*1.6,u.z+z*1.6,u.y)){x=Math.cos(a)*-way*.42;z=-Math.sin(a)*-way*.42
     if(!field.pass(u.x+x*1.6,u.z+z*1.6,u.y))x=z=0}
   u.intent.x=x;u.intent.z=z;u.target=v.id
 }
 assaulting(target:Fighter,side:Fighter['side']){
   let n=0
   for(const k of nearby)for(const u of this.bins[room(target)+k])if(u.side===side&&u.alive&&sq(u,target)<10)n++
   return n
 }
 run(u:Fighter,dt:number){
   const b=this.b
   if(u.company==='refuge'&&u.fixed||u.company==='captive')return
   let busy=animateAttack(b,u,dt)
   if(u.guard>0){
     u.guard+=dt
     if(u.brace<=0&&u.guard>.53||busy)u.guard=0
   }
   u.decision-=dt
   if(u.decision<=0&&!busy&&u.stun<=0){
     this.decide(u)
     // A decision can begin a windup this very tick. Locomotion must not
     // overwrite it before the first frame of the swing is ever displayed.
     busy=u.action==='swing'||u.action==='shoot'||u.action==='cast'
   }
   if(!u.alive||u.link||u.fixed)return
   const x=u.intent.x,z=u.intent.z
   const walk=Math.min(1,Math.hypot(x,z))
   const inRain=b.d.phase==='rain'
   const stride=u.company==='picket'&&!b.d.job.slip.raised?1.5:u.company==='bearer'?(u.mounted?2.59:1.85):u.company==='flank'?4.28:u.company==='band'?(sq(u,b.player)>36?5.6:3.4):u.company==='courier'?2.58:u.company==='crew'||u.company==='ramguard'?3.5:u.mounted?(u.company==='rider'?9.15:7.6):u.company==='refuge'?3.66:u.look==='troll'?2.35:u.look==='mauler'?2.2+(u.id%5)*.1:(u.look==='goblin'?2.9:2.5)+(u.id%7)*.159
   const pace=busy||u.stun>0||u.guard>0?0:b.scene?stride*b.stage.haste(u):stride
   const focus=b.units[u.target]
   if(focus?.alive&&sq(focus,u)<900&&!inRain&&!busy){
     u.yaw+=turn(u.yaw,face(u,focus))*cap(dt*9)
   }else if(walk>.1&&!busy){
     u.yaw+=turn(u.yaw,Math.atan2(x,z))*cap(dt*10)
   }else if(inRain)u.yaw+=turn(u.yaw,u.side==='ward'?0:Math.PI)*dt*2
   if(!busy)u.action=u.guard>0?'block':u.mounted?'ride':'idle'
   const s=walk*pace
   u.speed=mix(u.speed,s/(u.mounted?9:4.35),cap(dt*9))
   const oldx=u.x,oldz=u.z
   b.field.move(u,(x*pace+u.vx)*dt,(z*pace+u.vz)*dt)
   if(!inRain)this.separate(u,dt)
   const moved=Math.hypot(u.x-oldx,u.z-oldz)
   if(u.mounted&&(u.role==='rider'&&u.company==='rider'||u.company==='column'&&b.phase==='sortie')){
     u.gallop=moved/dt
     u.charge=mix(u.charge,u.gallop>7&&u.z<77?1:0,cap(dt*7))
     mountedContact(b,u,moved,dt)
   }
   const beat=u.stride
   u.stride=(u.stride+strideDelta(u,moved))%1
   if(u.look==='troll'&&Math.floor(beat*2)!==Math.floor(u.stride*2)&&moved>.01){
     const near=dist(u,b.player)
     if(near<30)b.emit('hoof',u,.9*(1-near/34))
     if(near<13)b.impact=Math.max(b.impact,.14*(1-near/13))
   }
   if(!busy&&walk>.1&&moved<.005&&u.timeAlive>1&&u.decision>.04&&b.rng.next()<.035){
     u.intent.x+=b.rng.range(-.62,.62)
     u.intent.z+=b.rng.range(-.62,.62)
   }
 }
}
