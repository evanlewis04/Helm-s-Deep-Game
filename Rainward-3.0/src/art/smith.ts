import {color,tint,TAU,type V,type Forge} from './mesh'
import {type Theme,grain,leather,strap,hide,mail,oldGold,oak,HAIR} from './livery'
import {patch,path,plaque,ray} from './trim'
import {lock,pelt} from './fibre'

const {sin,cos,abs,pow,PI}=Math
const russet=color(0xa25730,HAIR),wine=color(0x773322),black=color(0x323b41,.74)
const bronze=color(0x956038,.59),rivet=color(0xe7b473,.73)
const oct=(v:number)=>Math.sign(v)*pow(abs(v),.714)

export function smithHead(g:Forge,t:Theme){
  const n=g.near?24:8
  // Squared conical helm, projecting brow and hinged flared cheek pieces.
  const crown=(a:number,r:number,z:number,y:number):V=>
    [r*oct(sin(a)),y-.026*abs(sin(a))**2-.085*Math.max(0,-cos(a)),z*oct(cos(a))-.004]
  const band=(y:number,r:number,z:number,h:number,dye=bronze)=>{
    g.loft([[y,r,z],[y+h,r+.001,z+.002]],(a,k)=>grain(dye,3*a,k,.26),n,false,(_,a,j)=>crown(a,r+.001*j,z+.002*j,y+h*j))
  }
  g.loft([[.166,.114,.15],[.208,.115,.146],[.227,.11,.129],[.281,.086,.092],[.302,.048,.054],[.309,.025,.036]],
    (a,j)=>grain(j===3?black:j===2?t.plate:t.shadow,a,j,.23),n,'top',([x,y,z],a,j)=>
      [x?abs(x/sin(a))*oct(sin(a)):0,y-(1-j*.2)*(.026*sin(a)**2+.085*Math.max(0,-cos(a))),z-.008+.008*Math.cos(4*a)])
  band(.171,.121,.158,.034,black)
  band(.201,.12,.156,.008,t.trim)
  band(.17,.123,.161,.009)
  for(const s of [-1,1]){
    g.basis([s*.111,.111,.004],[.41,0,-.912*s],[0,1,0],[s*.912,0,.41],()=>{
      plaque(g,[[-.054,-.071],[.013,-.106],[.064,-.073],[.069,.037],[.042,.066],[-.072,.036]],.011,.019,black)
      if(!g.near)return
      plaque(g,[[-.042,-.067],[.012,-.089],[.054,-.06],[.057,.018],[-.043,.017]],.015,.005,bronze)
      for(let i=0;i<3;i++)ray(g,(x,y)=>[x,y,.017],black,-.018+i*.023,-.034,.028,.005,.23*s)
      g.beam([0,.021,.006],[0,.021,.03],.028,t.trim,8,.02)
      g.beam([0,.021,.03],[0,.021,.036],.012,t.shadow,6)
    })
  }
  if(!g.near){
    g.loft([[-.193,.024,.02,.193],[-.128,.057,.044,.189],[-.028,.086,.052,.133],[.071,.074,.042,.078]],
      (a,j)=>j===1?t.trim:t.hair,7)
    return
  }
  for(let i=-9;i<=9;i++){
    const a=i*PI/10,c=crown(a,.123,.164,.182)
    g.basis(c,[cos(a),0,-sin(a)],[0,1,0],[sin(a),0,cos(a)],()=>{
      plaque(g,[[-.011,0],[0,-.012],[.011,0],[0,.012]],.003,.005,i%2?bronze:rivet)
    })
  }
  for(const s of [-1,1]){
    path(g,[[.09*s,.167,.112],[.086*s,.222,.11],[.068*s,.278,.073],[.051*s,.299,.031],[.032*s,.292,-.066],[.014*s,.249,-.117]],
      [.013,.012,.009,.009,.007,.004],bronze,6)
    for(let i=0;i<3;i++){
      const x=s*(.041+.018*i)
      path(g,[[x*.39,.314-.009*i,.047],[x,.268,.114-.009*i],[s*.017,.211,.152]],
        [.002,.007,.002],t.trim,4)
    }
  }
  plaque(g,[[-.014,.182],[-.0062,.131],[0,.119],[.0062,.131],[.014,.182],[0,.236]],.165,.024,bronze)
  ray(g,(x,y)=>[x,y,.173],t.trim,0,.179,.049,.007)
  // A dense fan of individual curled lengths over three braided cores.
  for(const s of [-1,1]){
    for(let i=0;i<21;i++){
      const q=i/20,j=Math.sin(71.52*i+s),x=s*(.005+.078*q)
      const z=.129-.063*q*q+.004*j
      const bottom=-.236+.104*q+.027*j
      const pts:V[]=[[x,.058+.039*q,z-.023],[x*1.02+s*.005*j,.024+.031*q,z+.015],
        [x*1.19-s*.01*j,-.025+.019*q+.009*j,z+.053],[x*1.07+.013*j,-.073+.018*q,z+.082],
        [x*.86,-.131+.046*q,z+.094],[x*.81-.012*j,bottom+.021,z+.09],[x*.87+.006*j,bottom,z+.074]]
      lock(g,pts,[.008,.014,.017,.017,.015,.009,.0004],tint(i%6?russet:t.hair,.794+.197*j),.41,5)
    }
    // Curling guard hairs. The lower ends separate over the three
    // braids and taper to a wet point above the ferrules.
    for(let i=0;i<36;i++){
      const a=i*2.391+s*3.71,j=sin(a),q=(i+.3)/36,x=s*(.005+.076*q)
      const z=.129-.062*q*q+.0032*j
      const f=.0038*sin(a*2.9)
      const p:V[]=[[x,.054+.028*q,z-.011],[x+s*f,.027+.034*q,z+.022],
        [x*1.088-.009*j,-.015+.022*q,z+.058+f],
        [x*1.02+.006*j,-.055+.028*q+.012*j,z+.093],
        [x*.948+.008*cos(a),-.092+.036*q+.016*j,z+.118],
        [x*.811+.014*j,-.148+.039*q+.018*j,z+.128],
        [x*.836+.009*j,-.167+.051*q+.009*j,z+.114+f]]
      const r=.0025+.0011*sin(a*4.11)
      lock(g,p,[.00005,.69*r,r,r,.81*r,.39*r,.00003],tint(i%4?t.hair:russet,1.19+.43*j),.47,3)
    }
    for(let i=0;i<7;i++){
      const y=.0838-i*.00143
      lock(g,[[.001*s,y+.0011*cos(i),.125],[s*.024,y-.002,.134+.003*sin(i)],[s*.055,y-.016-.005*sin(i),.13+.004*cos(i)],[s*.077,y-.039,.121],
        [s*.084,y-.068,.114],[s*(.081+.002*i),y-.081-.004*i,.143]],
        [.001,.005,.006,.009,.006,.0001],tint(russet,1.19-.09*i),.46,4,[0,1,0])
    }
  }
  for(let j=-1;j<=1;j++){
    const h=.051*abs(j),z=.21-.015*abs(j)
    const p=(y:number,d=0):V=>[j*.054,y+h,z+d]
    for(let s=0;s<3;s++){
      const pts:V[]=[],width:number[]=[]
      for(let i=0;i<=12;i++){
        const a=TAU*(s/3+i/8),t=i/12
        pts.push([j*(.068-.024*t)+.012*sin(a),-.044-.134*t+h,.208-.016*abs(j)+.021*t+.01*cos(a)])
        width.push(.012-.004*t)
      }
      path(g,pts,width,tint(russet,.72+.127*s),4)
    }
    g.beam(p(-.181,.012),p(-.137,.011),.021,bronze,9,.028)
    for(const y of [-.181,-.146])g.beam(p(y,.012),p(y+.009,.012),y<-.155?.025:.028,rivet,9)
    ray(g,(x,y)=>[x+j*.054,y+h,z+.04],wine,0,-.158,.013,.008)
  }
}

