/** Summarize the two capture passes, including recorder jitter and hero selection.
 * Run after assembly. Copy edit/checks.json with edit/timeline.json to keep the record.
 */
const {readFileSync,writeFileSync}=require('node:fs')
const {resolve,join}=require('node:path')
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const {spawnSync}=require('node:child_process')
const root=resolve(process.argv[2]||'work/gameplay')
const takes=require('./shots.cjs')
const read=(...p)=>JSON.parse(readFileSync(join(root,...p),'utf8'))
const clip=join(root,'Rainward-2.0-Gameplay.mp4')
const info=spawnSync(process.env.FFPROBE||'ffprobe',['-v','error','-show_entries','format=size,duration:stream=index,codec_name,width,height,duration,pix_fmt,channels,sample_rate,nb_frames,avg_frame_rate','-of','json',clip],{encoding:'utf8',windowsHide:true})
if(info.error)throw info.error
assert.equal(info.status,0,info.stderr)
const data=JSON.parse(info.stdout)
const [video,audio]=data.streams
assert.equal(video.codec_name,'h264')
assert.equal(video.width,1920)
assert.equal(video.height,1080)
assert.equal(video.avg_frame_rate,'30/1')
assert.equal(audio.codec_name,'aac')
assert.equal(audio.channels,2)
assert.equal(audio.sample_rate,'48000')
assert.ok(Math.abs(+video.duration- +audio.duration)<1/30)
const list=read('edit','timeline.json')
assert.equal(takes.length,list.length)
assert.equal(list.reduce((n,v)=>n+v.frames,0),+video.nb_frames)
const fields=['time','phase','role','health','kills','deaths','position','swaps','action','mounted','renown','climbs','repels','available','panel','order','instruction']
const state=a=>Object.fromEntries(fields.map((name,i)=>[name,a[i]]))
const small=n=>Math.round(n*10)/10
const report={
 method:'The local input controller drives the game on two passes. Images are taken one per 30 Hz step. Hero choice pauses the battle and repeats the still. The second pass captures the game mixer on the AudioContext clock. Its final state is checked against the picture pass. Scheduling delay is measured relative to the intended 30 Hz command. It does not measure speaker latency.',
 sha256:createHash('sha256').update(readFileSync(clip)).digest('hex'),
 ...data,takes:[]
}
for(const [i,cut] of list.entries()){
 const t=takes[i],key=t.key
 assert.deepEqual([cut.source,cut.startFrame,cut.endExclusive],[key,t.first,t.end])
 const p=read('raw',key,'picture.json'),s=read('raw',key,'sound.json')
 assert.deepEqual(s.end,p.terminal)
 assert.deepEqual(p.log,[]);assert.deepEqual(s.log,[])
 const terminal=state(p.terminal)
 if(t.pick!=='none'){
   assert.ok(p.picker>=0&&p.picker+60<t.end,key+' has no selection')
   assert.equal(terminal.swaps,1)
   assert.equal(terminal.role,t.pick)
 }
 let inShot=p.events.filter(row=>row[0]>=t.first&&row[0]<t.end)
 const inClip=[...new Set(inShot.map(row=>row[9]))]
 const tape=read('raw',key,'input.json')
 assert.equal(p.initial[0],0)
 assert.equal(tape.commands.filter(Boolean).length,Math.round(terminal.time*30))
 assert.equal(p.events.filter(row=>row[15]==='heroes').length>=6,true)
 assert.equal(p.picker,tape.summary.picker)
 assert.equal(p.events.every(row=>Math.round(row[1]*30)===row[0]+1-Math.min(60,Math.max(0,row[0]-p.picker+1))),true)
 assert.ok(terminal.repels>0&&terminal.kills>0)
 assert.deepEqual([t.first,t.end,t.frames],[0,+video.nb_frames,tape.commands.length])
 const segment={
   key,startSeconds:cut.offsetSeconds,gainDb:cut.gain,frames:cut.frames,
   inputs:{commands:tape.commands.filter(Boolean).length,paused:tape.commands.filter(k=>!k).length,sha256:createHash('sha256').update(JSON.stringify(tape.commands)).digest('hex')},
   inputGeneratorPrediction:tape.summary,
   comparison:'The CPU planner predicts outcomes to choose commands. Only the terminal field below is the captured game. Both Chrome passes agree on the complete terminal record. The CPU prediction can differ in health and final coordinates.',
   warnings:[...new Set([...p.warnings,...s.warnings])],settings:p.args,simulationMatched:true,matchedPasses:['Chrome picture','Chrome sound'],browserAudioEnd:state(s.end),
   source:t.pick==='none'?'deployment':'earned '+t.pick,
   heroPanelStart:p.picker<0?null:p.picker,choiceInClip:p.picker>=t.first&&p.picker+60<t.end,
   inputDelayMaxMs:small(s.maxLate),audioPassMs:small(s.millis),
   sampledActionsShown:inClip,initial:state(p.initial),terminal
 }
 report.takes.push(segment)
 console.log(key,cut.offsetSeconds,segment.source,segment.inputDelayMaxMs,'ms',segment.sampledActionsShown.join('/'))
}
const decoded=spawnSync(process.env.FFMPEG||'ffmpeg',['-hide_banner','-nostdin','-nostats','-xerror','-threads','3','-i',clip,'-af','ebur128=peak=true:framelog=verbose','-f','null','-'],{encoding:'utf8',windowsHide:true,maxBuffer:3*1024*1024})
assert.equal(decoded.status,0,decoded.stderr.slice(-660))
report.decode='ok'
report.levels=decoded.stderr.split('Summary:').at(-1).trim()
console.log(report.levels.slice(-430))
const maxMs=Math.max(...report.takes.map(t=>t.inputDelayMaxMs))
console.log('Ticks',video.nb_frames,'largest delayed input',maxMs+' ms','SHA-256',report.sha256)
writeFileSync(join(root,'edit','checks.json'),JSON.stringify(report,null,2)+'\n')
