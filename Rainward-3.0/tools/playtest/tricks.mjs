/** Real simulation & rendering. Fixed targets remove decisions from this
 * specific input test. It is not a timing sample or a normal deployment. */
import {observe,setEye} from '../observe.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const dev=process.argv.includes('--dev')
if(dev)process.env.PORT='4185'
const dir=dev?'work/art/tricks':'evidence/tricks'
mkdirSync(dir,{recursive:true})
await observe({role:'kesh',phase:'wall',offline:process.argv.includes('--file')},async({page,photo})=>{
 const reports=[]
 for(const mode of ['coast','slide','vault']){
   const start=await page.evaluate(mode=>{
     const r=rainward
     r.jump('wall','kesh','courtyard')
     r.replay(null);r.freeze()
     const b=r.b,p=b.player
     b.units.length=1
     const vault=mode==='vault'
     b.place(p,37,vault?-29:-6.4)
     p.shield=0;p.yaw=p.oldYaw=vault?0:Math.PI
     for(const z of vault?[-26.5,-24.5,-22.4]:[-25.1]){
       const v=b.create('raider',37,z,'refuge')
       v.assault='climber';v.fixed=true;v.shield=0;v.yaw=v.oldYaw=Math.PI
     }
     const pitch=vault?.213:.392,yaw=p.yaw
     r.camera(yaw,pitch);r.advance(4,{yaw,pitch})
     return {count:b.units.length-1,yaw,pitch,focus:b.focus?.id,canSlide:b.canSlide}
   },mode)
   await photo(dir+'/'+mode+'-approach.jpg')
   const record=[]
   for(let i=0;i<60;i++){
     const f=await page.evaluate(({i,start,mode})=>{
       const r=rainward,b=r.b,p=b.player,v=b.units.find(u=>!u.player&&u.alive)
       let pitch=start.pitch
       if(mode!=='vault'&&v)pitch=Math.atan2(p.y+.39,v?Math.abs(v.z-p.z):12)
       r.advance(1,{yaw:start.yaw,pitch,attack:mode==='slide'&&i>=1&&i<=9,secondary:i===0&&mode!=='vault',ability:i===0&&mode==='vault'})
       return {i,type:p.flight?.type,draw:p.flight?.draw,z:p.z,y:p.y,landed:b.field.walkable(p.x,p.z),focus:b.focus?.id,
         hp:b.units.slice(1).map(u=>u.hp),shots:b.shots.length,feedback:b.hitText,kills:b.kills}
     },{i,start,mode})
     record.push(f)
     if(i===7||i===20||i===35)await photo(dir+'/'+mode+'-'+i+'.jpg')
     if(i===20&&mode==='slide'){
       await page.keyboard.press('F4')
       await setEye(page,[39.57,f.y+1.15,f.z-.959],[37,f.y+.8,f.z],.802)
       await photo(dir+'/board.jpg')
       await setEye(page,null,null)
       await page.keyboard.press('F4')
     }
   }
   const end=record.at(-1),air=record.filter(x=>x.shots).length
   console.log(mode,start,air,end)
   reports.push({mode,start,record})
   assert.equal(record[0].type,mode==='vault'?'leap':'slide')
   assert.ok(end.landed&&!end.type)
   if(mode==='vault')assert.ok(end.hp.length===3&&end.hp.every(h=>h===20))
   else {
     assert.equal(end.z,-22)
     assert.equal(air>0,mode==='slide')
     assert.equal(end.kills,mode==='slide'?1:0)
   }
 }
 writeFileSync(dir+'/inputs.json',JSON.stringify(reports,null,1))
})
