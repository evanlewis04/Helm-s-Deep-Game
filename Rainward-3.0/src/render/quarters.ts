import {Random,TAU,cap,mix,smooth} from '../sim/core'
import {HOUSES,PROPS,WALL,wallsOf,type House,type Prop,type Thing} from '../sim/quarters'
import {Joinery,barrel,boards,burlap,cup,dark,grain,hash,iron,brass,rim,lathe,leather,linen,lump,ringlet,rope,silver,straw,wax} from './joinery'
import type {Flag} from './fortress'
import type {Light,Surface,Torch} from './light'
import {mul,paint,type Dye,type V} from './masonry'

/** The houses in the two courts, what is in them and what stands about. The
 * plan comes from sim/quarters.ts, so whatever looks solid here is solid. */
const {sin,cos,abs,PI}=Math
const timber=paint(1.02,.95,.85),aged=paint(.72,.68,.62)
const ember=paint(3,1.35,.42,3),soot=paint(.2,.19,.19,.8),stone=paint(1.02,1,.96),pale=paint(1.22,1.19,1.12)
const slate=paint(.62,.72,.8),shingle=paint(.7,.66,.62),turf=paint(.2,.44,.2),hay=paint(1.75,1.3,.55),cloth=paint(.2,.62,.36),bone=paint(1.9,1.8,1.5)
const glow=paint(2.4,1.25,.42,1.6),daub=paint(2.05,1.84,1.5)

/** Things are drawn about their own middle and then set down in the court. */
class Yard extends Joinery {
 private ox=0;private oy=0;private oz=0;private c=1;private s=0
 constructor(sun:Light){super(sun,'Quarters')}
 set(x=0,y=0,z=0,yaw=0){this.ox=x;this.oy=y;this.oz=z;this.c=cos(yaw);this.s=sin(yaw)}
 protected override bend([x,y,z]:V):V{return [this.ox+x*this.c+z*this.s,this.oy+y,this.oz-x*this.s+z*this.c]}
 override torch(x:number,y:number,z:number,power:number,kind?:Torch['kind']){super.torch(x,y+this.oy,z,power,kind)}
 // The lens goes by the plan and by the hulls below, not by every board.
 override bound(){}
 override grid(mat:Surface,columns:number,rows:number,sample:(i:number,j:number)=>{p:V;color:Dye;uv:[number,number]},wrap=false){
   super.grid(mat,columns,rows,(i,j)=>{const q=sample(i,j);return {...q,p:this.bend(q.p)}},wrap)
 }
 /** A quad whose face looks the way it is told. */
 pane(mat:Surface,a:V,b:V,c:V,d:V,out:V,dye:Dye,scale=1){
   const e:V=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],f:V=[c[0]-a[0],c[1]-a[1],c[2]-a[2]]
   const k=(e[1]*f[2]-e[2]*f[1])*out[0]+(e[2]*f[0]-e[0]*f[2])*out[1]+(e[0]*f[1]-e[1]*f[0])*out[2]
   if(k>0)this.face(mat,a,b,c,d,dye,scale);else this.face(mat,a,d,c,b,dye,scale)
 }
}

// ---- small things ----
function sword(s:Yard,a:V,b:V){
 const at=(t:number):V=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
 s.beam('iron',a,at(.78),.045,.012,rim);s.beam('oak',at(.8),b,.03,.03,leather);s.pole('iron',at(.98),at(1.03),.026,brass,6)
 const g=at(.79);s.box('iron',g[0],g[1],g[2],.17,.03,.03,brass)
}
function spear(s:Yard,a:V,b:V){
 s.pole('oak',a,b,.018,timber,5)
 const d:V=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d)
 s.pole('iron',b,[b[0]+d[0]/l*.3,b[1]+d[1]/l*.3,b[2]+d[2]/l*.3],.035,rim,4,.003)
}
/** A round shield, its face towards +z and leaning back a little. */
function shield(s:Yard,x:number,y:number,z:number,r:number,dye:Dye,lean=.24){
 const p=(i:number,q:number,out:number):V=>{const u=sin(i*TAU/14)*q,v=cos(i*TAU/14)*q;return [x+u,y+r+v*cos(lean)+out*sin(lean),z-v*sin(lean)+out*cos(lean)]}
 for(let i=0;i<14;i++){
   s.pane('oak',p(i,r*.3,.06),p(i+1,r*.3,.06),p(i+1,r*.94,.015),p(i,r*.94,.015),[0,.2,1],mul(dye,.85+.25*hash(i+x)))
   s.pane('iron',p(i,r*.94,.02),p(i+1,r*.94,.02),p(i+1,r,.01),p(i,r,.01),[0,.2,1],brass)
   s.pane('oak',p(i,.02,-.02),p(i+1,.02,-.02),p(i+1,r,-.012),p(i,r,-.012),[0,0,-1],aged)
   s.pane('iron',p(i,.001,.13),p(i+1,.001,.13),p(i+1,r*.3,.06),p(i,r*.3,.06),[0,.2,1],i%2?brass:rim)
 }
}
const helm=(s:Yard,x:number,y:number,z:number)=>{lathe(s,'iron',x,y,z,[[.125,0],[.13,.09],[.105,.17],[.05,.22],[.012,.25]],10,i=>i%5?rim:brass)}
const candle=(s:Yard,x:number,y:number,z:number,h=.1)=>{lathe(s,'oak',x,y,z,[[.024,0],[.019,h]],6,()=>wax);s.box('iron',x,y+h+.025,z,.014,.045,.014,ember)}
const bowl=(s:Yard,x:number,y:number,z:number,k=1,dye=aged)=>lathe(s,'oak',x,y,z,[[.04*k,0],[.085*k,.03*k],[.1*k,.065*k],[.075*k,.04*k]],9,()=>dye)
const loaf=(s:Yard,x:number,y:number,z:number,seed:number)=>lump(s,'oak',x,y,z,.13,.1,.085,paint(1.25,.95,.62),seed,0,.75)
const jug=(s:Yard,x:number,y:number,z:number,k=1)=>lathe(s,'shale',x,y,z,[[.07*k,0],[.105*k,.09*k],[.08*k,.2*k],[.05*k,.25*k],[.06*k,.3*k]],9,()=>paint(1.25,.8,.55))
function pail(s:Yard,x:number,z:number,k=1){
 lathe(s,'oak',x,0,z,[[.12*k,0],[.155*k,.26*k],[.14*k,.26*k],[.12*k,.08*k]],10,i=>mul(aged,.8+.4*hash(i+x)));for(const y of [.05,.2])lathe(s,'iron',x,y*k,z,[[.133*k+y*.12*k,0],[.137*k+y*.12*k,.022*k]],10,()=>iron,false)
}
function bench(s:Yard,x:number,z:number,l:number,along:'x'|'z',tilt=0){
 const q=(u:number,v:number):[number,number]=>along==='x'?[x+u,z+v]:[x+v,z+u]
 const [w,d]=along==='x'?[l,.3]:[.3,l]
 s.box('oak',x,.44-tilt*.2,z,w,.05,d,mul(timber,.85))
 for(const k of [-1,1]){const [a,b]=q(k*(l/2-.25),0);s.box('oak',a,.21-tilt*.1,b,along==='x'?.06:.26,.42-tilt*.2,along==='x'?.26:.06,aged)}
}
/** Loose stalks trodden over a floor. */
function litter(s:Yard,x:number,z:number,w:number,d:number,n:number,seed:number,y=.045){
 const r=new Random(seed)
 for(let i=0;i<n;i++){
   const a=r.range(0,TAU),q=r.range(.08,.2),px=x+r.range(-w,w)*.5,pz=z+r.range(-d,d)*.5,e=cos(a)*.007,g=sin(a)*.007,yy=y+r.range(0,.012)
   s.face('oak',[px-e,yy,pz+g],[px+sin(a)*q-e,yy+.006,pz+cos(a)*q+g],[px+sin(a)*q+e,yy+.006,pz+cos(a)*q-g],[px+e,yy,pz-g],mul(straw,r.range(.45,1)))
 }
}
/** A soft heap, sunk a little into the ground so that it has no edge. */
const heap=(s:Yard,mat:Surface,x:number,z:number,rx:number,h:number,rz:number,dye:Dye,seed:number)=>lump(s,mat,x,-.05,z,rx,h+.05,rz,dye,seed,0,.8)
function wheel(s:Yard,x:number,y:number,z:number,r:number,lie=0){
 // lie: 0 stands along x, 1 lies flat on the ground.
 const p=(a:number,q:number,d=0):V=>lie?[x+sin(a)*q,y+d,z+cos(a)*q]:[x+sin(a)*q,y+cos(a)*q,z+d]
 for(let i=0;i<14;i++){
   const a=i*TAU/14+.01,b=(i+1)*TAU/14-.01
   s.beam('oak',p(a,r*.9),p(b,r*.9),.06,.07,mul(aged,.75+.5*hash(i+z)));s.beam('iron',p(a,r),p(b,r),.07,.014,iron)
 }
 for(let i=0;i<8;i++)s.beam('oak',p(i*TAU/8,.06),p(i*TAU/8,r*.86),.036,.03,timber)
 s.pole('oak',p(0,0,-.08),p(0,0,.08),.085,timber,8);s.pole('iron',p(0,0,-.1),p(0,0,.1),.035,rim,7)
}
function crate(s:Yard,x:number,y:number,z:number,k:number,seed:number,yaw=0){
 const c=cos(yaw),n=sin(yaw),box=(u:number,v:number,w:number,a:number,b:number,d:number,dye:Dye)=>s.box('oak',x+u*c+w*n,y+v,z-u*n+w*c,a,b,d,dye,yaw)
 box(0,k/2,0,k-.05,k-.05,k-.05,dark)
 for(let i=0;i<4;i++){const v=(i+.5)*k/4,h=k/4-.012,dye=mul(timber,.62+.5*hash(i+seed));for(const q of [-1,1]){box(0,v,q*(k/2-.012),k-.02,h,.024,dye);box(q*(k/2-.012),v,0,.024,h,k-.02,mul(dye,.92))}box(-k/2+v,k-.01,0,h,.024,k-.02,mul(timber,.7+.5*hash(i+seed+7)))}
 for(const a of [-1,1])for(const b of [-1,1])box(a*(k/2),k/2,b*(k/2),.055,k+.01,.055,aged)
}
/** A cloth let down from a line or a beam, with folds. top runs a to b. */
function hang(s:Yard,a:V,b:V,h:number,dye:Dye,seed:number,sway=.05,fringe?:Dye){
 const cols=8,rows=5,l=Math.hypot(b[0]-a[0],b[2]-a[2])||1,nx=(b[2]-a[2])/l,nz=-(b[0]-a[0])/l
 s.grid('shale',cols,rows,(i,j)=>{
   const u=i/cols,v=j/rows,w=sway*(.35+v)*sin(u*9+seed+v*1.7)
   return {p:[mix(a[0],b[0],u)+nx*w,mix(a[1],b[1],u)-h*v*(1-.04*sin(u*7+seed)),mix(a[2],b[2],u)+nz*w],color:mul(fringe&&(j===0||j===rows)?fringe:dye,.74+.3*sin(u*9+seed+1+v*1.7)**2),uv:[u*.011+seed*.37,v*.011]}
 })
}
const rock=(s:Yard,x:number,y:number,z:number,w:number,h:number,d:number,seed:number,dye=stone)=>s.block(x,y+h/2,z,w,h,d,mul(dye,.82+.3*hash(seed)),seed,.035)

