import { Forge, color, tint, TAU, type V, type C, type Ring } from './mesh'
import { type Theme, bright, coal, gold, grain, SKIN } from './livery'
import { headDress, boundBeard } from './headdress'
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
  const {skin,hair,king,veil,heavy,ranger,rider}=t
  const female=king||veil||rider
  // Different mandibles, brows and zygoma profiles, independent of scale.
  const w=veil?.914:king?.966:rider?.989:heavy?1.11:ranger?1.028:1
  const jaw=heavy?.123:veil?-.051:ranger?.035:king?.016:rider?-.09:0
  const width=(y:number)=>w*(1+jaw*Math.exp(-(((y-.065)/.039)**2)))
  const bearing=veil?-.0017:heavy?-.002:0
  const plane=(x:number,y:number)=>{
    let h=1
    while(h<skull.length-1&&skull[h][0]<y)h++
    const a=skull[h-1],b=skull[h],f=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0])))
    const radius=(a[1]*(1-f)+b[1]*f)*width(y),front=a[2]*(1-f)+b[2]*f
    const q=Math.min(.999,abs(x/radius)),dx=abs(x)-.035*w
    const hollow=Math.exp(-((dx/.022)**2+((y-.14)/.012)**2))
    const cheek=Math.exp(-(((dx-.014)/.024)**2+((y-.116)/.022)**2))
    const mouth=Math.exp(-((dx/.013)**2+((y-.079)/.016)**2))
    const brow=Math.exp(-((dx/.028)**2+((y-.152)/.01)**2))
    const age=veil?.0038:heavy?.002:.0012
    const fold=Math.exp(-(((dx-.003+(y-.061)*.547)/.005)**2+((y-.08)/.02)**2))
    return front*sqrt(1-pow(q,heavy?2.79:2.6))-.008*hollow+(ranger?.0085:.005)*cheek-.004*mouth
      +(heavy?.006:king?.0045:.0025)*brow-age*fold
  }
  const f=(x:number,y:number,extra=.002):V=>[x,y,plane(x,y)+extra]
  const rings:Ring[]=skull.map(([y,x,,n])=>[y,x*width(y),n,0])
  g.loft([[-.114,.069,.071,-.011],[-.018,.058,.061,-.007],[.072,.056,.074,-.003]],tint(skin,.82),12)
  g.loft(rings,(a,h)=>{
    const y=skull[h][0],x=abs(sin(a))
    const shade=.727+.285*Math.max(0,cos(a))-.317*Math.exp(-(((x-.43)/.36)**2+((y-.145)/.013)**2))-(y<.05?.1:0)
    const cheek=Math.exp(-(((x-.573)/.213)**2+((y-.114)/.016)**2))
    const c=grain(skin,a,h,veil?.089:heavy?.078:.058)
    return tint([c[0]*(1+.075*cheek),c[1]*(1-.078*cheek),c[2]*(1-.064*cheek),c[3]],shade)
    },36,true,([x,y,z])=>{
    const shrink=1-Math.max(0,y-.183)*3.35
    return [x*shrink,y-.012*(1-shrink),(z<-.0001?z:plane(x,y))*shrink]
  })
  const lid=tint(skin,.87),shadow=tint(skin,.51),rim=tint(skin,1.11)
  const sclera=color(0x968577),ink=color(0x221816),iris=color(ranger||heavy?0x442d21:king?0x36483d:0x354146)
  for(const side of [-1,1]){
    const far=side*w,ex=.034*far,ey=.138+bearing+(king&&side<0?.0015:0)
    // Almond lids, iris, pupil and a small corneal highlight.
    const eye=(u:number,v:number):V=>{
      const s=u*2-1,h=pow(Math.max(0,1-s*s),.78)
      const x=ex+(heavy?.0142:.0165)*s
      const y=ey+(ranger?.0028:veil?-.002:.0013)*s*side+h*(v*(veil?.0087:.0108)-.0047)
      return f(x,y,.0027+h*(.0012+.0017*sin(v*PI)))
    }
    patch(g,10,4,eye,sclera)
    patch(g,8,3,(u,v)=>{
      const h=(u-.5)*2,k=sqrt(Math.max(0,1-h*h))
      return f(ex+.0061*h,ey+.0002+(.0108*v-.0049)*k,.00694-.001*h*h)
    },(u,v)=>Math.hypot(2*u-1,v*2-1)<.63?ink:iris)
    g.ball(f(ex-.00165,ey+.0025,.00718),[.00097,.00083,.00061],bright,4,3)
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
      const x=far*(.012+.051*u),angle=veil?.0034:rider?.005:king?.0085:.0061
      const y=.1447+angle*sin(2.7*u)+.0031*u+v*(female?.0079:.0099)*(1-.66*u)+(king&&side<0?.0017:0)
      return f(x,y,.0035)
    }
    patch(g,8,2,brow,tint(hair,veil?.537:king?.461:.688),side<0)
    patch(g,6,1,(u,v)=>f(ex+.026*far*(u-.338),ey-.0118+.005*u*u+.0016*v,.0019),
      tint(skin,female?.817:.694),side<0)
    // Close-fitting sallets cover the ears.
    if(!king&&!ranger)continue
    // Auricle, concha and helix, visible on bareheaded characters.
    g.ball([far*.079,.119,-.004],[.016,.032,.017],lid,7,5)
    g.ball([far*.087,.119,.002],[.009,.019,.011],shadow,6,4)
    path(g,[[far*.081,.141,.013],[far*.09,.149,.007],[far*.097,.132,.005],[far*.092,.117,.008],[far*.087,.101,.008]],.003,rim,4)
    if(king||ranger){
      g.ball([far*.089,.095,.003],[.0057,.006,.0057],gold,6,4)
      if(king)path(g,[[far*.089,.094,.004],[far*.093,.066,.004],[far*.093,.055,.004]],[.0015,.006,.0004],gold,5,true)
    }
  }
  const nx=ranger?1.19:heavy?1.27:veil?1.03:rider?.91:.958,nz=heavy?.004:ranger?-.002:veil?.005:0
  g.loft([[.088,.006,.006,.114],[.093,.012*nx,.012,.12],[.099,.014*nx,.018,.122+nz],
    [.107,.011*nx,.019,.121+nz],[.119,.0087*nx,.017,.116+nz],[.137,.007,.011,.111],
    [.154,.009,.008,.108]],(a,h)=>tint(skin,.73+.29*Math.max(0,cos(a))+(h===3?.082:0)),11)
  for(const s of [-1,1]){
    g.ball([s*.012*nx,.098,.118],[.008,.007,.011],skin,7,4)
    g.ball([s*.011*nx,.094,.125],[.0041,.0021,.0033],tint(skin,.35),5,3)
  }
  const rose:C=[skin[0]*.796,skin[1]*.649,skin[2]*.666,SKIN]
  for(const top of [true,false]){
    patch(g,12,3,(u,v)=>{
      const s=2*u-1,x=s*.026*w,y=.068-.0018*s*s+.0008*cos(s*PI*2)
      const d=(top?.005+.0026*sin(abs(s)*4):-.0079)*(1-s*s)
      return f(x,y+v*d,.0017+(1-s*s)*(.002+.0015*sin(v*PI)))
    },top?rose:tint(rose,1.25),!top)
  }
  patch(g,10,1,(u,v)=>{const s=u*2-1;return f(.026*w*s,.068-.0018*s*s+.0008*cos(s*PI*2)+.0008*(2*v-1),.0027+.0018*(1-s*s))},ink)
  if(veil||heavy||king){
    for(let i=0;i<2;i++)patch(g,8,1,(u,v)=>f((u-.5)*.078,.167+.008*i-.0015*cos(8*u)+.0011*v,.0013),lid)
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
    for(const s of [-1,1]){
      path(g,[f(.003*s,.082,.003),f(.014*s,.079,.005),f(.024*s,.075,.005),f(.033*s,.063,.006),f(.037*s,.052,.005)],
        [.004,.006,.005,.004,.001],hair,5)
    }
    if(long)boundBeard(g,t)
  }
}

