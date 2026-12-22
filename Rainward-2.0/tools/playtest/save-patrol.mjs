/** Preserve every decision and a selection of unmodified frames from
 * patrol.mjs. Supply frame numbers after the side to add specific moments.
 * node tools/playtest/save-patrol.mjs ward [3 7 ...]
 * node tools/playtest/save-patrol.mjs ash [3 7 ...]
 */
import {readFileSync,writeFileSync,copyFileSync,mkdirSync} from 'node:fs'
import {basename} from 'node:path'
import assert from 'node:assert/strict'
const [side,...extras]=process.argv.slice(2)
assert.ok(['ward','ash'].includes(side)&&extras.every(s=>/^\d+$/.test(s)))
const folder='work/patrol/'+(side==='ward'?'ward-soldier-breach-file-warden-chronicle':'ash-soldier-breach-http-climber-chronicle')
const data=JSON.parse(readFileSync(folder+'/patrol.json','utf8'))
const rows=data.history,last=rows.at(-1)
assert.equal(data.side,side)
assert.equal(data.mode,'chronicle')
assert.equal(data.role,undefined)
assert.equal(data.offline,side==='ward')
assert.equal(data.seed,137)
assert.equal(rows[0].line,'start')
assert.ok(last.panel.includes('result')&&last.report)
assert.deepEqual(data.errors,[])
const keep=new Set([0,rows.length-1])
const chapters=new Set(),fighters=new Set(),labels=new Set()
let firstOffer=null,firstFall=null
const images='evidence/patrol/'+side
mkdirSync(images,{recursive:true})
for(const [i,row] of rows.entries()){
 if(row.chapter&&!chapters.has(row.chapter)){chapters.add(row.chapter);keep.add(i)}
 if(row.fighter&&!fighters.has(row.fighter)){fighters.add(row.fighter);keep.add(i)}
 if(row.offer&&!firstOffer){firstOffer=row.clock;keep.add(i)}
 if(row.dead&&!firstFall){firstFall=row.clock;keep.add(i)}
 if(row.panel!=='play'&&!labels.has(row.panel)){labels.add(row.panel);keep.add(i)}
 const src=row.file,id=basename(src,'.jpg')
 assert.ok(/^\d{3}$/.test(id)&&src===folder+'/'+id+'.jpg')
 delete row.file
 row.frame=Number(id)
 if(keep.has(i)||extras.includes(String(Number(id)))){
   row.file=images+'/'+id+'.jpg'
   copyFileSync(src,row.file)
 }
}
assert.equal(chapters.size,4)
assert.ok(fighters.size>=2)
assert.ok(extras.every(id=>rows.some(e=>e.file&&e.frame===Number(id))))
const summary={chapters:[...chapters],fighters:[...fighters],firstOffer,firstFall,steps:rows.length-1,screens:rows.filter(e=>e.file).length,result:last.report}
const method='Assistant-directed keyboard play through Playwright. The ordinary title and Breach HUD in Chrome at 1920×1080, without debug flags, scripted combat, replay or time scaling. Decisions were made from the visible HUD and images between input groups. The game was paused for those inspections. A colon gives the requested key hold in milliseconds and + means simultaneous keys. A dot leaves controls neutral. The HUD is read just before each screenshot. Clock and first observations are approximate. Image paths are relative to the release folder.'
writeFileSync('reports/studies/patrol-'+side+'.json',JSON.stringify({method,summary,...data},null,2)+'\n')
console.log(summary)

