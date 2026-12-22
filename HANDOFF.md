# Rainward · Handoff

**[Play offline](Rainward.html)** in Chrome or Edge. Start with **Dawn Guard → Breach → Chronicle**. Hold E at the first hooked ladder. At 100 renown press H to change fighter. [Replay both sides](Breach-replays.html) · [Controls](README.md) · [Field studies](Field-studies.html) · [Frame times](reports/Performance.html)

## What you can play

Greywake is an original mountain fortress. The Dawn Guard defends it and the Ash Host assaults it. Chronicle ends with the Guard holding the field. As Ash, help secure enough raids before dawn to earn your own victory. What If lets either side take the field.

| Encounter | Player action |
| --- | --- |
| Rain and first arrow | Join the parapet relief or advance from the torch line. |
| Four ladders | Raise, queue, climb, repel or seize the top. Kesh can vault across up to three opponents or slide and shoot on stairs. |
| The lantern | Intercept the runner or shield him from guards and archers. In What If, interception keeps the wall intact. A blast opens a path for real troops. |
| Fallback | Fight for the standard, counterattack on the high span and cover or cut off the withdrawal. The gate is under pressure throughout. |
| Horn and sortie | Sound or contest the bronze horn. Ride through the gate or continue on foot. |
| First light | Meet the arriving ridge riders and decide the struggle for the ford. |

The five earned kits are Serin’s rally, Kesh’s bow and traversal, Tor’s area stagger, Vela’s late support and Vark’s healing rush. Death returns a hero to infantry. The Fire courier is available only through the developer picker. The battle uses an original cast and staging. The film’s characters, lines and exact scenes are excluded. The toss was omitted.

## Measured on this laptop

| Route | Dawn Guard | Ash Host |
| --- | ---: | ---: |
| Breach, live Edge game clock | 3:28 | 4:02 |
| Breach, live Edge average FPS | 55.95 | 55.98 |
| Breach, input simulation | 3:26 | 4:15 |
| Quick, input simulation | 6:44 | 7:16 |
| Full, live Chrome game clock | 27:13 | 31:37 |
| Crowded breach, Chrome FPS | 55.98 | 55.89 |
| Crowded breach, p95 / worst ms | 18.5 / 68.2 | 18.6 / 59.0 |
| Breach at 1.8× density, FPS | 55.98 | 55.97 |
| Full battle, average FPS | 55.96 | 55.97 |
| Full battle, p95 / worst ms | 18.5 / 167.5 | 18.6 / 175.2 |

At native 1080p, Balanced, FXAA and WebGL 2, the 4 GB RTX 3050 Laptop GPU cleared the 30 FPS target on average. The slowest complete 30-second interval managed 55.10 FPS. There were 11 intervals above 100 ms across the full runs, peaking at 175.2 ms. The short Edge runs peaked at 169.7 and 194.2 ms on the wall. Peak device memory across the full runs was 1,725 MiB. No screen recording ran during these tests.

At standard density, the breach averaged 93 full-AI actors for Guard and 94 for Ash. Independent peaks reached 125 full, 82 reduced and 1,669 in the camera frustum, including up to 1,556 distant figures. Both direct Chrome starts took about six seconds. [Raw measurements and test details](reports/Results.md) include opening stalls and the separate full-match counts.

In twelve paired breach tests, warning logic signalled the source of 440 of 470 unblocked hits at least 200 ms before contact, up from 296. The tests measure simulation ticks. [Compare the same attacks in motion](Field-studies.html#signals).

## Where the prototype shows

Characters use original procedural meshes, shared rigs and pose blends. Some gear and mounts can intersect. Distant formations share motion. Speech is captioned. Fog and sky reflections are approximations. Repeated post fights need more variety, and allies can win What If while a player stands idle. All play tests were automated or AI-directed. Human difficulty and motion comfort remain untested. The game supports keyboard and mouse. There is no gamepad or mobile control scheme.

## Next three changes

1. Watch two new players attempt a ladder, an escort and the side arch without coaching. Tune prompts, objective weighting and difficulty from those runs.
2. Trace long frames around changing routes, first weapon effects and the final cavalry push. Retest with the same seed on battery and external power.
3. Improve foot placement, rider contact, shield poses and close camera clearance. Keep the current timing tests and matched moving shots as regression checks.
