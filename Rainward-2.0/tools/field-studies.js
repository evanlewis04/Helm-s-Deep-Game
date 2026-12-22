'use strict'
const $=key=>document.getElementById(key)
const rows=JSON.parse($('data').textContent)
const all=Object.values(rows).flat()
const cursor={views:0,videos:0,champions:0}
const put=(id,text)=>{$(id).textContent=text}
let current=null
function setCut(c){
 const percent=Math.min(100,Math.max(0,Math.round(c)))
 $('slider').value=percent
 $('slider').setAttribute('aria-valuetext',percent+'% original, '+(100-percent)+'% Rainward 2.0')
 $('still').style.setProperty('--cut',percent+'%')
 $('divider').hidden=percent===0||percent===100
 $('left').hidden=percent<24||percent===100
 $('right').hidden=percent>76||percent===0
 for(const ctl of $('controls').children){
   const v=Number(ctl.dataset.cut)
   ctl.setAttribute('aria-pressed',String(v===50?percent>0&&percent<100:percent===v))
 }
}
$('slider').oninput=e=>setCut(e.target.value)
for(const control of $('controls').children)control.onclick=()=>setCut(control.dataset.cut)
function rail(mode){
 $('rail').replaceChildren()
 for(const other of Object.keys(rows))$(other).setAttribute('aria-pressed',String(other===mode))
 rows[mode].forEach((item,i)=>{
   const picture=item.after||item.portrait
   const button=document.createElement('button'),thumb=document.createElement(picture?'img':'span')
   if(picture){thumb.src=picture;thumb.alt='';if(item.portrait)thumb.className='portrait'}
   else{thumb.textContent=String(i+1).padStart(2,'0');thumb.className='no'}
   const caption=document.createElement('span')
   for(const [tag,message] of [['b',item.title],['small',item.place]]){
     const word=document.createElement(tag)
     word.textContent=message;caption.append(word)
   }
   button.append(thumb,caption);button.onclick=()=>jump(item.id)
   $('rail').append(button)
 })
}
function jump(id){
 if(location.hash.slice(1)!==id)location.hash=id
}
function revealActive(){
 const group=$('rail'),focus=group.children[cursor[current]]
 if(!focus)return
 const rel=focus.getBoundingClientRect(),box=group.getBoundingClientRect()
 if(rel.top<box.top)group.scrollTop+=rel.top-box.top
 if(rel.bottom>box.bottom)group.scrollTop+=rel.bottom-box.bottom
 if(rel.left<box.left)group.scrollLeft+=rel.left-box.left
 if(rel.right>box.right)group.scrollLeft+=rel.right-box.right
}
function show(){
 const item=all.find(e=>e.id===location.hash.slice(1))||all[0]
 const video=!!item.video,hero=!!item.play,mode=hero?'champions':video?'videos':'views'
 if(current!==mode)rail(mode)
 current=mode
 const n=cursor[mode]=rows[mode].indexOf(item)
 const group=$('rail'),focus=group.children[n]
 for(const tile of group.children)tile.setAttribute('aria-current',String(tile===focus))
 revealActive()
 put('count',String(n+1).padStart(2,'0')+'   /   '+String(rows[mode].length).padStart(2,'0'))
 put('where',hero?[item.team,item.role,item.sector].join('   /   '):video?'In motion   /   '+item.place:item.team+'   /   '+item.place+'   /   '+(item.tick/30).toFixed(2)+' s')
 put('title',item.title)
 put('body',item.body)
 document.title=item.title+' · Rainward field studies'
 for(const id of ['still','controls','counts'])$(id).hidden=video
 $('movie').pause();$('movie').hidden=!video
 $('movie').removeAttribute('src')
 $('movie').loop=hero
 $('movie').muted=hero
 $('fileOne').classList.toggle('deploy',hero)
 $('moves').hidden=!hero
 $('capture').href=item.details||'HANDOFF.md'
 if(hero){
   $('movie').src=item.video
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)$('movie').play().catch(()=>{})
   $('fileOne').href=item.play;$('fileTwo').href=item.video
   put('fileOne','Play as '+item.title.split(' ')[0]+' ↗');put('fileTwo','Open video ↗')
   put('context',item.place);put('explain','F2 to change deployment')
   put('result',item.report)
   $('bindings').replaceChildren()
   for(const [key,tip] of item.hints){
     const el=document.createElement('div'),kbd=document.createElement('kbd')
     kbd.textContent=key;el.append(kbd,tip);el.className='bind'
     $('bindings').append(el)
   }
   put('method','This '+item.seconds.toFixed(1)+' s demonstration uses scripted controls with the game HUD and no sound. Play opens the same offline deployment'+(item.time?', '+item.time.toFixed(1)+' s before the clip begins.':'.')+' Click inside the game for mouse control. Press Esc to pause.')
 }else if(video){
   $('movie').src=item.video
   $('fileOne').href=item.video;$('fileTwo').href=item.details
   put('fileOne','Open video ↗');put('fileTwo','Capture notes ↗')
   put('context',item.place);put('explain','')
   put('method',item.id==='signals'?'Recorded from the production renderer with the HUD on, using a scripted controller. Playback cadence is fixed. The browser timings are measured separately.':'These controlled comparisons isolate a change during development. They are separate from the final gameplay recording.')
 }else{
   $('movie').load()
   $('old').src=item.before;$('new').src=item.after
   $('old').alt='Original Rainward · '+item.title
   $('new').alt='Rainward 2.0 · '+item.title
   $('fileOne').href=item.before;$('fileTwo').href=item.after
   put('fileOne','Original JPEG ↗');put('fileTwo','2.0 JPEG ↗')
   put('context','1920 × 1080   /   Balanced   /   FXAA   /   WebGL 2')
   put('explain','Drag to compare')
   put('method','Both views use seed 137 and the original eye position, direction and field of view at tick '+item.tick+'. Changes to movement and AI can put fighters in different places. Only the first two columns of fighters are simulated.')
   $('numbers').replaceChildren()
   item.counts.forEach((counts,i)=>{
     const row=document.createElement('tr')
     for(const value of [i?'2.0':'Original',...counts]){
       const cell=document.createElement('td');cell.textContent=value.toLocaleString('en-US');row.append(cell)
     }
     $('numbers').append(row)
   })
 }
}
function step(d){
 const group=rows[current]
 jump(group[(cursor[current]+d+group.length)%group.length].id)
}
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1)
for(const t of Object.keys(rows))$(t).onclick=()=>jump(rows[t][cursor[t]].id)
$('expand').onclick=async()=>{
 if(!document.fullscreenElement)await $(current==='views'?'media':'movie').requestFullscreen()
 else await document.exitFullscreen()
}
if(!document.fullscreenEnabled)$('expand').hidden=true
window.addEventListener('keydown',e=>{
 if(['INPUT','VIDEO'].includes(e.target.tagName)||e.metaKey||e.altKey||e.ctrlKey)return
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}
 if(current==='views'&&['1','2','3'].includes(e.key))setCut((3-Number(e.key))*50)
})
window.addEventListener('hashchange',show)
setCut(38);show()
new ResizeObserver(revealActive).observe($('rail'))
document.fonts.ready.then(revealActive)
