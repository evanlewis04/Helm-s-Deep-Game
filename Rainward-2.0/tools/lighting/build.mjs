/** Private variants. Never alters the normal bundle, dist/ or its settings.
 * From the development project: node tools/lighting/build.mjs */
import {build} from 'vite'
import {resolve} from 'node:path'
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const outDir=resolve('work/lighting',process.argv[2]==='parity'?'parity-dist':'dist')
let applied=false
await build({build:{outDir,emptyOutDir:false},plugins:[{
  name:'lighting-comparison',enforce:'pre',
  transform(source,path){
    if(!path.endsWith('/src/render/light.ts'))return
    const replace=(a,b)=>{
      assert.ok(source.includes(a),'Unmatched study hook '+a)
      source=source.replace(a,()=>b)
    }
    replace('fragmentSource:S.stoneFrag','fragmentSource:studyStone(S.stoneFrag)')
    replace('fragmentSource:shadow?S.castFrag:S.artFrag','fragmentSource:shadow?S.castFrag:studyActor(S.artFrag)')
    // Build the reflected pass only after the source materials have
    // their initial textures, including the freshly baked light volume.
    const hook=/for\(const mat of \[this.castFigure,this.casts\]\)[^\r\n]*/
    source=source.replace(hook,m=>m+'\n   updateStudy(this,b.field.broken)')
    assert.ok(source.includes('updateStudy(this,b.field.broken)'))
    applied=true
    return {code:`import {studyStone,studyActor,updateStudy} from '../../tools/lighting/variants'\n`+source,map:null}
  }
}]})
assert.ok(applied,'Lighting study hook missed')
const hash=createHash('sha256')
for(const f of ['src/render/light.ts','src/render/irradiance.ts','src/render/shaders.ts','tools/lighting/variants.ts']){
 hash.update(await readFile(f))
}
const html=await readFile(resolve(outDir,'index.html'),'utf8')
const entry=html.match(/assets\/index-[\w-]+\.js/)?.[0]
assert.ok(entry,'Missing entry chunk')
const js=createHash('sha256').update(await readFile(resolve(outDir,entry))).digest('hex')
await writeFile(resolve(outDir,'lighting-proof.json'),JSON.stringify({sha256:hash.digest('hex'),entry,js}))
