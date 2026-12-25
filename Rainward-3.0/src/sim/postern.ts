import {at,cap,dist,sq,STEP,type Fighter,type Pt} from './core'
import {onGoat} from './field'
import type {Battle} from './battle'

/** Where the stair starts, where its grille is lifted, and what it is all for. */
export const FOOT=at(-41.6,22),DOOR=at(-41.6,2.9),WINCH=at(-21,-5.6)
/** Each picket walks between two places and looks one way at both. */
const beats:[from:Pt,to:Pt,look:number,stay:number][]=[
 [at(-41.4,-2.4),at(-38.6,-6.6),Math.PI,6.5],
 [at(-37,-8.6),at(-30.5,-7.2),-1.2,7.5],
 [at(-29.4,-11.4),at(-24,-9.4),2.4,8],
 [at(-21.4,-7.8),at(-21.4,-7.8),Math.PI,9]
]
/** How far a picket sees, and half the width of what he sees as a cosine. */
const SIGHT=9.5,CONE=.5,RUN=5.2
/** Seconds of work at the grille, on a man's throat and at the winch. */
const LIFT=1.3,HUSH=.35,CUT=2.2
/** If the player will not go, somebody else does, late and with less to show for it. */
const PATIENCE=75

/** The way in that the garrison forgot. While the ram knocks at the front, the
 * player goes up a goat stair west of the causeway, past the pickets in the
 * high court, and lets down the bar of the gate from the inside. */
