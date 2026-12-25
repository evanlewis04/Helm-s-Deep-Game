import test from 'node:test'
import assert from 'node:assert/strict'
import {actions,allowed,bind,canonical,guide,keys,label,load,readKeys,reset,say,setDevice,standard,type Action} from '../src/bindings'
import {Pad,brand,layout,nextOf,stick} from '../src/pad'
import {phases,soldier} from '../src/sim/core'
import {Battle} from '../src/sim/battle'

const whole=()=>{
 const all=actions.flatMap(a=>keys[a])
 assert.equal(new Set(all).size,all.length,'no key does two things');for(const a of actions)assert.ok(keys[a].length>=1&&keys[a].length<=2,a)
}
test('keys change places and no action is ever left without one',()=>{
 reset()
 assert.deepEqual(bind('ability',0,'KeyG'),{done:true,from:null});assert.deepEqual(keys.ability,['KeyG'])
 assert.deepEqual(bind('use',0,'KeyF'),{done:true,from:'secondary'});assert.deepEqual(keys.secondary,['KeyE'])
 // The spare key of the blow may go. The last one of an action may not, unless it gets another.
 assert.equal(bind('bow',1,'KeyJ').done,true);assert.deepEqual(keys.attack,['Mouse0'])
 assert.deepEqual(bind('use',1,'KeyM'),{done:false,from:'mount'});assert.deepEqual(keys.mount,['KeyM'])
 assert.equal(bind('attack',0,'Mouse0').done,true);assert.deepEqual(keys.attack,['Mouse0'])
 for(const no of ['Escape','Enter','Tab','Backspace','ArrowUp','F5','F11','ControlLeft','MetaLeft','','Mouse7','__proto__'])assert.equal(allowed(no),false,no)
 whole()
 // A thousand changes of mind.
 let n=7;const pick=(k:number)=>(n=(n*1103515245+12345)&0x7fffffff)%k,pool=['KeyA','KeyG','KeyZ','Mouse3','Digit4','Space','KeyE','KeyW','ShiftLeft','Numpad5','KeyP']
 for(let i=0;i<1000;i++){bind(actions[pick(actions.length)],pick(2),pool[pick(pool.length)]);whole()}
 reset();assert.deepEqual({...keys},{...standard})
})
test('kept keys are read with care',()=>{
 for(const bad of [null,7,'x',[],{attack:'KeyA'},{attack:[]},{attack:['Escape',3]}])assert.deepEqual(readKeys(bad),standard)
 const mine=readKeys({attack:['KeyG','KeyG','KeyZ'],heroes:['KeyG'],use:['KeyX']});load(mine);whole()
 assert.deepEqual([mine.attack,mine.use],[['KeyG','KeyZ'],['KeyX']])
 // Two actions that cannot both be played: everything as it was at first.
 assert.deepEqual(readKeys({attack:['KeyH']}),standard)
 load(readKeys(JSON.parse(JSON.stringify(mine))));assert.deepEqual({...keys},mine);reset()
})
test('keys kept before the camera height had one are all still there',()=>{
 const {height:_,...old}=JSON.parse(JSON.stringify(standard)) as Record<string,string[]>
 assert.deepEqual(readKeys(old),standard)
 const mine=readKeys({...old,use:['KeyX'],bow:['KeyZ','KeyE']});load(mine);whole()
 assert.deepEqual([mine.use,mine.bow,mine.height],[['KeyX'],['KeyZ','KeyE'],['KeyN']]);reset()
})
test('a page opens with its new key and no longer with the old one',()=>{
 reset();bind('heroes',0,'KeyY')
 assert.deepEqual([canonical('KeyY'),canonical('KeyH'),canonical('KeyB'),canonical('Escape')],['KeyH','Taken','KeyB','Escape']);reset()
})
test('what the game says names the player’s own keys',()=>{
 reset()
 assert.equal(say('Hold E to climb. Press F to regroup.'),'Hold E to climb. Press F to regroup.')
 bind('use',0,'KeyG');bind('secondary',0,'Mouse4')
 assert.equal(say('Hold E to climb. Press F to regroup.'),'Hold G to climb. Press Mouse 5 to regroup.')
 assert.equal(say('E · Ladder'),'G · Ladder');assert.equal(say('East of the Eored'),'East of the Eored')
 reset();setDevice('xbox');assert.equal(say('Hold E to climb.'),'Hold X to climb.');assert.equal(label('Esc'),'Menu')
 setDevice('sony');assert.equal(label('Q'),'L1');assert.ok(guide().every(r=>r.every(Boolean)));setDevice('keys')
 // With the first keys, every line the battle speaks comes out as it was written.
 for(const side of ['ward','ash'] as const)for(const phase of phases){
   const b=new Battle({side,mode:side==='ward'?'chronicle':'conquest',length:'full',seed:7,density:1,saga:true,book:{}},phase,soldier(side))
   for(let i=0;i<60;i++)b.step()
   for(const t of [b.d.objective().hint,b.usePrompt,b.toast.text,b.d.objective().label])assert.equal(say(t),t)
 }
})
const made=(over:Partial<{index:number;id:string;axes:number[];down:number[]}>={})=>({id:over.id??'Xbox',index:over.index??0,connected:true,mapping:'standard',axes:over.axes??[0,0,0,0],
 buttons:Array.from({length:17},(_,i)=>({pressed:!!over.down?.includes(i),value:+!!over.down?.includes(i),touched:false}))}) as unknown as Gamepad
