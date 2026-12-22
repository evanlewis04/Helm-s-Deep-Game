// Synchronized CPU study of the two actual near-detail meshes and pose drivers.
// Separate studio pass, independent of the WebGL renderer and live simulation.
// Run from the game root. See README.md for the setup and comparison protocol.
import * as current from '../../src/art/index.ts'
import {strideDelta} from '../../src/sim/core.ts'
import {Forge,color} from '../../src/art/mesh.ts'
import {mesh,projection} from './portraits.mjs'
import {merge,writePNG} from './pixels.mjs'
import {mkdirSync,readFileSync} from 'node:fs'
import {dirname,resolve,join} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {once} from 'node:events'
import {spawn,spawnSync} from 'node:child_process'

const {floor,min,max,sin,cos,sqrt,abs,PI,atan2}=Math
const clamp=u=>min(1,max(0,u))
function smooth(v){const t=clamp(v);return t*t*(3-2*t)}
const param=(name,def)=>process.argv.find(a=>a.startsWith('--'+name+'='))?.slice(3+name.length)??def
const proof=process.argv.includes('--proof')
const sheet=process.argv.includes('--sheet')
const examples=[10,56,89,119,170,208,236,272,325,351,412,469]
const test=param('frames',examples.join(',')).split(',').map(Number)
const aa=Number(param('aa',sheet?2:1))
if(aa!==1&&aa!==2)throw Error('Expected either --aa=1 or --aa=2')
const original=sheet?null:await import(pathToFileURL(resolve(param('old','../src/art/index.ts'))).href)
if(original===current)throw Error('Provide the original source tree in --old')
const ffmpeg=param('ffmpeg','ffmpeg')
const work=resolve('work/art/study')
const file=sheet?'silhouettes.png':'rig-comparison.mp4'
const out=proof?join(work,sheet?file:'proof.mp4'):resolve('reports/studies/art',file)
mkdirSync(work,{recursive:true})
mkdirSync(dirname(out),{recursive:true})
const headers=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-File',
  fileURLToPath(new URL('./headers.ps1',import.meta.url)),work,...(sheet?['-Sheet']:[])],{stdio:'inherit'})
if(headers.error)throw headers.error
if(headers.status!==0)throw Error('Could not draw text plates')
const W=sheet?1536:1280,H=sheet?1536:720,PW=sheet?512:640,PH=sheet?430:580,top=sheet?72:64
const fps=30
const lengths=[72,78,75,81,72,102]
const total=lengths.reduce((s,t)=>s+t,0)
const cuts=lengths.map((_,i)=>lengths.slice(0,i).reduce((s,t)=>s+t,0))
const plates=(sheet?[1]:lengths).map((_,i)=>{
  const pixels=readFileSync(join(work,sheet?'guide.bgra':'section-'+i+'.bgra'))
  if(pixels.length!==W*H*4)throw Error('Text plate dimensions')
  const buf=Buffer.alloc(W*H*3)
  for(let t=0;t<W*H;t++){
    buf[t*3]=pixels[t*4+2];buf[t*3+1]=pixels[t*4+1];buf[t*3+2]=pixels[t*4]
  }
  return buf
})

// Ladder coordinates match the raised asset in both panels. The bars remain
// in fixed world positions even while the camera follows the ascending actor.
const ladder={
  buildModel(){
    const b=new Forge(0),pitch=.199
    const beam=color(0x916344,-3),rung=color(0xa57445,-3)
    const straps=color(0x624430,-2),iron=color(0x686864,.65),peg=color(0xaf8551,.38)
    const point=(x,d)=>[x,.094+d*cos(pitch),.34+d*sin(pitch)]
    for(const side of [-1,1]){
      const x=.63*side
      b.beam(point(x,0),point(x,9.62),.104,beam,14,.084)
      for(let i=0;i<22;i++){
        const t=.171+i*.425
        const r=.109-.02*t/9.62
        b.beam(point(x,t-.049),point(x,t+.049),r,straps,14)
        b.beam(point(x,t+.056),point(x,t+.073),r+.001,iron,14)
        b.beam(point(x,t-.073),point(x,t-.056),r+.001,iron,14)
        b.beam(point(.735*side,t),point(.749*side,t),.028,peg,8)
      }
    }
    for(let i=0;i<22;i++){
      const d=.171+i*.425
      b.beam(point(-.734,d),point(.734,d),.058,rung,10)
    }
    return b.done()
  },
  pose(_,p,m){m[0]=m[5]=m[10]=1;m[7]=-p.ladderY;m[11]=-1.74*p.ladderY/8.63}
}

