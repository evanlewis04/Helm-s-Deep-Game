// CPU-only helpers shared by the static mesh checks and motion comparison.
import {mkdirSync,writeFileSync} from 'node:fs'
import {dirname} from 'node:path'
import {crc32,deflateSync} from 'node:zlib'

// Render two triangle streams in a single depth buffer so, for example,
// the bridle, rider's boots and reins receive mutual occlusion.
export function merge(a,b){
  const offset=a.j.length
  for(const stream of ['pos','norm','c','j','idx']){
    const m=a[stream],n=b[stream]
    const merged=new (stream==='idx'?Uint32Array:Float32Array)(m.length+n.length)
    merged.set(m)
    merged.set(n,m.length)
    if(stream==='idx')for(let i=m.length;i<merged.length;i++)merged[i]+=offset
    a[stream]=merged
  }
}

function int(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
function chunk(type,data){
  const content=Buffer.concat([Buffer.from(type),data])
  return Buffer.concat([int(data.length),content,int(crc32(content))])
}
export function writePNG(dest,w,h,pixels,channels=4){
  const row=w*channels,raw=Buffer.alloc((row+1)*h)
  if((channels!==4&&channels!==3)||pixels.length!==row*h)throw Error('Unexpected pixel buffer')
  for(let y=0;y<h;y++)raw.set(pixels.subarray(row*y,row*(y+1)),(row+1)*y+1)
  const header=Buffer.concat([int(w),int(h),Buffer.from([8,channels===4?6:2,0,0,0])])
  mkdirSync(dirname(dest),{recursive:true})
  writeFileSync(dest,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),
    chunk('IHDR',header),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]))
}
