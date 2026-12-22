import { Forge, color, tint, TAU, type V } from './mesh'
import { type Theme, grain, bone, leather, strap, hide, mail, gold, oldGold, coal } from './livery'
import { patch, path, mark, ray, plaque, type Map2 } from './trim'
import { finery, finial, saffron, skirt } from './finery'
import { warChest, warSleeve } from './warband'
const {abs,sin,cos,PI,pow}=Math

export function cuirass(g:Forge,t:Theme){
  const {who,cloth,dark,foe,plate,trim,shadow,width:w,veil,ranger,king}=t
  if(foe&&who!=='runner'&&!g.far)return warChest(g,t)
  const courier=who==='runner',soft=courier||ranger||veil
  const n=g.near?18:g.far?5:8
  const shell=soft?(veil?dark:leather):plate
  g.joint=0
  if(g.far)g.loft([[-.203,.227*w,.162],[.143,.18*w,.138]],dark,n,false)
  else g.loft([[-.118,.213*w,.157],[-.017,.193*w,.145],[.146,.173*w,.13]],
    (a,h)=>grain(dark,a,h,.15),n,false,([x,y,z],a)=>[x,y+.016*cos(a*4),z+.005*cos(a*11)])
  g.joint=1
  if(g.far){
    g.loft([[.03,.18*w,.145],[.41,.24*w,.157],[.534,.19*w,.121]],(_a,h)=>h===1?shell:dark,n)
    return
  }
  // Padded arming doublet and swept breastplate.
  g.loft([[.008,.182*w,.137],[.188,.17*w,.128],[.382,.218*w,.145],[.481,.238*w,.125],[.552,.102,.091]],dark,n)
  const shape=(p:V,a:number,h:number):V=>{
    const mid=1-abs(sin(a)),chest=Math.max(0,cos(a))
    return [p[0],p[1]+(h===0?.022*(1-mid):0),p[2]+chest*(.01*mid+.012*pow(mid,8))]
  }
  if(g.near)g.loft([[.123,.174*w,.134],[.181,.179*w,.136],[.25,.191*w,.14],
    [.345,.216*w,.157],[.406,.23*w,.155],[.46,.213*w,.139],[.508,.176*w,.113],[.537,.101,.099]],
    (a,h)=>grain(tint(shell,h<=1?.84:1),a,h),n,false,shape)
  else g.loft([[.124,.187*w,.144],[.41,.237*w,.165],[.535,.118,.117]],shell,n,false)
  // Belt and high collar remain visible between the shoulder bells.
  g.loft([[.064,.193*w,.154],[.118,.187*w,.15]],strap,n,false)
  g.loft([[.47,.17*w,.136],[.551,.122,.11],[.591,.103,.098]],dark,n,false)
  if(who==='warden'){
    // Beneath the various lengths of company cloth, a Y-shaped leather
    // harness carries the shield. The worn welt faces out along each edge.
    const harness=(u:number,v:number,depth=0):V=>{
      const x=(.255*v-.127+.051*(u-.5))*w
      return [x,.11+.38*v-.025*(u-.5),-.183+.059*(2*v-1)**2-depth]
    }
    patch(g,1,g.near?9:4,harness,strap,true)
    patch(g,1,g.near?6:3,(u,v)=>[-.151*w*v+.039*(u-.5),.313+.187*v+.023*(u-.5),
      -.178+.071*v*v],leather,true)
    if(g.near){
      for(const d of [.07,.843])patch(g,1,9,(u,v)=>harness(d+.084*u,v,.002),hide,true)
      const clasp=(x:number,y:number):V=>harness(.5-x,.514+y,.004)
      patch(g,1,1,(u,v)=>clasp((u-.5)*1.27,(v-.5)*.124),trim)
      patch(g,1,1,(u,v)=>harness(.99-.98*u,.472+.084*v,.006),leather)
      patch(g,1,1,(u,v)=>harness(.566-.132*u,.489+.081*v,.008),trim)
      for(let i=0;i<3;i++)g.ball(harness(.5,.263+i*.068,.001),[.006,.006,.005],oldGold,4,2)
    }
  }
  if(!g.near){
    g.box([0,.094,.155],[.087,.051,.024],trim)
    g.loft([[.449,.184*w,.161],[.49,.174*w,.158],[.554,.134*w,.119]],
      (_a,h)=>h===0?trim:cloth,n,false)
    if(foe||ranger){
      patch(g,1,4,(u,v)=>[(.26*v-.13+.049*(u-.5))*w,.12+.364*v-.025*u,.175-.047*(2*v-1)**2],leather)
    }else{
      const crest:Map2=(x,y)=>[x*.107,.329+y*.086,.169]
      ray(g,crest,trim,0,0,1,.12)
      for(const s of [-1,1])ray(g,crest,trim,0,.08,.649,.149,s*1.025)
    }
    return
  }
  if(!soft)for(let i=0;i<3;i++){
    const b=.12+i*.047,x=.192*w+i*.005,z=.157+i*.004
    g.loft([[b,x,z],[b+.008,x,z],[b+.043,x-.011,z-.005]],
      (a,h)=>h===0?trim:grain(tint(plate,.81),a,h),n,false,
      ([x,y,z],a)=>[x,y+.021*sin(a)**2,z+.012*pow(Math.max(0,cos(a)),5)])
  }
  g.loft([[.064,.191*w,.154],[.073,.196*w,.158],[.109,.19*w,.155],[.119,.187*w,.151]],
    (_a,h)=>h===0||h===3?hide:leather,n,false)
  for(let j=-3;j<=3;j++)if(j){
    const a=j*.417
    g.ball([sin(a)*.194*w,.091,.157*cos(a)],[.006,.006,.006],oldGold,5,3)
  }
  g.box([0,.093,.159],[.088,.062,.016],trim)
  g.box([0,.093,.169],[.068,.042,.008],strap)
  ray(g,(x,y)=>[x,y,.174],trim,0,.093,.018,.026)
  // A stitched purse at the left hip.
  g.basis([-.143*w,.039,.105],[.722,0,.692],[0,1,0],[-.692,0,.722],()=>{
    g.box([0,0,0],[.112,.095,.05],strap)
    plaque(g,[[-.058,.049],[-.059,.004],[0,-.019],[.059,.004],[.058,.049]],.031,.01,leather)
    g.beam([0,.004,.026],[0,.004,.039],.008,oldGold)
  })
  // Scarf or gorget closes the neckline and catches the warm rim light.
  const scarf=foe?cloth:ranger?color(0xad512b):t.rider?saffron:veil?dark:cloth
  g.loft([[.451,.153*w,.142],[.486,.177*w,.149],[.517,.158*w,.144],
    [.536,.134,.133],[.559,.139,.128],[.592,.114,.112]],
    (a,h)=>grain(tint(scarf,[.49,.73,.96,.7,.91,.71][h]),a,h,.12),n,true,
    ([x,y,z],a,h)=>[x,y-.025*cos(a)+.013*sin(3*a+h*.8),z+.017])
  if(!soft)g.loft([[.416,.166*w,.164],[.451,.177*w,.16],[.472,.171*w,.153],[.49,.164*w,.141]],
    (_a,h)=>h===0||h===3?trim:tint(plate,.78),n,false,
    ([x,y,z],a)=>[x,y+.047*abs(sin(a)),z+.018*pow(Math.max(0,cos(a)),5)])
  for(const side of [-1,1]){
    const x=side*.137*w
    g.basis([x,.468,.132],[.88,0,-side*.475],[0,1,0],[side*.475,0,.88],()=>{
      g.beam([0,0,-.019],[0,0,.004],.033,trim,9)
      g.beam([0,0,.005],[0,0,.011],.024,dark,9)
      ray(g,(a,b)=>[a,b,.012],trim,0,0,.022,.014)
    })
  }
  if(foe||ranger){
    const baldrick:Map2=(u,v)=>{
      const x=(.256*v-.122+.041*(u-.5))*w
      return [x,.117+.362*v-.02*(u-.5),.167-.054*(2*v-1)**2+.022*sin(v*PI)+.009]
    }
    patch(g,2,8,baldrick,leather)
    for(const d of [.1,.9])patch(g,1,8,(u,v)=>{
      const p=baldrick(d+.035*u,v);p[2]+=.002;return p
    },hide)
    if(foe&&!courier)for(let j=0;j<4;j++){
      const p=baldrick(.5,.26+j*.125)
      g.beam(p,[p[0]-.013,p[1]-.036,p[2]+.017],.008,bone,5,.001)
    }
  }else if(!t.heavy&&!t.rider){
    // Raised heraldry follows the front plate's radius.
    const glyph:Map2=(x,y)=>[x*.111,.337+y*.073,.191-.019*x*x-.007*y*y]
    mark(g,glyph,king||veil?trim:tint(trim,.92))
    for(const s of [-1,1])path(g,[[s*.091,.256,.151],[s*.135,.332,.135],[s*.152,.402,.129],[s*.138,.451,.128]],
      [.003,.004,.005,.004],trim,4)
  }
  if(ranger||courier){
    // Quilted leather yoke and a triangular cowl over the arming doublet.
    const yoke:Map2=(u,v)=>{
      const x=(u-.5)*.352
      return [x,.31+v*.145+.046*abs(x/.176),.181-2.21*x*x-.009*v*v]
    }
    patch(g,14,3,yoke,(u,v)=>tint(leather,.849+.204*abs(sin(30*u+v))))
    for(const d of [.034,.136])patch(g,14,1,(u,v)=>{
      const p=yoke(u,d+v*.063);p[2]+=.003;return p
    },hide)
    for(let i=0;i<8;i++){
      const p=yoke(.064+.124*i,.26);p[2]+=.002
      g.ball(p,[.006,.006,.006],oldGold,4,3)
    }
    patch(g,10,4,(u,v)=>{
      const x=.122*(2*u-1)*(.15+.85*v)
      return [x,.351+.123*v+.024*abs(x/.122),.209-.018*v-1.56*x*x+.004*sin(u*TAU*3)]
    },(u,v)=>tint(scarf,.69+.16*abs(sin(9*u+v))+.12*v))
    path(g,[[.032,.45,.181],[.068,.422,.169],[.122,.402,.139],[.139,.352,.137],[.121,.311,.143]],
      [.019,.021,.012,.009,.001],scarf,6)
  }
  if(veil||king||who==='tor'){
    for(const s of [-1,1]){
      const d=veil?cloth:king?dark:shadow
      patch(g,3,9,(u,v)=>{
        const x=.069+v*.082+.038*u
        return [s*x,.219+.255*v+.042*u,.165-1.34*x*x+.014*sin(v*PI)]
      },d,s<0)
      path(g,[[.082*s,.274,.164],[.131*s,.338,.158],[.157*s,.408,.139],[.142*s,.467,.143]],
        .004,trim,4)
      for(let i=0;i<4;i++){
        const a=i/3
        g.ball([s*(.104+.049*a),.298+.132*a,.159-.023*a],[.006,.006,.005],trim,5,3)
      }
      if(veil){
        g.loft([[.487,.034,.046,.088,s*.179],[.527,.051,.067,.059,s*.15],[.588,.019,.035,.012,s*.127]],
          cloth,7)
        path(g,[[s*.137,.463,.158],[s*.069,.436,.169],[0,.424,.173]],.004,gold)
      }
    }
    if(veil){
      plaque(g,[[0,.376],[.026,.421],[0,.451],[-.026,.421]],.182,.016,trim)
      ray(g,(x,y)=>[x,y,.187],color(0x157d85,.56),0,.416,.023,.012)
    }
  }
  if(who==='vark'){
    for(const s of [-1,1]){
      path(g,[[s*.164,.473,.127],[s*.097,.421,.171],[s*.036,.388,.193],[0,.352,.201]],
        [.013,.009,.008,.007],strap,5)
      for(let j=0;j<4;j++){
        const u=j/3
        path(g,[[s*(.024+.072*u),.378+.05*u,.195-.023*u],[s*(.028+.075*u),.361+.054*u,.199-.023*u],[s*(.018+.073*u),.314+.072*u,.194-.025*u]],
          [.009,.009,.001],bone,6)
      }
    }
  }
  finery(g,t)
}

