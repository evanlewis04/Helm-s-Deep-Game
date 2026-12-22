# What the tests showed

[Play](../Rainward-2.0.html) · [Compare gameplay](../Field-studies.html) · [Design and sources](Design.md) · [Interactive timings](Performance.html) · [Timing tables](Measurements.md)

The original and 2.0 used the same laptop and the supplied Rainward simulation lineage. The two factions are Rohan (`ward`) and Isengard (`ash`). A **Breach** session (`slice`) covers the watch, ladders, lantern and defence or capture of the outer works. The **breach stress test** starts inside the broken wall with the ranks already deployed. These answer different questions.

## Playing both sides

The playthroughs use three different methods.

- **Decisions from the HUD.** I selected keyboard actions after looking at the game in Chrome. [Rohan](studies/patrol-ward.json) used the standalone file with the browser offline. [Isengard](studies/patrol-ash.json) used the server and the climber. The title, roster, camera, blocking and respawns used normal player controls. These are assistant-directed Playwright sessions with pauses to inspect frames between groups of inputs. The displayed game clock excludes the pauses. They do not measure human reaction time or mouse feel.
- **Continuous play at live speed.** A separate keyboard controller reads the public HUD, including warning text, screen positions and prompts. It never reads the engine. Chrome played an intermediate Chronicle build, [Rohan](studies/live-ward.json) and [Isengard](studies/live-ash.json). The updated [Rohan](studies/live-ward-file-free-edge.json) and [Isengard](studies/live-ash-file-free-edge.json) sessions used What If in Edge from the standalone file. Taking screenshots and reading the DOM add overhead.
- **Replays.** The benchmark uses an automated driver inside the running game. CPU-only runs simulate the same fixed steps as fast as possible. An identical seed sets the route and encounter. Outcomes and durations can diverge with AI decisions, player movement, browser runtime and the point at which a frame is sampled.


Rohan’s guard had 100 renown at the first inspection at **0:29**. After the repel I chose Durn in the normal H picker. His hammer was particularly effective in the tight gap but could not reach the lantern bearer. Moving up to a gap between the merlons gave the bow a shot. The courier stopped, the second fuse still went up, and I used the fallback, held the breached wall, recovered the colours, sprinted into Stream Court, recovered the wounded and reinforced the standard. The [result screen](../evidence/patrol/ward/028.jpg) reads **3:33, 9/9, 76 defeated, no deaths**. This session exposed a generic “Blade” prompt for switching back from the bow. The release uses the actual weapon name.

The Isengard climber crested the wall and helped an ally. At **0:26** the HUD showed 16 health and 98 renown. The next inspection showed a death. The next life reached 100 by **0:36**. I took Grâsh and used Blood rush in the crush at the ladder. The 72-point cap mattered when it was time to disengage. I lost sight of the lantern on joining the escort, returned to the fight and delivered it. I stole the colours through the breach, then lost the last two orders. The [result screen](../evidence/patrol/ash/039.jpg) reads **4:15, 6/9, 99 defeated, one death**.

Two problems in that session led to further changes.

- [Before](../evidence/patrol/ash/019.jpg) and [after](../evidence/escort-guard.jpg) show what happened after joining with F and moving forward while guarding. The patrol and the re-test have different battles behind them. The [controlled comparison](studies/escort-view.json) isolates the entry with the same actions over three seeds, four assault kits and four timings per kit. In each of 48 cases F is followed by 0.1 s and 2.7 s holding W and K. Joining on the previous diagonal never ended within four metres. Looking nine metres ahead from the old spot got 23/48. A closer parallel start got 45/48. The release joins to the side and looks 11 metres ahead, reaching **48/48**. The player still has to face each attack. An unattended courier can die.
- In the [theft](../evidence/patrol/ash/031.jpg) the cloth went red when Isengard lifted it. Ione’s standard now [retains its Rohan colours](../evidence/recovered-colours.jpg) during a theft. Other contested standards continue to change hands.

### Keyboard controller at live speed

