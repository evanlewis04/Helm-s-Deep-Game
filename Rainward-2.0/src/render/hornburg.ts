import {Random,TAU,cap} from '../sim/core'
import {Stonework,mul,paint,type V,type Dye} from './masonry'
import {relief} from './gate'
import type {Flag} from './fortress'
const {sin,cos}=Math
const ash=paint(1.13,1.118,1.087),rim=paint(1.279,1.264,1.193)
const band=paint(.71,.764,.827),iron=paint(.591,.62,.64),shade=paint(.207,.219,.232,.67)
const slate=paint(.406,.55,.618),wood=paint(.864,.731,.649),dark=paint(.522,.493,.462)
const gold=paint(1.63,1.178,.693),flame=paint(2.49,1.438,.532,1.71)
const oak=paint(.87,.793,.654)

/** A narrow, hooded opening. The outer stone frame stands proud of
 * the shutter, and the recessed warm light is divided by an iron grille. */
function windowBay(s:Stonework,x:number,y:number,z:number,a:number,w:number,h:number,lit:boolean,detail=true){
 const sn=sin(a),cs=cos(a)
 const at=(u:number,v:number,d:number):V=>[x+cs*u+sn*d,y+v,z-sn*u+cs*d]
 s.box('shale',x,y,z,w,h,.24,shade,a)
 for(const k of [-1,1]){
   s.box('flagstone',...at(k*w*.56,0,.093),w*.258,h+.1,.316,band,a)
   if(detail)s.box('flagstone',...at(k*w*.585,h*.497,.212),w*.362,.231,.462,ash,a)
 }
 s.box('flagstone',...at(0,-h*.514,.18),w*1.844,.149,.557,ash,a)
 s.box('flagstone',...at(0,h*.546,.119),w*1.716,.196,.46,ash,a)
 if(lit){
   s.box('iron',...at(0,-h*.021,.152),w*.327,h*.804,.061,flame,a)
   const pos=at(0,0,.232)
   s.light.torch(pos[0],pos[1],pos[2],1,'window')
 }else{
   s.box('oak',...at(-w*.221,0,.138),w*.311,h*.934,.062,dark,a)
 }
 if(detail)for(const v of [-.241,.134])s.box('iron',...at(0,h*v,.211),w*.914,.068,.071,iron,a)
}

