# Performance and play tests

The crowded breach at gameplay density cleared the **30 FPS target at 1080p** on this laptop. At standard density the two 45-second trials averaged **55.98 FPS for Guard and 55.89 FPS for Ash**. The slowest complete 30-second interval across the full matches averaged **55.10 FPS**. Individual frames exceeded the 33.3 ms budget. The largest full-match stall was 175.2 ms.

[Inspect the two full matches](Performance.html) · [View the moving comparisons](../Field-studies.html) · [Start the game offline](../Rainward.html)

## Frame pacing

| Run and raw record | Real time | Frames | FPS | Median ms | p95 ms | p99 ms | Worst ms | Over 34 / 50 / 100 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Guard breach](browser/breach-ward.json) | 44.98 s | 2,518 | 55.98 | 17.8 | 18.5 | 19.1 | 68.2 | 2 / 2 / 0 |
| [Ash breach](browser/breach-ash.json) | 44.98 s | 2,514 | 55.89 | 17.8 | 18.6 | 19.1 | 59.0 | 3 / 1 / 0 |
| [Guard 1.8×](browser/dense-ward.json) | 44.98 s | 2,518 | 55.98 | 17.8 | 18.4 | 20.2 | 98.6 | 5 / 2 / 0 |
| [Ash 1.8×](browser/dense-ash.json) | 44.97 s | 2,517 | 55.97 | 17.8 | 18.5 | 19.6 | 71.3 | 1 / 1 / 0 |
| [Guard full](browser/full-ward.json) | 27:13 | 91,396 | 55.96 | 17.8 | 18.5 | 19.3 | 167.5 | 108 / 45 / 7 |
| [Ash full](browser/full-ash.json) | 31:37 | 106,156 | 55.97 | 17.8 | 18.6 | 19.3 | 175.2 | 126 / 46 / 4 |

Both full matches ran to a result. Neither run registered a pause, hidden frame or change of renderer. Only 5 of the 5,032 measured intervals in the two normal-density direct starts exceeded 34 ms. The game clock advances in fixed steps. The totals above use real elapsed frame intervals.

- **Guard.** The game clock finished at 27:13. The team won 77/78 orders. The player died 6 times and made 7 earned hero changes. The company evacuated 9 guards. The first and last complete windows averaged 56.02 and 55.66 FPS. The slowest averaged 55.59 FPS from 11:30 to 12:00. The longest frame came during the dawn charge at 26:58. The breach phase itself lasted 5:38, averaging 55.88 FPS with 18.5 ms p95.
- **Ash.** The game clock finished at 31:37. The team won 68/78 orders. The player died once and made one earned hero change. The player earned 51 raid credits, exceeding the 32 required. The Guard held the field at dawn. The first and last complete windows averaged 56.07 and 55.97 FPS. The slowest averaged 55.10 FPS from 9:00 to 9:30. The longest frame came during the lantern run at 9:08. The breach phase itself lasted 7:06, averaging 55.97 FPS with 18.6 ms p95.

## Fighters, startup and device load

Each population is shown as **mean / peak**, rounded to the nearest fighter. The final column shows average GPU utilization and maximum sampled device memory.

| Run | Full AI | Reduced AI | In view, total | Of those, distant | Ready | First frame | GPU / peak MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Guard breach | 93 / 125 | 36 / 45 | 1,148 / 1,652 | 1,074 / 1,556 | 6.03 s | 6.07 s | 46.3% / 1,706 |
| Ash breach | 94 / 124 | 42 / 82 | 168 / 1,669 | 124 / 1,539 | 6.01 s | 6.02 s | 41.9% / 1,706 |
| Guard 1.8× | 177 / 222 | 60 / 77 | 2,272 / 3,024 | 2,135 / 2,861 | 6.55 s | 6.57 s | 65.2% / 1,704 |
| Ash 1.8× | 158 / 218 | 86 / 149 | 286 / 3,079 | 210 / 2,835 | 5.94 s | 5.98 s | 45.7% / 1,704 |
| Guard full | 114 / 185 | 46 / 111 | 1,110 / 1,724 | 1,025 / 1,590 | 5.98 s | 6.01 s | 53.3% / 1,722 |
| Ash full | 100 / 189 | 53 / 155 | 332 / 1,739 | 260 / 1,574 | 5.66 s | 5.68 s | 48.7% / 1,725 |

