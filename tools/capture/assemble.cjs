/** Assemble gameplay command captures. Keep every simulation frame and the in-game HUD. */
const path=require('node:path'),fs=require('node:fs'),{spawnSync}=require('node:child_process'),assert=require('node:assert/strict')
const ff=process.env.FFMPEG||'ffmpeg'
const fp=process.env.FFPROBE||'ffprobe'
const folder=path.resolve(process.argv[2]||'work/gameplay')
const output=path.join(folder,'Rainward-Gameplay.mp4')
const cut=path.join(folder,'edit')
fs.mkdirSync(cut,{recursive:true})
const config=require('./shots.cjs').map(s=>[s.key,s.first,s.end])
const run=(args,program=ff)=>{
 const cmd=spawnSync(program,args,{encoding:'utf8',windowsHide:true,maxBuffer:2*1024*1024,cwd:cut})
 if(cmd.error)throw cmd.error
 if(cmd.status!==0)throw Error('Media error '+cmd.stderr?.slice(-780))
 return cmd.stdout
}
const ffmpeg=args=>run(['-nostdin','-nostats','-loglevel','error','-hide_banner','-y',...args])
const probe=file=>JSON.parse(run(['-v','error','-show_entries','stream=codec_name,width,height,r_frame_rate,nb_frames:format=duration,size','-of','json',file],fp))
const audioOnly=process.argv[3]?.includes('a')
let tick=0
const timeline=[]
for(const [i,[take,start,stop]] of config.entries()){
 const file=path.join(folder,'raw',take)
 const src=file+path.sep+'%04d.jpg',num=stop-start
 const base='cut'+i,clip=base+'.mp4',audio=base+'.wav'
 timeline.push({i,source:take,startFrame:start,endExclusive:stop,frames:num,offsetSeconds:+(tick/30).toFixed(3)})
 tick+=num
 if(process.argv[3]&&!process.argv[3].includes(String(i)))continue
 const meta=JSON.parse(fs.readFileSync(path.join(file,'picture.json')))
 const s=JSON.parse(fs.readFileSync(path.join(file,'sound.json')))
 assert.deepEqual(s.end,meta.terminal)
 assert.ok(meta.args.total>=stop)
 assert.deepEqual(meta.log,[]);assert.deepEqual(s.log,[])
 const track=file+path.sep+'audio.webm'
 const count=run(['-v','error','-select_streams','a:0','-show_entries','frame=nb_samples','-of','csv=p=0',track],fp)
   .trim().split(/\r?\n/).reduce((t,line)=>t+parseInt(line,10),0)
 const rate=+run(['-v','error','-select_streams','a:0','-show_entries','stream=sample_rate','-of','csv=p=0',track],fp)
 assert.equal(rate,48000)
 assert.ok(count>=stop*1600,take+' audio ended early. '+count+' of '+stop*1600+' samples, repeat the sound pass')
 const d=num/30
 const filter=['scale=in_color_matrix=bt601:out_color_matrix=bt709:in_range=full:out_range=tv','format=yuv420p']
 if(i===0)filter.push('fade=in:d=0.33')
 if(i===config.length-1)filter.push('fade=out:st='+(d-.58)+':d=0.55')
 console.log(new Date().toISOString().slice(11,19),take,'frames',num)
 if(!audioOnly)ffmpeg(['-threads','2','-filter_threads','2','-framerate','30','-start_number',String(start),'-i',src,'-frames:v',String(num),'-vf',filter.join(','),'-an','-c:v','libx264','-pix_fmt','yuv420p','-crf','19','-threads','5','-preset','medium','-profile:v','high','-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-video_track_timescale','30000',clip])
 const tail=i===config.length-1?.63:.1
 ffmpeg(['-i',file+path.sep+'audio.webm','-af','aresample=48000,atrim=start_sample='+start*1600+':end_sample='+stop*1600+',asetpts=PTS-STARTPTS,afade=t=in:d=0.08,afade=t=out:st='+(d-tail)+':d='+tail,'-vn','-c:a','pcm_s16le','-ac','2',audio])
 const data=probe(clip)
 assert.equal(+data.streams[0].nb_frames,num)
}
if(!process.argv[3]||process.argv[3].includes('f')){
 // Explicit lengths keep concatenation on the 30 Hz grid. Letting the
 // demuxer infer each MP4 duration introduces millisecond gaps at cuts.
 const list=type=>config.map((_,i)=>"file 'cut"+i+"."+type+"'\nduration "+(timeline[i].frames/30).toFixed(9)).join('\n')+'\n'
 fs.writeFileSync(path.join(cut,'video.txt'),list('mp4'))
 fs.writeFileSync(path.join(cut,'sound.txt'),list('wav'))
 fs.writeFileSync(path.join(cut,'timeline.json'),JSON.stringify(timeline,null,1))
 ffmpeg(['-f','concat','-safe','1','-i','video.txt','-f','concat','-safe','1','-i','sound.txt','-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-ar','48000','-b:a','192k','-af','volume=2.8dB,alimiter=limit=0.94:attack=3:release=90:level=false','-metadata','title=Rainward | The Siege of Greywake','-metadata','comment=Edited excerpts from the live game HUD. Reproducible input replay, seed 137.','-movflags','+faststart',output])
 const movie=probe(output);assert.equal(+movie.streams[0].nb_frames,tick)
 console.log(movie);console.log(timeline.map(e=>e.offsetSeconds+' '+e.source).join(', '))
}
