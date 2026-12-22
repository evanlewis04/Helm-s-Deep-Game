/** Shoulder-camera input paths at both faces of a natural breach. */
import {observe} from '../observe.mjs'
import {writeFileSync} from 'node:fs'
const [mode='dev',tag='framing']=process.argv.slice(2)
if(mode==='dev')process.env.PORT='4185'
const base=mode==='dev'?'work/'+tag:'evidence/after/approach'
await observe({phase:'fuse',role:'vark',side:'ash',replay:'film'},async({page,photo})=>{
 for(const role of ['vark','kesh']){
   const path=await page.evaluate(role=>{
     const r=rainward
     r.jump('fuse',role,'order');r.freeze()
     while(r.b.d.ignition<0&&r.b.time<65)r.advance(16)
     return r.b.d.ignition
   },role)
   const history=[]
   for(const [n,k] of [[-82,'retire'],[-19,'warning'],[6,'impact'],[19,'spray'],[47,'break'],[72,'enter'],[97,'cross'],[135,'fight']]){
     history.push(await page.evaluate(({path,n})=>{
       const r=rainward,b=r.b
       const state=r.advance(Math.max(0,Math.ceil(30*path+n-b.tick)))
       for(let i=0;i<2;i++)r.advance(0)
       return state
     },{path,n}))
     await photo(base+'/'+role+'-'+k+'.jpg')
   }
   writeFileSync(base+'/'+role+'.json',JSON.stringify(history,null,2))
 }
})
