import {whiskers} from './whiskers'
import {likeness} from './visage'
import {horseHelm} from './household'
import {lock} from './fibre'
import {smithHead} from './smith'
import { Forge, color, tint, TAU, type V, type C, type Ring } from './mesh'
import { type Theme, bright, coal, gold, grain, SKIN } from './livery'
import { headDress, boundBeard } from './headdress'
import { patch, path, plaque, ray } from './trim'

const { abs, sin, cos, pow, sqrt, PI }=Math
function facial(g:Forge,t:Theme){
  const {skin,hair,king,veil,heavy,ranger,rider}=t
  const female=king||veil||rider
  const {w,plane,f,lid}=likeness(g,t)
  if(veil||heavy||king){
    for(let i=0;i<2;i++)patch(g,8,1,(u,v)=>f((u-.5)*.078,.167+.008*i-.0015*cos(8*u)+.00066*v,.00081),tint(skin,veil?.82:.934))
    for(const s of [-1,1]){
      const count=veil?4:2
      for(let j=0;j<count;j++){
        const c=veil?.679:.807
        patch(g,6,1,(u,v)=>f(s*(.044+.027*u),.135-.012*u-.003*j+.004*j*u+.0014*v,.002),
          tint(skin,c),s<0)
      }
      if(veil)for(let i=0;i<2;i++)patch(g,9,1,(u,v)=>{
        const x=.016+.019*u+.003*i+.005*sin(3*u)
        return f(s*x,.094-.045*u+.0017*v,.0021)
      },tint(skin,i===0?.721:1.067),s>0)
    }
  }
  if(king){
    // Broken brow, windburn and fine flecks. These follow the actual
    // face projection rather than a flat decal.
    for(const side of [-1,1]){
      for(let i=0;i<34;i++){
        const x=side*(.022+.034*(.5+.5*cos(i*7.96))),y=.111+.011*sin(i*4.7)+.004*sin(i*.86)
        const r=.0008+.00035*cos(5.781*i)
        patch(g,1,1,(u,v)=>f(x+r*u,y+r*v+.00031*u,.00125),tint(skin,.52+.23*sin(i*.91)))
      }
      for(let i=0;i<2;i++)patch(g,6,1,(u,v)=>f(side*(.022+.032*u),.127-.0033*i+.005*u-.004*sin(u*PI)+v*.001,.00223),
        tint(skin,i===1?1.029:.854),side<0)
    }
    patch(g,5,1,(u,v)=>f(-.045+.0017*v-.005*u,.148+.012*u,.004),tint(skin,.93),true)
    // A healed slash running to the temple, interrupted by two stitch marks.
    patch(g,7,1,(u,v)=>f(-.038-.022*u+.0041*v,.089+.053*u,.00217),tint(skin,.631),true)
    patch(g,7,1,(u,v)=>f(-.038-.022*u+.0026*v,.089+.053*u,.00249),tint(skin,1.168),true)
    for(const i of [.25,.61])patch(g,3,1,(u,v)=>f(-.042-.022*i+.011*u,.087+.053*i+.004*u+.0017*v,.00261),lid)
  }
  if(ranger||rider){
    // Small angular dye marks above the archer's cheekbone. The rider has
    // a separate, narrow dash of copper beneath the right eye.
    for(const s of ranger?[-1,1]:[1])for(let j=0;j<(ranger?2:1);j++){
      patch(g,5,2,(u,v)=>f(s*(.035+.024*u+.005*v),.105+.015*u-.008*j+.0041*v,.0025),
        rider?color(0xbe773d):tint(t.dark,j===0?.77:1.249),s<0)
    }
  }
  if(!female){
    const long=t.who==='tor'
    const dy=long?.067:ranger?.012:.008
    const beard=(u:number,v:number):V=>{
      const a=1.53*(2*u-1),d=abs(sin(a))
      const y=.021-dy*(1-d*.26)+v*(.034+.069*d*d*d+dy*(1-d*.26))
      const x=sin(a)*(.045+.033*v)*w
      const zz=plane(x,Math.max(.048,y))+.003+.006*(1-v)
      return [x,y,zz-(1-v)*(1-v)*.027*d]
    }
    patch(g,25,5,beard,(u,v)=>tint(hair,.65+.39*v+.13*sin(411*u)))
    whiskers(g,t,f)
    if(long)boundBeard(g,t)
    else if(t.who==='warden')for(const s of [-1,1])for(let j=0;j<12;j++){
      const d=j/11,x=s*(.002+.065*d),z=.115-.052*d*d,w=.009*cos(j*8)
      lock(g,[[x,.061+.014*d,z-.006],[x,.036+.027*d,z+.009],[x*.98+w,.017+.014*d,z+.006],
        [x*.85,-.008+.018*d,z+.008],[x*.61+w,-.047+w+.041*d,z+.002]],
        [.004,.009,.011,.009,.0001],tint(t.hair,1.3+.31*sin(j*4)),.59,4)
    }
  }
}

