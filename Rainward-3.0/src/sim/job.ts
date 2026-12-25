import {at,cap,dist,sq,STEP,type Fighter,type Pt,type Side} from './core'
import {GATE,SIDE_ARCH} from './field'
import {road,roadScale,roadX,roadY} from './roads'
import {enlist,vigour} from './muster'
import {Postern,WINCH} from './postern'
import type {Spoil} from './saga'
import type {Battle} from './battle'

/** Where the ram stands to swing, and where it waits at the start of a night.
 * Both are the middle of its frame, measured along the causeway. */
export const PARK=7.04,DEPOT=32
/** It keeps to one side of the road, so there is room to fight beside it. */
export const RAM_LANE=-3.12
/** Half its width and length, with a little air. */
export const RAM_SIDE=1.12,RAM_LENGTH=2.95
/** Seconds between blows on the gate with a full crew, and what each one does. */
const SWING=5,BLOW=7
/** Seconds of steady work to set it alight. */
const KINDLE=6
const CREW=6
const posts:[lane:number,back:number][]=[[1.62,-1.5],[1.62,.2],[1.62,1.9],[.85,3.75],[-.1,3.75],[-.95,3.75]]
export const ramAt=(z:number)=>road(z,RAM_LANE)
export const ramYaw=(z:number)=>Math.atan((ramAt(z+.4).x-ramAt(z-.4).x)/.8)

const names:Record<Side,string[]>={
 ash:['Free the crew','Bring up the ram','Slip in by the goat stair','Break the gate'],
 ward:['Open the lock-up','Cut down the crew','Burn the ram']
}
/** One long piece of work in the middle of the night, made of steps that need
 * each other: a crew, a road, a way in and a gate. Isengard's player does it and Rohan's
 * player stops it. Whoever wins has settled the gate for the rest of the siege. */
