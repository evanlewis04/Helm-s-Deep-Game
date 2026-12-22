import test from 'node:test'
import assert from 'node:assert/strict'
import {Battle} from '../src/sim/battle'
import {defaultMatch,face,turn} from '../src/sim/core'
import {shootAt,swing,updateShots} from '../src/sim/combat'
import {warningArc,warnings} from '../src/ui/threats'

function field(){
 const b=new Battle({...defaultMatch,side:'ash'},'breach')
 b.units.length=1
 const p=b.player
 p.place(0,0,-14,0);p.shield=0;b.faceYaw=0
 function attack(x:number,z:number,time:number){
   const u=b.create('warden',x,z)
   u.place(x,0,z,face(u,p));u.shield=0
   u.target=0;u.act('swing',1.13);u.actionTime=time
   return u
 }
 return {b,p,attack}
}
test('a draw and released arrow share one direction and a rising countdown until the sidestep',()=>{
 const {b,p,attack}=field()
 const u=attack(0,-24,0)
 u.act('shoot',1.15);u.actionTime=.6
 const cues=warnings(b)
 assert.equal(cues.length,1);assert.ok(cues[0].arrow)
 assert.ok(cues[0].left>.45&&cues[0].left<.55)
 assert.ok(Math.abs(cues[0].angle)>3)
 const hp=p.hp
 u.landed=true;shootAt(b,u,p)
 const now=warnings(b)
 assert.equal(now.length,1);assert.equal(now[0].from.id,u.id)
 assert.ok(now[0].progress>cues[0].progress&&now[0].left<cues[0].left)
 // The projectile can still hit even when its source has fallen.
 u.hp=0
 assert.equal(warnings(b).length,1)
 p.x+=3
 assert.equal(warnings(b).length,0)
 updateShots(b,1)
 assert.equal(p.hp,hp)
})
test('an ally keeps a neighboring swing busy until they leave the attack arc',()=>{
 const {b,p,attack}=field()
 const enemy=attack(0,-12.3,.41)
 const ally=b.create('raider',.73,-14)
 ally.place(.73,0,-14,0);ally.shield=0;enemy.target=ally.id
 assert.equal(warningArc(b,enemy),false)
 ally.z=-21
 assert.equal(warningArc(b,enemy),true)
 assert.equal(warnings(b)[0]?.from.id,enemy.id)
 const before=p.hp
 swing(b,enemy)
 assert.ok(p.hp<before)
 enemy.landed=true
 assert.equal(warnings(b).length,0)
})
test('the first strike leads the nearest one and the display merges one arc across the heading seam',()=>{
 const {b,attack}=field()
 const early=attack(.05,-16.1,.612)
 attack(-.05,-15.3,.592)
 attack(1.65,-14,.51)
 attack(-1.65,-14,.1)
 attack(0,-12.3,.22)
 const shown=warnings(b)
 assert.equal(shown.length,3);assert.equal(shown[0].from.id,early.id)
 for(const [i,a] of shown.entries())for(const c of shown.slice(i+1))assert.ok(Math.abs(turn(a.angle,c.angle))>=.7)
 assert.ok(shown[1].left>shown[0].left&&shown[2].left>shown[1].left)
 b.faceYaw=Math.PI
 assert.ok(Math.abs(warnings(b)[0].angle)<.04)
})
test('a cut that must end during a dodge or spawn protection cannot crowd out a real threat',()=>{
 const {b,p,attack}=field()
 attack(0,-12.3,.61)
 const later=attack(1.5,-14,.08)
 p.shield=.4
 assert.deepEqual(warnings(b).map(w=>w.from.id),[later.id])
 p.shield=0;p.evade=.32
 assert.deepEqual(warnings(b).map(w=>w.from.id),[later.id])
 p.evade=0
 assert.equal(warnings(b).length,2)
})
test('a sealed gate blocks false bow alerts and a fallen player gets a clear screen',()=>{
 const {b,p,attack}=field()
 p.place(-27,8,-4.55,0)
 const u=attack(-27,5.18,0)
 u.place(-27,8,5.18,Math.PI)
 u.act('shoot',1.15);u.actionTime=.75
 b.field.open=false
 assert.equal(warnings(b).length,0)
 b.field.open=true
 assert.ok(warnings(b)[0].arrow)
 p.hp=0
 assert.equal(warnings(b).length,0)
})
