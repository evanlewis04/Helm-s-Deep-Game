'use strict'
// All paths are relative to Field-studies.html so it works with file://.
const byId=id=>document.getElementById(id)
const root='evidence/'
const fighters=[
 ['serin','Caelan','Marshal','The marshal’s green cowl sits over a band of mail. A sheepskin mantle, six-point brooch and loose plait move with the sword-and-shield stance.'],
 ['kesh','Liswen','Pathfinder','The shooting glove closes around the string. Liswen can take the downhill stair on a shield with F, then draw and loose on command. Q vaults across a marked line of enemies.'],
 ['tor','Durn Brassbound','Gate knight','A short stance, brass-bound braids and fluted plates leave room for a two-handed hammer. Both hands stay on the haft during the swing.'],
 ['vela','Ysra','Beacon keeper','An ash-white hood frames a weathered face. The silver locks fall over layered wool. The lamp in the staff turns independently when First light goes up.'],
 ['rider','Hildred','Rohirrim captain','A tall horsehair crest and a round shield identify the lance captain in the column. The Armoury shows the dismounted kit. See First light for the ride.'],
 ['warden','Rohan guard','Shield infantry','The starting guard wears a plumed helmet, mail and overlapping shoulder plates. The shield follows the arm during a block, including the physical arrow test.'],
 ['raider','Uruk shield','Assault infantry','Broken teeth, a hinged jaw, a dented brow plate and a tall, notched shield. The painted device and the shoulder spikes are original to Rainward.'],
 ['pikeman','Uruk pikeman','Pike infantry','The ridged steel face guard leaves a narrow sight line. The second hand slides down the pike into a braced thrust.'],
 ['climber','Uruk climber','Ladder crew','Torn ears, loose lengths of hair, pinned hide and a lighter shoulder leave the climber free to bear the rail and hook a defender at the top.'],
 ['runner','Uruk firebrand','Lantern bearer','Look for the pointed hood and copper lantern on the approach. This developer role shares the courier’s equipment. In the siege the courier carries the objective.'],
 ['rusk','Rusk Reedeye','Orc bowmaster','A new Isengard champion. Rusk wears a sight guard and a crest of tied feathers. Press Q for four seconds of faster draws. Each arrow still needs an attack input.'],
 ['vark','Grâsh Blacktusk','Break captain','Raked steel, a dark tusk and a serrated crest distinguish the break captain. Two axes spread wide in a charge. Hits during Blood rush restore health.']
]
const atlas=[
 ['descent','The inward bend','Descent arrows','Follow the arrows from the high gate to the valley. The new road moves 18 metres inwards as it drops from the gate at x = −27 to the foot at x = −9. The court and outer wall retain their elevations.'],
 ['top','The whole field','Overhead','An unmarked view of the mirrored ground plan. The mountains, defence works, road, gates, ladders and breach have exchanged sides in world space.'],
 ['above','Down the causeway','From the gate','The upper landing leaves the gate in a straight line. The turn comes after the walls, with room for companies to pass.'],
 ['below','Back to the gate','From the valley','Look up the same curve from the foot. The inside shoulder rises into a continuous road and joins the gateway on the upper terrace.'],
 ['fort','The Hornburg','Fortifications','The route returns under the fort. The approach and the upper court share the same mirrored ground, stairs and collision surfaces.'],
 ['yard','The lower court','Retreat route','The route through the yard carries defenders from the gap towards the keep. The main stair and the new road can be used in either direction.']
]
const sky=[
 ['valley','The first watch','Cold rain','The defenders look out over the valley. The light on the wet edge of a parapet separates it from the deeper blue of the rain.'],
 ['parapet','On the wall','Torchlight','Local torchlight and broad, cool sky light reveal the stone grain and pick out nearby armour.'],
 ['tower','The watch towers','Wall assault','Compare the torch pools on dark stone and the outline of the upper wall against the sky.'],
 ['courtyard','Below the keep','Retreat','The exposed court has to stay readable while troops change direction. The surface response depends on rain, angle and local light.'],
 ['horn','The gates open','Ride-out','Look towards the sortie as the light begins to warm.'],
 ['ridge','The ridge','First light','Light breaks over the ridge beyond the rain. The relief company enters from the high ground.'],
 ['riders','The Rohirrim','Charge','The last light change is timed to the riders. See First light under Films to hear the score open up at the same moment.']
]
const blast=[
 ['blast-buildup','The warning','01  /  Fuse','A hot line in the wall and the warning on the ground mark the unsafe area while both companies can still move.'],
 ['blast-fracture','Fracture','02  /  Mortar','The mortar lights up at the foot of the wall. The first pressure pulse is about to reach the apron.'],
 ['blast-flash','First flash','03  /  Ignition','A short flash leads the main column of earth and stone. The camera stays on the field.'],
 ['blast-impact','The breach','04  /  Impact','The masonry breaks away. Local light and a second pulse carry the impact outwards from the sluice.'],
 ['blast-plume','Dust and stone','05  /  Debris','Heavy blocks take separate arcs. The dust rises above the fighting line while smaller fragments travel out to the sides.'],
 ['blast-opening','Through the gap','06  /  Opening','The walkable lane opens as the wall falls. Squads can change direction while the dust is still settling.'],
 ['blast-clear','The new front','07  /  Contact','The first wave can cross the rubble and fight over the inner post.'],
 ['approach','From both sides','08  /  Player view','Follow the actual objective marker, warning, impact and entry from the player’s shoulder. These views include the live HUD.']
]
const films=[
 ['The-breach','The breach','Grâsh · 18 s','Cover the firebrand, clear the blast zone and follow the assault through the falling wall.','approach/vark-spray'],
 ['Across-the-line','Across the line','Liswen · 15 s','From the defenders’ side, watch the approach and the changing order as the wall opens.','approach/kesh-impact'],
 ['First-light','First light','Hildred · 18 s','Follow the ridge company on horseback. Listen for the horn, the heavier rhythm and the change of harmony as the riders arrive.','riders']
]
const chapters={fighters:['Fighters',fighters],map:['Battlefield',atlas],breach:['Breach',blast],light:['Light',sky],films:['Films',films]}
const figureTabs=[['face','Face'],['armour','Armour'],['kit','Full kit'],['attack','Attack'],['close','Close-up'],['body','Stance'],['play','In battle'],['motion','Motion']]
const closeNames=['face','armour','kit','attack']
const front=[['retire','Fall back'],['warning','Warning'],['impact','Impact'],['spray','Debris'],['break','Gap'],['enter','Enter'],['cross','Cross'],['fight','Fight']]
let section,slug,shot,ordinal=0,compare='pair',motion=3,split=50
const link=(url,label,current=false,cls='')=>'<a class="'+cls+'" href="'+url+'"'+(current?' aria-current="page"':'')+'>'+label+'</a>'
const shotPath=(s,v='after')=>root+v+'/'+s+'.jpg'
function image(url,alt,cls=''){return '<img class="'+cls+'" src="'+url+'" alt="'+alt+'">'}
function mini(group,k,img){
 if(group==='fighters')return image('public/portraits/'+k+'.webp','')
 return image(shotPath(group==='films'?img:k==='approach'?'approach/vark-cross':k),'','photo')
}
function go(delta){
 const rows=chapters[section][1],next=(ordinal+delta+rows.length)%rows.length
 location.hash=[section,rows[next][0],shot].join('/')
}
function views(){
 if(section==='fighters')return slug==='rusk'?[...figureTabs,['quickdraw','Quickdraw']]:figureTabs
 if(section==='breach'&&slug==='approach')return front
 return []
}
function switchMode(value){compare=value;showMedia()}
function showMedia(){
 const [caption,items]=chapters[section]
 const [id,title,sub,blurb,poster]=items[ordinal]
 const isFighter=section==='fighters',isFilm=section==='films',isMotion=shot==='motion',isApproach=id==='approach'
 const model=isFighter&&(closeNames.includes(shot)||shot==='quickdraw')
 const stage=byId('stage'),controls=byId('compare')
 const label=views().find(v=>v[0]===shot)?.[1]||''
 const key=isFighter?id+'-'+(isMotion?'motion-'+motion:shot):id
 const current=model?root+'armoury/'+id+(shot==='face'?'':'-'+shot)+'.jpg':
   isApproach?shotPath('approach/vark-'+shot):isFilm?root+id+'.mp4':shotPath(key)
 const prior=isApproach?shotPath('approach/kesh-'+shot):shotPath(key,'before')
 const paired=!model&&!isFilm&&id!=='rusk'
 const names=isApproach?['Defence','Assault']:['2.0','3.0']
 const style=isApproach?frontMode:compare
 const subject=title+(label?' · '+label:'')
 byId('name').textContent=title
 byId('role').textContent=(isFighter?(ordinal<6?'Rohan':'Isengard'):caption)+'   /   '+sub
 byId('desc').textContent=blurb
 byId('method').textContent=isFilm?'1080p · 30 frames per second. Fixed-step battle capture with sound from the in-game mixer. Start playback to hear it.':
   model?shot==='quickdraw'?'Keyboard input during a developer deployment. The timer at the lower left shows the remaining fast-draw window.':'3.0 · The Armoury uses the game’s combat mesh, gear, rig and rain lighting. Drag in the live view to turn the fighter.':
   isFighter?isMotion?'Seven samples from a scripted walk and attack, spaced by simulation tick. Use the slider to inspect hand and foot position.':
     shot==='play'?'Four seconds into the wall deployment. The normal shoulder camera follows a seeded player in a live crowd. The HUD is hidden.':'A clear stretch of parapet with a fixed camera. Nearby fighters are removed to show the silhouette.':
   isApproach?'3.0 · Two combat paths at corresponding points in the breach. Each player has a different objective.':
   section==='map'?'The camera looks at corresponding world coordinates. The top-down view faces the valley. Health bars, lettering and fighters keep their handedness.':
   section==='light'?'Both views use the Balanced preset, WebGL 2 and the same 1080p framing in mirrored world space.':
   'Both timelines are aligned to the live detonation. The gameplay camera is free during the sequence.'
 const openPrior=paired&&style==='before'
 let links=link(openPrior?prior:current,isFilm?'Open film ↗':paired?'Open '+names[openPrior?0:1]+' ↗':'Open image ↗')
 if(isFighter)links+=link('Rainward-3.0.html?debug=1&inspect='+id,'Inspect in 3D ↗',false,'inspect')
 byId('open').innerHTML=links
 controls.innerHTML=''
 if(isFilm){
   stage.innerHTML='<video controls preload="metadata" playsinline poster="'+shotPath(poster)+'" src="'+current+'" aria-label="'+subject+'"></video>'
   return
 }
 const photo=(old)=>image(old?prior:current,(old?names[0]:names[1])+' / '+subject)
 const badge=(old)=>'<strong class="badge '+(old?'':'new')+'">'+names[old?0:1]+'</strong>'
 if(!paired)stage.innerHTML=photo(false)
 else{
   if(style==='pair')stage.innerHTML='<div class="pair"><div>'+photo(true)+badge(true)+'</div><div>'+photo(false)+badge(false)+'</div></div>'
   else if(style==='wipe'){
     stage.innerHTML='<div class="wipe" style="--split:'+split+'%">'+photo(false)+'<div class="over">'+photo(true)+'</div>'+badge(true)+badge(false)+'<i></i><input id="divider" value="'+split+'" type="range" min="0" max="100" aria-label="Comparison divider"></div>'
     byId('divider').oninput=e=>{split=e.target.value;e.target.parentElement.style.setProperty('--split',split+'%')}
   }else stage.innerHTML=photo(style==='before')+badge(style==='before')
   const modes=[['pair','Side by side'],['wipe','Wipe'],['before',names[0]],['after',names[1]]]
   controls.innerHTML=modes.map(([value,name])=>'<button data-mode="'+value+'" aria-pressed="'+(style===value)+'">'+name+'</button>').join('')+'<span>'+(style==='wipe'?'Drag the divider':isApproach?'Two perspectives':'Compare releases')+'</span>'
   for(const button of controls.querySelectorAll('button'))button.onclick=()=>{
     const v=button.dataset.mode
     if(isApproach){frontMode=v;showMedia()}else switchMode(v)
     controls.querySelector('[data-mode='+v+']').focus({preventScroll:true})
   }
 }
 if(isMotion){
   const row=document.createElement('label')
   row.innerHTML='Move <input aria-label="Movement frame" value="'+motion+'" min="0" max="6" type="range"><output>Frame '+(motion+1)+' / 7</output>'
   controls.append(row)
   row.querySelector('input').oninput=e=>{
     const n=+e.target.value
     for(const element of stage.querySelectorAll('img'))element.src=element.src.replace('motion-'+motion+'.jpg','motion-'+n+'.jpg')
     for(const anchor of byId('open').querySelectorAll('a'))anchor.href=anchor.href.replace('motion-'+motion+'.jpg','motion-'+n+'.jpg')
     row.querySelector('output').value='Frame '+(n+1)+' / 7'
     motion=n
   }
 }
}
let frontMode='pair'
function render(){
 const [group,entry,view]=location.hash.slice(1).split('/')
 section=Object.hasOwn(chapters,group)?group:'fighters'
 const [caption,items]=chapters[section]
 ordinal=Math.max(0,items.findIndex(item=>item[0]===entry))
 slug=items[ordinal][0]
 const tabs=views()
 shot=tabs.some(t=>t[0]===view)?view:tabs[0]?.[0]||''
 document.title=items[ordinal][1]+' · Rainward 3.0'
 byId('category').textContent=caption
 byId('counter').textContent=String(ordinal+1).padStart(2,'0')+' / '+String(items.length).padStart(2,'0')
 byId('chapters').innerHTML=Object.entries(chapters).map(([id,[name,rows]])=>link('#'+id+'/'+rows[0][0],name,section===id)).join('')
 const menu=byId('list')
 menu.innerHTML=items.map(([id,name,sub,,img])=>link('#'+section+'/'+id+'/'+shot,mini(section,id,img)+'<div>'+name+'<small>'+sub+'</small></div>',id===slug)).join('')
 const selected=menu.querySelector('[aria-current]')
 if(menu.scrollWidth>menu.clientWidth+3)menu.scrollLeft=selected.offsetLeft-menu.offsetLeft-12
 byId('views').innerHTML=tabs.map(([id,name])=>link('#'+section+'/'+slug+'/'+id,name,shot===id)).join('')
 showMedia()
}
byId('prev').onclick=()=>go(-1)
byId('next').onclick=()=>go(1)
addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,video'))return
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault()
   go(e.key==='ArrowRight'?1:-1)
 }
})
addEventListener('hashchange',render)
render()
