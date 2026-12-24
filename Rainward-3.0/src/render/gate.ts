import {Stonework,paint,mul,type V} from './masonry'
import {Random,TAU} from '../sim/core'

const bronze=paint(1.72,1.17,.63),rim=paint(2.04,1.61,.97)
const dark=paint(.31,.31,.3,.68),shadow=paint(.115,.135,.16,.46)
const ashlar=paint(1.15,1.14,1.09),iron=paint(.57,.61,.63),oak=paint(.76,.68,.59)
const darkOak=paint(.38,.33,.32,.81)
const light=paint(2.39,1.31,.48,2.1)

/** A timber and bronze sheaf under the ridge of each Rohan hall. */
export function relief(s:Stonework,x:number,y:number,z:number,r:number,sign=1){
 const pos=(a:number,b:number,c:number):V=>[x+a*r,y+b*r,z+sign*r*c]
 s.pole('iron',pos(0,0,-.03),pos(0,0,.087),r,bronze,20)
 s.pole('oak',pos(0,0,.083),pos(0,0,.115),r*.934,paint(.34,.65,.53),20)
 for(let j=0;j<16;j++){
   const a=j*TAU/16,dx=Math.sin(a)*.966,dy=Math.cos(a)*.966
   s.pole('iron',pos(dx,dy,.074),pos(dx,dy,.124),r*.028,rim,6,r*.017)
 }
 for(let j=-2;j<=2;j++){
   const dx=j*.392,dy=.846-.104*j*j
   const base=pos(j*.022,-.29,.135)
   s.pole('iron',pos(-j*.087,-.73+.038*j*j,.13),base,r*.052,bronze,5,r*.033)
   s.pole('iron',base,pos(dx*.78,dy*.79-.089,.14),r*.036,rim,5,r*.033)
   s.pole('iron',pos(dx*.66,dy*.59-.116,.146),pos(dx*.866,dy*.87-.038,.146),r*.033,bronze,6,r*.083)
   s.pole('iron',pos(dx*.866,dy*.87-.038,.146),pos(dx,dy,.146),r*.084,rim,6,r*.012)
 }
 s.beam('iron',pos(-.23,-.278,.175),pos(.22,-.227,.176),r*.068,r*.077,rim)
}

/** The arch intrados continues through the gatehouse. The radial infill
 * closes the gap between its keystone and the square wall above it. */
export function vault(s:Stonework,x:number,y:number,z0:number,z1:number,r:number,top:number,n=23){
 const arc=(a:number,z:number):V=>[x+Math.cos(a)*r,y+Math.sin(a)*r,z]
 for(let j=0;j<n;j++){
   const a=j*Math.PI/n,b=(j+1)*Math.PI/n
   const f=arc(a,z1),g=arc(b,z1),p=arc(a,z0),q=arc(b,z0)
   s.face('rampart',f,[f[0],top,z1],[g[0],top,z1],g,ashlar)
   s.face('rampart',p,q,[q[0],top,z0],[p[0],top,z0],ashlar)
   s.face('rampart',p,f,g,q,paint(.78,.78,.82,.73))
   // Conservative roof proxies at the curve, including the centre span.
   const h=Math.min(f[1],g[1])
   s.bound((f[0]+g[0])/2,(h+top)/2,(z0+z1)/2,f[0]-g[0],top-h,z1-z0,0)
 }
}

/** A plain wall that follows an arch from its springing up to a level top, so
 * that nothing shows through the joints of the voussoirs laid before it. */
export function archway(s:Stonework,x:number,y:number,r:number,top:number,face:number,back:number,tint=paint(),n=15){
 for(let i=0;i<n;i++){
   const at=(j:number,z:number):V=>[x+r*Math.cos(j*Math.PI/n),y+r*Math.sin(j*Math.PI/n),z]
   const a=at(i,face),b=at(i+1,face),up:V=[a[0],top,face],over:V=[b[0],top,face],low=Math.min(a[1],b[1])
   if(face>back)s.face('rampart',a,up,over,b,tint);else s.face('rampart',b,over,up,a,tint)
   s.face('rampart',at(i,back),a,b,at(i+1,back),tint)
   s.bound((a[0]+b[0])/2,(low+top)/2,(face+back)/2,a[0]-b[0],top-low,Math.abs(face-back),0)
 }
}

