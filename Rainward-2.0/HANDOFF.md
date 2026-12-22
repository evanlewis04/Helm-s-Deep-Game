# Rainward 2.0 · Handoff

[Play offline](Rainward-2.0.html) · [Controls and roster](README.md) · [Before and after](Field-studies.html) · [76-second defence](Rainward-2.0-Gameplay.mp4) · [Findings](reports/Results.md)

## Run

Extract the release. Double-click **Rainward-2.0.html** for the entire WebGL 2 game or run this in PowerShell from the extracted folder.

```powershell
.\Play.cmd
```

This starts the prebuilt game on [127.0.0.1:4183](http://127.0.0.1:4183/) when Node is available. Leave the console open. Ctrl+C stops it. `node serve.mjs` serves the same folder without opening a window. `.\Play.cmd --offline` uses the file directly. Add `--debug` to either launcher mode, or open [Developer.html](Developer.html), then press **F2**. Pick a role, chapter and starting point, choose **Player** and deploy. F6 takes over a running replay.

A good first run is **Rohan → Breach → Chronicle**. Hold E at the marked hook. H opens the earned roster at 100 renown. For the opposite route, pick **Isengard → Climber → What If**. Get to the hooks, rise with E and use F when the courier sets out. W and K keep pace at first. Turn to face each gold warning. Breach lasts about four minutes. Choose **Full siege** for the fallback and dawn.

## Checks

[Measured frame times](reports/Measurements.md) · [Interactive comparison](reports/Performance.html) · [Test detail](reports/Results.md)

All 123 tests passed. All ten saved campaign reports matched on replay. On the full CPU replays, Rohan Chronicle took 29:26 and Isengard Chronicle took 32:29. The ordinary keyboard sessions used inspection pauses. Separate HUD controllers completed both Breach sides at normal speed. The [playtest commands](tools/playtest/README.md) distinguish these checks from the frame timings.

The RTX 3050 Laptop ran native 1080p Balanced, FXAA, WebGL 2 with sound. Numbers below use the same seed, original first.

| Route | Rohan FPS | Isengard FPS | 2.0 1% lows |
| --- | ---: | ---: | ---: |
| Breach ×1.8, 45 s | 55.53 → 55.63 | 56.37 → 55.40 | 36.39 / 36.42 |
| Breach, start to result | 56.47 → 55.55 | 56.37 → 55.49 | 41.17 / 40.56 |
| Full Chronicle | 56.30 → 55.74 | 56.55 → 56.13 | 40.75 / 46.43 |

After the pathfinding change, the frame when the wall opens fell from 106 to 70 ms on defence and from 101 to 58 ms on attack. Over both full games, 14 frames exceeded 100 ms against four in the original. The worst was 271 ms. During the 1.8× fight, median dedicated memory for Chrome’s GPU process rose by 37 MiB.

## Limits and next work

- The six champions are original characters in the requested combat roles. The setting, armies and landmarks use the requested names. The script, designs and staging are original. This is a private build. See [asset sources](ASSETS.md).
- There is no mid-battle save. Direct chapter deployment skips earlier events. A single first-light deployment as Isengard has no raid history. To test the choice of holding the wall, start at the lantern run or earlier in What If.
- A dense rank can obscure a swing, a cape or weapon can cross adjacent geometry, and some boots slide when troops press into a queue. Dialogue is subtitled. Additional distant formations are scenery. WebGPU is optional on the local server. The offline build uses WebGL 2.
- Next I would trace the first minute of wall combat for GPU and browser stalls, inspect the most congested ranks on the high span and invite fresh players to try the first climb and lantern defence without coaching.

## Reproduce

Use Node 22.18 or a compatible version and the supplied lockfile. The game itself needs no installation. Work in a copy when regenerating files.

```powershell
node tools/verify-evidence.mjs
.\tools\package.ps1 -Verify
npm.cmd ci
npm.cmd test
npm.cmd run build
npm.cmd run portable
node tools/recheck.mjs
```

The first two checks cover the distributed files. Rebuilding, including rebuilding the reports, can change their hashes. Further commands are in [performance](tools/perf/README.md), [capture](tools/capture/README.md) and [art](tools/art/README.md). The baseline remains in the parent workspace. Keep original builds and measurements separate.