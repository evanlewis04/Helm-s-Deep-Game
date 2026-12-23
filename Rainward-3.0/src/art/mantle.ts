import { Forge, color, tint, type C, type V } from './mesh'
import { type Theme, bone, grain, oldGold, strap } from './livery'
import { gateMark } from './gorvath'
import { patch, mark, ray, path, type Map2 } from './trim'
import { saffron, madder } from './finery'

const { abs, min, max, cos, sin, pow }=Math
const wedge=(u:number,x:number,w:number)=>max(0,1-abs(u-x)/w)

/** A continuous, two-sided mantle crosses two rigid joints. Shoulder pleats,
 * woven borders, patched cuts, asymmetric hems and earthen staining belong
 * to individual companies. The shield and quiver remain separate rigid gear. */
export function mantle(g:Forge,t:Theme){
  const {who,foe,cloth,trim,dark,ranger,veil,king,rider}=t
  if(t.climber||t.goblin||t.troll)return
  const courier=who==='runner',raider=t.assault&&!t.bowman,warlord=t.warlord,tor=who==='tor',captain=who==='vark'
  const length=king?.697:veil?.826:rider?.524:tor?.332:ranger?.365:courier?.227:t.pike?.383:t.hillman?.33:t.mauler?.26:who==='raider'?.239:raider?.298:captain?.439:warlord?.56:.405
  const breadth=courier?.52:ranger?.867:veil?1.14:king?1.055:rider?1.13:t.width
  const edge=foe?tint(bone,.8):rider||veil?dark:trim
  const ground=foe?color(0x361d17):color(0x2d2921)
  const fabric=who==='raider'?color(0x402723,-.2):courier?color(0x943b20):rider?saffron:t.pike?tint(cloth,.702):cloth
  const n=g.near?32:g.far?3:8,m=g.near?12:g.far?2:4
  const damage=(u:number)=>{
    const tooth=.012*abs(sin(41*u+.77))+.007*sin(83*u+2)
    if(courier)return tooth+.069*wedge(u,.35,.095)+.031*sin(29*u)+.037*u
    if(raider||captain||warlord)return tooth+(raider?.084*(1-u):.082*u)+.043*abs(sin(19*u+.5))+
      .113*wedge(u,.25,.041)+.083*wedge(u,.6875,.057)+.064*wedge(u,.78,.033)
    if(king)return tooth+.153*wedge(u,.415,.064)+.061*wedge(u,.844,.047)+.093*u+.047*abs(2*u-1)**2
    if(veil)return .081*wedge(u,.1875,.051)+.081*wedge(u,.8125,.051)+.107*abs(2*u-1)**2
    if(rider)return .163*wedge(u,.5,.226)+.081*abs(2*u-1)**2+.034*abs(cos(10*Math.PI*u))
    if(ranger)return tooth+.137*u+.024*sin(13*u)+.041*wedge(u,.344,.052)
    if(tor)return tooth+.063*wedge(u,.6875,.043)+.041*abs(2*u-1)
    return tooth+.068*u+.043*wedge(u,.21875,.039)+.094*wedge(u,.75,.037)+.037*wedge(u,.90625,.045)
  }
  const place=(u:number,h:number,depth=0):V=>{
    g.joint=h>1?18:17
    const x=2*u-1,k=abs(x),d=max(0,h-1),a=min(1,3.46*h)
    const spread=(.174+.051*a+.039*h)*breadth
    const swing=courier?-.093:ranger?-.093:raider?.045:king?.014:tor?-.012:.011
    const wav=.019*sin(22*u+.42+h*.29)+.009*sin(39*u-.63-h*.14)+.005*cos(u*7+h)
    const tip=(.035*x*x+damage(u))*pow(d,4)
    return [x*spread+swing*h+.007*sin(h*3+u),-.471*min(1,h)-length*d+tip+.026*(1-k)*(1-a),
      -.025-.014*a+wav*(.47+h*.4)+.045*(1-a)*x*x+.012*k*k-depth+
        (foe&&!courier?.023*(1-a):0)]
  }
  const field=(u:number,v:number):V=>place(u,v*2)
  const inside=(u:number,v:number):V=>place(u,v*2,-.0055)
  const dye=(u:number,v:number):C=>{
    const fold=sin(22*u+1.63+.58*v)
    const wear=(king?.493:veil?.165:rider?.307:captain||raider?.63:warlord?.4:.477)*pow(v,3.43)*(.814+.31*cos(39*u-v*11)+.144*sin(66*u))
    // Long runnels collect beneath the collar and in the pleats. A narrow
    // band of dry dye survives above the discoloured, waterlogged hem.
    const runnel=pow(.5+.5*sin(45*u+v*.84-.34*sin(9*v)),3.4)
    const damp=min(1,.65*runnel*(1-.46*v)+.62*pow(1-v,4)+.704*pow(v,6))
    const upper=.962+.133*fold+.063*cos(39*u)-.112*(1-min(1,v*8))-.217*damp
    const c=grain(tint(fabric,upper),u*8,v*1.812,.087)
    return [c[0]*(1-wear)+ground[0]*wear,c[1]*(1-wear)+ground[1]*wear,
      c[2]*(1-wear)+ground[2]*wear,c[3]+damp*.149]
  }
  patch(g,n,m,field,dye)
  if(!g.far)patch(g,n,m,inside,t.lining,true)
  if(g.lod===1&&!foe)patch(g,n,1,(u,v)=>place(u,1.889+v*.052,.007),tint(edge,.72))
  if(g.near){
    for(const d of [0,1]){
      patch(g,1,m,(u,v)=>u?field(d,v):inside(d,v),dark,!!d)
      const stripe=(u:number,v:number):V=>place((d?.927:.052)+.021*u,v*2,.0055)
      patch(g,1,m,stripe,(_u,v)=>tint(edge,.926-.506*pow(v,3)))
      if(king||veil)patch(g,1,m,(u,v)=>stripe(u*.49+(d?-1.061:1.8),v),edge)
    }
    patch(g,n,1,(u,v)=>v?field(u,1):inside(u,1),dark)
    if(!foe)patch(g,n,1,(u,v)=>place(u,1.901+v*.024,.006),tint(edge,king||veil?.893:.631))
    // The metal shoulder pins and chain lie on the rigid upper panel.
    if(!courier){
      const chain:V[]=[]
      for(let i=0;i<=12;i++)chain.push(place(.094+i*.0677,.079+.104*sin(i*Math.PI/12),.009))
      path(g,chain,t.hero?.006:.0046,foe?strap:tint(edge,.758),4)
      for(const i of [0,12])g.ball(chain[i],[.018,.018,.01],foe?oldGold:trim,6,3)
      if(king||tor||veil)for(const i of [3,6,9])g.ball(chain[i],[.009,.009,.009],edge,5,3)
    }
  }
  if(warlord&&!g.far){gateMark(g,place);if(g.near)for(const s of [.08,.9])patch(g,1,m,(u,v)=>place(s+.02*u,.12+v*1.7,.006),tint(color(0xb58a45),.8))}
  else if(!g.far&&!courier){
    const symbol:Map2=(x,y)=>place(.5-.312*x,.543-.296*y,g.near?.011:.016)
    if(g.near){
      mark(g,symbol,edge,foe,true,true)
      if(!foe)for(const k of [-1,1]){
        for(let i=0;i<3;i++)ray(g,symbol,edge,k*(.78-.12*i),-.453-.187*i,.184,.025,-k*.55)
      }
    }else if(foe){
      for(const k of [-1,1])ray(g,symbol,edge,.411*k,0,.84,.143,k*.4)
    }else{
      ray(g,symbol,edge,0,0,1.06,.114)
      ray(g,symbol,edge,0,.1,.57,.131,Math.PI/2)
      for(const k of [-1,1])ray(g,symbol,edge,0,.09,.58,.072,k*.83)
    }
  }
  if(g.near&&!warlord){
    if(rider){
      const silk=(side:number,i:number,u:number,v:number):V=>
        place(.5+side*(.106+.25*u+.038*i),1.536-.521*u+.127*i+.082*v,.011)
      for(const s of [-1,1])for(let j=0;j<3;j++)patch(g,7,1,(u,v)=>silk(s,j,u,v),j===1?cloth:edge,s<0)
      patch(g,n,1,(u,v)=>place(u,1.806+.061*v,.006),cloth)
      for(const s of [-1,1]){
        const arc:V[]=[]
        for(let j=0;j<=11;j++){
          const a=j*Math.PI/11
          arc.push(place(.5+.361*s*sin(a),.529-.371*cos(a),.014))
        }
        path(g,arc,.006,cloth,4)
      }
    }else if(king||veil){
      const thread=veil?trim:edge
      // A lance with split fletching descends from the crest.
      patch(g,1,6,(u,v)=>place(.488+u*.024,.883+v*.706,.011),thread)
      for(let i=0;i<3;i++)for(const side of [-1,1]){
        patch(g,2,3,(u,v)=>place(.502+side*(.174-.044*i)*v,1.296+i*.135-.166*v+.033*u,.009),
          tint(thread,1-.111*i),side>0)
      }
      for(const side of [-1,1])for(let j=0;j<4;j++){
        const gem:Map2=(x,y)=>place((side<0?.153:.847)-.022*x,1.109+j*.176-.065*y,.007)
        ray(g,gem,thread,0,0,1,.69)
      }
    }else if(tor||ranger){
      const thread=tor?tint(trim,.87):color(0xb45531)
      for(const side of [-1,1]){
        patch(g,9,2,(u,v)=>place(.5+side*.436*u,1.612-.24*u+.17*v,.007),
          thread,side<0)
        patch(g,9,1,(u,v)=>place(.5+side*.436*u,1.523-.24*u+.025*v,.007),
          tint(edge,.7),side<0)
      }
      if(tor){
        for(const s of [-1,1])patch(g,7,1,(u,v)=>place(.5+s*.436*u,1.206-.179*u+.236*v,.011),madder,s<0)
        for(let i=-3;i<=3;i++)ray(g,(x,y)=>place(.5-.114*i-.037*x,1.316-.059*abs(i)-.133*y,.016),trim,0,0,.68,.54)
      }
    }else if(!courier){
      // A field repair over a crossed cut. Large enough to read in pursuit.
      const x=foe?.684:.162,h=foe?1.119:1.223
      patch(g,5,3,(u,v)=>place(x+.081*u+.137*v,h-.074*u+.239*v,.007),
        foe?color(0x582421):color(0x1d4650))
      for(let i=0;i<4;i++){
        const a=i*.037
        patch(g,1,2,(u,v)=>place(x-.012+a+.017*u+.103*v,h+.011+i*.056-.023*u-.049*v,.012),
          tint(foe?bone:edge,.727))
      }
      if(!foe){
        for(let i=0;i<2;i++)patch(g,6,1,(u,v)=>place(.663+.271*u,1.56-.255*u+.084*i+.036*v,.008),
          tint(edge,.719))
      }else{
        for(let i=0;i<3;i++){
          const slash:Map2=(u,v)=>place(.169+.079*i-.038*u,1.285+.129*i-.214*v,.008)
          ray(g,slash,tint(edge,.728),0,0,.977,.707,-.224)
        }
      }
    }
  }
  g.rebase(18,0,.471,0)
}
