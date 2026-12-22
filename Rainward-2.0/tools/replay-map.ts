/** Write a compact tactical viewer from two actual input replays.
 * Usage from Rainward: node --import tsx tools/replay-map.ts
 * Positions are stored in an unsigned 24-bit field. x is quantized to
 * 1/8 m within 10 bits. z takes 11. Three high bits identify each dot.
 * The high-level controller runs at 30 Hz, pictures are sampled at 5 Hz.
 */
import {readFile, writeFile, readdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {Replay} from '../src/sim/replay'
import {defaultMatch,kits,type Side} from '../src/sim/core'
import {Field,LADDERS,STAIRS,SIDE_ARCH,FUSE,KEEP,GATE,FORD} from '../src/sim/field'
import {warnings} from '../src/ui/threats'

const base=fileURLToPath(new URL('../',import.meta.url))
const read=(file:string)=>readFile(resolve(base,file),'utf8')
const q=(n:number)=>Math.round(n*10)/10
const stride=6

// Sample the same walk surface used by infantry. The small structures and
// engraved detail in the reader are illustrative. Each cell is half a metre.
function terrain(broken:boolean,open:boolean){
  const f=new Field()
  f.broken=broken; f.open=open
  const ground=Buffer.alloc(182*214)
  for(let j=0;j<214;j++)for(let i=0;i<182;i++){
    const x=-47+i/2,z=-36+j/2
    ground[j*182+i]=f.walkable(x,z)?Math.round(f.height(x,z)*10):255
  }
  return ground.toString('base64')
}
async function capture(side:Side){
  const record=JSON.parse(await read('reports/campaign/'+side+'-slice-chronicle-match-137.json'))
  const b=new Battle({...defaultMatch,side,length:'slice',mode:'chronicle',seed:137,density:1})
  const pad=new Replay()
  const moments:Array<{tick:number,key:string,title:string}>=[]
  const rows:unknown[][]=[], units:Buffer[]=[]
  let n=0
  const strings:string[]=[]
  function word(s:string){let i=strings.indexOf(s);if(i===-1)i=strings.push(s)-1;return i}
  function take(){
    const p=b.player,d=b.d,o=d.objective()
    const buf=Buffer.alloc(3*b.units.length)
    for(const u of b.units)if(u.alive){
      const x=Math.round((u.x+48)*8),z=Math.round((u.z+38)*8)
      assert.ok(x>=0&&x<1024&&z>=0&&z<2048)
      const state=(u.side==='ward'?1:2)+(u.link?4:u.active?2:0)
      buf.writeUIntLE(x+1024*z+2097152*state,u.id*3,3)
    }
    units.push(buf)
    n=Math.max(n,b.units.length)
    const danger=warnings(b).map(c=>[q(c.from.x),q(c.from.z),+c.arrow,+c.escort,Math.max(0,Math.round(c.left*1000))])
    const courier=d.runnerLive&&d.courier?.alive?d.courier:null
    const bits=b.field.ladders.reduce((a,l,i)=>a+(l.locked?1<<i:0),0)
    rows.push([
      b.tick,q(p.x),q(p.z),Math.round(b.faceYaw*100),p.role,Math.max(0,Math.ceil(p.hp)),p.max,
      Math.floor(b.renown),!p.alive?'fallen':p.link?'climb':p.guard?'guard':p.action,b.phase,
      word(o.label),word(o.tag),word(o.hint),q(o.x),q(o.z),d.score,d.ledger.length,b.swaps,
      b.pushTotal,b.climbs,b.deaths,b.kills,b.crowd.full,b.crowd.medium,+b.field.broken+2*(+b.field.open),
      bits,courier?[q(courier.x),q(courier.z),Math.ceil(courier.hp)]:null,danger,
      p.alive&&b.time-b.attackAt<.28?(b.protected?'guarded':'impact'):'',b.respawned,
      Math.round(100*o.progress),
      b.field.ladders.map(l=>[q(l.haul),Math.round(l.lift*100),l.queue.length]),
      b.player.counter>0?'Riposte':b.feedback>.25?b.hitText:''
    ])
  }
  const note=(key:string,title:string)=>moments.push({tick:b.tick,key,title})
  note('rain','First watch')
  take()
  let firstPush=false,firstClimb=false,firstCombo=false,firstEscort=false,firstShot=false,firstHook=false,firstParry=false
  for(let i=0;i<420*30&&!b.d.result;i++){
    const phase=b.phase,swaps=b.swaps,deaths=b.deaths,award=b.d.ledger.length
    b.step(pad.command(b))
    if(phase!==b.phase){
      const key=b.phase as string
      note(key,key==='wall'?'First arrow':key==='fuse'?'Lantern run':'Wall opens')
    }
    if(swaps!==b.swaps)note('hero','Swap to '+kits[b.player.role].name)
    if(deaths!==b.deaths)note('loss','Fighter falls')
    if(b.d.ledger.length>award&&b.d.ledger.at(-1)?.phase==='fuse')note('signal',b.d.ledger.at(-1)!.name)
    if(b.pushTotal&&!firstPush){note('ladder','First ladder repelled');firstPush=true}
    if(b.climbs&&!firstClimb){note('ladder','First climb completed');firstClimb=true}
    if(b.tick%stride===0||b.d.result){
      take()
      if(!firstHook&&b.field.ladders.some(l=>l.locked)){note('hook','First hook set');firstHook=true}
      if(!firstParry&&b.feedback>.25&&b.hitText==='Parry'){note('parry','Perfect parry');firstParry=true}
      const cues=warnings(b)
      if(!firstCombo&&b.phase==='breach'&&cues.length===3&&cues[0].left>.23){
        note('cross','Multiple threats');firstCombo=true
      }
      if(cues.some(c=>c.escort)&&!firstEscort){
        note('cover','Shield the courier');firstEscort=true
      }
      if(!firstShot&&b.time>55&&cues.length===1&&cues[0].arrow&&!cues[0].escort&&cues[0].left>.5){
        note('arrow','Incoming shot');firstShot=true
      }
    }
  }
  note('result',b.d.result!.title)
  assert.deepEqual(b.d.ledger,record.ledger)
  assert.deepEqual(b.d.result,record.outcome)
  for(const k of ['swaps','climbs','deaths','kills'] as const)assert.equal(b[k],record[k])
  assert.equal(b.pushTotal,record.pushes)
  assert.equal(rows.length,Math.ceil(b.tick/stride)+1)
  assert.ok(moments.some(m=>m.key==='hero'))
  assert.ok(moments.some(m=>m.key==='ladder'))
  assert.ok(firstHook)
  assert.ok(firstCombo,'Three-direction warning with 230 ms lead on '+side)
  if(side==='ash')assert.ok(firstEscort&&firstShot,'Escort and ranged threat on Isengard')
  const data=Buffer.alloc(n*3*rows.length)
  units.forEach((u,i)=>u.copy(data,i*n*3))
  console.log(side,rows.length,'samples,',n,'slots,',moments.map(m=>q(m.tick/30)+' '+m.title).join(' / '))
  return {n,rows,ticks:b.tick,strings,moments,data:data.toString('base64'),ledger:record.ledger}
}
const files=await readdir(resolve(base,'dist/assets'))
function font(prefix:string){
  const name=files.find(f=>f.startsWith(prefix+'-normal-')&&f.endsWith('.woff2'))
  assert.ok(name)
  return name
}
const runs={ward:await capture('ward'),ash:await capture('ash')}
const map={ladders:LADDERS,stairs:STAIRS,arch:SIDE_ARCH,fuse:FUSE,keep:KEEP,gate:GATE,ford:FORD,
  ground:[0,1,2,3].map(k=>terrain(!!(k&1),!!(k&2)))}
const body=JSON.stringify({stride,runs,map,kits}).replaceAll('<','\\u003c')
const script=await read('tools/replay-map.js')
const html=(await read('tools/replay-map.html'))
  .replace('__SCRIPT__',()=>script)
  .replace('__CINZEL__',font('cinzel-latin-600'))
  .replace('__BARLOW__',font('barlow-semi-condensed-latin-500'))
  .replace('__DATA__',()=>body)
assert.ok(html.includes('"moments"')&&html.includes('"ground"'))
await writeFile(resolve(base,'Breach-replays.html'),html)
console.log('Verified both order ledgers and results. Wrote',Math.round(html.length/1024),'KiB.')
