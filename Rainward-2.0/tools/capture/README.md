# Reproducing the gameplay footage

[Continuous gameplay](../../Rainward-2.0-Gameplay.mp4) · [Audit](../../reports/studies/gameplay.json) · [Matched views and champion studies](../../Field-studies.html)

Use a development checkout of this release, Node 22.18, the pinned packages from `npm ci` and an installed desktop Chrome. From the release folder, build with `npm run build` and keep `node serve.mjs` running on 127.0.0.1 port 4183. The media steps use FFmpeg with x264, AAC and drawtext, plus FFprobe. Put them on PATH or set `FFMPEG` and `FFPROBE` to absolute executable paths. No external capture service or system audio loopback is involved.

## The Deeping Wall

The first frame follows the first input at a soldier deployment on the west landing. A normal roster unlock interrupts play for two seconds. The recording ends at the last input in the same fight. There is no splice, camera cut, speed change, relocation, added sound or HUD replacement. Chapter deployment skips the initial watch. The controller uses internal distances and warning data to choose ordinary movement, camera turns and combat actions. It is a demonstration, separate from the live timing runs. The CPU planner and the browser agreed on the outcome, 31 takedowns, four successful repels and the earned swap. The planner predicted 248 health and a finish near (−23.11, 1.03). Both browser runs finished at 238.01 health, near (−22.89, 1.16). The two Chrome runs are the recording.

```powershell
node --import tsx tools/capture/pilot.mjs
node tools/capture/record.cjs work/gameplay all both
node tools/capture/assemble.cjs work/gameplay 3.8
node tools/capture/audit.cjs work/gameplay
```

- [The input generator](pilot.mjs) records one complete command for each live step at 30 steps per second. The seed, length and chapter are in [shots.cjs](shots.cjs). The input tape and logs are under `work/gameplay/raw/stand/`.
- [The recorder](record.cjs) feeds that tape to the built game in a 1920 × 1080 browser. It collects a JPEG of each frame, including the real roster reached with H. Choosing Caelan consumes earned renown. The roster holds for 60 frames with the simulation paused. This pass can take much longer than real time.
- A second pass feeds the same commands to the game on the Web Audio clock and records its mixer as Opus. Rerun just this pass with `node tools/capture/record.cjs work/gameplay all sound`. Both terminal states must match, including position, hero, health, kills, actions and order. Close heavy applications before sound capture. Command jitter is recorded.
- [Assembly](assemble.cjs) converts full-range JPEGs to limited-range BT.709, H.264 at 30 fps, CRF 16, with stereo 48 kHz AAC. The last argument is a constant gain in dB. For the exact release gain see `takes[0].gainDb` in the audit. Append `--audio` to reuse the encoded picture when changing gain. Only the beginning and end of the audio have short ramps.
- [The audit](audit.cjs) checks start, end, continuity samples, input and decoded frame counts, the earned picker, audio duration and terminal values. It decodes the video and checks loudness. The results are `work/gameplay/Rainward-2.0-Gameplay.mp4` and `work/gameplay/edit/checks.json`. Copy the former to this release’s root and the latter to `reports/studies/gameplay.json` when updating the gallery.

## Playable champion demonstrations

```powershell
node --import tsx tools/capture/champions.mjs
node tools/capture/perform.mjs preview
node tools/capture/perform.mjs capture
node tools/capture/lessons.mjs
```

Each starts at the location chosen by the developer picker. The camera, attacks and special moves all use normal simulation inputs. Caelan’s clip begins 6.1 s into its run. The others start with the first command. The browser checks the input run against the CPU every 15 frames and at the end, including health and action. It also checks the count of strike events. The [encoder](lessons.mjs) decodes each silent file and verifies length and format. The gallery’s Play links load the same role and chapter with controls handed to the player. They do not inject the input tape.

## Locked views

[Camera collection](views.mjs) used a local copy of the supplied original game on port 4174 and this game on 4183. The original metadata and JPEGs are already included. A `before` run requires the original and replaces those references. To reuse them, run only the following.

```powershell
node tools/capture/views.mjs after
node tools/field-studies.mjs
```

The gallery compiler checks the original and 2.0 camera, phase, simulation tick, role, spawn, seed, driver and graphics configuration before pairing images. It requires all the other evidence files. Test the complete offline release with `node tools/release-check.mjs chrome` and `node tools/release-check.mjs edge`. See [performance tools](../perf/README.md) for moving comparisons.

Intermediate frame folders are intentionally outside the archive. Allow several gigabytes for raw frames. These tools never need to overwrite the original game.
