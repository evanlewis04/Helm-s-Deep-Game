import {broodArms,climberArms,raiderArms} from './arsenal'
import {crozier} from './abbess'
import {gateCleaver,warHorn} from './gorvath'
import {maul} from './smith'
import { Forge, TAU, tint, type V } from './mesh'
import { grain, type Theme, leather, hide, strap, bright, iron, oldGold, gold, bone, light, core, oak, ash, haft } from './livery'
import { patch, path, ray, mark, plaque } from './trim'
import { hook, polearm, towerShield } from './assault'

const {sin,cos,abs,pow}=Math

/** A shield is a cambered shell with a wooden back, bound rim, inner bars
 * and an enamel field. Its grip is at the origin, face normal +Z. */
function shield(g:Forge,t:Theme,board=false){
  const {foe,king,cloth,trim,plate}=t
  const buckler=(king||t.rider)&&!board,heater=!foe&&!buckler&&!board
  const n=g.near?26:g.far?7:11
  const w=board?.29:buckler?.286:foe?.308:.326
  const h=board?.495:buckler?.29:foe?.391:.36
  const rim=foe?t.shadow:king?tint(plate,.84):trim
  const project=(x:number,y:number,r:number,d:number):V=>{
    const q=foe?.743:1
    const a=x*r,b=y*r,k=1-(heater?.41*pow(Math.max(0,-b),1.35):0)
    return [w*k*Math.sign(a)*pow(abs(a),q),h*b*(heater?1-.225*b:1),
      d+(board?.034:.062)*(1-r*r)]
  }
  const field=foe||t.rider?t.dark:cloth
  const fit=(u:number,v:number,d:number):V=>{
    const r=Math.hypot(u,v)
    return project(u/(r||1),v/(r||1),r,d)
  }
  const face=(a:number,r:number,d:number)=>project(sin(a),cos(a),r,d)
  const front=.09
  const a0=g.vertex(face(0,0,front),field),b0=g.vertex(face(0,0,.047),oak)
  let old:number[]=[]
  for(let i=0;i<=n;i++){
    const a=i*TAU/n
    const row=[
      g.vertex(face(a,g.far?1:.876,front),grain(field,a,2,.15)),
      g.vertex(face(a,g.far?1:.9,.047),grain(oak,a,2,.21))
    ]
    if(!g.far){
      const weather=grain(rim,a,3,.24)
      row.push(g.vertex(face(a,.865,.099),weather),g.vertex(face(a,1,.093),weather))
      if(g.near)row.push(g.vertex(face(a,1,.04),tint(rim,.7)),g.vertex(face(a,.89,.039),rim))
    }
    if(i){
      g.face(a0,row[0],old[0]);g.face(b0,old[1],row[1])
      if(g.near){

        g.face(old[2],row[3],old[3]);g.face(old[2],row[2],row[3])
        g.face(old[3],row[4],old[4]);g.face(old[3],row[3],row[4])
        g.face(old[4],row[5],old[5]);g.face(old[4],row[4],row[5])
      }else if(!g.far){
        g.face(old[2],row[3],old[3]);g.face(old[2],row[2],row[3])
        g.face(old[3],row[1],old[1]);g.face(old[3],row[3],row[1])
      }
    }
    old=row
  }
  if(g.far)return
  // Match the central triangle fan's shallow cone, including the projecting
  // lower point of the heater shield. Paint and dents lie on the wood.
  const stain=(x:number,y:number,d=.0055):V=>{
    const p=fit(x,y,0)
    p[2]=front+(board?.034:.062)*(1-.872*Math.hypot(x,y))+d
    return p
  }
  const symbol=(x:number,y:number)=>stain(x*.85,y*.681,g.near?.008:.012)
  if(king&&g.near){
    for(let k=-4;k<=4;k++){
      patch(g,1,7,(u,v)=>{
        const x=(k+.051*u)*.191
        return stain(x,(2*v-1)*Math.sqrt(.726-x*x),.006)
      },t.dark)
    }
    // The marshal's silver compass rose and conical steel boss.
    for(let j=0;j<8;j++){
      const a=TAU*j/8
      const point=(r:number,w:number)=>stain(r*sin(a)+w*cos(a),r*cos(a)-w*sin(a),.011)
      g.tri(point(.113,0),point(.34,.096),point(j%2?.577:.812,0),trim)
      g.tri(point(.113,0),point(j%2?.577:.812,0),point(.34,-.096),bright)
    }
    g.beam([0,0,.128],[0,0,.166],.08,t.shadow,14,.069)
    g.beam([0,0,.164],[0,0,.179],.07,trim,14,.058)
    g.ball([0,0,.175],[.055,.055,.027],t.plate,12,5)
  }else if(g.near)mark(g,symbol,foe?bone:trim,foe,true)
  else {
    for(const k of [-1,1])ray(g,symbol,foe?bone:trim,foe?k*.36:0,0,.86,.126,k*(foe?.44:.79))
    ray(g,symbol,foe?bone:trim,0,0,.92,.119)
  }
  if(!g.near)return
  for(let i=0;i<n;i+=2){
    const a=i*TAU/n,p=face(a,.934,.097)
    g.ball(p,[.011,.011,.008],foe?oldGold:plate,5,2)
  }
  // Cuts interrupted by the applied rim. Each has a bright lip on one side.
  for(const [x,y,l,a] of [[-.64,-.235,.147,.81],[.497,-.477,.163,.942],[.392,-.581,.079,1.007],[-.361,.605,.104,.611]]){
    ray(g,stain,strap,x,y,l,.019,a)
    ray(g,stain,bone,x+.018,y-.007,l*.793,.0058,a)
  }
  if(king||t.rider||board)for(let i=0;i<20;i++){
    const a=TAU*(i+.5)/20
    ray(g,stain,trim,.77*sin(a),.77*cos(a),.052,.025,a)
  }
  for(const s of [-1,1]){
    patch(g,1,9,(u,v)=>fit(s*.46+.113*(u-.5),v*1.45-.725,.031),hide,true)
    for(const y of [-.52,.52]){
      const p=fit(s*.46,y,.023)
      g.ball(p,[.014,.014,.01],trim,5,3)
    }
  }
  g.beam([0,-.103,0],[0,.103,0],.019,strap,6)
  for(const s of [-1,1])g.beam([0,s*.102,0],[0,s*.15,.127],.017,iron,5)
  if(!foe){
    g.beam([0,0,.153],[0,0,.176],.034,oldGold,9,.023)
    g.beam([0,0,.176],[0,0,.185],.019,bright,7,.012)
  }
}

