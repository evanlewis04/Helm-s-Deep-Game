/** Finds page drawing programs that Chrome still compiles during play. Each one
 * can stop the game for up to a quarter of a second on a new installation, so
 * all of them belong under the load curtain (see Hud.rehearse).
 *
 *   npm run build && npm start        in one terminal (or npm run dev)
 *   node tools/perf/first-use.mjs ward 7      side, seconds for each chapter
 *
 * Always starts with an empty browser profile: a used one has them on disk. */
import {chromium} from 'playwright-core'
import {once} from 'node:events'
const [side='ward',secs='7',port=process.env.PORT||'4320']=process.argv.slice(2)
const browser=await chromium.launch({channel:'chrome',headless:true,chromiumSandbox:true,args:['--enable-gpu',...(process.platform==='win32'?['--use-angle=d3d11','--force_high_performance_gpu']:[])]})
let failed=false
try{
 const cdp=await browser.newBrowserCDPSession(),page=await browser.newPage({viewport:{width:1536,height:826}})
 await cdp.send('Tracing.start',{transferMode:'ReturnAsStream',traceConfig:{recordMode:'recordAsMuchAsPossible',includedCategories:['blink.user_timing','disabled-by-default-skia.shaders','gpu.dawn'],excludedCategories:['*']}})
 const at=Date.now()
 await page.goto(`http://127.0.0.1:${port}/?debug=1&auto=1&manual=1&replay=match&length=full&side=${side}&seed=137`)
 await page.waitForFunction(()=>window.rainward?.ready===true,null,{timeout:90000})
 const start=Date.now()-at
 const stops=await page.evaluate(async secs=>{
   const g=rainward,out=[]
   performance.mark('play begins');let last=performance.now()
   for(const phase of ['rain','wall','fuse','breach','retreat','sortie','dawn']){
     g.jump(phase);g.freeze(false);performance.mark('chapter '+phase)
     const until=performance.now()+secs*1000
     while(performance.now()<until){
       await new Promise(requestAnimationFrame)
       const n=performance.now();if(n-last>90){out.push(phase+' '+g.b.time.toFixed(1)+' s: '+Math.round(n-last)+' ms');performance.mark('stop')}
       last=n
     }
   }
   return out
 },+secs)
 const done=once(cdp,'Tracing.tracingComplete');await cdp.send('Tracing.end')
 const [{stream}]=await done,parts=[]
 for(;;){const {data,eof,base64Encoded}=await cdp.send('IO.read',{handle:stream,size:4<<20});parts.push(Buffer.from(data,base64Encoded?'base64':'utf8'));if(eof)break}
 const all=JSON.parse(Buffer.concat(parts).toString()).traceEvents
 const zero=all.find(e=>e.name==='play begins').ts,work=all.filter(e=>e.name==='CreatePipelineAsyncEvent::InitializeImpl').sort((a,b)=>a.ts-b.ts)
 const made=all.filter(e=>e.name==='createGraphicsPipeline').sort((a,b)=>a.ts-b.ts)
 const late=made.filter(e=>e.ts>zero).map(e=>({at:(e.ts-zero)/1e6,ms:Math.round((work.find(w=>w.ts>=e.ts-200)?.dur||0)/1000),what:e.args.desc}))
 console.log(`${side}: loaded in ${(start/1000).toFixed(1)} s, ${made.length-late.length} programs made under the curtain, ${late.length} during play`)
 for(const l of late)console.log(`  ${l.at.toFixed(1)} s  ${l.ms} ms  ${l.what}`)
 console.log('  stops over 90 ms:',stops.join(' | ')||'none')
 failed=late.some(l=>l.ms>=30)
}finally{await browser.close()}
if(failed){console.log('  A slow one was left for play. Add its look to Hud.rehearse or swatches.');process.exitCode=1}
