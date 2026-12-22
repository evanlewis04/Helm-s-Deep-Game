import { Forge, color, tint, TAU, type V, type C, type Ring } from './mesh'
import { type Theme, bone, bright, coal, gold, grain, leather, oldGold, strap } from './livery'
import { patch, path, plaque, ray } from './trim'

const { abs, sin, cos, pow, sqrt, PI }=Math
// y, skull half-width, face projection, nape depth. The crest, brow, zygoma,
// masseter and chin are shaped independently; the forward hemisphere is flatter.
const skull=[
  [.021,.021,.086,.021],[.027,.038,.101,.032],[.04,.054,.111,.041],
  [.056,.062,.112,.066],[.07,.065,.115,.074],[.084,.068,.112,.087],
  [.096,.071,.109,.097],[.111,.076,.109,.105],[.122,.079,.11,.11],
  [.134,.078,.108,.112],[.144,.078,.108,.114],[.154,.079,.113,.115],
  [.165,.081,.113,.115],[.185,.083,.108,.114],[.203,.083,.099,.109],
  [.221,.076,.088,.098],[.242,.058,.065,.079],[.251,.036,.041,.053],
  [.258,.007,.01,.019]
]
function facial(g:Forge,t:Theme){
  const {skin,hair,king,veil,heavy,ranger,foe}=t
  const female=king||veil,w=female?.943:heavy?1.06:1
  const bearing=foe?-.002:0
  const plane=(x:number,y:number)=>{
    let h=1
    while(h<skull.length-1&&skull[h][0]<y)h++
    const a=skull[h-1],b=skull[h],f=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0])))
    const radius=(a[1]*(1-f)+b[1]*f)*w,front=a[2]*(1-f)+b[2]*f
    const q=Math.min(.999,abs(x/radius)),dx=abs(x)-.035*w
    const hollow=Math.exp(-((dx/.022)**2+((y-.14)/.012)**2))
    const cheek=Math.exp(-(((dx-.014)/.024)**2+((y-.116)/.022)**2))
    const mouth=Math.exp(-((dx/.013)**2+((y-.079)/.016)**2))
    return front*sqrt(1-pow(q,2.6))-.008*hollow+.005*cheek-.004*mouth
  }
  const f=(x:number,y:number,extra=.002):V=>[x,y,plane(x,y)+extra]
  const rings:Ring[]=skull.map(([y,x,,n])=>[y,x*w,n,0])
  g.loft([[-.114,.069,.071,-.011],[-.018,.058,.061,-.007],[.072,.056,.074,-.003]],tint(skin,.82),12)
  g.loft(rings,(a,h)=>{
    const y=skull[h][0],x=abs(sin(a))
    const shade=.727+.285*Math.max(0,cos(a))-.317*Math.exp(-(((x-.43)/.36)**2+((y-.145)/.013)**2))-(y<.05?.1:0)
    const cheek=Math.exp(-(((x-.573)/.213)**2+((y-.114)/.016)**2))
    const c=grain(skin,a,h,.046)
    return tint([c[0]*(1+.075*cheek),c[1]*(1-.078*cheek),c[2]*(1-.064*cheek),c[3]],shade)
    },36,true,([x,y,z])=>{
    const shrink=t.who==='vark'?1:1-Math.max(0,y-.183)*3.35
    return [x*shrink,y-.012*(1-shrink),(z<-.0001?z:plane(x,y))*shrink]
  })
  const lid=tint(skin,.87),shadow=tint(skin,.51),rim=tint(skin,1.11)
  const sclera=color(0xbca98e),ink=color(0x271919),iris=color(king||ranger?0x60412e:foe?0x675844:0x35515a)
  for(const side of [-1,1]){
    const far=side*w,ex=.034*far,ey=.138+bearing
    // Almond lids, iris, pupil and a small corneal highlight.
    const eye=(u:number,v:number):V=>{
      const s=u*2-1,h=pow(Math.max(0,1-s*s),.78)
      const x=ex+.0165*s,y=ey+.0013*s*side+h*(v*.0098-.0043)
      return f(x,y,.0027+h*(.0012+.0017*sin(v*PI)))
    }
    patch(g,10,4,eye,sclera)
    patch(g,8,3,(u,v)=>{
      const h=(u-.5)*2,k=sqrt(Math.max(0,1-h*h))
      return f(ex+.0058*h,ey+.0003+(.0096*v-.0045)*k,.0064-.001*h*h)
    },(u,v)=>Math.hypot(2*u-1,v*2-1)<.63?ink:iris)
    g.ball(f(ex-.00165,ey+.0025,.0065),[.0014,.0013,.0009],bright,4,3)
    for(const top of [false,true]){
      const outer=(s:number)=>top?.0032+.003*(1-s*s):-.0022-.003*(1-s*s)
      patch(g,9,2,(u,v)=>{
        const [x,y,z]=eye(u,top?1:0)
        return [x,y+v*outer(u*2-1),z+.00048-.002*v]
      },top?lid:rim,!top)
      const line:V[]=[]
      for(let i=0;i<=7;i++){const [x,y,z]=eye(i/7,top?1:0);line.push([x,y,z+.00035])}
      path(g,line,top?(female?.00142:.0011):.00065,top?ink:shadow,3)
    }
    const brow=(u:number,v:number):V=>{
      const x=far*(.012+.048*u),y=.1475+(.005+Number(foe)*.0024)*sin(2.8*u)+.0027*u+v*(female?.0049:.0078)*(1-.61*u)
      return f(x,y,.0035)
    }
    patch(g,8,2,brow,tint(hair,veil?.65:.742),side<0)
    patch(g,6,1,(u,v)=>f(ex+.026*far*(u-.338),ey-.0118+.005*u*u+.0016*v,.0019),
      tint(skin,female?.817:.694),side<0)
    // Close-fitting sallets and the courier's hood completely cover the ears.
    if(!female&&!ranger&&t.who!=='vark')continue
    // Auricle, concha and helix, visible on bareheaded characters.
    g.ball([far*.079,.119,-.004],[.016,.032,.017],lid,7,5)
    g.ball([far*.087,.119,.002],[.009,.019,.011],shadow,6,4)
    path(g,[[far*.081,.141,.013],[far*.09,.149,.007],[far*.097,.132,.005],[far*.092,.117,.008],[far*.087,.101,.008]],.003,rim,4)
    if(king||veil||ranger||t.who==='vark'){
      g.ball([far*.089,.095,.003],[.0057,.006,.0057],gold,6,4)
      if(veil||king)path(g,[[far*.089,.094,.004],[far*.093,.066,.004],[far*.093,.055,.004]],[.0015,.006,.0004],gold,5,true)
    }
  }
  const nx=female?.92:heavy?1.11:1,nz=foe?.003:0
  g.loft([[.088,.006,.006,.114],[.093,.012*nx,.012,.12],[.099,.014*nx,.018,.122+nz],
    [.107,.011*nx,.019,.121+nz],[.119,.0087*nx,.017,.116+nz],[.137,.007,.011,.111],
    [.154,.009,.008,.108]],(a,h)=>tint(skin,.73+.29*Math.max(0,cos(a))+(h===3?.082:0)),11)
  for(const s of [-1,1]){
    g.ball([s*.012*nx,.098,.118],[.008,.007,.011],skin,7,4)
    g.ball([s*.011*nx,.094,.125],[.0041,.0021,.0033],tint(skin,.35),5,3)
  }
  const rose:C=[skin[0]*.85,skin[1]*.57,skin[2]*.66,.05]
  for(const top of [true,false]){
    patch(g,12,3,(u,v)=>{
      const s=2*u-1,x=s*.026*w,y=.068-.0018*s*s+.0008*cos(s*PI*2)
      const d=(top?.005+.0026*sin(abs(s)*4):-.0079)*(1-s*s)
      return f(x,y+v*d,.0017+(1-s*s)*(.002+.0015*sin(v*PI)))
    },top?rose:tint(rose,1.25),!top)
  }
  patch(g,10,1,(u,v)=>{const s=u*2-1;return f(.026*w*s,.068-.0018*s*s+.0008*cos(s*PI*2)+.0008*(2*v-1),.0027+.0018*(1-s*s))},ink)
  if(veil||t.who==='vark'||t.who==='tor'){
    for(let i=0;i<2;i++){
      patch(g,8,1,(u,v)=>f((u-.5)*.078,.171+.008*i-.0015*cos(8*u)+.0011*v,.0013),lid)
    }
  }
  if(king||t.who==='vark'||t.who==='raider'){
    patch(g,6,1,(u,v)=>f((king?-1:1)*(.041+.017*u)+.0027*v,.092+.044*u,.00245),tint(skin,1.24),true)
  }
  if(t.who==='raider'||t.who==='vark'){
    // A rough, dried ochre streak below the left eye.
    patch(g,3,5,(u,v)=>f(-.051+.016*u+.011*v+.0014*sin(22*v),.089+.039*v-.012*u,.0023),
      (u,v)=>grain(tint(t.dark,.95+.26*abs(2*u-1)),u,v))
  }
  if(!female&&t.who!=='runner'&&t.who!=='vark'){
    // Beard follows the lower mandible, with a short waxed moustache.
    const long=t.who==='tor'
    const dy=long?.076:ranger?.016:.008
    const beard=(u:number,v:number):V=>{
      const a=1.53*(2*u-1),d=abs(sin(a))
      const y=.021-dy*(1-d*.26)+v*(.034+.069*d*d*d+dy*(1-d*.26))
      const x=sin(a)*(.045+.033*v)*w
      const zz=plane(x,Math.max(.048,y))+.003+.006*(1-v)
      return [x,y,zz-(1-v)*(1-v)*.027*d]
    }
    patch(g,25,5,beard,(u,v)=>tint(hair,.65+.39*v+.13*sin(411*u)))
    for(const s of [-1,1]){
      path(g,[f(.003*s,.082,.003),f(.014*s,.079,.005),f(.024*s,.075,.005),f(.033*s,.063,.006),f(.037*s,.052,.005)],
        [.004,.006,.005,.004,.001],hair,5)
    }
    if(long)for(let i=-2;i<=2;i++){
      const x=i*.018
      path(g,[[x,.048,.096-.004*i*i],[x*.91,-.012,.113-.003*i*i],[x*.78,-.062,.116],[x*.71,-.122+.008*i*i,.115]],
        [.012,.016,.014,.001],tint(hair,1+.09*i),7)
      if(i%2===0)g.beam([x*.8,-.065,.116],[x*.8,-.049,.116],.015,gold,7)
    }
  }
}

