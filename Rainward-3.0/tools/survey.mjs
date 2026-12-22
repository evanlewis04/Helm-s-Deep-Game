import {observe,setEye} from './observe.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const [version='after',tag=version]=process.argv.slice(2)
assert.ok(['before','after'].includes(version)&&/^[\w-]+$/.test(tag))
const before=version==='before',folder='evidence/'+tag
mkdirSync(folder,{recursive:true})
const meta={version,views:{}}
await observe({before,phase:'wall',role:'raider',width:1600,height:1360},async({page,photo,url,config})=>{
  meta.url=url;meta.config=config
  await page.keyboard.press('F4')
  await page.evaluate(()=>rainward.advance(54))
  const scale=112
  meta.views.top=await setEye(page,[0,58,5.999],[0,0,6],1.03,scale)
  await page.evaluate(()=>{for(let i=0;i<4;i++)rainward.advance(0)})
  await photo(folder+'/top.jpg')
  const coords=await page.evaluate(({before,scale})=>{
    const g=rainward,b=g.b
    const c=document.createElement('canvas'),W=c.width=innerWidth,H=c.height=innerHeight
    c.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:40'
    document.body.append(c)
    const ctx=c.getContext('2d')
    const p=(x,z)=>[W/2+x*W/scale,H/2+(6-z)*W/scale]
    const mark=(path,color)=>{
      const xy=path.map(([x,z])=>p(x,z))
      ctx.lineCap='round';ctx.lineJoin='round'
      for(const stroke of [true,false]){
        ctx.strokeStyle=stroke?'#08151adb':color;ctx.lineWidth=stroke?16:8
        ctx.beginPath();xy.forEach(([x,y])=>ctx.lineTo(x,y));ctx.stroke()
        const [x,y]=xy.at(-1),[a,d]=xy.at(-2)
        const ang=Math.atan2(y-d,x-a)
        ctx.beginPath()
        for(const sign of [-1,1]){
          ctx.moveTo(x,y);ctx.lineTo(x-23*Math.cos(ang+sign*.63),y-23*Math.sin(ang+sign*.63))
        }
        ctx.stroke()
      }
    }
    const label=(x,z,msg,color='#fff6e0')=>{
      const [a,b]=p(x,z)
      ctx.textBaseline='middle';ctx.font='600 24px "Barlow Semi Condensed", sans-serif'
      ctx.textAlign='center'
      const w=ctx.measureText(msg).width+38
      ctx.fillStyle='rgba(5,16,24,.92)';ctx.fillRect(a-w*.5,b-22,w,44)
      ctx.fillStyle=color;ctx.fillText(msg,a,b+1)
    }
    // Sample the level sets of the actual gameplay surface on both sides
    // of each centreline. The annotations use the measured deck midpoints.
    const lane=[],inner=[]
    for(let z=5;z<=36;z+=.5){
      const xs=[]
      for(let x=-40;x<=40;x+=.0625)if(b.field.height(x,z)>.02)xs.push(x)
      lane.push([(xs[0]+xs.at(-1))*.5,z])
    }
    for(let i=18;i>=.5;i-=.5){
      const x=before?i:-i,zs=[]
      for(let z=-35;z< -21;z+=.0625)if(b.field.height(x,z)>.02)zs.push(z)
      inner.push([x,(zs[0]+zs.at(-1))*.5])
    }
    const gold='#ffda85',blue='#a1edeb',s=before?1:-1
    mark(lane,gold);mark(inner,blue)
    label(s*30,42.5,'GATE DESCENT',gold)
    label(s*29,-15,'HORN­BURG')
    label(s*10,-37,'COURT DESCENT',blue)
    label(-13*s,-8.5,'SPILLWAY')
    label(-32*s,12,'DEEPING WALL')
    label(0,49,before?'2.0    /    ORIGINAL':'3.0    /    INWARD TURN')
    return {lane,inner,hooks:b.field.ladders.map(l=>l.x),tick:b.tick,player:b.state().position}
  },{before,scale})
  meta.coords=coords
  console.log(coords.lane[0],coords.lane.at(-1),coords.inner[0],coords.inner.at(-1))
  for(const p of [...coords.lane,...coords.inner])assert.ok(p.every(Number.isFinite))
  await photo(folder+'/descent.jpg')
  await page.evaluate(()=>document.querySelector('canvas[style*="fixed"]')?.remove())
  await page.setViewportSize({width:1920,height:1080})
  await page.waitForFunction(()=>rainward.view.engine.getRenderWidth()===1920&&rainward.view.engine.getRenderHeight()===1080)
  const s=before?1:-1
  for(const [name,eye,focus,fov] of [
    ['above',[27*s,14,1.7],[(before?27:20)*s,3,25],1.12],
    ['below',[(before?22:5)*s,2.54,42],[(before?27:21)*s,7.5,14],.935],
    ['fort',[0,12,47],[0,9,-2],.97],
    ['yard',[-4*s,3,-18],[13*s,6,-29],.96]
  ]){
    meta.views[name]=await setEye(page,eye,focus,fov)
    // A viewport change clears the framebuffer on some drivers. Let the
    // new aspect and swapchain settle with simulation time still locked.
    await page.evaluate(async()=>{for(let i=0;i<6;i++){await new Promise(requestAnimationFrame);rainward.advance(0)}})
    const shot=await photo(folder+'/'+name+'.jpg')
    assert.ok(shot.length>100000,'Blank perspective view '+name)
  }
  writeFileSync(folder+'/camera.json',JSON.stringify(meta,null,2)+'\n')
})