function helm(g:Forge,t:Theme) {
  const {plate,trim,edge,shadow}=t,n=22
  // Rear skirt turns down over the collar while the visor clears the eyes.
  const skirt=(p:V,a:number,j:number):V=>[p[0],p[1]-(j?.036:.087)*Math.max(0,.4-cos(a)),p[2]]
  g.loft([[.149,.098,.127],[.177,.102,.131]],shadow,n,false,skirt)
  g.loft([[-.067,.114,.121],[.018,.104,.114],[.104,.098,.122],[.166,.099,.115]],
    (a,h)=>grain(tint(shadow,.83),a,h,.12),17,false,([x,y,z])=>[x,y,z-.006],1.16,TAU-2.32)
  g.loft([[.012,.114,.147],[.026,.116,.149],[.08,.108,.142],[.112,.103,.137]],
    (_a,h)=>h===1?trim:plate,17,false,([x,y,z],a)=>[x,y+.031*(1+cos(a)),z],1.46,TAU-2.92)
  g.loft([[.156,.106,.137],[.178,.108,.134],[.203,.101,.122],[.23,.089,.103],[.254,.066,.074],
    [.272,.033,.042],[.281,.007,.009]],(a,j)=>grain(plate,a,j,.105),n,true,
    ([x,y,z],a,h)=>[x,y-Math.max(0,-cos(a))*.043*(1-h/6),z])
  g.loft([[.152,.11,.141],[.16,.113,.143],[.179,.111,.137]],(_a,h)=>h===1?trim:shadow,n,false,
    ([x,y,z],a)=>[x,y-.042*Math.max(0,-cos(a))+.009*abs(sin(a*2)),z])
  for(const s of [-1,1]){
    const ridge:V[]=[]
    for(let j=0;j<8;j++){
      const a=j*PI/14
      ridge.push([s*.073*cos(a),.181+.098*sin(a),.102*cos(a)])
    }
    path(g,ridge,.004,edge,5)
    // Rigid cheek guards with a light-catching bevel.
    const x:V=[.49,0,-.872*s],y:V=[0,1,0],z:V=[.872*s,0,.49]
    g.basis([.086*s,.093,.055],x,y,z,()=>{
      const outline:[number,number][]=[[-.055,.017],[-.049,-.025],[-.018,-.074],[.042,-.046],[.061,.031],[.042,.059],[-.04,.059]]
      plaque(g,outline,.004,.013,plate,.088,edge)
      for(let j=0;j<3;j++){
        g.box([(j-1)*.015,-.008,.0075],[.0042,.031-.004*j,.0023],shadow)
      }
      g.beam([0,.036,.005],[0,.036,.013],.017,trim,9)
      g.beam([0,.036,.013],[0,.036,.016],.009,shadow,7)
    })
  }
  {
    path(g,[[0,.164,.141],[0,.211,.127],[0,.257,.092],[0,.283,.037],[0,.281,-.025],[0,.254,-.083],[0,.198,-.122],[0,.124,-.129]],
      [.012,.011,.014,.016,.014,.011,.009,.008],trim,7)
    g.loft([[.177,.113,.144],[.186,.111,.14],[.212,.102,.128],[.217,.101,.126]],
      (a,h)=>grain(h===0?trim:h===2?t.dark:shadow,a,h,.19),n,false,
      ([x,y,z],a)=>[x,y-.021*Math.max(0,-cos(a)),z])
    for(let k=-6;k<=6;k++){
      const a=k*.217
      g.beam([.113*sin(a),.183,.142*cos(a)],[.108*sin(a),.207,.135*cos(a)],.004,k%3?trim:edge,4,.002)
    }
    plaque(g,[[0,.091],[.011,.11],[.008,.157],[.024,.177],[0,.2],[-.024,.177],[-.008,.157],[-.011,.11]],.146,.014,trim)
  }
  for(let j=0;j<12;j++){
    const a=j*TAU/12
    g.ball([.112*sin(a),.167-.042*Math.max(0,-cos(a))+.009*abs(sin(a*2)),.141*cos(a)],
      [.0054,.0054,.0054],trim,4,3)
  }
}

