/** Import the current version or its original sibling without writing to either release. */
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
export const baseline=process.argv.includes('--baseline')
const root=new URL(baseline?'../../../':'../../',import.meta.url)
const out=new URL('../../work/playtest/'+(baseline?'baseline':'current')+'/',import.meta.url)
export const mod=path=>import(new URL('src/'+path+'.ts',root).href)
export async function save(name,data){
  if(!/^[\w-]+$/.test(name))throw Error('Invalid report name')
  await mkdir(out,{recursive:true})
  const file=new URL(name+'.json',out)
  await writeFile(file,JSON.stringify({build:baseline?'original':'current',...data},null,2)+'\n')
  console.log('Saved',fileURLToPath(file))
}
export const round=(x,n=2)=>Math.round(x*10**n)/10**n
export const point=v=>[round(v.x),round(v.y),round(v.z)]
export const pct=(k,n)=>n>0?round(k/n*100,1):0
export const args=process.argv.slice(2).filter(x=>!x.startsWith('--'))
