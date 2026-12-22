/** Verify and assemble a matched, 1:1 pixel side-by-side crop for inspection.
 * node tools/lighting/compare.mjs <tag> court planar
 * node tools/lighting/compare.mjs <tag> climb pom
 * Optional FFMPEG, FFPROBE and PYTHON paths. Input folders are written by proof.mjs.
 * Requires Python fontTools to read the project's existing Barlow webfont. */
import {readFile,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
const [tag='v1',id='court',other='planar',plane='0']=process.argv.slice(2)
assert.match(tag,/^[a-z0-9_-]+$/i)
assert.ok(['climb','wall','turn','court','gate','rain','dawn','melee'].includes(id))
assert.ok(['planar','pom','unshadowed','high','volume','soft'].includes(other))
assert.ok(plane==='0'||plane==='8')
const main=resolve('work/lighting',tag)
const pair=['probe-balanced-'+plane+'-webgl',other==='high'?'probe-high-'+plane+'-webgl':other+'-balanced-'+plane+'-webgl']
const [a,b]=await Promise.all(pair.map(async k=>JSON.parse(await readFile(join(main,k,'clip.json'),'utf8'))))
for(const p of [a,b]){
 assert.deepEqual(p.errors,[])
 assert.equal(p.config.width,1920)
 assert.equal(p.config.height,1080)
 assert.equal(p.routes[id].frames.length,120)
}
assert.deepEqual(a.source,b.source)
assert.equal(a.routes[id].signature,b.routes[id].signature,'Camera or simulation state mismatch')
const first=a.routes[id].frames[0].tick,start=String(first),rate=15
const title={court:'Inner court',climb:'Ladder ascent',wall:'Wall fight',turn:'Wall turn',gate:'Gatehouse',rain:'First watch',dawn:'First light',melee:'Breach'}[id]
const labels={
 planar:['Light probes','Half-resolution planar reflection'],
 pom:['Normal mapping','Ten-layer parallax occlusion'],
 unshadowed:['Two lantern shadows','No local shadows'],
 soft:['Torch cores in puddles','Broad highlights only'],
 volume:['Height fog','Six shadow samples'],
 high:['Balanced - height fog','High - shadowed mist']
}[other]
const target=join(main,id+'-'+other)
const font='@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-600-normal.woff'
const woff=['node_modules/','../node_modules/'].map(x=>x+font).find(existsSync)
assert.ok(woff,'Install project dependencies first')
const family='work/lighting/'+tag+'/barlow.ttf'
// Some FFmpeg binaries silently substitute a system font for WOFF files.
// Unpack the existing OFL font into the private working directory.
execFileSync(process.env.PYTHON||'python',['-c',
  'from fontTools.ttLib import TTFont;import sys; f=TTFont(sys.argv[1]);f.flavor=None;f.save(sys.argv[2])',
  woff,family],{windowsHide:true})
const line=(s,size,x,y,c='0xf4ecdb')=>"drawtext=fontfile='"+family+"':text='"+s+"':fontsize="+size+':fontcolor='+c+':x='+x+':y='+y
const filters=[
 '[0:v]crop=960:924:480:140,setsar=1[left]',
 '[1:v]crop=960:924:480:140,setsar=1[right]',
 '[left][right]hstack=inputs=2,scale=iw:ih:in_range=full:out_range=tv,format=yuv420p,pad=1920:1080:0:74:color=0x0e191f,'+
   'drawbox=x=959:y=0:w=2:h=1000:color=0x18292d:t=fill,'+
   'drawbox=x=30:y=19:w=5:h=36:color=0x8ccec2:t=fill,'+
   'drawbox=x=990:y=19:w=5:h=36:color=0xddbe84:t=fill,'+
   line(labels[0],37,50,21)+','+line(labels[1],37,1010,21)+','+
   line(title+'    /    Matched gameplay frames    /    Native pixels',29,31,1025,'0xa8d2c8')+','+
   line('Half speed    /    15 frames per second',29,'w-tw-31',1025,'0xddbe84')+'[video]'
]
execFileSync(process.env.FFMPEG||'ffmpeg',['-hide_banner','-loglevel','error','-y',
  ...pair.flatMap(k=>['-thread_queue_size','32','-framerate',String(rate),'-start_number',start,'-i',join(main,k,id+'-%04d.jpg')]),
  '-filter_complex',filters.join(';'),'-map','[video]','-frames:v','120','-an','-c:v','libx264',
  '-threads','4','-crf','16','-preset','fast','-movflags','+faststart',target+'.mp4'],{windowsHide:true})
const probe=JSON.parse(execFileSync(process.env.FFPROBE||'ffprobe',['-v','error','-show_entries',
  'stream=width,height,nb_frames,codec_name,pix_fmt,duration,avg_frame_rate','-of','json',target+'.mp4'],{encoding:'utf8',windowsHide:true}))
const video=probe.streams[0]
assert.deepEqual([video.width,video.height,video.codec_name,+video.nb_frames,+video.duration],[1920,1080,'h264',120,8])
const record={...a.source,scenario:id,pair,firstTick:first,lastTick:first+119,
  signature:a.routes[id].signature,video,videoHash:createHash('sha256').update(await readFile(target+'.mp4')).digest('hex')}
await writeFile(target+'.json',JSON.stringify(record,null,2))
console.log(JSON.stringify(record,null,2))
