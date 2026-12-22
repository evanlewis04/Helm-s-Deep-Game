// CPU inspection of actual rigid meshes, independent of the browser's renderer.
// Pass a destination PNG and optional JSON settings. A single row can be as
// short as {"looks":["pikeman","climber"],"views":[{"yaw":0},{"yaw":80}]}.
import {shade,mesh} from './portraits.mjs'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {merge,writePNG} from './pixels.mjs'

const dest=resolve(process.argv[2]||'work/art/inspection.png')
if(!dest.endsWith('.png'))throw Error('Pick a PNG target for inspection')
const settings=process.argv[3]||'{}'
const cfg=JSON.parse(settings.startsWith('{')?settings:readFileSync(settings,'utf8'))
const {w=304,h=384,aa=1,map=448,looks=['raider','pikeman','climber'],
        views=[{yaw:0},{yaw:37},{yaw:-62},{yaw:135}]}=cfg
const common={time:1.03,yaw:0,pitch:0,h:.546,y:1.563,z:.202,style:0,...cfg.pose}
const H=h*looks.length,W=w*views.length
const rgba=new Uint8Array(W*H*4)
const t=performance.now()

for(let j=0;j<looks.length;j++){
  const data=typeof looks[j]==='string'?{look:looks[j]}:looks[j]
  for(let i=0;i<views.length;i++){
    const pose={...common,...data,...views[i],...data.frames?.[i]},look=pose.look
    if(pose.mounted)pose.units=true
    const stream=mesh(look,pose)
    if(pose.mounted&&look!=='horse'){
      merge(stream,mesh('horse',pose))
    }
    const img=shade(stream,w,h,aa,map)
    for(let y=0;y<h;y++){
      const grad=1-Math.abs(y/h-.46)
      for(let x=0;x<w;x++){
        const s=4*(y*w+x),d=4*((j*h+y)*W+i*w+x),f=img[s+3]/255
        for(let k=0;k<3;k++){
          const sky=[36,49,58][k]*grad+(x===0||y===0?1:27)
          rgba[d+k]=Math.round(sky*(1-f)+f*img[s+k])
        }
        rgba[d+3]=255
      }
    }
  }
}
writePNG(dest,W,H,rgba)
console.log(dest,W+'×'+H,((performance.now()-t)/1000).toFixed(2)+'s')
