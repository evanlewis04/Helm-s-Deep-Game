import {at,type Pt} from './core'

/** The buildings people live and work in, and the heavy things that stand about
 * the two courts. The picture is built from the same lists, so what looks solid
 * is solid. World metres. A wall runs along whole metres and a prop covers at
 * least one, because soldiers find their way on a one metre grid. */
export interface House{name:string;x0:number;x1:number;z0:number;z1:number;y:number
 /** Height of the walls, and of the ridge over them. */
 eave:number;ridge:number
 /** The sides that lean on the fortress and have no wall of their own. */
 open:'south'|'west'
 /** Doorways, by their middle. Each lies in one of the walls. */
 doors:[x:number,z:number,half:number][]}
export const HOUSES:House[]=[
 {name:'The mead hall',x0:8,x1:22,z0:-36,z1:-28,y:0,eave:3.6,ridge:6.5,open:'south',doors:[[15,-28,1.5],[22,-32,1.35]]},
 {name:'The armoury',x0:27,x1:34,z0:-36,z1:-29,y:0,eave:3.3,ridge:5.5,open:'south',doors:[[30,-29,1.5],[27,-32,1.35]]},
 {name:'The healers’ house',x0:-43,x1:-37,z0:-31,z1:-21,y:8,eave:3.3,ridge:5.6,open:'west',doors:[[-37,-26,1.5],[-40,-21,1.35]]}
]
export const WALL=.35
export type Thing='table'|'hearth'|'forge'|'anvil'|'rack'|'bench'|'cot'|'shelves'|'well'|'cart'|'haycart'|'wreck'|'tent'|'logs'|'crates'|'barrels'|'cauldron'|'trough'|'butt'|'stall'|'linden'|'sacks'|'horse'
/** w runs along x and d along z, both before any turn. h is what stops a view. */
export interface Prop{kind:Thing;x:number;z:number;w:number;d:number;h:number}
const p=(kind:Thing,x:number,z:number,w:number,d:number,h:number):Prop=>({kind,x,z,w,d,h})
export const PROPS:Prop[]=[
 // The mead hall. The middle of the floor stays open, for whoever fights there.
 p('hearth',12,-32,2.6,1,.4),p('table',11.5,-34,3.4,.9,.8),p('table',18.5,-34,3.4,.9,.8),p('table',18.5,-30,3.4,.9,.8),p('barrels',9,-29,1,1,1.1),
 // The armoury.
 p('forge',32.5,-35,2,1.4,1.1),p('anvil',31,-33,.9,.9,.9),p('rack',33,-31,.9,2.2,1.7),p('bench',28.5,-35,2,.9,.9),
 // The healers' house.
 p('cot',-41.5,-29,2.1,1,.6),p('cot',-41.5,-27,2.1,1,.6),p('cot',-41.5,-25,2.1,1,.6),p('cot',-41.5,-23,2.1,1,.6),p('table',-39,-30,1.8,.9,.8),p('shelves',-38,-23,.9,2,1.9),
 // The lower court.
 p('well',26,-20,1.7,1.7,1),p('haycart',26,-26,3.2,1.6,1.5),p('cart',38,-33,3,1.6,1.2),p('tent',24,-7,3,2.2,2),p('tent',30,-7,3,2.2,2),p('tent',-4,-8,3,2.2,2),p('tent',1,-8,3,2.2,2),
 p('crates',33,-11,1.4,1.4,1.4),p('logs',-17.8,-15,1.4,5,1.5),p('wreck',-15,-9,3,1.6,1.2),p('trough',-4,-19,1,2.4,.8),p('cauldron',3,-33,1.2,1.2,1.2),
 p('crates',0,-35,1.8,1.1,1.4),p('barrels',6,-35,2,1.1,1.1),p('butt',39,-26,1.2,1,1.7),p('butt',41,-24,1.2,1,1.7),p('sacks',24,-35,2.4,1,1),p('logs',-18,-22,1.2,2,1.4),
 // Goods brought in from the farms, left where the carts could get no further.
 p('cart',14.4,-22,3,1.4,1.2),p('sacks',14,-20.2,2,1,.9),p('crates',6.8,-17,2,1.2,1.4),p('barrels',5,-16.6,1.2,1.2,1.1),p('wreck',32,-20,3,1.6,1.2),
 p('crates',21,-15.4,2,1.3,1.4),p('cart',5.4,-10.6,3,1.4,1.2),p('logs',9.6,-22.8,2,1.1,1.2),
 p('horse',45.4,-11,2.4,.9,1.7),p('horse',45.4,-19,2.4,.9,1.7),
 p('stall',45.5,-9,3,.2,1.4),p('stall',45.5,-13,3,.2,1.4),p('stall',45.5,-17,3,.2,1.4),p('stall',45.5,-21,3,.2,1.4),
 // The high court. Its middle is where the night is decided.
 p('linden',-34,-21,2.2,2.2,.8),p('cart',-36,-10,3,1.4,1.2),p('barrels',-33.5,-13,1.2,1.2,1.1),p('crates',-20,-12,1.3,1.4,1.2),p('barrels',-20,-23,1.1,1.1,1.1),p('sacks',-20,-17,1,1.6,.9),
 p('logs',-36,-33,1.8,1,1.2)
]
/** Where smoke finds its way out through the roofs. */
export const LOUVRES:[x:number,y:number,z:number][]=[[12,6.7,-32],[32.3,4.9,-34.4],[-39.6,13.7,-25.4]]
/** Where the work in each house is done. See saga.ts. */
export const HEARTH_TABLE=at(10,-30.4),ARMS_CHEST=at(29.4,-33.2),SICKROOM=at(-39,-28.4)

