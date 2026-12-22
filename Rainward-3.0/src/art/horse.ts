import { Forge, color, type V, type Ring, type C, tint, TAU } from './mesh'
import { leather, strap, hide, bright, iron, gold, bone, grain, HAIR, HORN, SKIN } from './livery'
import { mark, patch, path, ray, type Map2 } from './trim'

const {sin,cos,abs,pow,PI}=Math
const coat=color(0x81482e,HAIR),mane=color(0x2b2020,HAIR),point=color(0x48302a,HAIR)
const shade=color(0x593329,HAIR),nose=color(0x513b37,SKIN),hooves=color(0x443736,HORN)
const teal=color(0x27654c),deep=color(0x14382d),sun=color(0xd6ab5d,.61)
const eye=color(0x16120f,.32),iris=color(0x6d3a1c)
function satin(c:C){
  return (a:number,h:number)=>grain(tint(c,.92+.09*cos(a)),a,h,.1)
}

/** Longitudinal loft. Sections describe z, half width, half height, centre y. */
function body(g:Forge,sections:Ring[],paint:C|((a:number,h:number)=>C),n:number,cap=true){
  g.basis([0,0,0],[1,0,0],[0,0,1],[0,-1,0],()=>{
    g.loft(sections.map(([z,x,y,h=0])=>[z,x,y,-h]),paint,n,cap)
  })
}

function barrel(g:Forge){
  g.joint=0
  const n=g.near?20:g.far?5:9
  if(g.near){
    body(g,[[-.928,.061,.085,.042],[-.893,.161,.19,.035],[-.817,.243,.263,.022],
      [-.693,.306,.318,.012],[-.539,.324,.336,.009],[-.401,.306,.333,-.014],
      [-.247,.305,.326,-.049],[-.128,.309,.323,-.073],[.046,.322,.341,-.087],
      [.223,.321,.369,-.071],[.387,.304,.384,-.033],[.526,.281,.373,-.028],
      [.683,.252,.309,-.051],[.772,.189,.218,-.054],[.821,.106,.119,-.041],[.842,.031,.027,-.039]],satin(coat),n)
    for(const s of [-1,1]){
      // Pectorals, gluteals and shoulder musculature taper into the moving limbs.
      g.ball([s*.151,-.105,.573],[.148,.289,.242],satin(coat),12,8)
      g.ball([s*.165,.013,-.57],[.163,.315,.285],satin(coat),13,8)
      g.ball([s*.173,.04,.476],[.144,.279,.205],satin(coat),12,7)
    }
  }else if(g.far)body(g,[[-.89,.174,.207,.034],[-.528,.334,.381,-.02],[.428,.342,.391,-.029],[.812,.187,.25,-.041]],coat,5)
  else body(g,[[-.888,.166,.195,.033],[-.569,.332,.351,0],[-.027,.323,.36,-.057],[.445,.321,.382,-.026],[.803,.184,.245,-.04]],coat,n)
  // Padded saddle and cantle, seat height +.326 from the barrel centre.
  if(!g.far)body(g,[[-.378,.171,.036,.241],[-.293,.253,.077,.286],[-.242,.24,.073,.278],
    [-.152,.203,.058,.263],[.087,.199,.06,.264],[.224,.208,.066,.311],[.267,.15,.043,.317]],strap,g.near?12:6)
  for(const s of [-1,1]){
    // The blanket follows the convex rump, narrowing behind the girth.
    const cloth:Map2=(u,v)=>{
      const z=-.704+u*1.001,bell=.032*sin(PI*v),corner=pow(abs(2*u-1),7)
      const y=.255-.582*v+.117*corner*v*v+.036*cos(u*TAU)
      const x=.276+.069*Math.min(1,v*2.7)-.014*corner+bell+.017*sin(u*17)*v
      return [s*x,y,z]
    }
    patch(g,g.near?19:g.far?2:5,g.near?7:g.far?1:2,cloth,(u,v)=>tint(teal,.81+.1*sin(17*u)+.11*v),s<0)
    if(!g.far){
      patch(g,g.near?11:4,g.near?4:1,(u,v)=>{
        const p=cloth(u,0)
        return [p[0]*(1-v),p[1]+.078*sin(v*PI*.6)-.036*pow(sin(u*PI),2)*v,p[2]]
      },teal,s>0)
      patch(g,g.near?14:4,g.near?5:1,(u,v)=>{
        const p=cloth(u,v)
        return [p[0]-.011*s,p[1]-.001,p[2]]
      },deep,s>0)
    }
    if(g.near){
      for(const yy of [.84,.94])patch(g,19,1,(u,v)=>{
        const p=cloth(u,yy+.023*v);p[0]+=s*.006;return p
      },sun,s<0)
      for(const xx of [.027,.951])patch(g,1,7,(u,v)=>{
        const p=cloth(xx+u*.017,v);p[0]+=s*.006;return p
      },sun,s<0)
      const symbol:Map2=(x,y)=>{
        const p=cloth(.248-.221*x*s,.432-.298*y)
        p[0]+=s*.016;return p
      }
      mark(g,symbol,sun)
      // Saddle flaps, stirrup leathers and brass irons.
      patch(g,5,5,(u,v)=>{
        const p=cloth(.476+.337*u,v*.7)
        p[0]+=.012*s;return p
      },leather,s<0)
      path(g,[[s*.171,.301,.061],[s*.341,.192,.08],[s*.397,.014,.068],[s*.397,-.294,.066]],
        [.022,.018,.017,.014],strap,5)
      const x=s*.398
      path(g,[[x,-.291,.067],[x-.078,-.327,.068],[x-.088,-.378,.068],[x+.088,-.378,.068],[x+.078,-.327,.068],[x,-.291,.067]],
        .009,sun,5)
      path(g,[[s*.188,.29,-.257],[s*.26,.215,-.274],[s*.362,.064,-.26],[s*.35,-.154,-.249]],
        [.019,.02,.018,.016],hide,5)
      g.ball([s*.362,.061,-.265],[.019,.034,.034],gold,7,4)
    }
    if(!g.far){
      // Breast strap.
      path(g,[[s*.277,.119,.224],[s*.325,-.021,.472],[s*.296,-.117,.667],[s*.188,-.16,.794],[0,-.161,.841]],
        g.near?.034:.032,leather,g.near?7:4)
      if(g.near){
        for(const z of [.408,.527,.667]){
          const p:V=z===.667?[s*.314,-.117,.691]:[s*.349,z<.5?.003:-.039,z]
          g.ball(p,[.019,.019,.019],gold,6,4)
        }
      }
    }
  }
  if(g.near){
    body(g,[[-.393,.121,.063,.286],[-.341,.194,.069,.319],[-.312,.207,.063,.336],[-.29,.198,.051,.337]],leather,12)
    body(g,[[-.367,.176,.072,.312],[-.352,.192,.078,.315]],sun,12,false)
    g.beam([0,-.16,.819],[0,-.16,.882],.084,gold,12,.081)
    g.beam([0,-.16,.88],[0,-.16,.892],.069,deep,12)
    mark(g,(x,y)=>[x*.071,-.16+y*.056,.894],gold)
    // Girth wraps beneath the barrel.
    body(g,[[.116,.337,.367,-.077],[.194,.337,.374,-.076]],strap,18,false)
  }
}

