import assert from 'node:assert/strict'
import test from 'node:test'
import {createHash} from 'node:crypto'
import {bladeTip,buildModel,outfit,pose,JOINTS,type Look,type Model,type Pose} from '../src/art'
import {held,tips} from '../src/art/armsmith'
import {patches} from '../src/art/dyes'
import {champions,entry,summit,wardrobe,type Book} from '../src/sim/ascent'
import {faces,gearView,type GearState} from '../src/ui/gear'
import {weaponLabel} from '../src/ui/glyph'

/** What each looked like before there was anything to choose. If a champion's
 * own model is changed on purpose, his mark here changes with it. */
const marks:Partial<Record<Look,string>>={vark:'4efef64b1cf20f42',rusk:'18cafeb01856b6fa',gorv:'11c82685d3d9c710',serin:'c734dadad72b159a',kesh:'677dd1661257809a',tor:'149ee39779361287',vela:'6cc90de4e24f4d7b',rider:'f398462c893c8f61',horse:'d1b8aac6916a77f4'}
const parts=['positions','normals','colors','joints','indices'] as const
const mark=(m:Model)=>{const h=createHash('sha1');for(const k of parts)h.update(new Uint8Array(m[k].buffer,m[k].byteOffset,m[k].byteLength));return h.digest('hex').slice(0,16)}
const models=new Map<Look,Model>()
const own=(who:Look)=>models.get(who)??models.set(who,buildModel(who,0)).get(who)!
/** How far a weapon goes along its joint. */
const length=(m:Model,joints:number[])=>{let lo=9,hi=-9;for(let i=0;i<m.joints.length;i++)if(joints.includes(m.joints[i])){lo=Math.min(lo,m.positions[3*i+1]);hi=Math.max(hi,m.positions[3*i+1])}return {lo,hi}}

