import {Random,TAU,cap,mix,smooth} from '../sim/core'
import {ridgePlan as ridge} from '../sim/field'
import {roadX,roadHalf} from '../sim/roads'
import type {Flag} from './fortress'
import type {Light} from './light'
import {clearOfEngines} from './siege'
import {Stonework,mul,paint,type V,type Dye} from './masonry'

const sin=Math.sin,cos=Math.cos
const bark=paint(.44,.38,.32),peat=paint(.63,.68,.57),iron=paint(.51,.54,.53)
const gravel=paint(.82,.83,.85),bone=paint(1.39,1.22,.92)
const X=78
const verge=(x:number,z:number)=>smooth((Math.abs(x)-44)/13)*(2.35+1.37*sin(z*.091)+.55*sin(x*.26+z*.36))
export const ground=(x:number,z:number)=>ridge(x,z)+verge(x,z)

/** Material and contour detail have independent seeds. Increasing tree
 * density cannot change a silhouette, mess with the simulation or relocate
 * a signal fire in the night camp. */
export function valley(sun:Light,flags:Flag[]){
 const s=new Stonework(sun,'Valley',true)
 floor(s)
 const low=sun.options.preset==='low',high=sun.options.preset==='high'
 const far=new Stonework(sun,'Valley',true)
 far.sector=(x,z)=>Math.floor((Math.atan2(x,z-9)/TAU+.5)*8)%8
 for(let i=0;i<4;i++)massif(far,i,low)
 far.build(false)
 // Give cliff faces and their trees local bounds for frustum culling.
 // The horizon stays one seamless mesh. The six rock batches are not
 // shadow casters, so off-camera sectors need no draws at all.
 const banksides=Array.from({length:6},()=>new Stonework(sun,'Valley',true))
 const bySide=(x:number,z:number)=>banksides[(x<0?0:3)+(z<18?0:z<71?1:2)]
 cliffs(bySide,low)
 trees(bySide,low?164:high?573:378)
 banks(s,bySide,low?630:high?2360:1510)
 for(const section of banksides)section.build(false)
 camp(s,flags)
 s.build(false)
}

/** The ford is a silt track. The lower part remains level with the
 * walkable field. Keep the fine scale variation in the material. */
function floor(s:Stonework){
 s.box('flagstone',-14,-.324,-20,71,.648,34,paint(.9,.91,.93))
 s.box('earth',0,-1.05,-56,195,2,39)
 s.grid('earth',X*2,166,(i,j)=>{
   const x=i-X,z=j-37
   const y=ground(x,z)-.02
   const track=mix(-roadX(z),19-4*sin(z*.068),smooth((z-37)/25))
   const road=1-smooth((Math.abs(x-track)-4)/6)
   const scrub=smooth((z-37)*.041)*(1-.72*road)
   const wet=cap(.49+.25*cos(x*.38+z*.151)+.18*cos(z*.51-x*.068)+.11*sin(x*.815-z*.453))
   const loam=.53+.26*sin(x*.228+z*.154)+.14*sin(x*.614-z*.37)+.087*cos(z*1.14+x*.037)
   const g=(.837+.336*wet)*(1+scrub*(loam-.56)*.415)
   const color=paint(g*(1-.13*scrub),g*(.976+.096*scrub),g*(1.006-.248*scrub),.8+.2*wet)
   return {p:[x,y,z],color,uv:[x/8.2,z/8.2]}
 })
}

/** Four independent slopes form a long glacial basin. Each ridge has
 * coherent spurs, hanging valleys and chipped crest strata. A low pass at
 * the far end leaves the reinforcement line against the dawn sky. */
