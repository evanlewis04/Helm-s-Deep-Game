import {type V,type C,type Forge,type Ring,color,tint,TAU} from './mesh'
import {type Theme,grain,strap,leather,hide,SKIN,HAIR} from './livery'
import {patch,path,plaque} from './trim'
import {links} from './links'
import {lock} from './fibre'
const {sin,cos,abs,PI,max,min}=Math
const scale=color(0x292c30,.64),rime=color(0x989993,.58),pit=color(0x181718,.22)
const rivet=color(0x95705a,.48),rust=color(0x674535,.36),lime=color(0xccbe9a,.086)
const iron=(a:number,i:number,v:number):C=>grain(tint(scale,v*(1+.19*sin(9*a+.3*i)+.14*cos(4*a-2.14*i))),a,i,.32)

function nail(g:Forge,p:V,size=.0056){
 g.ball(p,[size,size,.72*size],rivet,5,3)
}
function notch(g:Forge,point:(u:number,v:number,d:number)=>V,u:number,v:number,d:number,k:number){
 // Paired silver and oxide scars sit directly on the cambered plate.
 for(const i of [0,1])patch(g,1,4,(x,y)=>point(u+k*y+(x-.5)*.009+.003*sin(12*y)+i*.007,
   v+y*d,.0013+.0004*i),i?rime:pit)
}

/** Rolled from three separate pieces. The face opening has a broad central
 * ridge, low swept brow, half cheek plates and a tear on the wearer's left. */