export function smithSuit(g:Forge,t:Theme){
  g.joint=0
  const n=g.near?20:8
  g.loft([[-.144,.247,.157],[-.048,.251,.161],[.143,.218,.159]],t.dark,n,false)
  g.joint=1
  g.loft([[.023,.217,.165],[.182,.23,.184],[.345,.278,.196],[.432,.272,.18],[.541,.153,.12]],
    (a,j)=>grain(j>2?strap:mail,a,j,.24),n)
  // Riveted, fluted lames fan apart at the waist.
  for(let k=0;k<(g.near?6:3);k++){
    const step=g.near?.054:.103,y=.091+step*k,w=.242+.041*sin(k*step*5.3),d=.189+.03*sin(k*step*5)
    g.loft([[y,w,d],[y+.014,w+.003,d+.004],[y+step+.025,w-.003,d-.013]],
      (a,i)=>grain(i===0?(k%2?bronze:t.shadow):tint(black,1.27+.16*k),a,i,.278),n,false,([x,y,z],a)=>
        [x,y-.029*cos(2*a)-.018*abs(cos(a)),z+.004*cos(a*10)])
    if(g.near)for(const s of [-1,1])for(const a of [.23,.64,1.071,1.49]){
      const x=sin(a)*w*s,z=cos(a)*(d+.009),h=y-.029*cos(a*2)-.018*abs(cos(a))
      g.ball([x,h+.027,z],[.008,.008,.007],oldGold,5,3)
    }
  }
  g.loft([[.407,.239,.204],[.461,.269,.211],[.515,.24,.18],[.567,.167,.124]],
    (a,j)=>grain(j===1?wine:j===2?strap:t.dark,a,j,.23),n,false)
  g.loft([[.002,.253,.196],[.012,.262,.2],[.074,.256,.196],[.097,.239,.191]],(a,j)=>j===1?bronze:leather,n,false)
  if(!g.near)return
  pelt(g,(a,k)=>[(.246+.018*k)*sin(a),.548-.028*k,(.177+.014*k)*cos(a)],.08,color(0x5b4a3d,HAIR),3,32,.58,TAU-1.16)
  for(const s of [-1,1]){
    const f=(u:number,v:number,d=0):V=>{
      const x=s*(.121+.06*u+.043*v)
      return [x,.055+.43*v,.209+.018*sin(PI*v)-1.358*x*x+d]
    }
    patch(g,3,9,f,(u,v)=>grain(wine,u,v,.21),s<0)
    for(const x of [.047,.853])patch(g,1,9,(u,v)=>f(x+u*.086,v,.004),bronze,s<0)
    for(let k=0;k<5;k++)g.ball(f(.5,.167*k+.113,.005),[.012,.012,.009],rivet,6,4)
    for(let k=0;k<5;k++){
      const a=.29+.289*k
      g.beam([.251*s*sin(a),.044,.196*cos(a)],[.266*s*sin(a),.044,.21*cos(a)],.012,bronze,6)
    }
  }
  plaque(g,[[-.066,.029],[-.041,.001],[.04,.001],[.066,.029],[.066,.065],[.04,.09],[-.04,.09],[-.066,.064]],.216,.027,bronze)
  ray(g,(x,y)=>[x,y,.225],t.dark,0,.044,.049,.036,PI/2)
  ray(g,(x,y)=>[x,y,.228],rivet,0,.044,.028,.013,PI/2)
}