function sword(g:Forge,t:Theme){
  const {foe,king,trim,plate}=t
  if(g.far){
    g.loft([[-.031,.037,.029],[.923,foe?.071:.024,.019,0,foe?.073:0]],foe?plate:bright,3,false)
    return
  }
  if(!g.near){
    g.loft([[-.135,.019,.018],[.117,.018,.016],[.137,foe?.076:.045,.014],[.846,foe?.075:.023,.011,0,foe?.037:0],[.958,.003,.003,0,foe?.105:0]],
      (_a,h)=>h<2?trim:foe?plate:bright,4,false)
    if(!g.far)g.box([0,.118,0],[.237,.033,.037],trim)
    return
  }
  g.beam([0,-.139,0],[0,.139,0],.018,strap,8)
  for(let j=-5;j<=4;j++)g.loft([[j*.022,.02,.02],[j*.022+.007,.02,.02]],hide,7,false)
  g.loft([[-.181,.017,.013],[-.164,.037,.029],[-.14,.036,.028],[-.121,.021,.02]],trim,8)
  g.beam([0,-.148,.022],[0,-.148,.031],.013,t.dark,7)
  for(const s of [-1,1]){
    path(g,[[0,.108,0],[s*.045,.105,0],[s*.089,.103+s*(king?.028:0),0],[s*.134,.071+s*(king?.073:0),0]],
      [.026,.021,.014,.022],trim,6,true)
    if(king&&s===-1)path(g,[[-.132,-.002,0],[-.123,-.062,0],[-.069,-.124,0],[0,-.146,0]],
      [.015,.012,.011,.017],trim,6,true)
  }
  // Each row is y, left edge, right edge. The ridge offsets create a sharp
  // fuller with alternate highlights along the two honed edges.
  const sections=foe?[
    [.122,-.037,.044],[.22,-.047,.076],[.394,-.044,.071],[.411,-.022,.072],
    [.429,-.044,.073],[.669,-.037,.099],[.745,-.062,.116],[.788,-.061,.123],[.901,.122,.126]
  ]:king?[
    [.119,-.037,.037],[.218,-.034,.036],[.572,-.016,.047],[.733,.009,.067],
    [.864,.056,.097],[.969,.14,.143]
  ]:[
    [.119,-.038,.038],[.192,-.042,.042],[.232,-.035,.035],[.614,-.028,.028],[.84,-.024,.024],[.969,-.001,.001]
  ]
  const base=foe?plate:tint(bright,.86)
  for(const s of [-1,1]){
    const fraction=[0,.23,.45,.55,.77,1],depth=[0,.008,.013,.013,.008,0]
    const colors=[bright,base,tint(plate,.79),tint(base,.83),bright]
    for(let i=0;i<5;i++){
      const p=(h:number,k:number):V=>{
        const [y,l,r]=sections[h]
        return [l+(r-l)*fraction[k],y,s*depth[k]*(h===sections.length-1?.09:1)]
      }
      for(let h=1;h<sections.length;h++){
        const a=p(h-1,i),b=p(h-1,i+1),c=p(h,i+1),d=p(h,i)
        if(s===1)g.quad(a,b,c,d,colors[i])
        else g.quad(a,d,c,b,colors[i])
      }
    }
  }
  g.loft([[.087,.049,.029],[.126,.058,.025],[.162,.035,.019]],trim,8)
  ray(g,(x,y)=>[x,y,.028],t.cloth,0,.124,.031,.0147)
  if(king)for(const s of [-1,1])for(let i=0;i<4;i++){
    ray(g,(x,y)=>[s*x,y,s*.014],trim,.003,.22+.057*i,.023,.009)
  }
}

