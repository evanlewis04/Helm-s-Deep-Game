import {at,cap,dist,sq,strideDelta,turn,type Fighter,type Pt,type Scene,type SceneKind,type Side} from './core'
import {boss} from './ballistics'
import {clearOfBlast,FUSE} from './field'
import {road} from './roads'
import type {Battle} from './battle'

/** The staged moments of a night. A scene is a stretch of ordinary battle
 * that the player only watches: he is safe, his keys do nothing, and the
 * order's clock stands still. Everything the picture shows really happens. */
/** Seconds of fuse before the blast, and what follows it. */
export const LEAD=1.1,WALL=3.9
/** The last door, how much longer it runs when it ends the night, and when the leaves stand open. */
export const DOOR=4.5,DOOR_END=2,OPEN=1.2
export const ENDING=5.5
/** A key pressed sooner than this was meant for the battle. */
export const SKIP_AFTER=.7
/** What the last picture of a night is about.
 * keep: the host over the keep. gap: the host through the outer works.
 * rout: the host running. riders: the riders, the sunrise and the host running. */
export type Ending='keep'|'gap'|'rout'|'riders'
const THRESHOLD=at(-28,-35)
/** Everyone in a picture is within twenty metres or so of its middle. */
const MIDDLE:Record<Ending,Pt>={keep:at(-25,14),gap:at(13,6),rout:at(12,22),riders:at(-14,58)}

export class Stage{
 /** Seconds of the night spent watching. They count for nothing. */
 private spent=0
 /** The night is decided and nothing more can be won or lost. */
 over=false
 ending:Ending|null=null
 private last:Scene|null=null
 /** The blast: not yet near, too close to look away, or seen. */
 private wall:0|1|2=0
 private buff=0;private news:{text:string;dur:number;kind:string}|null=null
 private cued=new Set<Fighter>()
 constructor(private b:Battle){}
 /** The scene on show. The last one of the night stays behind the result page. */
 get shown(){return this.b.scene??(this.over?this.last:null)}
 /** The clock of the night itself. */
 get fought(){return (this.b.scene?.since??this.b.time)-this.spent}

