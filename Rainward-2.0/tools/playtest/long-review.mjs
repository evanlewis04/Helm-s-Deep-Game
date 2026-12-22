/** Compare a complete set of trace-*-full-*-match-137-1.json files.
 * Run after generating all four with tools/playtest/campaign.mjs.
 * The historic route and escort trials are retained alongside this summary. */
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const save=(file,data)=>writeFileSync(file,JSON.stringify(data,null,2)+'\n')
const root='reports/studies/',pastFile=root+'routes-trial.json'
const cases=['ward','ash'].flatMap(side=>['chronicle','free'].map(mode=>({side,mode})))
const load=(dir,side,mode)=>read(dir+'/trace-'+side+'-full-'+mode+'-match-137-1.json')
const brief=d=>({
 match:d.match,seconds:d.summary.seconds,orders:d.summary.orders,score:d.summary.score,
 mobilitySamples:d.totals.aiMobilitySamples,blocked:d.totals.aiStuck,blockedPct:d.summary.aiStuckPct,hotspots:d.crowdedAreas.slice(0,3),
 returns:d.totals.returns,returnsWithinEight:d.totals.nearReturns,returnsWithinArm:d.totals.onPlayer
})
if(process.argv.includes('--checkpoint')){
 const entries=cases.map(({side,mode})=>brief(load('work/pre-routes',side,mode)))
 const arrivals=cases.slice(1).map(({side,mode})=>{
   const f=read('work/pre-escort-'+side+'-'+mode+'.json')
   return {...brief(f),incidents:f.closeReturns}
 })
 save(pastFile,{note:'Historical trials in 2.0 development. First after capping Blood rush, then after changing banner escort arrivals. The latter still used the old road and ladder routing. Same 30 Hz replay driver, with natural divergence after changes.',arrivals,entries})
}
const before=read(pastFile)
let method=''
const runs=[]
for(const [index,{side,mode}] of cases.entries()){
 const d=load('work/playtest/current',side,mode)
 method=d.method
 assert.deepEqual(d.match,before.entries[index].match)
 const {summary:s,totals:t,dawn}=d
 assert.equal(s.visited.length,7)
 assert.equal(s.visited.at(-1),'dawn')
 assert.ok(s.horn>0&&s.horn<dawn.arrival.time)
 assert.ok(s.outcome&&s.orders>=70)
 assert.ok(s.firstUnlock>0&&s.roleChanges>0)
 assert.ok(dawn.roles.some(k=>k.role==='rider'&&k.mounted))
 assert.ok(dawn.roles.some(k=>k.role==='vela'))
 assert.equal(t.invalidAI+t.invalidPlayer,0)
 const phases={}
 for(const f of d.fronts){
   const key=f.stage.split('/')[0]
   const stage=phases[key]??={first:f.start,deaths:0,kills:0,regroups:0,crowding:0,contact:0,returnsWithinEight:0}
   stage.deaths+=f.deaths;stage.kills+=f.kills;stage.regroups+=f.regroups;stage.returnsWithinEight+=f.nearReturns
   for(const k of ['crowding','contact'])stage[k]=+(stage[k]+f[k]).toFixed(1)
 }
 runs.push({match:d.match,summary:s,totals:t,phases,dawn,hotspots:d.crowdedAreas,incidents:d.closeReturns})
 const prior=before.entries[index]
 console.log(side,mode,s.seconds+' s',s.score+'/'+s.orders,s.outcome.title,'deaths',s.deaths,'AI stopped',prior.blocked+'/'+prior.mobilitySamples,'to',t.aiStuck+'/'+t.aiMobilitySamples,'near returns',t.nearReturns+'/'+t.returns,'jam',s.jamSeconds)
}
save(root+'campaign-checks.json',{
 method,additionalNotes:'The returns count covers previously dead hostile IDs becoming live while the player is alive. Near means under 8 metres with less than 2.2 metres of vertical separation. Per-phase contact and crowding are seconds rounded by order. The standing check counts repeated samples after four seconds of blocked intent. It includes some legitimate queueing. Role IDs use the original save keys. See the handoff for names.',
 keys:{warden:'Rohan guard',raider:'Uruk-hai',serin:'Caelan',kesh:'Liswen',tor:'Durn Brassbound',vela:'Ysra',rider:'Hildred',vark:'Grâsh Blacktusk'},
 previous:'routes-trial.json',runs
})
