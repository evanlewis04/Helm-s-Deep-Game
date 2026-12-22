/** Looted, reforged and home-made. Every hilt sits at the origin of the hand
 * with the working end along +Y, so any of these can follow the same swing. */
import {type Forge,type V,type C,type Ring,color,tint,TAU} from './mesh'
import {type Theme,grain,strap,leather,hide,bone,oldGold,iron,oak,haft,light,core,LEATHER} from './livery'
import {patch,path,plaque,ray} from './trim'
import {pick} from './dress'
const {sin,cos,abs,max,PI}=Math
const black=color(0x33363a,.7),worn=color(0x85837e,.71),keen=color(0xb9bcbb,.72),rust=color(0x6d4431,.4)
const stone=color(0x77736a,.05),pitch=color(0x1c1614,LEATHER),hemp=color(0xa08a63)

/** Flat steel from a list of [y, back edge, cutting edge]. */
function blade(g:Forge,rows:[number,number,number][],thick:number,body:C,edge=keen){
  const cuts=g.near?[0,.2,.5,.8,1]:[0,.6,1],deep=g.near?[0,.8,1,.72,0]:[0,1,0]
  const dye=g.near?[tint(body,.8),body,tint(body,1.18),edge]:[body,edge]
  for(const s of [-1,1])for(let h=1;h<rows.length;h++)for(let i=0;i<cuts.length-1;i++){
    const p=(r:number,k:number):V=>{
      const [y,l,e]=rows[r]
      return [l+(e-l)*cuts[k],y,s*thick*deep[k]*(r===rows.length-1?.15:1)]
    }
    const c=g.near?grain(dye[i],h*1.7+i,h*3+i,.3):dye[i]
    if(s>0)g.quad(p(h-1,i),p(h-1,i+1),p(h,i+1),p(h,i),c)
    else g.quad(p(h-1,i),p(h,i),p(h,i+1),p(h-1,i+1),c)
  }
}
function grip(g:Forge,low:number,high:number,r:number,wood=haft,wrap=hide){
  g.beam([0,low,0],[0,high,0],r,wood,g.near?8:4)
  if(!g.near)return
  for(let i=-4;i<=4;i++)g.loft([[i*.027,r+.003,r+.003],[i*.027+.017,r+.004,r+.004]],i%3?wrap:strap,7,false,([x,y,z],a)=>[x,y+.007*sin(a),z])
  g.beam([0,low-.012,0],[0,low+.03,0],r*1.5,worn,7,r*1.15)
}
const band=(g:Forge,y:number,r:number,h=.024,c=worn)=>g.near&&g.loft([[y,r,r],[y+.004,r+.005,r+.005],[y+h,r+.004,r+.004]],c,8,false)

