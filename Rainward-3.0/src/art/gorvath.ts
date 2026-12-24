/** Gorvath Ironhide. He wears the gates he has broken: a crown cut from a
 * portcullis, a breastplate made from two door leaves and a cleaver forged
 * out of the great hinge, which still turns on its own pin. */
import {type Forge,type V,type C,color,tint,TAU,vadd,vsub,mul,unit,cross} from './mesh'
import {type Theme,grain,strap,leather,hide,bone,oak,HAIR,HORN,NAMED,LEATHER} from './livery'
import {patch,path,plaque} from './trim'
import {lock} from './fibre'

const {sin,cos,abs,max,min,PI,sign,pow,exp}=Math
const gate=color(0x4a4d51,.72),black=color(0x303337,.69),worn=color(0x8f8d88,.72),keen=color(0xc6c9c8,.74)
const rust=color(0x6f4733,.42),pit=color(0x14110f,.12),brass=color(0xa87c42,.62)
const wolf=color(0x807361,HAIR),ruffDark=color(0x453b31,HAIR),frost=color(0xaba08d,HAIR),grizzle=color(0x86807a,HAIR)
const horn=color(0x6a5238,HORN),pale=color(0xb79f74,HORN),ochre=color(0xb58a45),blood=color(0x7a2016)
const scar=color(0xa8947f,NAMED),welt=color(0x5b3a33,NAMED),gum=color(0x15110f,LEATHER)
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
const box=(v:number,p:number)=>sign(v)*pow(abs(v),p)
const steel=(c:C,a:number,j:number,v=1)=>grain(tint(c,v*(1+.13*sin(5*a+.7*j)+.09*cos(11*a-j))),a,j,.26)
type Shell=(u:number,v:number,d?:number)=>V

/** A square pyramid nail, the kind that studs a fortress door. */
export function stud(g:Forge,p:V,n:V,r=.011,c=worn){
  g.frame(p,n,()=>{
    const q:V[]=[[-r,-.003,-r],[r,-.003,-r],[r,-.003,r],[-r,-.003,r]],top:V=[0,r*.92,0]
    for(let i=0;i<4;i++)g.tri(q[(i+1)%4],q[i],top,tint(c,[.8,1,1.2,.92][i]))
  })
}
/** Studs on a shell take their direction from the shell itself. */
function nailAt(g:Forge,at:Shell,u:number,v:number,d=0,r=.011,c=worn){
  const p=at(u,v,d),q=at(u,v,d+.02)
  stud(g,p,unit(vsub(q,p)),r,c)
}
/** A forged hinge strap laid over a shell. It leaves the knuckle wide,
 * narrows along its length and opens again in a spear point. */
export function hinge(g:Forge,at:Shell,a:[number,number],b:[number,number],w:number,c:C,lift=.009,nails=3){
  const rows=g.near?18:5,cols=g.near?6:2
  const du=b[0]-a[0],dv=b[1]-a[1]
  // Width is measured in metres on the shell, not in its own coordinates.
  const o=at((a[0]+b[0])/2,(a[1]+b[1])/2),e=.01
  const pu=vsub(at((a[0]+b[0])/2+e,(a[1]+b[1])/2),o),pv=vsub(at((a[0]+b[0])/2,(a[1]+b[1])/2+e),o)
  const lu=Math.hypot(...pu)/e,lv=Math.hypot(...pv)/e
  const mx=du*lu,my=dv*lv,ml=Math.hypot(mx,my)||1
  const half=(s:number)=>w*(s<.76?1-.38*s/.76:s<.86?.62+.62*(s-.76)/.1:1.24*(1-(s-.86)/.14)+.02)
  const place=(x:number,s:number,d:number):V=>{
    const q=(2*x-1)*half(s)
    return at(a[0]+du*s-q*my/ml/lu,a[1]+dv*s+q*mx/ml/lv,d)
  }
  patch(g,cols,rows,(x,s)=>{
    const rim=x===0||x===1||s===1
    return place(x,s,rim?-.004:lift*(1-.25*abs(2*x-1)))
  },(x,s)=>{const q=abs(2*x-1);return steel(c,x*3+s*2,s*5,q>.9?.5:q>.5?1.6:1)},true)
  if(!g.near)return
  for(let i=0;i<nails;i++){
    const s=.1+.62*i/max(1,nails-1),p=place(.5,s,lift),q=place(.5,s,lift+.02)
    stud(g,p,unit(vsub(q,p)),min(.01,w*.42),i%3===1?rust:worn)
  }
}
/** Chain between points. The links alternate and hang in the last plane. */
export function chain(g:Forge,points:V[],r:number,c=black){
  let i=0
  for(let k=1;k<points.length;k++){
    const a=points[k-1],b=points[k],d=Math.hypot(...vsub(b,a)),m=max(1,Math.round(d/(r*1.62)))
    for(let j=0;j<m;j++,i++){
      const o=vadd(a,mul(vsub(b,a),(j+.5)/m))
      g.frame(o,vsub(b,a),()=>{
        const link:V[]=[]
        for(let q=0;q<=6;q++){const e=q*TAU/6;link.push(i%2?[r*.66*sin(e),r*1.16*cos(e),0]:[0,r*1.16*cos(e),r*.66*sin(e)])}
        path(g,link,r*.28,i%6?tint(c,1.15):rust,3)
      })
    }
  }
}
/** One tuft of guard hair: a narrow, ridged wisp with a dark root. */
function tuft(g:Forge,p:V,n:V,down:V,l:number,w:number,c:C,lift=1,brief=false){
  const side=unit(cross(n,down)),at=(h:number,k:number,x:number,e:number):V=>
    [0,1,2].map(i=>p[i]+n[i]*(l*h*lift+e)+down[i]*l*k+side[i]*x) as V
  let prev:number[]=[]
  // Most wisps lie under their neighbours, so they bend once instead of twice.
  for(const [h,k,r,tone] of brief?[[-.1,-.06,w*.8,.34],[.21,.46,w*.95,.94]]:[[-.1,-.06,w*.8,.34],[.17,.3,w,.78],[.23,.7,w*.6,1.06]]){
    const row=[-1,0,1].map(q=>g.vertex(at(h,k,r*q,q?0:r*.9),tint(c,tone*(q?.84:1.14))))
    if(prev.length)for(let j=0;j<2;j++){g.face(prev[j],row[j+1],prev[j+1]);g.face(prev[j],row[j],row[j+1])}
    prev=row
  }
  const tip=g.vertex(at(.15,1.1,0,0),tint(c,1.3))
  g.face(prev[0],tip,prev[1]);g.face(prev[1],tip,prev[2])
}
/** Fittings with authored facets skip the resampling meant for limbs. */
function crisp(g:Forge,fn:()=>void){
  const {plain,fine}=g
  g.plain=true;g.fine=false;fn();g.plain=plain;g.fine=fine
}
/** Fur over a shell. u runs round the body, v from hem to neck. */
function fleece(g:Forge,at:Shell,rows:number,count:number,l:number,w:number,dye:(u:number,v:number)=>C,u0=0,u1=1){
  for(let j=0;j<rows;j++)for(let i=0;i<count;i++){
    const f=i*7.13+j*3.77,u=u0+(u1-u0)*(i+.5+.42*sin(f)+.5*(j%2))/(count+.5),v=min(.985,(j+.3+.3*sin(f*2.3))/rows)
    const p=at(u,v),out=unit(vsub(at(u,v,.02),p)),fall=unit(vsub(at(u,max(0,v-.03)),at(u,v+.02)))
    const side=cross(out,fall),q=.34*sin(f*1.7)+.22*sin(u*40+v*9)
    const down=unit([fall[0]+side[0]*q,fall[1]+side[1]*q-.12,fall[2]+side[2]*q])
    tuft(g,p,out,down,l*(1+.3*sin(f*3.1)),w*(1+.3*cos(f*1.9)),tint(dye(u,v),.93+.24*sin(f*5.3)),1,j>0&&(i+j)%4>0)
  }
}

