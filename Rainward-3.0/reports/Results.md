# Rainward 3.0 · Test record

[Play offline](../Rainward-3.0.html) · [Interactive comparisons](../Field-studies.html) · [Handoff](../HANDOFF.md)

## What to expect on the tested laptop

The live breach retest averaged **56.88 FPS**, with a **50.34 FPS 1% low** and a **34.6 ms worst frame**. The earlier 679 ms stop did not recur in that run. The paired retreat and dawn measurements missed the 40 FPS low target. The retreat included a 153.4 ms hitch. This is a short-scenario comparison. There is no measured half-hour average for this release.

### Live renderer measurements

Each cell shows **average FPS / 1% low FPS / worst frame in ms**. Counts are actor slots and live opponents at the start of the paired path. The release column contains the single focused recheck. A dash means that path was not repeated after the last changes.

| Camera and duration | Actors / enemies | 2.0 baseline | 3.0 paired build | 3.0 release |
| --- | ---: | ---: | ---: | ---: |
| Lantern run through detonation, 33 s | 148 / 62 | [59.93 / 52.10 / 41.9](before/track-fuse.json) | [55.07 / 12.75 / 679.0](after/track-fuse.json) | [56.88 / 50.34 / 34.6](verified/track-fuse.json) |
| Defence at the open breach, 24 s | 161 / 91 | [59.96 / 47.21 / 32.1](before/track-breach.json) | [56.89 / 47.01 / 46.7](after/track-breach.json) | — |
| Retreat to the keep, 24 s | 157 / 85 | [59.96 / 50.81 / 27.4](before/track-retreat.json) | [56.48 / 34.03 / 153.4](after/track-retreat.json) | — |
| Dawn riders, 24 s | 176 / 85 | [58.21 / 24.03 / 77.2](before/track-dawn.json) | [55.77 / 26.60 / 84.7](after/track-dawn.json) | — |

**Conditions.** Windows, NVIDIA GeForce RTX 3050 Laptop GPU with 4096 MiB, driver 32.0.16.1074, Chrome 159.0.8154.110 headless with sandbox enabled, ANGLE Direct3D 11, WebGL 2, 1920 × 1080, DPR 1, render scale 1, Balanced, FXAA. The [paired driver](../tools/paired.mjs) requests the high-performance GPU, enables GPU rendering, selects D3D11 and disables background timer throttling. It asserts the actual adapter, viewport, configuration, track and initial forces. The game ran on loopback with audio active. No measured pauses or hidden frames.

**Method.** Seed 137, Quick siege, Chronicle, standard density, match replay. Isengard shield infantry for the lantern run, Rohan guard for the other paths. Warm-up was two seconds for ignition and one second otherwise. The camera follows corresponding coordinates with the x sign reversed and a rebuilt upright basis, a 1.031-radian field of view and the same eased travel. AI, player input, damage, respawns, lighting, sound and HUD remain active. Subsequent casualties and routes can differ between versions. The 1% low is 1000 divided by the mean duration of the slowest ceiling of 1% of frames, using long-frame records and 0.1 ms timing bins. These are individual runs. The 2.0 historical full Rohan figure of about 56 / 41 is a separate reference.

**Hitch investigation.** The first 3.0 lantern run recorded 679.0 ms and 363.4 ms frames. Instrumented [fuse](probes/fuse.json) and [retreat](probes/retreat.json) probes were diagnostic. Browser tracing showed long raster jobs near ignition. The animated blurred and scaled warning was replaced with an opaque strip, fixed outline and pixel width in [the HUD](../src/ui/hud.ts) and [stylesheet](../src/ui/style.css). The paired build predates that change, the final character pass and the last bow alignment work. In the single release recheck the wall opened at 27.633 s, audio played the blast and rockfall once, and no frame exceeded 50 ms. The initial 2.0 opening was at 27.800 s. One clean recheck cannot prove a root cause or guarantee the stall is gone.

**Quality limits.** [Crowd rendering](../src/render/company.ts) gives the controlled fighter full detail, holds elite detail to 13 m, and switches ordinary Balanced actors near 8.2 and 29 m. Distant poses update less often and use simpler shadow geometry. High extends the ordinary bands to 10.5 and 37 m. [Lighting](../src/render/light.ts) uses a 1536-pixel sun shadow on Balanced. High uses 2048 and adds volume mist. The [collapse](../src/render/demolition.ts) has 96 facing stones and 26, 80 or 138 extra fragments on Low, Balanced or High. The fragments share a draw. The tests used standard armies throughout.

## Complete matches

The [full-match test](../tools/playtest/final.mjs) ran each faction once from infantry spawn to the result at 30 simulation ticks per second, uncapped, with no rendering or audio. Both used Full siege, Chronicle, seed 137, density 1 and the match controller. Both visited all seven phases with 78 resolved orders. There were no phase skips. These runs check gameplay progression. Real-time browser checks were shorter.

| Player side | Elapsed game time | Wall falls | Ride-out starts | Dawn cavalry | Hero lives | Peak simultaneous climbers | Result |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| [Rohan](complete/ward.json) | 29:07 | 8:45 | 22:04 | 26:06 | 10 | 14 | Helm’s Deep stands |
| [Isengard](complete/ash.json) | 33:35 | 11:13 | 27:24 | 30:54 | 11 | 16 | Raid victory, 52 qualifying orders against 32 needed |

The Chronicle story ends with Rohan holding the fort in both records. Both controllers began as infantry. The campaign replays did not select every hero. A separate browser test exercised every earned choice.