// One hand.
function mace(g:Forge,top=.8,size=1){
  grip(g,-.17,top-.02,.019)
  const n=g.near?6:4,y=top-.115
  for(let i=0;i<n;i++){
    const a=i*TAU/n
    g.basis([0,y,0],[sin(a),0,cos(a)],[0,1,0],[cos(a),0,-sin(a)],()=>
      plaque(g,[[.012,-.088],[.05*size,-.075],[.098*size,-.01],[.062*size,.07],[.012,.092]],.008,.016,black,.16,worn))
  }
  g.beam([0,y-.1,0],[0,y+.11,0],.029*size,black,g.near?9:4,.022)
  g.beam([0,y+.1,0],[0,top+.09,0],.02,worn,g.near?6:3,.001)
  band(g,.13,.021);band(g,y-.13,.027)
}
function falchion(g:Forge,long=1){
  grip(g,-.15,.12,.02)
  blade(g,[[.115,-.03,.036],[.24*long,-.034,.052],[.5*long,-.032,.082],[.66*long,-.03,.118],[.76*long,-.012,.127],[.86*long,.06,.098]],.012,tint(black,1.5))
  if(!g.near){g.box([0,.115,0],[.16,.03,.04],worn);return}
  g.loft([[.1,.075,.03],[.118,.085,.033],[.132,.06,.026]],grain(worn,1,2,.2),10)
  path(g,[[.07,.11,0],[.095,.02,0],[.06,-.09,0],[.01,-.14,0]],[.01,.009,.009,.007],black,6)
  for(let i=0;i<4;i++)g.ball([-.012,.27+.095*i,0],[.009,.009,.017],oldGold,6,3)
}
function warpick(g:Forge){
  grip(g,-.18,.77,.019)
  g.beam([0,.6,0],[0,.79,0],.031,black,g.near?8:4)
  path(g,[[.02,.7,0],[.1,.715,0],[.19,.69,0],[.262,.63,0]],[.034,.031,.021,.001],tint(black,1.4),g.near?6:4)
  g.loft([[.655,.03,.03,0,-.07],[.745,.03,.03,0,-.07]],worn,4)
  g.box([-.055,.7,0],[.075,.05,.05],black);g.box([-.1,.7,0],[.025,.082,.08],worn)
  if(g.near){for(const y of [.6,.655,.745])band(g,y,.031);g.beam([0,.785,0],[0,.88,0],.013,worn,6,.001)
    for(const s of [-1,1])g.box([0,.5,s*.02],[.022,.22,.006],black)}
}
function hatchet(g:Forge){
  grip(g,-.16,.66,.018,oak)
  plaqueHead(g,.575,1)
}
/** Bearded axe head at height y. */
function plaqueHead(g:Forge,y:number,k:number){
  for(const s of [-1,1])g.basis([0,y,0],[1,0,0],[0,1,0],[0,0,1],()=>{
    const z=s*.017*k,o:[number,number][]=[[-.034,.035],[.09,.042],[.155,.092],[.193,.055],[.2,-.06],[.165,-.165],[.12,-.155],[.108,-.07],[.05,-.04],[-.034,-.035]]
    const at=(p:[number,number],e:number):V=>[p[0]*k,p[1]*k,z*e]
    const mid:V=[.05*k,.0,z],fan=o.map((p,i)=>at(p,i>=2&&i<=5?.02:i===1||i===6?.55:1))
    for(let i=0;i<o.length;i++){
      const a=fan[i],b=fan[(i+1)%o.length],c=i>=2&&i<5?keen:grain(tint(black,1.5),i,s,.2)
      if(s<0)g.tri(mid,a,b,c);else g.tri(mid,b,a,c)
    }
  })
  g.loft([[y-.05*k,.032*k,.026*k],[y+.05*k,.032*k,.026*k]],black,g.near?8:4)
  if(g.near){band(g,y+.05*k,.028*k,.02);band(g,y-.075*k,.026*k,.02);ray(g,(a,b)=>[a,b,.0175*k],oldGold,.075*k,y+.01,.03*k,.009*k,.6)}
}
function sickle(g:Forge){
  grip(g,-.15,.25,.018,oak)
  const arc=(u:number):V=>{const a=-.5+3.3*u;return [.17-.185*cos(a)*(1-.12*u),.33+.21*sin(a)+.17*u,0]}
  const rows=g.near?13:6
  for(const s of [-1,1])for(let i=0;i<rows;i++){
    const u=i/rows,v=(i+1)/rows,w=(q:number)=>.047*(1-q**3)+.002
    const inner=(q:number):V=>{const p=arc(q),c:V=[.17,.39,0],l=Math.hypot(c[0]-p[0],c[1]-p[1])||1;return [p[0]+(c[0]-p[0])/l*w(q),p[1]+(c[1]-p[1])/l*w(q),0]}
    const a=arc(u),b=arc(v),c=inner(v),d=inner(u),m=(p:V,q:V):V=>[(p[0]+q[0])/2,(p[1]+q[1])/2,s*.008]
    if(s>0){g.quad(a,b,m(b,c),m(a,d),black);g.quad(m(a,d),m(b,c),c,d,keen)}
    else{g.quad(a,m(a,d),m(b,c),b,black);g.quad(m(a,d),d,c,m(b,c),keen)}
  }
  band(g,.19,.022)
}
function nailclub(g:Forge,top=.72,r=.05){
  const n=g.near?10:5
  g.loft([[-.16,.021,.021],[.1,.022,.021],[top*.6,r*.72,r*.7],[top*.85,r,r*.96],[top*.97,r*.9,r*.86],[top,r*.5,r*.5]],(a,h)=>grain(tint(oak,.8+.1*h),a,h,.38),n,true,
    ([x,y,z],a,h)=>[x+.01*sin(h*2.1),y,z+.008*cos(h*1.7+a)])
  if(g.near)for(let i=-3;i<=3;i++)g.loft([[i*.028,.024,.024],[i*.028+.018,.025,.025]],i%2?hide:strap,7,false)
  const count=g.near?13:5
  for(let i=0;i<count;i++){
    const a=i*2.399,y=top*(.62+.33*((i*.618)%1)),x=sin(a),z=cos(a)
    g.beam([x*r*.6,y,z*r*.6],[x*r*1.9,y+.012,z*r*1.9],r*.14,i%4?worn:rust,g.near?5:3,.0008)
  }
  if(g.near)for(const y of [.56,.92])g.loft([[top*y,r*1.02,r],[top*y+.022,r*1.06,r*1.03]],black,n,false)
}
function shortspear(g:Forge,top=1.02){
  g.beam([0,-.46,0],[0,top-.2,0],.015,oak,g.near?7:4,.014)
  if(g.near){for(let i=-3;i<=3;i++)g.loft([[i*.026,.018,.018],[i*.026+.015,.019,.019]],hide,7,false)
    for(let i=0;i<6;i++)g.beam([0,top-.27+.013*i,0],[0,top-.261+.013*i,0],.021,i%2?hemp:strap,7)}
  blade(g,[[top-.22,-.012,.012],[top-.17,-.041,.041],[top-.1,-.03,.034],[top,-.001,.001]],.011,tint(black,1.7))
}
function sawknife(g:Forge){
  grip(g,-.12,.09,.017)
  blade(g,[[.08,-.02,.026],[.2,-.025,.034],[.27,-.028,.056],[.28,-.028,.034],[.36,-.03,.062],[.37,-.03,.038],[.45,-.028,.064],[.46,-.028,.042],[.56,-.01,.066],[.66,.055,.062]],.009,tint(black,1.7))
  g.box([0,.088,0],[.1,.02,.03],rust)
}
function torch(g:Forge){
  // Rag, tar and a wire cage. Bright enough to read a face by.
  g.beam([0,-.2,0],[0,.31,0],.016,oak,g.near?7:4,.02)
  g.loft([[.27,.028,.028],[.31,.043,.043],[.38,.046,.046],[.42,.03,.03]],(a,h)=>grain(pitch,a,h,.4),g.near?10:5)
  const flames=g.near?9:4
  for(let i=0;i<flames;i++){
    const a=i*2.399,r=.028*Math.sqrt((i+.5)/flames),h=.17+.07*sin(i*2.7)
    path(g,[[r*sin(a),.37,r*cos(a)],[r*1.7*sin(a+.3),.43,r*1.7*cos(a+.3)],[r*.9*sin(a+.8),.43+h*.6,r*.9*cos(a+.8)],[r*.4*sin(a),.43+h,r*.4*cos(a)-.02]],[.018,.023,.013,.001],i%3?light:core,g.near?6:3)
  }
  if(g.near)for(let i=0;i<4;i++){const a=i*TAU/4;path(g,[[.02*sin(a),.25,.02*cos(a)],[.056*sin(a),.34,.056*cos(a)],[.05*sin(a),.42,.05*cos(a)]],.0045,black,4)}
}