export function arms(g:Forge,t:Theme,j:number){
  const {who,plate,dark,cloth,trim,shadow,width:w,foe,ranger,veil,king}=t
  const n=g.near?13:g.far?4:6,s=j===0?1:-1
  const light=who==='runner'||ranger
  if(foe&&!g.far&&who!=='runner'){
    warSleeve(g,t,j)
    return hand(g,t,j)
  }
  g.joint=3+j*3
  if(g.far){
    g.loft([[-.341,.091,.093],[-.032,.138*w,.144*w],[.066,.087,.104]],(_a,h)=>h===1?plate:cloth,3,true)
    g.joint++
    g.loft([[-.355,.061,.071],[.034,.097,.099]],light?leather:plate,3,false)
    return
  }else{
    g.loft([[-.347,.065,.066],[-.176,.077*w,.081*w],[-.043,.087*w,.09*w],[.016,.052,.052]],
      (a,h)=>grain(veil?cloth:dark,a,h,.16),n,false)
    const material=light?leather:king?trim:plate
    const sweep=(p:V,a:number):V=>[p[0],p[1]-.035*Math.max(0,s*sin(a)),p[2]]
    if(g.near){
      g.loft([[-.265,.07,.071],[-.248,.078,.078],[-.18,.081*w,.088*w]],
        (a,h)=>h===0?trim:grain(foe?leather:mail,a,h,.16),n,false)
      for(let i=0;i<2;i++){
        const y=-.154+i*.047,r=(.093+.009*i)*w
        g.loft([[y,r,r+.007],[y+.014,r,r+.007],[y+.075,r-.004,r+.004]],
          (_a,h)=>h===0?trim:tint(material,.79),n,false,sweep)
      }
      g.loft([[-.072,.113*w,.127*w],[-.06,.117*w,.13*w],[-.026,.113*w,.12*w],[.031,.099*w,.108*w],[.064,.074*w,.082*w],[.082,.031,.046]],
        (a,h)=>grain(h===0||h===1?(king?plate:trim):material,a,h),n,true,sweep)
      for(let i=0;i<5;i++){
        const a=PI*i/4
        g.ball([s*.117*w*sin(a),-.038-.035*sin(a),.127*w*cos(a)],[.007,.007,.007],trim,5,2)
      }
      // Distinct shoulder caps still read above a shield at sword range.
      if(veil||ranger){
        // A quilted yoke on the scout, folded ivory cloth on the priestess.
        for(let i=0;i<2;i++){
          const y=.009-.047*i
          g.loft([[y,.108+.006*i,.121+.004*i],[y+.014,.111+.006*i,.124+.004*i],[y+.069,.083+.024*i,.091+.025*i]],
            (a,h)=>grain(h===0?trim:veil?cloth:i?leather:hide,a,h,.143),10,false,
            ([x,y,z],a)=>[x,y-.049*abs(sin(a))**3,z])
        }
      }else if(who==='warden'){
        const hue=foe?cloth:dark
        g.loft([[-.017,.115*w,.127*w],[-.004,.112*w,.124*w],[.016,.109*w,.118*w]],
          (a,h)=>grain(h===0?trim:hue,a,h,.115),n,false,sweep)
      }
    }else{
      g.loft([[-.135,.107*w,.12*w],[.011,.119*w,.121*w],[.081,.068,.067]],(_a,h)=>h===0?trim:material,n,true,sweep)
    }
    finial(g,t,s)
  }
  g.joint++
  const steel=light?leather:plate
  if(g.near){
    g.loft([[-.315,.046,.047],[-.251,.052,.055],[-.175,.066,.069],[-.049,.075,.075],[.026,.058,.062]],strap,n)
    g.loft([[-.238,.059,.059],[-.225,.062,.062],[-.132,.07,.078],[-.065,.079,.083],[-.05,.081,.079]],
      (a,h)=>h===1||h===4?trim:grain(steel,a,h),n,false,([x,y,z],a)=>[x,y+.021*Math.max(0,s*sin(a)),z])
    g.loft([[-.297,.056,.057],[-.281,.061,.062],[-.267,.063,.063],[-.26,.061,.061]],
      (_a,h)=>h===2?trim:leather,n,false)
    // Fluted vambraces with hammered ridges, or wrapped rawhide on scouts.
    const flute=(u:number,v:number):V=>{
      const a=s*PI*.5+.667*(2*u-1),r=.064+.019*v+.006*(1-abs(2*u-1))
      return [sin(a)*r,-.23+.187*v+.013*sin(a)*s,cos(a)*(r+.006)]
    }
    patch(g,4,3,flute,(u,v)=>grain(tint(light?hide:steel,.738+.378*(1-abs(2*u-1))),u,v,.139))
    const inlay=(x:number,y:number):V=>{
      const p=flute(.5+x,.49+y)
      p[0]+=.004*s
      return p
    }
    ray(g,inlay,foe?bone:trim,0,0,.39,.111)
    if(t.hero)for(const d of [-1,1])ray(g,inlay,trim,d*.183,.069,.236,.071,d*.174)
    g.ball([s*.041,.002,-.018],[.048,.076,.067],shadow,8,4)
    for(let k=0;k<3;k++)g.ball([s*(.071-k*.006),-.083-.047*k,-.043],[.006,.006,.006],trim,4,2)
  }else g.loft([[-.31,.049,.052],[-.041,.078,.078],[.035,.063,.065]],steel,n,false)
  hand(g,t,j)
}

