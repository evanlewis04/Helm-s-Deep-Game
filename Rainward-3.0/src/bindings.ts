/** Which key does what. The game is written in terms of actions and of the
 * letters it began with, and this is the only place that knows what the
 * player has put in their stead. */
export const actions=['forward','back','left','right','sprint','evade','attack','heavy','block','ability','use','secondary','bow','mount','heroes','tree','map','view','height','mute','pause'] as const
export type Action=typeof actions[number]
export type Bindings=Record<Action,string[]>
export const names:Record<Action,string>={forward:'Move forward',back:'Move back',left:'Move left',right:'Move right',sprint:'Sprint or gallop',evade:'Dodge',
 attack:'Strike or fire',heavy:'Heavy blow',block:'Guard or focus',ability:'Special ability',use:'Climb, push, interact',secondary:'Regroup or slide',bow:'Switch weapon',mount:'Mount or dismount',
 heroes:'Lead a champion',tree:'Upgrades',map:'Show the map',view:'Camera distance',height:'Camera height',mute:'Mute',pause:'Pause'}
export const SLOTS=2
export const standard:Readonly<Bindings>={forward:['KeyW'],back:['KeyS'],left:['KeyA'],right:['KeyD'],sprint:['ShiftLeft','ShiftRight'],evade:['Space'],
 attack:['Mouse0','KeyJ'],heavy:['KeyC','KeyL'],block:['Mouse2','KeyK'],ability:['KeyQ'],use:['KeyE'],secondary:['KeyF'],bow:['KeyR'],mount:['KeyM'],
 heroes:['KeyH'],tree:['KeyB'],map:['KeyT'],view:['KeyV'],height:['KeyX'],mute:['KeyU'],pause:['KeyP']}
/** The pages listen for these by the letter they were written with. */
const system:Partial<Record<Action,string>>={heroes:'KeyH',tree:'KeyB',map:'KeyT',view:'KeyV',height:'KeyX',mute:'KeyU',pause:'KeyP'}
/** Always the same: out of a page, about in one, and the browser's own. */
const reserved=/^(Escape|Enter|NumpadEnter|Tab|Backspace|Arrow(Up|Down|Left|Right)|F\d+|Meta(Left|Right)|ContextMenu|CapsLock|NumLock|ScrollLock|PrintScreen|Pause|Control(Left|Right)|Alt(Left|Right)|Fn|Unidentified|)$/
export const allowed=(code:string)=>/^Mouse[0-4]$/.test(code)||/^[A-Z][A-Za-z0-9]+$/.test(code)&&!reserved.test(code)&&!code.startsWith('Mouse')
const copy=(b:Readonly<Bindings>):Bindings=>Object.fromEntries(actions.map(a=>[a,[...b[a]]])) as Bindings
export const keys:Bindings=copy(standard)
/** Actions that came after players had begun to keep their own keys, and what
 * such an action takes if its first key is already in use. */
const later:Action[]=['height'],spare=['KeyX','KeyZ','KeyN','KeyO','KeyY','KeyG','KeyI',...'1234567890'].map(k=>k.length>1?k:'Digit'+k)
/** Anything the browser kept, made playable: every action has a key, and no key two actions. */
export function readKeys(raw:unknown):Bindings{
 const saved=(raw&&typeof raw==='object'?raw:{}) as Record<string,unknown>,out=copy(standard),taken=new Set<string>()
 const mine=new Set<Action>()
 for(const a of actions){
   const list=saved[a]
   if(!Array.isArray(list))continue
   const good=list.filter((c):c is string=>typeof c==='string'&&allowed(c)&&!taken.has(c)).filter((c,i,l)=>l.indexOf(c)===i).slice(0,SLOTS)
   if(!good.length)continue
   out[a]=good;mine.add(a);good.forEach(c=>taken.add(c))
 }
 for(const a of actions)if(!mine.has(a)){
   out[a]=standard[a].filter(c=>!taken.has(c))
   if(!out[a].length&&later.includes(a))out[a]=spare.filter(c=>!taken.has(c)).slice(0,1)
   if(!out[a].length)return copy(standard)
   out[a].forEach(c=>taken.add(c))
 }
 return out
}
let version=0
export function load(b:Bindings){for(const a of actions)keys[a]=[...b[a]];version++}
export const reset=()=>load(standard)
export const changed=()=>actions.some(a=>keys[a].join()!==standard[a].join())
/** Put a key on an action. If another action had it, that one gets the old key
 * in return, or lets go of its spare one. from: the action that gave it up. */