| Game | First offer | Choice | Time on results panel | Orders | Defeated | Deaths |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| Chrome, Rohan Chronicle | 0:30 | Caelan | 3:30 | 9/9 | 26 | 0 |
| Chrome, Isengard Chronicle | 0:23 | Grâsh | 4:03 | 7/9 | 116 | 0 |
| [Edge file, Rohan What If](../evidence/what-if-ward.jpg) | 0:30 | Caelan | 3:19 | 9/9 | 16 | 0 |
| [Edge file, Isengard What If](../evidence/what-if-ash.jpg) | 0:25 | Grâsh | 4:24 | 6/9 | 137 | 0 |

These are separate runs. Both What If sectors ended with the spillway intact. Isengard can still take the sector by winning orders elsewhere. The full campaign below also covers a successful detonation and fall of the Hornburg.

The first uninterrupted [Edge defence](studies/result-trial.json) reached 9/9 at 3:20 and [stopped before opening the result panel](../evidence/result-trial.jpg). The final objective had copied the combatant’s AI target. The HUD tried to look up a missing fighter when it drew that tick. The result now contains only its coordinates and display data, and the HUD checks the target. The repeat finished cleanly in 200.3 s of real time. The Edge attack finished in 264.5 s. Both use the standalone build with the fix. Its intact-wall chapter still had the old title. The release calls this branch **The east watch** and changes the F prompt too.

The updated [Chrome offline defence](studies/live-ward-file-free.json) also finished in 3:20 on the game clock. Caelan secured 9/9 orders with 16 defeated and no deaths. After [the lantern went out](../evidence/lantern-stopped.jpg), the new [east watch](../evidence/east-watch.jpg) began. The wall survived.

Separate inspectors in [Chrome](studies/endings-chrome-file.json) and [Edge](studies/endings-msedge-server.json) also force the final HUD frame on every faction and mode combination, and check the results and restart. These cover four Breach games from the watch and four direct starts in the dawn chapter per browser. A direct Isengard Chronicle deployment at dawn reports a preview because there is no earlier raid score.

## First infantry life and combat

- A [deliberately simple controller](../tools/playtest/first-watch.mjs) sampled objective and warning cues every 0.3 s. It was tested on eight seeds for [guard and shield](studies/first-watch.json), [climber](studies/first-watch-climber.json) and [pikeman](studies/first-watch-pikeman.json). **31 of 32** runs earned a choice on the first life. The pikeman on seed 42 died at 23.6 s and carried 77 renown forward. That run reached 100 at 36.8 s. [Original base roles](studies/first-watch-original.json) provide context. This checks whether the prompts can support play. It cannot rate how easily a new player reads them.
- In [12 matched threat trials](studies/threats.json) with three seeds, two population settings and both factions, the old selector gave 200 ms of notice on 291 of 457 unprotected hits. The new selector reached **423 of 457** on the same timeline. The count includes 292 of 296 melee hits and 101 of 112 arrow hits. Animation locks, direction and the player's own attacks still matter.
- The [camera audit](studies/cameras.json) compared 23,408 positions with the original. Moves over 1.5 m per simulation tick fell from 183 to zero. Frames with both head and chest blocked by static geometry fell from 52 to zero. The three distances also passed 103,893 checks covering hooks, stairs, the gate, the breach, vaults, charges and the opening glance at dawn. All 10,158 clear centred aim cases picked the target. These checks use collision proxies and static triangles. A nearby fighter, banner, weapon or horse may still cross the view.
- The [art checks](studies/poses.json) cover 36 mesh streams, 9,900 poses and 5,856 attack samples. The maximum tested hand-to-rung gap was 9.2 mm or less. Sampled hammer and pike grip errors were under a micrometre. The game uses procedural poses with separate near, middle and distant models. [See the rig in motion](studies/art/rig-comparison.mp4).

## Start to finish

The [tactical replay](../Breach-replays.html) shows two CPU Breach runs sampled at 5 Hz. Rohan scored 9/9 in 198.53 seconds. Isengard scored 9/9 in 252.83 seconds. The corresponding [Rohan](campaign/ward-slice-chronicle-match-137.json) and [Isengard](campaign/ash-slice-chronicle-match-137.json) records include the order ledger and participation. These are separate from the real-time timings.

The following full campaigns used the [instrumented command replay](../tools/playtest/campaign.mjs) at seed 137, normal density. Durations are rounded to the nearest second of game time. Each completed all seven phases. The game credited 56 raids against a target of 32 in the Isengard Chronicle. That earned a tactical win while Rohan held the field.

