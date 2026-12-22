# Replaying the checks

Use a working copy of the release. Some tests write fresh evidence to `reports/studies` and scratch files to `work`. To check the delivered files before changing them, run `node tools/verify-evidence.mjs` and `.\tools\package.ps1 -Verify` from the release root. See [Results](../../reports/Results.md) for the scope of each check.

## Preparation

For development use Node 22.18, `npm.cmd ci`, `npm.cmd run build` and `npm.cmd run portable`. Run `node serve.mjs` on a separate terminal for the server checks. The browser tests expect local desktop Chrome or Edge. They start an isolated profile. The live controls and the browser timings run at normal speed. All other tests below may advance directly by simulation ticks. None of these commands measures FPS. Use the [performance harness](../perf/README.md) when testing speed.

## Real inputs

- `node tools/playtest/patrol.mjs ward --file` opens the title of the standalone game in headless Chrome. The controller starts the battle and inspects the HUD after each group of keys. Try `w+Shift:660 j:700 k:260` to sprint, attack, then guard. Numbers are milliseconds. A dot waits with no input. Press H and pick a number when a hero is available. Enter `quit` to close. Use `node tools/playtest/patrol.mjs ash --climber` for the server and assault side.
- `node tools/playtest/live-sector.mjs ward --file --edge --free` uses an automatic public-HUD controller. Run again with `ash`. Omit `--free` for Chronicle, `--file` for the server or `--edge` for Chrome. The game is never paused for decisions. A roster pick pauses the simulation just as it does in normal play. A victory is not required. The test checks four chapters, earning a champion, reaching a result and the absence of page errors.

## Independent checks

```powershell
npm.cmd test
node tools/recheck.mjs
node --import tsx tools/art/check.mjs
node --import tsx tools/lighting/check.mjs
node tools/playtest/check-camera.mjs
node --import tsx tools/playtest/escort-view.mjs --release
node --import tsx tools/playtest/keep.mjs
node tools/browser-check.mjs edge field host
node tools/playtest/browser.mjs camera --file
node tools/playtest/confirm.mjs --file
node tools/playtest/endings.mjs --file
node tools/playtest/endings.mjs --edge
node tools/playtest/renderers.mjs chrome
node tools/release-check.mjs chrome
```

`confirm.mjs` sends F, W, K and R in the inspector and uses directed movement and interaction inputs for a banner theft. `endings.mjs` forces a draw on the final HUD tick. `renderers.mjs` exercises the installed GPU and asks the actual browser shader compiler to check the translated stages. To compare the screenshots afterwards, run `python tools/playtest/appearance.py chrome` with Pillow and NumPy installed. Run the renderer tests before evaluating their output.

To repeat the [four full traces](../../reports/studies/campaign-checks.json), run all four combinations before the review. The campaign driver starts with infantry and sends simulated controller inputs. It uses internal battle state. The timing measurements are a separate set of runs in rendered browsers.

```powershell
foreach ($team in 'ward','ash') {
  foreach ($mode in 'chronicle','free') {
    node --import tsx tools/playtest/campaign.mjs $team full $mode match 137 1
  }
}
node tools/playtest/long-review.mjs
```

The default camera checks use the archived original samples. Running `check-camera.mjs --baseline` requires the untouched original source in the parent folder. Never direct build output to that folder.