function gait(frame,mounted,after){
  let metres=0,stride=0,speed=0
  for(let i=0;i<=frame;i++){
    speed=mounted?.212+.731*smooth((i-17)/52):1.62/5.6
    if(!i)continue
    const delta=speed*(mounted?10:5.6)/fps
    metres+=delta
    stride+=after?strideDelta({speed,player:true,mounted},delta):delta/(mounted?4.9:2.63)
  }
  return {metres,speed,stride:stride%1,mounted}
}

function settings(scene,frame,after){
  const t=frame/fps,u=frame/(lengths[scene]-1)
  const p={units:true,style:0,time:t+.21,yaw:80,pitch:8,y:.933,h:2.33,z:.066,
    heading:0,scale:1,travel:0,metres:0,look:'warden',floor:true}
  if(scene===0)return {...p,look:'raider',yaw:-12+65*smooth(u),pitch:1,
    h:.757,y:1.675,z:.204,floor:false}
  if(scene===1)return {...p,...gait(frame,false,after),yaw:86,pitch:8,z:.221}
  if(scene===2){
    const angle=u*2*PI-.47
    return {...p,look:'raider',heading:atan2(sin(angle),cos(angle)),yaw:5-angle*180/PI,
      turn:2*PI*fps/(lengths[scene]-1),pitch:17,h:2.68,y:.886,z:0}
  }
  if(scene===3){
    const y=1.33+t*1.41
    return {...p,look:after?'climber':'raider',action:'climb',speed:.78,ladderY:y,over:0,
      stride:y/8.63*.815*10.2%1,yaw:129,pitch:4,h:2.42,y:1.016,z:.216,floor:false}
  }
  if(scene===4){
    const segment=frame%36
    return {...p,look:'raider',action:'swing',progress:clamp((segment-2)/31),
      variant:frame<36?0:2,h:2.755,y:.951,z:.382,pitch:11,yaw:61}
  }
  return {...p,...gait(frame,true,after),action:'ride',yaw:86,pitch:5,h:3.92,y:1.41,z:-.062}
}

