import {type Forge,tint,color,type V,TAU} from './mesh'
import {grain,type Theme,oldGold,strap,leather,bone,HAIR} from './livery'
import {patch,plaque,path,ray,sweep} from './trim'
import {lock,pelt} from './fibre'

const {max,sin,cos,abs,PI}=Math
const helm=color(0x33363b,.68),lip=color(0x767675,.71),pit=color(0x1e1918)
const oxide=color(0x6b4538,.49),ironGrey=color(0x4d5054,.69),hair=color(0x2f241e,HAIR)
const rags=color(0x6a2c20),hemp=color(0x9a7f5f)
export function ironCap(g:Forge,t:Theme){
  if(t.who==='runner')hood(g,t)
  else if(t.pike)lobster(g,t)
  else locks(g,t)
}

/** A soldier who carries a pike cannot use a shield. A flared articulated
 * neck skirt, one deep cheek and a punched steel half-mask make up the helm. */
function lobster(g:Forge,t:Theme){
  const n=g.near?18:8
  const soot=(a:number,j:number)=>grain(tint(helm,.96+.41*cos(4*a+.32*j)),a,j,.371)
  g.loft([[.162,.119,.157],[.194,.126,.161],[.247,.108,.123,-.022],[.293,.081,.102,-.051],[.327,.027,.047,-.078]],
    (a,j)=>j===1?lip:soot(a,j),n,'top',([x,y,z],a,j)=>
      [x+.004*sin(7*a+j),y-(1-.25*j)*(.103*max(0,-cos(a))+.023*abs(sin(a)))+.004*sin(6*a),z-.008*cos(5*a)])
  for(let i=0;i<(g.near?4:2);i++){
    const h=-.044+(g.near?.047:.084)*i,r=.161-.01*i
    g.loft([[h,r,r+.031,-.049],[h+.012,r+.004,r+.037,-.049],[h+.114,r-.026,r+.013,-.034]],
     (a,j)=>j===0?pit:j===1?ironGrey:soot(a,2*i+j),g.near?13:6,false,([x,y,z],a,k)=>
      [x,y+.019*sin(5*a+i)+.033*abs(sin(a)),z+.004*sin(9*a+k)],1.32,TAU-2.64)
  }
  const visor=(u:number,v:number,d=0):V=>{
    const a=2.809*(u-.5),b=abs(sin(a))
    const y=.159+.056*b-.091*b**4-.012*(1-b)**11
    return [(.127+.021*(1-v)+d)*sin(a),y+.041*v+.009*cos(8*a),(.185+d-.03*v)*cos(a)+.011*cos(6*a)]
  }
  patch(g,n,3,visor,(u,v)=>v===0?lip:soot(u*12,v*11))
  if(g.near){
    patch(g,n,3,(u,v)=>visor(u,v,-.009),pit,true)
    patch(g,n,1,(u,v)=>visor(u,0,-.009*v),ironGrey,true)
    for(const f of [0,1])patch(g,1,3,(u,v)=>visor(f,v,-.009*u),ironGrey,f===0)
  }
  for(const s of [-1,1]){
    const cheek=(u:number,v:number,d=0):V=>{
      const a=.181+u*1.112,h=s>0?.026:-.006
      const y=.098-.036*abs(2*u-1)**2+.046*u
      return [s*sin(a)*(.131+.002*v+d),h+y*v-.056*sin(PI*u)+.033*(1-v)*u,.177*cos(a)+.01*sin(9*u)+d]
    }
    if(g.near){
      patch(g,13,1,(u,v)=>cheek(u,.938+.067*v,.002),lip,s<0)
      for(let i=0;i<5;i++){
        const p=visor(.5+s*(.074+.084*i),.46,.001)
        g.ball(p,[.007,.007,.007],i===1?oxide:lip,5,3)
      }
    }
    patch(g,g.near?11:4,4,cheek,(u,v)=>soot(u*4,v),s<0)
    // Spine of the helmet folds into a sharp, swept fin at the rear.
    path(g,[[s*.009,.187,.178],[s*.022,.243,.129],[s*.028,.291,.067],[s*.028,.331,-.042],
     [s*.018,.354,-.138],[s*.011,.339,-.243]], [.008,.016,.019,.019,.018,.001],s===1?ironGrey:helm,g.near?5:3)
  }
  const shield=(u:number,v:number,d=0):V=>{
    const a=(u-.5)*2.41
    return [(.136+d)*sin(a),.003+.108*v+.024*abs(sin(a))-.028*(1-v)*cos(a)+.009*sin(7*a),
      (.183+d)*cos(a)+.016+.013*(1-abs(sin(a)))**8]
  }
  patch(g,n,4,shield,(u,v)=>v===0?oxide:soot(u*8,v*8))
  if(g.near){
    for(let i=-3;i<=3;i++){
      const k=.5+.085*i
      patch(g,2,4,(u,v)=>shield(k+.046*(u-.5)+.012*v,.163+.657*v-.015*abs(i),.003),
        (u,v)=>u===1?lip:v===0?oxide:pit)
    }
    plaque(g,[[0,.084],[.017,.114],[.019,.166],[0,.22],[-.014,.158],[-.008,.112]],.193,.019,ironGrey)
  }
  // Some files wear the higher rear crest and side guard.
  g.joint=23
  g.basis([0,.237,-.029],[0,0,-1],[0,1,0],[1,0,0],()=>{
    plaque(g,[[-.157,.003],[.036,.004],[.212,.093],[.179,.168],[.069,.174]],.011,.021,ironGrey)
    if(g.near)for(let i=0;i<4;i++){
      const x=i*.039
      path(g,[[x-.058,.038,.015],[x+.028,.146,.015]],.005,oxide,4)
    }
  })
  g.joint=2
}