function hand(g:Forge,t:Theme,j:number){
  const {who,ranger,plate,trim,shadow}=t
  const s=j===0?1:-1,light=who==='runner'||ranger||t.climber
  const grip=t.climber?tint(t.skin,.79):leather
  g.joint=5+j*3
  if(!g.near){g.ball([0,0,0],[.053,.067,.058],strap,5,3);return}
  if((t.veil&&j===1)||(ranger&&j===0)||(who==='runner'&&j===1)){
    // The cast uses an open palm. The archer draws with a tighter hook
    // around the vertical string, leaving the thumb off the shaft.
    const dye=t.veil?t.skin:ranger?hide:tint(t.skin,.794),curl=ranger?.054:.018
    g.ball([s*.024,-.002,-.023],[.026,.052,.048],t.veil?dye:leather,8,5)
    for(let i=0;i<4;i++){
      const y=.033-.021*i,d=i===3?.77:i===1?1.07:1
      const end=ranger?.012:.081*d
      path(g,[[s*.024,y,.003],[s*.018,y*1.136,.033*d],
        [s*(.021-.58*curl),y*1.284,(ranger?.043:.062)*d],
        [s*(.021-curl),y*1.446,end]], [.013,.011,.01,.007],dye,5,true)
    }
    path(g,[[s*.027,.024,-.043],[s*.011,.048,-.023],[-s*.012,.059,-.004],[-s*.023,.063,.019]],
      [.019,.015,.012,.008],dye,6,true)
    if(t.veil)g.beam([s*.017,.037,.024],[s*.017,.038,.033],.012,trim,7)
    return
  }
  // Palm wraps around a local +Y grip. Finger arcs remain aligned with the hilt.
  g.ball([s*.024,-.002,-.014],[.034,.059,.049],grip,8,5)
  g.ball([s*.046,-.001,-.013],[.019,.05,.041],t.climber?grip:light?hide:shadow,7,4)
  for(let i=0;i<4;i++){
    const y=.034-.022*i,l=i===3?.87:1
    path(g,[[s*.029,y,.006],[s*.021,y,.032],[-s*.007,y,.036],[-s*.031*l,y,.017],[-s*.026*l,y,-.004]],
      [.015,.014,.012,.011,.008],tint(t.climber?t.skin:hide,.91-.06*(i%2)),5,true)
    if(!light){
      path(g,[[s*.047,y,-.031],[s*(.06-.001*i),y,.003],[s*.036,y,.031],[s*.009,y,.042]],
        [.007,.012,.013,.006],i===0?trim:plate,4)
    }
  }
  path(g,[[s*.009,.034,-.034],[-s*.021,.033,-.027],[-s*.039,.022,-.002],[-s*.033,.008,.019]],
    [.021,.017,.015,.011],grip,6,true)
}