function axe(g:Forge,t:Theme){
  if(g.far)g.loft([[-.16,.028,.028],[.63,.031,.031]],haft,3,false)
  else g.beam([0,-.165,0],[0,.678,0],.026,haft,g.near?8:4)
  if(!g.near){
    g.box([.067,.571,0],[.317,.219,.053],t.plate)
    return
  }
  g.beam([0,-.19,0],[0,-.136,0],.041,t.trim,8,.032)
  g.beam([0,.397,0],[0,.686,0],.036,t.shadow,8)
  for(const y of [.402,.446,.597,.661])g.beam([0,y,0],[0,y+.022,0],.042,t.trim,7)
  for(const s of [-1,1]){
    const a=s>0?1:.57
    g.basis([0,.556,0],[s,0,0],[0,1,0],[0,0,s],()=>{
      plaque(g,[[.012,-.047],[.126*a,-.103],[.165*a,-.198],[.248*a,-.126],[.254*a,.088],[.199*a,.191],[.103*a,.094],[.012,.083]],.024,.048,t.plate,.079,t.edge)
      path(g,[[.17*a,-.194,.013],[.248*a,-.126,.019],[.254*a,.088,.019],[.2*a,.191,.011]],
        [.003,.012,.011,.003],bright,5)
      ray(g,(x,y)=>[x*a,y,.035],t.trim,.136,0,.083,.023)
    })
  }
}