export function bind(a:Action,slot:number,code:string):{done:boolean;from:Action|null}{
 if(!allowed(code))return {done:false,from:null}
 const at=keys[a].indexOf(code),old=keys[a][slot]
 if(at>=0){
   if(at!==slot&&old){keys[a][at]=old;keys[a][slot]=code}
   version++;return {done:true,from:null}
 }
 const from=actions.find(o=>keys[o].includes(code))??null
 if(from){
   const i=keys[from].indexOf(code)
   if(old)keys[from][i]=old
   else if(keys[from].length>1)keys[from].splice(i,1)
   else return {done:false,from}
 }
 keys[a][Math.min(slot,keys[a].length)]=code
 version++;return {done:true,from}
}
/** What a pressed key means to the pages. A letter that has been given
 * another task no longer opens the page it once did. */
export function canonical(code:string){
 for(const a in system)if(keys[a as Action].includes(code))return system[a as Action]!
 return Object.values(system).includes(code)?'Taken':code
}
// ---- What to call them ----
export type Device='keys'|'xbox'|'sony'
export let device:Device='keys'
export function setDevice(d:Device){if(d===device)return false;device=d;version++;return true}
const pad:Record<Action|'look'|'move',[xbox:string,sony:string]>={move:['Left stick','Left stick'],look:['Right stick','Right stick'],forward:['Left stick','Left stick'],back:['Left stick','Left stick'],left:['Left stick','Left stick'],right:['Left stick','Left stick'],
 sprint:['LS','L3'],evade:['A','✕'],attack:['RT','R2'],heavy:['RB','R1'],block:['LT','L2'],ability:['LB','L1'],use:['X','□'],secondary:['B','○'],bow:['Y','△'],mount:['D-pad ↓','D-pad ↓'],
 heroes:['D-pad ↑','D-pad ↑'],tree:['D-pad →','D-pad →'],map:['D-pad ←','D-pad ←'],view:['RS','R3'],height:['View','Create'],mute:['Mute','Mute'],pause:['Menu','Options']}
const marks:Record<string,string>={Mouse0:'LMB',Mouse1:'MMB',Mouse2:'RMB',Mouse3:'Mouse 4',Mouse4:'Mouse 5',Space:'Space',ShiftLeft:'Shift',ShiftRight:'Shift',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',
 Semicolon:';',Quote:"'",Backquote:'`',Backslash:'\\',Comma:',',Period:'.',Slash:'/',IntlBackslash:'\\',PageUp:'Page Up',PageDown:'Page Down',Delete:'Del',Insert:'Ins'}