 private open(kind:SceneKind,q:Pt,until:number,winner:Side='ash'){
   const b=this.b,p=b.player,left=b.toast.until-b.time
   b.scene=this.last={kind,x:q.x,z:q.z,since:b.time,until,winner}
   this.buff=p.buff;p.chargeTime=0;p.guard=0;b.usePrompt='';b.useAmount=0
   for(const u of b.units)u.decision=Math.min(u.decision,.1)
   if(kind==='hall')this.storm()
   // Only what was said this moment belongs to the picture.
   if(b.voice&&b.voice.time<b.time)b.voice.until=Math.min(b.voice.until,b.time)
   if(left>0){this.news={text:b.toast.text,kind:b.toast.kind,dur:left};b.toast.until=b.time}
 }
 /** The start of a tick with a scene on. False once the night is closed. */
 run(dt:number){
   const b=this.b,p=b.player
   if(b.time>=b.scene!.until-1e-6){this.close();return !this.over}
   p.buff=Math.max(p.buff,this.buff)
   // Whoever is after him waits. The rest of the battle goes on.
   for(const u of b.units)if(u.alive&&u.side!==p.side&&(u.target===0||sq(u,p)<100))u.cd=Math.max(u.cd,.8)
   if(this.ending==='riders')b.d.dawn=Math.min(1,b.d.dawn+dt*.05)
   return true
 }
 /** The end of a tick. Whatever it decided may be worth a look. */
 after(){
   const b=this.b,d=b.d,p=b.player
   if(!b.m.scenes||this.over)return
   // The night is settled at once, so nobody loses it by leaving early.
   // The horn has already sounded for the fall.
   if(d.fallAt>=0&&!d.result){d.finish();b.effects.pop()}
   const door=d.hallAt===b.time
   if(d.result){
     this.over=true;b.scene=null
     // A trial of the dawn decides nothing. A last life spent leaves the night open.
     if(d.result.preview||d.spent){this.last=null;return}
     const e=this.ending=this.judge()
     if(door)this.breach(DOOR+DOOR_END)
     else this.cast(e),this.open('ending',MIDDLE[e],b.time+ENDING,e==='keep'||e==='gap'?'ash':'ward')
   }else if(b.scene)return
   else if(door)this.breach(DOOR)
   else if(!this.wall&&d.phase==='fuse'&&d.runnerLive&&d.ignition>=0&&!d.held&&d.timeToBlast<=LEAD){
     this.wall=1
     // Too close to the charge, he keeps his legs until it blows.
     if(!p.alive||clearOfBlast(p)){this.wall=2;this.open('wall',at(FUSE.x,0),d.ignition+WALL)}
   }else if(d.blownAt===b.time&&this.wall<2){this.wall=2;this.open('wall',at(FUSE.x,0),b.time+WALL)}
 }
 /** The last door. Someone always has a word for it. */
 private breach(n:number){
   const b=this.b
   if(b.voice?.time!==b.time)b.ward?b.d.speak('serin','The last door is down! We have nowhere left to stand!',4):b.d.speak('vark','The last door is down! Inside, all of you!',4)
   this.open('hall',THRESHOLD,b.time+n)
 }
 /** The nearest men of the host are at the door when it gives. Those still on
  * the way are brought up while the camera cuts, with whatever wounds they have. */
 private storm(){
   const b=this.b
   const near=b.units.filter(u=>u.alive&&u.side==='ash'&&!u.player&&!u.link&&!u.flight&&!u.fixed&&!u.mounted&&!this.stays(u))
     .sort((u,v)=>sq(u,THRESHOLD)-sq(v,THRESHOLD)||u.id-v.id).slice(0,this.over?22:14)
   let k=0
   for(const u of near){
     if(u.y>7&&dist(u,THRESHOLD)<6)continue
     const q=b.field.nearest(-31.2+k%5*1.5,-32.2+Math.floor(k++/5)*1.7)
     u.place(q.x,b.field.height(q.x,q.z),q.z,Math.PI);u.act('idle');u.vx=u.vz=u.guard=0
   }
 }
 private judge():Ending{
   const {d,m}=this.b,dawn=d.phase==='dawn'
   // In Last Stand the riders come even if the garrison has lost the night.
   if(d.result!.winner==='ash'&&!(d.stand&&dawn&&!d.breached))return m.length==='slice'&&this.b.field.broken?'gap':'keep'
   return dawn?'riders':'rout'
 }
 /** The player has seen enough. */
 skip(){
   const b=this.b
   if(!b.scene||b.time-b.scene.since<SKIP_AFTER)return false
   this.close();return true
 }
 close(){
   const b=this.b,s=b.scene
   if(!s)return
   const n=b.time-s.since
   b.scene=null;this.spent+=n;this.cued.clear()
   for(const u of b.units)if(u.away>0)this.free(u)
   if(this.over)return
   // Nothing he had earned ran out while he watched.
   if(b.rushUntil>s.since)b.rushUntil+=n
   b.lastEffort+=n;b.glory.postpone(s.since,n)
   const t=this.news;this.news=null
   if(t)b.toast={text:t.text,kind:t.kind,until:b.time+t.dur}
 }
 /** Messages wait for the end of the scene. The title of a chapter goes first. */
 tell(text:string,dur:number,kind:string){
   if(!this.over&&!(this.news?.kind==='chapter'&&kind!=='chapter'))this.news={text,dur,kind}
 }