function beacon(g:Forge,t:Theme){
  const staff=t.veil
  if(staff&&!g.far)return crozier(g,t)
  const y=staff?.917:.566
  if(g.far){
    g.loft([[staff?-.854:-.17,.029,.029],[y,.029,.029]],oak,3,false)
    g.loft([[y-.091,.063,.071],[y,.105,.114],[y+.21,.009,.009]],light,4,false)
    return
  }
  g.beam([0,staff?-.856:-.175,0],[0,y,0],.022,oak,g.near?8:4)
  if(staff)g.beam([0,-.864,0],[0,-.748,0],.026,t.trim,6,.023)
  g.loft([[y-.112,.034,.034],[y-.072,.087,.087],[y-.046,.092,.092]],t.trim,g.near?11:5)
  g.loft([[y-.069,.056,.056],[y+.022,.074,.074],[y+.118,.043,.043],[y+.21,.006,.006,.04]],
    (_a,h)=>h===1?core:light,g.near?10:5)
  if(g.far)return
  const n=staff?7:5
  for(let k=0;k<n;k++){
    const a=TAU*k/n
    const p=(r:number,h:number):V=>[sin(a)*r,y+h,cos(a)*r]
    path(g,[p(.04,-.119),p(.092,-.057),p(.103,.044),p(staff?.058:.099,staff?.178:.088)],
      [.016,.012,.009,.002],staff?t.trim:iron,g.near?5:3)
  }
  if(staff&&g.near){
    for(let s=-1;s<=1;s+=2){
      path(g,[[0,.571,0],[s*.121,.799,0],[s*.147,.964,0],[s*.105,1.118,0],[s*.017,1.229,0]],
        [.024,.019,.015,.012,.002],gold,6,true)
    }
    for(const h of [-.074,.083,.478,.527])g.beam([0,h,0],[0,h+.022,0],.028,gold,8)
  }
}

/** Both string tips travel with the limbs. Only the nock needs an independent
 * rigid joint. The archer's left hand carries the bow for shots and bashes. */
