# Local renderer benchmark

This developer tool replays the game in a fresh Chrome or Edge context. It uses the installed browser, Playwright Core and the local debug build. It never connects to your everyday browser profile. The replay is automated and provides no evidence about human difficulty or input feel.

## Reproduce

Build production once with `npm run build`. Serve the new game with `node serve.mjs` on loopback port 4183. To benchmark the older game, run its own `serve.mjs` with `PORT` set to 4174 in a different terminal. Change the URL in the commands below, leave the other flags unchanged and write to a separate output folder. All tests in this release ran in sequence on the same device. Avoid recording or compiling during a measured pass. The browser processes launch in fresh profiles.

The following PowerShell commands run all eight routes from the release folder. The paths under `work/measure` keep the packaged results intact.

```powershell
New-Item -ItemType Directory -Force -Path .\work\measure | Out-Null
$common = @('--url','http://127.0.0.1:4183/','--mode','chronicle','--seed','137','--preset','balanced','--width','1920','--height','1080','--renderer','webgl','--audio','--progress','--nvidia','--require-gpu','RTX 3050','--aa','fxaa')
foreach ($side in 'ward','ash') {
  foreach ($trial in 'breach','dense') {
    $density = if ($trial -eq 'dense') {'1.8'} else {'1'}
    node tools/perf/bench.mjs @common --side $side --replay stress --phase breach --length short --warmup 3 --seconds 45 --density $density --out "work/measure/$trial-$side.json"
  }
  node tools/perf/bench.mjs @common --browser edge --side $side --replay match --length slice --density 1 --warmup 0 --out "work/measure/slice-$side.json"
  node tools/perf/bench.mjs @common --side $side --replay match --length full --density 1 --warmup 0 --out "work/measure/full-$side.json"
}
```

Use `--audio --progress` to activate the sound mix and print a progress line every 30 seconds. The delivered timed replays use both options. Without `--audio` the silent audio graph is prepared during loading and playback remains off. Run the same command with `--renderer webgpu` to select the alternate backend. An explicit renderer mismatch is a failure. With privacy-reduced WebGPU adapter names the exact laptop model might be omitted, so the exact-name check can fail even when an NVIDIA adapter is active.

The default is windowless Chrome at 1920 × 1080 and device pixel ratio 1. Add `--browser edge` or `--headed` to check a different configuration. Windows trials request D3D11 and the high-performance GPU. Verify the actual adapter in each report. Omit `--require-gpu` for a different GPU or to diagnose a renderer mismatch. Use `--runs 3` for repeated trials. Run `npm.cmd run benchmark -- --help` for the option list.

To inspect a replay by eye, open its report's `url` locally. Match the viewport, quality, density and seed. Compare the moving ladder edges, armor highlights, near-camera weapon and distant torches at the same simulation times. Screen capture adds work, so keep footage and frame-time measurements separate.

## Read a report

Each entry under `runs` contains one browser launch. Check `issues`, `error`, `logs`, `renderer`, `config` and `canvas` before comparing numbers. A 1080p viewport can still have a smaller drawing buffer. `counts.renderScale` records the internal resolution multiplier.