// ---- what stands about. Each is drawn at the middle of its own plot ----
const table=(s:Yard,p:Prop)=>{
 const L=p.w,D=p.d
 for(let i=0;i<4;i++)s.box('oak',0,.76,-D/2+(i+.5)*D/4,L,.05,D/4-.01,mul(timber,.78+.35*hash(i+p.x)))
 for(const k of [-1,1]){const x=k*(L/2-.4);for(const q of [-1,1])s.beam('oak',[x,0,q*D*.42],[x,.74,-q*D*.2],.075,.06,aged);s.box('oak',x,.68,0,.08,.08,D*.86,aged)}
 s.box('oak',0,.32,0,L-.8,.07,.05,aged)
}
const draw:Record<Thing,(s:Yard,p:Prop)=>void>={
 table(s,p){
   table(s,p)
   const r=new Random(Math.round(p.x*17+p.z*5)),ill=p.w<2
   if(ill){
     // Linen, salves and a basin.
     for(let i=0;i<5;i++)s.pole('oak',[-.7+i*.13,.84,-.22],[-.7+i*.13,.84,.0],.055,mul(linen,.8+.05*i),8)
     lathe(s,'iron',.25,.785,.06,[[.12,0],[.2,.06],[.225,.11],[.17,.06]],12,()=>brass)
     for(let i=0;i<4;i++)jug(s,.5+(i%2)*.22,.785,-.28+i*.15,.55+.2*hash(i));candle(s,-.05,.785,-.25,.14);bowl(s,-.25,.785,.27);return
   }
   for(let i=0;i<9;i++){
     const x=-p.w/2+.25+i*(p.w-.5)/8,z=(i%2?1:-1)*.24+r.range(-.05,.05)
     if(i%3===0)bowl(s,x,.785,z);else if(i%3===1)cup(s,x,.785,z,.8,i%2?silver:brass);else loaf(s,x,.78,z*.6,i)
   }
   candle(s,-.45,.785,.02,.13);candle(s,.5,.785,-.03,.08);jug(s,.12,.785,.05,1);jug(s,-p.w/2+.5,.785,-.1,.8)
   lathe(s,'iron',.95,.785,0,[[.1,0],[.23,.015],[.25,.03]],12,()=>silver);lump(s,'oak',.95,.8,0,.17,.16,.12,paint(.95,.6,.4),3,0,.7)
   bench(s,-.1,p.z<-33?-.78:.78,p.w-.5,'x')
   // One was pushed over when the horn blew.
   s.box('oak',.3,.15,p.z<-33?.85:-.85,1.9,.3,.045,mul(timber,.8),.14);for(const k of [-.7,.8])s.box('oak',.3+k,.14,p.z<-33?1:-1,.05,.24,.34,aged,.14)
 },
 hearth(s,p){
   const r=new Random(8)
   for(let i=0;i<22;i++){const a=i*TAU/22,x=sin(a)*(p.w/2-.1),z=cos(a)*(p.d/2-.04);s.block(x,.17,z,.42,.36,.3,mul(pale,r.range(.55,.9)),i+3,.04)}
   lump(s,'shale',0,.02,0,p.w/2-.2,.2,p.d/2-.12,soot,4,0,.8)
   for(let i=0;i<9;i++){const a=r.range(0,PI),x=r.range(-.7,.7);s.pole('oak',[x-cos(a)*.35,.2+.04*(i%3),-sin(a)*.24],[x+cos(a)*.35,.26+.05*(i%3),sin(a)*.24],.06,i%3?soot:paint(.45,.24,.14),7,.05)}
   for(let i=0;i<16;i++)s.box('iron',r.range(-.8,.8),.24,r.range(-.22,.22),.07,.05,.06,ember,r.range(0,3))
   // Two iron uprights, a bar and the last pot of stew.
   for(const k of [-1,1])s.pole('iron',[k*1.12,.05,0],[k*1.12,1.35,0],.028,iron,6)
   s.pole('iron',[-1.2,1.33,0],[1.2,1.33,0],.024,iron,6)
   for(const [x,k] of [[-.25,1],[.55,.7]]){
     s.pole('iron',[x,1.32,0],[x,.95,0],.01,iron,4);ringlet(s,x,.88,0,.16*k,.014,iron,'x')
     lathe(s,'iron',x,.5,0,[[.09*k,0],[.22*k,.08*k],[.25*k,.2*k],[.2*k,.33*k],[.225*k,.36*k]],12,()=>soot);lathe(s,'oak',x,.5+.3*k,0,[[.21*k,0]],12,()=>paint(1.1,.65,.3))
   }
   s.torch(-.5,.45,0,30,'beacon');s.torch(.6,.42,.05,9,'ember')
 },
 forge(s,p){
   const W=p.w,D=p.d
   for(let y=0;y<3;y++)for(let i=0;i<4;i++)for(const z of [D/2-.18,-D/2+.3])rock(s,-W/2+(i+.5)*W/4+(y%2?.05:-.05),y*.29,z,W/4-.02,.28,.5,i+y*7+z,paint(.8,.77,.74))
   s.box('shale',0,.8,0,W-.3,.12,D-.4,soot)
   for(let i=0;i<26;i++)s.box('iron',(hash(i)-.5)*.9,.89,(hash(i+4)-.5)*.6,.1,.07,.09,i%4?ember:soot,i)
   // A hood and a flue into the old arch.
   for(const k of [-1,1])s.box('rampart',k*(W/2-.13),1.35,-.25,.26,1.1,.7,paint(.7))
   for(let i=0;i<5;i++)s.box('rampart',0,2+i*.34,-.3-i*.03,W-.1-i*.27,.35,.95-i*.1,paint(.66-.04*i))
   // Bellows, blown from the side.
   s.beam('oak',[-W/2-.75,.75,.1],[-W/2-.05,.62,.05],.42,.06,timber);s.beam('oak',[-W/2-.75,1.02,.1],[-W/2-.05,.68,.05],.42,.05,timber);s.beam('oak',[-W/2-.72,.88,.1],[-W/2-.1,.65,.05],.34,.2,leather)
   s.torch(0,1.0,.05,28,'torch')
 },
 anvil(s){
   lathe(s,'oak',0,0,0,[[.34,0],[.3,.1],[.29,.5]],11,i=>mul(aged,.8+.4*hash(i)));lathe(s,'iron',0,.4,0,[[.3,0],[.305,.05]],11,()=>iron,false)
   s.box('iron',0,.56,0,.3,.12,.22,iron);s.box('iron',0,.66,0,.17,.1,.14,iron);s.box('iron',0,.775,0,.46,.14,.18,rim);s.pole('iron',[.2,.78,0],[.52,.81,0],.075,rim,8,.012)
   s.beam('iron',[-.2,.862,.02],[.62,.858,-.05],.05,.014,paint(3,1.2,.3,2));s.beam('oak',[-.05,.87,.16],[-.34,.88,.03],.03,.03,timber);s.box('iron',-.04,.885,.165,.07,.08,.15,iron,.4)
   lathe(s,'oak',.62,0,.35,[[.2,0],[.24,.35],[.22,.35],[.2,.3]],11,i=>mul(aged,.7+.4*hash(i)))
 },
 rack(s,p){
   const L=p.d
   for(const k of [-1,1])s.box('oak',.1,.85,k*(L/2-.05),.5,1.7,.09,mul(timber,.8))
   for(const y of [.25,.95,1.55])s.box('oak',.1,y,0,.16,.07,L,aged)
   for(let i=0;i<8;i++){const z=-L/2+.2+i*.25;if(i===5)continue;spear(s,[-.2,.02,z],[.02,2.05+.12*hash(i),z+.03*sin(i)])}
   for(let i=0;i<3;i++){const z=-.65+i*.6;s.box('iron',-.03,1.2,z,.03,.1,.03,iron);sword(s,[-.05,.35,z],[-.03,1.2,z])}
 },
 bench(s,p){
   for(let i=0;i<4;i++)s.box('oak',0,.86,-p.d/2+(i+.5)*p.d/4,p.w,.07,p.d/4-.01,mul(timber,.65+.3*hash(i)))
   for(const x of [-1,1])for(const z of [-1,1])s.box('oak',x*(p.w/2-.1),.42,z*(p.d/2-.09),.11,.84,.11,aged)
   s.box('oak',0,.25,0,p.w-.2,.04,p.d-.2,dark)
   for(let i=0;i<4;i++)helm(s,-.75+i*.31,.27,.1)
   helm(s,-.7,.895,-.1);sword(s,[-.35,.91,.2],[.55,.91,.05]);sword(s,[-.2,.91,-.25],[.7,.91,-.12]);s.box('iron',.75,.96,.15,.2,.14,.16,iron,.3)
   // Tools on the wall behind.
   s.box('oak',0,1.75,-p.d/2-.05,p.w,.5,.05,aged);for(let i=0;i<7;i++){const x=-.85+i*.28;s.beam(i%2?'oak':'iron',[x,1.9,-.46],[x,1.5+.1*hash(i),-.44],.03,.025,i%2?timber:rim);s.box('iron',x,1.9,-.45,.06+.08*hash(i+3),.07,.04,iron)}
   for(let i=0;i<3;i++)shield(s,-1.35-i*.12,.02,.25+i*.1,.42,i%2?paint(.8,.3,.2):cloth,.3)
 },
 cot(s,p){
   for(const z of [-1,1])s.box('oak',0,.32,z*(p.d/2-.06),p.w,.12,.07,timber);for(const x of [-1,1]){s.box('oak',x*(p.w/2-.05),.4,0,.08,x<0?.8:.6,p.d,aged)}
   s.grid('shale',10,8,(i,j)=>{const u=i/5-1,v=j/4-1,e=Math.max(0,1-u*u*u*u)*(1-v*v*v*v);return {p:[u*(p.w/2-.1),.34+.17*e**.4,v*(p.d/2-.07)],color:mul(burlap,.75+.2*sin(i*2+j)),uv:[u*.012,v*.012]}})
   lump(s,'shale',-p.w/2+.34,.46,0,.22,.17,.32,linen,2,0,.7)
   const here=Math.round(p.z)!==-25
   // A blanket. Someone still lies beneath most of them.
   s.grid('shale',14,8,(i,j)=>{
     const u=i/14,v=j/4-1,body=here?Math.max(0,1-(v*1.9)**2)**.6*(.24-.1*smooth((u-.55)/.45)+.05*smooth((u-.86)/.08))*smooth(u*7):.05+.02*sin(i*3+j*2)
     return {p:[mix(-.42,p.w/2-.12,u),mix(.5+body,.2,smooth((abs(v)-.82)/.18)),v*(p.d/2+.03)],color:mul(Math.round(p.z)%4===-1?paint(.42,.6,.46):paint(.85,.55,.4),(j===1||j===7)?1.5:.75+.3*sin(i+j*.7)**2),uv:[u*.012+p.z*.3,v*.012]}})
   if(here){
     // The head on the pillow, bandaged, hair spread out.
     lump(s,'oak',-.72,.55,0,.12,.2,.1,paint(1.75,1.15,.82),1,0,.6);lathe(s,'oak',-.76,.655,0,[[.108,0],[.115,.05],[.08,.085]],9,()=>linen)
     lump(s,'oak',-.84,.53,0,.12,.13,.14,paint(1.35,.92,.42),5,0,.7);s.pole('shale',[-.35,.66,.3],[.12,.71,.2],.05,linen,7,.04);lump(s,'oak',.15,.67,.17,.055,.07,.05,paint(1.75,1.15,.82),3)
   }else lump(s,'oak',p.w/2+.2,-.02,.15,.2,.3,.2,leather,6)
   pail(s,p.w/2+.28,-.38,.9)
 },
 shelves(s,p){
   const L=p.d
   for(const k of [-1,0,1])s.box('oak',0,.95,k*(L/2-.04),.42,1.9,.06,aged)
   for(const y of [.12,.6,1.05,1.5,1.88])s.box('oak',0,y,0,.44,.045,L,timber)
   for(let y=0;y<4;y++)for(let i=0;i<7;i++){
     const z=-L/2+.2+i*.26,h=hash(y*9+i)
     if(h<.25)continue
     if(h<.62)jug(s,-.03,[.145,.625,1.075,1.525][y],z,.55+.5*h);else if(h<.82)s.pole('oak',[-.17,[.21,.69,1.14,1.59][y],z],[.12,[.21,.69,1.14,1.59][y],z],.065,mul(linen,.8+h*.2),8);else bowl(s,0,[.145,.625,1.075,1.525][y],z,1.1)
   }
   for(let i=0;i<6;i++)for(let j=0;j<5;j++){const z=-.85+i*.33;s.beam('oak',[-.24,1.86,z],[-.27+.05*sin(j*2),1.5-.06*hash(i+j),z+.06*cos(j*2)],.02,.02,mul(turf,1+hash(i*3+j)*1.6))}
 },
 well(s){
   for(let y=0;y<3;y++)for(let i=0;i<11;i++){const a=(i+(y%2)*.5)*TAU/11;s.box('flagstone',sin(a)*.72,.14+y*.29,cos(a)*.72,.42,.275,.28,mul(pale,.62+.35*hash(i+y*13)),a)}
   for(let i=0;i<11;i++){const a=(i+.3)*TAU/11;s.box('flagstone',sin(a)*.73,.94,cos(a)*.73,.46,.13,.38,mul(pale,.8+.3*hash(i+50)),a)}
   lathe(s,'iron',0,.35,0,[[.02,0],[.6,.0]],12,()=>paint(.1,.13,.15,.6),false)
   for(const k of [-1,1]){s.box('oak',k*.78,1.3,0,.13,2.6,.13,mul(timber,.85));for(const q of [-1,1])s.beam('oak',[k*.78,1.95,0],[k*.78,2.3,q*.45],.07,.07,aged)}
   s.pole('oak',[-.9,1.75,0],[.9,1.75,0],.085,timber,9);for(let i=0;i<8;i++)s.pole('oak',[-.18+i*.045,1.75,0],[-.14+i*.045,1.75,0],.105,mul(rope,.8+.3*(i%2)),9)
   s.pole('oak',[.02,1.68,.09],[.02,1.1,.09],.013,rope,4);s.beam('iron',[.9,1.75,0],[.96,1.45,.12],.03,.03,iron);s.beam('oak',[.96,1.45,.12],[1.16,1.45,.12],.04,.04,timber)
   lathe(s,'oak',.02,.84,.09,[[.11,0],[.14,.22],[.125,.22],[.1,.1]],10,i=>mul(aged,.8+.4*hash(i)))
   for(const q of [-1,1])for(let j=0;j<4;j++)for(let i=0;i<6;i++){const y=2.72-j*.14,z=q*(.02+j*.2);s.box('oak',-.95+i*.38,y-.05,z+q*.1,.365,.03,.24,mul(shingle,.6+.6*hash(i*5+j+q)),0)}
   for(const q of [-1,1])s.beam('oak',[-1.15,2.72,0],[-1.15,2.18,q*.78],.05,.09,aged),s.beam('oak',[1.15,2.72,0],[1.15,2.18,q*.78],.05,.09,aged)
   pail(s,1.12,.6);pail(s,.75,1.02,.9)
 },
 cart(s,p){
   for(let i=0;i<8;i++)s.box('oak',-1.15+i*.33,.78,0,.31,.05,1.25,mul(timber,.6+.45*hash(i+p.x)))
   for(const z of [-1,1]){for(let i=0;i<3;i++)s.box('oak',0,.9+i*.17,z*(.63+i*.05),2.6,.15,.04,mul(timber,.65+.4*hash(i*3+z)));for(const x of [-1.2,-.4,.4,1.2])s.beam('oak',[x,.72,z*.62],[x,1.4,z*.79],.07,.05,aged);wheel(s,-.1,.55,z*.86,.55)}
   s.box('oak',-1.3,1,0,.05,.4,1.25,aged);s.pole('iron',[-.1,.55,-.8],[-.1,.55,.8],.04,iron,6)
   for(const z of [-.4,.4])s.beam('oak',[-1.2,.7,z],[2.3,.42,z*1.1],.085,.085,aged)
   for(let i=0;i<5;i++)lump(s,'shale',-.95+i*.43,.8,(i%2?.22:-.25),.27,.42,.24,mul(burlap,.75+.35*hash(i+p.z)),i+2,.22)
 },
 haycart(s,p){
   draw.cart(s,{...p,kind:'cart'})
   for(const [x,y,z,a,h,b] of [[0,.7,0,1.45,.95,.85],[-.45,1.15,.05,.75,.62,.6],[.55,1.1,-.05,.7,.55,.6]])lump(s,'shale',x,y,z,a,h,b,hay,x*3+5,0,.75)
   const r=new Random(41)
   for(let i=0;i<150;i++){const a=r.range(0,TAU),v=r.next(),q=1.4*Math.sqrt(1-v*v*.8),x=sin(a)*q,z=cos(a)*q*.62,y=.85+v*.85,t=r.range(0,TAU);s.face('oak',[x,y,z],[x+sin(t)*.24,y-.12,z+cos(t)*.24],[x+sin(t)*.24,y-.1,z+cos(t)*.24+.012],[x,y+.016,z],mul(straw,r.range(.6,1.1)))}
   s.beam('oak',[-.9,1.2,.75],[-1.4,2.4,1.05],.035,.035,timber);litter(s,0,0,4,3,110,77,.012)
 },
 wreck(s,p){
   // A cart that lost a wheel when the stones began to come over.
   s.beam('oak',[-1.3,.78,0],[1.3,.2,0],1.15,.06,timber)
   for(const z of [-1,1]){s.beam('oak',[-1.35,1.05,z*.62],[1.3,.46,z*.62],.05,.34,mul(timber,.72+.2*z));s.beam('oak',[-1.1,.6,z*.36],[2.1,-.02,z*.4],.08,.08,aged)}
   wheel(s,-.55,.52,.86,.54);wheel(s,.95,.05,1.2,.54,1);s.pole('iron',[-.55,.52,-.8],[-.55,.52,.8],.04,iron,6)
   for(let i=0;i<7;i++)s.box('oak',.6+1.2*hash(i),.05+.03*i,-.9+1.5*hash(i+3),.9,.035,.13,mul(timber,.5+.6*hash(i+8)),i*1.3)
   barrel(s,1.75,-.55,.27,.62,p.x);rock(s,.2,0,-1.05,.55,.38,.42,3,paint(.9));rock(s,-.4,0,-1.25,.3,.2,.28,8,paint(.9))
   for(let i=0;i<4;i++)lump(s,'shale',-.7+i*.33,.68-i*.09,(i%2-.5)*.4,.25,.34,.22,mul(burlap,.7+.2*i),i+4,.22)
 },
 tent(s,p){
   const W=p.d/2+.15,L=p.w/2+.1,H=2.15,tint=mul(paint(.5,.41,.29),.8+.3*hash(p.x))
   for(const x of [-1,1])s.pole('oak',[x*L,0,0],[x*L,H+.18,0],.045,timber,6)
   s.pole('oak',[-L-.12,H,0],[L+.12,H,0],.04,timber,6)
   for(const k of [-1,1]){
     s.grid('shale',10,6,(i,j)=>{const u=i/5-1,t=j/6,dip=(1-u*u)*(.05+.09*t)+.03*sin(t*PI);return {p:[u*L*(1+.05*t),mix(H,.12,t)-dip,k*(W*t-.07*sin(t*PI))],color:mul(tint,(.92-.2*t)*(i%5===0?.8:1)*(.95+.1*sin(i*3+j*2))),uv:[u*.02+p.x*.37,t*.02]}})
     for(let i=0;i<3;i++){const x=(i-1)*L*.95;s.pole('oak',[x,.14,k*W],[x*1.08,-.02,k*(W+.42)],.012,rope,4);s.pole('oak',[x*1.08,-.04,k*(W+.46)],[x*1.08,.2,k*(W+.38)],.022,timber,5)}
   }
   // Laced behind, one flap tied back in front, a bedroll and a lantern within.
   s.face('shale',[-L,.05,-W],[-L,.05,W],[-L,H,0],null,mul(tint,.8));s.face('shale',[L,.05,-W],[L,.05,-.45],[L,H,0],null,mul(tint,.86));s.face('shale',[L,.05,W],[L+.35,.05,W*.72],[L,H,0],null,mul(tint,.94))
   for(const z of [-.45,.45]){s.pole('shale',[-L+.25,.12,z],[L-.4,.1,z],.17,mul(z>0?cloth:burlap,.8),8,.15);s.pole('shale',[-L+.2,.2,z-.16],[-L+.2,.2,z+.16],.12,linen,7)}
   s.box('iron',L-.25,.98,0,.12,.17,.12,glow);s.torch(L-.2,1.0,0,9,'candle');s.pole('iron',[L-.25,1.06,0],[L-.25,H,0],.008,iron,4)
   shield(s,L+.05,0,-W*.72,.4,cloth,.35);spear(s,[L+.28,0,-W*.4],[L+.02,1.9,-.16])
 },
 logs(s,p){
   const alongX=p.w>p.d,L=alongX?p.w:p.d,D=alongX?p.d:p.w
   for(let layer=0,n=Math.max(2,Math.floor(D/.27));layer<5&&n>0;layer++,n--)for(let i=0;i<n;i++){
     const v=(i-(n-1)/2)*.27,y=.13+layer*.235,j=.12*(hash(i+layer*5+p.x)-.5),r=.115+.025*hash(i*3+layer),dye=mul(paint(.72,.58,.46),.7+.5*hash(i+layer*9)),cut=Math.max(1,Math.round(L/1.05))
     for(let q=0;q<cut;q++){const a=-L/2+q*L/cut+.02+j,b=a+L/cut-.05;s.pole('oak',alongX?[a,y,v]:[v,y,a],alongX?[b,y,v]:[v,y,b],r,dye,7);for(const [e,w] of [[a-.003,-1],[b+.003,1]])s.pole('oak',alongX?[e,y,v]:[v,y,e],alongX?[e+w*.004,y,v]:[v,y,e+w*.004],r*.86,paint(1.5,1.2,.8),7)}
   }
   for(const k of [-1,1])for(const e of [-.32,.32])s.pole('oak',alongX?[e*L,0,k*(D/2+.03)]:[k*(D/2+.03),0,e*L],alongX?[e*L,1.3,k*(D/2+.05)]:[k*(D/2+.05),1.3,e*L],.04,aged,6)
   // The block it is split on, with the axe left in it.
   const [x,z]=alongX?[0,D/2+.85]:[D/2+.95,.3]
   lathe(s,'oak',x,0,z,[[.27,0],[.25,.42]],10,i=>mul(aged,.7+.4*hash(i)));s.beam('oak',[x+.05,.5,z],[x+.5,1.02,z+.1],.035,.035,timber);s.box('iron',x+.02,.47,z,.2,.12,.03,rim,.3);for(let i=0;i<9;i++)s.pole('oak',[x+hash(i)*1.1-.55,.06,z+hash(i+4)*.9-.45],[x+hash(i)*1.1-.55+.3*sin(i*2),.07,z+hash(i+4)*.9-.45+.3*cos(i*2)],.05,paint(1.3,1.02,.7),4)
 },
 crates(s,p){
   const k=Math.min(p.d*.62,.72),n=Math.max(1,Math.round(p.w/k))
   for(let i=0;i<n;i++)crate(s,-p.w/2+(i+.5)*p.w/n,0,-p.d/2+k/2+.03,k,i+p.x,.06*sin(i*5+p.x))
   crate(s,-p.w/2+k*.62,k,-p.d/2+k/2+.05,k*.86,p.z,.2);crate(s,p.w/2-.28,0,p.d/2-.24,.45,p.x+4,-.2)
   lump(s,'shale',-p.w/2+.3,-.02,p.d/2-.2,.28,.5,.24,burlap,p.x,.22)
   for(let i=0;i<7;i++)lump(s,'oak',p.w/2-.4+.1*(i%3),.45,p.d/2-.34+.09*Math.floor(i/3),.06,.1,.055,i%2?paint(1.7,.42,.22):paint(1.1,1.25,.35),i,0,.8)
 },
 barrels(s,p){
   const n=Math.max(1,Math.round(p.w/.62))
   for(let i=0;i<n;i++)barrel(s,-p.w/2+(i+.5)*p.w/n,-p.d/4,.29,.82+.1*hash(i+p.x),i+p.x,i%2===0)
   barrel(s,-p.w/4,p.d/2-.2,.24,.62,p.z)
   // One on its side, tapped.
   const x=p.w/2-.32
   for(const [a,b,q,r] of [[0,.12,.2,.225],[.12,.5,.225,.225],[.5,.62,.225,.2]])s.pole('oak',[x,.24,p.d/2-.68+a],[x,.24,p.d/2-.68+b],q,mul(aged,1),12,r)
   for(const v of [.1,.5])s.pole('iron',[x,.24,p.d/2-.68+v],[x,.24,p.d/2-.65+v],.233,iron,12)
   s.pole('oak',[x,.18,p.d/2-.07],[x,.18,p.d/2+.05],.018,timber,6);pail(s,x,p.d/2+.2,.7)
 },
 cauldron(s){
   for(let i=0;i<11;i++){const a=i*TAU/11;rock(s,sin(a)*.55,0,cos(a)*.55,.3,.22,.24,i+2,paint(.7))}
   for(let i=0;i<7;i++)s.pole('oak',[sin(i*.9)*.42,.06,cos(i*.9)*.42],[-sin(i*.9)*.1,.24,-cos(i*.9)*.1],.05,i%2?soot:paint(.5,.28,.16),6)
   for(let i=0;i<9;i++)s.box('iron',.3*sin(i*2.1),.15,.3*cos(i*2.1),.08,.05,.07,ember,i)
   for(let i=0;i<3;i++){const a=i*TAU/3+.4;s.pole('oak',[sin(a)*.8,0,cos(a)*.8],[sin(a)*-.05,2.05,cos(a)*-.05],.035,aged,6)}
   s.pole('iron',[0,1.95,0],[0,1.05,0],.012,iron,4);ringlet(s,0,.92,0,.25,.018,iron,'x')
   lathe(s,'iron',0,.42,0,[[.14,0],[.33,.12],[.38,.28],[.3,.46],[.34,.5],[.27,.46]],14,()=>soot,false);lathe(s,'oak',0,.8,0,[[.29,0]],12,()=>paint(1.1,.62,.28))
   s.beam('oak',[.1,.82,.05],[.42,1.18,.2],.03,.03,timber);s.torch(0,.32,.3,17,'ember')
   for(const [x,z,a] of [[1.35,.3,0],[-.4,1.4,1.2]]){lathe(s,'oak',x,0,z,[[.22,0],[.2,.42]],9,i=>mul(aged,.7+.4*hash(i)));if(a)bowl(s,x,.42,z)}
   pail(s,-1.1,-.35)
 },
 trough(s,p){
   const L=p.d
   for(const k of [-1,1]){s.beam('flagstone',[k*.4,.42,-L/2],[k*.4,.42,L/2],.16,.6,mul(pale,.7));s.box('flagstone',0,.42,k*(L/2-.06),.8,.6,.14,mul(pale,.66));s.box('flagstone',0,.1,k*(L/2-.5),.75,.24,.3,stone)}
   s.box('flagstone',0,.2,0,.75,.1,L-.1,stone);s.box('iron',0,.62,0,.66,.01,L-.2,paint(.16,.22,.25,.8))
   for(const z of [-.9,.9])s.box('oak',-1.25,.65,z,.12,1.35,.12,timber);s.pole('oak',[-1.25,1.12,-1.15],[-1.25,1.12,1.15],.05,timber,7)
   for(let i=0;i<3;i++)ringlet(s,-1.25,1.03,-.6+i*.55,.09,.016,iron,'x');heap(s,'shale',-.9,1.75,.55,.3,.45,hay,2);litter(s,-.7,0,2,3.8,90,19,.012)
 },
 butt(s,p){
   lathe(s,'oak',0,0,0,[[.47,0],[.54,.4],[.55,.85],[.5,1.25]],14,i=>mul(aged,.7+.4*hash(i+p.x)),false);for(const y of [.12,.55,1.05])lathe(s,'iron',0,y,0,[[.53+.02*sin(y*3),0],[.545+.02*sin(y*3),.05]],14,()=>iron,false)
   lathe(s,'iron',0,1.17,0,[[.02,0],[.49,0]],14,()=>paint(.14,.2,.23,.8),false)
   s.beam('oak',[-.2,1.24,-.6],[.35,1.27,.6],.16,.03,timber);pail(s,.62,.45)
   s.beam('oak',[.0,1.24,.5],[.18,1.7,.58],.03,.03,timber);bowl(s,-.02,1.18,.42,1.2)
 },
 stall(s,p){
   // One side of a horse's stall: posts, rails and a board to kick.
   for(const x of [-1.45,0,1.45])s.box('oak',x,.85,0,.15,1.7,.15,mul(timber,.75+.2*hash(x)))
   for(const y of [.3,.62,.94])s.box('oak',0,y,0,2.95,.27,.05,mul(timber,.6+.4*hash(y+p.z)));s.pole('oak',[-1.5,1.42,0],[1.5,1.42,0],.055,aged,7)
   heap(s,'shale',.4,1.7,.95,.22,.9,mul(hay,.8),p.z);litter(s,0,1.9,3.2,3.4,80,Math.round(-p.z)+9,.012)
   if(p.z< -12)hang(s,[-.9,1.5,.06],[.1,1.5,.06],.75,Math.round(p.z)%2?cloth:paint(.8,.3,.2),p.z,.03,brass)
   pail(s,-1.15,.5)
 },
 linden(s){
   // The one tree in the fortress. Its ring of stone is worn by sitters.
   for(let i=0;i<14;i++){const a=i*TAU/14;s.box('flagstone',sin(a)*.98,.2,cos(a)*.98,.46,.5,.32,mul(pale,.66+.35*hash(i)),a)}
   heap(s,'earth',0,0,.95,.42,.95,paint(.7,.62,.5),3)
   const r=new Random(77),bark=paint(.6,.52,.45)
   const limb=(a:V,yaw:number,up:number,l:number,q:number,depth:number)=>{
     const m:V=[a[0]+sin(yaw)*cos(up)*l*.5,a[1]+sin(up)*l*.55,a[2]+cos(yaw)*cos(up)*l*.5],b:V=[a[0]+sin(yaw+.2)*cos(up)*l,a[1]+sin(up)*l,a[2]+cos(yaw+.2)*cos(up)*l]
     s.pole('oak',a,m,q,bark,depth>1?9:6,q*.82);s.pole('oak',m,b,q*.82,bark,depth>1?9:6,q*.6)
     if(depth<=1)leaves(s,b,depth?1.05:.8,r)
     if(depth)for(let i=0;i<3;i++)limb(b,yaw+(i-1)*1.05+r.range(-.3,.3),cap(up+r.range(-.5,.15),.12,1.3),l*r.range(.6,.78),q*.56,depth-1)
   }
   s.pole('oak',[0,.2,0],[.1,.9,.05],.36,bark,10,.25);s.pole('oak',[.1,.9,.05],[0,2.5,.1],.25,bark,10,.21)
   for(let i=0;i<4;i++)limb([0,2.4,.1],i*TAU/4+.5,.85,1.5,.14,2)
   limb([0,2.45,.1],1,1.4,1.8,.15,2)
   for(let i=0;i<60;i++){const a=r.range(0,TAU),q=r.range(.6,3.4),x=sin(a)*q,z=cos(a)*q,t=r.range(0,TAU);const y=q<1.1?.44:.02;s.face('oak',[x,y,z],[x+.07*sin(t),y+.012,z+.07*cos(t)],[x+.09*sin(t+.7),y+.004,z+.09*cos(t+.7)],[x+.05*sin(t+1.4),y,z+.05*cos(t+1.4)],mul(i%3?paint(1.5,1.05,.25):paint(1.1,.6,.2),r.range(.6,1.1)))}
   bench(s,1.75,.2,1.7,'z');lathe(s,'iron',.3,1.75,.42,[[.05,0],[.06,.1],[.04,.16]],6,()=>glow);s.torch(.3,1.83,.44,14,'candle')
 },
 // Drawn with the soldiers, because it breathes and tosses its head.
 horse(){},
 sacks(s,p){
   const long=p.w>p.d,L=long?p.w:p.d,n=Math.max(2,Math.round(L/.46))
   for(let row=0;row<2;row++)for(let i=0;i<n-row;i++){const u=(i-(n-row-1)/2)*.46,v=row?0:(i%2?.12:-.1);lump(s,'shale',long?u:v,row*.36-.02,long?v:u,.27,.5,.25,mul(burlap,.62+.45*hash(i*3+row+p.x)),i+row*4,.22)}
   const [x,z]=long?[L/2-.2,.55]:[-.5,L/2-.1];heap(s,'shale',x,z,.32,.1,.24,grain,4)
 }
}
/** Sprays of leaves about the end of a limb. */
function leaves(s:Yard,q:V,k:number,r:Random){
 for(let i=0;i<26;i++){
   const a=r.range(0,TAU),b=r.range(-.6,1.2),d=k*r.range(.2,1),x=q[0]+sin(a)*cos(b)*d,y=q[1]+sin(b)*d*.8,z=q[2]+cos(a)*cos(b)*d
   const t=r.range(0,TAU),u=k*r.range(.16,.36),h=k*r.range(.12,.28),dye=mul(paint(.62,.6,.27,.083),r.range(.65,1.3))
   s.face('leaf',[x-sin(t)*u,y-h,z-cos(t)*u],[x+sin(t)*u,y-h*.7,z+cos(t)*u],[x+sin(t)*u*.8+cos(t)*.2,y+h,z+cos(t)*u*.8],[x-sin(t)*u*.8+cos(t)*.2,y+h*.8,z-cos(t)*u*.8],dye)
 }
}