| Side and rules | Duration | Orders | First choice | Hero changes | Deaths | Wall | Field |
| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| [Rohan Chronicle](campaign/ward-full-chronicle-match-137.json) | 29:26 | 75/78 | 47.3 s | 8 | 7 | Breached | Rohan |
| [Isengard Chronicle](campaign/ash-full-chronicle-match-137.json) | 32:29 | 70/78 | 35.5 s | 10 | 9 | Breached | Rohan |
| [Rohan What If](studies/campaign-checks.json) | 30:11 | 70/77 | 47.3 s | 9 | 17 | Intact | Rohan |
| [Isengard What If](studies/campaign-checks.json) | 32:18 | 67/78 | 35.5 s | 9 | 9 | Breached | Isengard |

The [four traces](studies/campaign-checks.json) check the horn, ride-out, mounted reinforcements, presence of Ysra and Hildred, and completion. The civilian route, counterattack and final terrain differ when the wall survives. The AI controller is an experienced repeat player with internal position and timing information. Its scores give no estimate of a human win rate. Single-seed results do not establish balance.

## Movement in the keep

The [early playtest report](studies/playtest.md) and [campaign history](studies/routes-trial.json) are intermediate observations. After fixing the causeway and ladder network, a full What If defence still showed soldiers trying to reach the same point at the horn. The [controlled court test](studies/keep.json) placed 18, 27 or 40 defenders in the high court with the player both near and far. With 40 defenders the mean peak within 2.5 m of the horn dropped from 26.7 to 12.0. The share of one-second samples with movement intent but less than 12 cm travelled fell from 39.95% to 0.32%. Nine retreating guards got through in all 36 tests. These are isolated formation tests without combat.

Returning defenders now use a shared path until they reach the flat court, then split into files. A counterattack in a later long replay also revealed a captain reappearing at the gate about 4.5 m from the attacking player. New arrivals on the road and in the mounted column check the player's position. The relief rides in from the adjacent ridge if the player reaches the intended entry early.

The longer check counts a grounded AI actor as stalled after four successive seconds of trying to walk while moving less than 12 cm. It counts each subsequent affected sample, so a long incident contributes several. The player test flags one second of unsuccessful movement while trying to approach an order. Both measures have limits. A stationary rank can be intentional. The test can miss shorter instances of crowding.

| Campaign | Earlier 2.0 stalled / sampled | Final stalled / sampled | Enemy returns within 8 m at similar height |
| --- | ---: | ---: | ---: |
| Rohan Chronicle | 4,565 / 268,550 | 304 / 271,039 | 0 / 5,763 |
| Isengard Chronicle | 3,279 / 300,561 | 698 / 286,651 | 0 / 5,484 |
| Rohan What If | 492 / 260,341 | 359 / 263,649 | 0 / 5,306 |
| Isengard What If | 2,025 / 299,470 | 528 / 286,651 | 0 / 5,417 |

No player jams or invalid grounded positions were recorded in these four runs. Of the 21,970 enemy returns observed while the player was alive, none were inside the eight-metre radius and 2.2 m height window. A return means an existing soldier went from dead to alive. New units arriving for the first time are outside that count. [Contested spawns](../tests/playtest-reserves.test.ts) and [formation tests](../tests/playtest-formation.test.ts) cover several new arrivals separately.

### When the wall opens

An intermediate build completed both the [Rohan](studies/timing-trial/browser/slice-ward.json) and [Isengard](studies/timing-trial/browser/slice-ash.json) sectors in Edge. The opening of the breach still took 105.9 ms on defence and 101.4 ms on attack. Simulation accounted for 60.5 and 59.7 ms on these frames. A change to the wall’s layout invalidates routes for the whole army at once.

The old search built a complete distance map for each new destination before returning the first route. The [updated search](../src/sim/field.ts) pauses as soon as the requested route is settled, keeping its pending cells for soldiers starting farther away. Every step costs at least one. A path of cost 20 or less cannot improve after checking all paths through 20 steps. The same argument holds at every depth, including ladders, diagonals and potential ties. The old traversal order is preserved.

The [comparison test](../tools/perf/flow.test.ts) matched 88,632 route requests, including every cost and next step along 6,422,937 visits to cells. It could pause early on 80,321 requests. Another test interleaved 500 requests with changes to ladders, gates and breach state and evictions of older maps. Both use the [full search](../tools/perf/full-search.mjs) as a reference.

