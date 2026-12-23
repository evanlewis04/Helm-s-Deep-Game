import type {Look,Model} from './types'

/** Build of each fighter, applied to the finished mesh around its own bones.
 * Only girth changes. Bone lengths, grips, reach and the poses stay exact.
 * [shoulders, waist, hips, upper arm, forearm, thigh, shin, foot] */
type Build=[number,number,number,number,number,number,number,number]
const builds:Partial<Record<Look,Build>>={
 // The captain is rangy and hard. The archer is the slightest of the line.
 serin:[.98,.93,.94,.9,.92,.9,.91,.95],
 kesh:[.93,.83,.87,.79,.83,.8,.8,.9],
 // A smith's back and forearms over short, thick legs.
 tor:[1.12,1.13,1.13,1.1,1.16,1.24,1.25,1.17],
 vela:[.93,.92,.95,.9,.86,.92,.9,.92],
 rider:[.97,.9,.94,.9,.92,.92,.92,.95],
 // Broad breaker, gaunt pikeman, long-armed climber, wiry runner and scout.
 raider:[1.06,1.07,1.05,1.13,1.12,1.13,1.08,1.07],
 pikeman:[.96,.86,.9,.88,.9,.86,.87,.98],
 climber:[1.05,.89,.9,1.13,1.14,.87,.86,.96],
 runner:[.92,.84,.88,.82,.86,.82,.82,.94],
 rusk:[.9,.8,.85,.76,.84,.77,.79,.95],
 vark:[1.09,1.1,1.07,1.15,1.15,1.16,1.1,1.1],
 gorv:[1.13,1.12,1.1,1.2,1.2,1.18,1.14,1.14],
 goblin:[.92,.88,.92,.8,.88,.78,.8,1.12],
 hillman:[1.06,1.02,1,1.08,1.06,1,.98,1],
 mauler:[1.12,1.2,1.14,1.24,1.22,1.24,1.2,1.16],
 bowman:[.94,.84,.88,.82,.86,.8,.82,.95]
}
const smooth=(x:number)=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)}
export function physique(m:Model,look:Look){
 const b=builds[look]
 if(!b)return
 const {positions:p,joints:q,normals:n}=m
 for(let i=0;i<q.length;i++){
   const j=q[i],k=3*i
   let x=1,z=1
   if(j===1){
     // The waist narrows or thickens below the ribs. The back stays in
     // contact with cloak and quiver, which hang from their own joint.
     const w=b[1]+(b[0]-b[1])*smooth((p[k+1]-.09)/.27)
     x=w;z=p[k+2]>0?1+(w-1)*.7:1+(w-1)*.25
   }else if(j===0){x=b[2];z=1+(b[2]-1)*.7}
   else if(j===3||j===6){
     // Shoulder plates close over the joint, so the change fades there.
     x=z=b[3]+(1+(b[3]-1)*.45-b[3])*smooth((p[k+1]+.17)/.16)
   }else if(j===4||j===7)x=z=1+(b[4]-1)*smooth((p[k+1]+.33)/.09)
   else if(j===9||j===12)x=z=b[5]
   else if(j===10||j===13)x=z=b[6]
   else if(j===11||j===14){x=b[7];z=1+(b[7]-1)*.5}
   else continue
   p[k]*=x;p[k+2]*=z
   const a=n[k]/x,c=n[k+2]/z,l=Math.hypot(a,n[k+1],c)||1
   n[k]=a/l;n[k+1]/=l;n[k+2]=c/l
 }
}
