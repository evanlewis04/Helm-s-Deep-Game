import { createServer } from 'node:http'
import { createReadStream, statSync, existsSync } from 'node:fs'
import { resolve, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
const base=fileURLToPath(new URL('./dist/',import.meta.url))
const port=Number(process.env.PORT||4173), host='127.0.0.1'
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.wasm':'application/wasm','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff','.svg':'image/svg+xml','.json':'application/json','.ogg':'audio/ogg','.md':'text/markdown; charset=utf-8','.txt':'text/plain; charset=utf-8'}
if(!existsSync(resolve(base,'index.html'))){
 console.error('Rainward needs its dist folder. To build from source, run npm ci and npm run build.')
 process.exit(1)
}
const srv=createServer((req,res)=>{
 try{
   if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405).end();return}
   const url=new URL(req.url,'http://127.0.0.1/')
   const path=decodeURIComponent(url.pathname)
   const file=resolve(base,path==='/'?'index.html':'.'+path)
   if(!file.startsWith(base)||file.slice(base.length).includes(':'))throw Error('invalid path')
   const info=statSync(file)
   if(!info.isFile())throw Error('not a file')
   res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Content-Length':info.size,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'})
   if(req.method==='HEAD'){res.end();return}
   createReadStream(file).on('error',()=>res.destroy()).pipe(res)
 }catch{res.writeHead(404).end('Not found')}
})
const url='http://'+host+':'+port+'/'+(process.argv.includes('--debug')?'?debug=1':'')
function openWindow(){
 if(process.argv.includes('--open')&&process.platform==='win32'){
   const w=spawn('explorer.exe',[url],{detached:true,windowsHide:true,stdio:'ignore'})
   w.on('error',()=>console.log('Open '+url+' in your browser.'));w.unref()
 }
}
srv.on('error',async err=>{
 if(err.code==='EADDRINUSE'){
   try{
     const existing=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(1300)})
     if(existing.ok&&existing.headers.get('content-type')?.includes('text/html')&&
        (await existing.text()).includes('<title>Rainward · The Siege of Greywake</title>')){
       console.log('Rainward is already running at '+url)
       openWindow();return
     }
   }catch{}
 }
 console.error(err.code==='EADDRINUSE'?'Port '+port+' is already in use. Check the existing Rainward window or select a different PORT.':err.message)
 process.exitCode=1
})
srv.listen(port,host,()=>{
 console.log('Rainward is running at '+url+'\nKeep this window open to play. Press Ctrl+C to stop.')
 openWindow()
})