// The head. Works in the millimetre space of the skull sculpt.
/** Riveted iron replaces the right side of a jaw some other gate broke. */
export function jawPlate(g:Forge,skin:(a:number,y:number,d:number)=>V){
  g.joint=20
  const at:Shell=(u,v,d=0)=>{
    const a=-.16+1.92*u,low=-9+17*u+9*max(0,u-.5),top=27+7*u+5*sin(PI*u)+16*max(0,u-.72)
    return skin(a,lerp(low,top,v),4.2+1000*d)
  }
  const mm=(u:number,v:number,d=0)=>at(u,v,d*.001)
  const n=g.near?20:6,m=g.near?7:2
  patch(g,n,m,mm,(u,v)=>steel(gate,u*4,v*5,1.12+.2*v))
  if(!g.near)return
  // Rolled lip, buried back edge and two bolted cross straps.
  const rim=(v:number)=>{const p:V[]=[];for(let i=0;i<=20;i++)p.push(mm(i/20,v,.6));return p}
  path(g,rim(1),2.6,worn,6);path(g,rim(0),2.4,black,6)
  const front:V[]=[];for(let i=0;i<=6;i++)front.push(mm(0,i/6,.6));path(g,front,2.6,worn,6)
  for(const u of [.33,.7]){
    patch(g,4,7,(x,v)=>mm(u+(x-.5)*.1,v*1.04-.02,x===0||x===1?0:3.4),(x,v)=>steel(black,x*4,v*3,1.35))
    for(const v of [.22,.76])g.ball(mm(u,v,3.6),[3.6,3.6,3],worn,7,4)
  }
  for(const u of [.09,.2,.5,.86])g.ball(mm(u,.5+.24*sin(u*30),1),[3.1,3.1,2.6],rust,6,3)
}
/** Old wounds, grey whiskers and iron rings. Same space as the plate. */
export function oldFace(g:Forge,f:(x:number,y:number,d?:number)=>V){
  if(!g.near)return
  // One long cut from the hairline through the left brow to the lip.
  for(const [w,c,d] of [[6.4,welt,1.9],[2.7,scar,3.1]] as [number,C,number][])
    for(const [a,b] of [[208,163],[121,66]])patch(g,2,14,(u,v)=>{
      const y=lerp(a,b,v),x=-61+.115*(208-y)+4*sin(y*.09)
      return f(x+(u-.5)*w*(.45+.55*sin(PI*min(1,v*1.02))),y,d+(u===.5?.8:0))
    },(u,v)=>tint(c,.9+.2*sin(v*17+u*4)),true)
  for(let i=0;i<5;i++){
    const y=196-i*15-(i>2?46:0),x=-61+.115*(208-y)+4*sin(y*.09)
    path(g,[f(x-7,y+1.4,2.2),f(x,y,4.2),f(x+7,y-1.4,2.2)],[.5,1.25,.5],scar,4)
  }
  // Shallow claw marks on the other cheek.
  for(let k=0;k<3;k++)patch(g,1,9,(u,v)=>f(48+k*9+15*v+u*2.3*sin(PI*v),108-34*v-3*k,2.5),tint(scar,.82),true)
}

/** The crown: portcullis bars, one snapped and one bent by the ram. */
export function gateCrown(g:Forge,t:Theme){
  g.joint=2
  const n=g.near?24:9
  const lift=(a:number)=>.006*cos(a)-.036*max(0,-cos(a))
  const at=(a:number,y:number,d=0):V=>{
    const flare=.1*max(0,y-.2)
    return [(.112+flare+d)*sin(a),y+lift(a),(.142+flare+d)*cos(a)-.006-.05*max(0,y-.2)]
  }
  // Boiled leather cap below, so the open crown never shows a hollow skull.
  g.loft([[.165,.106,.135,-.006],[.205,.109,.137,-.007],[.246,.096,.119,-.012],[.277,.068,.083,-.022],[.291,.022,.03,-.03]],
    (a,j)=>steel(j===0?strap:tint(leather,.8),a,j,.95),n,'top',([x,y,z],a,j)=>[x,y+lift(a)*(1-j/5),z])
  const ring=(y:number,h:number,d:number,c:C)=>{
    const rows=g.near?[[0,-.004],[.004,.006],[h*.5,.0085],[h-.004,.006],[h,-.004]]:[[0,0],[h*.5,.009],[h,0]]
    patch(g,g.near?48:10,rows.length-1,(u,v)=>{
      const [k,e]=rows[Math.round(v*(rows.length-1))]
      return at(-PI+u*TAU,y+k,d+e)
    },(u,v)=>steel(c,u*7,v*4,v===0||v===1?.62:1.14))
  }
  ring(.171,.04,.006,black)
  if(!g.far)ring(.262,.024,.004,gate)
  // Bars run through both rings. Points hang over the brow as well.
  const bars:[number,number,number,number][]=[[0,.124,.386,0],[.52,.148,.362,0],[-.52,.15,.287,1],[1.04,.156,.378,0],[-1.04,.154,.369,0],
    [1.6,.16,.352,0],[-1.62,.16,.372,2],[2.3,.17,.338,0],[-2.3,.17,.35,0],[PI,.17,.33,0]]
  for(const [a,low,high,broken] of bars){
    if(g.lod===1&&abs(a)>2)continue
    const w=g.near?.0135:.015,depth=.0075,s=sin(a),c=cos(a),top=broken===1?high:high-.045
    const swing=(y:number)=>broken===2?.055*max(0,y-.28)*12*max(0,y-.27):0
    const row=(y:number,k:number,e:number):V[]=>{
      const p=at(a,y,.017),x=swing(y)
      p[0]+=s*x*3;p[2]+=c*x*3
      return [[p[0]+c*w*k+s*depth*e,p[1],p[2]-s*w*k+c*depth*e],[p[0]+s*depth*1.5*e,p[1],p[2]+c*depth*1.5*e],[p[0]-c*w*k+s*depth*e,p[1],p[2]+s*w*k+c*depth*e],
        [p[0]-c*w*k-s*depth*e,p[1],p[2]+s*w*k-c*depth*e],[p[0]+c*w*k-s*depth*e,p[1],p[2]-s*w*k-c*depth*e]]
    }
    const parts=[row(low,.06,.2),row(low+.022,1,1),row(.23,1,1),row(top,1,1)]
    if(broken===1)parts.push(row(high+.012,.5,.6))
    else parts.push(row(top+.004,1.5,1),row(high,.05,.15))
    for(let j=1;j<parts.length;j++)for(let i=0;i<5;i++){
      const k=(i+1)%5,h=j===parts.length-1||j===1
      g.quad(parts[j-1][i],parts[j-1][k],parts[j][k],parts[j][i],steel(h?gate:i<2?gate:black,a+i,j,h?j===1?.95:1.5:1.2-.12*i))
    }
    if(g.near)for(const y of [.191,.274])if(y<high)stud(g,at(a,y,.0265),[s,.1,c],.0085,y<.2?brass:worn)
  }
  // Iron grey hair, thinning, still worn long.
  const count=g.near?38:7
  for(let i=0;i<count;i++){
    const k=sin(i*5.7),e=cos(i*3.3),q=(i+.5+.7*k)/count,a=1.2+q*(TAU-2.4),o=1+.045*e,x=sin(a)*o,z=cos(a)*o
    const pts:V[]=[[x*.1,.196,z*.13-.006],[x*(.119+.006*e),.13,z*.143-.03],[x*(.13+.014*k),.045,z*.155-.05],
      [x*(.139+.016*e),-.045,z*.183-.07],[x*(.15+.02*k),-.12+.02*e,z*.21-.083],[x*(.152+.028*k),-.2+.05*e,z*.235-.09]]
    if(g.near)lock(g,pts,[.008,.016,.0175,.015,.011,.0006].map(w=>w*(.82+.36*abs(k))),tint(i%5===2?ruffDark:t.hair,.82+.42*sin(i*2.63)),.5,4)
    else path(g,[pts[0],pts[2],pts[5]],[.03,.036,.002],t.hair,4)
  }
  if(!g.near)return
  // Chin locks, plaited on the living side and bound with gate rivets.
  g.joint=20
  for(let k=0;k<3;k++){
    const x=-.018-.021*k,z=.172-.012*k,l=.13-.018*k
    for(let s=0;s<3;s++){
      const pts:V[]=[],r:number[]=[]
      for(let i=0;i<=12;i++){
        const q=i/12,a=TAU*(s/3+i/7)
        pts.push([x-.012*q+.0062*sin(a),.012-l*q,z+.03*sin(PI*q*.7)+.0062*cos(a)]);r.push(.0072*(1-.45*q))
      }
      path(g,pts,r,tint(grizzle,.82+.18*s),4)
    }
    g.beam([x-.0095,.012-l*.82,z+.028],[x-.0112,.012-l*.98,z+.026],.0125,k===1?brass:worn,8,.0105)
    lock(g,[[x-.012,.012-l,z+.026],[x-.014,-.012-l,z+.024],[x-.013,-.034-l,z+.018]],[.007,.0085,.0004],grizzle,.7,5)
  }
  for(const s of [-1,1])for(let i=0;i<9;i++){
    // Mutton chops: coarse, uneven and white at the tips.
    if(s>0&&i>3)continue
    const q=i/8,k=sin(i*4.4),y=.104-.062*q,x=.099-.024*q,z=-.012+.108*q,l=.052+.022*q+.012*k
    lock(g,[[s*x,y+.012,z-.004],[s*(x+.01),y-.4*l,z+.004],[s*(x+.006+.004*k),y-l,z+.008]],[.006,.0095,.0004],tint(i%3?grizzle:frost,.9+.2*k),.55,4,[0,0,1])
  }
}

