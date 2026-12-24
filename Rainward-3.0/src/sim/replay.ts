/** Automated player. Produces the same fixed-step commands as a local controller. */
import {at,cap,dist,face,hero,neutral,sq,turn,type Fighter,type Input,type Pt,type Role} from './core'
import {trees} from './ascent'
import {bestMelee,courierThreat} from './combat'
import {crushing,duellist} from './stance'
import type {Battle} from './battle'
/** The blow that will land first on the player, and the seconds left to answer it. */
function incoming(b:Battle){
 const p=b.player
 let from:Fighter|null=null,left=1
 for(const u of b.units){
   if(!u.alive||u.target!==0||u.action!=='swing'||u.landed||u.side===p.side||sq(u,p)>14)continue
   const t=u.duration*.6-u.actionTime
   if(t<left){left=t;from=u}
 }
 return from?{from,left}:null
}
export class Replay {
 yaw=0;pitch=.2;version=-1
 dest:Pt|null=null;last=-1;goalKey=''; choose?:Role;turnAt=0
 constructor(public kind:'stress'|'match'|'film'='match'){}
 command(b:Battle):Input{
   const p=b.player,d=b.d,t=b.time,phase=d.phase
   if(this.version!==b.respawned){this.yaw=b.faceYaw;this.pitch=b.facePitch;this.version=b.respawned;this.last=-2}
   const out=neutral(this.yaw,this.pitch)
   if(!p.alive)return out
   const q=d.objective(),o=d.order
   let target:Pt=q,yaw=this.yaw,pitch=.27
   if(this.kind!=='film'&&b.unlocked&&!p.link&&!p.flight){
     const want=this.choose??(b.ward?phase==='fuse'?'kesh':phase==='dawn'?'vela':phase==='breach'?'tor':'serin':'vark')
     out.choose=b.heroes.includes(want)?want:b.heroes[0]
   }
   if(b.choices&&b.champion)for(const perk of trees[b.champion])if(b.learn(perk.id))break
   if(phase==='rain'){
     out.yaw=this.yaw=b.faceYaw+Math.sin(d.elapsed*.73)*.0048
     if(!b.ward&&d.elapsed>2)out.forward=.63
     return out
   }
   if(p.link||p.flight){
     yaw=p.link?Math.PI:p.yaw
     out.yaw=this.yaw+=turn(this.yaw,yaw)*.16
     out.pitch=this.pitch+=(.07-this.pitch)*.09
     return out
   }
   const isCourier=d.runnerLive&&d.courier?.alive&&d.ignition<0
   if(isCourier&&b.ward){
     if(!b.aiming)out.bow=true
     target=d.courier!
     yaw=face(p,target)-.55/Math.max(4,dist(p,target))
     pitch=Math.atan2(p.y-d.courier!.y+.36,dist(p,target))
     out.attack=true
     if(p.z<.35&&p.y>=7)out.forward=1
     if(p.y<6&&p.z<2)out.secondary=b.rallyAvailable
   }else{
     if(p.bow)out.bow=true
     if(isCourier&&!b.ward){
       target=at(q.x+1.1,q.z-1.25)
       const warning=courierThreat(b)
       if(warning){
         // Step with the runner. Turn toward the most urgent threat to cover it.
         const a=face(p,warning.from),dir=face(p,target)
         out.yaw=this.yaw+=cap(turn(this.yaw,a)*.28,-.135,.135)
         out.pitch=this.pitch+=(.18-this.pitch)*.15
         const step=cap(dist(p,target)/.58)
         out.forward=step*Math.cos(dir-out.yaw);out.right=step*Math.sin(dir-out.yaw)
         out.sprint=dist(p,q)>2.4;out.block=true
         return out
       }
       if(p.y>5||dist(p,q)>25)out.secondary=b.rallyAvailable
     }
     if(d.runnerLive&&d.ignition>=0&&b.rallyAvailable&&(p.y>4||dist(p,q)>23))out.secondary=true
     if(!isCourier&&!d.carried&&b.rallyAvailable&&(dist(p,q)>29||phase==='breach'&&p.y>5&&!d.held||phase==='sortie'&&d.elapsed<3)&&d.elapsed>1.6)out.secondary=true
     if(d.charge&&!p.mounted&&p.x<0&&phase==='sortie'&&b.ward)out.mount=true
     // A store close at hand is worth a detour while the order is young.
     const site=isCourier||d.carried||p.mounted?undefined:b.spoils.filter(s=>s.state==='ready'&&Math.abs(s.y-p.y)<2.4&&dist(s,p)<17)
       .sort((s,v)=>sq(s,p)-sq(v,p))[0]
     const raid=!!site&&(dist(site,p)<2.3||!!o&&d.elapsedOrder<o.seconds*.45)
     if(raid)target=site!
     const mark=d.quarry,best=mark?.alive&&mark.side!==p.side&&sq(mark,p)<31&&Math.abs(mark.y-p.y)<2?mark:bestMelee(b,p,this.yaw,5.6,Math.PI)
     const near=dist(p,target)
     const prio=b.usePrompt.startsWith('Hold')||!b.ward&&b.usePrompt.includes('climb')
     if(o?.task==='ladder'&&(!b.ward&&p.y<4||b.ward&&p.y>6)&&near<2.5)out.use=true
     if(d.interactable()||d.job.handle()&&(!best||sq(p,best)>9)||raid&&near<2.2&&(!best||sq(p,best)>9))out.use=true
     if(!b.ward&&p.y<2&&p.z>=3&&b.field.ladders.some(l=>l.locked&&sq(p,l.foot)<5))out.use=true
     const combat=!d.carried&&best&&(near<8.4||sq(p,best)<7)&&(!out.use||p.hp<32)
     if(combat&&best){
       target=best;out.attack=p.stamina>20||p.winded
       if(p.cool<=0&&!isCourier)out.ability=true
       const threat=incoming(b)
       if(!b.aiming&&!p.mounted){
         // Meet a blow with the shield at the last moment, or step out of it.
         if(threat&&threat.left<.52){
           const behind=Math.abs(turn(this.yaw,face(p,threat.from)))>1.5
           if(!behind){out.attack=false;out.block=threat.left<.29||p.guard>0;target=threat.from}
           if((behind||crushing(threat.from)&&p.guard>.3)&&threat.left<.24&&p.dash<=0)out.evade=out.attack=true
         }else if(p.stamina>46&&!p.winded&&best.reel<=0&&(best.guard>0||best.stun>.4||best.look==='mauler'||best.look==='troll'||duellist(best)))out.heavy=true
       }
     }
     if(!out.use&&!combat&&near>1.42){
       const key=phase+d.index+':'+b.field.version+':'+p.link+':'+d.carried
       if(t-this.last>.27||this.goalKey!==key){
         this.last=t;this.goalKey=key;this.dest=b.field.next(p,target,p.side)
       }
       if(this.dest)target=this.dest
     }
     const d2=dist(p,target)
     if(d2>.13)yaw=face(p,target)
     if(!combat&&near<2.4&&o?.task==='ladder'){yaw=b.ward?-.14:Math.PI;pitch=b.ward?.48:-.23}
     const stop=combat?2:1.2
     if(d2>(combat?stop:.27)&&!out.use&&(near>1.42||combat)){
       const dir=face(p,target)
       out.forward=Math.cos(dir-this.yaw);out.right=Math.sin(dir-this.yaw)
       out.sprint=d2>4.5&&!combat&&!out.use
     }
     if(!combat&&near<4&&o?.task!=='ladder'&&b.ward){yaw=phase==='dawn'?.2:0;pitch=.22}
   }
   // In the optional film driver back away while watching the charge.
   // This uses the same steering and pitch inputs as a player. No scripted
   // eye position, visibility changes, damage override or simulation pause.
   if(this.kind==='film'&&!d.held){
     if(d.runnerLive&&d.ignition>=0){
       const away=face(p,q),far=dist(p,q)>1.01
       yaw=(b.ward?0:Math.PI)-.048
       pitch=-.104
       out.forward=far?Math.cos(away-this.yaw):0
       out.right=far?Math.sin(away-this.yaw):0
       out.sprint=far
     }else if(phase==='fuse'&&!b.ward&&d.runnerLive&&p.z<18)pitch=-.042
     if(phase==='breach'&&t-d.blownAt<1.62){
       yaw=(b.ward?0:Math.PI)-.048
       pitch=-.088+cap((t-d.blownAt-.54)/1.08)*.245
       if(t-d.blownAt<.82)out.forward=out.right=0
     }
   }
   const rate=this.kind==='film'?.075:.17
   this.yaw+=cap(turn(this.yaw,yaw)*rate,-.135,.135)
   this.pitch+=cap((pitch-this.pitch)*.15,-.034,.034)
   out.yaw=this.yaw;out.pitch=this.pitch
   return out
 }
}
