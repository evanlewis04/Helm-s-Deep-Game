import {pikeHeads,warPaint} from './arsenal'
import {pick} from './dress'
import { Forge, color, tint, type C, type V } from './mesh'
import { type Theme, grain, oldGold, strap, hide, leather, bone, oak, ash, haft, iron } from './livery'
import { patch, path, plaque, ray, mark } from './trim'

const {abs,sin,cos,PI}=Math

// A bowed tower shield. The shallow notch over each shoulder leaves space
// to see and strike around the top. Both faces have a raised iron rim.
export function towerShield(g:Forge,t:Theme){
  const {shadow,plate,edge,trim,dark}=t
  const outline=g.far?[
    [0,-.509],[.283,-.367],[.334,.356],[.158,.415],[0,.37],[-.158,.415],[-.334,.356],[-.283,-.367]
  ]:[
    [0,-.539],[.22,-.459],[.307,-.34],[.332,.193],[.343,.319],[.267,.42],[.142,.315],[.056,.349],
    [0,.452],[-.065,.346],[-.15,.315],[-.268,.434],[-.343,.319],[-.323,.191],[-.295,-.347],[-.216,-.453]
  ]
  const shape=(i:number,r:number,d:number):V=>{
    const [xx,yy]=outline[i],x=xx*r,y=yy*r
    return [x,y,d+.165-r*(.084*abs(xx/.343)+.012*abs(yy/.539))]
  }
  const fixed=(x:number,y:number,d=0):V=>[x,y,d+.165-.084*abs(x/.343)-.012*abs(y/.539)]
  const shell=g.vertex(fixed(0,0),dark)
  const back=g.vertex(fixed(0,0,-.049),oak)
  let old:number[]=[]
  for(let i=0;i<=outline.length;i++){
    const q=i%outline.length
    const row=[g.vertex(shape(q,1,0),grain(t.dark,i,3,.317)),g.vertex(shape(q,1,-.049),grain(oak,i,1,.29))]
    if(!g.far){
      row.push(g.vertex(shape(q,.885,.006),grain(plate,i,1,.278)),
        g.vertex(shape(q,.911,.013),grain(edge,i,2,.211)),
        g.vertex(shape(q,1,.014),grain(shadow,i,6,.229)))
      if(g.near)row.push(g.vertex(shape(q,1,-.057),grain(shadow,i,8)),
        g.vertex(shape(q,.924,-.061),shadow))
    }
    if(i){
      g.face(shell,old[0],row[0]);g.face(back,row[1],old[1])
      if(!g.far){
        for(let k=2;k<row.length-1;k++){
          g.face(old[k],old[k+1],row[k+1]);g.face(old[k],row[k+1],row[k])
        }
        if(!g.near){
          g.face(old[4],old[1],row[1]);g.face(old[4],row[1],row[4])
        }
      }
    }
    old=row
  }
  if(g.far)return
  const f=(x:number,y:number)=>fixed(.282*x,.357*y-.017,.013)
  // Chalk is painted across salvaged planks, then interrupted by raised
  // iron strips and cuts that run into the paint as well as the wood.
  if(g.near){
    for(let k=-3;k<=3;k++){
      const a=abs(k/3)
      patch(g,3,9,(u,v)=>fixed((k+u-.5)*.076,-.429+.121*a+v*(.692-.116*a),.0028),
        (u,v)=>grain(tint(k%2===0?dark:shadow,.77+.38*u-.11*a),u+k,v*8,.35))
      patch(g,1,4,(u,v)=>fixed((k-.505+u*.022)*.076,-.427+.122*a+v*(.682-.12*a),.0047),strap)
    }
  }
  warPaint(g,(x,y,d=.012)=>fixed(x,y,d+.003),()=>mark(g,f,tint(bone,.785),true,g.near))
  // Top and foot are bound with two triangular splints and a ridge boss.
  g.beam(fixed(0,-.491,.011),fixed(0,-.251,.016),.017,plate,5,.013)
  g.beam(fixed(0,.217,.012),fixed(0,.399,.013),.013,plate,5,.022)
  if(!g.near)return
  for(let i=0;i<62;i++){
    const x=.236*sin(11.3*i),y=.294*cos(2.023*i)-.031
    const length=.003+.014*(1+cos(i*7.59)),height=.001+.003*(1+sin(6.47*i))
    patch(g,2,1,(u,v)=>fixed(x+length*u,y+height*v+.34*length*u,.018),
      i%3===0?color(0x524638):tint(dark,.87))
  }
  for(let j=-3;j<=3;j++){
    const x=.079*j
    const a=Math.abs(j/3)
    patch(g,1,5,(u,v)=>fixed(x+.073*(u-.5),-.479+.103*a+v*(.798-.119*a),-.055),
      (u,v)=>grain(tint(j%2===0?oak:haft,.78+.21*u),u,v,.163),true)
  }
  for(let i=0;i<outline.length;i++){
    const p=shape(i,.949,.015)
    g.ball(p,[.009,.009,.007],i%4===1?trim:plate,5,2)
  }
  for(const s of [-1,1]){
    // The spindle and arm braces lie on the wood side.
    patch(g,1,3,(u,v)=>fixed(s*.147+.044*(u-.5),-.293+.499*v,-.063),strap,true)
    for(const y of [-.292,.223]){
      const p=fixed(s*.149,y,-.067)
      g.ball(p,[.011,.011,.009],plate,5,3)
    }
    path(g,[fixed(s*.238,-.372,.013),fixed(s*.301,-.192,.009),fixed(s*.317,.096,.012),fixed(s*.314,.307,.012)],
      [.009,.018,.017,.011],plate,5)
    for(const y of [-.31,-.173,-.041,.087,.21]){
      g.ball(fixed(s*(.294+y*.045),y,.021),[.008,.008,.006],trim,4,3)
    }
    for(let j=0;j<3;j++){
      const y=-.202+.209*j+.017*s
      patch(g,5,2,(u,v)=>fixed(s*(.14+.178*u),y+.023*v+.055*u,.017),tint(plate,.71),s<0)
      for(const x of [.164,.281])g.ball(fixed(s*x,y+.011+.055*((x-.14)/.178),.021),[.008,.008,.006],tint(trim,.83),5,3)
    }
    // Splinters and clipped scratches break the painted surface.
    for(let i=0;i<5;i++){
      const x=s*(.164+.051*cos(i*9.8)),y=-.321+i*.144
      ray(g,(x,y)=>fixed(x,y,.019),tint(haft,.68),x,y,.079,.0067,.437)
      ray(g,(x,y)=>fixed(x,y,.021),tint(hide,.94),x+.004,y+.018,.048,.0028,.437)
    }
    g.beam([0,s*.103,0],[0,s*.151,.127],.02,iron,6)
  }
  g.beam([0,-.107,0],[0,.107,0],.021,strap,7)
  g.beam([0,-.019,.17],[0,-.019,.187],.052,shadow,8,.041)
  g.beam([0,-.019,.187],[0,-.019,.209],.034,plate,7,.012)
  g.basis([.114,-.272,.157],[.973,0,-.231],[0,1,0],[.231,0,.973],()=>{
    plaque(g,[[-.032,.021],[.019,-.046],[.03,-.043],[.018,.043]],.004,.017,shadow,.091,tint(trim,.81))
  })
}