function neck(g:Forge){
  g.joint=1
  const n=g.near?16:g.far?5:8
  if(g.far){
    g.loft([[-.102,.247,.321,-.027],[.284,.218,.291,-.046],[.753,.121,.143]],coat,4,true)
    path(g,[[0,.011,-.259],[0,.31,-.301],[0,.691,-.153]],[.06,.078,.042],mane,3)
    return
  }
  if(g.near){
    g.loft([[-.174,.217,.269,-.024],[.024,.235,.303,-.013],[.157,.215,.279,-.039],
      [.307,.187,.247,-.052],[.477,.157,.198,-.058],[.602,.133,.162,-.05],
      [.684,.119,.139,-.024],[.745,.104,.108,.002]],satin(coat),n)
    for(const s of [-1,1]){
      path(g,[[s*.138,.624,.031],[s*.17,.445,.021],[s*.197,.296,.009],[s*.205,.116,.042]],
        [.007,.023,.036,.015],tint(coat,1.046),6)
    }
  }else g.loft([[-.103,.226,.294,-.017],[.263,.209,.265,-.04],[.672,.127,.144,-.022],[.754,.096,.101]],coat,n)
  // Uneven dark crest, pulled back by the wind.
  const crest:V[]=[[0,-.031,-.26],[0,.151,-.31],[0,.354,-.292],[0,.529,-.218],[0,.67,-.159],[0,.767,-.088]]
  path(g,crest,[.054,.059,.061,.06,.049,.036],mane,g.near?9:g.far?3:5)
  if(g.near){
    for(let j=0;j<18;j++){
      const u=j/17,h=.031+.724*u,z=-.301-.035*sin(4.3*u)+.164*pow(u,2.2)
      const d=.117+.096*sin(j*7.44)**2
      const x=.023+.008*cos(j*3.4)
      path(g,[[.008,h,z+.02],[x,h+.017,z-.05],[x+.047,h-.034,z-.092],[x+.106,h-d,z-.019]],
        [.024,.035,.029,.0015],tint(mane,.89+.31*sin(5*j)),5)
    }
    for(let j=0;j<8;j++){
      const h=.21+.07*j,z=-.338+.211*pow(h/.74,2.2)
      path(g,[[-.016,h,z+.016],[-.046,h-.014,z-.054],[-.107,h-.139,z-.047]],
        [.027,.023,.001],tint(mane,1.2),5)
    }
  }
}