function massif(s:Stonework,band:number,low:boolean){
 const N=(low?[226,194,163,133]:[448,368,298,246])[band]
 const M=(low?[16,12,9,8]:[32,23,16,13])[band]
 const phase=band*2.417
 s.grid('shale',N,M,(i,j)=>{
   const a=i/N*TAU,sn=sin(a),cs=cos(a)
   const h=j/M,t=smooth(Math.min(h*1.143,1))
   const channel=cs<0?1:smooth((Math.abs(sn)-.057)/.427)
   const rx=57+band*43,rz=(cs>0?127:76)+band*47
   const distance=1/Math.pow(Math.pow(Math.abs(sn)/rx,5)+Math.pow(Math.abs(cs)/rz,5),.2)
   const notch=cos(a*8+phase)*.51+.32*sin(a*17+phase)+.21*cos(a*30-phase)+.136*sin(a*52+phase)+.067*cos(a*107+phase)
   const skyline=(39+band*21+16*notch+6*cos(4*a-phase)+7*sin(9*a+phase))*(.22+.78*channel)
   const bent=a+.024*sin(5*a+phase+2.3*h)+.033*(h-.43)*sin(7*a-phase)
   const rib=sin(27*bent+phase)*4.7+sin(47*bent-phase)*3.18+sin(98*bent+h*1.34)*1.64
   const vein=sin(139*a-phase+17*h+2.3*sin(9*a+2.29*h))*.76+.48*sin(207*a+h*33)
   const shelf=sin(h*22+2.5*cos(a*6+phase)+phase)
   const r=distance+(.33+.67*t)*rib+vein+1.7*shelf+Math.pow(h,1.19)*(33+12*band)
   // Fold back after the ridge so the top edge never reads as a cut sheet.
   const y=-8+(skyline+8)*t+1.3*vein+1.18*sin(a*12+h*12)-smooth((h-.875)*8)*14
   const x=sn*r,z=cs*r+9
   const shade=.72+.12*vein+.07*shelf-.041*band+.08*notch
   const scree=smooth((h-.04)/.33)
   const snow=smooth((y-56+9*vein+8*shelf)/21)*(.71+.29*h)
   const color=paint(mix(shade*(.79+.13*scree),1.34,snow),
     mix(shade*(.96+.016*scree),1.46,snow),mix(shade*(.88+.204*scree),1.47,snow),.77+.21*scree)
   return {p:[x,y,z],color,uv:[(i/N)*(45+band*26)+t*.36,(-y+r*.147)/13.7]}
 },true)
}

function crag(s:Stonework,x:number,y:number,z:number,w:number,d:number,h:number,phase:number,tint:Dye){
 const n=h>11?13:8,lean=sin(phase*16)*.32
 const slices=h>11?[0,.26,.48,.577,.76,.932,1]:[0,.661,1]
 const p=(j:number,k:number):V=>{
   const a=j/n*TAU+phase
   const t=slices[k],f=a+.074*sin(t*7.23+2.1*phase)
   const chip=1+.149*sin(4*a+phase*2)+.124*cos(3*a+2*phase)+.092*sin(8.4*t+5*a+phase)
   const ty=t*(.864+.087*cos(a+phase)+.112*cos(2*a)+.058*sin(5*a+phase))
   const r=chip*(1.09-.264*t-.265*t**4+.046*cos(k*2.6+phase))
   return [x+w*(r*sin(f)+lean*t),y+h*ty,z+d*(cos(f)*r+.106*t)]
 }
 for(let j=0;j<n;j++){
   const mark=mul(tint,.976+.094*sin(j*21.836+phase))
   const last=slices.length-1
   for(let k=0;k<last;k++){
     const c=mul(mark,.858+.125*slices[k]+.073*sin(phase+2.4*k))
     s.face('shale',p(j,k),p(j+1,k),p(j+1,k+1),p(j,k+1),c,.77)
   }
   s.face('shale',p(j,last),p(j+1,last),[x+lean*w,y+h,z+d*.106],null,mul(mark,1.07),.81)
 }
}