export function turret(s:Stonework,x:number,z:number,r:number,h:number,spires:boolean,base:number,flags:Flag[]){
 const n=r<4?20:24
 const stone=mixStone(x,z)
 const circle=(y:number,rad:number,ht:number,tint=ash,delta=.026)=>s.cylinder('flagstone',x,y+base,z,rad,rad+delta,ht,n,tint)
 s.cylinder('rampart',x,base-1,z,r*1.16,r,h+1,n,stone)
 // A battered lower plinth and two drip courses.
 s.cylinder('rampart',x,base-.39,z,r*1.19,r*1.151,1.8,n,mul(stone,.8))
 circle(1.36,r*1.172,.224,band,-.049)
 const waist=h*.392
 circle(waist-.23,r*1.134,.161,band)
 circle(waist,r*1.147,.191,ash,-.089)
 circle(h-1.98,r*1.08,.25);circle(h-1.71,r*1.102,1.39,band);circle(h-.34,r*1.152,.151)
 circle(h-.171,r*1.181,.297,rim)
 const count=n/2
 for(let j=0;j<count;j++){
   const a=(j+.25)*TAU/count,sn=sin(a),cs=cos(a)
   const pos=(radius:number,y:number):V=>[x+sn*r*radius,base+y,z+cs*r*radius]
   const w=r*6.16/count
   const v=pos(1.077,h+.677)
   s.box('rampart',...v,w*.662,1.196,.794,stone,a)
   s.box('flagstone',...pos(1.078,h+1.305),w*.72,.167,.932,ash,a)
   s.box('flagstone',...pos(1.102,h-1.081),w*.29,1.327,.53,ash,a)
   s.box('flagstone',...pos(1.057,h-2.003),w*.215,.726,.602,band,a)
   if(j%2===0){
     const ht=h-5.311
     const k=1.014+.16*(h-ht)/(h+1)
     windowBay(s,...pos(k,ht),a,.476,1.986,((j+Math.abs(Math.floor(x)))%3)!==0)
     if(h>24&&base<8)windowBay(s,...pos(1.083,h*.558),a,.394,1.531,j%4===0,false)
   }
 }
 if(spires){
   // An octagonal lookout drum and an overhung layered slate cap. Roof
   // heights alternate so the valley skyline has a distinct hierarchy.
   const drum=h+(r>5.1?4.52:2.85)
   const pitch=r*(h>=35?1.39:r<4?1.656:1.134)
   s.cylinder('rampart',x,base+h,z,r*.674,r*.658,drum-h,12,mul(stone,1.04))
   for(let j=0;j<6;j++){
     const a=j*TAU/6
     const dx=sin(a)*r*.663,dz=cos(a)*r*.663
     s.box('shale',x+dx,base+drum-1.114,z+dz,.721,1.732,.122,shade,a)
     if(j===2||j===5)s.box('iron',x+dx*1.04,base+drum-1.114,z+dz*1.04,.18,1.126,.102,flame,a)
   }
   for(let j=0;j<4;j++){
     const u=j/4
     const y=base+drum+u*pitch
     const r0=r*(.878-u*.798),r1=r0-r*.224
     s.cylinder('shale',x,y,z,r0,r1,pitch*.262,12,mul(slate,1+.057*j))
     if(!j)s.cylinder('oak',x,y-.184,z,r0+.028,r0,.211,12,wood)
     else if(j===3)s.cylinder('iron',x,y-.077,z,r0+.03,r0,.142,12,gold)
   }
   for(let j=0;j<8;j++){
     const a=j*TAU/8
     s.pole('iron',[x+r*.879*sin(a),base+drum,z+r*.879*cos(a)],
       [x+r*.048*sin(a),base+drum+pitch,z+r*.048*cos(a)],.043,iron,5,.027)
   }
   const tip=base+drum+pitch
   s.cylinder('iron',x,tip-.12,z,.261,.069,.82,8,gold)
   s.cylinder('oak',x,tip+.61,z,.067,.046,4.65,7,dark)
   s.cylinder('iron',x,tip+5.17,z,.115,.003,.54,7,gold)
   flags.push({x,y:tip+5.034,z,w:r*.699,h:Math.min(4.24,r*.94),attack:false,turn:x})
 }else{
   s.cylinder('oak',x,base+h,z,.097,.071,6,7,wood)
   flags.push({x,y:base+h+5.81,z,w:2.138,h:3.02,attack:false,turn:z})
 }
}
function mixStone(x:number,z:number){
 const v=sin(x*19.37+z*21.75)*.062
 return paint(.955+v,.946+v,.953+v)
}


/** Circular wards continue up into the rock behind the stone hall.
 * These walls are above the traversable court and outside the shadow volume. */
function tier(s:Stonework,x:number,z:number,r:number,foot:number,top:number,lightEvery:number){
 const n=2*Math.ceil(r*1.67)
 for(let i=0;i<n;i++){
   const a=i*TAU/n,sn=sin(a),cs=cos(a)
   const w=2*r*Math.tan(Math.PI/n)
   const loc=(dr:number,y:number):V=>[x+(r+dr)*sn,y,z+(r+dr)*cs]
   const shade=i%3===0?.931:1
   s.box('rampart',...loc(0,(foot+top)/2),w+.166,top-foot,3.394,paint(shade),a)
   s.box('flagstone',...loc(1.528,top-1.74),w+.423,.204,.714,band,a)
   s.box('flagstone',...loc(1.604,top-.151),w+.548,.34,1.041,rim,a)
   s.box('rampart',...loc(1.573,top+.687),w*.731,1.37,.938,ash,a)
   if(cs<-.51)continue
   if(i%2===1){
     s.box('rampart',...loc(1.731,top-3.334),w*.397,6.151,.949,band,a)
     s.box('flagstone',...loc(1.956,top-2.77),w*.526,.271,.838,rim,a)
     s.beam('flagstone',loc(1.624,top-7.22),loc(2.016,top-6.141),w*.37,.552,ash)
   }else windowBay(s,...loc(1.74,top-4.293),a,.544,1.716,i%lightEvery!==0,false)
 }
}

