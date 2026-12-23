# [Rainward 3.0](Rainward-3.0.html) · Release status

The offline page, local server build, source, tests, [3D Armoury](Armoury.html), [developer picker](Developer.html) and [Field studies](Field-studies.html) are ready. The sibling 2.0 release remains intact. See the [short handoff](HANDOFF.md) for launch instructions and limitations.

| Check | Outcome |
| --- | --- |
| Simulation | Before Conquest was added: two complete Chronicle runs, seven phases and 78 resolved orders on each side. Accelerated logic, 29:07 and 33:35 in game. |
| Controls and roster | Chrome starts, settings, progression, deployment and all eight earned choices passed. Upgrades, raids, resolve, the result screen and older saves are covered. All 13 fighters inspected and deployed. Edge offline Quickdraw check passed. |
| Combat and navigation | 206 automated tests passed. Live traffic crossed the breach and the ramp in both directions. Short queues remain. |
| Sound | Gesture, sliders, mute, separate buses, pause, second tab and resume passed. 29 original score files, one theme per part of the night. In four 30-second default-setting recordings the music measured 5 to 12 LU above the effects. No one has judged it by ear yet. |
| Media | [Offline gallery report](reports/verified/book/report.json) covers 350 paths, keyboard selection, comparison controls, narrow layout and three video seeks. All three clips include the game mix. The clips and Field studies were filmed on the first 3.0 build and still show the earlier characters and scene. |
| Rendering | RTX 3050 Laptop GPU, 1080p Balanced. Final live detonation 56.88 average / 50.34 low / 34.6 ms worst. Retreat and dawn previously fell below 40 FPS lows. [Details](reports/Results.md). |
| Character overhaul | All twelve fighters have new heads, builds, materials and bearing. [Before-and-after gallery](Cast-gallery.html). Live 1080p Balanced, old against new: breach 56 / 56 FPS, crowded retreat 56 / 53 FPS. Loading takes about three seconds longer. |
| Scene and host | New surface maps, relief, wet stone, moss, grass, siege engines and storm. Five new enemy types, and mixed weapons, paint, hides and helms in every file. [Before-and-after gallery](Siege-gallery.html). Live 1080p Balanced, cast build against this one: breach 56.5 / 56.3 FPS, crowded retreat 52.6 / 50.2 FPS with 1% lows of 28.0 / 27.7. Loading takes about two to three seconds longer. The breach figure was taken before the last small optimization. |
| Conquest | Isengard can take the Hornburg. In scripted Quick sieges during the last tuning on Soldier, average play won 19 of 19, clumsy play 8 of 8 and an idle player 0 of 11. On Warlord it goes either way. Scripted players are a guide, not people. |
| Speed of this build | Live 1080p Balanced against the build before it: breach 56.4 / 56.5 FPS, crowded retreat 53.4 / 54.2 FPS, with one 992 ms stop in five retreat runs. A whole Conquest siege averaged 55.4 FPS, 36.3 FPS 1% low, 107 ms worst. An earlier run of the same siege had stops of up to 976 ms. One cause, HUD panels redrawing the whole overlay, is fixed. A first run with an empty graphics cache may still pause briefly. |
| Character scope | Original Rainward champions and redesigned enemies. No recognizable film characters or actor faces. [Asset record](ASSETS.md). |

## Release identity

The offline HTML is 49,647,939 bytes. Its SHA-256 is `4be54b538e51f32b7e8c807f911b530e8418a20c94cce98549974daf1c2f73b5`. The build before Conquest has SHA-256 `2ffe28a708fc5b7f9d43ed76ae9da86c560d0e6834d0cd5c3cb6c0c11d81d08e`. The build with the new cast but the earlier scene has SHA-256 `f50e952099759e94a29ebe687be80862472e4c87aa437729929b2200ef94641b`. The first 3.0 HTML, before the character overhaul, has SHA-256 `2b5b59626a338f1daa84b22f874f641afaad72768a892fb28ad34a99133c850a`. The preserved 2.0 HTML is 20,233,763 bytes with SHA-256 `62228068d33fcc6ad7110d1dfc98a545e4f1dcfb2b31b5c79bcc339718c7fa8c`.

The archive contains [SHA256SUMS.txt](SHA256SUMS.txt) covering the release files except the manifest itself. The [packaging script](tools/package.py) verifies the resulting ZIP. It excludes development dependencies and scratch renders. To check the extracted files in place, run `python tools/package.py --verify` from the 3.0 folder.