The opening three seconds of the direct Guard and Ash breach starts peaked at 59.7 and 53.1 ms. The Guard warmup had 2 intervals above 34 ms and the Ash warmup had 2. The largest peak during either full match was 1,725 MiB of the available 4,096 MiB. Peak sampled device temperature was 71 °C in the Guard match and 69 °C in the Ash match. These are whole-device readings.

**Maximum developer density**

At 1.8×, Guard averaged 55.98 FPS with a 18.4 ms p95. Ash averaged 55.97 FPS with a 18.5 ms p95. Up to 222 fighters ran full AI. The peak camera count reached 3,079, including distant formations. This setting is a separate load test. An order can unfold differently as more soldiers join. Each high-density trial has its own population and time distribution.

The [earlier Guard run](comparisons/guard-before-startup.json) took 27:13. It averaged 56.23 FPS and hit a worst frame of 220.0 ms. That build predates the revised Ash escort, guard feedback, bow cues and startup work. The table above uses the release build.

**A repeat after the finish-line check**

The [first Ash record](comparisons/ash-result-check.json) reached the result after 31:37 of game time. The old reporter polled for the result every 140 ms. It recorded 307.6 ms as paused and zero hidden intervals. The render loop stops play when it opens the result panel. A late poll can include time on that panel. The reporter now checks for completion on every frame. It still rejects a pause or hidden frame. The flagged run is retained only for comparison. The [repeat before adding bow cues](comparisons/ash-before-arrows.json) had no pauses or hidden frames and the same outcomes for all 78 orders. It averaged 56.08 FPS.

The earlier 45-second measurements, after startup work and before bow cues, are available for the [normal Guard](comparisons/pre-arrows-breach-ward.json), [normal Ash](comparisons/pre-arrows-breach-ash.json), [dense Guard](comparisons/pre-arrows-dense-ward.json) and [dense Ash](comparisons/pre-arrows-dense-ash.json) trials.

The local launcher now starts the mix on the first trusted click or keypress in direct replays. This small HTML change followed the Chrome benchmarks and the HUD comparisons. The gameplay, renderer, styles and audio modules are byte-identical. The Edge sector runs and final offline checks include the launcher change.

## Test conditions

The six primary runs used desktop Chrome in a fresh, windowless profile on this Windows laptop. Two additional Breach replays used Edge on the same laptop. ANGLE reported **NVIDIA GeForce RTX 3050 Laptop GPU**, device 0x25A2, D3D11, driver 32.0.16.1074. The laptop exposes other adapters. Each primary trial required the renderer string to include “RTX 3050” and a native 1920 × 1080 drawing buffer at scale 1, DPR 1. The local production server supplied the game. The browser launched without a screen recorder. In-game audio was running.