// The study has a warm key, a cool edge light and a matte gridded floor.
// The same two shadow maps and material response are applied in both panels.
const cache={},keys={},edges={}
function light(m,dir,store,size){
  return projection(m,size,size,size/(m.h*1.44),dir,store)
}
function shadeAt(l,x,y,z,bias){
  const sx=l.w*.5+l.X*x+l.Y*y+l.Z*z,sy=l.h*.5+l.F*x+l.G*y+l.H*z
  const ix=floor(sx),iy=floor(sy)
  if(ix<0||iy<0||ix>=l.w-1||iy>=l.h-1)return 1
  const fx=sx-ix,fy=sy-iy,depth=l.a*x+l.b*y+l.d*z+bias
  const o=iy*l.w+ix,b=l.zbuf
  return ((depth>=b[o]?1-fx:0)+(depth>=b[o+1]?fx:0))*(1-fy)+
         ((depth>=b[o+l.w]?1-fx:0)+(depth>=b[o+l.w+1]?fx:0))*fy
}
function screen(x){
  const v=max(0,x-.0015)
  return 255*sqrt(clamp(v*(1.86*v+.128)/(v*(1.72*v+.568)+.201)))
}
function pow8(x){x*=x;x*=x;return x*x}
function render(frame,side,p,offset=top){
  const variant=side||sheet?current:original
  const m=mesh(p.look,p,variant)
  if(p.mounted)merge(m,mesh('horse',p,variant))
  if(p.action==='climb')merge(m,mesh('ladder',p,ladder))
  const w=PW*aa,h=PH*aa,k=h/p.h
  const {zbuf,g}=projection(m,w,h,k,null,cache)
  const key=light(m,[.685,.592,.439],keys,900)
  const rim=light(m,[-.831,.319,-.476],edges,640)
  const bias=.0036*p.h
  const probes=[2,-2,w*2,-2*w,aa*(w*4+4),aa*(-w*4+4),aa*(w*4-4),-aa*(w*4+4)]
  const a=PI*p.pitch/180,syaw=PI*p.yaw/180+p.heading
  const sy=sin(syaw),cy=cos(syaw),sa=sin(a),ca=cos(a)
  const line=p.mounted?1.25:.5
  const scale=1/(aa*aa)
  const groundTop=PH*.5+PH/p.h*(p.y*ca-p.h*.85*sa)
  for(let j=0;j<PH;j++)for(let i=0;i<PW;i++){
    const dx=i/PW-.5,dy=j/PH-.5
    let red=0,green=0,blue=0
    const glow=max(0,.94-1.63*dx*dx-1.11*dy*dy-.185*dy)
    const R=22+48*glow,G=31+58*glow,B=39+65*glow
    for(let jj=0;jj<aa;jj++)for(let ii=0;ii<aa;ii++){
      const px=i*aa+ii,py=j*aa+jj,index=py*w+px
      const z=zbuf[index],x=(w*.5-px)/k,y=(h*.5-py)/k
      if(z< -1e3){
        if(p.floor&&j>groundTop){
          const q=(-y-p.y*ca)/sa,depth=q*ca-p.y*sa
          const u=(cy*x+sy*q)/line,v=(-sy*x+cy*q+p.z+p.metres)/line
          const gx=abs(u-Math.round(u)),gz=abs(v-Math.round(v))
          const seam=sheet?0:clamp(1.5-min(gx,gz)*k*line*.62)
          const marker=sheet?0:clamp(1.25-gz*k*line*.41)*clamp((.064-abs(u))*17)
          const shadow=shadeAt(key,x,y,depth,bias)
          const radial=x*x/(p.mounted?.85:.38)+q*q/.35
          const contact=1-.46/(1+radial*radial*14)
          const alpha=smooth((j-groundTop)/(.071*PH))
          const lum=(.722+.278*shadow)*contact
          const base=12+glow*52+seam*23
          red+=R*(1-alpha)+(base+marker*112)*lum*alpha
          green+=G*(1-alpha)+(base+11+marker*67)*lum*alpha
          blue+=B*(1-alpha)+(base+18+marker*21)*lum*alpha
        }else{red+=R;green+=G;blue+=B}
        continue
      }
      const o=index*8
      let nx=g[o],ny=g[o+1],nz=g[o+2]
      const r=1/(sqrt(nx*nx+ny*ny+nz*nz)||1)
      nx*=r;ny*=r;nz*=r
      const raw=g[o+6],metal=clamp(raw),face=g[o+7]===2
      const br=g[o+3]*g[o+3],bg=g[o+4]*g[o+4],bb=g[o+5]*g[o+5]
      let occ=0
      for(let j=0;j<probes.length;j++){
        const dz=zbuf[index+probes[j]]-z
        if(dz>.0016*p.h&&dz<.111*p.h)occ+=1-dz/(.111*p.h)
      }
      const ao=max(.46,1-.071*occ)
      const nl=nx*key.a+ny*key.b+nz*key.d
      const nr=nx*rim.a+ny*rim.b+nz*rim.d
      const skin=abs(raw+1)<.42
      const keyVis=nl<-.112?0:shadeAt(key,x,y,z,bias*(1.5-.86*nl))
      const rimVis=nr<0?0:shadeAt(rim,x,y,z,1.2*bias*(1.57-.88*nr))
      const front=max(0,nl+(skin?.124:.024))*(.097+.903*keyVis)
      const edge=max(0,nr)*rimVis
      const wrap=max(0,-.79*nx+.59*ny+.18*nz)
      const env=clamp((2*ny*nz+.18)*1.794)
      const fresnel=pow8(1-clamp(nz))
      const lobe=pow8(max(0,nx*.404+ny*.349+nz*.848))
      const glint=pow8(max(0,-nx*.812+ny*.312+nz*.512))
      const spec=keyVis*lobe*lobe*(.44+metal*lobe*lobe*2.34)
      const sheen=rimVis*glint*glint*(.775+metal*1.42)
      const gloss=.087+env*.642+.27*pow8(2*nx*nz)
      const ambient=.096+.076*ny
      const diffuse=1-metal*.739
      const gl=metal*.923
      const scale=(face?1.19:1.015)*ao*ao
      const shine=fresnel*(.057+.101*metal)
      let lr=br*(ambient+.074+1.49*front+.947*edge+.107*wrap)*diffuse
      let lg=bg*(ambient+.101+.934*front+2.02*edge+.267*wrap)*diffuse
      let lb=bb*(ambient+.16+.508*front+3.37*edge+.511*wrap)*diffuse
      lr+=(.026+br*gl)*(.55*gloss+1.49*spec+.942*sheen)+.58*shine
      lg+=(.027+bg*gl)*(.69*gloss+.936*spec+1.89*sheen)+.78*shine
      lb+=(.031+bb*gl)*(.91*gloss+.507*spec+3.07*sheen)+shine
      if(raw>=2){lr+=3*br;lg+=3*bg;lb+=3*bb}
      red+=screen(lr*scale);green+=screen(lg*scale);blue+=screen(lb*scale)
    }
    const o=3*((offset+j)*W+side*PW+i)
    frame[o]=Math.round(red*scale);frame[o+1]=Math.round(green*scale);frame[o+2]=Math.round(blue*scale)
  }
}

