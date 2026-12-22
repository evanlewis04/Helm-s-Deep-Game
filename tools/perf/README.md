# Local renderer benchmark

This developer tool replays the game in a fresh Chrome or Edge context. It uses the installed browser, Playwright Core and the local debug build. It never connects to your everyday browser profile. The replay is automated and provides no evidence about human difficulty or input feel.

## Reproduce

Use the **same production build** for comparisons. Start the game on `http://127.0.0.1:4173/`. Open another PowerShell window in the project folder with the developer dependencies available. Close other GPU-heavy apps. Keep the laptop plugged in and its power mode consistent. Avoid video recording during timed runs.

Measure the opening blast, the crowded breach after warmup, and a complete match separately.

```powershell
npm.cmd run benchmark -- --phase breach --seed 137 --warmup 0 --seconds 30 --nvidia --require-gpu "RTX 3050" --out opening.json
npm.cmd run benchmark -- --phase breach --seed 137 --warmup 5 --seconds 45 --aa off,fxaa,msaa --density 1 --preset high --require-gpu "RTX 3050" --out compare.json
npm.cmd run benchmark -- --replay match --length full --side ward --mode chronicle --seed 137 --nvidia --require-gpu "RTX 3050" --out full.json
```

Use `--audio --progress` to activate the sound mix and print a progress line every 30 seconds. The delivered timed replays use both options. Without `--audio` the silent audio graph is prepared during loading and playback remains off. Run the same command with `--renderer webgpu` to select the alternate backend. An explicit renderer mismatch is a failure. With privacy-reduced WebGPU adapter names the exact laptop model might be omitted, so the exact-name check can fail even when an NVIDIA adapter is active.

The default is windowless Chrome at 1920 × 1080 and device pixel ratio 1. Add `--browser edge` or `--headed` to check a different configuration. Windows trials request D3D11 and the high-performance GPU. Verify the actual adapter in each report. Omit `--require-gpu` for a different GPU or to diagnose a renderer mismatch. Use `--runs 3` for repeated trials. Run `npm.cmd run benchmark -- --help` for the option list.

To inspect a replay by eye, open its report's `url` locally. Match the viewport, quality, density and seed. Compare the moving ladder edges, armor highlights, near-camera weapon and distant torches at the same simulation times. Screen capture adds work, so keep footage and frame-time measurements separate.

## Read a report

Each entry under `runs` contains one browser launch. Check `issues`, `error`, `logs`, `renderer`, `config` and `canvas` before comparing numbers. A 1080p viewport can still have a smaller drawing buffer. `counts.renderScale` records the internal resolution multiplier.

* `load` measures milliseconds from navigation to meter initialization, ready and first recorded frame. Resource transfer bytes are the browser's reported totals. A fresh browser context can still use the machine's driver cache.
* `start`, `end` and `checkpoints` track simulation seconds. `total.durationMs` uses real elapsed frame intervals. Warmup is excluded from `total` and retained under `warmupStats`. The opening trial explicitly includes initial frames.
* `total.fps` divides frame count by elapsed time. `frameMs` describes unclamped intervals between loop starts, including stalls. It estimates browser frame pacing. Neither scan-out nor GPU duration is inferred from it. Percentiles use the nearest rank in 0.1 ms bins, with the worst actual interval reported to 0.01 ms. Durations above 400 ms retain their full values before rounding.
* `slow` counts intervals strictly over 34, 50, 100 and 250 ms. The 34 ms boundary allows for rounding near 30 FPS. Check p95, p99, `slowest` and the individual 30-second `windows` for repeated misses. A mean above 30 FPS alone does not establish smooth play.
* `counts.active` is the full simulation population. `squads` counts fighters with reduced-rate updates. `visible` includes `background`, the distant formation members in view. These groups overlap. Means are weighted by frame count and peaks may occur on different frames.
* `simMs` and `renderMs` are CPU timings. `gpuMs` stays null unless the renderer supplies a separate GPU measurement. Optional `nvidia` readings come from `nvidia-smi` every two seconds across **all processes**. They can miss transient peaks.
* `phases` and `windows` attribute work to the start of each interval. Explicit pauses are excluded and reported separately. Hidden-tab frames are retained. Repeat any interrupted run on a quiet machine.

## Inspect the packaged runs

Open [Performance.html](../../reports/Performance.html) to compare the normal and 1.8× breach runs and both full campaigns. Select the density, choose a company, point at a time interval or focus the slider and use the arrow keys. Select **Worst frame** or **Most fighters** to jump to the interval with the highest value.

`node tools/perf/report.mjs` rebuilds this page from the six primary Chrome JSON files under `reports/browser/`. The report builder checks the RTX 3050 device, WebGL 2 configuration, native 1080p, active audio, timing boundaries and completion. It expects the names `breach-ward.json`, `breach-ash.json`, `dense-ward.json`, `dense-ash.json`, `full-ward.json` and `full-ash.json`. The two optional Edge files `slice-ward.json` and `slice-ash.json` add the complete Breach sector. If you provide one, include both. Work in a copy if you wish to substitute your own measurements. The report is fully local, including when opened from a file.

For a meter-only sanity check, run `node --import tsx --test tools/perf/meter.test.ts`. Its synthetic timeline exercises aggregation and restart behavior without rendering the game.
