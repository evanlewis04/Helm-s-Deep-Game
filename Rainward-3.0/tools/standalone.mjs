/** Pack the production WebGL 2 entry and all of its assets into one offline document.
 * Run node tools/standalone.mjs after npm run build. Nothing is downloaded.
 */
import {readFile,writeFile,readdir,stat} from 'node:fs/promises'
import {resolve,extname} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
const dir=resolve(root,process.argv[2]||'dist')
const target=resolve(root,process.argv[3]||'Rainward-3.0.html')
if(extname(target)!=='.html'||target===resolve(dir,'index.html'))throw Error('Choose an independent .html file.')
const read=name=>readFile(resolve(dir,name),'utf8')
let page=await read('index.html')
const script=page.match(/<script [^>]*src="\/(assets\/[^"]+\.js)"[^>]*><\/script>/)
const sheet=page.match(/<link [^>]*href="\/(assets\/[^"]+\.css)"[^>]*>/)
if(!script||!sheet)throw Error('No Vite entry in dist/index.html')
let css=await read(sheet[1])
const js=await read(script[1])
if(!js.includes('__rainwardFiles'))throw Error('Build the current source first')
for(const m of [...css.matchAll(/url\(["']?\/(assets\/[^)"']+\.woff2?)["']?\)/g)]){
 const file=await readFile(resolve(dir,m[1]))
 const type=extname(m[1]).slice(1)
 css=css.replaceAll(m[0],'url(data:font/'+type+';base64,'+file.toString('base64')+')')
}
if(/url\(["']?\/assets\//.test(css))throw Error('Unpacked CSS URL')
const art={}
for(const folder of ['maps','portraits','music']){
 for(const name of await readdir(resolve(dir,folder))){
   if(!name.endsWith('.webp')&&!name.endsWith('.ogg'))continue
   art['/'+folder+'/'+name]=(await readFile(resolve(dir,folder,name))).toString('base64')
 }
}
const sun='data:image/svg+xml;base64,'+(await readFile(resolve(dir,'sun.svg'))).toString('base64')
const notices=[]
for(const file of await readdir(resolve(dir,'licenses')))notices.push(file+'\n'+await read('licenses/'+file))
const files=[
 '<script id="third-party-notices" type="text/plain">'+notices.join('\n\n').replace(/<\/script/gi,'<\\/script')+'</script>',
 '<script>(()=>{const data='+JSON.stringify(art)+';const map=globalThis.__rainwardFiles={"/sun.svg":'+JSON.stringify(sun)+'};',
 'for(const k in data){const raw=atob(data[k]),bytes=new Uint8Array(raw.length);for(let n=0;n<raw.length;n++)bytes[n]=raw.charCodeAt(n);map[k]=URL.createObjectURL(new Blob([bytes],{type:k.endsWith(".ogg")?"audio/ogg":"image/webp"}))}})()</script>',
 '<script type="module">'+js.replace(/<\/script/gi,'<\\/script')+'</script>'
].join('\n')
// The module remains deferred and the loading curtain can paint before asset decoding.
page=page.replace(script[0],'').replace(sheet[0],()=>'<style>'+css+'</style>').replaceAll('/sun.svg',sun)
page=page.replace('</body>',()=>files+'\n</body>')
await writeFile(target,page)
console.log('Wrote',target,'·',Object.keys(art).length,'packed media files ·',((await stat(target)).size/1048576).toFixed(2),'MiB')

