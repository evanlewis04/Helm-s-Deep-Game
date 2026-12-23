// Rainward portrait studio. Uses the same original joint-local meshes and poses
// as the game, rendered orthographically with warm/cool area lights and AO.
// Developer tool only. No browser, remote service or image input is involved.
import * as art from '../../src/art/index.ts'
import {groupOf,surfaceOf,visible} from '../../src/art/dress.ts'
import {mkdirSync, writeFileSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
const P={time:0,stride:0,speed:0,action:'idle',progress:0,variant:0,aim:0,mounted:false}
const {min,max,abs,sin,cos,hypot,pow,exp,floor,sqrt,PI}=Math
const clamp=k=>min(1,max(0,k))
const sat=(x,a,b)=>{const k=clamp((x-a)/(b-a));return k*k*(3-2*k)}
const normal=([x,y,z])=>{const k=hypot(x,y,z)||1;return [x/k,y/k,z/k]}
const refs={
  warden:{yaw:-11,pitch:1,h:.756,y:1.608,variant:0,time:1,style:0},
  raider:{yaw:19,pitch:-4,h:.678,y:1.491,z:.207,variant:0,time:.91,style:0},
  pikeman:{yaw:-17,pitch:-2,h:.731,y:1.567,z:.183,time:.77,style:8},
  climber:{yaw:27,pitch:-2,h:.659,y:1.502,z:.215,time:.53,style:8},
  serin:{yaw:17,pitch:-1,h:.681,y:1.537,z:.113,time:1.1},
  kesh:{yaw:22,pitch:1,h:.682,y:1.531,x:.01,time:.975},
  tor:{yaw:14,pitch:-3,h:.697,y:1.527,x:.022,time:1.25},
  vela:{yaw:-21,pitch:-2,h:.718,y:1.535,time:.15},
  rider:{yaw:-21,pitch:-3,h:.843,y:1.627,z:.017,time:.91},
  vark:{yaw:-21,pitch:-4,h:.722,y:1.536,z:.236,time:1.12},
  runner:{yaw:19,pitch:2,h:.624,y:1.478,z:.207,time:1.27},
  rusk:{yaw:19,pitch:-3,h:.776,y:1.493,z:.195,time:.62},
  gorv:{yaw:-17,pitch:-3,h:.785,y:1.54,x:.02,z:.16,time:.9,style:0},
  goblin:{yaw:21,pitch:-3,h:.80,y:1.40,z:.215,time:.6,style:0},
  hillman:{yaw:17,pitch:-1,h:.78,y:1.53,z:.09,time:.8,style:0},
  mauler:{yaw:-19,pitch:-3,h:.80,y:1.42,z:.13,time:.9,style:0},
  bowman:{yaw:19,pitch:-3,h:.776,y:1.493,z:.195,time:.62,style:0},
  troll:{yaw:23,pitch:-3,h:.98,y:1.38,z:.16,time:.7,style:0}
}
const libraries=new WeakMap()
// Integer-lattice noise in metres, attached to the model.
function hash(n){
  n=(n^(n>>>16))|0;n=Math.imul(n,0x7feb352d);n^=n>>>15
  n=Math.imul(n,0x846ca68b);n^=n>>>16;return (n>>>0)/4294967296
}
function noise(x,y,z){
  const a=floor(x),b=floor(y),c=floor(z)
  let u=x-a,v=y-b,w=z-c
  u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w)
  const i=a+109*b+13463*c,j=i+13463
  return ((1-u)*hash(i)+u*hash(i+1))*(1-v)*(1-w)+
         ((1-u)*hash(i+109)+u*hash(i+110))*v*(1-w)+
         ((1-u)*hash(j)+u*hash(j+1))*(1-v)*w+
         ((1-u)*hash(j+109)+u*hash(j+110))*v*w
}
export function mesh(look,opt=refs[look],lib=art){
  let built=libraries.get(lib)
  if(!built){built=new Map();libraries.set(lib,built)}
  const key=look+'-'+(opt.lod??0)
  if(!built.has(key))built.set(key,lib.buildModel(look,opt.lod??0))
  const model=built.get(key)
  const m=new Float32Array(288)
  lib.pose(look,{...P,...opt},m)
  const {positions:v,normals:n,joints:j,indices:idx}=model
  const c=model.colors.slice()
  const Y=opt.yaw*PI/180,A=opt.pitch*PI/180,sy=sin(Y),cy=cos(Y),sa=sin(A),ca=cos(A)
  const pos=new Float32Array(v.length),norm=new Float32Array(v.length),k=opt.units?1:(lib.sizes?.[look]||1)
  for(let i=0;i<j.length;i++){
    const o=12*j[i],s=3*i
    if(c[i*4+3]>8){
      const panel=groupOf(c[i*4+3])
      c[i*4+3]=surfaceOf(c[i*4+3])
      if(!visible(panel,opt.style||0))continue
    }
    if(c[i*4+3]>=5&&c[i*4+3]<7)c[i*4+3]=-1 // lid travel belongs to skin, never to a light
    for(let tr=1;tr>=0;tr--){
      const src=tr?v:n,dst=tr?pos:norm,a=src[s],b=src[s+1],d=src[s+2]
      const x=(m[o]*a+m[o+1]*b+m[o+2]*d+tr*m[o+3])/k-(opt.x||0)*tr
      const y=(m[o+4]*a+m[o+5]*b+m[o+6]*d+tr*m[o+7])/k-opt.y*tr
      const z=(m[o+8]*a+m[o+9]*b+m[o+10]*d+tr*m[o+11])/k-(opt.z??.055)*tr
      dst[s]=cy*x-sy*z;dst[s+1]=ca*y-sa*(sy*x+cy*z);dst[s+2]=sa*y+ca*(sy*x+cy*z)
    }
  }
  return {pos,norm,j,c,idx,h:opt.h}
}
export function projection(mesh,w,h,scale,dir=null,cache=null){
  const {pos,norm,c,j,idx}=mesh
  const zbuf=cache?.depth?.length===w*h?cache.depth:new Float32Array(w*h)
  const g=dir?null:cache?.data?.length===w*h*8?cache.data:new Float32Array(w*h*8)
  if(cache){cache.depth=zbuf;cache.data=g}
  zbuf.fill(-1e4)
  const v=new Float32Array(pos.length)
  const [a,b,d]=normal(dir||[0,0,1])
  const [ex,ey,ez]=normal(abs(b)<.999?[d,0,-a]:[1,0,0])
  const fx=b*ez-d*ey,fy=d*ex-a*ez,fz=a*ey-b*ex
  const X=-scale*ex,Y=-scale*ey,Z=-scale*ez,F=-scale*fx,G=-scale*fy,H=-scale*fz
  for(let i=0;i<v.length;i+=3){
    const x=pos[i],y=pos[i+1],z=pos[i+2]
    v[i]=w*.5+X*x+Y*y+Z*z
    v[i+1]=h*.5+F*x+G*y+H*z
    v[i+2]=a*x+b*y+d*z
  }
  // Rasterization in the same LH winding used by the in-game art rig.
  for(let it=0;it<idx.length;it+=3){
    const ia=idx[it],ib=idx[it+1],ic=idx[it+2],i=3*ia,l=3*ib,m=3*ic
    const x=v[i],y=v[i+1],z=v[i+2],u=v[l],q=v[l+1],r=v[l+2],s=v[m],t=v[m+1],o=v[m+2]
    const D=(q-t)*(x-s)+(s-u)*(y-t)
    if(abs(D)<.00001||(!dir&&D>0))continue
    const x0=max(0,Math.ceil(min(x,u,s))),x1=min(w-1,floor(max(x,u,s)))
    const y0=max(0,Math.ceil(min(y,q,t))),y1=min(h-1,floor(max(y,q,t)))
    const p1=(q-t)/D,p2=(s-u)/D,p3=(t-y)/D,p4=(x-s)/D
    if(y0>y1||x0>x1)continue
    for(let yy=y0;yy<=y1;yy++)for(let xx=x0;xx<=x1;xx++){
      const f=p1*(xx-s)+p2*(yy-t),k=p3*(xx-s)+p4*(yy-t),h=1-f-k
      if(f<0||k<0||h<0)continue
      const depth=f*z+k*r+h*o,b=yy*w+xx
      if(depth<zbuf[b])continue
      zbuf[b]=depth
      if(!g)continue
      const ix=b*8
      for(let p=0;p<3;p++)g[ix+p]=f*norm[i+p]+k*norm[l+p]+h*norm[m+p]
      for(let p=0;p<4;p++)g[ix+p+3]=f*c[ia*4+p]+k*c[ib*4+p]+h*c[ic*4+p]
      g[ix+7]=j[ia]
    }
  }
  return {zbuf,g,w,h,X,Y,Z,F,G,H,a,b,d,scale}
}
function lightmaps(m,sz){
  const lights=[]
  function area(x,y,z,red,green,blue,size,count,spec=1){
    for(let i=0;i<count;i++){
      const a=i*2.399963,d=size*sqrt((i+.45)/count)
      const axis=normal([x+cos(a)*d,y+sin(a)*d,z-.39*sin(a*.72)*d])
      const L=projection(m,sz,sz,sz/max(1.47,m.h*1.14),axis)
      const half=normal([axis[0],axis[1],1+axis[2]])
      lights.push({...L,red:red/count,green:green/count,blue:blue/count,hx:half[0],hy:half[1],hz:half[2],spec})
    }
  }
  area(.741,.343,.571,1.85,1.036,.476,.248,7)
  area(-.778,.369,-.588,1.51,3.31,5.83,.268,7,1.22)
  area(-.905,.189,.023,.374,.711,1.052,.188,4,.86)
  area(-.56,.63,.53,.117,.266,.481,.383,4,.73)
  area(.31,.936,-.22,.52,.779,1.06,.34,4)
  area(.13,-.649,.443,.328,.168,.077,.25,3,.33)
  area(.014,.041,.99,.18,.192,.204,.29,3,.52)
  return lights
}
const taps=Array.from({length:20},(_,i)=>[cos(i*2.399963)*(i+1),sin(i*2.399963)*(i+1)])
export function shade(m,outputW,outputH,aa,mshadow){
  const w=outputW*aa,h=outputH*aa,scale=h/m.h
  const D=projection(m,w,h,scale),{zbuf,g}=D
  const lights=lightmaps(m,mshadow)
  const rgba=new Uint8Array(outputW*outputH*4)
  const offsets=taps.map(([x,y])=>Math.round(x*.00121*scale)+w*Math.round(y*.00121*scale))
  for(let py=0;py<outputH;py++)for(let px=0;px<outputW;px++){
    let R=0,G=0,B=0,count=0
    for(let yy=0;yy<aa;yy++)for(let xx=0;xx<aa;xx++){
      const x0=px*aa+xx,y0=py*aa+yy,b=y0*w+x0,z=zbuf[b]
      if(z< -1e3)continue
      const x=(w*.5-x0)/scale,y=(h*.5-y0)/scale,o=b*8
      count++
      // Crude iron sits in .9–1, as in the game shader. Hide has its own code.
      const raw=g[o+6],metal=raw>.885&&raw<1.01?clamp((raw-.9)*10):clamp(raw),joint=g[o+7]
      const face=joint===2,skin=abs(raw+1.1)<.35
      const armor=metal>.5
      const q=g[o],r=g[o+1],s=g[o+2]
      const wear=noise(x*43,y*43,z*43)-.5
      const dust=noise(x*135,y*135,z*135)-.5
      const micro=hash((x0*73856093)^(y0*19349663))-.5
      const tone=clamp(.962+wear*(armor?.109:skin?.061:.143)+dust*.094+micro*.052)
      const tex=armor?.118:skin?.027:.068
      let nx=q+tex*(dust+.325*micro),ny=r+tex*(wear-.29*dust),nz=s
      const nl=sqrt(nx*nx+ny*ny+nz*nz)||1;nx/=nl;ny/=nl;nz/=nl
      const nv=max(.025,nz),scatter=skin?.114:.032
      let occ=0
      for(let j=0;j<offsets.length;j++){
        const dz=zbuf[b+offsets[j]]-z
        if(dz>0&&dz<.068)occ+=max(0,min(1,(dz-.00057*(j+1))/.011))*(1-dz/.068)
      }
      const ao=clamp(1-.063*occ)
      const rough=clamp((armor?.315:skin?.558:.676)+(armor?.093:.079)*wear+.069*dust)
      const n=2/(rough**4)-1
      const lift=raw<-1.08&&raw>-1.45?tone*1.27:tone
      const br=pow(max(.004,g[o+3]*lift),2.21),bg=pow(max(.004,g[o+4]*lift),2.21),bb=pow(max(.004,g[o+5]*lift),2.21)
      const diffuse=1-metal*.833
      const rf=.031+br*metal,gf=.032+bg*metal,bf=.037+bb*metal
      const up=sat(ny,-.8,.94)
      let red=.077+.132*up,green=.086+.177*up,blue=.096+.235*up
      let specR=0,specG=0,specB=0
      for(let li=0;li<lights.length;li++){
        const l=lights[li]
        const nd=nx*l.a+ny*l.b+nz*l.d
        if(nd< -scatter)continue
        const qx=floor(l.w*.5+.5+l.X*x+l.Y*y+l.Z*z),qy=floor(l.h*.5+.5+l.F*x+l.G*y+l.H*z)
        const depth=l.a*x+l.b*y+l.d*z
        const dif=l.zbuf[qy*l.w+qx]-depth
        const exposed=dif>(.00158+.00181*(1-nd))?(skin?.235:.074):1
        const lam=exposed*max(0,(nd+scatter)/(1+scatter))
        red+=l.red*lam;green+=l.green*lam;blue+=l.blue*lam
        if(nd<0||exposed<.5)continue
        const nh=clamp(nx*l.hx+ny*l.hy+nz*l.hz)
        const sp=pow(nh,n)*(.393+.061*n)*l.spec*exposed*nd
        specR+=sp*l.red;specG+=sp*l.green;specB+=sp*l.blue
      }
      const refl=2*nz*ny,facing=2*nz*nx,sky=sat(refl,-.173,.43)
      const glaze=pow(1-clamp(nv),4),rim=glaze*(.15+.32*metal)
      const env=.07+.626*sky+.16*pow(max(0,refl),5)
      const stripe=armor?pow(max(0,abs(facing)),9)*(.63+.37*ny):0
      const A=ao*ao
      let lr=(br*red*diffuse+rf*(specR+.53*env+stripe*.721)+rim*.65)*A
      let lg=(bg*green*diffuse+gf*(specG+.71*env+stripe*.621)+rim*.81)*A
      let lb=(bb*blue*diffuse+bf*(specB+env+stripe*.572)+rim)*A
      if(raw>=2){lr+=br*3.5;lg+=bg*3.5;lb+=bb*3.5}
      const neck=exp(-(x*x/.0161+(y+.03)*(y+.03)/.0038))
      const exposure=(face?1.15:.913)*(.56+.44*sat(y,-.311,.049))*(1-neck*(face?.37:.53))
      const grain=micro*.027
      R+=clamp(film(lr*exposure)+grain)
      G+=clamp(film(lg*exposure)+grain)
      B+=clamp(film(lb*exposure)+grain)
    }
    if(count){
      const k=(py*outputW+px)*4
      rgba[k]=Math.round(255*R/count);rgba[k+1]=Math.round(255*G/count);rgba[k+2]=Math.round(255*B/count)
      rgba[k+3]=Math.round(255*count/(aa*aa))
    }
  }
  return rgba
}
function film(v){
  const x=max(0,v-.003)
  return pow(clamp((x*(1.82*x+.113))/(x*(1.72*x+.554)+.218)),.49)
}

function portraits(){
if(!process.argv[2]){
  throw new Error('Supply a new working directory for intermediate RGBA files.')
}
const scratch=resolve(process.argv[2])
const preview=process.argv.includes('--preview')
const size=preview?240:480,height=preview?320:640
const aa=preview?2:3,shadow=preview?768:1408
mkdirSync(scratch,{recursive:true})
const only=process.argv.find(a=>a.startsWith('--only='))?.slice(7)
if(only&&!Object.hasOwn(refs,only))throw new Error('Unknown character '+only)
for(const look of Object.keys(refs)){
  if(only&&only!==look)continue
  const start=performance.now()
  const pixels=shade(mesh(look),size,height,aa,shadow)
  writeFileSync(join(scratch,look+'.rgba'),pixels)
  console.log(look,'rendered in',((performance.now()-start)/1000).toFixed(2),'s')
}
writeFileSync(join(scratch,'gallery.json'),JSON.stringify({width:size,height,roles:only?[only]:Object.keys(refs)}))
}
if(resolve(process.argv[1]||'')===fileURLToPath(import.meta.url))portraits()