// The body.
const ruff:Shell=(u,v,d=0)=>{
  // Whole pelt over both shoulders. It lies higher over the left arm, and
  // leaves room for the iron on the right.
  const a=.47+u*(TAU-.94),s=sin(a),c=cos(a),left=max(0,-s),right=max(0,s),back=max(0,-c),front=max(0,c)
  const e=pow(v,.85)
  const x=lerp(.315+.085*left-.01*right,.13,e)+d,z=lerp(.225+.065*back,.125,e)+d
  const hem=.455-.13*back*back-.05*front+.03*left+.035*right
  return [x*box(s,.9),lerp(hem,.6,e)+(.105*left+.075*right)*sin(PI*min(1,e*1.05))+d*.6,z*c-.022-.02*back*(1-e)]
}
const breast:Shell=(u,v,d=0)=>{
  // Two leaves of a gate, beaten to a chest and still parted at the seam.
  const a=(u-.5)*2.9,c=cos(a),s=sin(a),seam=exp(-((a/.035)**2)),f=max(0,c)
  const w=lerp(.245,.3,min(1,v*1.25)),z=.196+.05*sin(PI*min(1,.12+v*.8))
  return [(w+d)*box(s,.82),.168+.31*v-.022*f*(1-v)-.016*(1-abs(s))*(v>.9?1:0),(z+d)*box(f,.62)*1+.022*f*f-.012*seam]
}
export const gateChest=(g:Forge,t:Theme)=>crisp(g,()=>chest(g,t))
function chest(g:Forge,t:Theme){
  const n=g.near?26:8
  g.joint=0
  g.loft([[-.17,.245,.178],[-.06,.243,.18],[.15,.21,.155]],(a,h)=>grain(t.dark,a,h,.3),n,false,
    ([x,y,z],a,h)=>[x,y-.03*sin(7*a)*(1-h*.4),z])
  g.joint=1
  g.loft([[-.01,.226,.178],[.2,.236,.182],[.42,.3,.2],[.52,.26,.17],[.58,.14,.12]],(a,h)=>grain(tint(strap,.9),a,h,.28),n)
  // Three plain lames bend at the waist below the leaves.
  const lames=g.near?3:1
  for(let i=0;i<lames;i++){
    const y=.142-.05*i,w=.252+.006*i,z=.203+.008*i,h=g.near?.07:.12
    g.loft([[y-.016,w-.012,z-.013],[y-.012,w,z],[y,w+.001,z+.001],[y+h,w-.016,z-.016]],
      (a,k)=>k===1?steel(worn,a,i,.9):steel(k===0?black:gate,a,k+i,k===0?.6:1.05),n,false,
      ([x,yy,q],a)=>[x,yy-.022*cos(a)+.012*abs(sin(a)),q+.014*max(0,cos(a))**6])
    if(g.near)for(const s of [-1,1])for(const a of [.42,.95])stud(g,[s*(w+.004)*sin(a),y+.016-.022*cos(a)+.012*sin(a),(z+.004)*cos(a)+.014*cos(a)**6],[s*sin(a),0,cos(a)],.0085,a<.5?worn:rust)
  }
  patch(g,g.near?44:9,g.near?9:2,(u,v)=>breast(u,v),(u,v)=>steel(gate,u*8,v*5,(g.near?1.05:.66)+.3*v-.5*exp(-(((u-.5)*83)**2))))
  // Back plate: one plain board of iron under the pelt.
  g.loft([[.15,.246,.196],[.17,.25,.2],[.47,.29,.205],[.53,.25,.17]],(a,h)=>steel(h===0?worn:black,a,h,1.1),n,false,undefined,1.35,TAU-2.7)
  // Low, thick gorget. It stops short of the jaw.
  g.loft([[.468,.242,.218,.02],[.476,.246,.224,.022],[.52,.206,.19,.024],[.552,.168,.158,.022],[.562,.162,.152,.022]],
    (a,h)=>steel(h===0||h===4?worn:h===1?gate:black,a,h,1.12),n,false,([x,y,z],a,h)=>[x,y-.03*cos(a)*(1-h*.1)+.012*abs(sin(a)),z])
  g.loft([[-.006,.262,.206],[.004,.268,.213],[.058,.266,.21],[.068,.256,.202]],(a,h)=>grain(h===1||h===2?leather:strap,a,h,.24),n,false)
  mantlePelt(g)
  if(g.lod===1){
    hinge(g,breast,[.545,.71],[.93,.63],.045,worn,.026);hinge(g,breast,[.545,.27],[.92,.2],.045,worn,.026)
    path(g,[breast(.5,.02,.012),breast(.5,.5,.016),breast(.5,.97,.012)],.011,pit,4)
    path(g,[0,.25,.5,.75,1].map(u=>breast(u,.01,.004)),.012,worn,4)
    g.box([0,.03,.222],[.12,.1,.03],brass)
    chainBand(g)
    mask(g)
    warHornAtHip(g);g.joint=1
    return
  }
  // Edges, seam bars, hinge straps and the old rows of door nails.
  const edge=(f:(q:number)=>V,r:number,c:C,k=26)=>{const p:V[]=[];for(let i=0;i<=k;i++)p.push(f(i/k));path(g,p,r,c,5)}
  edge(q=>breast(q,0,.001),.0075,worn,40)
  for(const s of [-1,1])edge(q=>breast(.5+s*.012,q,.002),.0048,tint(worn,.85),12)
  hinge(g,breast,[.545,.71],[.93,.63],.036,tint(black,.9),.0125);hinge(g,breast,[.545,.27],[.92,.2],.036,tint(black,.9),.0125)
  hinge(g,breast,[.455,.71],[.07,.63],.036,tint(black,.9),.0125);hinge(g,breast,[.455,.27],[.08,.2],.036,tint(black,.9),.0125)
  for(const u of [.545,.455])for(const v of [.27,.71]){
    const p=breast(u,v,.012);g.beam([p[0],p[1]-.036,p[2]],[p[0],p[1]+.036,p[2]],.0145,worn,8)
  }
  for(const u of [.18,.3,.41,.59,.7,.82])for(const v of [.1,.475,.88])nailAt(g,breast,u,v,.001,.0095,(u*50+v*9)%3<1?rust:worn)
  // The knocker that hung on the first gate he broke.
  g.basis(breast(.625,.5,.026),[.93,0,-.37],[0,1,0],[.37,0,.93],()=>{
    g.loft([[0,.03,.03],[.008,.03,.03],[.015,.012,.012]],brass,12,true,([x,y,z])=>[x,z,y])
    const loop:V[]=[];for(let i=0;i<=16;i++){const a=i*TAU/16;loop.push([.034*sin(a),-.034+.036*cos(a),.018])}
    path(g,loop,.0062,brass,7)
  })
  // Broken strokes: the ram missed him once.
  for(const [u,v,l,k] of [[.72,.43,.2,.05],[.36,.46,.17,-.05],[.3,.86,-.16,.03]])
    for(const q of [0,1])patch(g,1,5,(x,s)=>breast(u+k*s+(x-.5)*.008*(1-s)+q*.007,v+l*s,.0016+.0004*q),q?pit:keen,l<0)
  lockBuckle(g)
  trophies(g)
}
function chainBand(g:Forge){
  path(g,[[.235,.44,.2],[.1,.29,.272],[-.05,.18,.272],[-.215,.09,.19]],.016,black,4)
}
/** The belt closes with the lock plate of a city gate. */
function lockBuckle(g:Forge){
  const o:[number,number][]=[[-.05,-.03],[-.03,-.066],[.03,-.066],[.05,-.03],[.056,.05],[.03,.068],[-.03,.068],[-.056,.05]]
  g.basis([0,.032,.206],[1,0,0],[0,1,0],[0,0,1],()=>{
    plaque(g,o,.024,.03,brass,.11,tint(brass,1.3))
    g.loft([[.031,.0145,.0145],[.0315,.0135,.0135]],pit,12,true,([x,y,z])=>[x,z+.012,y])
    g.tri([-.006,.008,.0325],[.006,.008,.0325],[0,-.034,.0325],pit);g.tri([-.011,-.034,.0325],[.011,-.034,.0325],[0,.006,.0325],pit)
    const rim:V[]=[];for(let i=0;i<=12;i++){const a=i*TAU/12;rim.push([.0175*sin(a),.012+.0175*cos(a),.032])}
    path(g,rim,.0032,worn,5)
    for(const [x,y] of o)g.ball([x*.76,y*.8,.032],[.006,.006,.0045],worn,6,3)
  })
  for(const s of [-1,1])for(const a of [.52,.82,1.14])stud(g,[s*.272*sin(a),.032,.215*cos(a)],[s*sin(a),0,cos(a)],.0105,brass)
}
/** Slung chain, and the keys of the towns that opened too late. */
function trophies(g:Forge){
  const hang=(k:number):V=>{
    const u=.8-.62*k,p=breast(u,.93-.85*k-.12*sin(PI*k),.03)
    return p
  }
  chain(g,Array.from({length:11},(_,i)=>hang(i/10)),.0185)
  g.joint=0
  for(let i=0;i<5;i++){
    const a=.98+.13*i,l=.15+.045*((i*2)%3)-.01*i,x=.278*sin(a),z=.226*cos(a)
    g.basis([x,.0,z],[cos(a),0,-sin(a)],[0,1,0],[sin(a),0,cos(a)],()=>{
      const c=i%2?brass:i===2?rust:worn,k=(i-2)*.035
      const bow:V[]=[];for(let q=0;q<=10;q++){const e=q*TAU/10;bow.push([k+.021*sin(e),-.022+.023*cos(e),.012+.004*i])}
      path(g,bow,.0052,c,6)
      path(g,[[k,-.042,.012+.004*i],[k*1.15,-l,.016+.004*i]],.0055,c,7,true)
      g.beam([k*1.03,-.052,.0125+.004*i],[k*1.04,-.06,.0127+.004*i],.0095,c,8)
      for(let q=0;q<2;q++)g.box([k*1.13+.014,-l+.012+.02*q,.0155+.004*i],[.025,.0095,.008],c)
    })
  }
  chain(g,[[.2,.005,.176],[.232,-.022,.155],[.262,-.012,.108],[.272,.004,.068]],.011,worn)
  warHornAtHip(g)
  g.joint=1
}
const coat=(u:number,v:number):C=>{
  // Dark saddle down the spine, buff flanks and frost where it is oldest.
  const spine=exp(-(((u-.5)/.09)**2)),c=.5+.5*sin(u*31+v*4)
  const base=spine>.45?ruffDark:c>.8?frost:wolf
  return tint(base,.86+.2*c)
}
function mantlePelt(g:Forge){
  g.joint=1
  const n=g.near?56:12,m=g.near?7:3
  patch(g,n,m,(u,v)=>{
    const lump=g.near?.007*sin(u*61+v*9)+.005*sin(u*37-v*17):.02
    return ruff(u,v,lump)
  },(u,v)=>g.near?grain(tint(coat(u,v),.42),u*9,v*5,.4):tint(abs(u-.5)<.1?ruffDark:wolf,.55+.45*v))
  // Close the hem, or the lining shows daylight against the arm.
  for(const f of [false,true])patch(g,n,1,(u,v)=>v?ruff(u,0,.004):ruff(u,.12,-.04),tint(ruffDark,.5),f)
  if(!g.near){
    // A ragged skirt of coarse wisps keeps the outline soft at bowshot.
    for(let i=0;i<42;i++){
      const u=(i+.5)/42,v=[.1,.5,.28][i%3],p=ruff(u,v),q=ruff(u,v,.03)
      tuft(g,p,unit(vsub(q,p)),unit(vsub(ruff(u,v-.1),p)),.13+.03*sin(i*3),.021,tint(i%5===2?frost:abs(u-.5)<.1?ruffDark:wolf,1+.15*sin(i*2.1)))
    }
    return
  }
  fleece(g,ruff,11,104,.09,.0068,coat)
  fleece(g,(u,v,d)=>ruff(u,v*.16,d),2,90,.125,.0076,(u,v)=>tint(coat(u,v),.86))
  mask(g)
}
/** The great wolf's own head, laid flat on the left breast. */
function mask(g:Forge){
  g.basis([-.176,.4,.258],unit([.94,.2,.3]),unit(cross(unit([-.3,.24,.92]),unit([.94,.2,.3]))),unit([-.3,.24,.92]),()=>{
    if(!g.near){
      g.loft([[-.17,.022,.02,.004],[-.07,.04,.04,.008],[.035,.088,.06,0],[.16,.05,.03,-.02]],(a,j)=>tint(j<2?ruffDark:wolf,.75+.12*j),6)
      for(const s of [-1,1])for(const f of [0,1]){const p:V=[s*.03,.07,.045],q:V=[s*.095,.07,.03],e:V=[s*.075,.155,.05];if((s>0)===(f===0))g.tri(p,q,e,wolf);else g.tri(q,p,e,ruffDark)}
      return
    }
    const skin=(a:number,j:number)=>grain(tint(j<3?ruffDark:wolf,.62+.07*j-.2*max(0,cos(a))),a,j,.4)
    g.loft([[-.172,.012,.012,.0],[-.166,.026,.024,.004],[-.135,.033,.03,.006],[-.09,.037,.037,.008],[-.05,.048,.045,.008],[-.012,.071,.056,.004],[.035,.084,.055,0],[.085,.078,.045,-.004],[.14,.055,.028,-.012],[.168,.02,.008,-.026]],
      skin,16,true,([x,y,z],a,j)=>[x,y,z+(j===4||j===5?-.008*max(0,cos(a))**8:0)])
    // Nose, dead eyes stopped with iron and the upper row of teeth.
    g.ball([0,-.167,.022],[.0175,.011,.013],gum,10,6)
    for(const s of [-1,1]){
      g.ball([s*.0095,-.175,.026],[.0045,.004,.004],pit,5,3)
      g.ball([s*.038,-.016,.045],[.0115,.0085,.007],gum,9,5)
      stud(g,[s*.038,-.016,.051],[s*.3,0,1],.006,worn)
      path(g,[[s*.02,-.03,.052],[s*.036,-.003,.055],[s*.057,-.004,.043]],[.004,.0075,.002],tint(wolf,.95),5)
      for(let i=0;i<6;i++){
        const y=-.16+.018*i,x=s*(.024+.0022*i),l=i===1?.03:.013
        path(g,[[x,y,.0],[x*1.12,y-.002,-.008],[x*1.1,y-.004,-.008-l]],[.0045,.004,.0005],bone,5)
      }
      // Ears folded back into the ruff.
      g.basis([s*.06,.075,.03],[s,0,0],[0,.9,.43],[0,-.43,.9],()=>{
        for(const f of [0,1])patch(g,4,5,(u,v)=>{const w=.031*(1-v**1.6)+.001;return [(2*u-1)*w+.02*v,.085*v,.013*(1-(2*u-1)**2)*(1-v*.5)-f*.005]},
          (u,v)=>tint(f?ruffDark:wolf,.7+.4*v),(s<0)!==(f===1))
      })
    }
    for(let i=0;i<230;i++){
      const y=-.1+.25*((i*.618)%1),a=(((i*.367)%1)-.5)*3,w=y<-.05?.037:lerp(.05,.082,min(1,(y+.05)/.09)),h=y<-.05?.036:.053
      if(abs(abs(w*sin(a))-.038)<.017&&abs(y+.016)<.02)continue
      const p:V=[w*sin(a),y,h*cos(a)+.004]
      tuft(g,p,unit([sin(a),0,cos(a)]),unit([sin(a)*.6,1,.1]),y<-.05?.022:.042,.0042,tint(i%5===0?frost:abs(a)<.35?ruffDark:wolf,.95+.2*sin(i*2.1)),.55)
    }
  })
  if(!g.near)return
  // Two turns of chain close the pelt over the gorget.
  chain(g,[ruff(.985,.42,.012),[-.09,.492,.262],[0,.466,.279],[.09,.488,.262],ruff(.012,.42,.012)],.0135,tint(brass,.82))
}

