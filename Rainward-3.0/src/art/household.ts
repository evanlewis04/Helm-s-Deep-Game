import {type Theme,grain,leather,hide,strap,mail,oldGold,HAIR,enamel} from './livery'
import {type Forge,type V,tint,color,TAU} from './mesh'
import {links} from './links'
import {lock,pelt} from './fibre'
import {patch,path,ray,plaque,mark} from './trim'
const {abs,sin,cos,PI,max}=Math
const verdigris=color(0x3a5952,.61),brass=color(0xb89151,.62),dark=color(0x304042,.69)
const sorrel=color(0x70412c,HAIR),mane=color(0xd3b782,HAIR),saffron=color(0xb27938)
const mailInk=color(0x393b3d,.51),flax=color(0xb39b71),umber=color(0x5f4432)

export function horseHelm(g:Forge,t:Theme){
  g.joint=2
  const n=g.near?20:8
  g.loft([[.157,.108,.14],[.174,.116,.144],[.197,.108,.14],[.244,.092,.124],[.269,.061,.101,-.016],[.291,.035,.053,-.029]],
    (a,j)=>grain(j===1?brass:j===3?verdigris:t.shadow,a,j,.275),n,true,([x,y,z],a,j)=>
    [x,y-(1-j/5)*(.029*abs(sin(a))+.078*max(0,-cos(a))),z])
  // A low cap with a sweeping central fin skims under two beaten temple wings.
  path(g,[[0,.165,.145],[0,.222,.149],[0,.274,.115],[0,.305,.035],[0,.311,-.05],[0,.286,-.121],[0,.266,-.151]],
     [.009,.014,.016,.02,.021,.023,.016],brass,g.near?8:4)
  for(const s of [-1,1]){
    const c=(y:number,z:number):V=>[s*.094,y,z]
    path(g,[c(.151,.054),c(.104,.071),c(.045,.064),c(-.009,.108),c(-.061,.131),c(-.112,.146)],
      [.011,.013,.016,.014,.014,.004],sorrel,g.near?6:4)
    g.basis([.108*s,.144,.022],[0,0,-s],[0,1,0],[s,0,0],()=>{
      for(let k=0;k<(g.near?5:2);k++){
        const h=.061+.028*k
        const x=-.041+.009*k
        const w=.174+.02*k
        const v=.085+.041*k
        const wing=(u:number,f:number):V=>[
          s*(x+w*u),h-.1+.159*u*u+(v-.116)*u+f*.061*(1-u*.952),
          .006*k+.031*sin(u*PI)-.011*u+.009*sin(f*PI)]
        patch(g,g.near?7:3,g.near?3:1,wing,(u,f)=>f===0||k===4?brass:k%2?t.shadow:t.plate,s<0)
        patch(g,g.near?7:3,1,(u,f)=>{
          const p=wing(u,f);p[2]-=.002
          return p
        },brass,s>0)
      }
      if(!g.near)return
      g.beam([0,.006,-.008],[0,.006,.024],.031,brass,10,.026)
      g.beam([0,.006,.024],[0,.006,.028],.021,verdigris,8,.02)
      ray(g,(x,y)=>[x,y,.031],t.trim,0,.007,.017,.006,.663)
    })
    if(!g.near)continue
    // Open cheek, braided chin strap and a falling copper-coloured plait.
    path(g,[[.074*s,.17,.109],[s*.089,.13,.066],[s*.087,.061,.074],[s*.035,.003,.063],[0,-.005,.054]],
     [.013,.012,.009,.006,.005],strap,5)
    for(let j=0;j<3;j++){
      const points:V[]=[],w:number[]=[]
      for(let i=0;i<18;i++){
        const a=i*.91+j*TAU/3,u=i/17
        points.push([s*(.089+.014*sin(a)+.034*u),.117-.306*u,.061+.136*u+.009*cos(a)])
        w.push(.011-.004*u)
      }
      path(g,points,w,tint(sorrel,1.42+.15*j),4)
    }
    g.beam([s*.117,-.153,.181],[s*.118,-.13,.171],.021,t.trim,7)
    for(let i=0;i<3;i++){
      path(g,[[s*.02,.168+i*.007,.147],[s*.069,.169+i*.011,.118],[s*.101,.169+i*.021,.061],
        [s*.112,.149+i*.033,0],[s*.084,.103+i*.047,-.081]],i===1?.007:.0045,i===1?enamel:t.trim,4)
    }
    ray(g,(x,y)=>[x,y,.149],brass,.049*s,.188,.029,.007,s*1.02)
  }
  if(g.near){
    plaque(g,[[0,.129],[.014,.159],[0,.223],[-.014,.159]],.152,.012,brass)
    ray(g,(x,y)=>[x,y,.157],t.dark,0,.165,.021,.006)
    pelt(g,(a,k)=>[(.083+.013*k)*sin(a),.099-.056*k,-.021+(.122+.021*k)*cos(a)],.099,sorrel,3,17,1.3,TAU-2.6)
  }
  // The horsehair moves with its own joint, following the wind on a charge.
  g.joint=20
  for(let j=0;j<(g.near?22:4);j++){
    const a=j*2.4,x=.066*sin(a),z=.04*cos(a)
    const p:V[]=[[x*.21,0,.02],[x*.67,.082+z,-.034],[x*.85,.106+z,-.115],[x,.057+z,-.18],
     [x*1.06,-.073+z,-.198],[x*.85,-.226+z,-.212],[x*.96,-.394+cos(j*7.73)*.097,-.172+z]]
    if(g.near)lock(g,p,[.012,.019,.023,.026,.022,.017,.001],tint(j%4?mane:sorrel,.86+.22*sin(4.3*j)),.68,4)
    else path(g,[p[0],p[2],p[4],p[6]],[.024,.032,.029,.003],mane,3)
  }
  g.joint=2
}

