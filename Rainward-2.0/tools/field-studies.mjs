/** Compile the local evidence page. It runs directly from file: and
 * validates camera pairs, renderer, seed, tick and source media at build. */
import {readFileSync,readdirSync,statSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
const base=fileURLToPath(new URL('../',import.meta.url))
const src=f=>readFileSync(resolve(base,f),'utf8')
const json=f=>JSON.parse(src(f)),assets=readdirSync(resolve(base,'dist/assets'))
const font=name=>{
 const file=assets.find(x=>x.startsWith(name+'-normal-')&&x.endsWith('.woff2'))
 assert.ok(file,'Missing '+name)
 return 'dist/assets/'+file
}
const study='reports/studies/'
const locations=[
 ['contact','Sword distance','The west landing','Look beside the reticle at the climber’s jaw and teeth, then at the helmet and shoulders of the fighter coming over the hooks.'],
 ['ladders','The Deeping Wall','The west landing','Watch the torch pool on the coping, the gaps between stones and the crest of the new flanking ladder.'],
 ['blades','The assault line','The west landing','Look to the left of the guard. The pike, hooked blade and twin axes have different silhouettes. Compare the proportions of the nearest Uruk-hai with the original soldiers.'],
 ['pike','A blow from the left','The Deeping Wall','The red highlight and directional guard cue identify an incoming swing in the crowd. Notice which side of the player is threatened.'],
 ['hooks','Hooks over the coping','The Deeping Wall','The two games follow the same watch. The fifth crew changes where and when attackers get over the parapet.'],
 ['walk','The wall walk','The Deeping Wall','Follow the wall to the east and look at the layers of the gatehouse behind it.'],
 ['advance','The torch line','First watch','Look up the approach from Isengard’s ranks as the assault forms.'],
 ['host','At the foot of the wall','Assault line','The overlapping ladders, pikes and helmets make thin edges especially visible here.'],
 ['gate','The Hornburg gate','Causeway','Look along the ram into the gate. Compare the wood, ironwork, wet stone and entrances beside the road.'],
 ['gatehouse','The inner gate','The Hornburg','The retreat is seen from the keep, looking back toward the gate.'],
 ['breach','The breach','Spillway','Compare the edges of the broken wall and the path through the rubble.'],
 ['ruin','The fracture','Stream Court','Look from the court to the exposed interior of the wall and the water coming through it.'],
 ['flank','Into the gap','Spillway','The assault line faces the opening from outside. Watch the separation between the nearest faces and the crowd.'],
 ['dawn','First light','The ford','Read the depth of the valley in the silhouettes behind the mounted column.'],
 ['charge','The relief column','The ford','Compare the horses, tack, weapons and shadows as the first riders enter the low ground.'],
 ['dawn-host','Facing the riders','Isengard at dawn','The arrival from the attackers’ side gives a second view of the light on the ridge.']
]
const before=json(study+'before.json'),after=json(study+'after.json')
const views=locations.map(([id,title,place,body])=>{
 const a=before[id],b=after[id]
 assert.ok(a&&b,'Missing pair '+id)
 for(const key of ['phase','tick','role','spawn','driver','walkTicks','camera','seed','config'])assert.deepEqual(a[key],b[key],id+' mismatched '+key)
 assert.deepEqual([b.config.width,b.config.height,b.config.backend,b.config.preset,b.config.aa],[1920,1080,'WebGL 2','balanced','fxaa'])
 const data=shot=>[shot.fighters,shot.reduced,shot.distant]
 const still=side=>'evidence/'+side+'/'+id+'.jpg'
 const range=a.walkTicks?' The guard walks forward for '+(a.walkTicks/30).toFixed(2)+' s, then blocks. The nearest opponent is '+a.closest.toFixed(2)+' m away in the original and '+b.closest.toFixed(2)+' m in 2.0.':''
 return {id,title,place,body:body+range,before:still('before'),after:still('after'),phase:a.phase,tick:a.tick,team:a.role==='warden'?'Rohan':'Isengard',counts:[data(a),data(b)]}
})
const videos=[
 ['signals','Holding the wall','Continuous play','Rainward-2.0-Gameplay.mp4','A guard takes the west landing, earns a choice of champion and stays in the fight. One input sequence drives the live game at 30 steps per second. The roster pauses the battle for two seconds. The same inputs supply the game audio on a second pass.','reports/studies/gameplay.json'],
 ['turning','Edges in motion','Anti-aliasing',study+'turning.mp4','Look for shimmer along helmets, rain and ladder rails during the turn. All three views use the same ticks and camera. The lower panels show the marked regions at one source pixel per pixel of the video. View fullscreen at 1080p.','reports/studies/smoothing-time.json'],
 ['distance','Shoulder distance','Camera framing',study+'distance.mp4','The same movements in wide, standard and close views. Press V during a battle to cycle through the distances. The ladder has a common climbing view.','reports/studies/shoulder-capture.json'],
 ['shadows','Shadows at range','Crowd rendering',study+'shadows.mp4','The visible fighters keep their normal detail in both views. Watch the ground as nearby soldiers and horses start casting shadows from their medium-detail models.','reports/studies/shadows-time.json'],
 ['rig','Weight and contact','Character study',study+'art/rig-comparison.mp4','Compare the original and revised movement cycles. Look for a supporting foot sliding on the floor, hands on ladder rungs and hoof contact during the stride.','reports/studies/art.md'],
 ['court','The wet court','Reflection study',study+'lighting/court-planar.mp4','Look below the barrels and torches as the guard approaches. These intermediate builds compare a local reflection probe and a second, mirrored rendering of the court. The released game uses the probe.','reports/studies/lighting/court-planar.json'],
 ['joints','The climb','Surface study',study+'lighting/climb-pom.mp4','Watch the joints beside the torch during the ascent. These intermediate builds compare normal mapping with a height trace through ten layers. The released game uses normal maps and modelled edges.','reports/studies/lighting/climb-pom.json']
].map(([id,title,place,video,body,details])=>({id,title,place,video,body,details}))
const champions=[
 ['marshal','Parry and rally','Marshal','Stand at the lip of the wall. Face the warning, catch the blade on guard and answer while the attacker is off balance. Rally near a cluster of injured defenders.',
   [['K','Guard just before the blow lands'],['J','Release guard and strike within a second'],['Q','Heal and strengthen the line']],
   s=>s.parries+' parry, '+s.ripostes+' riposte and '+s.helped+' allies supported'],
 ['vault','Vault and shoot','Pathfinder','Run through the broken arch toward the first pikes. Look for the number of possible leaps under the reticle. Check the landing before jumping. A full group can leave you behind the enemy line.',
   [['W','Approach the front rank'],['Q','Vault a line of up to three Uruk-hai'],['K + J','Steady the bow and fire']],
   s=>s.vaults+' enemies vaulted and '+s.kills+' takedowns'],
 ['slide','Slide down the stair','Pathfinder','Turn left and run west along the Deeping Wall. At the west stair, turn toward the court. The regroup key becomes a shield slide on the stair. Wait for the prompt before using it.',
   [['W','Run to the stair west of the landing'],['F','Ride the shield down the steps'],['J','Shoot after landing']],
   s=>s.kills+' takedown on the descent'],
 ['quake','Break the circle','Gate knight','Let the front rank close the last few steps. The hammer has short reach and a long recovery. Strike the ground as the second rank arrives, then follow with a swing before they find their feet.',
   [['W','Close the gap under the arch'],['Q','Stagger the surrounding rank'],['J','Swing at close range']],
   s=>s.contacts+' contacts and '+s.kills+' takedowns'],
 ['light','Clear the ford','Beacon keeper','Dawn brings the relief column over the ridge. Stand among the defenders and let the enemy surround them. The pulse pushes the front rank away while it heals the company. Follow with aimed staff shots.',
   [['W','Enter the crowd beside the ford'],['Q','Push the line back and heal allies'],['J','Fire the staff']],
   s=>s.helped+' allies supported and '+s.kills+' takedowns'],
 ['lance','Ride the charge','Rohirrim captain','Pick a gap on the slope before lowering the lance. The horse carries speed through a turn. Brake and wheel around after the pass, then line up the next run.',
   [['W + Shift','Gallop in a straight line'],['Q','Lower the lance at speed'],['S','Check the horse before turning']],
   s=>s.fastest.toFixed(1)+' m/s at full gallop and '+s.kills+' takedowns'],
 ['rush','Lead the rush','Break captain','Grâsh is an original alternate champion for Isengard. Fight through the arch with the twin axes. Save the rush until there is ground to cross and you have taken damage. Only hits during the five-second window restore health, up to 72.',
   [['W','Push toward the breach'],['J','Chain axe blows'],['Q','Rush, then strike to recover health']],
   s=>Math.round(s.restored)+' health recovered and '+s.kills+' takedowns']
].map(([id,move,role,body,hints,report])=>{
 const dir=study+'champions/'+id,details=dir+'.json',s=json(details)
 assert.deepEqual(s.errors,[])
 assert.equal(+s.encoded.nb_frames,s.length)
 assert.equal(s.id,id)
 const team=s.match.side==='ash'?'Isengard':'Rohan'
 const sector={wall:'Deeping Wall',breach:'The breach',dawn:'Dawn'}[s.phase]
 const query=new URLSearchParams({debug:1,auto:1,role:s.role,phase:s.phase,side:s.match.side,length:'short',mode:'chronicle',seed:s.match.seed,density:1,preset:'balanced',aa:'fxaa',renderer:'webgl'})
 return {id,title:s.name,place:move,role,sector,team,avatar:s.role,phase:s.phase,portrait:'public/portraits/'+s.role+'.webp',
   play:'Rainward-2.0.html?'+query,video:dir+'.mp4',details,body,hints,report:report(s),time:s.start/30,seconds:s.length/30}
})
const all=[...views,...videos,...champions]
for(const {before,after,video,details,portrait,play} of all)for(const file of [before,after,video,details,portrait,play?.split('?')[0]].filter(Boolean))assert.ok(statSync(resolve(base,file)).size>0,file)
assert.equal(new Set(all.map(v=>v.id)).size,all.length)
const body=JSON.stringify({views,videos,champions}).replaceAll('<','\\u003c')
const doc=src('tools/field-studies.html')
 .replace('__TITLE__',font('cinzel-latin-600')).replace('__TEXT__',font('barlow-semi-condensed-latin-500'))
 .replace('__BOLD__',font('barlow-semi-condensed-latin-600')).replace('__DATA__',()=>body)
 .replace('__SCRIPT__',()=>src('tools/field-studies.js'))
writeFileSync(resolve(base,'Field-studies.html'),doc)
console.log(views.length,'matched 1080p pairs,',videos.length,'motion studies,',champions.length,'champion demonstrations')