/** Independently fitted kettle brim on one of the guard companies. */
function fieldHelm(g:Forge,t:Theme){
  g.joint=23
  const n=g.near?18:7
  {
    const cut=(p:V,a:number,h:number):V=>[p[0],p[1]+(.017*cos(a)-.036*sin(a)**2)*(h===3?.236:1),p[2]]
    g.loft([[.154,.107,.129],[.159,.163,.188],[.169,.167,.191],[.211,.101,.125]],
      (a,h)=>grain(h===0?t.shadow:h===2?t.trim:t.plate,a,h),n,false,cut)
    if(g.near)g.loft([[.203,.102,.127],[.214,.103,.125],[.229,.094,.112]],
      (_a,h)=>h===1?t.trim:t.dark,n,false)
  }
}

/** One paired silk comb on the player's helm. Joint 20 is unused by line
 * infantry, so ordinary nearby troops can share the exact same mesh batch. */
function crest(g:Forge,t:Theme){
  g.joint=20
  const cloth=color(0x99733f)
  const lip=color(0xfff2d3)
  g.loft([[-.018,.034,.036],[.024,.031,.038],[.037,.024,.032],[.058,.021,.024]],
    (_a,h)=>h===1?t.dark:gold,9,true)
  // Alternating dyed cords form an arched comb. The tapered, irregular
  // lengths stay visible from behind where a single thin ribbon disappears.
  for(let j=-3;j<=3;j++){
    const x=j*.018,lift=.112-.005*j*j,depth=-.241-.025*cos(j*2.17)
    path(g,[[j*.005,.03,0],[x*.46,.092,-.025],[x*.79,lift,-.071],
      [x,lift+.004,-.137],[x*1.12,lift-.063,depth+.026],
      [x*1.08,lift-.17,depth-.021],[x*.71,-.176+.039*sin(j*4.1),depth-.021]],
      [.009,.014,.017,.017,.016,.013,.001],
      abs(j)===3?t.cloth:abs(j)===1?cloth:lip,5)
  }
}

export function head(g:Forge,t:Theme) {
  g.joint=2
  const guard=t.who==='warden',helmet=guard||t.heavy||t.rider
  if(g.near){
    facial(g,t)
    if(t.heavy)smithHead(g,t)
    else if(t.rider)horseHelm(g,t)
    else if(guard)helm(g,t)
    headDress(g,t)
    if(guard){crest(g,t);fieldHelm(g,t)}
    return
  }
  const n=g.far?5:8,c=helmet?t.plate:t.veil?t.cloth:t.hair
  headDress(g,t)
  if(g.far){
    g.loft([[-.074,.074,.084],[.13,.091,.119],[.159,.115,.135],[.264,.054,.064]],
      (a,h)=>h===1&&cos(a)>.33?t.skin:h===2?t.trim:h===0?t.dark:c,n)
    return
  }
  g.loft([[-.107,.071,.071],[.079,.074,.087]],t.dark,6,false)
  g.loft([[.013,.064,.084,.014],[.071,.079,.113,.008],[.135,.092,.118,.004],[.19,.094,.118]],
    (a,h)=>h===0?t.hair:cos(a)>.25?t.skin:c,n,false)
  g.loft([[.151,.111,.141],[.174,.114,.14],[.225,.101,.125],[.275,.049,.064]],
    (_a,h)=>h===0&&!t.king?t.trim:c,n,true,([x,y,z],a,h)=>[x,y-.055*maxRear(a)*(1-h/3),z])
  for(const s of [-1,1]){
    g.quad([s*.034-.019,.133,.122],[s*.034+.019,.133,.122],[s*.034+.019,.141,.122],[s*.034-.019,.141,.122],coal)
    if(helmet)g.loft([[.056,.031,.061,.043,.078*s],[.172,.036,.082,.023,.076*s]],t.plate,4,false)
  }
  if(t.who==='warden')ray(g,(x,y)=>[x,y,.143],t.trim,0,.142,.052,.012)
  if(t.heavy)smithHead(g,t)
  if(t.rider)horseHelm(g,t)
  if(guard)fieldHelm(g,t)
}

const maxRear=(angle:number)=>Math.max(0,-cos(angle))



