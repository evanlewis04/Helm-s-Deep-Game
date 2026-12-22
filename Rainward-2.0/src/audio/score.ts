import type {Phase} from '../sim/core'

// Short, original call and answer. The night mode flattens the third and
// sixth. At dawn the lead rises an octave and answers above the fifth.
const night=[0,2,3,5,7,9,10,12,14,15]
const day=[0,2,4,5,7,9,11,12,14,16]
const line=[
 [0,-1,-1,2,4,-1,3,-1],[-1,-1,1,0,-1,-1,-1,-1],
 [2,-1,3,-1,1,-1,2,0],[-1,-1,-1,-1,-1,-1,-1,-1],
 [4,-1,-1,6,5,-1,-1,3],[2,-1,-1,-1,0,-1,-1,-1],
 [-1,-1,-1,-1,-1,-1,-1,-1],[-1,-1,-1,-1,-1,-1,-1,-1]
]
const bass=[0,0,-2,-2,-5,-5,-2,0,0,-2,-5,-5,-7,-5,-2,0]
const beats:Record<Phase,number>={rain:50,wall:84,fuse:103,breach:96,retreat:77,sortie:90,dawn:76}
export const pitch=(semitones:number)=>73.41619*2**(semitones/12)
export function phrase(phase:Phase,count:number){
 const first=phase==='rain',bright=phase==='dawn'
 const drumline=phase==='fuse'||phase==='breach'||phase==='sortie'
 const beat=count%8,bar=Math.floor(count/8),turn=Math.floor(bar/8)%4
 const degree=line[(bar+(turn===1?4:turn===2?2:0))%8][beat]
 const notes=bright?day:night
 const pedal=bright?[0,-5,-7,0][bar%4]:bass[bar%16]
 const low=beat===0||beat===4&&!first
 const rest=first||turn===3||!bright&&phase!=='retreat'&&turn===1
 const step=30/beats[phase]
 const drive=first?0:beat===0?.63:beat===4?.43:drumline&&beat===3?.22:drumline&&beat===6?.33:beat===7&&bar%4===3?.25:0
 const root=low?pitch(pedal+(beat===4&&bar%3===1?7:0)):0
 const lead=degree<0||rest?0:pitch(notes[degree]+(bright?24:12))
 const length=(bright?5.63:3.97)*step
 return {step,root,lead,length,drive}
}