export function smithArm(g:Forge,t:Theme,j:number){
  g.joint=3+j*3
  const n=g.near?14:7,s=j?-1:1
  g.loft([[-.342,.079,.086],[-.167,.104,.119],[-.016,.119,.128],[.054,.091,.071]],mail,n)
  const count=g.near?4:2
  for(let i=0;i<count;i++){
    const k=i/(count-1),h=-.214+.144*k,r=.128+.031*k
    g.loft([[h,r,.154+.02*k],[h+.021,r+.004,.158+.02*k],[h+.088,.124,.138],[h+.139,.081,.091]],
      (a,l)=>grain(l===0||l===3?bronze:i%2?t.plate:black,a,l,.25),n,true,
      ([x,y,z],a)=>[x+.014*s,y-.028*s*sin(a)-.021*abs(cos(a)),z])
  }
  if(g.near){
    for(let i=-2;i<=2;i++){
      const a=.481*i
      g.ball([s*(.018+.161*cos(a)),-.077+.021*sin(2*a),.181*sin(a)],[.011,.01,.011],rivet,6,3)
    }
    g.basis([s*.178,-.018,0],[0,0,-s],[0,1,0],[s,0,0],()=>{
      plaque(g,[[-.099,-.037],[0,-.103],[.101,-.037],[.088,.038],[0,.067],[-.088,.038]],.019,.05,bronze)
      for(let i=-1;i<=1;i++)ray(g,(x,y)=>[x,y,.031],black,i*.042,-.004,.044,.013,.29*i)
    })
  }
  g.joint++
  g.loft([[-.316,.057,.065],[-.123,.083,.095],[.022,.078,.078]],leather,n)
  for(let i=0;i<(g.near?5:1);i++){
    const h=-.28+.052*i,r=.073+.005*i
    g.loft([[h,r,r+.008],[h+.018,r+.004,r+.013],[h+(g.near?.078:.214),r,r+.009]],(a,k)=>grain(k?black:bronze,a,k,.22),n,false)
  }
}

