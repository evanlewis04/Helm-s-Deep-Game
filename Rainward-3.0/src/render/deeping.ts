import {Random,TAU,type Vec} from '../sim/core'
import {LADDERS as hooks} from '../sim/field'
const LADDERS=hooks.map(x=>-x)
import {Stonework,paint,mul,type V} from './masonry'
const blackiron=paint(.43,.45,.43),worn=paint(.89,.81,.68),wood=paint(.78,.69,.59)
const joint=paint(.47,.48,.45,.69)
const ropes=paint(.86,.82,.73)
const fromRail=(x:number)=>Math.min(...LADDERS.map(q=>Math.abs(x-q)))

/** Cut stone, partially recessed gutter, ironwork and fittings at combat scale. */
export function parapet(s:Stonework,a:number,b:number,fragile:boolean,drains:Vec[]){
 const rng=new Random(911+Math.round(a*37)),w=b-a
 s.box('flagstone',(a+b)/2,7.777,-1,w,.397,8.02,joint)
 // Run staggered and variably sized paving courses. Build the ledge itself
 // from solids so the wet highlights stop at the edge of every stone.
 const tint=(z:number)=>{
   const soil=Math.max(0,1-Math.min(z+5,2.23-z)/1.3)
   const r=rng.range(.86,1.12)-soil*.12
   return paint(r*.98,r*1.025,r*1.057,1-.24*soil)
 }
 for(let j=0;j<10;j++){
   const step=.717,z=-5+step*(j+.5)
   let x=a
   while(x<b-.05){
     let size=Math.min(b-x,rng.range(.76,1.53)*(j%2===0&&x===a?.61:1))
     if(b-x-size<.39)size=b-x
     const raised=rng.range(-.006,.012)
     s.block(x+size/2,7.963+raised,z,size-rng.range(.009,.024),.091,step-rng.range(.012,.021),tint(z),rng.next()*511,.022)
     x+=size
   }
 }
 // Parapet curb, eroded merlons and their projecting drip moulding.
 s.box('rampart',(a+b)/2,8.178,2.595,w,.45,.825,joint)
 const courses=Math.ceil(w/1.29)
 for(let i=0;i<courses;i++){
   const dx=w/courses,x=a+dx*(i+.5)
   s.block(x,8.205,2.62,dx-.019,.47,.944,tint(.5),rng.next()*51,.039)
 }
 for(let x=a+.88;x<b-.2;x+=2.045){
   if(fromRail(x)<1.48||LADDERS.some(q=>q!==-22&&Math.abs(q+(q===-26?2.09:2.42)-x)<.87))continue
   const dx=Math.min(1.19,(b-x)*1.9)
   const dye=tint(.86)
   s.block(x,8.60,2.638,dx,.344,.77,mul(dye,.93),rng.next()*96,.044)
   s.block(x,8.953,2.62,dx*.978,.376,.755,dye,rng.next()*74,.067)
   s.block(x,9.186,2.62,dx+.097,.151,.921,mul(dye,1.22),rng.next()*102,.039)
 }
 // Water is directed through open slots outside the playable lanes.
 for(let x=a+.62;x<b-.28;x+=3.18){
   if(fromRail(x)<1.64)continue
   drains.push({x,y:7.947,z:3.731})
   s.box('shale',x,8.088,2.123,.287,.124,.071,paint(.16,.18,.2,.56))
   s.box('flagstone',x,7.89,3.35,.37,.098,.76,paint(.69,.75,.71))
   for(const k of [-1,1])s.box('flagstone',x+k*.193,7.969,3.35,.086,.186,.72,paint(.84,.87,.87))
   s.box('shale',x,8.012,3.046,.242,.136,.089,paint(.18,.24,.23,.6))
 }
 // Small rubble and broken arrows accumulate beside parapet joints, outside
 // the two central files. Seed this independently of combat and valley art.
 for(let i=0;i<Math.round(w*2.4);i++){
   const x=rng.range(a+.1,b-.1),z=rng.next()<.7?2.13-rng.next()**2*.82:-4.87+rng.next()**2*.53
   const r=rng.range(.023,.109)
   s.cylinder('shale',x,8.003,z,r,r*.49,r*rng.range(.34,.81),5,paint(rng.range(.56,1.05)),i)
   if(i%8===0){
     const end:V=[x+rng.range(-.22,.22),8.36+rng.next()*.33,z-.28]
     s.pole('oak',[x,8.006,z],end,.014,wood,5)
     for(const k of [-1,1]){
       s.face('shale',end,[end[0]+k*.042,end[1]-.03,end[2]],[end[0],end[1]-.13,end[2]+.07],null,paint(1.44))
     }
   }
 }
 for(const x of LADDERS){
   if(x<a||x>b)continue
   const cx=x===-26?x+2.09:x+2.42
   if(x!==-22)basket(s,cx,8.42,2.54,fragile)
   // Iron shoes over the sill, and a splintered timber chock at the hook.
   for(const side of [-1,1]){
     const xx=x+side*.64
     s.box('iron',xx,8.446,2.606,.198,.036,.922,blackiron)
     s.box('iron',xx,8.283,2.139,.19,.326,.045,worn)
     for(const dx of [-.063,.063])s.cylinder('iron',xx+dx,8.464,2.29,.017,.013,.013,6,worn)
   }
 }
}
function basket(s:Stonework,x:number,y:number,z:number,fragile:boolean){
 s.cylinder('iron',x,y,z,.193,.15,.135,9,blackiron)
 s.cylinder('oak',x,y+.07,z,.087,.056,.925,9,wood)
 for(const h of [.12,.37,.68,.81])s.cylinder('iron',x,y+h,z,.092,.09,.058,10,worn)
 s.cylinder('iron',x,y+.81,z,.094,.197,.136,9,blackiron)
 s.cylinder('iron',x,y+.94,z,.156,.193,.268,9,paint(1.12,.49,.22,1.94))
 for(let j=0;j<9;j++){
   const a=j*TAU/9,u=Math.sin(a),v=Math.cos(a)
   s.pole('iron',[x+u*.146,y+.903,z+v*.146],[x+u*.268,y+1.368,z+v*.268],.022,blackiron,5,.014)
   if(j%2===0)s.pole('oak',[x+u*.078,y+.861,z+v*.078],[x+u*.172,y+1.46,z+v*.172],.032,wood,5,.045)
 }
 s.cylinder('iron',x,y+1.19,z,.237,.245,.051,10,worn)
 s.cylinder('iron',x,y+1.242,z,.205,.15,.091,10,paint(2.18,.63,.15,3.5))
 s.torch(x,y+1.574,z,26,'torch',fragile)
}
/** Built once per lane. Section origin is the toe, +Y runs up the rail. */
export function siegeLadder(s:Stonework){
 for(const k of [-1,1]){
   const x=k*.63
   s.pole('oak',[x,0,0],[x,9.37,0],.104,paint(1.05,.93,.81),8,.084)
   s.pole('iron',[x,-.027,0],[x,.37,0],.122,blackiron,8,.116)
   for(const h of [.33,2.4,4.53,6.64,8.41,9.02]){
     s.pole('iron',[x,h,0],[x,h+.137,0],.113,blackiron,8,.111)
     s.pole('iron',[x,h+.071,.088],[x,h+.071,.126],.031,worn,7,.021)
   }
   const curve=[[8.81,.01],[9.325,0],[9.497,-.125],[9.546,-.33],[9.438,-.615],[9.207,-.839],[8.824,-1.062],[8.52,-1.079]]
   for(let j=1;j<curve.length;j++){
     const a=curve[j-1],b=curve[j]
     const p:V=[x,a[0],a[1]],q:V=[x,b[0],b[1]]
     s.pole('iron',p,q,j<5?.105:.079,j===7?worn:blackiron,7,j===7?.014:j<4?.108:.081)
   }
   s.beam('iron',[x,8.46,-.015],[x,9.108,-.706],.073,.087,blackiron)
 }
 for(let i=0;i<22;i++){
   const y=.171+i*.425
   s.pole('oak',[-.734,y,0],[.734,y,0],.058,i%3?paint(.96,.91,.89):paint(1.07,1.01,.91),7)
   for(const x of [-.63,.63]){
     if(i%2===1)continue
     for(const k of [-1,1]){
       s.beam('oak',[x-.126,y+k*.084,.073],[x+.126,y-k*.084,.084],.043,.038,ropes)
     }
   }
 }
}