// Split hooks on a long oak haft, and a narrow bronze-socketed ash lance.
// Both use local +Y, with a grip at the origin and a continuous thrust path.
export function polearm(g:Forge,t:Theme){
  const rider=t.rider
  const top=rider?2.38:2.02,butt=rider?-.74:-.91,socket=top-(rider?.388:.461)
  const wood=rider?ash:oak,steel=rider?t.edge:tint(iron,1.117)
  const edge=rider?tint(t.edge,1.241):tint(iron,1.469)
  if(g.far){
    g.loft([[butt,.021,.021],[socket,.023,.023],[socket+.082,.07,.04],[top,.006,.006]],
      (_a,h)=>h<2?wood:steel,3,false)
    return
  }
  const n=g.near?8:4
  g.loft([[butt,.024,.024],[.121,.023,.023],[socket,.02,.02]],(a,h)=>grain(wood,a,h,.317),n)
  if(g.near){
    g.beam([0,butt-.023,0],[0,butt+.082,0],.027,t.shadow,n,.029)
    g.beam([0,butt+.068,0],[0,butt+.087,0],.031,t.trim,n)
    for(const y of (rider?[0,.29]:[0,.477])){
      g.beam([0,y-.113,0],[0,y+.113,0],.025,leather,n)
      for(let j=-3;j<=3;j++){
        g.loft([[y+.031*j,.026,.026],[y+.031*j+.009,.026,.026]],hide,n,false,
          ([x,y,z],a)=>[x,y+.008*sin(a),z])
      }
    }
    g.beam([0,socket-.152,0],[0,socket+.109,0],.031,t.shadow,n,.038)
    for(const y of [-.146,-.116,-.02,.063])g.beam([0,socket+y,0],[0,socket+y+.019,0],.039,t.trim,n)
  }
  const forged=()=>{for(const s of [-1,1]){
    const start=rider?.029:.032
    const l=top-socket
    const curve=rider?
      [[0,.019,.02],[.067,.071,.02],[.164,.047,.015],[l,.001,.001]]:
      [[.037,.041,.019],[.086,.107,.023],[.126,.089,.022],[.159,.052,.015],[.301,.079,.012],[l,.008,.001]]
    for(let j=1;j<curve.length;j++){
      const a=curve[j-1],b=curve[j]
      const p:V=[0,socket+a[0],a[2]*s],q:V=[0,socket+b[0],b[2]*s]
      for(const side of [-1,1]){
        const trident=side<0&&!rider
        const slope=trident?-.043:0
        const u:V=[a[1]*side,socket+a[0]+slope*a[0]/l,0],v:V=[b[1]*side,socket+b[0]+slope*b[0]/l,0]
        if(s===side)g.quad(p,u,v,q,side===1?steel:t.plate)
        else g.quad(p,q,v,u,side===1?steel:t.plate)
      }
    }
    if(!rider){
      path(g,[[s*start,socket+.065,0],[s*.115,socket+.09,0],[s*.146,socket+.223,0],[s*.197,socket+.317,-.011]],
        [.026,.031,.017,.002],t.plate,g.near?5:3)
    }
    if(g.near){
      path(g,curve.map(a=>[a[1]*s,socket+a[0]-(s===-1&&!rider?.043*a[0]/l:0),0] as V),
        curve.map((_a,i)=>i===curve.length-1?.001:.006),edge,4)
    }
  }}
  if(rider)forged()
  else{g.dress(pick('paint',0),forged);pikeHeads(g,socket,top)}
  if(!g.near)return
  if(rider){
    // A pair of uneven strips bound under the ferrule. They hang aft when
    // the lance is couched, without needing a separate simulated cloth.
    const y=socket-.103
    for(const s of [-1,1]){
      const tip=s===1?.28:.392
      const pennon=(u:number,v:number):V=>[
        s*(.012+.072*u+.028*sin(6*u)),y+v*.119*(1-.8*u)-tip*u,-.021-.37*u-.047*sin(8*u+v)]
      patch(g,11,4,pennon,(u,v)=>v===0?t.trim:tint(t.cloth,1+.17*sin(8*u)))
      patch(g,8,2,(u,v)=>{
        const p=pennon(u,v)
        return [p[0]-.002,p[1],p[2]]
      },t.dark,true)
    }
    g.beam([0,.113,0],[0,.147,0],.048,t.trim,8,.058)
    g.beam([0,.147,0],[0,.21,0],.054,t.shadow,8,.034)
  }else{
    for(let i=0;i<3;i++){
      const a=i*2.09
      path(g,[[.032*cos(a),socket-.076,.032*sin(a)],[.063*cos(a),socket-.118,.06*sin(a)],
        [.049*cos(a),socket-.194,.076*sin(a)]],[.007,.011,.001],i===1?t.cloth:strap,4)
    }
  }
}

