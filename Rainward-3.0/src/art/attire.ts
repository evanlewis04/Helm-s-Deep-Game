import {broodArm,broodChest,trollFist,trollLeg} from './brood'
import {hunterCoat,hunterArm} from './reedeye'
import {gateArm,gateChest,gateLeg,gorvathFar} from './gorvath'
import {siegeBoots} from './assaultKit'
import {householdArm,householdSuit} from './household'
import {vestments,habit,sleeves} from './abbess'
import {smithArm,smithSuit} from './smith'
import {pathfinderArm,pathfinderCoat} from './pathfinder'
import {breakerArm,breakerChest} from './breachGuard'
import {marshalArm,marshalCoat} from './marshal'
import {Forge,tint,type V} from './mesh'
import {type Theme,grain,leather,strap,hide,coal} from './livery'
import {path,ray} from './trim'
import {skirt} from './finery'
import {warChest,warSleeve} from './warband'
const {sin,cos,PI,pow}=Math

export function cuirass(g:Forge,t:Theme){
  const {who,dark,plate,width:w,veil,ranger,king}=t
  if(t.troll)return broodChest(g,t)
  if(g.far){
    const shell=veil||t.goblin||t.hillman?t.cloth:who==='runner'||ranger?leather:plate
    g.joint=0
    g.loft([[-.203,.227*w,.162],[.143,.18*w,.138]],dark,5,false)
    g.joint=1
    g.loft([[.03,.18*w,.145],[.41,.24*w,.157],[.534,.19*w,.121]],(_a,h)=>h===1?shell:dark,5)
    if(t.warlord)gorvathFar(g,'pelt')
    return
  }
  if(t.rider||who==='warden')return householdSuit(g,t)
  if(t.goblin||t.hillman)return broodChest(g,t)
  if(veil)return vestments(g,t)
  if(who==='tor')return smithSuit(g,t)
  if(t.warlord)return gateChest(g,t)
  if(who==='raider'||t.mauler)return breakerChest(g,t)
  if(t.hunter)return hunterCoat(g,t)
  if(ranger)return pathfinderCoat(g,t)
  if(king)return marshalCoat(g,t)
  if(who!=='runner')return warChest(g,t)
  // The runner's jar harness attaches over a supple, slit leather jacket.
  const n=g.near?17:7
  g.joint=0
  g.loft([[-.14,.201,.154],[.014,.192,.149],[.152,.171,.129]],strap,n,false)
  g.joint=1
  g.loft([[.037,.181,.151],[.137,.16,.132],[.254,.19,.158],[.386,.209,.164],[.463,.218,.157],[.549,.122,.11]],
    (a,j)=>grain(tint(leather,.906+.134*sin(14*a+j*.5)),a,j,.297),n)
  g.loft([[.41,.184,.186],[.481,.21,.157],[.551,.156,.142],[.591,.118,.116]],t.cloth,n,false,
    ([x,y,z],a,j)=>[x,y+.039*sin(4*a+.57*j),z])
  g.loft([[.007,.183,.167],[.026,.205,.181],[.086,.201,.172],[.107,.18,.163]],(a,j)=>j===0?hide:strap,n,false)
  g.box([0,.049,.181],[.086,.059,.023],t.trim)
  g.box([0,.049,.196],[.067,.039,.008],strap)
  if(!g.near)return
  for(let k=0;k<3;k++){
    const h=.082+.069*k
    g.loft([[h,.184,.155],[h+.024,.191,.165],[h+.077,.176,.147]],(a,j)=>grain(j===0?hide:leather,a,j,.24),
      16,false,([x,y,z],a)=>[x,y+.026*cos(a*2),z])
  }
}

function firebrandSleeve(g:Forge,t:Theme,j:number){
  const s=1-2*j,n=g.near?12:6
  g.joint=3+3*j
  g.loft([[-.343,.071,.075],[-.217,.081,.078],[-.121,.093,.098],[.063,.079,.083]],t.dark,n)
  g.loft([[-.142,.112,.118],[-.121,.116,.123],[-.039,.121,.137],[.049,.106,.112],[.095,.053,.061]],
    (a,k)=>grain(k===0?t.trim:k===2?leather:t.plate,a,k,.32),n,true,
    ([x,y,z],a)=>[x,y-.035*s*sin(a)+.025*cos(a*3),z])
  g.joint++
  g.loft([[-.323,.05,.054],[-.193,.071,.076],[.016,.077,.084]],leather,n)
  if(g.near)for(let k=0;k<6;k++){
    const h=-.299+k*.047,r=.059+.0059*k
    g.loft([[h,r,r+.01],[h+.019,r+.003,r+.011]],k%3?strap:hide,n,false,([x,y,z],a)=>[x,y+.037*sin(a+PI*k),z])
  }
}