test('the gear a champion came with is the gear he always had',()=>{
 for(const who of [...champions,'horse'] as Look[]){
  const m=own(who),same=outfit(who,0,0,m)
  assert.equal(mark(m),marks[who],who);assert.equal(mark(same),marks[who],who)
 }
})
test('every weapon builds whole, on joints he has, and is not the one before',()=>{
 for(const who of champions){
  const base=own(who),list=wardrobe[who].arms.map((_,i)=>outfit(who,i,0,base)),bones=new Set(base.joints)
  for(const [i,m] of list.entries()){
   const name=who+' '+wardrobe[who].arms[i].name,n=m.joints.length
   assert.equal(m.positions.length,3*n);assert.equal(m.normals.length,3*n);assert.equal(m.colors.length,4*n)
   for(const k of ['positions','normals','colors'] as const)assert.ok(m[k].every(Number.isFinite),name+' '+k)
   assert.ok(m.indices.every(j=>j<n),name)
   assert.ok(m.joints.every(j=>bones.has(j)&&j<JOINTS),name)
   // The heaviest stays close to what the card draws today.
   assert.ok(m.indices.length/3<base.indices.length/3+3000,name+' '+m.indices.length/3)
   for(const other of list.slice(0,i))assert.notEqual(mark(m),mark(other),name)
   for(const j of held[who])assert.ok(m.joints.includes(j),name+' holds nothing in '+j)
  }
 }
})
test('nothing but the weapon changes on a champion who takes another',()=>{
 for(const who of champions){
  const base=own(who),gone=new Set(held[who])
  const rest=(m:Model)=>Array.from(m.joints.keys()).filter(i=>!gone.has(m.joints[i])).map(i=>[m.joints[i],...m.positions.subarray(3*i,3*i+3)].join())
  for(const arm of [1,2])assert.deepEqual(rest(outfit(who,arm,0,base)),rest(base),who)
 }
})
test('a longer reach is a longer weapon, and the trail leaves its end',()=>{
 for(const who of champions){
  const base=length(own(who),held[who])
  wardrobe[who].arms.forEach((arm,i)=>{
   const m=outfit(who,i,0,own(who)),{hi}=length(m,held[who]),more=arm.fx.reach??0
   if(more)assert.ok(Math.abs(hi-base.hi-more)<.16,who+' '+arm.name+' '+(hi-base.hi))
   const tip=tips[who][i]
   assert.ok(tip[1]<=hi+.01&&tip[1]>hi-.5,who+' '+arm.name+' '+tip[1]+' of '+hi)
  })
 }
 const m=new Float32Array(JOINTS*12),p:Pose={time:1,stride:0,speed:0,action:'swing',progress:.5,variant:0,aim:0,mounted:false}
 pose('rider',p,m)
 const at=[0,1,2].map(arm=>{const o={x:0,y:0,z:0};assert.ok(bladeTip('rider',0,m,0,o,arm));return o})
 const grip=[m[15*12+3],m[15*12+7],m[15*12+11]],far=at.map(o=>Math.hypot(o.x-grip[0],o.y-grip[1],o.z-grip[2]))
 // The bone may stretch a little. The shares do not.
 for(const arm of [1,2])assert.ok(Math.abs(far[arm]/far[0]-tips.rider[arm][1]/2.38)<.001,String(far))
})
test('colours change cloth and metal and leave the shape, the skin and the light alone',()=>{
 for(const who of [...champions,'horse'] as Look[]){
  const base=own(who),seen=new Set([mark(base)])
  for(const dye of [1,2,3]){
   const m=outfit(who,0,dye,base)
   for(const k of ['positions','normals','joints','indices'] as const)assert.equal(m[k],base[k],who+' shares its '+k)
   assert.ok(m.colors.every(v=>Number.isFinite(v)),who);seen.add(mark(m))
   let changed=0
   for(let i=0;i<m.colors.length;i+=4){
    assert.equal(m.colors[i+3],base.colors[i+3])
    const same=m.colors[i]===base.colors[i]&&m.colors[i+1]===base.colors[i+1],code=((base.colors[i+3]+8)%16+16)%16-8
    if(!same)changed++
    // The code of the stuff is in the fourth number, under any panel number.
    if(code>1.01||code>-1.4&&code< -.6)assert.ok(same,who+' '+code)
   }
   assert.ok(changed>base.joints.length*(who==='horse'?.04:.15),who+' '+dye+' '+changed/base.joints.length)
  }
  assert.equal(seen.size,4,who)
 }
 for(const who of champions)for(let d=0;d<4;d++){const p=patches(who,d);assert.equal(p.length,3);for(const c of p)assert.match(c,/^#[0-9a-f]{6}$/)}
})
test('the gear page says what is carried, what is locked, and when it is only to be read',()=>{
 const book:Book={};entry(book,'serin').xp=0
 const state:GearState={who:'serin',list:['serin','kesh'],book,dyes:book,free:true}
 let page=gearView(state)
 assert.match(page,/Rank 3/);assert.match(page,/Rank 9/);assert.match(page,/Rank 10/);assert.match(page,/Riding sword/);assert.match(page,/Deep blue/)
 assert.equal(page.match(/class="worn/g)?.length,2);assert.equal(page.match(/class="locked/g)?.length,5)
 Object.assign(entry(book,'serin'),{xp:summit,arm:2,dye:3})
 page=gearView(state);assert.doesNotMatch(page,/class="locked/);assert.match(page,/Choose/)
 page=gearView({...state,free:false,list:['serin']})
 assert.match(page,/Change gear between battles/);assert.doesNotMatch(page,/>Choose</);assert.doesNotMatch(page,/data-act="champion"/)
 assert.equal(page.match(/aria-disabled="true"/g)?.length,7)
 assert.match(faces(true),/aria-pressed="true"[^>]*>Gear/)
 assert.equal(weaponLabel('rusk',false,'Great yew').label,'Great yew');assert.equal(weaponLabel('serin',true,'Hall sword').swap,'<kbd>R</kbd> Hall sword')
})