export function maul(g:Forge,t:Theme){
  if(g.far){
    g.loft([[-.234,.032,.032],[.76,.034,.034]],oak,3,false)
    g.box([0,.709,0],[.438,.181,.17],t.plate)
    return
  }
  const n=g.near?10:5
  g.beam([0,-.282,0],[0,.803,0],.027,oak,n,.034)
  // Stock, cheeks, and the tapered peen are separate from the bright face.
  g.basis([0,.708,0],[0,-1,0],[1,0,0],[0,0,1],()=>{
    g.loft([[-.256,.019,.041],[-.201,.042,.053],[-.102,.087,.063],[.1,.109,.088],[.148,.088,.076],[.182,.093,.084],[.207,.115,.103],[.23,.116,.104],[.242,.103,.093]],
      (a,k)=>grain(k>6?t.edge:k===5||k===2?bronze:black,a,k,.378),8,true,([x,y,z],a,i)=>
        [x,y-(i<3?.039*abs(y)*5:0),z],PI/8)
  })
  if(!g.near)return
  for(let k=0;k<12;k++){
    const y=-.245+k*.042
    g.loft([[y,.031,.031],[y+.03,.031,.031]],k%3?leather:hide,8,false,([x,y,z],a)=>[x,y+.018*sin(a),z])
  }
  for(const s of [-1,1]){
    g.basis([0,.699,.088*s],[s,0,0],[0,1,0],[0,0,s],()=>{
      plaque(g,[[-.09,0],[0,-.088],[.09,0],[0,.097]],.012,.029,bronze)
      plaque(g,[[-.069,0],[0,-.065],[.064,0],[0,.069]],.021,.011,t.shadow)
      for(let j=-1;j<=1;j++)ray(g,(x,y)=>[x,y,.026],rivet,j*.024,0,j?.028:.055,.009,.151)
    })
  }
  g.beam([0,.406,0],[0,.684,0],.036,black,8,.061)
  for(const y of [-.286,.253,.516,.566,.805])g.beam([0,y,0],[0,y+.031,0],y>.4?.053:.037,bronze,8)
  g.beam([0,-.299,0],[0,-.278,0],.044,t.edge,8)
}
