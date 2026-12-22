import { Forge, color, tint, type V } from './mesh'
import { type Theme, grain, oldGold, hide, leather, strap, iron, ash, bone, enamel } from './livery'
import { patch, path, ray } from './trim'

const {sin,cos,PI}=Math
const cord=color(0x958061)
const chalk=color(0xcebc91)

/** Optional panels share the existing actor buffers. Groups 1 and 2 never
 * overlap, preserving clearance between the two bulky back accessories.
 * Use the same large shapes in the middle batch and drop small fittings. */
export function companyKit(g:Forge,t:Theme){
  if(g.far||(!t.line&&!t.mauler&&t.who!=='warden'))return
  const {foe,climber,pike,trim,plate,cloth,dark}=t
  if(!climber){
    g.joint=17
    // Broad bedroll tied to the cloak pins, or a small field quiver.
    g.dress(2,()=>{
      const rod=(x:number):V=>[x,-.126+x*.112,-.096]
      g.beam(rod(-.215),rod(.217),.057,foe?hide:tint(dark,1.52),g.near?9:5,.069)
      if(g.near)for(const s of [-1,1]){
        g.beam(rod(.109*s),rod(.143*s),.071,strap,8)
        g.beam(rod(.128*s),rod(.137*s),.072,trim,8)
        g.beam(rod(.218*s),rod(.223*s),.038,foe?leather:enamel,7)
        path(g,[[s*.126,-.043,-.027],[s*.126,-.077,-.086],[s*.126,-.197,-.099],[s*.126,-.248,-.032]],
          [.012,.017,.016,.011],strap,4)
      }
    })
    g.dress(1,()=>{
      g.frame([-.015,-.327,-.099],[.277,.445,.027],()=>{
        const n=g.near?7:4
        g.loft([[0,.053,.038],[.334,.066,.058],[.391,.072,.064]],leather,n)
        if(g.near){
          g.loft([[.293,.071,.061],[.318,.072,.064]],strap,n,false)
          g.loft([[.36,.076,.066],[.395,.074,.067]],foe?iron:trim,n,false)
          ray(g,(x,y)=>[-x,y,-.059],foe?chalk:trim,0,.196,.085,.019)
        }
        for(let j=0;j<(g.near?5:3);j++){
          const x=.041*cos(3.75*j),z=.032*sin(3.75*j),y=.539+.041*cos(8*j)
          if(g.near){
            g.beam([x,.356,z],[x*1.42,y,z],.0057,ash,3)
            g.beam([x*1.16,y-.097,z],[x*1.42,y-.012,z],.01,j%2?chalk:cloth,4,.019)
          }else g.beam([x,.379,z],[x*1.64,y,z],.008,foe?chalk:cloth,3,.014)
        }
      })
    })
  }

  g.joint=2
  if(!climber)g.dress(4,()=>{
    // A broad vent and dyed leather skirt over the plain nape. This remains
    // separate from the fitted kettle brim and from the player comb.
    g.loft([[-.021,foe?.143:.125,foe?.18:.165],[.076,foe?.14:.124,foe?.17:.166],[.17,foe?.119:.11,foe?.155:.13]],
      (a,h)=>grain(foe?strap:tint(leather,.964+.12*h),a,h,.203),g.near?14:6,false,
      ([x,y,z],a,h)=>[x,y+.025*sin(4*a)*(1-h*.5)+.017*cos(a)**2,z-.01],PI*.58,PI*.84)
    if(g.near)for(const s of [-1,1]){
      path(g,[[s*.093,.189,-.055],[s*.112,.12,-.078],[s*.115,.056,-.104]],
        [.006,.009,.012],foe?hide:trim,4)
    }
  })
  g.dress(3,()=>{
    if(climber){
      // Bound forelock and a short bone pin for selected bare scalps.
      path(g,[[-.074,.196,-.06],[-.036,.256,-.021],[.009,.283,-.031],[.041,.31,-.116]],
        [.017,.024,.028,.002],t.hair,4)
      g.beam([-.051,.247,-.029],[.083,.276,-.059],.009,bone,4,.003)
    }else if(foe){
      for(const s of [-1,1]){
        const a:V=[.093*s,.198,-.042]
        path(g,[a,[s*.153,.249,-.108],[s*.174,pike?.312:.267,-.234]],
          [.031,.023,.003],tint(bone,.739),g.near?5:3)
        if(g.near)g.beam(a,[s*.124,.229,-.068],.035,iron,6,.028)
      }
    }else{
      // A low copper fin marks a veteran without matching the silk comb.
      path(g,[[0,.216,.097],[0,.276,.059],[0,.315,-.012],[0,.326,-.113],[0,.269,-.206]],
        [.011,.034,.036,.024,.003],trim,g.near?6:4)
      if(g.near)for(const s of [-1,1]){
        path(g,[[s*.039,.227,.081],[s*.042,.271,-.011],[s*.028,.288,-.073],[s*.009,.263,-.163]],
          [.009,.021,.021,.004],dark,5)
      }
    }
  })

  // Riveted plate and hide break up the bright stripes of a file.
  g.joint=6
  g.dress(5,()=>{
    if(climber){
      g.loft([[-.186,.117,.123],[-.138,.118,.122]],strap,7,false)
      if(g.near)g.loft([[-.165,.124,.129],[-.152,.124,.129]],oldGold,9,false)
      return
    }
    const w=foe?1.13:1
    g.loft([[-.171,.123*w,.141*w],[-.096,.136*w,.145*w],[-.054,.144*w,.157*w],
      [.037,.132*w,.14*w],[.103,.077,.111],[.126,.048,.059]],
      (a,h)=>grain(h===0||h===3?leather:hide,a,h,.19),g.near?11:5,true,
      ([x,y,z],a,h)=>[x,y-.044*Math.max(0,-sin(a))+.009*cos(3*a+h),z-.014])
    if(g.near){
      path(g,[[-.036,.118,-.063],[-.108*w,.039,-.097],[-.147*w,-.057,-.072],[-.124*w,-.173,-.037]],
        [.009,.016,.019,.006],strap,4)
      for(let j=0;j<3;j++)g.ball([(-.131+.014*j)*w,-.112+.061*j,-.084],[.009,.009,.009],oldGold,4,2)
    }
  })
  g.joint=3
  g.dress(7,()=>{
    const w=foe?1.16:1
    g.loft([[-.248,.104*w,.11*w],[-.216,.112*w,.119*w],[-.125,.121*w,.144*w],[-.059,.124*w,.146*w]],
      (a,h)=>grain(h===0?dark:tint(cloth,foe?.74:.878),a,h,.189),g.near?10:5,false,
      ([x,y,z],a)=>[x,y-.026*sin(a)+.017*cos(3*a),z])
    if(g.near)g.loft([[-.22,.113*w,.123*w],[-.194,.117*w,.129*w]],
      foe?strap:trim,10,false,([x,y,z],a)=>[x,y-.026*sin(a)+.017*cos(3*a),z])
  })

  // Bracers and a worn, split hide apron stay with the moving limbs.
  for(let j=0;j<2;j++){
    const s=j===0?1:-1
    g.joint=4+j*3
    g.dress(6,()=>{
      g.loft([[-.243,.067,.074],[-.223,.078,.081],[-.112,.094,.102],[-.051,.097,.109]],
        (a,h)=>grain(h<2?strap:leather,a,h,.121),g.near?9:5,false,
        ([x,y,z],a)=>[x,y+.021*sin(a*s),z])
      if(g.near)for(const y of [-.167,-.098]){
        const r=y<-.15?.092:.102
        g.loft([[y,r,r+.011],[y+.021,r,r+.011]],hide,8,false,([x,y,z],a)=>[x,y+.037*sin(a*s),z])
      }
    })
    g.joint=9+j*3
    g.dress(8,()=>{
      const panel=(u:number,v:number,d=0):V=>{
        const x=.187*(u-.5)
        return [x-.007*s,-.343+.411*v+.021*cos(8*u+j)+.022*s*u,.161-.047*(2*u-1)**2-.011*v+d]
      }
      patch(g,g.near?7:3,3,panel,(u,v)=>grain(tint(foe?leather:dark,.657+.43*v),u,v,.167))
      if(g.near)for(const d of [.065,.861]){
        patch(g,1,3,(u,v)=>panel(d+.057*u,v,.004),foe?cord:trim)
      }
    })
  }
  if(!g.near)return
  g.joint=1
  g.dress(8,()=>{
    // Rolled collar and two brass ties identify a quilted under-tunic.
    const w=foe?1.17:1
    g.loft([[.411,.184*w,.188],[.464,.202*w,.19],[.511,.173*w,.156],[.554,.152*w,.142]],
      (a,h)=>grain(tint(cloth,h===1?.883:.671),a,h,.196),14,false,
      ([x,y,z],a,h)=>[x,y+.029*sin(3*a-.427*h),z+.027])
    for(const s of [-1,1])g.beam([s*.111,.441,.16],[s*.122,.451,.202],.022,foe?plate:trim,7)
  })
}