export function legs(g:Forge,t:Theme,j:number){
  const {foe,cloth,dark,width:w,trim,plate,shadow,veil,ranger}=t,s=j===0?1:-1
  const metal=foe||ranger?leather:t.heavy?oldGold:plate
  const n=g.near?12:g.far?4:6
  g.joint=9+j*3
  if(g.near){
    g.loft([[-.462,.068,.073],[-.384,.074,.081],[-.342,.083,.088],[-.315,.081,.083],[-.252,.091,.097],[-.226,.09,.1],[-.069,.098*w,.119],[.041,.086,.093]],
      (a,h)=>grain(tint(coal,.87+.27*(h%2)),a,h,.1),n)
    // Split surcoat and tassets follow each thigh independently.
    const hem=veil?-.419:ranger?-.195:t.who==='tor'?-.331:t.pike?-.302:t.climber?-.167:-.238
    g.loft([[hem,.117*w,.145],[hem+.015,.116*w,.143],[hem+.029,.116*w,.142],[-.083,.115*w,.143],[.056,.101*w,.132]],
      (a,h)=>grain(h===1?trim:cloth,a,h,.09),14,false,
      ([x,y,z],a,h)=>[x-.009*s,y-.024*sin(a*s)-.014*cos(3*a),z+.011*sin(a*6)*(1-h*.19)])
    skirt(g,t,s)
    if(!veil)for(let k=0;k<(t.climber?1:3);k++){
      const y=hem+.077+k*.054
      g.loft([[y,.129*w,.156],[y+.012,.13*w,.159],[y+.071,.119*w,.152]],
        (a,h)=>h===0?trim:grain(foe||ranger?leather:shadow,a,h),8,false,
        ([x,y,z],a)=>[x-.006*s,y-.012*cos(a*2),z],s===1?.41:PI+.37,2.27)
    }
  }else if(g.far)g.loft([[-.46,.076,.08],[.014,.098*w,.126]],coal,n,false)
  else g.loft([[-.458,.078,.082],[veil?-.414:t.heavy?-.31:-.23,.098,.119],[veil?-.398:t.heavy?-.291:-.211,.111,.143],[.021,.109*w,.137]],
    (_a,h)=>h===2?cloth:h===3?dark:coal,n,false)
  g.joint++
  if(g.near){
    g.loft([[-.449,.054,.061],[-.37,.057,.065],[-.216,.077,.088,-.008],[-.119,.084,.089,-.005],[.028,.071,.072]],strap,n)
    g.loft([[-.369,.067,.075],[-.351,.064,.073],[-.207,.083,.095,-.004],[-.121,.089,.095,-.003],[-.068,.083,.087]],
      (a,h)=>h===0||h===4?trim:grain(metal,a,h,.14),n,false,
      ([x,y,z],a,h)=>[x,y+.036*cos(a)*(h/4),z+.009*pow(Math.max(0,cos(a)),4)])
    for(const y of [-.318,-.243])g.loft([[y,.083,.089],[y+.018,.085,.09]],leather,n,false)
    g.loft([[-.085,.039,.024,.073],[-.045,.077,.065,.051],[.016,.08,.067,.046],[.064,.041,.039,.055]],
      (_a,h)=>h===3?trim:plate,8,true)
    ray(g,(x,y)=>[x,y,.12],trim,0,-.009,.031,.016)
    if(t.heavy&&!foe)for(const s of [-1,1])path(g,[[0,-.047,.12],[s*.049,-.015,.116],[s*.074,.026,.073]],
      [.009,.012,.011],trim,5)
  }else if(g.far)g.loft([[-.448,.067,.078],[.035,.089,.093]],metal,4,false)
  else g.loft([[-.448,.059,.065],[-.16,.086,.091],[.034,.077,.081]],metal,n,false)
  g.joint++
  if(g.near){
    g.loft([[-.105,.074,.139,.061],[-.083,.077,.143,.061],[-.076,.075,.142,.061]],coal,n)
    g.loft([[-.081,.074,.137,.059],[-.038,.071,.136,.059],[-.011,.068,.116,.047],[.024,.061,.067],[.053,.058,.065]],
      (a,h)=>grain(leather,a,h,.13),n)
    g.loft([[-.079,.073,.077,.13],[-.046,.073,.078,.129],[-.012,.061,.061,.106],[.005,.049,.045,.078]],
      (_a,h)=>h===2?trim:shadow,10,true)
    g.loft([[.008,.068,.078],[.031,.069,.075]],strap,n,false)
    g.box([s*.065,.021,0],[.009,.034,.032],trim)
  }else if(g.far)g.loft([[-.104,.082,.146,.058],[.044,.066,.088,.024]],strap,4,true)
  else g.loft([[-.104,.079,.143,.059],[-.038,.077,.141,.059],[.041,.061,.067]],strap,n,true)
}

