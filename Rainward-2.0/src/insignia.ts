/** Original devices shared by the standards, field HUD and muster book.
 * The colour of the thread is determined by the surface that carries it. */
const stalk=(angle:number)=>{
 const a=angle*Math.PI/180,s=Math.sin(a),c=Math.cos(a)
 const point=(x:number,y:number)=>[24+x*c+y*s,29+x*s-y*c].map(n=>n.toFixed(2)).join(' ')
 const shape=(p:number[][])=>'M'+p.map(([x,y])=>point(x,y)).join(' ')+'Z'
 const length=angle===0?26:Math.abs(angle)<32?25:23
 return shape([[-.48,0],[-.78,length-9],[-2.36,length-6],[-1.23,length-6.55],[-2.26,length-3.95],[0,length],
    [2.26,length-3.95],[1.23,length-6.55],[2.36,length-6],[.78,length-9],[.48,0]])
}
export const sheaf=[-52,-26,0,26,52].map(stalk).join(' ')+
 'M13 28 17 26.5 24 29 31 26.5 35 28 31 30 24 30.8 17 30Z M23 31 18 36 16 42 21.6 37 22 46 24 39 26 46 26.4 37 32 42 30 36 25 31Z'
export const tusks='M3 6 16 6 10 10 13 11 14 20 22.5 36 7 23ZM45 6 32 6 38 10 35 11 34 20 25.5 36 41 23Z M24 5 27 16 24 26 21 16ZM12.5 32 18 35 22 42 15 38ZM35.5 32 30 35 26 42 33 38Z'
export const crestPath=(host:boolean)=>host?tusks:sheaf
export const device=(host:boolean)=>'<path stroke="none" fill="currentColor" d="'+crestPath(host)+'"/>'