export const codeName=(code:string)=>marks[code]??code.replace(/^Key|^Digit/,'').replace(/^Numpad/,'Num ')
const first=(a:Action)=>device==='keys'?codeName(keys[a][0]):pad[a][device==='sony'?1:0]
/** The labels the game was written with, and the action behind each. */
const written:Record<string,Action>={LMB:'attack',RMB:'block',K:'block',J:'attack',C:'heavy',L:'heavy',Q:'ability',E:'use',F:'secondary',R:'bow',M:'mount',H:'heroes',B:'tree',T:'map',V:'view',X:'height',U:'mute',P:'pause',W:'forward',A:'left',S:'back',D:'right',Shift:'sprint',Space:'evade'}
export function label(name:string):string{
 if(name==='Esc')return device==='keys'?'Esc':first('pause')
 if(device==='keys'){
   // Both keys of a pair are named where the game was written with both.
   if(name==='K')return keys.block.includes('KeyK')?'K':codeName(keys.block.at(-1)!)
 }
 const a=written[name]
 return a?first(a):device==='keys'?name:({Arrows:'D-pad',Enter:first('evade'),G:first('use'),Backspace:first('bow')} as Record<string,string>)[name]??name
}
const told=new Map<string,string>();let toldFor=-1
/** A line of play with the player's own keys in it. The letters stand after a
 * word such as Press or Hold, or alone at the start of a phrase. */
export function say(text:string):string{
 if(toldFor!==version){told.clear();toldFor=version}
 let out=told.get(text)
 if(out===undefined){
   out=text.replace(/\bWASD\b/g,()=>device!=='keys'?pad.move[0]:[keys.forward,keys.left,keys.back,keys.right].every(k=>k[0].startsWith('Key'))?codeName(keys.forward[0])+codeName(keys.left[0])+codeName(keys.back[0])+codeName(keys.right[0]):[keys.forward,keys.left,keys.back,keys.right].map(k=>codeName(k[0])).join(' '))
     .replace(/\bMouse(?=  Look)/g,()=>device==='keys'?'Mouse':pad.look[0])
     .replace(/\bK or RMB\b/g,()=>device==='keys'&&keys.block.length>1?codeName(keys.block[1])+' or '+codeName(keys.block[0]):first('block'))
     .replace(/\b(LMB|RMB|Shift|Space)\b/g,(_,k)=>label(k))
     .replace(/((?:^|[/·+.]\s+)|\b(?:[Pp]ress|[Hh]old|[Uu]se)\s+(?:<em>)?)([QEHBCFRKMTUVWS])(?=$|<\/em>|[ .,](?!\.))/g,(_,lead,k)=>lead+label(k))
   if(told.size>900)told.clear()
   told.set(text,out)
 }
 return out
}
export const wording=()=>version
/** What the controls do, for the field guide, in the player's own keys. */
export function guide():[string,string][]{
 const both=(a:Action)=>device==='keys'?[...new Set(keys[a].map(codeName))].join(' / '):first(a),p=device!=='keys'
 return [
  [p?pad.move[0]:[keys.forward,keys.left,keys.back,keys.right].map(k=>codeName(k[0])).join(' '),'Move relative to the camera'],[p?pad.look[0]:'Mouse / arrows','Look · '+first('view')+' distance · '+first('height')+(p?'':' or wheel')+' height'],
  [both('sprint'),p?'Sprint or gallop. Click once to keep running.':'Sprint or gallop'],[both('evade'),'Dodge in your movement direction'],
  [both('attack'),'Strike or fire. Hold to chain attacks.'],[both('heavy'),'Heavy blow. Breaks a guard and dents iron, for more breath.'+(p?'':' '+first('sprint')+' and strike does it too, standing still.')],
  [both('block'),'Guard, parry on timing, or zoom a bow'],[both('bow'),'Switch between blade and bow'],
  [both('use'),'Climb a ladder. Hold to raise, repel or interact.'],[first('sprint')+' + '+first('use'),'Drop over the open parapet'],[both('ability'),'Use your fighter’s special ability'],
  [both('heroes'),'Spend renown to lead a champion'],[both('tree'),'Open your champion’s upgrades'],[both('secondary'),'Regroup, or slide facing downhill as Liswen'],[both('mount'),'Mount or dismount after the horn'],
  p?[first('map'),'Show or hide the map']:[first('map')+' / '+first('mute'),'Show or hide the map  /  Mute the sound'],[p?first('pause'):'Esc / '+first('pause'),'Pause, restart or adjust settings']]
}
