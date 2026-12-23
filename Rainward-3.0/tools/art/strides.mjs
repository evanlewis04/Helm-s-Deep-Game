/** Contact sheets of the live renderer: one fighter in eight travel directions,
 * or one action from start to finish, seen from a chosen side.
 * node --import tsx tools/art/strides.mjs <out.jpg> [--looks=tor,serin] [--view=front,side,back,play]
 *   [--mode=directions|action|script] [--action=swing] [--variant=0] [--speed=.75] [--steps=8]
 *   [--script=turns|guard|bow|mount|dodge|strike] [--mounted] [--bow] */
import {chromium} from 'playwright-core'
import {writeFileSync,mkdirSync} from 'node:fs'
import {dirname} from 'node:path'
import {scripts} from './transitions.mjs'
const args=process.argv.slice(2),out=args.find(a=>!a.startsWith('--'))
if(!out)throw Error('Name an output image')
const opt=(k,d)=>args.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3)??d,flag=k=>args.includes('--'+k)
const o={looks:opt('looks','tor').split(','),views:opt('view','front').split(','),mode:opt('mode','directions'),
 action:opt('action','idle'),variant:+opt('variant',0),speed:+opt('speed',.75),steps:+opt('steps',8),stride:+opt('stride',.12),
 script:opt('script','turns'),mounted:flag('mounted'),bow:flag('bow'),progress:+opt('progress',0),guise:+opt('guise',0),
 from:+opt('from',0),every:+opt('every',2),w:+opt('w',230),h:+opt('h',300),zoom:+opt('zoom',1),carry:+opt('carry',0),high:+opt('high',0),evade:flag('evade'),phase:opt('phase','field')}
