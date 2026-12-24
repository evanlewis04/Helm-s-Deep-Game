/** Draws icon.svg at every size Windows asks for and packs them into rainward.ico.
 * node tools/app/icon.mjs [preview.png]      needs installed Chrome */
import {chromium} from 'playwright-core'
import {readFile,writeFile} from 'node:fs/promises'
const here=new URL('./',import.meta.url),svg=await readFile(new URL('icon.svg',here),'utf8'),sizes=[16,20,24,32,40,48,64,96,128,256]
const browser=await chromium.launch({channel:'chrome',headless:true}),page=await browser.newPage(),shots=[]
// Rain and bars turn to mud in the small sizes.
const drawn=n=>`<body style="margin:0;background:none">${svg.replace('<svg ',`<svg width="${n}" height="${n}" style="display:block" `)}${n<40?'<style>.fine{display:none}</style>':''}`
for(const n of sizes){
 await page.setViewportSize({width:n,height:n});await page.setContent(drawn(n))
 shots.push(await page.screenshot({omitBackground:true}))
}
if(process.argv[2]){
 await page.setViewportSize({width:900,height:300})
 await page.setContent('<body style="margin:12px;background:linear-gradient(90deg,#1b1f27 50%,#eee 50%)">'+[...shots,...shots.slice(0,5)].map(s=>`<img src="data:image/png;base64,${s.toString('base64')}" style="margin:5px">`).join(''))
 await page.screenshot({path:process.argv[2]})
}
await browser.close()
const head=Buffer.alloc(6+16*sizes.length);head.writeUInt16LE(1,2);head.writeUInt16LE(sizes.length,4)
let at=head.length
sizes.forEach((n,i)=>{
 const o=6+16*i;head[o]=head[o+1]=n%256;head.writeUInt16LE(1,o+4);head.writeUInt16LE(32,o+6)
 head.writeUInt32LE(shots[i].length,o+8);head.writeUInt32LE(at,o+12);at+=shots[i].length
})
await writeFile(new URL('rainward.ico',here),Buffer.concat([head,...shots]))
console.log('rainward.ico',at,'bytes')
