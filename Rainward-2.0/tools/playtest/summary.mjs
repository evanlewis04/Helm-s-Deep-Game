/** Record camera and targeting checks, preserving the display distance and
 * route of every test. Run after camera.mjs and precision.mjs. */
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const read=(where,file)=>JSON.parse(readFileSync('work/playtest/'+where+'/'+file+'.json'))
const types=['count','inside','invalidFocus','clip','obscured','short','hidden','jumps']
const tests=[]
for(const [ver,suffix] of [['baseline','-matched'],['current','-matched'],['current',''],['current','-close'],['current','-wide']]){
 const versions=suffix==='-matched'?[suffix]:[suffix,'-extended'+suffix]
 for(const name of versions){
   const record=read(ver,'camera'+name),entries=Object.values(record.results)
   const total=Object.fromEntries(types.map(k=>[k,entries.reduce((n,r)=>n+r[k],0)]))
   total.maxJump=Math.max(...entries.map(r=>r.maxJump))
   const aim=name.includes('extended')?null:read(ver,'aim'+name)
   const centred=aim?.stats.reduce((n,r)=>n+r.centred,0)
   if(ver==='current'){
     assert.equal(record.distance,suffix==='-matched'||!suffix?'standard':suffix.slice(1))
     assert.equal(aim?.misses.length??0,0)
     for(const k of ['inside','clip','obscured','jumps'])assert.equal(total[k],0,k+' in '+name)
   }
   const id=ver+' / '+(name||'standard')
   const routes=Object.fromEntries(Object.entries(record.results).map(([k,{examples,...data}])=>[k,data]))
   tests.push({id,total,routes,centred,misses:aim?.misses.length,aim:aim?.stats})
   console.log(id,...Object.values(total),centred,aim?.misses.length)
 }
}
assert.equal(tests[0].total.count,tests[1].total.count)
writeFileSync('reports/studies/cameras.json',JSON.stringify({
 method:read('current','camera').method,
 routes:'Matched uses the four hook positions common to the two releases. Standard, close and wide add the fifth lane. Extended covers additional routes including tight aim and vaults. Short counts views where the camera is closer than 1.5 m to the focus. Hidden counts player coverage below 5% during the near fade. These can overlap.',
 aim:'When a target on a walkable cell was in line of sight, the camera was turned to its torso. Cases within four pixels of centre that were unobstructed by the static geometry were checked against the actual targeting function. These are independent target poses, not arrows fired.',
 tests
},null,2)+'\n')