In the [prototype](studies/paths-trial.json), dense median simulation time for the blast dropped from 65.51 to 32.41 ms on defence and 69.54 to 23.72 ms on attack. I repeated the [paired study](studies/paths.json) after integrating the search. Each row below uses three runs per algorithm in alternating order. Each pair produced the same order ledger, outcome and sampled soldier state. These CPU measurements include command selection and the simulation step. They exclude graphics and audio. Each row counts steps over 25 ms across its three runs.

| Route | Median blast, old → new (ms) | Median simulation total, old → new (s) | Steps over 25 ms, old → new |
| --- | ---: | ---: | ---: |
| Rohan | 38.30 → 27.22 | 4.45 → 4.22 | 10 → 2 |
| Isengard | 25.70 → 14.54 | 5.41 → 5.10 | 8 → 0 |
| Rohan ×1.8 | 36.64 → 24.46 | 7.85 → 7.55 | 12 → 1 |
| Isengard ×1.8 | 31.44 → 18.06 | 10.53 → 9.85 | 9 → 0 |

Across all 12 pairs, 39 steps exceeded 25 ms with the full search and three with the new one. Timing varied with host load across both studies. Faster pathfinding removes one source of spikes. Audio, drawing a newly visible breach and the browser can still stall the frame.

The real-time Edge runs showed a shorter opening frame on both sides. On [defence](browser/slice-ward.json) that interval fell from 105.9 to **70.0 ms**, with 38.4 ms in simulation. On [attack](browser/slice-ash.json) it fell from 101.4 to **58.0 ms**, with 25.8 ms in simulation. The two routes recorded 20 frames over 34 ms, down from 33 in the earlier 2.0 trial. Both ended 9/9. The attack still had a 116.3 ms interval on the wall around 0:58. Its simulation and CPU rendering measurements totalled 8.9 ms. Those counters do not explain the remainder.

## Renderer and recording

