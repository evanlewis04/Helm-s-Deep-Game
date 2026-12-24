/** The two other weapons each champion can earn. Every grip sits where the
 * hands of his own weapon close, with the working end along +Y and the edge
 * towards +X, so the same blows, guards and slings carry them all. Only the
 * player ever holds one, so each is made once, in full detail. */
import {type Forge,type V,type C,type Ring,color,tint,TAU} from './mesh'
import {type Theme,grain,strap,leather,hide,bone,iron,oak,ash,haft,bright,gold,oldGold,core,TIMBER,HORN,LEATHER,HAIR} from './livery'
import {patch,path,plaque,ray} from './trim'
import {chain,hinge,stud} from './gorvath'
import type {Person} from './types'

const {sin,cos,abs,max,min,PI}=Math
const black=color(0x34373b,.7),worn=color(0x8b8a85,.71),keen=color(0xc3c6c5,.73),rust=color(0x6d4431,.4)
const hemp=color(0xa08a63),reed=color(0x8d8450),yew=color(0x6e3f22,TIMBER),heart=color(0xa5713f,TIMBER),pale=color(0xa98a5c,TIMBER),dusk=color(0x3a251b,TIMBER)
const ram=color(0x5a4632,HORN),ridge=color(0x33271d,HORN),pitch=color(0x1a1412,LEATHER)
const blue=color(0x96d5ff,1.61),frost=color(0xd0eefc,2.72)

/** Those who can earn another weapon. */
export type Hero=Extract<Person,'vark'|'rusk'|'gorv'|'serin'|'kesh'|'tor'|'vela'|'rider'>
type Row=[y:number,left:number,right:number]
/** Forged steel between two edges. cuts are shares of the width, deep the half
 * thickness there. A first depth above zero leaves a flat spine. */
