import {r,carry as flow} from './rig'
import {tack} from './gait'
import type {Pose} from './types'

const {sin,cos,atan,sqrt,PI,max,min,abs,floor}=Math
const clamp=(x:number)=>min(1,max(0,x))
const ease=(v:number)=>{const x=clamp(v);return x*x*(3-2*x)}
const mix=(a:number,b:number,u:number)=>a+(b-a)*u

// The ladder is built with 22 rungs 425 mm apart. At full lift the toe is
// 94 mm above the ground and the rails tilt 0.199 rad into the wall.
const pitch=.199,base=.094+.171*cos(pitch),gap=.425*cos(pitch)
const run=Math.tan(pitch),cycle=gap*2,top=base+21*gap
export function rungPhase(y:number,start:number,j:number){
  const t=(y+start-base)/cycle+.5*j
  return t-floor(t)
}
export const rungSwing=(a:number)=>clamp((a-.516)/.484)
export function rungHeight(y:number,start:number,a:number,air:number){
  // The body advances smoothly. Subtract its exact rise during support,
  // then carry the free hand/foot two rungs while the opposite side bears.
  return min(top-y,start+cycle*(ease(air)-a))
}
export const rungDepth=(y:number,h:number)=>.34+(y+h-.094)*run-1.74*y/8.63

// All targets are in the pelvis's unscaled basis. Solve both leg targets
// before posing the pelvis, so the hip can lower to the reach limit instead
// of pulling the support foot across the ground. No per-actor allocations.
const feet=[0,1].map(()=>({x:0,y:0,z:0,pitch:0,yaw:0,roll:0,pole:0,knee:0}))

export function planFeet(p:Pose,k:number,hip:number,shift:number,s:number,runAmount:number,
                         fall:number,mounted:boolean,climb:boolean,slide:boolean,leap:number,
                         lunge:number,lateral:number,forward:number,dodge:number,
                         width:number,advance:number,pivot:number,vault:number,support:number){
  const scale=k*(p.scale??1)
  const sx=p.slopeX??0,sz=p.slopeZ??0,grade=abs(lateral*sx+forward*sz)
  const normalLength=sqrt(1+sx*sx+sz*sz)
  // Match the walk-to-run stride used by the fixed-step simulation.
  const step=mix(1.17,p.style===0?2.55:2.27,ease((s-.22)/.74))/scale*max(1,(p.scale??1)/1.1)
  const moving=ease((s-.019)/.218)
  const maxSpan=(.625+.198*runAmount)*(1-.222*abs(lateral))/(1+.546*grade)
  const stance=min(.572-.235*runAmount,maxSpan/step)
  const drive=PI*2
  let ceiling=hip
  for(let j=0;j<2;j++){
    const f=feet[j],side=j===0?1:-1
    let x=side*.16,y=.105,z=-.146*side,turn=side*(.203-.131*s+.62*fall)
    let angle=0,roll=0,pole=.17,knee=1
    if(mounted){
      tack.point(.398*side,-.369,.068)
      angle=-.103+tack.pitch
      const sole=-.105*sin(angle)+.069*cos(angle)
      x=mix((tack.x-shift)/k-sin(turn)*sole,side*.298/k,fall)
      y=hip+mix((tack.y-hip)/k+.105*cos(angle)+.069*sin(angle),-.794/k,fall)
      z=mix((tack.z+.04)/k-cos(turn)*sole,.028/k,fall)
      pole=.985-.71*fall
    }else if(climb){
      const h=p.ladderY
      if(h!==undefined){
        const a=rungPhase(h,.446,j),air=rungSwing(a),lift=sin(PI*air)
        const contact=rungHeight(h,.446,a,air),over=clamp(p.over||0)
        x=side*.173/scale
        y=(contact+.058+.041*lift)/scale+.105
        z=(rungDepth(h,contact)-.179*lift)/scale-.09
        angle=.41*lift;turn=.021*side;pole=1.641;knee=.46
        const land=ease(over*1.36)
        x=mix(x,side*.164,land)
        z=mix(z,j?.32:-.126,land)
        y=mix(y,.125+(j?.201:.32)*sin(PI*over),land)
        angle=mix(angle,j?-.081:.471,land*(1-ease((over-.611)/.389)))
        turn+=side*.151*land
      }else{
        // Approach before the climb link reaches the rail.
        x=side*.159;z=.147+.105*side*sin(drive*p.stride)
        y=.112+.14*max(0,side*cos(drive*p.stride));pole=.497
      }
    }else if(slide){
      // Authored in the plane of the board. Solve only after its basis is
      // known, so the lead foot stays planted on a descending staircase.
      x=.106*side;z=j?.198:-.269;y=j?.235:.333;angle=j?-.035:1.205;pole=j?.331:.272
    }else if(fall>0){
      x+=side*.177*fall;z=mix(z,.023,fall);y=mix(.105,hip-.793+side*.045,fall)
      angle=.21*fall;roll=side*.16*fall
    }else{
      const a=(p.stride+j*.5)%1,air=clamp((a-stance)/(1-stance))
      const wave=sin(PI*air),pull=sin(drive*air)
      // A cubic transfer has equal velocities at lift-off and touchdown.
      // During support the foot moves exactly one stride opposite the body.
      const sweep=moving*(step*(stance*.5-a+ease(air))-.096*max(0,pull)*runAmount)
      const shuffle=abs(lateral)*moving
      x=side*(.16-.05*s+width+.079*shuffle)+sweep*lateral-shift/k+.111*sx
      z=-side*(.146*(1-moving)+.114*shuffle)+sweep*forward+.123*sz
      pole+=lateral*.287*s
      turn+=lateral*(side*lateral>0?.593:.159)*moving
      angle=moving*(.323*wave+.528*max(0,pull)-.173*max(0,-pull))
      y+=moving*wave*(.083+.142*runAmount+.054*shuffle)
      if(pivot>0){
        // One step per quarter-turn. During stance the planted shoe
        // counter-rotates around the root, keeping its world facing and
        // position fixed. A quintic return has no velocity discontinuity
        // when reversing, including across the wrapped heading seam.
        const unit=PI*.5,t=p.heading!/unit+j*.5
        const q=t-floor(t),air=clamp((q-.619)/.381)
        const flight=air**3*(10+air*(-15+6*air)),lift=sin(PI*air)**2*pivot
        const offset=unit*pivot*(.3095-q+flight)
        const c=cos(offset)-1,h=sin(offset)
        const ox=side*(.16+width),oz=-.146*side
        x+=c*ox+h*oz
        z+=c*oz-h*ox
        y+=.073*lift
        pole+=.238*lift
        turn+=offset
        angle+=.151*lift
      }
      if(dodge>0){
        x+=dodge*(side*.061+.053*lateral*(side*lateral>0?1:-.35))
        z+=dodge*(-.192*side*forward+.026*side*lateral)
        pole+=dodge*side*.61
      }
      if(advance>=0){
        const q=1-s
        z+=j?.331*advance*q-lunge*q+.44*lunge*s:-.95*lunge
        if(j){
          const toe=sin(PI*advance)*q
          y+=.104*toe;angle-=.23*toe
        }
      }else z+=lunge*(j?.477:-.781)
      if(j===0&&lunge>0)angle+=lunge*.977
      if(leap>0){
        y+=leap*(j?.327:.473);z+=leap*(j?-.202:.178);angle+=.39*leap
      }
      if(vault>0){
        const transfer=.5+.5*support*side,airborne=1-transfer
        const swing=sin(PI*p.progress*(p.hops??1))*side
        x=mix(x,side*(.046+.13*airborne)-shift/k,vault)
        z=mix(z,-.047-.149*airborne+.284*swing,vault)
        y=mix(y,.105+.321*airborne+.153*leap*leap,vault)
        angle=mix(angle,.59*airborne+.139*leap,vault)
        turn=mix(turn,.072*side+.231*swing,vault)
        pole+=.324*vault*airborne
      }
      y+=max(0,.194*sin(angle),-.078*sin(angle))
      if(sx||sz){
        // The dominant ground tangent is along the shoe's heading. Roll
        // supplies the remaining normal component across the shoe.
        const st=sin(turn),ct=cos(turn),floorPitch=-atan(sx*st+sz*ct)
        angle+=floorPitch
        roll=atan((sx*ct-sz*st)*cos(floorPitch))
        y+=sx*(x+shift/k)+sz*(z+lunge+.061*forward*dodge)+.105*(normalLength-1)
      }
      const legLength=sqrt(max(.035,.849**2-(x-side*.099)**2-z*z))
      ceiling=min(ceiling,y+legLength)
    }
    f.x=x;f.y=y;f.z=z;f.pitch=angle;f.yaw=turn;f.roll=roll;f.pole=pole;f.knee=knee
  }
  // On an extreme attack across the edge of a slope, allow a short skid
  // instead of folding the body in half to satisfy a distant heel target.
  return max(hip-.214,ceiling)
}