/** Herringbone timbers, a pitched hall and a crest frame the horn court. */
export function highHouse(s:Stonework,flags:Flag[]){
 const distant=new Stonework(s.light,'Upper Hornburg')
 tier(distant,26.6,-62,21.51,5.23,28.652,6)
 tier(distant,26.6,-62,15.61,26.26,38.05,4)
 tier(distant,26.6,-62,11.33,37.027,45.55,6)
 turret(distant,31.6,-65,6.42,29.8,true,37.84,flags)
 turret(distant,11.6,-58,4.16,19.36,false,24.81,flags)
 turret(distant,48.2,-49.9,5.76,29.85,false,13.951,flags)
 // The shield wall's base descends into the escarpment, never open sky.
 distant.cylinder('shale',27,0,-65,31,24,21,25,band)
 distant.build(false)
 s.box('rampart',29,14.76,-42,23,23,11)
 s.box('flagstone',29,25.81,-42,24,.68,11.63,ash)
 s.box('flagstone',29,17.953,-42,24,.354,11.744,band)
 s.arch(28,13,-36.39,3.3,.85,1.15,rim,19)
 s.arch(28,13,-36.49,4.227,.179,.984,band,21)
 s.box('oak',28,11.23,-36.417,6.65,6.86,.88,dark)
 for(let j=0;j<16;j++){
   const dx=(j-7.5)*.411
   const h=5+Math.sqrt(3.274**2-dx*dx)
   s.box('oak',28+dx,8+h*.5,-35.976,.393,h,.141,mul(wood,.91+.113*cos(j*13)))
 }
 relief(s,28,14.541,-35.83,1.204)
 for(const side of [-1,1]){
   for(let j=0;j<3;j++){
     const x=28+side*1.691,y=8.633+j*1.916
     s.box('iron',x,y,-35.811,3.16,.152,.133,iron)
     for(let i=0;i<4;i++)s.pole('iron',[x+i*.743-1.119,y,-35.746],[x+i*.743-1.119,y,-35.651],.072,gold,6,.039)
   }
   s.beam('oak',[28+side*.15,9,-35.717],[28+side*3.19,12.246,-35.717],.151,.132,dark)
   const x=28+side*4.017
   s.box('flagstone',x,10.459,-36.1,1.01,5.394,1.17,rim)
   for(const h of [8.28,8.75,12.69,13.047])s.block(x,h,-36.107,1.32,.264,1.226,ash,h*x,.036)
   s.box('rampart',x+side*1.47,17,-36.36,1.19,17.1,1.52,band)
   for(const y of [11.11,18.629,24.085]){
     s.box('flagstone',x+side*1.47,y,-36.117,1.369,.37,1.379,rim)
   }
   flags.push({x:x+side*1.647+1.02,y:23.33,z:-35.268,w:2.118,h:4.267,attack:false,turn:0,yaw:Math.PI})
   s.beam('oak',[x+side*1.647,23.366,-36.332],[x+side*1.647,23.366,-35.061],.11,.118,wood)
 }
 // A lit gallery has actual grilles instead of a strip of emissive paint.
 for(let j=-2;j<=2;j++){
   const x=28+j*1.863
   s.arch(x,22.731,-36.314,.595,.275,.616,ash,9)
   windowBay(s,x,21.13,-36.32,0,1.094,3.089,j!==-1)
   for(const dx of [-.267,.267])s.box('iron',x+dx,21.106,-36.094,.044,3.144,.069,iron)
 }
 for(const x of [18,38])s.box('rampart',x,23.02,-41,3.9,6,10)
 const e=-35.231
 // Green slate slopes and proud bargeboards with forked heads.
 for(const side of [-1,1]){
   for(let i=0;i<6;i++){
     const point=(k:number,z:number):V=>[28+side*1.59*k,33.2-k*1.23,z]
     s.face('shale',point(i,e),point(i,e-13),point(i+1,e-13),point(i+1,e),mul(slate,.942+.09*(i%2)))
     s.beam('oak',point(i+1,e),point(i+1,e-13),.153,.127,dark)
   }
   s.face('oak',[28,33.2,-35.856],[28,25.91,-35.856],[28+side*9.48,25.91,-35.856],null,wood)
   s.beam('oak',[28+side*9.79,25.54,e],[28-side*1.19,34.113,e],.393,.338,wood)
   s.beam('iron',[28+side*9.79,25.68,e+.125],[28-side*1.19,34.29,e+.125],.169,.186,gold)
   for(let i=0;i<6;i++){
     const x=28+side*(.49+i*1.39)
     s.box('oak',x,29.093-.548*i,-35.594,.227,6.709-i*1.064,.346,dark)
   }
 }
 s.beam('iron',[28,33.362,e],[28,33.362,e-13.37],.426,.42,gold)
 relief(s,28,28.421,-35.38,1.947)
}