function forged(g:Forge,rows:Row[],cuts:number[],deep:number[],dyes:C[],tip=.12){
  const n=rows.length-1
  const p=(h:number,i:number,s:number):V=>{
    const [y,l,r]=rows[h]
    return [l+(r-l)*cuts[i],y,s*deep[i]*(h===n?tip:1)]
  }
  for(const s of [-1,1])for(let h=1;h<=n;h++)for(let i=0;i<cuts.length-1;i++){
    const c=grain(dyes[i],h*1.7+i,h*3+i+s,.16)
    if(s>0)g.quad(p(h-1,i,1),p(h-1,i+1,1),p(h,i+1,1),p(h,i,1),c)
    else g.quad(p(h-1,i,-1),p(h,i,-1),p(h,i+1,-1),p(h-1,i+1,-1),c)
  }
  if(deep[0]>0)for(let h=1;h<=n;h++)g.quad(p(h-1,0,-1),p(h-1,0,1),p(h,0,1),p(h,0,-1),tint(dyes[0],.8))
  for(let i=0;i<cuts.length-1;i++)if(deep[i]||deep[i+1])g.quad(p(0,i,-1),p(0,i+1,-1),p(0,i+1,1),p(0,i,1),tint(dyes[i],.7))
}
/** A blade that bends: a spine through these points, its edge on the inside. */
function crooked(g:Forge,line:[x:number,y:number,width:number][],thick:number,back:C,face:C,edge:C){
  const pts:[number,number,number][]=[]
  for(let i=0;i<line.length-1;i++){
    const a=line[i-1]??line[i],b=line[i],c=line[i+1],d=line[i+2]??c
    for(let k=0;k<4;k++){
      const t=k/4,q=(j:number)=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t**3)
      pts.push([q(0),q(1),max(.001,q(2))])
    }
  }
  pts.push(line.at(-1)!)
  const at=(i:number,k:number,z:number):V=>{
    const a=pts[max(0,i-1)],b=pts[min(pts.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,[x,y,w]=pts[i]
    return [x+(b[1]-a[1])/l*w*k,y-(b[0]-a[0])/l*w*k,z*(i===pts.length-1?.1:1)]
  }
  const cuts=[0,.24,.7,1],deep=[thick*.7,thick,thick*.72,0],dyes=[back,face,edge]
  for(let i=1;i<pts.length;i++){
    for(const s of [-1,1])for(let k=0;k<3;k++){
      const a=at(i-1,cuts[k],s*deep[k]),b=at(i-1,cuts[k+1],s*deep[k+1]),c=at(i,cuts[k+1],s*deep[k+1]),d=at(i,cuts[k],s*deep[k])
      const dye=grain(dyes[k],i*.7+k,i*1.3,.16)
      if(s>0)g.quad(a,b,c,d,dye);else g.quad(a,d,c,b,dye)
    }
    g.quad(at(i-1,0,-deep[0]),at(i-1,0,deep[0]),at(i,0,deep[0]),at(i,0,-deep[0]),tint(back,.8))
  }
}
/** Strips wound round a grip from one height to another. */
function wound(g:Forge,low:number,high:number,r:number,a:C,b:C,step=.021,slant=.006){
  const n=Math.round((high-low)/step)
  for(let i=0;i<n;i++)g.loft([[low+i*step,r,r],[low+i*step+step*.34,r+.0035,r+.0035],[low+i*step+step*.86,r+.0005,r+.0005]],i%4===1?b:a,9,false,([x,y,z],q)=>[x,y+slant*sin(q),z])
}
function ring(g:Forge,y:number,r:number,h:number,c:C,n=12){
  g.loft([[y,r-.003,r-.003],[y+h*.15,r+.003,r+.003],[y+h*.85,r+.003,r+.003],[y+h,r-.003,r-.003]],(a,k)=>grain(c,a,k,.14),n,false)
}
const nut=(g:Forge,y:number,r:number,c:C)=>g.loft([[y-r*.7,r*.3,r*.3],[y-r*.45,r*.86,r*.86],[y,r,r],[y+r*.5,r*.8,r*.8]],(a,k)=>grain(c,a,k,.16),10)
/** Loose ends of cord, hide or feather. */
function tails(g:Forge,o:V,list:[x:number,z:number,l:number,c:C][]){
  list.forEach(([x,z,l,c],i)=>path(g,[o,[o[0]+x*.5,o[1]-l*.3,o[2]+z*.6],[o[0]+x*(.9+.2*sin(i*3)),o[1]-l*.7,o[2]+z],[o[0]+x*.8,o[1]-l,o[2]+z*1.2]],[.0045,.008,.011,.0012],c,4))
}

// Vark, one in each hand.
/** What a marsh fisher clears a channel with. It pulls as well as it cuts. */
function marshHook(g:Forge,t:Theme){
  g.loft([[-.165,.02,.02],[.1,.021,.021],[.45,.019,.019]],(a,h)=>grain(haft,a,h,.3),9)
  wound(g,-.1,.115,.0215,reed,strap)
  g.loft([[-.2,.012,.012],[-.188,.03,.03],[-.165,.034,.034],[-.145,.022,.022]],(a,h)=>grain(bone,a,h,.2),9)
  ring(g,.13,.0235,.018,t.trim);ring(g,.37,.027,.02,t.trim)
  g.loft([[.33,.025,.023],[.42,.031,.024],[.5,.033,.021]],(a,h)=>grain(black,a,h,.2),8)
  // The spine climbs, leans over the fist and comes down again to a point.
  crooked(g,[[-.03,.4,.062],[-.044,.52,.078],[-.036,.64,.092],[.012,.745,.1],[.1,.805,.098],[.2,.79,.084],[.276,.715,.062],[.306,.61,.034],[.298,.515,.004]],.0135,black,tint(black,1.5),keen)
  // Barbs along the back, for whatever tries to slip off.
  for(const [x,y,dx,dy] of [[-.038,.56,-.062,.034],[-.012,.7,-.056,.062],[.06,.79,-.024,.076]])
    path(g,[[x+.01,y-.012,0],[x+dx*.55,y+dy*.35,0],[x+dx,y+dy,0]],[.017,.012,.0008],tint(black,1.7),5)
  for(let i=0;i<3;i++)g.ball([-.008+.006*i,.47+.07*i,0],[.008,.008,.017],oldGold,6,3)
  for(let i=0;i<5;i++)g.loft([[.415+.013*i,.034,.03],[.424+.013*i,.036,.032]],i%2?hemp:reed,8,false,([x,y,z],a)=>[x,y+.005*sin(a),z])
  tails(g,[-.03,.4,0],[[-.03,.02,.13,reed],[-.045,-.012,.17,t.cloth],[-.02,-.03,.11,hemp]])
}
/** A slab of iron with an edge on it and a maul's face behind. */
function doorSplitter(g:Forge,t:Theme){
  g.loft([[-.19,.025,.025],[.1,.026,.026],[.84,.028,.028]],(a,h)=>grain(tint(oak,.86),a,h,.3),10)
  wound(g,-.11,.125,.0265,leather,hide)
  nut(g,-.19,.043,black)
  ring(g,.14,.031,.024,t.trim);ring(g,.3,.031,.026,worn)
  forged(g,[[.285,.286,.296],[.32,.238,.322],[.37,.166,.341],[.43,.092,.354],[.5,.032,.362],[.57,.02,.366],[.65,.02,.366],[.72,.034,.362],[.79,.1,.354],[.85,.18,.341],[.895,.248,.322],[.925,.29,.297]],
    [0,.16,.6,.82,.93,1],[.036,.036,.026,.019,.009,0],[black,tint(black,1.2),tint(black,1.55),worn,keen],.8)
  g.loft([[.44,.04,.036],[.47,.046,.042],[.76,.046,.042],[.79,.04,.036]],(a,h)=>grain(tint(black,1.2),a,h,.24),8)
  // The poll.
  g.box([-.084,.615,0],[.1,.125,.094],black)
  g.box([-.143,.615,0],[.028,.158,.122],tint(worn,.85))
  for(const y of [.575,.655])for(const z of [-.034,.034])stud(g,[-.157,y,z],[-1,0,0],.017)
  for(const s of [-1,1]){
    for(const y of [.505,.615,.725])g.ball([.012,y,s*.044],[.013,.013,.008],t.trim,7,3)
    // Three cuts through the paint: three doors.
    for(let i=0;i<3;i++)ray(g,(x,y)=>[x,y,s*(.0335-.028*(x-.08)*1.2)],s>0?t.trim:worn,.125+.034*i,.615,.082,.007,.16)
    g.box([0,.375,s*.029],[.026,.15,.008],black);for(const y of [.33,.4])g.ball([0,y,s*.034],[.007,.007,.005],worn,5,3)
  }
  g.beam([0,.79,0],[0,.87,0],.03,worn,8,.018)
  tails(g,[-.028,.3,0],[[-.03,.02,.15,t.cloth],[-.04,-.02,.2,tint(t.cloth,.8)],[-.015,-.035,.12,strap]])
}

// Bows. The stave is in the left hand, the string behind it.
type Limb=[y:number,z:number,r:number][]
/** One stave from two limbs, with the string from nock to nock. */
function bow(g:Forge,limb:(s:number)=>Limb,c:C|((s:number)=>C),nock:(s:number)=>[number,number],n=8,flat=1){
  g.joint=21
  for(const s of [-1,1]){
    const pts=limb(s),row:number[][]=[]
    // A D section: flat to the archer, round to the enemy.
    const fine:Limb=[]
    for(let i=0;i<pts.length-1;i++){
      const a=pts[i-1]??pts[i],b=pts[i],d=pts[i+1],e=pts[i+2]??d
      fine.push(b,[0,1,2].map(k=>(9*(b[k]+d[k])-a[k]-e[k])/16) as [number,number,number])
    }
    fine.push(pts.at(-1)!)
    fine.forEach(([y,z,r],i)=>{
      const a=fine[max(0,i-1)],b=fine[min(fine.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,uy=(b[0]-a[0])/l,uz=(b[1]-a[1])/l
      const dye=typeof c==='function'?c(s):c,ids:number[]=[]
      for(let j=0;j<n;j++){
        const q=j*TAU/n,w=r*sin(q),d=r*flat*cos(q)*(cos(q)<0?.62:1)
        ids.push(g.vertex([w,s*(y-uz*d),z+uy*d],grain(dye,q*2,i*.8,.16)))
      }
      row.push(ids)
      if(i)for(let j=0;j<n;j++){
        const k=(j+1)%n,p=row[i-1]
        if(s>0){g.face(p[j],p[k],ids[k]);g.face(p[j],ids[k],ids[j])}
        else{g.face(p[j],ids[k],p[k]);g.face(p[j],ids[j],ids[k])}
      }
    })
  }
  const [hy,hz]=nock(1),[ly,lz]=nock(-1)
  g.loft([[-ly,.0021,.0021,lz],[0,.0021,.0021,-.14],[hy,.0021,.0021,hz]],bone,3,false,(p,_a,h)=>{g.joint=h===1?19:21;return p})
  g.rebase(19,0,0,.14)
  g.joint=21
}
/** The handle, and the shelf that carries the arrow over the knuckle. */
function handle(g:Forge,wrap:C,trim:C,r=.021){
  g.beam([0,-.1,0],[0,.1,0],r,wrap,9)
  for(let i=0;i<7;i++)g.loft([[-.085+.018*i,r+.001,r+.001],[-.085+.018*i+.007,r+.004,r+.004],[-.085+.018*i+.015,r+.001,r+.001]],i%3?wrap:hide,9,false,([x,y,z],a)=>[x,y+.004*sin(a),z])
  g.box([.022,.055,.004],[.041,.008,.031],bone)
  for(const y of [-.104,.092])ring(g,y,r+.004,.014,trim)
}
/** Two ram's horns on an iron grip. Short, thick and very quick. */
function hornBow(g:Forge,t:Theme){
  const line:Limb=[[.07,0,.026],[.16,.024,.034],[.26,.03,.035],[.37,-.004,.031],[.47,-.074,.025],[.548,-.132,.019],[.606,-.132,.015],[.642,-.078,.011],[.648,-.022,.006],[.634,.012,.001]]
  bow(g,()=>line,ram,()=>[.566,-.141],9,1.15)
  handle(g,strap,t.trim,.024)
  const at=(y:number)=>{let i=1;while(i<line.length-1&&line[i][0]<y)i++;const a=line[i-1],b=line[i],u=(y-a[0])/(b[0]-a[0]);return [a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u,(b[1]-a[1])/(b[0]-a[0])]}
  for(const s of [-1,1]){
    // Growth rings, close at the root and wider to the tip.
    for(let i=0;i<15;i++){
      const y=.135+.027*i,[z,r,k]=at(y)
      g.frame([0,s*y,z],[0,s,k],()=>g.loft([[-.007,r*.97,r*1.06],[0,r*1.13,r*1.24],[.008,r*.97,r*1.06]],i%2?ridge:tint(ram,1.22),9,false))
    }
    ring(g,s>0?.106:-.128,.033,.022,black)
    g.frame([0,s*.552,-.134],[0,1,-.4*s],()=>g.loft([[-.014,.021,.021],[.014,.021,.021]],t.trim,8,false))
    // Knot of string and a tooth hung from it.
    for(let i=0;i<4;i++)g.beam([0,s*(.556+.005*i),-.141],[0,s*(.56+.005*i),-.141],.006,i%2?t.cloth:bone,5)
    path(g,[[.008,s*.54,-.146],[.018,s*.54-.03,-.152],[.014,s*.54-.062,-.146]],[.0025,.007,.0008],bone,5)
  }
  tails(g,[0,-.12,.02],[[.02,.02,.12,t.cloth],[-.016,.03,.16,t.trim],[.004,.04,.1,strap]])
}
/** A war bow taller than the archer, left rough where the bark came away. */
function greatYew(g:Forge,t:Theme){
  const line=(s:number):Limb=>{const k=s>0?1:.9;return [[.075,0,.026],[.2,.02,.029],[.4*k,.02,.026],[.62*k,-.012,.0215],[.82*k,-.066,.016],[.98*k,-.122,.011],[1.055*k,-.144,.007],[1.085*k,-.142,.002]]}
  bow(g,line,()=>yew,s=>[(s>0?1.035:.932),-.141],9,1.2)
  handle(g,pitch,t.trim,.024)
  for(const s of [-1,1]){
    const k=s>0?1:.9
    // Pale sapwood down the back of each limb.
    for(const x of [-.006,.006])path(g,line(s).slice(1,7).map(([y,z,r])=>[x*(1-.5*y),s*y,z+r*1.12] as V),[.01,.0095,.0085,.0065,.0045,.002],heart,5)
    for(const y of [.17,.3,.44,.58,.72]){
      const v=y*k,z=v<.4?.02:.02-.2*(v-.4)**1.55*1.1
      g.loft([[s*v-.016,.029-.014*y,.034-.016*y,z],[s*v+.016,.029-.014*y,.034-.016*y,z]],y===.44?t.trim:y===.72?black:hemp,9,false,([x,q,w],a)=>[x,q+.006*sin(a),w])
    }
    g.frame([0,s*.955*k,-.118],[0,s,-.32],()=>g.loft([[0,.0125,.0125],[.075,.0095,.0095],[.12,.0065,.0065],[.165,.001,.001]],ram,7))
    // A peg of iron on the outside of each shoulder: it doubles as a club.
    for(const y of [.235,.37])path(g,[[0,s*y*k,.03],[0,s*(y+.018)*k,.068],[0,s*(y+.05)*k,.094]],[.014,.009,.001],iron,5)
  }
  tails(g,[0,.44,.03],[[.03,.012,.16,t.cloth],[-.024,.02,.2,t.dark],[.008,.03,.12,t.trim]])
}
/** Horseman's bow of the Mark: thin limbs, long stiff ears. */
function shortRecurve(g:Forge,t:Theme){
  const line:Limb=[[.07,0,.024],[.14,.012,.027],[.235,.004,.026],[.335,-.04,.0225],[.42,-.1,.018],[.468,-.126,.0155],[.52,-.108,.0135],[.585,-.05,.011],[.64,.01,.008],[.672,.045,.002]]
  bow(g,()=>line,pale,()=>[.474,-.141],9,.78)
  handle(g,t.cloth,t.trim,.022)
  for(const s of [-1,1]){
    // Dark horn on the belly, bound at the root, the bend and the ear.
    path(g,line.slice(1,6).map(([y,z,r])=>[0,s*y,z-r*.55] as V),[.013,.014,.0125,.0105,.008],dusk,6)
    for(const [y,z,r,c] of [[.12,.011,.0285,t.trim],[.142,.012,.0285,t.cloth],[.3,-.027,.0255,t.cloth],[.32,-.037,.0255,t.trim]] as [number,number,number,C][])
      g.frame([0,s*y,z],[0,s,y>.2?-.5:.05],()=>g.loft([[-.008,r,r*.9],[.008,r,r*.9]],c,9,false))
    g.frame([0,s*.492,-.12],[0,s,.62],()=>{g.loft([[-.02,.018,.017],[.02,.017,.016]],t.trim,9,false)})
    // Each ear ends in a small horse's head.
    g.frame([0,s*.664,.037],[0,s*.62,.78],()=>g.loft([[-.012,.0095,.0125],[.014,.0125,.0185,.003],[.034,.011,.0145,.009],[.058,.0068,.0095,.016],[.07,.002,.003,.019]],t.trim,8),[1,0,0])
    for(let i=0;i<5;i++)path(g,[[0,s*(.6+.016*i),-.036+.016*i],[.004*(i%2?1:-1),s*(.592+.016*i),-.062+.014*i],[0,s*(.578+.014*i),-.076+.012*i]],[.005,.006,.0008],i%2?t.cloth:bone,4)
  }
}
/** The bow of a warden of the walls: dark wood, bright plates, leaf tips. */
function wardenBow(g:Forge,t:Theme){
  const line:Limb=[[.075,0,.024],[.19,.03,.028],[.36,.044,.025],[.55,.012,.021],[.74,-.054,.0165],[.89,-.124,.0125],[.965,-.138,.01],[1.01,-.11,.0065],[1.03,-.075,.002]]
  bow(g,()=>line,dusk,()=>[.915,-.141],9,1.15)
  handle(g,leather,t.trim,.0225)
  for(const s of [-1,1]){
    // A second, slimmer stave bound to the back, clear of it in the middle.
    path(g,[[0,s*.17,.055],[0,s*.27,.098],[0,s*.41,.103],[0,s*.55,.07],[0,s*.69,-.018]],[.006,.0105,.011,.0095,.004],pale,7,true)
    for(const [y,z,r] of [[.185,.036,.031],[.685,-.036,.02]])g.frame([0,s*y,z],[0,s,y>.4?-.5:.24],()=>{for(const d of [-.022,0,.022])g.loft([[d-.008,r,r*1.18],[d+.008,r,r*1.18]],d?t.trim:bright,9,false)})
    for(const side of [-1,1]){
      // Vine of silver along the flank, a leaf at every turn.
      const stem=(u:number):V=>[side*(.0275-.012*u),s*(.24+.5*u),.043-.115*u*u+.009*sin(u*17)]
      path(g,Array.from({length:14},(_,i)=>stem(i/13)),.0026,bright,4)
      for(let j=0;j<6;j++){const [x,y,z]=stem((j+.6)/6.4);path(g,[[x,y,z],[x+side*.004,y+s*.014,z+(j%2?.012:-.012)],[x+side*.002,y+s*.032,z+(j%2?.018:-.018)]],[.001,.0062,.0004],j%2?t.trim:bright,4)}
    }
    // Leaf blades at the tips.
    g.frame([0,s*1.0,-.113],[0,s*.8,.6],()=>{
      for(const q of [-1,1]){g.tri([0,-.01,.004*q],q>0?[.026,.045,0]:[-.026,.045,0],[0,.13,0],q>0?bright:t.plate);g.tri([0,-.01,.004*q],[0,.13,0],q>0?[-.026,.045,0]:[.026,.045,0],q>0?t.plate:bright)}
    })
  }
}

// Gorvath. Rear hand .2 below the origin.
function longGrip(g:Forge,low:number,high:number,r:number){
  g.loft([[low,r*.94,r*.94],[-.1,r,r],[high,r*1.02,r*1.02]],(a,h)=>grain(tint(oak,.8),a,h,.3),10)
  for(const c of [-.203,0])wound(g,c-.085,c+.085,r+.0005,leather,strap)
  g.loft([[low-.035,.008,.008],[low-.03,.03,.03],[low-.01,.037,.037],[low+.01,r+.004,r+.004]],(a,h)=>grain(black,a,h,.2),10)
  for(const y of [low+.03,-.095,.115])ring(g,y,r+.004,.02,worn)
}
/** The same hinge drawn out to twice its length: a glaive's reach. */
function longCleaver(g:Forge,t:Theme){
  longGrip(g,-.44,.66,.0265)
  forged(g,[[.52,.02,.075],[.55,.018,.13],[.6,.016,.158],[.72,.014,.166],[.86,.012,.176],[1.0,.012,.19],[1.12,.018,.207],[1.22,.038,.222],[1.3,.074,.222],[1.36,.118,.204],[1.405,.165,.178]],
    [0,.1,.45,.74,.9,1],[.017,.019,.0175,.0155,.007,0],[black,tint(black,1.25),tint(black,1.6),worn,keen],.3)
  // Sockets of the hinge still hold it to the haft.
  for(const [y,h] of [[.5,.09],[.62,.075]])g.loft([[y,.03,.03],[y+.004,.044,.044],[y+h-.004,.044,.044],[y+h,.03,.03]],(a,k)=>grain(k===1||k===2?worn:black,a,k,.2),12,false)
  for(const s of [-1,1]){
    const face=(u:number,v:number,d=0):V=>[.02+.14*u,.55+.8*v,s*(.0185+d)],turn=s<0
    for(const y of [.045,.3])hinge(g,(u,v,d)=>face(turn?1-u:u,v,d),[turn?1:0,y],[turn?0:1,y+.012],.036,tint(black,1.5),.01,3)
    // The fuller, and notches kept as a tally.
    patch(g,1,6,(u,v)=>[.058+.016*u+.03*v*v,.88+.34*v,s*.0196],pitch,s<0)
    for(let i=0;i<4;i++)ray(g,(x,y)=>[x,y,s*.0194],worn,.045,.9+.034*i,.016,.0045,PI/2-.3)
  }
  // Saw teeth down the back of the point.
  for(let i=0;i<5;i++){const y=1.05+.042*i,x=.013+.02*max(0,i-2.4);path(g,[[x+.014,y,0],[x-.02,y+.014,0],[x-.042,y+.038,0]],[.016,.011,.0008],tint(black,1.7),4)}
  path(g,[[-.02,.655,0],[-.075,.68,0],[-.135,.665,0],[-.172,.61,0],[-.178,.55,0]],[.028,.026,.021,.013,.001],tint(black,1.35),8)
  tails(g,[-.03,.5,0],[[-.03,.024,.2,t.cloth],[-.05,-.01,.26,tint(t.cloth,.8)],[-.02,-.04,.17,strap]])
  chain(g,[[-.045,.64,.02],[-.07,.57,.03],[-.05,.5,.03],[-.03,.46,.02]],.014)
}
/** The iron head of a battering ram, cut down for one pair of hands. */
function siegeHead(g:Forge,t:Theme){
  longGrip(g,-.35,.98,.031)
  const Y=.79
  g.basis([0,Y,0],[0,-1,0],[1,0,0],[0,0,1],()=>{
    g.loft([[-.225,.06,.06],[-.215,.098,.098],[-.1,.114,.114],[.04,.12,.12],[.15,.112,.112]],(a,h)=>grain(tint(oak,.74+.2*abs(sin(3*a))),a,h,.36),12)
    for(const [y,r] of [[-.21,.105],[-.085,.119],[.045,.125]])ring(g,y,r,.036,tint(black,1.15),14)
    // A brow, a flat nose and nothing else: it was made to meet doors.
    g.loft([[.12,.118,.118],[.135,.136,.132],[.2,.142,.134],[.26,.128,.118],[.325,.108,.096],[.36,.1,.088],[.372,.08,.07]],(a,h)=>grain(tint(h>4?worn:black,h>4?.9:1.35),a,h,.2),12)
  })
  for(const [y,z] of [[Y-.05,-.04],[Y-.05,.04],[Y+.05,-.04],[Y+.05,.04],[Y,0]])stud(g,[.37,y,z],[1,0,0],.021)
  for(const s of [-1,1]){
    // The ram's horns, curling back along the cheeks.
    const curl:V[]=[],r:number[]=[]
    for(let i=0;i<=17;i++){
      const u=i/17,a=2.35-u*5.1,q=.13-.088*u
      curl.push([.17+q*cos(a)*1.12,Y+.02+q*sin(a),s*(.115+.062*sin(PI*min(1,u*1.15)))]);r.push(.036*(1-u*.93))
    }
    path(g,curl,r,tint(black,1.7),8)
    for(let i=1;i<14;i++){const p=curl[i],q=curl[i+1];g.beam(p,[p[0]+(q[0]-p[0])*.3,p[1]+(q[1]-p[1])*.3,p[2]+(q[2]-p[2])*.3],r[i]*1.12,i%2?worn:t.trim,8)}
    g.ball([.292,Y+.055,s*.082],[.014,.012,.012],t.trim,7,4)
    for(const x of [-.16,-.03])g.box([x,Y,s*.121],[.05,.026,.012],worn)
  }
  // Straps over the top, and a hook behind for pulling a gate down.
  g.beam([0,Y-.15,0],[0,Y+.165,0],.045,black,8)
  for(const y of [Y-.16,Y+.15])ring(g,y,.048,.03,worn)
  path(g,[[-.2,Y,0],[-.27,Y+.02,0],[-.325,Y-.02,0],[-.345,Y-.085,0],[-.325,Y-.135,0]],[.05,.036,.027,.017,.001],tint(black,1.35),8)
  tails(g,[-.02,.6,.02],[[-.03,.024,.2,t.cloth],[-.05,-.02,.25,tint(t.cloth,.8)],[.02,-.04,.16,strap]])
  chain(g,[[.02,.62,.045],[.06,.52,.05],[.02,.44,.045]],.0155)
}

// The marshal's swords.
const swordCuts=[0,.23,.45,.55,.77,1],swordDeep=[0,.008,.013,.013,.008,0]
/** A long curve for work from the saddle, with a guard round the knuckles. */
function ridingSword(g:Forge,t:Theme){
  g.beam([0,-.16,0],[0,.12,0],.0175,strap,9)
  wound(g,-.135,.095,.0178,t.cloth,t.trim,.02,.007)
  // The pommel is a horse looking back along the blade.
  g.basis([-.004,-.19,0],[1,0,0],[0,1,0],[0,0,1],()=>{
    path(g,[[0,.03,0],[.002,.004,0],[-.012,-.024,0],[-.038,-.034,0],[-.064,-.018,0]],[.019,.022,.021,.0165,.009],t.trim,9,true)
    for(let i=0;i<5;i++)path(g,[[.014-.007*i,.012-.012*i,0],[.03-.008*i,-.002-.013*i,0],[.03-.011*i,-.022-.011*i,0]],[.008,.007,.0008],i%2?gold:t.trim,5)
    for(const s of [-1,1])path(g,[[-.02,-.044,s*.008],[-.016,-.064,s*.011]],[.007,.0006],t.trim,5)
  })
  const base=tint(bright,.86)
  const curve=(y:number)=>.105*max(0,(y-.32)/.9)**1.9
  const rows:Row[]=[[.12,-.027,.027]]
  for(let i=0;i<=9;i++){const y=.18+.096*i,w=.0265-.0045*i/9;rows.push([y,curve(y)-w,curve(y)+w])}
  rows.push([1.13,curve(1.13)-.012,curve(1.13)+.022],[1.215,curve(1.2)+.018,curve(1.2)+.024])
  forged(g,rows,swordCuts,swordDeep,[bright,base,tint(t.plate,.79),tint(base,.83),bright],.09)
  g.loft([[.085,.04,.027],[.12,.05,.026],[.158,.03,.018]],t.trim,10)
  path(g,[[-.03,.108,0],[-.085,.118,0],[-.135,.15,0],[-.15,.172,0]],[.019,.0145,.012,.016],t.trim,7,true)
  path(g,[[.02,.108,0],[.068,.104,0],[.096,.066,0],[.098,-.01,0],[.078,-.09,0],[.03,-.152,0],[.002,-.168,0]],[.019,.0155,.0135,.0115,.011,.012,.01],t.trim,7,true)
  path(g,[[.092,.04,.0],[.07,.034,.036],[.03,.07,.034],[0,.1,.02]],[.008,.0075,.0075,.006],t.trim,6)
  for(const s of [-1,1]){
    ray(g,(x,y)=>[x,y,s*.028],t.cloth,0,.122,.024,.012)
    // Running lines etched below the hilt.
    for(let i=0;i<6;i++)ray(g,(x,y)=>[x+curve(y),y,s*.0136],t.trim,0,.215+.05*i,.02,.0058,i%2?.35:-.35)
  }
  tails(g,[-.01,-.2,0],[[-.02,.014,.13,t.cloth],[.006,-.018,.17,t.trim]])
}
/** Broad, short and gilded. It hung over the high seat and it still cuts. */
function hallSword(g:Forge,t:Theme){
  g.beam([0,-.135,0],[0,.115,0],.018,strap,9)
  wound(g,-.112,.09,.0185,leather,gold,.0185,0)
  // Five lobes to the pommel, three bosses to the guard.
  g.box([0,-.135,0],[.1,.02,.036],t.trim)
  for(let i=-2;i<=2;i++)g.ball([.021*i,-.158-.012*(2-abs(i)),0],[.0165,.021-.002*abs(i),.0175],i%2?bright:gold,10,6)
  g.box([0,.118,0],[.2,.026,.042],t.trim)
  for(const s of [-1,1]){
    g.ball([s*.1,.118,0],[.02,.023,.023],gold,9,5)
    g.box([0,.118,s*.0215],[.13,.012,.004],t.cloth)
  }
  g.ball([0,.12,0],[.03,.032,.03],gold,10,6)
  const base=tint(bright,.9)
  forged(g,[[.13,-.046,.046],[.2,-.05,.05],[.31,-.046,.046],[.45,-.05,.05],[.58,-.0585,.0585],[.68,-.06,.06],[.76,-.05,.05],[.83,-.031,.031],[.89,-.002,.002]],
    [0,.16,.36,.64,.84,1],[0,.0085,.0125,.0125,.0085,0],[bright,base,tint(t.plate,.78),tint(base,.86),bright],.1)
  for(const s of [-1,1]){
    // A gold band laid in the fuller, with a sun near the point.
    patch(g,1,8,(u,v)=>[(u-.5)*.014,.15+.4*v,s*.0133],gold,s<0)
    for(let i=0;i<5;i++)ray(g,(x,y)=>[x,y,s*.0134],t.trim,0,.2+.075*i,.022,.0135)
    for(let i=0;i<8;i++)ray(g,(x,y)=>[x,y+.625,s*.0132],gold,.018*sin(i*PI/4),.018*cos(i*PI/4),.013,.0045,i*PI/4)
  }
  g.beam([0,-.118,0],[0,-.108,0],.024,gold,9);g.beam([0,.088,0],[0,.1,0],.024,gold,9)
}

// The smith. A head across the haft, the bright face towards +X.
const across=(g:Forge,y:number,fn:()=>void)=>g.basis([0,y,0],[0,-1,0],[1,0,0],[0,0,1],fn)
function smithHaft(g:Forge,t:Theme,low:number,high:number,r:number){
  g.loft([[low,r,r],[-.1,r*.98,r*.98],[high,r*1.2,r*1.2]],(a,h)=>grain(oak,a,h,.3),10)
  for(let k=0;k<11;k++){const y=-.245+k*.042;g.loft([[y,r+.004,r+.004],[y+.03,r+.004,r+.004]],k%3?leather:hide,8,false,([x,q,z],a)=>[x,q+.018*sin(a),z])}
  g.beam([0,low-.02,0],[0,low+.012,0],r*1.55,t.trim,9);g.beam([0,low-.03,0],[0,low-.018,0],r*1.1,t.edge,8)
}
/** Two small bright faces and a waist between them. It never needs turning. */
function twinHammer(g:Forge,t:Theme){
  smithHaft(g,t,-.28,.82,.0225)
  const Y=.715,side=(s:number,h:number,r:number):Ring=>[s*h,r,r*.94]
  across(g,Y,()=>{
    g.loft([side(-1,.05,.052),side(1,.05,.052)],(a,h)=>grain(tint(iron,.6),a,h,.3),8,true,undefined,PI/8)
    for(const s of [-1,1]){
      const rows=[side(s,.045,.05),side(s,.085,.044),side(s,.125,.06),side(s,.155,.098),side(s,.2,.1),side(s,.212,.088)]
      g.loft(s>0?rows:rows.reverse(),(a,h)=>grain((s>0?h:5-h)>3?t.edge:(s>0?h:5-h)===3?t.trim:tint(iron,.62),a,h,.22),8,true,undefined,PI/8)
      ring(g,s>0?.05:-.074,.053,.024,t.trim,8)
      for(let i=0;i<8;i++){const a=(i+.5)*TAU/8;ray(g,(x,y)=>[x,s*.2135,y],tint(t.plate,.6),.052*sin(a),.052*cos(a),.018,.006,a)}
    }
  })
  for(const s of [-1,1])g.basis([0,Y,s*.054],[s,0,0],[0,1,0],[0,0,s],()=>{
    plaque(g,[[-.046,0],[0,-.06],[.046,0],[0,.06]],.01,.02,t.trim)
    ray(g,(x,y)=>[x,y,.017],t.dark,0,0,.032,.014)
  })
  for(const s of [-1,1])g.box([0,.54,s*.029],[.024,.2,.008],t.trim)
  g.loft([[.79,.036,.036],[.81,.04,.04],[.835,.024,.024],[.905,.001,.001]],(a,h)=>grain(h?t.edge:t.trim,a,h,.16),8)
  for(const y of [.43,.63])ring(g,y,.036,.022,t.trim)
}
/** An oak stump shod in iron, on a haft made for reaching over a shieldwall. */
function greatMaul(g:Forge,t:Theme){
  smithHaft(g,t,-.33,1.08,.028)
  const Y=.93
  across(g,Y,()=>{
    g.loft([[-.24,.118,.112],[-.12,.137,.13],[0,.142,.135],[.12,.137,.13],[.24,.118,.112]],(a,h)=>grain(tint(oak,.8+.24*abs(sin(3.5*a))),a,h,.34),12)
    for(const [y,r] of [[-.15,.138],[-.018,.146],[.114,.138]])ring(g,y,r,.036,t.trim,16)
    for(const s of [-1,1]){
      const rows:Ring[]=[[s*.2,.128,.121],[s*.21,.137,.13],[s*.262,.137,.13],[s*.276,.122,.115]]
      g.loft(s>0?rows:rows.reverse(),(a,h)=>grain(tint(t.plate,.72),a,h,.24),12)
      g.loft(s>0?[[.27,.1,.094],[.286,.094,.088]]:[[-.286,.094,.088],[-.27,.1,.094]],t.edge,12)
      for(let i=0;i<8;i++){const a=(i+.5)*TAU/8;g.ball([.135*sin(a),s*.236,.128*cos(a)],[.012,.01,.012],t.trim,6,3)}
    }
  })
  for(const s of [-1,1]){
    for(const x of [-.075,.09]){g.box([x,Y,s*.137],[.03,.13,.012],black);for(const y of [-.045,.045])g.ball([x,Y+y,s*.145],[.008,.008,.006],t.trim,6,3)}
    g.box([0,.66,s*.036],[.03,.3,.01],black)
    for(const y of [.54,.64,.74])g.ball([0,y,s*.042],[.009,.009,.006],t.trim,6,3)
  }
  g.beam([0,Y-.175,0],[0,Y-.125,0],.052,t.trim,10);g.beam([0,Y+.128,0],[0,Y+.168,0],.05,t.trim,10);g.beam([0,Y+.168,0],[0,Y+.19,0],.036,t.edge,8,.02)
}

// Vela. The flame turns at a fixed height, so each staff is built around it.
function flame(g:Forge,k:number){
  g.joint=23
  g.loft([[-.125*k,.006,.006],[-.034*k,.057*k,.057*k],[.026*k,.053*k,.053*k],[.12*k,.006,.006]],(_a,h)=>h===1?core:h===2?frost:blue,6)
  for(let i=0;i<3;i++){const a=i*TAU/3;g.beam([sin(a)*.047*k,-.05*k,cos(a)*.047*k],[sin(a)*.035*k,.088*k,cos(a)*.035*k],.008*k,blue,5,.003)}
  g.joint=15
}
/** A shepherd's crook, still in leaf. The light hangs in the bend of it. */
function ashCrook(g:Forge,t:Theme){
  const line:V[]=[[.006,-.86,0],[-.004,-.5,.006],[.006,-.15,-.004],[-.003,.2,.004],[.004,.5,0],[.002,.69,0],[-.035,.8,0],[-.105,.9,0],[-.15,1.01,0],[-.142,1.13,0],[-.078,1.218,0],[.022,1.236,0],[.11,1.186,0],[.15,1.1,0],[.134,1.03,.004],[.098,1.008,.008],[.076,1.034,.01]]
  const r=[.018,.0185,.0195,.0195,.0205,.023,.0245,.024,.0225,.021,.0195,.018,.016,.014,.012,.011,.006]
  const pts:V[]=[],w:number[]=[]
  for(let i=0;i<line.length-1;i++){
    const a=line[i-1]??line[i],b=line[i],c=line[i+1],d=line[i+2]??c
    for(let k=0;k<3;k++){const q=k/3;pts.push([0,1,2].map(j=>.5*(2*b[j]+(c[j]-a[j])*q+(2*a[j]-5*b[j]+4*c[j]-d[j])*q*q+(3*b[j]-a[j]-3*c[j]+d[j])*q**3)) as V);w.push(r[i]+(r[i+1]-r[i])*q)}
  }
  pts.push(line.at(-1)!);w.push(r.at(-1)!)
  path(g,pts,w,pale,11,true)
  // Long grain and a few scars where twigs were trimmed.
  for(let k=0;k<4;k++)path(g,pts.map((p,i)=>[p[0]+w[i]*.86*sin(k*1.57+i*.13),p[1],p[2]+w[i]*.86*cos(k*1.57+i*.13)] as V),.0034,k%2?heart:tint(pale,.66),4)
  for(const [y,a] of [[-.33,.6],[.33,2.7],[.56,4.6]])g.ball([.019*sin(a),y,.019*cos(a)],[.011,.015,.011],tint(pale,.62),7,4)
  g.beam([.006,-.872,0],[.004,-.79,0],.0245,t.trim,9,.021)
  wound(g,-.1,.1,.0205,t.cloth,t.trim,.02)
  for(const y of [-.125,.108,.64])ring(g,y,.0235,.018,t.trim)
  // Leaves in pairs along the outside of the bend.
  const leaf=(o:V,d:V,l:number,c:C)=>g.frame(o,d,()=>{
    for(const q of [-1,1])for(const f of [-1,1]){const a:V=[0,0,.002*f],m:V=[q*l*.24,l*.42,-.006*f],e:V=[0,l,.004];if(q*f>0)g.tri(a,m,e,tint(c,q>0?1.1:.86));else g.tri(a,e,m,tint(c,q>0?1.1:.86))}
  })
  const green=color(0x6d7d43)
  for(const [i,q] of [[21,1],[24,-1],[27,1],[30,-1],[33,1],[36,-1],[39,1]] as [number,number][]){
    const p=pts[i],o:V=[p[0],p[1]-1.05,0],m=Math.hypot(o[0],o[1])||1,out:V=[o[0]/m,o[1]/m,0]
    leaf(p,[out[0]*.8+q*.2*out[1],out[1]*.8-q*.2*out[0],.5],.068,green);leaf(p,[out[0]*.8-q*.3*out[1],out[1]*.8+q*.3*out[0],-.55],.058,tint(green,.8))
  }
  // Three fine chains carry the light under the arch.
  for(const x of [-.05,.0,.045])path(g,[[x,1.222-.4*x*x*20,0],[x*.62,1.17,.008],[x*.2,1.128,0]],.0032,t.trim,4)
  g.beam([0,1.118,0],[0,1.138,0],.012,t.trim,7,.017)
  tails(g,[-.02,.66,0],[[-.03,.02,.2,t.cloth],[-.045,-.02,.26,t.trim],[.02,-.03,.15,t.dark]])
  flame(g,.82)
}
/** A spear of gilded steel that rises out of a sun. */
function sunLance(g:Forge,t:Theme){
  g.loft([[-.86,.021,.021],[-.2,.02,.02],[.3,.021,.021],[.8,.0225,.0225]],(a,h)=>grain(tint(ash,.62),a,h,.24),10)
  g.loft([[-.93,.001,.001],[-.86,.018,.018],[-.8,.028,.028],[-.77,.023,.023]],(a,h)=>grain(t.trim,a,h,.14),9)
  wound(g,-.1,.1,.0215,t.dark,t.trim,.02)
  for(const y of [-.125,.108,.4,.62])ring(g,y,.026,.02,t.trim)
  // The socket opens into a ring that faces the way she faces.
  g.loft([[.7,.024,.024],[.76,.036,.03],[.81,.044,.032],[.845,.03,.026]],(a,h)=>grain(t.trim,a,h,.16),10)
  const R=.152,Y=1.018,hoop:V[]=[]
  for(let i=0;i<=32;i++){const a=i*TAU/32;hoop.push([R*sin(a),Y+R*cos(a),0])}
  path(g,hoop,.0165,gold,8);path(g,hoop.map(([x,y])=>[x*.86,Y+(y-Y)*.86,0] as V),.0065,bright,6)
  for(let i=0;i<16;i++){
    // Rays, long and short. None grows where the blade and the haft are.
    if(i===0||i===8)continue
    const a=i*TAU/16,l=i%2?.055:.108,p=(d:number,q:number,z:number):V=>[sin(a)*(R+d)+cos(a)*q,Y+cos(a)*(R+d)-sin(a)*q,z],w=i%2?.013:.0175
    for(const s of [-1,1]){
      const o=p(.008,0,s*.011),e=p(l,0,0),u=p(.01,w,0),v=p(.01,-w,0)
      if(s>0){g.tri(o,v,e,gold);g.tri(o,e,u,tint(gold,1.25))}else{g.tri(o,e,v,tint(gold,.8));g.tri(o,u,e,gold)}
    }
  }
  // Blade, with small wings where it leaves the ring.
  g.loft([[1.16,.02,.018],[1.185,.03,.024],[1.215,.02,.017]],t.trim,9)
  forged(g,[[1.2,-.022,.022],[1.25,-.05,.05],[1.285,-.042,.042],[1.36,-.034,.034],[1.46,-.024,.024],[1.57,-.001,.001]],[0,.3,.5,.7,1],[0,.008,.0135,.008,0],[bright,tint(t.plate,1.1),tint(t.plate,.86),bright],.1)
  for(const s of [-1,1]){path(g,[[s*.016,1.2,0],[s*.07,1.21,0],[s*.105,1.265,0],[s*.098,1.32,0]],[.012,.011,.008,.001],gold,6)
    for(const [x,y,z] of [[.1,.115,.03],[.1,-.115,.03]])path(g,[[s*x,Y+y,0],[s*x*.72,Y+y*.72,z],[s*x*.42,Y+y*.42,z*.8]],[.007,.006,.0015],t.trim,5)}
  tails(g,[0,.72,0],[[-.05,.02,.24,t.cloth],[.045,-.02,.28,t.cloth],[.012,-.045,.2,t.trim]])
  flame(g,.9)
}

// Ysra. One hand on the haft, whether she rides or stands.
function pennon(g:Forge,t:Theme,y:number,k:number,forks=2){
  for(let f=0;f<forks;f++){
    const s=f?-1:1,tip=(s===1?.28:.392)*k
    const cloth=(u:number,v:number):V=>[s*(.012+.072*u+.028*sin(6*u)),y+v*.119*k*(1-.8*u)-tip*u,-.021-.37*k*u-.047*sin(8*u+v)]
    patch(g,11,4,cloth,(u,v)=>v===0?t.trim:tint(t.cloth,1+.17*sin(8*u)))
    patch(g,8,2,(u,v)=>{const p=cloth(u,v);return [p[0]-.002,p[1],p[2]]},t.dark,true)
  }
}
/** Short, thick and winged. Nothing runs up this one. */
function boarSpear(g:Forge,t:Theme){
  const top=2.13,socket=1.62
  g.loft([[-.66,.0265,.0265],[.121,.027,.027],[socket,.0245,.0245]],(a,h)=>grain(tint(oak,.95),a,h,.32),9)
  g.loft([[-.74,.004,.004],[-.7,.022,.022],[-.655,.034,.034],[-.6,.03,.03]],(a,h)=>grain(t.shadow,a,h,.2),9)
  for(const c of [0,.29]){wound(g,c-.105,c+.105,.0275,leather,hide,.026);for(const y of [c-.12,c+.11])ring(g,y,.03,.014,t.trim)}
  // Thongs crossed over the wood below the head, where a hand may slip.
  for(let i=0;i<7;i++)for(const s of [-1,1])path(g,[0,1,2,3,4].map(q=>{const a=s*q*PI/4+i*.4;return [.0275*sin(a),1.02+.055*i+.014*q,.0275*cos(a)] as V}),.0048,s>0?strap:hide,4)
  g.loft([[socket-.12,.028,.028],[socket-.1,.036,.036],[socket-.02,.034,.034],[socket+.07,.03,.026]],(a,h)=>grain(t.shadow,a,h,.2),10)
  for(const y of [-.115,-.06,.03])ring(g,socket+y,.039,.018,t.trim)
  // The cross bar.
  for(const s of [-1,1]){
    path(g,[[0,socket-.012,0],[s*.075,socket-.018,0],[s*.142,socket+.012,0],[s*.182,socket+.075,0]],[.022,.019,.017,.0012],t.edge,7)
    g.ball([s*.12,socket-.002,0],[.022,.022,.022],t.trim,8,5)
    g.ball([0,socket-.012,s*.034],[.014,.014,.01],gold,7,4)
  }
  const steel=tint(t.edge,1.15)
  forged(g,[[socket+.05,-.022,.022],[socket+.09,-.05,.05],[socket+.15,-.088,.088],[socket+.2,-.098,.098],[socket+.27,-.088,.088],[socket+.36,-.06,.06],[socket+.44,-.031,.031],[top,-.001,.001]],
    [0,.14,.42,.5,.58,.86,1],[0,.009,.0135,.02,.0135,.009,0],[bright,steel,t.plate,tint(t.plate,.85),steel,bright],.1)
  for(const s of [-1,1])for(let i=0;i<3;i++)ray(g,(x,y)=>[x,y,s*(.0205-.09*abs(x))],t.trim,0,socket+.13+.055*i,.02,.009)
  // Boar's bristle, not a banner.
  for(let i=0;i<26;i++){
    const a=i*2.399,q=.8+.3*sin(i*5.1)
    path(g,[[.028*sin(a),socket-.13,.028*cos(a)],[.062*sin(a),socket-.175*q,.062*cos(a)],[.07*sin(a+.2),socket-.265*q,.07*cos(a+.2)]],[.009,.0085,.0008],i%4===0?t.cloth:i%2?color(0x2a1d16,HAIR):color(0x4a3323,HAIR),4)
  }
}
/** A course lance: slim, fluted, with a steel cup to shield the hand. */
function longLance(g:Forge,t:Theme){
  const top=2.73,socket=2.44
  const flute:Ring[]=[[-.76,.018,.018],[-.62,.03,.03],[-.2,.031,.031],[-.12,.022,.022],[.1,.022,.022],[.17,.036,.036],[.6,.034,.034],[1.4,.027,.027],[socket,.018,.018]]
  g.loft(flute,(a,h)=>grain(ash,a,h,.16),16,true,([x,y,z],a,h)=>{const k=h===3||h===4?1:1+.13*cos(8*a);return [x*k,y,z*k]})
  // A painted ribbon climbs the shaft from the cup to the head.
  for(let i=0;i<22;i++){
    const at=(q:number,d:number):V=>{const y=.32+.088*(i+q)+d,r=.0375-.0072*(y-.17)*.98,a=(i+q)*1.05;return [r*sin(a),y,r*cos(a)]}
    g.quad(at(0,0),at(1,0),at(1,.05),at(0,.05),t.cloth)
  }
  wound(g,-.105,.095,.0225,leather,hide,.024)
  g.beam([0,-.785,0],[0,-.73,0],.021,t.trim,9,.024)
  // The cup.
  g.loft([[.105,.026,.026],[.118,.062,.062],[.135,.098,.098],[.165,.112,.112],[.172,.108,.108]],(a,h)=>grain(h===3||h===4?t.trim:t.plate,a,h,.12),18,false)
  g.loft([[.172,.108,.108],[.185,.07,.07],[.23,.045,.045],[.29,.037,.037]],(a,h)=>grain(h?t.plate:t.trim,a,h,.12),18,false)
  g.loft([[.112,.024,.024],[.124,.056,.056],[.141,.092,.092],[.168,.107,.107]],tint(t.plate,.5),18,false,([x,y,z])=>[-x,y,z])
  for(let i=0;i<8;i++){const a=i*TAU/8;g.ball([.088*sin(a),.182,.088*cos(a)],[.008,.007,.008],gold,6,3)}
  for(const y of [-.2,-.62,.6,1.4])ring(g,y,y<0?.033:y<1?.037:.03,.02,t.trim,12)
  g.loft([[socket-.06,.021,.021],[socket-.05,.03,.03],[socket+.02,.028,.028],[socket+.06,.02,.02]],(a,h)=>grain(h===1?t.trim:t.shadow,a,h,.16),10)
  // Three slim edges: made to go in, and to come out again.
  for(let i=0;i<3;i++){
    const a=i*TAU/3,b=a+TAU/3,m=a+TAU/6
    const e=(r:number,y:number,q:number):V=>[r*sin(q),y,r*cos(q)],p:V=[0,top,0]
    for(const [u,v,c] of [[a,m,bright],[m,b,tint(t.edge,1.1)]] as [number,number,C][]){
      const ru=u===m?.012:.036,rv=v===m?.012:.036
      g.quad(e(u===m?.011:.02,socket+.04,u),e(v===m?.011:.02,socket+.04,v),e(rv,socket+.1,v),e(ru,socket+.1,u),c)
      g.tri(e(ru,socket+.1,u),e(rv,socket+.1,v),p,c)
    }
  }
  pennon(g,t,socket-.14,1.32)
}

const made:Record<Hero,((g:Forge,t:Theme)=>void)[]>={vark:[marshHook,doorSplitter],rusk:[hornBow,greatYew],gorv:[longCleaver,siegeHead],serin:[ridingSword,hallSword],
 kesh:[shortRecurve,wardenBow],tor:[twinHammer,greatMaul],vela:[ashCrook,sunLance],rider:[boarSpear,longLance]}
/** The parts of a champion that are his weapon, by joint. The arrow stays. */
export const held:Record<Hero,number[]>={vark:[15,16],rusk:[19,21],gorv:[15],serin:[15],kesh:[19,21],tor:[15],vela:[15,23],rider:[15]}
export function smith(g:Forge,t:Theme,who:Hero,arm:number){
  const {plain,fine}=g
  // Authored facets need no resampling, and a weapon is a small share of him.
  g.plain=true;g.fine=false
  for(const joint of who==='vark'?[15,16]:[15]){g.joint=joint;made[who][arm-1](g,t)}
  g.plain=plain;g.fine=fine
}
/** Where a weapon strikes, in the frame of its joint: across and along. */
export const tips:Record<Hero,[x:number,y:number][]>={vark:[[.236,.676],[.27,.72],[.32,.8]],rusk:[[0,.804],[0,.63],[0,1.05]],gorv:[[.32,.86],[.215,1.18],[.36,.88]],
 serin:[[.141,.968],[.115,1.21],[0,.885]],kesh:[[0,.804],[0,.64],[0,1.08]],tor:[[.231,.828],[.212,.8],[.27,1.03]],vela:[[0,1.106],[0,1.2],[0,1.56]],rider:[[0,2.38],[0,2.13],[0,2.73]]}
