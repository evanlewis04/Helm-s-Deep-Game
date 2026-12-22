/** Offline record viewer. No network calls or live game state. */
'use strict';
(() => {
const $=id=>document.getElementById(id)
const {runs,map,kits,stride}=JSON.parse($('data').textContent)
const field=$('field'),ctx=field.getContext('2d')
const C={ward:'#8beee2',ash:'#ff965c',gold:'#ffcd65',white:'#fff6df',red:'#ff655f',ink:'#06111a'}
const tm=s=>Math.floor(Math.round(s)/60)+':'+String(Math.round(s)%60).padStart(2,'0')
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
const text=(id,msg)=>{if($(id).textContent!==String(msg))$(id).textContent=msg}
const bytes=raw=>Uint8Array.from(atob(raw),s=>s.charCodeAt(0))
const labels={rain:'Watch',wall:'Ladders',fuse:'Lantern',breach:'Breach'}
const roles={swing:'Striking',shoot:'Shooting',climb:'Climbing',guard:'Guarding',block:'Guarding',fall:'Falling',fallen:'Respawn',hit:'Stagger',cast:'Ability',leap:'Vault',idle:'Ready',slide:'Sliding',ride:'Riding'}
const forces={ward:'Rohan',ash:'Isengard'}
let team,r,raw,base,baseID,zoom=false,clock=0,index=0,progress=0,playing=false,stamp=0,raf=0
let W=0,H=0,px=1,sx=1,sy=1,ox=0,oy=0
const X=x=>ox+x*sx,Z=z=>oy+z*sy
const line=(g,x1,z1,x2,z2,col,size=1)=>{
  g.beginPath();g.moveTo(x1,z1);g.lineTo(x2,z2);g.strokeStyle=col;g.lineWidth=size;g.stroke()
}
const circle=(g,x,z,rad,bg,fg,width=1)=>{
  g.beginPath();g.arc(x,z,rad,0,Math.PI*2)
  if(bg){g.fillStyle=bg;g.fill()}
  if(fg){g.strokeStyle=fg;g.lineWidth=width;g.stroke()}
}
function diamond(g,x,z,r,bg,fg,width=1){
  g.beginPath();g.moveTo(x,z-r);g.lineTo(x+r,z);g.lineTo(x,z+r);g.lineTo(x-r,z);g.closePath()
  if(bg){g.fillStyle=bg;g.fill()}
  if(fg){g.strokeStyle=fg;g.lineWidth=width;g.stroke()}
}
function rect(g,x,z,w,h,bg,fg,width=.1){
  if(bg){g.fillStyle=bg;g.fillRect(x,z,w,h)}
  if(fg){g.lineWidth=width;g.strokeStyle=fg;g.strokeRect(x,z,w,h)}
}
// The map layer has a known world-space extent. Only changes to the gate
// or spillway require us to redraw the sampled ground and masonry.
function drawTerrain(k){
  baseID=k
  if(!base)base=document.createElement('canvas')
  const R=15
  base.width=136*R;base.height=136*R
  const g=base.getContext('2d'),cells=bytes(map.ground[k])
  g.setTransform(R,0,0,R,70*R,48*R)
  const ink='#0d1b21',edge='#a3b1a4'
  const gradient=g.createLinearGradient(0,-44,0,77)
  gradient.addColorStop(0,'#162e38');gradient.addColorStop(.42,'#132c36');gradient.addColorStop(1,'#20383a')
  rect(g,-70,-48,136,136,gradient)
  let seed=193608
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
  const row=(x,z,w,d)=>{
    rect(g,x,z,w,d,'#375059','#9fa895',.18)
    for(let j=0;j<d-.56;j+=1.3){
      for(let i=(j>0&&Math.round(j/1.3)%2===0?-1:0);i<w-.2;i+=2.2){
        const left=Math.max(i,0),right=Math.min(w,i+2.2)
        rect(g,x+left+.03,z+j+.08,right-left-.09,Math.min(1.16,d-j-.12),
          rnd()>.6?'#556c6c':'#496064','#273c41',.08)
      }
    }
  }
  for(let j=0;j<214;j++)for(let i=0;i<182;i++){
    const n=cells[j*182+i],x=i/2-47,z=j/2-36
    if(n===255)rect(g,x-.25,z-.25,.51,.51,'#0b1920')
    else if(z<37&&n>0)rect(g,x-.25,z-.25,.515,.515,'rgba(106,136,141,'+(.09+n/240)+')')
    else if(z<3)rect(g,x-.25,z-.25,.515,.515,'#30474a87')
  }
  // Valley contours, compass grid and field texture.
  g.lineJoin='round'
  for(const side of [-1,1]){
    for(let j=0;j<23;j++){
      const radius=side===-1?48.6:44.6
      g.beginPath()
      for(let z=-46;z<=85;z++){
        const x=side*(radius+j*.95+Math.sin(z*.048+j*.052)*3+Math.sin(z*.29+j*.11)+rnd()*.43)
        z===-46?g.moveTo(x,z):g.lineTo(x,z)
      }
      g.strokeStyle=j%4?'#73969c42':'#96a9a778';g.lineWidth=j%4?.085:.15;g.stroke()
    }
  }
  for(let j=0;j<12;j++){
    g.beginPath()
    for(let i=-60;i<65;i++){
      const z=69+j*.94+Math.cos(i*.08+j*.06)*1.66+Math.sin(i*.23-j*.06)*1.03+rnd()*.47
      i===-60?g.moveTo(i,z):g.lineTo(i,z)
    }
    g.strokeStyle='#c6bd9047';g.lineWidth=.12;g.stroke()
  }
  for(let j=0;j<9500;j++){
    const x=rnd()*124-64,z=rnd()*123-42
    line(g,x,z,x+.04+rnd()*.29,z-.09-rnd()*.14,rnd()>.5?'#cbe4d123':'#05111562',.08+rnd()*.09)
  }
  for(let i=-60;i<=60;i+=10){
    line(g,i,-46,i,85,'#b9cdb51e',.085)
    for(let j=-40;j<=80;j+=10){
      if(!i)line(g,-68,j,64,j,'#b9cdb51e',.085)
      line(g,i-.25,j,i+.25,j,'#b2bfa365',.1)
      line(g,i,j-.25,i,j+.25,'#b2bfa365',.1)
    }
  }
  // Mark the sunken yard, the high road and the open approaches.
  function road(points,w){
    g.beginPath()
    points.forEach(([x,z],i)=>i?g.lineTo(x,z):g.moveTo(x,z))
    g.lineWidth=w;g.strokeStyle='#afaf7c10';g.stroke()
    g.lineWidth=w*.55;g.strokeStyle='#decc9512';g.stroke()
  }
  road([[-36,-18],[-28,-27],[-14,-29],[8,-29]],5)
  road([[-13,65],[-13,26],[-13,-13],[0,-28]],6)
  road([[27,30],[26,39],[16,47],[3,54]],7)
  road([[-44,20],[-27,19],[-13,20],[26,20]],3)
  for(const [x,z] of [[-20,23],[5,27],[-35,47],[33,49],[11,61],[-39,11],[-5,38]]){
    for(let i=0;i<18;i++){
      const a=x+(rnd()-.5)*7,b=z+(rnd()-.5)*5
      line(g,a,b,a+(rnd()-.5)*.44,b-.74*rnd(),'#b7ba8960',.15)
    }
  }
  function turret(x,z,rad){
    circle(g,x+.48,z+.95,rad+.28,'#0613199e')
    circle(g,x,z,rad,'#293d42','#acb4a1',.2)
    const steps=Math.ceil(rad*3.6)
    for(let i=0;i<steps;i++){
      g.save();g.translate(x,z);g.rotate(i*Math.PI*2/steps)
      rect(g,-.54,-rad-.09,1.08,.88,'#62787b',ink,.12);g.restore()
    }
    circle(g,x,z,rad-.98,'#172d35','#8ea097',.11)
    circle(g,x,z,rad-1.5,'#30484d','#82948a',.13)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      line(g,x,z,x+Math.sin(a)*(rad-1.48),z+Math.cos(a)*(rad-1.48),'#9ba6966e',.1)
    }
    circle(g,x,z,.39,'#d5b779')
  }
  row(-47.5,-38,89,2.2)
  row(-48,-34,1.4,28)
  row(41.6,-35,1.8,30)
  for(const [x,z,d] of [[-48,-31,5.9],[-28,-40,5.2],[-7,-41,4.8],[9,-41,5.1],[20,-40,5.56],[39,-38,6.3],[43,-14,5.25]])turret(x,z,d)
  // Both stair runs change height towards the inner court.
  for(const x of map.stairs){
    rect(g,x-3,-21,6,16,'#3a525a',edge,.13)
    for(let j=0;j<16;j++){
      rect(g,x-3,-21+j,6,.78,'rgba(171,187,176,'+(.05+j/58)+')')
      line(g,x-3,-21+j,x+3,-21+j,'#12272b',.12)
    }
  }
  rect(g,.1,-33,19.1,8,'#455e62',edge,.13)
  for(let j=0;j<19;j++)line(g,j,-33,j,-25,'#1a2a30ab',.12)
  const bridge=g.createLinearGradient(0,4,0,37)
  bridge.addColorStop(0,'#51666a');bridge.addColorStop(1,'#2c4144')
  rect(g,22,3,10,34,bridge,'#8f9d91',.2)
  for(let j=5;j<37;j+=1.35)line(g,22,j,32,j,'#162c3375',.16)
  for(const x of [22,32])for(let j=3;j<37;j+=4.8)rect(g,x-.55,j,1.1,1.2,'#778785',ink,.12)
  for(const [x,to] of (k&1)?[[-47,-18],[-8,16]]:[[-47,16]]){
    rect(g,x,-5,to-x,9.6,'#07141782')
    row(x,-5,to-x,8)
    line(g,x,1.92,to,1.92,'#17282e',.38)
    for(let j=x+.4;j<to-1.1;j+=2.3)rect(g,j,1.94,1.27,1.15,'#95a196',ink,.13)
  }
  if(k&1){
    for(let i=0;i<80;i++){
      const x=-13+(rnd()-.5)*11.5,z=-1+(rnd()-.5)*12
      const size=.15+rnd()*.78
      g.save();g.translate(x,z);g.rotate(rnd()*3);rect(g,-size/2,0,size,size*.7,'#67757688',ink,.09);g.restore()
    }
  }
  for(const [x,z,rad] of [[-48.5,-5,5.22],[18.5,0,4.2],[35.8,0,4.56]])turret(x,z,rad)
  // The narrow side arch always remains open.
  rect(g,map.arch-.77,-4,1.5,8,'#a8956542','#dec380',.12)
  rect(g,24.64,-3,7,6,'#344a52','#96a39a',.12)
  if(!(k&2)){
    rect(g,24.66,-1.3,6.83,2.4,'#876747','#ebc487',.17)
    for(let i=25;i<31.5;i+=.8)line(g,i,-1.2,i,1.2,'#281f15',.12)
  }
  const vignette=g.createRadialGradient(-2,8,23,-2,11,71)
  vignette.addColorStop(0,'#020d1300');vignette.addColorStop(.72,'#03111925');vignette.addColorStop(1,'#010b1399')
  rect(g,-70,-48,136,136,vignette)
}
function label(x,z,txt,col='#d1dbcf',size=1,rotation=0){
  ctx.save()
  ctx.translate(X(x),Z(z));ctx.rotate(rotation)
  ctx.textAlign='center';ctx.textBaseline='middle'
  const fontSize=clamp(W*.018,10,14)*size
  ctx.font='500 '+fontSize+'px Barlow, sans-serif'
  if('letterSpacing'in ctx)ctx.letterSpacing=(size*.86)+'px'
  ctx.strokeStyle='#0d1c21';ctx.lineWidth=3.5;ctx.lineJoin='round'
  ctx.strokeText(txt,0,0);ctx.fillStyle=col;ctx.fillText(txt,0,0)
  ctx.restore()
}
function actor(i,id){
  const offset=(i*r.n+id)*3
  const code=raw[offset]+raw[offset+1]*256+raw[offset+2]*65536
  return [(code&1023)/8-48,((code>>>10)&2047)/8-38,code>>>21]
}
function draw(){
  if(!W||!H)return
  const a=r.rows[index],n=Math.min(index+1,r.rows.length-1),b=r.rows[n]
  const k=a[24]
  if(baseID!==k)drawTerrain(k)
  ctx.setTransform(px,0,0,px,0,0)
  ctx.fillStyle='#0d2029';ctx.fillRect(0,0,W,H)
  let tx=a[1],tz=a[2]
  if(a[29]===b[29]&&Math.hypot(b[1]-tx,b[2]-tz)<4){tx+=progress*(b[1]-tx);tz+=progress*(b[2]-tz)}
  const scale=zoom?2.95:1
  sx=Math.min(W/101,H/89)*scale
  sy=sx*.77
  ox=W/2-sx*(zoom?tx:-2)
  oy=H/2-sy*(zoom?tz:15.8)
  ctx.drawImage(base,X(-70),Z(-48),136*sx,136*sy)
  const cx=X(tx),cz=Z(tz),S=clamp(W/610,.72,1.2)
  if(zoom){
    label(-27,-29,'REFUGE ROAD');label(27,-19,'HIGH COURT')
    label(-14,-16,'STREAM COURT');label(29,22,'CAUSEWAY','#d3dbcb',1.07,Math.PI*.5)
    label(-13,39,'SPILLWAY APPROACH');label(-27,15,'WEST LADDER')
    label(-42,12,'WEST SPUR');label(-3,11,'CULVERT WATCH');label(12,12,'EAST WATCH')
    label(35.4,-6,'GATE');label(11,-28,'RAMP')
    label(-13,-5.8,k&1?'BREACH':'SPILLWAY','#f6d390')
  }else{
    label(-21,-28,'STREAM COURT','#c2d3c6',1.05)
    label(28,-18,'HORNBURG','#e0ddc4',1.07)
    label(34.12,21,'CAUSEWAY','#e2dcc8',.94,Math.PI*.5)
    label(-32,9,'DEEPING WALL','#dfdac2')
    label(17,53,'THE FORD','#d2d3c1')
    label(-23,56,'TORCH LINE','#cdb896')
    label(37,7.5,'GATE','#f1d496',.92)
    label(-21.5,-9.25,k&1?'BREACH':'SPILLWAY','#f6d390')
  }
  // All five crews and their ladder footprints follow the recorded haul,
  // angle and hook states. An inset number shows a waiting queue.
  map.ladders.forEach((x,j)=>{
    const locked=a[25]&(1<<j),wid=.79,raw=a[31][j],next=b[31][j]
    const foot=5+raw[0]+(next[0]-raw[0])*progress
    const u=clamp((raw[1]+(next[1]-raw[1])*progress)/100,0,1)
    if(a[9]==='breach'&&!locked&&u<.002)return
    const tip=foot+9.2*Math.cos((Math.PI/2+.199)*u*u*(3-2*u))
    const clr=locked?'#ffd487':u>0||foot>5?'#f0b170c9':'#c59e7a77'
    for(const dx of [-wid,wid])line(ctx,X(x+dx),Z(tip),X(x+dx),Z(foot),clr,1.5*S)
    for(let i=1;i<=8;i++){
      const y=Z(foot+(tip-foot)*i/9)
      line(ctx,X(x-wid),y,X(x+wid),y,clr,1.12*S)
    }
    if(locked)line(ctx,X(x-wid),Z(2.2),X(x+wid),Z(2.2),C.gold,2.75*S)
    if(zoom&&locked&&raw[2]>0)label(x,7.4,String(raw[2])+' waiting',C.gold,.86)
  })
  if(a[9]==='fuse'){
    const x=X(map.fuse.x),z=Z(map.fuse.z)
    ctx.save();ctx.setLineDash([5,4])
    ctx.beginPath();ctx.ellipse(x,z,8*sx,8*sy,0,0,Math.PI*2)
    ctx.strokeStyle='#ff7656c0';ctx.lineWidth=1.28*S;ctx.stroke()
    ctx.restore()
  }
  const blast=(clock-r.moments.find(m=>m.key==='breach').tick)/30
  if(blast>=0&&blast<1.8){
    const x=X(-13),z=Z(0),rad=(blast*7+2)*sx
    ctx.save();ctx.globalAlpha=1-blast/1.8
    const c=ctx.createRadialGradient(x,z,0,x,z,rad)
    c.addColorStop(0,'#fff6c1');c.addColorStop(.5,'#ffa75199');c.addColorStop(1,'#ff6f1c00')
    circle(ctx,x,z,rad,c,'#ffd69c',1.8);ctx.restore()
  }
  // Do not connect teleports, new lives or jumps by different actors.
  ctx.beginPath()
  let old
  for(let i=Math.max(0,index-30);i<=index;i++){
    const h=r.rows[i]
    if(old&&old[5]>0&&h[5]>0&&old[29]===h[29]&&Math.hypot(old[1]-h[1],old[2]-h[2])<4.5)ctx.lineTo(X(h[1]),Z(h[2]))
    else ctx.moveTo(X(h[1]),Z(h[2]))
    old=h
  }
  ctx.strokeStyle='#f3edd590';ctx.lineWidth=1.55*S;ctx.stroke()
  const points=[]
  for(let id=1;id<r.n;id++){
    let [x,z,state]=actor(index,id)
    if(!state)continue
    const [u,v,next]=actor(n,id)
    if(next&&Math.abs(x-u)+Math.abs(z-v)<5.5){x+=progress*(u-x);z+=progress*(v-z)}
    if(X(x)<-12||X(x)>W+12||Z(z)<-14||Z(z)>H+14)continue
    points.push([X(x),Z(z),state])
  }
  const rad=(zoom?4.1:2.55)*S
  for(const [x,z,k] of points){
    const ward=!!(k&1),clr=ward?C.ward:C.ash
    const size=rad*(k>2?1:.78)
    if(ward)circle(ctx,x,z,size,clr,C.ink,.9*S)
    else diamond(ctx,x,z,size*1.19,clr,C.ink,.9*S)
    if(k>4)circle(ctx,x,z,size*1.66,null,C.gold,.9*S)
  }
  const escort=a[26]
  if(escort){
    const x=X(escort[0]),z=Z(escort[1])
    circle(ctx,x,z,12*S,'#ffad3935','#ffa53f',1.12*S)
    circle(ctx,x,z,4.1*S,'#ffc753','#fff4c3',1.6*S)
  }
  if(clock<r.ticks){
    const x=X(a[13]),z=Z(a[14])
    const rr=(zoom?17:13)*S
    diamond(ctx,x,z,rr,null,C.ink,4.3*S)
    diamond(ctx,x,z,rr,null,C.gold,2.5*S)
    if(zoom&&(x<8||x>W-8||z<8||z>H-8)){
      const ang=Math.atan2(z-H/2,x-W/2)
      const l=Math.min((W/2-18)/Math.abs(Math.cos(ang)),(H/2-22)/Math.abs(Math.sin(ang)))
      diamond(ctx,W/2+l*Math.cos(ang),H/2+l*Math.sin(ang),6*S,C.gold,C.ink,1.6*S)
    }
  }
  // Warnings are the sources actually selected in the HUD. A line indicates
  // direction. It represents neither a shot trajectory nor guaranteed damage.
  for(const [x,z,arrow,escort] of a[27]){
    const end=escort&&a[26]?[X(a[26][0]),Z(a[26][1])]:[cx,cz]
    const clr=escort?C.gold:C.red
    const dx=X(x)-end[0],dy=Z(z)-end[1]
    const ang=Math.atan2(dy,dx)
    const dd=Math.max(Math.hypot(dx,dy),17*S)
    const xx=end[0]+Math.cos(ang)*dd,zz=end[1]+Math.sin(ang)*dd
    line(ctx,xx,zz,...end,C.ink,4.3*S)
    line(ctx,xx,zz,...end,clr,2.35*S)
    circle(ctx,X(x),Z(z),rad*1.85,null,clr,1.6*S)
    if(arrow){
      for(const side of [-.56,.56]){
        const tx=end[0]+Math.cos(ang)*12*S,tz=end[1]+Math.sin(ang)*12*S
        line(ctx,tx,tz,tx+Math.cos(ang+side)*7*S,tz+Math.sin(ang+side)*7*S,clr,2.05*S)
      }
    }
  }
  const ring=(zoom?10:7.5)*S
  if(a[5]>0){
    ctx.save();ctx.translate(cx,cz);ctx.rotate(-a[3]/100)
    ctx.beginPath();ctx.moveTo(-ring*.55,ring+.7);ctx.lineTo(0,ring*1.97);ctx.lineTo(ring*.55,ring+.7);ctx.closePath()
    ctx.strokeStyle=C.ink;ctx.lineWidth=2.1;ctx.stroke();ctx.fillStyle=C.white;ctx.fill();ctx.restore()
    circle(ctx,cx,cz,ring,'#08151a',C.white,2.2*S)
    circle(ctx,cx,cz,ring*.48,C[team])
    if(a[28])circle(ctx,cx,cz,ring+3.8*S,null,a[28]==='guarded'?C.ward:C.red,1.9*S)
  }else{
    for(const v of [1,-1])line(ctx,cx-ring*v,cz-ring,cx+ring*v,cz+ring,C.white,2.4)
  }
  // A length tick below the diagram uses its actual horizontal scale.
  const span=zoom?5:10,h=H-18
  line(ctx,17,h,17+span*sx,h,'#f1dfb6',1.3)
  for(const x of [17,17+span*sx/2,17+span*sx])line(ctx,x,h-3,x,h+3,'#f1dfb6',1.12)
  ctx.fillStyle='#ebe3cc';ctx.font='500 12px Barlow, sans-serif';ctx.textAlign='left';ctx.fillText(span+' m',17,h-7)
  ctx.textAlign='right';ctx.fillText(zoom?'Fighter view':'Helm’s Deep   /   Outer works',W-15,h+3)
}
function size(){
  const rect=$('surface').getBoundingClientRect()
  W=rect.width;H=rect.height;px=Math.min(2,devicePixelRatio||1)
  field.width=Math.round(W*px);field.height=Math.round(H*px)
  draw()
}
function situation(a){
  const [first]=a[27],many=a[27].length>1
  let title,body,tone=''
  if(clock>=r.ticks){
    title=forces[team]+' · '+a[15]+' of '+a[16]+' orders won'
    body='This replay ended with '+a[20]+' death'+(a[20]===1?'':'s')+' and '+a[17]+' hero change'+(a[17]===1?'':'s')+'. Play again or inspect any order below.'
    tone=C[team]
  }else if(!a[5]){
    title='Waiting for the next soldier'
    body='A cross marks where the last fighter fell. A new infantry life starts after four seconds.'
  }else if(first){
    const escort=first[3],arrow=first[2]
    title=(many?a[27].length+' directions · ':'')+(escort?'Courier at risk':arrow?'Incoming shot':'Incoming swing')+' · ~'+first[4]+' ms'
    body=escort?'Face the gold line and hold K within four metres of the courier. Use a melee weapon to shield them.':
      arrow?'Follow the long red shaft in the game. Guard facing the archer with a melee weapon or dodge sideways.':
      'Turn to face the nearest impact. Use K to guard with a melee weapon or Space to dodge out of the swing.'
    tone=escort?C.gold:'#ff9d86'
  }else if(a[28]){
    title=a[28]==='guarded'?'Guard absorbed the blow':'Impact'
    body=a[28]==='guarded'?'A mint flash confirms a guard. A small amount of damage can still get through.':'A red arc shows where the last blow came from. Move clear to avoid a follow-up.'
    tone=a[28]==='guarded'?C.ward:'#ff9d86'
  }else if(a[9]==='fuse'){
    title=a[26]?'Lantern bearer · '+a[26][2]+' health':'Watch the spillway'
    body='The dashed ring marks eight metres around the spillway. In Chronicle, stopping the courier buys time for the withdrawal.'
    tone=C.gold
  }else if(a[9]==='wall'){
    title='Five ladder lanes'
    body=team==='ward'?'The gold rungs mark hooked ladders. Hold E beside a hook to repel it. Stay near the marked landing to contest it.':'Move up to the foot of the ladder and hold E to help raise it. Gold rungs show that the ladder is hooked.'
  }else if(a[9]==='breach'){
    title='The wall is open'
    body='Follow the white trail through the fight. The lower court connects both stairs to the ramp leading up to the keep.'
  }else{
    title='First watch'
    body=team==='ward'?'Watch the torch line below the parapet. The first arrow starts the assault.':'Move up towards West ladder. The first arrow starts the assault.'
  }
  text('threat',title);text('advice',body)
  $('situation').style.setProperty('--tone',tone)
}
function link(phase,driver){
  const query=new URLSearchParams({debug:1,auto:1,side:team,length:'slice',phase,mode:'chronicle',replay:driver,seed:137,density:1,preset:'balanced',aa:'fxaa',renderer:'webgl'})
  return 'Rainward-2.0.html?'+query.toString()
}
function renderInfo(){
  const a=r.rows[index],s=r.strings,which=a[4],phase=a[9]
  text('place',s[a[11]])
  text('orders',a[15]+' / '+a[16]+' won')
  text('order',s[a[10]])
  text('hint',s[a[12]])
  text('name',kits[which].name);text('heroTag',a[32]==='Riposte'||a[32]==='Parry'?a[32]:roles[a[8]]||a[8])
  if(!$('avatar').src.endsWith('/'+which+'.webp'))$('avatar').src='public/portraits/'+which+'.webp'
  $('hp').style.width=clamp(a[5]/a[6]*100,0,100)+'%'
  text('health',a[5]+' / '+a[6]+' health')
  text('renown',['warden','raider'].includes(which)?a[7]+' / 100 renown':kits[which].ability)
  text('active',a[0]?a[22]:'–');text('reduced',a[0]?a[23]:'–')
  text('actionLabel',team==='ward'?'Repelled':'Climbs')
  text('climbs',a[team==='ward'?18:19]);text('swaps',a[17])
  $('play').href=link(phase,'none')
  for(const btn of $('chapters').children)btn.setAttribute('aria-current',String(btn.dataset.key===phase))
  for(const btn of $('events').children)btn.setAttribute('aria-current',String(Math.abs(+btn.dataset.tick-a[0])<stride))
  for(const [i,btn] of [...$('ledger').children].entries()){
    btn.setAttribute('aria-current',String(i===Math.min(a[16],r.ledger.length-1)))
  }
  situation(a)
}
function seek(t,force=false){
  const was=index
  clock=clamp(t,0,r.ticks)
  const end=clock>=r.ticks
  index=end?r.rows.length-1:Math.floor(clock/stride)
  const from=r.rows[index][0]
  progress=end?0:clamp((clock-from)/(r.rows[index+1][0]-from),0,1)
  $('scrub').value=index
  const tstr=tm(clock/30)+' / '+tm(r.ticks/30)
  text('timer',tstr);$('scrub').setAttribute('aria-valuetext',tstr)
  if(force||index!==was)renderInfo()
  if(end&&playing)pause()
  draw()
}
function tick(now){
  if(!playing)return
  const dt=clamp(now-stamp,0,180)/1000
  stamp=now
  seek(clock+dt*30*Number($('rate').value))
  if(playing)raf=requestAnimationFrame(tick)
}
function pause(){
  cancelAnimationFrame(raf);playing=false
  text('toggle','▶  Play')
  text('status',clock>=r?.ticks?'Finished':'Paused')
}
function toggle(){
  if(playing){pause();return}
  if(clock>=r.ticks)seek(0,true)
  playing=true;stamp=performance.now()
  text('toggle','Ⅱ  Pause');text('status','Replaying')
  raf=requestAnimationFrame(tick)
}
function focus(value){
  zoom=value
  $('zoom').setAttribute('aria-pressed',String(value))
  text('zoom',value?'Whole field −':'Follow fighter ＋')
  draw()
}
function toSample(t,close=false){
  pause()
  const end=t>=r.ticks
  seek(Math.min(r.ticks,Math.ceil(t/stride)*stride),true)
  text('status',end?'Finished':'Paused')
  focus(close)
}
function use(side,where){
  const prev=r?.rows[index]?.[9]||'breach'
  r=runs[side]
  team=side
  raw=bytes(r.data)
  document.body.dataset.side=team
  for(const name of Object.keys(forces))$(name).setAttribute('aria-pressed',String(team===name))
  $('scrub').max=r.rows.length-1
  $('chapters').replaceChildren()
  $('events').replaceChildren()
  $('ledger').replaceChildren()
  for(const [i,[key,word]] of Object.entries(labels).entries()){
    const m=r.moments.find(e=>e.key===key)
    const b=document.createElement('button')
    b.innerHTML='<b>0'+(i+1)+'</b>'+word
    b.dataset.key=key;b.title=tm(m.tick/30)+' · '+m.title
    b.onclick=()=>toSample(m.tick)
    $('chapters').append(b)
  }
  for(const m of r.moments){
    if(!['hook','parry','ladder','hero','cross','cover','arrow','signal','loss','breach'].includes(m.key))continue
    const b=document.createElement('button')
    b.className='event'
    b.innerHTML='<span>'+tm(m.tick/30)+'</span>'+m.title
    b.dataset.tick=m.tick
    b.onclick=()=>toSample(m.tick,['hook','parry','cross','cover','arrow','ladder'].includes(m.key))
    $('events').append(b)
  }
  for(const [i,o] of r.ledger.entries()){
    const b=document.createElement('button')
    b.style.setProperty('--winner',C[o.winner])
    b.innerHTML='<strong>'+o.name+'</strong><small>'+tm(o.time)+'</small><span>'+forces[o.winner]+'</span>'
    b.title='Return to the approach to '+o.name
    b.onclick=()=>toSample(Math.max(0,Math.round(o.time*30)-115))
    $('ledger').append(b)
  }
  $('raw').href='reports/campaign/'+team+'-slice-chronicle-match-137.json'
  $('watch').href=link('rain','match')
  const m=r.moments.find(m=>m.key===(where||prev))
  index=0
  toSample(m.tick+(m.key==='breach'?120:0))
}
$('ward').onclick=()=>{if(team!=='ward')use('ward')}
$('ash').onclick=()=>{if(team!=='ash')use('ash')}
$('toggle').onclick=toggle
$('zoom').onclick=()=>focus(!zoom)
$('scrub').oninput=()=>{
  pause();seek(r.rows[+$('scrub').value][0],true);text('status',clock>=r.ticks?'Finished':'Paused')
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause()})
window.addEventListener('resize',size)
const hash=location.hash.slice(1)
use(hash==='ash'?'ash':'ward','breach')
size()
document.fonts.ready.then(draw)
})()