export function breachHelm(g:Forge,t:Theme){
 g.joint=2
 const cut=(a:number)=>-.076*max(0,-cos(a))-.029*abs(sin(a))+.013*sin(4*a-.63)
 const rings:Ring[]=[[.174,.123,.154,-.004],[.192,.126,.156,-.003],[.231,.114,.135,-.009],
    [.267,.094,.106,-.019],[.29,.061,.077,-.026],[.301,.009,.047,-.036]]
 const rows=g.near?rings:[rings[0],rings[2],rings[4],rings[5]]
 g.loft(rows,(a,i)=>iron(a,i,1.19+.28*cos(5*a)+.22*i/rows.length),g.near?24:9,'top',
   ([x,y,z],a,i)=>[x+.002*sin(11*a+i*.73),y+cut(a)*(1-i/(rows.length-1)),z+.005*cos(5*a)])
 // Lower skirt, back plates and tangled strands at the nape.
 for(let i=0;i<(g.near?3:1);i++){
   const y=.004+.042*i,r=.143-.007*i
   g.loft([[y,r,.143,-.036],[y+.009,r+.003,.149,-.031],[g.near?y+.083:.162,r-.016,.133,-.024]],
     (a,k)=>k===0?t.shadow:iron(a,i+k,k===1?2.1:1.09),g.near?13:6,false,
     ([x,y,z],a)=>[x,y+.02*sin(a*4+i)+.012*sin(a),z],1.28,TAU-2.56)
 }
 const gore=(u:number,v:number,d=0):V=>{
   const a=(u-.5)*2.91,s=sin(a),c=cos(a)
   const low=.157+.021*abs(s)-.061*abs(s)**6+.009*sin(a*3.4)-.013*max(0,1-abs(u-.593)*39)
   return [(.144-.024*v+d)*s,low+v*(.251-.033*abs(s)-low),
     (.172-.036*v+d)*c+.013*max(0,1-abs(s)*7)-.004*abs(sin(6*a+v))]
 }
 const count=g.near?32:10
 for(const [a,b,hue] of [[0,.076,0],[.076,.9,1],[.9,1,2]]){
   patch(g,count,g.near?3:1,(u,v)=>gore(u,a+v*(b-a),hue===0?.003:0),
    (u,v)=>hue===0?grain(t.edge,u,v,.33):hue===1?iron(u*4,v*6,1.38):t.shadow)
 }
 for(const s of [-1,1]){
   // Cheek guards and under-eye slit. Distinct lengths, neither covers
   // the snarl. The high outside edge folds round the temple.
   const plate=(u:number,v:number,d=0):V=>{
     const a=(.516+u*.99)+v*.12
     const low=.073+.036*u-.033*sin(PI*u)+(s<0?.018:0)-.031*max(0,1-abs(u-.26)*8)
     const top=.115+.052*u+.036*u*u
     const radius=.132+.007*sin(3.1*v)-.004*u+.009*cos(8*u)+d
     return [s*(radius*sin(a)+.008),low+v*(top-low),(.156-.023*v+d)*cos(a)+.011*(1-v)]
   }
   patch(g,g.near?12:4,3,plate,(u,v)=>iron(u*2.83,v*7,1.28),s<0)
   patch(g,g.near?12:4,1,(u,v)=>plate(u,v*.087,.002),t.edge,s<0)
   patch(g,g.near?10:4,1,(u,v)=>plate(u,.93+.07*v,.003),t.shadow,s<0)
   if(g.near){
     for(const x of [.28,.66])nail(g,plate(x,.67,.001),.0047)
     for(let i=0;i<11;i++){
       const a=i*2.23,splay=sin(a)*.009,q=i/11
       lock(g,[[s*(.088-.032*q),.138,-.028-.073*q],
         [s*(.121-.028*q+splay),.067,-.025-.121*q],
         [s*(.123-.041*q+splay),-.023,-.034-.137*q],
         [s*(.128-.067*q+splay),-.101-.027*cos(a),-.069-.149*q],
         [s*(.157-.104*q),-.181-.034*sin(a),-.106-.154*q]],
         [.014,.023,.019,.01,.0002],tint(t.hair,1.1+.45*cos(a)),.59,3,[0,0,1])
     }
     for(let i=0;i<3;i++){
       const a=.5+s*(.152+.115*i)
       nail(g,gore(a,.68,.001),.0054)
     }
   }
 }
 // Slightly hooked nasal. Its roof meets the brow instead of clipping
 // through the nose. The two sides have different hammered facets.
 const nose=(u:number,v:number,d=0):V=>{
   const q=2*u-1,r=.012+.012*v+.032*v**5
   return [q*r-.004*(1-v),.097+.138*v+.014*abs(q)*(1-v),
      .19-.019*v-.029*v*v-.016*abs(q)+d]
 }
 patch(g,4,6,nose,(u,v)=>iron(u*6,v*6,1.61-.4*abs(2*u-1)))
 for(const x of [0,.932])patch(g,1,5,(u,v)=>nose(x+u*.068,v,.0016),t.edge)
 // An offset forged crest. Player and a fraction of the line add a
 // second short blade in the fitted equipment slot.
 const ridge=(x:number,w:number,high:number)=>{
   g.basis([x,0,0],[0,0,-1],[0,1,0],[1,0,0],()=>plaque(g,
    [[-.145,.211],[-.029,.187],[.151,.196],[.199,.274],[.09,.284+high],[-.055,.297+high]],
    w,2*w,scale,.069,t.edge))
 }
 ridge(0,.01,.04)
 if(g.near){
   // The lower lip has thickness even in a low three-quarter close-up.
   patch(g,35,2,(u,v)=>gore(u,.003-v*.014,.003-.017*v),(_u,v)=>v===0?rime:pit,true)
   patch(g,35,1,(u,v)=>gore(u,.886+v*.028,.0025),iron(1,2,1.8))
   for(let i=0;i<68;i++){
     const u=.071+.857*(.5+.5*cos(i*5.32)),v=.196+.582*(.5+.5*sin(i*7.116))
     const w=.0015+.0026*(.5+.5*cos(i*4.99))
     const d=.007+.019*(.5+.5*cos(i*18.31))
     g.tri(gore(u,v,.0019),gore(u+w,v+.01,.00184),gore(u+w*.317,v+d,.00183),i%4?rust:pit)
     if(i%4===1)g.tri(gore(u+w,v,.00197),gore(u+w*1.37,v+.004,.00198),gore(u+w*.41,v+d,.00196),rime)
   }
   for(const k of [.111,.476,.82]){
     const tab=(u:number,v:number):V=>gore(k+.019*u+.036*v,.756+.224*v,.0031+.003*sin(PI*u))
     patch(g,3,5,tab,(u,v)=>u===0?pit:v<.66?rust:t.shadow)
     nail(g,tab(.51,.361),.0038)
   }
   for(const [u,v,d,k] of [[.13,.19,.61,-.04],[.167,.36,.42,-.06],[.628,.22,.51,.063],[.83,.08,.53,.107]]){
     notch(g,gore,u,v,d,k)
   }
   // A rough, forked chalk stroke rubbed away at the lower edge.
   for(const [u,w] of [[.26,.041],[.318,.024],[.356,.015]]){
     const brush=(x:number,y:number):V=>gore(u+x*w*(.27+.73*y)+.055*y+.007*sin(y*13+x*3),.096+.78*y,.0023)
     patch(g,3,7,brush,(x,y)=>grain(tint(lime,.71+.27*sin(14*x+7*y)),x,y,.21))
   }
   for(let i=0;i<5;i++){
     const a=1.59+i*.73
     g.ball([.12*sin(a),.177+cut(a),.147*cos(a)-.004],[.006,.007,.006],rivet,5,3)
   }
 }
 g.joint=23
 // Heavy, chipped tail. Not a cloth crest or animal horn.
 g.basis([.001,0,0],[0,0,-1],[0,1,0],[1,0,0],()=>plaque(g,
    [[-.07,.286],[.14,.221],[.248,.378],[.134,.329],[.119,.344]],.006,.014,t.plate,.071,t.edge))
 g.joint=2
}