// ---- houses ----
type Make={wall:'plank'|'stone'|'daub';roof:Surface;tiles:Dye;along:'x'|'z'}
const make:Make[]=[{wall:'plank',roof:'oak',tiles:shingle,along:'x'},{wall:'stone',roof:'shale',tiles:slate,along:'z'},{wall:'daub',roof:'shale',tiles:paint(.95,.8,.6),along:'z'}]
const EAVES=.75
function raise(s:Yard,h:House,m:Make,light:Light){
 const X=m.along==='x',mid=X?(h.z0+h.z1)/2:(h.x0+h.x1)/2,half=X?(h.z1-h.z0)/2:(h.x1-h.x0)/2,a=X?h.x0:h.z0,b=X?h.x1:h.z1
 const p=(u:number,y:number,v:number):V=>X?[u,y,mid+v]:[mid+v,y,u]
 const top=(v:number)=>h.ridge-(h.ridge-h.eave)*abs(v)/half
 const box=(mat:Surface,u:number,y:number,v:number,du:number,dy:number,dv:number,dye:Dye)=>{const q=p(u,y,v);s.box(mat,...q,X?du:dv,dy,X?dv:du,dye)}
 const seed=a*3+b
 s.set(0,h.y,0)
 // The gable that leans on the fortress runs into its wall.
 const u0=h.open==='south'&&!X?a-.45:a-WALL-.55,u1=b+WALL+.55,len=u1-u0
 // Foot, frame and filling of each length of wall.
 for(const w of wallsOf(h)){
   const alongX=w.x1-w.x0>w.z1-w.z0,L=alongX?w.x1-w.x0:w.z1-w.z0,cx=(w.x0+w.x1)/2,cz=(w.z0+w.z1)/2,from=alongX?w.x0:w.z0
   const put=(mat:Surface,u:number,y:number,v:number,du:number,dy:number,dv:number,dye:Dye)=>alongX?s.box(mat,from+u,y,cz+v,du,dy,dv,dye):s.box(mat,cx+v,y,from+u,dv,dy,du,dye)
   const n=Math.max(1,Math.round(L/.72)),high=m.wall==='stone'?6:2
   for(let c=0;c<high;c++)for(let i=0;i<n;i++){
     const lay=(i+.5)*L/n,tone=mul(m.wall==='stone'?stone:paint(.82),.75+.3*hash(i*3+c*7+from))
     put(m.wall==='stone'?'flagstone':'rampart',lay,.17+c*(m.wall==='stone'?.55:.34)+(m.wall==='stone'?.1:0),0,L/n-.02,m.wall==='stone'?.54:.33,.68+.05*hash(i+c*5),tone)
   }
   if(m.wall==='stone')continue
   const foot=.68,ht=h.eave-foot,posts=Math.max(1,Math.round(L/2))
   for(let i=0;i<=posts;i++)put('oak',cap(i*L/posts,.12,L-.12),foot+ht/2,0,.24,ht,.62,mul(aged,.8+.2*hash(i+from)))
   put('oak',L/2,h.eave-.1,0,L,.22,.66,aged);put('oak',L/2,foot+.07,0,L,.14,.64,aged)
   if(m.wall==='plank'){const k=Math.max(1,Math.round(L/.27));for(let i=0;i<k;i++)put('oak',(i+.5)*L/k,foot+ht/2,.02*hash(i+seed),L/k-.012,ht-.1,.42+.04*hash(i*5),mul(timber,.5+.42*hash(i*7+from)))}
   else{
     if(alongX)s.box('shale',from+L/2,foot+ht/2,cz,L,ht-.1,.44,daub,0,9);else s.box('shale',cx,foot+ht/2,from+L/2,.44,ht-.1,L,daub,0,9)
     // Where the daub has fallen the laths show, and old rain has run.
     for(let i=0;i<posts;i++){const u=(i+.5)*L/posts,q=hash(i*7+from*3);for(const e of [-1,1]){const lo=q>.5?.1:.9;if(alongX)s.beam('oak',[from+u-L/posts*.42,foot+lo*ht,cz+e*.24],[from+u+L/posts*.42,foot+(1-lo)*ht,cz+e*.24],.09,.05,aged);else s.beam('oak',[cx+e*.24,foot+lo*ht,from+u-L/posts*.42],[cx+e*.24,foot+(1-lo)*ht,from+u+L/posts*.42],.05,.09,aged)}
       if(q>.35)for(let j=0;j<6;j++)put('oak',u+(q-.6),foot+.35+j*.11,0,.75-.09*j,.035,.475,mul(timber,.6+.4*hash(j+i)))}
   }
   // Windows with a light behind them.
   if(L>4)for(let i=0;i<posts;i++)if(i%2===1){
     const u=(i+.5)*L/posts,y=1.95
     put('iron',u,y,0,.62,.72,.5,glow)
     for(const e of [-1,1]){put('oak',u-.62,y,e*.29,.36,.86,.05,timber);put('oak',u+.62,y,e*.31,.36,.86,.05,mul(timber,.8));for(const k of [0,1])put('oak',u,y+(k-.5)*.84,e*.27,1,.1,.09,aged);put('oak',u,y,e*.27,.05,.74,.04,aged);put('oak',u,y,e*.27,.66,.05,.04,aged)}
     if(alongX)s.torch(from+u,y,cz+.5,1,'window');else s.torch(cx+.5,y,from+u,1,'window')
   }
 }
 // Doorways: heavy posts, a lintel, and leaves that stand open.
 for(const [x,z,r] of h.doors){
   const alongX=z===h.z1||z===h.z0,out=alongX?1:x===h.x0?-1:1
   const q=(u:number,y:number,v:number,du:number,dy:number,dv:number,mat:Surface,dye:Dye,turn=0)=>alongX?s.box(mat,x+u,y,z+v*out,du,dy,dv,dye,turn):s.box(mat,x+v*out,y,z+u,dv,dy,du,dye,-turn*out)
   for(const k of [-1,1]){
     q(k*(r+.02),1.45,0,.26,2.9,.86,'oak',timber);q(k*(r+.02),2.45,.45,.34,.12,.1,'iron',brass)
     // Pinned back against the wall, one of them off its upper hinge.
     const e=r+.18+(r-.12)*.5
     for(let i=0;i<4;i++)q(k*(r+.2+(i+.5)*(r-.12)/4),1.32,.47,(r-.12)/4-.012,2.4,.055,'oak',mul(timber,.6+.35*hash(i+k*3+x)))
     for(const y of [.5,1.3,2.15])q(k*e,y,.51,r-.14,.08,.02,'iron',iron)
     if(m.wall==='plank')for(let i=0;i<4;i++)q(k*(r+.02),1.05+i*.42,.44,.2,.2,.06,'oak',mul(brass,.45+.15*(i%2)),PI/4)
   }
   q(0,2.62,0,r*2+.5,.34,.92,'oak',timber);q(0,2.86,.1,r*2+.9,.1,1,'oak',aged);q(0,.02,0,r*2,.07,.95,'flagstone',mul(pale,.8))
   if(h.eave>2.95)for(let i=0,n=Math.round(r*2/.27);i<n;i++)q(-r+(i+.5)*r*2/n,(2.9+h.eave)/2,0,r*2/n-.012,h.eave-2.85,.4,m.wall==='stone'?'flagstone':'oak',mul(m.wall==='stone'?stone:timber,.6+.35*hash(i+x)))
   // A lantern to find it by.
   const [lx,lz]=alongX?[x+r+.55,z+.62]:[x+out*.62,z+r+.55]
   s.beam('iron',alongX?[lx,2.75,z+.3]:[x+out*.3,2.75,lz],[lx,2.75,lz],.03,.03,iron);s.pole('iron',[lx,2.75,lz],[lx,2.6,lz],.009,iron,4)
   lathe(s,'iron',lx,2.28,lz,[[.075,0],[.085,.03],[.085,.045]],6,()=>brass);lathe(s,'iron',lx,2.33,lz,[[.06,0],[.068,.1],[.055,.2]],6,()=>glow);lathe(s,'iron',lx,2.53,lz,[[.1,0],[.03,.08]],6,()=>iron)
   s.torch(lx,2.4,lz,16,'candle')
 }
 // Gables.
 for(const u of [a,b]){
   if(u===a&&h.open==='south'&&!X||u===a&&h.open==='west'&&X)continue
   const n=Math.round(half*2/.3)
   for(let i=0;i<n;i++){
     const v=-half+(i+.5)*half*2/n,t=top(v)
     if(t-h.eave>.05)box('oak',u,(h.eave+t)/2-.02,v,m.wall==='plank'?.4:.32,t-h.eave,half*2/n-.012,mul(timber,.45+.4*hash(i*3+u)))
   }
   for(const k of [-1,1])s.beam('oak',p(u,h.eave,k*half),p(u,h.ridge,0),.5,.2,aged)
   box('oak',u,h.eave+.06,0,.52,.24,half*2+.5,aged);box('oak',u,(h.eave+h.ridge)/2,0,.5,h.ridge-h.eave,.2,aged)
 }
 // Roof: a lining, then courses of shingles, no two alike and some gone.
 const rows=Math.round((half+EAVES)/.42),k=(h.ridge-h.eave)/half
 for(const e of [-1,1]){
   const line=(d:number)=>[p(u0+.05,top(0)+d,0),p(u1-.05,top(0)+d,0),p(u1-.05,top(half+EAVES-.06)+d,e*(half+EAVES-.06)),p(u0+.05,top(half+EAVES-.06)+d,e*(half+EAVES-.06))] as [V,V,V,V]
   const under=line(.03),n=Math.round(len/(m.roof==='oak'?.38:.46))
   s.pane('oak',...under,[0,-1,0],mul(dark,1.1),.8);s.pane('oak',...line(.05),[0,1,0],dark)
   for(let j=0;j<rows;j++){
     const v0=(half+EAVES)*(rows-j)/rows,v1=Math.max(0,(half+EAVES)*(rows-j-1.25)/rows)
     for(let i=0;i<n;i++){
       const q=hash(i*13+j*31+seed+e*5),w=len/n,u=u0+(i+.5+(j%2?.25:-.25))*w,lo=cap(u-w/2+.008,u0,u1),hi=cap(u+w/2-.008,u0,u1)
       if(hi-lo<.05||q>.965)continue
       const slip=q<.05?.13:0,lift=.05+.03*hash(i+j*3),va=v0+slip+.05*hash(i*3+j),A=top(va)+lift+.075,B=top(v1)+.075,dye=mul(m.tiles,(.62+.55*hash(i*5+j*11+e))*(.8+.2*j/rows))
       s.pane(m.roof,p(lo,A,e*va),p(hi,A,e*va),p(hi,B,e*v1),p(lo,B,e*v1),[0,1,0],dye,m.roof==='shale'?.35:1)
       s.pane(m.roof,p(lo,A,e*va),p(hi,A,e*va),p(hi,A-.07,e*va),p(lo,A-.07,e*va),X?[0,0,e]:[e,0,0],mul(dye,.5))
       // Moss keeps to the lower courses.
       if(q>.55&&q<.72&&j<rows*.6)s.grid('shale',4,3,(c,d)=>{const g=c/4,f=d/3,o=.02+.05*sin(g*PI)*sin(f*PI),y=mix(A,B,f);const P=p(mix(lo-.1,hi+.12,g),y+o,e*mix(va,v1,f));return {p:P,color:mul(paint(.42,.62,.24),.6+.6*hash(c+d*5+i)),uv:[g*.1+i,f*.1]}})
     }
   }
   for(const u of [u0,u1])s.beam('oak',p(u,h.ridge+.14,0),p(u,top(half+EAVES)+.05,e*(half+EAVES)),X?.12:.12,.3,mul(timber,.8))
   // A tarred hide over the hole that a stone made last night.
   if(e>0){const u=mix(u0,u1,X?.72:.45),v=half*.5,P=(x:number,w:number,y=0)=>p(u+x,top(v+w)+.2+y,v+w);s.grid('shale',6,5,(i,j)=>({p:P((i/3-1)*.95,(j/2.5-1)*.75,.04*sin(i*2+j)),color:mul(paint(.72,.52,.36),.75+.3*sin(i*1.7+j*2)**2),uv:[i*.02,j*.02]}));for(const x of [-.8,.85])s.beam('oak',P(x,-.85,.07),P(x+.1,.85,.07),.09,.05,timber)}
 }
 box('oak',(u0+u1)/2,h.ridge+.17,0,len,.16,.34,mul(timber,.7))
 // Crossed horse heads at the gables of the hall. Plain finials elsewhere.
 for(const u of X?[u0,u1]:[u1])for(const e of [-1,1]){
   s.beam('oak',p(u,h.ridge+.1,-e*.1),p(u,h.ridge+(X?1.0:.55),e*(X?.75:.42)),.13,.2,timber)
   if(X){s.beam('oak',p(u,h.ridge+.92,e*.68),p(u,h.ridge+.72,e*1.16),.12,.17,timber);s.beam('oak',p(u,h.ridge+1,e*.72),p(u,h.ridge+1.2,e*.7),.05,.09,brass)}
 }
 // Tie beams, king posts and rafters within.
 for(let u=a+1.8,i=0;u<b-1;u+=2.4,i++){
   box('oak',u,h.eave-.02,0,.24,.26,half*2,aged);box('oak',u,(h.eave+h.ridge)/2,0,.2,h.ridge-h.eave,.2,aged)
   for(const e of [-1,1]){s.beam('oak',p(u,h.ridge-.12,0),p(u,h.eave-.05,e*(half-.05)),.17,.2,aged);s.beam('oak',p(u,h.eave,e*half*.52),p(u,(h.eave+h.ridge)/2+.15,e*.1),.11,.13,timber);s.beam('oak',p(u,h.eave-1,e*(half-.32)),p(u,h.eave-.1,e*(half-1.2)),.13,.14,timber)}
 }
 // Boards underfoot, dark in the middle where everyone walks.
 const across=Math.round((h.x1-h.x0-WALL*2)/.34)
 for(let i=0;i<across;i++){const x=h.x0+WALL+(i+.5)*(h.x1-h.x0-WALL*2)/across,cut=mix(h.z0,h.z1,.25+.5*hash(i*3+seed)),z0=h.open==='south'?h.z0-.4:h.z0+WALL;for(const [f,g] of [[z0,cut],[cut,h.z1-WALL]])s.box('oak',x,.005,(f+g)/2,(h.x1-h.x0-WALL*2)/across-.012,.05,g-f-.012,mul(timber,.42+.3*hash(i*7+f)))}
 litter(s,(h.x0+h.x1)/2,(h.z0+h.z1)/2,h.x1-h.x0-1.4,h.z1-h.z0-1.4,X?420:200,Math.round(seed)+40)
 // For the lens and for the light: walls, gables and roof as plain masses.
 const hull=(x:number,y:number,z:number,w:number,t:number,d:number)=>light.clearance.add('Quarters',x,h.y+y,z,w,t,d,0)
 for(const w of wallsOf(h))hull((w.x0+w.x1)/2,h.eave/2,(w.z0+w.z1)/2,Math.max(w.x1-w.x0,1.02),h.eave,Math.max(w.z1-w.z0,1.02))
 for(const [x,z,r] of h.doors){const f=z===h.z1||z===h.z0;hull(x,(2.75+h.eave)/2,z,f?r*2:1.02,h.eave-2.6,f?1.02:r*2)}
 const steps=Math.ceil((half+EAVES)*2)
 for(let i=0;i<steps;i++){const v=-(half+EAVES)+(i+.5)*(half+EAVES)*2/steps,q=p((u0+u1)/2,top(v)+.62,v);hull(q[0],q[1],q[2],X?len:1.02,1.1,X?1.02:len);for(const u of [a,b])if(top(v)>h.eave&&!(u===a&&h.open==='south'&&!X)){const g=p(u,(h.eave+top(v))/2,v);hull(...g,X?.7:1.02,top(v)-h.eave,X?1.02:.7)}}
}
/** What makes each house its own. */
const furnish:((s:Yard,flags:Flag[])=>void)[]=[(s,flags)=>{
 // The mead hall: colours on the ties, shields on the posts, candle rings.
 s.set()
 for(const x of [9.8,14.6,19.4])for(const e of [-1,1])flags.push({x,y:3.42,z:-32+e*2.6-.55,w:1.05,h:1.5,attack:false,turn:x+e,yaw:PI/2})
 for(const [x,z] of [[12.5,-28.6],[18.2,-28.6]]){s.set(x,1.35,z,PI);shield(s,0,0,0,.44,x<15?cloth:paint(.85,.32,.2),0)}
 s.set()
 for(const x of [11.6,18.6]){
   for(let i=0;i<12;i++){const a=i*TAU/12,b=(i+1)*TAU/12;s.beam('iron',[x+sin(a)*.62,2.95,-32+cos(a)*.62],[x+sin(b)*.62,2.95,-32+cos(b)*.62],.05,.07,iron);if(i%2)candle(s,x+sin(a)*.62,2.98,-32+cos(a)*.62,.12)}
   for(let i=0;i<4;i++){const a=i*TAU/4;s.pole('iron',[x+sin(a)*.62,2.95,-32+cos(a)*.62],[x,3.75,-32],.01,iron,4)}
   s.pole('iron',[x,3.75,-32],[x,6.3,-32],.012,iron,4);s.torch(x,3.12,-32,x>15?26:15,'candle')
 }
 // The high seat, the men's packs along the wall and a dog's bed of skins.
 s.box('oak',9.0,.16,-33.2,1.1,.3,1.5,aged);s.box('oak',8.95,.72,-33.2,.7,.09,.85,timber);s.box('oak',8.62,1.35,-33.2,.1,1.7,.95,timber);for(const e of [-1,1]){s.box('oak',8.95,.95,-33.2+e*.44,.7,.09,.09,timber);s.box('oak',9.28,.6,-33.2+e*.44,.09,.75,.09,timber);s.pole('iron',[8.62,2.2,-33.2+e*.42],[8.62,2.42,-33.2+e*.42],.05,brass,7,.02)}
 lump(s,'shale',8.98,.74,-33.2,.34,.14,.4,bone,3,0,.7)
 for(let i=0;i<8;i++){const x=16.9+i*.62;if(i===3)continue;lump(s,'shale',x,-.02,-35.55,.24,.42,.2,i%3?leather:burlap,i,.3);if(i%2)s.pole('shale',[x-.2,.46,-35.5],[x+.2,.46,-35.5],.1,i%4===1?cloth:paint(.8,.36,.24),8)}
 lump(s,'shale',13.9,-.02,-30.7,.55,.13,.42,bone,6,0,.7)
},s=>{
 // The armoury: shields and spears waiting, coats of rings on their stands.
 for(let i=0;i<4;i++){s.set(33.55,.5+1.05*(i%2),-34.05+Math.floor(i/2)*1.05-.1,-PI/2);if(i!==2)shield(s,0,0,0,.42,[cloth,paint(.85,.32,.2),cloth,paint(1.2,1.05,.7)][i],0)}
 for(const [x,z,a] of [[33.35,-32.75,-1.2]]){
   s.set(x,0,z,a);s.pole('oak',[0,0,0],[0,1.62,0],.045,aged,7);for(const e of [-1,1]){s.beam('oak',[e*.35,.03,0],[0,.35,0],.06,.05,aged);s.beam('oak',[0,.03,e*.35],[0,.35,0],.06,.05,aged)}
   s.beam('oak',[-.34,1.42,0],[.34,1.42,0],.06,.06,timber)
   lathe(s,'iron',0,.62,0,[[.27,0],[.215,.3],[.225,.6],[.2,.78],[.08,.86]],20,()=>mul(silver,.4),false);for(const e of [-1,1])s.pole('iron',[e*.22,1.42,0],[e*.42,1.0,.03],.1,mul(silver,.38),9,.11)
   helm(s,0,1.62,0);lathe(s,'oak',0,.95,0,[[.222,0],[.228,.07]],16,()=>leather,false)
 }
 s.set(28,0,-33.9);for(let i=0;i<9;i++)spear(s,[-.32+.06*(i%3),.02,.1+i*.05],[-.55,2.15+.1*hash(i),-.1+i*.09]);
},s=>{
 // The healers’ house: screens between the beds, herbs drying overhead.
 s.set(0,8,0)
 for(const z of [-28,-24])hang(s,[-42.6,2.15,z],[-40.5,2.15,z],1.75,mul(linen,.62),z,.05),s.pole('oak',[-42.7,2.17,z],[-40.4,2.17,z],.022,timber,5),s.pole('oak',[-40.4,0,z],[-40.4,2.25,z],.035,timber,6)
 for(let i=0;i<13;i++){const z=-30.2+i*.68,x=-39.4+.35*sin(i*2.3);s.pole('oak',[x,3.3,z],[x,2.95,z],.008,rope,3);for(let j=0;j<7;j++)s.beam('oak',[x,2.98,z],[x+.13*sin(j*2.4),2.55-.12*hash(i+j),z+.13*cos(j*2.4)],.025,.02,mul(i%3?turf:paint(1.1,.75,.9),.9+hash(i*7+j)*1.2))}
 s.beam('oak',[-39.4,3.3,-30.6],[-39.4,3.3,-21.6],.05,.05,aged)
 // A brazier for the sick, and a basket of torn sheets.
 lathe(s,'iron',-38.6,0,-25.4,[[.26,0],[.08,.08],[.06,.5],[.3,.7],[.33,.86],[.27,.84]],10,()=>iron,false);for(let i=0;i<9;i++)s.box('iron',-38.6+.17*sin(i*2.4),.85,-25.4+.17*cos(i*2.4),.09,.07,.08,i%3?ember:soot,i);s.torch(-38.6,.98,-25.4,21,'ember')
 for(const z of [-28.6,-22.6]){lathe(s,'iron',-40.2,2.35,z,[[.07,0],[.08,.04]],6,()=>brass);lathe(s,'iron',-40.2,2.39,z,[[.055,0],[.05,.17]],6,()=>glow);s.pole('iron',[-40.2,2.56,z],[-40.2,3.3,z],.008,iron,4);s.torch(-40.2,2.45,z,14,'candle')}
}]
/** Ground, walls and the spaces between. Nothing here is solid. */
function dress(s:Yard,high:boolean,flags:Flag[]){
 const r=new Random(high?911:407)
 s.set(0,high?8:0,0)
 // Earth and straw trodden in where people and horses go most.
 const worn:[number,number,number,number][]=high?[[-34,-21,3.2,3],[-36,-10.6,2.8,1.8],[-35.4,-26,2,2.6],[-21,-17,1.6,3]]:[[26,-22,3.6,4.6],[15,-26.4,3.4,1.7],[30.4,-27.3,2.4,1.6],[-4.6,-19,2.6,3],[43.5,-15,2.6,8],[24,-31.8,2,3],[27,-8,6,2.4],[-1.5,-8.6,4.6,2.2],[-16,-14,2,5],[13,-17,2,7.5],[3.5,-25.2,6.5,1.5],[25,-14.5,5.5,1.4]]
 for(const [x,z,a,b] of worn){
   s.grid('earth',26,20,(i,j)=>{
     const u=i/13-1,v=j/10-1,t=Math.atan2(v,u),edge=.8+.09*sin(t*3+x)+.06*sin(t*7+z)+.04*sin(t*13)
     return {p:[x+u*a,-.05+.07*smooth((edge-Math.hypot(u,v))*4)+.006*sin(i*2.3+j*1.7),z+v*b],color:mul(paint(1.55,1.3,1),.85+.2*sin(i*.9+j*.7)*sin(j*.8)),uv:[(x+u*a)*.12,(z+v*b)*.12]}
   })
   litter(s,x,z,a*2,b*2,Math.round(Math.min(110,a*b*13)),Math.round(x*3+z),.03)
 }
 // Stones shaken loose, broken staves, arrows, dropped gear.
 const lots=high?90:210
 for(let i=0;i<lots;i++){
   const x=high?r.range(-42,-20):r.range(-18,46),z=r.range(-35.5,high?-5.5:-5.5),k=r.next()
   if(k<.5)rock(s,x,-.02,z,r.range(.07,.2),r.range(.05,.12),r.range(.07,.17),i,paint(.8))
   else if(k<.72)s.box('oak',x,.02,z,r.range(.2,.7),.03,r.range(.06,.12),mul(timber,r.range(.4,.9)),r.range(0,3))
   else if(k<.86)s.pole('oak',[x,.02,z],[x+sin(k*90)*.7,.03,z+cos(k*90)*.7],.008,paint(1.3,1.1,.8),3)
   else litter(s,x,z,1.3,1.3,14,i,.012)
 }
 if(high){
   // Washing between the healers’ house and the tree, brought in by nobody.
   line(s,[-36.2,2.9,-26.8],[-34.2,2.75,-21.4],5,r);line(s,[-36.3,2.9,-22.6],[-34.1,2.9,-20.6],2,r)
   for(const [x,z,h] of [[-19.2,-30,5.2],[-42.4,-19,4.4],[-42.3,-14.5,6]])ivy(s,x,z,h,x>-30?-1:1,r)
   // A child’s things under the tree: a hoop, a wooden horse.
   wheel(s,-32.6,.03,-19.6,.33,1);s.set(-32.9,8,-22.6,.7);s.box('oak',0,.2,0,.34,.13,.11,timber);s.beam('oak',[.14,.24,0],[.25,.4,0],.07,.09,timber);s.box('oak',.29,.4,0,.14,.07,.06,timber);for(const x of [-.13,.13])for(const z of [-.04,.04])s.box('oak',x,.08,z,.03,.16,.03,aged)
   return
 }
 line(s,[23.1,3.1,-29.3],[26.4,3.0,-31.2],4,r);line(s,[-9.5,3.4,-5.9],[-2.2,3.1,-6.1],6,r)
 for(const [x,z,h,a] of [[2,-36.3,5.6,0],[-7,-36.3,4.6,0],[37,-36.3,6,0],[8.2,-5.3,5,2],[18.4,-5.3,6,2]])ivy(s,x,z,h,a,r)
 // Repairs under way below the wall: a scaffold, cut stone, a hoist.
 s.set(21,0,-6.1)
 for(const x of [-1.6,1.6])for(const z of [-.55,.45])s.pole('oak',[x,0,z],[x+.04,5.3,z],.06,aged,6)
 for(const y of [2.3,4.4]){for(let i=0;i<4;i++)s.box('oak',0,y,-.45+i*.29,3.9,.05,.27,mul(timber,.55+.4*hash(i+y)));for(const z of [-.55,.45])s.pole('oak',[-1.9,y-.07,z],[1.9,y-.07,z],.045,aged,6)}
 s.beam('oak',[-1.6,.2,-.6],[1.6,2.2,-.6],.05,.05,aged)
 for(const k of [-.18,.18])s.beam('oak',[-2.35+k,0,-1.15],[-1.25+k,4.7,-.6],.05,.05,timber);for(let i=1;i<12;i++)s.beam('oak',[-2.53+i*.092,i*.39,-1.15+i*.046],[-2.17+i*.092,i*.39,-1.15+i*.046],.035,.035,timber)
 for(let i=0;i<5;i++)rock(s,.2+(i%3)*.55,2.33+Math.floor(i/3)*.3,-.1,.5,.29,.4,i+30,pale)
 // Trestles, where the stone is dressed.
 s.set(37.2,0,-26.5,.3);for(let i=0;i<5;i++)rock(s,(i%3)*.62-.6,Math.floor(i/3)*.34,.1*(i%2),.58,.33,.42,i+60,pale);s.beam('oak',[.9,.1,.3],[1.5,.5,-.2],.04,.04,timber)
 // Banners down the wall between the arches.
 s.set()
 for(const x of [-12,4.3,25.4,39.5]){s.pole('oak',[x-.62,6.15,-35.3],[x+.62,6.15,-35.3],.035,brass,7);flags.push({x:x-.56,y:6.12,z:-35.25,w:1.1,h:2.6,attack:false,turn:x,yaw:0})}
}
function line(s:Yard,a:V,b:V,n:number,r:Random){
 let q=a
 const at=(t:number):V=>[mix(a[0],b[0],t),mix(a[1],b[1],t)-.32*sin(t*PI),mix(a[2],b[2],t)]
 for(let i=1;i<=8;i++){const p=at(i/8);s.pole('oak',q,p,.009,rope,3);q=p}
 for(let i=0;i<n;i++){const t=(i+.6)/(n+.6);hang(s,at(t-.045),at(t+.07),r.range(.55,1.05),mul([linen,cloth,paint(1.1,.55,.38),linen,burlap][i%5],.62),i*2+a[0],.07)}
}
/** Old ivy on a wall. way: 0 faces the field, 2 faces the keep, 1 and -1 face along x. */
function ivy(s:Yard,x:number,z:number,h:number,way:number,r:Random){
 const f=way===0?1:way===2?-1:0,at=(u:number,y:number,o:number):V=>f?[x+u,y,z+f*o]:[x+way*o,y,z+u]
 for(let i=0;i<Math.round(h*26);i++){
   const v=r.next()**.75,y=v*h,u=r.range(-1,1)*(1.5-.95*v)*(1+.3*sin(y*3)),k=r.range(.13,.28),t=r.range(0,TAU),o=r.range(.03,.16)
   s.face('leaf',at(u+sin(t)*k,y+cos(t)*k,o),at(u+sin(t+1.6)*k,y+cos(t+1.6)*k,o+.09),at(u+sin(t+3.1)*k,y+cos(t+3.1)*k,o),at(u+sin(t+4.7)*k,y+cos(t+4.7)*k,o+.05),mul(paint(.34,.45,.27,.083),r.range(.6,1.25)))
 }
}

/** The heavy things that belong to no house, and all the rest of the courts. */
export function quarters(light:Light,flags:Flag[]){
 const stand=(s:Yard,q:Prop)=>{s.set(q.x,q.x<-19?8:0,q.z);draw[q.kind](s,q)}
 const within=(h:House,q:Prop)=>q.x>h.x0&&q.x<h.x1&&q.z>h.z0&&q.z<h.z1
 HOUSES.forEach((h,i)=>{
   const s=new Yard(light)
   raise(s,h,make[i],light);furnish[i](s,flags);PROPS.filter(q=>within(h,q)).forEach(q=>stand(s,q));s.build()
 })
 for(const high of [false,true]){
   const s=new Yard(light)
   // The lower court is wide. Its two ends are seldom both in the picture.
   if(!high)s.sector=x=>x<12?0:1
   dress(s,high,flags)
   for(const q of PROPS)if((q.x<-19)===high&&!HOUSES.some(h=>within(h,q)))stand(s,q)
   s.build()
 }
}
