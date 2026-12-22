# [Rainward 3.0](Rainward-3.0.html) · Release status

The offline page, local server build, source, tests, [3D Armoury](Armoury.html), [developer picker](Developer.html) and [Field studies](Field-studies.html) are ready. The sibling 2.0 release remains intact. See the [short handoff](HANDOFF.md) for launch instructions and limitations.

| Check | Outcome |
| --- | --- |
| Simulation | Two complete Chronicle runs, seven phases and 78 resolved orders on each side. Accelerated logic, 29:07 and 33:35 in game. |
| Controls and roster | Chrome starts, settings, progression, deployment and all seven earned choices passed. All 12 fighters inspected and deployed. Edge offline Quickdraw check passed. |
| Combat and navigation | 159 automated tests passed. Live traffic crossed the breach and the ramp in both directions. Short queues remain. |
| Sound | Gesture, sliders, mute, separate buses, pause, second tab and resume passed. Four synchronized score parts. |
| Media | [Offline gallery report](reports/verified/book/report.json) covers 350 paths, keyboard selection, comparison controls, narrow layout and three video seeks. All three clips include the game mix. |
| Rendering | RTX 3050 Laptop GPU, 1080p Balanced. Final live detonation 56.88 average / 50.34 low / 34.6 ms worst. Retreat and dawn previously fell below 40 FPS lows. [Details](reports/Results.md). |
| Character scope | Original Rainward champions and redesigned enemies. No recognizable film characters or actor faces. [Asset record](ASSETS.md). |

## Release identity

The offline HTML is 28,677,363 bytes. Its SHA-256 is `2b5b59626a338f1daa84b22f874f641afaad72768a892fb28ad34a99133c850a`. The preserved 2.0 HTML is 20,233,763 bytes with SHA-256 `62228068d33fcc6ad7110d1dfc98a545e4f1dcfb2b31b5c79bcc339718c7fa8c`.

The archive contains [SHA256SUMS.txt](SHA256SUMS.txt) covering the release files except the manifest itself. The [packaging script](tools/package.py) verifies the resulting ZIP. It excludes development dependencies and scratch renders. To check the extracted files in place, run `python tools/package.py --verify` from the 3.0 folder.
