import {Fighter,Random} from './core'
import {Battle} from './battle'
import {Field,Ladder} from './field'
import {Director} from './director'
import {Crowd} from './crowd'
import {Stage} from './stage'
import {Glory} from './glory'
import {Job} from './job'
import {Postern} from './postern'
import {Herald} from './herald'
import {Aftermath} from './aftermath'

/** A battle put away in the middle. The whole web of men, orders and shots is
 * written down as it stands, whoever points at whom, so that the night goes on
 * to the last blow as if it had never stopped. Nothing is listed by hand: a
 * new field of a fighter is saved because it is there. What cannot be written,
 * such as a function, is an error at once and not a surprise on the way back. */

/** Raise this when an old battle could be read but would no longer play right. */
export const SNAPSHOT=3
const kinds:Record<string,{prototype:object}>={Battle,Director,Crowd,Stage,Glory,Job,Postern,Herald,Aftermath,Field,Ladder,Fighter,Random}
const nameOf=new Map<object,string>(Object.entries(kinds).map(([k,c])=>[c.prototype,k]))
/** Search results and the baked ground. A field makes them again by itself. */
const skipped=new Set(['flows','heights','links','deltas','bars'])
export interface Snapshot {v:number;shapes:string[][];nodes:unknown[][];root:number}
type Coded=unknown

export function freeze(root:object):Snapshot{
 const ids=new Map<object,number>(),shapes:string[][]=[],shapeId=new Map<string,number>(),nodes:unknown[][]=[],queue:object[]=[]
 const ref=(o:object)=>{
   let id=ids.get(o)
   if(id===undefined){id=queue.length;ids.set(o,id);queue.push(o)}
   return id
 }
 const code=(v:unknown,where:string):Coded=>{
   switch(typeof v){
     case 'number':return Number.isFinite(v)?Object.is(v,-0)?['0']:v:[v!==v?'?':v>0?'+':'-']
     case 'string':case 'boolean':return v
     case 'undefined':return []
     case 'object':return v===null?null:[ref(v)]
     default:throw Error('Cannot save '+where+', a '+typeof v)
   }
 }
 const at=ref(root)
 for(let i=0;i<queue.length;i++){
   const o=queue[i],proto=Object.getPrototypeOf(o)
   if(Array.isArray(o)){nodes.push([-1,...o.map((v,k)=>code(v,'an item '+k))]);continue}
   if(o instanceof Map){nodes.push([-2,...[...o].flatMap(([k,v])=>[code(k,'a key'),code(v,'an entry')])]);continue}
   if(o instanceof Set){nodes.push([-3,...[...o].map(v=>code(v,'a member'))]);continue}
   const kind=proto===Object.prototype||proto===null?'':nameOf.get(proto)
   if(kind===undefined)throw Error('Cannot save a '+(proto?.constructor?.name??'nameless thing'))
   let from=o as Record<string,unknown>
   if(kind==='Crowd'){
     // A thousand squares of ground, and nearly all of them empty.
     const bins:Record<string,unknown>={};(o as Crowd).bins.forEach((c,k)=>{if(c.length)bins[k]=c})
     from={...from,bins}
   }
   const names=Object.keys(from).filter(k=>kind!=='Field'||!skipped.has(k)),key=kind+'|'+names.join()
   let shape=shapeId.get(key)
   if(shape===undefined){shape=shapes.length;shapeId.set(key,shape);shapes.push([kind,...names])}
   nodes.push([shape,...names.map(k=>code(from[k],kind+'.'+k))])
 }
 return {v:SNAPSHOT,shapes,nodes,root:at}
}
/** The battle again, or an error if any of it is missing or strange. */
export function thaw(raw:unknown):Battle{
 const s=raw as Snapshot
 if(!s||s.v!==SNAPSHOT||!Array.isArray(s.shapes)||!Array.isArray(s.nodes))throw Error('Not a battle of this version')
 // First everybody, and then who they are. Each is made the way the game makes
 // him, though every field is about to be filled in: the browser runs a battle
 // of men it has seen made a good third faster than one of strangers.
 const mould=new Battle({side:'ward',mode:'free',length:'slice',seed:1,density:.5}),spent=new Set<string>()
 const parts:Record<string,object>={Battle:mould,Director:mould.d,Crowd:mould.crowd,Stage:mould.stage,Glory:mould.glory,Job:mould.d.job,Postern:mould.d.job.slip,Herald:mould.herald,Aftermath:mould.aftermath}
 const make=(kind:string):object=>{
   if(kind==='Field')return new Field()
   if(kind==='Fighter')return new Fighter(0,'warden','ward')
   if(kind==='Ladder')return new Ladder(0,0)
   if(kind==='Random')return new Random(0)
   if(spent.has(kind))throw Error('Two of a kind')
   spent.add(kind);return parts[kind]
 }
 const made=s.nodes.map(n=>{
   const k=n[0] as number
   if(k===-1)return []
   if(k===-2)return new Map()
   if(k===-3)return new Set()
   const kind=s.shapes[k]?.[0]
   if(kind===undefined||kind&&!Object.hasOwn(kinds,kind))throw Error('Unknown part of a battle')
   return kind?make(kind):{}
 })
 const read=(v:unknown):unknown=>{
   if(!Array.isArray(v))return v
   if(!v.length)return undefined
   const c=v[0]
   if(typeof c==='number'){if(!(c in made))throw Error('A part is missing');return made[c]}
   return c==='+'?Infinity:c==='-'?-Infinity:c==='0'?-0:NaN
 }
 const known=new Set<number>()
 s.nodes.forEach((n,i)=>{
   const k=n[0] as number,o=made[i] as any
   if(k===-1){for(let j=1;j<n.length;j++)o.push(read(n[j]));return}
   if(k===-2){for(let j=1;j<n.length;j+=2)o.set(read(n[j]),read(n[j+1]));return}
   if(k===-3){for(let j=1;j<n.length;j++)o.add(read(n[j]));return}
   const [kind,...names]=s.shapes[k]
   if(n.length!==names.length+1)throw Error('A part is torn')
   // A battle of an older game lacks what has been added since. It is turned
   // away here instead of breaking an hour later.
   if(kind&&!known.has(k)){
     for(const own of Object.keys(o))if(!names.includes(own)&&!(kind==='Field'&&skipped.has(own)))throw Error('An older battle, without '+kind+'.'+own)
     known.add(k)
   }
   names.forEach((name,j)=>{
     if(name==='__proto__')throw Error('Strange name')
     o[name]=read(n[j+1])
   })
 })
 const b=made[s.root]
 if(!(b instanceof Battle))throw Error('No battle in it')
 for(const o of made)if(o instanceof Field){const v=o.version;o.rebuild();o.version=v}
 for(const o of made)if(o instanceof Crowd){
   const seen=o.bins as unknown as Record<string,Fighter[]>
   o.bins=Array.from({length:32*34},(_,k)=>seen[k]??[])
 }
 return b
}
/** Reads a stored battle and fights a moment of it on the side first. */
export function revive(text:string):Battle|null{
 try{
   const s=JSON.parse(text),trial=thaw(s)
   if(trial.d.result&&!trial.scene)return null
   for(let i=0;i<12&&!trial.d.result;i++)trial.step()
   if(!trial.units.every(u=>Number.isFinite(u.x+u.y+u.z+u.hp+u.yaw)))return null
   return thaw(s)
 }catch(e){console.warn('The saved battle cannot be read.',e);return null}
}