type Sector=(x:number,z:number)=>Stonework
function cliffs(sector:Sector,low:boolean){
 const rng=new Random(0x5837)
 for(const sign of [-1,1]){
   const a=sign===1?.1:2.31
   const groups=low?24:37
   for(let i=0;i<groups;i++){
     const z=-38+i/groups*174+rng.range(-1.14,1.14)
     const c=cos(z*.059+a)*.5+.5
     const r=7+rng.next()*6
     const cx=sign*(54+r+c*3.8)
     const h=13+18*c+rng.range(-6,11)
     const s=sector(cx,z),tint=paint(.671,.758,.856)
     crag(s,cx,ridge(cx,z)-7,z,r,r*.95,h,rng.next()*TAU,mul(tint,rng.range(.88,1.03)))
     for(let k=0;k<(low?2:4);k++){
       const w=rng.range(.82,4.53)
       const x=sign*(48.5+w*1.22+rng.next()*4.3)
       const vz=z+rng.range(-4.3,4.3)
       if(!clearOfEngines(-x,vz,3.2+w))continue
       crag(s,x,ridge(x,vz)-w*.48,vz,w,w*.86,w*rng.range(1.3,3.81),rng.next()*TAU,mul(tint,rng.range(.69,.91)))
     }
   }
 }
}


function pine(s:Stonework,x:number,y:number,z:number,h:number,phase:number,foliage:Dye){
 const lean=.043*h*sin(phase),leanZ=.028*h*cos(phase)
 const point=(t:number,azimuth:number,r:number):V=>[x+lean*t+sin(azimuth)*r,y+t*h,z+leanZ*t+cos(azimuth)*r]
 s.pole('oak',[x,y,z],point(.923,0,0),.018*h,bark,5,.007*h)
 // Broken whorls rather than a solid cone. Each drooping branch has
 // its own dark underside, an off-axis tip and a high-lit central ridge.
 const levels=h<5?6:9
 const skirt=.063+.08*(sin(phase*8)+1)
 for(let i=0;i<levels;i++){
   const t=i/levels,H=1-t
   const base=skirt+(.925-skirt)*t
   const root=point(Math.min(1,base+.126+.062*t),0,0)
   const extent=h*(.027+.17*H)*(.921+.147*cos(phase*2))*(1+.173*sin(3.117*i+phase))
   const count=i===levels-1?4:5+(i%3)
   const a0=phase+2.138*i
   for(let j=0;j<count;j++){
     const a=a0+j*TAU/count
     const splay=extent*(.885+.19*cos(5.8*a)+.093*sin(13.1*a))
     const fall=base+.043*cos(j*11.7+phase+2.44*i)
     const center=point(fall+.059,a,splay*.763)
     const edge=point(fall-.016,a+.517,splay*.647)
     const tip=point(fall-.012+.031*sin(phase*3+a),a+.042,splay*1.14)
     const next=point(fall+.012,a-.532,splay*.694)
     const c=mul(foliage,.74+.25*t+.097*sin(3*j-.671*i))
     s.face('shale',root,edge,tip,center,c,.44)
     s.face('shale',root,center,tip,next,mul(c,.84),.431)
     if(h>6&&j%2===0){
       const side=point(fall-.081,a+.31,splay*.91)
       s.face('shale',edge,side,center,null,mul(c,.83),.371)
       const barb=point(fall-.066,a-.265,splay*.873)
       s.face('shale',center,barb,next,null,mul(c,.91),.29)
     }
   }
 }
}

function trees(sector:Sector,count:number){
 const rng=new Random(1976)
 for(let i=0;i<count;i++){
   const k=i%2===0?1:-1
   let z=rng.range(-44,119),x=k*(45.4+rng.next()**1.6*10.6)
   if(i%8===0){
     x=k*rng.range(15,46)
     z=rng.range(99.8,115)
   }
   if(Math.abs(x)<49&&z<4)continue
   const crowded=.51+.26*cos(z*.189+k)+.25*sin(z*.54)
   const h=rng.range(4.6,12.2)*(.57+.78*crowded)
   if(Math.abs(x)<35&&k===1||!clearOfEngines(-x,z))continue
   const y=ground(x,z)-.54
   // .083 identifies pine needles in the shale batch. They share the
   // distant terrain draw but do not inherit wet slate highlights.
   pine(sector(x,z),x,y,z,h,rng.range(-2.87,2.91),mul(paint(.449,.627,.469,.083),rng.range(.741,1.29)))
 }
}