/** Sloped, stepped shoulder defence, with a rolled edge instead of
 * round caps. The leading plate is thicker on the sword arm. */
export function breakerArm(g:Forge,t:Theme,j:number){
 const s=j?-1:1,n=g.near?13:6
 g.joint=3+j*3
 g.loft([[-.346,.071,.081],[-.235,.094,.1],[-.172,.103,.111],[-.048,.111,.128],[.05,.069,.082]],
  (a,i)=>grain(i<2?tint(t.skin,.861):t.dark,a,i,.21),n)
 const steps=g.near?4:2
 for(let k=0;k<steps;k++){
   const i=k/(steps-1),width=.129+.051*i,depth=.143+.032*i
   const y=-.176+i*.205
   const shape=([x,y,z]:V,a:number,h:number):V=>{
     const out=max(0,s*sin(a)),nick=.022*max(0,1-abs(a-1.26)*8)*(1-h*.3)
     return [x*(1+.073*cos(4*a))+.018*s,y-.076*out+.033*cos(a)+.019*sin(3*a+k)+nick,z+.011*cos(7*a)]
   }
   const rings:Ring[]=[[y,width,depth],[y+.012,width+.003,depth+.001],[y+.026,width-.002,depth],
     [y+(g.near?.093:.167),width-.054,depth-.039]]
   if(i===1)rings.push([y+.125,.071,.068])
   g.loft(g.near?rings:[rings[0],rings[1],rings.at(-1)!],(a,h)=>
     h===0?t.shadow:h===1?grain(t.edge,a,k,.31):iron(a,k+h,1.25+.14*k),n,i===1,shape,.112)
   if(g.near){
     for(const angle of [.64,1.74,2.69]){
       const a=s===1?angle:TAU-angle
       nail(g,shape([sin(a)*width,y+.032,cos(a)*(depth+.007)],a,2),.006)
     }
   }
 }
 if(!j||g.near){
   const count=j?1:3
   for(let k=0;k<count;k++){
     const z=(k-1)*.081+.013,h=(.161+.034*cos(2.13*k))*(j?.41:1)
     // Angular, broken fins swept to the rear.
     g.loft([[.023,.035,.052,z,s*.102],[.068,.043,.047,z-.017,s*.137],
       [.062+h*.71,.018,.036,z-.081,s*.178],[.065+h,.003,.007,z-.137,s*.202]],
       (a,i)=>i===3?rime:i===1?rust:iron(a,i,1.57),g.near?6:3)
   }
 }
 if(g.near)for(const y of [-.273,-.251])g.loft([[y,.095,.107],[y+.017,.097,.109]],leather,9,false)
 g.joint++
 g.loft([[-.323,.064,.062],[-.218,.077,.081],[-.112,.093,.094],[.013,.082,.083]],strap,n)
 if(!g.near)return
 for(let i=0;i<6;i++){
   const a=i*.67-1.68
   g.loft([[-.295,.074,.074],[-.258,.079,.084],[-.083,.11,.102],[-.011,.091,.098]],
     (u,h)=>h===0?t.edge:iron(u,h,1.36),3,false,
     ([x,y,z],a,k)=>[x,y+.02*sin(a)+.026*sin(5*a)*(k/3),z],a+s*1.44,.577)
 }
 for(const y of [-.224,-.096]){
   const r=.079+.107*(y+.296)
   g.loft([[y,r,r],[y+.024,r+.001,r+.002]],hide,12,false)
 }
}

