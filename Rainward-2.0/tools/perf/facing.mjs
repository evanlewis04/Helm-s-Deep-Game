/** Compare two sets of matched full-size previews using the same decoder.
 * Requires FFMPEG on PATH or the FFMPEG environment variable. */
import {spawnSync} from 'node:child_process'
import {readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const [study='facing',a='both',b='outer']=process.argv.slice(2)
const root='work/motion/'+study+'/preview'
const w=1920,h=1080,n=w*h,ffmpeg=process.env.FFMPEG||'ffmpeg'
const measure=(site,mode)=>{
 const path=join(root,site,mode)
 const frames=readdirSync(path).filter(x=>x.endsWith('.jpg')).sort()
 const raw=spawnSync(ffmpeg,['-v','error','-threads','2','-f','image2pipe','-c:v','mjpeg','-i','pipe:0','-filter_threads','1','-pix_fmt','rgb24','-f','rawvideo','pipe:1'],{
   input:Buffer.concat(frames.map(f=>readFileSync(join(path,f)))),maxBuffer:n*3*frames.length+1000
 })
 if(raw.error)throw raw.error
 assert.equal(raw.status,0,raw.stderr.toString())
 assert.equal(raw.stdout.length,n*frames.length*3)
 return {frames,bytes:raw.stdout}
}
let report=[]
for(const site of readdirSync(root)){
 const first=measure(site,a),second=measure(site,b)
 assert.deepEqual(first.frames,second.frames)
 const L=first.bytes,R=second.bytes
 const row={site,frames:[]}
 for(let i=0;i<first.frames.length;i++){
   const tile=new Uint16Array(40*23)
   let changed=0,delta=0,large=0,p=0,peak=0
   for(let k=0,j=i*n*3;k<n;k++,j+=3){
     const d=Math.max(Math.abs(L[j]-R[j]),Math.abs(L[j+1]-R[j+1]),Math.abs(L[j+2]-R[j+2]))
     delta+=d
     if(d>24)changed++
     if(d>62){
       large++
       const idx=Math.floor(k/(48*w))*40+Math.floor((k%w)/48)
       if(++tile[idx]>peak){p=idx;peak=tile[p]}
     }
   }
   row.frames.push({frame:first.frames[i],meanMaxChannelDifference:+(delta/n).toFixed(4),
     changed,large,peak,x:(p%40)*48,y:Math.floor(p/40)*48})
 }
 report.push(row)
 const bad=row.frames.sort((x,y)=>y.peak-x.peak)[0]
 console.log(site,'worst',bad.frame,bad.changed,'differences >24 and',bad.large,'>62. Densest 48px block',bad.peak,'at',bad.x,bad.y)
}
writeFileSync('reports/studies/'+study+'-pixels.json',JSON.stringify({a,b,w,h,report},null,2)+'\n')

