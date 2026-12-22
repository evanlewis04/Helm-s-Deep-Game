import { Forge, color, tint, TAU, type V } from './mesh'
import { type Theme, grain, enamel, leather, hide, oldGold, strap, bone, HAIR } from './livery'
import { plaque, patch, path, ray, type Map2 } from './trim'

const {abs,cos,sin,PI}=Math
export const saffron=color(0xc2873c)
export const madder=color(0x8c3f23)
const umber=color(0x47362d,HAIR)

/** Short shoulder cords follow the front of the cuirass. */
function cord(g:Forge,t:Theme,s:number){
  for(let j=0;j<3;j++){
    const arc:V[]=[]
    for(let i=0;i<=9;i++){
      const f=i/9
      const x=(.138*(1-f)+.19*f)*t.width+.044*sin(PI*f)
      arc.push([x*s,.471+.034*f-(.081+.017*j)*sin(PI*f),.147-.14*f+.014*sin(PI*f)])
    }
    path(g,arc,.0047,j===1?t.trim:oldGold,4)
  }
}

function brassbound(g:Forge,t:Theme){
  const {trim,plate,dark,width:w}=t
  // Broad boiled leather apron. The paired copper braces run under the
  // gorget to prevent the shoulders from floating free in an overhead strike.
  const apron:Map2=(u,v)=>{
    const x=(2*u-1)*(.132+.011*v)
    return [x,.098+.317*v,.185-1.362*x*x+.016*v+.01*sin(v*PI)]
  }
  patch(g,10,5,apron,(u,v)=>grain(tint(leather,.84+.206*v),u,v,.134))
  for(const s of [-1,1]){
    const x=s*.117*w
    path(g,[[x*.574,.113,.182],[x*.772,.215,.182],[x*.912,.324,.19],[x,.415,.167],[x,.454,.143]],
      [.016,.023,.022,.022,.01],trim,6)
    path(g,[[x*.61,.111,.198],[x*.793,.219,.2],[x*.937,.323,.207],[x,.413,.187],[x,.454,.163]],
      [.005,.009,.009,.009,.004],madder,4)
    for(let i=0;i<4;i++){
      const f=i/3
      g.ball([x*(.648+.337*f),.137+.256*f,.21-.008*f],[.008,.008,.006],plate,5,3)
    }
  }
  g.basis([0,.307,.214],[1,0,0],[0,1,0],[0,0,1],()=>{
    g.beam([0,0,-.033],[0,0,0],.086,trim,8)
    g.beam([0,0,-.002],[0,0,.005],.07,dark,8)
    plaque(g,[[-.043,.009],[.043,.009],[.052,.034],[-.052,.034]],.012,.006,trim)
    plaque(g,[[-.008,-.047],[.008,-.047],[.006,.013],[-.006,.013]],.012,.005,trim)
    for(const s of [-1,1])ray(g,(x,y)=>[x,y,.008],trim,s*.031,-.017,.027,.007,-s*.46)
  })
  // A short and rain-matted shearling collar, ending at the brass pins.
  g.loft([[.443,.225*w,.141],[.488,.239*w,.149],[.547,.217*w,.13],[.571,.163,.119]],
    (a,i)=>grain(tint(umber,.759+.095*i),a,i,.179),22,false,
    ([x,y,z],a)=>[x,y+.019*cos(5*a),z],.725,TAU-1.45)
  for(let i=0;i<15;i++){
    const a=.813+(TAU-1.626)*i/14
    const x=.21*w*sin(a),z=.138*cos(a)
    path(g,[[x,.537,z],[x*1.117,.491+.017*cos(5*a),z*1.053],
      [x*1.244,.442+.028*sin(9*a),z*1.204]],[.033,.046,.003],
    tint(umber,.948+.179*sin(27*a)),4)
  }
}

