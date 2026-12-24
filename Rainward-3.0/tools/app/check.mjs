/** Opens the real Windows app and uses it: the window, a battle, closing in the
 * middle, coming back, a second start and Quit. Its saves go to a folder of
 * their own, so the player's are left alone. Leave the keyboard and mouse alone for a minute.
 * node tools/app/check.mjs [folder for pictures] */
import {chromium} from 'playwright-core'
import {spawn,spawnSync} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
const exe=fileURLToPath(new URL('../../app/Rainward.exe',import.meta.url)),data=mkdtempSync(join(tmpdir(),'rainward-app-')),shots=process.argv[2],port=9337
const wait=ms=>new Promise(r=>setTimeout(r,ms)),env={...process.env,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:'--remote-debugging-port='+port}
const ps=script=>{const r=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{encoding:'utf8',env:{...process.env,RW_DATA:data}});if(r.status)throw Error(r.stderr);return r.stdout.trim()}
const native=`Add-Type @'
using System;using System.Runtime.InteropServices;
public static class W{public struct R{public int L,T,Rt,B;}
[DllImport("user32.dll")]public static extern bool SetProcessDpiAwarenessContext(IntPtr c);
[DllImport("user32.dll")]public static extern bool GetWindowRect(IntPtr h,out R r);
[DllImport("user32.dll")]public static extern int GetSystemMetrics(int n);
[DllImport("user32.dll")]public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")]public static extern IntPtr SendMessage(IntPtr h,int m,IntPtr w,IntPtr l);
[DllImport("user32.dll")]public static extern bool ShowWindow(IntPtr h,int n);
[DllImport("user32.dll")]public static extern uint MapVirtualKey(uint k,uint t);
[DllImport("user32.dll")]public static extern void keybd_event(byte k,byte s,int f,IntPtr e);}
'@
[void][W]::SetProcessDpiAwarenessContext([IntPtr](-4));$p=Get-Process -Id PID;$h=$p.MainWindowHandle;`
const win=(app,then)=>ps(native.replace('PID',app.pid)+then)
const rect=app=>{const [l,t,r,b,w,h,front]=win(app,`$r=New-Object W+R;[void][W]::GetWindowRect($h,[ref]$r);"$($r.L) $($r.T) $($r.Rt) $($r.B) $([W]::GetSystemMetrics(0)) $([W]::GetSystemMetrics(1)) $([int]([W]::GetForegroundWindow() -eq $h))"`).split(' ').map(Number);return {l,t,r,b,w,h,front,full:l===0&&t===0&&r===w&&b===h}}
// The page reads the place of a key, so the scan code goes along.
const press=(app,k)=>win(app,`if([W]::GetForegroundWindow() -ne $h){throw 'Rainward is not in front'};$s=[byte][W]::MapVirtualKey(${k},0);[W]::keybd_event(${k},$s,0,0);Start-Sleep -m 60;[W]::keybd_event(${k},$s,2,0)`)
const left=()=>ps(`@(Get-CimInstance Win32_Process|?{$_.Name -eq 'msedgewebview2.exe' -and $_.CommandLine -like ('*'+$env:RW_DATA+'*')}).Count`)
const ended=(app,ms=12000)=>app.exitCode!==null?Promise.resolve(app.exitCode):new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('The app did not end')),ms);app.once('exit',c=>{clearTimeout(t);ok(c)})})
const problems=[],apps=[]
async function open(first){
 const began=Date.now(),app=spawn(exe,['--data',data],{env,stdio:'ignore'});apps.push(app)
 if(first)await first(app)
 // The game before may still be closing. Its page is about to go, so only a page that has loaded this start counts.
 let browser,page
 for(let i=0;!page;i++){
   if(i>120||app.exitCode!==null)throw Error('The app shows no page')
   try{
     browser??=await chromium.connectOverCDP('http://127.0.0.1:'+port,{timeout:3000})
     const p=browser.contexts()[0]?.pages().find(p=>p.url().startsWith('https://rainward.example/'))
     if(p&&await p.evaluate(()=>performance.timeOrigin)>began)page=p
   }catch{}
   if(!page){await wait(250);if(browser&&!browser.isConnected()||i%8===7){browser=undefined}}
 }
 page.setDefaultTimeout(30000)
 page.on('pageerror',e=>problems.push(String(e)));page.on('console',m=>{if(m.type()==='error')problems.push(m.text().slice(0,300))})
 page.on('requestfailed',r=>problems.push('failed '+r.url()));page.on('request',r=>{if(!/^(https:\/\/rainward\.example\/|data:|blob:)/.test(r.url()))problems.push('went out '+r.url())})
 await page.locator('#load').waitFor({state:'hidden',timeout:65000})
 return {app,browser,page,seconds:((Date.now()-began)/1000).toFixed(1),
   click:act=>page.locator(`button[data-act="${act}"]`).first().click(),
   panel:tag=>page.waitForFunction(t=>document.getElementById('menu').classList.contains(t),tag),
   shot:async name=>{if(shots)await page.screenshot({path:join(shots,name+'.png')})}}
}
const until=async(what,test)=>{for(let i=0;i<40;i++){if(await test())return;await wait(150)}throw Error('Did not happen: '+what)}
try{
 let g=await open(),r=rect(g.app)
 assert.ok(r.full&&r.front,'starts in front, on the whole screen '+JSON.stringify(r));await g.panel('title')
 const size=await g.page.evaluate(()=>[innerWidth*devicePixelRatio,innerHeight*devicePixelRatio].map(Math.round))
 assert.ok(Math.abs(size[0]-r.w)<3&&Math.abs(size[1]-r.h)<3,'the page fills it '+size)
 await g.click('options');await g.panel('options')
 const chip=await g.page.locator('.sheet').innerText();console.log('Open after',g.seconds,'s ·',size.join(' × '),'·',chip.match(/[^\n]*(NVIDIA|Intel|AMD)[^\n]*/)?.[0])
 await g.shot('options');await g.click('back');await g.panel('title');await g.shot('title')
 // The whole screen and back, by F11 and by the setting. The two agree.
 press(g.app,0x7a);await until('F11 to a window',()=>!rect(g.app).full)
 await until('the setting follows',()=>g.page.evaluate(()=>JSON.parse(localStorage.getItem('rainward3Options')).fullscreen===false))
 press(g.app,0x7a);await until('F11 to the whole screen',()=>rect(g.app).full)
 await g.click('options');await g.panel('options');await g.page.locator('#fullscreen').selectOption('no');await g.click('apply');await until('a window',()=>!rect(g.app).full);await g.shot('window')
 await g.click('options');await g.panel('options');await g.page.locator('#fullscreen').selectOption('yes');await g.click('apply');await until('full again',()=>rect(g.app).full)
 console.log('Window, F11 and setting passed')
 // A battle with real keys. Esc pauses and the whole screen stays.
 await g.click('start');await g.panel('play');await g.page.mouse.click(700,400);await g.page.waitForFunction(()=>document.pointerLockElement);await wait(4000);await g.shot('battle')
 press(g.app,0x1b);await g.panel('pause');assert.ok(rect(g.app).full);await wait(400);await g.shot('pause')
 await g.click('resume');await g.panel('play');await wait(2500)
 const clock=await g.page.locator('#game-time').first().textContent()
 assert.equal(await g.page.evaluate(()=>document.fullscreenElement),null,'the page leaves the screen to the app')
 // Out of sight it waits.
 win(g.app,'[void][W]::ShowWindow($h,6)');await g.panel('pause');win(g.app,'[void][W]::ShowWindow($h,9)');await until('back from the taskbar',()=>rect(g.app).full);await wait(500)
 // The keys work without a click first.
 press(g.app,0x1b);await g.panel('play');await wait(1500)
 // A second start only brings the first one forward.
 const twin=spawn(exe,['--data',data],{env,stdio:'ignore'});apps.push(twin);assert.equal(await ended(twin),0);assert.equal(g.app.exitCode,null);assert.ok(rect(g.app).front)
 console.log('Battle, Esc, taskbar and second start passed · clock',clock)
 // Closed in the middle, opened again at once.
 win(g.app,'[void]$p.CloseMainWindow()');const next=open();assert.equal(await ended(g.app),0);g=await next
 await g.panel('title');assert.equal(await g.page.locator('[data-act="carry-on"]').count(),1,'the battle waits');await g.shot('waiting')
 await g.click('carry-on');await g.panel('play');await wait(1200)
 const secs=t=>t.split(':').reduce((a,n)=>a*60+ +n,0),later=await g.page.locator('#game-time').first().textContent()
 assert.ok(secs(later)>=secs(clock)&&secs(later)<secs(clock)+15,'it goes on where it stood '+clock+' '+later)
 // Alt and F4 in play, then the Quit button.
 win(g.app,`if([W]::GetForegroundWindow() -ne $h){throw 'not in front'};[W]::keybd_event(18,0,0,0);[W]::keybd_event(115,0,0,0);[W]::keybd_event(115,0,2,0);[W]::keybd_event(18,0,2,0)`)
 assert.equal(await ended(g.app),0);g=await open();await g.panel('title');assert.equal(await g.page.locator('[data-act="carry-on"]').count(),1)
 await g.click('quit');assert.equal(await ended(g.app),0);await until('nothing left running',()=>left()==='0')
 console.log('Closing in battle, coming back, Alt+F4 and Quit passed')
 // F11 before the page is there counts. Then Windows wants to shut down, and does not: the app ends and can start again.
 g=await open(app=>{win(app,`for($i=0;$i -lt 60 -and -not $h;$i++){Start-Sleep -m 50;$p.Refresh();$h=$p.MainWindowHandle};Start-Sleep -m 150;if([W]::GetForegroundWindow() -ne $h){throw 'not in front'};[W]::keybd_event(0x7a,0,0,0);[W]::keybd_event(0x7a,0,2,0)`)})
 await wait(500);assert.equal(rect(g.app).full,false,'an early F11 holds');assert.equal(await g.page.evaluate(()=>JSON.parse(localStorage.getItem('rainward3Options')).fullscreen),false)
 win(g.app,'[void][W]::SendMessage($h,0x11,0,0);[void][W]::SendMessage($h,0x16,0,0)');assert.equal(await ended(g.app),0)
 g=await open();assert.equal(rect(g.app).full,false,'the window is remembered');await g.click('quit');assert.equal(await ended(g.app),0)
 console.log('Early F11 and a shutdown called off passed')
 assert.deepEqual(problems,[]);console.log('No page errors and no requests outside the app')
}finally{
 for(const a of apps)if(a.exitCode===null)spawnSync('taskkill',['/PID',String(a.pid),'/T','/F'])
 await wait(800);rmSync(data,{recursive:true,force:true,maxRetries:8,retryDelay:300})
}
process.exit(0)
