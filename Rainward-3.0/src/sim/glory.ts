import {at,dist,face,hero,kits,soldier,sq,type Fighter,type Pt,type Role,type Side} from './core'
import {entry,isChampion,rankAt,summit,trees} from './ascent'
import {challenges,DEED_XP,loot,regionOf,type Spoil,type Tally} from './saga'
import {boss} from './ballistics'
import {enlist} from './muster'
import type {Battle} from './battle'

/** Seconds of steady work at a raid site, before any upgrade. */
export const RAID_TIME=3.1
/** How long Rohan has to save a store before the host reaches it. */
export const LOST_AFTER=80
const RAID_RANGE=2.5
const BAND_LIMIT=9

/** Everything a champion earns or commands outside the duel itself: raids,
 * deeds, experience, followers and fire. All of it rests unless the match
 * is a saga or a champion has learned something. */
export class Glory{
 /** Earned on foot before the first champion was chosen. */
 pool=0
 /** Kills until this moment count as made with the special. */
 giftUntil=-1
 /** Rohan's bowmen cannot shoot until this moment, or shoot harder. */
 silentUntil=-1;fletchedUntil=-1
 private readyAt=new Map<number,number>()
 private second:{at:number;x:number;z:number;y:number}|null=null
 constructor(private b:Battle){}
 /** Harder nights teach more. A long one spreads its lessons out. */
 private get rate(){const b=this.b;return challenges[b.challenge].xp*b.sign.xp*(b.m.length==='full'?.6:1)}
 /** Experience goes to the champion in play. On foot half of it goes to the
  * last one led, and before any choice it waits for the first. */
 gain(n:number){
   const b=this.b,p=b.player
   n*=this.rate
   if(!(n>0))return
   if(!hero(p.role))n*=.5
   b.gained+=n
   const who=isChampion(p.role)?p.role:b.champion
   if(!who){this.pool+=n;return}
   const r=entry(b.book,who),before=rankAt(r.xp).rank
   r.xp=Math.min(summit,r.xp+n)
   const now=rankAt(r.xp).rank
   if(now===before)return
   b.rankAt=b.time
   const glow=b.emit('light',p,2,{x:p.x,y:p.y+3,z:p.z});glow.skill=who;glow.source=p.id
   b.emit('chime',p,1.3)
   b.message(kits[who].name+' reached rank '+now+(b.choices?'   ·   B to choose an upgrade':''),3.6,'rank')
 }
 /** A newly chosen champion takes over what was earned on foot. */
 claim(){
   const n=this.pool;this.pool=0
   if(n){const b=this.b;b.gained-=n;this.gain(n/this.rate)}
 }
 /** The night ended before anyone was led. The host's most seasoned
  * champion keeps what was learned on foot. */
 settle(){
   const b=this.b,n=this.pool
   if(!b.m.saga||b.champion||!n)return
   const xp=(r:Role)=>isChampion(r)?b.book[r]?.xp??0:-1
   const who=b.heroes.reduce((a,r)=>xp(r)>xp(a)?r:a)
   if(!isChampion(who))return
   this.pool=0;b.heir=who
   const r=entry(b.book,who);r.xp=Math.min(summit,r.xp+n)
 }
 tally(id:Tally,n=1){
   const b=this.b,d=b.deeds.find(x=>x.id===id)
   if(!d||d.done)return
   d.count=Math.min(d.goal,d.count+n)
   if(d.count<d.goal)return
   d.done=true
   b.message('Deed done   ·   '+d.text,3.4,'deed');b.emit('chime',b.player,1.1)
   this.gain(DEED_XP);b.earn(30,'Deed done')
   if(b.d.conquest)b.d.shake(4)
 }
 /** Start a run of deeds over again. */
 lapse(id:Tally){
   const d=this.b.deeds.find(x=>x.id===id)
   if(d&&!d.done)d.count=0
 }
 /** Someone fell. Called once for each death. */
 felled(v:Fighter,by:Fighter|null){
   const b=this.b,p=b.player
   if(v.player){this.lapse('streak');return}
   if(by===p){
     const named=boss(v)
     this.gain(named?40:1.6);this.tally('fell');this.tally('streak')
     if(named){
       this.tally('captain')
       if(b.m.saga&&v.look!=='troll'){b.earn(20,'Captain felled');b.message((v.kit.name===kits[soldier(v.side)].name?'Captain':v.kit.name)+' felled',2.2)}
     }
     if(b.time<this.giftUntil){
       this.tally('gift')
       const t=b.traits
       if(t.echo&&p.role==='vark')p.cool=Math.max(0,p.cool-1.5)
       if(t.echo&&p.role==='kesh')p.cool=Math.max(0,p.cool-2)
     }
   }
   if(b.d.conquest&&v.side==='ward'&&hero(v.role))b.d.shake(by===p?3:b.m.length==='full'?.2:1)
 }
 ignite(v:Fighter,dps:number,seconds:number,by:Fighter|null){
   if(!v.alive)return
   v.burning=Math.max(v.burning,seconds);v.scorch=Math.max(v.scorch,dps*this.b.sign.fire);v.torch=by?.id??-1
 }
 /** A pitch arrow. The struck man burns, or if he fell, those beside him. */
 kindle(v:Fighter,dps:number,by:Fighter){
   if(v.alive){this.ignite(v,dps,3,by);return}
   this.b.units.filter(u=>u.alive&&u.side===v.side&&Math.abs(u.y-v.y)<2&&sq(u,v)<6.5)
     .sort((a,c)=>sq(a,v)-sq(c,v)).slice(0,2).forEach(u=>this.ignite(u,dps,3,by))
 }
 burn(u:Fighter,dt:number){
   if(u.burning<=0)return
   const b=this.b
   u.burning=Math.max(0,u.burning-dt)
   if((b.tick+u.id)%15===0)b.hit(u,b.units[u.torch]??null,u.scorch*.5,0,false,true)
   if(!u.alive||u.burning<=0)u.burning=u.scorch=0
 }
 /** Soldiers who march with the player until they fall. */
 follow(n:number,look?:'mauler'|'goblin'){
   const b=this.b,p=b.player
   let made=0
   for(let i=0;i<n;i++){
     const mates=b.units.filter(u=>u.company==='band'&&u.alive)
     if(mates.length>=BAND_LIMIT)mates[0].company='reserve'
     const q=this.beside(i+made);if(!q)continue
     const old=b.units.find(u=>u.side===p.side&&!u.player&&!u.elite&&!u.namedPost&&u.dead>4.8&&['band','reserve','flank'].includes(u.company))
     const u=old??b.create(soldier(p.side),q.x,q.z,'band',i%4)
     if(old){old.company='band';b.place(old,q.x,q.z,p.y)}
     else b.place(u,q.x,q.z,p.y)
     if(u.side==='ash'){
       enlist(u,b.m.seed+b.tick+i,'wave')
       if(look)u.assault=look
       else if(u.assault==='bowman'||u.assault==='mauler')u.assault='raider'
     }
     u.max=u.hp=look==='mauler'?165:115
     u.shield=1.4;u.buff=8;u.yaw=u.oldYaw=p.yaw;made++
   }
   return made
 }
 private beside(k:number):Pt|null{
   const b=this.b,p=b.player
   for(let j=0;j<14;j++){
     const a=p.yaw+Math.PI+((j+k)%2?1:-1)*(.35+Math.floor((j+k)/2)*.42),r=2.1+(j%3)*.7
     const q=at(p.x+Math.sin(a)*r,p.z+Math.cos(a)*r)
     if(!b.field.walkable(q.x,q.z)||Math.abs(b.field.height(q.x,q.z)-p.y)>1.2||!b.field.clear(p,q))continue
     if(b.units.some(u=>u.alive&&!u.player&&Math.abs(u.y-p.y)<2&&sq(u,q)<1))continue
     return q
   }
   return null
 }
 /** The war horn. Foes nearby reel, the host hardens, and three answer. */
 horn(){
   const b=this.b,p=b.player,t=b.traits,near=8*(1+t.span),far=14*(1+t.span)
   for(const u of b.units){
     if(!u.alive||Math.abs(u.y-p.y)>3.5)continue
     const d=dist(u,p)
     if(u.side===p.side){
       if(d<far){u.buff=Math.max(u.buff,8*(1+t.span));b.heal(u,34*(1+t.power))}
     }else if(d<near&&b.field.sight(p,u)&&b.hit(u,p,16*(1+t.power),6.5,false)&&u.alive){
       u.stun=Math.max(u.stun,u.look==='troll'?.6:1.25);u.guard=0;u.act('hit',.5)
     }
   }
   const n=this.follow(3)+(t.echo?this.follow(1,'mauler'):0)
   b.message('War horn   ·   '+(n?n+' answer the call':'The host hardens'),1.7)
   const wave=b.emit('horn',p,.9);wave.source=p.id;wave.skill='gorv';wave.radius=near;wave.facing=p.yaw
   b.impact=.5
 }
 /** Durn's second wave comes up under the first. */
 aftershock(){const p=this.b.player;this.second={at:this.b.time+.55,x:p.x,y:p.y,z:p.z}}
 private quake(){
   const b=this.b,s=this.second!,p=b.player,r=5.4*(1+b.traits.span);this.second=null
   for(const u of b.units)if(u.alive&&u.side!==p.side&&Math.abs(u.y-s.y)<3&&sq(u,s)<r*r)b.hit(u,p,30*(1+b.traits.power),7,false)
   const wave=b.emit('knock',s,1.1);wave.source=p.id;wave.skill='tor';wave.radius=r;wave.facing=p.yaw
   b.impact=Math.max(b.impact,.4)
 }
 update(){
   const b=this.b,d=b.d
   if(this.second&&b.time>=this.second.at)this.quake()
   if(b.tick%10||!b.spoils.length)return
   const open=d.phase==='breach'&&d.held?['wall']:regionOf[d.phase]
   for(const s of b.spoils){
     if(s.state==='done')continue
     // Work left half done slips back, whether or not anyone is near.
     if(s.work>0&&b.raiding!==s)s.work=Math.max(0,s.work-.22/3)
     const live=(open as string[]).includes(s.region)
     if(live&&s.state==='waiting'){
       s.state='ready'
       if(!this.readyAt.has(s.id)){this.readyAt.set(s.id,b.time);if(!b.ward)this.watch(s)}
     }else if(!live&&s.state==='ready'){s.state='waiting';s.work=0}
     // Left alone, a store that Rohan could have saved is lost to the host.
     else if(b.ward&&s.state==='ready'&&s.work===0&&b.time-this.readyAt.get(s.id)!>LOST_AFTER){
       s.state='done';s.by='ash';s.at=b.time
       if(s.kind==='arrows'||s.kind==='stores')b.emit('fire',s,.8)
     }
   }
 }
 /** Two guards stand at each store that Isengard can reach. */
 private watch(s:Spoil){
   const b=this.b
   const near=b.units.filter(u=>u.side==='ward'&&!u.player&&u.alive&&!u.elite&&!u.link&&!u.flight&&!u.mounted&&u.company==='line'&&
     Math.abs(u.y-s.y)<1.5&&sq(u,s)<20*20).sort((u,v)=>sq(u,s)-sq(v,s)).slice(0,2)
   for(let i=near.length;i<2;i++){
     const q=b.field.nearest(s.x+(i?1.4:-1.4),s.z+(s.region==='wall'?1.3:1.6),s.y)
     if(sq(q,b.player)<100)continue
     const u=b.create('warden',q.x,q.z,'line',1);u.arriving=true;near.push(u)
   }
   near.forEach((u,i)=>{u.company='sentry';u.lane=i%4;u.post=at(s.x+(i?1.5:-1.5),s.z+(s.region==='wall'?1.3:1.2))})
 }
 /** The site within arm's reach, if there is one. */
 at():Spoil|null{
   const p=this.b.player
   let best:Spoil|null=null,near=RAID_RANGE**2
   for(const s of this.b.spoils){
     if(s.state!=='ready'||Math.abs(s.y-p.y)>1.9)continue
     const q=sq(s,p)
     if(q<near){near=q;best=s}
   }
   return best
 }
 /** Returns true while the player is bent over the work. */
 work(s:Spoil,pressing:boolean,dt:number){
   const b=this.b,p=b.player,side=p.side
   b.usePrompt='Hold E  ·  '+loot[s.kind][side]
   if(!pressing){b.useAmount=s.work;return false}
   b.raiding=s;s.work+=dt*(1+b.traits.hand)/RAID_TIME;b.useAmount=Math.min(1,s.work)
   p.yaw+=Math.atan2(Math.sin(face(p,s)-p.yaw),Math.cos(face(p,s)-p.yaw))*.2
   if(s.work>=1)this.done(s,side)
   return true
 }
 private done(s:Spoil,side:Side){
   const b=this.b,p=b.player,t=b.traits,d=b.d,rich=1+t.spoils,ash=side==='ash'
   s.state='done';s.work=1;s.by=side;s.at=b.time;b.raiding=null
   let shaken=5
   b.heal(p,45*rich);b.earn(s.kind==='chest'?50:28,ash?'Raid':'Stores saved')
   this.gain((s.kind==='chest'?70:42)*rich);this.tally('raid')
   const allies=(r:number,heal:number,buff:number)=>{
     for(const u of b.units)if(u.alive&&u.side===side&&Math.abs(u.y-p.y)<4&&sq(u,s)<r*r){b.heal(u,heal);u.buff=Math.max(u.buff,buff)}
   }
   const foes=(r:number,damage:number,stun:number)=>{
     for(const u of b.units)if(u.alive&&u.side!==side&&Math.abs(u.y-s.y)<3&&sq(u,s)<r*r){
       if(damage)b.hit(u,p,damage,3,false)
       if(u.alive)u.stun=Math.max(u.stun,u.look==='troll'?.4:stun)
     }
   }
   if(s.kind==='arrows'){
     if(ash){this.silentUntil=b.time+28;foes(4,24*b.sign.fire,.7);b.emit('fire',s,1)}
     else{this.fletchedUntil=b.time+45;b.emit('chime',s,.7)}
   }else if(s.kind==='stores'){
     if(ash){foes(5.5,34*b.sign.fire,.9);allies(12,40,6);b.emit('fire',s,1.2);shaken+=2}
     else{allies(16,80,6);b.emit('heal',s,.9)}
   }else if(s.kind==='banner'){
     if(ash){foes(14,0,1);shaken+=3}
     allies(16,20,10)
     b.emit(ash?'fall':'heal',s,.8)
     if(d.order&&!d.order.route)d.bonus(side,.1)
   }else if(s.kind==='cage'){this.follow(3);b.emit('knock',s,.4)}
   else b.emit('knock',s,.4)
   if(t.band)this.follow(t.band,p.role==='rusk'?'goblin':undefined)
   for(const u of b.units)if(u.company==='sentry'&&u.post&&sq(u.post,s)<9){u.company='line';u.post=null}
   b.message(loot[s.kind][ash?'ashDone':'wardDone'],2.8,'raid');b.emit('chime',p,.9)
   if(d.conquest)d.shake(shaken*(1+t.dread))
 }
}
/** Upgrades by identifier, for messages and saved books. */
export const perkName=(id:string)=>Object.values(trees).flat().find(p=>p.id===id)?.name??id
