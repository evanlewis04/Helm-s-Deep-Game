/** Record score and effects apart while a seeded bot fights in real time, then
 * weigh them with a BS.1770 meter. A normal match, default settings.
 * node tools/audio/mix.mjs [--file=old.html] [--side=ash] [--phase=wall] [--seconds=45] [--skip=8] [--mode=chronicle] [--sliders=volume,music,sfx] [--out=work/mix/name]
 * Needs a server on PORT (4191) unless --file is given. */
import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {loudness} from './meter.mjs'
const opt=(k,d)=>process.argv.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3)??d
const file=opt('file',''),side=opt('side','ward'),phase=opt('phase','wall'),seconds=Number(opt('seconds',45)),skip=Number(opt('skip',0)),mode=opt('mode','chronicle')
const out=opt('out','work/mix/'+(file?'before':'after')+'-'+side+'-'+phase)
mkdirSync(dirname(out),{recursive:true})
const base=file?pathToFileURL(resolve(file)).href:'http://127.0.0.1:'+(process.env.PORT||4191)+'/'
const browser=await chromium.launch({headless:true,channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--force_high_performance_gpu','--allow-file-access-from-files']})
try{
 const page=await browser.newPage({viewport:{width:960,height:540}})
 page.on('pageerror',e=>console.error('page:',e.message))
 await page.goto(base+'?'+new URLSearchParams({debug:1,auto:1,side,phase,mode,length:'full',replay:'match',seed:137,renderer:'webgl',preset:'low',aa:'off'}),{timeout:90000})
 await page.waitForFunction(()=>window.rainward?.ready&&rainward.sound.ready,null,{timeout:90000})
 await page.keyboard.press('y')
 await page.waitForFunction(()=>rainward.sound.ctx?.currentTime>.2,null,{timeout:20000})
 const sliders=opt('sliders','')
 if(sliders)await page.evaluate(v=>{const [volume,music,sfx]=v.split(',').map(Number);rainward.sound.settings({volume,music,sfx,mute:false},true)},sliders)
 if(skip)await page.waitForFunction(t=>rainward.sound.ctx.currentTime>t,skip,{timeout:skip*1000+20000})
 const tape=await page.evaluate(async seconds=>{
   const s=rainward.sound,c=s.ctx,rate=c.sampleRate
   const paths={music:[s.veil??s.orchestra],effects:s.stage?[s.stage]:[s.dry,s.verb],all:[s.bus]}
   const tapes={}
   for(const [k,nodes] of Object.entries(paths)){
     const p=c.createScriptProcessor(16384,2,2),parts=[]
     p.onaudioprocess=e=>{for(let ch=0;ch<2;ch++)parts.push(e.inputBuffer.getChannelData(ch).slice())}
     for(const n of nodes)n.connect(p)
     p.connect(c.destination);tapes[k]={p,parts,nodes}
   }
   const t0=rainward.b.time,cues=[]
   for(let t=c.currentTime;c.currentTime-t<seconds;){await new Promise(r=>setTimeout(r,250));const q=(s.score.cue??'')+' '+rainward.b.phase;if(q!==cues.at(-1))cues.push(q)}
   const res={rate,battle:rainward.b.time-t0,kills:rainward.b.kills,played:s.voices.played,skipped:s.voices.skipped,cues}
   for(const [k,{p,parts,nodes}] of Object.entries(tapes)){
     p.onaudioprocess=null;for(const n of nodes)n.disconnect(p)
     const bytes=new Uint8Array(await new Blob(parts).arrayBuffer());let str=''
     for(let j=0;j<bytes.length;j+=32768)str+=String.fromCharCode(...bytes.subarray(j,j+32768))
     res[k]=btoa(str)
   }
   return res
 },seconds)
 const report={sliders:sliders||'default',file:file||'current source',side,phase,mode,seconds,battle:+tape.battle.toFixed(1),kills:tape.kills,cues:tape.cues,skipped:tape.skipped}
 for(const k of ['music','effects','all']){
   const buf=Buffer.from(tape[k],'base64'),f=new Float32Array(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength)),n=f.length/2,B=16384
   const L=new Float32Array(n),R=new Float32Array(n)
   for(let b=0;b<n/B;b++){L.set(f.subarray(b*2*B,(b*2+1)*B),b*B);R.set(f.subarray((b*2+1)*B,(b*2+2)*B),b*B)}
   report[k]=loudness(L,R,tape.rate)
   if(opt('keep','')){writeFileSync(out+'-'+k+'.f32',Buffer.from(new Float32Array(Array.from({length:n*2},(_,i)=>i%2?R[i>>1]:L[i>>1])).buffer))}
 }
 report.lead=+(report.music.integrated-report.effects.integrated).toFixed(1)
 report.played=tape.played
 writeFileSync(out+'.json',JSON.stringify(report,null,1)+'\n')
 console.log(JSON.stringify(report))
}finally{await browser.close()}