export function arcade(s:Stonework,x:number){
 const size=1.714,z=-36.344,y=4.35
 s.box('shale',x,2.16,z-.035,3.412,4.34,.136,shade)
 const closed=x%3!==0
 for(let j=0;j<16;j++){
   const dx=(j-7.5)*.212
   const ht=y+Math.sqrt(size*size-dx*dx)
   s.box(closed?'oak':'shale',x+dx,ht*.5,z,.207,ht,.127,closed?mul(dark,.89+sin(j*3.83)*.13):shade)
 }
 if(closed)for(const h of [.71,3.49]){
   s.box('iron',x,h,z+.102,3.288,.144,.144,iron)
   for(const side of [-1,1])s.box('iron',x+side*1.41,h,z+.18,.16,.184,.069,gold)
 }
 if(!closed)for(let j=-3;j<=3;j++){
   const dx=j*.454
   const ht=y+Math.sqrt(size*size-dx*dx)
   s.box('iron',x+dx,ht*.5,z+.113,.082,ht,.129,band)
 }
 s.arch(x,y,z,size,.464,.781,rim,13)
 for(const side of [-1,1]){
   const xx=x+side*1.938
   s.box('flagstone',xx,2.142,z,.498,4.478,.871,ash)
   for(const h of [.321,.722,4.217])s.box('flagstone',xx,h,z+.113,.671,.237,1.07,band)
 }
 // A continuous timber fighting walk, little light behind shutters.
 s.box('oak',x,8.166,-35.847,5.006,.301,2.497,wood)
 s.box('oak',x,8.911,-34.741,5.006,1.371,.197,dark)
 s.box('iron',x,9.636,-34.736,5.006,.089,.265,iron)
 for(const k of [-1,1]){
   const xx=x+k*1.49
   s.beam('oak',[xx,6.459,-36.528],[xx,8.017,-34.78],.207,.229,wood)
   s.box('oak',xx,9.44,-34.722,.213,3.817,.213,oak)
   s.box('iron',xx,9.101,-34.708,.25,.193,.246,iron)
   s.beam('oak',[xx,10.538,-34.721],[xx+k*.683,11.247,-34.721],.179,.141,wood)
 }
 s.box('shale',x,10.266,-36.411,3.8,2.945,.312,shade)
 for(let j=0;j<5;j++){
   const closed=(j+Math.abs(x))%4!==0
   s.box(closed?'oak':'iron',x+(j-2)*.677,10.344,-36.217,.638,2.19,.108,closed?wood:mul(flame,.76))
 }
 s.beam('oak',[x-2.501,11.152,-34.652],[x+2.501,11.152,-34.652],.318,.223,oak)
 s.face('shale',[x-2.506,11.23,-34.25],[x+2.506,11.23,-34.25],[x+2.506,12.737,-36.938],[x-2.506,12.737,-36.938],slate)
 s.box('flagstone',x,13.098,-37.994,5.007,.391,3.496,ash)
 for(const k of [-1,1])s.box('rampart',x+k*1.179,13.774,-36.821,1.14,1.11,.79,ash)
}