function tussock(s:Stonework,x:number,y:number,z:number,scale:number,rng:Random){
 const tint=mul(peat,rng.range(.705,1.164)),n=4+rng.int(6)
 for(let k=0;k<n;k++){
   const a=k*2.399+rng.next()*.732,dx=sin(a),dz=cos(a)
   const h=rng.range(.112,.405)*scale,w=(.015+rng.next()*.026)*scale
   const u=x+dx*.105*scale,v=z+dz*.105*scale
   const tip:V=[u+dx*h*.47-h*.48,y+h,v+dz*h*.37]
   s.face('shale',[u+dz*w,y-.057,v-dx*w],[u-dz*w,y-.057,v+dx*w],tip,null,mul(tint,k%2===0?1:.848),.141)
 }
}

function banks(s:Stonework,sector:Sector,count:number){
 const rng=new Random(5226)
 // Clumps of flattened grass stop at the ford channel and the main road.
 for(let i=0;i<count;i++){
   const x=rng.range(-52,51),z=rng.range(4.3,102)
   if(z<39&&Math.abs(x+roadX(z))<roadHalf(z)+1.3)continue
   if(Math.abs(x+13-3*sin((z-3)*.102))<2.24&&z<54)continue
   const fringe=smooth((Math.abs(x)-28)/16)+smooth((z-47)/14)*.493
   const road=Math.abs(x-mix(-roadX(z),19-4*sin(z*.068),smooth((z-37)/25)))
   const cover=fringe+.26*cos(x*.523+z*.19)+.25*sin(x*.21-z*.72)
   const y=ridge(x,z)
   if(cover>.277&&road>4.1){
     const q=rng.range(.326,.76)*(.641+Math.min(1,fringe))
     const tufts=4+Math.floor(4*smooth(cover-.25))
     for(let j=0;j<tufts;j++){
       const a=x+rng.range(-.56,.76),v=z+rng.range(-.526,.554)
       tussock(sector(a,v),a,ridge(a,v),v,q,rng)
     }
   }
   if(cover>.553||i%2===0){
     const scale=(Math.abs(x)>43?2.45:1)*rng.range(.058,.294)
     const s=sector(x,z)
     s.cylinder('shale',x,y-scale*.55,z,scale,scale*.67,scale*.862,5,mul(gravel,rng.range(.69,1.1)),i)
     const dx=x+.836*scale,dz=z+scale
     s.cylinder('shale',dx,ridge(dx,dz)-scale*.34,dz,scale*.61,scale*.26,scale*.543,4,mul(gravel,.82),-i)
   }
 }
 // Discarded arms and broken arrows lie on the level ground close to
 // the wall. Keep tall tips away from standable silhouettes.
 for(let i=0;i<94;i++){
   const x=rng.range(-45,41),z=rng.range(4.71,49.19)
   if(z<40&&Math.abs(x+roadX(z))<roadHalf(z)+1.8)continue
   const a=rng.next()*6.28,dx=sin(a),dz=cos(a)
   if(i%6===0){
     s.cylinder('iron',x,-.026,z,.406,.352,.078,11,iron,a)
     s.cylinder('oak',x,.051,z,.335,.304,.029,11,paint(.72,.78,.68),a)
     s.cylinder('iron',x,.081,z,.124,.079,.068,9,iron,a)
   }else if(i%4===0){
     const p=(t:number):V=>[x+dx*t,.021+.01*t,z+dz*t]
     s.pole('oak',p(0),p(1.38),.033,bark,6)
     for(const n of [.17,.25,1.24])s.pole('iron',p(n),p(n+.058),.038,iron,6)
     s.pole('iron',p(1.38),p(1.667),.086,iron,5,.001)
   }else{
     const finish:V=[x+.517*dx,rng.range(.115,.431),z+.517*dz]
     s.pole('oak',[x,-.045,z],finish,.012,paint(.92,.85,.716),4)
     s.face('shale',finish,[finish[0]-.098*dx,finish[1]-.067,finish[2]-.09*dz],[finish[0]-.052*dx,finish[1]+.027,finish[2]-.046*dz],null,bone)
   }
 }
}

