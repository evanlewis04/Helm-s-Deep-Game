/** Makes the Windows app from dist/: the folder app/ with Rainward.exe in it.
 * npm run build first. Nothing is downloaded: the compiler is part of Windows.
 *
 *   node tools/app/build.mjs             build it
 *   node tools/app/build.mjs --icon      and put an icon on the desktop */
import {spawnSync} from 'node:child_process'
import {cpSync,existsSync,mkdirSync,openSync,closeSync,rmSync,readdirSync,statSync,copyFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
if(process.platform!=='win32')throw Error('The app can only be built on Windows.')
const root=fileURLToPath(new URL('../../',import.meta.url)),src=join(root,'tools','app'),out=join(root,'app'),exe=join(out,'Rainward.exe')
const compiler=join(process.env.WINDIR||'C:\\Windows','Microsoft.NET','Framework64','v4.0.30319','csc.exe')
if(!existsSync(join(root,'dist','index.html')))throw Error('Run npm run build first.')
if(!existsSync(compiler))throw Error('The .NET Framework compiler is missing: '+compiler)
// A running game holds on to its files. Find out before anything is taken away.
if(existsSync(exe))try{closeSync(openSync(exe,'r+'))}catch{throw Error('Rainward is open. Close the game, then build again.')}
mkdirSync(out,{recursive:true})
const libs=['Microsoft.Web.WebView2.Core.dll','WebView2Loader.dll']
const made=spawnSync(compiler,['/nologo','/target:winexe','/platform:x64','/optimize+','/codepage:65001','/warn:4','/warnaserror+',
 '/out:'+exe,'/win32icon:'+join(src,'rainward.ico'),'/win32manifest:'+join(src,'Rainward.manifest'),
 '/r:System.dll','/r:System.Core.dll','/r:System.Drawing.dll','/r:System.Windows.Forms.dll','/r:'+join(src,'lib',libs[0]),join(src,'Rainward.cs')],{encoding:'utf8'})
if(made.status!==0)throw Error((made.stdout||'')+(made.stderr||'')+(made.error||''))
for(const lib of libs)copyFileSync(join(src,'lib',lib),join(out,lib))
copyFileSync(join(src,'lib','LICENSE.txt'),join(out,'WebView2-LICENSE.txt'))
// The page comes last. Without it the app says that files are missing, so half a copy is never played.
rmSync(join(out,'game','index.html'),{force:true,maxRetries:8,retryDelay:150})
rmSync(join(out,'game'),{recursive:true,force:true,maxRetries:8,retryDelay:150})
const page=join(root,'dist','index.html')
cpSync(join(root,'dist'),join(out,'game'),{recursive:true,filter:f=>f!==page})
copyFileSync(page,join(out,'game','index.html'))
const size=d=>readdirSync(d,{withFileTypes:true}).reduce((n,e)=>n+(e.isDirectory()?size(join(d,e.name)):statSync(join(d,e.name)).size),0)
console.log('Wrote',exe,'·',(size(out)/1048576).toFixed(1),'MiB with the game')
if(process.argv.includes('--icon')){
 // The desktop is asked for, because OneDrive may have moved it. Paths go in the environment, where no quote can break them.
 const say=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',`$ErrorActionPreference='Stop'
$at=Join-Path ([Environment]::GetFolderPath('Desktop')) 'Rainward.lnk'
$link=(New-Object -ComObject WScript.Shell).CreateShortcut($at)
$link.TargetPath=$env:RAINWARD_EXE;$link.WorkingDirectory=Split-Path $env:RAINWARD_EXE;$link.IconLocation=$env:RAINWARD_EXE+',0';$link.Description='Play Rainward';$link.Save();$at`],
  {encoding:'utf8',env:{...process.env,RAINWARD_EXE:exe}})
 if(say.status!==0)throw Error('The desktop icon could not be made. '+say.stderr)
 console.log('Desktop icon:',say.stdout.trim())
}
