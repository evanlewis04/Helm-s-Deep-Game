/** Label the same frames of the motion study. Top row is the full HUD.
 * The lower crop is one pixel per source pixel from the highlighted box.
 * node tools/perf/reel.mjs smoothing [field,wall]
 */
import {spawnSync} from 'node:child_process'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {join,resolve} from 'node:path'
const [study='smoothing',filter='all']=process.argv.slice(2)
const base='work/motion/'+study
const source=JSON.parse(readFileSync(base+'/capture.json','utf8'))
assert.deepEqual(source.errors,[])
const names={off:'No filter',fxaa:'FXAA',msaa:'4x MSAA',full:'Detailed shadows',proxy:'Medium shadow meshes',wide:'Wide',standard:'Shoulder',close:'Close'}
const out='reports/studies/'+({smoothing:'turning',shadows:'shadows',shoulder:'distance'})[study]+'.mp4'
const binary=process.env.FFMPEG||'ffmpeg',probe=process.env.FFPROBE||'ffprobe'
const run=(program,args)=>{
  const r=spawnSync(program,args,{encoding:'utf8',maxBuffer:8*1024*1024,windowsHide:true})
  if(r.error)throw r.error
  if(r.status!==0)throw Error(r.stderr.slice(-2400))
  return r.stdout
}
const ff=args=>run(binary,['-hide_banner','-v','error','-y','-nostdin','-filter_complex_threads','2',...args])
const keys=source.profile.keys,columns=keys.length,cw=1920/columns,ch=1080/columns
const band=48,bh=1080-ch-band
const font=[process.env.FONT_FILE,process.env.WINDIR&&join(process.env.WINDIR,'Fonts','segoeuib.ttf'),'/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf','/System/Library/Fonts/Supplemental/Arial Bold.ttf'].find(s=>s&&existsSync(s))
assert.ok(font,'Set FONT_FILE to a TTF path')
const face=font.replaceAll('\\','/').replace(':','\\:')
const fontText=(s,x,col='FCF1D5',sz=23)=>`drawtext=fontfile='${face}':text='${s}':fontsize=${sz}:fontcolor=0x${col}:x=${x}:y=${ch}+(48-text_h)/2`
const sites=source.sites.filter(s=>filter==='all'||filter.split(',').includes(s))
const list=[]
let frames=0
for(const site of sites){
 const scenes=keys.map(k=>source.scenes.find(s=>s.site===site&&s.variant===k))
 assert.ok(scenes.every(Boolean),site+' missing')
 const n=scenes[0].seq.frames
 const filters=[],inputs=[],clip=base+'/'+site+'.mp4'
 for(const [i,k] of keys.entries()){
   const root=resolve(base,'capture',site,k)
   assert.equal(scenes[i].seq.frames,n)
   for(let t=0;t<n;t++)assert.ok(existsSync(join(root,String(t).padStart(4,'0')+'.jpg')),k+' frame '+t)
   inputs.push('-threads','2','-framerate','30','-start_number','0','-i',join(root,'%04d.jpg'))
   const ox=(1920-cw)/2,oy=(1080-bh)/2
   const rect=[ox,oy,cw,bh].map(d=>Math.round(d/columns)).join(':')
   filters.push(`[${i}:v]scale=in_color_matrix=bt601:out_color_matrix=bt709:in_range=full:out_range=tv,format=yuv420p,split=2[scene${i}][raw${i}]`)
   filters.push(`[scene${i}]scale=${cw}:${ch}:flags=lanczos,drawbox=${rect}:color=0xffd486@0.86:t=1,pad=w=${cw}:h=${ch+band}:color=0x0e191f,${fontText(names[k],18)},${fontText('NATIVE CROP','w-text_w-18','B5D5DA',16)}[top${i}]`)
   filters.push(`[raw${i}]crop=${cw}:${bh}:${ox}:${oy}[crop${i}]`)
   filters.push(`[top${i}][crop${i}]vstack=inputs=2,drawbox=x=0:y=0:w=1:h=ih:color=0x000000@0.8:t=fill[col${i}]`)
 }
 filters.push(keys.map((_,i)=>'[col'+i+']').join('')+'hstack=inputs='+columns+'[result]')
 ff([...inputs,'-filter_complex',filters.join(';'),'-map','[result]','-frames:v',String(n),'-an','-c:v','libx264','-crf','14','-preset','fast','-threads','4','-pix_fmt','yuv420p',
    '-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-video_track_timescale','30000',clip])
 list.push("file '"+site+".mp4'\nduration "+(n/30).toFixed(9))
 frames+=n
 console.log(site,n)
}
assert.ok(frames>0)
const order=base+'/order.txt'
writeFileSync(order,list.join('\n')+'\n')
ff(['-f','concat','-safe','1','-i',order,'-an','-c:v','copy','-movflags','+faststart',out])
const data=JSON.parse(run(probe,['-v','error','-show_entries','stream=width,height,nb_frames,avg_frame_rate','-of','json',out])).streams[0]
assert.deepEqual([data.width,data.height,+data.nb_frames,data.avg_frame_rate],[1920,1080,frames,'30/1'])
ff(['-xerror','-threads','2','-i',out,'-f','null','-'])
console.log('Decoded',out,frames,frames/30+' s')

