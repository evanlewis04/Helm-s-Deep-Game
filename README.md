# Rainward · The Siege of Greywake

A single-player, third-person siege for desktop Chrome and Edge. Your first life is always infantry. Advance with a company, contest the wall, and earn a champion by doing the work of the siege. This is an original fantasy battle with its own cast, fortress, dialogue, emblems and music.

## Start playing

**Open [Rainward.html](Rainward.html) in Chrome or Edge.** This one file contains the game, artwork, sounds, fonts and WebGL 2 renderer. It works offline. No installer, login or API key is required. Keep hardware acceleration enabled. If your browser previews the file as text, save it to disk and use Open With.

For the local server and optional WebGPU renderer, double-click **Play.cmd** or use this one command from the unzipped game directory in Windows PowerShell.

```powershell
.\Play.cmd
```

The launcher uses the existing Node runtime, serves only the production files on [127.0.0.1:4173](http://127.0.0.1:4173/) and opens your browser. A second launch reuses an existing Rainward server. Stop the server with Ctrl+C in its console. If Node is unavailable, the launcher opens the standalone file. For a server without opening a new window, run `node serve.mjs`.

### Try the wall first

1. Select **Dawn Guard → Breach → Chronicle → Enter battle**. Watch the far torch line. The first arrow starts the assault after ten seconds.
2. Move up to the gold ladder marker. Hold **E** when the hooks catch. Repelling a ladder breaks that route and gives 34 renown. Keep the top clear as the next ladders rise.
3. Watch for the bright rim around an enemy winding up. At the reticle a chevron warns of a swing. A long arrow warns of a shot. The bar above the most urgent attacker fills to the strike. Face it and press **K** just before contact to parry. Roll away from a second attacker.
4. At **100 renown**, press **H**, then choose a portrait or number key. You can decline and keep fighting as a soldier. At the spillway, use **R** to draw a bow if needed. Track the marked lantern bearer and hold **J** to fire. Follow the retreat marker and stay eight metres clear of the blast.
5. At the breach, hold **E** on the banner and contest the ring. Retrieve the fallen colours if you can. Every order has a pressure limit. Losing one changes the tally and the action continues.

For the opposite perspective, choose **Ash Host**. Follow the ladder marker to the base and hold **E** to help raise it. Queue for a rung, climb and secure the top. Release E at the landing. **F** is a one-use regroup when the front moves. It preserves current health and ability cooldown.

When the lantern appears, press **F** if the prompt offers to join its escort. Stay within four metres of the courier. Face the **gold warning** and hold **K** or right mouse with a melee weapon equipped. Guarding diverts a shot or swing to your shield. An early parry can stun a nearby attacker. Keep moving with the courier, and watch for the red arrows aimed at you. Clear the spillway when the lantern arrives, seize the standard and deny the withdrawal.

### Review a fight

Open [the tactical map](Breach-replays.html) in the unzipped folder. Switch between **Dawn Guard** and **Ash Host**. The map opens four seconds after the wall gives way. Press **Play** below the map or scrub through a battle. Select a hero change, a ladder or a warning under **Key moments**. **Follow fighter** zooms in. Red lines point out danger to the player. Gold lines mark threats to the courier. A warning does not guarantee a hit.

- **Play this phase** opens a new infantry start in the selected phase.
- **Watch in 3D** runs the whole Breach scenario from the first watch. A click or a keypress activates game audio. Press **F6** in the game to take control.

These are local developer links. Neither one restores the map's exact position or health. The map uses two separate input recordings checked against the campaign logs. The player’s role, position and renown can differ in a live browser run.

## Choose a battle

| Length | Route | Intended play time |
| --- | --- | --- |
| Breach | Rain, ladders, courier, fight for the wall and colours | 3–5 minutes |
| Quick siege | All seven phases, compact objective list | 6–8 minutes |
| Full battle | All seven phases with more contested posts, moving columns, relief and flanking forces | About 30 minutes |

**Chronicle.** The Dawn Guard holds Greywake at dawn. On the Ash side, help secure 45% of pre-dawn orders to earn a raiders’ victory. Quick requires 8, Full requires 32. Complete the marked action or spend at least 1.5 seconds in the objective area of an order your side wins. Stay near a moving bearer to participate in an escort. The top counter tracks credited raids. The result also shows orders won by your whole side.

**What If.** Either company can take the field. Each order counts once, with the last dawn objectives worth double. The Guard wins ties. Intercepting the courier can save the wall and shift the next fights to the gate. In Chronicle, a successful interception buys time to withdraw before another signal opens the breach.

**Breach** ends with the sector decision in either rule set. There is no dawn quota here. The side with more orders wins. Choices for the lantern run still affect the route.

### Beyond the wall

The ram is active while you fight on the parapet. Reinforce the gate or strike its chains when ordered. The lit arch beside the gate is passable even with the main road shut. It is on your left facing out from the keep, on your right facing in from the bridge. Follow a marked escort toward the high court or cut it off. The counterattack on the high span rewards fighting beside the marked position.

At the bronze horn, hold **E** for the signal or seize the court to reduce the opposing sortie. A reserve signal keeps the battle moving if the horn is missed. After it sounds, **M** mounts or dismounts on the eastern approach and in the dawn field. Dismount at an interactive post to use **E**. Infantry can finish every phase. At first light the camera briefly lifts to the ridge. Look around or attack to cancel the glance. Meet the riders, break the line and secure the ford.

## Controls

| Input | Action |
| --- | --- |
| W A S D | Move relative to the camera |
| Mouse or arrow keys | Look. Click in the game to recapture the pointer. Arrow keys work without pointer lock. |
| Shift | Sprint or gallop |
| Left mouse or J | Strike or shoot. Hold to chain attacks. |
| Right mouse or K | Guard the front, time a parry, or focus a ranged weapon |
| Space | Dodge along your movement direction, or backstep from rest. Foot only. |
| R | Switch melee fighters between their weapon and a bow |
| E | Climb, raise or repel ladders, handle standards, use marked objectives. Hold for a progress bar. |
| Shift + E | Drop to the field at an open parapet when prompted |
| Q | Use the current kit’s ability |
| F | Regroup when offered, or start Kesh’s shooting slide on the stairs |
| H, then 1–4 | Choose an earned hero. Escape closes the selection. |
| M | Mount or dismount after the horn |
| P or Escape | Pause, view controls, restart or return to the title |

### Reading a crowded fight

| Cue | Response |
| --- | --- |
| Short red chevron | A blade is coming from this direction. Face it, guard or dodge. |
| Long red arrow with a tail | An archer is aiming at you or the shot is in flight. Guard facing the shooter or move sideways with Space. |
| Gold warning | Shield the courier. Use a melee weapon and stay within four metres. |
| Wide arc | A red arc marks the direction of damage. A mint arc and cool edge flash confirm a block, even if the hit cost a little health. |
| Gold diamond | Head for the current objective. A marker on the edge of the screen points to an objective beyond the camera. |

Up to three directions appear around the reticle. They brighten just before impact. The bar over the next attacker fills to contact. Closely grouped attacks share an indicator. The number beside the reticle combines the damage from a swing. Parries and defeats appear in the same place. Contextual prompts stay on when coaching tips are off.

### Roles

| Company | Fighter | Q and special movement |
| --- | --- | --- |
| Guard | Wall guard | Shield bash staggers a frontal group. |
| Host | Ash levy | Hook strike pulls defenders off their footing. |
| Guard | Serin Vale | A quick sword fighter. Rally heals and strengthens nearby allies. |
| Guard | Kesh | The longbow stays equipped. Face one to three nearby enemies and press Q to vault across them to the previewed landing. The cooldown is seven seconds. Press F on the stair run to slide and fire. |
| Guard | Tor Ansel | Quake delivers a delayed area stagger. Damage falls with distance. |
| Guard | Vela | Available at first light. The staff fires ranged bursts. First light shields and heals allies while repelling enemies. |
| Host | Vark Redhand | Blood rush drives through a line. Follow-up hits during the buff restore health. |

The bar fills through objectives, rescues, parries and protection. An isolated kill pays no renown. A hero swap keeps your position and spends the bar. Death returns you to infantry after four seconds. You can earn the next hero again. Progress is match-local. The game stores settings and battle choices locally, with no campaign save or telemetry.

## Graphics and sound

Start with **Balanced, FXAA, Recommended**. Recommended uses WebGL 2. The local server offers WebGPU as an opt-in renderer with WebGL 2 fallback when initialization is unavailable. The standalone file uses WebGL 2 only. Choose a preset before starting a long match. Applying different graphics settings reloads the renderer and restarts a normal battle.

| Preset | Internal pixel budget | Dynamic shadow map | Rendering choices |
| --- | --- | --- | --- |
| Low | 1280 × 720 | 512² | Shorter model detail distances and fewer distant figures |
| Balanced | 1920 × 1080 | 1536² | Recommended for the tested 4 GB laptop |
| High | Up to 3840 × 2160 | 2048² | More detail at distance. A 4K budget is not a 4K performance claim. |

Budgets are pixel counts at the window aspect ratio. The game uses CSS window dimensions, capped to the chosen budget. F3 displays the actual render scale. Smoothing options are Off, FXAA and 4× MSAA. See the [local visual studies](Field-studies.html) for the motion comparison. Camera shake can be set to zero. There is no motion blur or film grain. The score, rain and effects are synthesized locally. The mix starts with interaction. Dialogue is captioned.

## Local developer tools

Use [the local debug URL](http://127.0.0.1:4173/?debug=1) with the server running, or run `.\Play.cmd --debug` with Node. For the standalone file, append `?debug=1` to its file URL. Use a separate tab to keep the current fight intact. The picker is disabled in normal play.

| Key | Effect |
| --- | --- |
| F2 | Deploy a test match. Pick company, character, phase, valid spawn, rules, length, density, seed and controller. |
| F3 | Show recent FPS, frame time, full and reduced actors, visible and distant counts, draws, triangles, API, AA and scale. |
| F4 | Toggle the HUD. |
| F6 | Take over an automatic replay. This releases the stress phase hold. |

**Player** hands you the controls. **Seeded replay** chooses objectives, attacks and earned swaps through ordinary simulation commands. **Breach stress test** holds the first breach order while combat and reinforcements continue. It always selects the breach regardless of the phase field. The Fire courier is an experimental developer body. Spawning it does not replace the director’s moving objective. Picking a late phase with Breach length promotes the test to Quick siege. Deploy starts a fresh test. Return to the title and enter battle to start ordinary infantry progression.

[Replay the Dawn Guard breach](http://127.0.0.1:4173/?debug=1&auto=1&phase=breach&side=ward&replay=stress&length=short&seed=137&density=1&preset=balanced&aa=fxaa&renderer=webgl&perf=1) · [Replay the Ash Host breach](http://127.0.0.1:4173/?debug=1&auto=1&phase=breach&side=ash&replay=stress&length=short&seed=137&density=1&preset=balanced&aa=fxaa&renderer=webgl&perf=1)

On a local debug page the optional `window.rainward` object exposes `state()`, `freeze(true)`, `advance(n)`, `jump(phase,role,spawn)`, `camera(yaw,pitch)`, `replay(mode)`, `restart()` and `perf.snapshot()`. One step is 1/30 second. The `film` controller uses a gentler turn rate and leaves the earned selection to the player. Rendering and audio run independently of the seeded gameplay commands.

## Measured results

These are automated replays on the 4 GB **GeForce RTX 3050 Laptop GPU** in Chrome, at native 1920 × 1080, Balanced, FXAA, WebGL 2, seed 137, with sound active.

| Test | Dawn Guard | Ash Host |
| --- | ---: | ---: |
| 45 seconds at the breach | 55.98 FPS | 55.89 FPS |
| 95th percentile / worst frame | 18.5 / 68.2 ms | 18.6 / 59.0 ms |
| Peak full AI / peak in view | 125 / 1,652 | 124 / 1,669 |
| 45 seconds at 1.8× density | 55.98 FPS | 55.97 FPS |
| Full game clock | 27:13 | 31:37 |
| Full match average | 55.96 FPS | 55.97 FPS |

The slowest full 30-second window across both campaigns averaged 55.10 FPS. The longest frame in those full Chrome matches took 175.2 ms. In the shorter Edge scenarios, the longest frames came during the ladder fights at 169.7 ms for Guard and 194.2 ms for Ash. Four shorter repeats peaked between 57.5 and 66.7 ms. The camera count includes distant formations, and a nearby figure can hide others behind it. Peak counts can occur at different times.

The two live Edge Breach runs finished in 3:28 and 4:02. The CPU-only Breach runs ended in 3:26 and 4:15. The Ash player won seven orders in Edge and eight in Node. Both secured the sector. Quick took 6:44 and 7:16. Both sides completed What If as infantry. In twelve breach trials the warning logic signalled the right attacker at least 200 ms before 440 of 470 unblocked hits, up from 296. See the [matched comparison](Field-studies.html#signals) and [checks, limitations and raw data](reports/Results.md).

**Limits.** The game has stylized procedural figures, captioned speech and some crowd or weapon clipping. Allies can carry an idle player to a What If win. Playtesting was automated or AI-directed. Human difficulty and comfort remain open questions. This original siege omits the film’s characters, exact scenes and recorded material.

## Development and checks

The ready-to-play builds need no package download. To rebuild from TypeScript, use Node 22.18 or a compatible current Node release in the project folder. `npm.cmd ci` restores the locked development packages and may require registry access.

```powershell
npm.cmd ci
npm.cmd run check
npm.cmd test
npm.cmd run test:art
npm.cmd run build
npm.cmd run portable
```

For source iteration use `npm.cmd run dev -- --port 4183`. For timing and browser tests use the production server on 4173. Run `node serve.mjs` in one terminal and the following in a second. Leave other GPU-intensive work closed during timing. These tests use fresh browser profiles.

```powershell
node tools/browser-check.mjs chrome field host
node tools/browser-check.mjs edge
node tools/cover-check.mjs chrome
node tools/arrow-check.mjs chrome
node --import tsx tools/threat-check.ts
node tools/replay-check.mjs chrome file
node tools/replay-check.mjs edge server
node --import tsx tools/escort.ts
node --import tsx tools/campaign.ts ward short free soldier 137
node --import tsx tools/campaign.ts ash full chronicle match 137
node tools/recheck.mjs
node --import tsx tools/replay-map.ts
node tools/map-check.mjs chrome
```

The map generator recreates the visual replay from both saved campaign settings. Its browser test checks the controls, audio and 3D links. The browser checks use keyboard and mouse input in fresh profiles. The optional `field` and `host` trials earn the Guard and Ash hero choices in ordinary play. `cover-check.mjs` sends a K key press to cover the courier. `arrow-check.mjs` repeats a shot against the player with and without guarding. `threat-check.ts` replays 12 fights and measures how early each hit was signalled by the game logic. `escort.ts` compares active guarding and idle behavior on five short lantern deployments. `replay-check.mjs` checks every fighter at eight simulation ticks before and after a restart. Its optional third argument is a screenshot directory.

The campaign utility runs the same simulation as fast as the CPU permits. Arguments are company (`ward` or `ash`), length (`slice`, `short`, `full`), rules (`chronicle`, `free`), controller (`match`, `soldier`, `idle`), seed and optional density. The soldier controller declines heroes and mounts. Run `node tools/recheck.mjs` to compare all ten saved campaign reports against new runs, excluding CPU duration. Allow several minutes. Different JavaScript runtimes may diverge on long paths. Reported battle seconds are simulation time. Frame performance comes only from live browser measurements.

### Reproduce the 1080p benchmark

```powershell
foreach ($team in @('ward', 'ash')) {
  node tools/perf/bench.mjs --replay stress --phase breach --length short --mode chronicle --side $team --seed 137 --density 1 --preset balanced --width 1920 --height 1080 --aa fxaa --renderer webgl --warmup 3 --seconds 45 --audio --progress --nvidia --require-gpu "RTX 3050" --out "breach-$team.json"
}
```

To time the whole playable sector, use the following Edge replay. Both trials include the opening frames and end when the ninth order resolves.

```powershell
foreach ($team in @('ward', 'ash')) {
  node tools/perf/bench.mjs --browser edge --replay match --length slice --mode chronicle --side $team --seed 137 --density 1 --preset balanced --width 1920 --height 1080 --aa fxaa --renderer webgl --warmup 0 --audio --progress --nvidia --require-gpu "RTX 3050" --out "slice-$team.json"
}
```

For the maximum crowd test, use the **first, 45-second Chrome command**. Change `--density 1` to `--density 1.8` and use a new output name such as `"dense-$team.json"`. For the long test, allow about an hour for both companies to finish.

```powershell
foreach ($team in @('ward', 'ash')) {
  node tools/perf/bench.mjs --replay match --length full --mode chronicle --side $team --seed 137 --density 1 --preset balanced --width 1920 --height 1080 --aa fxaa --renderer webgl --warmup 0 --audio --progress --nvidia --require-gpu "RTX 3050" --out "full-$team.json"
}
```

The renderer check prevents a software or integrated GPU trial from being labeled as an RTX 3050 measurement. The first three seconds of each stress run are retained separately as `warmupStats`. The full match has no warmup exclusion. Open the [interactive performance report](reports/Performance.html) to inspect the busiest interval, largest stall and AI count in each full battle. The [test notes](reports/Results.md) and [meter guide](tools/perf/README.md) explain the raw measurements.

## Inside the project

- `src/sim` holds the fixed-step battle, command replay, combat, route grid, crowds and objective director. The breach and gate rebuild the routes used by troops.
- `src/art` generates characters and mount geometry, equipment and animation poses. `src/render` builds Greywake, lighting, weather, camera clearance, crowd draws and damage effects.
- `src/ui`, `src/input.ts`, `src/sound.ts` and `src/main.ts` connect the browser, HUD and sound to the simulation. `src/perf` measures pacing.
- [Asset and licensing notes](ASSETS.md) describe all authored and third-party material. [Field studies](Field-studies.html) collects the brief’s references and gameplay comparisons.
- [Gameplay capture](tools/capture/README.md) explains how to repeat the frame and audio passes using local tools. The supplied video plays without them.
- [Handoff](HANDOFF.md) summarizes what is playable, performance, caveats and the next three improvements.