function helm(g:Forge,t:Theme) {
  const {foe,plate,trim,edge,shadow}=t, tall=t.who==='tor',n=24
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
    path(g,ridge,.004,tall?trim:edge,5)
    // Rigid cheek guards with a light-catching bevel.
    const x:V=[.49,0,-.872*s],y:V=[0,1,0],z:V=[.872*s,0,.49]
    g.basis([.086*s,.093,.055],x,y,z,()=>{
      const outline:[number,number][]=[[-.055,.017],[-.049,-.025],[-.018,-.074],[.042,-.046],[.061,.031],[.042,.059],[-.04,.059]]
      plaque(g,outline,.004,.013,plate,.088,tall?trim:edge)
      for(let j=0;j<3;j++){
        g.box([(j-1)*.015,-.008,.0075],[.0042,.031-.004*j,.0023],shadow)
      }
      g.beam([0,.036,.005],[0,.036,.013],.017,trim,9)
      g.beam([0,.036,.013],[0,.036,.016],.009,shadow,7)
    })
    if(foe){
      path(g,[[s*.082,.047,.068],[s*.108,.073,.099],[s*.133,.124,.111],[s*.149,.173,.096]],
        [.021,.017,.01,.0007],bone,7,true)
    }
  }
  if(!foe){
    path(g,[[0,.164,.141],[0,.211,.127],[0,.257,.092],[0,.283,.037],[0,.281,-.025],[0,.254,-.083],[0,.198,-.122],[0,.124,-.129]],
      [.012,.011,.014,.016,.014,.011,.009,.008],trim,7)
    if(tall){
      g.loft([[.258,.051,.058],[.289,.038,.046],[.304,.015,.018]],trim,9)
      for(const s of [-1,1]){
        path(g,[[s*.015,.181,.143],[s*.053,.204,.112],[s*.069,.232,.073],[s*.046,.266,.036]],
          [.006,.009,.009,.002],trim,6)
      }
      plaque(g,[[0,.148],[.023,.179],[0,.217],[-.023,.179]],.146,.015,trim)
      ray(g,(x,y)=>[x,y,.151],t.dark,0,.179,.018,.009)
    }
    else plaque(g,[[0,.091],[.011,.11],[.008,.157],[.024,.177],[0,.2],[-.024,.177],[-.008,.157],[-.011,.11]],.146,.014,trim)
  }else{
    plaque(g,[[0,.121],[.041,.174],[.021,.213],[0,.235],[-.021,.213],[-.041,.174]],.14,.018,plate,.11,trim)
    ray(g,(x,y)=>[x,y,.145],trim,0,.178,.041,.01)
  }
  for(let j=0;j<12;j++){
    const a=j*TAU/12
    g.ball([.112*sin(a),.167-.042*Math.max(0,-cos(a))+.009*abs(sin(a*2)),.141*cos(a)],
      [.0054,.0054,.0054],tall?bright:trim,4,3)
  }
}