function horseHead(g:Forge){
  g.joint=2
  const n=g.near?18:g.far?5:8
  if(g.far){
    body(g,[[-.104,.113,.129],[.113,.149,.176,-.023],[.545,.084,.097]],coat,4)
    for(const s of [-1,1])g.loft([[.071,.048,.044,0,.079*s],[.266,.007,.011,-.095,.121*s]],mane,3,false)
    return
  }
  if(g.near){
    body(g,[[-.142,.067,.095,-.016],[-.076,.116,.133,-.012],[.018,.14,.157,-.032],
      [.095,.148,.163,-.037],[.149,.135,.155,-.028],[.228,.115,.125,-.018],
      [.323,.09,.096,-.013],[.382,.085,.087,-.007],[.416,.092,.092,-.004],
      [.476,.099,.094,.001],[.523,.083,.071,.004],[.551,.046,.039,.016]],
      (a,h)=>grain(tint(h>=8?nose:coat,.91-.1*cos(a)),a,h,.081),n)
  }else body(g,[[-.112,.087,.107],[.088,.142,.161,-.026],[.325,.094,.108,-.011],[.536,.083,.077]],
    (_a,h)=>h===3?nose:coat,n)
  for(const s of [-1,1]){
    // Forward-pricked ears with the pinna inset.
    g.loft([[.067,.034,.042,-.013,s*.07],[.133,.042,.049,-.046,s*.087],[.22,.026,.031,-.084,s*.11],[.269,.004,.006,-.095,s*.127]],
      (_a,h)=>h>1?mane:coat,g.near?8:4,false)
    if(g.near){
      g.tri([s*.086-.024,.139,.003],[s*.086+.026,.139,.002],[s*.121,.245,-.073],shade)
      g.ball([s*.108,-.061,.093],[.059,.123,.118],satin(coat),10,6)
      g.ball([s*.135,.033,.15],[.029,.039,.046],shade,9,6)
      g.ball([s*.147,.039,.153],[.023,.024,.032],eye,10,6)
      g.ball([s*.163,.039,.157],[.008,.016,.022],iris,8,4)
      g.ball([s*.171,.04,.157],[.003,.006,.017],eye,7,4)
      g.ball([s*.173,.049,.167],[.003,.004,.005],bright,5,3)
      path(g,[[s*.124,.061,.103],[s*.149,.064,.147],[s*.131,.067,.188],[s*.099,.063,.237]],
        [.013,.012,.011,.005],tint(coat,1.09),5)
      g.ball([s*.074,.025,.492],[.034,.035,.048],tint(nose,1.16),8,5)
      g.ball([s*.093,.027,.508],[.019,.024,.028],eye,7,4)
      path(g,[[s*.081,-.048,.422],[s*.089,-.043,.459],[s*.081,-.036,.512],[s*.039,-.027,.541],[0,-.022,.543]],
        .004,mane,4)
      // Headstall, cheekpieces and bit.
      path(g,[[s*.06,.095,-.079],[s*.128,.018,-.044],[s*.169,-.052,.048],[s*.165,-.063,.139],[s*.107,-.047,.308],[s*.097,-.044,.443]],
        [.022,.022,.021,.018,.016,.012],strap,6)
      for(const k of [0,1]){
        const a:V=k?[s*.113,-.05,.422]:[s*.174,-.051,.074]
        g.ball(a,[.007,.033,.034],gold,9,6)
        g.ball([a[0]+s*.007,a[1],a[2]],[.006,.023,.023],k?iron:deep,7,5)
      }
    }else if(!g.far)g.ball([s*.137,.035,.15],[.024,.025,.032],eye,5,3)
  }
  if(!g.far){
    body(g,[[.347,.097,.095,-.01],[.394,.098,.096,-.009]],leather,g.near?16:8,false)
    if(g.near){
      body(g,[[.357,.099,.097,-.01],[.37,.1,.097,-.009]],gold,16,false)
      const brow:Map2=(u,v)=>{
        const x=(u*2-1)*(.104-.076*v)
        return [x,.148-.047*v-.027*(u*2-1)**2,.056+v*.283]
      }
      patch(g,7,6,brow,(u,v)=>u<.14||u>.86||v<.15?sun:deep,true)
      ray(g,(x,y)=>[-x,.153-.018*y,.146+y*.116],gold,0,0,.81,.027)
      g.ball([0,.153,.119],[.038,.013,.041],gold,8,4)
      path(g,[[0,.098,-.037],[.007,.146,.005],[.028,.157,.068],[.065,.115,.137]],
        [.039,.041,.034,.001],mane,6)
      path(g,[[0,.084,.387],[.011,.095,.441],[0,.094,.495],[.017,.066,.529]],
        [.009,.012,.021,.009],bone,6)
    }
  }
}

