import {she} from '../sim/night'
import {cap,dist,face,hero,kits,quickdraw,sq,turn,RUSH_HEALTH,type Objective} from '../sim/core'
import {stages} from '../sim/director'
import type {Battle} from '../sim/battle'
import {FUSE,fallingSpan,clearOfBlast} from '../sim/field'
import {BattleMap} from './map'
import {vaultPlan} from '../sim/combat'
import {LANCE_SPEED} from '../sim/riding'
import {warnings,type Warning} from './threats'
import {COST,STAMINA,braced,crushing,steadiness,window as parryWindow} from '../sim/stance'
import type {View} from '../render/view'
import {SKIP_AFTER} from '../sim/stage'
import {loot} from '../sim/saga'
import {isChampion,wardrobe} from '../sim/ascent'
import {brings,standing,xpText} from './ascent'
import {falls} from './pages'
import {say,wording} from '../bindings'
import {glyph,kbd,abilityArt,clock,strokeWarning,bowWarning,shieldMark,weaponLabel} from './glyph'
const $=(id:string)=>document.getElementById(id)!
const spoken=new Set(['toast','prompt','hint','tell','leap','order-tip'])
function txt(id:string,s:string){
 // What the battle says of keys is told in the player's own.
 if(spoken.has(id))s=say(s)
 const el=$(id);if(el.textContent!==s)el.textContent=s}
// The browser spells markup its own way, <path/> comes back as <path></path>.
// So compare with what was written last, not with what it reads back.
const written=new WeakMap<HTMLElement,string>()
function html(id:string,s:string){const el=$(id);if(written.get(el)!==s){written.set(el,s);el.innerHTML=s}}
function width(id:string,n:number){$(id).style.transform='scaleX('+cap(n).toFixed(3)+')'}
function show(id:string,v:boolean){const e=$(id);if(e.hidden===v)e.hidden=!v}
function place(el:HTMLElement,x:number,y:number){el.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0)'}
/** Small patches of every way the style sheets fill, round, shade and cut a
 * box, for the browser to learn before the battle. See Hud.rehearse. */