The [field guide](../Field-studies.html) selects 16 before/after pairs. The folders contain [29 original](../evidence/before) and [29 updated](../evidence/after) views. The [before](studies/before.json) and [after](studies/after.json) records include the exact camera vectors and field of view. Each pair uses the original camera, game tick, phase, role, seed 137 and native 1920 × 1080 Balanced/FXAA WebGL 2. With changed animation, spawns and AI, fighters can occupy different places. The closest enemy at the west landing is 1.35 m away in the original and 1.42 m in 2.0. Check [turning and climbing in motion](../Field-studies.html#turning), the [reflection comparison](../Field-studies.html#court) and the [decisions and references](Design.md).

The [continuous clip](../Rainward-2.0-Gameplay.mp4) is a single 76-second game sequence at 1080p and 30 frames per second with the HUD. It begins in the wall chapter and contains a two-second pause in the earned roster. A scripted input stream played the fight. One Chrome run supplied the frames, a second matching pass captured the game’s actual Web Audio mix. The player fought for 74 simulated seconds, repelled four ladders, switched to Caelan and defeated 31 enemies. The CPU predictor differed slightly from the two browser passes in final position and health. The [capture notes](../tools/capture/README.md) explain the recording method and [media audit](studies/gameplay.json) covers decoding and sound levels. The recording uses the release build after the navigation change. I recorded three audio passes with the same inputs and kept the one with the smallest maximum delay on the audio clock, 14.7 ms. The stereo mix measured −19.3 LUFS with a true peak of −2.2 dBFS. The individual frames were captured offline, so use the separate real-time runs to judge frame pacing.

### Checking the cold start

[Chrome](studies/renderers-chrome.json) and [Edge](studies/renderers-edge.json) ran six combinations each. WebGL 2 covered Low without filtering, Balanced FXAA and High with both FXAA and 4× MSAA. WebGPU covered High FXAA and Balanced 4× MSAA. Low renders at 1280 × 720 in these trials. The others use 1920 × 1080.

The [initial WebGPU trial](studies/renderer-trial.json) passed translation, but the actual browser compiler rejected a non-uniform derivative. Look at the absent trees and crags in [the failing dawn shot](../evidence/gpu-dawn-trial.jpg). Moving the derivative before the branch restored the ridge in [WebGPU](../evidence/webgpu-dawn.jpg) and preserved [WebGL 2](../evidence/webgl-dawn.jpg). All 42 modules subsequently compiled on both browsers. A second failure was independent of that defect. A cold start could expose [unfinished scenery](../evidence/early-wall.jpg) on WebGL. The loading screen now covers shader preparation and two more draws. [The same wall after the fix](../evidence/ready-wall.jpg) shows the tree line.

High/FXAA WebGL versus WebGPU mean absolute differences, in 8-bit colour levels from JPEGs with the HUD, are below. These are sensitivity checks for missing geometry and shader errors. They are affected by image compression and cannot rank image quality or speed.

| Trial | Wall | Breach | Dawn |
| --- | ---: | ---: | ---: |
| [Chrome after fixes](studies/appearance-chrome.json) | 0.042 | 0.009 | 0.051 |
| [Edge after fixes](studies/appearance-edge.json) | 0.136 | 0.084 | 0.052 |

The first Chrome dawn comparison was 6.985. The developer launcher can select WebGPU on this laptop. WebGL 2 remains the dependable option for local play and is the only backend in the standalone HTML.

## Frame pacing on the laptop

[Interactive report](Performance.html) · [Before and after tables](Measurements.md) · [Flags and calculation](../tools/perf/README.md)

The RTX 3050 Laptop GPU reports 4,096 MiB. The graphics driver was 610.74. All paired measurements used native 1920 × 1080, device pixel ratio 1, Balanced with FXAA, WebGL 2 and audio. There was no adaptive resolution. All runs used the same machine. They were run in sequence, in fresh browser profiles. The full browser passes used Chrome and the complete shorter Breach sectors used Edge. Each direct stress test covered 45 s in Chrome after 3 s of warmup. Full battles include the opening frames. See the tables for the count of full and reduced-rate AI separately from distant scenery.

The original was measured again. An exploratory [dense Isengard trial](baseline/dense-ash.json) contained a hitch of about 1.07 s. Its cause was not isolated. Other exploratory timings remain in [baseline](baseline). The comparison uses the matched `stress1` and `stress18` pairs, both `sector` files and both `full` files. Small single-run differences can reflect browser or host activity. The 1% low describes the slow tail. A single much longer frame can still be visible. Whole-device NVIDIA memory readings were sampled about every two seconds. They include other processes and may miss brief peaks.

### What changed at 1080p

**Every release run averaged at least 55.38 FPS, with a 1% low of at least 36.39 FPS.** The 30 FPS target was met on this laptop. That does not guarantee every frame arrived within 33 ms.

- **Crowded breach.** At 1.8× density [Rohan](browser/dense-ward.json) averaged 55.63 FPS, up 0.10. [Isengard](browser/dense-ash.json) averaged 55.40, down 0.97. The 1% lows rose from 30.53 to 36.39 and from 35.56 to 36.42 FPS. Rohan averaged 181 full-rate fighters, including the living player, and 65 with reduced updates. Isengard averaged 172 and 72. The camera saw up to 2,824 or 2,641 additional formation members. These are scenery. At **normal density**, the largest regression was Rohan’s 1% low, down from 51.40 to 38.69 despite a worst frame of only 38.7 ms. This measure averages all of the slowest 1%.
- **Breach from the start.** Edge averaged 55.55 FPS for Rohan and 55.49 for Isengard. Both lost just under one frame per second against the original. The 1% lows decreased by 1.30 and 2.59 FPS. The timing of the blast and scores are covered [above](#when-the-wall-opens).
- **Full siege.** The [defence](browser/full-ward.json) ran for 1,749.67 game seconds, with 76 of 78 orders secured. The [attack](browser/full-ash.json) took 1,929.37 seconds, with 66 of 78 orders. Isengard earned 54 raid credits against a target of 32 before daylight and Rohan held the field. The frame rates slipped from 56.30 and 56.55 to 55.74 and 56.13 respectively. Both 1% lows improved, to 40.75 and 46.43. The slowest complete 30-second intervals averaged 53.91 and 55.61 FPS. The combined number of frames over 34 ms fell from 137 to 101 despite the extra play time.
- **Hitches.** Across both full sieges the count above 100 ms **rose from 4 to 14**. Rohan had 12, including a 175.9 ms frame around 1:05. Isengard had two, with one 271.1 ms interval around 0:26. Both worst frames came on the wall, with around 5 ms of CPU rendering and little simulation time recorded. The full battles still had visible stalls. No game pause or hidden tab was recorded in any timed run. The largest interval between consecutive GPU samples in the eight release reports was 2.02 seconds.

Each case measures one controlled route. Small differences should be interpreted cautiously. The full browser timings and the separate CPU traces can differ in scores and duration. Whole-device peak readings reached 448 MiB for the defence and 475 MiB for the attack.

The [earlier 2.0 defence](studies/timing-trial/browser/full-ward.json) averaged 57.28 FPS, but 17 intervals exceeded 100 ms. The worst was 404.9 ms during the retreat. Whole-device memory changed substantially during that run. There was 861 MiB already in use in the first sample, followed by roughly 1,200 MiB during play, then a sudden drop to 378 MiB about 1,242 seconds into the measurement. The longest stall preceded the drop by more than a minute. These measurements do not establish the cause. The [earlier attack](studies/timing-trial/browser/full-ash.json) timed out after a gap of 1,344 s in device sampling. Neither is used as a release timing. All eight timings were repeated for the build with the new path search.

### Checking the memory increase

A separate [memory study](studies/memory.json) ran the 1.8× breach twice per side per version, reversing launch order between repeats. Chrome started with a fresh profile each time. The Windows counter measured the dedicated allocation of that Chrome instance’s GPU process. There were 21 samples two seconds apart per run after the initial three seconds. Each row combines 42 readings per build.

| Dense route | Original median / peak MiB | 2.0 median / peak MiB |
| --- | ---: | ---: |
| Rohan | 327.98 / 351.25 | 354.58 / 378.50 |
| Isengard | 318.69 / 336.20 | 363.41 / 385.92 |

The median of all 84 readings per version rose from 322.16 to **358.73 MiB**, an increase of 36.57 MiB. The dedicated process counter covers the browser’s GPU work across Windows adapters. It excludes shared memory and other browser processes. Whole-device readings were zero before launch and again after closing each test instance, peaking at 361 MiB in the original and 386 MiB in 2.0. The two counters have different scopes and clocks. Neither isolates game texture memory. These instrumented passes are excluded from the FPS tables.

## Build and test scope

The supplied release passed 43 tests before any changes. The 2.0 suite passes **123 tests**. The release also compiled with TypeScript, Vite and the standalone packer. The [ten recorded CPU cases](../tools/recheck.mjs) reproduced their ledgers and measured game state, excluding host CPU runtime. They include both factions, inactive players, unpromoted infantry and long campaigns.

[Window checks](studies/window-checks.json) covered 1,846 browser ticks across 11 routes. Forty-eight HUD combinations cover six deployment states at eight desktop sizes from 800 × 500 through 1920 × 1080. The menu inspections included seven sizes in each browser. In these scenarios no clipped menu control, camera penetration or detected HUD intersection remained. The test checks defined rectangles and cannot cover every arrangement of troops and indicators.

A [restart check](studies/restarts.txt) replayed each 48-second stress deployment twice in each browser. It compared eight checkpoints per side, including every unit’s position, health, action and target. The two identical input streams matched on every restart. At the end the selected player state also agreed with the timed run. The Rohan player had zero health at the last sample. The stress run ends by duration, independent of the outcome.

Browser checks also included ordinary starts, the developer shortcut, keyboard and portrait selection, transitions back to a fresh match, replay takeover and offline access. [Chrome file](studies/confirm-chrome-file.json) and [Edge server](studies/confirm-msedge-server.json) confirm the five weapon swaps, courier entry and a successful theft with Rohan cloth. See the [test instructions](../tools/playtest/README.md) and [recording procedure](../tools/capture/README.md). The [release check](studies/release-chrome.json) opened all 16 pairs, played and sought through each video, followed seven playable links, tried F2 and checked 20 gallery and report layouts with the network disabled. [Verification](studies/verification.json) links the evidence to the built JavaScript and the standalone game’s checksum.

The full playtests were automated. The two assistant-directed runs were Breach missions controlled by keyboard, with decisions between pauses. No claim here rests on a separate human user study, a test of mouse sensitivity by hand or a playthrough on another GPU.