// Two hands. The rear grip is .203 below the origin.
function shaft(g:Forge,top:number,r=.024,wood=oak){
  g.beam([0,-.33,0],[0,top,0],r,wood,g.near?9:4,r*1.06)
  if(!g.near)return
  for(const c of [-.2,.02])for(let i=-3;i<=3;i++)g.loft([[c+i*.024,r+.003,r+.003],[c+i*.024+.015,r+.004,r+.004]],i%3?leather:hide,8,false,([x,y,z],a)=>[x,y+.006*sin(a),z])
  g.beam([0,-.35,0],[0,-.31,0],r*1.5,worn,8)
}
function longaxe(g:Forge){
  shaft(g,.82);plaqueHead(g,.7,1.5)
  if(!g.near)return
  for(const s of [-1,1])g.box([0,.48,s*.025],[.024,.28,.006],black)
  for(let i=0;i<3;i++)path(g,[[0,.575,.0],[-.05,.53-.02*i,.02*i-.02],[-.07-.01*i,.44-.03*i,.03*i-.03]],[.004,.016,.001],i%2?bone:hemp,4)
}
function scythe(g:Forge){
  shaft(g,.86,.022,color(0x6d4a2c,-3))
  blade(g,[[.6,-.04,.03],[.68,-.045,.05],[.82,-.035,.075],[.98,.0,.1],[1.1,.055,.13],[1.17,.14,.146]],.012,tint(black,1.6))
  if(g.near)for(let i=0;i<8;i++)g.beam([-.004,.59+.03*i,0],[-.004,.602+.03*i,0],.03,i%2?hemp:strap,8)
}
function stonehammer(g:Forge){
  shaft(g,.8)
  g.basis([0,.7,0],[0,-1,0],[1,0,0],[0,0,1],()=>
    g.loft([[-.19,.05,.06],[-.15,.082,.085],[-.02,.075,.078],[.12,.09,.095],[.19,.082,.08],[.215,.045,.05]],(a,h)=>grain(tint(stone,.85+.3*abs(sin(3*a+h))),a,h,.4),g.near?11:6,true,([x,y,z],a,h)=>[x+.006*sin(4*a+h),y,z+.006*cos(5*a)]))
  if(!g.near)return
  for(const s of [-1,1])for(let i=0;i<4;i++)path(g,[[s*.045,.62,.02*i-.03],[s*(.05+.01*i),.7,.085],[-s*.03,.79,.02*i-.03]],.0085,hide,5)
}
/** What a mauler carries. */
function block(g:Forge){
  shaft(g,.86,.028)
  g.box([.01,.74,0],[.4,.215,.2],tint(black,1.2))
  if(!g.near){g.box([.225,.74,0],[.035,.24,.225],worn);return}
  for(const s of [-1,1]){
    g.box([.01+s*.205,.74,0],[.032,.246,.228],grain(worn,s,1,.2))
    for(let i=0;i<4;i++)g.beam([.01+s*.22,.68+.12*(i%2),.06*(i<2?-1:1)],[.01+s*.275,.68+.12*(i%2),.06*(i<2?-1:1)],.026,worn,5,.002)
    plaque(g,[[-.09,.67],[.1,.67],[.1,.81],[-.09,.81]],.106,.01,black,.1,rust)
  }
  for(const y of [.6,.855])g.beam([0,y,0],[0,y+.034,0],.052,black,9)
}
function hewer(g:Forge){
  shaft(g,.34,.026)
  blade(g,[[.24,-.05,.05],[.33,-.062,.09],[.62,-.064,.15],[.8,-.06,.185],[.93,-.056,.19],[.955,.02,.17]],.017,tint(black,1.35))
  if(!g.near)return
  g.beam([0,.22,0],[0,.27,0],.055,worn,8)
  for(let i=0;i<4;i++)g.ball([-.03,.4+.13*i,0],[.014,.014,.022],rust,6,4)
  // The hole that hangs it on the abattoir wall.
  const rim:V[]=[];for(let i=0;i<=10;i++){const a=i*TAU/10;rim.push([.07+.026*sin(a),.84+.026*cos(a),0])}
  path(g,rim,.012,black,6)
}
function flanges(g:Forge){shaft(g,.72,.027);mace(g,.92,1.55)}
/** A river anchor with one fluke broken away. */
function anchor(g:Forge){
  shaft(g,.9,.03,black)
  const n=g.near?8:4
  for(const s of [-1,1]){
    path(g,[[0,.88,0],[s*.1,.845,0],[s*.195,.75,0],[s*(s>0?.246:.23),.64,0]],[.05,.043,.034,.021],tint(black,1.3),n,true)
    if(s>0)g.tri([.19,.72,.0],[.3,.69,.0],[.262,.55,.0],worn),g.tri([.3,.69,0],[.19,.72,0],[.262,.55,0],worn)
  }
  if(!g.near)return
  g.beam([0,.34,0],[0,.4,0],.045,rust,8)
  for(let k=0;k<4;k++){
    const link:V[]=[];for(let i=0;i<=8;i++){const a=i*TAU/8;link.push([.035+(k%2?0:.017*sin(a)),.44+.05*k+.03*cos(a),.035+(k%2?.017*sin(a):0)])}
    path(g,link,.007,k%2?rust:black,5)
  }
}
function trunkClub(g:Forge){
  const n=g.near?12:g.far?4:6
  const rings:Ring[]=[[-.3,.036,.036],[.05,.04,.039],[.4,.064,.062],[.72,.092,.09],[.95,.1,.102],[1.02,.075,.07]]
  g.loft(g.far?[rings[0],rings[3],rings[5]]:rings,(a,h)=>grain(tint(oak,.72+.18*sin(5*a+h)),a,h,.4),n,true,([x,y,z],a,h)=>[x+.014*sin(h*1.9),y,z+.012*cos(h*2.3)])
  if(g.far)return
  for(let i=0;i<(g.near?14:6);i++){
    const a=i*2.399,y=.58+.38*((i*.618)%1),r=.085
    g.beam([r*.7*sin(a),y,r*.7*cos(a)],[r*2*sin(a),y+.03,r*2*cos(a)],.017,i%4?worn:rust,g.near?6:3,.001)
  }
  if(!g.near)return
  for(const [y,r] of [[.5,.076],[.69,.095],[.9,.108]])g.loft([[y,r,r],[y+.008,r+.007,r+.007],[y+.04,r+.007,r+.006]],(a,h)=>grain(h===1?worn:black,a,h,.4),n,false)
  for(let i=-4;i<=3;i++)g.loft([[i*.035,.045,.045],[i*.035+.026,.047,.047]],i%3?hemp:strap,9,false,([x,y,z],a)=>[x,y+.01*sin(a),z])
  g.loft([[.2,.03,.03,.05,.03],[.27,.013,.013,.12,.05]],oak,6)
}
function millstone(g:Forge){
  g.beam([0,-.3,0],[0,.86,0],.038,oak,g.near?10:4,.046)
  g.basis([0,.8,0],[1,0,0],[0,0,1],[0,1,0],()=>{
    g.loft([[-.085,.2,.2],[-.07,.225,.225],[.07,.225,.225],[.085,.2,.2]],(a,h)=>grain(tint(stone,.8+.2*abs(sin(6*a))),a,h,.36),g.near?20:8)
    if(g.near)for(const y of [-.03,.02])g.loft([[y,.228,.228],[y+.016,.231,.231]],black,20,false)
  })
  if(!g.near)return
  for(let i=0;i<4;i++){const a=i*TAU/4+.4;g.beam([0,.62,0],[.15*sin(a),.8,.08*cos(a)],.012,hemp,5)}
  for(let i=-4;i<=3;i++)g.loft([[i*.035,.045,.045],[i*.035+.026,.047,.047]],i%3?hide:strap,9,false)
}