export function breakerChest(g:Forge,t:Theme){
 const n=g.near?18:8
 g.joint=0
 g.loft([[-.189,.258,.174],[-.079,.25,.18],[.168,.191,.136]],(a,h)=>grain(t.dark,a,h,.4),n,false,
  ([x,y,z],a,h)=>[x,y-.057*sin(6*a)*(1-h*.43),z])
 g.joint=1
 g.loft([[.012,.224,.18],[.24,.23,.179],[.456,.318,.212],[.526,.281,.187],[.575,.147,.127]],
   (a,h)=>grain(h>2?leather:pit,a,h,.28),n)
 g.loft([[.005,.248,.191],[.074,.251,.198],[.142,.238,.178]],strap,n,false)
 const steps=g.near?5:3
 for(let j=0;j<steps;j++){
   const v=j/(steps-1),y=.132+.284*v,w=.236+.086*v,z=.186+.055*v
   const bend=([x,y,z]:V,a:number,k:number):V=>[x+.004*sin(a*9+v),
     y+.073*abs(sin(a))-.045*max(0,cos(a))+.014*sin(7*a+v*3.6)-.019*v*sin(a),
     z+.035*max(0,cos(a))**7+.006*sin(a*8+.6*k)]
   const rings:Ring[]=[[y,w-.011,z-.009],[y+.009,w,z],[y+.025,w,z-.002],[y+(g.near?.115:.174),w-.028,z-.029]]
   g.loft(g.near?rings:[rings[0],rings[1],rings[3]],(a,h)=>h===1?grain(t.edge,a,j,.38):
     h===0||h===3?t.shadow:iron(a,h+j,1.37),n,false,bend)
   if(g.near)for(const s of [-1,1]){
     const a=.736*s
     nail(g,bend([w*sin(a),y+.025,z*cos(a)+.004],a,2),.008)
   }
 }
 g.loft([[.419,.265,.239],[.436,.264,.235],[.488,.231,.216],[.566,.164,.136]],
   (a,h)=>grain(h===0?t.edge:h===1?scale:t.dark,a,h,.26),n,false,
   ([x,y,z],a,h)=>[x,y-.047*cos(a)+.013*sin(4*a+h*.4),z+.022])
 if(!g.near)return
 const gore=(u:number,v:number,d=0):V=>{
   const a=(u-.5)*2.19
   const p=.266-.028*v
   return [(p+d)*sin(a),.431+.052*v-.048*cos(a)+.013*sin(4*a+.41+v*.46),(.246-.018*v+d)*cos(a)+.023]
 }
 patch(g,30,4,gore,pit)
 links(g,gore,tint(rime,.632),27,3)
 for(const k of [-.23,1.057]){
   patch(g,28,2,(u,v)=>gore(u,k+.269*v,.0025+.0032*sin(v*PI)),k<0?scale:strap)
   for(let i=0;i<17;i++)nail(g,gore((i+.4)/17,k+.145,.0072),.0044)
 }
 for(let i=0;i<15;i++){
   const a=TAU*i/15
   g.loft([[-.092-.045*sin(i*6),.031,.018],[.051,.041,.021],[.089,.03,.016]],
     (q,h)=>grain(h===0?t.shadow:i%2===0?leather:strap,q,h,.29),5,false,
     ([x,y,z])=>[sin(a)*(.262+z)+x*cos(a),y,cos(a)*(.196+z)-x*sin(a)])
   nail(g,[sin(a)*.262,.047,cos(a)*.212],.006)
 }
 for(const x of [-.083,.086]){
   g.box([x,.079,.191],[.037,.058,.023],scale)
   g.box([x,.078,.207],[.019,.037,.009],rust)
 }
 // A heavy slung strap, fractured on its lower rim.
 const strapPoint=(u:number,v:number,d=0):V=>{
   const x=-.218+.427*v+.058*(u-.5),q=x/(.262+.073*v)
   return [x,.058+.422*v-.05*(u-.5),(.197+.126*v)*Math.sqrt(max(.08,1-q*q))+.025+d]
 }
 patch(g,4,16,strapPoint,(u,v)=>grain(u===0||u===1?hide:leather,u*8,v*5,.3))
 for(const f of [.31,.356,.77])patch(g,5,1,(u,v)=>strapPoint(u*1.12-.06,f+v*.031,.006),iron(1,f,1.5))
}
