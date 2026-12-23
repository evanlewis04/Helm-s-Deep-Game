/** Photograph the live cast from fixed Armoury lenses. The same cameras work
 * on any build, so two folders can be compared frame for frame.
 * node tools/art/cast.mjs <folder> [--html=file.html] [--only=serin,vark] [--views=face,chest,kit,attack] [--turn=1.2] [--guise=3] */
import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const args=process.argv.slice(2),folder=args.find(a=>!a.startsWith('--'))
if(!folder)throw Error('Name an output folder')
const opt=(k,d)=>args.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3)??d
const cast=opt('only','serin,kesh,tor,vela,rider,warden,raider,pikeman,climber,goblin,hillman,mauler,bowman,troll,runner,rusk,gorv,vark').split(',')
const views=opt('views','face,chest,kit').split(','),turn=Number(opt('turn',0))
const guise=Number(opt('guise',0))
const html=opt('html',''),base=html?pathToFileURL(resolve(html)).href:'http://127.0.0.1:'+(process.env.PORT||4185)+'/'
mkdirSync(folder,{recursive:true})
const browser=await chromium.launch({headless:true,channel:'chrome',args:['--enable-gpu','--use-angle=d3d11','--force_high_performance_gpu','--allow-file-access-from-files']})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:900,height:1000}})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1500))})
 await page.goto(base+'?debug=1&auto=0&renderer=webgl&preset=high&aa=msaa&inspect='+cast[0],{timeout:80000})
 const failure=new Promise((_,no)=>{const t=setInterval(()=>{if(errors.length){clearInterval(t);no(Error(errors.join('\n')))}},400);t.unref()})
 await Promise.race([failure,page.waitForFunction(()=>window.rainward?.ready&&rainward.inspecting,null,{timeout:45000})])
 await page.keyboard.press('F4')
 const order=['serin','kesh','tor','vela','rider','warden','raider','pikeman','climber','goblin','hillman','mauler','bowman','troll','runner','rusk','gorv','vark']
 let at=order.indexOf(cast[0])
 for(const who of cast){
   while(order[at]!==who){await page.keyboard.press('ArrowRight');at=(at+1)%order.length}
   await page.waitForFunction(w=>rainward.view.army.lastBattle?.player.look===w,who)
   for(let i=0;i<guise;i++)await page.keyboard.press('v')
   for(const view of views){
     const k={face:1,chest:2,kit:3,attack:3}[view]
     await page.keyboard.press(String(k))
     if(turn)for(let i=0;i<Math.round(Math.abs(turn)/.28);i++)await page.keyboard.press(turn>0?'d':'a')
     if(view==='attack'){
       await page.keyboard.press('j')
       await page.waitForFunction(()=>{const p=rainward.view.army.lastBattle.player;return p.action!=='idle'&&p.actionTime>p.duration*.4},null,{timeout:9000})
       await page.keyboard.press('p')
     }
     await page.waitForTimeout(view==='attack'?40:260)
     await page.screenshot({path:`${folder}/${who}-${view}${turn?'-turn':''}${guise?'-'+guise:''}.jpg`,type:'jpeg',quality:94})
     if(view==='attack'){await page.keyboard.press('p');await page.keyboard.press('j')}
   }
 }
 if(errors.length){console.error(errors);process.exitCode=1}
 console.log(cast.length*views.length,'photographs in',folder)
}finally{await browser.close()}