export function gateCrown(s:Stonework){
 vault(s,27,11.05,-2.984,3.394,4.34,16.25)
 for(const z of [-3.12,3.6]){
   const sign=Math.sign(z)
   for(const side of [-1,1]){
     const x=27+side*4.88
     for(const y of [8.12,8.51,10.71,11.015]){
       s.block(x,y,z,1.003,y===8.12?.31:.221,.898,ashlar,y*x,.042)
     }
     for(let i=0;i<4;i++){
       s.block(x,8.865+i*.489,z+.087*sign,.81,.481,.649,mul(ashlar,.97+.08*Math.sin(i*9)),i*x,.041)
     }
   }
   s.arch(27,11.05,z+.083*sign,5.41,.15,.508,paint(.84,.87,.87),27)
   for(let i=-5;i<=5;i++){
     const x=27+i*1.033
     const t=20.15
     s.box('rampart',x,t-.549,z,.39,1.28,1.013,paint(.84))
     s.box('flagstone',x,t-.123,z+sign*.21,.614,.274,1.216,ashlar)
     s.box('flagstone',x,t-.96,z,.437,.2,.871,ashlar)
   }
   s.box('flagstone',27,20.297,z+.257*sign,11.824,.412,1.054,ashlar)
   for(let i=-4;i<=4;i++){
     const x=27+i*1.27
     s.block(x,20.978,z,.797,1.053,.859,ashlar,i+76,.069)
     s.block(x,21.562,z,.884,.157,.946,mul(ashlar,1.16),i+264,.037)
   }
   relief(s,27,17.83,z+.181*sign,1.18,sign)
   for(const k of [-1,1]){
     const x=27+3.47*k,p=z+sign*.022
     s.arch(x,17.82,p,.393,.219,.39,ashlar,9)
     s.box('shale',x,17.354,p,.782,1.54,.19,shadow)
     for(const dx of [-.47,.47])s.box('flagstone',x+dx,17.15,p,.185,1.467,.36,ashlar)
     s.box('flagstone',x,16.415,p,1.34,.189,.57,ashlar)
     s.box('iron',x,17.288,p+sign*.127,.245,1.238,.056,light)
     for(const h of [17.016,17.622])s.box('iron',x,h,p+sign*.17,.446,.073,.082,iron)
     s.torch(x,17.293,p+sign*.24,1,'window')
   }
 }
 // Far enough inside for the ashlar doorway to retain its full clear width.
 vault(s,23.63,10.53,-2.53,2.58,1.135,12.43,11)
 for(const z of [-2.65,2.72]){
   const t=z+Math.sign(z)*.35
   for(let j=0;j<5;j++)for(const x of [22.35,24.9]){
     s.block(x,8.246+j*.471,z,.31,.46,.608,mul(ashlar,1.17),x+j,.021)
   }
   for(const h of [11.72,12.079])s.cylinder('iron',23.63,h,t,.178,.17,.058,9,bronze)
   for(let j=0;j<6;j++){
     const a=j*TAU/6
     s.cylinder('iron',23.63+Math.sin(a)*.141,11.72,t+Math.cos(a)*.141,.014,.014,.41,5,dark)
   }
 }
}

/** Build the moving panel as one mesh per surface. Curled straps bend around
 * the plank ends and every boss projects perpendicular to its strap. */
export function gates(s:Stonework){
 const rng=new Random(1129)
 const x=28.397,z=1.04
 s.box('oak',x,11.52,z,6.938,7.14,.69,darkOak)
 for(let i=0;i<16;i++){
   const dx=x+(i-7.5)*.433
   const tint=mul(oak,rng.range(.95,1.26))
   s.box('oak',dx,11.52,z,.419,7.147,rng.range(.759,.797),tint,0,rng.range(.89,1.24))
 }
 for(const sign of [-1,1]){
   const face=z+sign*.424
   for(const side of [-1,1]){
     const centre=x+side*1.72
     for(let j=0;j<5;j++){
       const y=8.61+j*1.457,c=j%2?iron:mul(bronze,.81)
       s.box('iron',centre,y,face,3.396,.172,.118,c)
       for(let k=0;k<8;k++){
         const dx=x+side*(k+.5)*.433
         s.pole('iron',[dx,y,face+sign*.047],[dx,y,face+sign*.103],.053,j%2?bronze:iron,7,.035)
       }
       const tip=x+.512*side
       for(const k of [-1,1])s.beam('iron',[tip+.47*side,y,face],[tip,y+.341*k,face],.092,.112,c)
     }
     for(const dx of [.092,3.197]){
       const a=x+side*dx
       s.box('iron',a,11.522,face+.064*sign,.171,7.19,.165,iron)
       for(let k=0;k<7;k++)s.box('iron',a,8.541+k*1.02,face+sign*.16,.068,.067,.063,bronze)
     }
     const handle=x+.525*side,depth=face+sign*.207
     s.box('iron',handle,10.776,face+.083*sign,.33,.499,.194,iron)
     const pos=(t:number):V=>[handle+.244*Math.sin(t),10.56+.244*Math.cos(t),depth]
     for(let i=0;i<12;i++)s.pole('iron',pos(i*TAU/12),pos((i+1)*TAU/12),.042,bronze,6)
     s.pole('iron',[handle,10.816,face],[handle,10.816,depth+sign*.097],.078,rim,8,.053)
     if(sign<0)for(const j of [0,1]){
       s.beam('oak',[x+side*.17,8.491+j*3.08,depth],[x+side*3.131,11.493+j*3.08,depth],.216,.189,oak)
     }
   }
 }
}

