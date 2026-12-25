import {Fighter,Random,STEP,at,cap,dist,face,hero,kits,mix,smooth,neutral,phases,ranged,soldier,sq,turn,type Effect,type FX,type Input,type Match,type Phase,type Pt,type Role,type Side,type Vec,type Voice,type Scene} from './core'
import {road,roadX,upper} from './roads'
import {Field,FORD,FUSE,blastPost,GATE,HALL,KEEP,LADDERS,STAIRS,stair,type Ladder} from './field'
import {assignCrews,bearLadder,locateLadder,updateQueue,forkPoint} from './assault'
import {strideDelta,RUSH_HEALTH} from './core'
import {hoofContacts} from '../hoof'
import {Director,type Order} from './director'
import {Crowd} from './crowd'
import {reservePoint,convoyPost,wavePost} from './reserves'
import {mountedContact,ride,saddle} from './riding'
import {attackCone,targetReach} from './weapon'
import {lieutenants,planOf,shuffled,type Plan} from './night'
import {COST,STAMINA,breathe,spend,steadyOn,updateDuel,type Duel} from './stance'
import {enlist,vigour} from './muster'
import {lockUp} from './job'
import {entry,isChampion,learn,rankAt,spare,traitsOf,plain,type Book,type Champion,type Traits} from './ascent'
import {challenges,deedsFor,LIVES,omenOf,omens,survey,jobSites,worth,type Burden,type Challenge,type Deed,type Omen,type Sign,type Spoil} from './saga'
import {Glory} from './glory'
import {Herald} from './herald'
import {retell} from './lines'
import {Stage} from './stage'
import {Aftermath} from './aftermath'
import {animateAttack,bestAim,bestMelee,hurt,power,startAttack,updateFlight,updateShots,type Arrow} from './combat'
export type Spawn='order'|'wall'|'field'|'gate'|'keep'|'ford'|'courtyard'
const late=(p:Phase)=>phases.indexOf(p)>=3
export class Battle {
 readonly rng:Random; readonly field=new Field()
 readonly d=new Director(this);readonly crowd=new Crowd(this)
 readonly units:Fighter[]=[];shots:Arrow[]=[];effects:Effect[]=[];fxId=0
 player!:Fighter;voice:Voice|null=null;toast={text:'',until:0,kind:''}
 time=0;tick=0;renown=0;kills=0;deaths=0;swaps=0;earned=0;feedback=0;hitText='';impact=0
 // A cleave, hoof impact or cast may connect with several fighters at the same instant.
 hitTick=-1;hitTotal=0;hitCount=0;dropped=0
 attackFrom=0;attackAt=-10;protected=false;mountWard=-10
 faceYaw=0;facePitch=.23;focus:Fighter|null=null;lastEarn='';earnTime=-10;recentGain=0
 count=[0,0];eventLog=new Set<string>();stress=false;advancing=false;respawned=0;lastEffort=-100
 rallyAvailable=false;rallyTime=0;rallyProgress=0;usePrompt='';useAmount=0;pushTotal=0;climbs=0
 releaseClimb=false;rungUntil=-1;rung=-1;lastLadder=-1;nextBolt=6;everHero=false;firstUnlock=-1;reload=0
 working:Ladder|null=null
 /** The night's own terms. Neutral unless the match is a saga. */
 readonly challenge:Challenge;readonly omen:Omen;readonly sign:Sign
 readonly spoils:Spoil[]=[];readonly deeds:Deed[]=[]
 /** The site being worked at this moment, if any. */
 raiding:Spoil|null=null
 /** Champions' experience and upgrades. Copied from the match, saved by the page. */
 readonly book:Book;traits:Traits=plain()
 /** The champion in play, or the last one led. */
 champion:Champion|null=null
 /** Who keeps the experience of a night fought wholly on foot. */
 heir:Champion|null=null
 gained=0;rankAt=-10
 /** Experience from a daily battle, still to be paid to the player's own champions. */
 readonly owed:Partial<Record<Champion,number>>={}
 /** The scene on show, only ever set when the match asks for scenes. */
 scene:Scene|null=null
 readonly stage=new Stage(this)
 /** Seconds of the night, without those spent watching a scene. */
 get fought(){return this.stage.fought}
 /** One killing blow has already been survived in this life. */
 spared=false
 readonly glory=new Glory(this)
 readonly herald=new Herald(this)
 /** The fallen, spent arrows and burnt ground. Only the picture looks at them. */
 readonly aftermath=new Aftermath(this)
 /** How soon each army's fallen return, as a multiple of the usual wait. */
 readonly muster:Record<Side,number>
 get terms(){return challenges[this.challenge]}
 private readonly load:ReadonlySet<Burden>
 has(k:Burden){return this.load.has(k)}
 /** Falls left before the night is over, or -1 when there is no limit. */
 get lives(){return this.has('lives')?Math.max(0,LIVES-this.deaths):-1}
 /** What tonight's handicaps add to experience and score, as a share. */
 get bonus(){return worth(this.m.burdens,this.challenge,this.champion?this.book[this.champion]?.perks.length??0:0)}
 /** The champions of a daily battle are lent as they are. */
 get lent(){return !!this.m.daily}
 rushUntil=-1;rushRestored=0
 /** The bout with a captain, and when a foe last swung at the player. */
 duel:Duel|null=null;lastBlow=-10;breathAt=-1;parryAt=-10;brokenAt=-10;injured=-10
 /** Seconds the picture holds still on a heavy contact. Display only. */
 hold=0
 private heavyAt=-10
 /** The host's plan tonight. */
 readonly plan:Plan|null
 /** Captains who are gone until tomorrow, and where they fell. */
 readonly gone=new Map<Role,string>()
 private names:Record<Side,string[]>;private heirs=new Map<number,string>()
 constructor(public m:Match,phase:Phase='rain',look?:Role,spawn:Spawn='order'){
   this.rng=new Random(m.seed);this.load=new Set(m.burdens)
   this.challenge=m.challenge??'soldier'
   this.omen=m.omen??(m.saga?omenOf(m.seed):'clear');this.sign=omens[this.omen]
   const foes=this.terms.foes,friend=m.saga?this.terms.mates[m.side]:m.challenge==='story'?.8:1,storm=m.mode==='conquest'?.85:1
   this.muster={ward:this.sign.ward*(m.side==='ward'?friend:foes),ash:this.sign.ash*(m.side==='ash'?friend*storm:foes)}
   if(this.has('thin'))this.muster[m.side]*=1.5
   this.book=structuredClone(m.book??{});this.plan=m.saga?planOf(m.seed):null
   const deal=new Random(m.seed*71+311)
   this.names={ward:shuffled(lieutenants.ward,deal),ash:shuffled(lieutenants.ash,deal)}
   if(m.saga){
     this.spoils.push(...survey(m.seed,(x,z)=>this.field.height(x,z)))
     this.deeds.push(...deedsFor(m.seed,m.side,m.mode,m.length))
   }
   this.player=this.create(look??soldier(m.side),0,0,'player')
   this.d.phase=phase
   this.populate(phase)
   if(m.saga&&m.length!=='slice'&&(phase==='rain'||phase==='wall'))this.d.job.prepare(jobSites(m.side,(x,z)=>this.field.height(x,z)))
   lockUp(this)
   this.d.start(phase,phase!=='rain')
   this.deployPlayer(spawn,look??soldier(m.side))
   assignCrews(this)
   this.crowd.prepare()
 }
 get ward(){return this.m.side==='ward'}
 // Holding a post rewards a short watch after acting, including time spent
 // checking the flanks. A completely unattended deployment earns no post.
 get contributing(){return this.player.alive&&this.time-this.lastEffort<12}
 /** Renown to lead a champion. A longer night asks for more, and calling one
  * back after a fall costs less than the first. */
 get heroCost(){return Math.round((this.m.length==='slice'?340:this.m.length==='short'?480:640)*(this.swaps?.6:1)/10)*10}
 /** Upgrades the champion in play could take right now. */
 get choices(){return this.champion&&!this.lent&&!this.has('plain')?spare(this.book[this.champion]):0}
 get rank(){return rankAt(this.champion?this.book[this.champion]?.xp??0:0)}
 learn(id:string){
   const who=this.champion
   if(!who||this.lent||this.has('plain')||!learn(who,entry(this.book,who),id))return false
   this.refit();return true
 }
 /** Read the champion's upgrades again, and grow into any new health. */
 refit(){
   const p=this.player
   this.traits=isChampion(p.role)&&!this.has('plain')?traitsOf(p.role,this.book):plain()
   p.traits=isChampion(p.role)?this.traits:null
   const max=p.kit.hp+this.traits.hp
   if(p.alive&&max>p.max)p.hp+=max-p.max
   p.max=max;p.hp=Math.min(p.hp,max)
 }
 /** Nobody else will come tonight. */
 get alone(){return this.has('one')&&this.swaps>0}
 get unlocked(){return !this.alone&&this.renown>=this.heroCost&&!hero(this.player.role)&&this.player.alive}
 /** Every champion this side can call, and those still able to answer. */
 get heroes():Role[]{return this.roster.filter(r=>!this.gone.has(r))}
 get roster():Role[]{return this.ward?(this.d.phase==='dawn'?['serin','kesh','tor','vela','rider']:['serin','kesh','tor']):['vark','rusk','gorv']}
 get aiming(){return this.player.bow||ranged(this.player.role)}
 get phase(){return this.d.phase}
 get mountReady(){
   const p=this.player
   return p.mounted||(this.d.charge&&(p.x<0||this.phase==='dawn')||p.role==='rider')&&
     !stair(p.x,p.z)&&!(p.x> -16&&p.y>6&&p.z>=-5&&p.z<=3)
 }
 get canSlide(){
   const p=this.player
   return p.role==='kesh'&&p.alive&&!p.mounted&&!p.link&&!p.flight&&!p.stun&&p.dash<=0&&p.z> -19&&stair(p.x,p.z)
 }
 reportStrike(damage:number,down:boolean){
   this.lastEffort=this.time
   if(this.hitTick!==this.tick){this.hitTick=this.tick;this.hitTotal=this.hitCount=this.dropped=0}
   this.hitCount++;this.hitTotal+=damage
   if(down)this.dropped++
   this.feedback=1
   this.hitText=this.dropped?(this.dropped>1?this.dropped+' down':'Down')
     :Math.round(this.hitTotal)+(this.hitCount>1?' · '+this.hitCount+' hits':'')
 }
 create(role:Role,x:number,z:number,company='line',lane=1){
   const u=new Fighter(this.units.length,role,kits[role].side)
   if(!u.player&&hero(role))u.namedPost=role
   if(role==='raider'){
     const type=(u.id*37+this.m.seed)%11
     u.assault=u.player?(this.m.assault??'raider'):type<5?'raider':type<8?'pikeman':'climber'
   }
   u.company=company;u.lane=lane;u.elite=hero(role)
   this.units.push(u)
   this.place(u,x,z)
   return u
 }
 place(u:Fighter,x:number,z:number,y?:number){
   const q=this.field.nearest(x,z,y)
   u.place(q.x,this.field.height(q.x,q.z),q.z,u.side==='ward'?0:Math.PI)
   u.max=u.player?u.kit.hp+(u.traits?.hp??0):u.company==='courier'?168:u.elite?hero(u.role)?this.m.length==='full'?460:360:u.deputy?this.m.length==='full'?300:240:194:u.side==='ward'?86:74*vigour(u)
   u.hp=u.max;u.dead=0;u.burning=u.scorch=0;u.link=null;u.flight=null;u.fixed=false;u.guard=0;u.stun=0;u.buff=0
   u.crewSlot=-1;u.carry=u.charge=u.chargeTime=u.gallop=u.yawRate=u.hitSide=u.approach=0;u.steer=u.yaw
   u.lastHorse=-1;u.hoofAt=-5
   u.stamina=STAMINA;u.rest=u.posture=u.reel=u.brace=u.combo=0;u.winded=u.flurry=u.slung=false;u.guardEnd=u.firmUntil=u.rootedUntil=u.hopAt=-10
   u.counter=u.steady=u.surge=0;u.riposte=u.highAim=u.precise=false;u.surgeLane=-1
   u.vx=u.vz=u.speed=u.timeAlive=u.dx=u.dz=u.hurt=u.cool=u.dash=u.evade=0;u.target=-1;u.decision=0
   u.intent=at(0,0);u.bow=false;u.shield=u.player?2.5:.75;u.mounted=false;u.injury=this.time
   u.cd=u.player?0:this.rng.range(0,1.25);u.priorStride=u.stride=this.rng.next();u.act('idle')
 }
 private populate(phase:Phase){
   const late=phases.indexOf(phase)>=3,final=phases.indexOf(phase)>=5
   this.field.broken=late;this.field.open=phase==='dawn'||phase==='retreat';this.field.rebuild()
   const total=Math.round(142*this.m.density)
   for(let i=0;i<total;i++){
     const def=i<Math.floor(total*.413),lane=(i+1)%4,bridge=i%7===0
     let x=LADDERS[lane]-this.rng.range(-3,3),z=def?this.rng.range(-4.25,.77):this.rng.range(10,47)
     let company=bridge?'bridge':def&&i%8===3?'bow':def&&i%9===2?'watch':'line'
     if(bridge){
       const lane=27-this.rng.range(23.3,30.7);z=def?this.rng.range(4,8.1):this.rng.range(9.2,32);x=road(z,lane).x
     }else if(final){
       const lane=27-this.rng.range(23.4,30.45);z=def?this.rng.range(-27,-5):this.rng.range(5,49);x=road(z,lane).x
       if(phase==='dawn'){x=-this.rng.range(1,30);z=def?this.rng.range(38,45):this.rng.range(47,63)}
     }else if(phase==='retreat'){
       x=def?-this.rng.range(-8,18):-this.rng.range(-18,-6);z=def?upper(x,this.rng.range(-3.4,3.4)).z:this.rng.range(-24,8)
     }else if(late&&i%5){
       x=-this.rng.range(-17.2,-8.8);z=def?this.rng.range(-18,-5.9):this.rng.range(4.6,29)
     }else if(phase==='fuse'&&!def&&i%3===0&&this.ward){
       x=-this.rng.range(-15,-10);z=this.rng.range(32,60)
     }
     if(!late&&def&&!bridge&&i%11===0){x=-27;z=-8-i%12}
     // West-hook infantry form on the field side of the new turn.
     if(!bridge&&!def&&!late&&lane===3&&z<38)x=Math.max(x,roadX(z)+7.6)
     const u=this.create(def?'warden':'raider',x,z,company,lane)
     if(phase==='dawn'&&def&&i%3===0)u.mounted=true
     if(!def)enlist(u,this.m.seed,bridge?'bridge':late?'wave':'line')
   }
   if(phase==='rain'){
     for(let j=0;j<8;j++){
       const x=37-(j%2?1:-1)*.82,z=-5.8-Math.floor(j/2)*1.58
       const v=this.create('warden',x,z,'relief',1)
       v.yaw=v.oldYaw=0
     }
   }
   this.create('serin',-26,6,'bridge',3)
   this.create('tor',-14,-2,'captain',3)
   this.create('kesh',30,-1,'captain',1)
   this.create('vark',25,22,'captain',1)
   const ione=this.create('warden',21,-1,'ione',1);ione.elite=true;ione.max=ione.hp=250
   this.unchain(phase)
 }
 /** One troll, two in a dense host. It is chained by the engines until there
  * is a hole to go through. The random stream is left where it was. */
 private unchain(phase:Phase){
   const seed=this.rng.seed
   const post:Record<Phase,Pt>={rain:at(19,32),wall:at(19,32),fuse:at(19,32),breach:at(FUSE.x+1,15),retreat:at(9,-6),sortie:road(31),dawn:at(-11,61)}
   for(let i=0;i<(this.m.density>1.25?2:1)+this.sign.trolls;i++){
     const u=this.create('raider',post[phase].x+i*4.5,post[phase].z+i*2,'troll',2)
     u.assault='troll';u.max=u.hp=74*vigour(u)
   }
   this.rng.seed=seed
 }
 spawnPoint(where:Spawn):Pt{
   const def=this.ward,d=this.d,p=d.phase
   if(where==='wall')return at(27,-1.8)
   if(where==='gate')return at(-26,def?-6:8)
   if(where==='keep')return KEEP
   if(where==='ford')return at(def?-17:-9,def?43:53)
   if(where==='field')return at(26,19)
   if(where==='courtyard')return at(13,-15)
   if(p==='rain')return def?at(28,-2.45):at(25,23)
   if(d.order?.task==='ram')return def?at(-26,d.job.step?-5.2:-9):d.job.step?road(Math.min(36,d.job.z+6),1.5):at(-8,40)
   if(d.order?.task==='dig')return def?at(29,-2.4):at(26,6)
   if(p==='wall'||p==='fuse'&&d.order||d.held&&p==='breach'){
     const o=d.order
     if(o?.task==='gate')return road(def?5:20,1)
     return def?at(Math.min(40.5,(o?.x??26)+1.5),-2.6):at(o?.x??26,18)
   }
   if(p==='fuse'&&d.ignition>=0)return d.held?def?at(-11,-1.6):at(-12,8):blastPost(def)
   if(p==='fuse'){
     if(def)return at(13,-1.7)
     const runner=d.courier
     // Join on his left shoulder, outside the running lane but close
     // enough to guard as soon as the player raises their weapon.
     return runner?.alive?at(runner.x+1.84,Math.max(9,runner.z+1.69)):at(10,66)
   }
   if(p==='breach'){
     if(def)return at(13,Math.min(-8,(d.order?.z??0)-6))
     return at(13,d.index<2?10:-4)
   }
   if(p==='retreat'){
     if(d.order?.task==='gate'||d.order?.task==='counter')return road(def?5:22,1)
     if(d.barred)return def?at(-26,-15):at(-23.64,7.64)
     if(d.held)return def?at(-26,-10):at(-27,6)
     return def?at(-20,-29):at(10,-15)
   }
   if(d.storming)return def?at(-28,-29):at(-27,-9)
   if(p==='sortie'&&!d.charge)return def?at(-27,-15):at(-23.64,7.64)
   if(p==='sortie')return road(def?Math.max(-8,(d.order?.z??8)-10):Math.max(7,(d.order?.z??5)+9))
   return def?at(-22,39):at(-8,56)
 }
 /** A captain's post is covered by a veteran while the player commands
  * that champion. Keep the unit ID so arrows and attack targets stay valid. */
 private assignCaptains(playerRole:Role){
   for(const u of this.units){
     if(!u.namedPost)continue
     const kit=u.namedPost===playerRole?soldier(u.side):u.namedPost
     if(u.role===kit)continue
     u.role=kit;u.bow=false
     if(kit==='raider')u.assault='raider'
     if(u.alive&&!u.flight&&!u.link){
       u.act('idle');u.cd=Math.max(u.cd,.43);u.decision=0
     }
   }
 }
 deployPlayer(where:Spawn,role:Role){
   const p=this.player,pt=this.spawnPoint(where)
   this.rushUntil=-1;this.rushRestored=0
   this.assignCaptains(role)
   p.role=role;p.side=kits[role].side;p.elite=hero(role)
   if(isChampion(role))this.champion=role
   this.refit()
   this.place(p,pt.x,pt.z)
   if(role==='rider'&&this.mountReady)p.mounted=true
   const q=this.d.objective()
   let yaw=face(p,q),pitch=.22
   if(this.d.phase==='rain'&&where==='order'){yaw=this.ward?-.32:Math.PI-.07;pitch=this.ward?.34:-.07}
   else if(where==='order'&&this.d.runnerLive&&this.d.ignition>=0&&!this.d.held){yaw=this.ward?-.039:Math.PI-.041;pitch=-.063}
   else if(this.d.phase==='fuse'&&this.ward&&!this.d.order){yaw=0;pitch=.24}
   else if(where==='order'&&!this.ward&&this.d.runnerLive&&this.d.ignition<0&&this.d.courier?.alive){
     // Look down the road. Facing the bearer directly would send the
     // first forward step diagonally across his path. No target tracking.
     yaw=face(p,at(q.x,q.z-11))
   }
   if(where==='wall'){yaw=0;pitch=.27}
   if(where==='field'){yaw=Math.PI;pitch=-.04}
   if(this.d.phase==='dawn'&&where==='order'){yaw=face(p,{x:-12,z:94});pitch=-.093}
   this.faceYaw=p.oldYaw=p.yaw=yaw;this.facePitch=pitch;this.respawned++
   if(p.mounted)saddle(p,true)
   this.attackAt=-10;this.feedback=0;this.hitText=''
   this.rallyAvailable=false;this.rallyProgress=0;this.releaseClimb=false;this.rungUntil=-1;this.rung=-1;this.focus=null;this.usePrompt='';this.useAmount=0
 }
 select(role:Role){
   if(!this.unlocked||!this.heroes.includes(role)||this.marked(role)||this.player.link||this.player.flight)return false
   this.assignCaptains(role)
   const p=this.player;p.role=role;p.elite=true;this.champion=role as Champion;this.spared=false;this.refit();p.hp=p.max;p.stamina=STAMINA;p.winded=false;p.shield=1.65;p.cool=0;p.cd=0;p.stun=0
   if(role==='rider'&&this.mountReady&&!p.mounted)saddle(p,true)
   p.bow=false;p.guard=p.counter=p.steady=0;p.precise=p.riposte=false;p.act(p.mounted?'ride':'idle');this.renown=0;this.swaps++;this.everHero=true
   this.emit('heal',p,.86);this.message(p.kit.name+'  ·  '+p.kit.ability+(this.choices?'   ·   B to spend '+this.choices+(this.choices>1?' upgrades':' upgrade'):''),this.choices?3.4:2.1)
   this.glory.claim()
   return true
 }
 earn(amount:number,reason:string){
   if(this.stage.over||!this.player.alive||hero(this.player.role)||this.alone||this.renown>=this.heroCost||this.d.phase==='rain')return
   const gain=Math.min(amount,this.heroCost-this.renown)
   this.renown+=gain;this.earned+=gain
   if(reason===this.lastEarn&&this.time-this.earnTime<1.3){
     this.recentGain+=gain;this.earnTime=this.time
   }else if(this.time-this.earnTime>.82||gain>1){
     this.lastEarn=reason;this.recentGain=gain;this.earnTime=this.time
   }
   if(this.renown>=this.heroCost){
     if(this.firstUnlock<0)this.firstUnlock=this.time
     this.message('Hero ready   ·   H to choose',4,'ready');this.emit('chime',this.player,1.22)
   }
 }
 say(title:string,text:string,dur=4){this.voice={title,text:this.m.saga?retell(text,this.m.seed):text,time:this.time,until:this.time+dur}
 }
 message(text:string,dur=2,kind=''){
   // Once the fortress falls, that is the only news.
   if(this.scene||this.stage?.over){this.stage.tell(text,dur,kind);return}
   if(this.d?.fallAt>=0&&kind!=='chapter')return
   this.toast={text,kind,until:this.time+dur}}
 emit(kind:FX,u:Vec,power=1,end?:Vec){
   const effect:Effect={kind,x:u.x,y:u.y,z:u.z,t:this.time,id:++this.fxId,power,end}
   this.effects.push(effect)
   if(kind==='blast')this.impact=1
   return effect
 }
 hit(v:Fighter,u:Fighter|null,d:number,k:number,blockable=true,direct=false){return hurt(this,v,u,d,k,blockable,direct)}
 /** How fast the player's breath returns, beside the usual. */
 private get ease(){return this.has('breath')?.67:1}
 pause(seconds:number){this.hold=Math.max(this.hold,seconds)}
 /** The enemy is hunting this captain now. Nobody can take his place until it is over. */
 marked(role:Role){const q=this.d.quarry;return !!q?.alive&&q.side===this.m.side&&q.namedPost===role}
 nameOf(u:Fighter){return u.deputy||(u.company==='ione'?'Captain Ione':u.kit.name)}
 heal(u:Fighter,n:number){if(u.alive)u.hp=Math.min(u.max,u.hp+n)}
 /** Only the captain's own charge starts a recovery window. A captured
  * cache or a rally can grant a damage buff without refreshing it. */
 recoverRush(dealt:number){
   const p=this.player
   if(p.role!=='vark'||!p.alive||this.time>=this.rushUntil)return
   const gain=Math.min(11*(1+this.traits.power),.18*(1+this.traits.power)*dealt,RUSH_HEALTH*(1+this.traits.power)-this.rushRestored,p.max-p.hp)
   if(gain>0){this.heal(p,gain);this.rushRestored+=gain}
 }
 offerRegroup(){this.rallyAvailable=true;this.rallyTime=this.time;this.rallyProgress=0}
 /** Gone for the night. The post passes to a lieutenant after a while. */
 lose(v:Fighter){
   const d=this.d,name=this.nameOf(v),role=v.namedPost,place=d.order?.place??'the wall'
   if(role&&role!==this.player.role){
     // Rohan's or Isengard's own list must never run dry.
     if(v.side===this.m.side&&this.heroes.length<2)return
     this.gone.set(role,place)
   }
   const next=this.names[v.side].shift()
   v.namedPost=undefined;v.company='captain'
   if(next)this.heirs.set(v.id,next);else v.elite=false
   v.respawn=next?role?22:75:9
   d.turn(name+' fell at '+place+'.'+(next&&role?' '+next+' takes the post.':''),false)
   const ours=v.side===this.m.side
   if(ours)this.herald.mourn(v,next,this.names[v.side].length);else this.herald.beat(v)
 }
 /** Bring one captain to the marker for a hunt. Never the champion the
  * player has raised: a lieutenant stands in for that one. */
 markCaptain(o:Order,side:Side):Fighter{
   const mine=side===this.m.side,y=this.field.height(o.x,o.z)
   const best=mine?[...this.heroes].sort((a,c)=>(this.book[c as Champion]?.xp??0)-(this.book[a as Champion]?.xp??0))[0]:null
   const spared=(r?:Role)=>mine&&(r===this.champion||r===this.player.role||this.heroes.length<2||r===best&&(this.book[r as Champion]?.xp??0)>0)
   // A captain in plain sight never vanishes. He walks to the marker, or if
   // there is no way for him to walk it, somebody else is chosen.
   const p=this.player,seen=(v:Fighter)=>dist(v,p)<18&&Math.abs(v.y-p.y)<3
   const walks=(v:Fighter)=>Math.abs(v.y-y)<=2&&dist(v,o)<40
   let u=this.units.filter(v=>v.side===side&&!v.player&&v.alive&&!v.link&&!v.flight&&!v.mounted&&v.look!=='troll'&&(!seen(v)||walks(v))&&
     (v.deputy||v.namedPost&&v.role===v.namedPost&&!spared(v.namedPost))).sort((a,c)=>Number(!!a.deputy)-Number(!!c.deputy)||sq(a,o)-sq(c,o))[0]
   if(!u){
     u=this.create(soldier(side),o.x,o.z,'captain',1);u.deputy=this.names[side].shift()??(side==='ward'?'Guard captain':'Uruk captain')
     u.elite=true;if(side==='ash')u.assault='raider'
     this.place(u,o.x,o.z,y)
   }
   const afoot=seen(u)&&walks(u)
   if(!afoot&&(dist(u,o)>9||Math.abs(u.y-y)>2)){
     const spot=wavePost(this,side,o.x,o.z,u)
     if(spot){this.place(u,spot.x,spot.z);u.arriving=true}
   }
   u.hp=u.max;u.shield=1.6;u.company='quarry';u.post=at(o.x,o.z);u.decision=0
   for(let j=0;j<4;j++){
     const c=afoot?o:u,q=this.field.nearest(c.x+Math.cos(j*1.57+.6)*2.2,c.z+Math.sin(j*1.57+.6)*2.2,afoot?y:u.y)
     if(sq(q,p)<36&&!mine)continue
     const g=this.reserve(side,q.x,q.z,'reserve')
     if(side==='ash')enlist(g,this.m.seed+j,'wave')
     g.buff=5
   }
   return u
 }
 release(u:Fighter){if(u.company==='quarry'){u.company='captain';u.post=null}}
 private reinforcement(u:Fighter){
   const d=this.d,def=u.side==='ward',q=this.rng
   // Nobody appears out of the air in front of the picture.
   if(this.scene&&(this.stage.over||def&&this.scene.kind==='hall')){u.respawn=u.dead+1;return}
   const heir=this.heirs.get(u.id)
   if(heir){
     this.heirs.delete(u.id)
     u.deputy=heir;u.role=soldier(u.side);u.elite=true;u.company='captain'
     if(!def)u.assault='raider'
   }else if(u.deputy&&!u.elite)u.deputy=''
   // Lost for the night with nobody left to follow him: a soldier fills the gap.
   else if(hero(u.role)&&!u.namedPost)u.role=soldier(u.side)
   if(['refuge','courier','fallen','retired','rider','reserve','flank','bearer','band','crew','ramguard','captive'].includes(u.company)){u.respawn=1e6;return}
   if(u.company==='sentry'){u.company='line';u.post=null}
   let x=0,z=0
   if(d.phase==='dawn'){
     x=-q.range(2,31);z=def?q.range(66,84):q.range(57,73)
     if(def&&u.id%2){x=27-q.range(23,31);z=q.range(21,33);x=road(z,x).x}
   }else if(d.phase==='sortie'){
     x=27-q.range(23,31);z=def?q.range(-31,-26):q.range(26,50);x=road(z,x).x
   }else if(!def&&d.phase==='retreat'){
     if(u.id%3!==0||d.held){x=27-q.range(23.5,30.76);z=q.range(18,33);x=road(z,x).x}
     else{x=-q.range(-15.8,-10.5);z=q.range(-9.5,4.2)}
   }else if(u.company==='bridge'||!def&&u.id%10===9){
     x=27-q.range(24,30);z=def?-14:q.range(32,39);x=road(z,x).x
   }else if(!def){
     x=d.phase==='breach'&&!d.held?13-q.range(-5,5):LADDERS[u.lane]-q.range(-3,3)
     z=q.range(23,41)
     if(u.lane===3&&z<38)x=Math.max(x,roadX(z)+7.6)
   }else if(d.phase==='retreat'){x=-q.range(21,32);z=-31}
   else if(d.phase==='breach'&&!d.held){x=-q.range(-21,0);z=q.range(-34,-28)}
   else {x=STAIRS[u.lane<2?0:1];z=-13}
   const spot=reservePoint(this,u,x,z)
   if(!spot){u.respawn=u.dead+.63;return}
   if(late(d.phase)&&u.company==='line')enlist(u,this.m.seed+this.tick,'wave')
   this.place(u,spot.x,spot.z);u.arriving=true
   if(d.charge&&def&&u.id%3===0)u.mounted=true
 }
 looseArrow(){
   const archer=this.units.find(u=>u.role==='kesh'&&!u.player&&u.alive)??this.units.find(u=>u.company==='bow'&&u.alive)
   if(!archer)return
   let foe:Fighter|undefined,best=1e5
   for(const v of this.units)if(v.alive&&!v.player&&v.side==='ash'&&v.z>21){
     const distance=sq(v,{x:24,z:26})
     if(distance<best){best=distance;foe=v}
   }
   if(!foe)return
   archer.cd=0;archer.target=foe.id;archer.yaw=face(archer,foe)
   archer.aim=Math.atan2(foe.y-archer.y-.3,dist(archer,foe));archer.act('shoot',1.13)
   archer.cd=1.63
 }
 deployRunner(){
   const r=this.create('runner',FUSE.x,65,'courier',2)
   r.max=r.hp=this.ward?(this.m.length==='full'?205:179):100
   for(let i=0;i<(this.m.saga?this.d.escorts:6);i++){
     const u=this.create('raider',FUSE.x-(i%2?2.5:-2.5),54+i*2,'escort',2)
     u.shield=0
   }
   if(this.ward){
     for(let i=0;i<5;i++)this.create('warden',18-i*2.8,13+i*2.5,'intercept',2)
   }else{
     // Two flanking patrols meet the escort on the road, ahead of the main force.
     const patrol=[[-20,60],[-22,60],[-6,57],[-4,56],[-33,51],[-1,38],[-2,42],[-34,34]]
     for(const [i,[x,z]] of patrol.entries()){
       const guard=this.create('warden',-x,z,'intercept',2)
       guard.bow=i===4||i===7
       guard.yaw=guard.oldYaw=face(guard,r)
       guard.arriving=true
     }
     this.say('Rear guard','Shields out! Scouts on both flanks. Stay close to the lantern.',4.1)
   }
   return r
 }
 removeCourier(u:Fighter){u.hp=0;u.respawn=1e6;u.act('fall',1);u.dead=.01}
 breachWave(){
   const n=Math.round(this.m.density*13)
   for(let i=0;i<n;i++){
     const def=i%2===0
     enlist(this.create(def?'warden':'raider',FUSE.x-this.rng.range(-3.6,3.6),def?this.rng.range(-15,-8):this.rng.range(7,16),'line',i%4),this.m.seed,'wave')
   }
   for(const u of this.units)if(u.company==='escort'||u.company==='intercept'){u.company='line';u.bow=false}
 }
 fallOfIone(){
   const u=this.units.find(u=>u.company==='ione')
   if(u){
     if(!u.alive||u.y>1.5||dist(u,{x:FUSE.x,z:-6.9})>5.8)this.place(u,14.8,-6.9)
     u.shield=0;u.company='fallen'
     this.emit('arrow',{x:FUSE.x,y:2,z:19},1,{x:u.x,y:u.y+1.03,z:u.z})
     this.hit(u,null,1e4,0);this.emit('fall',u,.87)
   }
   this.d.speak(this.ward?'kesh':'vark',this.ward?'Ione is down at the arch! Bring her colours back to Stream Court.':'Their captain has fallen. Take that banner to the field!',5.5)
   return u?at(u.x,u.z):at(14.8,-6.9)
 }
 startRetreat(){
   for(let i=0;i<9;i++){
     const q=this.d.held?at(-8-i*.78,-2):at(10-i,-18-i*.95)
     const u=this.create('warden',q.x,q.z,'refuge',2)
     // Tired and carrying their wounded. They need the road kept open.
     if(this.m.saga){u.max=70;u.hp=48}
   }
   // The warlord himself comes up the road behind the broken wall.
   if(this.m.saga&&!this.units.some(u=>u.namedPost==='gorv')){
     const q=wavePost(this,'ash',road(27).x,road(27).z)
     if(q){
       const u=this.create('gorv',q.x,q.z,'reserve',2)
       u.max=u.hp=300;u.arriving=true
       if(this.player.role==='gorv')this.assignCaptains('gorv')
     }
   }
   this.offerRegroup()
 }
 safe(u:Fighter){
   u.hp=0;u.fixed=true;u.dead=8;u.respawn=1e6;this.d.saved++
   if(this.ward&&this.contributing&&sq(this.player,u)<26*26)this.earn(8,'Guard escorted')
   this.d.bonus('ward',.012)
 }
 standardBearer(o:Order,side:Side){
   // Promote a soldier already on the spot when possible.
   let u=this.units.find(v=>!v.player&&v.alive&&!v.elite&&!v.link&&!v.flight&&v.side===side&&v.company==='line'&&sq(v,o)<10&&Math.abs(v.y-this.field.height(o.x,o.z))<1.1)
   const destination=o.route!.to
   if(!u){
     const post=convoyPost(this,side,o,o,destination)
     u=this.create(soldier(side),post?.x??o.x,post?.z??o.z,'bearer',1)
     if(!post){
       // On a fully blocked path, muster at the next safe reserve point.
       const spot=reservePoint(this,u,o.x,o.z)
       if(spot)this.place(u,spot.x,spot.z)
     }
     if(sq(u,o)>1){o.x=u.x;o.z=u.z;u.arriving=true}
   }
   u.company='bearer';u.elite=true;u.max=u.hp=this.m.saga&&this.d.phase==='sortie'?760:435
   u.mounted=this.d.charge&&side==='ward'
   u.shield=2.18;u.buff=0;u.stun=0;u.guard=0;u.cd=0;u.decision=0;u.act('idle')
   for(let j=0;j<6;j++){
     const slot=this.field.nearest(u.x+Math.cos(j*1.047)*1.96,u.z+Math.sin(j*1.047)*1.96,u.y)
     const a=convoyPost(this,side,slot,u,destination)
     if(!a)continue
     const escort=this.reserve(side,a.x,a.z,'reserve')
     escort.mounted=u.mounted;escort.buff=5.4
   }
   return u
 }
 reserve(side:Side,x:number,z:number,company:string){
   let u=this.units.find(v=>v.side===side&&v.dead>4.8&&!v.elite&&['flank','reserve','ramguard','crew'].includes(v.company))
   if(!u)u=this.create(soldier(side),x,z,company)
   else{u.company=company;u.lane%=4;this.place(u,x,z)}
   u.arriving=true
   return u
 }
 /** The last rush. The gate is open behind them and nobody hangs back. */
 stormHall(){
   for(let j=0,n=Math.round(20*this.m.density);j<n;j++){
     const q=this.field.nearest(-27+(j%5-2)*1.5,-5.5-Math.floor(j/5)*1.4,8),u=this.reserve('ash',q.x,q.z,'reserve')
     enlist(u,this.m.seed+j,'wave')
     u.max=u.hp=108*vigour(u);u.buff=6;u.shield=1.7
   }
   this.offerRegroup()
 }
 /** The first orcs into the high court, so a champion is not there alone. */
 pressCourt(order:Order){
   const from=[at(-27,-5.5),at(-24,3.5),road(8)].find(q=>dist(q,this.player)>9&&dist(q,order)>7)
   if(!from)return
   for(let j=0,n=Math.round(10*this.m.density);j<n;j++){
     const q=this.field.nearest(from.x+(j%4-1.5)*1.4,from.z-Math.floor(j/4)*1.4,8),u=this.reserve('ash',q.x,q.z,'reserve')
     enlist(u,this.m.seed+j,'wave');u.max=u.hp=108*vigour(u);u.buff=5;u.shield=1.4
   }
 }
 /** Room for a storming party: a place for each man, on one level, near where
  * they come from and never in the player's lap. Fewer places, fewer men. */
 private footing(from:Pt,n:number,space:number,parapet=false){
   const f=this.field,p=this.player,y=f.height(from.x,from.z),found:Pt[]=[]
   const spots:Pt[]=[]
   if(parapet)for(let i=0;i<20;i++)for(const z of [1,-.1,-1.2])for(const way of i?[1,-1]:[1])spots.push(at(from.x+i*1.3*way,z))
   else for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++)spots.push(at(from.x+i*1.35,from.z+j*1.35))
   for(const q of spots.sort((a,c)=>sq(a,from)-sq(c,from))){
     if(found.length>=n)break
     if(!f.walkable(q.x,q.z)||Math.abs(f.height(q.x,q.z)-y)>(parapet?.6:1.6)||!f.clear(from,q))continue
     if(Math.abs(p.y-y)<3&&dist(q,p)<space)continue
     if(this.units.some(v=>v.alive&&Math.abs(v.y-y)<2.4&&sq(v,q)<1.2))continue
     found.push(q)
   }
   return found
 }
 private land(spots:Pt[]){
   spots.forEach((q,j)=>{
     const u=this.reserve('ash',q.x,q.z,'flank')
     enlist(u,this.m.seed+j,'wave');u.max=u.hp=108*vigour(u);u.buff=6;u.shield=1
   })
 }
 /** On Warlord a Breach is short of orders, so each brings a storming party of its own. */
 surge(o:Order,n:number){
   // Along the parapet, up the road to a shut gate, or behind the men already in the court.
   if(o.task==='gate'&&!this.field.open)return this.land([road(10),road(18),road(26)].map(q=>this.footing(q,n,12)).sort((a,c)=>c.length-a.length)[0])
   if(this.field.height(o.x,o.z)>5&&Math.abs(o.z)<3)return this.land(this.footing(o,n,9,true))
   const from=wavePost(this,'ash',o.x,o.z)
   if(from)this.land(this.footing(from,n,12))
 }
 /** Isengard's own rush for the chain while the second charge is hauled up. */
 rushArch(o:Order,n=8){this.land(this.footing(o,n,5,true))}
 flankingWave(order:Order){
   const d=this.d
   if(d.index<1)return
   // Active companies from the bridge and the fallen wall are finite. Refill
   // their roster only as casualties occur, away from the camera and objective.
   const existing=this.units.filter(u=>u.company==='flank'&&u.alive).length
   let n=Math.min(Math.round(22*this.m.density)-existing,Math.round((d.index<4?10:14)*this.m.density))
   if(n<=0)return
   const bridge=order.z>-15
   const refuge=d.held?at(-11,-2):at(8,-27)
   const start=bridge?road(21):refuge
   const extra=bridge?refuge:road(8)
   const positions=[start,extra,road(31),at(FUSE.x,-9)]
   let added=0
   for(let j=0;j<n;j++){
     const origin=positions.find((pt,i)=>(i>0||j<n*.68)&&dist(pt,this.player)>14&&dist(pt,order)>12&&(i!==3||!d.held))
     if(!origin)continue
     const loc=this.field.nearest(origin.x+this.rng.range(-2,2),origin.z+this.rng.range(-2.35,2.35),this.field.height(origin.x,origin.z))
     const u=this.reserve('ash',loc.x,loc.z,'flank')
     enlist(u,this.m.seed+added,'wave');u.max=u.hp=108*vigour(u);u.buff=6;u.shield=1.76;added++
   }
   if(added&&d.index%4===0)this.emit('start',{...start,y:this.field.height(start.x,start.z)},.46)
 }
 /** Whoever holds a captain's post tonight. On a real night the dead and the
  * carried off do not come when called, so a lieutenant may answer. */
 private stander(role:Role){
   if(!this.m.saga)return this.units.find(u=>u.role===role&&!u.player)
   const side=kits[role].side
   return this.units.find(u=>u.namedPost===role&&u.role===role&&u.alive&&!u.player)??
     (this.gone.has(role)?this.units.find(u=>u.side===side&&u.deputy&&u.alive&&!u.player&&u.company!=='sally'&&u.company!=='quarry'):undefined)
 }
 counterAttack(){
   for(const role of ['serin','tor'] as const){
     if(this.player.role===role)continue
     const u=this.stander(role)
     if(!u)continue
     if(!u.alive||dist(u,GATE)>14&&dist(u,this.player)>18&&!u.flight&&!u.link){
       const spot=wavePost(this,'ward',role==='serin'?-24.6:-23.53,role==='serin'?5.8:4.66,u)
       if(spot){this.place(u,spot.x,spot.z);u.arriving=true}
       else if(!u.alive)continue
     }
     u.company='sally';u.shield=2.5;u.buff=10;u.decision=0;u.mounted=false
   }
   for(let j=0;j<8;j++){
     const q=road(21+Math.floor(j/4)*1.72,3-(j%4)*1.7)
     const spot=wavePost(this,'ash',q.x,q.z)
     if(!spot)continue
     const u=this.create('raider',spot.x,spot.z,'reserve',j%4)
     enlist(u,this.m.seed,'wave');u.arriving=true;u.shield=.4
   }
   this.emit('start',{...GATE,y:8},.57)
 }
 sortie(){
   // Every guard brought home puts another man in the saddle.
   const riders=this.m.saga&&this.d.saved+this.d.lost>0?Math.max(3,Math.min(9,4+Math.max(0,this.d.saved-4))-(this.d.hornDenied?3:0)):this.d.hornDenied?5:9
   if(this.m.saga)this.d.turn(this.d.saved+' of 9 guards reached the Hornburg. '+riders+' riders answered the horn.')
   for(let i=0;i<riders;i++){
     const spot=wavePost(this,'ward',-24-(i%3)*2.4,-5-3.8*Math.floor(i/3))
     if(!spot)continue
     const u=this.create('warden',spot.x,spot.z,'column',3)
     u.arriving=true;u.mounted=true
   }
   const captain=this.stander('serin')
   if(captain&&this.player.role!=='serin'){
     if(!captain.alive||dist(captain,KEEP)>24&&dist(captain,this.player)>18&&!captain.flight&&!captain.link){
       const spot=wavePost(this,'ward',-26.4,-13,captain)
       if(spot){this.place(captain,spot.x,spot.z);captain.arriving=true}
     }
     if(captain.alive&&!captain.link&&!captain.flight){
       captain.mounted=true;captain.company='column'
     }
   }
   this.offerRegroup()
 }
 reinforce(){
   // If the player has already reached the ridge, bring the whole
   // formation over a neighbouring saddle. Keep the ranks intact.
   const p=this.player
   const centre=p.z>76&&Math.abs(p.x+13)<25?p.x+(p.x>=-3?-25.5:25.5):-13
   for(let i=0;i<28;i++){
     const x=centre-(i%10-4.5)*2.76,z=90+Math.floor(i/10)*3+this.rng.range(-.67,.67)
     const u=this.create(i===4?'vela':i===5?'rider':'warden',x,z,'rider',i%4);u.mounted=true;u.yaw=u.oldYaw=Math.PI;u.shield=3.2
   }
   // One of the surviving assault troops takes the bowmaster's post
   // against the ridge charge. Reuse an ID so incoming arrows and the
   // two companies' head counts are unchanged.
   const archer=this.units.find(u=>!u.player&&u.side==='ash'&&u.company==='line'&&!u.namedPost&&u.alive&&!u.link&&!u.flight&&!u.mounted)
   if(archer&&!this.units.some(u=>u.namedPost==='rusk')){
     archer.namedPost='rusk';archer.elite=true
     archer.max=194;archer.hp=Math.max(archer.hp,152)
   }
   this.assignCaptains(this.player.role)
   this.offerRegroup()
 }
 drop(u:Fighter,p:Pt){
   const pt=this.field.nearest(p.x,p.z)
   u.flight={points:[{x:u.x,y:u.y,z:u.z},{...pt,y:this.field.height(pt.x,pt.z)}],type:'drop',time:0,duration:.75,passed:0}
   u.link=null;u.act('leap',.75);u.shield=1
 }
 climb(u:Fighter,l:Ladder,dir:1|-1){
   if(!l.locked||u.mounted||u.link||this.time-l.last<(u.player?.28:.91))return false
   // Don't admit another soldier while the player waits at the head or
   // foot. A downwards request must let the last ascending man step off.
   if(!u.player&&this.rung===l.index&&this.time<this.rungUntil)return false
   if(this.units.some(v=>v.link?.index===l.index&&
     (dir!==v.link.dir||Math.abs(v.link.value-(dir===1?0:1))<.19)))return false
   u.link={index:l.index,value:dir===1?0:1,dir};u.act('climb')
   u.approach=cap(Math.hypot(u.x-l.x,u.z-(dir===1?5.34:1.54))/6.4,0,.41)
   const queued=l.queue.indexOf(u.id)
   if(queued>=0)l.queue.splice(queued,1)
   u.yaw=Math.PI;u.guard=0;u.vx=u.vz=0;u.shield=.32;l.last=this.time
   if(u.player){
     this.lastLadder=l.index;this.releaseClimb=true;this.rungUntil=-1
     this.usePrompt='';this.useAmount=0
     this.faceYaw=Math.PI+cap(turn(Math.PI,this.faceYaw),-.98,.98)
     this.facePitch=cap(this.facePitch,-.21,.24)
     if(dir===1&&l.playerAscent!==l.raised)this.earn(8,'Climb')
   }
   return true
 }
 private ascending(u:Fighter,dt:number){
   const c=u.link!,l=this.field.ladders[c.index]
   if(u.player){
     this.faceYaw=Math.PI+cap(turn(Math.PI,this.faceYaw),-1.06,1.06)
     this.facePitch=cap(this.facePitch,-.42,.59)
   }
   if(!l.locked){
     u.shield=0
     this.hit(u,null,u.player?21:58,0)
     if(u.alive)this.drop(u,{x:l.x,z:6.5})
     return
   }
   if(u.approach>0){
     const t=cap(dt/u.approach)
     u.x=mix(u.x,l.x,t);u.z=mix(u.z,c.dir===1?5.34:1.54,t)
     u.approach=Math.max(0,u.approach-dt)
     u.speed=.68;u.stride=(u.stride+dt*1.6)%1
     return
   }
   let step=dt*(1+(u.traits?.climb??0))/(u.player?u.look==='climber'?2.02:2.55:u.assault==='climber'||u.assault==='goblin'?3.12:3.7)
   // Quick climbers match the pace in front instead of overtaking.
   for(const v of this.units){
     if(v===u||v.link?.index!==c.index)continue
     const ahead=c.dir*(v.link.value-c.value)
     if(ahead>0)step=Math.min(step,Math.max(0,ahead-.178))
   }
   const prev=c.value
   c.value=cap(c.value+step*c.dir)
   if(u.player&&prev<.815&&Math.floor(prev*12)!==Math.floor(c.value*12))this.emit('rung',u,.63)
   // The last hand is still occupied. Let a player see a windup on the
   // parapet and regain control in time to turn or raise their guard.
   if(u.player&&c.dir===1&&c.value>.70)u.shield=Math.max(u.shield,.35)
   // Climb outside the wall face. Clear the stone sill before moving to
   // the parapet. A straight line between the two nav cells cuts through it.
   const rise=cap(c.value/.815),over=smooth((c.value-.815)/.185)
   u.x=l.x;u.y=rise*8.63+Math.sin(over*Math.PI)*.31-.63*over*over
   u.z=5.34-rise*1.74-over*2.06
   u.stride=c.value*10.2%1;u.speed=.78
   u.action='climb';u.yaw=Math.PI;u.actionTime+=dt
   if(c.value===1||c.value===0){
     u.link=null;u.act('idle');u.decision=0;u.vz=c.dir*-3.2
     if(u.player){
       this.climbs++
       if(c.dir===1&&l.playerAscent!==l.raised){
         this.earn(22,'Parapet reached');l.playerAscent=l.raised
       }
     }else if(c.dir===1&&u.side==='ash'&&this.phase==='wall'){
       u.surgeLane=l.index
       u.surge=l.index===4?3.8:1.1
       u.shield=Math.max(u.shield,.32)
     }
   }
 }
 private ladders(dt:number){
   for(const l of this.field.ladders){
     if(l.bearing>0||this.phase==='rain')locateLadder(this,l)
     if(this.phase==='rain'||l.bearing>0)continue
     l.cooldown=Math.max(0,l.cooldown-dt)
     updateQueue(this,l)
     if(!l.locked){
       if(l.cooldown>0){l.lift=Math.max(0,l.lift-dt*.84);continue}
       let hands=0
       for(const u of this.units){
         if(u.side==='ash'&&u.alive&&u.y<1&&!u.link&&!u.flight&&!u.stun&&sq(u,l.foot)<15&&++hands===4)break
       }
       l.hands=hands
       if(hands>0){
         l.lift+=dt*(.16+hands*.034+(l.index===4?.11:0))
         if(l.lift>=1){
           l.lift=1;l.locked=true;l.raised++;this.field.invalidate(true)
           this.emit('ladder',{x:l.x,y:8,z:2},1)
         }
       }
     }
     if(l.pushing>0&&(!this.ward||sq(this.player,l.top)>9))l.pushing=Math.max(0,l.pushing-dt)
   }
 }
 private use(i:Input,dt:number,busy:boolean){
   const p=this.player,d=this.d
   this.usePrompt='';this.useAmount=0;this.raiding=null
   if(p.flight||p.link||!p.alive||p.mounted||this.phase==='rain'||d.fallAt>=0)return false
   let l:Ladder|undefined,best=Infinity
   for(const hook of this.field.ladders){
     const range=p.y>=6?sq(hook.top,p):sq(hook.foot,p)
     if(range>=(p.y>=6?8.25:9))continue
     const score=range+(hook.locked?0:10)+(hook.cooldown>0||hook.bearing>0?10:0)
     if(score<best){l=hook;best=score}
   }
   if(l){
     if(p.y>=6&&l.locked&&this.ward){
       this.usePrompt='Hold E  ·  Push ladder'
       const pressing=i.use&&!busy&&p.evade===0
       if(pressing)this.working=l
       l.pushing=cap(l.pushing+dt*(pressing?.72*(1+this.traits.hand):-.44));this.useAmount=l.pushing
       if(l.pushing>=1){
       l.locked=false;l.cooldown=this.d.short?9:13;l.pushing=0;l.queue.length=0;this.field.invalidate(true);this.pushTotal++;this.glory.tally('ladder')
         this.earn(34,'Ladder repelled');this.emit('ladder',{x:l.x,y:8,z:2},1)
         if(d.order?.lane===l.index)d.bonus('ward',.14)
         this.message('Ladder repelled',1.8)
       }
       return i.use
     }
     if(l.locked){
       // Keep the landing clear for combat. Descent is a deliberate action.
       this.usePrompt=p.y>=6?(i.sprint||i.use&&!this.releaseClimb?'Hold E  ·  Climb down':''):'Hold E  ·  Climb ladder'
       if(i.use&&!this.releaseClimb){this.rung=l.index;this.rungUntil=this.time+.84}
       if(this.rung===l.index&&this.time<this.rungUntil){
         if(this.climb(p,l,p.y>=6?-1:1))return true
         this.usePrompt=p.y>=6?'Wait for climbers to clear…':'Waiting for a free rung…'
         return true
       }
     }else if(!this.ward&&p.y<1&&l.cooldown<=0&&l.bearing<=0){
       this.usePrompt='Hold E  ·  Raise ladder';this.useAmount=l.lift
       if(i.use&&!busy&&p.evade===0){
         this.working=l
         l.lift=cap(l.lift+dt*.38);this.earn(5*dt,'Raise ladder');return true
       }
     }
   }
   if(!l||!l.locked)this.rungUntil=-1
   const site=this.glory.at()
   if(site&&(!d.interactable()||sq(p,site)<sq(p,d.order))){
     const working=this.glory.work(site,i.use&&!busy&&p.evade===0,dt)
     if(i.use)return working
   }else if(d.job.work(i.use&&!busy&&p.evade===0))return true
   else if(d.interactable()){
     this.usePrompt='Hold E  ·  '+d.verb();this.useAmount=d.use
     if(i.use){d.interact(dt);return true}
   }
   d.use=Math.max(0,d.use-dt*.9)
   if(p.y>=7.8&&p.z>.1&&p.z<2.1&&p.x> -16&&(!l||!l.locked)){
     if(!this.usePrompt&&i.sprint)this.usePrompt='Shift + E  ·  Drop to the field'
     if(i.use&&i.sprint){this.drop(p,at(p.x,5.8));return true}
   }
   if(this.canSlide)this.usePrompt=Math.cos(i.yaw)<-.38?'F  ·  Shield slide':'Face downhill to slide'
   return false
 }
 private control(i:Input,dt:number){
   const p=this.player
   this.faceYaw=i.yaw;this.facePitch=i.pitch;this.advancing=false
   p.counter=Math.max(0,p.counter-dt)
   p.steady=p.role==='kesh'&&i.block&&p.stun<=0&&p.evade<=0?Math.min(1,p.steady+dt):0
   p.precise=false
   if(p.stun>0){
     // The short recoil is committed, including the special and dodge keys.
     // Looking around stays live throughout it.
     this.usePrompt='';this.useAmount=0;p.guard=0;breathe(p,dt,this.ease)
     p.actionTime+=dt;p.speed*=.74
     this.field.move(p,p.vx*dt,p.vz*dt)
     return
   }
   breathe(p,dt,this.ease)
   if(i.heavy)this.heavyAt=this.time
   if(i.choose)this.select(i.choose)
   if(i.bow&&!ranged(p.role)&&!p.link&&!p.chargeTime&&p.action!=='cast'){p.bow=!p.bow;p.act('idle');p.guard=0}
   if(i.mount&&this.mountReady&&!p.link&&!p.flight){
     saddle(p,!p.mounted);this.emit('mount',p,.95)
     if(this.time>this.mountWard){p.shield=Math.max(p.shield,.68);this.mountWard=this.time+3}
   }
   if(i.secondary&&this.rallyAvailable&&!this.d.carried&&!this.canSlide){
     const role=p.role,mount=p.mounted
     const hp=p.hp,cd=p.cool
     this.deployPlayer('order',role);p.hp=hp;p.cool=cd;saddle(p,mount&&this.mountReady)
     this.message('Rejoined your company',1.6);return
   }
   if(i.secondary&&this.canSlide){
     if(Math.cos(i.yaw)>=-.38){this.message('Face downhill to slide',1.08);return}
     this.focus=null;p.guard=0;p.steady=0;p.precise=false;this.usePrompt=''
     this.emit('roll',p,.69).source=p.id
     p.flight={type:'slide',time:0,duration:cap((22+p.z)/10,.52,1.7),points:[{x:p.x,y:p.y,z:p.z},{x:p.x,y:0,z:-22}],passed:0}
     p.act('slide',p.flight.duration);p.dash=5.5;return
   }
   if(i.ability&&p.cool<=0&&this.phase!=='rain'&&!p.evade)power(this,i.yaw)
   if(p.flight)return
   let busy=animateAttack(this,p,dt,i)
   const using=this.use(i,dt,busy)
   if(p.link||p.flight)return
   if(i.block&&!this.aiming&&!busy&&!using){
     if(!p.guard){p.flurry=this.time-p.guardEnd<.5;p.caught=false}
     p.guard+=dt;p.action='block';p.yaw=i.yaw
   }else{
     if(p.guard)p.guardEnd=p.caught?-10:this.time
     p.guard=0
   }
   const sy=Math.sin(i.yaw),cy=Math.cos(i.yaw)
   const size=Math.hypot(i.forward,i.right)
   const x=(sy*i.forward+cy*i.right)/Math.max(1,size),z=(cy*i.forward-sy*i.right)/Math.max(1,size)
   if(i.evade&&p.dash<=0&&!p.mounted&&!using){
     const dir=size>0?Math.atan2(x,z):i.yaw+Math.PI
     const spent=p.winded,leap=spent?11:17
     spend(p,COST.dodge)
     p.vx=Math.sin(dir)*leap;p.vz=Math.cos(dir)*leap;p.evade=spent?.2:.32;p.dash=1.85*(1-this.traits.wind);p.guard=0
     this.emit('roll',p,.8);p.act('idle');busy=false
   }
   const bow=this.aiming
   this.focus=bow?bestAim(this,i.yaw,i.pitch,i.pivot):bestMelee(this,p,i.yaw,targetReach(p),attackCone(p))
   // A press lands a moment early as often as not. Remember it for a beat.
   const heavy=this.time-this.heavyAt<.3&&!p.mounted&&!p.winded&&p.action!=='shoot'
   // Up close the big blow is a shove with whatever is in hand.
   if(heavy&&p.bow&&!busy)p.bow=false
   // Asked for in the middle of a cut, it follows that cut.
   if(p.action==='swing'&&!p.heavy&&!p.winded&&!p.mounted&&!i.block&&!i.evade&&this.time-this.heavyAt<.3)this.heavyAt=this.time
   if((i.attack||heavy)&&!busy&&!using&&!p.chargeTime&&this.phase!=='rain'&&!p.guard&&p.evade===0){
     startAttack(this,p,this.focus,bow&&!heavy,i.yaw,i.pitch,heavy);if(p.heavy||p.riposte)this.heavyAt=-10
     busy=p.action==='swing'||p.action==='shoot'
   }
   if(!busy&&!p.guard){
     p.action=p.mounted?'ride':'idle'
     const orient=this.working?face(p,forkPoint(this.working,this.time,!this.ward)):
       bow||using||size<.05?i.yaw:Math.atan2(x,z)
     if(!p.mounted)p.yaw+=turn(p.yaw,orient)*cap(dt*16)
     p.aim=bow?-i.pitch:0
   }
   let speed=p.kit.speed*(1+this.traits.speed)*(i.sprint?1.43:1)
   if(this.d.carried)speed*=.83
   speed*=using?.12:p.guard?.43:bow&&i.block?.47:busy?.55:p.evade>0?.56:1
   const ox=p.x,oz=p.z
   const motion=p.mounted?ride(this,i,dt,busy):{x:x*speed,z:z*speed}
   this.field.move(p,(motion.x+p.vx)*dt,(motion.z+p.vz)*dt)
   this.crowd.separate(p,dt)
   const moved=Math.hypot(p.x-ox,p.z-oz)
   p.speed=mix(p.speed,cap(moved/dt/(p.mounted?10:5.6)),.36)
   const old=p.stride;p.stride=(p.stride+strideDelta(p,moved))%1
   if(p.mounted){
     const beats=hoofContacts(old,p.stride,p.speed)
     for(let k=0;k<4;k++)if(beats&1<<k){
       const sn=Math.sin(p.yaw),cs=Math.cos(p.yaw),sx=k%2?-.19:.19,sz=k<2?.84:-.34
       const v={x:p.x+sx*cs+sz*sn,y:p.y,z:p.z-sx*sn+sz*cs}
       this.emit('hoof',v,(k<2?.41:.32)+p.speed*.37)
     }
   }else if(Math.floor(old*2)!==Math.floor(p.stride*2)&&p.speed>.18)this.emit('foot',p,.35+p.speed*.32)
   const o=this.d.order
   if(o&&moved>.015&&dist(p,o)<dist({x:ox,z:oz},o))this.advancing=true
   if(p.mounted)mountedContact(this,p,moved,dt)
 }
 step(i:Input=neutral(this.faceYaw,this.facePitch)){
   if(this.d.result&&!this.scene)return
   const dt=STEP;this.tick++;this.time=this.tick*dt
   if(this.scene){if(!this.stage.run(dt))return;i=neutral(this.faceYaw,this.facePitch)}
   if(this.player.alive&&(i.forward||i.right||i.attack||i.heavy||i.block||i.use||i.evade||i.secondary||i.ability||i.mount))this.lastEffort=this.time
   if(!i.use)this.releaseClimb=false
   this.feedback=Math.max(0,this.feedback-dt*2.1);this.impact=Math.max(0,this.impact-dt*2.3)
   while(this.effects.length&&this.time-this.effects[0].t>7)this.effects.shift()
   if(this.time>this.nextBolt&&this.d.dawn<.58){
     this.emit('thunder',{...FUSE,y:50},.6);this.nextBolt=this.time+this.rng.range(26,48)
   }
   this.working=null
   const d=this.d
   this.d.update(dt);this.ladders(dt);this.crowd.prepare();updateDuel(this)
   for(const u of this.units){
     u.px=u.x;u.py=u.y;u.pz=u.z;u.oldYaw=u.yaw;u.priorStride=u.stride
     if(!u.alive){
       const lain=u.dead
       u.dead+=dt;u.actionTime+=dt;u.hurt=Math.max(0,u.hurt-dt)
       this.aftermath.rest(u,lain)
       if(u.slung&&u.dead<.5){this.field.move(u,u.vx*dt,u.vz*dt);u.vx*=.86;u.vz*=.86}
       if(u.dead>=u.respawn){
         if(u.player){
           if(this.scene)continue
           if(!this.lives&&d.fallAt<0){d.finish(true);break}
           this.spared=false;this.deployPlayer('order',soldier(this.m.side))}
         else this.reinforcement(u)
       }
       continue
     }
     u.timeAlive+=dt
     u.surge=Math.max(0,u.surge-dt)
     u.shield=Math.max(0,u.shield-dt);u.stun=Math.max(0,u.stun-dt)
     u.hurt=Math.max(0,u.hurt-dt);u.buff=Math.max(0,u.buff-dt);u.dash=Math.max(0,u.dash-dt)
     if(!u.player)steadyOn(this,u,dt)
     u.cd=Math.max(0,u.cd-dt);u.cool=Math.max(0,u.cool-dt);u.evade=Math.max(0,u.evade-dt)
     if(u.player&&this.time-u.injury>5)this.heal(u,dt*(hero(u.role)?7:9))
     if(u.player&&this.traits.regen)this.heal(u,dt*this.traits.regen)
     if(u.player&&this.time<this.glory.fedUntil)this.heal(u,dt*3)
     if(u.burning>0){this.glory.burn(u,dt);if(!u.alive)continue}
     if(u.crewSlot>=0)bearLadder(u,this.field.ladders[u.lane],dt)
     else if(u.flight){if(u.player)breathe(u,dt,this.ease);updateFlight(this,u,dt,u.player?i:undefined)}
     else if(u.link){if(u.player)breathe(u,dt,this.ease);this.ascending(u,dt)}
     else if(u.player)this.control(i,dt)
     else if(u.away>0)this.stage.leave(u,dt)
     else if(u.active)this.crowd.run(u,dt)
     else if((this.tick+u.id)%3===0)this.crowd.run(u,dt*3)
     const movedX=u.x-u.px,movedZ=u.z-u.pz
     u.yawRate=mix(u.yawRate,cap(turn(u.oldYaw,u.yaw)/dt,-7,7),.31)
     if(movedX*movedX+movedZ*movedZ>.00013){
       const walk=turn(u.yaw,Math.atan2(movedX,movedZ))
       u.dx+=.25*(Math.sin(walk)-u.dx);u.dz+=.25*(Math.cos(walk)-u.dz)
     }
     u.vx*=.836;u.vz*=.836
   }
   updateShots(this,dt);this.aftermath.update();this.glory.update();this.herald.update();this.stage.after()
 }
 state(){
   const p=this.player,d=this.d
   return {time:this.time,phase:d.phase,phaseTime:d.elapsed,order:d.index,objective:d.objective(),result:d.result,look:p.look,name:p.kit.name,
     roles:this.heroes,role:p.role,hp:p.hp,max:p.max,position:[p.x,p.y,p.z],yaw:this.faceYaw,pitch:this.facePitch,
     link:p.link,action:p.action,aiming:this.aiming,mounted:p.mounted,unlocked:this.unlocked,renown:this.renown,
     cooldown:p.cool,gallop:p.gallop,charge:p.charge,swaps:this.swaps,kills:this.kills,deaths:this.deaths,climbs:this.climbs,pushes:this.pushTotal,firstUnlock:this.firstUnlock,
     gate:d.gateHP,open:this.field.open,breach:this.field.broken,runner:d.courier?.hp,stopped:d.intercept,visits:d.visited,
     active:this.crowd.full,squads:this.crowd.medium,all:this.units.length,evacuated:d.saved,lost:d.lost,treated:d.treated,carrying:d.carried,barred:d.barred,orders:d.ledger.length,raids:d.raids,raidTarget:d.raidTarget,resolve:d.resolve,rank:this.rank.rank,choices:this.choices,heroCost:this.heroCost,gained:this.gained,score:d.score,seed:this.m.seed}
 }
}
