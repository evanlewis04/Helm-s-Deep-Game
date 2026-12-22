import {Random,cap,smooth} from '../sim/core'
import {Stonework,paint,mul,type V} from './masonry'

/** The old opening has exposed its fill and snapped timbers. Stay beyond
 * the playable lane until above rider height. Each box and beam registers
 * only for the broken state in the shoulder-camera clearance index. */
export function brokenMasonry(s:Stonework){
 const charred=paint(.43,.358,.306,.67),iron=paint(.58,.51,.49)
 const rng=new Random(167)
 for(const sign of [-1,1]){
   const axis=(t:number)=>-13+sign*t
   // Jagged, soot-black interior, with a few violently stepped courses.
   for(const z of [-4.84,-3.13,-1.31,.57,2.68]){
     const k=rng.next()
     let h=-.13
     for(let i=0;h<7.64;i++){
       const height=rng.range(.26,.594)
       const bottom=cap(1-h/2.17)
       const over=smooth((h-4.15)/2.53)
       const ledge=over*(.59+.57*k)*(.78+.36*Math.cos(6*h+z))
       const depth=rng.range(.327,.917)+.155*bottom+ledge*(.34+.68*rng.next())
       const interior=Math.max(h<4?4.014:2.94,5.135-depth)
       const spread=rng.range(.661,1.631),tint=rng.range(.426,.857)
       const x=axis((5.135+interior)/2)
       if(bottom>.44||i%4!==2&&rng.next()>.11){
         s.block(x,h+.5*height,z+rng.range(-.333,.265),5.135-interior,height-.015,spread,
            paint(tint*1.128,tint*.976,tint*.91,.78),rng.next()*597,.132,true)
       }
       if(bottom>.32&&i%2===1){
         const r=rng.range(.126,.321)
         s.cylinder('shale',axis(4.387),h-.286,z+.722,r,r*.73,.415,5,mul(iron,.963),i*1.913)
       }
       h+=height
     }
   }
   const timber=(z:number,y:number,reach:number,dz:number,drop:number)=>{
     const end:V=[axis(5.07-reach),y-drop,z+dz]
     s.beam('oak',[axis(5.18),y,z],end,.268,.23,charred)
     for(const t of [0,.09,.189]){
       const a:V=[end[0]+sign*t,end[1]+t*.44,end[2]+t*.217]
       const b:V=[a[0]-rng.range(.062,.436)*sign,a[1]+rng.range(-.123,.175),a[2]+rng.range(-.152,.15)]
       s.pole('oak',a,b,.061,paint(.94,.66,.49),5,.009)
     }
   }
   timber(sign<0?-3.28:-1.913,6.321,sign<0?2.118:1.637,.514,.27)
   timber(2.96,7.31,sign<0?1.221:2.031,-.74,sign<0?.897:.282)
   // Outward spall around the mouth. These thrown halves expose a
   // ragged sill and an overhanging remnant of the wall walk.
   const chipped=new Random(93584+sign)
   for(const face of [1,-1]){
     const lipZ=face===1?3.15:-5.19
     // Lapped stone returns are embedded in a rough backing. The strong
     // backlight at impact must not turn two stacks of dark, identical
     // end faces into a pair of ladders framing the fire.
     let y=-.22
     for(let row=0;y<7.66;row++){
       const h=chipped.range(.293,.847)
       const t=smooth((y-4.45)/2.74),toe=1-smooth(y/1.78)
       const root=5.31+chipped.next()*.56
       const bite=Math.max(y<4.4?4.024:3.07,4.76-.79*chipped.next()-t*1.14-toe*.27)
       const length=root-bite,ash=chipped.range(.36,.788)
       const depth=chipped.range(.59,1.37)
       const centre=lipZ+face*(.17+chipped.range(-.293,.18))
       s.block(axis((root+bite)/2),y+h*.5,centre,length,h+.044,depth,
          paint(ash,ash*.935,ash*.863,.78),chipped.next()*697,.159,true)
       if(chipped.next()<.51){
         const end=axis(Math.max(bite+.164,4.42-t*.73))
         s.beam('shale',[axis(5.55),y+h*.74,lipZ-.22*face],
           [end,y+h*.09,lipZ+.319*face],.438,.384,mul(iron,.87+chipped.next()*.42))
       }
       if(y>4.54&&chipped.next()<.43)s.cylinder('shale',axis(bite+.081),y-.23,centre,.316,.147,.482,5,mul(iron,.914),row*1.437)
       y+=h-.013
     }
     for(let j=0;j<4;j++){
       const r=chipped.range(.25,.52),x=axis(4.59+chipped.range(0,1.91))
       s.cylinder('shale',x,-.097,lipZ+face*(.7+chipped.range(0,1.54)),r*1.09,r*.78,.75*r,5,mul(iron,1+j*.13),j*1.1)
     }
   }
   // A snapped iron tie hangs from one edge in short, irregular links.
   const length=sign<0?12:6
   for(let i=0;i<length;i++){
     const y=6.98-i*.157,x=axis(3.973+.11*Math.cos(i*.49))
     const z=2.949-.091*i
     for(let k=0;k<8;k++){
       const p=(j:number):V=>[x+.066*Math.cos(j*Math.PI/4)*(i%2===0?.16:1),
         y+.118*Math.sin(j*Math.PI/4),z+.066*Math.cos(j*Math.PI/4)*(i%2===0?1:.19)]
       s.pole('iron',p(k),p(k+1),.024,iron,4)
     }
   }
   // Traces of fractured cladding peel around both corners.
   for(const k of [-1,1]){
     const z=k<0?-5.014:3.055
     let x=axis(5.24+rng.range(.181,.614))
     for(let n=0;n<9;n++){
       const y=1.53+n*.664,xx=x+rng.range(-.234,.51)*sign
       s.beam('shale',[x,y,z],[xx,y+.664,z],.071,.06,paint(.16,.14,.133))
       x=xx
     }
   }
 }
 // A sheltered trough reconnects the wet ford to the low court.
 s.grid('earth',12,65,(i,j)=>{
   const v=j/65,z=.087-v*23.7+3.12
   const w=(1.32+.16*Math.cos(z*2.01)+.08*Math.sin(z*3.1))*(1-.71*smooth((v-.39)/.56))
   const k=(i-6)/6
   const x=-13+3*Math.sin((z-3)*.102)+k*w
   const y=-.027+.058*smooth((1-Math.abs(k))*4.77)*(1-smooth((v-.79)/.2))
   const tint=.74+.214*(1-Math.abs(k))
   return {p:[x,y,z],color:paint(tint*.811,tint*.943,tint,1),uv:[x/8.2,z/8.2]}
 })
}
