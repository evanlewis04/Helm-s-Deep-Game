/**
 * Additional reproducible stress cases beyond the matched walking routes.
 * Used by camera.mjs --extended. Includes close aiming, attacks and cancelling
 * the dawn glance. The last control is applied directly to Director.freeLook.
 */
import assert from 'node:assert/strict'
export function challenge({prepare,makeView,sample,neutral,STEP,STAIRS}){
  const install=(b,x,z,yaw,pitch,role)=>{
    if(role)b.deployPlayer('order',role)
    b.place(b.player,x,z)
    assert.ok(Math.hypot(b.player.x-x,b.player.z-z)<.05,'Bad camera start '+[x,z])
    b.player.yaw=b.player.oldYaw=b.faceYaw=yaw
    b.facePitch=pitch
    const v=makeView()
    return v
  }
  const full=Math.PI
  const nearGate=[[23.02,-2.97],[23.01,.59],[24.54,.59],[24.48,2.88],[27,-1.08],[26.33,3.11],[31.29,3.12]]
  const nearStones=[[-16.87,.8],[-9.14,-5.2],[-13,3.65],[-18.26,.09],[-7.58,-4.89]]
  const nearRail=[[-.4,-29],[.5,-29],[12.72,-32.1],[18.98,-31.97],[19.75,-24.59]]
  const nearStairs=STAIRS.flatMap(x=>[[x+2.39,-20.53],[x-2.39,-5.15],[x,-9]])
  for(const [phase,kind,points] of [
    ['wall','aim at gate',nearGate],['breach','aim at rubble',nearStones],
    ['wall','aim at rail',nearRail],['wall','aim at stair',nearStairs],
  ]){
    const b=prepare(phase)
    for(const [x,z] of points)for(const pitch of [-.45,.22,.81]){
      const v=install(b,x,z,0,pitch,'kesh')
      for(let i=0;i<90;i++){
        b.faceYaw=i*STEP*2.14
        sample(kind,v,b,i>=6&&i<77)
      }
    }
  }
  for(const x of STAIRS)for(const offset of [-2.34,0,2.34])for(const yaw of [full-.42,full,full+.42]){
    const b=prepare(),v=install(b,x+offset,-5.46,yaw,.33,'kesh')
    for(let i=0;i<59;i++){
      b.step({...neutral(yaw,.33),secondary:i===1})
      if(i===2)assert.equal(b.player.flight?.type,'slide')
      sample('shield slide',v,b,i>15&&i<39)
    }
  }
  for(const [x,z,yaw] of [[-30,1.78,full/2],[-21,-4.64,-full/2],[-16.4,-6.27,0],[23.67,-7.8,0]]){
    for(const pitch of [-.22,.25,.6]){
      const b=prepare(x===-16.4?'breach':'wall'),v=install(b,x,z,yaw,pitch,'kesh')
      for(const d of [2.5,4.6,6.8]){
        const u=b.create('raider',x+Math.sin(yaw)*d,z+Math.cos(yaw)*d,'refuge')
        u.shield=0;u.fixed=true
      }
      for(let i=0;i<57;i++){
        b.step({...neutral(yaw,pitch),ability:i===1})
        if(i===2)assert.equal(b.player.flight?.type,'leap')
        sample('vault',v,b,i<4||i>42)
      }
    }
  }
  for(const [x,z,yaw] of [[23.67,-5,0],[27,-4,0],[-16.53,-7,0],[10,-17,0],[-26,-2,0]]){
    const b=prepare(x===-16.53?'breach':'wall','ash')
    for(const pitch of [-.22,.28,.57]){
      const v=install(b,x,z,yaw,pitch,'vark')
      for(let i=0;i<33;i++){
        b.step({...neutral(yaw,pitch),ability:i===1})
        if(i===2)assert.equal(b.player.flight?.type,'rush')
        sample('rush',v,b)
      }
    }
  }
  for(const yaw of [-1.46,-.42,.37,1.12,full])for(const mounted of [false,true]){
    const b=prepare('dawn'),v=install(b,21,43,yaw,.19)
    b.player.mounted=mounted
    for(let i=0;i<90;i++){
      if(i===52){v.releaseGlance?.(b);b.d.freeLook=true}
      b.step(neutral(b.faceYaw,b.facePitch))
      sample('cancel dawn view',v,b)
    }
  }
}