/** Both a quilted shield coat and a lighter, fluted cavalry harness
 * share a padded base. Studded borders survive on the intermediate mesh. */
export function householdSuit(g:Forge,t:Theme){
  const cav=t.rider,n=g.near?18:8
  const coat=cav?verdigris:t.cloth
  g.joint=0
  g.loft([[-.176,.212,.15],[-.023,.2,.155],[.137,.165,.127]],cav?leather:t.dark,n,false)
  g.joint=1
  g.loft([[.027,.175,.137],[.18,.174,.136],[.31,.199,.153],[.458,.23,.143],[.535,.131,.108]],
    (a,k)=>grain(cav?t.dark:mail,a,k,.23),n)
  g.loft([[.083,.188,.152],[.116,.192,.16],[.204,.182,.146],[.294,.205,.163],[.369,.23,.178],[.443,.234,.163],[.503,.185,.133],[.532,.13,.11]],
    (a,k)=>grain(tint(coat,.87+.12*cos(a*(cav?12:18)+k*.21)),a,k,.26),n,false,([x,y,z],a,j)=>
     [x,y-.041*max(0,cos(a))**4*(1-j/7),z+cos(a)*.009*sin(1.3+11*a+j*.23)])
  for(const s of [-1,1]){
    const breast=(u:number,v:number,d=0):V=>{
      const a=(.67+.33*v)*u*PI*.497,y=.146+.112*abs(sin(a))+.239*v+.086*v**2-.093*(1-u)*v
      return [s*(.203+.039*v)*sin(a),y,(.143+.051*sin(PI*v*.93))*cos(a)+.022*(1-u)**3+d]
    }
    patch(g,g.near?12:4,g.near?6:3,breast,(u,v)=>grain(tint(cav?t.plate:dark,.93+.104*cos(u*17.2)),u*8,v*4,.269),s<0)
    if(g.near){
      for(let i=0;i<7;i++){
        const u=i*.134+.054
        patch(g,2,6,(p,v)=>breast(u+p*.012,v,.004),cav?brass:t.shadow,s<0)
        g.ball(breast(u,.121,.007),[.006,.006,.005],brass,5,3)
      }
      patch(g,12,1,(u,v)=>breast(u,.052*v,.006),brass,s<0)
      patch(g,12,1,(u,v)=>breast(u,.949+.051*v,.004),cav?brass:hide,s<0)
      const harness=(u:number,v:number,d=0):V=>{
        const x=s*(.094+.112*v+.046*(u-.5))
        return [x,.094+.288*v,.211-.033*(2*v-1)**2-1.94*x*x+d-.043*max(0,v-.9)*10]
      }
      patch(g,2,9,harness,leather,s<0)
      patch(g,1,9,(u,v)=>harness(.15+.058*u,v,.003),oldGold,s<0)
      const b=harness(.5,.894,.007)
      g.beam(b,[b[0],b[1],b[2]+.022],.031,brass,8,.025)
    }
  }
  // A standing band held by a leather roll. Each link runs over
  // one neighbour and under the next, and follows the collar's drape.
  if(g.near){
    const yoke=(u:number,v:number,h=0):V=>{
      const a=(u-.5)*2.223,r=.201-.039*v
      return [(r+h)*sin(a),.472+.044*v+.017*sin(4*a+1.21)-.014*cos(a),
        (.176-.012*v+h)*cos(a)+.019]
    }
    patch(g,27,4,yoke,tint(mailInk,.66))
    links(g,yoke,cav?oldGold:tint(mail,1.52),26,3)
    for(const k of [-.216,1.062]){
      patch(g,27,2,(u,v)=>yoke(u,k+v*.21,.0022+.0019*sin(PI*v)),cav?umber:strap)
      patch(g,27,1,(u,v)=>yoke(u,k+.081+v*.05,.0047),cav?brass:t.trim)
    }
  }
  // The neck is wrapped in a ring of dark mail and a rolled band of wool.
  g.loft([[.398,.186,.181],[.419,.186,.188],[.476,.217,.163],[.53,.175,.153],[.585,.121,.121]],
    (a,k)=>grain(k===0?brass:k===1?mailInk:cav?saffron:t.cloth,a,k,.279),n,false,([x,y,z],a,j)=>
      [x,y+.021*sin(4*a+j*.5)-.023*(1-j*.25)*cos(a),z+.013])
  g.loft([[.007,.199,.16],[.017,.21,.164],[.073,.2,.166],[.088,.194,.153]],
     (a,k)=>grain(k===0?oldGold:k===3?hide:strap,a,k,.266),n,false,([x,y,z],a)=>[x,y+.046*sin(a+.19),z])
  if(!g.near)return
  if(cav){
    pelt(g,(a,k)=>[(.161+.032*k)*sin(a),.546-.026*k,.141*cos(a)],.092,color(0x695440,HAIR),3,32,.72,TAU-1.44)
    g.basis([0,.302,.214],[1,0,0],[0,1,0],[0,0,1],()=>{
      plaque(g,[[0,-.098],[.042,-.032],[.048,.048],[0,.083],[-.048,.048],[-.042,-.032]],.009,.036,verdigris)
      for(const s of [-1,1])ray(g,(x,y)=>[x,y,.022],brass,.018*s,.009,.043,.012,.431*s)
      ray(g,(x,y)=>[x,y,.022],t.trim,0,-.017,.051,.008)
    })
  }else{
    mark(g,(x,y)=>[x*.083,.304+.066*y,.222-.026*x*x-.015*y*y],t.trim,false,false)
    const sling=(u:number,v:number,d=0):V=>{
      const x=.135-.306*v+.044*(u-.5)
      return [x,.083+.401*v+.042*(u-.5),-.197+.071*(2*v-1)**2-d]
    }
    patch(g,2,8,sling,strap,true)
    for(const i of [.04,.866])patch(g,1,9,(u,v)=>sling(i+.05*u,v,.002),hide,true)
    for(const s of [-1,1])for(let k=0;k<3;k++){
      const x=s*.144,z=.109,y=.163-.049*k
      path(g,[[x*.56,y-.012,z+.045],[x,y,z],[x*1.26,y+.023,z*.58],[x*1.31,y+.033,0]],
        [.006,.011,.013,.008],k===0?flax:umber,4)
    }
  }
  for(let i=0;i<7;i++){
    const a=i*.377-1.13
    if(abs(a)>.18)g.ball([.21*sin(a),.046+.046*sin(a+.19),.168*cos(a)],[.009,.009,.006],oldGold,5,3)
  }
  g.box([0,.052,.173],[.086,.055,.021],brass)
  g.box([0,.052,.183],[.063,.032,.012],strap)
  g.box([.017,.052,.191],[.051,.007,.009],t.trim)
  g.basis([-.186,.003,.089],[.614,0,.789],[0,1,0],[-.789,0,.614],()=>{
    g.loft([[-.097,.042,.026],[-.074,.07,.036],[.018,.069,.04],[.043,.055,.026]],leather,10)
    g.box([0,.003,.032],[.113,.051,.008],hide)
    g.beam([0,-.013,.038],[0,-.013,.049],.012,brass,6)
  })
}

