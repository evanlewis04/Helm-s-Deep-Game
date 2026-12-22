# Rainward 2.0 · Helm’s Deep

22 Dec 2026 UTC. Private release. Run `.\Play.cmd` or open Rainward-2.0.html. For F2 use Developer.html. Start with README.md and HANDOFF.md. Check this tree with `node tools/verify-evidence.mjs` and `.\tools\package.ps1 -Verify`.

- Original README, HANDOFF, licences, play and 43 tests came first. Original Rainward.zip SHA-256 94D957449B4475DF4DF92461759A8BC394C859A2C1A9EB896BD085431BA4E4FF. Build only in a separate folder.
- Kept Babylon, both factions and replay IDs. Original champions, art, poses and score. The playable wall trial led to local probes, normal maps, staggered poses and cheaper shadows. Fixed causeway paths, idle renown, cold shaders, WebGPU derivatives, escort view, enemy arrivals, crowding and a What If result freeze. See reports/Design.md and reports/Results.md.
- Build index-C6f2xCe3.js, Node 22.18.0. 123 tests passed. All ten campaign reports matched. First-life choices 31/32. Both factions finished Breach in keyboard tests. Four full campaign traces covered both rulesets. The updated search matched 88,632 routes and cut simulation steps above 25 ms from 39 to 3 in 12 paired tests.
- RTX 3050 Laptop 4 GB, 610.74, 1080p Balanced FXAA WebGL 2, sound, seed 137. Chrome full original Rohan / Isengard 56.30 / 56.55 FPS. Release 55.74 / 56.13, 1% lows 40.75 / 46.43, 29:10 / 32:09. Dense 55.63 / 55.40. Edge sectors 9/9. Repeated all eight after a pre-release sampling interruption. See reports/Performance.html.
- Next investigate the 271 ms wall hitch, inspect close-order collisions and test first-time play with fresh players. `node tools/replay-check.mjs chrome file` repeats the breach restart check after installing the locked development dependencies.