/** Feet leave one stance for the next over the ground, not through it, so
 * they are blended by their height above the floor. */
export function plantFeet(bodyY:number,rootY:number,k:number,slide:boolean,p:Pose){
  if(slide){
    const a=p.slopeX||0,b=p.slopeZ||0
    const c=sqrt(1+b*b),n=sqrt(1+a*a+b*b),ramp=.117/c,offset=.178/n
    // x is across the route, y is its forward tangent, z is down the
    // normal. Set the boss's lowest point on the terrain under the boots.
    r.affine(20,0,-a*offset,offset+b*ramp-bodyY,ramp-b*offset,
      c/n,0,a/n, a/(c*n),b/c,-1/n, -a*b/(c*n),1/c,b/n)
  }
  for(let j=0;j<2;j++){
    const f=feet[j],i=9+j*3,side=j===0?1:-1
    const c=32+8*j
    if(slide)r.point(20,f.x,f.z,.178-f.y,0)
    else{r.X=f.x;r.Y=f.y-bodyY;r.Z=f.z}
    let x=r.X,y=r.Y,z=r.Z,pole=f.pole,knee=f.knee
    if(flow.on){
      x=flow.to(c,x);y=(flow.to(c+1,rootY+y*k)-rootY)/k;z=flow.to(c+2,z)
      pole=flow.to(c+6,pole);knee=flow.to(c+7,knee)
    }
    r.limb(i,0,side*.099,0,0,x,y,z,side*pole,.06,knee,.431,.421)
    if(slide){
      r.point(i+1,0,-.421,0,20)
      r.bone(i+2,20,r.X,r.Y,r.Z,f.pitch-PI*.5)
    }else r.bone(i+2,0,r.X,r.Y,r.Z,flow.to(c+3,f.pitch,true),flow.to(c+4,f.yaw,true),flow.to(c+5,f.roll,true))
  }
}