export function hook(g:Forge,t:Theme){
  const {trim,shadow,plate,edge}=t
  if(g.far){
    g.loft([[-.127,.033,.022],[.499,.042,.019],[.713,.101,.021,0,.073],[.773,.034,.012,0,.147]],
      (_a,h)=>h<2?strap:plate,3,false)
    return
  }
  g.beam([0,-.14,0],[0,.171,0],.022,leather,g.near?7:4)
  const blade=[[.107,-.036,.039],[.187,-.044,.052],[.353,-.047,.047],[.506,-.031,.053],
    [.621,-.011,.101],[.683,.043,.132],[.764,.117,.154],[.781,.164,.191]]
  for(const s of [-1,1]){
    const x=(i:number,w:number,d:number):V=>[blade[i][1]+w*(blade[i][2]-blade[i][1]),blade[i][0],s*d]
    for(let i=1;i<blade.length;i++){
      for(const j of [0,1]){
        const c=j===0?plate:tint(edge,1.386)
        const u=j===0?0:.764,v=j===0?.764:1,a=j===0?.014:.011,b=j===0?.011:0
        const p=x(i-1,u,a),q=x(i-1,v,b),r=x(i,v,b),z=x(i,u,a)
        if(s===1)g.quad(p,q,r,z,c)
        else g.quad(p,z,r,q,c)
      }
    }
    path(g,[[0,.127,0],[s*.074,.097,0],[s*.106,.046,0]],
      [.026,.018,.013],trim,g.near?6:3)
  }
  path(g,[[.139,.749,0],[.186,.775,0],[.218,.748,0],[.239,.638,0]],
    [.028,.034,.025,.001],tint(edge,1.151),g.near?6:3)
  if(!g.near)return
  path(g,blade.map(([y,x])=>[x,y,0]),.015,shadow,5)
  for(let i=-4;i<=3;i++)g.loft([[i*.029,.023,.023],[i*.029+.012,.023,.023]],hide,7,false)
  g.beam([0,-.173,0],[0,-.124,0],.031,shadow,7,.027)
  g.beam([0,.086,0],[0,.143,0],.045,trim,7,.028)
  for(let i=0;i<3;i++){
    const y=.167+i*.069
    g.beam([-.013,y,-.017],[-.013,y,.017],.009,oldGold,6)
  }
}