/** Right arm: a slab of the gate. Left arm: fur over plain lames. */
export const gateArm=(g:Forge,t:Theme,j:number)=>crisp(g,()=>armour(g,t,j))
function armour(g:Forge,t:Theme,j:number){
  const s=j?-1:1,n=g.near?22:6
  g.joint=3+3*j
  const flesh=(a:number,h:number)=>grain(tint(t.skin,.86+.13*cos(3*a+h)),a,h,.13)
  g.loft([[-.345,.078,.08],[-.25,.098,.105],[-.15,.115,.12],[-.05,.115,.12],[.045,.09,.095]],flesh,n)
  if(g.near){
    g.loft([[-.275,.1,.104],[-.266,.106,.111],[-.243,.106,.111],[-.234,.101,.105]],(a,h)=>grain(h===1||h===2?leather:strap,a,h,.2),n,false)
    // Tally of scars. He stopped counting on the other arm.
    for(let i=0;i<5;i++)patch(g,3,1,(u,v)=>{const a=s*(1.05+.5*u),r=.1165;return [r*sin(a),-.2+.017*i+.006*u+.0045*v*sin(PI*u),(r+.005)*cos(a)+.001]},tint(scar,.85),s<0)
  }
  const slab:Shell=(u,v,d=0)=>{
    // Squared like a door, folded once over the point of the shoulder.
    const a=u*TAU,sx=sin(a),cz=cos(a),out=max(0,s*sx),r=v<.55?1:1-.8*pow((v-.55)/.45,1.7)
    const q=j?.93:1
    return [((.158+.012*v)*q*r+d)*box(sx,.72)+s*.012,-.07+.2*v-.085*out*(1-v)+.012*cos(2*a),((.176+.006*v)*q*r+d)*box(cz,.72)]
  }
  const lames=g.near?j?2:3:1
  for(let k=0;k<lames;k++){
    const y=-.185+.062*k,r=(j?.129:.138)+.008*k
    g.loft(g.near?[[y-.004,r-.007,r+.004],[y,r,r+.012],[y+.014,r+.001,r+.013],[y+.085,r-.012,r+.002]]:[[y,r,r+.012],[y+.13,r-.01,r]],
      (a,h)=>g.near&&h===1?steel(worn,a,k,.95):steel(h===0?black:gate,a,h+k,h===0?.7:1.1),n,false,([x,yy,z],a)=>{
        const sx=x/r,cz=z/(r+.012)
        return [r*box(sx,.78)+s*.008,yy-.062*max(0,s*sin(a))+.012*cos(2*a),(r+.012)*box(cz,.78)]
      })
    if(g.near)for(const q of [.9,1.57,2.24]){
      const a=s>0?q:TAU-q
      stud(g,[r*box(sin(a),.78)+s*.01,y+.028-.062*max(0,s*sin(a))+.012*cos(2*a),(r+.0135)*box(cos(a),.78)],[sin(a),.1,cos(a)],.009,k%2?rust:worn)
    }
  }
  patch(g,g.near?40:9,g.near?9:3,(u,v)=>slab(u,v),(u,v)=>steel(j?black:gate,u*7,v*5,v<.12?1.3:1.08))
  if(g.near){
    const hem:V[]=[];for(let i=0;i<=40;i++)hem.push(slab(i/40,0,.001));path(g,hem,.0085,worn,6)
  }
  if(!j){
    hinge(g,slab,[.25,.04],[.25,.9],.036,black,.012,3)
    hinge(g,slab,[.1,.05],[.13,.8],.024,black,.01,2);hinge(g,slab,[.4,.05],[.37,.8],.024,black,.01,2)
    if(g.near)for(const u of [.045,.175,.325,.455])for(const v of [.16,.46])nailAt(g,slab,u,v,.001,.0115,u<.1?rust:worn)
    // The shoulder ends in a low turned-up flange that throws a blade outward.
    const wall:Shell=(u,v,d=0)=>{
      const a=.12+u*2.9,k=pow(max(0,sin(PI*u)),.55),r=.118+.038*v*k+d
      return [r*sin(a)*1.05,.058+(.03*k+.002*sin(u*17))*v,r*1.28*cos(a)]
    }
    if(!g.far){
      patch(g,g.near?18:5,g.near?4:1,(u,v)=>wall(u,v,.006),(u,v)=>steel(gate,u*4,v*3,1.05+.25*v))
      patch(g,g.near?18:5,g.near?4:1,(u,v)=>wall(u,v,-.006),(u,v)=>steel(black,u*4,v*3,.8),true)
      patch(g,g.near?18:5,1,(u,v)=>wall(u,1,.006-.012*v),worn)
      if(g.near)for(const u of [.2,.5,.8])nailAt(g,wall,u,.55,.007,.0105,worn)
    }
  }else{
    const cap:Shell=(u,v,d=0)=>{const a=u*TAU,k=cos(v*PI*.5);return [(.17*k+d)*sin(a)-.014,-.03+.165*sin(v*PI*.5)-.06*max(0,-sin(a))*(1-v)+d*.5,(.185*k+d)*cos(a)]}
    patch(g,g.near?30:8,g.near?5:2,(u,v)=>cap(u,min(.98,v),.004),(u,v)=>g.near?grain(tint(wolf,.4),u*7,v*4,.4):tint(wolf,.5+.4*v))
    if(g.near)fleece(g,cap,7,54,.09,.0069,(u,v)=>tint(coat(.2+.3*u,v),.98))
    else for(let i=0;i<14;i++){const u=i/14,p=cap(u,.05+.3*(i%2));tuft(g,p,unit([p[0],.02,p[2]]),[0,-1,0],.12,.023,tint(i%4===1?frost:wolf,.95))}
  }
  g.joint++
  g.loft([[-.33,.058,.06],[-.2,.078,.084],[-.07,.083,.088],[.02,.078,.082]],strap,n)
  const arm:Shell=(u,v,d=0)=>{
    const a=s*PI/2+(u-.5)*4.1,r=.059+.035*v+d
    return [r*sin(a),-.292+.245*v+.03*max(0,s*sin(a))*(v>.5?1:-.2),(r+.006)*cos(a)]
  }
  patch(g,g.near?22:6,g.near?6:1,(u,v)=>arm(u,v,.004),(u,v)=>steel(gate,u*5,v*4,1.08))
  if(!g.near)return
  for(const v of [0,1]){const p:V[]=[];for(let i=0;i<=22;i++)p.push(arm(i/22,v,.005));path(g,p,.0062,worn,6)}
  // Cut portcullis bars, riveted lengthways. They have stopped swords.
  for(const u of [.26,.5,.74])hinge(g,arm,[u,.03],[u,.99],.0165,black,.012,3)
  for(const u of [.14,.38,.62,.86])nailAt(g,arm,u,.8,.005,.0085,rust)
  for(const y of [-.25,-.12]){const r=.058+.033*((y+.292)/.245);g.loft([[y,r,r+.005],[y+.022,r+.002,r+.007]],hide,14,false)}
  g.ball([s*.018,-.004,-.014],[.084,.086,.09],(a,h)=>steel(black,a,h,1.2),14,8)
  stud(g,[s*.1,.004,-.018],[s,0,-.2],.016,worn)
}

