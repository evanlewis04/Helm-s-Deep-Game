/** Run every distinct camera and aiming case in its own process.
 * node tools/playtest/check-camera.mjs
 * --baseline also measures the original source in the parent folder.
 * Otherwise use the archived original probes as reference values. */
import {spawnSync} from 'node:child_process'
import {readFileSync,mkdirSync,writeFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const result='work/playtest/',reference='reports/studies/original-probes/'
const measure=process.argv.includes('--baseline')
function read(file){return JSON.parse(readFileSync(file,'utf8'))}
function run(key,args){
 const r=spawnSync(process.execPath,['--import','tsx','tools/playtest/'+key+'.mjs',...args],{windowsHide:true,encoding:'utf8',maxBuffer:8e6})
 if(r.error)throw r.error
 if(r.status!==0)throw Error(r.stdout.slice(-1000)+'\n'+r.stderr.slice(-1300))
 return r.stdout
}
mkdirSync(result+'baseline',{recursive:true})
for(const key of ['camera','aim']){
 const script=key==='aim'?'precision':'camera',name=key+'-matched.json',raw=result+'baseline/'+name
 if(measure){
   run(script,['--baseline','--matched'])
   mkdirSync(reference,{recursive:true})
   writeFileSync(reference+name,readFileSync(raw))
 }else if(!existsSync(raw))writeFileSync(raw,readFileSync(reference+name))
 for(const group of ['matched','standard','close','wide']){
   const options=group==='standard'?[]:['--'+group]
   for(const extra of key==='camera'&&group!=='matched'?[false,true]:[false]){
     const file=key+(extra?'-extended':'')+(group==='standard'?'':'-'+group)+'.json'
     const out=run(script,[...options,...(extra?['--extended']:[])])
     assert.ok(out.includes(file),file+' was not written')
     const record=read(result+'current/'+file)
     if(key==='camera'){
       assert.equal(record.distance,group==='matched'?'standard':group)
       assert.equal(record.hooks.length,extra?0:group==='matched'?4:5)
       const total=Object.values(record.results).reduce((a,x)=>a+x.count,0)
       assert.ok(total>9000)
       console.log(file,total,'camera positions')
     }else{
       assert.equal(record.misses.length,0)
       console.log(file,record.stats.reduce((a,x)=>a+x.centred,0),'centred')
     }
   }
 }
}
console.log(run('summary',[]))
