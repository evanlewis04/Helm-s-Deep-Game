import {cap,type Phase,type Side} from '../sim/core'
import type {Battle} from '../sim/battle'
import {suite,type CueName} from './suite'

export type Scene='title'|'play'|'pause'|'result'
/** Everything the score reads from the game. A plain record, so the whole
 * plan of the night can be tested without a sound card. */
export interface Moment{
 scene:Scene
 side:Side
 conquest:boolean
 phase:Phase
 /** The wall survived. */
 held:boolean
 charge:boolean
 /** The lantern bearer is out. */
 running:boolean
 /** 0 calm to 1 desperate: foes near, ground slipping, wounds. */
 pressure:number
 /** Seconds to the blast, or -1. */
 fuse:number
 /** Seconds since the blast. Large if there was none. */
 after:number
 /** Rohan's will in a conquest, 100 to 0. */
 resolve:number
 /** Orders already settled in this phase. */
 order:number
 /** Orders lost in a row. */
 slipping:number
 /** The last order of the night is being fought. */
 closing:boolean
 win:boolean|null
}
export interface Direction{
 /** null is silence. */
 cue:CueName|null
 /** Calm and full layer, 0 to 1. A cue with one layer follows low. */
 low:number
 full:number
 /** bar: change on the current cue's next bar line. now: at once. cut: drop everything. */
 join:'bar'|'now'|'cut'
}
export const RUIN_AT=2.2
export const HUSH=.55
/** A cue that plays once hands over to another. */
export const follow:Partial<Record<CueName,CueName>>={ruin:'gap',triumph:'title',conquered:'title',fallen:'title'}
export const quiet:Moment={scene:'title',side:'ward',conquest:false,phase:'rain',held:false,charge:false,running:false,
 pressure:0,fuse:-1,after:1e4,resolve:100,order:0,slipping:0,closing:false,win:null}

// Each army has its own music. Two lost orders in a row let the enemy's in.
const own=(m:Moment)=>(m.side==='ash')!==(m.slipping>=2)
const wall=(m:Moment):CueName=>own(m)?'iron':'shields'
const road=(m:Moment):CueName=>own(m)?'hunt':'hornburg'
// A full battle keeps one phase going for ten minutes. Every sixth order the
// score moves to its neighbour, so no loop outstays its welcome.
const long=6,other=(m:Moment)=>Math.floor(m.order/long)%2===1
/** In a conquest the last hour belongs to whoever is winning it. */
const falling=(m:Moment)=>m.conquest&&(m.side==='ash'||m.resolve<28)

export function direct(m:Moment):Direction{
 const p=cap(m.pressure)
 const at=(cue:CueName,full:number,join:Direction['join']='bar'):Direction=>
   ({cue,full:cap(full),low:1-.22*cap(full),join})
 const hush:Direction={cue:null,low:0,full:0,join:'cut'}
 if(m.scene==='title')return at('title',0,'now')
 if(m.scene==='result')return at(m.win?m.side==='ward'?'triumph':'conquered':'fallen',0,'now')
 // The wall takes a breath, and the blast takes everything.
 if(m.phase==='fuse'&&!m.held&&m.fuse>=0&&m.fuse<HUSH)return hush
 if(m.phase==='breach'&&!m.held&&m.after<RUIN_AT)return hush
 switch(m.phase){
   case 'rain':return at('watch',0)
   case 'wall':return at(other(m)?road(m):wall(m),.42+.58*p)
   case 'fuse':
     if(!m.running)return at(wall(m),.36+.6*p)
     return at('lantern',m.held?.3:m.fuse>=0?1:.5+.5*p)
   case 'breach':
     if(!m.held&&m.after<20)return at('ruin',0,'now')
     return at(other(m)?wall(m):'gap',.45+.55*p)
   case 'retreat':return at(other(m)?wall(m):road(m),(m.closing?.62:.46)+.54*p)
   case 'sortie':
     if(falling(m))return at('last',.5+.5*p)
     return at('door',m.charge?.85+.15*p:.3+.45*p)
   case 'dawn':
     if(falling(m))return at('last',(m.closing||m.resolve<18?.85:.68)+.32*p)
     return at('dawn',(m.closing?.88:.74)+.26*p)
 }
}
/** What to have decoded before it is needed, soonest first. */
export function ahead(m:Moment):CueName[]{
 if(m.scene==='title')return ['watch']
 if(m.scene==='result')return ['title']
 if(m.slipping!==1&&m.order%long===long-1&&(m.phase==='wall'||m.phase==='breach'&&m.after>=20||m.phase==='retreat'))
   return [direct({...m,order:m.order+1}).cue!]
 const swap=m.slipping===1?[direct({...m,slipping:2}).cue!]:[]
 switch(m.phase){
   case 'rain':return [wall(m)]
   case 'wall':return m.slipping===1?swap:['lantern']
   case 'fuse':return m.running?m.held?['gap']:['ruin','gap']:['lantern']
   case 'breach':return m.after<20&&!m.held?['gap']:[road({...m,slipping:0})]
   case 'retreat':return m.slipping===1?swap:[direct({...m,phase:'sortie'}).cue!]
   case 'sortie':return [direct({...m,phase:'dawn'}).cue!]
   case 'dawn':return m.closing?[m.side==='ward'?'triumph':'conquered','fallen']:[]
 }
}
/** Seconds from now to the next bar line of a cue begun at start. */
export function barline(now:number,start:number,cue:CueName,lead=.14){
 const {bar}=suite[cue]
 return start+Math.ceil(Math.max(0,now+lead-start)/bar-1e-6)*bar
}

/** Read the battle. Pressure rises quickly and drains slowly in the player. */
export function read(b:Battle,scene:Scene='play'):Moment{
 const d=b.d,p=b.player
 let near=0
 for(const u of b.units)if(u.alive&&u.side!==p.side){
   const dx=u.x-p.x,dz=u.z-p.z,q=dx*dx+dz*dz
   if(q<196&&Math.abs(u.y-p.y)<4)near+=q<49?1:.45
 }
 let slipping=0
 for(let i=d.ledger.length-1;i>=0&&d.ledger[i].winner!==p.side;i--)slipping++
 const hurt=p.alive?cap(1.3-1.7*p.hp/Math.max(1,p.max)):.3
 return {scene,side:b.m.side,conquest:d.siege,phase:b.phase,held:d.held,charge:d.charge,running:d.runnerLive,
   pressure:cap(.55*(1-Math.exp(-near/6))+.2*cap(d.opposing)+.35*hurt+(b.time-b.lastEffort<4?.14:0)),
   fuse:d.timeToBlast,after:b.time-d.blownAt,resolve:d.stand?d.storming?d.door:100:d.resolve,order:d.index,slipping,
   closing:d.list.length>0&&d.index>=d.list.length-1,win:d.result?d.result.win:null}
}