/** Tassets, split tabard and door iron over the shared siege boots. */
export function gateLeg(g:Forge,t:Theme,j:number){
  const s=j?-1:1
  g.joint=9+j*3
  const plate:Shell=(u,v,d=0)=>{
    const a=s*(.34+1.75*u),r=.158+.004*v+d
    return [r*box(sin(a),.8)-s*.004,lerp(-.285-.02*sin(PI*u),.035,v),(r+.012)*box(cos(a),.8)]
  }
  patch(g,g.near?14:5,g.near?6:1,(u,v)=>plate(u,v),(u,v)=>steel(gate,u*4,v*4,1.05),s<0)
  // Half a banner hangs over each thigh, so a stride parts it at the seam.
  const flag=(u:number,v:number,d=0):V=>{
    const x=-s*.118+s*.112*u,tear=.05*abs(sin(u*9+j*2))+.035*(1-u)+.03*sin(u*23)
    return [x,.05-(.46-tear)*v,.17+.012*sin(u*7+j)*v-.02*(1-v)+.02*v+d]
  }
  const dye=(u:number,v:number):C=>grain(tint(blood,(1.02-.5*v**3)*(.9+.14*sin(u*13+j))),u*6,v*4,.18)
  patch(g,g.near?8:2,g.near?12:2,flag,dye,s>0)
  patch(g,g.near?8:2,g.near?12:2,(u,v)=>flag(u,v,-.004),tint(blood,.4),s<0)
  if(!g.near){return}
  patch(g,1,12,(u,v)=>flag(.88+.085*u,v,.003),(_u,v)=>tint(ochre,.95-.4*v),s>0)
  for(let i=0;i<3;i++)patch(g,5,1,(u,v)=>flag(.05+.72*u,.3+.17*i+.028*v-.04*u,.003),tint(ochre,.86-.13*i),s>0)
  const hem:V[]=[];for(let i=0;i<=14;i++)hem.push(plate(i/14,0,.001));path(g,hem,.0068,worn,6)
  for(const u of [0,1]){const p:V[]=[];for(let i=0;i<=6;i++)p.push(plate(u,i/6,.001));path(g,p,.0055,black,5)}
  hinge(g,plate,[.02,.62],[.95,.6],.024,black,.01,3)
  for(const u of [.14,.5,.84])for(const v of [.16,.86])nailAt(g,plate,u,v,.001,.0105,u>.7?rust:worn)
  g.joint++
  g.ball([0,-.002,.004],[.09,.1,.094],strap,12,7)
  const shin:Shell=(u,v,d=0)=>{const a=(u-.5)*2.4,r=.092+.016*v+d;return [r*1.12*sin(a),-.36+.25*v,(r+.022)*cos(a)]}
  hinge(g,shin,[.5,.98],[.5,-.02],.026,black,.012,3)
  for(const u of [.2,.8])for(const v of [.25,.75])nailAt(g,shin,u,v,.004,.0095,worn)
}