function hairAndCrown(g:Forge,t:Theme){
  const {king,veil,hair,trim,ranger,foe}=t

  const ox=king?.085:.09
  // Hairline sweeps back above the eye, closes across the nape.
  if(!foe){
    g.ball([0,.155,-.024],[ox+.002,.107,.112],hair,20,10)
    g.loft([[.195,ox,.123],[.215,ox+.002,.127],[.241,.083,.116],[.26,.056,.078],[.267,.006,.009]],
      (a,h)=>grain(hair,a,h,.29),22,true,([x,y,z],a,h)=>[x,y-(.169*pow(1-h/4,1.56))*pow((1-cos(a))*.5,1.21),z-.006])
    for(const s of [-1,1]){
      for(let j=0;j<6;j++){
        const u=j/5
        const strand:V[]=[
          [s*(.012+.071*u),.208-.048*u,.103-.065*u],
          [s*(.027+.061*u),.246-.056*u,.063-.062*u],
          [s*(.029+.065*u),.261-.079*u,-.006-.023*u],
          [s*(.021+.058*u),.25-.096*u,-.077],
          [s*(.018+.018*u),.223-.057*u,-.119]
        ]
        path(g,strand,[.009,.013,.013,.012,.008],tint(hair,1+.12*cos(j*4)),5)
      }
      path(g,[[s*.078,.179,.048],[s*.083,.135,.01],[s*.081,.088,.028],[s*.084,.066,.022]],
        [.011,.009,.006,.0008],hair,5)
    }
    const y=ranger?.264:king?.174:.112
    const z=ranger?-.077:-.119
    g.ball([0,y,z],[.066,.054,.061],hair,10,5)
    g.beam([0,y-.038,z+.023],[0,y-.019,z+.009],.049,ranger?leather:trim,9)
    if(ranger){
      g.beam([0,y-.021,z-.008],[0,y-.004,z-.008],.065,oldGold,10)
    }
    if(king){
      // Bound cavalry braid lies flat over the upper mantle.
      for(let j=0;j<8;j++){
        const u=j/7,r=.032-.015*u
        g.ball([sin(4*j)*.011,.137-.228*u,-.138-.065*u],[r,.032,r],tint(hair,1+.14*sin(4*j)),7,4)
      }
      g.beam([0,-.079,-.2],[0,-.108,-.208],.022,trim,8,.018)
    }
    if(veil||king){
      const arc=(p:V,a:number):V=>[p[0],p[1]-.014*cos(a*2),p[2]]
      g.loft([[.182,.093,.123],[.195,.097,.127],[.209,.093,.121]],trim,22,false,arc)
      for(let i=-2;i<=2;i++){
        const a=i*.57,h=veil?.084-.008*abs(i):.026
        const base:V=[.095*sin(a),.197-.014*cos(a*2),.121*cos(a)]
        g.basis(base,[cos(a),0,-sin(a)],[0,1,0],[sin(a),0,cos(a)],()=>{
          plaque(g,[[0,-.021],[.017,.005],[0,h],[-.017,.005]],.007,.009,trim)
          ray(g,(x,y)=>[x,y,.0095],color(0x177d88,.4),0,0,.013,.006)
        })
      }
    }
  }else{
    // A single brush of dark hair and a hinged lower face-plate.
    for(let i=0;i<9;i++){
      const a=-.6+i*.28
      const start:V=[0,.139+.113*cos(a),-.114*sin(a)]
      const end:V=[0,.147+.173*cos(a+.26),-.174*sin(a+.26)]
      path(g,[start,[0,.141+.15*cos(a+.11),-.145*sin(a+.11)],end],
        [.023,.027,.002],tint(hair,1+.15*sin(i)),6)
    }
    g.loft([[.013,.072,.109],[.046,.091,.129],[.079,.094,.142],[.103,.088,.129]],
      (a,h)=>grain(t.plate,a,h),15,false,([x,y,z],a)=>[x,y-.018*cos(a*2),z],-1.55,3.1)
    for(const s of [-1,1]){
      path(g,[[s*.034,.035,.12],[s*.053,.071,.146],[s*.069,.102,.141],[s*.074,.134,.128]],
        [.014,.014,.009,.001],bone,6,true)
      path(g,[[s*.066,.117,.074],[s*.072,.091,.071],[s*.075,.073,.063]],
        [.003,.007,.001],color(0x661c19),4)
    }
  }
}

