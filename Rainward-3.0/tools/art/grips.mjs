/** Do the hands keep their weapons, and do the weapons keep out of their owners?
 * Every fighter, eight directions, five speeds, every action and phase.
 * node --import tsx tools/art/grips.mjs [--old=bundle.mjs] [--only=tor,gorv] [--worst] [--out=file.json] */
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {writeFileSync} from 'node:fs'
import * as current from '../../src/art/index.ts'
const opt=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3)
const art=opt('old')?await import(pathToFileURL(resolve(opt('old'))).href):current
const {hypot,max,min,PI,sqrt,acos}=Math
const m=new Float32Array(288)
const at=(j,x=0,y=0,z=0)=>[0,4,8].map(k=>m[j*12+k]*x+m[j*12+k+1]*y+m[j*12+k+2]*z+m[j*12+k+3])
const into=(j,p)=>{const i=j*12,a=p[0]-m[i+3],b=p[1]-m[i+7],c=p[2]-m[i+11]
 const f=k=>{const x=m[i+k],y=m[i+k+4],z=m[i+k+8];return (a*x+b*y+c*z)/(x*x+y*y+z*z+1e-12)}
 return [f(0),f(1),f(2)]}
const axis=(j,k)=>{const x=m[j*12+k],y=m[j*12+k+4],z=m[j*12+k+8],l=hypot(x,y,z)||1;return [x/l,y/l,z/l]}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const shown=j=>hypot(m[j*12],m[j*12+4],m[j*12+8])>.05
/** How deep a point is inside a solid core well under the armour's surface. */
const barrel=(p,a,b,lo,hi)=>p[1]<lo||p[1]>hi?0:max(0,(1-hypot(p[0]/a,p[2]/b))*min(a,b))
export const twoHands=['tor','gorv','mauler','hillman','pikeman']
const shafts={tor:[-.28,.62],gorv:[-.38,.95],mauler:[-.33,.85],hillman:[-.33,.85],pikeman:[-.93,1.9],vark:[-.17,.6],serin:[-.15,.9],warden:[-.15,.9],
 raider:[-.15,.85],climber:[-.15,.7],goblin:[-.15,.6],vela:[-.87,1.1],rider:[-.76,2.3],runner:[-.15,.5],troll:[-.3,.95]}
function through(look,j){
 const s=shafts[look];if(!s||!shown(j))return {torso:0,head:0,legs:0}
 const out={torso:0,head:0,legs:0}
 for(let i=0;i<=24;i++){
  const p=at(j,0,s[0]+(s[1]-s[0])*i/24,0),c=into(1,p),h=into(2,p),b=into(0,p)
  out.torso=max(out.torso,barrel(c,.155,.12,.05,.5),barrel(b,.14,.11,-.12,.08))
  const q=hypot(h[0]/.095,(h[1]-.14)/.13,h[2]/.115)
  out.head=max(out.head,(1-q)*.095)
  for(const l of [9,12]){const t=into(l,p),u=into(l+1,p);out.legs=max(out.legs,barrel(t,.065,.065,-.4,-.05),barrel(u,.05,.05,-.36,-.02))}
 }
 return out
}
const looks=(opt('only')??'warden,raider,serin,kesh,tor,vela,rider,vark,runner,rusk,gorv,pikeman,climber,goblin,hillman,mauler,bowman,troll').split(',')
const acts=[['idle',1],['block',1],['swing',14],['shoot',10],['hit',8],['cast',12],['evade',8],['leap',8],['carry',3]]
const heroes=['serin','kesh','tor','vela','rider','vark','runner','rusk','gorv','warden','raider']
const report={},tally={}
for(const look of looks){
 const r=report[look]={samples:0,offGap:0,offAngle:0,offMean:0,torso:0,torsoShare:0,head:0,headShare:0,legs:0,legShare:0,elbow:0},worst={},gaps=[]
 const note=(k,v,p)=>{if(v>r[k]){r[k]=v;worst[k]=p}}
 for(const [act,n] of acts)for(const mounted of act==='evade'||act==='leap'||act==='carry'||!heroes.includes(look)||look==='runner'||look==='vark'?[false]:[false,true])
 for(const style of [0,11])for(let d=0;d<(mounted?1:8);d++)for(const speed of [0,.25,.5,.75,1])for(let s=0;s<(speed?5:1);s++)for(let i=0;i<n;i++)for(let variant=0;variant<(act==='swing'?3:1);variant++){
  if(!speed&&d)continue
  const v=n>1?i/(n-1):0
  const p={time:1.7+s*.31+i*.05,stride:s/5+.04,speed,action:act==='evade'||act==='carry'?'idle':act,progress:v,variant,aim:act==='shoot'?.1:0,mounted,style,
   travel:d*PI/4,evade:act==='evade'?1-v:0,carry:act==='carry'?1:0,carrySide:i%2?1:-1,hops:1,heading:0,turn:0,hitSide:s%2?1:-1}
  if(act==='carry'&&!['raider','pikeman','climber'].includes(look))continue
  art.pose(look,p,m)
  r.samples++
  if(twoHands.includes(look)&&!mounted&&act!=='shoot'&&act!=='carry'&&!(look==='gorv'&&act==='cast')&&shown(15)){
   const h=into(15,at(8)),gap=hypot(h[0],h[2])+max(0,shafts[look][0]-h[1],h[1]-shafts[look][1])
   gaps.push(gap);note('offGap',gap,p)
   note('offAngle',acos(min(1,Math.abs(dot(axis(15,1),axis(8,1)))))*180/PI,p)
  }
  if(act!=='carry'&&act!=='leap')for(const j of look==='vark'?[15,16]:[15]){
   const t=through(look,j)
   for(const k of ['torso','head','legs']){
    note(k,t[k],p);if(t[k]>.03){r[{torso:'torsoShare',head:'headShare',legs:'legShare'}[k]]++;const w=look+' '+k+' '+act+(mounted?' mounted':'')+(act==='swing'?variant:'')+' '+v.toFixed(2);tally[w]=(tally[w]??0)+1}
   }
  }
 }
 for(const k of ['torsoShare','headShare','legShare'])r[k]=+(100*r[k]/r.samples).toFixed(2)
 r.offMean=gaps.length?gaps.reduce((a,b)=>a+b,0)/gaps.length:0
 for(const k of ['offGap','offMean','torso','head','legs'])r[k]=+(100*r[k]).toFixed(2)
 r.offAngle=+r.offAngle.toFixed(1);delete r.elbow
 if(process.argv.includes('--worst'))for(const [k,p] of Object.entries(worst))console.log(look,k,r[k],JSON.stringify({a:p.action,v:+p.progress.toFixed(2),sp:p.speed,tr:+(p.travel/PI*180).toFixed(0),st:+p.stride.toFixed(2),va:p.variant,m:p.mounted,sy:p.style,e:p.evade}))
}
if(process.argv.includes('--worst'))for(const [k,n] of Object.entries(tally).sort((a,b)=>b[1]-a[1]).slice(0,24))console.log(n,k)
console.log('centimetres; share = percent of samples more than 3 cm inside the body core')
console.table(report)
if(opt('out'))writeFileSync(opt('out'),JSON.stringify(report,null,1)+'\n')