/** A tube with its own twist-free frame, open at the wide end. */
function tube(g:Forge,pts:V[],r:(q:number,a:number)=>number,n:number,rows:number,dye:(q:number,a:number)=>C,inside=false){
  const at=(q:number):V=>{
    const x=q*(pts.length-1),i=min(pts.length-2,Math.floor(x)),u=x-i
    const a=pts[max(0,i-1)],b=pts[i],c=pts[i+1],d=pts[min(pts.length-1,i+2)]
    return [0,1,2].map(k=>.5*(2*b[k]+(c[k]-a[k])*u+(2*a[k]-5*b[k]+4*c[k]-d[k])*u*u+(3*b[k]-a[k]-3*c[k]+d[k])*u*u*u)) as V
  }
  let prev:number[]=[]
  for(let i=0;i<=rows;i++){
    const q=i/rows,p=at(q),d=unit(vsub(at(min(1,q+.01)),at(max(0,q-.01)))),x:V=[1,0,0],z=unit(cross(x,d)),row:number[]=[]
    const xx=cross(d,z)
    for(let k=0;k<n;k++){
      const a=k*TAU/n,w=r(q,a)
      row.push(g.vertex(vadd(p,vadd(mul(xx,w*sin(a)),mul(z,w*cos(a)))),dye(q,a)))
    }
    if(i)for(let k=0;k<n;k++){
      const l=(k+1)%n
      if(inside){g.face(prev[k],row[l],prev[l]);g.face(prev[k],row[k],row[l])}
      else{g.face(prev[k],prev[l],row[l]);g.face(prev[k],row[l],row[k])}
    }
    prev=row
  }
  return at
}
/** War horn, 45 cm round the curve. The mouthpiece is the origin and the
 * bell opens along +Z. The same horn hangs at the hip and is blown. */