export function swatches(){
 const fills=['background:#a87','background:#a878','background:linear-gradient(90deg,#fed,#a874)','background:linear-gradient(#000,#fed 20%,#0000 30%,#a87 60%,#fed 70%,#876)','background:radial-gradient(ellipse at 40% 50%,#fed8,#0000)',
   'background:#234;box-shadow:0 1px 5px #000a','background:#2348;box-shadow:0 0 0 2px #fed8','background:#234;outline:1px solid #fed','border:1px solid #fed8;background:#2348']
 const cuts=['','overflow:hidden','overflow:hidden;border-radius:4px'],turns=['','translate(.4px,.3px)','rotate(31deg)','scale(1.13)']
 let out=''
 cuts.forEach((cut,c)=>turns.forEach((turn,t)=>[0,4,50].forEach((round,r)=>fills.forEach((fill,f)=>{
   out+=`<div style="position:absolute;left:${30+f*34+r*320}px;top:${120+(c*turns.length+t)*24}px;width:22px;height:12px;${cut};transform:${turn||'none'}"><i style="position:absolute;inset:-2px 5px 1px -3px;border-radius:${round}${round===50?'%':'px'};${fill}"></i></div>`
 }))))
 return out
}
export class Hud {
 private map:BattleMap
 private words=-1
 key='';lastHint='';lastMarker='';lastUpdate=0
 warning:Warning|undefined
 private lastBattle?:Battle
 private pathKey='';private nextGuide=0
 /** Blows were traded until this moment. The quiet parts of the display wait. */
 private heat=-10;private calm=true
 /** Lessons already given tonight, and the one on show. */
 private taught=new Map<string,number>();private lesson={text:'',until:-1}
 private teach(b:Battle,id:string,text:string,times=2){
   const n=this.taught.get(id)??0
   if(n>=times||b.time<this.lesson.until+2.5)return
   this.taught.set(id,n+1);this.lesson={text,until:b.time+4.2}
 }
 /** Say a rule once, at the moment it matters. */
 private lessons(b:Battle){
   const p=b.player,f=b.focus
   if(!p.alive||p.mounted||b.phase==='rain')return
   if(p.winded)this.teach(b,'winded','Out of breath. Step back a moment.')
   else if(b.hitText==='Guard broken'&&b.feedback>.5&&p.stun>0)this.teach(b,'broken',b.has('dark')?'That blow breaks a guard. Dodge it, or parry on time.':'Two red marks break a guard. Dodge or parry.')
   else if(b.duel&&b.time-b.duel.since<1)this.teach(b,'duel','A captain. Parry and press C to wear '+(she(b.nameOf(b.duel.foe))?'her':'him')+' down.',1)
   else if(f?.alive&&f.reel>.8)this.teach(b,'reel','Off balance. Strike now for half again.')
   else if(b.hitText==='Parry'&&b.feedback>.6)this.teach(b,'parry','Parried. That gave you breath back.',1)
   else if(f?.alive&&f.brace>0&&f.guard>0&&sq(f,p)<12&&!b.aiming)this.teach(b,'shield','Shield up. C breaks it, or step round it.')
   else if(f?.alive&&f.look==='mauler'&&sq(f,p)<14)this.teach(b,'mauler','Iron plate. Only heavy blows bite. Use C.')
   else if(f?.alive&&f.look==='pikeman'&&sq(f,p)<26)this.teach(b,'pike','A pike thrusts straight. Step aside, then strike.',1)
   else if(p.flurry&&p.guard>0&&p.guard<.2)this.teach(b,'flurry','Too soon. Rest your guard before a parry.',1)
 }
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
   if(this.night!==b){this.night=b;this.deedsDone=done;this.deedsUntil=12;this.taught.clear();this.lesson={text:'',until:-1};this.heat=-10}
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
       <ol id="stages" aria-hidden="true"></ol>
       <div id="order-name"></div>
       <div class="vs" id="contest">
         <div><b id="our-label"></b><span><i id="our"></i></span></div>
         <div id="opposition"><b id="other-label"></b><span><i id="their"></i></span></div>
       </div>
       <div id="resolve"><div class="row"><b id="resolve-name"></b><span id="resolve-n"></span></div>
         <div class="gauge"><i id="resolve-lost"></i><i id="resolve-bar"></i></div></div>
       <div id="order-tip"></div>
       <ol id="order-steps" hidden></ol>
     </div>
     <div id="front"><span id="score"></span><span class="time" id="game-time"></span><span id="door"></span></div>
     <canvas id="chart" aria-label="Battle map"></canvas><div id="pause-key">${kbd('T')} Map &nbsp; ${kbd('Esc')} Pause</div>
     <div id="deeds"></div>
     <div id="watch" hidden><span id="watch-word"></span><div class="gauge"><i id="watch-bar"></i></div></div>
     <div id="duel"><strong id="duel-name"></strong><div class="gauge"><i id="duel-hp"></i></div><div class="poise"><i id="duel-poise"></i></div></div>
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
         <div class="bar breath" id="breath"><i id="stamina"></i></div>
         <div class="bar renown"><i id="renown"></i></div>
         <div class="row ren"><span id="role"></span><span id="points"></span></div>
       </div><div id="lives"></div>
     </div>
     <div id="kit"></div><div id="invoke"></div><div id="learn"></div><div id="credit"></div>
     <div id="bars"><i></i><i></i><span>${kbd('Space')} Skip</span></div><div id="caption"></div>
     <div id="death"></div>`
   this.map=new BattleMap($('chart') as HTMLCanvasElement)
 }
 /** A scene has the screen. Only the words stay, in the lower of two dark bars. */
 private stage(b:Battle){
   const s=b.scene,voice=b.voice,said=!!voice&&voice.until>b.time
   if(this.base.classList.contains('staged')!==!!s)this.base.classList.toggle('staged',!!s)
   show('bars',!!s)
   if(!s)return false
   this.warning=undefined
   $('bars').classList.toggle('skip',b.time-s.since>=SKIP_AFTER)
   show('caption',said)
   if(said)html('caption',`<b>${voice!.title}</b> ${voice!.text}`)
   return true
 }
 /** One of the rehearsals below for each frame it is called with warm set. */
 static readonly rehearsals=6
 private primer?:HTMLElement
 /** Every look the battle can give the HUD, drawn once under the load curtain.
  * The browser compiles a drawing program for each kind of box, gradient,
  * shadow and clip when it first meets one, and stops the game for up to a
  * quarter of a second to do it. A part-full bar is another kind than a full
  * one. No gameplay state, event or clock is advanced by these frames. */
 private rehearse(danger:HTMLElement,v:View){
   const n=this.warmed++%Hud.rehearsals,w=v.width,h=v.height,odd=n%2===1
   const put=(id:string,x:number,y:number)=>{show(id,true);place($(id),x,y)}
   if(!this.primer){this.primer=document.createElement('div');this.primer.innerHTML=swatches();this.base.append(this.primer)}
   // Bars that are neither full nor empty, whole and at a fraction of a pixel.
   for(const id of ['resolve','duel','opposition','target','impact','threats','prompt','toast','bars','caption','credit','death','lives','drawbar'])show(id,true)
   ;['hp','stamina','renown','our','their','resolve-bar','resolve-lost','duel-hp','duel-poise','draw'].forEach((id,i)=>width(id,.137+.083*((i+n)%9)))
   $('resolve').className=['low','shaken low','lesson','shaken','lesson low',''][n]
   $('breath').className='bar breath'+['',' winded',' low'][n%3]
   $('duel').classList.toggle('open',odd);txt('duel-name','Grâsh Blacktusk  ·  Off balance')
   $('vitals').classList.toggle('risen',odd);$('power').classList.toggle('cool',odd);txt('cd',odd?'7':'');txt('lives',falls(2));$('lives').classList.toggle('last',odd)
   this.base.classList.toggle('fray',odd)
   // The marks that stand in the world.
   put('site0',w*.3+.4,h*.4);put('site1',w*.36,h*.34)
   for(const id of ['site0','site1'])if(!$(id).firstElementChild!.innerHTML)$(id).firstElementChild!.innerHTML=glyph('flag')
   place($('target'),w*.7,h*.4);$('target').className=['','gap','route'][n%3];$('mark').className=odd?'flip':'';html('mark',glyph(odd?'arrow':'flag'));txt('mark-name','Breach  ·  12 m')
   put('danger-zone',w*.5,h*.2);$('danger-zone').classList.toggle('clear',odd);$('fuse-bar').style.width='101px';txt('danger-time','Fall back   ·   3 s')
   put('leap',w*.43,h*.6);txt('leap','Q  ·  2 hops')
   for(let i=1;i<=3;i++)put('hop'+i,w*(.4+.03*i),h*.56)
   html('poi',`<div class="secondary" style="transform:translate(${Math.round(w*.62)}px,${Math.round(h*.3)}px)">${glyph('ladder')}</div>`)
   // An exchange of blows.
   const impact=$('impact');impact.className=odd?'guarded':'';impact.style.transform='rotate(1.2rad)';impact.style.opacity='.86'
   const cues=['urgent back','urgent arrow','cover arrow','urgent crush','crush back','urgent cover']
   Array.from(danger.children).forEach((el,i)=>{
     const a=el as HTMLElement
     a.hidden=false;a.className=cues[(i+n)%cues.length];a.style.transform='rotate('+[2.71,.41,-.38][i]+'rad)'
   })
   const tell=$('tell')
   put('tell',w*.57,h*.38);tell.className=['incoming','incoming cover','incoming ranged','incoming ranged crushing','',''][n]
   for(const [k,x] of [['--wind','65%'],['--life','40%'],['--poise','55%']])tell.style.setProperty(k,x)
   txt('tell','Dodge or parry')
   $('reticle').className=['hit','shoot precision locked','shoot','locked hit','precision hit',''][n]
   txt('stun','Staggered');txt('feedback','39 · 2 hits');$('feedback').className=['','parry','deflected'][n%3]
   // Panels first seen in the middle of a battle.
   const kind=['chapter','raid','rank','deed','ready',''][n]
   html('caption','<b>Rohan</b> Hold the wall. Áâéû’ 0123456789')
   $('toast').className=kind;txt('toast',kind?'The Deeping Wall':'Ladder repelled · 0123456789')
   txt('prompt','Hold E  ·  Push ladder');$('prompt').style.setProperty('--amount',odd?'46%':'0%')
   txt('credit','Quickdraw   ·   +3.1 s')
   html('death','<strong>Fallen in battle</strong><span>Rejoining the company in 3</span>')
   $('learn').className=odd?'risen':'';html('learn','<strong>Rank 2</strong><span>'+kbd('B')+' Choose an upgrade</span>')
 }
 private warmed=0
 update(b:Battle,v:View,locked:boolean,warm=false){
   if(!warm&&this.warmed){
     // The rehearsals are over. What is not written anew below goes back first.
     this.warmed=0;this.lastMarker='';this.calm=true;this.base.classList.remove('fray')
     this.primer?.remove();this.primer=undefined
     show('death',false);$('duel').classList.remove('open');$('danger-zone').classList.remove('clear');$('impact').className=$('resolve').className=''
   }
   if(!warm&&this.stage(b))return
   const p=b.player,d=b.d,o=d.objective(),q=d.order,t=b.time,aim=b.aiming
   const k=p.kit,ward=b.ward,w=v.width,h=v.height
   // Read the fixed panels before anything is written, while layout is clean.
   this.fixed=['order','toast','chart','deeds','duel'].map(id=>$(id)).filter(e=>!e.hidden).map(e=>e.getBoundingClientRect())
   const arm=isChampion(p.role)?wardrobe[p.role].arms[b.has('plain')?0:b.book[p.role]?.arm??0].name:'',key=p.look+'-'+p.mounted+'-'+aim+'-'+d.charge+arm+wording()
   if(this.words!==wording()){
     this.words=wording()
     $('pause-key').innerHTML=`${kbd('T')} Map &nbsp; ${kbd('Esc')} Pause`;$('bars').lastElementChild!.innerHTML=kbd('Space')+' Skip'
   }
   if(this.key!==key){
     this.key=key
     this.base.className=ward?'ward':'ash';this.calm=true;html('crest',glyph(p.side))
     const weapon=weaponLabel(p.look,aim,arm)
     txt('name',k.name);html('kit',`
       <div class="weapon">${glyph(weapon.icon)}<div><strong>${weapon.label}</strong>
       <span>${weapon.swap}</span></div></div>
       <div class="shortcut"><div class="keyring" id="power">${glyph(abilityArt[p.role])}<span id="cd"></span>${kbd('Q')}</div><div>${k.ability}</div></div>`)
   }
   txt('chapter',String(d.stage+1).padStart(2,'0')+'   /   '+d.chapter)
   const track=stages.slice(0,d.stageCount).map((s,i)=>`<li class="${i<d.stage?'done':i===d.stage?'now':''}" title="${s}"></li>`).join('')
   html('stages',track)
   const slip=d.job.slip,creeping=slip.hidden&&slip.open
   show('watch',creeping)
   if(creeping){
     width('watch-bar',slip.alert);txt('watch-word',slip.alert<.05?'Unseen':slip.alert<.6?'Somebody is looking':'Nearly seen')
     $('watch').className=slip.alert>=.6?'hot':''
   }
   txt('fraction',o.status)
   txt('order-name',o.label)
   const previous=d.ledger.at(-1)
   const tip=o.tag!=='Side passage'&&d.fallAt<0&&d.window>0&&previous&&previous.phase===b.phase?previous.name+'  ·  '+(d.last===p.side?d.tally&&previous.assisted&&b.phase!=='dawn'?d.raid?'Raid credited':'Stand credited':d.solo&&!previous.assisted?'Won, but not by you':'Order secured':'Enemy took the post'):o.hint
   // In the thick of it only what decides the next blow stays bright.
   if(t-b.lastBlow<.6||t-b.attackAt<.6||t-b.injured<.6)this.heat=t
   const calm=warm||t-this.heat>2||t<this.heat
   if(calm!==this.calm){this.calm=calm;this.base.classList.toggle('fray',!calm)}
   this.lessons(b)
   const siege=d.siege,lesson=siege&&t>3&&t<11.5
   txt('order-tip',lesson?d.stand?'Win orders, save stores and fell captains to break it'+(b.m.length==='slice'?' before the breach is lost.':'. Do not lose the last door.'):'Win orders and raid stores to break it. At zero '+(b.m.length==='slice'?'Rohan breaks.':'the Hornburg falls.'):tip)
   $('order-tip').classList.toggle('lesson',lesson)
   const job=d.job,big=job.live&&!job.winner
   show('order-steps',big)
   if(big)html('order-steps',job.steps.map((s,i)=>`<li class="${i<job.step?'done':i===job.step?'now':''}">${s}</li>`).join(''))
   show('resolve',siege)
   if(siege){
     const since=t-d.shakenAt,fell=d.shaken>0&&since<2.4
     txt('resolve-n',(fell?'−'+Math.max(1,Math.round(d.shaken))+'   ':'')+(d.resolve<=0?'Broken':Math.ceil(d.resolve)+'%'))
     txt('resolve-name',d.stand?d.stands?b.m.length==='slice'&&b.phase!=='breach'?'They will not break before the breach':d.storming||b.phase==='sortie'?'They will not break before the last door':'The host stands firm · Win this order':'Host’s fury':d.stands?b.m.length==='slice'&&b.phase!=='breach'?'They stand until the last fight':d.storming||b.phase==='sortie'?'They stand until the hall falls':'Rohan stands firm · Win this order':'Hornburg resolve')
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
   txt('score',siege?d.score+' / '+d.ledger.length+' orders':d.tally?(d.raid?'Raids  ':'Stands  ')+d.raids+' / '+d.raidTarget+(b.m.mode==='free'?'  ·  '+d.score+' of '+d.ledger.length+' orders':''):d.score+' / '+d.ledger.length+' orders');txt('game-time',clock(b.fought))
   // The gate comes first. Once that is settled, only the last door is left.
   const inner=d.stand&&b.m.length!=='slice'&&(b.field.open||d.barred||b.phase==='sortie'||b.phase==='dawn')
   txt('door',inner?'Last door '+Math.round(d.door)+'%':d.barred?'Grate shut':b.field.open?'Gate open':'Gate '+Math.round(d.gateHP)+'%')
   txt('hpnum',Math.ceil(p.hp)+' / '+p.max);width('hp',p.hp/p.max)
   width('stamina',p.stamina/STAMINA)
   $('breath').className='bar breath'+(p.winded?' winded':p.stamina<COST.heavy?' low':'')
   const bout=b.duel
   // The blast warning needs that place, and nobody duels beside a lit fuse.
   show('duel',warm||!!bout?.foe.alive&&p.alive&&!(d.runnerLive&&d.ignition>=0))
   if(bout?.foe.alive){
     const f=bout.foe
     txt('duel-name',b.nameOf(f)+(f.reel>0?'  ·  Off balance':''));width('duel-hp',f.hp/f.max);width('duel-poise',f.reel>0?1:f.posture/steadiness(f))
     $('duel').classList.toggle('open',f.reel>0)
   }
   const lead=isChampion(p.role)?standing(b.book,p.role):null
   width('renown',lead?lead.into/lead.need:b.renown/b.heroCost)
   txt('role',lead?b.lent?'Lent for tonight':'Rank '+lead.rank:b.unlocked?'Hero ready':b.alone?'On foot':'Renown')
   txt('points',lead?b.lent?'':xpText(lead):b.alone?'No champion left':Math.floor(b.renown)+' / '+b.heroCost)
   show('lives',b.lives>=0)
   if(b.lives>=0){txt('lives',falls(b.lives));$('lives').classList.toggle('last',b.lives===1)}
   $('vitals').classList.toggle('risen',t-b.rankAt<2.6)
   txt('cd',p.cool>.03?String(Math.ceil(p.cool)):'')
   $('power').classList.toggle('cool',p.cool>.03)
   const hot=warm||d.fallAt<0&&b.unlocked&&!p.flight&&!p.link
   show('invoke',hot)
   if(hot)html('invoke',kbd('H')+' Choose a hero')
   const risen=t-b.rankAt<3.4,choose=b.choices>0
   show('learn',warm||p.alive&&!hot&&(risen||choose))
   $('learn').className=risen?'risen':''
   if(risen||choose||warm)html('learn',risen?`<strong>Rank ${b.rank.rank}</strong><span>${choose?kbd('B')+' Choose an upgrade':b.champion?'Brings '+brings(b.champion,b.rank.rank):'Rank gained'}</span>`:kbd('B')+' Upgrade ready')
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
   const unsafe=d.runnerLive&&d.ignition>=0&&!clearOfBlast(p)
   const regroup=b.rallyAvailable&&(unsafe|| (d.runnerLive&&d.ignition<0&&b.ward?Math.abs(p.x-13)>6||p.y<6:dist(p,o)>19||Math.abs(p.y-b.field.height(o.x,o.z))>4))
   const prompt=warm?'Hold E  ·  Push ladder':p.link?p.link.dir===1?'Climbing…':'Climbing down…':p.flight?'':b.usePrompt||(
     p.mounted&&d.interactable()?'M  ·  Dismount to '+d.verb().toLowerCase():
     regroup&&!d.carried?'F  ·  '+(d.runnerLive?d.ignition>=0?'Fall back to safety':b.ward?'Reach the lookout':'Join the escort':o.tag==='Hunt'?'Rejoin the hunt':o.tag==='Protect'||o.tag==='Intercept'?'Rejoin your company':'Rejoin at '+o.tag):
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
     else if(t<this.lesson.until)hint=this.lesson.text
     else if(b.focus?.alive&&sq(b.focus,p)<17&&!aim)hint='LMB  Strike    /    C  Heavy    /    RMB  Block    /    Space  Dodge'
     else if(p.role==='rusk'&&p.cool<=0)hint='LMB  Shoot    /    RMB  Focus    /    Q  Quickdraw'
     else if(p.role==='kesh'&&p.cool<=0)hint='RMB  Focus on the head    /    Q  Vault    /    F  Slide downhill'
     else if(aim)hint='LMB  Shoot    /    RMB  Focus'
     else if(basic)hint=(b.time<11?'WASD  Move     /     Mouse  Look     /     Shift  Run':'LMB  Strike    /    C  Heavy    /    RMB  Block    /    Space  Dodge')
     else if(p.dash>.1)hint='Dodge   '+p.dash.toFixed(1)+'s'
   }
   txt('hint',hint);$('hint').classList.toggle('lesson',hint!==''&&hint===this.lesson.text)
   const via=this.guide(b,o)
   const destination=via??o
   const mapped=v.opts.map&&w>720&&h>560
   show('chart',mapped)
   if(mapped)this.map.paint(b,o,via)
   const standard=!via&&o.tag!=='Side passage'&&!!q&&['post','ride','rally','escort','counter','colours','rescue','dig'].includes(q.task)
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
   const blast=d.runnerLive&&d.ignition>=0&&p.alive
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
   }else html('poi','')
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
       e.className=(cue.left<.32?'urgent ':'')+(cue.escort?'cover ':'')+(cue.arrow?'arrow ':'')+(!cue.arrow&&!cue.escort&&crushing(cue.from)?'crush ':'')+(Math.abs(cue.angle)>1.61?'back':'')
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
       const pike=alert?.look==='pikeman',heavy=!!alert&&!first?.arrow&&!shield&&crushing(alert)
       const ring=shield?'incoming cover':heavy?'incoming ranged crushing':first?.arrow||pike?'incoming ranged':alert?'incoming':''
       tell.className=ring
       tell.style.setProperty('--life',Math.round(mark.hp/mark.max*100)+'%')
       tell.style.setProperty('--poise',!alert&&braced(mark)?Math.round(100*(mark.reel>0?1:mark.posture/steadiness(mark)))+'%':'0%')
       if(alert){
         tell.style.setProperty('--wind',Math.round(100*first.progress)+'%')
         const block=p.guard>0&&Math.abs(turn(p.yaw,face(p,alert)))<1.63
         const exposed=aim||Math.abs(first.angle)>1.61
         const avoid=p.mounted?'Gallop':p.dash<=0?'Dodge':aim?'Move':'Turn'
         const action=heavy&&p.stun<=0&&!p.mounted?block&&p.guard<parryWindow(p)?'Parry':aim||exposed?avoid:p.dash<=0&&!p.winded?'Dodge or parry':'Parry':block?p.guard<parryWindow(p)&&!first.arrow?'Parry':'Blocking':exposed?avoid:p.stun>0?'':'Block'
         txt('tell',shield?(block?'Shielding':aim?'R · Melee':Math.abs(first.angle)>1.61?'Turn':'K · Cover'):
           first.arrow?(action?'Arrow · '+action:'Arrow'):pike?(action?'Pike · '+action:'Pike'):action)
       }else txt('tell',mark.reel>0?'Off balance':mark.brace>0&&mark.guard>0?'Guarded':mark.elite||mark.company==='courier'?b.nameOf(mark):'')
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
   $('feedback').className=b.hitText==='Parry'?'parry':/Deflected|Shield block|Guard broken/.test(b.hitText)?'deflected':''
   show('death',!p.alive)
   if(!p.alive)html('death',`<strong>Fallen in battle</strong><span>${d.toll.credit?d.solo?'Two falls. One order lost. ':d.raid?'Two falls. One raid lost. ':'Two falls. One stand lost. ':''}${d.toll.heart?'The host takes heart. ':''}${d.toll.ground?'They gained ground. ':''}${b.lives===0?'That was your last life.':`${d.toll.credit||d.toll.ground||d.toll.heart?'Rejoining in':'Rejoining the company in'} ${Math.max(1,Math.ceil(p.respawn-p.dead))}`}</span>${b.lives>0?`<span>${falls(b.lives)}</span>`:''}`)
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
   if(warm)this.rehearse(danger,v)
 }
}