/** A gilded crescent panel rolled into the high collar. */
function sanctuary(g:Forge,t:Theme){
  const {trim,cloth,dark}=t
  const collar=(u:number,v:number,d=0):V=>{
    const x=(u-.5)*.431,a=Math.abs(2*u-1)
    return [x,.339+.178*a**1.95+(.079-.023*a)*v,.213-.135*a*a-.014*v+d]
  }
  patch(g,18,3,collar,(u,v)=>grain(tint(cloth,.827+.141*v),u,v,.08))
  for(const d of [0,.836])patch(g,18,1,(u,v)=>collar(u,d+.126*v,.002),trim)
  for(const s of [-1,1]){
    for(let j=0;j<4;j++){
      const p=.5+s*(.098+j*.096)
      ray(g,(x,y)=>collar(p+.06*x,.48+y,.005),dark,0,0,.274,.245,s*.35)
    }
    path(g,[[s*.016,.354,.218],[s*.033,.329,.213],[s*.027,.295,.213],[s*.009,.283,.211]],
      [.007,.009,.006,.001],trim,6)
    path(g,[[s*.12,.498,.162],[s*.146,.527,.122],[s*.171,.534,.077],[s*.187,.505,.047]],
      [.008,.012,.011,.004],trim,5)
  }
  plaque(g,[[0,.325],[.025,.376],[0,.423],[-.025,.376]],.224,.024,trim,.105)
  ray(g,(x,y)=>[x,y,.23],enamel,0,.376,.034,.012)
  g.ball([0,.31,.22],[.009,.013,.009],bone,6,4)
}

export function finery(g:Forge,t:Theme){
  if(!g.near||t.foe||!t.hero)return
  if(t.heavy)brassbound(g,t)
  if(t.veil)sanctuary(g,t)
  if(t.ranger){
    // A leather arrow puller and three brass eyelets on the bow harness.
    g.basis([-.067,.271,.173],[.866,.5,0],[-.5,.866,0],[0,0,1],()=>{
      g.box([0,0,0],[.082,.061,.018],oldGold)
      g.box([0,0,.011],[.061,.041,.01],strap)
      for(let i=-1;i<=1;i++)g.beam([i*.019,0,.013],[i*.019,0,.025],.006,t.trim,5)
    })
  }
  if(t.king)cord(g,t,1)
  if(t.rider){
    cord(g,t,-1)
    const sash:Map2=(u,v)=>{
      const x=.154-.324*v+.068*(u-.5)
      return [x,.111+.366*v+.059*(u-.5),.194-1.68*x*x+.014*sin(PI*v)]
    }
    patch(g,3,13,sash,(u,v)=>grain(tint(saffron,.81+.161*sin(10*u+v)),u,v,.092))
    for(const i of [.056,.881])patch(g,1,13,(u,v)=>{
      const p=sash(i+.063*u,v);p[2]+=.003
      return p
    },t.trim)
    g.beam([0,.284,.194],[0,.284,.22],.052,t.trim,9)
    g.beam([0,.284,.218],[0,.284,.226],.041,t.dark,9)
    for(const s of [-1,1])ray(g,(x,y)=>[x,y,.23],t.trim,s*.014,.286,.029,.009,s*.391)
  }
}