export function warHorn(g:Forge){crisp(g,()=>bugle(g))}
function bugle(g:Forge){
  const pts:V[]=[[0,0,0],[0,-.052,.043],[0,-.105,.102],[0,-.143,.178],[0,-.156,.262],[0,-.151,.345]]
  const wide=(q:number)=>.0125+.0525*pow(q,1.35)+.014*max(0,q-.86)/.14
  const n=g.near?16:6
  const at=tube(g,pts,(q,a)=>wide(q)*(1+(g.near?.03*sin(q*96)*(1-q)*(q>.12?1:0)+.02*sin(3*a+q*9):0)),n,g.near?26:5,
    (q,a)=>grain([lerp(.17,.62,q),lerp(.12,.5,q),lerp(.09,.33,q),HORN],a*.5+q*3,q*4,.3))
  if(!g.near){
    tube(g,pts,q=>wide(q)*.86,n,2,()=>tint(horn,.25),true)
    return
  }
  // Hollow bell with a real wall, and a brass lip to blow against.
  const mouth=pts.slice(3)
  tube(g,mouth,q=>q<.02?.0005:wide(.6+.4*q)*.88,n,7,q=>tint(horn,.62-.42*(1-q)),true)
  const ring=(q:number,w:number,c:C,k=1)=>{
    const p=at(q-w/2),e=at(q+w/2),d=vsub(e,p),l=Math.hypot(...d),r=wide(q)
    g.frame(p,d,()=>g.loft([[-.001,r*.94,r*.94],[0,r*1.07*k,r*1.07*k],[l*.5,r*1.13*k,r*1.13*k],[l,r*1.1*k,r*1.1*k],[l+.001,r*.96,r*.96]],(a,h)=>steel(c,a,h,1.1),20,false))
  }
  ring(.985,.05,brass);ring(.7,.045,black);ring(.42,.04,black);ring(.17,.035,brass)
  g.frame([0,0,0],[0,.052,-.043],()=>g.loft([[-.02,.013,.013],[.0,.0185,.0185],[.006,.0205,.0205],[.01,.016,.016],[.002,.006,.006]],brass,14))
  for(const q of [.42,.7]){
    const p=at(q),r=wide(q)*1.14
    for(let i=0;i<6;i++){const a=i*TAU/6+.3;stud(g,[p[0]+r*sin(a),p[1]+r*cos(a)*.8,p[2]+r*cos(a)*.5],[sin(a),.8*cos(a),.5*cos(a)],.0055,worn)}
    const e:V[]=[];for(let i=0;i<=10;i++){const a=i*TAU/10;e.push([.013*sin(a),p[1]+r+.012+.013*cos(a),p[2]+.02])}
    path(g,e,.003,worn,5)
  }
  // Six gates, six notches.
  for(let i=0;i<6;i++)for(const s of [-1,1]){
    const q=.51+.024*i,p=at(q),r=wide(q)*1.015
    path(g,[[s*r*.93,p[1]+r*.42,p[2]],[s*r*1.01,p[1],p[2]+.002],[s*r*.93,p[1]-r*.42,p[2]+.004]],[.0007,.0022,.0007],pale,4)
  }
}
function warHornAtHip(g:Forge){
  // Slung outside the tasset, bell forward, clear of the haft and the stride.
  // Joint 16 rides on the hips, so the horn can leave the belt for the hand.
  g.joint=16
  g.basis([-.298,.075,-.135],unit([.98,0,.12]),unit([.05,.97,-.24]),unit(cross(unit([.98,0,.12]),unit([.05,.97,-.24]))),()=>warHorn(g))
  g.joint=0
  path(g,[[-.268,.04,.06],[-.3,.02,.075],[-.318,-.03,.085]],[.011,.012,.01],strap,6)
  path(g,[[-.27,.04,-.09],[-.3,.045,-.1],[-.312,.03,-.1]],[.011,.012,.01],strap,6)
}

// The arms.
/** Forged from a castle's strap hinge. The three knuckles still sit round
 * their pin, only the pin is now a haft and the strap has an edge. */
export function gateCleaver(g:Forge){crisp(g,()=>cleaver(g))}
function cleaver(g:Forge){
  if(g.far){
    g.loft([[-.36,.03,.03],[.98,.03,.03]],oak,3,false)
    g.box([.18,.7,0],[.27,.62,.045],gate)
    return
  }
  // [height, back, edge]. The belly sweeps out and the point is clipped.
  const line:[number,number,number][]=[[.33,.035,.09],[.345,.03,.205],[.37,.03,.262],[.43,.03,.283],[.5,.03,.29],[.6,.03,.294],[.7,.03,.3],[.8,.03,.31],[.88,.03,.322],[.945,.03,.33],[1.0,.03,.312],[1.045,.04,.262],[1.075,.075,.19],[1.088,.115,.14]]
  const lookup=(y:number)=>{let i=1;while(i<line.length-1&&line[i][0]<y)i++;const a=line[i-1],b=line[i],u=min(1,max(0,(y-a[0])/(b[0]-a[0])));return [lerp(a[1],b[1],u),lerp(a[2],b[2],u)]}
  const rows=g.near?[...new Set([...line.map(l=>l[0]),...Array.from({length:30},(_,i)=>.375+.0195*i)])].sort((a,b)=>a-b):[.33,.37,.6,.88,.945,1.045,1.088]
  const nick=(y:number)=>g.near?.016*max(0,1-abs(y-.515)/.013)+.022*max(0,1-abs(y-.735)/.017)+.01*max(0,1-abs(y-.862)/.01)+.0025*sin(y*170):0
  const cuts=g.near?[0,.06,.36,.68,.8,.93,1]:[0,.7,1],thick=g.near?[.018,.021,.0195,.0185,.0165,.0065,0]:[.021,.018,0]
  const dyes:[C,number][]=g.near?[[black,1.1],[gate,.96],[gate,1.1],[black,1.35],[worn,1.02],[keen,1.08]]:[[gate,1.05],[worn,1.15]]
  const at=(y:number,i:number,s:number):V=>{
    const [a,b]=lookup(y),e=b-nick(y),end=y>1.03?max(.12,1-(y-1.03)/.062):1
    return [a+(e-a)*cuts[i],y,s*thick[i]*end]
  }
  const flat=g.near?4:0
  if(flat)for(const s of [-1,1])patch(g,flat,rows.length-1,(u,v)=>at(rows[Math.round(v*(rows.length-1))],Math.round(u*flat),s),(u,v)=>{
    const i=Math.round(u*flat),y=v*22
    return grain(tint(i>2?gate:black,[1.05,1.28,1.5,1.12,.95][i]*(1+.1*sin(y*1.7+i)+.07*sin(y*4.3-i*2+s))),u*3+s,y*.3,.2)
  },s<0)
  for(const s of [-1,1])for(let h=1;h<rows.length;h++)for(let i=flat;i<cuts.length-1;i++){
    const p=at(rows[h-1],i,s),q=at(rows[h-1],i+1,s),r=at(rows[h],i+1,s),o=at(rows[h],i,s),[c,k]=dyes[i]
    const dye=grain(tint(c,k*(1+(i<3?.12*sin(h*2.7+i*3.1+s):.05*sin(h*4)))),h*.7+i,h*1.9,.2)
    if(s>0)g.quad(p,q,r,o,dye);else g.quad(p,o,r,q,dye)
  }
  // Spine, heel and top have true thickness.
  for(let h=1;h<rows.length;h++)g.quad(at(rows[h-1],0,-1),at(rows[h-1],0,1),at(rows[h],0,1),at(rows[h],0,-1),black)
  for(let i=0;i<cuts.length-1;i++){
    g.quad(at(rows[0],i,-1),at(rows[0],i+1,-1),at(rows[0],i+1,1),at(rows[0],i,1),tint(gate,.8))
    const y=rows.at(-1)!;g.quad(at(y,i,1),at(y,i+1,1),at(y,i+1,-1),at(y,i,-1),worn)
  }
  // Haft of iron-bound oak, square shouldered under the hands.
  g.loft([[-.35,.024,.024],[-.1,.0255,.0255],[.3,.028,.028],[1.0,.026,.026]],(a,h)=>grain(tint(oak,.8),a,h,.3),g.near?10:5)
  // Knuckles.
  for(const [y,h] of [[.36,.105],[.6,.115],[.86,.12]]){
    if(g.near)g.loft([[y,.03,.03],[y+.003,.046,.046],[y+.012,.05,.05],[y+h-.012,.05,.05],[y+h-.003,.046,.046],[y+h,.03,.03]],(a,k)=>steel(k===1||k===4?worn:gate,a,k,1.12),14,false)
    else g.beam([0,y,0],[0,y+h,0],.048,gate,6)
  }
  // The scroll and spur of the old hinge make a hook behind the haft.
  if(!g.near){
    path(g,[[-.03,.92,0],[-.12,.95,0],[-.2,.87,0],[-.205,.77,0]],[.036,.03,.022,.002],black,5)
    return
  }
  path(g,[[-.03,.92,0],[-.075,.945,0],[-.13,.945,0],[-.178,.91,0],[-.2,.85,0],[-.196,.79,0],[-.176,.742,0]],[.036,.033,.03,.026,.021,.014,.001],tint(black,1.3),9,true)
  path(g,[[-.03,.405,0],[-.075,.4,0],[-.112,.375,0],[-.128,.332,0],[-.11,.3,0],[-.083,.312,0],[-.082,.336,0]],[.03,.026,.022,.019,.0165,.014,.012],tint(black,1.35),8,true)
  for(const s of [-1,1]){
    // The strap itself, raised along the flat with square nails and a tip.
    const face:Shell=(u,v,d=0)=>[.03+.2*u,.34+.74*v,s*(.0195+d)]
    const turn=s<0
    const strapAt=(y:number)=>{
      const f:Shell=(u,v,d=0)=>{return face(turn?1-u:u,v,d)}
      const a=turn?1:0,b=turn?0:1
      hinge(g,f,[a,y],[b,y+.012],.046,tint(gate,1.2),.012,3)
    }
    for(const y of [.105,.43,.78])strapAt(y)
    // Holes where it once held the oak.
    for(const [x,y] of [[.1,.55],[.185,.565],[.11,.795],[.2,.79],[.16,1.015]]){
      const rim:V[]=[];for(let i=0;i<=10;i++){const a=i*TAU/10;rim.push([x+.0135*sin(a),y+.0135*cos(a),s*.02])}
      path(g,rim,.0036,worn,5)
      for(let i=0;i<10;i++){const a=i*TAU/10,b=(i+1)*TAU/10,p:V=[x,y,s*.0212],q:V=[x+.013*sin(a),y+.013*cos(a),s*.0212],r:V=[x+.013*sin(b),y+.013*cos(b),s*.0212];if(s>0)g.tri(p,r,q,pit);else g.tri(p,q,r,pit)}
    }
    // Grinding marks behind the bevel and a few deep cuts.
    for(let i=0;i<20;i++){
      const y=.4+.031*i+.008*sin(i*3),[,e]=lookup(y),x=e-.062-.006*sin(i*5),l=.018+.01*sin(i*2.7),z=s*.0192
      const p:V=[x,y,z],q:V=[x+l,y+.004,z*.86],r:V=[x+l,y+.0065,z*.86],o:V=[x,y+.002,z]
      if(s>0)g.quad(p,q,r,o,i%3?keen:pit);else g.quad(p,o,r,q,i%3?keen:pit)
    }
  }
  for(const c of [-.203,0])for(let i=-4;i<=4;i++)g.loft([[c+i*.0205,.0295,.0295],[c+i*.0205+.007,.032,.032],[c+i*.0205+.016,.03,.03]],i%4===0?hide:i%2?leather:strap,10,false,([x,y,z],a)=>[x,y+.007*sin(a),z])
  for(const y of [-.335,-.095,.115,.29])g.loft([[y,.03,.03],[y+.004,.0355,.0355],[y+.02,.0355,.0355],[y+.024,.03,.03]],(a,h)=>steel(worn,a,h),12,false)
  g.loft([[-.385,.008,.008],[-.38,.03,.03],[-.36,.037,.037],[-.34,.034,.034]],(a,h)=>steel(black,a,h,1.4),10)
  // A strip of the last garrison's colours, and two links of its chain.
  for(let k=0;k<3;k++){
    const strip=(u:number,v:number,d=0):V=>[-.03-.012*k-.03*sin(v*3+k)*v,.3-(.2+.05*k)*v+.012*sin(u*4+k),.02*(k-1)+(u-.5)*.045*(1-.3*v)+.02*sin(v*6+k*2)*v+d]
    patch(g,3,8,strip,(u,v)=>grain(tint(blood,1.05-.4*v),u*4,v*5,.2));patch(g,3,8,strip,tint(blood,.6),true)
  }
  g.beam([0,.262,0],[0,.29,0],.036,strap,9)
  chain(g,[[-.05,.39,.012],[-.062,.32,.024],[-.058,.24,.03]],.0145)
}