## World, traffic and combat

The [descent comparison](../Field-studies.html#map/descent) shows the causeway from above. The eight-metre drop starts at the gate apron. The centreline bends from x = −27 towards x = −9 by z = 37. The [same road function](../src/sim/roads.ts) supplies the walkable surface, kerbs and lane offsets. The [field](../src/sim/field.ts) locates the breach at (13, 3.9), the gate at (−27, 3.8) and the ford at (−16, 47). The lower court, ramp, gates, stairs, ladders, AI and map use the mirrored coordinates. UI text and fighter rigs keep their handedness.

The [traffic test](../tools/playtest/traffic.mjs) followed individual live NPCs from the lantern run to dawn during the route pass. Seed 137, Quick siege, Chronicle, standard density. Each crossing requires both endpoints and a sample within 0.6 m of the midpoint. The gap uses z = −5.6 and 4.2, the ramp 8 and 33. Death, ladder movement, jumps, respawn and discontinuous tracks invalidate a journey. Counts are trips, so a soldier can count more than once.

| Run | Isengard into the gap | Trips out of gap | Up the causeway | Down the causeway | Idle flags |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Isengard, 270.73 s](routes/ash-fuse-short-137.json) | 150 | 13 Isengard | 56 Isengard | 25 Isengard, 1 Rohan | 11 |
| [Rohan, 267.63 s](routes/ward-fuse-short-137.json) | 153 | 10 Rohan, 6 Isengard | 48 Isengard | 61 Rohan | 20 |

The approach can still bunch. A flag means an idle, unstunned NPC with movement intent stayed within half a metre for three seconds. Eight flags were at the gap and 23 on the ramp. Thirty moved one metre within a further 7.27 seconds and one died. No flagged journey remained pending. See [both player paths](../Field-studies.html#breach/approach/impact) for the warning, withdrawal, impact, entry and first fight.

### Release checks

- [159 automated tests](verified/release-tests.txt) passed with zero failures or skips. Coverage includes mirrored elevations, navigation invalidation, ladder crews, threat warnings, weather, 42 offline shader compilation stages, combat, progression and audio cues. Shader conversion alone does not establish WebGPU performance.
- [Bow tests](../tests/bow-contact.test.ts) include direct torso and head hits from 1.8 to 69 m on both sides, armour, the firebrand, a real shield, exposed heads, an intervening body, late sidesteps, walls, bosses and separate AI damage. Release uses the last drawn pose. The [projectile sweep](../src/sim/ballistics.ts) follows the rendered path and intersects a shield in its joint space.
- [Rig checks](rigs/check.json) cover 39 geometry sets, 10,725 pose samples and 6,588 swing samples. [Actions](rigs/actions.json) include five bow configurations with 384 samples apiece. See also [feet](rigs/contacts.json), [turns](rigs/pivots.json) and [horse contacts](rigs/hooves.json). Crowd and weapon intersections are still possible.
- [Liswen’s controlled inputs](../evidence/tricks/inputs.json) produced zero arrows when coasting, one lethal shot on the commanded slide and one 54-point hit on each of three opponents during a vault. All three trials landed.
- [Chrome smoke test](verified/client.txt) covered normal starts, options, controls, pause, restart, the developer picker, all seven earned choices using controlled progression, keyboard shortcuts, Rusk’s Quickdraw and physical release. [Armoury test](verified/rotate.txt) exercised all 12 fighters, rotation, zoom, attack, freeze and return to deployment. [Offline Edge 159.0.4402.72](verified/edge/patrol.json) deployed Rusk into the breach, moved, used Quickdraw, fired, took damage and toggled the map. This was a short control check.

## Sound and captured footage

[Offline mixer check](verified/mixer.txt) used Chrome, WebGL 2, Balanced at 1600 × 900. The context was suspended before input. All four 96 s tracks and the 35.42 s effects bank decoded. Master, music and effects saved at 72%, 53% and 88%. Mute produced zero output, survived reload, and independent music-only and effects-only tests showed silence on the other bus. Pausing froze both clocks. Focusing a second tab suspended sound. Resume restored nonzero output with one ensemble start and four music sources. The 28-effect voice cap reserves priority for close threats and structural events, alongside three weather beds and the four score parts. The score fades down 0.84 s before detonation and starts returning after 2.24 s.

The [capture tool](../tools/audio/studio.mjs) records the live Web Audio mix during a clock-paced replay. A second seeded pass captures a native 1920 × 1080 HUD frame per game tick. The tick, phase, health, action, position, heading, kills, effect serial and blast time matched across passes at every tick. H.264 at 30 FPS with 48 kHz stereo AAC, checked by full decode. These clips show gameplay and cue timing. See the live table for rendering speed.

| Clip | Matched frames | Length | Integrated loudness | True peak | Detected sound after visual blast |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Grâsh attacks](../evidence/The-breach.mp4) · [record](after/The-breach.json) | 550 / 550 | 18.33 s | −16.5 LUFS | −1.6 dBTP | 57 ms |
| [Liswen defends](../evidence/Across-the-line.mp4) · [record](after/Across-the-line.json) | 455 / 455 | 15.17 s | −16.3 LUFS | −1.4 dBTP | 43 ms |
| [Hildred rides](../evidence/First-light.mp4) · [record](after/First-light.json) | 528 / 528 | 17.60 s | −18.5 LUFS | −2.6 dBTP | No blast |

[Rebuild and playback instructions](../README.md) · [Asset provenance and licences](../ASSETS.md)
