/** Local camera book for FX and light. The fuse shot uses the actual courier,
 * never a direct jump to the gap. Frame numbers are relative to impact. */
import {observe,setEye} from './observe.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const [mode='dev',tag=mode,phases='rain,wall,fuse,retreat,sortie,dawn',preset='balanced']=process.argv.slice(2)
const before=mode==='before',sign=before?-1:1,dir=(mode==='dev'?'work/art/':'evidence/')+tag
if(mode==='dev')process.env.PORT='4185'
const camera={
 valley:[[4,10.22,-2.46],[7,6.5,44],.93],
 parapet:[[19.4,9.81,-2.3],[11,9.41,-.1],.914],
 tower:[[-2,5.34,28.9],[-16,8.66,.1],.852],
 sluice:[[17.3,3.37,19.5],[13,4.81,2],.914],
 assault:[[10.19,2.18,10.67],[13.21,1.58,-3.16],.961],
 defence:[[15.1,2.62,-11.2],[12.53,1.831,3.7],.964],
 courtyard:[[-2.04,4.01,-25.118],[-16.66,6.7,-29.2],.971],
 horn:[[-21.13,8.96,18.49],[-27.83,9.67,1.3],.865],
 ridge:[[-22.52,2.511,38.31],[-14.31,10.22,77.1],.826],
 riders:[[-17.11,2.082,45.2],[-19.34,6.56,67.1],.829]
}
const swap=([x,y,z])=>[x*sign,y,z]
await observe({before,replay:'match',role:'raider',side:'ash',phase:'fuse',preset},async({page,photo,config})=>{
 await page.keyboard.press('F4')
 const shots=[]
 const wait=async n=>page.evaluate(n=>{const r=rainward;if(n>0)r.advance(n);return +r.b.time.toFixed(3)},n)
 const shot=async (k,title=k)=>{
   const [eye,target,fov]=camera[k]
   const lens=await setEye(page,swap(eye),swap(target),fov)
   const state=await page.evaluate(()=>{
     const r=rainward,b=r.b
     for(let i=0;i<4;i++)r.advance(0)
     return {time:b.time,day:b.d.dawn,phase:b.phase,litAt:b.d.ignition,blast:b.d.blownAt,visible:r.view.army.visible,all:b.units.length}
   })
   const name=title+'.jpg'
   await photo(dir+'/'+name)
   shots.push({name,lens,...state})
 }
 for(const phase of phases.split(',')){
   const role=phase==='fuse'?'raider':'warden'
   await page.evaluate(({phase,role})=>{const r=rainward;r.replay('match');r.jump(phase,role,'order');r.freeze()}, {phase,role})
   if(phase==='rain'){await wait(132);await shot('valley');await shot('tower')}
   if(phase==='wall'){await wait(243);await shot('parapet')}
   if(phase==='fuse'){
     const ignition=await page.evaluate(()=>{
       const r=rainward,b=r.b
       while(b.d.ignition<0&&b.time<96)r.advance(11)
       return b.d.ignition
     })
     assert.ok(ignition>0)
     for(const [frame,name] of [[-77,'buildup'],[-8,'fracture'],[2,'flash'],[12,'impact'],[27,'plume'],[54,'opening'],[123,'clear']]){
       const now=await wait(0)
       await wait(Math.round(ignition*30-now*30)+frame+1)
       await shot('sluice','blast-'+name)
       if(frame===12||frame===54||frame===123)await shot('assault','assault-'+name)
       if(frame===-8||frame===27||frame===123)await shot('defence','defence-'+name)
     }
     assert.equal(await page.evaluate(()=>rainward.b.phase),'breach')
   }
   if(phase==='retreat'){await wait(198);await shot('courtyard')}
   if(phase==='sortie'){await wait(399);await shot('horn')}
   if(phase==='dawn'){await wait(49);await shot('ridge');await wait(161);await shot('riders')}
   console.log(phase,shots.length,shots.at(-1).time)
   writeFileSync(dir+'/tableaux.json',JSON.stringify({mode,sign,config,shots},null,2)+'\n')
 }
})
