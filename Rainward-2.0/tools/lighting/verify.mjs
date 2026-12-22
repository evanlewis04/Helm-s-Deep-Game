/** Verify that the published movies are from the same runs as the timing evidence.
 * node tools/lighting/verify.mjs
 * Optional argument is the original frame directory name, e.g. motion4. */
import {readFile,readdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const root='reports/studies/lighting'
const load=async path=>JSON.parse(await readFile(path,'utf8'))
const sha=data=>createHash('sha256').update(data).digest('hex')
const files=await readdir(root)
const movies=files.filter(f=>f.endsWith('.mp4'))
assert.ok(movies.length>=2,'Missing comparison clips')
const data=[await load(join(root,'surfaces.json')),await load(join(root,'mist.json'))]
const source=data[0].build
assert.deepEqual(data[1].build,source)
for(const set of data){
  for(const [scene,states] of Object.entries(set.progress)){
    assert.equal(sha(JSON.stringify(states)),set.signatures[scene])
    for(const run of Object.values(set.grouped[scene])){
      assert.equal(run.gpu.length,120*run.runs.length)
      assert.equal(run.frame.length,119*run.runs.length)
    }
  }
}
for(const movie of movies){
 const meta=await load(join(root,movie.replace(/\.mp4$/,'.json')))
 const scene=meta.scenario
 const set=data.find(d=>d.progress[scene])
 assert.ok(set,scene+' lacks a timing series')
 assert.equal(meta.js,source.js)
 assert.equal(meta.sha256,source.sha256)
 assert.equal(sha(await readFile(join(root,movie))),meta.videoHash)
 assert.equal(+meta.video.nb_frames,120)
 const tag=process.argv[2]
 if(tag){
   assert.match(tag,/^[a-z0-9_-]+$/i)
   for(const variant of meta.pair){
     const capture=await load(join('work/lighting',tag,variant,'clip.json'))
     assert.deepEqual(capture.source,source)
     assert.deepEqual(capture.errors,[])
     assert.ok(set.grouped[scene][variant],variant+' lacks a timing series')
     const route=capture.routes[scene]
     const paired=route.frames.map(({draws,triangles,...state})=>state)
     const sample=paired.map(({file,...state})=>state)
     assert.equal(sha(JSON.stringify(paired)),meta.signature)
     const ticks=new Set(set.progress[scene].map(s=>s.tick))
     assert.deepEqual(sample.filter(s=>ticks.has(s.tick)),set.progress[scene])
   }
 }
 console.log(movie,meta.videoHash,tag?'all 120 ticks paired, all five timing checkpoints identical':'movie and timing digests validated')
}
