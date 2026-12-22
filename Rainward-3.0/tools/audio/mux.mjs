/** Mux an offline studio take. FFMPEG must point to the encoder if not
 * on PATH. Decodes the entire film to verify its timing, audio, and size. */
import {mkdirSync,writeFileSync,readFileSync,statSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
const [id='The-breach']=process.argv.slice(2)
const folder='work/reels/'+id
const info='reports/after/'+id+'.json'
const r=JSON.parse(readFileSync(info))
const sec=r.frames/30
assert.ok(r.frames===r.matched&&r.videoTrace===r.audioTrace)
mkdirSync('evidence',{recursive:true})
const target='evidence/'+id+'.mp4'
function ff(args){
 const ret=spawnSync(process.env.FFMPEG||'ffmpeg',['-hide_banner','-nostdin',...args],{windowsHide:true,maxBuffer:32000000})
 if(ret.status!==0)throw Error(String(ret.error??ret.stderr?.toString().slice(-2100)))
 return ret
}
const video='scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p'
const audio='atrim=start='+r.audio.lead+':duration='+sec+',asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.053,afade=t=out:st='+(sec-.4)+':d=0.38'
ff(['-loglevel','error','-y','-framerate','30','-start_number','0','-threads','3','-i',folder+'/%04d.jpg','-i',folder+'/audio.webm',
 '-filter_threads','2','-map','0:v','-map','1:a','-vf',video,'-af',audio,
 '-c:v','libx264','-threads','5','-crf','17.6','-preset','fast','-profile:v','high','-level','4.1',
 '-pix_fmt','yuv420p','-color_range','tv','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
 '-video_track_timescale','30000','-c:a','aac','-b:a','208k','-ar','48000','-movflags','+faststart',
 '-metadata','title=Rainward 3 · '+id.replaceAll('-',' '),'-metadata','comment=Original in-game audio and footage. Chronicle, seed 137, Balanced, 1080p.',target])
const result=ff(['-i',target,'-map','0:v','-vf','showinfo','-an','-f','null','NUL','-map','0:a','-vn',
 '-af','ebur128=peak=true:framelog=verbose','-f','f32le','-ar','48000','-ac','2','pipe:1'])
const log=result.stderr.toString()
writeFileSync(folder+'/delivery.log',log)
const frames=[...log.matchAll(/n:\s*(\d+) pts:\s*(-?\d+) pts_time:\s*([\d.]+)/g)]
assert.equal(frames.length,r.frames)
for(const [i,[,n,pts]] of frames.entries())assert.ok(+n===i&&+pts===1000*i,'frame at '+i)
const data=new Float32Array(result.stdout.buffer,result.stdout.byteOffset,result.stdout.byteLength/4)
const duration=data.length/96000
assert.ok(Math.abs(duration-sec)<.03)
const levels=[]
let max=0,maxAt=0
for(let i=0;i+960<=data.length;i+=960){
 let sum=0
 for(let k=0;k<960;k++){
   const v=data[i+k]
   sum+=v*v
   if(Math.abs(v)>max){max=Math.abs(v);maxAt=(i+k)/96000}
 }
 levels.push(Math.sqrt(sum/960))
}
const blast=r.audio.events.find(e=>e.kind==='blast')
const impact=blast?levels.findIndex((rms,i)=>i*.01>blast.frame/30-.19&&rms>.166)*.01:null
const skew=blast?Math.round((impact-blast.frame/30)*1000):null
const verdict={
 output:target,bytes:statSync(target).size,sha256:createHash('sha256').update(readFileSync(target)).digest('hex'),
 streams:log.split('\n').filter(s=>/Stream #0:[01].*(Video: h264|Audio: aac)/.test(s)).slice(0,2).map(x=>x.trim()),
 seconds:sec,frameCheck:frames.length,frameStep:'1000 / 30000',audioSeconds:duration,max,maxAt,
 lufs:Number(log.match(/I:\s*([-\d.]+) LUFS/)?.[1]),peakDBTP:Number(log.match(/Peak:\s*([-\d.]+) dBFS/)?.[1]),
 blastFrame:blast?.frame,impact,skewMs:skew
}
console.log(verdict)
assert.ok(max>.05&&max<1.01)
if(blast)assert.ok(Math.abs(skew)<80,'Blast sync discrepancy '+skew)
r.delivery=verdict
writeFileSync(info,JSON.stringify(r,null,2)+'\n')