function locks(g:Forge,t:Theme){
  const chief=t.who==='vark',n=g.near?20:8
  const band=chief?helm:rags
  g.loft([[.172,.106,.135],[.205,.113,.143],[.242,.103,.128,-.008],[.271,.082,.104,-.018],[.29,.054,.071,-.026],[.299,.02,.027,-.03]],
    (a,j)=>grain(chief?ironGrey:hair,a,j,.359),n,'top',([x,y,z],a,j)=>
    [x,y-(1-j*.2)*(.117*max(0,-cos(a))+.015*sin(4*a)+.029*abs(sin(a))),z-.006])
  const count=g.near?27:6
  for(let i=0;i<count;i++){
    const q=i/(count-1),a=1.03+q*(TAU-2.06)
    const x=sin(a),z=cos(a),y=.16+.033*sin(i*27.4),k=.025*cos(i*7.38)
    const points:V[]=[[x*.083,y+.048,z*.098],[x*.107,y,z*.117-.031],[x*.123,y-.069,z*.142-.049],
      [x*(.136+k),.007,z*.159-.069],[x*(.129-k),-.066,z*.193-.106],
      [x*(.166+k),-.13+.064*k,z*.219-.149],[x*.153,-.239+4*k,z*.256-.127]]
    if(g.near){
      lock(g,points,[.014,.026,.027,.023,.02,.016,.0006],tint(hair,1.13+.39*cos(i*4.6)),.71,4)
      if(i%4===1)g.beam(points[3],points[4],.019,i%3?leather:oldGold,6,.017)
    }else path(g,[points[0],points[2],points[4],points[6]],[.021,.047,.036,.001],hair,4)
  }
  for(let k=0;k<(g.near?3:1);k++){
    const h=.171+.021*k,r=.123-.003*k
    g.loft([[h,r,.147],[h+.012,r+.002,.153],[h+.049,r-.007,.132]],(a,j)=>
      grain(tint(j===0?chief?lip:pit:band,1+.21*sin(6*a+j)),a,j,.28),n,false,
      ([x,y,z],a)=>[x,y-.118*max(0,-cos(a))+.022*sin(a+.89*k)+.014*sin(4*a),z+.002])
  }
  if(chief){
    g.loft([[.243,.082,.127],[.266,.089,.131],[.331,.043,.116,-.044],[.347,.029,.09,-.056]],
      (a,j)=>grain(j===1?oxide:helm,a,j,.27),n,true)
    for(let s of [-1,1]){
      g.basis([s*.106,.127,.028],[0,0,-s],[0,1,0],[s,0,0],()=>{
        plaque(g,[[-.071,0],[-.032,-.109],[.081,-.162],[.112,.056],[-.053,.084]],.017,.027,helm)
        if(g.near){
          g.beam([0,.029,.011],[0,.029,.041],.032,lip,8,.027)
          for(let i=0;i<3;i++)ray(g,(x,y)=>[x,y,.026],pit,.012+.028*i,-.06,.05,.008,-.19)
        }
      })
      const brow=(u:number,v:number,d=0):V=>{
        const x=.008+.128*u,r=.177+.038*u-.049*u**5
        return [s*x,r+.044*v-.019*(1-u)**4,.149-.007*v-4.1*x*x+d]
      }
      patch(g,n,3,brow,(u,v)=>v===0?lip:helm,s<0)
      if(g.near){
        patch(g,15,1,(u,v)=>brow(u,v*.112,.0018),lip,s<0)
        patch(g,15,1,(u,v)=>brow(u,0,-.017*v),pit,s>0)
        for(let j=0;j<4;j++){
          g.ball(brow(.17+j*.239,.611,.001),[.006,.006,.006],oxide,5,3)
          const a=.057+.236*j
          patch(g,2,6,(u,v)=>brow(a+.018*u+.031*v+.009*sin(9*v+j),.047+.424*v,.0021),
            (u,v)=>u===0?pit:v>.61?oxide:lip,s<0)
        }
        for(let i=0;i<4;i++){
          const radius=.117+.008*i,h=.071+.013*cos(i*1.44)
          const j=i*.025
          const col=tint(hair,.876+.2*sin(i*5.44))
          lock(g,[[s*.103,h+.004,.067-j],[s*radius,h-.042,.047-j],
            [s*(.125+.009*sin(i)),h-.095,.057-j],[s*.149,h-.18,.082-j],
            [s*(.159+.011*cos(i)),h-.244+.012*cos(i),.059-j]],
            [.002,.009,.008,.006,.0002],col,.67,4)
        }
      }
    }
    if(g.near){
      for(let k=0;k<7;k++){
        const a=k/6
        path(g,[[0,.301+a*.028,.061-.152*a],[0,.355+.042*sin(a*PI),.035-.191*a],
          [.011*cos(k*4),.411+.042*sin(a*PI)-.054*a,-.049-.248*a]],
          [.031,.021,.001],k%3?ironGrey:oxide,6)
      }
      pelt(g,(a,k)=>[(.091+.021*k)*sin(a),.124-.022*k,.141*cos(a)],.089,color(0x281e19,HAIR),3,19,1.26,TAU-2.52)
    }
    plaque(g,[[0,.109],[.018,.176],[0,.281],[-.021,.174]],.158,.024,helm)
    if(g.near){
      plaque(g,[[-.003,.128],[.006,.174],[.001,.265],[-.008,.173]],.166,.013,ironGrey,.1,lip)
      g.ball([-.001,.201,.172],[.005,.007,.004],oldGold,6,4)
      for(let i=0;i<4;i++){
        const k=.219+.015*i
        g.beam([-.003,k,.171],[.003,k+.005,.171],.0016,pit,3)
      }
    }
    return
  }
  // Greasy hair is raked back over the crown and under the rag.
  if(g.near)for(let i=0;i<46;i+=g.plain?2:1){
    const r=i*2.93,k=sin(r*1.7),x=.094*sin(((i%23+.5)/11.5-1+.05*k)*1.45)
    const h=.297-1.9*x*x+(i<23?0:.006)+.005*sin(r*2.3),d=.012*cos(r*1.3)
    lock(g,[[x*.95,h-.062,.112-3*x*x],[x+d*.3,h-.012,.07-2*x*x],[x*1.03+d*.7,h+.004,-.012],
      [x*1.04+d,h-.022,-.092+3*x*x],[x*1.02+d*1.4,h-.095-.01*k,-.148+4*x*x],[x*1.05+2*d,h-.16-.03*k,-.166+4*x*x]],
      [.002,.0048+.002*k,.0058+.002*k,.0052,.0045,.0002],tint(hair,1.02+.36*k),.6,4)
  }
  // A climber binds his hair into the grip side to keep his eyes clear.
  g.beam([.089,.149,.084],[.126,.154,.101],.027,strap,8)
  for(let j=0;j<(g.near?6:2);j++){
    const h=.032*j
    path(g,[[.111,.156,.092],[.134,.126,.054-h*.4],[.137,.039,.084-h*.6],[.13+.035*sin(j),-.079,.027-h],
      [.179+h*.46,-.17+h*.3,.074-h]], [.012,.024,.02,.016,.0004],j%2?band:leather,5)
  }
  if(g.near){
    // Wind-torn, waxed strands pulled free of the climber's knot.
    for(const s of [-1,1])for(let i=0;i<17;i++){
      const q=sin(4.68*i+s),d=i*.0067,k=cos(2.456*i)
      lock(g,[[s*(.09+.006*q),.194,.121-d],[s*.106,.144,.123-d],[s*(.121+.008*k),.096,.109-d],
        [s*(.136+.017*q),.033,.094-d],[s*(.134+.015*k),-.019,.111-d],
        [s*(.156+.031*q),-.087+.017*k,.113-d],[s*(.174+.037*k),-.131-.039*q,.112-d]],
        [.001,.0024,.0033,.0039,.0028,.0016,.00004],tint(hair,1.37+.45*k),.46,3)
    }
    for(const s of [1,-1]){
      const a=(u:number,v:number):V=>{
        const b=(.17+u*1.07)*s,h=.181+.017*sin(b+.89)+.014*sin(4*b)
        return [.127*sin(b),h+.011*v+.007*cos(8*u),.158*cos(b)]
      }
      patch(g,15,2,a,(u,v)=>grain(v<.5?pit:leather,u,v,.32),s<0)
      for(let i=0;i<10;i++)g.beam(a(i/10,0),a(i/10+.025,.83),.00133,hemp,4)
    }
    for(let i=0;i<13;i++){
      const a=i*.327-1.7
      path(g,[[sin(a)*.119,.192+.017*sin(a),.148*cos(a)],[sin(a+.117)*.122,.213+.018*sin(a),.145*cos(a+.117)]],.0025,hemp,3)
    }
    g.dress(5,()=>{
      g.basis([-.087,.146,.029],[.592,0,.806],[0,1,0],[-.806,0,.592],()=>{
        plaque(g,[[-.046,-.023],[-.038,-.091],[.039,-.079],[.061,.062],[-.064,.047]],.027,.017,ironGrey)
        g.beam([.026,.021,.022],[.026,.021,.038],.012,oxide,5)
      })
    })
  }
}

