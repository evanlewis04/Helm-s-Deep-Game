/** Re-run every saved campaign and compare the complete report. Run in
 * the Rainward folder with Node 22.18 and tsx installed via npm ci.
 *   node tools/recheck.mjs
 * Uses child processes to give each scenario a clean runtime. No files
 * are overwritten. CPU runtime is the only excluded key.
 */
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
const names=[
 'ward-slice-chronicle-match-137','ash-slice-chronicle-match-137',
 'ward-short-free-soldier-137','ash-short-free-soldier-137',
 'ward-short-chronicle-match-137','ash-short-chronicle-match-137',
 'ward-short-free-idle-7','ash-short-chronicle-idle-137',
 'ward-full-chronicle-match-137','ash-full-chronicle-match-137'
]
for(const name of names){
 const ref=JSON.parse(await readFile('reports/campaign/'+name+'.json','utf8'))
 const child=spawnSync(process.execPath,['--import','tsx','tools/campaign.ts',...name.split('-')],{windowsHide:true,encoding:'utf8',maxBuffer:1e6})
 if(child.error)throw child.error
 assert.equal(child.status,0,child.stderr)
 const run=JSON.parse(child.stdout)
 const time=run.cpuSeconds
 delete ref.cpuSeconds;delete run.cpuSeconds
 assert.deepEqual(run,ref,'Inspect new results for '+name)
 console.log('Matched',name,run.seconds+' s',run.score+'/'+run.orders,'CPU',time+' s')
}
console.log('All ten reports agree including order outcomes and campaign measurements.')
