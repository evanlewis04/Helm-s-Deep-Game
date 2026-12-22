# Rainward 2.0 · Helm’s Deep

[Play offline](Rainward-2.0.html) · [Open the developer build](Developer.html) · [Watch one continuous defence](Rainward-2.0-Gameplay.mp4) · [Compare the games](Field-studies.html) · [Read the handoff](HANDOFF.md)

The first ladder is coming up west of the spillway. Rohan has to hold the landing. Isengard has a reserve crew on the flank. Follow the same fight through a flooded breach, a retreat to the Hornburg, a mounted sortie and the relief at dawn.

This private prototype builds on the supplied Rainward. The siege uses original staging, character designs, names and dialogue. The champions below are original characters in the requested combat roles. None of the actors, characters, footage, soundtrack or models from a film adaptation are included.

## Start a game

Extract the release before playing. Use a desktop browser with hardware acceleration enabled. The [offline game](Rainward-2.0.html) is self-contained. Double-click it for WebGL 2 with no install, server or network connection.

On Windows, double-click **Play.cmd** or run the following from this folder in PowerShell.

```powershell
.\Play.cmd
```

The launcher uses the prebuilt files at [127.0.0.1:4183](http://127.0.0.1:4183/) if Node is installed, and opens the standalone document otherwise. Leave the console open while serving. Press Ctrl+C there to stop. On another desktop OS, `node serve.mjs` serves the same local game. The offline document works on its own.

For immediate deployment, use [Developer.html](Developer.html) or `.\Play.cmd --debug`. Press **F2**, pick a fighter, chapter and position, set Controller to **Player** and deploy. **F3** shows timing and population, **F4** toggles the HUD and **F6** hands a running replay back to you. The [champion demonstrations](Field-studies.html#marshal) each link directly to a playable start with the same seed.

## Your first watch

1. Select **Rohan**, **Breach** and **Chronicle**, then **Enter battle**. Click inside the game to capture the mouse if necessary. The opening watch gives you a few seconds to move to the marked landing.
2. Keep the gold diamond in sight. A teal arrow points to an intermediate turn if masonry blocks the direct path. Stand near the order and take part. At the hooks, stop striking and hold **E** to work the fork. A successful repel gives 34 renown.
3. Face incoming blows. Tap **K** just before impact to parry or hold it to guard. Move sideways and dodge an arrow with **Space**. Use **Q** to stagger the nearest group. Watch for the confirmation and renown change after a hit, defence or order.
4. At 100 renown, press **H** and choose a champion. Selection pauses the fight. A fallen champion returns to the ranks as infantry. Ysra and Hildred become available at dawn.
5. Switch to **Isengard** for the other side. Pick shield, pike or climber. Follow the crew, help at the foot and hold **E** for a free rung. Cover the firebrand from close by when a gold threat appears. In the gap, secure the banner and keep the next crossing open.

## Battle length and outcomes

| Selection | Time | Where it ends |
| --- | --- | --- |
| Breach | 3–5 min | The outer works. Either side can win this sector. |
| Quick siege | 6–9 min | All seven phases with fewer orders. |
| Full siege | About 30 min | Extended assaults and escorts, the retreat, horn, sortie and cavalry at the ford. |

**Chronicle** keeps the fall of the wall and Rohan’s relief in the complete sieges. An interception delays the blast. As Isengard you can still win a tactical victory by helping secure enough orders before dawn. The pause screen tracks the raid target. The winner of the field and the success of the raid are shown separately.

**What If** allows an interception to save the wall. The order list and routes adapt to the surviving structure. The side with more weighted orders takes the field. Dawn orders count double and a tie goes to Rohan.

## Controls

| Input | Action |
| --- | --- |
| WASD, mouse or arrows | Move relative to the camera, look around |
| Shift, Space | Sprint or gallop, dodge in the direction of movement |
| Left click or J | Attack or shoot. Hold to chain attacks. |
| Right click or K | Guard, parry on timing or focus a ranged weapon |
| R, Q | Switch bow on supported kits, use the current ability |
| E | Climb, work a ladder, brace a gate or complete a marked action |
| Shift + E | Drop over an open parapet |
| F | Regroup when available. As Liswen, slide at a marked stair. |
| H, M | Choose an earned champion, mount or dismount when available |
| V | Cycle shoulder, close and wide camera distances |
| Esc or P | Pause, controls, settings, restart or title |

## Champion field guide

| Fighter | How to use the kit |
| --- | --- |
| [Caelan](Field-studies.html#marshal) | Face a swing, parry, release guard and strike within one second for a riposte. Rally strengthens and heals nearby defenders. |
| [Liswen](Field-studies.html#vault) | Steady the longbow with K. Q vaults up to three nearby enemies. Turn toward the court at a stair and use F to [slide down](Field-studies.html#slide). Check where you will land. |
| [Durn Brassbound](Field-studies.html#quake) | The hammer reaches just over two metres. Let the second rank close, use Quake and follow through. |
| [Ysra](Field-studies.html#light) | First light pushes enemies away and supports the company. Aim the staff at the exposed front. |
| [Hildred](Field-studies.html#lance) | Gallop with W and Shift. Lower the lance with Q when lined up. Brake with S before turning back. |
| [Grâsh Blacktusk](Field-studies.html#rush) | An alternate Isengard champion available in both modes. Rush through the line. Hits can restore up to 72 health over five seconds. |

## Settings

Start on **Balanced**, **FXAA** and **WebGL 2** for the measured 1080p setup. Balanced caps rendering at 1080p, Low at 720p and High at 4K. The server build offers optional WebGPU. The standalone build uses WebGL 2. Set camera shake to zero for a steadier view. To try the highest detail while keeping 1080p, use High in a 1920 × 1080 viewport. Settings and match preferences have separate 2.0 keys. A running battle is not saved on exit.

## Explore the release

- [Field studies](Field-studies.html) includes 16 matched pairs. Drag the split, use **1**, **2**, **3** or switch to Motion and Champions. Arrow keys step between studies outside the slider and player.
- [Tactical replay](Breach-replays.html) shows the two recorded Breach routes on a scrubber with a ledger of actions. It is a map of the simulation.
- [Performance](reports/Performance.html) compares the measured original and release on the laptop GPU. [Results](reports/Results.md) records the trials, limitations, research and validation.
- [Assets and licenses](ASSETS.md) lists the art, audio, fonts, engine and regeneration tools. [Handoff](HANDOFF.md) covers building and testing.

Keep these files together to use the local links in the reports. Only the standalone game can be moved on its own.