/** How far a man's middle keeps from what stands there. */
const BODY=.27
const S=4,LEFT=-44,FOOT=-37,COLS=92*S,ROWS=33*S
const blocked=new Uint8Array(COLS*ROWS),tops=new Uint8Array(COLS*ROWS),roofed=new Uint8Array(COLS*ROWS)
const index=(x:number,z:number)=>{
 const i=Math.floor((x-LEFT)*S),j=Math.floor((z-FOOT)*S)
 return i<0||j<0||i>=COLS||j>=ROWS?-1:j*COLS+i
}
/** Mark a rectangle by the middles of the quarter-metre cells it covers. */
function mark(x0:number,x1:number,z0:number,z1:number,to:(cell:number)=>void){
 for(let j=Math.ceil((z0-FOOT)*S-.5);j<=Math.floor((z1-FOOT)*S-.5);j++)for(let i=Math.ceil((x0-LEFT)*S-.5);i<=Math.floor((x1-LEFT)*S-.5);i++)
   if(i>=0&&j>=0&&i<COLS&&j<ROWS)to(j*COLS+i)
}
/** The walls of a house as boxes on plan, with the doorways left out. */
export function wallsOf(h:House){
 const out:{x0:number;x1:number;z0:number;z1:number}[]=[]
 const run=(along:'x'|'z',line:number,a:number,b:number)=>{
   const gaps=h.doors.filter(d=>(along==='x'?d[1]:d[0])===line).map(d=>[(along==='x'?d[0]:d[1])-d[2],(along==='x'?d[0]:d[1])+d[2]]).sort((p,q)=>p[0]-q[0])
   let from=a
   for(const [lo,hi] of [...gaps,[b,b]]){
     if(lo>from+.01)out.push(along==='x'?{x0:from,x1:lo,z0:line-WALL,z1:line+WALL}:{x0:line-WALL,x1:line+WALL,z0:from,z1:lo})
     from=hi
   }
 }
 run('x',h.z1,h.x0-WALL,h.x1+WALL);run('z',h.x1,h.z0-(h.open==='south'?0:WALL),h.z1-WALL)
 if(h.open!=='south')run('x',h.z0,h.x0-WALL,h.x1-WALL)
 if(h.open!=='west')run('z',h.x0,h.z0,h.z1-WALL)
 return out
}
const solid=(x0:number,x1:number,z0:number,z1:number,h:number)=>{
 mark(x0-BODY,x1+BODY,z0-BODY,z1+BODY,c=>{blocked[c]=1})
 mark(x0,x1,z0,z1,c=>{tops[c]=Math.max(tops[c],Math.round(h*10))})
}
for(const h of HOUSES){
 for(const w of wallsOf(h))solid(w.x0,w.x1,w.z0,w.z1,h.eave)
 mark(h.x0-WALL-.4,h.x1+WALL+.4,h.z0-WALL-.4,h.z1+WALL+.4,c=>{roofed[c]=HOUSES.indexOf(h)+1})
}
for(const q of PROPS)solid(q.x-q.w/2,q.x+q.w/2,q.z-q.d/2,q.z+q.d/2,q.h)

/** Does a wall or a heavy thing stand where a man would put his feet? */
export function furnished(x:number,z:number){
 if(z>-4)return false
 const i=index(x,z)
 return i>=0&&blocked[i]===1
}
/** How high above the floor something solid reaches here, or 0. */
export function bulkAt(x:number,z:number){
 if(z>-4)return 0
 const i=index(x,z)
 return i<0?0:tops[i]/10
}
/** The house whose roof keeps the rain off this spot. */
export function roofOver(x:number,z:number):House|undefined{
 if(z>-20)return
 const i=index(x,z)
 return i<0?undefined:HOUSES[roofed[i]-1]
}
/** The house a man stands in, not under its eaves. */
export const houseAt=(q:Pt)=>HOUSES.find(h=>q.x>h.x0+WALL&&q.x<h.x1-WALL&&q.z>h.z0-.5&&q.z<h.z1-WALL)
/** How far this point of the air is shut in under a roof, 0 to 1. Daylight and
 * moonlight reach a little way in at a doorway. */
export function shutIn(x:number,y:number,z:number){
 for(const h of HOUSES)if(x>h.x0&&x<h.x1&&z>h.z0-.6&&z<h.z1&&y>h.y-.6&&y<h.y+h.ridge){
   let near=9
   for(const d of h.doors)near=Math.min(near,Math.hypot(x-d[0],z-d[1]))
   return Math.min(1,.55+near*.15)
 }
 return 0
}
