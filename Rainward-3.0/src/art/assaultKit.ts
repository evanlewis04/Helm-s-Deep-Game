import {type Forge,type V,tint,color,TAU} from './mesh'
import {grain,type Theme,strap,hide,bone,leather,HAIR} from './livery'
import {patch,path,plaque} from './trim'
import {pelt} from './fibre'
const {sin,cos,abs,PI}=Math
const oldIron=color(0x35373a,.72),grit=color(0x784d38,.38),hemp=color(0xc1a178)
const bindings=color(0x815d41),pitch=color(0x291d1c,.42),hideFur=color(0x403029,HAIR)
const ash=color(0x969081,.64)

/** Lapped scale skirt and separate greaves. The unencumbered carriers wear
 * rawhide puttees. The chief's heel guards and sabatons have double soles. */
export function siegeBoots(g:Forge,t:Theme,j:number){
  const s=j?-1:1,chief=t.who==='vark'||t.warlord,fast=t.fast
  const n=g.near?11:6,w=chief?1.17:t.pike?1.023:fast?1:1.12
  g.joint=9+j*3
  g.loft([[-.46,.078*w,.092],[-.246,.092*w,.113],[.061,.113*w,.134]],(a,k)=>grain(fast?t.dark:strap,a,k,.23),n)
  const hem=fast?-.197:chief?-.343:t.pike?-.295:-.256
  g.loft([[hem,.125*w,.154],[hem+.039,.13*w,.158],[-.021,.121*w,.146],[.071,.116*w,.133]],
    (a,k)=>grain(k===0?leather:t.cloth,a,k,.337),n,false,([x,y,z],a,k)=>
      [x-.011*s,y+(1-k/3)*(.037*sin(a*3+j)+.042*sin(a*s)+.027*cos(7*a)),z+.013*sin(a*6)])
  if(g.near&&!t.warlord){
    const count=fast?4:6
    for(let k=0;k<count;k++){
      const a=k*(fast?.516:.419)-.819
      const x=(u:number,v:number,d=0):V=>{
        const h=a+.49*u,r=.162+d-.027*v
        return [s*(r*w*sin(h)-.01),hem-.077+.351*v+.056*sin(k*7.21+j)+.141*(u-.5)**2,
          (r+.009)*cos(h)+.014*sin(PI*u)]
      }
      patch(g,4,4,x,(u,v)=>grain((k+j)%3?fast?hide:oldIron:leather,u*8,v,.279),s<0)
      patch(g,4,1,(u,v)=>x(u,.041+.031*v,.002),fast?bindings:grit,s<0)
      const p=x(.5,.778,.006)
      g.ball(p,[.008,.008,.009],grit,5,3)
    }
  }
  g.joint++
  g.loft([[-.446,.064,.064],[-.363,.069,.073],[-.177,.086*w,.09],[.04,.081*w,.09]],
    (a,j)=>grain(leather,a,j,.277),n)
  if(fast){
    for(let i=0;i<(g.near?7:2);i++){
      const y=-.359+(g.near?.048:.134)*i,r=.075+.004*i
      g.loft([[y,r,r+.012],[y+(g.near?.034:.143),r+.007,r+.017]],i%3?strap:bindings,n,false,
        ([x,y,z],a)=>[x,y+.054*sin(a+.163*i+i*PI),z])
    }
  }else{
    const count=g.near?chief?4:3:1
    for(let i=0;i<count;i++){
      const y=-.374+i*(chief?.081:.097),r=(.079+.009*i)*w,wide=g.near?.149:.329
      g.loft([[y,r,r+.013],[y+.013,r+.003,r+.016],[y+wide,r+.009,r+.019]],
        (a,k)=>grain(k===0?grit:i%2?t.plate:oldIron,a,k,.297),n,false,
        ([x,y,z],a,k)=>[x,y+.021*cos(a*s+1.44*i)+.013*sin(5*a+k*.267),z+.012*abs(cos(a))**6])
    }
    const cap=(u:number,v:number,d=0):V=>{
      const a=(u-.5)*3.273
      return [(.108*w+d)*sin(a),-.128+.216*v+.071*abs(sin(a))*(1-1.82*v),
        .031+(.119+d)*cos(a)+.016*sin(v*PI)]
    }
    patch(g,g.near?9:4,3,cap,(u,v)=>grain(tint(oldIron,1+.32*sin(4*u+v)),u*9,v*7,.389))
    if(g.near){
      for(let k=0;k<3;k++){
        const f=.188+.322*k
        patch(g,1,4,(u,v)=>cap(f+.023*u,.13+.756*v,.004),t.edge)
      }
      patch(g,8,1,(u,v)=>cap(u,.021+.066*v,.005),ash)
    }
  }
  g.joint++
  const size=fast?.97:chief?1.13:1.044
  g.loft([[-.105,.08*size,.145,.061],[-.072,.081*size,.151,.061],[-.038,.074*size,.133,.055],[.021,.064,.07],[.054,.064,.071]],
    (a,j)=>grain(j<2?pitch:strap,a,j,.247),n)
  if(!g.near)return
  g.loft([[-.076,.081*size,.094,.126],[-.046,.079*size,.098,.119],[-.012,.063*size,.067,.1],[.007,.05,.049,.074]],
    (a,k)=>grain(fast?leather:k===0?grit:oldIron,a,k,.379),9,true,([x,y,z],a)=>[x,y+.008*sin(3*a),z+.011*cos(4*a)])
  for(let i=0;i<(chief?3:1);i++){
    const h=-.031+.026*i
    g.loft([[h,.077,.087,.01],[h+.019,.076,.083,.013]],i?oldIron:leather,n,false,([x,y,z],a)=>[x,y-.026*sin(a*s),z])
  }
}