function archery(g:Forge,t:Theme){
  const n=g.near?7:g.far?3:4
  g.joint=21
  if(g.far){
    g.loft([[-.759,.012,.012,-.123],[0,.038,.038],[.76,.012,.012,-.126]],ash,3,false)
    return
  }
  if(g.near){
    g.beam([0,-.109,0],[0,.108,0],.021,strap,n)
    // A small horn shelf carries the shaft above the index knuckle.
    // Its upper face is 6 mm below the arrow centre used in bowPose.
    g.box([.022,.055,.004],[.041,.008,.031],bone)
    g.beam([0,.051,0],[0,.061,0],.022,t.trim,n)
  }
  for(const s of [-1,1]){
    if(g.near){
      path(g,[[0,s*.081,0],[0,s*.188,.017],[0,s*.337,.008],[0,s*.546,-.062],[0,s*.666,-.146],[0,s*.763,-.138],[0,s*.804,-.11]],
        [.023,.026,.022,.017,.012,.01,.004],t.hunter?strap:ash,7,true)
      g.beam([0,s*.083,0],[0,s*.127,.009],.025,t.trim,7)
      g.beam([0,s*.648,-.133],[0,s*.683,-.146],.014,gold,6)
      g.beam([0,s*.717,-.144],[0,s*.814,-.104],.012,bone,6,.002)
      if(t.hunter){
        // Stacked horn, horn nocks, rawhide lashings and a serrated spine.
        for(const side of [-1,1]){
          path(g,[[.014*side,s*.129,.02],[.021*side,s*.203,.017],[.017*side,s*.351,.009],
            [.013*side,s*.531,-.056],[.009*side,s*.649,-.131]],
            [.012,.009,.009,.006,.003],t.trim,5)
        }
        for(let i=0;i<4;i++){
          const y=.239+.069*i,z=.01-.017*i
          path(g,[[0,s*y,z],[0,s*(y+.043),z+.041],[0,s*(y+.071),z+.068]],[.016,.009,.001],i%2?bone:iron,5,true)
        }
        for(let i=0;i<9;i++){
          const y=.122+.015*i
          g.beam([0,s*y,.016],[0,s*(y+.009),.016],.03,i%3?t.cloth:strap,7)
        }
      }else if(t.ranger){
        for(const side of [-1,1]){
          const edge:V[]=[[.022*side,s*.126,.014],[.028*side,s*.203,.012],[.021*side,s*.311,.009],
            [.019*side,s*.486,-.051],[.012*side,s*.615,-.116],[.009*side,s*.667,-.145]]
          path(g,edge,[.009,.009,.008,.007,.006,.002],t.trim,5)
          path(g,[[.018*side,s*.254,.013],[.022*side,s*.347,.01],[.025*side,s*.408,.033],[.019*side,s*.469,.043],
            [.016*side,s*.513,-.011],[.014*side,s*.554,-.063]],[.009,.017,.016,.011,.007,.003],t.cloth,5)
        }
        // Waxed thread is laid turn by turn over the grip shoulder and
        // again where the horn tips are scarfed into the limb.
        for(let j=0;j<17;j++)g.beam([0,s*(.136+.0078*j),.0125],[0,s*(.1424+.0078*j),.0125],.0262-.0002*j,j%6===2?t.trim:j%2?leather:strap,9)
        for(let j=0;j<9;j++){
          const y=.588+.0074*j,z=-.091-.0052*j
          g.beam([0,s*y,z],[0,s*(y+.006),z-.004],.0142-.0002*j,j%4===1?t.trim:t.cloth,8)
        }
        // Engraved vine: a silver stem with paired leaves on the belly.
        const stem=(u:number):V=>[.0032*sin(u*15),s*(.275+.3*u),.0345-.108*u*u+.004*sin(Math.PI*u)]
        path(g,Array.from({length:15},(_,i)=>stem(i/14)),.0021,bright,4)
        for(let j=0;j<8;j++)for(const side of [-1,1]){
          const [x,y,z]=stem((j+.5)/8)
          path(g,[[x,y,z],[x+side*.007,y+s*.009,z-.001],[x+side*.0105,y+s*.021,z-.007]],[.0008,.0034,.0003],j%3?bright:t.trim,4)
        }
        // Nock loop, serving and a tuft of down that stills the string.
        for(let j=0;j<6;j++)g.beam([0,s*(.688+.006*j),-.1385],[0,s*(.6925+.006*j),-.1385],.0042,j%2?t.cloth:bone,5)
        for(let j=0;j<9;j++){
          const a=j*2.4
          path(g,[[0,s*.61,-.139],[.012*cos(a),s*(.612+.006*sin(j)),-.139+.012*sin(a)],[.024*cos(a),s*(.6+.01*sin(j*3)),-.142+.022*sin(a)]],[.0014,.0022,.0002],j%2?bone:t.trim,3)
        }
      }
    }else{
      path(g,[[0,0,0],[0,s*.327,.012],[0,s*.755,-.141]],[.025,.021,.008],ash,n)
    }
  }
  g.loft([[-.755,.002,.002,-.141],[0,.002,.002,-.14],[.755,.002,.002,-.141]],
    bone,3,false,(p,_a,h)=>{g.joint=h===1?19:21;return p})
  g.rebase(19,0,0,.14)
  g.joint=22
  g.beam([0,0,0],[0,0,.813],.006,ash,5)
  g.beam([0,0,.796],[0,0,.878],.017,bright,5,.001)
  if(g.near)for(let i=0;i<3;i++){
    const a=i*TAU/3
    g.beam([.007*sin(a),.007*cos(a),.027],[.007*sin(a),.007*cos(a),.137],.008,bone,4,.004)
  }
  if(!t.ranger)return
  g.joint=17
  // A leather quiver rakes across the upper back. Fletching breaks the head silhouette.
  g.frame([-.095,-.322,-.142],[.273,.401,.046],()=>{
    g.loft([[0,.057,.046],[.08,.064,.054],[.353,.074,.062],[.439,.081,.069]],t.hunter?t.dark:leather,n)
    g.loft([[.397,.081,.069],[.436,.086,.074]],t.trim,n,false)
    if(g.near){
      g.loft([[.015,.062,.053],[.057,.065,.056]],t.trim,n,false)
      g.loft([[.308,.076,.063],[.346,.077,.066]],strap,n,false)
      for(const s of [-1,1]){
        path(g,[[0,.21,-.063],[s*.038,.271,-.055],[s*.061,.289,-.031]],
          [.004,.009,.001],gold,5)
        path(g,[[0,.156,-.063],[s*.037,.214,-.055],[s*.059,.233,-.031]],
          [.004,.009,.001],t.cloth,5)
      }
      ray(g,(x,y)=>[-x,y,-.067],gold,0,.221,.118,.009)
      if(!t.hunter){
        // Laced seam, hanging straps with buckles, and a rolled fleece lip.
        for(let i=0;i<13;i++){
          const y=.075+.018*i,r=.0635+.0009*i
          path(g,[[r+.001,y,-.009],[r+.006,y+.005,0],[r+.001,y+.011,.009]],.0019,i%4?bone:gold,3)
        }
        for(const y of [.118,.262]){
          const q=.0665+.028*(y-.1)
          g.loft([[y,q,q-.01],[y+.021,q+.001,q-.009]],strap,18,false)
          g.box([.012,y+.01,-q+.006],[.024,.029,.006],t.trim)
          g.box([.012,y+.01,-q+.002],[.013,.017,.007],strap)
        }
        for(let i=0;i<44;i++){
          const a=i*TAU/22,q=.5+.5*sin(i*2.7)
          path(g,[[.077*sin(a),.436,.066*cos(a)],[.088*sin(a+.05),.447+.007*q,.077*cos(a+.05)],[.093*sin(a+.1),.431-.012*q,.082*cos(a+.1)]],[.006,.0068,.0004],tint(bone,.62+.3*q),4)
        }
      }
    }
    const count=g.near?t.hunter?11:15:5
    for(let i=0;i<count;i++){
      const a=i*TAU/count,u=.05*sin(a),v=.039*cos(a),top=.592+.052*cos(i*5)
      g.beam([u,.38,v],[u*1.34,top,v*1.36],.0045,ash,4)
      if(g.near){
        for(let j=0;j<3;j++){
          const a=TAU*j/3+i*.7
          const fin=(x:number,y:number):V=>{
            const r=.024*x*Math.min(1,.089+y*3.8)
            return [u*(1.18+.16*y)+r*cos(a),top-.107+.082*y-.013*x,v*(1.22+.14*y)+r*sin(a)]
          }
          patch(g,2,7,fin,(x,y)=>grain(t.hunter?(y>.673&&y<1?t.trim:i%3?t.cloth:t.dark):y>.76&&y<1?t.cloth:i%3?bone:t.trim,x+i,y))
          patch(g,1,1,fin,t.hunter?t.cloth:bone,true)
        }
      }else g.beam([u*1.16,top-.086,v*1.17],[u*1.34,top-.022,v*1.36],.009,i%3?bone:t.cloth,4,.016)
    }
  })
}

export function equipment(g:Forge,t:Theme){
  const {who}=t
  if(t.assault&&!t.line){broodArms(g,t);archery(g,t);return}
  g.joint=15
  if(who==='tor')maul(g,t)
  else if(t.warlord)gateCleaver(g)
  else if(who==='vark')axe(g,t)
  else if(t.rider||t.pike)polearm(g,t)
  else if(t.climber)climberArms(g,()=>hook(g,t))
  else if(who==='raider')raiderArms(g,()=>sword(g,t))
  else if(who==='runner'||who==='vela')beacon(g,t)
  else if(!t.ranger)sword(g,t)
  g.joint=16
  if(who==='vark')axe(g,t)
  else if(who==='raider')towerShield(g,t)
  else if(who==='warden'||who==='serin'||t.rider)shield(g,t)
  if(who==='kesh'){g.joint=20;shield(g,t,true)}
  // He owns no bow. The second horn waits in the hand that will blow it.
  if(t.warlord){if(!g.far){g.joint=23;warHorn(g)}return}
  if(who!=='vela')archery(g,t)
}