export class Postern {
 live=false;raised=false;done=false
 /** Cut by the player's own hand, and nobody saw him. */
 clean=false
 /** How sure they are that somebody is there, 0 to 1. */
 alert=0
 work=0
 private began=0;private worked=0
 constructor(private b:Battle){}
 get open(){return this.b.field.postern}
 get pickets(){return this.b.units.filter(u=>u.company==='picket'&&u.alive)}
 /** The player is where the pickets might see him. */
 get inside(){const p=this.b.player;return p.y>5&&p.z<4&&p.x< -17.5||onGoat(p.x,p.z,.3)}
 /** The rest of the garrison has eyes only for the gate. */
 get hidden(){return this.live&&!this.raised&&this.inside}
 begin(){
   const b=this.b,seed=b.rng.seed
   this.live=true;this.began=b.time
   beats.forEach(([from,,look],i)=>{
     const u=b.create('warden',from.x,from.z,'picket',i)
     u.arriving=true;u.yaw=u.oldYaw=look
   })
   b.rng.seed=seed
   b.d.speak('vark','The gate is barred from inside. There is an old goat stair west of the road. Go up it, and keep quiet!',6)
   b.message('Slip in by the goat stair',3,'chapter')
   b.offerRegroup()
 }
 /** The place a picket keeps, or the noise he runs to. */
 post(u:Fighter):Pt{
   const b=this.b
   if(this.raised)return b.player.alive&&this.inside?at(Math.round(b.player.x/2)*2,Math.round(b.player.z/2)*2):WINCH
   const [from,to,,stay]=beats[u.lane%beats.length]
   return Math.floor((b.time-this.began+u.lane*2.3)/stay)%2?to:from
 }
 look(u:Fighter){return beats[u.lane%beats.length][2]}
 /** A picket within reach who has his back to the player. */
 private mark():Fighter|null{
   const p=this.b.player
   if(this.raised)return null
   return this.pickets.filter(u=>sq(u,p)<1.95**2&&Math.abs(u.y-p.y)<1.2&&this.facing(u)<-.1).sort((u,v)=>sq(u,p)-sq(v,p))[0]??null
 }
 private facing(u:Fighter){const p=this.b.player,d=Math.max(.01,dist(u,p));return ((p.x-u.x)*Math.sin(u.yaw)+(p.z-u.z)*Math.cos(u.yaw))/d}
 handle():string{
   const p=this.b.player
   if(!this.live||!p.alive||p.mounted)return ''
   if(!this.open)return sq(p,DOOR)<4&&p.y>6?'Lift the grille':''
   if(this.mark())return 'Quiet kill'
   return sq(p,WINCH)<5.3&&p.y>6?'Cut the winch':''
 }
 /** The player's hands are busy. Returns true while they are. */
 use(pressing:boolean){
   const b=this.b,what=this.handle()
   if(!what)return false
   b.usePrompt='Hold E  ·  '+what
   const need=what==='Lift the grille'?LIFT:what==='Quiet kill'?HUSH:CUT
   if(!pressing||b.time-this.worked>.12)this.work=0
   b.useAmount=this.work
   if(!pressing)return false
   this.worked=b.time;this.work+=STEP*(1+b.traits.hand)/need
   if(this.work<1)return true
   this.work=0
   if(!this.open){b.field.postern=true;b.field.rebuild();b.emit('gate',{...DOOR,y:9},.3)}
   else if(what==='Quiet kill'){
     const u=this.mark()!
     u.shield=0;b.hit(u,b.player,9999,0,false,true);b.earn(12,'Quiet kill')
   }else this.cut(true)
   return true
 }
 target():Pt{return this.open?WINCH:DOOR}
 hint(){
   if(!this.open)return 'Take the goat stair west of the causeway. Hold E at the grille on top.'
   if(this.raised)return 'They know you are here. Fight through to the winch and cut it.'
   return this.alert>.35?'Somebody is looking your way. Get out of sight, or behind him.':'Walk, do not run. Stay behind the pickets, and hold E at a man’s back to silence him.'
 }
 update(dt:number){
   if(!this.live)return
   const b=this.b,p=b.player
   // Once he is there, one key must not carry him back to the foot of the stair.
   if(this.inside||dist(p,FOOT)<10)b.rallyAvailable=false
   if(!this.raised){
     if(p.alive&&this.inside&&this.open){
       let rate=0
       const v=dist(p,{x:p.px,z:p.pz})/dt,range=SIGHT*(v>RUN?1.35:v<.3?.75:1)
       for(const u of b.units){
         if(u.side!=='ward'||!u.alive||u.company==='captive'||Math.abs(u.y-p.y)>3)continue
         // The others watch the gate. They notice only what is under their noses.
         const picket=u.company==='picket',r=picket?range:3,d=dist(u,p)
         if(d<r&&this.facing(u)>CONE&&b.field.sight(u,p))rate=Math.max(rate,1.6*(1.25-d/r))
         else if(picket&&v>RUN&&d<4.5)rate=Math.max(rate,.8)
         if(picket&&u.hp<u.max)rate=99
       }
       this.alert=cap(this.alert+(rate?rate*{story:.65,soldier:1,warlord:1.25}[b.challenge]:-.3)*dt)
     }else this.alert=Math.max(0,this.alert-dt*.3)
     if(this.alert>=1)this.alarm()
   }
   if(b.time-this.began>PATIENCE&&!(this.inside&&this.open))this.cut(false)
 }
 private alarm(){
   const b=this.b
   this.raised=true
   b.say('Hornburg guard','Orcs in the high court! They are at the winch!',4)
   b.emit('horn',{...WINCH,y:9} as Fighter,.7);b.message('They have seen you',2.6,'turn')
   for(let i=0,n={story:1,soldier:3,warlord:5}[b.challenge];i<n;i++){
     const q=b.field.nearest(WINCH.x-1.5-i%3*1.4,WINCH.z-4-Math.floor(i/3)*1.4,8)
     if(dist(q,b.player)<5)continue
     b.reserve('ward',q.x,q.z,'picket').lane=i%4
   }
   for(const u of this.pickets)u.decision=0
 }
 private cut(mine:boolean){
   const b=this.b,d=b.d
   this.live=false;this.done=true;this.clean=mine&&!this.raised
   d.gateHP=Math.min(d.gateHP,this.clean?25:mine?40:60)
   b.emit('gate',{...WINCH,y:9},1.2)
   if(mine){
     b.impact=Math.max(b.impact,.4);b.earn(this.clean?60:35,this.clean?'In and out unseen':'Winch cut');b.glory.gain(this.clean?40:20)
     d.turn(this.clean?'The bar of the gate was let down from inside, and nobody saw who did it.':'Raiders fought their way to the winch and let down the bar of the gate.',false)
     d.speak('gorv','The bar is down! Now put your backs into it!',4)
   }else{
     if(!b.field.postern){b.field.postern=true;b.field.rebuild()}
     d.speak('gorv','The climbers have cut the winch without you. Swing!',4)
   }
   b.message('The bar is down',3,'chapter');b.offerRegroup()
   this.dismiss()
 }
 /** Back to the ranks, once there is nothing left to watch. */
 dismiss(){
   this.live=false
   for(const u of this.b.units)if(u.company==='picket'){u.company='reserve';u.lane%=4;u.decision=0}
 }
}