 /** The last picture is of the whole host, wherever the last fight was. Men
  * too far off to be in it are brought up while the camera cuts. */
 private cast(e:Ending){
   if(e!=='keep'&&e!=='rout')return
   const b=this.b,c=MIDDLE[e],rout=e==='rout'
   let k=0
   const free=b.units.filter(u=>u.alive&&u.side==='ash'&&!u.player&&!u.link&&!u.flight&&!u.fixed&&!u.mounted&&!this.stays(u)&&(rout?u.y>2||u.z<2||u.z>24:dist(u,c)>16))
   for(const u of free.slice(0,rout?22:26)){
     const row=Math.floor(k/(rout?6:4)),file=k++%(rout?6:4)
     const q=rout?at(4+file*3.6+row%2*1.7,6.4+row*2.9+file%3*.8):road(34-row*3.7,(file-1.5)*1.35+(row%2)*.5)
     b.place(u,q.x,q.z);u.yaw=u.oldYaw=rout?0:Math.PI;u.act('idle');u.vx=u.vz=0;u.speed=.8
   }
 }
 /** Where the picture wants this man. Null leaves him to his own fight. */
 private cue(u:Fighter):Pt|null{
   const b=this.b,s=b.scene!
   if(s.kind==='hall'){
     if(u.y<7||u.x< -36||u.x> -19||u.z> -6)return null
     // Captains and trolls stop outside and wave the others on.
     if(u.side==='ash')return this.stays(u)?at(u.x< -28?-32.5:-22.5,-30):b.time<s.since+OPEN-.4?null:at(-28+((u.id*7)%5-2)*1.05,THRESHOLD.z)
     // The guard gives way before the door.
     return u.z< -22&&Math.abs(u.x+28)<6?at(u.x> -28?-21:-34.5,-28):null
   }
   if(s.kind==='wall'){
     // Rohan closes up behind the gap and looks at what is coming.
     if(u.side==='ash'||b.d.blownAt<s.since||Math.abs(u.x-13)>9||u.z> -1||u.z< -16||u.y>2)return null
     return b.units.some(v=>v.alive&&v.side==='ash'&&sq(v,u)<25)?null:u
   }
   if(s.kind!=='ending')return null
   if(u.side==='ward'){
     // The garrison gives way before a host that has won.
     if(this.ending==='keep')return u.z>2?at(32,26):null
     return this.ending==='gap'&&u.y<4&&u.z<8?at(u.x>13?33:-6,-21):null
   }
   if(this.ending==='keep')return u.z>4&&u.y<8||u.x< -18?at(-27+(u.id%5-2)*.9,-9):null
   if(this.ending==='gap')return u.y<4&&u.z> -14&&Math.abs(u.x-13)<26?at(13+(u.id%5-2)*(u.z<0?3:1.1),-17):null
   if(this.ending==='riders')return at(u.x< -14?-41:45,54+(u.id%3)*3)
   if(this.ending==='rout'){
     if(!b.field.broken&&u.y>6&&u.z<3&&u.x> -18)return null
     return at([-38,-20,0,18,36][cap(Math.round((u.x+38)/19),0,4)],62)
   }
   return null
 }
 private stays(u:Fighter){return boss(u)||!!u.deputy||!!u.namedPost||u===this.b.d.quarry||u.company==='bearer'||u.company==='captive'||u.crewSlot>=0}
 /** Send a man where the picture wants him. False if he is not needed. */
 direct(u:Fighter){
   const b=this.b,q=this.cue(u)
   if(!q){this.cued.delete(u);return false}
   this.cued.add(u);u.goal=q;u.target=-1
   const inside=b.scene!.kind==='hall'&&u.side==='ash'&&!this.stays(u),gap=dist(u,q)
   if(inside&&(gap<1.35||u.z< -34.3&&Math.abs(u.x+28)<2.9)){u.away=.01;return true}
   if(gap<1.3){u.intent.x=u.intent.z=0;if(q===u)u.yaw+=turn(u.yaw,0)*.3;return true}
   const to=b.crowd.route(u,q),d=Math.max(.01,dist(u,to))
   u.intent.x=(to.x-u.x)/d;u.intent.z=(to.z-u.z)/d
   return true
 }
 /** Men who run for their lives, or for the spoils, are quicker. */
 haste(u:Fighter){return this.cued.has(u)?u.look==='troll'?1.5:1.75:1}
 /** Through the door and out of sight. */
 leave(u:Fighter,dt:number){
   const step=dt*2.9
   u.away+=dt*1.15;u.z-=step;u.yaw+=turn(u.yaw,Math.PI)*cap(dt*10);u.speed=.7
   u.stride=(u.stride+strideDelta(u,step))%1;u.action='idle'
   if(u.away>=1)this.free(u)
 }
 /** Nobody killed him. He is back with the next men up the road. */
 private free(u:Fighter){u.away=0;u.hp=0;u.act('fall',1);u.dead=5;u.respawn=11+u.id%5;u.vx=u.vz=0}
}