function leg(g:Forge,index:number){
  const front=index<2,r=front?1:1.109,n=g.near?11:g.far?4:6
  const first=front?.381:.439,second=front?.447:.465,third=front?.373:.385
  g.joint=3+index*4
  if(g.far){
    g.loft([[-first-.041,.089,.094],[.054,.184*r,.205*r]],coat,3,false)
    g.joint++
    g.loft([[-second-.044,.067,.076],[.056,.111,.114]],shade,3,false)
    g.joint++
    g.loft([[-third-.039,.061,.072],[.051,.067,.078]],point,3,false)
    g.joint++
    g.loft([[-.164,.094,.103,.067],[.028,.06,.07]],hooves,3,true)
    return
  }
  if(g.near)g.loft([[-first-.034,.065,.079],[-first+.037,.09,.103],
    [-first*.64,.119*r,.143*r,.013],[-first*.27,.139*r,.172*r],[.049,.139*r,.154*r],[.115,.094,.106]],
    satin(coat),n)
  else g.loft([[-first-.044,.076,.085],[-first*.32,.144*r,.159*r],[.053,.124,.151]],coat,n,false)
  g.joint++
  if(g.near){
    g.loft([[-second-.042,.057,.069],[-second,.064,.079],[-second+.068,.056,.066],
      [-second*.53,.076,.083,-.008],[-.119,.094,.106],[.014,.087,.088],[.058,.063,.076]],
      (a,h)=>grain(h<3?point:coat,a,h,.11),n)
    g.loft([[-second+.034,.068,.081],[-second+.057,.067,.078]],leather,n,false)
    if(!front)g.ball([0,-second+.018,-.054],[.059,.084,.051],shade,7,4)
  }else g.loft([[-second-.042,.058,.069],[-.073,.094,.104],[.042,.076,.079]],point,n,false)
  g.joint++
  const sock=index===1||index===2?color(0xcbb791,HAIR):point
  if(g.near)g.loft([[-third-.035,.053,.066,-.012],[-third,.061,.07,-.009],
    [-third+.059,.045,.053],[-.112,.042,.048],[.012,.056,.067],[.051,.048,.052]],
    (a,h)=>grain(h<3?sock:point,a,h,.062),n)
  else g.loft([[-third-.031,.055,.062],[.026,.053,.063]],point,n,false)
  g.joint++
  if(g.near){
    g.loft([[-.091,.052,.066,.052],[-.059,.048,.059,.032],[.001,.05,.058,-.001],[.03,.045,.053,-.003]],sock,n)
    g.loft([[-.163,.079,.092,.071],[-.147,.082,.094,.07],[-.124,.079,.089,.064],[-.071,.065,.068,.049]],
      (a,h)=>h===0?iron:grain(hooves,a,h,.09),n)
  }else g.loft([[-.164,.082,.094,.071],[-.079,.073,.083,.054],[.021,.048,.056]],hooves,n)
}

function tail(g:Forge){
  const n=g.near?10:g.far?4:6
  for(let j=0;j<2;j++){
    g.joint=19+j
    const a=j?.112:.081
    if(g.far){
      g.loft([[-.539,a,a],[.036,.087,.08]],mane,4,false)
      continue
    }
    g.loft([[-.502,a,a*.93],[-.234,.103,.095],[.037,j?.09:.065,j?.081:.063]],
      (a,h)=>grain(mane,a,h,.16),n,true,([x,y,z],a,h)=>[x,y-(j&&h===0?.077*abs(sin(a*7)):.013),z])
    if(g.near)for(let i=0;i<8;i++){
      const b=TAU*i/8,x=sin(b),z=cos(b)
      path(g,[[x*.018,.017,z*.041],[x*.076,-.159,z*.078],[x*.094,-.345,z*.091],
        [x*(a+.034),-.497-.071*j*abs(sin(17*b)),z*(a+.026)]],
        [.024,.037,.034,.001],tint(mane,.91+.13*sin(i*5)),5)
    }
  }
}

export function horseMesh(g:Forge){
  barrel(g);neck(g);horseHead(g)
  for(let i=0;i<4;i++)leg(g,i)
  tail(g)
  if(!g.far)for(let i=0;i<2;i++){
    g.joint=21+i
    g.loft([[0,.011,.011],[.23,.009,.009],[.5,.009,.009],[.75,.009,.009],[1,.012,.012]],leather,4,false,
      ([x,y,z])=>[x+.067*sin(y*PI),y,z+(i===0?1:-1)*.155*sin(y*PI)])
  }
}