/** Nearest-rank additions. Each silhouette belongs to one job in the
 * column. Pikes have tied strips for counting files in the rain. */
export function jobGear(g:Forge,t:Theme){
 if(!g.near||!t.foe||!t.line&&t.assault||t.hunter||t.warlord||t.who==='raider')return
 const chief=t.who==='vark'
 g.joint=1
 if(chief){
   pelt(g,(a,k)=>[(.277+.021*k)*sin(a),.543-.031*k,(.207+.018*k)*cos(a)],.148,hideFur,4,46,.534,TAU-1.068)
   // Two lengths of linked iron anchor the belt trophy and the axe harness.
   for(const s of [-1,1]){
     for(let i=0;i<11;i++){
       const u=i/10,x=s*(.016+.244*u),y=.181+.034*cos(PI*u)+.166*u*u,z=.269-.153*u*u
       const chain:V[]=[]
       for(let j=0;j<=8;j++){
         const a=j*TAU/8
         chain.push([x+s*.022*cos(a),y+.014*(i%2?sin(a):cos(a)*u),z+.013*(i%2?.6*cos(a):sin(a))])
       }
       path(g,chain,.0047,i%3?t.edge:grit,4)
     }
     g.beam([.021*s,.121,.199],[.021*s,.13,.247],.036,oldIron,7)
     g.beam([.021*s,.131,.247],[.021*s,.082,.283],.021,bone,6,.001)
   }
 }else if(t.climber){
   g.joint=6
   for(let k=0;k<4;k++){
     const h=-.206+.041*k
     g.loft([[h,.118,.121],[h+.018,.119,.12]],k===3?t.dark:bindings,12,false,
       ([x,y,z],a)=>[x,y+.055*sin(a+PI*k+.26),z])
   }
   g.joint=1
   for(let j=0;j<3;j++){
     const x=.086+.043*j,h=.099+.027*j
     path(g,[[x,.074,.195],[x-.016,.007,.216],[x+.003,-h,.175],[x+.023,-h-.022,.181],[x+.063,-h+.01,.2],[x+.066,-h+.031,.18]],
       [.012,.011,.012,.008,.005,.0006],j===1?ash:oldIron,6,true)
   }
 }else if(t.pike){
   for(const s of [-1,1]){
     g.joint=s===1?3:6
     for(let i=0;i<3;i++){
       const a=.65+.499*i
       const pennon=(u:number,v:number):V=>{
         const q=a+.29*u
         return [s*(.171+.025*v)*sin(q),-.053-.23*v+.053*i*v+.021*sin(4*u),.186*cos(q)-.07*v]
       }
       patch(g,3,3,pennon,(u,v)=>grain(tint(t.cloth,1+.41*sin(4*u)),u,v,.19),s>0)
       patch(g,3,3,pennon,t.dark,s<0)
       g.ball(pennon(.5,.041),[.012,.011,.012],grit,5,3)
     }
   }
 }else{
   // Sealed oil flasks, folded hood and diagonal webbing. Reinforce the
   // courier's visual identity when the crowd hides his lifted flame.
   for(const s of [-1,1]){
     const rig=(u:number,v:number,d=0):V=>{
       const x=.154-.263*v+.065*(u-.5)
       return [x*s,.037+.44*v+.038*u,.231-.049*(2*v-1)**2-1.98*x*x+d-.017*s]
     }
     patch(g,3,11,rig,(u,v)=>grain(s===1?leather:t.dark,u,v,.3),s<0)
     for(const k of [.068,.834])patch(g,1,8,(u,v)=>rig(k+u*.074,v,.004),hide,s<0)
     for(let k=0;k<3;k++){
       const x=s*(.121+.058*k),z=.195-.035*k
       g.frame([x,-.057,z],[.027*s,.187,.012],()=>{
         g.loft([[0,.017,.023],[.031,.039,.039],[.117,.041,.039],[.142,.017,.018],[.17,.014,.014]],
           (a,i)=>grain(i===2?pitch:i===4?hemp:leather,a,i,.25),8)
         g.beam([0,.161,0],[0,.18,0],.02,t.trim,6)
         g.beam([0,.041,0],[0,.064,0],.042,grit,8)
       })
     }
   }
   for(let j=0;j<3;j++)g.loft([[.409+.034*j,.184,.196],[.423+.034*j,.193,.203],[.498+.031*j,.158,.175]],
     (a,k)=>grain(k===0?t.dark:t.cloth,a,k,.248),16,false,([x,y,z],a)=>[x,y+.046*sin(a+.89*j),z])
   plaque(g,[[0,.2],[.045,.253],[0,.302],[-.045,.253]],.273,.04,t.trim)
   plaque(g,[[0,.227],[.026,.253],[0,.286],[-.026,.253]],.284,.016,t.dark)
 }
}