export class Job{
 /** Tonight has one. Without it the ram stands at the gate from the start. */
 on=false
 z=PARK
 burn=0;burnt=false;cleared=false
 winner:Side|null=null
 endedAt=-1
 /** Rohan's arrows: silenced for good, or handed out to its own bowmen. */
 quiet=false;fletched=false
 /** The player has hold of the ram. */
 hauling=false
 step=0
 private began=-1;private volleyAt=0;private callAt=0;private sallyAt=0;private reserves=0
 private worked=0;private arrived=false;private touched=-10
 private creepAt=0;private pried=0
 readonly slip:Postern
 constructor(private b:Battle){this.slip=new Postern(b)}
 /** At the gate, with nothing left to do but swing. */
 private get breaking(){return this.arrived&&!this.slip.live}
 get live(){return this.b.d.order?.task==='ram'}
 get steps(){return names[this.b.m.side]}
 get spot(){return ramAt(this.z)}
 /** It is in the way wherever it stands, unless the ground already knows it. */
 get solid(){return this.on&&!this.cleared&&!this.b.field.parked}
 get cages(){return this.b.spoils.filter(s=>s.region==='job'&&s.kind==='cage'&&s.state!=='done')}
 get crew(){return this.b.units.filter(u=>u.company==='crew'&&u.alive)}
 /** Those with a hand on it. */
 private hands(){return this.crew.filter(u=>sq(u,this.post(u))<2.6).length}
 /** Where one of the crew takes hold. */
 post(u:Fighter):Pt{
   const [lane,back]=posts[u.lane%CREW],q=this.spot,a=ramYaw(this.z)
   return at(q.x+Math.cos(a)*lane+Math.sin(a)*back,q.z-Math.sin(a)*lane+Math.cos(a)*back)
 }
 /** Where the fight round the ram draws men to. */
 rally(u:Fighter):Pt{
   const k=u.id%5
   return u.side==='ward'?road(Math.max(4.8,this.z-1.5+k*.8),RAM_LANE+2.9+(k%3)*.7):road(Math.max(5,this.z-4+k*.7),-.4+(k%3)*1.7)
 }
 /** Set the ram back down the road and put the sites of the job in place. */
 prepare(sites:Spoil[]){
   const b=this.b
   this.on=true;this.z=DEPOT;b.field.parked=false;b.field.rebuild()
   for(let i=b.spoils.length;i--;)if(sites.some(s=>s.region==='job'&&sq(s,b.spoils[i])<9))b.spoils.splice(i,1)
   b.spoils.push(...sites)
 }
 begin(){
   const b=this.b
   this.began=b.time;this.step=0
   this.volleyAt=b.time+8;this.callAt=b.time+8;this.sallyAt=b.time+(b.ward?14:20);this.creepAt=b.time+45
   this.reserves=b.ward?{story:3,soldier:6,warlord:9}[b.challenge]:99
   b.d.ram=0
   b.offerRegroup()
   if(b.ward){
     for(let i=0;i<5;i++)this.press(null)
     b.d.speak('serin','They are bringing up the ram! Get men out on that road before it reaches the gate!',5)
     b.message('Stop the ram',3,'chapter')
   }else{
     b.d.speak('vark','The ram has no crew. They are locked up below the causeway. Get them out!',5)
     b.message('Bring up the ram',3,'chapter')
   }
 }
 /** Another man for the crew: one from the ranks nearby, or a new one behind it. */
 private press(from:Fighter|null){
   const b=this.b,used=new Set(this.crew.map(u=>u.lane)),slot=posts.findIndex((_,i)=>!used.has(i))
   if(slot<0)return null
   let u=from
   if(!u){
     const q=b.field.nearest(...this.behind(slot),b.field.height(...this.behind(slot)))
     u=b.reserve('ash',q.x,q.z,'crew');enlist(u,b.m.seed+slot,'line')
     if(u.assault==='bowman')u.assault='raider'
   }
   u.company='crew';u.lane=slot;u.fixed=false;u.post=null;u.shield=1.2;u.decision=0;u.target=-1
   u.max=u.hp=112*Math.max(1,vigour(u))
   return u
 }
 private behind(slot:number):[number,number]{const q=road(Math.min(36,this.z+4),RAM_LANE+1+slot%3);return [q.x,q.z]}
 /** The doors of a lock-up are open. */
 freed(s:Spoil,inside:Fighter[]){
   const b=this.b
   if(s.kind==='arrows'){
     if(b.ward)this.fletched=true;else this.quiet=true
     return
   }
   if(b.ward){for(const u of inside)u.company='band';return}
   for(const u of inside)if(!this.press(u)){u.company='band';u.shield=1}
   const left=this.cages.length
   b.d.speak('vark',left?'To the ram, both of you! There are more in the next cage.':'That is all of them. Push!',3.5)
 }
 /** What the player can do with his hands here, if anything. */
 handle():string{
   const b=this.b,p=b.player
   if(!this.live||this.winner||!p.alive)return ''
   if(this.slip.live)return this.slip.handle()
   if(p.mounted||Math.abs(p.y-roadY(this.z))>1.8||this.gap(p)>1.9)return ''
   if(b.ward)return this.hands()<=1?'Set fire to the ram':''
   return this.breaking?'Swing the ram':this.step===1?'Put your shoulder to it':''
 }
 /** How far from its side somebody stands. */
 private gap(p:Pt){
   const [x,z]=this.local(p)
   return Math.hypot(Math.max(0,Math.abs(x)-RAM_SIDE),Math.max(0,Math.abs(z)-RAM_LENGTH))
 }
 private local(p:Pt):[number,number]{
   const q=this.spot,a=ramYaw(this.z),dx=p.x-q.x,dz=p.z-q.z
   return [dx*Math.cos(a)-dz*Math.sin(a),dx*Math.sin(a)+dz*Math.cos(a)]
 }
 /** A step sideways or back for whoever is inside it. */
 shove(u:Fighter):Pt|null{
   if(!this.solid||Math.abs(u.y-roadY(this.z))>1.8)return null
   const [x,z]=this.local(u),dx=RAM_SIDE+.25-Math.abs(x),dz=RAM_LENGTH+.25-Math.abs(z)
   if(dx<=0||dz<=0)return null
   // The kerb is close on one side. Always out towards the open road.
   const a=ramYaw(this.z),sx=dx<dz||z<0?RAM_SIDE+.25-x:0,sz=sx?0:dz
   return at(Math.cos(a)*sx+Math.sin(a)*sz,-Math.sin(a)*sx+Math.cos(a)*sz)
 }
 /** The player's hands are on it. Returns true while they are. */
 work(pressing:boolean){
   if(this.live&&this.slip.live)return this.slip.use(pressing)
   const b=this.b,what=this.handle()
   if(!what)return false
   b.usePrompt='Hold E  ·  '+what;b.useAmount=b.ward?this.burn:this.breaking?b.d.ram:this.along
   if(!pressing)return false
   this.touched=b.time
   if(b.ward){
     this.burn=Math.min(1,this.burn+STEP*(1+b.traits.hand)/KINDLE)
     if(b.tick%14===0){const q=this.spot;b.emit('fire',{...q,y:roadY(this.z)+.6},.35)}
   }
   return true
 }
 /** Share of the road behind it. */
 get along(){return cap((DEPOT-this.z)/(DEPOT-PARK))}
 /** Where the player should go now. */
 target():Pt{
   if(this.slip.live)return this.slip.target()
   const p=this.b.player,cage=this.cages.sort((s,v)=>sq(s,p)-sq(v,p))[0]
   if(this.step===0&&cage)return cage
   const q=this.spot,a=ramYaw(this.z)
   // The open side of it, where there is something to take hold of.
   return this.b.ward||!this.arrived?at(q.x+Math.cos(a)*2.3,q.z-Math.sin(a)*2.3):at(q.x+2.4,q.z+1)
 }
 hint(){
   if(this.slip.live)return this.slip.hint()
   const b=this.b,n=this.hands(),caged=this.cages.length
   if(b.ward){
     if(this.step===0)return 'Hold E at the lock-up. The men inside will fight for you. The ram is '+Math.ceil((this.z-PARK)*1.25)+' m from the gate.'
     if(this.step===1)return 'Go out by the side arch. Cut down the crew. '+n+' still on the ram.'
     return 'The crew is down. Hold E beside the ram to burn it.'
   }
   if(this.step===0)return 'Hold E at a lock-up below the causeway. Its guards will not give it up.'
   if(this.step===1)return !n?'Nobody is on the ram. Hold on, more are coming.':this.held()?'Guards are blocking the ram. Clear them off.':
     n+' on the ram. Stay with it, or hold E to push.'+(caged?' Two more in every lock-up.':'')
   return this.held()?'Guards are on the ram. Drive them off.':'Hold E to swing with the crew. Watch for guards from the side arch.'
 }
 /** Enemies of the ram close enough to stop it. */
 private held(){
   const b=this.b;let n=0
   for(const u of b.units)if(u.side==='ward'&&u.alive&&!u.link&&u.company!=='captive'&&Math.abs(u.y-roadY(this.z))<1.8&&this.gap(u)<2.3)n+=u.player?2:1
   return n
 }
 get left(){return Math.max(0,Math.ceil(this.b.d.order.seconds-(this.b.time-this.began)))}
 update(dt:number){
   const b=this.b,d=b.d,p=b.player,o=d.order
   if(this.winner)return
   const hands=this.hands(),held=this.held(),near=p.alive&&this.gap(p)<9&&Math.abs(p.y-roadY(this.z))<2.5
   this.hauling=!b.ward&&b.time-this.touched<.1
   if(this.slip.live&&b.contributing&&this.slip.inside){d.participation+=dt;b.earn(dt*2.4,'The goat stair')}
   if(b.contributing&&(near||this.step===0&&dist(p,this.target())<8)){d.participation+=dt;b.earn(dt*2.4,'The ram')}
   if(!b.stress){
     this.slip.update(dt)
     this.follow(near,hands)
     this.enemies(near)
     if(!this.arrived)this.roll(dt,hands,held,near)
     else this.batter(dt,hands,held,near)
     // A ram with nobody to defend it does not stand for long.
     if(!b.ward&&this.step>0&&!hands&&held>1)this.burn+=dt/16
     else if(!b.ward)this.burn=Math.max(0,this.burn-dt*.05)
   }
   const q=this.target();o.x=q.x;o.z=q.z
   d.ash=Math.min(.99,this.step===0&&!b.ward?0:.08+this.along*.42+(this.arrived?.5*(1-d.gateHP/100):0))
   d.ward=Math.min(.99,Math.max(this.burn,(b.time-this.began)/o.seconds))
   if(b.stress)return
   if(b.field.open)this.settle('ash')
   else if(this.burn>=1||!this.left)this.settle('ward')
 }
 private follow(near:boolean,hands:number){
   const b=this.b,was=this.step
   if(b.ward){
     const opened=b.spoils.some(s=>s.region==='job'&&s.kind==='cage'&&s.state==='done')
     if(this.step===0&&(opened||near||this.along>.45))this.step=1
     if(this.step>0)this.step=hands<=1&&this.crew.length<=1?2:1
   }else{
     // They come up on their own if the cages are left alone, but late.
     if(this.step===0&&this.crew.length>1)this.step=1
     if(this.arrived)this.step=this.slip.live?2:3
   }
   if(this.step>was&&(b.ward?this.step===2:this.step!==2))b.message(this.steps[this.step],2.4,'chapter')
 }
 private roll(dt:number,hands:number,held:number,near:boolean){
   const b=this.b
   if(!hands)return
   const pace=(.16+.055*hands+(this.hauling?.2:0))*(held>=3?0:held?.35:1)*(b.ward||near?1:.4)
   const slope=Math.tan(ramYaw(this.z))
   const was=this.spot
   this.z=Math.max(PARK,this.z-dt*pace/Math.sqrt(1+slope*slope))
   // Whoever pushes walks with it.
   if(this.hauling)b.field.move(b.player,this.spot.x-was.x,this.spot.z-was.z)
   this.worked+=dt*pace
   if(this.worked>1.5){this.worked=0;b.emit('foot',{...this.spot,y:roadY(this.z)},.9)}
   if(this.z>PARK)return
   this.arrived=true;b.field.parked=true;b.field.rebuild();b.d.ram=0
   for(const u of b.units)if(u.alive&&!b.field.walkable(u.x,u.z))b.field.restoreFooting(u)
   if(!b.ward)this.slip.begin()
   b.ward?b.d.speak('tor','It is at the gate! Burn it, before it finds the hinges!',4):0
 }
 private batter(dt:number,hands:number,held:number,near:boolean){
   const b=this.b,d=b.d
   if(!hands&&!this.hauling)return
   d.ram+=dt/SWING*(.4+.1*hands)*(this.hauling?1.8:1)*(held>=3?.15:held?.5:1)*(b.ward||near?1:.4)
   if(d.ram<1)return
   d.ram=0;d.lastRam=b.time
   // While it is barred from inside the gate only groans.
   d.gateHP=Math.max(this.slip.live?Math.min(d.gateHP,70):0,d.gateHP-BLOW-(this.hauling?2:0))
   b.emit('gate',{...GATE,y:9},.85)
   if(near)b.impact=Math.max(b.impact,this.hauling?.4:.22)
   if(this.hauling)b.earn(4,'Blow landed')
   d.settleGate()
 }
 /** Arrows at the crew, new hands for it, and guards from the side arch. */
 private enemies(near:boolean){
   const b=this.b,crew=this.crew
   if(b.time>=this.volleyAt){
     this.volleyAt=b.time+(b.ward?4.5:5.5)
     const under=crew.filter(u=>sq(u,this.post(u))<6)
     if(this.z<27&&under.length&&(b.ward?this.fletched:!this.quiet))this.volley(under[b.rng.int(under.length)])
   }
   if(b.time>=this.callAt){
     const short=crew.length<(b.ward?5:2)
     this.callAt=b.time+(b.ward?9:7)
     if(short&&this.reserves>0&&(b.ward||this.step>0||b.time-this.began>55)){
       const y=roadY(this.z)
       const u=b.units.filter(v=>v.side==='ash'&&!v.player&&v.alive&&!v.elite&&!v.link&&!v.flight&&!v.fixed&&!v.mounted&&v.crewSlot<0&&v.look!=='troll'&&v.look!=='bowman'&&
         ['line','bridge','reserve','ramguard'].includes(v.company)&&Math.abs(v.y-y)<3&&sq(v,this.spot)<18*18).sort((v,w)=>sq(v,this.spot)-sq(w,this.spot))[0]
       if(u||b.ward){this.press(u??null);this.reserves--}
     }
   }
   if(b.ward)this.creep()
   if(b.time<this.sallyAt)return
   if(b.ward){this.sallyAt=b.time+26;this.send('ash',3);return}
   if(this.step===0){this.sallyAt=b.time+3;return}
   this.sallyAt=b.time+(this.arrived?17:21)
   this.send('ward',{story:3,soldier:5,warlord:7}[b.challenge])
   if(this.arrived&&near)b.say('Uruk sergeant','More of them from the side arch! Keep them off the crew!',3)
 }
 /** Isengard knows of the goat stair too. A few come up it for the winch. */
 private creep(){
   const b=this.b,d=b.d
   if(this.pried<0||b.time<this.creepAt)return
   if(!b.field.postern){
     b.field.postern=true;b.field.rebuild()
     for(let i=0,n={story:3,soldier:4,warlord:6}[b.challenge];i<n;i++){
       const q=b.field.nearest(-41.6+(i%2?.5:-.5),21+i,0),u=b.reserve('ash',q.x,q.z,'creeper')
       enlist(u,b.m.seed+i,'line');u.lane=i%4
     }
     b.say('Lookout','Raiders on the goat stair, west of the gate tower! They want the winch!',5);b.message('Raiders at the postern',3,'turn')
     return
   }
   const men=b.units.filter(u=>u.company==='creeper'&&u.alive)
   if(!men.length){this.pried=-1;b.earn(20,'Postern held');return}
   if(!men.some(u=>sq(u,WINCH)<9))return
   this.pried+=STEP
   if(this.pried<8)return
   this.pried=-1;d.gateHP=Math.min(d.gateHP,60)
   b.emit('gate',{...WINCH,y:9},1.1);d.speak('tor','They have cut the winch! The bar is down!',4)
 }
 private send(side:Side,n:number){
   const b=this.b,from=side==='ward'?at(SIDE_ARCH,-1.5):road(Math.min(36,this.z+7),2)
   if(b.units.filter(u=>u.company==='ramguard'&&u.alive).length>10)return
   for(let i=0;i<n;i++){
     const q=side==='ward'?at(from.x+(i%2?.5:-.5),from.z-i*1.1):at(from.x+(i%3-1)*1.3,from.z+Math.floor(i/3)*1.3)
     const spot=b.field.nearest(q.x,q.z,b.field.height(from.x,from.z))
     if(Math.abs(b.player.y-b.field.height(spot.x,spot.z))<3&&dist(spot,b.player)<6)continue
     const u=b.reserve(side,spot.x,spot.z,'ramguard')
     if(side==='ash')enlist(u,b.m.seed+i,'bridge')
     u.buff=4
   }
 }
 private volley(u:Fighter){
   const b=this.b,p=b.player,from={x:GATE.x+(b.tick%2?3:-3),y:14.6,z:1.4}
   b.emit('arrow',from as Fighter,1,{x:u.x,y:u.y+1.1,z:u.z})
   if(!b.ward&&p.alive&&p.guard>0&&dist(p,u)<2.6){
     b.emit('parry',{...p,y:p.y+1.4} as Fighter,.7);b.earn(8,'Arrow stopped')
     return
   }
   const harm=b.ward?46:{story:22,soldier:30,warlord:40}[b.challenge]*b.sign.arrows
   b.hit(u,null,harm,0,false,true)
 }
 private settle(winner:Side){
   const b=this.b,d=b.d,mine=winner===b.m.side
   this.winner=winner;this.endedAt=b.time;this.hauling=false;this.slip.dismiss()
   if(winner==='ward'){
     this.burnt=true;d.ram=0;d.gateHP=Math.max(d.gateHP,60)
     const q={...this.spot,y:roadY(this.z)}
     b.emit('fire',q as Fighter,1.6);b.aftermath.burn(q,2.6)
     d.turn('The ram was burned on the causeway. The gate had no more to fear from it.')
     b.ward?d.speak('tor','Look at it burn! Let them knock with their heads now!',5):d.speak('vark','The ram is gone! Then it is ladders and blood.',5)
   }else{
     d.turn('The ram broke the gate. The host came in by the front door.')
     b.impact=1;b.pause(.08)
   }
   if(mine){b.earn(70,b.ward?'Ram burned':'Gate broken');b.glory.gain(60)}
   b.message(winner==='ward'?'The ram burns':'The gate is broken',3.6,'chapter')
   for(const u of b.units)if(['crew','ramguard','creeper'].includes(u.company)&&!u.player){u.company='reserve';u.lane%=4;u.decision=0}
   d.mark(winner,'The ram')
   if(d.fallAt<0)d.advance()
 }
 /** Nobody rides out over a wreck. It is dragged off once the fight has moved in. */
 clear(){if(this.burnt&&!this.b.field.parked)this.cleared=true}
}
export const inside=(b:Battle,s:Spoil)=>b.units.filter(u=>u.company==='captive'&&u.alive&&u.post?.x===s.x&&u.post.z===s.z)
/** Two men behind the bars of every lock-up. The random stream is left alone. */
export function lockUp(b:Battle){
 const seed=b.rng.seed
 for(const s of b.spoils)if(s.kind==='cage')for(const k of [-1,1]){
   const u=b.create(b.ward?'warden':'raider',s.x,s.z,'captive',k+1)
   // The floor of the cage is level and turned the way the door faces.
   const x=k*.3,z=.12
   u.place(s.x+Math.cos(s.yaw)*x+Math.sin(s.yaw)*z,s.y+.1,s.z-Math.sin(s.yaw)*x+Math.cos(s.yaw)*z,s.yaw+k*.25)
   if(u.side==='ash')u.assault='raider'
   u.fixed=true;u.post=at(s.x,s.z);u.max=u.hp=112
 }
 b.rng.seed=seed
}