/** The mark on his back: a gate with the ram's crack through it. */
export function gateMark(g:Forge,place:(u:number,h:number,d?:number)=>V){
  const c=(k:number)=>(u:number,v:number):C=>grain(tint(ochre,k*(.96+.18*sin(u*9+v*13))),u*5,v*7,.22)
  const line=(a:[number,number],b:[number,number],w:number,k=1)=>{
    const m=g.near?max(2,Math.ceil(abs(b[1]-a[1])*11)):max(1,Math.ceil(abs(b[1]-a[1])*2)),side=abs(b[1]-a[1])*.35>abs(b[0]-a[0])
    patch(g,side?1:g.near?max(3,Math.ceil(abs(b[0]-a[0])*26)):2,side?m:1,(x,y)=>{
      const q=side?y:x,e=(side?x:y)-.5
      return place(lerp(a[0],b[0],q)+(side?e*w:0),lerp(a[1],b[1],q)+(side?0:e*w*2.6),g.near?.009:.014)
    },c(k),side?b[1]<a[1]:b[0]<a[0])
  }
  const w=g.near?.03:.045,top=.86
  for(const s of [-1,1]){
    line([.5+s*.25,top],[.5+s*.25,1.6],w*1.3)
    line([.5+s*.125,top-.2],[.5+s*.125,1.6],w*.8,.9)
    for(let i=0;i<(g.near?5:2);i++){
      const m=g.near?5:2,p=(q:number):[number,number]=>[.5+s*.25*cos(q*PI/2),top-.27*sin(q*PI/2)]
      const a=p(i/m),b=p((i+1)/m)
      if(s>0)line(b,a,w*1.25);else line(a,b,w*1.25)
    }
  }
  if(!g.near)return
  line([.5,top-.26],[.5,1.6],w*.8,.9)
  for(const y of [.94,1.2,1.46])line([.25,y],[.75,y],w*.8,.95)
  // The crack is bare cloth with one lit lip, forked at the lower end.
  const zig:[number,number][]=[[.53,.5],[.46,.72],[.57,.9],[.455,1.12],[.56,1.3],[.47,1.68]]
  for(const [d,k,c] of [[0,1,tint(blood,.55)],[.03,.22,tint(ochre,1.3)]] as [number,number,C][])for(let i=1;i<zig.length;i++){
    const a=zig[i-1],b=zig[i]
    patch(g,1,4,(x,y)=>place(lerp(a[0],b[0],y)+d+(x-.5)*k*.062*(.45+.16*i),lerp(a[1],b[1],y),k===1?.0125:.014),c)
  }
}
/** Battlefield distance: crown, pelt and colours in a handful of planes. */
export function gorvathFar(g:Forge,part:'crown'|'pelt'){
  if(part==='crown'){
    g.joint=2
    for(const a of [0,1.05,-1.05,2.2,-2.2]){
      const x=.125*sin(a),z=.15*cos(a),c=cos(a)*.024,s=sin(a)*.024
      g.tri([x-c,.18,z+s],[x+c,.18,z-s],[x*1.35,.41,z*1.25],worn);g.tri([x+c,.18,z-s],[x-c,.18,z+s],[x*1.35,.41,z*1.25],black)
    }
    return
  }
  g.joint=1
  g.loft([[.4,.4,.27,-.02],[.56,.35,.22,-.02],[.63,.15,.14,-.02]],(a,j)=>tint(j===0?ruffDark:wolf,j===0?1.1:1),6)
}
