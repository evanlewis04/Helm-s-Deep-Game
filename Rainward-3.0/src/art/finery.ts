import { Forge, color, tint } from './mesh'
import { type Theme, grain, hide, oldGold } from './livery'
import { patch, ray, type Map2 } from './trim'

const {sin}=Math
export const saffron=color(0xc2873c)
export const madder=color(0x8c3f23)
export function skirt(g:Forge,t:Theme,s:number){
  if(!g.near||!t.hero||t.foe)return
  if(t.heavy){
    // Split copper-edged panels can separate when stepping onto a rung.
    const flap:Map2=(u,v)=>{
      const x=(u-.5)*(.182+.028*v)
      return [x-s*.021,-.329+.392*v+.024*(u-.5)**2,.163-.061*(2*u-1)**2-.012*v]
    }
    patch(g,8,4,flap,(u,v)=>grain(tint(madder,.814+.179*v),u,v,.142))
    for(const c of [.046,.106])patch(g,8,1,(u,v)=>{
      const p=flap(u,c+.036*v);p[2]+=.003
      return p
    },t.trim)
    for(const i of [-1,1])ray(g,(x,y)=>[x-s*.021,y,.169],t.trim,.024*i,-.189,.064,.016,i*.439)
  }else if(t.ranger){
    const y=-.264
    g.loft([[y,.096,.104],[y+.032,.095,.103]],hide,10,false,([x,y,z],a)=>[x,y+.036*sin(a),z])
    g.box([s*.092,y+.025,.012],[.015,.058,.049],oldGold)
  }
}