function hood(g:Forge,t:Theme){
  const n=g.near?21:8
  g.loft([[-.034,.151,.169,-.021],[.096,.138,.155,-.018],[.192,.119,.144,-.011],[.258,.096,.112,-.024]],
    (a,h)=>grain(tint(t.dark,.92+.15*sin(13*a)),a,h,.17),n,false,
    ([x,y,z],a)=>[x,y+.017*sin(a*5),z],.82,TAU-1.64)
  g.loft([[.15,.135,.179],[.172,.139,.183],[.219,.124,.159],[.265,.095,.111],[.287,.071,.091,-.079],[.317,.034,.055,-.129]],
    (a,h)=>grain(tint(t.cloth,h===0?.45:.7+.214*abs(sin(13*a-h*.25))),a,h,.21),n,'top',
    ([x,y,z],a,h)=>[x+.009*sin(5*a),y+.016*cos(a)+.007*sin(4*a),z-.004-.007*h])
  g.loft([[.153,.146,.188],[.169,.144,.188],[.192,.139,.181]],
    (a,h)=>grain(h===0?leather:strap,a,h),n,false,
    ([x,y,z],a,h)=>[x+.004*sin(5*a),y+.016*cos(a)+.007*sin(4*a),z-.004*h])
  if(!g.near)return
  for(const s of [-1,1]){
    sweep(g,[[s*.113,-.029,.088],[s*.107,.058,.116],[s*.091,.135,.131],[s*.102,.18,.118]],
      [.016,.023,.017,.009],tint(t.cloth,.723),6)
    path(g,[[s*.054,.171,.17],[s*.115,.15,.099],[s*.121,.09,.089],[s*.119,-.019,.111]],
      [.004,.009,.013,.006],leather,5)
    path(g,[[s*.126,.159,.092],[s*.138,.139,.01],[s*.129,.109,-.065],[s*.096,.063,-.105]],
      [.008,.006,.007,.002],t.trim,5)
    for(let i=0;i<4;i++){
      const a=s*(.333+.352*i)
      g.ball([.146*sin(a),.179+.015*cos(a)+.006*sin(a*4),.186*cos(a)],
        [.006,.007,.008],oldGold,5,3)
    }
  }
  sweep(g,[[0,.171,.183],[0,.214,.164],[0,.262,.122],[0,.293,-.054],[0,.324,-.139],[0,.089,-.189]],
    [.007,.006,.009,.01,.006,.012],t.dark,5)
  for(let k=0;k<5;k++){
    const r=.158-.004*k,y=.021+.028*k
    g.loft([[y,r,.192,-.009],[y+.013,r+.004,.198,-.008],[y+.047,r-.008,.172,-.006]],
      (a,h)=>grain(h===0?oxide:h===1?ironGrey:helm,a,k,.23),12,false,
      ([x,y,z],a)=>[x,y+.038*cos(a)+.021*sin(a*3+k*.78),z],1.231,TAU-2.462)
  }
  for(const s of [-1,1])for(let k=0;k<4;k++){
    const x=s*(.101+.019*k)
    path(g,[[x,.152,.094-.027*k],[x+.013*s,.112,.097-.028*k],[x,.041,.107-.027*k],
      [x+.014*s,-.069+.044*sin(k*2.9),.154-.029*k]],[.012,.016,.014,.0001],tint(hair,1.41-.092*k),5)
  }
  // Firebrand's stamped copper clasp and pale split flame.
  plaque(g,[[0,.153],[.031,.193],[.023,.222],[0,.244],[-.023,.222],[-.031,.193]],.191,.024,t.trim,.116)
  ray(g,(x,y)=>[x,y,.196],t.dark,0,.198,.038,.019)
  for(const s of [-1,1])ray(g,(x,y)=>[x,y,.197],bone,s*.007,.201,.019,.005,s*.376)
}
