/** Original impact instruments. Synthesize once during loading, before the
 * first player gesture. Each partial is a damped oscillator excited by the
 * same contact. Inharmonic tails separate iron, wood, leather and string. */
export const rate=32000
type Mode=[hz:number,amplitude:number,decay:number]
interface Strike{
 length:number
 tones:Mode[]
 noise:number
 grit:number
 attack:number
}
const voices={
 cut:{length:.415,noise:.87,grit:.62,attack:.0014,
   tones:[[122,.76,.041],[217,.79,.021],[467,.43,.028],[667,.34,.024],[1184,.51,.048],[1648,.28,.076],[3123,.15,.029],[5400,.12,.021]]},
 bind:{length:.47,noise:.76,grit:.49,attack:.0014,
   tones:[[82,.83,.047],[151,.73,.075],[278,.84,.059],[446,.48,.037],[749,.41,.043],[1063,.25,.041],[1471,.23,.086],[2647,.21,.102]]},
 parry:{length:1.03,noise:.68,grit:.71,attack:.0012,
   tones:[[172,.71,.055],[354,.42,.052],[541,.17,.07],[849,.37,.141],[1239,.44,.24],[1245.3,.36,.125],[1956,.26,.166],[2728,.17,.169],[3646,.12,.101],[4483,.11,.071],[5567,.1,.047]]},
 heavy:{length:.74,noise:.94,grit:.29,attack:.0021,
   tones:[[59,.77,.095],[82,.61,.078],[125,.77,.066],[183,.69,.056],[307,.48,.052],[371,.4,.077],[511,.27,.063],[791,.19,.052],[1306,.14,.027],[2356,.09,.063]]},
 step:{length:.254,noise:.82,grit:.36,attack:.0034,
   tones:[[101,.77,.026],[143,.69,.027],[317,.53,.023],[634,.32,.024],[829,.11,.025],[1447,.16,.013],[3640,.12,.021]]},
 hoof:{length:.291,noise:.51,grit:.27,attack:.0013,
   tones:[[84,.74,.031],[137,.66,.039],[361,.51,.023],[574,.38,.036],[728,.51,.023],[811,.53,.027],[1523,.34,.038],[2842,.15,.027]]},
 rung:{length:.235,noise:.46,grit:.39,attack:.0028,
   tones:[[196,.68,.041],[327,.94,.025],[647,.31,.037],[946,.39,.028],[2215,.13,.024]]},
 string:{length:.69,noise:.4,grit:.73,attack:.0015,
   tones:[[164,.59,.082],[189,.44,.044],[329,.77,.076],[492,.26,.126],[662,.27,.058],[831,.19,.033],[1164,.22,.038],[1532,.14,.027],[2711,.13,.067]]},
 buckle:{length:.31,noise:.54,grit:.78,attack:.0015,
   tones:[[1421,.35,.024],[1853,.31,.044],[2169,.42,.038],[3247,.3,.05],[5413,.24,.021],[7138,.16,.014]]},
 drum:{length:1.29,noise:.44,grit:.16,attack:.004,
   tones:[[48,.86,.179],[62,.48,.17],[77,.46,.083],[104,.39,.054],[141,.24,.15],[196,.22,.062],[247,.21,.036],[291,.19,.041],[738,.13,.035]]},
} satisfies Record<string,Strike>
export type Voice=keyof typeof voices
export const voiceKeys=Object.keys(voices) as Voice[]

export function synth(name:Voice){
 const v=voices[name]
 const n=Math.round(v.length*rate),wave=new Float32Array(n)
 let state=718291777
 const noise=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return state/2147483648}
 for(const [hz,amp,seconds] of v.tones){
   const decay=Math.exp(-1/(rate*seconds))
   const a=Math.PI*2*hz/rate,co=2*decay*Math.cos(a),r2=decay*decay
   const phi=noise()*Math.PI
   let x=amp*Math.sin(phi),y=amp*Math.sin(phi-a)/decay
   const end=Math.min(n,Math.ceil(seconds*7.5*rate))
   for(let i=0;i<end;i++){
     const z=co*x-r2*y
     wave[i]+=z;y=x;x=z
   }
 }
 let damp=0,body=0,peak=.01,edge=0
 for(let i=0;i<n;i++){
   const t=i/rate
   damp+=.067*(noise()-damp)
   body+=.24*(noise()-body)
   edge+=.58*(noise()-edge)
   const grains=v.grit*edge+1.34*body+3.5*(1-v.grit)*damp
   const impact=Math.exp(-t/.029)+.56*Math.exp(-t/.008)
   const envelope=Math.min(1,t/v.attack,(v.length-t)/.021)
   const out=envelope*Math.tanh(.64*(wave[i]+grains*v.noise*impact))
   peak=Math.max(peak,Math.abs(out));wave[i]=out
 }
 const scale=.93/peak
 for(let i=0;i<n;i++)wave[i]*=scale
 return wave
}

export function strikeBank(c:BaseAudioContext){
 const bank={} as Record<Voice,AudioBuffer>
 for(const key of voiceKeys){
   const wave=synth(key)
   const buffer=bank[key]=c.createBuffer(1,wave.length,rate)
   buffer.getChannelData(0).set(wave)
 }
 return bank
}