export function householdArm(g:Forge,t:Theme,j:number){
  const n=g.near?12:6,s=j?-1:1,cav=t.rider
  g.joint=3+j*3
  g.loft([[-.328,.072,.076],[-.236,.081,.082],[-.17,.083,.088],[-.058,.091,.106],[.059,.062,.065]],
    (a,h)=>grain(h===1?t.dark:mail,a,h,.31),n,true)
  const count=g.near?3:1
  for(let i=0;i<count;i++){
    const y=-.139+.047*i,r=.107+.009*i
    g.loft([[y,r,.131],[y+.011,r+.002,.133],[y+.093,r-.011,.114],[y+(g.near?.132:.2),.055,.073]],
     (a,k)=>grain(k===0?(cav?brass:hide):i===1?dark:cav?t.plate:verdigris,a,k,.27),n,true,
     ([x,y,z],a)=>[x+.01*s,y-.047*sin(a)*s-.022*cos(2*a),z])
  }
  if(g.near){
    if(cav){
      for(let k=0;k<3;k++){
        const h=.023*k,w=.197-.043*k
        g.basis([s*(.129+.007*k),-.118+h,.008],[0,0,-s],[0,1,0],[s,0,0],()=>{
          plaque(g,[[-.086,0],[.074,-.009],[w,.067+h],[.033,.062],[-.069,.028]],.007,.016,k===1?t.plate:brass)
        })
      }
    }else{
      for(const h of [-.21,-.174])g.loft([[h,.093,.097],[h+.021,.092,.097]],h<-.19?leather:t.cloth,n,false)
      for(let i=-2;i<=2;i++)g.ball([s*(.014+.121*cos(i*.57)),-.069,.131*sin(i*.57)],[.008,.009,.008],oldGold,5,3)
    }
  }
  g.joint++
  g.loft([[-.301,.054,.06],[-.218,.06,.067],[-.089,.074,.083],[.041,.068,.064]],strap,n)
  g.loft([[-.273,.059,.066],[-.247,.064,.071],[-.081,.08,.086],[-.046,.082,.089]],
    (a,k)=>grain(k===0?brass:k===3?hide:cav?verdigris:leather,a,k,.195),n,false,
    ([x,y,z],a,j)=>[x,y+.019*j*sin(a)*s,z])
  if(!g.near)return
  for(let k=-2;k<=2;k++){
    const a=k*.487+s*PI/2
    path(g,[[.064*sin(a),-.253,.072*cos(a)],[.078*sin(a),-.126,.086*cos(a)],[.084*sin(a),-.066+.049*sin(a)*s,.092*cos(a)]],
      [.005,.011,.007],k%2?dark:cav?brass:t.plate,4)
  }
  g.loft([[-.238,.074,.081],[-.213,.073,.08]],hide,10,false)
}
