import {cap,dist,face,hero,kits,phases,quickdraw,sq,turn,RUSH_HEALTH,type Objective} from '../sim/core'
import type {Battle} from '../sim/battle'
import {FUSE,fallingSpan,clearOfBlast} from '../sim/field'
import {BattleMap} from './map'
import {vaultPlan} from '../sim/combat'
import {LANCE_SPEED} from '../sim/riding'
import {warnings,type Warning} from './threats'
import type {View} from '../render/view'
import {loot} from '../sim/saga'
import {isChampion} from '../sim/ascent'
import {standing,xpText} from './ascent'
import {glyph,kbd,abilityArt,clock,strokeWarning,bowWarning,shieldMark,weaponLabel} from './glyph'
const $=(id:string)=>document.getElementById(id)!
function txt(id:string,s:string){const el=$(id);if(el.textContent!==s)el.textContent=s}
function html(id:string,s:string){const el=$(id);if(el.innerHTML!==s)el.innerHTML=s}
function width(id:string,n:number){$(id).style.transform='scaleX('+cap(n).toFixed(3)+')'}
function show(id:string,v:boolean){const e=$(id);if(e.hidden===v)e.hidden=!v}
function place(el:HTMLElement,x:number,y:number){el.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0)'}
export class Hud {
 private map:BattleMap
 key='';lastHint='';lastMarker='';lastUpdate=0
 warning:Warning|undefined
 private lastBattle?:Battle
 private pathKey='';private nextGuide=0
 /** Deeds show at the start and again whenever one is finished. */
 private deedsDone=0;private deedsUntil=-1;private night?:Battle
 private route:ReturnType<Battle['field']['guide']>=null
 private guide(b:Battle,o:Objective){
   const p=b.player,d=b.d
   // A moving target or an incoming courier must stay marked. Never direct
   // a bow user down from the wall to intercept a target already in sight.
   if(p.link||p.flight||!p.alive||d.phase==='rain'||d.runnerLive||o.target!=null||d.result)return null
   const key=d.phase+'/'+d.index+'/'+b.field.version+'/'+o.x+'/'+o.z+'/'+b.respawned
   if(this.lastBattle!==b||this.pathKey!==key||this.nextGuide<=b.time){
     this.route=b.field.guide(p,o,p.mounted?'ward':p.side)
     this.nextGuide=b.time+.215;this.lastBattle=b;this.pathKey=key
   }
   return this.route
 }
 private ambitions(b:Battle,warm:boolean){
   const done=b.deeds.reduce((n,d)=>n+ +d.done,0)
   if(this.night!==b){this.night=b;this.deedsDone=done;this.deedsUntil=12}
   if(done>this.deedsDone){this.deedsDone=done;this.deedsUntil=b.time+5}
   const on=warm||b.deeds.length>0&&b.time<this.deedsUntil
   show('deeds',on)
   if(on)html('deeds',`<b>${b.sign.name}</b>`+b.deeds.map(d=>`<div class="${d.done?'done':''}"><span>${d.text}</span>${d.done?glyph('check'):`<em>${Math.min(d.count,d.goal)} / ${d.goal}</em>`}</div>`).join(''))
 }
 /** Violet marks for the two nearest raid sites in view. They give way to
  * the order marker, the warnings and every fixed panel. */
 private sites(b:Battle,v:View,order:number[]|null,busy:boolean){
   const p=b.player,w=v.width,h=v.height
   const near=busy||!p.alive||p.link||p.flight?[]:b.spoils.filter(s=>s.state==='ready')
     .map(s=>({s,m:Math.hypot(p.x-s.x,p.z-s.z,p.y-s.y)})).filter(e=>e.m>2&&e.m<40).sort((a,c)=>a.m-c.m).slice(0,2)
   const taken=order?[order]:[]
   const tell=$('tell')
   if(!tell.hidden)taken.push([this.tellX,this.tellY])
   for(let i=0;i<2;i++){
     const id='site'+i,e=near[i]
     let on=false
     if(e){
       const q=v.project(e.s.x,e.s.y+2.1,e.s.z),x=q.x
       let y=q.y
       if(q.depth>.5&&x>70&&x<w-70&&y>70&&y<h-150){
         if(Math.abs(x-w/2)<94&&Math.abs(y-h/2)<109)y=h/2-126
         else if(Math.abs(x-w/2)<175&&y>h*.68)y=h*.68
         y=this.below(x,y,55,20,40)
         for(let k=0;k<2;k++)for(const [ax,ay] of taken)if(Math.abs(ax-x)<118&&Math.abs(ay-y)<56)y=ay-57
         if(y>84&&this.below(x,y,55,20,40)===y){
           on=true;taken.push([x,y])
           const el=$(id)
           place(el,x,y)
           if(el.dataset.kind!==e.s.kind){el.dataset.kind=e.s.kind;el.firstElementChild!.innerHTML=glyph(e.s.kind)}
           const name=loot[e.s.kind].name+'  ·  '+Math.ceil(e.m)+' m',tag=el.lastElementChild!
           if(tag.textContent!==name)tag.textContent=name
         }
       }
     }
     show(id,on)
   }
 }
 private tellX=0;private tellY=0
 private fixed:DOMRect[]=[]
 /** Move a world mark down past the order block, map, deeds and messages. */
 private below(x:number,y:number,half:number,up:number,down:number){
   for(const r of this.fixed)if(x+half>r.left&&x-half<r.right&&y+down>r.top&&y-up<r.bottom)y=r.bottom+up+5
   return y
 }
 constructor(public base:HTMLElement){
   // Outline the actual paths. Layered CSS blur/clip passes on a rotating
   // zero-area container incurred a 250 ms first-use stall on mobile RTX.
   const chevron=`<i><svg viewBox="0 0 40 17" aria-hidden="true">${strokeWarning}${bowWarning}</svg></i>`
   base.innerHTML=`<div class="edge"></div>
     <div id="order"><div class="phase"><span id="chapter"></span><span id="fraction"></span></div>
       <div id="order-name"></div>
       <div class="vs" id="contest">
         <div><b id="our-label"></b><span><i id="our"></i></span></div>
         <div id="opposition"><b id="other-label"></b><span><i id="their"></i></span></div>
       </div>
       <div id="resolve"><div class="row"><b id="resolve-name"></b><span id="resolve-n"></span></div>
         <div class="gauge"><i id="resolve-lost"></i><i id="resolve-bar"></i></div></div>
       <div id="order-tip"></div>
     </div>
     <div id="front"><span id="score"></span><span class="time" id="game-time"></span><span id="door"></span></div>
     <canvas id="chart" aria-label="Battle map"></canvas><div id="pause-key">${kbd('T')} Map &nbsp; ${kbd('Esc')} Pause</div>
     <div id="deeds"></div>
     ${[0,1].map(i=>`<div id="site${i}" class="site"><div></div><span></span></div>`).join('')}
     <div id="target"><div id="mark"></div><span id="mark-name"></span></div>
     <div id="poi"></div><div id="leap"></div>${[1,2,3].map(i=>`<div id="hop${i}" class="hop">${i}</div>`).join('')}
     <div id="danger-zone">${glyph('fire')} <span id="danger-time"></span><i id="fuse-bar"></i></div>
     <div id="reticle"><i></i><i></i><i></i><i></i><b></b><div id="drawbar"><span id="draw"></span></div><div id="feedback"></div><div id="stun"></div></div>
     <div id="threats" aria-hidden="true">${chevron.repeat(3)}</div>
     <div id="impact" aria-hidden="true"><svg viewBox="0 0 90 23">
       <path d="M2 21 27 5 45 2 63 5 88 21 63 12 45 10 27 12Z"/>
       ${shieldMark}
     </svg></div>
     <div id="tell"></div>
     <div id="toast"></div><div id="prompt"></div><div id="hint"></div>
     <div id="vitals">
       <div id="crest"></div>
       <div class="v-list"><div class="row"><strong id="name"></strong><span id="hpnum"></span></div>
         <div class="bar hp"><i id="hp"></i></div>
         <div class="bar renown"><i id="renown"></i></div>
         <div class="row ren"><span id="role"></span><span id="points"></span></div>
       </div>
     </div>
     <div id="kit"></div><div id="invoke"></div><div id="learn"></div><div id="credit"></div>
     <div id="caption"></div>
     <div id="death"></div>`
   this.map=new BattleMap($('chart') as HTMLCanvasElement)
 }
 private warmed=0
 update(b:Battle,v:View,locked:boolean,warm=false){
   const p=b.player,d=b.d,o=d.objective(),q=d.order,t=b.time,aim=b.aiming
   const k=p.kit,ward=b.ward,w=v.width,h=v.height
   // Read the fixed panels before anything is written, while layout is clean.
   this.fixed=['order','toast','chart','deeds'].map(id=>$(id)).filter(e=>!e.hidden).map(e=>e.getBoundingClientRect())
   if(this.key!==p.look+'-'+p.mounted+'-'+aim+'-'+d.charge){
     this.key=p.look+'-'+p.mounted+'-'+aim+'-'+d.charge
     this.base.className=ward?'ward':'ash';html('crest',glyph(p.side))
     const weapon=weaponLabel(p.look,aim)
     txt('name',k.name);html('kit',`
       <div class="weapon">${glyph(weapon.icon)}<div><strong>${weapon.label}</strong>
       <span>${weapon.swap}</span></div></div>
       <div class="shortcut"><div class="keyring" id="power">${glyph(abilityArt[p.role])}<span id="cd"></span>${kbd('Q')}</div><div>${k.ability}</div></div>`)
   }
   const phaseNo=phases.indexOf(d.phase)+1
   txt('chapter',String(phaseNo).padStart(2,'0')+'   /   '+d.chapter)
   txt('fraction',o.status)
   txt('order-name',o.label)
   const previous=d.ledger.at(-1)
   const tip=o.tag!=='Side passage'&&d.fallAt<0&&d.window>0&&previous&&previous.phase===b.phase?previous.name+'  ·  '+(d.last===p.side?d.tally&&previous.assisted&&b.phase!=='dawn'?d.raid?'Raid credited':'Stand credited':'Order secured':'Enemy took the post'):o.hint
   const siege=d.conquest,lesson=siege&&t>3&&t<11.5
   txt('order-tip',lesson?'Win orders and raid stores to break it. At zero '+(b.m.length==='slice'?'Rohan breaks.':'the Hornburg falls.'):tip)
   $('order-tip').classList.toggle('lesson',lesson)
   show('resolve',siege)
   if(siege){
     const since=t-d.shakenAt,fell=d.shaken>0&&since<2.4
     txt('resolve-n',(fell?'−'+Math.max(1,Math.round(d.shaken))+'   ':'')+(d.resolve<=0?'Broken':Math.ceil(d.resolve)+'%'))
     txt('resolve-name',d.stands?b.m.length==='slice'&&b.phase!=='breach'?'They stand until the wall opens':d.storming||b.phase==='sortie'?'They stand until the hall falls':'Rohan stands firm · Win this order':'Hornburg resolve')
     width('resolve-bar',d.resolve/100)
     width('resolve-lost',(d.resolve+(fell?d.shaken*cap((1.7-since)/.9):0))/100)
     $('resolve').className=(fell?'shaken ':'')+(lesson?'lesson ':'')+(d.resolve<=25?'low':'')
   }
   const contest=!!q
   show('opposition',contest)
   $('contest').classList.toggle('single',!contest)
   txt('our-label',contest?(ward?'Rohan':'Isengard')+' '+Math.floor(cap(d.current)*100)+'%':b.phase==='rain'?'First arrow':d.ignition<0?'Approach':'Signal')
   txt('other-label',(ward?'Isengard':'Rohan')+' '+Math.floor(cap(d.opposing)*100)+'%')
   width('our',o.progress);width('their',q?d.opposing:0)
   txt('score',siege?d.score+' / '+d.ledger.length+' orders':d.tally?(d.raid?'Raids  ':'Stands  ')+d.raids+' / '+d.raidTarget:d.score+' / '+d.ledger.length+' orders');txt('game-time',clock(t))
   txt('door',d.barred?'Grate shut':b.field.open?'Gate open':'Gate '+Math.round(d.gateHP)+'%')
   txt('hpnum',Math.ceil(p.hp)+' / '+p.max);width('hp',p.hp/p.max)
   const lead=isChampion(p.role)?standing(b.book,p.role):null
   width('renown',lead?lead.into/lead.need:b.renown/b.heroCost)
   txt('role',lead?'Rank '+lead.rank:b.unlocked?'Hero ready':'Renown')
   txt('points',lead?xpText(lead):Math.floor(b.renown)+' / '+b.heroCost)
   $('vitals').classList.toggle('risen',t-b.rankAt<2.6)
   txt('cd',p.cool>.03?String(Math.ceil(p.cool)):'')
   $('power').classList.toggle('cool',p.cool>.03)
   const hot=warm||d.fallAt<0&&b.unlocked&&!p.flight&&!p.link
   show('invoke',hot)
   if(hot)html('invoke',kbd('H')+' Choose a hero')
   const risen=t-b.rankAt<3.4,choose=b.choices>0
   show('learn',warm||p.alive&&!hot&&(risen||choose))
   $('learn').className=risen?'risen':''
   if(risen||choose||warm)html('learn',risen?`<strong>Rank ${b.rank.rank}</strong><span>${choose?kbd('B')+' Choose an upgrade':'Rank gained'}</span>`:kbd('B')+' Upgrade ready')
   const fast=quickdraw(p)
   const draining=p.role==='vark'&&t<b.rushUntil&&b.rushRestored>=1
   show('credit',!hot&&p.alive&&(fast>0||draining||b.recentGain>=1&&!hero(p.role)&&t-b.earnTime<1.57))
   txt('credit',fast>0?'Quickdraw   ·   '+fast.toFixed(1)+' s':draining?'Blood rush   ·   +'+Math.floor(b.rushRestored)+' / '+Math.round(RUSH_HEALTH*(1+b.traits.power))+' HP':
     b.lastEarn+'   ·   +'+Math.floor(b.recentGain)+' renown')
   const voice=b.voice,hasVoice=!!voice&&voice.until>t
   show('caption',hasVoice)
   if(hasVoice)html('caption',`<b>${voice.title}</b> ${voice.text}`)
   // A new rank has its own banner beside the health bar.
   show('toast',b.toast.until>t&&b.toast.kind!=='ready'&&(b.toast.kind!=='rank'||$('learn').hidden)&&p.alive)
   if(b.toast.until>t){txt('toast',b.toast.text);$('toast').className=b.toast.kind}
   const unsafe=d.runnerLive&&d.ignition>=0&&!d.held&&!clearOfBlast(p)
   const regroup=b.rallyAvailable&&(unsafe|| (d.runnerLive&&d.ignition<0&&b.ward?Math.abs(p.x-13)>6||p.y<6:dist(p,o)>19||Math.abs(p.y-b.field.height(o.x,o.z))>4))
   const prompt=warm?'Hold E  ·  Push ladder':p.link?p.link.dir===1?'Climbing…':'Climbing down…':p.flight?'':b.usePrompt||(
     p.mounted&&d.interactable()?'M  ·  Dismount to '+d.verb().toLowerCase():
     regroup&&!d.carried?'F  ·  '+(d.runnerLive?d.ignition>=0?d.held?'Reach the west watch':'Fall back to safety':b.ward?'Reach the lookout':'Join the escort':'Rejoin at '+o.tag):
     d.fallAt<0&&b.mountReady&&!p.mounted?'M  ·  Mount':'')
   show('prompt',!!prompt&&p.alive)
   if(prompt){
     txt('prompt',prompt)
     $('prompt').style.setProperty('--amount',Math.round(100*(p.link?p.link.dir===1?p.link.value:1-p.link.value:b.useAmount))+'%')
   }
   const basic=b.time<32||!locked
   let hint=''
   if(v.opts.hints&&p.alive){
     if(p.flight?.type==='slide')hint=Math.cos(b.faceYaw)<-.325?'Aim downhill    /    LMB  Shoot    /    Hold to repeat':'Look downhill to shoot'
     else if(p.flight?.type==='leap')hint='Vault    /    Strike each marked target once'
     else if(!ward&&d.runnerLive&&d.ignition<0&&d.courier&&sq(p,d.courier)<16)
       hint=p.role==='rusk'?'Face the approaching guards    /    LMB  Cover the courier':aim?'R  Draw melee weapon to guard':'Gold arrow    /    Face the threat and hold K to protect the courier'
     else if(p.mounted&&p.role==='rider')hint=(p.chargeTime>0?'Lance lowered':p.gallop<LANCE_SPEED?'W + Shift  Gallop':p.cool>0?'LMB  Strike':'Q  Lance charge')+'    /    S  Brake    /    M  Dismount'
     else if(p.mounted)hint='Shift  Gallop    /    S  Brake    /    M  Dismount'
     else if(p.counter>0&&!aim)hint='Release block and strike to riposte'
     else if(p.precise&&aim&&b.focus?.alive)hint='Precision shot   /   LMB  Loose'
     else if(b.focus?.alive&&sq(b.focus,p)<17&&!aim)hint='LMB  Strike     /     RMB  Block     /     Space  Dodge'
     else if(p.role==='rusk'&&p.cool<=0)hint='LMB  Shoot    /    RMB  Focus    /    Q  Quickdraw'
     else if(p.role==='kesh'&&p.cool<=0)hint='RMB  Focus on the head    /    Q  Vault    /    F  Slide downhill'
     else if(aim)hint='LMB  Shoot    /    RMB  Focus'
     else if(basic)hint=(b.time<11?'WASD  Move     /     Mouse  Look     /     Shift  Run':'LMB  Strike     /     RMB  Block     /     Space  Dodge')
     else if(p.dash>.1)hint='Dodge   '+p.dash.toFixed(1)+'s'
   }
   txt('hint',hint)
   const via=this.guide(b,o)
   const destination=via??o
   const mapped=v.opts.map&&w>720&&h>560
   show('chart',mapped)
   if(mapped)this.map.paint(b,o,via)
   const standard=!via&&o.tag!=='Side passage'&&!!q&&['post','ride','rally','escort','counter','colours','rescue'].includes(q.task)
   const tracked=!via&&o.target!=null?b.units[o.target]:undefined
   const ground=tracked?.y??b.field.height(destination.x,destination.z)
   const theight=ground+(via?1.67:tracked?(q?.route?4.3:2.7):standard&&!d.carried?4.2:2.36)
   const s=v.project(destination.x,theight,destination.z)
   const distance=Math.ceil(Math.hypot(p.x-destination.x,p.z-destination.z,p.y-ground))
   const offscreen=s.x<55||s.x>w-55||s.y>h-140||s.depth<.5
   const side=turn(b.faceYaw,face(p,destination))
   const px=offscreen?(side>0?w-73:73):cap(s.x,78,w-78)
   let py=offscreen?h*.467:cap(s.y-(tracked?51:0),95,h-155)
   // Keep the cue clear of weapon contact and the arrow reticle.
   if(!offscreen&&Math.abs(px-w*.5)<94&&Math.abs(py-h*.5)<109)py=h*.5-126
   if(!offscreen)py=this.below(px,py,58,22,45)
   const target=$('target')
   place(target,px,py)
   show('target',p.alive&&!p.link&&!p.flight&&distance>(via?1:2)&&d.phase!=='rain'&&(d.phase!=='dawn'||d.elapsed>3.3||d.freeLook))
   const icon=offscreen?'arrow':via?via.hook?'ladder':'route':d.runnerLive&&d.ignition<0?'fire':q?.task==='ladder'?'ladder':'flag'
   const tag=icon+(offscreen&&side<0?'L':'R')
   if(this.lastMarker!==tag){html('mark',glyph(icon));$('mark').className=offscreen&&side<0?'flip':'';this.lastMarker=tag}
   const gap=d.phase==='breach'&&d.opening&&!via
   txt('mark-name',(offscreen?(gap?'Breach  ·  ':''):destination.tag+'  ·  ')+distance+' m')
   target.classList.toggle('gap',gap)
   target.classList.toggle('route',!!via)
   const blast=d.runnerLive&&d.ignition>=0&&!d.held&&p.alive
   if(blast){
     const span=fallingSpan(p),clear=clearOfBlast(p)
     const site=v.project(FUSE.x,p.z<-4?3.1:4.46,p.z<-4?-5.1:FUSE.z)
     const front=site.depth>.45&&site.x>138&&site.x<w-138&&site.y>h*.23&&site.y<h-154&&Math.abs(site.x-w*.5)>w*.15
     show('danger-zone',true)
     const bump=!offscreen&&Math.hypot(site.x-px,site.y-py)<114
     const zone=$('danger-zone')
     zone.classList.toggle('clear',clear)
     place(zone,front?site.x:w/2,front?cap(site.y-(bump?76:0),96,h-159):Math.max(59,h*.119))
     const number=d.timeToBlast<3?d.timeToBlast.toFixed(1):Math.ceil(d.timeToBlast)
     txt('danger-time',(clear?'Clear   ·   Blast in ':span?'Leave the span   ·   ':'Fall back   ·   ')+number+' s')
     $('fuse-bar').style.width=Math.round(212*cap(d.timeToBlast/4.75))+'px'
   }else show('danger-zone',false)
   if(d.phase==='wall'){
     let out=''
     for(const l of b.field.ladders)if(l.index!==q?.lane&&l.locked){
       const u=v.project(l.x,10.05,2)
       if(u.depth>1.4&&u.x>45&&u.x<w-48&&u.y>115&&u.y<h-148&&Math.hypot(u.x-px,u.y-py)>80)out+=`<div class="secondary" style="transform:translate(${Math.round(u.x)}px,${Math.round(u.y)}px)">${glyph('ladder')}</div>`
     }
     html('poi',out)
   }else if($('poi').childElementCount)$('poi').replaceChildren()
   // Direction is relative to the shoulder camera, including attacks from behind.
   // Give the next impact priority and merge attackers in the same direction.
   const attacks=warnings(b),first=attacks[0],alert=first?.from
   this.warning=first
   const shield=first?.escort
   const danger=$('threats')
   show('threats',!!alert)
   if(alert){
     for(let j=0;j<3;j++){
       const e=danger.children[j] as HTMLElement,cue=attacks[j]
       e.hidden=!cue
       if(!cue)continue
       e.style.transform='rotate('+cue.angle.toFixed(3)+'rad)'
       e.className=(cue.left<.32?'urgent ':'')+(cue.escort?'cover ':'')+(cue.arrow?'arrow ':'')+(Math.abs(cue.angle)>1.61?'back':'')
     }
   }
   const age=t-b.attackAt
   show('impact',p.alive&&age<.47)
   if(age<.47){
     const impact=$('impact')
     impact.style.transform='rotate('+turn(b.faceYaw,b.attackFrom).toFixed(3)+'rad)'
     impact.style.opacity=cap((.47-age)*3.43).toFixed(2)
     impact.className=b.protected?'guarded':''
   }
   const mark=alert||(b.focus?.id===o.target?null:b.focus)
   show('tell',!!mark&&p.alive&&(mark.alive||!!first?.arrow))
   if(mark&&(mark.alive||first?.arrow)){
     const s=v.project(mark.x,mark.y+(mark.mounted?3.28:2.26),mark.z)
     const tell=$('tell'),behind=s.depth<.24||s.x<0||s.x>w||!!alert&&Math.abs(turn(b.faceYaw,face(p,mark)))>1.61
     if(behind&&!alert)show('tell',false)
     else{
       const atX=behind?(turn(b.faceYaw,face(p,mark))>0?w*.78:w*.22):cap(s.x,first?.arrow?92:64,w-(first?.arrow?92:64))
       let atY=behind?h*.65:cap(s.y,90,h-97)
       // Keep the reticle, the warning ring and the damage text clear.
       const offsetX=atX-.5*w,offsetY=atY-.5*h
       if(!behind&&offsetY> -125&&offsetY<102){
         const inside=Math.abs(offsetX)<(first?.arrow?166:127)
         const feedback=b.feedback>.12&&offsetX>45&&offsetX<251&&offsetY> -61&&offsetY<30
         if(inside||feedback)atY=Math.min(atY,Math.max(90,h*.5-(alert?128:67)))
       }
       if(!target.hidden&&Math.abs(px-atX)<(first?.arrow?112:80)&&Math.abs(py-atY)<61)atY=cap(py-65,90,h-120)
       atY=this.below(atX,atY,first?.arrow?71:40,20,34)
       place(tell,atX,atY);this.tellX=atX;this.tellY=atY
       const pike=alert?.look==='pikeman'
       const ring=shield?'incoming cover':first?.arrow||pike?'incoming ranged':alert?'incoming':''
       tell.className=ring
       tell.style.setProperty('--life',Math.round(mark.hp/mark.max*100)+'%')
       if(alert){
         tell.style.setProperty('--wind',Math.round(100*first.progress)+'%')
         const block=p.guard>0&&Math.abs(turn(p.yaw,face(p,alert)))<1.63
         const exposed=aim||Math.abs(first.angle)>1.61
         const avoid=p.mounted?'Gallop':p.dash<=0?'Dodge':aim?'Move':'Turn'
         const action=block?p.guard<.34&&!first.arrow?'Parry':'Blocking':exposed?avoid:p.stun>0?'':'Block'
         txt('tell',shield?(block?'Shielding':aim?'R · Melee':Math.abs(first.angle)>1.61?'Turn':'K · Cover'):
           first.arrow?(action?'Arrow · '+action:'Arrow'):pike?(action?'Pike · '+action:'Pike'):action)
       }else txt('tell',mark.elite||mark.company==='courier'?mark.kit.name:'')
     }
   }
   this.sites(b,v,$('target').hidden?null:[px,py],d.runnerLive||d.fallAt>=0)
   this.ambitions(b,warm)
   const aimpoint=$('reticle')
   aimpoint.className=(aim?'shoot ':'')+(aim&&p.precise?'precision ':'')+(b.focus?.alive?'locked ':'')+(b.feedback>.4?'hit':'')
   show('reticle',p.alive)
   const draw=p.flight?.draw??(p.action==='shoot'?p.progress:0)
   show('drawbar',aim&&draw>.01&&p.role!=='vela')
   if(draw)width('draw',draw<=.8?draw/.8:(1-draw)*5)
   txt('stun',p.stun>0&&!aim?'Staggered':'')
   txt('feedback',b.feedback>.12?b.hitText:'')
   $('feedback').className=b.hitText==='Parry'?'parry':/Deflected|Shield block/.test(b.hitText)?'deflected':''
   show('death',!p.alive)
   if(!p.alive)html('death',`<strong>Fallen in battle</strong><span>Rejoining the company in ${Math.max(1,Math.ceil(p.respawn-p.dead))}</span>`)
   let leap=false,visible=0
   if(p.role==='kesh'&&p.cool<=0&&p.alive&&!p.flight&&!p.link&&!p.mounted&&!p.stun){
     const points=vaultPlan(b,b.faceYaw)
     if(points){
       const land=points[points.length-1],e=v.project(land.x,land.y+.22,land.z)
       if(e.depth>0&&e.x>12&&e.x<w-12&&e.y>0&&e.y<h){
         for(let i=1;i<points.length-1;i++){
           const pt=points[i],m=v.project(pt.x,pt.y+.19,pt.z)
           if(m.depth<=0||m.y<64||m.y>h-85)continue
           const el=$('hop'+i)
           place(el,m.x+(m.x>w/2?24:-24),m.y)
           visible|=1<<i
         }
         const ly=Math.abs(e.x-w*.5)<78&&Math.abs(e.y-h*.5)<56?h*.5+55:e.y
         leap=true;place($('leap'),e.x,ly)
         txt('leap','Q  ·  '+(points.length-2)+(points.length===3?' hop':' hops'))
       }
     }
   }
   show('leap',leap)
   for(let i=1;i<=3;i++)show('hop'+i,!!(visible&1<<i))
   // Exercise the same paint paths as a real exchange under the load curtain.
   // No gameplay state, event or clock is advanced by these two frames.
   if(warm){
     show('site0',true);place($('site0'),w*.3,h*.4)
     show('impact',true);show('threats',true);show('tell',true)
     const impact=$('impact')
     impact.style.transform='rotate(1.2rad)';impact.style.opacity='.86'
     const directions=['urgent back','urgent arrow','cover arrow']
     Array.from(danger.children).forEach((el,i)=>{
       const a=el as HTMLElement
       a.hidden=false;a.className=directions[i];a.style.transform='rotate('+[2.71,.41,-.38][i]+'rad)'
     })
     const tell=$('tell')
     place(tell,w*.57,h*.38);tell.className='incoming'
     tell.style.setProperty('--wind','65%');txt('tell','Block')
     aimpoint.className='hit';txt('feedback','39 · 2 hits')
     // Panels first seen mid-battle. The browser builds a drawing program for
     // each kind of box and shadow, and used to stop the game to do it.
     const kinds=['chapter','raid','rank','deed','ready',''],kind=kinds[this.warmed++%kinds.length]
     show('caption',true);html('caption','<b>Rohan</b> Hold the wall. Áâéû’ 0123456789')
     show('toast',true);$('toast').className=kind;txt('toast',kind?'The Deeping Wall':'Ladder repelled · 0123456789')
     show('credit',true);txt('credit','Quickdraw   ·   +3.1 s')
     show('death',true);html('death','<h2>Fallen</h2><p>Return in 3</p>')
     $('learn').className=this.warmed%2?'risen':'';html('learn','<strong>Rank 2</strong><span>'+kbd('B')+' Choose an upgrade</span>')
     $('resolve').className=this.warmed%2?'shaken low':''
   }else if(this.warmed){
     this.warmed=0;show('death',false)
   }
 }
}