* `load` measures milliseconds from navigation to meter initialization, ready and first recorded frame. Resource transfer bytes are the browser's reported totals. A fresh browser context can still use the machine's driver cache.
* `start`, `end` and `checkpoints` track simulation seconds. `total.durationMs` uses real elapsed frame intervals. Warmup is excluded from `total` and retained under `warmupStats`. Full and sector runs include the opening. The stress measures begin three seconds after a direct deployment at the gap.
* `total.fps` divides frame count by elapsed time. `frameMs` describes unclamped intervals between loop starts, including stalls. It estimates browser frame pacing. Neither scan-out nor GPU duration is inferred from it. Percentiles use the nearest rank in 0.1 ms bins, with the worst actual interval reported to 0.01 ms. Durations above 400 ms retain their full values before rounding.
* The 1% low is 1,000 divided by the mean interval in milliseconds of the slowest 1% of frames. The sample count rounds up.
* `slow` counts intervals strictly over 34, 50, 100 and 250 ms. The 34 ms boundary allows for rounding near 30 FPS. Check p95, p99, `slowest` and the individual 30-second `windows` for repeated misses. A mean above 30 FPS alone does not establish smooth play.
* `counts.active` counts full-rate fighters including the player when alive. `squads` counts fighters with reduced-rate updates. `visible` includes `background`, the distant formation members in view. Visible and background counts overlap. Full and reduced simulation counts are separate. Means are weighted by frame count and peaks may occur on different frames.
* `simMs` and `renderMs` are CPU timings. `gpuMs` stays null unless the renderer supplies a separate GPU measurement. Optional `nvidia` readings come from `nvidia-smi` every two seconds across **all processes**. They can miss transient peaks.
* `phases` and `windows` attribute work to the start of each interval. Explicit pauses are excluded and reported separately. Hidden-tab frames are retained. Repeat any interrupted run on a quiet machine.

## Inspect the packaged runs

Open [Performance.html](../../reports/Performance.html) to compare the normal and 1.8× breach runs and both full campaigns. Select the density, choose a company, point at a time interval or focus the slider and use the arrow keys. Select **Worst frame** or **Most fighters** to jump to the interval with the highest value.

`node tools/perf/report.mjs` rebuilds this page from the six primary Chrome JSON files under `reports/browser/`. The report builder checks the RTX 3050 device, WebGL 2 configuration, native 1080p, active audio, timing boundaries and completion. It expects the names `breach-ward.json`, `breach-ash.json`, `dense-ward.json`, `dense-ash.json`, `full-ward.json` and `full-ash.json`. The Edge files `slice-ward.json` and `slice-ash.json` add the complete Breach sector. The matched originals in `reports/baseline` are `stress1`, `stress18`, `full` and `sector` for each side. The builder checks measurements against both reports before showing them as a pair. Work in a copy if substituting your own measurements. The report opens from a file.

## Isolating the blast and memory costs

Run these from a copy with dependencies installed. The first pair uses only Node and the CPU. The last command needs the local Chrome browser, the Windows GPU Process Memory performance counters and `nvidia-smi`. Start both game servers first, original on 4174 and release on 4183.

```powershell
node --import tsx --test tools/perf/flow.test.ts
node --import tsx tools/perf/paths.mjs work/paths.json 3
node tools/perf/memory.mjs work/memory.json
```

The path tests use an exhaustive search as the reference and check costs and next cells from both sides of each obstacle. The timing script simulates both Breach routes at normal and 1.8× density, three times per pathfinder. Paired runs reverse their order. Each pair must agree on samples taken from the roster once per simulated second and at the blast, as well as the complete ledger and outcome. `opening.ms` is the duration of the single step in which the wall first breaks. It includes the replay driver. CPU timings omit hashes and roster sampling.

The memory experiment reads the dense replay settings from the saved reports and starts a fresh Chrome instance for each pass. It uses the GPU process ID reported by the test browser to read just its Windows dedicated allocation. Each pass collects 21 samples at two-second intervals, starting after the first three seconds of simulation. A second pair reverses release order per side. The probe also records whole-device readings before, during and after each pass. Its timing is excluded from the FPS measurements. Use `--check` after the output path to test two samples from the local 2.0 server only.

## Moving comparisons

```powershell
node tools/perf/motion.mjs smoothing time
node tools/perf/motion.mjs smoothing capture
node tools/perf/reel.mjs smoothing
```

Substitute `shadows` to compare full and medium shadow casters. Substitute `shoulder` for the camera study, omitting the timing step. For the clip encodes, set `FFMPEG` and `FFPROBE` or provide FFmpeg and FFprobe on PATH. The labels need a local typeface such as Segoe UI Bold or a `FONT_FILE` path. The visual comparisons replay fixed input sequences and sample the canvas. The timing passes use GPU query durations in opposite run orders and omit canvas readback. These are development experiments. Released game timing comes from `bench.mjs`. See the [capture notes](../capture/README.md) for hero clips, locked views and the main recording.