/** Shoulder details stay rigid on each upper arm. */
export function finial(g:Forge,t:Theme,s:number){
  const {trim,width:w,shadow}=t
  if(t.king){
    const n=g.near?4:2
    // Each laurel leaf has a raised green midrib and a folded bright edge.
    for(let i=0;i<n;i++){
      const u=i/(n-1),z=.146*(u-.5),height=.126-.083*u
      const shape=(v:number)=>[.081+.047*v,.011+height*v,z-.024*v-.05*v*v]
      if(!g.near){
        const [x,y,d]=shape(1)
        g.beam([s*.08,0,z],[s*x,y,d],.034,trim,4,.002)
        continue
      }
      const rings=[0,.31,.641,1].map(v=>{
        const [x,y,d]=shape(v),r=.008+.026*sin(v*3.58)
        return [y,Math.max(.001,r*.613),Math.max(.002,r*1.23),d,s*x] as [number,number,number,number,number]
      })
      g.loft(rings,(_a,j)=>j===1?trim:j===2?t.plate:t.edge,7)
      const vein:V[]=rings.map(([y,r,,d,x])=>[x+s*r,y,d])
      path(g,vein,[.004,.007,.006,.001],enamel,4)
    }
  }else if(t.heavy&&!t.foe){
    for(let i=0;i<(g.near?3:1);i++){
      const z=g.near?.082*(i-1):0
      path(g,[[0,.079,z*.658],[s*.081,.061,z*.884],[s*.115*w,.022,z],[s*.126*w,-.061,z]],
        [.009,.021,.019,.014],trim,g.near?6:4)
    }
    if(!g.near)return
    g.basis([s*.119*w,-.057,.005],[0,0,-s],[0,1,0],[s,0,0],()=>{
      g.beam([0,0,-.013],[0,0,.013],.071,trim,8)
      g.beam([0,0,.009],[0,0,.016],.055,shadow,8)
      ray(g,(x,y)=>[x,y,.019],trim,0,0,.044,.012)
      ray(g,(x,y)=>[x,y,.019],trim,0,0,.044,.012,PI*.5)
    })
  }else if(t.rider){
    for(let i=0;i<(g.near?3:1);i++){
      const y=-.109+i*.046,r=(.134-.009*i)*w
      g.loft([[y,r,.148],[y+.013,r+.001,.148],[y+.066,r-.019,.115]],
        (_a,h)=>h===0?trim:i===1?saffron:shadow,g.near?11:5,false,
        ([x,y,z],a)=>[x,y-.052*sin(a)**4,z-.036*sin(a)**2])
    }
    if(g.near)for(const i of [-1,1])path(g,
      [[s*.019,.067,.037*i],[s*.077,.043,.051*i],[s*.114,-.014,.043*i],[s*.124,-.116,.038*i-.044]],
      [.009,.013,.009,.003],trim,5)
  }else if(t.veil){
    g.loft([[-.268,.109,.112],[-.244,.111,.117],[-.165,.098,.112],[-.091,.109,.12]],
      (a,h)=>grain(h===1?trim:t.cloth,a,h),g.near?14:6,false,
      ([x,y,z],a,h)=>[x,y-.031*cos(a)+.021*sin(5*a)+.011*h,z+.004*sin(6*a)])
  }
}

export function skirt(g:Forge,t:Theme,s:number){
  if(!g.near||!t.hero||t.foe)return
  if(t.heavy){
    // Split copper-edged panels can separate when stepping onto a rung.
    const flap:Map2=(u,v)=>{
      const x=(u-.5)*(.182+.028*v)
      return [x-s*.021,-.329+.392*v+.024*(u-.5)**2,.163-.061*(2*u-1)**2-.012*v]
    }
    patch(g,8,4,flap,(u,v)=>grain(tint(madder,.814+.179*v),u,v,.142))
    for(const c of [.046,.106])patch(g,8,1,(u,v)=>{
      const p=flap(u,c+.036*v);p[2]+=.003
      return p
    },t.trim)
    for(const i of [-1,1])ray(g,(x,y)=>[x-s*.021,y,.169],t.trim,.024*i,-.189,.064,.016,i*.439)
  }else if(t.ranger){
    const y=-.264
    g.loft([[y,.096,.104],[y+.032,.095,.103]],hide,10,false,([x,y,z],a)=>[x,y+.036*sin(a),z])
    g.box([s*.092,y+.025,.012],[.015,.058,.049],oldGold)
  }else if(t.veil){
    for(const r of [.024,.07])g.loft([[-.416+r,.118,.151],[-.404+r,.118,.151]],r<.05?t.dark:t.trim,15,
      false,([x,y,z],a)=>[x-.009*s,y-.024*sin(a*s)-.014*cos(3*a),z+.009*sin(a*6)])
  }
}
