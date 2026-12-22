import {at,cap,dist,face,mix,ranged,sq,turn,type Fighter,type Pt} from './core'
import {FUSE,GATE,KEEP,LADDERS,RAMP} from './field'
import {animateAttack,startAttack} from './combat'
import {strideDelta} from './core'
import {linePosition} from './assault'
import {guardPost} from './reserves'
import {mountedContact} from './riding'
import type {Battle} from './battle'

const room=(u:Pt)=>Math.floor((u.x+66)/5)+32*Math.floor((u.z+50)/5)
const nearby=[0,1,-1,31,32,33,-31,-32,-33]
export class Crowd {
 bins:Fighter[][]=Array.from({length:32*34},()=>[])
 full=0;medium=0
 constructor(public b:Battle){}
 // Keep the flow graph in sync with the ladder queue. After the blast
 // the player can still climb, but the companies take the breach or road.
 private route(u:Fighter,goal:Pt){
   const b=this.b
   const climb=!u.mounted&&u.company!=='bearer'&&!b.field.broken
   return b.field.next(u,goal,u.side,climb)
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
   this.full=this.medium=0
   const p=this.b.player
   for(const u of this.b.units)if(u.alive){
     const close=sq(u,p)<(u.active?25*25:22*22)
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
   for(const dd of nearby)for(const v of this.bins[base+dd]){
     if(u===v||Math.abs(v.y-u.y)>1.3)continue
     const dx=u.x-v.x,dz=u.z-v.z,q=dx*dx+dz*dz
     const gap=(u.mounted||v.mounted?1.61:u.player||v.player?1.37:u.side===v.side?.99:1.21)
     if(q>gap*gap||q<1e-7)continue
     const d=Math.sqrt(q),f=(gap-d)/d*(lantern?.13:v.player?2.35:u.player?.19:u.company==='bearer'?.06:v.company==='bearer'?1.7:u.surge>0?.43:v.surge>0?1.28:.96)
     ax+=dx*f;az+=dz*f
   }
   const force=Math.min(.81,dt*10.3)
   if(ax||az)this.b.field.move(u,ax*force,az*force)
 }
 destination(u:Fighter):Pt{
   const b=this.b,d=b.d,o=d.order,ward=u.side==='ward',p=d.phase
   const lane=u.lane,div=u.id%10,off=(u.id%5)-2
   if(u.company==='refuge')return KEEP
   if(o?.route){
     if(d.carrier===u)return o.route.to
     if(div<8||u.company==='reserve'||u.company==='flank'){
       const x=Math.round(o.x/2)*2,z=Math.round(o.z/2)*2
       return b.field.nearest(x,z,o===d.order?b.field.height(o.x,o.z):undefined)
     }
   }
   if(u.company==='flank'&&o)return o
   if(u.company==='courier')return FUSE
   if(o?.task==='horn'&&u.company==='sally'&&u.role==='tor')return KEEP
   if(o?.task==='counter'&&u.company==='sally')return at(27+off,14)
   if(u.company==='ione'&&p==='breach'&&!d.fallen)return at(-14.2,-6.8)
   if(o?.task==='colours'&&d.carried&&u.id%4===0)return at(Math.round(b.player.x/4)*4,Math.round(b.player.z/4)*4)
   if(u.company==='rider'&&p==='dawn')return at(16+off*2,46+(u.id%3)*2)
   if(d.charge){
     if(!ward&&d.phase==='sortie'&&o&&o.z<3&&!b.field.open)return GATE
     if(!o)return at(20,47)
     if(d.phase==='sortie'){
       const lane=(u.id%7-3)*1.08
       // Infantry holds a moving line. Riders can slip through the intervals.
       const rank=(ward?-1:1)*(1+Math.floor(u.id/7)%4*1.64)
       if(!ward&&u.id%4===0&&o.z<12)return at(27+lane,18+u.id%6)
       return at(27+lane,Math.max(-25,o.z+rank))
     }
     return at(o.x+(u.id%9-4)*1.32,o.z+(ward?-1:1)*(u.id%4)*1.56)
   }
   if(p==='sortie'&&o?.task==='horn'&&!ward&&u.x>=22&&u.z>0&&div>=4)return at(26+off,4.4+div*.67)
   if(o?.task==='counter'&&div<8)return at(27+off,14+(ward?-1:1)*(u.id%4))
   if(u.company==='bridge'||(!ward&&div===9)){
     if(p==='retreat'&&b.field.open&&!ward)return at(27,-13)
     return at(27+off,GATE.z+(ward?.7:1.8))
   }
   if(d.runnerLive){
     const r=d.courier
     if(r?.alive&&(!ward||u.company==='intercept')){
       // The assault stays on the wall. Only the escort breaks formation.
       if((b.ward?div<7:u.company==='escort')||u.company==='intercept')return at(-13+off,Math.round(r.z/6)*6+(ward?-3:2))
     }
     if(ward&&u.y<3)return at(-13+off,5)
     if(ward&&u.y>=6)return at(-13+off*2,1)
   }
   if((p==='wall'||p==='fuse'||p==='rain'||p==='breach'&&d.held)&&!u.mounted){
     if(p==='wall'&&d.index===0&&u.company==='relief'&&u.id%3!==0)
       return at(-37+(u.id%5)*1.2,-2.7+(u.id%2))
     if(p==='wall'&&u.surge>0&&u.surgeLane===4)
       return at(LADDERS[1]+(u.id%2?.46:-.23),.54-(u.id%3)*1.1)
     const post=o?.task==='ladder'&&div<2&&Math.abs(o.lane-lane)<2?o.lane:lane
     if(o&&o.task!=='ladder'&&div<6){
       if(o.task==='gate')return GATE
       if(ward||u.y>5||b.field.ladders.some(l=>l.locked))return o
     }
     const l=b.field.ladders[post]
     if(ward){
       const column=((u.id*7)%13-6)*.85
       const rank=(u.id*3)%5
       if(u.company==='bow'||u.role==='kesh')return at(l.x+column,-3.6)
       if(rank>2)return at(l.x+column,-2.5)
       return at(l.x+column*.76,1-rank*.91)
     }
     if(u.y<3.5&&u.z>=3){
       if(l.cooldown>4){
         const other=b.field.ladders[(post+1)%4]
         if(other.locked)return other.foot
       }
       return linePosition(l,l.queue.indexOf(u.id))
     }
     if(u.y>5&&u.z<2.2){
       if(o&&div<3)return at(o.x+off,-2.4)
       return at(l.x+off,-2)
     }
     if(o)return o
     return at(l.x,-2)
   }
   if(p==='retreat'){
     if(d.barred&&!ward&&div<4&&u.z>1&&u.x>21)return GATE
     if(o&&o.task==='gate'&&(ward||u.z>=3&&u.x>21))return GATE
     if(!ward&&u.z>2.9&&u.x>21&&!b.field.open)return GATE
     if(!ward&&d.held&&u.z>3&&!b.field.open)return b.field.ladders[3].foot
     if(div<7&&o)return o
     if(!ward)return at(19,-29)
     return div<7?KEEP:guardPost(u)
   }
   if(p==='breach'&&!d.held){
     if(!ward&&u.z>=5&&u.x>22&&u.x<32&&u.y>1)return GATE
     if(ward&&div>7)return at(-13+off*2,-9-3*(u.id%4))
     if(ward&&div===7&&u.y>6)return at(13,-2)
     if(!ward&&u.z>6)return at(-13+off,0)
     if(o&&div<7){
       const lane=(u.id*7)%9-4
       // Hold in files instead of piling into a point at the standard.
       if(o.z>=-6)return at(-13+lane*.92,o.z+(ward?-1:1)*(div%3)*1.7)
       return at(o.x+lane*1.23,o.z+(ward?-1:1)*(div%3)*1.87)
     }
     return o??at(-13,-8)
   }
   return o??at(-13,0)
 }
 decide(u:Fighter){
   const b=this.b,field=b.field,slow=!u.active
   u.decision=(slow?.49:.135)+b.rng.next()*(slow?.21:.075)
   const ward=u.side==='ward',opening=b.d.phase==='rain'
   if(opening){
     u.intent.x=u.intent.z=0
     if(u.company==='relief'){
       const q=at(-31+Math.floor((u.id%8)/2)*1.54,-3.22+(u.id%2)*1.4)
       const pos=u.z< -4.56?at(u.x,-3.86):q
       const d=dist(pos,u)
       if(d>.51){u.intent.x=(pos.x-u.x)/d*.86;u.intent.z=(pos.z-u.z)/d*.86}
     }else if(u.company==='watch'){
       const q=at(-29+u.id%8*3,-2)
       if(dist(u,q)>.35){u.intent.x=Math.sign(q.x-u.x)*.6;u.intent.z=cap(q.z-u.z,-.5,.5)}
     }
     return
   }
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
   if(u.company==='refuge'&&dist(u,KEEP)<5){b.safe(u);return}
   let nearest:Fighter|null=null
   const arch=ranged(u.role)||u.company==='bow'||u.bow
   const reach=arch?u.elite?34:26:u.active?6.5:5.4
   const hunter=u.company==='intercept'&&!b.ward&&b.d.runnerLive&&b.d.ignition<0
   const retreat=u.company==='refuge'
   let minScore=reach*reach
   const covers=b.d.phase==='retreat'||b.d.phase==='breach'||b.d.charge
   const running=dist(u,goal)>11&&covers
   for(const v of b.units){
     if(v.side===u.side||!v.alive)continue
     const q=sq(u,v)
     if(q>reach*reach||(!arch&&Math.abs(v.y-u.y)>1.7)||retreat||running&&q>9&&!arch)continue
     if(v.link&&v.link.value<.8&&!arch)continue
     if(hunter&&v.company!=='courier'&&!v.player&&q>4.1)continue
     let rank=q
     if(v.player)rank=u.surge>0?rank*.38:rank*1.07+.23
     if(v.company==='courier'||v.company==='bearer')rank*=.24
     if(hunter&&v.company==='courier')rank*=arch?.015:.2
     if(rank<minScore&&(arch&&q>9.92?field.sight(u,v):field.contact(u,v))){nearest=v;minScore=rank}
   }
   u.target=nearest?.id??-1
   if(nearest){
     const d=dist(u,nearest)
     const a=face(u,nearest)
     const range=arch&&d>3.15?reach:(u.mounted?2.5:u.look==='pikeman'?2.65:u.look==='climber'||u.role==='tor'?1.61:1.86)+u.id%4*.06
     if(d<=range){
       u.intent.x=u.intent.z=0
       if(u.cd<=0&&u.guard<=0)startAttack(b,u,nearest,arch&&d>3.15,a)
       else if(u.cd>.31&&!arch&&u.action==='idle'&&b.rng.next()<.22)u.guard=.02
       return
     }
     if(d<7&&field.clear(u,nearest)){
       if(d>3.1&&u.id%3===1&&this.assaulting(nearest,u.side)>4){
         // Wait in a second rank, leaving a lane for fighters already in range.
         const e=(u.id%2?1:-1)*.64
         u.intent.x=Math.cos(a)*e;u.intent.z=-Math.sin(a)*e
         return
       }
       u.intent.x=Math.sin(a);u.intent.z=Math.cos(a)
       return
     }
   }
   // The two marksmen wait on the west rise for a clear line down the road.
   if(hunter&&arch){u.intent.x=u.intent.z=0;return}
   if(!ward&&u.z>=3&&u.z<12&&u.y<1&&(!covers||b.d.held)){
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
   const near=dist(u,goal)<(u.company==='refuge'?1.2:ward?1.28:.68)
   const q=near?goal:this.route(u,goal)
   const d=dist(u,q)
   if(d<.16||near){
     u.intent.x=u.intent.z=0
     if(ward&&b.phase==='retreat'&&u.id%10>=7&&u.company!=='refuge'&&sq(u,KEEP)<52)
       u.yaw+=turn(u.yaw,face(u,GATE))*.36
     return
   }
   const drift=d>2?(u.id%5-2)*.046:0
   u.intent.x=(q.x-u.x)/d+(q.z-u.z)/d*drift
   u.intent.z=(q.z-u.z)/d-(q.x-u.x)/d*drift
 }
 assaulting(target:Fighter,side:Fighter['side']){
   let n=0
   for(const k of nearby)for(const u of this.bins[room(target)+k])if(u.side===side&&u.alive&&sq(u,target)<10)n++
   return n
 }
 run(u:Fighter,dt:number){
   const b=this.b
   if(u.company==='refuge'&&u.fixed)return
   let busy=animateAttack(b,u,dt)
   if(u.guard>0){
     u.guard+=dt
     if(u.guard>.53||busy)u.guard=0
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
   const stride=u.company==='bearer'?(u.mounted?2.59:1.85):u.company==='flank'?4.28:u.company==='courier'?2.58:u.mounted?(u.company==='rider'?9.15:7.6):u.company==='refuge'?3.66:2.5+(u.id%7)*.159
   const pace=busy||u.stun>0||u.guard>0?0:stride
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
   if(u.mounted&&u.role==='rider'&&u.company==='rider'){
     u.gallop=moved/dt
     u.charge=mix(u.charge,u.gallop>7&&u.z<77?1:0,cap(dt*7))
     mountedContact(b,u,moved,dt)
   }
   u.stride=(u.stride+strideDelta(u,moved))%1
   if(!busy&&walk>.1&&moved<.005&&u.timeAlive>1&&u.decision>.04&&b.rng.next()<.035){
     u.intent.x+=b.rng.range(-.62,.62)
     u.intent.z+=b.rng.range(-.62,.62)
   }
 }
}