function helm(g:Forge,t:Theme) {
  const {plate,trim,edge,shadow}=t, tall=t.who==='tor',n=24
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
  }
  {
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
  }
  for(let j=0;j<12;j++){
    const a=j*TAU/12
    g.ball([.112*sin(a),.167-.042*Math.max(0,-cos(a))+.009*abs(sin(a*2)),.141*cos(a)],
      [.0054,.0054,.0054],tall?bright:trim,4,3)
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
  const cloth=color(0xd9ab55)
  const lip=color(0xfff2d3)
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
  const guard=t.who==='warden',helmet=guard||t.heavy||t.rider
  if(g.near){
    facial(g,t)
    if(helmet)helm(g,t)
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
    (_a,h)=>h===0?t.trim:c,n,true,([x,y,z],a,h)=>[x,y-.055*maxRear(a)*(1-h/3),z])
  for(const s of [-1,1]){
    g.quad([s*.034-.019,.133,.122],[s*.034+.019,.133,.122],[s*.034+.019,.141,.122],[s*.034-.019,.141,.122],coal)
    if(helmet)g.loft([[.056,.031,.061,.043,.078*s],[.172,.036,.082,.023,.076*s]],t.plate,4,false)
  }
  if(t.who==='warden')ray(g,(x,y)=>[x,y,.143],t.trim,0,.142,.052,.012)
  if(guard)fieldHelm(g,t)
}

const maxRear=(angle:number)=>Math.max(0,-cos(angle))



