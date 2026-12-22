/** Encode one uninterrupted gameplay take, from frame zero through the end.
 * The only level changes are a constant master gain and short audio end ramps.
 */
const path=require('node:path'),fs=require('node:fs'),{spawnSync}=require('node:child_process'),assert=require('node:assert/strict')
const ff=process.env.FFMPEG||'ffmpeg',fp=process.env.FFPROBE||'ffprobe'
const folder=path.resolve(process.argv[2]||'work/gameplay')
const gain=+(process.argv[3]||0)
assert.ok(Number.isFinite(gain)&&gain>=-30&&gain<=30)
const output=path.join(folder,'Rainward-2.0-Gameplay.mp4'),cut=path.join(folder,'edit')
fs.mkdirSync(cut,{recursive:true})
const config=require('./shots.cjs')
const run=(program,args)=>{
 const cmd=spawnSync(program,args,{encoding:'utf8',windowsHide:true,maxBuffer:8*1024*1024,cwd:cut})
 if(cmd.error)throw cmd.error
 if(cmd.status!==0)throw Error('Media error '+cmd.stderr?.slice(-1200))
 return cmd.stdout
}
assert.equal(config.length,1)
const [{key,first,end,frames,skipSeconds}]=config
assert.deepEqual([first,end,skipSeconds],[0,frames,0])
const file=path.join(folder,'raw',key),read=x=>JSON.parse(fs.readFileSync(path.join(file,x+'.json')))
const p=read('picture'),s=read('sound'),tape=read('input')
assert.deepEqual(s.end,p.terminal)
assert.deepEqual(p.log,[]);assert.deepEqual(s.log,[])
assert.equal(p.args.total,frames)
assert.equal(tape.commands.length,frames)
assert.equal(p.terminal[0],(frames-60)/30)
const track=path.join(file,'audio.webm')
const count=run(fp,['-v','error','-select_streams','a:0','-show_entries','frame=nb_samples','-of','csv=p=0',track])
 .trim().split(/\r?\n/).reduce((n,v)=>n+parseInt(v,10),0)
assert.equal(+run(fp,['-v','error','-select_streams','a:0','-show_entries','stream=sample_rate','-of','csv=p=0',track]),48000)
assert.ok(count>=frames*1600,'Audio cut short. Repeat the sound pass.')
const duration=frames/30
const trackFile=path.join(cut,'frames.mp4')
if(!process.argv.includes('--audio')){
 run(ff,['-nostdin','-loglevel','error','-y','-threads','2','-filter_threads','2','-framerate','30','-start_number','0','-i',path.join(file,'%04d.jpg'),'-frames:v',String(frames),
   '-vf','scale=in_color_matrix=bt601:out_color_matrix=bt709:in_range=full:out_range=tv,format=yuv420p',
   '-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-threads','5','-preset','fast','-profile:v','high',
   '-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-video_track_timescale','30000',trackFile])
}
const filter=['aresample=48000','atrim=start_sample=0:end_sample='+frames*1600,'asetpts=PTS-STARTPTS',
  'afade=t=in:d=0.035','afade=t=out:st='+(duration-.143)+':d=0.142','volume='+gain+'dB']
run(ff,['-nostdin','-loglevel','error','-y','-i',trackFile,'-i',track,'-map','0:v','-map','1:a','-c:v','copy',
 '-c:a','aac','-ar','48000','-ac','2','-b:a','192k','-af',filter.join(','),
 '-metadata','title=Rainward 2.0 | The Deeping Wall','-metadata','comment=Continuous game capture with HUD. Seeded command playback, 30 ticks per second.','-movflags','+faststart',output])
fs.writeFileSync(path.join(cut,'timeline.json'),JSON.stringify([{source:key,startFrame:0,endExclusive:frames,frames,offsetSeconds:0,gain}],null,2))
console.log(output,frames+' frames',duration+' s',gain+' dB')