export function arms(g:Forge,t:Theme,j:number){
  const {who,plate,cloth,width:w}=t
  if(t.troll){broodArm(g,t,j);trollFist(g,t,j);return}
  if(g.far){
    g.joint=3+j*3
    g.loft([[-.341,.091,.093],[-.032,.138*w,.144*w],[.066,.087,.104]],(_a,h)=>h===1?t.goblin||t.hillman?t.skin:plate:cloth,3,true)
    g.joint++
    g.loft([[-.355,.061,.071],[.034,.097,.099]],t.goblin||t.hillman?t.skin:who==='runner'||t.ranger?leather:plate,3,false)
    return
  }
  if(t.rider||who==='warden')householdArm(g,t,j)
  else if(t.veil)sleeves(g,t,j)
  else if(who==='tor')smithArm(g,t,j)
  else if(t.warlord)gateArm(g,t,j)
  else if(who==='raider'||t.mauler)breakerArm(g,t,j)
  else if(t.goblin||t.hillman)broodArm(g,t,j)
  else if(t.hunter)hunterArm(g,t,j)
  else if(t.ranger)pathfinderArm(g,t,j)
  else if(t.king)marshalArm(g,t,j)
  else if(who==='runner')firebrandSleeve(g,t,j)
  else warSleeve(g,t,j)
  hand(g,t,j)
}

function hand(g:Forge,t:Theme,j:number){
  const {who,ranger,plate,trim,shadow}=t
  const s=j===0?1:-1,light=who==='runner'||ranger||t.bare
  const grip=t.bare?tint(t.skin,.79):leather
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
  g.ball([s*.046,-.001,-.013],[.019,.05,.041],t.bare?grip:light?hide:shadow,7,4)
  for(let i=0;i<4;i++){
    const y=.034-.022*i,l=i===3?.87:1
    path(g,[[s*.029,y,.006],[s*.021,y,.032],[-s*.007,y,.036],[-s*.031*l,y,.017],[-s*.026*l,y,-.004]],
      [.015,.014,.012,.011,.008],tint(t.bare?t.skin:hide,.91-.06*(i%2)),5,true)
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
  if(t.troll)return trollLeg(g,t,j)
  if(foe&&!g.far){siegeBoots(g,t,j);if(t.warlord)gateLeg(g,t,j);return}
  if(veil&&!g.far)return habit(g,t,j)
  const metal=foe||ranger||t.king?leather:t.heavy?t.shadow:plate
  const n=g.near?12:g.far?4:6
  g.joint=9+j*3
  if(g.near){
    g.loft([[-.462,.068,.073],[-.384,.074,.081],[-.342,.083,.088],[-.315,.081,.083],[-.252,.091,.097],[-.226,.09,.1],[-.069,.098*w,.119],[.041,.086,.093]],
      (a,h)=>grain(tint(coal,.87+.27*(h%2)),a,h,.1),n)
    // Split surcoat and tassets follow each thigh independently.
    const hem=t.who==='raider'?-.29:t.king?-.34:veil?-.419:ranger?-.195:t.who==='tor'?-.331:t.pike?-.302:t.climber?-.167:-.238
    g.loft([[hem,.117*w,.145],[hem+.015,.116*w,.143],[hem+.029,.116*w,.142],[-.083,.115*w,.143],[.056,.101*w,.132]],
      (a,h)=>grain(h===1?trim:cloth,a,h,.09),14,false,
      ([x,y,z],a,h)=>[x-.009*s,y-.024*sin(a*s)-.014*cos(3*a)-(t.king?.077*Math.max(0,-cos(a)):0),z+.011*sin(a*6)*(1-h*.19)])
    skirt(g,t,s)
    if(!veil&&!t.king&&!ranger)for(let k=0;k<(t.climber?1:3);k++){
      const y=hem+.077+k*.054
      g.loft([[y,.129*w,.156],[y+.012,.13*w,.159],[y+.071,.119*w,.152]],
        (a,h)=>h===0?trim:grain(foe||ranger?leather:shadow,a,h),8,false,
        ([x,y,z],a)=>[x-.006*s,y-.012*cos(a*2),z],s===1?.41:PI+.37,2.27)
    }
  }else if(g.far)g.loft([[-.46,.076,.08],[.014,.098*w,.126]],coal,n,false)
  else g.loft([[-.458,.078,.082],[veil?-.414:t.heavy?-.31:-.23,.098,.119],[veil?-.398:t.heavy?-.291:-.211,.111,.143],[.021,.109*w,.137]],
    (_a,h)=>h===2?cloth:h===3?dark:coal,n,false)
  g.joint++
  if(g.near&&t.ranger){
    g.loft([[-.46,.051,.058],[-.32,.061,.068],[-.102,.079,.084],[.032,.078,.086]],strap,12)
    g.loft([[-.34,.069,.073],[-.201,.077,.085],[-.098,.09,.097],[.004,.093,.104]],
     (a,h)=>grain(h===3?hide:leather,a,h,.21),n,false,([x,y,z],a,h)=>[x,y+h*.014*cos(a),z])
    for(let i=0;i<6;i++){
      const y=-.317+.042*i,r=.073+.0039*i
      g.loft([[y,r,r+.008],[y+.021,r,r+.009]],i===5?hide:strap,n,false,([x,y,z],a)=>[x,y+.037*sin(a+PI*i),z])
    }
  }else if(g.near){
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
      (_a,h)=>h===0?trim:shadow,10,true)
    g.loft([[.008,.068,.078],[.031,.069,.075]],strap,n,false)
    g.box([s*.065,.021,0],[.009,.034,.032],trim)
  }else if(g.far)g.loft([[-.104,.082,.146,.058],[.044,.066,.088,.024]],strap,4,true)
  else g.loft([[-.104,.079,.143,.059],[-.038,.077,.141,.059],[.041,.061,.067]],strap,n,true)
}