/** Pitched hides on two poles, with a dropped flap, lit doorway and guy
 * ropes. All tents lie outside the rideable ground, including their pegs. */
function camp(s:Stonework,flags:Flag[]){
 const rng=new Random(1113)
 const fire=paint(2.34,1.11,.51,2.49),hide=paint(.697,.538,.373,.137)
 for(let i=0;i<38;i++){
   const k=i%2?1:-1
   const z=i<26?22+Math.floor(i/2)*6.396+rng.range(-1.2,1.2):103+Math.floor((i-26)/6)*6
   const x=i<26?k*(k===1?47.56:51.62):k*(33+i%6*3.57)
   if(!clearOfEngines(-x,z,5))continue
   const y=ground(x,z)+.1
   const a=-k*1.31+rng.range(-.29,.25),u=sin(a),v=cos(a)
   const w=rng.range(1.46,2.01),h=rng.range(2.69,3.46)
   const pos=(dx:number,dy:number,dz:number):V=>{
     const px=x+dx*v+dz*u,pz=z+dz*v-dx*u
     return [px,mix(ground(px,pz),y,cap(dy/h))+dy,pz]
   }
   const tint=mul(hide,rng.range(.684,1.13))
   for(const side of [-1,1]){
     s.pole('oak',pos(0,-.28,side*2.11),pos(0,h+.318,side*2.11),.055,bark,6)
     s.face('shale',pos(w*side,-.39,-2.17),pos(w*side,-.39,2.17),pos(w*side*.893,.77,2.17),pos(w*side*.893,.77,-2.17),mul(tint,.68))
     for(let j=0;j<3;j++){
       const v=j*1.55-2.325
       // Sag between poles, raise the stitched edges, lap the canvas
       // over the timber sill. No reflected sky on the underside.
       const roof=(q:number,t:number)=>{
         const f=(v+q*1.55)/2.325
         const dip=(1-f*f)*(.126+.057*t)+.036*sin(q*Math.PI)
         return pos(w*side*(.952*t-.083*sin(t*Math.PI)),mix(h,.725,t)-dip,v+q*1.55)
       }
       for(let q=0;q<2;q++)for(let t=0;t<2;t++){
         const p=q/2,r=t/2
         s.face('shale',roof(p,r),roof(p,r+.5),roof(p+.5,r+.5),roof(p+.5,r),
           mul(tint,1-.086*(j%2)-.055*t+.033*q),.314)
       }
       if(j)s.pole('oak',roof(0,.013),roof(0,.999),.014,bark,4)
       if(j!==1)s.pole('oak',pos(w*side*.87,.77,v),pos(w*side*1.397,-.06,v),.023,bone,4)
     }
     s.face('shale',pos(w*side,-.38,2.19),pos(side*.56,-.37,2.282),pos(0,h,2.181),null,tint)
   }
   s.face('iron',pos(.71,-.044,2.031),pos(-.71,-.044,2.031),pos(0,h,2.031),null,i%4===0?iron:fire)
   s.pole('oak',pos(0,h,-2.53),pos(0,h,2.53),.073,bark,6)
   const cx=x+u*2.793,cz=z+v*2.793,base=ground(cx,cz)
   if(i%4!==0)s.torch(x+u*2.13,y+1.07,z+v*2.13,1,'ember')
   if(i%3===0){
     s.cylinder('oak',cx,base-.3,cz,.082,.042,5.86,7,paint(.57))
     s.cylinder('iron',cx,base+5.514,cz,.101,.01,.57,6,iron)
     flags.push({x:cx,y:base+5.417,z:cz,w:1.364,h:2.966,attack:true,turn:i})
   }
 }
}
