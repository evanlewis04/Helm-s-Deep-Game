/** Encode the seven champion demonstrations from perform.mjs. */
import {spawnSync} from 'node:child_process'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const out='reports/studies/champions/'
const run=(bin,args)=>{
 const proc=spawnSync(bin,['-hide_banner','-v','error',...args],{encoding:'utf8',windowsHide:true})
 if(proc.error)throw proc.error
 if(proc.status!==0)throw Error(proc.stderr.slice(-1800))
 return proc.stdout
}
const ff=args=>run(process.env.FFMPEG||'ffmpeg',['-nostdin','-y',...args])
const ids=(process.argv[2]||'marshal,vault,slide,quake,light,lance,rush').split(',')
for(const id of ids){
 assert.match(id,/^[a-z]+$/)
 const dir='work/champions/capture/'+id+'/'
 const check=JSON.parse(readFileSync(out+id+'.json','utf8'))
 assert.deepEqual(check.errors,[])
 for(let j=0;j<check.length;j++)assert.ok(existsSync(dir+String(j).padStart(4,'0')+'.jpg'),id+' dropped '+j)
 const file=out+id+'.mp4'
 ff(['-framerate','30','-start_number','0','-threads','2','-i',dir+'%04d.jpg','-frames:v',String(check.length),
     '-vf','scale=in_color_matrix=bt601:out_color_matrix=bt709:in_range=full:out_range=tv,format=yuv420p',
     '-c:v','libx264','-an','-crf','16','-preset','fast','-threads','4','-pix_fmt','yuv420p',
     '-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-video_track_timescale','30000','-movflags','+faststart',file])
 const result=JSON.parse(run(process.env.FFPROBE||'ffprobe',['-show_entries','stream=width,height,nb_frames,avg_frame_rate,codec_name','-of','json',file])).streams
 assert.equal(result.length,1)
 const stream=result[0]
 assert.deepEqual([stream.width,stream.height,stream.codec_name,stream.avg_frame_rate,Number(stream.nb_frames)],[1920,1080,'h264','30/1',check.length])
 ff(['-xerror','-threads','2','-i',file,'-f','null','-'])
 writeFileSync(out+id+'.json',JSON.stringify({...check,encoded:stream},null,2)+'\n')
 console.log(check.name,id,check.length+' frames,',check.contacts+' hits,',check.length/30+' seconds')
}