test('a stick at rest is still, and one pushed home is full in every direction',()=>{
 assert.deepEqual(stick(.1,-.1),{x:0,y:0});assert.deepEqual(stick(NaN,0),{x:0,y:0})
 for(let a=0;a<6.3;a+=.3){const s=stick(Math.cos(a),Math.sin(a));assert.ok(Math.abs(Math.hypot(s.x,s.y)-1)<1e-9)}
 assert.ok(stick(.5,0,.14,1.9).x<.25,'a short throw aims finely')
})
test('a button counts once, and one held through a page not until let go',()=>{
 let list:(Gamepad|null)[]=[];const p=new Pad(()=>list)
 assert.equal(p.read(),null);assert.equal(p.here,false)
 list=[made({down:[0]})];assert.deepEqual(p.read()!.pressed,[0]);assert.deepEqual(p.read()!.pressed,[]);assert.equal(p.read()!.down[0],true)
 p.settle();assert.equal(p.read()!.down[0],false)
 list=[made()];p.read();list=[made({down:[0]})];assert.deepEqual([p.read()!.pressed,p.read()!.down[0]],[[0],true])
 // A second one takes over when it is touched, and not before.
 list=[made(),made({index:1,id:'DualSense Wireless Controller'})];assert.equal(p.read()!.id,'Xbox')
 list=[made(),made({index:1,id:'DualSense Wireless Controller',down:[2]})];assert.equal(brand(p.read()!.id),'sony')
 for(const id of ['Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)','Xbox 360 Controller (XInput STANDARD GAMEPAD)','Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)'])assert.equal(brand(id),'xbox',id)
 assert.equal(brand('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)'),'sony')
 list=[];assert.equal(p.read(),null)
 assert.equal(new Pad(()=>{throw Error('blocked')}).read(),null)
})
test('every button does one thing, and the arrows find the next place',()=>{
 const used=Object.values(layout);assert.equal(new Set(used).size,used.length)
 const need:Action[]=actions.filter(a=>!['forward','back','left','right','mute'].includes(a));assert.deepEqual(need.filter(a=>layout[a]===undefined),[])
 const grid=[0,1,2].flatMap(y=>[0,1,2].map(x=>({x:x*100,y:y*40})))
 assert.equal(nextOf(grid[4],grid,0,1),7);assert.equal(nextOf(grid[4],grid,-1,0),3);assert.equal(nextOf(grid[0],grid,0,-1),-1)
})