if(sheet){
  const plate=plates[0]
  const people=[
    {look:'raider',yaw:-18,speed:.72,stride:.112,x:.121},
    {look:'pikeman',yaw:28,action:'cast',progress:.427,h:2.49,z:.96},
    {look:'climber',yaw:-25,speed:.92,stride:.554,x:.071},
    {look:'serin',yaw:6,action:'cast',progress:.425,z:.194,h:2.944,y:1.343},
    {look:'kesh',yaw:-45,action:'shoot',progress:.738,z:.319,y:1.163,h:2.585},
    {look:'tor',yaw:43,action:'swing',progress:.348,h:2.816,y:1.284},
    {look:'vela',yaw:-21,action:'cast',progress:.439},
    {look:'rider',yaw:51,mounted:true,action:'ride',speed:.97,charge:1,stride:.383,z:.54,y:1.436,h:3.61},
    {look:'vark',yaw:9,action:'idle',z:.276,h:2.511,y:1.105}
  ]
  for(let i=0;i<people.length;i++){
    const p={units:true,time:1.117,style:0,scale:1,pitch:6,h:2.459,y:1.059,z:.091,floor:true,metres:0,...people[i]}
    const id=i%3,offset=top+floor(i/3)*488
    render(plate,id,p,offset)
    if(id)for(let y=offset;y<offset+PH;y++){
      const k=(y*W+id*PW)*3
      plate[k]=27;plate[k+1]=41;plate[k+2]=49
    }
  }
  writePNG(out,W,H,plate,3)
  console.log(out)
  process.exit(0)
}

const encoder=spawn(ffmpeg,['-hide_banner','-loglevel','error','-nostdin','-y',
  '-f','rawvideo','-pix_fmt','rgb24','-s',W+'x'+H,'-r',String(fps),'-i','pipe:0',
  '-an','-filter_threads','1','-threads','1','-c:v','libx264','-preset','fast','-crf','16',
  '-pix_fmt','yuv420p','-movflags','+faststart',out],{stdio:['pipe','ignore','inherit']})
const encoded=once(encoder,'close')
const start=performance.now()
const requested=proof?test:Array.from({length:total},(_,i)=>i)
for(const f of requested){
  if(!Number.isInteger(f)||f<0||f>=total)throw Error('Invalid frame '+f)
  const scene=cuts.findLastIndex(c=>c<=f)
  const local=f-cuts[scene],frame=Buffer.from(plates[scene])
  for(let side=0;side<=1;side++)render(frame,side,settings(scene,local,side))
  for(let j=top;j<top+PH;j++){
    const k=(j*W+PW-1)*3
    frame[k]=frame[k+3]=28;frame[k+1]=frame[k+4]=42;frame[k+2]=frame[k+5]=49
  }
  for(let x=0;x<W;x++){
    const chapter=cuts.findLastIndex(c=>W*c<=total*x)
    if(abs(W*cuts[chapter]/total-x)<2)continue
    const past=total*x<W*(f+1)
    for(let y=H-4;y<H;y++){
      const k=(y*W+x)*3
      frame[k]=past?213:60;frame[k+1]=past?166:79;frame[k+2]=past?101:87
    }
  }
  if(!encoder.stdin.write(frame))await once(encoder.stdin,'drain')
  if(proof)writePNG(join(work,'still-'+f+'.png'),W,H,frame,3)
  if(proof||local===lengths[scene]-1){
    console.log('section',scene+1,'frame',f+1,'elapsed',((performance.now()-start)/1000).toFixed(2)+'s')
  }
}
encoder.stdin.end()
const [status]=await encoded
if(status!==0)throw Error('Encoder failed with status '+status)
const seconds=(performance.now()-start)/1000
console.log(out,requested.length+' frames in '+seconds.toFixed(2)+'s',proof?
  '(conservative full estimate '+Math.ceil(seconds*total/test.length)+'s)':'')