/** Independently fitted levies. The guard gets a flared kettle brim, the
 * host a ridged black over-cap with split, backswept bone tines. */
function fieldHelm(g:Forge,t:Theme){
  g.joint=23
  const n=g.near?18:7
  if(t.foe){
    g.loft([[.138,.127,.154],[.197,.119,.154],[.262,.088,.1,-.013],[.333,.021,.039,-.057]],
      (a,h)=>grain(h===0?t.trim:h===3?oldGold:t.shadow,a,h,.184),g.near?12:5,true,
      ([x,y,z],a,h)=>[x,y+(h===0?.019*cos(a)-.011*abs(sin(a)):0),z])
    for(const s of [-1,1]){
      if(g.near){
        path(g,[[s*.096,.175,-.012],[s*.138,.215,-.028],[s*.152,.266,-.092],[s*.147,.291,-.147]],
          [.027,.025,.014,.001],bone,6,true)
        path(g,[[s*.052,.191,.139],[s*.044,.263,.076],[0,.332,-.025]],
          [.008,.011,.005],t.trim,5)
      }else g.beam([s*.097,.18,0],[s*.169,.293,-.14],.036,bone,3,.001)
    }
  }else{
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
  const cloth=t.foe?color(0xc33819):color(0xd9ab55)
  const lip=t.foe?color(0xffc47a):color(0xfff2d3)
  g.loft([[-.018,.034,.036],[.024,.031,.038],[.037,.024,.032],[.058,.021,.024]],
    (_a,h)=>h===1?t.dark:gold,9,true)
  // Alternating dyed cords form an arched comb. The tapered, irregular
  // lengths stay visible from behind where a single thin ribbon disappears.
  for(let j=-3;j<=3;j++){
    const x=j*.022,lift=.157-.005*j*j,depth=-.241-.025*cos(j*2.17)
    path(g,[[j*.005,.03,0],[x*.46,.092,-.025],[x*.79,lift,-.071],
      [x,lift+.004,-.137],[x*1.12,lift-.063,depth+.026],
      [x*1.08,lift-.17,depth-.021],[x*.81,-.123+.022*sin(j*4.1),depth-.051]],
      [.009,.016,.021,.022,.022,.016,.001],
      abs(j)===3?t.cloth:abs(j)===1?cloth:lip,5)
  }
}

export function head(g:Forge,t:Theme) {
  g.joint=2
  const helmet=t.who==='warden'||t.who==='raider'||t.who==='tor'
  const hood=t.who==='runner'
  if(g.near){
    facial(g,t)
    if(helmet)helm(g,t)
    else if(hood) {
      g.loft([[.001,.127,.136],[.106,.112,.135],[.193,.102,.122],[.239,.087,.109],[.278,.034,.064]],
        (a,h)=>grain(t.dark,a,h,.16),19,true,([x,y,z],a,h)=>[x,y-.055*Math.max(0,cos(a))*(h===2?.39:0),z+(h===2?.006:-.017)],.55,TAU-1.1)
      g.loft([[.151,.115,.161],[.173,.12,.167],[.217,.113,.154],[.261,.087,.124],[.292,.029,.046]],
        (a,h)=>grain(tint(t.cloth,h===0?.49:h===1?.93:.81),a,h,.19),20,true,
        ([x,y,z],a,h)=>[x+.012*sin(4*a)*(h*.22),y+.014*cos(a)+.007*sin(a*3),z-.009-.005*h])
      g.loft([[-.036,.117,.125],[.041,.106,.131],[.108,.09,.129]],strap,15,true,
        ([x,y,z],a)=>[x,y+.014*cos(a),z])
      for(const s of [-1,1]){
        path(g,[[s*.095,-.018,.126],[s*.08,.043,.141],[s*.061,.114,.133],[s*.065,.167,.129],[s*.052,.21,.108]],
          [.021,.02,.014,.012,.008],tint(t.cloth,.67),6)
        path(g,[[s*.073,.095,.093],[s*.039,.098,.124],[0,.104,.138]],
          [.009,.008,.005],leather,6)
        path(g,[[s*.068,.066,.104],[s*.046,.043,.119],[s*.012,.016,.131]],
          [.003,.009,.001],t.trim,5)
      }
      path(g,[[0,.168,.161],[0,.213,.141],[0,.258,.102],[0,.294,.029],[0,.29,-.049],[0,.251,-.143],[0,.159,-.172]],
        [.006,.005,.006,.006,.006,.005,.003],t.dark,5)
      plaque(g,[[0,.149],[.02,.176],[0,.207],[-.02,.176]],.165,.012,strap)
      ray(g,(x,y)=>[x,y,.169],t.trim,0,.177,.021,.009)
    }
    else hairAndCrown(g,t)
    if(t.who==='warden'||t.who==='raider'){crest(g,t);fieldHelm(g,t)}
    return
  }
  const n=g.far?5:8,c=helmet?t.plate:hood?t.cloth:t.hair
  if(g.far){
    g.loft([[-.074,.074,.084],[.13,.091,.119],[.159,.115,.135],[.264,.054,.064]],
      (a,h)=>h===1&&cos(a)>.33?t.skin:h===2?t.trim:h===0?t.dark:c,n)
    return
  }
  g.loft([[-.107,.071,.071],[.079,.074,.087]],t.dark,6,false)
  const mask=t.who==='vark'||hood
  g.loft([[.013,.064,.084,.014],[.071,.079,.113,.008],[.135,.092,.118,.004],[.19,.094,.118]],
    (a,h)=>h===0||mask&&h===1?(t.foe?t.shadow:t.hair):cos(a)>.25?t.skin:c,n,false)
  g.loft([[.151,.111,.141],[.174,.114,.14],[.225,.101,.125],[.275,.049,.064]],
    (_a,h)=>h===0?t.trim:c,n,true,([x,y,z],a,h)=>[x,y-.055*maxRear(a)*(1-h/3),z])
  for(const s of [-1,1]){
    g.quad([s*.034-.019,.133,.122],[s*.034+.019,.133,.122],[s*.034+.019,.141,.122],[s*.034-.019,.141,.122],coal)
    if(helmet)g.loft([[.056,.031,.061,.043,.078*s],[.172,.036,.082,.023,.076*s]],t.plate,4,false)
    if(t.foe&&!hood)g.beam([.077*s,.053,.086],[.144*s,.17,.081],.021,bone,4,.001)
  }
  if(t.who==='warden')ray(g,(x,y)=>[x,y,.143],t.trim,0,.142,.052,.012)
  if(t.king||t.ranger)g.ball([0,t.ranger?.256:.17,-.116],[.061,.061,.06],t.hair,5,3)
  if(t.who==='warden'||t.who==='raider')fieldHelm(g,t)
}

const maxRear=(angle:number)=>Math.max(0,-cos(angle))



