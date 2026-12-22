import {at,face,sq,type Fighter,type Pt,type Side} from './core'
import {onRoad,road,roadX,roadScale} from './roads'
import {KEEP} from './field'

/** Return along the normal path to the keep, then spread into files on
 * its flat east apron. The horn blocks the west side. Everyone in this
 * rectangle has a direct walk to their post without a new flow field. */
export function guardPost(u:Fighter):Pt{
 if(u.x> -20||u.x< -28.9||u.z< -28.3||u.z> -18)return KEEP
 const slot=Math.floor(u.id/10)*3+u.id%10-7
 return at(-22.52-(slot%5)*1.29,-26.6+(Math.floor(slot/5)%6)*1.46)
}
import type {Battle} from './battle'

/** A new banner formation assembles behind its route when the opposing
 * player is holding its normal start. Keep the formation on the same
 * walkable path, including when it starts on a wall or bridge. A soldier
 * already present can still take up the banner in place. */
export function convoyPost(b:Battle,side:Side,requested:Pt,origin:Pt,to:Pt){
 const f=b.field,p=b.player
 const distance=sq(p,requested),height=f.height(requested.x,requested.z)
 if(side===p.side||distance>=18**2||Math.abs(height-p.y)>3.1)return requested
 const occupied=(q:Pt,y:number)=>b.units.some(v=>v.alive&&Math.abs(v.y-y)<2.25&&sq(q,v)<(side!==v.side?6.25:v.mounted?3.1:1.61))
 if(distance>=12.35**2&&!occupied(requested,height))return requested
 const back=face(to,origin)
 const startHeight=f.height(origin.x,origin.z)
 let best:Pt|null=null,score=Infinity
 for(let ring=1;ring<=10;ring++){
   const r=ring*1.73
   if(r*r>score)break
   for(let i=0;i<32;i++){
     const a=back+i*Math.PI/16
     const q={x:requested.x+Math.sin(a)*r,z:requested.z+Math.cos(a)*r}
     if(!f.walkable(q.x,q.z)||sq(p,q)<12.35**2)continue
     const y=f.height(q.x,q.z)
     if(Math.abs(y-startHeight)>3.3||!f.clear(origin,q))continue
     const value=r*r+36*(1-Math.cos(a-back))
     if(value>=score)continue
     if(occupied(q,y))continue
     best=q;score=value
   }
 }
 return best
}

/** Validate the *final* spot on the map, including any alternate rally
 * ground. Earlier arrivals in a single tick already reserve their space.
 * A deterministic low-discrepancy search leaves the combat RNG alone. */
export function reservePoint(b:Battle,u:Pick<Fighter,'side'|'id'>,x:number,z:number){
 const field=b.field,ward=u.side==='ward',ridge=b.phase==='dawn'
 const bridge=onRoad(x,z)
 const stair=ward&&z===-13&&x> -15
 const hostile=b.player.side!==u.side,avoid=hostile?144:54
 const free=(cx:number,cz:number)=>{
   if(!field.walkable(cx,cz))return false
   const y=field.height(cx,cz)
   if(sq(b.player,{x:cx,z:cz})<avoid)return false
   for(const v of b.units){
     if(v===u||!v.alive||Math.abs(v.y-y)>2.42)continue
     const d=(cx-v.x)**2+(cz-v.z)**2
     if(d<(v.side!==u.side?11.56:v.mounted?3.45:1.52))return false
   }
   return true
 }
 if(free(x,z))return {x,z}
 const seed=u.id*.618034+b.tick*.013373
 for(let j=1;j<=38;j++){
   const a=seed+j*.754877666,bias=seed*.54+j*.569840291
   const s=a-Math.floor(a),t=bias-Math.floor(bias)
   let cx:number,cz:number
   if(j<=10){
     cz=z+(t-.5)*(stair?9:7)
     cx=stair?x+(s-.5)*4.36:bridge?road(cz,3.86-s*7.55).x:x+(s-.5)*8.75
     if(bridge&&cz<4.97||!bridge&&!ridge&&Math.abs(field.height(x,z)-field.height(cx,cz))>2.68)continue
   }else if(!ward){
     cx=(j<23?x:0)+(s-.5)*(j<23?19:74)
     cz=ridge?60+t*26:40+t*16
   }else if(ridge){
     cx=14-s*49;cz=71+t*22
   }else if(stair&&j<20){
     cx=(x>0?-10:37)+(s-.5)*4.4;cz=-17+t*8
   }else if(b.phase==='breach'&&!b.d.held&&j<25){
     cx=34-s*44;cz=-33+t*8
   }else{
     cx=-20.86-s*16.1;cz=-32.64+t*25
   }
   if(free(cx,cz))return {x:cx,z:cz}
 }
 // In a saturated staging area let the following wave make room.
 return null
}

/** Keep the assigned file when an opponent is standing in the path of
 * the counterattack or the ride-out. Move that file back down its road.
 * In an occupied court, fall back to the normal reinforcement search. */
export function wavePost(b:Battle,side:Side,x:number,z:number,unit?:Fighter){
 const hostile=b.player.side!==side
 const spacing=hostile?12.4:1.9
 const dz=side==='ward'?-2.2:2.2
 const offset=(x-roadX(z))/roadScale(z)
 for(let step=0;step<14;step++){
   const q=onRoad(x,z)?road(z+step*dz,offset):at(x,z+step*dz)
   if(q.z< -33||q.z>54||!b.field.walkable(q.x,q.z))continue
   if(sq(q,b.player)<spacing*spacing)continue
   if(!step&&!b.units.some(v=>v!==unit&&v.alive&&(v.company==='column'||v.company==='sally'||v.company==='reserve')&&sq(v,q)<2.67))return q
   const y=b.field.height(q.x,q.z)
   if(side==='ward'&&y<7)continue
   if(b.units.some(v=>v!==unit&&v.alive&&Math.abs(v.y-y)<2.4&&sq(v,q)<(side===v.side?2.73:10.24)))continue
   return q
 }
 return reservePoint(b,unit??{side,id:b.units.length},x,z)
}