o.beats=scripts[o.script]
mkdirSync(dirname(out),{recursive:true})
const browser=await chromium.launch({headless:true,channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--force_high_performance_gpu']})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:o.w*2,height:o.h*2}})
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:'+(process.env.PORT||4192)+'/?debug=1&auto=1&manual=1&phase=wall&role=warden&renderer=webgl&preset=high&aa=msaa',{timeout:80000})
 await page.waitForFunction(()=>window.rainward?.ready,null,{timeout:60000})
 const data=await page.evaluate(async o=>{
  const R=rainward,b=R.b,view=R.view,p=b.player,infantry=['raider','pikeman','climber','goblin','hillman','mauler','bowman','troll']
  R.freeze(true)
  b.units.length=1;b.shots.length=0;b.effects.length=0
  const src=view.engine.getRenderingCanvas()
  const sheet=document.createElement('canvas'),g=sheet.getContext('2d')
  const names=['forward','fwd right','right','back right','back','back left','left','fwd left']
  const reset=look=>{
   p.role=infantry.includes(look)?'raider':look
   if(p.role==='raider')p.assault=look
   b.place(p,10.8,-.83);p.hp=p.max=200;p.yaw=p.oldYaw=.02;p.link=p.flight=null;p.shield=0;p.hurt=0;p.buff=0;p.evade=0;p.stun=0
   p.mounted=o.mounted;p.bow=o.bow;p.guise=o.guise;p.yawRate=0;p.dx=0;p.dz=1;p.speed=0;p.variant=o.variant;p.aim=0;p.carry=o.carry;p.vx=p.vz=0;p.gallop=0
   p.act(o.mounted?'ride':'idle');b.time+=3
  }
  const lens=v=>{
   const big=(p.look==='troll'?1.75:['mauler','gorv','vark'].includes(p.look)?1.18:p.look==='tor'||p.look==='goblin'?.9:1.05)*(o.mounted?1.7:1)*(['pikeman','rider','vela'].includes(p.look)?1.3:1)/o.zoom
   const yaw=p.yaw+({front:.35,side:Math.PI*.5,back:Math.PI-.3,play:Math.PI-.18,left:-Math.PI*.5}[v]??0)
   const h=o.high||(o.mounted?1.35:.98*big*o.zoom)
   return {x:p.x,z:p.z,targetZ:p.z,targetY:p.y+h,y:p.y+h+.45*big,yaw,radius:3.4*big,fov:.66}
  }
  const shots=[]
  const take=(v,label,row,col,alpha=1)=>{
   view.render(b,1/60,alpha,false,false,lens(v))
   const c=document.createElement('canvas');c.width=o.w;c.height=o.h
   c.getContext('2d').drawImage(src,0,0,o.w,o.h);shots.push({c,label,row,col})
  }
  let row=0
  for(const look of o.looks)for(const v of o.views){
   reset(look)
   if(o.mode==='directions')for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    p.dx=Math.sin(a);p.dz=Math.cos(a);p.speed=o.speed;p.stride=p.priorStride=(o.stride+i*.0)%1
    p.action=o.mounted?'ride':o.action;p.duration=o.action==='idle'?0:1;p.actionTime=o.progress;p.active=true;b.time+=.2
    take(v,look+' '+names[i],row,i)
   }else if(o.mode==='action')for(let i=0;i<o.steps;i++){
    p.action=o.action;p.duration=1;p.actionTime=(i+.5)/o.steps;p.active=true;p.speed=o.speed;p.dz=1;b.time+=1/o.steps
    p.stride=p.priorStride=(o.stride+i*.06)%1
    if(o.action==='idle'&&o.evade)p.evade=.32*(1-i/o.steps)
    take(v,look+' '+o.action+' '+p.actionTime.toFixed(2),row,i)
   }
   else{
    // Every frame is played at 60 Hz, so blends run exactly as in the game.
    b.place(p,10,30);p.shield=99;p.yaw=p.oldYaw=0
    Object.defineProperty(b,'mountReady',{get:()=>true,configurable:true})
    const rest={right:0,forward:0,yaw:0,pitch:.1,attack:false,block:false,sprint:false,use:false,evade:false,ability:false,secondary:false,mount:false,bow:false}
    let n=0,col=0
    for(const [seconds,input,event] of o.beats){
     if(event==='hit'){p.stun=.36;p.act('hit',.36);p.hitSide=.7;p.guard=0}
     const once=input.bow||input.mount||input.evade||input.ability
     for(let k=0;k<Math.max(1,Math.round(seconds*30));k++){
      b.step({...rest,...(once&&k?{}:input)});p.hp=p.max;b.units.length=1;b.shots.length=0;b.effects.length=0
      for(const a of [.5,1]){
       const wide={yaw:p.yaw};n++
       const at=n/60
       if(at<o.from||col>=o.steps)continue
       const l=lens(v);l.yaw=l.yaw-wide.yaw;l.x=p.px+(p.x-p.px)*a;l.z=l.targetZ=p.pz+(p.z-p.pz)*a
       if(Math.round((at-o.from)*60)%o.every)view.render(b,1/60,a,false,false,l)
       else{const c=document.createElement('canvas');view.render(b,1/60,a,false,false,l);c.width=o.w;c.height=o.h;c.getContext('2d').drawImage(src,0,0,o.w,o.h);shots.push({c,label:look+' '+at.toFixed(2)+' '+p.action,row,col});col++}
      }
     }
    }
   }
   row++
  }
  const cols=Math.max(...shots.map(s=>s.col))+1
  sheet.width=cols*o.w;sheet.height=row*o.h
  g.font='14px sans-serif';g.textBaseline='top'
  for(const s of shots){const x=s.col*o.w,y=s.row*o.h
   g.drawImage(s.c,x,y);g.fillStyle='#0009';g.fillRect(x,y,o.w,19);g.fillStyle='#fff';g.fillText(s.label,x+4,y+3)}
  return sheet.toDataURL('image/jpeg',.9)
 },o)
 writeFileSync(out,Buffer.from(data.split(',')[1],'base64'))
 console.log(out)
 if(errors.length)console.error(errors.slice(0,5))
}finally{await browser.close()}
