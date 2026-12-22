/** Development-only CPU breakdown. Calls are instrumented. Not a benchmark. */
import {observe} from '../observe.mjs'
import {writeFileSync,mkdirSync} from 'node:fs'
process.env.PORT=process.env.PORT||'4185'
const [phase='dawn',tag='working',end='17',side='ward']=process.argv.slice(2)
mkdirSync('work/trace',{recursive:true})
await observe({phase,replay:'match',side},async({page})=>{
 await page.keyboard.press('y')
 await page.waitForFunction(()=>rainward.sound.ready&&rainward.sound.ctx.currentTime>.2)
 const data=await page.evaluate(async end=>{
   const g=rainward,v=g.view,b=g.b,s=g.sound,army=v.army
   const frames=[],parts=[],summary={}
   const times={},counts={}
   function wrap(obj,name,k=name){
     const fn=obj[name]
     if(!fn)throw Error('not found '+name)
     obj[name]=function(...args){
       const t=performance.now()
       const result=fn.apply(this,args)
       times[k]=(times[k]||0)+performance.now()-t
       counts[k]=(counts[k]||0)+1
       return result
     }
   }
   for(const [obj,key,name] of [[b,'step'],[b.field,'flow'],[v,'render','all'],[v.fort,'update','fort'],[v.light,'update','light'],[army,'update','men'],[army,'formation'],[army.palette,'update','joints'],[v.weather,'update','fx'],[v.scene,'render','draw'],[s,'update','audio']])wrap(obj,key,name)
   g.freeze(false)
   let last=performance.now(),next=.35
   while(b.time<end){
     await new Promise(requestAnimationFrame)
     let now=performance.now()
     const row={t:+b.time.toFixed(2),ms:+(now-last).toFixed(2),...times,f:counts.flow,tri:Math.round(v.triangles/1000),visible:army.visible,detail:army.near,pose:army.poses.solved,voices:s.voices.count}
     frames.push(row)
     last=now
     for(const k in times){times[k]=0;counts[k]=0}
     if(b.time>next){
       const list=v.scene.getActiveMeshes(),draw={}
       for(const m of list.data.slice(0,list.length)){
         const count=m.thinInstanceCount||1,t=m.getTotalIndices()/3*count
         if(t>=3000)draw[m.name]=(draw[m.name]||0)+Math.round(t)
       }
       parts.push([row.t,row.tri,army.near,army.mid,army.low,Object.entries(draw).sort((a,b)=>b[1]-a[1]).slice(0,18)])
       next+=1.5
     }
   }
   for(const k of Object.keys(frames.at(-1))){
     let nums=frames.filter(f=>f.t>1).map(f=>f[k]||0).sort((a,b)=>a-b)
     summary[k]=[nums.reduce((a,b)=>a+b)/nums.length,nums[Math.floor(nums.length*.99)],nums.at(-1)].map(n=>+n.toFixed(2))
   }
   return {summary,parts,frames,stats:g.perf.snapshot().total,played:s.voices.played,skipped:s.voices.skipped,stolen:s.voices.stolen}
 },+end)
 writeFileSync('work/trace/'+tag+'.json',JSON.stringify(data,null,2))
 console.log(JSON.stringify(data.summary));console.log(JSON.stringify(data.parts.sort((a,b)=>b[1]-a[1])[0]))
 console.log(JSON.stringify([data.played,data.skipped,data.stolen]))
})