- **Settings.** WebGL 2, Balanced, FXAA, 1,536² dynamic shadow map, rain, lighting, smoke, Chronicle and seed 137. The main tests use density 1. The two extra developer runs use 1.8. Stress starts directly at the breach. It holds the first order while reinforcement and combat continue. The match controller plays the entire route from infantry to the results screen.
- **Timing.** These are elapsed times between successive starts of the browser render loop. They include long intervals. The meter does not measure GPU execution or monitor scan-out. The 95th percentile means 95% of measured intervals were at or below that many milliseconds. The target of 30 FPS allows about 33.3 ms per frame. The meter also counts intervals over 34 ms to allow for timer rounding.
- **Start.** Only the stress trials isolate the first three simulation seconds. Each original JSON retains that segment as `warmupStats`. Full matches include the initial frames and run to the result with zero warmup exclusion. Opening times start at navigation. A fresh browser profile may still benefit from existing operating-system and driver caches.
- **Crowds.** Active fighters include the player, allies and enemies in the close band, elite characters, active climbers and the courier. A fighter enters the close band at about 22 m and stays to 25 m. These bodies update at 30 Hz. Ordinary, more distant live soldiers run at 10 Hz on staggered ticks. Distant ranks use shared poses and formation movement. They respond to changes in the siege and have no independent combat logic.
- **Visibility.** The camera count is a CPU estimate based on the camera frustum. It includes the distant band. A figure behind another soldier or a stone may still count. The simulation and visibility columns overlap. Maxima need not occur on the same frame. The Ash camera often faces inward, so it sees far fewer distant figures on average.
- **Memory.** NVIDIA readings sample the entire device every two seconds, including all other processes. A sample can miss a short peak. The totals include the desktop and browser.
- **Reproduction.** Follow [the README](../README.md#reproduce-the-1080p-benchmark) on a quiet machine. [Meter notes](../tools/perf/README.md) explain the fields, sampling and commands for alternate APIs. The [interactive report](Performance.html) works from disk.

## Changes and comparisons

**First column during normal play.** The table uses the full 30-second measurement window containing the completion of the third order. It captures other activity as well. The before and after runs also differ in other ways, including combat cues. The window maxima are independent of the isolated traces below.

| Route | Window | Earlier worst | Release worst | Release average |
| --- | --- | ---: | ---: | ---: |
| Guard | 1:30–2:00 | 220.0 ms | 144.3 ms | 55.61 FPS |
| Ash | 2:00–2:30 | 218.9 ms | 51.0 ms | 56.19 FPS |

Each side reproduced all 78 entries of its earlier order ledger, including exact simulation times, sides and participation. This is a fixed-seed comparison. It does not predict repeatability across browsers or hardware.

**First contact.** A decision could begin an AI strike and then have its windup replaced by locomotion in the same tick. The actor now remains in the attack state through the contact event. The attacking edge, incoming chevrons and countdown are attached to the windup. The cue favors the nearest impact and merges attackers in nearly the same direction. A separate arc shows the direction of damage taken. A single hammer or sword sweep reports its combined damage and number of contacts.

**Rear threat hitch.** An earlier HUD used stacked CSS drop shadows on first display of an urgent rear threat. A browser trace implicated raster work, and a no-filter comparison removed the long task. Replacing the costly effect with an outlined graphic brought the worst warmed-up interval in the immediate comparison from [275.9 ms](comparisons/shadows-ward.json) to [62.3 ms](comparisons/outline-ward.json) for Guard and from [249.9 ms](comparisons/shadows-ash.json) to [61.2 ms](comparisons/outline-ash.json) for Ash. Those are individual trials. The current release is measured separately above.

**Opening hitch.** [Instrumented runs](comparisons/audio-at-join.json) found cold Web Audio context creation taking 202–380 ms in two ordinary trials. Attaching the reverb required another 49–53 ms. Disabling the sound mix left an initial 111 ms frame. The new build prepares a silent graph and calculates the initial paths behind the loading screen. Starting audio in [two repeat trials](comparisons/audio-prepared.json) took 2.0 and 1.3 ms. The original graph cost moved into loading. It still takes roughly six seconds to reach ready. In the three-second stress warmups before the arrow update the worst interval went from [438.9 ms](comparisons/first-load-ward.json) to [56.6 ms](comparisons/pre-arrows-breach-ward.json) for Guard and [126.5 ms](comparisons/first-load-ash.json) to [54.3 ms](comparisons/pre-arrows-breach-ash.json) for Ash.

**Column handoff and opening rush.** The longest frames in earlier full matches landed on the first moving order. The third post changed hands at 92.30 seconds on Guard and 128.43 seconds on Ash. A [paired browser trace](comparisons/transition.json) showed about 238 ms in a GPU raster worker in the Guard example. The moving markers now use a thin outline and a small box shadow. During rain, the game also prepares likely opening routes a fighter at a time. Moving ladders invalidate only the path maps that allow climbing.

| Event | Guard before / after, ms | Ash before / after, ms |
| --- | ---: | ---: |
| First attack after rain | 83.9 / 45.5 | 83.6 / 43.4 |
| First moving column | 249.6 / 45.4 | 225.9 / 63.2 |

These peaks measure gaps between tracing callbacks within 0.67 seconds of the event. Each run fast-forwarded to about five seconds beforehand. In an intermediate comparison, removing filters on the Guard HUD and replacing only marker shadows on Ash gave 37.2 and 47.2 ms respectively around the event. The intermediate Ash trial also had a 262.4 ms game-loop interval just after the fast-forward. The linked records include this and other intervals outside the event. The trace uses a separate clock and has its own overhead. It is useful for locating work. Use the uninterrupted measurements above for actual frame pacing.

**Edges and frame pacing.** A previous matched set ran 35 seconds per configuration on the same breach, camera, seed and resolution with a separate three-second warmup. Those runs were made before the final HUD and audio revisions. They informed the preset. The current release numbers are above.

| Renderer and AA | FPS | p95 ms | Worst ms | GPU mean / peak | Ready |
| --- | ---: | ---: | ---: | ---: | ---: |
| [WebGL 2, no smoothing](comparisons/webgl-off.json) | 56.55 | 18.2 | 210.6 | 44.7 / 76% | 2.54 s |
| [WebGL 2, FXAA](comparisons/webgl-fxaa.json) | 56.61 | 18.1 | 133.0 | 43.9 / 66% | 2.27 s |
| [WebGL 2, 4× MSAA](comparisons/webgl-msaa.json) | 56.74 | 18.1 | 113.0 | 59.6 / 100% | 2.48 s |
| [WebGPU, FXAA](comparisons/webgpu-fxaa.json) | 56.59 | 18.2 | 164.1 | 53.6 / 82% | 4.51 s |

The [motion study](../Field-studies.html#motion) shows native crops of thin edges. Unfiltered rails and blades sparkle during a camera turn. FXAA softens the rims but leaves more GPU headroom. Four-sample MSAA keeps crisp diagonals. No temporal history is used, and the review found no persistent trailing image behind the moving ladder or weapons. Temporal AA and temporal upscaling were not evaluated. The WebGPU adapter reported NVIDIA Ampere without an exact model name. The default is WebGL 2. WebGPU is available as an experiment over localhost.

## Gameplay verification

### Playable Breach on Edge

I also ran the short sector through to its result in Edge 159.0.4402.72. These two input replays start as infantry in the rain and advance normally through all four phases, with no hold on the breach or warmup exclusion. The resolution, preset, seed, audio and GPU match the Chrome tests. The Guard repelled 4 ladders. The Host climbed 3. Both used earned swaps, crossed into the breach phase and completed all nine orders. The Guard won all nine orders in both runtimes. At Rain Court in the Ash run, the Guard won in Edge and the Host won in Node. The other eight orders agreed. The Host took the sector in both.

| Side | Game clock | Won | First unlock | Swaps / deaths | Frames | FPS | Median ms | p95 ms | Worst ms | Over 34 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Guard](browser/slice-ward.json) | 3:28 | 9/9 | 0:33 | 2 / 1 | 11,665 | 55.95 | 17.8 | 18.5 | 169.7 | 10 |
| [Ash](browser/slice-ash.json) | 4:02 | 7/9 | 0:30 | 1 / 1 | 13,533 | 55.98 | 17.7 | 18.5 | 194.2 | 22 |

**Checking the wall hitches.** In the original Guard run, the two intervals above 100 ms fell at 97.71 and 97.88 seconds. In the original Ash run, six such intervals fell between 25.99 and 33.22 seconds. I repeated the same starts twice per side with fresh Edge profiles, keeping the GPU and game settings unchanged. In the [108-second Guard trials](comparisons/wall-repeat-ward.json), the worst intervals were 63.2 and 59.6 ms. In the [45-second Ash trials](comparisons/wall-repeat-ash.json) they were 57.5 and 66.7 ms. The stalls did not repeat. Their cause remains open. The table keeps the uninterrupted sector measurements. To reproduce the shorter checks, add `--runs 2` and either `--seconds 108` or `--seconds 45` to the respective Edge sector command.

The [tactical replays](../Breach-replays.html) show the two Node recordings below. The viewer samples individual positions, ladder states, health, objectives and selected warnings five times per second. It interpolates movement between samples. The [generator](../tools/replay-map.ts) checks every order and final outcome. Its two launch links start live local games. Use **F6** to take over the 3D replay.

### Campaign checks

The campaign tool sends commands to the same fixed-step simulation without a renderer. A [repeat on the release build](../tools/recheck.mjs) matched all ten saved reports exactly, excluding CPU time. Numbers below come from **Node 22.18, seed 137, density 1** unless marked. Use them to investigate the battle logic and its pacing. The measured browser runs above are the performance evidence. The seed is repeatable for a given build and runtime. Exact paths, collisions and scores can diverge across JavaScript runtimes during long battles. For instance, the full Guard runs agreed on the first three orders. The first moving column finished at 103.90 seconds in Chrome and 107.17 seconds in Node. Both completed all 78 orders.

| Input run | Time | Orders secured by team | Hero swaps | Deaths | Breach crossings | Outcome |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| [Guard · Breach](campaign/ward-slice-chronicle-match-137.json) | 3:26 | 9/9 | 2 | 1 | 74 | Held the sector |
| [Ash · Breach](campaign/ash-slice-chronicle-match-137.json) | 4:15 | 8/9 | 1 | 1 | 77 | Took the sector |
| [Guard · Quick](campaign/ward-short-chronicle-match-137.json) | 6:44 | 19/20 | 3 | 2 | 76 | Greywake stands |
| [Ash · Quick](campaign/ash-short-chronicle-match-137.json) | 7:16 | 17/20 | 1 | 1 | 78 | 14 credited raids, 8 required |
| [Guard · Full](campaign/ward-full-chronicle-match-137.json) | 27:55 | 77/78 | 5 | 4 | 93 | Nine guards evacuated, horn sounded, mounted sortie |
| [Ash · Full](campaign/ash-full-chronicle-match-137.json) | 32:32 | 69/78 | 1 | 1 | 93 | 57 credited raids, 32 required. Guard wins the field at dawn |
| [Guard · Quick, What If](campaign/ward-short-free-soldier-137.json) | 6:20 | 14/20 | 0 | 6 | 0 | Intercepted the runner and saved the wall |
| [Ash · Quick, What If](campaign/ash-short-free-soldier-137.json) | 7:30 | 16/20 | 0 | 6 | 80 | Delivered the lantern and captured Greywake |
| [Ash · Quick, idle](campaign/ash-short-chronicle-idle-137.json) | 7:37 | 8/20 | 0 | 4 | 81 | Failed with zero personal raid credits |
| [Guard · Quick, idle What If, seed 7](campaign/ward-short-free-idle-7.json) | 7:38 | 11/20 | 0 | 0 | 75 | Allies won while the soldier stood still |

**How to read these runs.** The first six rows use Chronicle and allow earned swaps. The two active What If runs decline all heroes and mounts. The last two are negative controls. Team victories are possible without individual participation in What If. The Ash Chronicle raid score requires individual contributions. The two short Breach routes end at the wall. The longer routes play through dawn.

- All ten runs passed checks for ordered phase visits, finite actor states, gate combat during the wall assault, a finished result and a frozen simulation after the result. All four ladder lanes saw use. The Guard repelled four ladders in the short sector and 17 in Full. The Ash controller reached the top three times in the sector and ten in Full.
- The crossing totals count distinct Ash unit IDs observed beyond the wall in the spillway corridor, sampled every half second. A unit can traverse other routes. They check navigation through the opening.
- Every longer campaign saw the counterattack, signal, open gate and rider descent. In each full run 59 mounted Guard IDs reached the ford area. In the Guard run nine guards reached safety. In the Ash run five of the withdrawing nine were lost.
- A half-second proximity sample found an opposing fighter within seven metres, on approximately the same level, during about 66% of the Guard full route and 80% of the Ash full route. The test includes movement, rain, escorting and respawns. Proximity is only a rough indicator of pressure. The Guard controller still finds quiet stretches and the repeated post fights can feel similar.

### How early the player gets a warning

The first indicator only tracked swings aimed directly at the player. In the Ash tests, **139 of 303 unblocked hits came from arrows**. The current HUD has a pointed shaft for ranged attacks. It follows an archer’s draw into the arrow’s flight and clears when the target steps clear. A short chevron covers melee swings. If a swing can reach the player after its main target moves away, the same contact geometry is used to warn of the danger. The renderer highlights the attacker’s edge. A wide arc after contact shows the direction of a hit or a successful guard.

The display selects at most three directions. It merges close angles and gives priority to the first contact. Blows due to finish while the player is invulnerable are suppressed. A dodge, a moving target, an interrupted windup or a newly blocked path can still prevent the hit.

| Side | Unblocked hits | At least 200 ms of warning before | At least 200 ms of warning now |
| --- | ---: | ---: | ---: |
| Dawn Guard | 167 | 147 | 152 |
| Ash Host | 303 | 149 | 288 |
| Combined | 470 | 296 (63.0%) | 440 (93.6%) |

[The paired check](../tools/threat-check.ts) runs the old and new selection logic on the **same simulation state** at each of 17,280 ticks. There are 12 direct breach starts, each 48 seconds long, covering both companies, seeds 137, 7 and 42 and densities 1 and 1.8. The count requires that the impending source was selected at least once, six or more ticks before the hit. A nearby attacker from the same direction earns no credit for it. The [individual results](campaign/cues.json) also contain the count with any advance warning, which rose from 299 to 452. The new code signalled 134 out of 139 arrow hits at least 200 ms early.

These are opportunities to show the cue. The method does not measure input latency, noticeability, continuous onscreen time or how quickly someone can react. Thirty hits still fell short of the 200 ms threshold, especially swings initially aimed at somebody else. [Compare the same six seconds in motion](../Field-studies.html#signals).

[A keyboard test](../tools/arrow-check.mjs) took over the direct Ash replay at tick 484. The [incoming-shot prompt](../evidence/arrow-warning.jpg) changed to [Blocking](../evidence/arrow-blocking.jpg) when the test pressed K. The same archer’s shot reached Vark on tick 487 in both trials. Chrome and a separate [Edge keyboard run](comparisons/arrow-key.json) gave matching combat results. [With no guard](../evidence/arrow-exposed.jpg) Vark lost 9.62 health. [Holding K](../evidence/arrow-guarded.jpg) reduced the loss to 1.15 health and changed the flash from red to mint. The first state was already near impact. This is a test of the block and feedback using browser keyboard events.

### The lantern escort

In an earlier version, most Ash infantry reversed direction to follow the runner. One test had as many as 59 allies within 12 m. The patrols at the flanks were overrun before they could threaten the escort. The assault now stays on the parapet and a smaller escort watches the lantern. Two groups converge from the sides. Two archers cover the road from the west.

A gold marker warns of an attack on the courier. With a melee weapon equipped, stay within four metres, face the attacker and hold K or right mouse. A first strike timed inside the parry window can stagger a nearby attacker. Guarded damage produces a mint edge flash and matching arc. Unprotected damage has a red flash.

- In [ten paired trials](campaign/escort.json), direct Quick starts used seeds 137, 42, 470, 21 and 7. The courier arrived in all five actively protected trials and two of five idle trials. The objective lasted about 23 seconds with protection. In the full Ash run the controller covered 11 attacks, ending with 87 courier health.
- [The browser test](../tools/cover-check.mjs) switches from the seeded controller to the keyboard during a live arrow flight. On tick 80 the courier was 1.39 m away and the arrow was due in about 98 ms. The [warning](../evidence/cover-warning.jpg) changed to [a shield impact](../evidence/cover-guarded.jpg) at tick 83. The courier kept 100 health. Releasing K cleared the guard state. The test then played the entire escort into the breach.

### What was tested separately

- **Simulation and timing.** TypeScript type checking and 43 tests passed, including swing windup, chip damage, timed guard, rear attacks, ladders, stairs, routes, champion gating, the lantern, vaults, the horn, mounted movement, scoring and timing resets. [Mechanics tests](../tests/) and [timing tests](../tools/perf/meter.test.ts) are included.
- **Desktop browser.** Fresh Chrome and Edge profiles passed ordinary infantry starts, disabled developer shortcuts in normal mode, hero costs, active controls, settings, pause, restart and deployment checks. On the final build, Chrome earned Vark at 0:33 and Kesh at 0:52 using keyboard controls on the ordinary wall. Live input timings vary. All eight developer bodies and all five earned hero choices were exercised. A new normal deployment cleared the old development state.
- **Characters.** [The rig checks](../tools/art/check.mjs) verified 27 detail meshes, 7,425 deterministic poses and 4,392 attack samples. The minimum mounted blade clearance was 0.157 m against a simplified bridle proxy. Intersections in a real crowd are still possible.
- **Restart.** The [repeat test](../tools/replay-check.mjs) compared every fighter at eight points up to 48 seconds, before and after restarting. The offline file ran in Chrome 159.0.8154.110. The server version ran in Edge 159.0.4402.72. Position, health, action and target matched on all checks for both companies. Both browsers reproduced the final combat state in the matching 1080p samples.
- **Experimental renderer.** A 1600 × 900 Chrome WebGPU check showed both the Guard breach and Ash escort at six sample times up to 11.8 seconds. Chrome warned that Windows ignored the requested power preference. The native benchmark above uses WebGL 2 with a verified device.
- **Independent AI review.** A separate reviewer played an early Guard build from the on-screen instructions, repelled a ladder, opened the earned roster and tried Kesh’s vault. A later directed Ash test on an earlier build used only normal keyboard and mouse input. That reviewer won Quick What If in 7:19 with 14/20 orders, seven deaths and no hero or mount. The review exposed a confusing ladder queue, gate passage and climb camera. The fixes added explicit prompts and a marked side passage, corrected the climb arc and pulled the camera clear of the stone. These were AI sessions with pauses for inspection. A human difficulty or comfort test is still outstanding.
- **Capture.** The separate gameplay sample decodes to 2,611 H.264 frames at 1920 × 1080. Stereo AAC runs at 48 kHz. Video and audio both run for 87.033 seconds to the nearest millisecond. The [timing and state checks](Gameplay-checks.json) include the file digest and the longest late audio command for each take. A full decode found no stream errors. See the [asset and capture notes](../ASSETS.md) and [frame ranges](Gameplay-edit.json).
