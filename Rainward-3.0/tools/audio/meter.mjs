/** BS.1770 loudness for two Float32Arrays. Integrated (gated), the loudest
 * three seconds, the loudest 400 ms and the sample peak in dB. */
export function loudness(L,R,rate){
 const biquad=(x,b0,b1,b2,a1,a2)=>{
   const y=new Float64Array(x.length);let x1=0,x2=0,y1=0,y2=0
   for(let i=0;i<x.length;i++){const v=x[i],o=b0*v+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=v;y2=y1;y1=o;y[i]=o}
   return y
 }
 const shelf=()=>{
   const g=3.999843853973347,q=.7071752369554196,k=Math.tan(Math.PI*1681.974450955533/rate),vh=10**(g/20),vb=vh**.4996667741545416,a=1+k/q+k*k
   return [(vh+vb*k/q+k*k)/a,2*(k*k-vh)/a,(vh-vb*k/q+k*k)/a,2*(k*k-1)/a,(1-k/q+k*k)/a]
 }
 const high=()=>{const q=.5003270373238773,k=Math.tan(Math.PI*38.13547087602444/rate),a=1+k/q+k*k;return [1,-2,1,2*(k*k-1)/a,(1-k/q+k*k)/a]}
 const hop=Math.round(rate*.1),n=Math.floor(L.length/hop),e=new Float64Array(n);let peak=0
 for(const ch of [L,R]){
   const y=biquad(biquad(ch,...shelf()),...high())
   for(let i=0;i<n;i++){let s=0;for(let j=i*hop;j<(i+1)*hop;j++){s+=y[j]*y[j];peak=Math.max(peak,Math.abs(ch[j]))}e[i]+=s/hop}
 }
 const db=v=>+(-.691+10*Math.log10(v+1e-12)).toFixed(1)
 const slide=w=>{const o=[];for(let i=0;i+w<=n;i++){let s=0;for(let j=i;j<i+w;j++)s+=e[j];o.push(s/w)}return o}
 const mean=a=>a.reduce((s,v)=>s+v,0)/Math.max(1,a.length)
 const m=slide(4),gate=m.filter(v=>v>10**(-6.9309)),loud=gate.filter(v=>v>mean(gate)*.1),short=slide(30)
 return {integrated:db(mean(loud)),short:db(Math.max(0,...short)),moment:db(Math.max(0,...m)),peak:+(20*Math.log10(peak+1e-9)).toFixed(1)}
}