/** Heads for the pike line besides the hooked trident. Same shaft, same reach. */
export function pikeHeads(g:Forge,socket:number,top:number){
  g.dress(pick('paint',1),()=>{
    // Glaive: a boar-backed knife the length of an arm.
    blade(g,[[socket,-.03,.028],[socket+.09,-.05,.055],[socket+.13,-.028,.066],[socket+.32,-.02,.07],[socket+.4,.005,.055],[top,.03,.031]],.013,tint(black,1.7))
    path(g,[[-.02,socket+.07,0],[-.085,socket+.1,0],[-.125,socket+.055,0]],[.018,.015,.001],worn,g.near?5:3)
  })
  g.dress(pick('paint',2),()=>{
    // Bill: a long spike, a crow's beak behind, a cleaver face before.
    g.beam([0,socket,0],[0,top,0],.024,tint(black,1.6),4,.001)
    path(g,[[-.01,socket+.2,0],[-.09,socket+.215,0],[-.17,socket+.15,0]],[.027,.021,.001],worn,g.near?5:3)
    blade(g,[[socket+.05,.0,.05],[socket+.1,.0,.12],[socket+.24,.0,.135],[socket+.29,.0,.09]],.012,tint(black,1.6))
  })
}
const choose=(g:Forge,...kits:(()=>void)[])=>kits.forEach((fn,i)=>g.dress(pick('arms',i),fn))
export const raiderArms=(g:Forge,original:()=>void)=>g.far?original():choose(g,original,()=>mace(g,.82),()=>falchion(g,1.06),()=>warpick(g))
export const climberArms=(g:Forge,original:()=>void)=>g.far?original():choose(g,original,()=>hatchet(g),()=>falchion(g,.88),()=>nailclub(g,.66,.044))
export function broodArms(g:Forge,t:Theme){
  g.joint=15
  if(g.far){
    if(t.troll)trunkClub(g)
    else if(t.goblin)g.loft([[-.1,.018,.018],[.62,.05,.012,0,.03]],black,3,false)
    else{g.loft([[-.3,.03,.03],[.82,.03,.03]],oak,3,false);g.box([.05,.71,0],[t.mauler?.4:.26,.2,.1],black)}
    return
  }
  if(t.troll){
    g.dress(pick('extra',0),()=>trunkClub(g));g.dress(pick('extra',1),()=>millstone(g))
  }else if(t.goblin){
    choose(g,()=>sawknife(g),()=>sickle(g),()=>shortspear(g),()=>nailclub(g,.56,.04))
    g.joint=16
    g.dress(pick('paint',1),()=>torch(g))
    g.dress(pick('paint',2),()=>sawknife(g))
  }else if(t.hillman)choose(g,()=>longaxe(g),()=>scythe(g),()=>stonehammer(g),()=>nailclub(g,.9,.068))
  else if(t.mauler)choose(g,()=>block(g),()=>hewer(g),()=>anchor(g),()=>flanges(g))
}
/** Chalk, tar and blood over the salvaged planks of a tower shield. */
export function warPaint(g:Forge,at:(x:number,y:number,d?:number)=>V,original:()=>void){
  g.dress(pick('paint',0),original)
  const chalk=color(0xb9ad92),gore=color(0x7a2418),ochre=color(0xa9772f)
  g.dress(pick('paint',1),()=>{
    // An open jaw, floor to brim.
    for(let i=0;i<5;i++){
      const x=-.2+.1*i,h=.12-.035*abs(i-2)/2
      g.tri(at(x-.046,.2,.012),at(x,.2-h,.012),at(x+.046,.2,.012),chalk)
      g.tri(at(x+.046,-.3+.04*abs(i-2),.012),at(x,-.3+h+.04*abs(i-2),.012),at(x-.046,-.3+.04*abs(i-2),.012),chalk)
    }
    for(const s of [-1,1])patch(g,3,2,(u,v)=>at(s*(.055+.1*u),.025+.05*v*(1-u)+.045*u,.012),gore,s<0)
  })
  g.dress(pick('paint',2),()=>{
    // Three claws dragged through wet ochre.
    for(let i=-1;i<=1;i++)patch(g,2,8,(u,v)=>at(.1*i-.14*(v-.5)+(.044*sin(PI*v)+.008)*(u-.5),.27-.6*v,.012),(u,v)=>grain(ochre,u+i,v*7,.4),true)
    if(g.near)for(const s of [-1,1])for(let i=0;i<3;i++){
      const p=at(s*.27,-.12-.085*i,.012)
      path(g,[p,[p[0],p[1]-.022,p[2]+.012],[p[0]+s*.006,p[1]-.062,p[2]+.004]],[.006,.009,.001],bone,5)
    }
  })
}
