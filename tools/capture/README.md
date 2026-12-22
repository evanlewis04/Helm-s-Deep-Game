# Replaying the gameplay edit

These are optional developer tools. The game and the supplied video work without them. The capture uses the production game, its own controls, original HUD, browser renderer and Web Audio mix. It does not add a camera path or replace the background.

## Requirements

Use a development copy with `npm.cmd ci` completed, installed desktop Chrome, and a local FFmpeg and FFprobe with H.264, AAC, Opus, JPEG and WebM support. Set `FFMPEG` and `FFPROBE` to the full paths of the executables if they are outside PATH. The capture program does not download them. Allow several gigabytes of scratch space and keep the laptop powered. The deliberately frame-stepped recording process is much slower than a normal playthrough.

## Capture a new sequence

Start the production server with `node serve.mjs`. From the game directory, open another PowerShell terminal. Choose a fresh output directory. A rerun will replace files in the selected recording directory that have the same names.

```powershell
node tools/capture/record.cjs work/gameplay
node tools/capture/assemble.cjs work/gameplay
node tools/capture/audit.cjs work/gameplay
```

The recorder stores the raw picture sequence, periodic game states and a second-pass audio stream inside `work/gameplay/raw/`. The assembler checks the endpoints and decoded sample counts, creates intermediate cuts and writes `work/gameplay/Rainward-Gameplay.mp4`. Its frame ranges are recorded in `work/gameplay/edit/timeline.json`. The [audit](audit.cjs) verifies that the output matches the edit, including hero choices, the mount, audiovisual duration and picture count. The resulting `edit/checks.json` records the timing of the sound passes and the file digest.

For a smaller test, pass one or more comma-separated take names. A third argument of `sound` repeats only the audio pass for existing pictures. A complete edit requires every listed take. To replace the audio after a retake while keeping all nine previously encoded picture tracks, run `node tools/capture/assemble.cjs work/gameplay a012345678f` and repeat the audit.

```powershell
node tools/capture/record.cjs work/test fuse-raider,breach-warden
node tools/capture/record.cjs work/test fuse-raider sound
```

## What the recording measures

- [The shot list](shots.cjs) sets the starting phase, character, time to skip, number of frames, portrait choice and used region of each take. The last frame index is exclusive. These deployments use the local debug switch.
- [The recorder](record.cjs) uses seed 137, density 1, Quick, Chronicle, Balanced, FXAA and WebGL 2 at 1920 × 1080. It selects the `film` version of the ordinary input replay. A deployed hero such as Serin can start a take in that role. In a take that requests a portrait, the player must actually earn it before H opens the roster. The edit leaves the roster open for two seconds and reuses the frozen image during that pause.
- Pictures are sampled once per 1/30-second simulation tick. The same inputs run against the live Web Audio clock during the sound pass. Elapsed wall time can be longer when the audio device falls behind. Health, kills, position, action, phase, role, swap count and other end-state values are checked for agreement. This check does not establish sample-accurate sound synchronization. The largest scheduling delay is stored in each `sound.json`.
- [The assembler](assemble.cjs) keeps the actual frames, applies short fades at the outer ends of the edit and smooths audio cuts. No picture interpolation or synthetic camera movement is applied. Use the separate [live benchmark](../perf/README.md) for FPS and frame pacing.

## Compare two builds

[The warning comparison](../../Field-studies.html#signals) used the same browser and settings for an earlier and a current copy of the standalone game. With both HTML files on disk, use the following command to capture another pair.

```powershell
node tools/capture/pair.cjs earlier.html Rainward.html work/cues
```

The default comparison covers ticks 387–566. It starts directly in the Ash breach with seed 137 and the stress controller. The script hashes the positions, health, actions and targets of the whole company and the projectiles on each tick, then checks for matching hashes and player camera headings. Any difference stops the capture. The evidence clip uses centred 880 × 650 crops stacked horizontally, played at 15 pictures per second for half-speed inspection. The [matching records](../../reports/cue-comparison.json) include the portable file digests. The superseded game is excluded from the download.
