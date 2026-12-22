/** Model review on the actual battle renderer. Portraits and footwork
 * isolate the player on a clear section of wall. The play frames are a
 * fresh, unaltered live crowd with the default shoulder camera. */
import {observe,setEye} from '../observe.mjs'
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
const [mode='dev',tag='first',looks='serin,raider']=process.argv.slice(2)
const before=mode==='before',dir=(mode==='dev'?'work/art/':'evidence/')+tag
if(mode==='dev')process.env.PORT='4185'
mkdirSync(dir,{recursive:true})
await observe({before,role:'serin',phase:'wall'},async({page,photo})=>{
 await page.keyboard.press('F4')
 const reportFile=dir+'/movement.json'
 const data=existsSync(reportFile)?JSON.parse(readFileSync(reportFile,'utf8')):{}
 for(const look of looks.split(',')){
   const loc=await page.evaluate(({look,before})=>{
     const r=rainward
     r.jump('wall',look,'wall')
     r.freeze();r.replay(null)
     const b=r.b,p=b.player
     const x=(before?-1:1)*10.8,z=-.83,y=b.field.height(x,z)
     b.place(p,x,z)
     // Portrait rig studies need a clean background, so the principal
     // owns this stretch of parapet for this short study only.
     for(const u of b.units)if(!u.player&&Math.abs(x-u.x)<7.8&&u.z<4){u.hp=0;u.dead=5;u.respawn=60}
     p.shield=0;p.yaw=p.oldYaw=.02
     b.faceYaw=0;b.facePitch=0
     p.action='idle';p.speed=0
     r.advance(0)
     return {x,y,z}
   },{look,before})
   const {x,y,z}=loc,s=before?-1:1
   const h=look==='rusk'?1.52:look==='tor'?1.45:look==='climber'?1.61:look==='vark'?1.82:look==='raider'||look==='pikeman'?1.77:1.705
   const frame=async (name,eye,target,fov)=>{
     await setEye(page,eye,target,fov)
     await page.evaluate(()=>{for(let j=0;j<6;j++)rainward.advance(0)})
     await photo(dir+'/'+look+'-'+name+'.jpg')
   }
   await frame('close',[x+.47,y+h-.03,z+1.41],[x,y+h-.145,z+.07],.492)
   if(look==='pikeman'||look==='tor'||look==='vark'||look==='rusk')await frame('profile',[x-.66,y+h+.04,z+1.37],[x,y+h-.095,z+.07],.538)
   await frame('body',[x-.92,y+1.36,z+3.37],[x,y+1.062,z],.685)
   if(!process.argv.includes('--quick')){
     // Capture unretouched samples of a sequence of ordinary commands.
     await setEye(page,[x+1.52,y+1.52,z+3.28],[x,y+1.115,z+.58],.755)
     const report=await page.evaluate(async()=>{
       const r=rainward,b=r.b,p=b.player
       const frames=[]
       for(let n=0;n<39;n++){
         r.advance(1,{forward:n<8?1:0,yaw:0,pitch:.05,attack:n===8||n===9,block:n>31})
         if([5,11,15,19,22,28,35].includes(n)){
           const shot=document.createElement('canvas');shot.width=576;shot.height=324
           const ctx=shot.getContext('2d');ctx.imageSmoothingQuality='high'
           const source=r.view.engine.getRenderingCanvas()
           ctx.drawImage(source,0,0,576,324)
           frames.push({n,action:p.action,phase:p.progress,image:shot.toDataURL('image/jpeg',.91).split(',')[1]})
         }
         await new Promise(requestAnimationFrame)
       }
       return frames
     })
     data[look]=report.map(({image,...rest})=>rest)
     for(const [i,f] of report.entries())writeFileSync(dir+'/'+look+'-motion-'+i+'.jpg',Buffer.from(f.image,'base64'))
   }
   await setEye(page,null,null)
   const status=await page.evaluate(look=>{
     const r=rainward
     r.jump('wall',look,'order')
     r.replay('match')
     for(let j=0;j<30;j++)r.advance(4)
     const status=r.state()
     r.replay(null)
     return {role:r.b.player.look,t:status.time,visible:r.view.army.visible}
   },look)
   await photo(dir+'/'+look+'-play.jpg')
   console.log(look,status)
 }
 writeFileSync(dir+'/movement.json',JSON.stringify(data,null,1))
})