export function stairTread(s:Stonework,x:number,y:number,z:number,w:number,alongX:boolean,step:number){
 const rng=new Random(175+Math.floor((x+z)*31))
 const depth=alongX?.494:.489
 const count=alongX?6:5
 const a=w/count
 for(let i=0;i<count;i++){
   const k=a*(i+.5)-w*.5
   const c=mul(ash,rng.range(.84,1.041)*(i===count-1||i===0?.811:1))
   s.block(x+(alongX?0:k),y-.038,z+(alongX?k:0),alongX?depth:a-.014,.097,alongX?a-.014:depth,c,119*step+i,.024)
 }
 // Three worn brass studs at each break of flight.
 if(step%8===7)for(const k of [-1,0,1]){
   s.cylinder('iron',x+(alongX?0:k*.194),y+.012,z+(alongX?k*.194:0),.038,.037,.008,7,gold)
 }
}

/** Continuous recessed spans, projecting ribs and split coping slabs.
 * The road's playable slope is untouched. */
export function causeway(s:Stonework){
 const rng=new Random(536)
 const y=(z:number)=>8*cap((37-z)/32)
 for(const k of [-1,1]){
   const x=27+5.203*k
   for(let i=0;i<24;i++){
     const z=5+i*32/24,a=z+.012,b=z+32/24-.012
     s.beam('flagstone',[x,y(a)+.771,a],[x,y(b)+.771,b],.667,.266,mul(ash,rng.range(.827,1.139)))
     s.beam('flagstone',[x,y(a)+.461,a],[x,y(b)+.461,b],.546,.316,band)
   }
   for(const z of [7.84,13.11,18.372,23.632]){
     const xx=x+.254*k,h=y(z)-2.267,r=2.037
     if(h<=.229)continue
     s.box('shale',xx,h*.5,z,.084,h,2*r,shade)
     const p=(t:number,d:number,dx=0):V=>[xx+(dx+.033)*k,h+d*sin(t),z+d*cos(t)]
     for(let i=0;i<13;i++){
       const a=i*Math.PI/13,b=(i+1)*Math.PI/13
       s.face('shale',p(a,r),p(b,r),[xx+.033*k,h,z],null,shade)
       const t=.004
       s.face('flagstone',p(a+t,r,.037),p(a+t,r+.342,.038),p(b-t,r+.342,.039),p(b-t,r,.038),i%3===1?ash:band)
       s.face('flagstone',p(a+t,r,.038),p(b-t,r,.039),p(b-t,r,-.087),p(a+t,r,-.087),band)
     }
     s.box('iron',xx+k*.088,h*.644,z,.102,.131,r*2.047,iron)
     for(let i=-3;i<=3;i++){
       const dz=i*.508,t=h+Math.sqrt(r*r-dz*dz)
       s.box('iron',xx+k*.103,t*.5,z+dz,.108,t,.086,iron)
     }
   }
   for(let i=0;i<8;i++){
     const z=5+i*4
     s.block(x,y(z)+.917,z,.886,.202,.973,ash,rng.next()*432,.042)
     s.block(x,y(z)+.464,z,.829,.182,.853,mul(band,1.23),rng.next()*347,.025)
     for(const dx of [-.271,.271])s.box('iron',x+dx,y(z)+.696,z,.04,.299,.862,iron)
   }
   // Darkened kerb, iron gutters and stepping stones.
   for(let i=0;i<32;i++){
     const a=i+5,b=a+.99,c=27+4.712*k
     s.beam('flagstone',[c,y(a)+.008,a],[c,y(b)+.008,b],.641,.109,mul(band,rng.range(.84,1.123)))
     if(i%3!==1)s.beam('iron',[c-.368*k,y(a)+.009,a],[c-.368*k,y(b)+.009,b],.029,.026,iron)
   }
 }
}
