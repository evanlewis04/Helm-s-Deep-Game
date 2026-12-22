import {type C,type Forge,type V,TAU,tint} from './mesh'
const {sin,cos}=Math

/** Two offset rows run through one another. The front lip of a link
 * rises above the next row while the return disappears underneath.
 * Use only on the short lengths of mail exposed by a turn of the collar. */
export function links(g:Forge,p:(across:number,row:number,height:number)=>V,base:C,count:number,rows:number){
 if(!g.near)return
 for(let j=0;j<rows;j++){
   const parity=j%2
   for(let i=0;i<count-parity;i++){
     const a=(i+.5+.5*parity)/count
     const b=(j+.5)/rows
     const tint1=.917+.187*cos(i*12.23+j*7.76)
     let prev=0,inner=0,first=0,inside=0
     for(let k=0;k<8;k++){
       const f=TAU*k/8+.172*(2*parity-1),x=.537*cos(f)/count,y=.789*sin(f)/rows
       const depth=.002+.0025*cos(f)*(2*parity-1)+.0011*sin(f)
       const outer=g.vertex(p(a+x,b+y,depth),tint(base,tint1*(1.08+.716*sin(f+.6))))
       const next=g.vertex(p(a+x*.67,b+y*.62,depth+.00092),tint(base,tint1*(.68-.22*sin(f))))
       if(k===0){first=outer;inside=next}
       else{g.face(prev,outer,next);g.face(prev,next,inner)}
       prev=outer;inner=next
     }
     g.face(prev,first,inside);g.face(prev,inside,inner)
   }
 }
}
